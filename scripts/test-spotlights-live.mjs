// scripts/test-spotlights-live.mjs — the live Politician, Bill and Executive
// Action tabs and the Issue Spotlight data hooks on /spotlights.
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { execActionSlug } from '../netlify/lib/exec-action-slug.mjs';
import { build, render } from './gen-spotlights-live.mjs';

const ROOT = path.resolve(new URL('.', import.meta.url).pathname, '..');
const R = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.error('  ✗ ' + m); } };

// Generated file matches its sources.
ok(R('spotlights-live-data.js') === render(build()), 'spotlights-live-data.js is regenerated from current sources');

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(R('spotlights-live-data.js'), ctx);
const d = ctx.window.PDX_SPOTLIGHTS_LIVE;

// Issue hooks cover every Issue Spotlight.
const idx = { window: {} }; vm.createContext(idx); vm.runInContext(R('spotlight-index.js'), idx);
const slugs = idx.window.PDXSpotlight.list().map((r) => r.slug);
ok(slugs.length === 60, 'index lists 60 Issue Spotlights');
ok(slugs.every((s) => d.issues[s]), 'every Issue Spotlight has hooks');
ok(Object.values(d.issues).every((h) => h.politicians > 0 || h.bills > 0 || h.exec > 0), 'every Issue Spotlight has at least one real hook');

// Politicians: real roster ids, profile links, no party framing in the renderer.
const cmp = { window: {} }; vm.createContext(cmp); vm.runInContext(R('cmp-data.js'), cmp);
ok(d.politicians.length === 12, '12 featured politicians');
ok(d.politicians.every((p) => cmp.window.CMP_DATA[p.pid] && cmp.window.CMP_DATA[p.pid].name === p.name), 'featured politicians are roster entries');
ok(d.politicians.every((p, i, a) => i === 0 || a[i - 1].statedIssues >= p.statedIssues), 'politicians ordered by stated-position depth');
ok(d.politicians.every((p) => p.statedIssues > 0 && p.record && p.record.total >= 0), 'politician depth numbers present');
const live = R('spotlights-live.js');
ok(live.includes("/p/' + encodeURIComponent(p.pid)"), 'politician cards link to /p/<pid>');
ok(!/party|against own party|againstParty/i.test(live + R('spotlights-live-data.js')), 'no party framing');

