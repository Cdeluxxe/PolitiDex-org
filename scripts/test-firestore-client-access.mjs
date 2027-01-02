#!/usr/bin/env node
// Shared votes (politician likes/dislikes, mandate agenda votes) and community
// claims go through server endpoints, and browsers no longer touch the
// Firestore "votes" or "claims" collections. Private per-user data keeps its
// owner-only paths, which docs/firestore.rules opens to the owner.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { generateKeyPairSync } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { build } from 'esbuild';
import { drizzle as proxy } from 'drizzle-orm/pg-proxy';

const ROOT = path.resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fs-access-'));
const sqlite = new DatabaseSync(':memory:');
let passed = 0;
const check = (c, m) => { assert.ok(c, m); passed++; };
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');

globalThis.__fsDb = proxy(async (query, params, method) => {
  const values = [];
  const q = query.replace(/greatest\(/gi, 'max(').replace(/\$(\d+)/g, (_, n) => { values.push(params[Number(n) - 1]); return '?'; });
  const bound = values.map(v => v instanceof Date ? v.toISOString() : v);
  const stmt = sqlite.prepare(q);
  if (method === 'all') { stmt.setReturnArrays(true); return { rows: stmt.all(...bound) }; }
  if (/returning/i.test(q)) { stmt.setReturnArrays(true); return { rows: stmt.all(...bound) }; }
  stmt.run(...bound); return { rows: [] };
});
globalThis.__fsLimited = false;

for (const file of ['20270101001213_pdx_shared_votes.sql', '20270101001214_pdx_claims.sql']) {
  sqlite.exec(read('netlify/database/migrations/' + file).replace(/TIMESTAMPTZ/g, 'TEXT').replace(/DEFAULT NOW\(\)/g, 'DEFAULT CURRENT_TIMESTAMP'));
}

const stubs = {
  db: 'export const db = globalThis.__fsDb;',
  auth: `export async function verifyUser(req) {
    const a = req.headers.get('authorization');
    if (a === 'Bearer member') return { uid: 'member', name: 'Member', isAnonymous: false };
    if (a === 'Bearer guest') return { uid: 'guest', name: 'Guest', isAnonymous: true };
    return null;
  }`,
  rate: [
    "export function clientIp() { return '127.0.0.1'; }",
    'export async function checkLimits() { return { ok: !globalThis.__fsLimited, retryAfter: 10 }; }',
    "export function tooManyRequests() { return new Response(JSON.stringify({ error: 'Too many requests' }), { status: 429 }); }",
  ].join('\n'),
};
async function load(name, entry) {
  const result = await build({
    entryPoints: [path.join(ROOT, entry)], bundle: true, write: false, platform: 'node', format: 'cjs', logLevel: 'silent',
    plugins: [{ name: 'stubs', setup(b) {
      b.onResolve({ filter: /db[\\/]index(\.js)?$/ }, () => ({ path: 'db', namespace: 'stub' }));
      b.onResolve({ filter: /db[\\/]firebase-auth(\.js)?$/ }, () => ({ path: 'auth', namespace: 'stub' }));
      b.onResolve({ filter: /rate-limit(\.(js|ts))?$/ }, () => ({ path: 'rate', namespace: 'stub' }));
      b.onLoad({ filter: /.*/, namespace: 'stub' }, a => ({ contents: stubs[a.path], loader: 'js' }));
    } }],
  });
  const f = path.join(tmp, name + '.cjs');
  fs.writeFileSync(f, result.outputFiles[0].text);
  return require(f);
}

const votesFn = await load('votes', 'netlify/functions/shared-votes.mts');
const claimsFn = await load('claims', 'netlify/functions/claims.mts');
check(votesFn.config.path.includes('/api/shared-votes'), 'shared votes route registered');
check(['/api/claims', '/api/claims/*', '/api/submit-claim'].every(p => claimsFn.config.path.includes(p)), 'claims routes registered');

// Fake Firestore REST.
const fsVotes = { trump: { likes: 5, dislikes: 2 }, 'agenda-budget': { likes: 1, dislikes: 0 } };
const fsClaims = [{ id: 'c1', uid: 'someone', politician: 'Sen. X', verdict: 'Broken', claim: 'Said one thing', evidenceUrl: 'https://example.com/a', displayName: 'Pat', likes: 2, dislikes: 0, createdAt: '2026-12-30T00:00:00Z' }];
const calls = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init = {}) => {
  const u = String(input);
  if (u.startsWith('https://oauth2.googleapis.com/token')) return Response.json({ access_token: 'admin-token', expires_in: 3600 });
  if (!u.startsWith('https://firestore.googleapis.com/')) return realFetch(input, init);
  calls.push({ u, auth: init.headers?.Authorization || init.headers?.authorization, method: init.method || 'GET', body: init.body });
  const base = '/documents/';
  const rest = decodeURIComponent(u.slice(u.indexOf('/documents') + '/documents'.length)).replace(/^\//, '');
  if (rest.startsWith('votes?') || rest === 'votes') {
    return Response.json({ documents: Object.entries(fsVotes).map(([id, v]) => ({ name: 'documents/votes/' + id, fields: { likes: { integerValue: String(v.likes) }, dislikes: { integerValue: String(v.dislikes) } } })) });
  }
  if (rest.startsWith('votes/')) {
    const id = rest.slice(6).split('?')[0];
    if ((init.method || 'GET') === 'PATCH') {
      const b = JSON.parse(init.body);
      fsVotes[id] = { likes: Number(b.fields.likes.integerValue), dislikes: Number(b.fields.dislikes.integerValue) };
      return Response.json({});
    }
    if (!fsVotes[id]) return new Response('{}', { status: 404 });
    return Response.json({ name: 'documents/votes/' + id, fields: { likes: { integerValue: String(fsVotes[id].likes) }, dislikes: { integerValue: String(fsVotes[id].dislikes) } } });
  }
  if (rest === ':runQuery') return Response.json(fsClaims.map(c => ({ document: claimDoc(c) })));
  if (rest === 'claims') {
    const b = JSON.parse(init.body);
    const c = { id: 'new' + (fsClaims.length + 1), uid: b.fields.uid.stringValue, politician: b.fields.politician.stringValue, verdict: b.fields.verdict.stringValue, claim: b.fields.claim.stringValue, evidenceUrl: b.fields.evidenceUrl.stringValue, displayName: b.fields.displayName.stringValue, likes: 0, dislikes: 0, createdAt: b.fields.createdAt.timestampValue };
    fsClaims.push(c);
    return Response.json(claimDoc(c));
  }
  if (rest.startsWith('claims/')) {
    const id = rest.slice(7).split('?')[0];
    const c = fsClaims.find(x => x.id === id);
    if (!c) return new Response('{}', { status: 404 });
    if (init.method === 'PATCH') {
      const b = JSON.parse(init.body);
      for (const k of ['likes', 'dislikes']) if (b.fields[k]) c[k] = Number(b.fields[k].integerValue);
    }
    return Response.json(claimDoc(c));
  }
  return new Response('{}', { status: 404 });
};
function claimDoc(c) {
  return { name: 'documents/claims/' + c.id, fields: {
    uid: { stringValue: c.uid }, politician: { stringValue: c.politician }, verdict: { stringValue: c.verdict },
    claim: { stringValue: c.claim }, evidenceUrl: { stringValue: c.evidenceUrl }, displayName: { stringValue: c.displayName },
    likes: { integerValue: String(c.likes) }, dislikes: { integerValue: String(c.dislikes) }, createdAt: { timestampValue: c.createdAt },
  } };
}

const req = (url, method = 'GET', body, headers = {}) => new Request('https://politidex.fyi' + url, {
  method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined,
});
const previewReq = (url, method = 'GET', body, headers = {}) => new Request('https://deploy-preview-9999--politidex-org.netlify.app' + url, {
  method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined,
});

// ── Preview (no service account): database fallback ──
delete process.env.FIREBASE_SERVICE_ACCOUNT;
const MEMBER = { authorization: 'Bearer member' };
for (const headers of [{}, { authorization: 'Bearer guest' }, { authorization: 'Bearer expired' }]) {
  const blocked = await votesFn.default(previewReq('/api/shared-votes', 'POST', { pid: 'trump', likes: 1, dislikes: 0, uid: 'member' }, headers));
  check(blocked.status === 401 && (await blocked.json()).error === 'Sign in to do that.', 'shared votes reject guests: ' + JSON.stringify(headers));
}
check(sqlite.prepare('select count(*) as n from pdx_shared_votes').get().n === 0, 'blocked shared votes store nothing');
let res = await votesFn.default(previewReq('/api/shared-votes', 'POST', { pid: 'trump', likes: 1, dislikes: 0 }, MEMBER));
check(res.status === 200 && (await res.json()).likes === 1, 'preview vote creates tally');
res = await votesFn.default(previewReq('/api/shared-votes', 'POST', { pid: 'trump', likes: -1, dislikes: 1 }, MEMBER));
let body = await res.json();
check(body.likes === 0 && body.dislikes === 1, 'preview vote applies switch');
res = await votesFn.default(previewReq('/api/shared-votes', 'POST', { pid: 'trump', likes: -1, dislikes: 0 }, MEMBER));
check((await res.json()).likes === 0, 'tally never goes below zero');
res = await votesFn.default(previewReq('/api/shared-votes'));
body = await res.json();
check(body.store === 'db' && body.votes.trump.dislikes === 1, 'preview batched read returns all tallies');
check(calls.length === 0, 'preview never calls Firestore');

for (const badBody of [{ pid: 'a/b', likes: 1 }, { pid: 'trump', likes: 2 }, { pid: 'trump', likes: 0, dislikes: 0 }, { pid: 'trump', likes: 0.5 }, { likes: 1 }]) {
  res = await votesFn.default(previewReq('/api/shared-votes', 'POST', badBody, MEMBER));
  check(res.status === 400, 'rejects invalid vote ' + JSON.stringify(badBody));
}
globalThis.__fsLimited = true;
res = await votesFn.default(previewReq('/api/shared-votes', 'POST', { pid: 'trump', likes: 1 }, MEMBER));
check(res.status === 429, 'vote writes are rate limited');
globalThis.__fsLimited = false;

// Claims on preview
const claimBody = { politician: 'Sen. X', verdict: 'Kept', claim: 'Promised to vote for the bill', evidenceUrl: 'https://example.com/e', displayName: 'Pat' };
res = await claimsFn.default(previewReq('/api/submit-claim', 'POST', claimBody));
check(res.status === 401, 'claim submit requires sign-in');
res = await claimsFn.default(previewReq('/api/submit-claim', 'POST', claimBody, { authorization: 'Bearer guest' }));
check(res.status === 401, 'anonymous guest cannot submit a claim');
res = await claimsFn.default(previewReq('/api/submit-claim', 'POST', { ...claimBody, evidenceUrl: 'javascript:alert(1)' }, { authorization: 'Bearer member' }));
check(res.status === 400, 'claim evidence must be an http(s) link');
res = await claimsFn.default(previewReq('/api/submit-claim', 'POST', { ...claimBody, claim: '' }, { authorization: 'Bearer member' }));
check(res.status === 400, 'claim text required');
res = await claimsFn.default(previewReq('/api/submit-claim', 'POST', claimBody, { authorization: 'Bearer member' }));
check(res.status === 201, 'member submits a claim on preview');
const savedClaim = (await res.json()).claim;
check(savedClaim.id.startsWith('db_') && !('uid' in savedClaim), 'preview claim stored in database and uid not exposed');
res = await claimsFn.default(previewReq('/api/claims'));
body = await res.json();
check(body.claims.length === 1 && body.claims[0].id === savedClaim.id && !('uid' in body.claims[0]), 'preview claim list reads database');
res = await claimsFn.default(previewReq('/api/claims/vote', 'POST', { id: savedClaim.id, vote: 'like' }));
check(res.status === 401, 'claim vote requires sign-in');
res = await claimsFn.default(previewReq('/api/claims/vote', 'POST', { id: savedClaim.id, vote: 'like' }, { authorization: 'Bearer member' }));
check(res.status === 200 && (await res.json()).likes === 1, 'member votes on a preview claim');

// ── Production: Firestore through the service account ──
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
process.env.FIREBASE_SERVICE_ACCOUNT = JSON.stringify({ client_email: 'svc@example.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }) });
calls.length = 0;
res = await votesFn.default(req('/api/shared-votes'));
body = await res.json();
check(body.store === 'fs' && body.votes.trump.likes === 5 && body.votes['agenda-budget'].likes === 1, 'production batched read comes from Firestore votes');
check(calls.length > 0 && calls.every(c => c.auth === 'Bearer admin-token'), 'Firestore reads use server credentials');
res = await votesFn.default(req('/api/shared-votes?pid=nobody'));
check((await res.json()).votes.nobody.likes === 0, 'unknown id reads as zero');
for (const headers of [{}, { authorization: 'Bearer guest' }, { authorization: 'Bearer expired' }]) {
  const blocked = await votesFn.default(req('/api/shared-votes', 'POST', { pid: 'trump', likes: 1 }, headers));
  check(blocked.status === 401, 'Firestore shared votes reject guests: ' + JSON.stringify(headers));
}
res = await votesFn.default(req('/api/shared-votes', 'POST', { pid: 'trump', likes: 1, dislikes: -1 }, MEMBER));
body = await res.json();
check(body.likes === 6 && body.dislikes === 1 && fsVotes.trump.likes === 6, 'production vote updates Firestore');
res = await votesFn.default(req('/api/shared-votes', 'POST', { pid: 'newperson', likes: 1 }, MEMBER));
check((await res.json()).likes === 1 && fsVotes.newperson.likes === 1, 'first vote creates the Firestore tally');
res = await votesFn.default(req('/api/shared-votes'));
check((await res.json()).votes.trump.likes === 6, 'write clears the cached read');

res = await claimsFn.default(req('/api/claims'));
body = await res.json();
check(body.store === 'fs' && body.claims[0].id === 'c1' && !('uid' in body.claims[0]), 'production claims list comes from Firestore without uids');
res = await claimsFn.default(req('/api/submit-claim', 'POST', claimBody, { authorization: 'Bearer member' }));
body = await res.json();
check(res.status === 201 && fsClaims.some(c => c.uid === 'member' && c.claim === claimBody.claim), 'production claim is written to Firestore with the verified uid');
res = await claimsFn.default(req('/api/claims/vote', 'POST', { id: 'c1', vote: 'dislike' }, { authorization: 'Bearer member' }));
check((await res.json()).dislikes === 1 && fsClaims[0].dislikes === 1, 'production claim vote updates Firestore');
res = await claimsFn.default(req('/api/submit-claim', 'POST', { ...claimBody, claim: 'kill yourself' }, { authorization: 'Bearer member' }));
check(res.status === 400, 'content filter rejects abusive claim text');
delete process.env.FIREBASE_SERVICE_ACCOUNT;

// ── Client code no longer touches shared Firestore collections ──
const ld = read('like-dislike.js'), ml = read('mandate-lane.js'), ix = read('index.html');
check(!/db\.collection\('votes'\)/.test(ld), 'like-dislike.js does not read or write Firestore votes');
check(!/onSnapshot/.test(ld.slice(ld.indexOf('function _startVotesListener'), ld.indexOf('function initDirLikes'))), 'votes loader opens no listeners');
check(ld.includes("window.PDXPostAuth.post('/api/shared-votes'"), 'like-dislike.js uses the shared votes endpoint');
check(ld.includes("collection('users').doc(user.uid).collection('votes')"), 'personal vote history still saves to the owner path');
check(!/collection\('votes'\)/.test(ml) && ml.includes("/api/shared-votes"), 'mandate agenda votes use the server');
check(!/collection\('claims'\)/.test(ix), 'index.html does not touch Firestore claims');
check(ix.includes("fetch('/api/claims'") && ix.includes("/api/claims/vote") && ix.includes("'/api/submit-claim'"), 'claims list, vote and submit use the server');
check(!/\/api\/votes['"`?]/.test(ld + ml), 'retired /api/votes path is not revived');

// Private paths match the proposed rules.
const rules = read('docs/firestore.rules');
for (const p of ['/users/{uid}', '/votes/{politicianId}', '/comments/{commentId}', '/userTeams/{uid}', '/teams/{teamId}', '/userNotes/{uid}', '/followMoney/{uid}']) {
  check(rules.includes('match ' + p), 'rules cover ' + p);
}
check(/match \/votes\/\{voteId\} \{\s*allow read, write: if false;/.test(rules), 'rules keep shared votes closed');
check(/match \/claims\/\{claimId\} \{\s*allow read, write: if false;/.test(rules), 'rules keep claims closed');
check(rules.includes('allow write: if isCurator();'), 'politician writes limited to the curator');
check(!/allow write: if request\.auth != null;/.test(rules), 'no signed-in-anyone write remains');

console.log(`firestore client access: ${passed} checks passed`);
