/* ═══════════════════════════════════════════════════════════════════════════
   boot-splash.js — the PolitiDex boot mark
   ────────────────────────────────────────────────────────────────────────────
   A centered PDX mark on the site navy, shown only when the page is still
   booting after ~300ms (no flash on a fast load). It washes the site's red,
   white and blue through the mark like ink bleeding into water — soft,
   irregular blobs that grow and drift along a path, not a straight wipe —
   about twice as fast as a slow wash, so all three colors show in a short
   look, with a light flag-in-the-wind wave. It pulses gently, then fades
   out at first meaningful paint
   (DOMContentLoaded + two animation frames) or when anything calls
   PDXBoot.ready(). A safety timer always removes it at ~8s so a hung
   request, including a Firestore quota error, can never trap the page or
   hide "Reading the record…".

   prefers-reduced-motion: the real mark with a still red-white-blue wash,
   no ink motion, no wave and no pulse.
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
    var FADE = 280;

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

    // Soft still wash of the three brand colors, used when the reader
    // prefers reduced motion. Not a hard vertical stripe.
    function stillWash() {
      return 'linear-gradient(125deg,' + COLORS[0] + ' 0%,' + COLORS[1] + ' 48%,' + COLORS[2] + ' 100%)';
    }

    // One ink layer is three overlapping elliptical radials. The cores stay
    // solid so the new color can cover the mark; the falloff is long so the
    // edge feathers instead of drawing a hard line. Motion is transform and
    // opacity only — no SVG filters, no CSS blur — so it stays cheap on
    // a phone. A late background-color snap guarantees a full cover before
    // the fill takes over and the layer resets.
    function inkBg(c) {
      return 'radial-gradient(ellipse 70% 88% at 36% 40%,' + c + ' 0%,' + c + ' 30%,transparent 62%),' +
        'radial-gradient(ellipse 86% 60% at 66% 58%,' + c + ' 0%,' + c + ' 24%,transparent 58%),' +
        'radial-gradient(ellipse 58% 74% at 48% 28%,' + c + ' 0%,' + c + ' 20%,transparent 54%)';
    }

    function css(quiet) {
      return (
        '#pdx-boot-splash{position:fixed;inset:0;z-index:8000;display:flex;align-items:center;justify-content:center;margin:0;padding:0;background:' + BG + ';pointer-events:none;opacity:0;transition:opacity ' + FADE + 'ms ease;}' +
        '#pdx-boot-splash.is-on{opacity:1;}' +
        '#pdx-boot-splash.is-off{opacity:0;}' +
        '#pdx-boot-splash .pdx-boot-mark{position:relative;display:block;width:6rem;height:6rem;max-width:40vw;max-height:40vw;' +
          (quiet
            ? ('background-image:' + stillWash() + ';background-size:100% 100%;')
            : 'background:transparent;') +
          '-webkit-mask:url(' + MARK + ') center/contain no-repeat;mask:url(' + MARK + ') center/contain no-repeat;}' +
        (quiet ? '' : (
          '#pdx-boot-splash .pdx-boot-wave{position:absolute;inset:0;animation:pdx-boot-wave .9s ease-in-out infinite;}' +
          '#pdx-boot-splash .pdx-boot-fill{position:absolute;inset:0;background:' + COLORS[0] + ';animation:pdx-boot-fill 3s linear infinite;}' +
          '#pdx-boot-splash .pdx-boot-ink{position:absolute;width:180%;height:180%;left:-40%;top:-40%;opacity:0;pointer-events:none;}' +
          '#pdx-boot-splash .pdx-boot-ink-w{background-image:' + inkBg(COLORS[1]) + ';animation:pdx-boot-ink-w 3s linear infinite;}' +
          '#pdx-boot-splash .pdx-boot-ink-b{background-image:' + inkBg(COLORS[2]) + ';animation:pdx-boot-ink-b 3s linear infinite;}' +
          '#pdx-boot-splash .pdx-boot-ink-r{background-image:' + inkBg(COLORS[0]) + ';animation:pdx-boot-ink-r 3s linear infinite;}' +
          '#pdx-boot-splash .pdx-boot-mark{animation:pdx-boot-pulse 1.8s ease-in-out infinite;}' +
          '@keyframes pdx-boot-pulse{0%,100%{transform:scale(1);filter:drop-shadow(0 0 10px rgba(255,255,255,.16))}50%{transform:scale(1.06);filter:drop-shadow(0 0 22px rgba(255,255,255,.34))}}' +
          '@keyframes pdx-boot-wave{0%,100%{transform:translateX(0) skewX(0deg) scaleY(1)}25%{transform:translateX(4%) skewX(-5deg) scaleY(1.03)}50%{transform:translateX(0) skewX(0deg) scaleY(1)}75%{transform:translateX(-4%) skewX(5deg) scaleY(.97)}}' +
          '@keyframes pdx-boot-fill{0%,8%{background:' + COLORS[0] + '}33%,41%{background:' + COLORS[1] + '}66%,74%{background:' + COLORS[2] + '}100%{background:' + COLORS[0] + '}}' +
          // White bleeds in from the lower left and drifts up-right.
          '@keyframes pdx-boot-ink-w{0%,7.9%{opacity:0;transform:translate(-30%,22%) scale(.18);background-color:transparent}8%{opacity:1;transform:translate(-30%,22%) scale(.18);background-color:transparent}20%{opacity:1;transform:translate(-8%,8%) scale(.9);background-color:transparent}33%{opacity:1;transform:translate(10%,-12%) scale(2.35);background-color:' + COLORS[1] + '}33.1%,100%{opacity:0;transform:translate(-30%,22%) scale(.18);background-color:transparent}}' +
          // Blue starts high and flows down-left.
          '@keyframes pdx-boot-ink-b{0%,40.9%{opacity:0;transform:translate(18%,-28%) scale(.18);background-color:transparent}41%{opacity:1;transform:translate(18%,-28%) scale(.18);background-color:transparent}53%{opacity:1;transform:translate(2%,-4%) scale(.9);background-color:transparent}66%{opacity:1;transform:translate(-12%,14%) scale(2.35);background-color:' + COLORS[2] + '}66.1%,100%{opacity:0;transform:translate(18%,-28%) scale(.18);background-color:transparent}}' +
          // Red comes in from the right and spreads left through the mark.
          '@keyframes pdx-boot-ink-r{0%,73.9%{opacity:0;transform:translate(28%,6%) scale(.18);background-color:transparent}74%{opacity:1;transform:translate(28%,6%) scale(.18);background-color:transparent}86%{opacity:1;transform:translate(6%,2%) scale(.9);background-color:transparent}100%{opacity:1;transform:translate(-14%,-8%) scale(2.35);background-color:' + COLORS[0] + '}}'
        )) +
        '#pdx-boot-splash .pdx-boot-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;}'
      );
    }

    function show() {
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
        var wave = document.createElement('span');
        wave.className = 'pdx-boot-wave';
        var fill = document.createElement('span');
        fill.className = 'pdx-boot-fill';
        wave.appendChild(fill);
        var kinds = ['w', 'b', 'r'];
        for (var i = 0; i < kinds.length; i++) {
          var ink = document.createElement('span');
          ink.className = 'pdx-boot-ink pdx-boot-ink-' + kinds[i];
          wave.appendChild(ink);
        }
        markEl.appendChild(wave);
      }
      var sr = document.createElement('span');
      sr.className = 'pdx-boot-sr';
      sr.textContent = 'Loading PolitiDex';
      el.appendChild(markEl);
      el.appendChild(sr);
      document.body.appendChild(el);
      // Next frames so the opacity transition actually runs.
      frames(function () { if (!done && el.parentNode) el.classList.add('is-on'); });
    }

    function armReady() {
      if (demo) return; // stay up so the fade can be shown on purpose; LIMIT still wins
      if (document.readyState === 'interactive' || document.readyState === 'complete') {
        frames(ready);
      } else {
        document.addEventListener('DOMContentLoaded', function () { frames(ready); }, { once: true });
      }
    }

    window.PDXBoot = { ready: ready, colors: COLORS, mark: MARK, delay: DELAY, limit: LIMIT };

    showT = setTimeout(show, demo ? 0 : DELAY);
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
