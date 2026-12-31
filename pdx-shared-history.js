/* pdx-shared-history.js — one history for page views, Eye searches and Compass topics.
   Signed-out: kept in localStorage. Signed-in: merged into the account through
   /api/shared-history (Firebase ID token verified on the server). Users can see
   and clear their own history. Loaded on demand by the Eye and by Compass. */
(function () {
  'use strict';
  if (window.PDXSharedHistory) return;
  var KEY = 'pdx_shared_history_v1';
  var CLEARED_KEY = 'pdx_shared_history_cleared_at';
  var MAX = 40;
  var listeners = [];

  function read() {
    try {
      var a = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(a) ? a.filter(valid) : [];
    } catch (e) { return []; }
  }
  function write(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX))); } catch (e) {}
    listeners.forEach(function (fn) { try { fn(); } catch (e) {} });
  }
  function valid(e) {
    return e && typeof e === 'object' && /^(page|search|compass)$/.test(e.kind) && typeof e.label === 'string' && e.label && typeof e.at === 'number';
  }
  function clean(s, n) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n || 140); }
  function safeHref(h) {
    h = String(h || '');
    return /^\/[a-z0-9\/_.%?=&:#-]*$/i.test(h) && h.indexOf('//') !== 0 ? h.slice(0, 300) : '';
  }
  function idFor(e) { return e.kind + '|' + (e.href || '') + '|' + e.label.toLowerCase(); }

  function record(entry) {
    if (!entry) return null;
    var e = {
      kind: entry.kind,
      label: clean(entry.label),
      href: safeHref(entry.href),
      topic: clean(entry.topic, 80),
      at: typeof entry.at === 'number' ? entry.at : Date.now()
    };
    if (!valid(e)) return null;
    var id = idFor(e);
    var list = read().filter(function (x) { return idFor(x) !== id; });
    list.unshift(e);
    write(list);
    scheduleSync();
    return e;
  }

  function list(limit) {
    var l = read().sort(function (a, b) { return b.at - a.at; });
    return typeof limit === 'number' ? l.slice(0, limit) : l;
  }

  function clear() {
    var now = Date.now();
    try { localStorage.setItem(CLEARED_KEY, String(now)); } catch (e) {}
    write([]);
    return token().then(function (t) {
      if (!t) return;
      return fetch('/api/shared-history', { method: 'DELETE', headers: { authorization: 'Bearer ' + t } }).catch(function () {});
    });
  }

  function clearedAt() {
    try { return Number(localStorage.getItem(CLEARED_KEY)) || 0; } catch (e) { return 0; }
  }

  function signedInUser() {
    try {
      var fb = window.firebase;
      var cu = fb && fb.auth && typeof fb.auth === 'function' ? fb.auth().currentUser : null;
      if (cu && !cu.isAnonymous && typeof cu.getIdToken === 'function') return cu;
    } catch (e) {}
    try {
      var pu = window.PDXAuth && window.PDXAuth.state === 'in' ? window.PDXAuth.user : null;
      if (pu && !pu.isAnonymous && typeof pu.getIdToken === 'function') return pu;
    } catch (e) {}
    return null;
  }
  function token() {
    var u = signedInUser();
    if (!u) return Promise.resolve(null);
    try { return Promise.resolve(u.getIdToken()).then(function (t) { return t || null; }, function () { return null; }); }
    catch (e) { return Promise.resolve(null); }
  }

  // Merge: union by id, newest time wins, drop anything at or before the last clear.
  function merge(a, b) {
    var cut = clearedAt();
    var by = {};
    a.concat(b).filter(valid).forEach(function (e) {
      if (e.at <= cut) return;
      var id = idFor(e);
      if (!by[id] || e.at > by[id].at) by[id] = { kind: e.kind, label: clean(e.label), href: safeHref(e.href), topic: clean(e.topic, 80), at: e.at };
    });
    return Object.keys(by).map(function (k) { return by[k]; }).sort(function (x, y) { return y.at - x.at; }).slice(0, MAX);
  }

  var syncing = null;
  var timer = null;
  function sync() {
    if (syncing) return syncing;
    syncing = token().then(function (t) {
      if (!t) return null;
      return fetch('/api/shared-history', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + t },
        body: JSON.stringify({ entries: read(), clearedAt: clearedAt() })
      }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
        if (d && Array.isArray(d.entries)) write(merge(read(), d.entries));
        return d;
      });
    }).catch(function () { return null; }).then(function (d) { syncing = null; return d; });
    return syncing;
  }
  function scheduleSync() {
    if (!signedInUser()) return;
    clearTimeout(timer);
    timer = setTimeout(sync, 1500);
  }

  // Page views: profile pages and other public pages, named by the document title.
  function recordPageView() {
    try {
      var path = location.pathname + (location.search || '');
      if (/^\/(admin|api|compass)?\/?$/.test(location.pathname) && location.pathname !== '/') return;
      if (/^\/admin/.test(location.pathname)) return;
      var label = clean(document.title.replace(/\s*[|\u00b7\u2022\u2013\u2014-]\s*PolitiDex.*$/i, ''), 140) || location.pathname;
      if (location.pathname === '/') label = 'PolitiDex homepage';
      record({ kind: 'page', label: label, href: path });
    } catch (e) {}
  }

  function contextLine() {
    var here = location.pathname + (location.search || '');
    var items = list(12).filter(function (e) { return !(e.kind === 'page' && e.href === here); });
    // The newest Compass entry is the question being answered now; look past it.
    if (items.length && items[0].kind === 'compass') items = items.slice(1);
    if (!items.length) return '';
    var e = items[0];
    if (e.kind === 'page') return 'You were just looking at ' + e.label + '.';
    if (e.kind === 'search') return 'Your last search in the Eye was "' + e.label + '".';
    return 'You were just asking Compass about ' + e.label + '.';
  }

  window.PDXSharedHistory = {
    record: record,
    list: list,
    clear: clear,
    sync: sync,
    merge: merge,
    contextLine: contextLine,
    onChange: function (fn) { if (typeof fn === 'function') listeners.push(fn); },
    KEY: KEY
  };

  function watchAuth() {
    try {
      var fb = window.firebase;
      if (fb && fb.auth && typeof fb.auth === 'function') fb.auth().onAuthStateChanged(function (u) { if (u && !u.isAnonymous) sync(); });
    } catch (e) {}
  }
  function boot() { recordPageView(); watchAuth(); setTimeout(sync, 2500); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.addEventListener('storage', function (ev) { if (ev.key === KEY) listeners.forEach(function (fn) { try { fn(); } catch (e) {} }); });
})();
