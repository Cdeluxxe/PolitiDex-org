/* ═══════════════════════════════════════════════════════════════════════════
   bill-voting-record.js — "Voting Record" on a /b/ bill page
   ────────────────────────────────────────────────────────────────────────────
   A per-member roll-call breakdown on the bill page (/b/<congress>/<number>),
   placed below the bill's topics and mapped provisions, plus clickable House / Senate tally
   pills in the header card that jump to it.

   WHERE THE VOTES COME FROM (nothing is made up):
     1. GET /api/vote-actions/bill?key=<bill key> — the published roll calls the
        History timeline already lists, each member named with party and state.
     2. GET /api/voting-record/measure-ref/<sitting>/<number> → /measure/<id> —
        the curated voting record. Any roll call it stores that (1) does not
        publish (for example Senate vote 316 on H.R. 185) is added from here.
        Its votes carry roster ids only, so names, party and state come from
        bill-rollcall-people.js (loaded only when such a roll call is added).
   A roll call is only shown with the member votes the record stores. When a
   bill has no stored member votes, the section says so and links the official
   record (Congress.gov, and the Clerk / Senate roll call when one is linked).

   THE VIEW. Chamber tabs (House / Senate), a roll-call picker when a chamber
   has more than one roll call, filter pills (Nay, Yea, Present, Not voting,
   All) with counts, and a member search. It opens on Nay when the Nays are the
   smaller side of a Yea–Nay vote, so the members who voted against a lopsided
   bill show first; otherwise it opens on All, grouped Nay → Yea → Present →
   Not voting. Counts on the pills are the official totals; a member with no
   PolitiDex file is counted and not listed, and the section says how many.

   HEADER PILLS. Each .pdx-bill-glance-item in the header becomes a button
   (role, tabindex, pointer cursor, hover / focus ring). Activating it scrolls
   smoothly to this section and selects that chamber and the roll call whose
   Yea–Nay tally matches the pill.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.PDXBillVotingRecord) return;

  var ID = 'pdx-bill-voting-record';
  var PATH = /^\/b\/([A-Za-z0-9]{1,12})\/(.+?)\/?$/;
  var CODES = { hr: 1, s: 1, hres: 1, sres: 1, hjres: 1, sjres: 1, hconres: 1, sconres: 1 };
  var GROUPS = [
    { v: 'no', t: 'Nay' }, { v: 'yes', t: 'Yea' }, { v: 'present', t: 'Present' }, { v: 'not_voting', t: 'Not voting' }
  ];
  var POS = { yea: 'yes', yes: 'yes', aye: 'yes', nay: 'no', no: 'no', present: 'present', not_voting: 'not_voting', notvoting: 'not_voting' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function httpUrl(u) { return /^https?:\/\//.test(String(u || '')) ? String(u) : ''; }
  function billKey(sitting, number) {
    var c = parseInt(String(sitting || ''), 10);
    if (!(c >= 1) || !/^\d+$/.test(String(sitting))) return null;
    var m = /^([A-Za-z.\s]+?)\s*([0-9]+)$/.exec(String(number || '').trim());
    if (!m) return null;
    var code = m[1].toLowerCase().replace(/[^a-z]/g, '');
    if (!CODES[code]) return null;
    return 'us-' + c + '-' + code + '-' + m[2].replace(/^0+(?=\d)/, '');
  }
  function parsePath(pathname) {
    var m = PATH.exec(pathname || '');
    if (!m) return null;
    try { return { sitting: decodeURIComponent(m[1]), number: decodeURIComponent(m[2]) }; } catch (e) { return null; }
  }
  function rollId(r) { return r.chamber + '|' + r.congress + '|' + r.session + '|' + r.roll; }
  function chamberName(ch) { return ch === 'senate' ? 'Senate' : 'House'; }
  function fmtDate(d, record) {
    var t = Date.parse(d || '');
    if (!isFinite(t)) return '';
    try { return window.PDXOfficialDate.format(d, record || {}, { month: 'short', day: 'numeric', year: 'numeric' }, 'en-US'); } catch (e) { return String(d).slice(0, 10); }
  }

  // Published vote-actions roll → our shape.
  function fromPublished(r) {
    var t = r.totals || {};
    return {
      chamber: r.chamber === 'senate' ? 'senate' : 'house', congress: r.congress, session: r.session, roll: r.roll,
      date: r.date || '', question: r.question || '', result: r.result || '', procedural: r.procedural === true,
      sourceUrl: httpUrl(r.sourceUrl), sourceLabel: r.sourceLabel || '', from: 'published',
      totals: { yes: t.yes || 0, no: t.no || 0, present: t.present || 0, not_voting: t.not_voting || 0 },
      unlisted: r.unlisted || 0,
      members: (r.members || []).map(function (m) {
        return { pid: m.pid, name: m.name || m.pid, party: m.party || '', state: m.state || '', district: '', vote: POS[String(m.vote || '').toLowerCase()] || '' };
      }).filter(function (m) { return m.pid && m.vote; })
    };
  }
  // Curated vr roll call → our shape (members named from the lookup, later).
  function fromCurated(r) {
    var t = r.totals || {};
    var votes = r.votes || [];
    return {
      chamber: r.chamber === 'senate' ? 'senate' : 'house', congress: r.congress, session: r.session, roll: r.rollNumber,
      date: r.voteDate || '', question: r.question || '', result: r.result || '', procedural: /^(cloture|motion_to_proceed|procedural)$/.test(String(r.actionType || '')),
      sourceUrl: httpUrl(r.source && r.source.url), sourceLabel: (r.source && r.source.label) || '', from: 'curated',
      totals: { yes: t.yea || 0, no: t.nay || 0, present: t.present || 0, not_voting: t.notVoting || 0 },
      unlisted: 0,
      members: votes.map(function (v) {
        return { pid: v.politicianId, name: '', party: '', state: '', district: '', vote: POS[String(v.position || '').toLowerCase()] || '' };
      }).filter(function (m) { return m.pid && m.vote; })
    };
  }
  function nameCurated(roll, people) {
    var kept = [];
    roll.members.forEach(function (m) {
      var p = people && people[m.pid];
      if (!p) { roll.unlisted++; return; }
      m.name = p[0] || m.pid; m.party = p[1] || ''; m.state = p[2] || ''; m.district = p[3] || '';
      kept.push(m);
    });
    roll.members = kept;
    return roll;
  }

  // Merge: every published roll, plus curated rolls the published list lacks
  // (same chamber + congress + roll number). Newest first.
  function mergeRolls(published, curated) {
    var out = (published || []).map(fromPublished);
    var seen = {};
    out.forEach(function (r) { seen[r.chamber + '|' + r.congress + '|' + r.roll] = 1; });
    (curated || []).forEach(function (c) {
      var r = fromCurated(c);
      var k = r.chamber + '|' + r.congress + '|' + r.roll;
      if (seen[k] || !r.members.length) return;
      seen[k] = 1;
      out.push(r);
    });
    out.sort(function (a, b) { return (Date.parse(b.date || '') || 0) - (Date.parse(a.date || '') || 0) || b.roll - a.roll; });
    return out;
  }

  function defaultFilter(r) {
    var t = r.totals;
    if (t.no > 0 && t.no < t.yes) return 'no';
    if (t.yes > 0 && t.yes < t.no) return 'yes';
    return 'all';
  }

  function memberHtml(m) {
    var where = m.district || m.state;
    var bits = [m.party, where].filter(Boolean).join('-');
    return '<li class="pdx-vr-m" data-pdx-vr-member="' + esc(m.pid) + '"><a href="/p/' + encodeURIComponent(m.pid) + '">' + esc(m.name || m.pid) + '</a>' +
      (bits ? '<span class="pdx-vr-pm">' + esc(bits) + '</span>' : '') + '</li>';
  }

  var CSS = [
    '.pdx-bill-glance-item[data-pdx-vr-jump]{cursor:pointer;transition:border-color .15s,background .15s,box-shadow .15s;-webkit-tap-highlight-color:transparent}',
    '.pdx-bill-glance-item[data-pdx-vr-jump]:hover{border-color:rgba(245,200,66,.85);background:rgba(245,200,66,.10);box-shadow:0 0 0 2px rgba(245,200,66,.18)}',
    '.pdx-bill-glance-item[data-pdx-vr-jump]:focus-visible{outline:2px solid #f5c842;outline-offset:2px}',
    '.pdx-bill-glance-item[data-pdx-vr-jump] .pdx-bill-glance-v{text-decoration:underline dotted rgba(245,200,66,.7);text-underline-offset:3px}',
    '.pdx-bill-glance-item .pdx-vr-jump-i{font-size:.72rem;color:#f5c842;opacity:.85;margin-left:-.1rem}',
    '#' + ID + '{scroll-margin-top:76px;margin:1.1rem 0;padding:.95rem .9rem 1rem;border:1px solid rgba(159,180,212,.22);border-radius:14px;background:#0c1426;color:#eef4ff}',
    '#' + ID + ' h2{margin:0 0 .2rem;font-size:1.25rem}',
    '#' + ID + ' .pdx-vr-lab{margin:0 0 .75rem;font-size:.82rem;line-height:1.4;color:#9fb4d4}',
    '.pdx-vr-tabs{display:flex;gap:.4rem;margin:0 0 .6rem}',
    '.pdx-vr-tab{flex:1 1 0;padding:.5rem .6rem;border-radius:10px;border:1px solid rgba(159,180,212,.3);background:rgba(7,11,22,.5);color:#cfdcf2;font:inherit;font-weight:700;cursor:pointer}',
    '.pdx-vr-tab[aria-selected="true"]{border-color:#f5c842;color:#f5c842;background:rgba(245,200,66,.10)}',
    '.pdx-vr-rolls{display:flex;flex-wrap:wrap;gap:.35rem;margin:0 0 .6rem}',
    '.pdx-vr-roll{padding:.32rem .6rem;border-radius:999px;border:1px solid rgba(159,180,212,.28);background:transparent;color:#cfdcf2;font:inherit;font-size:.8rem;cursor:pointer}',
    '.pdx-vr-roll[aria-pressed="true"]{border-color:rgba(245,200,66,.8);color:#f5c842}',
    '.pdx-vr-rollpick{display:flex;align-items:center;gap:.5rem;margin:0 0 .6rem;font-size:.82rem;color:#9fb4d4}',
    '.pdx-vr-rollpick select{flex:1;min-width:0;padding:.42rem .5rem;border-radius:10px;border:1px solid rgba(159,180,212,.3);background:#070b16;color:#eef4ff;font:inherit;font-size:.82rem}',
    '.pdx-vr-meta{margin:0 0 .6rem;font-size:.84rem;line-height:1.4;color:#cfdcf2}',
    '.pdx-vr-meta b{color:#f5c842}',
    '.pdx-vr-filters{display:flex;flex-wrap:wrap;gap:.35rem;margin:0 0 .55rem}',
    '.pdx-vr-f{padding:.34rem .62rem;border-radius:999px;border:1px solid rgba(159,180,212,.3);background:rgba(7,11,22,.5);color:#cfdcf2;font:inherit;font-size:.82rem;font-weight:600;cursor:pointer}',
    '.pdx-vr-f[aria-pressed="true"]{background:#eef4ff;color:#0c1426;border-color:#eef4ff}',
    '.pdx-vr-f[data-v="no"][aria-pressed="true"]{background:#f87171;border-color:#f87171;color:#1a0606}',
    '.pdx-vr-f[data-v="yes"][aria-pressed="true"]{background:#4ade80;border-color:#4ade80;color:#04160b}',
    '.pdx-vr-search{display:block;width:100%;box-sizing:border-box;margin:0 0 .7rem;padding:.5rem .7rem;border-radius:10px;border:1px solid rgba(159,180,212,.3);background:rgba(7,11,22,.6);color:#eef4ff;font:inherit;font-size:.9rem}',
    '.pdx-vr-g{margin:0 0 .75rem}',
    '.pdx-vr-g h3{display:flex;align-items:center;gap:.4rem;margin:0 0 .4rem;font-size:.95rem}',
    '.pdx-vr-g h3 span{font-size:.78rem;padding:.05rem .45rem;border-radius:999px;background:rgba(159,180,212,.18)}',
    '.pdx-vr-g[data-v="no"] h3{color:#fca5a5}.pdx-vr-g[data-v="yes"] h3{color:#86efac}',
    '.pdx-vr-g ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:.35rem}',
    '.pdx-vr-m{display:flex;justify-content:space-between;align-items:baseline;gap:.4rem;padding:.38rem .55rem;border-radius:8px;background:rgba(159,180,212,.07);border:1px solid rgba(159,180,212,.12);font-size:.86rem;min-width:0}',
    '.pdx-vr-g[data-v="no"] .pdx-vr-m{border-color:rgba(248,113,113,.35);background:rgba(248,113,113,.08)}',
    '.pdx-vr-m a{color:#eef4ff;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.pdx-vr-m a:hover,.pdx-vr-m a:focus-visible{text-decoration:underline}',
    '.pdx-vr-pm{flex:none;font-size:.74rem;color:#9fb4d4;font-weight:700}',
    '.pdx-vr-note{margin:.3rem 0 0;font-size:.78rem;color:#9fb4d4;line-height:1.4}',
    '.pdx-vr-src{margin:.5rem 0 0;font-size:.8rem}.pdx-vr-src a{color:#f5c842}',
    '#' + ID + '.pdx-vr-flash{box-shadow:0 0 0 3px rgba(245,200,66,.45)}'
  ].join('\n');

  function injectCss(doc) {
    if (doc.getElementById('pdx-vr-css')) return;
    var s = doc.createElement('style');
    s.id = 'pdx-vr-css';
    s.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(s);
  }

  // ── state ──
  var state = { rolls: [], chamber: '', rollKey: '', filter: {}, query: '', recordUrl: '', built: false, pending: null };

  function chambers() {
    var out = [];
    ['house', 'senate'].forEach(function (ch) { if (state.rolls.some(function (r) { return r.chamber === ch; })) out.push(ch); });
    return out;
  }
  function rollsFor(ch) { return state.rolls.filter(function (r) { return r.chamber === ch; }); }
  function currentRoll() {
    var list = rollsFor(state.chamber);
    return list.filter(function (r) { return rollId(r) === state.rollKey; })[0] || list[0] || null;
  }
  function selectChamber(ch, tally) {
    var list = rollsFor(ch);
    if (!list.length) return false;
    state.chamber = ch;
    var pick = null;
    if (tally) {
      var same = list.filter(function (r) { return r.totals.yes === tally[0] && r.totals.no === tally[1]; });
      pick = same.filter(function (r) { return !r.procedural; })[0] || same[0] || null;
    }
    if (!pick) pick = list.filter(function (r) { return !r.procedural; })[0] || null;
    var r = pick || list[0];
    state.rollKey = rollId(r);
    state.filter[state.rollKey] = defaultFilter(r);
    state.query = '';
    return true;
  }
  function parseTally(text) {
    var m = /(\d+)\s*[–—-]\s*(\d+)/.exec(String(text || ''));
    return m ? [parseInt(m[1], 10), parseInt(m[2], 10)] : null;
  }

  function matches(m, q) {
    if (!q) return true;
    var hay = [m.name, m.pid.replace(/_/g, ' '), m.party, m.state, m.district].join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  }

  function bodyHtml() {
    var chs = chambers();
    if (!state.rolls.length) {
      return '<p class="pdx-vr-lab">PolitiDex does not yet have the member-by-member roll call for this bill stored. The official record lists every vote.</p>' +
        '<p class="pdx-vr-src">' + (state.recordUrl ? '<a href="' + esc(state.recordUrl) + '" target="_blank" rel="noopener">See the official record on Congress.gov</a>' : '') + '</p>';
    }
    var r = currentRoll();
    var h = '';
    if (chs.length) {
      h += '<div class="pdx-vr-tabs" role="tablist" aria-label="Chamber">' + ['house', 'senate'].filter(function (c) { return chs.indexOf(c) >= 0; }).map(function (c) {
        var list = rollsFor(c);
        var last = list[0];
        return '<button type="button" class="pdx-vr-tab" role="tab" data-pdx-vr-chamber="' + c + '" aria-selected="' + (state.chamber === c) + '">' + chamberName(c) +
          ' <span>' + last.totals.yes + '–' + last.totals.no + '</span></button>';
      }).join('') + '</div>';
    }
    var list = rollsFor(state.chamber);
    if (list.length > 1 && list.length <= 4) {
      h += '<div class="pdx-vr-rolls" aria-label="Roll call">' + list.map(function (x) {
        return '<button type="button" class="pdx-vr-roll" data-pdx-vr-roll="' + esc(rollId(x)) + '" aria-pressed="' + (rollId(x) === rollId(r)) + '">' +
          esc(fmtDate(x.date, x)) + ' · ' + chamberName(x.chamber) + ' roll ' + esc(x.roll) + ' · ' + x.totals.yes + '–' + x.totals.no + '</button>';
      }).join('') + '</div>';
    } else if (list.length > 4) {
      h += '<label class="pdx-vr-rollpick">Roll call <select data-pdx-vr-rollpick aria-label="Choose a roll call">' + list.map(function (x) {
        return '<option value="' + esc(rollId(x)) + '"' + (rollId(x) === rollId(r) ? ' selected' : '') + '>' +
          esc(fmtDate(x.date, x)) + ' · ' + chamberName(x.chamber) + ' roll ' + esc(x.roll) + ' · ' + x.totals.yes + '–' + x.totals.no +
          (x.question ? ' · ' + esc(x.question.length > 60 ? x.question.slice(0, 58) + '…' : x.question) : '') + '</option>';
      }).join('') + '</select></label>';
    }
    var t = r.totals;
    if (t.no > 0 && t.no < t.yes) return 'no';
    if (t.yes > 0 && t.yes < t.no) return 'yes';
    return 'all';
  }

  function memberHtml(m) {
    var where = m.district || m.state;
    var bits = [m.party, where].filter(Boolean).join('-');
    return '<li class="pdx-vr-m" data-pdx-vr-member="' + esc(m.pid) + '"><a href="/p/' + encodeURIComponent(m.pid) + '">' + esc(m.name || m.pid) + '</a>' +
      (bits ? '<span class="pdx-vr-pm">' + esc(bits) + '</span>' : '') + '</li>';
  }

  var CSS = [
    '.pdx-bill-glance-item[data-pdx-vr-jump]{cursor:pointer;transition:border-color .15s,background .15s,box-shadow .15s;-webkit-tap-highlight-color:transparent}',
    '.pdx-bill-glance-item[data-pdx-vr-jump]:hover{border-color:rgba(245,200,66,.85);background:rgba(245,200,66,.10);box-shadow:0 0 0 2px rgba(245,200,66,.18)}',
    '.pdx-bill-glance-item[data-pdx-vr-jump]:focus-visible{outline:2px solid #f5c842;outline-offset:2px}',
    '.pdx-bill-glance-item[data-pdx-vr-jump] .pdx-bill-glance-v{text-decoration:underline dotted rgba(245,200,66,.7);text-underline-offset:3px}',
    '.pdx-bill-glance-item .pdx-vr-jump-i{font-size:.72rem;color:#f5c842;opacity:.85;margin-left:-.1rem}',
    '#' + ID + '{scroll-margin-top:76px;margin:1.1rem 0;padding:.95rem .9rem 1rem;border:1px solid rgba(159,180,212,.22);border-radius:14px;background:#0c1426;color:#eef4ff}',
    '#' + ID + ' h2{margin:0 0 .2rem;font-size:1.25rem}',
    '#' + ID + ' .pdx-vr-lab{margin:0 0 .75rem;font-size:.82rem;line-height:1.4;color:#9fb4d4}',
    '.pdx-vr-tabs{display:flex;gap:.4rem;margin:0 0 .6rem}',
    '.pdx-vr-tab{flex:1 1 0;padding:.5rem .6rem;border-radius:10px;border:1px solid rgba(159,180,212,.3);background:rgba(7,11,22,.5);color:#cfdcf2;font:inherit;font-weight:700;cursor:pointer}',
    '.pdx-vr-tab[aria-selected="true"]{border-color:#f5c842;color:#f5c842;background:rgba(245,200,66,.10)}',
    '.pdx-vr-rolls{display:flex;flex-wrap:wrap;gap:.35rem;margin:0 0 .6rem}',
    '.pdx-vr-roll{padding:.32rem .6rem;border-radius:999px;border:1px solid rgba(159,180,212,.28);background:transparent;color:#cfdcf2;font:inherit;font-size:.8rem;cursor:pointer}',
    '.pdx-vr-roll[aria-pressed="true"]{border-color:rgba(245,200,66,.8);color:#f5c842}',
    '.pdx-vr-meta{margin:0 0 .6rem;font-size:.84rem;line-height:1.4;color:#cfdcf2}',
    '.pdx-vr-meta b{color:#f5c842}',
    '.pdx-vr-filters{display:flex;flex-wrap:wrap;gap:.35rem;margin:0 0 .55rem}',
    '.pdx-vr-f{padding:.34rem .62rem;border-radius:999px;border:1px solid rgba(159,180,212,.3);background:rgba(7,11,22,.5);color:#cfdcf2;font:inherit;font-size:.82rem;font-weight:600;cursor:pointer}',
    '.pdx-vr-f[aria-pressed="true"]{background:#eef4ff;color:#0c1426;border-color:#eef4ff}',
    '.pdx-vr-f[data-v="no"][aria-pressed="true"]{background:#f87171;border-color:#f87171;color:#1a0606}',
    '.pdx-vr-f[data-v="yes"][aria-pressed="true"]{background:#4ade80;border-color:#4ade80;color:#04160b}',
    '.pdx-vr-search{display:block;width:100%;box-sizing:border-box;margin:0 0 .7rem;padding:.5rem .7rem;border-radius:10px;border:1px solid rgba(159,180,212,.3);background:rgba(7,11,22,.6);color:#eef4ff;font:inherit;font-size:.9rem}',
    '.pdx-vr-g{margin:0 0 .75rem}',
    '.pdx-vr-g h3{display:flex;align-items:center;gap:.4rem;margin:0 0 .4rem;font-size:.95rem}',
    '.pdx-vr-g h3 span{font-size:.78rem;padding:.05rem .45rem;border-radius:999px;background:rgba(159,180,212,.18)}',
    '.pdx-vr-g[data-v="no"] h3{color:#fca5a5}.pdx-vr-g[data-v="yes"] h3{color:#86efac}',
    '.pdx-vr-g ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:.35rem}',
    '.pdx-vr-m{display:flex;justify-content:space-between;align-items:baseline;gap:.4rem;padding:.38rem .55rem;border-radius:8px;background:rgba(159,180,212,.07);border:1px solid rgba(159,180,212,.12);font-size:.86rem;min-width:0}',
    '.pdx-vr-g[data-v="no"] .pdx-vr-m{border-color:rgba(248,113,113,.35);background:rgba(248,113,113,.08)}',
    '.pdx-vr-m a{color:#eef4ff;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.pdx-vr-m a:hover,.pdx-vr-m a:focus-visible{text-decoration:underline}',
    '.pdx-vr-pm{flex:none;font-size:.74rem;color:#9fb4d4;font-weight:700}',
    '.pdx-vr-note{margin:.3rem 0 0;font-size:.78rem;color:#9fb4d4;line-height:1.4}',
    '.pdx-vr-src{margin:.5rem 0 0;font-size:.8rem}.pdx-vr-src a{color:#f5c842}',
    '.pdx-vr-toggle{display:inline-flex;align-items:center;gap:.3rem;margin:.1rem 0 .6rem;padding:.4rem .85rem;border-radius:999px;border:1px solid rgba(245,200,66,.45);background:rgba(245,200,66,.08);color:#f5c842;font:inherit;font-size:.86rem;font-weight:700;cursor:pointer}',
    '.pdx-vr-toggle[hidden]{display:none}.pdx-vr-toggle:hover,.pdx-vr-toggle:focus-visible{background:rgba(245,200,66,.18)}',
    '.pdx-vr-names[hidden]{display:none}',
    '#' + ID + '.pdx-vr-flash{box-shadow:0 0 0 3px rgba(245,200,66,.45)}'
  ].join('\n');

  function injectCss(doc) {
    if (doc.getElementById('pdx-vr-css')) return;
    var s = doc.createElement('style');
    s.id = 'pdx-vr-css';
    s.textContent = CSS;
    (doc.head || doc.documentElement).appendChild(s);
  }

  // ── state ──
  var state = { rolls: [], chamber: '', rollKey: '', filter: {}, query: '', recordUrl: '', built: false, pending: null, namesOpen: false };

  function chambers() {
    var out = [];
    ['house', 'senate'].forEach(function (ch) { if (state.rolls.some(function (r) { return r.chamber === ch; })) out.push(ch); });
    return out;
  }
  function rollsFor(ch) { return state.rolls.filter(function (r) { return r.chamber === ch; }); }
  function currentRoll() {
    var list = rollsFor(state.chamber);
    return list.filter(function (r) { return rollId(r) === state.rollKey; })[0] || list[0] || null;
  }
  function selectChamber(ch, tally) {
    var list = rollsFor(ch);
    if (!list.length) return false;
    state.chamber = ch;
    var pick = null;
    if (tally) pick = list.filter(function (r) { return r.totals.yes === tally[0] && r.totals.no === tally[1]; })[0] || null;
    var r = pick || list[0];
    state.rollKey = rollId(r);
    state.filter[state.rollKey] = defaultFilter(r);
    state.query = '';
    state.namesOpen = false;
    return true;
  }
  function parseTally(text) {
    var m = /(\d+)\s*[–—-]\s*(\d+)/.exec(String(text || ''));
    return m ? [parseInt(m[1], 10), parseInt(m[2], 10)] : null;
  }

  function matches(m, q) {
    if (!q) return true;
    var hay = [m.name, m.pid.replace(/_/g, ' '), m.party, m.state, m.district].join(' ').toLowerCase();
    return hay.indexOf(q) >= 0;
  }

  function bodyHtml() {
    var chs = chambers();
    if (!state.rolls.length) {
      return '<p class="pdx-vr-lab">PolitiDex does not yet have the member-by-member roll call for this bill stored. The official record lists every vote.</p>' +
        '<p class="pdx-vr-src">' + (state.recordUrl ? '<a href="' + esc(state.recordUrl) + '" target="_blank" rel="noopener">See the official record on Congress.gov</a>' : '') + '</p>';
    }
    var r = currentRoll();
    var h = '';
    if (chs.length > 1 || true) {
      h += '<div class="pdx-vr-tabs" role="tablist" aria-label="Chamber">' + ['house', 'senate'].filter(function (c) { return chs.indexOf(c) >= 0; }).map(function (c) {
        var list = rollsFor(c);
        var last = list[0];
        return '<button type="button" class="pdx-vr-tab" role="tab" data-pdx-vr-chamber="' + c + '" aria-selected="' + (state.chamber === c) + '">' + chamberName(c) +
          ' <span>' + last.totals.yes + '–' + last.totals.no + '</span></button>';
      }).join('') + '</div>';
    }
    var list = rollsFor(state.chamber);
    if (list.length > 1) {
      h += '<div class="pdx-vr-rolls" aria-label="Roll call">' + list.map(function (x) {
        return '<button type="button" class="pdx-vr-roll" data-pdx-vr-roll="' + esc(rollId(x)) + '" aria-pressed="' + (rollId(x) === rollId(r)) + '">' +
          esc(fmtDate(x.date, x)) + ' · ' + chamberName(x.chamber) + ' roll ' + esc(x.roll) + ' · ' + x.totals.yes + '–' + x.totals.no + '</button>';
      }).join('') + '</div>';
    }
    var t = r.totals;
    h += '<p class="pdx-vr-meta"><b>' + esc(chamberName(r.chamber)) + ' roll ' + esc(r.roll) + '</b> · ' + esc(fmtDate(r.date, r)) +
      (r.question ? '<br>' + esc(r.question) : '') + '<br>' + (r.result ? esc(r.result) + ' · ' : '') +
      'Yea ' + t.yes + ' · Nay ' + t.no + (t.present ? ' · Present ' + t.present : '') + (t.not_voting ? ' · Not voting ' + t.not_voting : '') + '</p>';
    var key = rollId(r);
    var f = state.filter[key] || (state.filter[key] = defaultFilter(r));
    var counts = { all: t.yes + t.no + t.present + t.not_voting };
    GROUPS.forEach(function (g) { counts[g.v] = t[g.v] || 0; });
    var pills = [{ v: 'no', t: 'Nay' }, { v: 'yes', t: 'Yea' }, { v: 'present', t: 'Present' }, { v: 'not_voting', t: 'Not voting' }, { v: 'all', t: 'All' }]
      .filter(function (g) { return g.v === 'all' || g.v === 'yes' || g.v === 'no' || counts[g.v] > 0; });
    h += '<div class="pdx-vr-filters" role="group" aria-label="Show votes">' + pills.map(function (g) {
      return '<button type="button" class="pdx-vr-f" data-v="' + g.v + '" data-pdx-vr-filter="' + g.v + '" aria-pressed="' + (f === g.v) + '">' + g.t + ' (' + counts[g.v] + ')</button>';
    }).join('') + '</div>';
    h += '<input type="search" class="pdx-vr-search" data-pdx-vr-search placeholder="Search members by name or state" aria-label="Search members" value="' + esc(state.query) + '">';
    var q = state.query.trim().toLowerCase();
    var shown = 0, unlistedShown = 0;
    var listed = 0;
    GROUPS.forEach(function (g) { if (f === 'all' || f === g.v) listed += r.members.filter(function (m) { return m.vote === g.v; }).length; });
    // The member-name list is collapsed by default; typing a search reveals the matches.
    var collapsed = !state.namesOpen && !q;
    h += '<button type="button" class="pdx-vr-toggle" data-pdx-vr-toggle aria-expanded="' + (!collapsed) + '"' + (q ? ' hidden' : '') + '>' +
      (collapsed ? 'Show all ' + listed + ' name' + (listed === 1 ? '' : 's') + ' ↓' : 'Hide list ↑') + '</button>';
    h += '<div class="pdx-vr-names" data-pdx-vr-names' + (collapsed ? ' hidden' : '') + '>'
    h += GROUPS.filter(function (g) { return f === 'all' || f === g.v; }).map(function (g) {
      var all = r.members.filter(function (m) { return m.vote === g.v; });
      var ms = all.filter(function (m) { return matches(m, q); }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name)); });
      shown += ms.length;
      if (!ms.length && (q || !(counts[g.v] > 0))) return '';
      var unlisted = Math.max(0, (counts[g.v] || 0) - all.length);
      if (!q) unlistedShown += unlisted;
      return '<div class="pdx-vr-g" data-v="' + g.v + '"><h3>' + g.t + ' <span>' + (counts[g.v] || all.length) + '</span></h3>' +
        (ms.length ? '<ul>' + ms.map(memberHtml).join('') + '</ul>' : '') +
        (unlisted && !q ? '<p class="pdx-vr-note">' + unlisted + ' ' + g.t + ' vote' + (unlisted === 1 ? '' : 's') + ' from ' + (unlisted === 1 ? 'a member' : 'members') + ' with no PolitiDex file ' + (unlisted === 1 ? 'is' : 'are') + ' counted but not listed.</p>' : '') +
        '</div>';
    }).join('');
    if (q && !shown) h += '<p class="pdx-vr-note">No member matches “' + esc(state.query.trim()) + '”.</p>';
    h += '</div>';
    var src = r.sourceUrl;
    h += '<p class="pdx-vr-src">' + (src ? '<a href="' + esc(src) + '" target="_blank" rel="noopener">Official ' + esc(chamberName(r.chamber)) + ' roll call</a>' : '') +
      (src && state.recordUrl ? ' · ' : '') + (state.recordUrl ? '<a href="' + esc(state.recordUrl) + '" target="_blank" rel="noopener">Congress.gov</a>' : '') + '</p>';
    return h;
  }

  function render(doc) {
    var sec = doc.getElementById(ID);
    if (!sec) return;
    var active = doc.activeElement;
    var keepSearch = active && active.hasAttribute && active.hasAttribute('data-pdx-vr-search');
    var pos = keepSearch ? active.selectionStart : null;
    sec.innerHTML = '<h2>Voting Record</h2>' +
      (state.rolls.length ? '<p class="pdx-vr-lab">How each member voted on this bill, from the official roll call. Tap a filter to see one side.</p>' : '') +
      '<div data-pdx-vr-body>' + bodyHtml() + '</div>';
    if (keepSearch) {
      var s = sec.querySelector('[data-pdx-vr-search]');
      if (s) { s.focus(); try { s.setSelectionRange(pos, pos); } catch (e) {} }
    }
  }

  // The Voting Record goes BELOW the substance of the bill: the last of "Every
  // topic this bill touches", "What this bill does" and "Every mapped provision".
  // Only a page with none of those falls back to after History, then the header.
  function substanceEnd(main) {
    var last = null;
    ['[data-pdx-bill-issues]', '[data-pdx-bill-provisions]', '[data-pdx-bill-ledger]'].forEach(function (sel) {
      var els = main.querySelectorAll(sel);
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (el.parentNode !== main) continue;
        if (!last || (last.compareDocumentPosition(el) & 4)) last = el;
      }
    });
    return last || main.querySelector('[data-pdx-bill-history]') || main.querySelector('[data-pdx-bill-head]');
  }

  function place(doc) {
    var main = doc.getElementById('pdx-bill-doc');
    if (!main) return null;
    var sec = doc.getElementById(ID);
    if (!sec) {
      sec = doc.createElement('section');
      sec.id = ID;
      sec.className = 'pdx-bill-voting-record';
      sec.setAttribute('data-pdx-bill-voting-record', '');
      sec.setAttribute('aria-label', 'Voting Record');
    }
    var anchor = substanceEnd(main);
    if (anchor && anchor.parentNode) {
      if (anchor.nextSibling !== sec) anchor.parentNode.insertBefore(sec, anchor.nextSibling);
    } else if (sec.parentNode !== main) main.appendChild(sec);
    return sec;
  }

  function wirePills(doc) {
    var pills = doc.querySelectorAll('#pdx-bill-doc .pdx-bill-glance-item[data-chamber]');
    for (var i = 0; i < pills.length; i++) {
      var p = pills[i];
      if (p.hasAttribute('data-pdx-vr-jump')) continue;
      var ch = p.getAttribute('data-chamber');
      if (ch !== 'house' && ch !== 'senate') continue;
      p.setAttribute('data-pdx-vr-jump', ch);
      p.setAttribute('role', 'button');
      p.setAttribute('tabindex', '0');
      var v = p.querySelector('.pdx-bill-glance-v');
      p.setAttribute('aria-label', chamberName(ch) + ' vote ' + (v ? v.textContent.trim() : '') + ' — see who voted in the Voting Record');
      p.setAttribute('title', 'See who voted');
      var ic = doc.createElement('span');
      ic.className = 'pdx-vr-jump-i';
      ic.setAttribute('aria-hidden', 'true');
      ic.textContent = '↓';
      p.appendChild(ic);
      (function (pill, chamber) {
        function go() { jump(chamber, parseTally((pill.querySelector('.pdx-bill-glance-v') || pill).textContent)); }
        pill.addEventListener('click', go);
        pill.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      })(p, ch);
    }
  }

  function jump(ch, tally) {
    var doc = document;
    if (!state.built) { state.pending = [ch, tally]; }
    else if (rollsFor(ch).length) { selectChamber(ch, tally); render(doc); }
    var sec = doc.getElementById(ID) || place(doc);
    if (!sec) return;
    try { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { sec.scrollIntoView(); }
    sec.classList.add('pdx-vr-flash');
    setTimeout(function () { sec.classList.remove('pdx-vr-flash'); }, 1600);
    try { sec.setAttribute('tabindex', '-1'); sec.focus({ preventScroll: true }); } catch (e) {}
  }

  function onClick(e) {
    var b = e.target && e.target.closest ? e.target.closest('#' + ID + ' button') : null;
    if (!b) return;
    if (b.hasAttribute('data-pdx-vr-toggle')) {
      state.namesOpen = !state.namesOpen;
      render(document);
      var tb = document.querySelector('#' + ID + ' [data-pdx-vr-toggle]');
      if (tb) { try { tb.focus({ preventScroll: true }); } catch (e) {} }
      return;
    }
    if (b.hasAttribute('data-pdx-vr-chamber')) { selectChamber(b.getAttribute('data-pdx-vr-chamber')); render(document); return; }
    if (b.hasAttribute('data-pdx-vr-roll')) {
      state.rollKey = b.getAttribute('data-pdx-vr-roll');
      state.namesOpen = false;
      var r = currentRoll();
      if (r && !state.filter[state.rollKey]) state.filter[state.rollKey] = defaultFilter(r);
      state.query = '';
      render(document); return;
    }
    if (b.hasAttribute('data-pdx-vr-filter')) {
      var r2 = currentRoll();
      if (r2) state.filter[rollId(r2)] = b.getAttribute('data-pdx-vr-filter');
      render(document);
    }
  }
  function onInput(e) {
    if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-pdx-vr-rollpick')) {
      state.rollKey = e.target.value;
      state.namesOpen = false;
      var rp = currentRoll();
      if (rp && !state.filter[state.rollKey]) state.filter[state.rollKey] = defaultFilter(rp);
      state.query = '';
      render(document);
      return;
    }
    if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-pdx-vr-search')) {
      state.query = e.target.value || '';
      render(document);
    }
  }

  function getJson(url) {
    return fetch(url, { headers: { accept: 'application/json' } }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  }
  function loadPeople() {
    if (window.PDX_BILL_ROLLCALL_PEOPLE) return Promise.resolve(window.PDX_BILL_ROLLCALL_PEOPLE);
    return new Promise(function (res) {
      var s = document.createElement('script');
      s.src = '/bill-rollcall-people.js';
      s.onload = function () { res(window.PDX_BILL_ROLLCALL_PEOPLE || {}); };
      s.onerror = function () { res({}); };
      document.head.appendChild(s);
    });
  }

  function boot() {
    var at = parsePath(location.pathname);
    if (!at || typeof fetch !== 'function') return;
    var doc = document;
    injectCss(doc);
    doc.addEventListener('click', onClick);
    doc.addEventListener('input', onInput);
    var key = billKey(at.sitting, at.number);
    var pub = key ? getJson('/api/vote-actions/bill?key=' + encodeURIComponent(key)) : Promise.resolve(null);
    var cur = /^\d+$/.test(at.sitting)
      ? getJson('/api/voting-record/measure-ref/' + encodeURIComponent(at.sitting) + '/' + encodeURIComponent(at.number)).then(function (d) {
          return d && d.measure && d.measure.id ? getJson('/api/voting-record/measure/' + encodeURIComponent(d.measure.id)) : null;
        })
      : Promise.resolve(null);
    Promise.all([pub, cur]).then(function (res) {
      var published = (res[0] && res[0].rolls) || [];
      var curated = (res[1] && res[1].rollcalls) || [];
      var rolls = mergeRolls(published, curated);
      var need = rolls.filter(function (r) { return r.from === 'curated'; });
      return (need.length ? loadPeople() : Promise.resolve({})).then(function (people) {
        need.forEach(function (r) { nameCurated(r, people); });
        rolls = rolls.filter(function (r) { return r.members.length; });
        state.rolls = rolls;
        var rec = doc.querySelector('#pdx-bill-doc [data-pdx-bill-record]');
        state.recordUrl = rec ? httpUrl(rec.href) : ((res[1] && res[1].measure && httpUrl(res[1].measure.sourceUrl)) || '');
        var main = doc.getElementById('pdx-bill-doc');
        var hasPills = !!(main && main.querySelector('.pdx-bill-glance-item[data-chamber]'));
        if (!main || (!rolls.length && !hasPills)) return;
        var chs = chambers();
        if (chs.length) selectChamber(chs.indexOf('house') >= 0 ? 'house' : chs[0]);
        if (state.pending) { var p = state.pending; state.pending = null; if (rollsFor(p[0]).length) selectChamber(p[0], p[1]); }
        state.built = true;
        place(doc);
        render(doc);
        wirePills(doc);
        if (typeof MutationObserver === 'function' && doc.body) {
          new MutationObserver(function () {
            var m = doc.getElementById('pdx-bill-doc');
            if (!m) return;
            var sec = doc.getElementById(ID);
            var anchor = substanceEnd(m);
            if (!sec || (anchor && anchor.nextSibling !== sec)) { place(doc); if (!sec || !sec.firstChild) render(doc); }
            wirePills(doc);
          }).observe(doc.body, { childList: true, subtree: true });
        }
      });
    }).catch(function () { /* leave the page as it was */ });
  }

  window.PDXBillVotingRecord = { billKey: billKey, parsePath: parsePath, mergeRolls: mergeRolls, fromPublished: fromPublished, fromCurated: fromCurated, nameCurated: nameCurated, defaultFilter: defaultFilter, parseTally: parseTally };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})();
