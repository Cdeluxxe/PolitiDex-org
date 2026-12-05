/* ═══════════════════════════════════════════════════════════════════════════
   boot-splash.js — the PolitiDex boot mark
   ────────────────────────────────────────────────────────────────────────────
   A centered PDX mark on the site navy, shown only when the page is still
   booting after ~300ms (no flash on a fast load). It cycles the 13 core
   family colors from issue-colors.js and pulses gently, then fades out at
   first meaningful paint (DOMContentLoaded + two animation frames) or when
   anything calls PDXBoot.ready(). A safety timer always removes it at ~8s
   so a hung request, including a Firestore quota error, can never trap the
   page or hide "Reading the record…".

   prefers-reduced-motion: the real mark, still, no color cycle and no pulse.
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

    // The 13 core family colors, in the same key order as PALETTE in
    // issue-colors.js. Copied here because this script must run before that
    // module has loaded. The test fails the build if the two lists drift.
    var COLORS = ['#F5A623','#2EC4B6','#4EA8DE','#FF6B4A','#E83E8C','#8B9BB4','#2ECC71','#E74C3C','#6C5CE7','#64748B','#FB923C','#FD79A8','#0984E3'];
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

    function keyframes() {
      var n = COLORS.length;
      var lines = [];
      var i;
      for (i = 0; i < n; i++) {
        lines.push((i * 100 / n).toFixed(2) + '%{background-color:' + COLORS[i] + '}');
      }
      lines.push('100%{background-color:' + COLORS[0] + '}');
      return '@keyframes pdx-boot-colors{' + lines.join('') + '}';
    }

    function css() {
      var quiet = reduced();
      return (
        '#pdx-boot-splash{position:fixed;inset:0;z-index:8000;display:flex;align-items:center;justify-content:center;margin:0;padding:0;background:' + BG + ';pointer-events:none;opacity:0;transition:opacity ' + FADE + 'ms ease;}' +
        '#pdx-boot-splash.is-on{opacity:1;}' +
        '#pdx-boot-splash.is-off{opacity:0;}' +
        '#pdx-boot-splash .pdx-boot-mark{display:block;width:6rem;height:6rem;max-width:40vw;max-height:40vw;}' +
        (quiet ? '' : (
          '#pdx-boot-splash .pdx-boot-mark{background-color:' + COLORS[0] + ';' +
          '-webkit-mask:url(' + MARK + ') center/contain no-repeat;mask:url(' + MARK + ') center/contain no-repeat;' +
          'animation:pdx-boot-colors 15.6s linear infinite,pdx-boot-pulse 1.8s ease-in-out infinite;}' +
          '@keyframes pdx-boot-pulse{0%,100%{transform:scale(1);filter:drop-shadow(0 0 10px rgba(255,255,255,.16))}50%{transform:scale(1.06);filter:drop-shadow(0 0 22px rgba(255,255,255,.34))}}' +
          keyframes()
        )) +
        '#pdx-boot-splash .pdx-boot-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;}'
      );
    }

    function show() {
      if (done || shown) return;
      if (!document.body) return;
      shown = true;
      mark('boot-splash-shown');
      var st = document.createElement('style');
      st.id = 'pdx-boot-splash-css';
      st.textContent = css();
      (document.head || document.documentElement).appendChild(st);
      var el = document.createElement('div');
      el.id = 'pdx-boot-splash';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.setAttribute('aria-label', 'Loading PolitiDex');
      var markEl = document.createElement(reduced() ? 'img' : 'span');
      markEl.className = 'pdx-boot-mark';
      markEl.setAttribute('aria-hidden', 'true');
      if (reduced()) {
        markEl.src = MARK;
        markEl.alt = '';
        markEl.width = 96;
        markEl.height = 96;
        markEl.decoding = 'async';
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
