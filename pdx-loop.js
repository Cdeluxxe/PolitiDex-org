/* ═══════════════════════════════════════════════════════════════════════════
   pdx-loop.js — "What's next": the record, the reforms, your rep
   ───────────────────────────────────────────────────────────────────────────
   PolitiDex has three steps a reader can take, and they lived on pages that did
   not point at each other:

     1  SEE THE RECORD     topic pages (/i/), bill pages (/b/), profiles (/p/)
     2  SEE THE SOLUTION   the People's Mandate reforms (/mandate)
     3  TAKE ACTION        find your reps and write to them (/reps)

   This file adds one small strip at the bottom of a topic, bill or profile page
   that names all three and links each one, so no page is a dead end.

   WHAT IT READS, AND ADDS NOTHING TO
     · window.PDX_MANDATE_ITEMS (mandate-items.js) — which reforms touch a topic.
     · /mandate-bills.json — which reforms a bill is tied to (the same file the
       Mandate cards and bill-mandates.js read).
     · window.ISSUE_MAP — a topic's name and its parent topic.
     · window.CMP_DATA — a profile's name and office, so a sitting official gets
       a "Write to" button that opens the existing composer (ballot-actions.js).
   It computes no score, shows no count and makes no claim about anyone. A
   reform link is a link, not a rating.

   WHERE IT MOUNTS. Topic and profile pages draw their content in a full-screen
   panel that covers the page's own bar, so the strip goes inside that panel, as
   a SIBLING of the content host (never inside it, so a repaint cannot wipe it).
   On those two pages the strip also carries the room links the covered bar
   would have shown. A bill page draws its content in the page itself, so the
   strip goes at the end of the bill document.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXLoop) return;

  var STRIP_ID = 'pdx-loop';
  var ROOMS = [
    ['/reps', '🏛️ Who Represents Me'],
    ['/#say-vs-do', '👁️ Find the Record'],
    ['/ballot', '⭐ Your Ballot'],
    ['/mandate', '✊ Mandate'],
    ['/voice', '📣 District Voice'],
    ['/money', '💰 Follow the Money']
  ];

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ── Reforms ───────────────────────────────────────────────────────────────
  function anchor(agendaId) { return 'reform-' + String(agendaId || '').replace(/^agenda-/, ''); }
  function reformHref(agendaId) { return '/mandate#' + anchor(agendaId); }
  function itemKeys(m) {
    if (m && Array.isArray(m.issueKeys) && m.issueKeys.length) return m.issueKeys;
    return m && m.issueKey ? [m.issueKey] : [];
  }
  function issueParent(key) {
    try { var e = (window.ISSUE_MAP || {})[key]; return (e && e.parent) || ''; } catch (e2) { return ''; }
  }
  function issueLabel(key) {
    var e = null;
    try { e = (window.ISSUE_MAP || {})[key]; } catch (e2) {}
    var lb = (e && e.label) || String(key || '').replace(/_/g, ' ');
    // The map's labels lead with an emoji; the strip prints its own.
    return lb.replace(/^[^A-Za-z0-9]+/, '').trim() || lb;
  }
  // Every reform tied to any of these topic keys (a sub-topic also matches
  // through its parent), first match first, no repeats.
  function reformsForKeys(keys) {
    var items = window.PDX_MANDATE_ITEMS || [];
    var want = [];
    (keys || []).forEach(function (k) {
      if (!k) return;
      if (want.indexOf(k) < 0) want.push(k);
      var p = issueParent(k);
      if (p && want.indexOf(p) < 0) want.push(p);
    });
    var out = [], seen = {};
    want.forEach(function (k) {
      items.forEach(function (m) {
        if (seen[m.agendaId]) return;
        if (itemKeys(m).indexOf(k) >= 0) {
          seen[m.agendaId] = 1;
          out.push({ id: m.agendaId, name: m.name || m.title || m.agendaId, icon: m.icon || '✊', topic: itemKeys(m)[0] || '' });
        }
      });
    });
    return out;
  }

  // A reform chip wears the topic-tree family colour of its reform's primary
  // topic (mandate-items.js issueKey), from the one colour table the topic tree,
  // topic cards and bill topic chips read (issue-colors.js skin). A topic the
  // table does not place, or a page without issue-colors.js, stays plain.
  function tintAttr(topic) {
    var IC = window.PDXIssueColors;
    if (!topic || !IC || typeof IC.skin !== 'function') return '';
    try { var sk = IC.skin(topic); return (sk && sk.on && sk.attr) || ''; } catch (e) { return ''; }
  }

  // ── Markup ────────────────────────────────────────────────────────────────
  function step(n, title, sub, body) {
    return '<li class="pdx-loop-step" data-pdx-loop-step="' + n + '">' +
        '<span class="pdx-loop-n" aria-hidden="true">' + n + '</span>' +
        '<div class="pdx-loop-txt">' +
          '<h3 class="pdx-loop-h">' + esc(title) + '</h3>' +
          '<p class="pdx-loop-sub">' + esc(sub) + '</p>' +
          '<div class="pdx-loop-acts">' + body + '</div>' +
        '</div>' +
      '</li>';
  }
  function link(href, text, cls) {
    return '<a class="pdx-loop-a' + (cls ? ' ' + cls : '') + '" href="' + esc(href) + '">' + esc(text) + '</a>';
  }
  function here(text) { return '<span class="pdx-loop-here" aria-current="page">' + esc(text) + '</span>'; }

  // ctx: { kind: 'issue'|'bill'|'person', issueKeys: [], reforms: [{id,name,icon}],
  //        recordHtml: '', contact: { pid, name } | null, rooms: bool }
  function stripHtml(ctx) {
    ctx = ctx || {};
    var reforms = (ctx.reforms || []).slice(0, 3);
    var r2 = reforms.map(function (r) {
      return '<a class="pdx-loop-a pdx-loop-chip" href="' + esc(reformHref(r.id)) + '" data-pdx-loop-reform="' + esc(r.id) + '"' +
        (r.topic ? ' data-pdx-loop-topic="' + esc(r.topic) + '"' : '') + tintAttr(r.topic) + '>' +
        '<span aria-hidden="true">' + esc(r.icon) + '</span> ' + esc(r.name) + '</a>';
    }).join('') + link('/mandate', reforms.length ? 'All reforms' : 'Browse the reforms', 'pdx-loop-more');

    var r3 = '';
    if (ctx.contact && ctx.contact.pid) {
      r3 += '<button type="button" class="pdx-loop-a pdx-loop-btn" data-pdx-contact-rep="' + esc(ctx.contact.pid) + '">' +
        '✉️ Write to ' + esc(ctx.contact.name) + '</button>';
    }
    r3 += link('/reps', ctx.contact ? 'Find your own reps' : '✉️ Find and contact your reps', ctx.contact ? 'pdx-loop-more' : 'pdx-loop-btn');

    var sub2 = reforms.length
      ? 'Changes people are asking for that touch this. Each one lists the bills tied to it.'
      : 'See the changes people are asking for, and the bills tied to each one.';

    var rooms = '';
    if (ctx.rooms) {
      rooms = '<nav class="pdx-loop-rooms" aria-label="More of PolitiDex">' +
        ROOMS.map(function (r) { return '<a class="pdx-loop-room" href="' + r[0] + '">' + esc(r[1]) + '</a>'; }).join('') +
        '</nav>';
    }
    return '<h2 class="pdx-loop-title">What\u2019s next</h2>' +
      '<ol class="pdx-loop-steps">' +
        step(1, 'See the record', 'What they said, and how they voted.', ctx.recordHtml || here('You are here')) +
        step(2, 'See proposed reforms', sub2, r2) +
        step(3, 'Contact your rep', 'Find who represents you and write to them. You send it yourself.', r3) +
      '</ol>' + rooms;
  }

  function paint(host, ctx) {
    if (!host) return null;
    var sec = document.getElementById(STRIP_ID);
    var html = stripHtml(ctx);
    if (!sec) {
      sec = document.createElement('section');
      sec.id = STRIP_ID;
      sec.className = 'pdx-loop';
      sec.setAttribute('aria-label', 'What\u2019s next');
      sec.setAttribute('data-pdx-loop-kind', ctx.kind || '');
    }
    if (sec.getAttribute('data-pdx-loop-html') !== html) {
      sec.innerHTML = html;
      sec.setAttribute('data-pdx-loop-html', html);
    }
    if (sec.parentNode !== host || host.lastElementChild !== sec) host.appendChild(sec);
    return sec;
  }

  // ── Topic page (/i/<key>) ─────────────────────────────────────────────────
  function pathKey(prefix) {
    var m = String(location.pathname || '').match(new RegExp('^/' + prefix + '/([^/?#]+)'));
    if (!m) return '';
    try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
  }
  function mountIssue() {
    var panel = document.getElementById('pdx-issue-file');
    var body = panel && panel.querySelector('.pdxif-body');
    if (!body) return false;
    var key = pathKey('i');
    paint(body, {
      kind: 'issue',
      reforms: reformsForKeys(key ? [key] : []),
      recordHtml: here('You are here') + link('#pdx-issue-bills', 'All bills on this topic', 'pdx-loop-more'),
      rooms: true
    });
    return true;
  }

  // ── Profile page (/p/<pid>) ───────────────────────────────────────────────
  function sitting(rec) {
    if (!rec || rec.candidate) return false;
    var off = String(rec.office || '');
    return !!off && !/^former\b/i.test(off) && !/candidate/i.test(off);
  }
  // The topics a person has a documented position or on-record evidence on —
  // the same read the homepage's Mandate cue uses (stance-helpers.js).
  function personKeys(pid, rec) {
    var keys = [];
    try {
      var map = typeof window._issueEvidenceMap === 'function' ? (window._issueEvidenceMap(pid, rec) || {}) : {};
      Object.keys(map).forEach(function (k) {
        var b = map[k] || {};
        if (b.position || (b.promises && b.promises.length) || (b.spotlight && b.spotlight.length)) keys.push(k);
      });
    } catch (e) {}
    return keys;
  }
  function mountPerson() {
    var body = document.getElementById('modal-body');
    if (!body || !document.getElementById('modal-content')) return false;
    var pid = String(window._pdxCurrentProfileId || pathKey('p') || '');
    var rec = null;
    try { rec = pid && window.CMP_DATA ? window.CMP_DATA[pid] : null; } catch (e) {}
    var canWrite = sitting(rec) && !!window.PDXActions;
    paint(body, {
      kind: 'person',
      reforms: reformsForKeys(personKeys(pid, rec)),
      contact: canWrite ? { pid: pid, name: rec.name || pid.replace(/_/g, ' ') } : null,
      rooms: true
    });
    return true;
  }

  // ── Bill page (/b/<congress>/<number>) ────────────────────────────────────
  var _billData = null, _billAsked = false;
  function billReforms() {
    var BM = window.PDXBillMandates;
    if (!_billData || !BM || typeof BM.fromPath !== 'function' || typeof BM.reformsFor !== 'function') return [];
    var ref = BM.fromPath(location.pathname);
    if (!ref) return [];
    var names = {};
    (window.PDX_MANDATE_ITEMS || []).forEach(function (m) { names[m.agendaId] = m; });
    return BM.reformsFor(_billData, ref).map(function (r) {
      var m = names[r.key] || {};
      return { id: r.key, name: m.name || r.title, icon: m.icon || '✊', topic: itemKeys(m)[0] || '' };
    });
  }
  function mountBill() {
    var doc = document.getElementById('pdx-bill-doc');
    if (!doc || doc.hasAttribute('data-pdx-bill-pending') || doc.hasAttribute('data-pdx-bill-empty')) return false;
    var keys = [];
    var nodes = doc.querySelectorAll('[data-pdx-bill-issue-key]');
    for (var i = 0; i < nodes.length; i++) {
      var k = nodes[i].getAttribute('data-pdx-bill-issue-key');
      if (k && keys.indexOf(k) < 0) keys.push(k);
    }
    if (!_billAsked && typeof fetch === 'function') {
      _billAsked = true;
      fetch('/mandate-bills.json', { credentials: 'omit' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { if (j) { _billData = j; mountBill(); } })
        .catch(function () {});
    }
    // The bill's own reforms first (hand-reviewed ties), then reforms on its topics.
    var reforms = billReforms(), seen = {};
    reforms.forEach(function (r) { seen[r.id] = 1; });
    reformsForKeys(keys).forEach(function (r) { if (!seen[r.id]) { seen[r.id] = 1; reforms.push(r); } });
    var rec = keys.length
      ? link('/i/' + encodeURIComponent(keys[0]), 'All bills on ' + issueLabel(keys[0]), 'pdx-loop-btn')
      : link('/library?mode=legislation', 'Browse all bills', 'pdx-loop-btn');
    paint(doc, { kind: 'bill', reforms: reforms, recordHtml: rec, rooms: false });
    return true;
  }

  // ── Boot ──────────────────────────────────────────────────────────────────
  function kind() {
    if (document.querySelector('.pdx-issue-bar')) return 'issue';
    if (document.querySelector('.pdx-person-bar')) return 'person';
    if (document.querySelector('.pdx-bill-bar')) return 'bill';
    return '';
  }
  var MOUNT = { issue: mountIssue, person: mountPerson, bill: mountBill };
  var _queued = false;
  function refresh() {
    if (_queued) return;
    _queued = true;
    var run = function () { _queued = false; var f = MOUNT[kind()]; if (f) { try { f(); } catch (e) {} } };
    if (window.requestAnimationFrame) window.requestAnimationFrame(run); else setTimeout(run, 16);
  }
  function boot() {
    if (!kind()) return;
    refresh();
    // The panels are built after first paint and repainted on navigation inside
    // the page; watch the body's direct children and the content hosts only.
    if ('MutationObserver' in window) {
      var mo = new MutationObserver(function (list) {
        for (var i = 0; i < list.length; i++) {
          var t = list[i].target;
          if (t && t.id === STRIP_ID) continue;
          if (t && t.closest && t.closest('#' + STRIP_ID)) continue;
          refresh();
          return;
        }
      });
      mo.observe(document.body, { childList: true });
      var watch = function () {
        ['modal-content', 'pdx-issue-file-head', 'pdx-bill-doc'].forEach(function (id) {
          var n = document.getElementById(id);
          if (n && !n.__pdxLoopWatched) { n.__pdxLoopWatched = 1; mo.observe(n, { childList: true }); }
        });
      };
      watch();
      new MutationObserver(watch).observe(document.body, { childList: true });
    }
    window.addEventListener('popstate', refresh);
    window.addEventListener('load', refresh);
    // The composer (ballot-actions.js) and the bill document arrive after boot.
    setTimeout(refresh, 1500);
    setTimeout(refresh, 4000);
  }

  window.PDXLoop = {
    stripHtml: stripHtml,
    reformsForKeys: reformsForKeys,
    reformHref: reformHref,
    refresh: refresh,
    ROOMS: ROOMS
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
