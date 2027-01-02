#!/usr/bin/env node
// Firestore rules checks for docs/firestore.rules against a local Firestore emulator.
// Skips when FIRESTORE_EMULATOR_HOST is not set or @firebase/rules-unit-testing is not installed.
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8089 node scripts/test-firestore-rules.mjs
import path from 'node:path';
import fs from 'node:fs';
if (!process.env.FIRESTORE_EMULATOR_HOST) { console.log('firestore rules: skipped (FIRESTORE_EMULATOR_HOST not set)'); process.exit(0); }
try { await import('@firebase/rules-unit-testing'); } catch { console.log('firestore rules: skipped (@firebase/rules-unit-testing not installed)'); process.exit(0); }

const { initializeTestEnvironment, assertSucceeds, assertFails } = await import('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc, deleteDoc, collection, getDocs } = await import('firebase/firestore');
const rules = fs.readFileSync(process.argv[2] || path.resolve(import.meta.dirname, '..', 'docs/firestore.rules'), 'utf8');
const env = await initializeTestEnvironment({
  projectId: 'demo-politidex-rules',
  firestore: { rules, host: process.env.FIRESTORE_EMULATOR_HOST.split(':')[0], port: Number(process.env.FIRESTORE_EMULATOR_HOST.split(':')[1]) },
});
let passed = 0, failed = 0;
async function ok(p, msg) { try { await assertSucceeds(p); passed++; } catch (e) { failed++; console.log('FAIL (should allow):', msg, e.message?.slice(0, 120)); } }
async function no(p, msg) { try { await assertFails(p); passed++; } catch (e) { failed++; console.log('FAIL (should deny):', msg); } }

await env.clearFirestore();
await env.withSecurityRulesDisabled(async (ctx) => {
  const d = ctx.firestore();
  await setDoc(doc(d, 'users/alice'), { favorites: ['x'] });
  await setDoc(doc(d, 'users/alice/votes/p1'), { type: 'like' });
  await setDoc(doc(d, 'users/alice/comments/c1'), { pid: 'p1' });
  await setDoc(doc(d, 'userTeams/alice'), { team: ['x'] });
  await setDoc(doc(d, 'userTeams/alice/teams/main'), { name: 'main' });
  await setDoc(doc(d, 'userNotes/alice'), { note: 'n' });
  await setDoc(doc(d, 'followMoney/alice'), { politicians: ['x'] });
  await setDoc(doc(d, 'votes/p1'), { likes: 3, dislikes: 1 });
  await setDoc(doc(d, 'claims/c1'), { claim: 'c' });
  await setDoc(doc(d, 'comments_v2/m1'), { text: 'hi' });
  await setDoc(doc(d, 'politicians/p1'), { name: 'P' });
});

const alice = env.authenticatedContext('alice', { email: 'alice@example.com', email_verified: true }).firestore();
const bob = env.authenticatedContext('bob', { email: 'bob@example.com', email_verified: true }).firestore();
const guest = env.authenticatedContext('guest1', { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const anon = env.unauthenticatedContext().firestore();
const curator = env.authenticatedContext('admin', { email: 'Cdeluxxe@gmail.com', email_verified: true }).firestore();
const fakeCurator = env.authenticatedContext('mallory', { email: 'cdeluxxe@gmail.com', email_verified: false }).firestore();

// Owner allowed
await ok(getDoc(doc(alice, 'users/alice')), 'owner reads users doc');
await ok(setDoc(doc(alice, 'users/alice'), { favorites: ['y'], team_ballot: { a: 'b' }, voter_location: { state: 'UT' } }, { merge: true }), 'owner writes users doc');
await ok(getDocs(collection(alice, 'users/alice/votes')), 'owner lists own votes');
await ok(setDoc(doc(alice, 'users/alice/votes/p2'), { type: 'dislike', timestamp: new Date() }), 'owner saves own vote');
await ok(getDocs(collection(alice, 'users/alice/comments')), 'owner lists own comments');
await ok(getDoc(doc(alice, 'userTeams/alice')), 'owner reads teams');
await ok(setDoc(doc(alice, 'userTeams/alice'), { mainTeamId: 'main' }, { merge: true }), 'owner writes teams');
await ok(getDocs(collection(alice, 'userTeams/alice/teams')), 'owner lists saved teams');
await ok(setDoc(doc(alice, 'userTeams/alice/teams/t2'), { name: 'Second', ownerUid: 'alice', slots: {} }), 'owner saves a team');
await ok(deleteDoc(doc(alice, 'userTeams/alice/teams/t2')), 'owner deletes a team');
await ok(setDoc(doc(alice, 'userNotes/alice'), { note: 'm' }), 'owner writes notes');
await ok(getDoc(doc(alice, 'followMoney/alice')), 'owner reads followMoney');

// Guest session owns its own team doc
await ok(setDoc(doc(guest, 'userTeams/guest1'), { team: ['z'] }, { merge: true }), 'guest writes own team');

// Validation
await no(setDoc(doc(alice, 'users/alice/votes/p3'), { type: 'maybe' }), 'invalid vote type');
await no(setDoc(doc(alice, 'users/alice/teams/x'), { a: 1 }), 'unknown subcollection under users');
const big = {}; for (let i = 0; i < 61; i++) big['k' + i] = i;
await no(setDoc(doc(alice, 'users/alice'), big), 'oversized users doc');
await no(setDoc(doc(alice, 'userTeams/alice/teams/t3'), { ownerUid: 'bob' }), 'team claiming another owner');
await no(setDoc(doc(alice, 'followMoney/alice'), { politicians: 'x' }), 'followMoney politicians not a list');

// Other user denied
for (const path of ['users/alice', 'users/alice/votes/p1', 'users/alice/comments/c1', 'userTeams/alice', 'userTeams/alice/teams/main', 'userNotes/alice', 'followMoney/alice']) {
  await no(getDoc(doc(bob, path)), 'other user reads ' + path);
  await no(setDoc(doc(bob, path), { hacked: true }, { merge: true }), 'other user writes ' + path);
  await no(getDoc(doc(guest, path)), 'guest reads ' + path);
}

// Signed-out denied
for (const path of ['users/alice', 'users/alice/votes/p1', 'userTeams/alice', 'userNotes/alice', 'followMoney/alice']) {
  await no(getDoc(doc(anon, path)), 'signed-out reads ' + path);
  await no(setDoc(doc(anon, path), { hacked: true }, { merge: true }), 'signed-out writes ' + path);
}

// Shared collections locked for every browser
for (const [who, d] of [['owner', alice], ['guest', guest], ['signed-out', anon], ['curator', curator]]) {
  for (const path of ['votes/p1', 'claims/c1', 'comments_v2/m1']) {
    await no(getDoc(doc(d, path)), who + ' reads ' + path);
    await no(setDoc(doc(d, path), { likes: 99 }, { merge: true }), who + ' writes ' + path);
  }
  await no(getDocs(collection(d, 'votes')), who + ' lists votes');
  await no(getDocs(collection(d, 'claims')), who + ' lists claims');
}

// Politicians
await ok(getDoc(doc(anon, 'politicians/p1')), 'anyone reads politicians');
await ok(setDoc(doc(curator, 'politicians/p1'), { name: 'Q' }, { merge: true }), 'curator writes politician');
await no(setDoc(doc(alice, 'politicians/p1'), { name: 'hacked' }, { merge: true }), 'member writes politician');
await no(setDoc(doc(guest, 'politicians/p1'), { name: 'hacked' }, { merge: true }), 'guest writes politician');
await no(setDoc(doc(fakeCurator, 'politicians/p1'), { name: 'hacked' }, { merge: true }), 'unverified curator email writes politician');
await no(deleteDoc(doc(bob, 'politicians/p1')), 'member deletes politician');
await no(setDoc(doc(anon, 'politicians/p2'), { name: 'new' }), 'signed-out writes politician');

// Unknown collection closed
await no(getDoc(doc(alice, 'secrets/x')), 'unknown collection');

await env.cleanup();
console.log(`rules: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
