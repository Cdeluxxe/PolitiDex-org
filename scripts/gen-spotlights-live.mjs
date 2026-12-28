// scripts/gen-spotlights-live.mjs — builds spotlights-live-data.js for /spotlights.
//
// GENERATED OUTPUT. Run `node scripts/gen-spotlights-live.mjs`; add --check to
// fail when the committed file drifts from its sources (scripts/test-spotlights-live.mjs
// does exactly that).
//
// EVERY NUMBER COMES FROM A REAL SOURCE:
//   • Issue Spotlight hooks
//       politicians — distinct people with a stated position on the Spotlight's
//         primary issue key, from the static stance files (politician-stances-core.js
//         + politician-stances-ext.js) UNION the live pipeline cards
//         (db/stated-positions-live-keys-snapshot.json, a snapshot of
//         /api/stated-positions).
//       bills — federal bill docs with a /b/ page (bill-pages.js) whose provision
//         mappings (db/bill-docs.json) or topic tags (db/bill-topic-tags.json)
//         touch any issue key the Spotlight carries.
//       exec — seeded executive actions (db/exec-action-seed.json) mapped to any
//         issue key the Spotlight carries.
//   • Politician Spotlights — the 12 politicians with the most distinct issues
//     carrying a stated position (same union as above), with record depth from
//     db/spotlights-record-depth-snapshot.json (voting-record API summaries).
//     Each also carries its top 4 issues: ranked by stated-position cards on
//     that issue (static stance files + live pipeline cards counted in
//     db/spotlights-politician-topics-snapshot.json), ties broken by the number
//     of official record items mapped to the issue (same snapshot), then key.
//     Each also carries its Word vs Action figure from
//     db/spotlights-word-vs-action-snapshot.json (PDXWordAction.figure, the same
//     all-time read the profile letterhead prints), its branch (executive, senate
//     or house), the date of its latest official record item, and every issue key
//     it has a stated position on, for the tab's topic filter.
//   • Bill Spotlights also carry the enacted date, read from the bill's own
//     history in db/bill-docs.json ("Became law", else "Signed by the President").
//   • Bill Spotlights — landmark federal bills: enacted first, then passed by a
//     chamber, full bills (H.R. / S.) ahead of joint resolutions such as CRA
//     disapprovals, 119th Congress ahead of earlier ones, ranked by distinct
//     issue keys touched. Only bills with a /b/ page.
//   • Executive Action Spotlights — seeded executive orders that carry issue
//     mappings, ranked by distinct mapped issues, newest first on ties.
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { execActionSlug } from '../netlify/lib/exec-action-slug.mjs';

const ROOT = path.resolve(new URL('.', import.meta.url).pathname, '..');
const R = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const J = (f) => JSON.parse(R(f));

function loadWindow(files) {
  const ctx = { window: {} };
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(R(f), ctx, { filename: f });
  return ctx.window;
}

const STANDING = {
  in_force: 'In force',
  partly_blocked: 'Partly blocked in court',
  blocked: 'Blocked by court order',
  struck_down: 'Struck down',
  overridden: 'Overridden by Congress',
  rescinded: 'Rescinded',
  challenged_unverified: 'Challenged in court',
  superseded: 'Superseded by later action',
  expired: 'Lapsed or expired',
};