// Bills: enacted full bills with a /b/ page, no joint resolutions.
const pages = new Set([...R('bill-pages.js').matchAll(/"([^"]+)": 1/g)].map((m) => m[1]));
const docs = JSON.parse(R('db/bill-docs.json')).docs;
ok(d.bills.length === 12, '12 bill spotlights');
ok(d.bills.every((b) => pages.has(b.congress + '/' + b.number)), 'every bill spotlight has a /b/ page');
ok(d.bills.every((b) => (docs[b.congress + '|' + b.number] || {}).st === 'enacted'), 'every bill spotlight is enacted');
ok(d.bills.every((b) => /^(H\.R\.|S\.)\s/.test(b.number)), 'bill spotlights are full bills, not joint resolutions');
ok(d.bills.every((b) => b.href === '/b/' + encodeURIComponent(b.congress) + '/' + encodeURIComponent(b.number)), 'bill hrefs point at /b/<congress>/<number>');
ok(d.bills.every((b) => b.issueCount > 0 && b.issues.length > 0), 'bill spotlights carry issue touchpoints');

// Executive orders: seeded, mapped, correct slug.
const seed = JSON.parse(R('db/exec-action-seed.json')).actions.trump;
const bySlug = new Map(seed.map((a) => [execActionSlug(a), a]));
ok(d.exec.length === 12, '12 executive action spotlights');
ok(d.exec.every((e) => { const a = bySlug.get(e.slug); return a && a.actionClass === 'executive_order' && a.title === e.title; }), 'every executive spotlight is a seeded executive order at its real slug');
ok(d.exec.every((e) => e.issueCount > 0 && e.issues.length > 0 && e.issues.every((i) => ['advances', 'opposes'].includes(i.d))), 'executive spotlights carry real issue mappings');
ok(live.includes("/exec/' + encodeURIComponent(e.slug)"), 'executive cards link to /exec/<slug>');

// Politician cards: top topic pills from real stated-position and record data.
ok(d.politicians.every((p) => Array.isArray(p.issues) && p.issues.length > 0 && p.issues.length <= 4), 'every politician spotlight carries up to 4 top issues');
ok(d.politicians.every((p) => new Set(p.issues).size === p.issues.length && p.issues.length <= p.statedIssues), 'politician top issues are distinct and within the stated-issue count');
ok(live.includes('sph-pol-card') && live.includes("topicPills(p.issues, p.statedIssues, data)"), 'politician cards render their top topic pills');
ok(live.includes('data-sph-stated-issues'), 'politician cards carry the gold hero stat');
ok(!/Stated positions on ' \+ plural/.test(live), 'old bare stated-positions pill replaced on politician cards');

// Bill cards: one gold issues-touched pill; mapped provisions only when different; enacted date from bill history.
ok(live.includes("b.provisions !== b.issueCount"), 'bill cards drop the mapped-provisions pill when it repeats the issues-touched count');
ok(d.bills.every((b) => b.status !== 'enacted' || /^\d{4}-\d{2}-\d{2}$/.test(b.enactedDate || '')), 'every enacted bill spotlight carries its enacted date');
ok(d.bills.every((b) => { const h = (docs[b.congress + '|' + b.number] || {}).h || []; return h.some((x) => x.d === b.enactedDate && /^(Became law|Signed by the President)/i.test(String(x.a || ''))); }), 'bill enacted dates come from the bill history');
ok(live.includes('📅 Enacted '), 'bill cards show the enacted date');

// One gold hero stat style across all three tabs.
ok((live.match(/sph-hook sph-hook--count/g) || []).length >= 3, 'politician, bill and executive cards all use the gold hero stat pill');
ok(/Gold hero stat, shared by Politician, Bill and Executive Action cards\./.test(R('spotlights.html')), 'gold hero stat documented as shared across tabs');

// Word vs Action on Politician cards, from the profile engine snapshot.
const wvaSnap = JSON.parse(R('db/spotlights-word-vs-action-snapshot.json')).politicians;
ok(d.politicians.every((p) => p.wordVsAction && (p.wordVsAction.pct === null || (Number.isInteger(p.wordVsAction.pct) && p.wordVsAction.pct >= 0 && p.wordVsAction.pct <= 100))), 'every politician spotlight carries a Word vs Action figure or null');
ok(d.politicians.every((p) => { const w = wvaSnap[p.pid]; return w && p.wordVsAction.pct === (w.publishable && typeof w.pct === 'number' ? w.pct : null) && p.wordVsAction.tested === (w.tested || 0) && p.wordVsAction.eligible === (w.eligible || 0); }), 'Word vs Action figures match the profile-engine snapshot');
ok(d.politicians.every((p) => p.wordVsAction.pct === null || (p.wordVsAction.tested >= 2 && p.wordVsAction.tested <= p.wordVsAction.eligible)), 'published Word vs Action figures clear the two-issue floor and stay within eligible issues');
ok(live.includes('wvaBadge(p)') && live.includes('%</b> Word vs. Action'), 'politician cards render the Word vs Action badge');
ok(live.includes('not enough paired issues'), 'politicians without a published figure get the not-enough-paired-issues note');
ok(/party/i.test(live) === false, 'renderer keeps neutral framing');

// Sort and filter controls on all three live tabs.
for (const label of ['Most Issues', 'Most Votes & Actions', 'Highest Word vs. Action', 'Lowest Word vs. Action', 'Most Recent']) {
  ok(live.includes("'" + label + "'"), 'sort option present: ' + label);
}
ok(live.includes("setupTab(tab, data)") && ['politicians', 'bills', 'exec'].every((t) => live.includes(t + ': {')), 'sort and filter bar set up for politicians, bills and executive actions');
ok(live.includes("if (x === null) return 1;") && live.includes("if (y === null) return -1;"), 'politicians without a Word vs Action figure sort to the bottom');
ok(live.includes('sort.cmp(a.r, b.r) || a.i - b.i'), 'sort ties keep the default Most Issues order');
ok(d.politicians.every((p) => ['executive', 'senate', 'house'].includes(p.branch)), 'every politician spotlight has a branch or chamber');
ok(d.politicians.filter((p) => p.branch === 'senate').length === 8 && d.politicians.filter((p) => p.branch === 'house').length === 2 && d.politicians.filter((p) => p.branch === 'executive').length === 2, 'branch split is 8 Senate, 2 House, 2 Executive');
ok(d.politicians.every((p) => /^\d{4}-\d{2}-\d{2}$/.test(p.latestRecordDate || '')), 'every politician spotlight has a latest record date for Most Recent');
ok(d.bills.every((b) => b.chamber === (/^S\./.test(b.number) ? 'senate' : 'house')), 'bill chamber follows the bill number');
ok(d.politicians.every((p) => Array.isArray(p.issueKeys) && p.issues.every((k) => p.issueKeys.includes(k))) && d.bills.every((b) => Array.isArray(b.issueKeys) && b.issueKeys.length === b.issueCount && b.issues.every((k) => b.issueKeys.includes(k))) && d.exec.every((e) => Array.isArray(e.issueKeys) && e.issueKeys.length === e.issueCount), 'topic filters see every issue each card touches');
const allKeys = [...d.politicians.flatMap((p) => p.issueKeys || []), ...d.bills.flatMap((b) => b.issueKeys || []), ...d.exec.flatMap((e) => e.issueKeys || [])];
ok(allKeys.every((k) => d.labels[k]), 'every topic filter option has a label');
ok(/\.sph-controls \{/.test(R('spotlights.html')), 'control bar styled');

// Labels exist for every key shown.
const keys = [...d.politicians.flatMap((p) => p.issues || []), ...d.bills.flatMap((b) => b.issues), ...d.exec.flatMap((e) => e.issues.map((i) => i.k))];
ok(keys.every((k) => d.labels[k]), 'every shown issue key has a label');


// Page wiring.
const html = R('spotlights.html');
ok(/\/assets\/spotlights-hero\.webp/.test(html), 'hero image kept');
ok(/src="\/assets\/pdx-mark-header\.png"/.test(html), 'PDX mark kept');

// Issue shelf cap: 15 at first, Show more reveals 15 more, filters untouched.
ok(/var CAP = 15;/.test(live), 'issue shelf capped at 15');
ok(live.includes("'Show more (' + remain + ' more)'"), 'Show more button says how many remain');
ok(/#shub-grid \.shub-card\.sph-capped \{ display: none; \}/.test(html), 'capped cards hidden by CSS');
ok(!/sph-capped|sph-show-more/.test(R('spotlight-hub.js')), 'shared shelf script (also on /stances) unchanged');
ok(!/sph-capped|spotlights-live/.test(R('stances.html')), '/stances shelf not capped by this change');

// Scope chip renamed and state dropdown added in the shared shelf.
const hub = R('spotlight-hub.js');
ok(!/Utah & Local/.test(hub + html), 'no hardcoded Utah & Local label left');
ok(/label: '📍 State & Local'/.test(hub), 'scope chip reads State & Local');
ok(/id="shub-state"/.test(hub) && /STATES\.map/.test(hub), 'state dropdown built from the 50 states');
ok((hub.match(/'[A-Z][a-z]+(?: [A-Z][a-z]+)?'/g) || []).length >= 50, 'state list present');


console.log((fail ? '✗' : '✓') + ' spotlights live: ' + pass + ' passed, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
