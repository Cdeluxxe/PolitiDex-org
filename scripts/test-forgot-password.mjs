#!/usr/bin/env node
// test-forgot-password.mjs — every email/password sign-in offers a password
// reset, and the reset never reveals whether an account exists.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let passed = 0;
const failures = [];
const ok = (cond, msg) => { if (cond) passed++; else failures.push(msg); };
const must = (cond, msg) => {
  if (cond) { passed++; return; }
  console.error('\n✗ forgot-password: STALE HARNESS — ' + msg + '\n');
  process.exit(2);
};
const HUB = read('compare-hub.js');
const NEUTRAL = 'If an account exists for that email, we sent a reset link. Check your spam or promotions folder too. If you usually sign in with Google, use the Google Sign-In button instead, since that account has no password to reset. If nothing arrives, make sure you entered the same email you signed up with.';

function block(src, startMarker, endMarker) {
  const a = src.indexOf(startMarker);
  const b = src.indexOf(endMarker, a + startMarker.length);
  must(a >= 0 && b > a, 'missing block between ' + startMarker + ' and ' + endMarker);
  return src.slice(a, b);
}
const AUTH = block(HUB, '    function openAuthModal() {', '    // ── ONE IN-FLIGHT GOOGLE SIGN-IN');

const tracked = execFileSync('git', ['ls-files', '*.html'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  .split('\n').filter(Boolean);
const shells = tracked.filter((f) => read(f).includes('id="auth-password"'));
must(shells.length >= 3, 'expected the sign-in modal in index.html, align.html and tracker.html');

for (const f of shells) {
  const html = read(f);
  const modal = block(html, '<div id="auth-overlay"', '<!-- ═══════════════════ COMMENT MODAL');
  const link = /<a id="auth-forgot-link"[^>]*>Forgot password\?<\/a>/.exec(modal);
  ok(!!link, f + ': Forgot password? link is missing');
  ok(!!link && link[0].includes('onclick="event.preventDefault();openPasswordReset();"'), f + ': link does not open the reset form');
  const pw = modal.indexOf('id="auth-password"');
  ok(pw >= 0 && !!link && link.index > pw && link.index < modal.indexOf('id="auth-submit-btn"'),
    f + ': link is not directly under the password field');
  ok(/<form id="auth-reset-form"[^>]*onsubmit="event\.preventDefault\(\);submitPasswordReset\(\);"/.test(modal),
    f + ': reset form does not submit to the handler');
  for (const id of ['auth-email', 'auth-password', 'auth-reset-email']) {
    ok(modal.includes('<label for="' + id + '"'), f + ': ' + id + ' has no label');
  }
  ok(/<p id="auth-reset-status"[^>]*role="status" aria-live="polite"/.test(modal), f + ': reset message is not a live region');
  ok(html.includes('<script src="/compare-hub.js"><\/script>'), f + ': shared auth script is not loaded');
}
for (const n of ['openPasswordReset', 'backToSignInFromReset', 'submitPasswordReset']) {
  ok(HUB.includes('window.' + n + ' = ' + n + ';'), n + ' is not exposed to the page');
}

function element(id) {
  const classes = new Set();
  const attrs = {};
  return {
    id, value: '', textContent: '', disabled: false, style: {}, validity: { typeMismatch: false },
    classList: {
      add: (c) => classes.add(c), remove: (c) => classes.delete(c), contains: (c) => classes.has(c),
      toggle: (c, on) => { if (on) classes.add(c); else classes.delete(c); },
    },
    setAttribute: (k, v) => { attrs[k] = String(v); },
    removeAttribute: (k) => { delete attrs[k]; },
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
  };
}

function harness() {
  const nodes = {};
  const get = (id) => nodes[id] || (nodes[id] = Object.assign(element(id), { focus() { ctx.document.activeElement = id; } }));
  const calls = [];
  let behavior = () => Promise.resolve();
  const ctx = {
    document: { getElementById: get, activeElement: null, body: { style: {} } },
    window: {},
    auth: {
      sendPasswordResetEmail(email, settings) {
        calls.push({ email, settings });
        return behavior();
      },
    },
    requestAnimationFrame: () => {},
    setTimeout: () => {},
    _googleInFlight: null,
    _googleBtnBusy: () => {},
    Promise,
    console,
  };
  vm.createContext(ctx);
  vm.runInContext(AUTH + '\nglobalThis.api = { openAuthModal, closeAuthModal, toggleAuthMode, openPasswordReset, backToSignInFromReset, submitPasswordReset };', ctx);
  get('auth-reset-form').classList.add('hidden');
  ctx.api.openAuthModal();
  return {
    ctx, get, calls, api: ctx.api,
    set: (fn) => { behavior = fn; },
    status: () => get('auth-reset-status').textContent,
  };
}

const flush = async () => { for (let i = 0; i < 10; i++) await new Promise((r) => setImmediate(r)); };
const fail = (code) => () => Promise.reject(Object.assign(new Error('Firebase: Error (' + code + ').'), { code }));

{
  const h = harness();
  ok(!h.get('auth-forgot-wrap').classList.contains('hidden'), 'sign-in shows the reset link');
  h.api.toggleAuthMode();
  ok(h.get('auth-forgot-wrap').classList.contains('hidden'), 'account creation hides the reset link');
  h.api.toggleAuthMode();
  ok(!h.get('auth-forgot-wrap').classList.contains('hidden'), 'returning to sign-in shows the reset link');

  h.get('auth-email').value = '  reader@example.com ';
  h.api.openPasswordReset();
  ok(h.get('auth-reset-email').value === 'reader@example.com', 'reset email is prefilled');
  ok(h.ctx.document.activeElement === 'auth-reset-email', 'opening reset focuses the email field');
  ok(!h.get('auth-reset-form').classList.contains('hidden') && h.get('auth-form-wrap').classList.contains('hidden'),
    'reset form replaces the sign-in form');
  h.api.submitPasswordReset();
  await flush();
  ok(h.calls.length === 1 && h.calls[0].email === 'reader@example.com', 'Firebase sendPasswordResetEmail is called with the email');
  ok(h.calls[0]?.settings === undefined, 'reset is sent without a continue URL, which Firebase rejected with UNAUTHORIZED_DOMAIN');
  ok(h.status() === NEUTRAL, 'success shows the neutral confirmation');
  ok(!h.get('auth-reset-submit').disabled, 'submit is enabled again after sending');

  h.get('auth-reset-email').value = 'other@example.com';
  h.api.backToSignInFromReset();
  ok(h.get('auth-reset-form').classList.contains('hidden') && !h.get('auth-form-wrap').classList.contains('hidden'),
    'back returns to sign-in');
  ok(h.get('auth-email').value === 'other@example.com', 'back keeps the email');
  ok(h.ctx.document.activeElement === 'auth-forgot-link', 'back restores focus to the link');
  h.api.openAuthModal();
  h.api.openPasswordReset();
  ok(h.get('auth-reset-email').value === '' && h.status() === '', 'a fresh modal starts with an empty reset form');
}

for (const bad of ['', '   ', 'reader', 'reader@', 'reader@example', 'a b@example.com']) {
  const h = harness();
  h.api.openPasswordReset();
  h.get('auth-reset-email').value = bad;
  h.api.submitPasswordReset();
  await flush();
  ok(h.calls.length === 0, 'invalid email is not sent: ' + JSON.stringify(bad));
  ok(h.status().length > 0 && h.get('auth-reset-email').getAttribute('aria-invalid') === 'true',
    'invalid email is explained: ' + JSON.stringify(bad));
  ok(h.ctx.document.activeElement === 'auth-reset-email', 'invalid email focuses the field');
}

const cases = [
  ['auth/user-not-found', NEUTRAL],
  ['auth/user-disabled', NEUTRAL],
  ['auth/invalid-email', /email address doesn't look right/],
  ['auth/missing-email', /email address doesn't look right/],
  ['auth/too-many-requests', /Too many attempts/],
  ['auth/network-request-failed', /Check your connection/],
  ['auth/internal-error', /couldn't send a reset link/],
];
for (const [code, expected] of cases) {
  const h = harness();
  h.api.openPasswordReset();
  h.get('auth-reset-email').value = 'reader@example.com';
  h.set(fail(code));
  h.api.submitPasswordReset();
  await flush();
  const msg = h.status();
  ok(typeof expected === 'string' ? msg === expected : expected.test(msg), code + ' message: ' + msg);
  ok(!/auth\/|firebase:|no account|disabled/i.test(msg), code + ' does not leak details');
  ok(!h.get('auth-reset-submit').disabled, code + ' re-enables the button');
}

{
  const h = harness();
  h.api.openPasswordReset();
  h.get('auth-reset-email').value = 'reader@example.com';
  let resolve;
  h.set(() => new Promise((r) => { resolve = r; }));
  h.api.submitPasswordReset();
  h.api.submitPasswordReset();
  await flush();
  ok(h.calls.length === 1 && h.get('auth-reset-submit').disabled, 'double submission sends one email');
  h.api.closeAuthModal();
  h.api.openAuthModal();
  resolve();
  await flush();
  ok(h.get('auth-reset-form').classList.contains('hidden') && h.status() === '', 'reopening restores sign-in and drops a stale reply');
}

{
  const h = harness();
  h.api.openPasswordReset();
  h.get('auth-reset-email').value = 'reader@example.com';
  delete h.ctx.auth.sendPasswordResetEmail;
  h.api.submitPasswordReset();
  await flush();
  ok(/couldn't send a reset link/.test(h.status()), 'unavailable sign-in service shows a plain error');
}

if (failures.length) {
  console.error('\n✗ forgot password: ' + failures.length + ' failure(s)');
  failures.forEach((f) => console.error('  · ' + f));
  process.exit(1);
}
console.log('\n✓ forgot password: all ' + passed + ' assertions passed — every sign-in modal offers a reset link, the reset is sent through Firebase, and no reply reveals whether an account exists');
