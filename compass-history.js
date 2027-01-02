/* compass-history.js — Compass chat history.
   Signed-out visitors (including anonymous Firebase sessions): history lives in
   sessionStorage only, so it follows them from page to page during the visit and
   is gone when they leave. Nothing about a guest is saved in localStorage or on
   the server.
   Signed-in accounts: history is saved to the account through /api/compass-history
   (Firebase ID token verified on the server) and comes back on any device.
   A guest who signs in mid-visit carries the current session's conversation into
   the account.
   Covers the floating Compass (.pdx-co-log) and the /compass page (#cp-chat-log).
   Loaded by compass-overlay.js, so it runs wherever Compass runs. */
(function (root) {
  'use strict';
  if (root.PDXCompassHistory) return;
  var doc = root.document;
  var SESSION_KEY = 'pdx_compass_chat_session_v1';
  var OWNER_KEY = 'pdx_compass_chat_owner_v1';
  var LEGACY_KEY = 'pdx_compass_overlay_chat_v1';
  var MAX = 200;
  var API = '/api/compass-history';
  var SYNC_DELAY = 1500;

  function ss() { try { return root.sessionStorage || null; } catch (e) { return null; } }
  function ls() { try { return root.localStorage || null; } catch (e) { return null; } }

  // Older builds kept the floating Compass chat in localStorage. Move it into
  // this session once, then remove it so nothing stays on the device.
  function migrateLegacy() {
    try {
      var l = ls(), s = ss();
      if (!l) return;
      var old = l.getItem(LEGACY_KEY);
      if (old && s && !s.getItem(LEGACY_KEY)) s.setItem(LEGACY_KEY, old);
      if (old !== null) l.removeItem(LEGACY_KEY);
    } catch (e) {}
  }
  migrateLegacy();

  function newId() {
    try { if (root.crypto && root.crypto.randomUUID) return root.crypto.randomUUID().replace(/-/g, ''); } catch (e) {}
    return 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  }
  function valid(m) {
    return m && typeof m === 'object' && typeof m.id === 'string' && /^(overlay|page)$/.test(m.surface) &&
      /^(user|compass|system)$/.test(m.role) && typeof m.text === 'string' && m.text && typeof m.at === 'number';
  }
  function readSession() {
    try {
      var s = ss();
      var a = s ? JSON.parse(s.getItem(SESSION_KEY) || '[]') : [];
      return Array.isArray(a) ? a.filter(valid) : [];
    } catch (e) { return []; }
  }
  function writeSession(list) {
    try {
      var s = ss();
      if (s) s.setItem(SESSION_KEY, JSON.stringify(list.slice(-MAX)));
    } catch (e) {}
  }
  function owner() { try { var s = ss(); return (s && s.getItem(OWNER_KEY)) || ''; } catch (e) { return ''; } }
  function setOwner(uid) {
    try { var s = ss(); if (!s) return; if (uid) s.setItem(OWNER_KEY, uid); else s.removeItem(OWNER_KEY); } catch (e) {}
  }

  // ── Auth ────────────────────────────────────────────────────────────────
  var authState = 'unknown'; // unknown | out | in
  var authUser = null;
  function realUser(u) { return u && !u.isAnonymous && typeof u.getIdToken === 'function' ? u : null; }
  function token() {
    var u = realUser(authUser);
    if (!u) return Promise.resolve(null);
    try { return Promise.resolve(u.getIdToken()).then(function (t) { return t || null; }, function () { return null; }); }
    catch (e) { return Promise.resolve(null); }
  }
  function api(method, body) {
    return token().then(function (t) {
      if (!t) return null;
      var opts = { method: method, headers: { authorization: 'Bearer ' + t }, cache: 'no-store' };
      if (body) { opts.headers['content-type'] = 'application/json'; opts.body = JSON.stringify(body); }
      return root.fetch(API, opts).then(function (r) { return r.ok ? r.json() : null; });
    }).catch(function () { return null; });
  }

  // ── Surfaces ────────────────────────────────────────────────────────────
  var surfaces = {
    overlay: { sel: '.pdx-co-log', observed: null, rendering: false, lastSnap: null },
    page: { sel: '#cp-chat-log', observed: null, rendering: false, lastSnap: null }
  };
  function logEl(name) { return doc.querySelector(surfaces[name].sel); }

  function overlayRole(d) {
    var c = ' ' + (d.className || '') + ' ';
    if (c.indexOf(' pdx-co-msg-user ') !== -1) return 'user';
    if (c.indexOf(' pdx-co-msg-system ') !== -1) return 'system';
    return 'compass';
  }
  function pageRole(d) {
    var c = ' ' + (d.className || '') + ' ';
    if (c.indexOf(' cp-msg-user ') !== -1) return 'user';
    if (c.indexOf(' cp-msg-system ') !== -1) return 'system';
    return 'compass';
  }
  function nodeText(d) { return String(d.textContent || '').replace(/\s+\n/g, '\n').trim(); }

  // The /compass page prefixes each message with a visible label.
  function pageText(d) {
    var label = d.querySelector && d.querySelector('.cp-msg-label');
    var t = nodeText(d);
    if (label) {
      var l = String(label.textContent || '').trim();
      if (l && t.indexOf(l) === 0) t = t.slice(l.length).trim();
    }
    return t;
  }

  function childrenOf(name, log) {
    var out = [];
    for (var i = 0; i < log.children.length; i++) {
      var d = log.children[i];
      if (name === 'page' && !(d.classList && d.classList.contains('cp-msg'))) continue;
      out.push(d);
    }
    return out;
  }

  // Read what is on screen. Each node keeps its history id, so re-reading the
  // same conversation never creates duplicates.
  function snapshot(name) {
    var log = logEl(name);
    if (!log) return null;
    var kids = childrenOf(name, log);
    var snap = [];
    var base = Date.now();
    kids.forEach(function (d, i) {
      var text = name === 'page' ? pageText(d) : nodeText(d);
      if (!text) return;
      var id = d.getAttribute('data-pdx-hist-id');
      if (!id) { id = newId(); d.setAttribute('data-pdx-hist-id', id); }
      var at = Number(d.getAttribute('data-pdx-hist-at'));
      if (!at) { at = base + i; d.setAttribute('data-pdx-hist-at', String(at)); }
      snap.push({ id: id, surface: name, role: name === 'page' ? pageRole(d) : overlayRole(d), text: text.slice(0, 4000), at: at });
    });
    return snap;
  }

  function sameList(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i].id !== b[i].id || a[i].text !== b[i].text) return false;
    return true;
  }

  // Session copy = stored messages of this surface that are no longer on screen
  // (e.g. trimmed from the overlay's own 40-message save) + what is on screen.
  function capture(name) {
    var sf = surfaces[name];
    if (sf.rendering) return;
    var snap = snapshot(name);
    if (!snap) return;
    if (sameList(sf.lastSnap, snap)) return;
    var prev = sf.lastSnap;
    sf.lastSnap = snap;
    var stored = readSession();
    var onScreen = {};
    snap.forEach(function (m) { onScreen[m.id] = true; });
    var kept = stored.filter(function (m) { return m.surface !== name || !onScreen[m.id]; });
    // Messages removed from the screen by the page itself (e.g. a replaced
    // guest-cap card) drop out only if they were on screen at the last read.
    if (prev) {
      var prevIds = {};
      prev.forEach(function (m) { prevIds[m.id] = true; });
      kept = kept.filter(function (m) { return !(m.surface === name && prevIds[m.id] && !onScreen[m.id]); });
    }
    var next = kept.concat(snap).sort(function (a, b) { return a.at - b.at; });
    writeSession(next);
    if (authState === 'in') scheduleSync();
  }

  function escHtml(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderPageNode(m) {
    var d = doc.createElement('div');
    d.className = 'cp-msg cp-msg-' + m.role;
    var label = m.role === 'compass' ? 'Compass' : (m.role === 'user' ? 'You' : 'Status');
    d.innerHTML = '<span class="cp-msg-label">' + label + '</span>' + escHtml(m.text);
    d.setAttribute('data-pdx-hist-id', m.id);
    d.setAttribute('data-pdx-hist-at', String(m.at));
    return d;
  }

  // Put stored history for a surface on screen, above anything already there
  // that is not part of it. Overlay messages are drawn by the overlay's own
  // restore (sessionStorage LEGACY_KEY), so here we only fill gaps for signed-in
  // history that arrived from the server.
  function showStored(name) {
    var log = logEl(name);
    if (!log) return;
    var stored = readSession().filter(function (m) { return m.surface === name; });
    if (!stored.length) return;
    var sf = surfaces[name];
    sf.rendering = true;
    try {
      if (name === 'page') {
        var existing = childrenOf('page', log);
        var ids = {};
        existing.forEach(function (d) { var id = d.getAttribute('data-pdx-hist-id'); if (id) ids[id] = true; });
        var missing = stored.filter(function (m) { return !ids[m.id]; });
        if (missing.length) {
          // The page always opens with its own welcome line; history replaces it
          // when the log holds nothing the visitor said yet.
          var onlyWelcome = existing.length && !existing.some(function (d) { return pageRole(d) === 'user'; }) &&
            !existing.some(function (d) { return d.getAttribute('data-pdx-hist-id'); });
          if (onlyWelcome) existing.forEach(function (d) { log.removeChild(d); });
          var frag = doc.createDocumentFragment();
          missing.forEach(function (m) { frag.appendChild(renderPageNode(m)); });
          log.insertBefore(frag, log.firstChild);
          log.scrollTop = log.scrollHeight;
        }
      } else {
        var have = childrenOf('overlay', log);
        var seen = {};
        have.forEach(function (d) { var id = d.getAttribute('data-pdx-hist-id'); if (id) seen[id] = true; });
        // Match by text as well: the overlay restores its own saved chat without ids.
        var texts = {};
        have.forEach(function (d) { texts[overlayRole(d) + '|' + nodeText(d)] = (texts[overlayRole(d) + '|' + nodeText(d)] || 0) + 1; });
        var add = [];
        stored.forEach(function (m) {
          var k = m.role + '|' + m.text;
          if (seen[m.id]) return;
          if (texts[k]) { texts[k]--; return; }
          add.push(m);
        });
        if (add.length) {
          var f = doc.createDocumentFragment();
          add.forEach(function (m) {
            var d = doc.createElement('div');
            d.className = 'pdx-co-msg pdx-co-msg-' + m.role;
            d.textContent = m.text;
            d.setAttribute('data-pdx-hist-id', m.id);
            d.setAttribute('data-pdx-hist-at', String(m.at));
            f.appendChild(d);
          });
          log.insertBefore(f, log.firstChild);
          log.scrollTop = log.scrollHeight;
        }
      }
    } catch (e) {}
    sf.rendering = false;
    sf.lastSnap = snapshot(name);
  }

  function clearScreen(name) {
    var log = logEl(name);
    if (!log) return;
    var sf = surfaces[name];
    sf.rendering = true;
    try { childrenOf(name, log).forEach(function (d) { log.removeChild(d); }); } catch (e) {}
    sf.rendering = false;
    sf.lastSnap = [];
  }

  // ── Observation ─────────────────────────────────────────────────────────
  var captureTimer = null;
  function scheduleCapture() {
    clearTimeout(captureTimer);
    captureTimer = setTimeout(function () { capture('overlay'); capture('page'); }, 250);
  }
  function observeLogs() {
    if (typeof root.MutationObserver !== 'function') return;
    ['overlay', 'page'].forEach(function (name) {
      var log = logEl(name);
      var sf = surfaces[name];
      if (log && sf.observed !== log) {
        sf.observed = log;
        new root.MutationObserver(scheduleCapture).observe(log, { childList: true, subtree: true, characterData: true });
        showStored(name);
        scheduleCapture();
      }
    });
  }

  // ── Server sync (signed-in only) ────────────────────────────────────────
  var syncTimer = null;
  var syncedIds = {};
  var clearedAt = 0;
  function scheduleSync() {
    if (authState !== 'in') return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(pushNew, SYNC_DELAY);
  }
  function pushNew() {
    if (authState !== 'in') return Promise.resolve(null);
    capture('overlay'); capture('page');
    var pending = readSession().filter(function (m) { return !syncedIds[m.id] && m.at > clearedAt; });
    if (!pending.length) return Promise.resolve(null);
    return api('POST', { messages: pending }).then(function (d) {
      if (d && Array.isArray(d.messages)) {
        pending.forEach(function (m) { syncedIds[m.id] = true; });
        adoptServer(d);
      }
      return d;
    });
  }
  function adoptServer(d) {
    clearedAt = Number(d.clearedAt) || 0;
    var server = (d.messages || []).filter(valid);
    server.forEach(function (m) { syncedIds[m.id] = true; });
    var local = readSession().filter(function (m) { return m.at > clearedAt; });
    var byId = {};
    var merged = [];
    server.concat(local).forEach(function (m) { if (!byId[m.id]) { byId[m.id] = true; merged.push(m); } });
    merged.sort(function (a, b) { return a.at - b.at; });
    writeSession(merged);
    // Keep the overlay's own saved-chat copy in step so its restore shows the
    // account history on the next page or open.
    try {
      var s = ss();
      if (s) {
        var ov = merged.filter(function (m) { return m.surface === 'overlay'; }).slice(-40)
          .map(function (m) { return { role: m.role, text: m.text }; });
        if (ov.length) s.setItem(LEGACY_KEY, JSON.stringify(ov));
      }
    } catch (e) {}
    showStored('overlay');
    showStored('page');
  }
  function pull() {
    return api('GET').then(function (d) {
      if (d && Array.isArray(d.messages)) {
        adoptServer(d);
        return pushNew();
      }
      return null;
    });
  }

  function onAuth(u) {
    var real = realUser(u);
    var prev = authState;
    if (real) {
      var prevOwner = owner();
      if (prevOwner && prevOwner !== real.uid) {
        // A different account used this tab session: never show or upload its chat.
        writeSession([]);
        clearScreen('overlay'); clearScreen('page');
        try { var s = ss(); if (s) s.removeItem(LEGACY_KEY); } catch (e) {}
        syncedIds = {};
      }
      authState = 'in';
      authUser = real;
      setOwner(real.uid);
      // Guest conversation from earlier in this visit is carried into the account.
      pull();
    } else {
      authUser = null;
      authState = 'out';
      if (prev === 'in' || owner()) {
        // Signed out: the account's history leaves this browser session.
        writeSession([]);
        setOwner('');
        clearScreen('overlay'); clearScreen('page');
        try { var s2 = ss(); if (s2) s2.removeItem(LEGACY_KEY); } catch (e2) {}
        syncedIds = {};
        clearedAt = 0;
      }
    }
    updateButtons();
  }

  var authTries = 0;
  function bindAuth() {
    var fb = root.firebase;
    if (fb && typeof fb.auth === 'function') {
      try { fb.auth().onAuthStateChanged(onAuth); return; } catch (e) {}
    }
    if (root.PDXAuth && root.PDXAuth.known) { onAuth(root.PDXAuth.user); return; }
    if (++authTries < 40) { setTimeout(bindAuth, 500); return; }
    onAuth(null); // no Firebase on this page: treat as signed out
  }

  // ── Clear history control ───────────────────────────────────────────────
  function clear() {
    clearTimeout(syncTimer);
    writeSession([]);
    try { var s = ss(); if (s) s.removeItem(LEGACY_KEY); } catch (e) {}
    try { var l = ls(); if (l) l.removeItem(LEGACY_KEY); } catch (e2) {}
    clearScreen('overlay');
    clearScreen('page');
    syncedIds = {};
    if (authState !== 'in') return Promise.resolve(true);
    return api('DELETE').then(function (d) {
      if (d) clearedAt = Number(d.clearedAt) || Date.now();
      return !!d;
    });
  }

  function makeButton(cls) {
    var b = doc.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.setAttribute('data-pdx-compass-clear-history', '1');
    b.textContent = 'Clear history';
    b.title = 'Clear your Compass chat history';
    b.addEventListener('click', function () {
      b.disabled = true;
      clear().then(function (ok) {
        b.disabled = false;
        b.textContent = ok ? 'History cleared' : 'Could not clear — try again';
        setTimeout(function () { b.textContent = 'Clear history'; }, 2500);
      });
    });
    return b;
  }
  function styleButtons() {
    if (doc.getElementById('pdx-compass-history-style')) return;
    var st = doc.createElement('style');
    st.id = 'pdx-compass-history-style';
    st.textContent = '.pdx-compass-clear-history{font:inherit;font-size:.74rem;line-height:1;padding:.3rem .55rem;border-radius:999px;border:1px solid rgba(212,175,55,.45);background:transparent;color:inherit;cursor:pointer;opacity:.85;white-space:nowrap}' +
      '.pdx-compass-clear-history:hover,.pdx-compass-clear-history:focus-visible{opacity:1}' +
      '.pdx-compass-clear-history[disabled]{opacity:.5;cursor:default}' +
      '.cp-compass-clear-history{margin:.35rem 0 .5rem auto;display:block}';
    (doc.head || doc.documentElement).appendChild(st);
  }
  function placeButtons() {
    var head = doc.querySelector('.pdx-co-chat .pdx-co-head-actions');
    if (head && !head.querySelector('[data-pdx-compass-clear-history]')) {
      styleButtons();
      head.insertBefore(makeButton('pdx-compass-clear-history'), head.firstChild);
    }
    var pageLog = doc.getElementById('cp-chat-log');
    if (pageLog && pageLog.parentNode && !pageLog.parentNode.querySelector('[data-pdx-compass-clear-history]')) {
      styleButtons();
      pageLog.parentNode.insertBefore(makeButton('pdx-compass-clear-history cp-compass-clear-history'), pageLog);
    }
  }
  function updateButtons() {
    var signed = authState === 'in';
    Array.prototype.forEach.call(doc.querySelectorAll('[data-pdx-compass-clear-history]'), function (b) {
      b.title = signed ? 'Clear the Compass chat history saved to your account' : 'Clear this visit\'s Compass chat history';
    });
  }

  // The settings panel's existing clear button clears account history too.
  doc.addEventListener('click', function (ev) {
    var t = ev.target;
    var btn = t && t.closest ? t.closest('#pdx-co-clear-chat') : null;
    if (!btn) return;
    clear().then(function (ok) {
      var n = doc.getElementById('pdx-co-set-note');
      if (n) n.textContent = ok ? 'Compass chat history cleared.' : 'Could not clear your account history — try again.';
    });
  }, true);

  function tick() { observeLogs(); placeButtons(); }
  function start() {
    tick();
    if (typeof root.MutationObserver === 'function') {
      new root.MutationObserver(tick).observe(doc.documentElement, { childList: true, subtree: true });
    }
    bindAuth();
    root.addEventListener('pagehide', function () { capture('overlay'); capture('page'); if (authState === 'in') pushNew(); });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', start);
  else start();

  root.PDXCompassHistory = {
    clear: clear,
    session: readSession,
    sync: pushNew,
    state: function () { return authState; }
  };
})(window);