export function build() {
  const w = loadWindow(['politician-stances-core.js', 'politician-stances-ext.js', 'cmp-data.js', 'spotlights-data.js', 'spotlight-index.js', 'issue-map.js']);
  const staticStances = w.ISSUE_STANCE_DATA || {};
  const roster = w.CMP_DATA || {};
  const corpus = w.SPOTLIGHTS || {};
  const index = w.PDXSpotlight.list();
  const issueMap = w.ISSUE_MAP || {};
  const live = J('db/stated-positions-live-keys-snapshot.json');
  const depth = J('db/spotlights-record-depth-snapshot.json');
  const topics = J('db/spotlights-politician-topics-snapshot.json');
  const wva = J('db/spotlights-word-vs-action-snapshot.json');

  const personKeys = new Map();
  const add = (pid, k) => { if (!k) return; if (!personKeys.has(pid)) personKeys.set(pid, new Set()); personKeys.get(pid).add(k); };
  for (const [pid, cards] of Object.entries(staticStances)) for (const c of cards || []) add(pid, c && c.issueKey);
  for (const [pid, keys] of Object.entries(live.keys || {})) for (const k of keys || []) add(pid, k);

  const docs = J('db/bill-docs.json').docs;
  const tags = J('db/bill-topic-tags.json').bills;
  const pages = new Set([...R('bill-pages.js').matchAll(/"([^"]+)": 1/g)].map((m) => m[1]));
  const bills = [];
  for (const [key, b] of Object.entries(docs)) {
    if (!/^\d+\|/.test(key)) continue;
    if (!pages.has(key.replace('|', '/'))) continue;
    const mapped = [...new Set((b.m || []).map((m) => m.k).filter(Boolean))];
    const all = [...new Set([...mapped, ...((tags[key] || []).map((t) => t.k))].filter(Boolean))];
    bills.push({ key, congress: b.s, number: b.n, title: b.t, status: b.st, statusLabel: b.sl, mapped, all, provisions: (b.m || []).length });
  }

  const execs = (J('db/exec-action-seed.json').actions.trump || []).map((a) => {
    const last = (a.status || [])[a.status.length - 1] || {};
    return {
      slug: execActionSlug(a),
      cls: a.actionClass,
      doc: a.documentId,
      title: a.title,
      date: a.actedAt,
      term: a.term,
      standing: last.status || '',
      issues: (a.issues || []).map((i) => ({ k: i.issueKey, d: i.direction })),
    };
  });

  const spotlightKeys = (sp) => [...new Set([sp.primaryIssueKey, ...(sp.communityIssueKeys || []), ...((sp.standsOnIssue || {}).matchIssueKeys || [])].filter(Boolean))];
  const touches = (keys, set) => keys.some((k) => set.includes(k));

  const issues = {};
  for (const row of index) {
    const sp = corpus[row.slug];
    if (!sp) continue;
    const keys = spotlightKeys(sp);
    const primary = sp.primaryIssueKey;
    let politicians = 0;
    for (const ks of personKeys.values()) if (primary && ks.has(primary)) politicians++;
    issues[row.slug] = {
      primary,
      politicians,
      bills: bills.filter((b) => touches(keys, b.all)).length,
      exec: execs.filter((e) => touches(keys, e.issues.map((i) => i.k))).length,
    };
  }

  const ranked = [...personKeys.entries()]
    .filter(([pid]) => roster[pid] && roster[pid].name)
    .map(([pid, ks]) => ({ pid, n: ks.size }))
    .sort((a, b) => b.n - a.n || a.pid.localeCompare(b.pid));
  const branchOf = (p) => {
    const o = String(p.office || '');
    if (/president|vice president|governor|secretary|executive/i.test(o) && !/senat|representative|house/i.test(o)) return 'executive';
    if (/senat/i.test(o)) return 'senate';
    if (/representative|house|speaker|delegate/i.test(o)) return 'house';
    return '';
  };
  const politicians = ranked.slice(0, 12).map(({ pid, n }) => {
    const p = roster[pid];
    const d = depth.summaries[pid] || null;
    if (!d) throw new Error('no record-depth snapshot for ' + pid);
    const t = topics.politicians[pid];
    if (!t) throw new Error('no politician-topics snapshot for ' + pid);
    const statedCards = {};
    for (const c of staticStances[pid] || []) if (c && c.issueKey) statedCards[c.issueKey] = (statedCards[c.issueKey] || 0) + 1;
    for (const [k, n] of Object.entries(t.liveStatedCards || {})) statedCards[k] = (statedCards[k] || 0) + n;
    const recordByIssue = t.recordByIssue || {};
    const w = wva.politicians[pid];
    if (!w) throw new Error('no Word vs Action snapshot for ' + pid);
    const topIssues = [...personKeys.get(pid)]
      .sort((a, b) =>
        (statedCards[b] || 0) - (statedCards[a] || 0) ||
        (recordByIssue[b] || 0) - (recordByIssue[a] || 0) ||
        a.localeCompare(b))
      .slice(0, 4);
    return {
      pid,
      name: p.name,
      office: p.office || '',
      state: p.state || '',
      photo: p.photo || '',
      statedIssues: n,
      record: { total: d.totalRecords, votes: d.votes, mappedIssues: d.mappedIssues },
      issues: topIssues,
      issueKeys: [...personKeys.get(pid)].sort(),
      branch: branchOf(p),
      latestRecordDate: w.latestRecordDate || '',
      wordVsAction: {
        pct: typeof w.pct === 'number' && w.publishable ? w.pct : null,
        tested: w.tested || 0,
        eligible: w.eligible || 0,
      },
    };
  });

  const tier = { enacted: 0, passed_both: 1, passed_house: 2, passed_senate: 2 };
  const billPool = bills.filter((b) => b.status in tier && b.all.length);
  // Full bills (H.R. / S.) ahead of joint resolutions such as CRA disapprovals.
  const resolution = (b) => (/^(H\.R\.|S\.)\s/.test(String(b.number)) ? 0 : 1);
  billPool.sort((a, b) =>
    tier[a.status] - tier[b.status] ||
    resolution(a) - resolution(b) ||
    Number(b.congress) - Number(a.congress) ||
    b.all.length - a.all.length ||
    b.provisions - a.provisions ||
    a.key.localeCompare(b.key));
  const enactedDate = (key) => {
    const h = (docs[key] && docs[key].h) || [];
    const law = h.find((x) => /^Became law/i.test(String(x.a || ''))) || h.find((x) => /^Signed by the President/i.test(String(x.a || '')));
    return law && /^\d{4}-\d{2}-\d{2}$/.test(String(law.d || '')) ? law.d : '';
  };
  const billCards = billPool.slice(0, 12).map((b) => ({
    congress: b.congress,
    number: b.number,
    href: '/b/' + encodeURIComponent(b.congress) + '/' + encodeURIComponent(b.number),
    title: b.title,
    status: b.status,
    statusLabel: b.statusLabel,
    enactedDate: b.status === 'enacted' ? enactedDate(b.key) : '',
    issueCount: b.all.length,
    provisions: b.provisions,
    issues: b.all.slice(0, 4),
    issueKeys: [...b.all].sort(),
    chamber: /^S\./.test(String(b.number)) ? 'senate' : /^H\./.test(String(b.number)) ? 'house' : '',
  }));

  const distinct = (e) => new Set(e.issues.map((i) => i.k)).size;
  const execPool = execs.filter((e) => e.cls === 'executive_order' && e.issues.length);
  execPool.sort((a, b) => distinct(b) - distinct(a) || String(b.date).localeCompare(String(a.date)));
  const execCards = execPool.slice(0, 12).map((e) => ({
    slug: e.slug,
    doc: e.doc,
    title: e.title,
    date: e.date,
    term: e.term,
    standing: e.standing,
    standingLabel: STANDING[e.standing] || '',
    issueCount: distinct(e),
    issues: e.issues.slice(0, 4),
    issueKeys: [...new Set(e.issues.map((i) => i.k))].sort(),
  }));

  const labels = {};
  const want = new Set();
  billCards.forEach((b) => b.issues.forEach((k) => want.add(k)));
  politicians.forEach((p) => p.issues.forEach((k) => want.add(k)));
  politicians.forEach((p) => p.issueKeys.forEach((k) => want.add(k)));
  billCards.forEach((b) => b.issueKeys.forEach((k) => want.add(k)));
  execCards.forEach((e) => e.issueKeys.forEach((k) => want.add(k)));
  execCards.forEach((e) => e.issues.forEach((i) => want.add(i.k)));
  Object.values(issues).forEach((h) => h.primary && want.add(h.primary));
  for (const k of [...want].sort()) {
    const lab = issueMap[k] && issueMap[k].label;
    if (lab) labels[k] = String(lab).replace(/^[^\p{L}\p{N}]+/u, '').trim();
  }

  return {
    generatedFrom: {
      liveStanceSnapshot: live.fetchedAt,
      recordDepthSnapshot: depth.fetchedAt,
      politicianTopicsSnapshot: topics.fetchedAt,
      wordVsActionSnapshot: wva.fetchedAt,
    },
    totals: {
      issueSpotlights: index.length,
      executiveOrders: execs.filter((e) => e.cls === 'executive_order').length,
      billsWithPages: bills.length,
    },
    labels,
    issues,
    politicians,
    bills: billCards,
    exec: execCards,
  };
}

export function render(data) {
  return [
    '/* ═══════════════════════════════════════════════════════════════════════════',
    '   spotlights-live-data.js — GENERATED by scripts/gen-spotlights-live.mjs.',
    '   Do not edit by hand. Read by spotlights-live.js on /spotlights only.',
    '',
    '   Real counts and records only: static stance files + the live stated-positions',
    '   snapshot, bill docs with a /b/ page, and the executive-action seed.',
    '   ═══════════════════════════════════════════════════════════════════════════ */',
    '(function () {',
    "  'use strict';",
    '  window.PDX_SPOTLIGHTS_LIVE = ' + JSON.stringify(data, null, 1) + ';',
    '})();',
    '',
  ].join('\n');
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const out = render(build());
  const target = path.join(ROOT, 'spotlights-live-data.js');
  if (process.argv.includes('--check')) {
    const cur = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
    if (cur !== out) { console.error('spotlights-live-data.js is out of date; run node scripts/gen-spotlights-live.mjs'); process.exit(1); }
    console.log('spotlights-live-data.js is up to date');
  } else {
    fs.writeFileSync(target, out);
    console.log('wrote spotlights-live-data.js', out.length, 'bytes');
  }
}
