#!/usr/bin/env node
// Write endpoints that had no rate limit now throttle writes per account and IP.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
const ROOT = path.resolve(import.meta.dirname, '..');
let n = 0;
for (const f of ['community', 'forum', 'threads', 'district-room', 'reports', 'blocks']) {
  const src = fs.readFileSync(path.join(ROOT, 'netlify/functions/' + f + '.mts'), 'utf8');
  assert.ok(src.includes('from "../lib/rate-limit.js"'), f + ' imports the rate limiter');
  assert.ok(src.includes('checkLimits("' + f + ':write"'), f + ' limits writes');
  assert.ok(src.includes('tooManyRequests(decision.retryAfter)'), f + ' answers 429');
  n += 3;
}
// Admin endpoints stay curator-only.
for (const f of fs.readdirSync(path.join(ROOT, 'netlify/functions')).filter(f => /admin/.test(f) && f.endsWith('.mts'))) {
  const src = fs.readFileSync(path.join(ROOT, 'netlify/functions', f), 'utf8');
  assert.ok(src.includes('requireAdmin('), f + ' requires the curator');
  n++;
}
console.log('write endpoint rate limits: ' + n + ' checks passed');
