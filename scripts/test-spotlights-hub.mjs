// scripts/test-spotlights-hub.mjs — the standalone /spotlights hub.
import fs from 'fs';
import path from 'path';
const ROOT = path.resolve(new URL('.', import.meta.url).pathname, '..');
const R = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('  ✗ ' + m); } };

const html = R('spotlights.html');
const toml = R('netlify.toml');
const stances = R('stances.html');
const visible = html.replace(/<!--[\s\S]*?-->/g, ' ');

ok(/from = "\/spotlights"\s+to = "\/spotlights\.html"\s+status = 200/.test(toml), 'route: /spotlights -> spotlights.html 200');
ok(/from = "\/spotlights\/"\s+to = "\/spotlights\.html"\s+status = 200/.test(toml), 'route: /spotlights/ -> spotlights.html 200');
ok(/<link rel="canonical" href="https:\/\/politidex\.fyi\/spotlights"/.test(html), 'canonical on politidex.fyi/spotlights');
ok(/<h1 class="sph-title"[^>]*>Spotlights<\/h1>/.test(visible), 'hero h1 Spotlights');
ok(/Deep-dive dossiers on issues, politicians, and major public records/.test(visible), 'hero subtitle');
ok(/\/assets\/spotlights-hero\.webp/.test(html) && fs.existsSync(path.join(ROOT, 'assets/spotlights-hero.webp')), 'hero image wired and present');
ok(/border: 1px solid rgba\(241, 207, 106/.test(html), 'gold frame on hero');
ok(/\.sph-hero::before[\s\S]*rgba\(7, 11, 22/.test(html), 'dark scrim on hero');

for (const t of ['all', 'issues', 'politicians', 'bills', 'exec']) ok(visible.includes('data-sph-tab="' + t + '"'), 'tab ' + t);
ok(!visible.includes('data-sph-tab="records"'), 'old combined Bill & Record tab replaced');
ok(!/Coming soon/.test(visible), 'no coming-soon placeholders left');
for (const id of ['sph-pol-grid', 'sph-bill-grid', 'sph-exec-grid']) ok(visible.includes('id="' + id + '"'), 'live grid #' + id);
for (const s of ['/spotlights-live-data.js', '/spotlights-live.js']) ok(html.includes('src="' + s + '"'), 'loads ' + s);
ok(html.indexOf('/spotlights-live-data.js') < html.indexOf('/spotlights-live.js'), 'live data loads before its renderer');

for (const id of ['all-spotlights', 'shub-scope-chips', 'shub-cat-chips', 'sh-search', 'shub-grid', 'shub-count', 'shub-empty'])
  ok(visible.includes('id="' + id + '"'), 'shelf host #' + id);
ok(!/id="all-spotlights"[^>]*data-shub-ondemand/.test(visible), 'shelf boots itself');
for (const s of ['/issue-map.js', '/issue-colors.js', '/spotlight-index.js', '/spotlight-hub.js', '/spotlights-page.js', '/compass-overlay.js'])
  ok(html.includes('src="' + s + '"'), 'loads ' + s);
ok(!html.includes('/spotlights-data.js'), 'does not load the 1.2 MB corpus');

const attrs = [...html.matchAll(/\s(?:src|href)="([^"]*)"/g)].map((m) => m[1]);
const rel = attrs.filter((v) => v && !/^(?:\/|https?:|#|mailto:|data:|\/\/)/.test(v));
ok(rel.length === 0, 'root-absolute paths (offenders: ' + rel.join(', ') + ')');
ok(/src="\/assets\/pdx-mark-header\.png"/.test(html), 'header uses the existing PDX mark');

ok(/<a class="shub-all-link" href="\/spotlights">All Spotlights &rarr;<\/a>/.test(stances), '/stances shelf links to /spotlights');
ok(/id="all-spotlights"/.test(stances) && /Explore Every Issue Spotlight/.test(stances), '/stances shelf stays');

for (const f of ['sw.js', 'sitemap.xml', 'db/sitemap-floor-pending.json', 'netlify/lib/stance-person-names.mjs']) void f;

console.log((fail ? '✗' : '✓') + ' spotlights hub: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
