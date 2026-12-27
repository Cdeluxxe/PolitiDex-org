// ─────────────────────────────────────────────────────────────────────────
// All-Seeing Eye, sitewide — lightweight loader for the profile (/p/), issue
// (/i/), Evidence Locker (/evidence) and bill (/b/) documents.
//
// The homepage carries the Eye's markup and its stylesheet inline and loads
// all-seeing-eye.js up front. These documents deliberately do not (the shell
// tests keep all-seeing-eye.js off their first load), so this small script adds
// an Eye trigger to the page header and, only when the reader opens it, mounts
// the Eye markup + stylesheet in an overlay and lazy-loads all-seeing-eye.js.
//
// It never mounts #pdx-compass-topstrip. On a profile it adds an
// "On this profile" section above the global results, and whenever a query is
// typed it offers a one-tap "Ask Compass about '<query>'" handoff.
// ─────────────────────────────────────────────────────────────────────────
(function () {
  'use strict';
  if (window.PDXEyeSitewide) return;

  var EYE_MARKUP = "    <div class=\"pdx-eye-row\">\n      <div class=\"pdx-eye-shell max-w-7xl mx-auto px-4\">\n        <div id=\"pdx-eye\" class=\"pdx-eye-box\" role=\"search\" data-compass-target=\"search-eye\">\n          <div class=\"pdx-eye-field\">\n            <button type=\"button\" id=\"pdx-eye-compass-btn\" class=\"pdx-eye-glyph pdx-co-bar-emblem\" data-co-bar=\"ask\" aria-label=\"Open Compass assistant\" title=\"Compass \u2014 Bound by Truth\">\n              <picture aria-hidden=\"true\">\n                <source srcset=\"/assets/compass-truth-north.webp\" type=\"image/webp\" />\n                <img src=\"/assets/compass-truth-north.png\" alt=\"\" width=\"28\" height=\"28\" decoding=\"async\" />\n              </picture>\n            </button>\n            <!-- A one-line-tall TEXTAREA, not an <input>. The field has always\n                 accepted a pasted sentence (there was never a maxlength) but it\n                 showed only the tail of one, so pasting a claim looked like the\n                 box had eaten it. A textarea that starts at exactly one line and\n                 grows to at most four (see growField() in all-seeing-eye.js)\n                 keeps the resting shape identical while making a paste visible.\n                 Enter never inserts a newline \u2014 the keydown handler owns that\n                 key \u2014 so it still behaves as a search field, not a composer. -->\n            <textarea id=\"pdx-eye-input\" class=\"pdx-eye-input\" rows=\"1\" role=\"combobox\"\n                   aria-expanded=\"false\" aria-controls=\"pdx-eye-panel\" aria-autocomplete=\"list\"\n                   aria-label=\"Find the record \u2014 search the archive by name, bill number or issue, or paste a claim to check\"\n                   autocomplete=\"off\" autocorrect=\"off\" autocapitalize=\"off\" spellcheck=\"false\"\n                   inputmode=\"search\" enterkeyhint=\"search\"\n                   placeholder=\"Find a name, bill, issue \u2014 or paste a claim\u2026\"></textarea>\n            <button id=\"pdx-eye-clear\" class=\"pdx-eye-clear\" type=\"button\" aria-label=\"Clear search\" tabindex=\"-1\">&times;</button>\n            <kbd class=\"pdx-eye-key\" aria-hidden=\"true\">/</kbd>\n            <div class=\"pdx-co-bar-controls\" role=\"group\" aria-label=\"Compass controls\">\n              <button type=\"button\" class=\"pdx-co-bar-ask\" data-co-bar=\"ask\" aria-label=\"Open Compass full screen\" title=\"Open Compass full screen\">Full screen</button>\n              <button type=\"button\" class=\"pdx-co-bar-btn\" data-co-bar=\"mic\" aria-pressed=\"false\" aria-label=\"Mute mic \u2014 stop listening\" title=\"Mute mic (stop listening)\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z\" fill=\"currentColor\"/><path d=\"M5 11a7 7 0 0 0 14 0M12 18v3\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg></button>\n              <button type=\"button\" class=\"pdx-co-bar-btn\" data-co-bar=\"voice\" aria-pressed=\"false\" aria-label=\"Mute voice \u2014 turn Compass spoken audio off\" title=\"Mute voice (audio off)\"><svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><path d=\"M4 9v6h4l5 4V5L8 9H4z\" fill=\"currentColor\"/><path d=\"M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\"/></svg></button>\n            </div>\n          </div>\n          <div id=\"pdx-eye-panel\" class=\"pdx-eye-panel\" role=\"listbox\" aria-label=\"Search results\"></div>\n        </div>\n      </div>\n    </div>\n";

  var doc = document;
  var overlay = null, mounted = false, loading = null, lastFocus = null;
  var billsCache = { pid: '', rows: null, pending: false };
  var observer = null, decorating = false;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function path() { return String(location.pathname || '/').toLowerCase(); }
  function pageKind() {
    var p = path();
    if (/^\/p\//.test(p) || /\/person\.html$/.test(p)) return 'person';
    if (/^\/(i|issue)\//.test(p) || /\/issue\.html$/.test(p)) return 'issue';
    if (/^\/evidence(\/|\.html)?$/.test(p)) return 'evidence';
    if (/^\/b\//.test(p) || /\/bill\.html$/.test(p)) return 'bill';
    return '';
  }
  function profilePid() {
    if (pageKind() !== 'person') return '';
    var pid = '';
    try { pid = String(window._pdxCurrentProfileId || ''); } catch (e) {}
    if (!pid) {
      var m = path().match(/^\/p\/([^\/?#]+)/);
      if (m) { try { pid = decodeURIComponent(m[1]); } catch (e2) { pid = m[1]; } }
    }
    if (!pid) { try { pid = new URLSearchParams(location.search).get('p') || ''; } catch (e3) {} }
    return pid;
  }
  function profileName(pid) {
    try {
      var el = doc.getElementById('modal-name-small');
      var t = el && el.textContent.trim();
      if (t) return t;
    } catch (e) {}
    try {
      var P = window.PROFILES && window.PROFILES[pid];
      if (P && P.name) return P.name;
      var C = window.CMP_DATA && window.CMP_DATA[pid];
      if (C && C.name) return C.name;
    } catch (e2) {}
    return '';
  }

  // ── script / style loading ───────────────────────────────────────────
  function loadScript(src) {
    return new Promise(function (resolve) {
      var have = doc.querySelector('script[src="' + src + '"], script[src="' + src.replace(/^\//, '') + '"]');
      if (have) {
        if (have.getAttribute('data-eyesw-loaded') === '1' || have.readyState === 'complete' || !have.defer) {
          // Already in the document: if it has executed we resolve now; otherwise wait for it.
        }
        resolve(have);
        return;
      }
      var s = doc.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = function () { s.setAttribute('data-eyesw-loaded', '1'); resolve(s); };
      s.onerror = function () { resolve(null); };
      (doc.head || doc.documentElement).appendChild(s);
    });
  }
  function loadStyle(href) {
    return new Promise(function (resolve) {
      if (doc.querySelector('link[href="' + href + '"]')) { resolve(); return; }
      var l = doc.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.onload = function () { resolve(); };
      l.onerror = function () { resolve(); };
      (doc.head || doc.documentElement).appendChild(l);
    });
  }
  // Bill files ship without the roster or stance bundles. Bring in what the Eye
  // searches, only once the reader opens it.
  function ensureData() {
    var jobs = [];
    if (!window.CMP_DATA || !Object.keys(window.CMP_DATA).length) jobs.push(loadScript('/cmp-data.js'));
    if (!window.PROFILES) jobs.push(loadScript('/profiles-full.js'));
    if (!window.ISSUE_STANCE_DATA) jobs.push(loadScript('/politician-stances-core.js'));
    if (typeof window._resolveStanceList !== 'function') jobs.push(loadScript('/stance-helpers.js'));
    if (!window.ISSUE_MAP) jobs.push(loadScript('/issue-map.js'));
    if (!window.PDXIssueColors) jobs.push(loadScript('/issue-colors.js'));
    if (!window.pdxPortrait) jobs.push(loadScript('/roster-portrait.js'));
    if (!Array.isArray(window.PDX_BILLS_INDEX)) jobs.push(loadScript('/bills-index.js'));
    return Promise.all(jobs);
  }

  // ── overlay ──────────────────────────────────────────────────────────
  var EYE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';

  function buildOverlay() {
    if (overlay) return overlay;
    overlay = doc.createElement('div');
    overlay.id = 'pdx-eyesw-overlay';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="pdx-eyesw-dialog" role="dialog" aria-modal="true" aria-label="All-Seeing Eye search">' +
        '<div class="pdx-eyesw-head">' +
          '<span class="pdx-eyesw-title">👁️ All-Seeing Eye</span>' +
          '<button type="button" class="pdx-eyesw-close" data-eyesw-close aria-label="Close search">&times;</button>' +
        '</div>' +
        '<div class="pdx-eyesw-mount"></div>' +
        '<div class="pdx-eyesw-foot" data-eyesw-foot hidden></div>' +
        '<p class="pdx-eyesw-status" role="status" aria-live="polite"></p>' +
      '</div>';
    overlay.addEventListener('mousedown', function (ev) {
      if (ev.target === overlay) closeOverlay();
    });
    overlay.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t && t.closest && t.closest('[data-eyesw-close]')) { ev.preventDefault(); closeOverlay(); return; }
      var ask = t && t.closest && t.closest('[data-eyesw-ask]');
      if (ask) { ev.preventDefault(); askCompass(ask.getAttribute('data-eyesw-ask') || ''); return; }
      var prof = t && t.closest && t.closest('[data-eyesw-profile-link]');
      if (prof) {
        // Profile hits stay on this page: close the Eye and jump to the topic in the file.
        var key = prof.getAttribute('data-eyesw-issue') || '';
        if (key) {
          closeOverlay();
          try {
            var WA = window.PDXWordAction;
            if (WA && typeof WA.goToStance === 'function') WA.goToStance(key);
          } catch (e) {}
        }
      }
    });
    doc.body.appendChild(overlay);
    return overlay;
  }
  function status(msg) {
    var s = overlay && overlay.querySelector('.pdx-eyesw-status');
    if (s) s.textContent = msg || '';
  }

  function mountEye() {
    if (mounted) return Promise.resolve(true);
    if (loading) return loading;
    buildOverlay();
    status('Opening the All-Seeing Eye…');
    loading = loadStyle('/all-seeing-eye-sitewide.css').then(function () {
      return ensureData();
    }).then(function () {
      var mount = overlay.querySelector('.pdx-eyesw-mount');
      if (!doc.getElementById('pdx-eye')) mount.innerHTML = EYE_MARKUP;
      return loadScript('/all-seeing-eye.js');
    }).then(function () {
      mounted = !!window.PDXEye;
      status(mounted ? '' : 'Search could not load. Please try again.');
      var panel = doc.getElementById('pdx-eye-panel');
      if (panel && window.MutationObserver && !observer) {
        observer = new MutationObserver(function () { decorate(); });
        observer.observe(panel, { childList: true });
      }
      var input = doc.getElementById('pdx-eye-input');
      if (input) input.addEventListener('input', function () { setTimeout(decorate, 0); });
      return mounted;
    });
    return loading;
  }

  function focusEyeInput() {
    var input = doc.getElementById('pdx-eye-input');
    if (!input || (overlay && overlay.hidden)) return false;
    try { if (window.PDXEye && window.PDXEye.focus) window.PDXEye.focus(); } catch (e) {}
    try { input.focus({ preventScroll: true }); } catch (e2) { try { input.focus(); } catch (e3) {} }
    try { input.dispatchEvent(new Event('focus')); } catch (e4) {}
    return doc.activeElement === input;
  }
  // iOS only opens the keyboard for a focus() that happens inside the tap.
  // The first open loads the search script asynchronously, so a proxy field is
  // focused during the tap and focus moves to the real search box once it exists.
  function armFocusProxy() {
    var proxy = overlay.querySelector('[data-eyesw-focus-proxy]');
    if (!proxy) {
      proxy = doc.createElement('input');
      proxy.type = 'text';
      proxy.setAttribute('data-eyesw-focus-proxy', '1');
      proxy.setAttribute('aria-hidden', 'true');
      proxy.tabIndex = -1;
      proxy.style.cssText = 'position:absolute;opacity:0;height:1px;width:1px;border:0;padding:0;';
      overlay.appendChild(proxy);
    }
    try { proxy.focus({ preventScroll: true }); } catch (e) { try { proxy.focus(); } catch (e2) {} }
    return proxy;
  }
  function openOverlay(prefill) {
    buildOverlay();
    lastFocus = doc.activeElement;
    overlay.hidden = false;
    doc.documentElement.classList.add('pdx-eyesw-open');
    var ready = !!doc.getElementById('pdx-eye-input');
    if (!ready) armFocusProxy();
    else focusEyeInput();
    mountEye().then(function (ok) {
      if (!ok || overlay.hidden) return;
      var input = doc.getElementById('pdx-eye-input');
      try {
        if (prefill) window.PDXEye.search(prefill);
      } catch (e) {}
      focusEyeInput();
      setTimeout(focusEyeInput, 60);
      setTimeout(focusEyeInput, 250);
      var proxy = overlay.querySelector('[data-eyesw-focus-proxy]');
      if (proxy && input && doc.activeElement === proxy) focusEyeInput();
      decorate();
      if (pageKind() === 'person') warmProfileBills();
    });
  }
  function closeOverlay() {
    if (!overlay || overlay.hidden) return;
    overlay.hidden = true;
    doc.documentElement.classList.remove('pdx-eyesw-open');
    try {
      var eye = doc.getElementById('pdx-eye');
      if (eye) eye.classList.remove('is-open', 'is-focus');
    } catch (e) {}
    try { if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); } catch (e2) {}
  }

  doc.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && overlay && !overlay.hidden) {
      ev.stopPropagation();
      closeOverlay();
    }
  }, true);

  // ── "On this profile" ────────────────────────────────────────────────
  function tokens(q) {
    return String(q || '').toLowerCase().split(/[^a-z0-9]+/).filter(function (w) { return w.length >= 2; });
  }
  function matches(hay, toks) {
    hay = String(hay || '').toLowerCase();
    for (var i = 0; i < toks.length; i++) if (hay.indexOf(toks[i]) === -1) return false;
    return toks.length > 0;
  }
  function issueLabel(key) {
    try { if (typeof window._issueLabel === 'function') { var l = window._issueLabel(key); if (l) return l; } } catch (e) {}
    try {
      var m = window.ISSUE_MAP && window.ISSUE_MAP[key];
      if (m) return m.label || m.name || m.title || key;
    } catch (e2) {}
    return String(key || '').replace(/_/g, ' ');
  }
  function warmProfileBills() {
    var pid = profilePid();
    var PB = window.PDXPersonBills;
    if (!pid || !PB || typeof PB.load !== 'function' || typeof PB.rowsFor !== 'function') return;
    if (billsCache.pid === pid && (billsCache.rows || billsCache.pending)) return;
    billsCache = { pid: pid, rows: null, pending: true };
    try {
      PB.load().then(function (data) {
        var rows = [];
        try { rows = PB.rowsFor(data, pid) || []; } catch (e) { rows = []; }
        billsCache = { pid: pid, rows: rows, pending: false };
        decorate();
      }, function () { billsCache.pending = false; });
    } catch (e) { billsCache.pending = false; }
  }
  function profileHits(pid, q) {
    var toks = tokens(q), out = [], seen = {};
    if (!toks.length) return out;
    // Stated positions.
    var stances = [];
    try {
      if (typeof window._resolveStanceList === 'function') stances = window._resolveStanceList(pid) || [];
    } catch (e) { stances = []; }
    (stances || []).forEach(function (s) {
      if (!s) return;
      var label = s.topic || issueLabel(s.issueKey);
      var text = s.text || s.quote || '';
      if (!matches(label + ' ' + text + ' ' + String(s.issueKey || '').replace(/_/g, ' '), toks)) return;
      var k = 'st:' + (s.issueKey || label);
      if (seen[k]) return;
      seen[k] = 1;
      out.push({ kind: 'Stance', label: label, text: text, issue: s.issueKey || '' });
    });
    // Word ledger (pledges and documented positions).
    var ledger = [];
    try {
      var WA = window.PDXWordAction;
      if (WA && typeof WA.wordLedger === 'function') ledger = WA.wordLedger(pid) || [];
    } catch (e2) { ledger = []; }
    (ledger || []).forEach(function (w) {
      if (!w) return;
      var label = w.label || issueLabel(w.issueKey);
      if (!matches(label + ' ' + (w.text || '') + ' ' + String(w.issueKey || '').replace(/_/g, ' '), toks)) return;
      var k = 'st:' + (w.issueKey || label);
      if (seen[k] || seen['wl:' + label]) return;
      seen[k] = 1; seen['wl:' + label] = 1;
      out.push({ kind: w.tier === 'pledge' ? 'Pledge' : 'Stance', label: label, text: w.text || '', issue: w.issueKey || '' });
    });
    var wordHits = out.slice(0, 5);
    // Bills and votes on this person's record.
    var billHits = [];
    var rows = (billsCache.pid === pid && billsCache.rows) || [];
    var ROLE = { s: 'Sponsored', f: 'Floor sponsor', c: 'Co-sponsored', m: 'Moved to pass' };
    rows.forEach(function (b) {
      if (!b) return;
      var num = String(b.s || '') + ' ' + String(b.n || '');
      var keys = Array.isArray(b.k) ? b.k.map(function (x) { return String(x).replace(/_/g, ' '); }).join(' ') : '';
      if (!matches(num + ' ' + String(num).replace(/\s+/g, '') + ' ' + (b.t || '') + ' ' + keys, toks)) return;
      var vote = b.a ? String(b.a) : '';
      billHits.push({
        kind: vote ? 'Vote' : 'Bill',
        label: num.trim() + (b.t ? ' · ' + b.t : ''),
        text: [ROLE[b.r] || '', vote ? 'Voted ' + vote : ''].filter(Boolean).join(' · '),
        href: '/b/' + encodeURIComponent(b.s) + '/' + encodeURIComponent(b.n)
      });
    });
    return wordHits.concat(billHits.slice(0, 5));
  }
  function profileHtml(pid, q) {
    var hits = profileHits(pid, q);
    var name = profileName(pid);
    var h = '<section class="pdx-eyesw-prof" data-eyesw-profile aria-label="On this profile">' +
      '<div class="pdx-eyesw-prof-h"><span>On this profile</span>' + (name ? '<small>' + esc(name) + '</small>' : '') + '</div>';
    if (!hits.length) {
      h += '<p class="pdx-eyesw-prof-empty">' +
        (billsCache.pending ? 'Checking this profile’s record…' : 'No stances, votes or bills on this profile match “' + esc(q) + '”.') +
        '</p>';
    } else {
      h += '<ul>' + hits.map(function (x) {
        var inner = '<span class="pdx-eyesw-prof-kind">' + esc(x.kind) + '</span>' +
          '<span class="pdx-eyesw-prof-label">' + esc(x.label) + '</span>' +
          (x.text ? '<span class="pdx-eyesw-prof-text">' + esc(x.text) + '</span>' : '');
        if (x.href) return '<li><a href="' + esc(x.href) + '">' + inner + '</a></li>';
        return '<li><button type="button" data-eyesw-profile-link data-eyesw-issue="' + esc(x.issue) + '">' + inner + '</button></li>';
      }).join('') + '</ul>';
    }
    return h + '</section>';
  }

  // ── panel decoration: profile section + Ask Compass ──────────────────
  function decorate() {
    if (decorating || !mounted) return;
    var panel = doc.getElementById('pdx-eye-panel');
    var input = doc.getElementById('pdx-eye-input');
    if (!panel || !input) return;
    decorating = true;
    try {
      var q = String(input.value || '').trim();
      var foot = overlay && overlay.querySelector('[data-eyesw-foot]');
      var oldAsk = (foot && foot.querySelector('[data-eyesw-ask]')) || panel.querySelector('[data-eyesw-ask]');
      var oldProf = panel.querySelector('[data-eyesw-profile]');
      var oldGlob = panel.querySelector('[data-eyesw-global-h]');
      if (!q) {
        [oldAsk, oldProf, oldGlob].forEach(function (n) { if (n && n.parentNode) n.parentNode.removeChild(n); });
        if (foot) foot.hidden = true;
        return;
      }
      var pid = profilePid();
      var wantProf = pid ? profileHtml(pid, q) : '';
      if (pid) {
        if (!oldProf) {
          panel.insertAdjacentHTML('afterbegin', wantProf);
        } else if (oldProf.getAttribute('data-eyesw-sig') !== wantProf) {
          var tmp = doc.createElement('div');
          tmp.innerHTML = wantProf;
          var fresh = tmp.firstChild;
          oldProf.parentNode.replaceChild(fresh, oldProf);
          oldProf = fresh;
        }
        var profEl = panel.querySelector('[data-eyesw-profile]');
        if (profEl) profEl.setAttribute('data-eyesw-sig', wantProf);
        if (profEl && !panel.querySelector('[data-eyesw-global-h]')) {
          profEl.insertAdjacentHTML('afterend', '<div class="pdx-eyesw-global-h" data-eyesw-global-h>Across PolitiDex</div>');
        }
      }
      // Pin "Ask Compass" in the dialog footer, outside the scrolling results,
      // so it stays one tap away no matter how long the result list is.
      var ask = (foot && foot.querySelector('[data-eyesw-ask]')) || null;
      var stray = panel.querySelector('[data-eyesw-ask]');
      if (stray && stray.parentNode) stray.parentNode.removeChild(stray);
      var label = 'Ask Compass about \u2018' + q + '\u2019';
      if (!ask) {
        var btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = 'pdx-eyesw-ask';
        btn.innerHTML = '<img src="/assets/compass-truth-north.png" alt="" width="22" height="22" decoding="async"><span></span>';
        (foot || panel).appendChild(btn);
        ask = btn;
      }
      if (foot) foot.hidden = false;
      ask.setAttribute('data-eyesw-ask', q);
      var sp = ask.querySelector('span');
      if (sp && sp.textContent !== label) sp.textContent = label;
    } catch (e) {
    } finally {
      decorating = false;
    }
  }

  // ── Compass handoff ──────────────────────────────────────────────────
  function compassMode() {
    var root = doc.getElementById('pdx-compass-overlay');
    return root ? root.getAttribute('data-mode') : '';
  }
  function openCompassChat() {
    if (compassMode() === 'chat' && doc.getElementById('pdx-co-input')) return true;
    var orb = doc.querySelector('#pdx-compass-overlay .pdx-co-orb');
    if (compassMode() === 'welcome') {
      var type = doc.querySelector('#pdx-compass-overlay [data-co="type"]');
      if (type) { type.click(); return true; }
    }
    if (orb && compassMode() !== 'chat') { orb.click(); return true; }
    return false;
  }
  function askCompass(q) {
    q = String(q || '').trim();
    if (!q) return;
    closeOverlay();
    var tries = 0;
    (function attempt() {
      tries++;
      var input = doc.getElementById('pdx-co-input');
      var form = doc.querySelector('.pdx-co-form');
      if ((!input || !form || compassMode() !== 'chat') && tries < 40) {
        if (tries === 1 || tries % 4 === 0) openCompassChat();
        setTimeout(attempt, 120);
        return;
      }
      if (!input || !form) return;
      if (compassMode() !== 'chat') openCompassChat();
      input.value = q;
      try { input.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
      try {
        if (typeof form.requestSubmit === 'function') form.requestSubmit();
        else form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      } catch (e2) {
        form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      }
    })();
  }

  // ── triggers ─────────────────────────────────────────────────────────
  function makeTrigger(extraClass) {
    var b = doc.createElement('button');
    b.type = 'button';
    b.className = 'pdx-eyesw-trigger' + (extraClass ? ' ' + extraClass : '');
    b.setAttribute('data-eyesw-trigger', '1');
    b.setAttribute('aria-label', 'Open the All-Seeing Eye search');
    b.setAttribute('title', 'All-Seeing Eye — search PolitiDex');
    b.setAttribute('aria-haspopup', 'dialog');
    b.innerHTML = EYE_SVG;
    return b;
  }
  function adoptProfileMagnifier() {
    var btn = doc.getElementById('pdxwa-topfind-btn');
    if (!btn) return false;
    if (btn.getAttribute('data-eyesw-trigger') !== '1') {
      btn.setAttribute('data-eyesw-trigger', '1');
      btn.setAttribute('aria-label', 'Open the All-Seeing Eye search');
      btn.setAttribute('title', 'All-Seeing Eye — search PolitiDex');
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.removeAttribute('aria-controls');
    }
    return true;
  }
  function placeTriggers() {
    var kind = pageKind();
    if (kind === 'person') {
      var bar = doc.getElementById('modal-top-bar');
      if (!bar) return;
      var group = doc.getElementById('modal-share-btn');
      group = group && group.parentNode;
      var own = bar.querySelector('[data-eyesw-own]');
      if (adoptProfileMagnifier()) {
        if (own && own.parentNode) own.parentNode.removeChild(own);
        return;
      }
      // Profiles with no stated positions never get the magnifier; give them an Eye button.
      if (!own && group) {
        own = makeTrigger();
        own.setAttribute('data-eyesw-own', '1');
        var share = doc.getElementById('modal-share-btn');
        if (share && share.parentNode === group) group.insertBefore(own, share);
        else group.appendChild(own);
      }
      return;
    }
    var header = kind === 'issue' ? doc.querySelector('header.pdx-issue-bar')
      : kind === 'evidence' ? doc.querySelector('header.pdx-ev-bar')
      : kind === 'bill' ? doc.querySelector('header.pdx-bill-bar') : null;
    if (!header || header.querySelector('[data-eyesw-trigger]')) return;
    var t = makeTrigger('pdx-eyesw-trigger--bar');
    var tail = header.querySelector('.pdx-issue-links, .pdx-ev-links, .pdx-bill-home');
    if (tail && tail.parentNode === header) header.insertBefore(t, tail);
    else header.appendChild(t);
  }

  // Capture phase so the profile magnifier opens the Eye instead of its local bar.
  doc.addEventListener('click', function (ev) {
    var t = ev.target;
    var trig = t && t.closest && t.closest('[data-eyesw-trigger]');
    if (!trig) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    openOverlay('');
  }, true);

  function boot() {
    if (!pageKind()) return;
    doc.body.classList.add('pdx-eyesw');
    // Styles for the trigger buttons only; the Eye stylesheet loads on first open.
    loadStyle('/all-seeing-eye-sitewide.css');
    placeTriggers();
    if (window.MutationObserver) {
      var mo = new MutationObserver(function () { placeTriggers(); });
      mo.observe(doc.body, { childList: true, subtree: true });
    }
    doc.addEventListener('keydown', function (ev) {
      if (ev.key !== '/' || ev.metaKey || ev.ctrlKey || ev.altKey || window.PDXEye) return;
      var a = doc.activeElement, tag = a && a.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (a && a.isContentEditable)) return;
      ev.preventDefault();
      openOverlay('');
    });
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.PDXEyeSitewide = {
    open: openOverlay,
    close: closeOverlay,
    askCompass: askCompass,
    profileHits: profileHits,
    pageKind: pageKind
  };
})();
