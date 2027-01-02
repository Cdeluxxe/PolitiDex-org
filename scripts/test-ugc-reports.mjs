#!/usr/bin/env node
// Reports on community comments and other member content reach a moderator,
// who can remove the content or resolve the report.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';
import * as drizzle from 'drizzle-orm';
import { drizzle as proxy } from 'drizzle-orm/pg-proxy';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);
const sqlite = new DatabaseSync(':memory:');
let passed = 0;
function check(cond, msg) { assert.ok(cond, msg); passed++; }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ugc-reports-'));

const db = proxy(async (query, params, method) => {
  const values = [];
  const q = query
    .replace(/::(?:text|int)/g, '')
    .replace(/\$(\d+)/g, (_, n) => { values.push(params[Number(n) - 1]); return '?'; });
  // SQLite does not accept DEFAULT inside INSERT ... VALUES.
  const insertMatch = q.match(/^insert into ("[^"]+") \((.*?)\) values \((.*?)\)(.*)$/s);
  let translated = q;
  if (insertMatch) {
    const cols = insertMatch[2].split(", ");
    const vals = insertMatch[3].split(", ");
    const keep = vals.map((v, i) => i).filter(i => vals[i] !== 'default');
    translated = 'insert into ' + insertMatch[1] + ' (' + keep.map(i => cols[i]).join(', ') + ') values (' +
      keep.map(i => vals[i]).join(', ') + ')' + insertMatch[4];
  }
  const stmt = sqlite.prepare(translated);
  const bound = values.map(v => v instanceof Date ? v.toISOString() : typeof v === 'boolean' ? Number(v) : v);
  try {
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
globalThis.__ugcDb = db;

try {
  const auth = [
    'export async function verifyUser(req) {',
    "  const users = {",
    "    'Bearer member': { uid: 'member', isAnonymous: false, isModerator: false },",
    "    'Bearer member2': { uid: 'member2', isAnonymous: false, isModerator: false },",
    "    'Bearer anon': { uid: 'anon', isAnonymous: true, isModerator: false },",
    "    'Bearer mod': { uid: 'mod', isAnonymous: false, isModerator: true }",
    '  };',
    "  return users[req.headers.get('authorization')] || null;",
    '}'
  ].join('\n');
  async function load(name, entry) {
    const r = await build({
      entryPoints: [path.join(ROOT, entry)],
      bundle: true, write: false, platform: 'node', format: 'cjs', logLevel: 'silent',
      plugins: [{
        name: 'stubs',
        setup(b) {
          b.onResolve({ filter: /db[\\/]index(\.js)?$/ }, () => ({ path: 'db', namespace: 'stub' }));
          b.onResolve({ filter: /db[\\/]firebase-auth(\.js)?$/ }, () => ({ path: 'auth', namespace: 'stub' }));
          b.onLoad({ filter: /.*/, namespace: 'stub' }, (a) => ({
            contents: a.path === 'db' ? 'export const db = globalThis.__ugcDb;' : auth,
            loader: 'js',
          }));
        },
      }],
    });
    const f = path.join(tmp, name + '.cjs');
    fs.writeFileSync(f, r.outputFiles[0].text);
    return require(f);
  }
  const schema = await load('schema', 'db/schema.ts');
  const reports = await load('reports', 'netlify/functions/reports.mts');
  const handler = reports.default;
  const sunlight = await load('sunlight', 'netlify/lib/sunlight-voice-core.mjs');

  const names = ['ceePosts','ceeComments','ceeItemComments','pdxForumThreads','pdxForumReplies','ddPosts','voiceTakes','pdxProposals','ceePromoted'];
  for (const name of names) {
    const table = schema[name];
    const cols = drizzle.getTableColumns(table);
    const defs = Object.values(cols).map(c => '"' + c.name + '"' + (c.name === 'id' ? ' INTEGER PRIMARY KEY' : ''));
    sqlite.exec('CREATE TABLE "' + drizzle.getTableName(table) + '" (' + defs.join(',') + ')');
  }
  const migration = fs.readFileSync(path.join(ROOT, 'netlify/database/migrations/20270101001211_pdx_ugc_reports.sql'), 'utf8');
  sqlite.exec(migration
    .replace(/SERIAL PRIMARY KEY/g, 'INTEGER PRIMARY KEY AUTOINCREMENT')
    .replace(/TIMESTAMPTZ/g, 'TEXT')
    .replace(/DEFAULT NOW\(\)/g, 'DEFAULT CURRENT_TIMESTAMP'));

  function insert(table, row) {
    const keys = Object.keys(row);
    sqlite.prepare('INSERT INTO "' + table + '" (' + keys.map(k => '"' + k + '"').join(',') + ') VALUES (' + keys.map(() => '?').join(',') + ')').run(...keys.map(k => row[k]));
  }
  insert('cee_posts', { id: 1, headline: 'Community evidence', summary: 'Summary', author_uid: 'author-secret', author_name: 'Alice', status: 'active' });
  insert('cee_comments', { id: 1, post_id: 1, body: 'Community comment text', author_uid: 'author-secret', author_name: 'Bob', status: 'active' });
  insert('cee_comments', { id: 2, post_id: 1, body: 'Second comment', author_uid: 'author-secret', author_name: 'Bob', status: 'active' });
  insert('pdx_forum_threads', { id: 1, title: 'Forum title', body: 'Forum body', author_name: 'Alice', status: 'active', reply_count: 1 });
  insert('pdx_forum_replies', { id: 1, thread_id: 1, body: 'Forum reply text', author_name: 'Bob', status: 'active' });
  insert('cee_item_comments', { id: 1, target_id: 'person:x:y', body: 'Thread comment text', author_name: 'Bob', status: 'active' });
  insert('cee_item_comments', { id: 2, target_id: sunlight.commentTarget('ut-statesenate-3'), body: 'Sunlight comment text', author_uid: 'seat-hash-secret', author_name: 'Verified resident', status: 'active' });
  insert('dd_posts', { id: 1, thread_id: 1, user_id: 'district-secret', body: 'District room text' });
  insert('voice_takes', { id: 1, seat_key: 'ut-sd-3', author_hash: 'seat-hash-secret', body: 'District board text' });
  insert('pdx_proposals', { id: 1, title: 'Mandate title', description: 'Mandate text', submitter_name: 'Anonymous', status: 'active' });
  insert('cee_promoted', { id: 1, post_id: null, headline: 'Graduated title', summary: 'Graduated text', contributor_name: 'Alice' });

  const originalFetch = globalThis.fetch;
  let firestoreAuth = null;
  globalThis.fetch = async (url, opts) => {
    firestoreAuth = opts?.headers?.Authorization || null;
    if (String(url).endsWith('/chat_1')) return new Response(JSON.stringify({ fields: { text: { stringValue: 'Chat text' }, name: { stringValue: 'Visitor' } } }), { status: 200 });
    return new Response('{}', { status: 404 });
  };

  async function call(method, route, token, body) {
    const headers = { 'content-type': 'application/json' };
    if (token) headers.authorization = 'Bearer ' + token;
    const res = await handler(new Request('https://politidex.fyi/api/reports' + route, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    }));
    return { status: res.status, data: await res.json() };
  }

  const comment = { kind: 'community_comment', id: '1', reason: 'harassment_or_threat', note: 'Please review' };
  check((await call('POST', '', null, comment)).status === 401, 'signed-out report is refused');
  check((await call('POST', '', 'anon', comment)).status === 401, 'anonymous-account report is refused');
  check((await call('POST', '', 'member', { ...comment, reason: 'made_up' })).status === 400, 'unknown reason is refused');
  check((await call('POST', '', 'member', { ...comment, kind: 'unknown' })).status === 400, 'unknown kind is refused');
  check((await call('POST', '', 'member', { ...comment, id: 999 })).status === 404, 'missing comment is refused');
  check((await call('POST', '', 'member', { kind: 'item_comment', id: 2, reason: 'spam' })).status === 404, 'Sunlight comments are not read through the thread kind');
  check((await call('POST', '', 'member', comment)).status === 200, 'community comment report is stored');
  check((await call('POST', '', 'member', comment)).status === 200, 'repeat report updates the same record');
  check(sqlite.prepare("select count(*) as n from pdx_ugc_reports").get().n === 1, 'one report per member and item');
  check((await call('POST', '', 'member2', { ...comment, reason: 'hate_speech' })).status === 200, 'second member can report hate speech');

  check((await call('GET', '', null)).status === 401, 'signed-out queue is refused');
  check((await call('GET', '', 'member')).status === 403, 'members cannot read the moderator queue');
  check((await call('POST', '/moderate', 'member', { kind: 'community_comment', id: 1, action: 'remove' })).status === 403, 'members cannot moderate');

  let queue = await call('GET', '', 'mod');
  check(queue.status === 200 && queue.data.reports.length === 1, 'reported comment reaches moderator queue');
  check(queue.data.reports[0].content.body === 'Community comment text', 'moderator sees the comment text');
  check(queue.data.reports[0].reports.length === 2, 'queue groups reports for one comment');
  check(sqlite.prepare('select status from cee_comments where id=1').get().status === 'active', 'a report alone does not remove content');

  check((await call('POST', '/moderate', 'mod', { kind: 'community_comment', id: 1, action: 'remove' })).status === 200, 'moderator removes comment');
  check(sqlite.prepare('select status from cee_comments where id=1').get().status === 'removed', 'removed comment is hidden');

  check((await call('POST', '', 'member', { ...comment, id: 2, reason: 'spam' })).status === 200, 'another comment can be reported');
  check((await call('POST', '/moderate', 'mod', { kind: 'community_comment', id: 2, action: 'resolve' })).status === 200, 'moderator resolves report');
  check(sqlite.prepare('select status from cee_comments where id=2').get().status === 'active', 'resolving keeps content');

  const kinds = [
    ['community_post','1','cee_posts'], ['forum_thread','1','pdx_forum_threads'],
    ['forum_reply','1','pdx_forum_replies'], ['item_comment','1','cee_item_comments'],
    ['sunlight_comment','2','cee_item_comments'], ['mandate_proposal','1','pdx_proposals'],
    ['district_post','1',null], ['voice_take','1',null], ['chat_message','chat_1',null],
    ['community_promoted','1',null],
  ];
  for (const [kind,id] of kinds) {
    const r = await call('POST', '', 'member', { kind, id, reason: 'hate_speech' });
    check(r.status === 200, kind + ' can be reported: ' + JSON.stringify(r));
  }
  check(firestoreAuth === 'Bearer member', 'Firestore lookup uses the member token');
  queue = await call('GET', '', 'mod');
  check(queue.data.reports.length === kinds.length && queue.data.reports.every(r => r.content), 'every reported surface reaches the queue with its content');
  const serialized = JSON.stringify(queue.data);
  for (const secret of ['author-secret','district-secret','seat-hash-secret','reporterUid','reporter_uid']) {
    check(!serialized.includes(secret), 'queue does not expose ' + secret);
  }
  check(queue.data.reports.find(r => r.kind === 'sunlight_comment').content.authorName === 'District board member', 'Sunlight author stays anonymous');

  for (const [kind,id,table] of kinds) {
    const r = await call('POST', '/moderate', 'mod', { kind, id, action: 'remove' });
    check(r.status === 200, kind + ' can be removed by moderator');
    if (table) {
      check(sqlite.prepare('select status from "' + table + '" where id=?').get(Number(id)).status === 'removed', kind + ' is marked removed');
    } else {
      check(!!sqlite.prepare('select 1 from pdx_ugc_hidden where kind=? and content_id=?').get(kind,id), kind + ' is hidden');
    }
  }
  check((await call('GET','','mod')).data.reports.length === 0, 'moderated reports leave the open queue');
  check((await call('GET','/hidden-chat',null)).data.ids.join(',') === 'chat_1', 'hidden chat ids are available to readers');
  check((await call('POST','','member',{kind:'district_post',id:1,reason:'spam'})).status === 404, 'hidden district post cannot be reported again');
  check(sqlite.prepare('select reply_count from pdx_forum_threads where id=1').get().reply_count === 0, 'removing a forum reply updates the count');
  globalThis.fetch = originalFetch;

  const read = f => fs.readFileSync(path.join(ROOT,f),'utf8');
  for (const f of ['netlify/functions/district-room.mts','netlify/functions/district-board-voice.mts','netlify/functions/district-voice.mts']) {
    check(read(f).includes('pdx_ugc_hidden'), f + ' excludes content removed by moderators');
  }
  check(read('netlify/functions/district-room.mts').includes('saveReport(viewer'), 'district room reports are stored');
  check(read('district-room.js').includes("openReport('district_post'"), 'district room opens the shared report dialog');
  for (const f of ['mandate-lane.js','submit-evidence.js','like-dislike.js','community-exchange.js']) {
    check(/data-ugc-report(?:=|',)/.test(read(f)), f + ' marks content as reportable');
  }
  const server = read('netlify/lib/ugc-reports.mjs');
  const client = read('ugc-safety.js');
  const existing = read('netlify/functions/community.mts').match(/const FLAG_REASONS = new Set\(\[([\s\S]*?)\]\)/)[1];
  const reasons = [...existing.matchAll(/"([a-z_]+)"/g)].map(m => m[1]);
  check(reasons.includes('harassment_or_threat') && reasons.includes('hate_speech'), 'existing reasons include harassment and hate speech');
  for (const reason of reasons) {
    check(server.includes('"' + reason + '"') && client.includes("key: '" + reason + "'"), reason + ' is offered and accepted');
  }
  console.log('✓ ugc-reports: ' + passed + ' checks passed');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
