/* ═══════════════════════════════════════════════════════════════════════════
   boot-splash.js — the PolitiDex boot mark
   ────────────────────────────────────────────────────────────────────────────
   A centered PDX mark on the site navy, shown only when the page is still
   booting after ~300ms (no flash on a fast load). It washes the site's red,
   white and blue through the mark like ink bleeding into water — a compact
   blob that travels the P, the gold columns under it, the D, the X, then
   the packed blue bars, hopping faster across the tight gaps — and the
   mark itself ripples in vertical slices, left to right, like a flag in
   the wind. It fades out at first meaningful paint (DOMContentLoaded +
   two animation frames) or when anything calls PDXBoot.ready(). A safety
   timer always removes it at ~8s so a hung request, including a Firestore
   quota error, can never trap the page or hide "Reading the record…".

   IN-APP OPENS. PDXBoot.cover() raises this same mark at once (no 300ms wait)
   for ~3.5s, or until PDXBoot.ready(). A card or search result calls it just
   before it navigates to /p/<pid>, so the page and menu being left are covered
   instead of showing through, and person.html keeps it up until the profile
   header is drawn. A person.html shell (<html data-pdx-boot-hold>) also shows
   the mark at once, so the edge's plain-text preview, which stays in the HTML
   for crawlers and no-JS readers, is never what a JS reader sees first.
   cover() never throws, always has a cap, and a bfcache restore clears it.

   prefers-reduced-motion: the real mark with a still red-white-blue wash,
   no ink motion, no ripple and no sheen.
   The overlay never sets overflow on html or body, never captures taps
   (pointer-events: none), and adds no new asset beyond the existing
   /assets/pdx-mark-header.png already used in the chrome.

   This file is inlined, byte-for-byte, in index.html, person.html, issue.html
   and bill.html so the timer starts as soon as the parser reaches the early
   body — no extra request on the critical path. scripts/test-boot-splash.mjs
   pins the copy, the colors, the timers and the "do not trap the page" rules.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  try {
    if (window.PDXBoot) return;

    // Brand red, white and blue already used together on the academy
    // progress bar and the ballot section rule (app.css). White is #ffffff
    // so the mark still reads on the site navy. Copied here because this
    // script must run before the rest of the page has loaded.
    var COLORS = ['#c0152a','#ffffff','#3b82f6'];
    var MARK = '/assets/pdx-mark-header.png';
    var BG = '#0a0f1e'; // issue-colors.js DARK_BG — the site navy
    var DELAY = 300;
    var LIMIT = 8000;
    // A shell that renders its real content after DOMContentLoaded (person.html,
    // marked <html data-pdx-boot-hold>) keeps the mark up until that content
    // calls PDXBoot.ready() — but never longer than HOLD. Fails open.
    var HOLD = 3500;
    var FADE = 280;
    var CYCLE = 3.3; // seconds — unhurried ink wash across the mark
    var COLS = 6;

    // Centers (x%, y%, scale, t 0-1) along the logo. The path starts at the
    // top of the P, runs down the stem and through the bowl, hops the tight
    // gold columns, crosses the D, hops to the X, then hops the packed blue
    // bars. Short gaps in t are the fast hops between close shapes.
    var PATH = [
      [22, 40, 0.32, 0],
      [20, 64, 0.36, 0.14],
      [30, 48, 0.40, 0.26],
      [36, 68, 0.34, 0.32],
      [52, 50, 0.42, 0.50],
      [68, 48, 0.40, 0.58],
      [80, 54, 0.45, 0.72],
      [88, 62, 0.40, 0.80],
      [76, 78, 0.38, 0.86],
      [62, 80, 0.40, 0.91],
      [48, 80, 0.42, 0.96]
    ];

    var shown = false, done = false;
    var showT = 0, killT = 0, hideT = 0;
    var demo = false;
    try {
      demo = /(?:\?|&)pdx-boot=1(?:&|$)/.test(String(location.search || ''));
    } catch (e) { demo = false; }

    function mark(name) {
      try { if (window.PDXPerf && window.PDXPerf.mark) window.PDXPerf.mark(name); } catch (e) {}
    }

    function reduced() {
      try {
        return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch (e) { return false; }
    }

    function frames(fn) {
      var r = window.requestAnimationFrame || function (f) { setTimeout(f, 16); };
      r.call(window, function () { r.call(window, fn); });
    }

    function ready() {
      if (done) return;
      done = true;
      mark('boot-splash-done');
      if (showT) { clearTimeout(showT); showT = 0; }
      if (killT) { clearTimeout(killT); killT = 0; }
      var el = document.getElementById('pdx-boot-splash');
      if (!el) return;
      el.classList.remove('is-on');
      el.classList.add('is-off');
      var drop = function () {
        if (hideT) { clearTimeout(hideT); hideT = 0; }
        try { if (el && el.parentNode) el.parentNode.removeChild(el); } catch (e) {}
        try {
          var st = document.getElementById('pdx-boot-splash-css');
          if (st && st.parentNode) st.parentNode.removeChild(st);
        } catch (e2) {}
      };
      try { el.addEventListener('transitionend', drop, { once: true }); } catch (e) {}
      hideT = setTimeout(drop, FADE + 80);
    }

    // Raise the mark again for an in-app open. Same markup, same CSS, same
    // fade; only the wait is gone and the cap is HOLD. Fails open: the cap
    // timer, ready() and a bfcache restore all take it down.
    function cover() {
      try {
        if (!document.body) return false;
        // Already up and not leaving: the mark covering the page is this one.
        var live = document.getElementById('pdx-boot-splash');
        if (live && !done && live.classList.contains('is-on')) return true;
        if (hideT) { clearTimeout(hideT); hideT = 0; }
        if (showT) { clearTimeout(showT); showT = 0; }
        if (killT) { clearTimeout(killT); killT = 0; }
        var old = document.getElementById('pdx-boot-splash');
        if (old && old.parentNode) old.parentNode.removeChild(old);
        var oldCss = document.getElementById('pdx-boot-splash-css');
        if (oldCss && oldCss.parentNode) oldCss.parentNode.removeChild(oldCss);
        done = false;
        shown = false;
        killT = setTimeout(ready, HOLD);
        covering = true;
        show(true);
        covering = false;
        return shown;
      } catch (e) { return false; }
    }

    function stillWash() {
      return 'linear-gradient(125deg,' + COLORS[0] + ' 0%,' + COLORS[1] + ' 48%,' + COLORS[2] + ' 100%)';
    }

    // Soft, slightly irregular ink head — edges feather; the motion comes
    // from transform on the layer, not from a wipe or a corner flood.
    function inkBg(c) {
      return 'radial-gradient(ellipse 70% 85% at 50% 50%,' + c + ' 0%,' + c + ' 28%,transparent 62%),' +
        'radial-gradient(ellipse 90% 65% at 42% 58%,' + c + ' 0%,' + c + ' 18%,transparent 52%),' +
        'radial-gradient(ellipse 60% 80% at 60% 40%,' + c + ' 0%,' + c + ' 16%,transparent 48%)';
    }

    function inkXf(pt) {
      return 'transform:translate(' + (pt[0] - 50) + '%,' + (pt[1] - 50) + '%) scale(' + pt[2] + ')';
    }

    function inkKeys(name, color, start, end) {
      var travelEnd = start + (end - start) * 0.86;
      var frames = [];
      var hideUntil = (start - 0.15).toFixed(2);
      frames.push('0%,' + hideUntil + '%{opacity:0;' + inkXf(PATH[0]) + ';background-color:transparent}');
      var i, pct;
      for (i = 0; i < PATH.length; i++) {
        pct = start + PATH[i][3] * (travelEnd - start);
        frames.push(pct.toFixed(2) + '%{opacity:1;' + inkXf(PATH[i]) + ';background-color:transparent}');
      }
      frames.push(end.toFixed(2) + '%{opacity:1;transform:translate(0,0) scale(2.5);background-color:' + color + '}');
      if (end < 99.5) {
        frames.push((end + 0.15).toFixed(2) + '%,100%{opacity:0;' + inkXf(PATH[0]) + ';background-color:transparent}');
      }
      return '@keyframes ' + name + '{' + frames.join('') + '}';
    }

    function colRules() {
      var out = '', i, left, right, delay;
      for (i = 0; i < COLS; i++) {
        left = (i * 100 / COLS).toFixed(3);
        right = (100 - ((i + 1) * 100 / COLS)).toFixed(3);
        delay = (i * 0.16 - 1.45).toFixed(2);
        out += '#pdx-boot-splash .pdx-boot-col[data-c="' + i + '"]{clip-path:inset(0 ' + right + '% 0 ' + left + '%);-webkit-clip-path:inset(0 ' + right + '% 0 ' + left + '%);animation-delay:' + delay + 's}';
      }
      return out;
    }

    function css(quiet) {
      var mask = '-webkit-mask:url(' + MARK + ') center/contain no-repeat;mask:url(' + MARK + ') center/contain no-repeat;';
      return (
        '#pdx-boot-splash{position:fixed;inset:0;z-index:8000;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.85rem;margin:0;padding:0;background:' + BG + ';pointer-events:none;opacity:0;transition:opacity ' + FADE + 'ms ease;}' +
        '#pdx-boot-splash.is-on{opacity:1;}' +
        // An in-app cover sits above the menu, bottom bar and any first-visit
        // sheet it is hiding, but still under the offline banner.
        '#pdx-boot-splash.is-cover{z-index:2147482000;}' +
        '#pdx-boot-splash.is-off{opacity:0;}' +
        '#pdx-boot-splash .pdx-boot-mark{position:relative;display:block;width:6rem;height:6rem;max-width:40vw;max-height:40vw;' +
          (quiet ? ('background-image:' + stillWash() + ';background-size:100% 100%;' + mask) : 'background:transparent;') + '}' +
        (quiet ? '' : (
          '#pdx-boot-splash .pdx-boot-col{position:absolute;inset:0;' + mask + 'animation:pdx-boot-ripple 1.45s ease-in-out infinite;}' +
          colRules() +
          '#pdx-boot-splash .pdx-boot-col::before{content:"";position:absolute;inset:0;background:' + COLORS[0] + ';animation:pdx-boot-fill ' + CYCLE + 's linear infinite;}' +
          '#pdx-boot-splash .pdx-boot-col::after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(105deg,transparent 35%,rgba(255,255,255,.55) 50%,transparent 65%);background-size:250% 100%;animation:pdx-boot-sheen 1.6s ease-in-out infinite;}' +
          '#pdx-boot-splash .pdx-boot-ink{position:absolute;inset:0;opacity:0;pointer-events:none;}' +
          '#pdx-boot-splash .pdx-boot-ink-w{background-image:' + inkBg(COLORS[1]) + ';animation:pdx-boot-ink-w ' + CYCLE + 's linear infinite;}' +
          '#pdx-boot-splash .pdx-boot-ink-b{background-image:' + inkBg(COLORS[2]) + ';animation:pdx-boot-ink-b ' + CYCLE + 's linear infinite;}' +
          '#pdx-boot-splash .pdx-boot-ink-r{background-image:' + inkBg(COLORS[0]) + ';animation:pdx-boot-ink-r ' + CYCLE + 's linear infinite;}' +
          '@keyframes pdx-boot-ripple{0%,100%{transform:translateY(0)}25%{transform:translateY(-16%)}75%{transform:translateY(16%)}}' +
          '@keyframes pdx-boot-sheen{0%{background-position:120% 0;opacity:0}25%{opacity:1}100%{background-position:-40% 0;opacity:0}}' +
          '@keyframes pdx-boot-fill{0%,6%{background:' + COLORS[0] + '}33%,39%{background:' + COLORS[1] + '}66%,72%{background:' + COLORS[2] + '}100%{background:' + COLORS[0] + '}}' +
          inkKeys('pdx-boot-ink-w', COLORS[1], 6, 33) +
          inkKeys('pdx-boot-ink-b', COLORS[2], 39, 66) +
          inkKeys('pdx-boot-ink-r', COLORS[0], 72, 100)
        )) +
        '#pdx-boot-splash .pdx-boot-truth{order:-1;position:relative;z-index:2;display:block;opacity:1;transform:none;' + (quiet ? '' : 'animation:none;') + 'font-family:\"Barlow Condensed\",Barlow,system-ui,sans-serif;font-weight:700;font-size:.95rem;line-height:1;letter-spacing:.42em;text-indent:.42em;text-transform:uppercase;color:rgba(226,196,119,.92);}' +
        '#pdx-boot-splash .pdx-boot-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;}'
      );
    }

    var covering = false;
    function show(now) {
      if (done || shown) return;
      if (!document.body) return;
      shown = true;
      mark('boot-splash-shown');
      var quiet = reduced();
      var st = document.createElement('style');
      st.id = 'pdx-boot-splash-css';
      st.textContent = css(quiet);
      (document.head || document.documentElement).appendChild(st);
      var el = document.createElement('div');
      el.id = 'pdx-boot-splash';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.setAttribute('aria-label', 'Loading PolitiDex');
      var markEl = document.createElement('span');
      markEl.className = 'pdx-boot-mark';
      markEl.setAttribute('aria-hidden', 'true');
      if (!quiet) {
        var kinds = ['w', 'b', 'r'];
        var c, k, col, ink;
        for (c = 0; c < COLS; c++) {
          col = document.createElement('span');
          col.className = 'pdx-boot-col';
          col.setAttribute('data-c', String(c));
          for (k = 0; k < kinds.length; k++) {
            ink = document.createElement('span');
            ink.className = 'pdx-boot-ink pdx-boot-ink-' + kinds[k];
            col.appendChild(ink);
          }
          markEl.appendChild(col);
        }
      }
      var truth = document.createElement('span');
      truth.className = 'pdx-boot-truth';
      truth.setAttribute('aria-hidden', 'true');
      truth.textContent = 'TRUTH';
      var sr = document.createElement('span');
      sr.className = 'pdx-boot-sr';
      sr.textContent = 'Loading PolitiDex';
      el.appendChild(markEl);
      el.appendChild(truth);
      el.appendChild(sr);
      // An immediate show (cover, or a holding shell) is opaque from its first
      // paint, so nothing it is covering gets a frame of its own.
      if (now === true) el.classList.add('is-on');
      if (covering) el.classList.add('is-cover');
      document.body.appendChild(el);
      // Next frames so the opacity transition actually runs.
      if (now !== true) frames(function () { if (!done && el.parentNode) el.classList.add('is-on'); });
    }

    function armReady() {
      if (demo) return; // stay up so the fade can be shown on purpose; LIMIT still wins
      var hold = false;
      try { hold = document.documentElement.hasAttribute('data-pdx-boot-hold'); } catch (e) {}
      if (hold) { setTimeout(ready, HOLD); return; }
      if (document.readyState === 'interactive' || document.readyState === 'complete') {
        frames(ready);
      } else {
        document.addEventListener('DOMContentLoaded', function () { frames(ready); }, { once: true });
      }
    }

    window.PDXBoot = { ready: ready, cover: cover, colors: COLORS, mark: MARK, delay: DELAY, limit: LIMIT, hold: HOLD };

    // A shell that holds the mark (person.html) shows it at once: its first
    // paint is the edge's plain-text preview, which a JS reader should never
    // see. Every other shell keeps the 300ms wait so a fast load never flashes.
    var holdShell = false;
    try { holdShell = !demo && !!document.body && document.documentElement.hasAttribute('data-pdx-boot-hold'); } catch (e) {}
    if (holdShell) show(true);
    else showT = setTimeout(show, demo ? 0 : DELAY);
    killT = setTimeout(ready, LIMIT);
    if (demo) setTimeout(ready, 4000);
    armReady();
    try {
      window.addEventListener('pageshow', function (e) { if (e && e.persisted) ready(); });
    } catch (e) {}
  } catch (err) {
    try { window.PDXBoot = { ready: function () {} }; } catch (e) {}
  }
})();
