// A profile must not reload itself when the tab becomes visible again,
// when Compass is merely missing, or when a service worker takes control.
import { readFileSync } from 'node:fs';
import { chromium } from '/tmp/pw-tools/node_modules/playwright-core/index.mjs';

let failed = 0;
function ok(cond, msg) {
  if (cond) console.log('ok', msg);
  else { failed++; console.error('FAIL', msg); }
}

for (const file of ['person.html', 'index.html', 'issue.html']) {
  const src = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
  const sw = src.slice(src.indexOf('Service worker registration'));
  ok(!/location\.reload\(\)/.test(sw.slice(0, 2500)), file + ' does not reload when the service worker changes controller');
}

const overlay = readFileSync(new URL('../compass-overlay.js', import.meta.url), 'utf8');
ok(overlay.includes("sessionStorage.getItem('pdx_compass_fresh_reload') === '1'"), 'compass freshness reload is limited to once per session');
ok(!overlay.includes("want + '|' + have"), 'compass freshness reload is not keyed by a name pair that can change after reload');

const base = process.env.PDX_TEST_BASE || 'http://127.0.0.1:8952';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
const page = await ctx.newPage();
let loads = 0;
page.on('load', () => { loads++; });
await page.goto(base + '/p/trump', { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForTimeout(8000);
const start = loads;

await page.evaluate(() => {
  document.getElementById('pdx-compass-overlay')?.remove();
  document.dispatchEvent(new Event('visibilitychange'));
});
await page.waitForTimeout(2500);
ok(loads === start, 'returning to the tab with Compass missing does not reload');
ok(await page.evaluate(() => !!document.getElementById('pdx-compass-overlay')), 'missing Compass is remounted without a reload');

await page.evaluate(() => {
  const s = document.querySelector('script[src*="compass-overlay"]');
  if (s) s.setAttribute('src', '/compass-overlay.0000000000.js');
  document.dispatchEvent(new Event('visibilitychange'));
});
await page.waitForTimeout(3000);
ok(loads === start + 1, 'a genuinely different Compass script reloads once');

await page.evaluate(() => {
  const s = document.querySelector('script[src*="compass-overlay"]');
  if (s) s.setAttribute('src', '/compass-overlay.1111111111.js');
  document.dispatchEvent(new Event('visibilitychange'));
});
await page.waitForTimeout(3000);
ok(loads === start + 1, 'a second mismatch in the same session does not reload again');

await browser.close();
if (failed) {
  console.error(failed + ' failed');
  process.exit(1);
}
console.log('all passed');
