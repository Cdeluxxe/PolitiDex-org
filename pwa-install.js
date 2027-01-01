/* Site-wide home screen install prompt. The existing service worker is unchanged. */
(function (w) {
  'use strict';
  if (w.__pdxPwa) return;
  w.__pdxPwa = true;
  var d = document;
  if (w.top !== w.self) return;

  var DONE = 'pdx_pwa_install_done_v1';
  var FIRST = 'pdx_pwa_first_visit_v1';
  var SESSION = 'pdx_pwa_visit_v1';
  var deferred = null, host = null, shadow = null, timer = null;
  var elapsed = 0, interacted = false, stopped = false;
  var ua = navigator.userAgent || '';
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var iosSafari = ios && /Safari\//.test(ua) && /Version\//.test(ua) &&
    !/CriOS|FxiOS|EdgiOS|OPiOS|OPT\/|GSA|FBAN|FBAV|Instagram|Line\/|Twitter|Snapchat|TikTok|musical_ly|LinkedInApp|Pinterest|DuckDuckGo|Ddg\//.test(ua);

  function installed() {
    return navigator.standalone === true ||
      (w.matchMedia && ['standalone', 'fullscreen', 'minimal-ui'].some(function (m) {
        return w.matchMedia('(display-mode: ' + m + ')').matches;
      }));
  }
  function done() {
    try { return !!w.localStorage.getItem(DONE); } catch (e) { return true; }
  }
  function remove() {
    if (host && host.parentNode) host.parentNode.removeChild(host);
    host = null; shadow = null;
  }
  function stop() {
    stopped = true;
    if (timer) w.clearInterval(timer);
    timer = null;
    remove();
    d.removeEventListener('keydown', onKey);
  }
  function finish(value) {
    try { w.localStorage.setItem(DONE, value); } catch (e) {}
    stop();
  }
  function onKey(e) {
    if (e.key === 'Escape' && host && e.composedPath && e.composedPath().indexOf(host) >= 0) finish('dismissed');
  }

  function later(fn) {
    var run = function () {
      if (w.requestIdleCallback) w.requestIdleCallback(fn, { timeout: 4000 });
      else w.setTimeout(fn, 2000);
    };
    if (d.readyState === 'complete') run();
    else w.addEventListener('load', run, { once: true });
  }
  // The homepage, issue pages and profiles register the worker themselves.
  // Give them a chance to do so, and register it for visitors entering elsewhere.
  later(function () {
    w.setTimeout(function () {
      if (!('serviceWorker' in navigator)) return;
      navigator.serviceWorker.getRegistration('/').then(function (reg) {
        if (!reg) return navigator.serviceWorker.register('/sw.js');
      }).catch(function () {});
    }, 5000);
  });

  if (done() || installed()) return;

  var first = 0, returning = false;
  try {
    var now = Date.now();
    first = Number(w.localStorage.getItem(FIRST)) || 0;
    if (!first) {
      first = now;
      w.localStorage.setItem(FIRST, String(now));
      w.sessionStorage.setItem(SESSION, 'first');
    } else {
      var visit = w.sessionStorage.getItem(SESSION);
      if (!visit) {
        // A second tab opened during the first visit is still the first visit.
        visit = now - first >= 30 * 60 * 1000 ? 'return' : 'first';
        w.sessionStorage.setItem(SESSION, visit);
      }
      returning = visit === 'return';
    }
  } catch (e) {
    return; // Without persistent storage, a dismissal could not be remembered.
  }

  w.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
  });
  w.addEventListener('appinstalled', function () { deferred = null; finish('installed'); });
  w.addEventListener('storage', function (e) {
    if (e.key === DONE && e.newValue) stop();
  });

  if (/^\/(compass|stance-guide|admin)(\.html)?\/?$/.test(w.location.pathname)) return;
  if (!returning) return;

  function visible(n) {
    if (!n || !n.isConnected || n === host) return false;
    var r = n.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || r.right <= 0 || r.bottom <= 0 ||
        r.left >= w.innerWidth || r.top >= w.innerHeight) return false;
    for (var p = n; p && p.nodeType === 1; p = p.parentElement) {
      if (p.hidden) return false;
      var cs = w.getComputedStyle(p);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse' ||
          parseFloat(cs.opacity) < 0.05) return false;
      if (p === n && cs.pointerEvents === 'none' && n.matches('[aria-modal="true"], #modal-overlay')) return false;
    }
    return true;
  }

  var BLOCKERS = 'dialog[open], [aria-modal="true"], [role="dialog"], [role="alertdialog"], ' +
    '#modal-overlay, #pdx-compass-hero, .pdx-map-overlay, #pdx-first-visit-coach, #mobileMenu:not(.hidden), ' +
    '.pdx-co-card, .pdx-co-glimpse, .pdx-co-pill';

  // Standalone profile pages render the person inside #modal-overlay.
  // That container is the page itself; any additional dialog still blocks.
  function profileBase(n) {
    return !!n && (n.id === 'modal-overlay' || n.id === 'modal-panel') &&
      /^\/(p\/|person(?:\.html)?\/?$)/.test(w.location.pathname);
  }

  function blocked() {
    if (d.hidden) return true;
    var a = d.activeElement;
    if (a && a !== host && (a.isContentEditable || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' ||
        (a.tagName === 'INPUT' && !/^(button|submit|reset|checkbox|radio|range|file|image)$/i.test(a.type)))) return true;
    var co = d.getElementById('pdx-compass-overlay');
    if (co && !co.hidden && (co.getAttribute('data-intro') === 'glide' ||
        /^(speaking|listening|thinking)$/.test(co.getAttribute('data-state') || ''))) return true;
    var list = d.querySelectorAll(BLOCKERS);
    for (var i = 0; i < list.length; i++) {
      if (!profileBase(list[i]) && visible(list[i])) return true;
    }
    return false;
  }

  function build() {
    host = d.createElement('div');
    host.id = 'pdx-pwa-install';
    host.setAttribute('style', 'position:fixed;left:0;right:0;bottom:0;display:block;' +
      'z-index:9000;pointer-events:none;visibility:hidden;box-sizing:border-box;margin:0 auto;' +
      'width:100%;padding:0 12px 0 12px;');
    shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML =
      '<style>' +
      '*{box-sizing:border-box}' +
      '.card{position:relative;max-width:440px;margin:0 auto;display:flex;gap:12px;align-items:flex-start;' +
      'padding:14px;border:1px solid rgba(212,175,55,.55);border-radius:16px;background:#0b1628;color:#f3f7ff;' +
      'box-shadow:0 12px 36px rgba(0,0,0,.45);font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;' +
      'pointer-events:auto;text-align:left}' +
      'img{width:40px;height:40px;border-radius:9px;flex:none}' +
      '.body{flex:1;min-width:0}h2{font:700 16px/1.3 system-ui,-apple-system,sans-serif;margin:1px 28px 5px 0;color:#f3f7ff}' +
      'p{margin:0;color:#c7d0e0}.actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}' +
      'button{font:600 14px/1 system-ui,-apple-system,sans-serif;min-height:40px;padding:0 14px;border-radius:9px;' +
      'cursor:pointer;border:1px solid #46536b;background:transparent;color:#f3f7ff}' +
      '.install{background:#f5c542;border-color:#f5c542;color:#0a0f1e}' +
      '.close{position:absolute;top:4px;right:4px;width:40px;min-height:40px;padding:0;border:0;font-size:23px;color:#c7d0e0}' +
      'button:focus-visible{outline:3px solid #f5c542;outline-offset:2px}' +
      '[hidden]{display:none!important}' +
      '</style>' +
      '<section class="card" aria-label="Add PolitiDex to your home screen">' +
      '<img src="/assets/pdx-mark-192.png" alt="" width="40" height="40">' +
      '<div class="body"><h2>Add PolitiDex to your home screen</h2>' +
      '<p></p><div class="actions">' +
      '<button type="button" class="install">Add to home screen</button>' +
      '<button type="button" class="dismiss"></button>' +
      '</div></div><button type="button" class="close" aria-label="Dismiss home screen prompt">&times;</button>' +
      '</section>';
    var useIOS = ios && !deferred;
    shadow.querySelector('p').textContent = useIOS
      ? 'Tap the Share button in Safari, then choose "Add to Home Screen".'
      : 'Open the records and receipts in one tap.';
    var install = shadow.querySelector('.install');
    var dismiss = shadow.querySelector('.dismiss');
    install.hidden = useIOS;
    dismiss.textContent = useIOS ? 'Got it' : 'No thanks';
    dismiss.addEventListener('click', function () { finish('dismissed'); });
    shadow.querySelector('.close').addEventListener('click', function () { finish('dismissed'); });
    install.addEventListener('click', function () {
      if (!deferred) { remove(); return; }
      var e = deferred;
      deferred = null;
      install.disabled = true;
      try {
        Promise.resolve(e.prompt()).then(function () { return e.userChoice; }).then(function (choice) {
          finish(choice && choice.outcome === 'accepted' ? 'installed' : 'dismissed');
        }).catch(function () { finish('dismissed'); });
      } catch (err) { finish('dismissed'); }
    });
    d.body.appendChild(host);
    d.addEventListener('keydown', onKey);
  }

  function overlap(a, b) {
    return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  }
  function fixedParent(n) {
    for (var p = n; p && p.nodeType === 1 && p !== d.body && p !== d.documentElement; p = p.parentElement) {
      if (p === host || profileBase(p)) return null;
      var pos = w.getComputedStyle(p).position;
      if (pos === 'fixed' || pos === 'sticky') return p;
    }
    return null;
  }

  function place() {
    if (!host) return;
    if (done() || installed()) { stop(); return; }
    if (blocked()) { host.style.setProperty('visibility', 'hidden', 'important'); return; }
    host.style.setProperty('visibility', 'hidden', 'important');
    var card = shadow.querySelector('.card');
    var bottom = 12;
    var fixed = [];
    var candidates = Array.prototype.slice.call(d.body.children);
    Array.prototype.forEach.call(d.body.children, function (n) {
      for (var i = 0; i < n.children.length; i++) candidates.push(n.children[i]);
    });
    candidates = candidates.concat(Array.prototype.slice.call(d.querySelectorAll(
      '#pdx-compass-overlay .pdx-co-orb-wrap, #pdx-compass-overlay .pdx-co-orb, #pdx-compass-overlay .pdx-co-label, ' +
      '#pdx-compass-dockctl, #pdx-compass-standalone-strip, body > .pdx-co-hear, .pdx-cmp-tray, [data-pdx-bottom-bar], .pj-bar.is-open')));
    candidates.forEach(function (n) {
      if (n === host || profileBase(n)) return;
      var cs = w.getComputedStyle(n);
      var compass = n.closest && n.closest('#pdx-compass-overlay');
      if ((cs.position === 'fixed' || cs.position === 'sticky' || (compass && n.id !== 'pdx-compass-overlay')) &&
          n.id !== 'pdx-compass-overlay' && visible(n)) fixed.push(n);
    });

    for (var attempt = 0; attempt < 8; attempt++) {
      host.style.setProperty('bottom', 'calc(' + bottom + 'px + env(safe-area-inset-bottom, 0px))', 'important');
      var r = card.getBoundingClientRect();
      if (r.top < 8) return;
      var obstacles = fixed.filter(function (n) { return overlap(r, n.getBoundingClientRect()); });
      if (d.elementsFromPoint) {
        for (var row = 0; row < 3; row++) {
          for (var col = 0; col < 9; col++) {
            var x = r.left + 2 + (r.width - 4) * col / 8;
            var y = r.top + 2 + (r.height - 4) * row / 2;
            d.elementsFromPoint(x, y).forEach(function (n) {
              var p = fixedParent(n);
              if (p && obstacles.indexOf(p) < 0 && visible(p)) obstacles.push(p);
            });
          }
        }
      }
      obstacles = obstacles.filter(function (n) {
        var o = n.getBoundingClientRect();
        var cs = w.getComputedStyle(n);
        if (cs.pointerEvents === 'none' && o.width >= w.innerWidth * .95 && o.height >= w.innerHeight * .8) return false;
        return o.height > 1 && o.width > 1 && overlap(r, o);
      });
      if (!obstacles.length) {
        host.style.setProperty('visibility', 'visible', 'important');
        return;
      }
      var top = Math.min.apply(null, obstacles.map(function (n) { return n.getBoundingClientRect().top; }));
      bottom += Math.ceil(r.bottom - top + 8);
    }
  }

  function engage(e) {
    if (e.isTrusted) interacted = true;
  }
  w.addEventListener('scroll', engage, { passive: true });
  d.addEventListener('pointerdown', engage, { passive: true });
  d.addEventListener('keydown', engage);

  timer = w.setInterval(function () {
    if (stopped) return;
    if (done() || installed()) { stop(); return; }
    if (d.hidden) return;
    elapsed++;
    if (elapsed < 15 || !interacted) return;
    if (!host) {
      if (!d.body || (!deferred && !iosSafari) || blocked()) return;
      build();
    }
    place();
  }, 1000);
  w.addEventListener('resize', function () { if (host) place(); });
})(window);
