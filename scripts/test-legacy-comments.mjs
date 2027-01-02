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
  for (const file of ['20270101001211_pdx_ugc_reports.sql', '20270101001212_pdx_legacy_comments.sql', '20270101001218_pdx_legacy_comments_author.sql']) {
    sqlite.exec(fs.readFileSync(path.join(ROOT, 'netlify/database/migrations', file), 'utf8')
      .replace(/SERIAL PRIMARY KEY/g, 'INTEGER PRIMARY KEY AUTOINCREMENT')
      .replace(/TIMESTAMPTZ/g, 'TEXT')
      .replace(/ADD COLUMN IF NOT EXISTS/g, 'ADD COLUMN')
      .replace(/DEFAULT NOW\(\)/g, 'DEFAULT CURRENT_TIMESTAMP'));
  }

  const stubs = {
    db: 'export const db = globalThis.__legacyDb;',
    auth: "export async function verifyUser(req) { const h = req.headers.get('authorization'); if (h === 'Bearer member') return { uid: 'verified-member', isAnonymous: false }; if (h === 'Bearer anonymous') return { uid: 'anon', isAnonymous: true }; return null; }",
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
  // Fake comments_v2 collection served through the Firestore REST API.
  const fsDocs = new Map();
  const FS = 'https://firestore.googleapis.com/v1/projects/politidex-979bd/databases/(default)/documents';
  const fsDoc = (id, d) => ({
    name: 'projects/politidex-979bd/databases/(default)/documents/comments_v2/' + id,
    fields: {
      pid: { stringValue: d.pid }, name: { stringValue: d.name }, text: { stringValue: d.text },
      parent_id: d.parent_id ? { stringValue: d.parent_id } : { nullValue: null },
      created_at: { integerValue: String(d.created_at) },
      likes: { integerValue: String(d.likes || 0) }, dislikes: { integerValue: String(d.dislikes || 0) },
    },
  });
  globalThis.fetch = async (url, opts = {}) => {
    const u = String(url);
    external.push({ url: u, opts });
    if (u === 'https://oauth2.googleapis.com/token') return Response.json({ access_token: 'test-admin-token' });
    if (u.startsWith('https://firestore.googleapis.com/')) {
      if (firestoreFails) return new Response('{}', { status: 500 });
      if (u === FS + ':runQuery') {
        const q = JSON.parse(opts.body).structuredQuery;
        const pid = q.where.fieldFilter.value.stringValue;
        const docs = [...fsDocs.entries()].filter(([, d]) => d.pid === pid).map(([id, d]) => ({ document: fsDoc(id, d) }));
        return Response.json(docs.length ? docs : [{ readTime: 'now' }]);
      }
      if (u.startsWith(FS + '/comments_v2?documentId=')) return Response.json({});
      if (u.startsWith(FS + '/comments_v2?') && (opts.method || 'GET') === 'GET') {
        const q = new URL(u).searchParams;
        assert.equal(q.get('mask.fieldPaths'), 'pid');
        // One document per page exercises pagination.
        const all = [...fsDocs.entries()];
        const start = Number(q.get('pageToken') || 0);
        const per = Math.max(1, Math.ceil(all.length / 2));
        const page = all.slice(start, start + per);
        return Response.json({
          documents: page.map(([id, d]) => ({ name: fsDoc(id, d).name, fields: { pid: { stringValue: d.pid } } })),
          ...(start + per < all.length ? { nextPageToken: String(start + per) } : {}),
        });
      }
      const m = u.slice((FS + '/comments_v2/').length).split('?');
      const id = decodeURIComponent(m[0]);
      if (!fsDocs.has(id)) return new Response('{}', { status: 404 });
      if ((opts.method || 'GET') === 'PATCH') {
        const f = JSON.parse(opts.body).fields;
        Object.assign(fsDocs.get(id), { likes: Number(f.likes.integerValue), dislikes: Number(f.dislikes.integerValue) });
      }
      return Response.json(fsDoc(id, fsDocs.get(id)));
    }
    throw new Error('Unexpected external request: ' + u);
  };

  let host = 'https://politidex.fyi';
  async function rawCall(url, opts = {}) {
    return endpoint.default(new Request(host + url, opts));
  }
  async function call(body, token = 'member') {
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
  // Guests, anonymous Firebase sessions and invalid tokens cannot write.
  for (const token of [null, 'anonymous', 'expired']) {
    for (const kind of ['chat', 'comment', 'evidence']) {
      const before = count();
      const r = await call({ ...base(kind), uid: 'verified-member', author_uid: 'verified-member' }, token);
      check(r.status === 401 && r.data.error === 'Sign in to do that.', kind + ' blocks ' + (token || 'guest'));
      check(count() === before, kind + ' stores nothing for ' + (token || 'guest'));
    }
    const headers = { 'content-type': 'application/json' };
    if (token) headers.authorization = 'Bearer ' + token;
    for (const route of ['/api/legacy-comments/vote', '/api/legacy-comments/vote/', '/api/legacy-comments/other']) {
      const r = await rawCall(route, { method: 'POST', headers, body: JSON.stringify({ id: 'db_missing', likes: 1, dislikes: 0 }) });
      check(r.status === 401, route + ' blocks ' + (token || 'guest'));
    }
    check((await rawCall('/api/legacy-comments?pid=person-a', { headers })).status === 200, 'reading stays public for ' + (token || 'guest'));
  }
  for (const kind of ['chat', 'comment', 'evidence']) {
    const r = await call({ ...base(kind), uid: 'spoofed', author_uid: 'spoofed', authorUid: 'spoofed' }, 'member');
    check(r.status === 201, kind + ' accepts a signed-in member');
    const row = sqlite.prepare('select author_uid from pdx_legacy_comments where id=?').get(r.data.comment.id);
    check(row.author_uid === 'verified-member', kind + ' stores the uid from the verified token');
    check(!JSON.stringify(r.data).includes('verified-member') && !JSON.stringify(r.data).includes('spoofed'), kind + ' does not expose author ids');
  }
  const attributionRead = await call(undefined, null);
  check(attributionRead.status === 200 && !JSON.stringify(attributionRead.data).includes('verified-member'), 'public reads do not expose author ids');
  sqlite.exec('delete from pdx_legacy_comments');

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
    check(ok.status === 201, kind + ' allows signed-in users to post');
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
    method: 'POST', headers: { authorization: 'Bearer member' }, body: JSON.stringify({ id: comment.id, likes, dislikes }),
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
  check((await call()).data.poll === true, 'production tells browsers to refresh from the server');

  // Production reads: Firestore messages come back through the server.
  fsDocs.set('chat_old1', { pid: 'person-a', name: 'Earlier', text: 'Existing Firestore message', created_at: 1000, likes: 2 });
  fsDocs.set('chat_hidden', { pid: 'person-a', name: 'Hidden', text: 'Removed by a moderator', created_at: 2000 });
  fsDocs.set('chat_other', { pid: 'person-z', name: 'Other', text: 'Different discussion', created_at: 3000 });
  sqlite.prepare("insert into pdx_ugc_hidden(kind,content_id) values ('chat_message','chat_hidden')").run();
  const merged = await call();
  check(merged.status === 200 && merged.data.firestore === 'ok', 'production reads Firestore on the server');
  check(merged.data.comments.some(c => c.id === 'chat_old1' && c.text === 'Existing Firestore message' && c.likes === 2), 'Firestore messages are returned to readers');
  check(merged.data.comments.filter(c => c.id.startsWith('db_')).length === 3, 'database messages are merged with Firestore messages');
  check(!merged.data.comments.some(c => c.id === 'chat_hidden'), 'moderator-hidden Firestore messages are not returned');
  check(!merged.data.comments.some(c => c.id === 'chat_other'), 'only the requested discussion is returned');
  const times = merged.data.comments.map(c => c.created_at);
  check(times.every((t, i) => i === 0 || times[i - 1] >= t), 'merged messages are newest first');
  check(external.filter(e => e.url === FS + ':runQuery').every(e => e.opts.headers.Authorization === 'Bearer test-admin-token'), 'Firestore reads use server credentials');

  const fsVote = (id, likes, dislikes) => rawCall('/api/legacy-comments/vote', {
    method: 'POST', headers: { authorization: 'Bearer member' }, body: JSON.stringify({ id, likes, dislikes }),
  });
  let vr = await fsVote('chat_old1', 1, 0);
  let vd = await vr.json();
  check(vr.status === 200 && vd.likes === 3 && fsDocs.get('chat_old1').likes === 3, 'like on a Firestore message is saved by the server');
  vr = await fsVote('chat_old1', -1, 1);
  vd = await vr.json();
  check(vr.status === 200 && vd.likes === 2 && vd.dislikes === 1, 'switching a vote updates both counters');
  check((await fsVote('chat_old1', 3, 0)).status === 400, 'large vote changes on Firestore messages are rejected');
  check((await fsVote('no_such_message', 1, 0)).status === 404, 'vote on a missing Firestore message returns 404');
  check((await fsVote('../politicians/x', 1, 0)).status === 400, 'vote ids cannot escape the collection');
  globalThis.__legacyLimited = true;
  check((await fsVote('chat_old1', 1, 0)).status === 429, 'Firestore votes are rate limited');
  globalThis.__legacyLimited = false;
  console.error = () => {};
  firestoreFails = true;
  const degraded = await call();
  check(degraded.status === 200 && degraded.data.firestore === 'error' && degraded.data.comments.length === 3, 'a failed Firestore read still returns database messages');
  firestoreFails = false;
  console.error = originalError;

  const writesBefore = external.length;
  host = 'https://deploy-preview-2070--politidex-org.netlify.app';
  const preview = await call(base('chat'));
  check(preview.status === 201 && preview.data.comment.id.startsWith('db_'), 'preview posts stay out of live Firestore');
  check(!external.slice(writesBefore).some(e => e.opts.method === 'POST' && e.url.includes('documentId=')), 'preview posts are not written to live Firestore');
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
      _loadCommentsAndRender() {}, _syncCommentCountToUI() {}, _recordCommentCountPost() {},
    };
    ctx.window = ctx;
    ctx.auth = {
      currentUser: { uid: 'verified-member', isAnonymous: false, getIdToken: async () => 'member' },
      onAuthStateChanged() {},
    };
    ctx.signinOpened = 0;
    ctx.openAuthModal = () => { ctx.signinOpened++; };
    ctx.setTimeout = () => 1;
    ctx.location = { pathname: '/like', search: '', assign() {} };
    ctx.URLSearchParams = URLSearchParams;
    ctx.Map = Map;
    vm.createContext(ctx);
    const boot = read('firebase-boot.js');
    vm.runInContext(boot.slice(boot.indexOf('// Shared sign-in gate for public comments')), ctx);
    for (const name of ['_commentRequiresSignIn', '_chatRequiresSignIn']) ctx[name] = () => !ctx.PDXPostAuth.requireUser();
    ctx._syncCommentComposerAuth = () => {};
    ctx._syncChatComposerAuth = () => {};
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
  check(c.firestoreWrites.length === 0, 'chat never touches Firestore from the browser');
  c.voteChatMessage(get(c, '_chatMessagesList[0].id'), 'like');
  await settle();
  check(c.firestoreWrites.length === 0, 'chat votes never write Firestore directly');
  check(sqlite.prepare("select likes from pdx_legacy_comments where pid='chat-test'").get().likes === 1, 'chat database vote reaches the server');

  const chatSetup = "var _currentChatPid='chat-test', _chatUnsubscribe=null, _chatReplyToId=null, _chatVotes={}, _chatMessagesList=[];\n" +
    section(chatSrc, '  var _chatDbList = [];', '  function initChatSystem()') +
    section(chatSrc, '  function startChatRealtimeListener()', '  function renderChatMessages()');
  const posted = await call({ kind: 'chat', pid: 'chat-test', name: 'Poster', text: 'Visible to everyone' });
  check(posted.status === 201, 'chat post is accepted');
  const reader = environment();
  vm.runInContext(chatSetup, reader);
  reader.startChatRealtimeListener();
  await settle();
  check(get(reader, '_chatMessagesList').some(m => m.text === 'Visible to everyone'), 'another session loads the posted chat message from the server');

  // Before Firebase finishes loading, db.collection is not a function. The chat must still load.
  const early = environment();
  early.db = { collection: null };
  vm.runInContext(chatSetup, early);
  early.startChatRealtimeListener();
  await settle();
  check(get(early, '_chatMessagesList').some(m => m.text === 'Visible to everyone'), 'chat loads even before Firestore is ready');
  check(!/db\.collection\('comments_v2'\)/.test(chatSrc), 'chat no longer opens a Firestore listener');

  const src = read('like-dislike.js');
  const m = environment();
  vm.runInContext(
    "var _currentCommentPolitician='person-b', _replyToCommentId=null, _commentsUnsubscribe=null, _firestoreComments=[], _commentsPollTimer=null, _commentCounts={}, _commentedPids=new Set(), _myCommentVotes={};\n" +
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

  check(get(m, '_firestoreComments.length') === 2, 'politician comments and evidence load from the server');
  m._voteCommentNode(local()[0].id, 'like');
  await settle();
  check(m.firestoreWrites.length === 0, 'politician comment votes never write Firestore directly');
  check(local().find(x => x.id.startsWith('db_lc_')).likes === 1, 'politician comment vote persists');

  process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({
    client_email: 'test@example.invalid',
    private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  });
  host = 'https://politidex.fyi';
  fsDocs.set('lc_old_person_b', { pid: 'person-b', name: 'Earlier', text: 'Existing politician comment', created_at: 1000, likes: 0, dislikes: 0 });
  const other = environment();
  vm.runInContext(
    "var _currentCommentPolitician='person-b', _replyToCommentId=null, _commentsUnsubscribe=null, _firestoreComments=[], _commentsPollTimer=null, _commentCounts={}, _commentedPids=new Set(), _myCommentVotes={};\n" +
    section(src, '  var _legacyDbComments = [];', '  var _commentsUnsubscribe = null;') +
    section(src, '  function _startCommentsRealtimeListener()', '  function _loadCommentsAndRender()') +
    section(src, '  function _voteCommentNode(', '  function closeCommentModal()') +
    section(src, '  var _commentSubmitting = false;', '  function _timeAgo(date)'),
    other
  );
  other._startCommentsRealtimeListener();
  await settle();
  const otherLocal = () => JSON.parse(other.localStorage.getItem('pdx_local_comments_v3') || '[]');
  check(otherLocal().some(x => x.id === 'lc_old_person_b'), 'another session sees a Firestore politician comment');
  check(otherLocal().filter(x => x.pid === 'person-b' && x.id.startsWith('db_')).length === 2, 'another session sees database politician comments and evidence');
  other._voteCommentNode('lc_old_person_b', 'like');
  await settle();
  check(fsDocs.get('lc_old_person_b').likes === 1 && other.firestoreWrites.length === 0, 'like on a Firestore politician comment goes through the server');
  check(!/onSnapshot/.test(section(src, '  function _startCommentsRealtimeListener()', '  function _loadCommentsAndRender()')), 'politician comments no longer open a Firestore listener');
  // Card counts: one batched server request combines Firestore and database comments.
  const countsCall = async (query = '') => {
    const res = await rawCall('/api/legacy-comments/counts' + query);
    return { status: res.status, data: await res.json() };
  };
  const expected = () => {
    const hidden = new Set(sqlite.prepare("select content_id from pdx_ugc_hidden where kind='chat_message'").all().map(r => r.content_id));
    const all = new Map();
    for (const r of sqlite.prepare('select id, pid from pdx_legacy_comments').all()) all.set(r.id, r.pid);
    for (const [id, d] of fsDocs) if (!all.has(id)) all.set(id, d.pid);
    const out = {};
    for (const [id, pid] of all) if (pid && !hidden.has(id)) out[pid] = (out[pid] || 0) + 1;
    return out;
  };
  const listCalls = () => external.filter(e => e.url.includes('/comments_v2?pageSize=')).length;
  let beforeList = listCalls();
  const allCounts = await countsCall();
  check(allCounts.status === 200, 'counts endpoint answers');
  assert.deepEqual(allCounts.data.counts, expected());
  passed++;
  check(allCounts.data.counts['person-b'] >= 3, 'counts include Firestore and database comments');
  check(listCalls() - beforeList >= 2, 'counts follow Firestore pagination');
  check(external.filter(e => e.url.includes('/comments_v2?pageSize=')).every(e => e.opts.headers.Authorization === 'Bearer test-admin-token'), 'counts read Firestore with server credentials');
  check(!JSON.stringify(allCounts.data).includes('Existing politician comment'), 'counts expose no comment text');

  beforeList = listCalls();
  const subset = await countsCall('?pid=person-b&pid=nobody');
  assert.deepEqual(subset.data.counts, { 'person-b': expected()['person-b'], nobody: 0 });
  passed++;
  check(listCalls() === beforeList, 'repeated count requests use the cache');
  check((await countsCall('?pid=' + 'x'.repeat(201))).status === 400, 'oversized count pid is rejected');

  sqlite.prepare("insert into pdx_ugc_hidden(kind,content_id) values ('chat_message','lc_old_person_b')").run();
  check((await countsCall('?pid=person-b')).data.counts['person-b'] === subset.data.counts['person-b'] - 1, 'hidden comments are removed from cached counts immediately');
  sqlite.prepare("delete from pdx_ugc_hidden where kind='chat_message' and content_id='lc_old_person_b'").run();

  const countPost = await call({ ...base('comment'), pid: 'count-new-person' });
  check(countPost.status === 201, 'comment for a new politician is posted');
  fsDocs.set(countPost.data.comment.id, { pid: 'count-new-person', name: 'Visitor', text: 'New comment', created_at: 1 });
  check((await countsCall('?pid=count-new-person')).data.counts['count-new-person'] === 1, 'posting invalidates cached counts');

  // A fresh browser with no local storage renders the server counts on its cards.
  function countBrowser(pids) {
    const env = environment();
    const chips = pids.map(pid => {
      const span = { textContent: '0' };
      return { pid, span, getAttribute: () => pid, querySelector: () => span };
    });
    const requests = [];
    env.document.querySelectorAll = sel => sel === '[data-comment-pid]' ? chips : [];
    env.db = { collection() { throw new Error('direct Firestore access'); } };
    env._initCommentButtons = () => {};
    env._commentCounts = {};
    env._syncCommentCountToUI = (pid, n) => { env._commentCounts[pid] = n; chips.filter(c => c.pid === pid).forEach(c => { c.span.textContent = n; }); };
    env.fetch = (url, opts) => { requests.push(url); return rawCall(url, opts); };
    vm.runInContext(section(src, '  var _commentCountsServer = null;', '  function _startVotesListener()'), env);
    return { env, chips, requests };
  }
  const fresh = countBrowser(['person-b', 'count-new-person', 'nobody']);
  const first = fresh.env._loadCommentCounts();
  await Promise.all([first, fresh.env._loadCommentCounts()]);
  check(fresh.requests.length === 1 && fresh.requests[0] === '/api/legacy-comments/counts', 'all card counts load in one server request');
  check(Number(fresh.chips[0].span.textContent) === expected()['person-b'], 'fresh browser shows the politician comment count');
  check(Number(fresh.chips[1].span.textContent) === 1 && Number(fresh.chips[2].span.textContent) === 0, 'other cards show their own counts');
  check(fresh.env.localStorage.getItem('pdx_local_comments_v3') === null, 'loading counts does not copy comments into local storage');
  await fresh.env._loadCommentCounts();
  check(fresh.requests.length === 1, 'browser reuses recent counts');
  check(!/_commentsColl\s*\(|db\.collection\(['"]comments_v2['"]\)/.test(src), 'politician comment code has no direct Firestore reads');

  const freshPost = await call({ ...base('comment'), pid: 'count-failure' });
  check(freshPost.status === 201, 'another post invalidates the count cache');
  console.error = () => {};
  firestoreFails = true;
  const failedCounts = await countsCall();
  check(failedCounts.status === 500 && !failedCounts.data.counts, 'failed Firestore count read does not return misleading counts');
  firestoreFails = false;
  console.error = originalError;
  check((await countsCall()).status === 200, 'counts recover after a failed read');

  const reportLookup = await reports.loadContent('chat_message', 'lc_old_person_b', 'Bearer member');
  check(reportLookup && reportLookup.body === 'Existing politician comment', 'reported Firestore comment can be loaded');
  check(external.at(-1).opts.headers.Authorization === 'Bearer test-admin-token', 'report lookup uses server credentials');

  delete process.env.FIREBASE_SERVICE_ACCOUNT;

  const fetchThroughServer = m.fetch;
  m.fetch = async () => { throw new Error('Network unavailable'); };
  me('cf-comment').value = 'Another reasonable comment';
  await m.submitComment();
  check(local().length === 2 && me('cf-error-text').textContent === 'Network unavailable' && m.firestoreWrites.length === 0, 'network failure does not fall back to a direct write');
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
