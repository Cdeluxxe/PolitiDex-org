/* ════════════════════════════════════════════════════════════════════════════
   PolitiDex — Floating North-Star Compass overlay (site-wide)
   window.PDXCompassOverlay
   ────────────────────────────────────────────────────────────────────────────
   A quiet navy-and-gold compass-rose orb that floats bottom-right on every
   public page, with an oversized NORTH point ("Bound by Truth" / true north).

   States:  idle (gentle gold pulse) · speaking (warm golden glow) ·
            listening (golden stars sparkle around the rim) · thinking
   First meeting (once, remembered in localStorage, toggleable in settings):
            "Truth" on the page blooms small → bold gold, the orb glides in so
            its North point aims at "Truth", then the warm self-introduction
            flows into "What's on your mind — a bill, an issue, someone in
            office?" with Talk / Type / Just browsing. ~2.5 s, never blocking,
            skipped under prefers-reduced-motion.
   Brain + voice: reuses the existing Compass controller
            window.PDXStanceGuideFunded (stance-guide-funded.js) →
            POST /api/stance-guide-agent, including its monthly budget meter,
            manual fallback and Stop & Revert. Its structured screen actions
            (open_topic, highlight_card, show_evidence, clear_highlight,
            revert_screen) drive smooth scroll + golden highlight + action pill
            on the current page.
   Settings: /compass.html#settings (localStorage pdx_compass_overlay_settings_v1)
   Never mounts on /compass.html (the full session page) or admin pages.
   ════════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  var doc = root.document;
  if (!doc) return;

  // Brand-new visitor on a page that shows the "Welcome to PolitiDex" popup:
  // hold that popup from the very first moment so the Compass Truth intro can
  // play first and then hand off to it. Released when the handoff happens.
  try {
    var earlyPath = String((root.location && root.location.pathname) || '/').toLowerCase();
    var earlyFile = earlyPath.replace(/\/+$/, '').split('/').pop() || '';
    var earlyPublic = !(earlyFile === 'compass' || earlyFile === 'compass.html' || /^admin/.test(earlyFile) || earlyFile === 'crawler.html');
    if (earlyPublic && doc.querySelector('script[src="/first-visit-coach.js"]')) {
      var seenRaw = root.localStorage.getItem('pdx_compass_intro_seen_v1');
      var setRaw = root.localStorage.getItem('pdx_compass_overlay_settings_v1');
      var setObj = setRaw ? JSON.parse(setRaw) : {};
      var coachRaw = root.localStorage.getItem('pdx_coach_seen');
      var coachObj = coachRaw ? JSON.parse(coachRaw) : null;
      var coachDone = !!(coachObj && typeof coachObj === 'object' && coachObj.v === 3 && (coachObj.never || (parseInt(coachObj.shows, 10) || 0) >= 5));
      var visitShown = !!root.sessionStorage.getItem('pdx_coach_visit');
      // Welcome is no longer held back: Compass is woven into the Welcome
      // screen itself and stays reachable while it is open.
      void seenRaw; void coachDone; void visitShown;
    }
  } catch (e) {}

  var ROOT_ID = 'pdx-compass-overlay';
  var CSS_ID = 'pdx-compass-overlay-css';
  var SETTINGS_KEY = 'pdx_compass_overlay_settings_v1';
  var WELCOMED_KEY = 'pdx_compass_intro_seen_v1';
  var REPLAY_KEY = 'pdx_compass_overlay_replay_v1';
  var SETTINGS_EVENT = 'pdx-compass-settings-change';
  var FUNDED_SRC = '/stance-guide-funded.js';

  var HELLO = "Hey, I'm Compass.";
  var INTRO = "Hey, I'm Compass — I'm here to help you find true north on PolitiDex, walk you through records, bills, or issues, and show you around.";
  var QUESTION = "What's on your mind — a bill, an issue, someone in office?";
  var INTRO_TOTAL_MS = 2500;

  var CHAT_KEY = 'pdx_compass_overlay_chat_v1';
  var BUDGET_KEY = 'pdx_compass_budget_v1';

  var VOICE_PRESETS = {
    british_concierge: {
      label: 'British Concierge',
      lang: 'en-GB',
      names: ['Daniel', 'George', 'Google UK English Male', 'Arthur', 'Oliver', 'Google UK English Female', 'Serena', 'Kate'],
      pitch: 0.9
    },
    warm_guide: {
      label: 'Warm Guide',
      lang: 'en',
      names: ['Samantha', 'Karen', 'Moira', 'Google US English', 'Aria', 'Jenny', 'Fiona', 'Tessa'],
      pitch: 1.05
    },
    clear_anchor: {
      label: 'Clear Anchor',
      lang: 'en-US',
      names: ['Alex', 'Google US English', 'Microsoft Guy', 'Microsoft David', 'Fred', 'Aaron', 'Tom'],
      pitch: 1
    },
    text_only: { label: 'Text-only', lang: '', names: [], pitch: 1 }
  };
  var SPEED_RATES = { calm: 0.85, normal: 1, brisk: 1.18 };

  var DEFAULT_SETTINGS = {
    floating: true,
    welcome: true,
    voiceAutoSpeak: true,
    defaultMode: 'welcome',      // 'welcome' | 'quiet'
    screenGuide: true,           // highlight + auto-scroll
    voicePreset: 'british_concierge',
    voiceSpeed: 'normal',        // 'calm' | 'normal' | 'brisk'
    replyDepth: 'brief',         // 'brief' | 'deep'
    citeSources: true,
    largeText: false,
    reducedMotion: false
  };

  /* ── storage helpers ─────────────────────────────────────────────────── */
  function ls() { try { return root.localStorage || null; } catch (e) { return null; } }
  function ss() { try { return root.sessionStorage || null; } catch (e) { return null; } }

  function readSettings() {
    var out = Object.assign({}, DEFAULT_SETTINGS);
    try {
      var store = ls();
      var raw = store && store.getItem(SETTINGS_KEY);
      if (raw) {
        var p = JSON.parse(raw);
        if (p && typeof p === 'object') {
          if (typeof p.floating === 'boolean') out.floating = p.floating;
          if (typeof p.welcome === 'boolean') out.welcome = p.welcome;
          if (typeof p.voiceAutoSpeak === 'boolean') out.voiceAutoSpeak = p.voiceAutoSpeak;
          if (p.defaultMode === 'quiet' || p.defaultMode === 'welcome') out.defaultMode = p.defaultMode;
          if (typeof p.screenGuide === 'boolean') out.screenGuide = p.screenGuide;
          if (typeof p.voicePreset === 'string' && VOICE_PRESETS[p.voicePreset]) out.voicePreset = p.voicePreset;
          if (typeof p.voiceSpeed === 'string' && SPEED_RATES[p.voiceSpeed]) out.voiceSpeed = p.voiceSpeed;
          if (p.replyDepth === 'brief' || p.replyDepth === 'deep') out.replyDepth = p.replyDepth;
          if (typeof p.citeSources === 'boolean') out.citeSources = p.citeSources;
          if (typeof p.largeText === 'boolean') out.largeText = p.largeText;
          if (typeof p.reducedMotion === 'boolean') out.reducedMotion = p.reducedMotion;
        }
      }
    } catch (e) {}
    return out;
  }

  function writeSettings(patch) {
    var next = Object.assign(readSettings(), patch || {});
    if (next.defaultMode !== 'quiet') next.defaultMode = 'welcome';
    if (!VOICE_PRESETS[next.voicePreset]) next.voicePreset = DEFAULT_SETTINGS.voicePreset;
    if (!SPEED_RATES[next.voiceSpeed]) next.voiceSpeed = DEFAULT_SETTINGS.voiceSpeed;
    if (next.replyDepth !== 'deep') next.replyDepth = 'brief';
    try {
      var store = ls();
      if (store) store.setItem(SETTINGS_KEY, JSON.stringify(next));
    } catch (e) {}
    try {
      root.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: next }));
    } catch (e) {}
    return next;
  }

  function welcomed() {
    try { var s = ls(); return !!(s && s.getItem(WELCOMED_KEY) === '1'); } catch (e) { return false; }
  }
  function markWelcomed(v) {
    try { var s = ls(); if (!s) return; if (v) s.setItem(WELCOMED_KEY, '1'); else s.removeItem(WELCOMED_KEY); } catch (e) {}
  }
  function takeReplay() {
    try { var s = ss(); if (s && s.getItem(REPLAY_KEY) === '1') { s.removeItem(REPLAY_KEY); return true; } } catch (e) {}
    return false;
  }

  function prefersReducedMotion() {
    try { if (readSettings().reducedMotion) return true; } catch (e) {}
    try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }

  /* ── Voice presets → built-in speechSynthesis voices ─────────────────── */
  function listVoices() {
    try {
      var v = root.speechSynthesis && root.speechSynthesis.getVoices && root.speechSynthesis.getVoices();
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }

  function pickVoice(presetKey) {
    var preset = VOICE_PRESETS[presetKey] || VOICE_PRESETS.british_concierge;
    if (presetKey === 'text_only') return null;
    var voices = listVoices();
    if (!voices.length) return null;
    var i, j, name;
    for (i = 0; i < preset.names.length; i++) {
      var want = preset.names[i].toLowerCase();
      for (j = 0; j < voices.length; j++) {
        name = String(voices[j].name || '').toLowerCase();
        if (name === want || name.indexOf(want) !== -1) return voices[j];
      }
    }
    var lang = String(preset.lang || 'en').toLowerCase();
    for (j = 0; j < voices.length; j++) {
      if (String(voices[j].lang || '').toLowerCase().replace('_', '-').indexOf(lang) === 0) return voices[j];
    }
    for (j = 0; j < voices.length; j++) {
      if (String(voices[j].lang || '').toLowerCase().indexOf('en') === 0) return voices[j];
    }
    return null; // browser default voice
  }

  function compassWatermarkSvg() {
    var rays = '';
    for (var i = 0; i < 24; i++) {
      rays += '<line x1="100" y1="100" x2="100" y2="14" transform="rotate(' + (i * 15) + ' 100 100)"/>';
    }
    return '<svg viewBox="0 0 200 200" width="200" height="200" focusable="false" aria-hidden="true">' +
      '<g fill="none" stroke="#F5C542" stroke-width="1.2">' + rays +
      '<circle cx="100" cy="100" r="92"/><circle cx="100" cy="100" r="80"/><circle cx="100" cy="100" r="58"/><circle cx="100" cy="100" r="30"/>' +
      '</g>' +
      '<path fill="#F5C542" d="M100 8 L112 78 L100 92 L88 78 Z M100 192 L112 122 L100 108 L88 122 Z M8 100 L78 88 L92 100 L78 112 Z M192 100 L122 88 L108 100 L122 112 Z"/>' +
      '<path fill="#F5C542" opacity="0.7" d="M100 46 L106 94 L100 100 L94 94 Z" transform="rotate(45 100 100)"/>' +
      '</svg>';
  }

  function escHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function pageKind() {
    var path = String((root.location && root.location.pathname) || '/').toLowerCase();
    var file = path.replace(/\/+$/, '').split('/').pop() || '';
    if (file === 'compass' || file === 'compass.html') return 'compass';
    if (/^admin/.test(file) || /^\/admin(\/|$)/.test(path)) return 'admin';
    if (file === 'crawler' || file === 'crawler.html') return 'admin';
    return 'public';
  }

  /* ── North-Star compass rose SVG ─────────────────────────────────────────
     Center (50,54). North tip reaches y=2 (52 units from center); East/West
     tips reach x=86 / x=14 (36 units); South tip reaches y=90 (36 units).
     North is therefore ~1.44× longer than every other cardinal point. */
  var ROSE_SVG =
    '<svg class="pdx-co-rose" viewBox="0 0 100 100" aria-hidden="true" focusable="false" data-north-dominant="true">' +
      '<defs>' +
        '<radialGradient id="pdx-co-depth" cx="35%" cy="30%" r="75%"><stop offset="0%" stop-color="#1b3158"/><stop offset="60%" stop-color="#0f1d36"/><stop offset="100%" stop-color="#070e1c"/></radialGradient>' +
        '<linearGradient id="pdx-co-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFF1B8"/><stop offset="45%" stop-color="#F5C542"/><stop offset="100%" stop-color="#B8891F"/></linearGradient>' +
      '</defs>' +
      '<circle class="pdx-co-dial" cx="50" cy="54" r="47" fill="url(#pdx-co-depth)"/>' +
      '<circle cx="50" cy="54" r="46" fill="none" stroke="#8a6a1e" stroke-width="0.8" opacity="0.8"/>' +
      '<circle cx="50" cy="54" r="45" fill="none" stroke="url(#pdx-co-sheen)" stroke-width="1.2" opacity="0.85"/>' +
      '<circle cx="50" cy="54" r="40" fill="none" stroke="#D4AF37" stroke-width="0.6" stroke-dasharray="1.5 3" opacity="0.45"/>' +
      '<g class="pdx-co-ticks" stroke="#F5C542" opacity="0.75" data-degree-ticks="72"><line x1="50.00" y1="13.50" x2="50.00" y2="9.00" stroke-width="1.1"/><line x1="53.70" y1="11.66" x2="53.92" y2="9.17" stroke-width="0.6"/><line x1="57.38" y1="12.15" x2="57.81" y2="9.68" stroke-width="0.6"/><line x1="61.00" y1="12.95" x2="61.65" y2="10.53" stroke-width="0.6"/><line x1="64.54" y1="14.06" x2="65.39" y2="11.71" stroke-width="0.6"/><line x1="67.96" y1="15.48" x2="69.02" y2="13.22" stroke-width="0.6"/><line x1="70.25" y1="18.93" x2="72.50" y2="15.03" stroke-width="1.1"/><line x1="74.38" y1="19.19" x2="75.81" y2="17.14" stroke-width="0.6"/><line x1="77.32" y1="21.44" x2="78.93" y2="19.53" stroke-width="0.6"/><line x1="80.05" y1="23.95" x2="81.82" y2="22.18" stroke-width="0.6"/><line x1="82.56" y1="26.68" x2="84.47" y2="25.07" stroke-width="0.6"/><line x1="84.81" y1="29.62" x2="86.86" y2="28.19" stroke-width="0.6"/><line x1="85.07" y1="33.75" x2="88.97" y2="31.50" stroke-width="1.1"/><line x1="88.52" y1="36.04" x2="90.78" y2="34.98" stroke-width="0.6"/><line x1="89.94" y1="39.46" x2="92.29" y2="38.61" stroke-width="0.6"/><line x1="91.05" y1="43.00" x2="93.47" y2="42.35" stroke-width="0.6"/><line x1="91.85" y1="46.62" x2="94.32" y2="46.19" stroke-width="0.6"/><line x1="92.34" y1="50.30" x2="94.83" y2="50.08" stroke-width="0.6"/><line x1="90.50" y1="54.00" x2="95.00" y2="54.00" stroke-width="1.1"/><line x1="92.34" y1="57.70" x2="94.83" y2="57.92" stroke-width="0.6"/><line x1="91.85" y1="61.38" x2="94.32" y2="61.81" stroke-width="0.6"/><line x1="91.05" y1="65.00" x2="93.47" y2="65.65" stroke-width="0.6"/><line x1="89.94" y1="68.54" x2="92.29" y2="69.39" stroke-width="0.6"/><line x1="88.52" y1="71.96" x2="90.78" y2="73.02" stroke-width="0.6"/><line x1="85.07" y1="74.25" x2="88.97" y2="76.50" stroke-width="1.1"/><line x1="84.81" y1="78.38" x2="86.86" y2="79.81" stroke-width="0.6"/><line x1="82.56" y1="81.32" x2="84.47" y2="82.93" stroke-width="0.6"/><line x1="80.05" y1="84.05" x2="81.82" y2="85.82" stroke-width="0.6"/><line x1="77.32" y1="86.56" x2="78.93" y2="88.47" stroke-width="0.6"/><line x1="74.38" y1="88.81" x2="75.81" y2="90.86" stroke-width="0.6"/><line x1="70.25" y1="89.07" x2="72.50" y2="92.97" stroke-width="1.1"/><line x1="67.96" y1="92.52" x2="69.02" y2="94.78" stroke-width="0.6"/><line x1="64.54" y1="93.94" x2="65.39" y2="96.29" stroke-width="0.6"/><line x1="61.00" y1="95.05" x2="61.65" y2="97.47" stroke-width="0.6"/><line x1="57.38" y1="95.85" x2="57.81" y2="98.32" stroke-width="0.6"/><line x1="53.70" y1="96.34" x2="53.92" y2="98.83" stroke-width="0.6"/><line x1="50.00" y1="94.50" x2="50.00" y2="99.00" stroke-width="1.1"/><line x1="46.30" y1="96.34" x2="46.08" y2="98.83" stroke-width="0.6"/><line x1="42.62" y1="95.85" x2="42.19" y2="98.32" stroke-width="0.6"/><line x1="39.00" y1="95.05" x2="38.35" y2="97.47" stroke-width="0.6"/><line x1="35.46" y1="93.94" x2="34.61" y2="96.29" stroke-width="0.6"/><line x1="32.04" y1="92.52" x2="30.98" y2="94.78" stroke-width="0.6"/><line x1="29.75" y1="89.07" x2="27.50" y2="92.97" stroke-width="1.1"/><line x1="25.62" y1="88.81" x2="24.19" y2="90.86" stroke-width="0.6"/><line x1="22.68" y1="86.56" x2="21.07" y2="88.47" stroke-width="0.6"/><line x1="19.95" y1="84.05" x2="18.18" y2="85.82" stroke-width="0.6"/><line x1="17.44" y1="81.32" x2="15.53" y2="82.93" stroke-width="0.6"/><line x1="15.19" y1="78.38" x2="13.14" y2="79.81" stroke-width="0.6"/><line x1="14.93" y1="74.25" x2="11.03" y2="76.50" stroke-width="1.1"/><line x1="11.48" y1="71.96" x2="9.22" y2="73.02" stroke-width="0.6"/><line x1="10.06" y1="68.54" x2="7.71" y2="69.39" stroke-width="0.6"/><line x1="8.95" y1="65.00" x2="6.53" y2="65.65" stroke-width="0.6"/><line x1="8.15" y1="61.38" x2="5.68" y2="61.81" stroke-width="0.6"/><line x1="7.66" y1="57.70" x2="5.17" y2="57.92" stroke-width="0.6"/><line x1="9.50" y1="54.00" x2="5.00" y2="54.00" stroke-width="1.1"/><line x1="7.66" y1="50.30" x2="5.17" y2="50.08" stroke-width="0.6"/><line x1="8.15" y1="46.62" x2="5.68" y2="46.19" stroke-width="0.6"/><line x1="8.95" y1="43.00" x2="6.53" y2="42.35" stroke-width="0.6"/><line x1="10.06" y1="39.46" x2="7.71" y2="38.61" stroke-width="0.6"/><line x1="11.48" y1="36.04" x2="9.22" y2="34.98" stroke-width="0.6"/><line x1="14.93" y1="33.75" x2="11.03" y2="31.50" stroke-width="1.1"/><line x1="15.19" y1="29.62" x2="13.14" y2="28.19" stroke-width="0.6"/><line x1="17.44" y1="26.68" x2="15.53" y2="25.07" stroke-width="0.6"/><line x1="19.95" y1="23.95" x2="18.18" y2="22.18" stroke-width="0.6"/><line x1="22.68" y1="21.44" x2="21.07" y2="19.53" stroke-width="0.6"/><line x1="25.62" y1="19.19" x2="24.19" y2="17.14" stroke-width="0.6"/><line x1="29.75" y1="18.93" x2="27.50" y2="15.03" stroke-width="1.1"/><line x1="32.04" y1="15.48" x2="30.98" y2="13.22" stroke-width="0.6"/><line x1="35.46" y1="14.06" x2="34.61" y2="11.71" stroke-width="0.6"/><line x1="39.00" y1="12.95" x2="38.35" y2="10.53" stroke-width="0.6"/><line x1="42.62" y1="12.15" x2="42.19" y2="9.68" stroke-width="0.6"/><line x1="46.30" y1="11.66" x2="46.08" y2="9.17" stroke-width="0.6"/></g>' +
      '<circle cx="50" cy="54" r="40" fill="none" stroke="#D4AF37" stroke-width="0.6" stroke-dasharray="1.5 3" opacity="0.45"/>' +
      '<g class="pdx-co-rose-minor" fill="#D4AF37" opacity="0.55">' +
        '<polygon points="50,54 57,47 69,35 54,50"/>' +
        '<polygon points="50,54 57,61 69,73 54,58"/>' +
        '<polygon points="50,54 43,61 31,73 46,58"/>' +
        '<polygon points="50,54 43,47 31,35 46,50"/>' +
      '</g>' +
      '<g class="pdx-co-rose-cardinal">' +
        '<polygon data-point="east" data-tip-x="86" data-tip-y="54" points="50,54 86,54 56,49" fill="#F5C542"/>' +
        '<polygon data-point="east" points="50,54 86,54 56,59" fill="#9C7C22"/>' +
        '<polygon data-point="south" data-tip-x="50" data-tip-y="90" points="50,54 50,90 45,60" fill="#F5C542"/>' +
        '<polygon data-point="south" points="50,54 50,90 55,60" fill="#9C7C22"/>' +
        '<polygon data-point="west" data-tip-x="14" data-tip-y="54" points="50,54 14,54 44,49" fill="#F5C542"/>' +
        '<polygon data-point="west" points="50,54 14,54 44,59" fill="#9C7C22"/>' +
        '<polygon data-point="north" data-tip-x="50" data-tip-y="2" points="50,54 50,2 43,46" fill="#FFE28A"/>' +
        '<polygon data-point="north" points="50,54 50,2 57,46" fill="#D4AF37"/>' +
      '</g>' +
      '<text data-point="north-label" x="50" y="14" text-anchor="middle" font-size="7" font-weight="700" fill="#0B1628" font-family="Barlow Condensed, sans-serif">N</text>' +
      '<circle cx="50" cy="54" r="4.2" fill="#0B1628" stroke="#F5C542" stroke-width="1.4"/>' +
    '</svg>';

  function ensureCss() {
    if (doc.getElementById(CSS_ID)) return;
    if (doc.querySelector('link[href="/compass-overlay.css"]')) return;
    var link = doc.createElement('link');
    link.id = CSS_ID;
    link.rel = 'stylesheet';
    link.href = '/compass-overlay.css';
    (doc.head || doc.documentElement).appendChild(link);
  }

  /* ═══════════════ Settings panel (/compass.html#settings) ═══════════════ */
  function budgetSummary() {
    try {
      var raw = ls() && ls().getItem(BUDGET_KEY);
      var b = raw ? JSON.parse(raw) : null;
      var d = new Date();
      var mk = d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
      if (!b || b.monthKey !== mk) return 'Monthly AI allowance: $0.00 of $0.42 used this month (0 turns).';
      return 'Monthly AI allowance: $' + Number(b.spentUsd || 0).toFixed(2) + ' of $' + Number(b.budgetUsd || 0.4167).toFixed(2) +
        ' used this month (' + (b.turnsUsed || 0) + ' turns).';
    } catch (e) { return 'Monthly AI allowance: unavailable on this device.'; }
  }

  function mountSettingsPanel() {
    var main = doc.querySelector('main') || doc.body;
    if (!main || doc.getElementById('settings')) return doc.getElementById('settings');
    ensureCss();
    var sec = doc.createElement('section');
    sec.id = 'settings';
    sec.className = 'cp-panel pdx-co-settings';
    sec.setAttribute('aria-labelledby', 'pdx-co-settings-title');
    function row(id, key, label, small) {
      return '<div class="pdx-co-set-row"><label for="' + id + '">' + label + '<small>' + small + '</small></label>' +
        '<input type="checkbox" id="' + id + '" data-setting="' + key + '" /></div>';
    }
    function sel(id, key, label, small, options) {
      return '<div class="pdx-co-set-row"><label for="' + id + '">' + label + '<small>' + small + '</small></label>' +
        '<select id="' + id + '" data-setting="' + key + '">' + options.map(function (o) {
          return '<option value="' + o[0] + '">' + o[1] + '</option>';
        }).join('') + '</select></div>';
    }
    sec.innerHTML =
      '<h2 id="pdx-co-settings-title">Compass Settings</h2>' +
      '<p class="pdx-co-set-note">Saved on this device only and applied to the floating Compass across PolitiDex.</p>' +

      '<fieldset class="pdx-co-set-group" data-group="presence"><legend>Presence &amp; Behavior</legend>' +
        row('pdx-co-set-floating', 'floating', 'Floating Compass across the site', 'Show the North-Star Compass orb in the corner of every page.') +
        row('pdx-co-set-welcome', 'welcome', 'First-visit welcome greeting', 'The one-time Truth intro and welcome question for new visitors.') +
        sel('pdx-co-set-mode', 'defaultMode', 'Default mode', 'How the floating Compass greets a first-time visitor.', [['welcome', 'Welcome prompt'], ['quiet', 'Quiet orb']]) +
        row('pdx-co-set-guide', 'screenGuide', 'Screen-guide highlight &amp; auto-scroll', 'Let Compass scroll to and highlight records, bills, and topics on the page.') +
        '<div class="pdx-co-set-actions">' +
          '<button type="button" class="cp-btn cp-btn-gold" id="pdx-co-replay-intro">Replay &ldquo;Truth&rdquo; welcome intro</button>' +
          '<a class="cp-btn" href="/">See Compass on the homepage</a>' +
        '</div>' +
      '</fieldset>' +

      '<fieldset class="pdx-co-set-group" data-group="voice"><legend>Voice &amp; Audio</legend>' +
        sel('pdx-co-set-preset', 'voicePreset', 'Voice', 'Uses the free built-in voices on your device or browser.',
          [['british_concierge', 'British Concierge'], ['warm_guide', 'Warm Guide'], ['clear_anchor', 'Clear Anchor'], ['text_only', 'Text-only']]) +
        row('pdx-co-set-voice', 'voiceAutoSpeak', 'Auto-speak replies', 'Compass reads its answers aloud when you talk to it.') +
        sel('pdx-co-set-speed', 'voiceSpeed', 'Speaking speed', 'How quickly Compass talks.', [['calm', 'Calm'], ['normal', 'Normal'], ['brisk', 'Brisk']]) +
        '<div class="pdx-co-set-actions"><button type="button" class="cp-btn" id="pdx-co-preview-voice">&#128266; Preview Voice</button></div>' +
      '</fieldset>' +

      '<fieldset class="pdx-co-set-group" data-group="conversation"><legend>Conversation Style</legend>' +
        sel('pdx-co-set-depth', 'replyDepth', 'Reply depth', 'Short and simple, or a fuller answer with sources.', [['brief', 'Plain &amp; Brief'], ['deep', 'Deep Dive with sources']]) +
        row('pdx-co-set-cite', 'citeSources', 'Always cite official quotes &amp; bill numbers', 'Compass points to official words and bill numbers, and never invents them.') +
      '</fieldset>' +

      '<fieldset class="pdx-co-set-group" data-group="accessibility"><legend>Accessibility &amp; Motion</legend>' +
        row('pdx-co-set-large', 'largeText', 'Larger text inside Compass cards', 'Bigger, easier-to-read text in the floating Compass.') +
        row('pdx-co-set-motion', 'reducedMotion', 'Reduced motion', 'Turns off the orb pulse, star sparkles, and the Truth-bloom intro.') +
      '</fieldset>' +

      '<fieldset class="pdx-co-set-group" data-group="privacy"><legend>Privacy &amp; Usage</legend>' +
        '<p class="pdx-co-set-meter" id="pdx-co-set-meter"></p>' +
        '<p class="pdx-co-set-note">Nothing is saved without your click.</p>' +
        '<div class="pdx-co-set-actions">' +
          '<button type="button" class="cp-btn" id="pdx-co-clear-chat">Clear local Compass chat history</button>' +
          '<button type="button" class="cp-btn cp-btn-danger" id="pdx-co-reset-prefs">Reset saved preferences</button>' +
        '</div>' +
      '</fieldset>' +
      '<p class="pdx-co-set-note" id="pdx-co-set-note" role="status" aria-live="polite"></p>';
    main.appendChild(sec);

    var BOOLS = ['floating', 'welcome', 'voiceAutoSpeak', 'screenGuide', 'citeSources', 'largeText', 'reducedMotion'];
    function paint() {
      var st = readSettings();
      Array.prototype.forEach.call(sec.querySelectorAll('[data-setting]'), function (el) {
        var k = el.getAttribute('data-setting');
        if (BOOLS.indexOf(k) !== -1) el.checked = !!st[k];
        else el.value = st[k];
      });
      var meter = sec.querySelector('#pdx-co-set-meter');
      if (meter) meter.textContent = budgetSummary();
    }
    function note(t) { var n = sec.querySelector('#pdx-co-set-note'); if (n) n.textContent = t; }
    paint();
    try {
      if (root.speechSynthesis && 'onvoiceschanged' in root.speechSynthesis) {
        root.speechSynthesis.addEventListener('voiceschanged', function () {});
      }
    } catch (e) {}

    sec.addEventListener('change', function (ev) {
      var t = ev.target;
      var key = t && t.getAttribute && t.getAttribute('data-setting');
      if (!key) return;
      var patch = {};
      patch[key] = BOOLS.indexOf(key) !== -1 ? !!t.checked : t.value;
      writeSettings(patch);
      note('Saved on this device only. ✓');
    });

    var replay = sec.querySelector('#pdx-co-replay-intro');
    if (replay) {
      replay.addEventListener('click', function () {
        markWelcomed(false);
        try { var st = ss(); if (st) st.setItem(REPLAY_KEY, '1'); } catch (e) {}
        if (root.location) root.location.href = '/?compassIntro=replay';
      });
    }

    var preview = sec.querySelector('#pdx-co-preview-voice');
    if (preview) {
      preview.addEventListener('click', function () {
        var st = readSettings();
        if (st.voicePreset === 'text_only') { note('Text-only is selected — Compass will not speak.'); return; }
        try {
          if (!root.speechSynthesis || typeof root.SpeechSynthesisUtterance !== 'function') { note('Voice playback is not available in this browser.'); return; }
          root.speechSynthesis.cancel();
          var u = new root.SpeechSynthesisUtterance("Hello, I'm Compass. I'm here to help you find true north on PolitiDex.");
          var v = pickVoice(st.voicePreset);
          if (v) { u.voice = v; if (v.lang) u.lang = v.lang; }
          else u.lang = (VOICE_PRESETS[st.voicePreset] || {}).lang || 'en-US';
          u.pitch = (VOICE_PRESETS[st.voicePreset] || {}).pitch || 1;
          u.rate = SPEED_RATES[st.voiceSpeed] || 1;
          root.speechSynthesis.speak(u);
          note('Playing ' + ((VOICE_PRESETS[st.voicePreset] || {}).label || 'voice') + (v ? ' · ' + v.name : ' · browser default voice') + '.');
        } catch (e) { note('Voice playback is not available in this browser.'); }
      });
    }

    var clearChat = sec.querySelector('#pdx-co-clear-chat');
    if (clearChat) {
      clearChat.addEventListener('click', function () {
        try { if (ls()) ls().removeItem(CHAT_KEY); } catch (e) {}
        note('Local Compass chat history cleared.');
      });
    }
    var resetPrefs = sec.querySelector('#pdx-co-reset-prefs');
    if (resetPrefs) {
      resetPrefs.addEventListener('click', function () {
        try { if (ls()) ls().removeItem(SETTINGS_KEY); } catch (e) {}
        try { root.dispatchEvent(new CustomEvent(SETTINGS_EVENT, { detail: readSettings() })); } catch (e) {}
        paint();
        note('Saved preferences reset to defaults.');
      });
    }

    if (root.location && root.location.hash === '#settings') {
      setTimeout(function () { try { sec.scrollIntoView({ block: 'start' }); } catch (e) {} }, 50);
    }
    applyAppearanceSettings();
    // Keep the older arrival pop-up from covering the settings panel.
    try { if (root.PDXCompassPopup && typeof root.PDXCompassPopup.dismiss === 'function') root.PDXCompassPopup.dismiss(doc); } catch (e) {}
    return sec;
  }

  /* ═══════════════════════ Floating overlay ═══════════════════════════════ */
  var ui = null;
  var controller = null;
  var state = 'idle';
  var introTimers = [];
  var introActive = false;
  var bloomEl = null;
  var truthSourceEl = null;
  var highlightEl = null;
  var pillEl = null;
  var pillTarget = null;
  var recorder = null;
  var recStream = null;
  var recChunks = [];
  var lastInputWasVoice = false;
  var handoffPending = false;
  var handoffTimer = null;

  function setState(next) {
    state = next || 'idle';
    if (ui && ui.root) ui.root.setAttribute('data-state', state);
    if (ui && ui.status) {
      ui.status.textContent =
        state === 'listening' ? 'Listening…' :
        state === 'thinking' ? 'Thinking…' :
        state === 'speaking' ? 'Speaking…' : 'Ready';
    }
  }

  function clearIntroTimers() {
    introTimers.forEach(function (t) { clearTimeout(t); });
    introTimers = [];
  }
  function later(fn, ms) { var t = setTimeout(fn, ms); introTimers.push(t); return t; }

  function buildOverlay() {
    if (doc.getElementById(ROOT_ID)) return null;
    ensureCss();
    var el = doc.createElement('div');
    el.id = ROOT_ID;
    el.setAttribute('data-state', 'idle');
    el.setAttribute('data-mode', 'idle');
    el.innerHTML =
      '<section class="pdx-co-card pdx-co-welcome" role="dialog" aria-modal="false" aria-labelledby="pdx-co-hello" aria-describedby="pdx-co-question" hidden>' +
        '<div class="pdx-co-card-head"><span class="pdx-co-badge">Compass &middot; Bound by Truth</span>' +
          '<button type="button" class="pdx-co-x" data-co="browse" aria-label="Dismiss welcome">&times;</button></div>' +
        '<p class="pdx-co-hello" id="pdx-co-hello"></p>' +
        '<p class="pdx-co-intro" hidden></p>' +
        '<p class="pdx-co-question" id="pdx-co-question"></p>' +
        '<div class="pdx-co-actions">' +
          '<button type="button" class="pdx-co-btn pdx-co-btn-gold" data-co="talk"><span aria-hidden="true">&#127908;</span> Talk</button>' +
          '<button type="button" class="pdx-co-btn" data-co="type"><span aria-hidden="true">&#9000;&#65039;</span> Type</button>' +
          '<button type="button" class="pdx-co-btn pdx-co-btn-quiet" data-co="browse">Just browsing</button>' +
        '</div>' +
        '<button type="button" class="pdx-co-btn pdx-co-handoff" data-co="handoff" hidden>Pick your direction in the Welcome &rarr;</button>' +
      '</section>' +
      '<section class="pdx-co-card pdx-co-chat" role="dialog" aria-modal="false" aria-label="Talk with Compass" hidden>' +
        '<div class="pdx-co-card-head"><span class="pdx-co-head-watermark" aria-hidden="true">' + compassWatermarkSvg() + '</span><span class="pdx-co-badge">Compass</span>' +
          '<button type="button" class="pdx-co-x" data-co="quiet" aria-label="Close conversation">&times;</button></div>' +
        '<div class="pdx-co-log" role="log" aria-live="polite"></div>' +
        '<div class="pdx-co-chips" hidden aria-label="Topics you also touched on"></div>' +
        '<form class="pdx-co-form">' +
          '<label class="sr-only" for="pdx-co-input" style="position:absolute;left:-9999px">Your question for Compass</label>' +
          '<textarea id="pdx-co-input" class="pdx-co-input" rows="3" placeholder="A bill, an issue, someone in office…"></textarea>' +
          '<button type="submit" class="pdx-co-btn pdx-co-btn-gold pdx-co-btn-sm">Send</button>' +
          '<button type="button" class="pdx-co-btn pdx-co-btn-sm" data-co="mic" aria-pressed="false"><span aria-hidden="true">&#127908;</span><span class="pdx-co-mic-label">Talk</span></button>' +
        '</form>' +
        '<div class="pdx-co-livebar">' +
          '<span class="pdx-co-status" aria-live="polite">Ready</span>' +
          '<button type="button" class="pdx-co-btn pdx-co-btn-sm" data-co="quiet">Sit back / Quiet</button>' +
          '<a class="pdx-co-settings-link" href="/compass.html#settings">Settings</a>' +
          '<span class="pdx-co-budget" hidden></span>' +
        '</div>' +
      '</section>' +
      '<div class="pdx-co-orb-wrap">' +
        '<button type="button" class="pdx-co-orb" aria-label="Compass — open your guide" aria-expanded="false" aria-haspopup="dialog">' +
          ROSE_SVG +
          '<span class="pdx-co-stars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span>' +
        '</button>' +
        '<span class="pdx-co-label">Compass</span>' +
      '</div>';
    doc.body.appendChild(el);

    ui = {
      root: el,
      welcome: el.querySelector('.pdx-co-welcome'),
      hello: el.querySelector('.pdx-co-hello'),
      intro: el.querySelector('.pdx-co-intro'),
      question: el.querySelector('.pdx-co-question'),
      chat: el.querySelector('.pdx-co-chat'),
      log: el.querySelector('.pdx-co-log'),
      chips: el.querySelector('.pdx-co-chips'),
      form: el.querySelector('.pdx-co-form'),
      input: el.querySelector('#pdx-co-input'),
      mic: el.querySelector('[data-co="mic"]'),
      micLabel: el.querySelector('.pdx-co-mic-label'),
      status: el.querySelector('.pdx-co-status'),
      budget: el.querySelector('.pdx-co-budget'),
      orbWrap: el.querySelector('.pdx-co-orb-wrap'),
      orb: el.querySelector('.pdx-co-orb'),
      handoff: el.querySelector('[data-co="handoff"]'),
      rose: el.querySelector('.pdx-co-rose')
    };
    ui.hello.textContent = HELLO;
    ui.intro.textContent = INTRO;
    ui.question.textContent = QUESTION;

    wireOverlayEvents();
    wireViewport();
    avoidCollisions();
    return el;
  }

  /* Lift above the homepage alignment launcher if it is visible bottom-right. */
  function avoidCollisions() {
    if (!ui) return;
    if (!ui.chat.hidden && !isMobileLayout()) {
      try {
        var chromeD = bottomChromeHeight();
        ui.root.style.setProperty('--pdx-co-lift', chromeD ? chromeD + 8 + 'px' : '0px');
        if (chromeD) return;
      } catch (e) {}
    }
    try {
      var fab = doc.getElementById('align-fab');
      var lift = 0;
      if (fab) {
        var cs = root.getComputedStyle(fab);
        var r = fab.getBoundingClientRect();
        if (cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 &&
            r.right > root.innerWidth - 260 && r.bottom > root.innerHeight - 200) {
          lift = Math.ceil(r.height + 18);
        }
      }
      ui.root.style.setProperty('--pdx-co-lift', lift + 'px');
    } catch (e) {}
  }

  function appendMessage(role, text) {
    if (!ui || !ui.log || !text) return;
    var d = doc.createElement('div');
    d.className = 'pdx-co-msg pdx-co-msg-' + role;
    d.textContent = text;
    ui.log.appendChild(d);
    ui.log.scrollTop = ui.log.scrollHeight;
    if (!restoringChat) saveChat();
  }

  var restoringChat = false;
  function saveChat() {
    try {
      if (!ui || !ui.log || !ls()) return;
      var items = Array.prototype.slice.call(ui.log.children).slice(-40).map(function (d) {
        return { role: d.className.replace('pdx-co-msg pdx-co-msg-', ''), text: d.textContent };
      });
      ls().setItem(CHAT_KEY, JSON.stringify(items));
    } catch (e) {}
  }
  function restoreChat() {
    try {
      var raw = ls() && ls().getItem(CHAT_KEY);
      if (!raw || !ui || !ui.log || ui.log.children.length) return;
      var items = JSON.parse(raw);
      if (!Array.isArray(items)) return;
      restoringChat = true;
      items.forEach(function (m) {
        if (m && m.text && /^(compass|user|system)$/.test(m.role)) appendMessage(m.role, m.text);
      });
    } catch (e) {}
    restoringChat = false;
  }

  function showWelcome(opts) {
    if (!ui) return;
    opts = opts || {};
    cancelIntro(true);
    ui.chat.hidden = true;
    ui.welcome.hidden = false;
    ui.intro.hidden = !opts.withIntro;
    ui.hello.hidden = !!opts.withIntro;
    ui.root.setAttribute('data-mode', 'welcome');
    ui.orb.setAttribute('aria-expanded', 'true');
    syncDrawerToViewport();
    markWelcomed(true);
  }

  function showChat(opts) {
    if (!ui) return;
    opts = opts || {};
    if (handoffTimer) { clearTimeout(handoffTimer); handoffTimer = null; }
    cancelIntro(true);
    markWelcomed(true);
    ui.welcome.hidden = true;
    ui.chat.hidden = false;
    ui.root.setAttribute('data-mode', 'chat');
    ui.orb.setAttribute('aria-expanded', 'true');
    if (!ui.log.children.length) {
      appendMessage('compass', HELLO + ' ' + QUESTION);
    }
    restoreChat();
    ensureController();
    if (opts.focus) { try { ui.input.focus({ preventScroll: true }); } catch (e) { try { ui.input.focus(); } catch (e2) {} } }
    if (opts.mic) toggleMic();
    autoGrowInput();
    syncDrawerToViewport();
  }

  function sitBack() {
    if (!ui) return;
    if (handoffTimer) { clearTimeout(handoffTimer); handoffTimer = null; }
    cancelIntro(true);
    stopMic(true);
    stopSpeaking();
    clearHighlight();
    ui.welcome.hidden = true;
    ui.chat.hidden = true;
    ui.root.setAttribute('data-mode', 'idle');
    ui.orb.setAttribute('aria-expanded', 'false');
    setState('idle');
    markWelcomed(true);
    syncDrawerToViewport();
  }

  function stopSpeaking() {
    try { if (root.speechSynthesis && root.speechSynthesis.cancel) root.speechSynthesis.cancel(); } catch (e) {}
  }

  function speak(text) {
    var s = readSettings();
    if (!s.voiceAutoSpeak || !text || s.voicePreset === 'text_only') { setState('idle'); return; }
    try {
      if (!root.speechSynthesis || typeof root.SpeechSynthesisUtterance !== 'function') { setState('idle'); return; }
      root.speechSynthesis.cancel();
      var u = new root.SpeechSynthesisUtterance(String(text));
      var v = pickVoice(s.voicePreset);
      if (v) { u.voice = v; if (v.lang) u.lang = v.lang; }
      else u.lang = (VOICE_PRESETS[s.voicePreset] || {}).lang || 'en-US';
      u.pitch = (VOICE_PRESETS[s.voicePreset] || {}).pitch || 1;
      u.rate = SPEED_RATES[s.voiceSpeed] || 1;
      u.onstart = function () { setState('speaking'); };
      u.onend = function () { if (state === 'speaking') setState('idle'); };
      u.onerror = function () { if (state === 'speaking') setState('idle'); };
      setState('speaking');
      root.speechSynthesis.speak(u);
    } catch (e) { setState('idle'); }
  }

  /* ── Existing Compass backend (lazy-loaded) ─────────────────────────── */
  var controllerPromise = null;
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      if (root.PDXStanceGuideFunded) return resolve();
      var existing = doc.querySelector('script[src="' + src + '"]');
      var s = existing || doc.createElement('script');
      s.addEventListener('load', function () { resolve(); });
      s.addEventListener('error', function () { reject(new Error('load failed')); });
      if (!existing) { s.src = src; s.async = true; (doc.head || doc.documentElement).appendChild(s); }
      else if (root.PDXStanceGuideFunded) resolve();
    });
  }

  function ensureController() {
    if (controller) return Promise.resolve(controller);
    if (controllerPromise) return controllerPromise;
    controllerPromise = loadScript(FUNDED_SRC).then(function () {
      if (!root.PDXStanceGuideFunded || typeof root.PDXStanceGuideFunded.createFundedController !== 'function') return null;
      controller = root.PDXStanceGuideFunded.createFundedController({
        onStateChange: function (st) { renderBudget(st); },
        onScreenAction: function (act) { handleScreenAction(act); }
      });
      renderBudget(controller.getState());
      return controller;
    }).catch(function () { return null; });
    return controllerPromise;
  }

  function renderBudget(st) {
    if (!ui || !ui.budget || !st) return;
    var b = st.budget;
    if (st.mode === 'manual') {
      ui.budget.hidden = false;
      ui.budget.innerHTML = 'Compass AI is resting — the full guide and manual topic browser are always open on <a class="pdx-co-settings-link" href="/compass.html">the Compass page</a>.';
      return;
    }
    if (!b) return;
    ui.budget.hidden = false;
    ui.budget.textContent = 'Monthly AI Refill: $' + Number(b.spentUsd || 0).toFixed(2) + ' / $' + Number(b.budgetUsd || 0.4167).toFixed(2);
  }

  function handleResult(res, spoken) {
    if (!res) { setState('idle'); return; }
    if (res.transcript) appendMessage('user', res.transcript);
    if (res.interrupted) {
      appendMessage('system', 'Stopped and reverted.');
      clearHighlight();
      setState('idle');
      return;
    }
    if (res.fallback_to_manual || res.mode === 'manual') {
      appendMessage('compass', "I can't reach my AI side right now, but the full Compass page has every topic ready to browse.");
      renderBudget({ mode: 'manual' });
      setState('idle');
      return;
    }
    if (res.visitor_location && res.visitor_location.zip) renderVisitorReps(res.visitor_location);
    if (res.reply) {
      appendMessage('compass', res.reply);
      if (spoken) speak(res.reply); else setState('idle');
    } else {
      setState('idle');
    }
    renderParked(res.suggested_topics);
  }

  function sendText(text) {
    text = String(text || '').trim();
    if (!text) return;
    appendMessage('user', text);
    if (ui && ui.input) { ui.input.value = ''; autoGrowInput(); }
    lastInputWasVoice = false;
    setState('thinking');
    ensureController().then(function (c) {
      if (!c) { handleResult({ fallback_to_manual: true }); return; }
      return c.sendTurn(text).then(function (res) { handleResult(res, false); });
    }).catch(function () { handleResult({ fallback_to_manual: true }); });
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onloadend = function () {
        var dataUrl = String(reader.result || '');
        var idx = dataUrl.indexOf(',');
        resolve(idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function stopMic(discard) {
    if (recorder && recorder.state === 'recording') {
      if (discard) recorder.onstop = null;
      try { recorder.stop(); } catch (e) {}
    }
    if (recStream) { try { recStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} recStream = null; }
    recorder = null;
    if (ui && ui.mic) { ui.mic.setAttribute('aria-pressed', 'false'); if (ui.micLabel) ui.micLabel.textContent = 'Talk'; }
    if (state === 'listening') setState('idle');
  }

  function toggleMic() {
    if (recorder && recorder.state === 'recording') { stopMic(false); return; }
    if (!root.navigator || !root.navigator.mediaDevices || !root.navigator.mediaDevices.getUserMedia || typeof root.MediaRecorder !== 'function') {
      appendMessage('system', 'Voice is not available in this browser — you can type right here anytime.');
      return;
    }
    root.navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      recStream = stream;
      recChunks = [];
      recorder = new root.MediaRecorder(stream);
      var rec = recorder;
      if (controller && controller.setActiveRecorder) controller.setActiveRecorder(rec);
      rec.ondataavailable = function (ev) { if (ev.data && ev.data.size > 0) recChunks.push(ev.data); };
      rec.onstop = function () {
        var chunks = recChunks.slice();
        var type = rec.mimeType || 'audio/webm';
        if (recStream) { try { recStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} recStream = null; }
        recorder = null;
        if (ui && ui.mic) { ui.mic.setAttribute('aria-pressed', 'false'); if (ui.micLabel) ui.micLabel.textContent = 'Talk'; }
        if (!chunks.length) { setState('idle'); return; }
        var blob = new Blob(chunks, { type: type });
        lastInputWasVoice = true;
        setState('thinking');
        Promise.all([blobToBase64(blob), ensureController()]).then(function (r) {
          var c = r[1];
          if (!c) { handleResult({ fallback_to_manual: true }); return; }
          return c.sendVoiceAudio(r[0], blob.type || 'audio/webm').then(function (res) { handleResult(res, true); });
        }).catch(function () { handleResult({ fallback_to_manual: true }); });
      };
      rec.start();
      if (ui && ui.mic) { ui.mic.setAttribute('aria-pressed', 'true'); if (ui.micLabel) ui.micLabel.textContent = 'Done'; }
      setState('listening');
    }).catch(function () {
      appendMessage('system', 'Microphone permission was not granted — you can type right here anytime.');
    });
  }

  /* ── Topic chips: canonical PDXIssueColors + CORE_NATIONAL_ISSUES order ── */
  function topicLabel(key) {
    var m = root.ISSUE_MAP && root.ISSUE_MAP[key];
    return (m && m.label) || String(key || '').replace(/_/g, ' ');
  }
  function canonicalRank(key) {
    var cores = Array.isArray(root.CORE_NATIONAL_ISSUES) ? root.CORE_NATIONAL_ISSUES : [];
    for (var i = 0; i < cores.length; i++) {
      var b = cores[i];
      if (b.key === key) return i * 1000;
      var keys = Array.isArray(b.keys) ? b.keys : [];
      var j = keys.indexOf(key);
      if (j !== -1) return i * 1000 + j + 1;
    }
    var core = typeof root.coreIssueForKey === 'function' ? root.coreIssueForKey(key) : null;
    if (core) {
      for (var k = 0; k < cores.length; k++) if (cores[k].key === core.key) return k * 1000 + 999;
    }
    return 1e9;
  }
  function renderVisitorReps(loc) {
    if (!ui || !ui.log || !loc) return;
    var reps = Array.isArray(loc.reps) ? loc.reps : [];
    if (!reps.length) return;
    var key = String(loc.zip) + ':' + reps.map(function (r) { return r.id; }).join(',');
    if (ui.log.querySelector('[data-zip-reps="' + key + '"]')) return;
    var box = doc.createElement('div');
    box.className = 'pdx-co-msg pdx-co-msg-system pdx-co-zip-reps';
    box.setAttribute('data-zip-reps', key);
    var place = [loc.city, loc.state].filter(Boolean).join(', ');
    var head = doc.createElement('div');
    head.className = 'pdx-co-zip-head';
    head.textContent = 'ZIP ' + loc.zip + (place ? ' · ' + place : '') + (loc.congressionalDistrict ? ' · ' + loc.congressionalDistrict : '');
    box.appendChild(head);
    reps.forEach(function (r) {
      if (!r || !r.name) return;
      var a = doc.createElement('a');
      a.className = 'pdx-co-zip-rep';
      a.href = r.id ? '/p/' + encodeURIComponent(r.id) : '#';
      a.textContent = r.name + ' — ' + (r.seat || 'Representative');
      box.appendChild(a);
    });
    ui.log.appendChild(box);
    scrollLogToBottom();
  }

  function renderParked(list) {
    if (!ui || !ui.chips) return;
    if (!Array.isArray(list) || !list.length) {
      if (!controller) { ui.chips.hidden = true; }
      list = controller ? controller.getState().parkedTopics : [];
    }
    if (!list || !list.length) { ui.chips.hidden = true; ui.chips.innerHTML = ''; return; }
    var sorted = list.slice().sort(function (a, b) { return canonicalRank(a.topic_key) - canonicalRank(b.topic_key); });
    var ic = root.PDXIssueColors;
    ui.chips.innerHTML = sorted.map(function (p) {
      var skin = ic && typeof ic.skin === 'function' ? ic.skin(p.topic_key) : { attr: '' };
      return '<button type="button" class="pdx-co-chip" data-co-topic="' + escHtml(p.topic_key) + '"' + (skin.attr || '') + '>' + escHtml(topicLabel(p.topic_key)) + '</button>';
    }).join('');
    ui.chips.hidden = false;
  }

  /* ── Glide & dock + living North needle geometry ─────────────────────── */
  var dockTarget = null;
  var dockScrollY = 0;

  /** Angle (deg, clockwise from true North/up) from the orb center to a target center. */
  function aimAngle(orbCenter, targetCenter) {
    var dx = targetCenter.x - orbCenter.x;
    var dy = targetCenter.y - orbCenter.y;
    if (!dx && !dy) return 0;
    var deg = Math.atan2(dx, -dy) * 180 / Math.PI;
    return Math.round(deg * 10) / 10;
  }

  /**
   * Dock position for an orb of size beside a target rect, preferring the
   * target's right side, then left, then below, then above — always clamped
   * inside the viewport with a margin so it never clips on mobile or desktop.
   */
  function dockPosition(targetRect, orbSize, vw, vh, gap, margin) {
    gap = gap == null ? 14 : gap;
    margin = margin == null ? 8 : margin;
    var t = targetRect;
    var cy = t.top + t.height / 2 - orbSize / 2;
    var cx = t.left + t.width / 2 - orbSize / 2;
    var candidates = [
      { left: t.right + gap, top: cy, side: 'right' },
      { left: t.left - gap - orbSize, top: cy, side: 'left' },
      { left: cx, top: t.bottom + gap, side: 'below' },
      { left: cx, top: t.top - gap - orbSize, side: 'above' }
    ];
    var pick = null;
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      if (c.left >= margin && c.top >= margin && c.left + orbSize <= vw - margin && c.top + orbSize <= vh - margin) { pick = c; break; }
    }
    if (!pick) pick = candidates[2].top + orbSize <= vh - margin ? candidates[2] : candidates[3];
    return {
      left: Math.round(Math.max(margin, Math.min(vw - orbSize - margin, pick.left))),
      top: Math.round(Math.max(margin, Math.min(vh - orbSize - margin, pick.top))),
      side: pick.side
    };
  }

  function setNeedle(deg) {
    if (ui && ui.rose) ui.rose.style.setProperty('--pdx-co-rot', (deg || 0) + 'deg');
  }

  function aimNeedleAt(el) {
    if (!ui || !el) return;
    var o = ui.orb.getBoundingClientRect();
    var t = el.getBoundingClientRect();
    setNeedle(aimAngle(
      { x: o.left + o.width / 2, y: o.top + o.height / 2 },
      { x: t.left + t.width / 2, y: t.top + t.height / 2 }
    ));
  }

  function dockBeside(el) {
    if (!ui || !el || introActive) return;
    if (prefersReducedMotion()) {
      // Reduced motion: stay in the corner, just aim the needle.
      dockTarget = el;
      aimNeedleAt(el);
      return;
    }
    var size = ui.orb.getBoundingClientRect().width || 64;
    var home = ui.orb.getBoundingClientRect();
    var pos = dockPosition(el.getBoundingClientRect(), size, root.innerWidth, root.innerHeight);
    if (ui.root.getAttribute('data-docked') !== 'true') {
      ui.orbWrap.style.left = home.left + 'px';
      ui.orbWrap.style.top = home.top + 'px';
    }
    ui.root.setAttribute('data-docked', 'true');
    dockTarget = el;
    dockScrollY = root.pageYOffset || 0;
    requestAnimationFrame(function () {
      if (!dockTarget) return;
      ui.orbWrap.style.left = pos.left + 'px';
      ui.orbWrap.style.top = pos.top + 'px';
      setTimeout(function () { if (dockTarget) aimNeedleAt(dockTarget); }, 60);
      setTimeout(function () { if (dockTarget) aimNeedleAt(dockTarget); }, 760);
    });
  }

  function undock() {
    dockTarget = null;
    if (!ui) return;
    setNeedle(0);
    if (ui.root.getAttribute('data-docked') === 'true') {
      ui.root.removeAttribute('data-docked');
      ui.orbWrap.style.left = '';
      ui.orbWrap.style.top = '';
    }
  }

  /* ── Page-guide actions: smooth scroll + golden highlight + pill ──────── */
  var SECTION_HINTS = {
    record: ['#hero-showcase', '#say-vs-do', '[data-pdxwa]'],
    bill: ['#bills', '#bill-detail', 'main h1'],
    topic: ['#issues', '#say-vs-do']
  };

  function inViewport(el) {
    var r = el.getBoundingClientRect();
    var vh = root.innerHeight || 768, vw = root.innerWidth || 1024;
    return r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
  }

  function visible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    try { var cs = root.getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden') return false; } catch (e) {}
    return true;
  }

  function cssEscape(v) {
    if (root.CSS && typeof root.CSS.escape === 'function') return root.CSS.escape(v);
    return String(v).replace(/["\\]/g, '\\$&');
  }

  function findTopicElement(topicKey, cardId) {
    var sels = [];
    if (cardId) sels.push('#' + cssEscape(cardId), '[data-card-id="' + cssEscape(cardId) + '"]');
    if (topicKey) {
      var k = cssEscape(topicKey);
      sels.push('[data-issuekey="' + k + '"]', '[data-issuekeys~="' + k + '"]', '[data-issue-key="' + k + '"]',
        '[data-topic-key="' + k + '"]', '[data-topic="' + k + '"]', '[id="card-' + k + '"]', '[id="topic-' + k + '"]', '[id="issue-' + k + '"]');
    }
    for (var i = 0; i < sels.length; i++) {
      var found;
      try { found = doc.querySelectorAll(sels[i]); } catch (e) { continue; }
      for (var j = 0; j < found.length; j++) {
        if (visible(found[j]) && !ui.root.contains(found[j])) return found[j];
      }
    }
    return null;
  }

  function findHint(kind) {
    var list = SECTION_HINTS[kind] || [];
    for (var i = 0; i < list.length; i++) {
      var el = null;
      try { el = doc.querySelector(list[i]); } catch (e) {}
      if (el && visible(el)) return el;
    }
    return null;
  }

  function describeTarget(el, topicKey) {
    if (!el) return 'Page';
    if (el.id === 'hero-showcase' || (el.closest && el.closest('#hero-showcase'))) return 'Record Card';
    if (topicKey) return topicLabel(topicKey);
    if (el.matches && el.matches('[data-pid]')) return 'Record Card';
    return 'Section';
  }

  function placePill() {
    if (!pillEl || !pillTarget) return;
    var r = pillTarget.getBoundingClientRect();
    var top = r.top + (root.pageYOffset || doc.documentElement.scrollTop || 0) - 8;
    var left = r.left + (root.pageXOffset || doc.documentElement.scrollLeft || 0) + Math.min(r.width / 2, 180);
    pillEl.style.top = Math.max(4, top) + 'px';
    pillEl.style.left = left + 'px';
  }

  function clearHighlight() {
    undock();
    if (highlightEl) { highlightEl.classList.remove('pdx-co-highlight'); highlightEl = null; }
    if (pillEl && pillEl.parentNode) pillEl.parentNode.removeChild(pillEl);
    pillEl = null;
    pillTarget = null;
  }

  function highlightTarget(el, label) {
    if (!el) return false;
    clearHighlight();
    highlightEl = el;
    el.classList.add('pdx-co-highlight');
    try { el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) {} }
    pillEl = doc.createElement('div');
    pillEl.className = 'pdx-co-pill';
    pillEl.setAttribute('role', 'status');
    pillEl.textContent = 'Showing: ' + label;
    doc.body.appendChild(pillEl);
    pillTarget = el;
    placePill();
    setTimeout(function () { if (highlightEl === el) dockBeside(el); }, prefersReducedMotion() ? 0 : 500);
    setTimeout(placePill, 450);
    setTimeout(placePill, 1000);
    return true;
  }

  function guideTo(topicKey, cardId, kindIfMissing) {
    if (!readSettings().screenGuide) return false;
    var el = findTopicElement(topicKey, cardId);
    var label;
    if (el) {
      label = describeTarget(el, topicKey);
    } else {
      el = findHint(kindIfMissing || 'record');
      label = el ? (el.id === 'hero-showcase' ? 'Record Card' : (topicKey ? topicLabel(topicKey) : 'Section')) : '';
    }
    if (!el) return false;
    return highlightTarget(el, label);
  }

  function handleScreenAction(act) {
    if (!act || !act.type) return;
    switch (act.type) {
      case 'highlight_card':
        guideTo(act.topic_key, act.card_id, 'record');
        break;
      case 'open_topic':
      case 'show_evidence':
        guideTo(act.topic_key, null, 'topic');
        break;
      case 'open_confirm_card':
        appendMessage('system', 'Ready to draft your stance? Nothing is saved until you confirm on the Compass page.');
        if (ui && ui.budget) {
          ui.budget.hidden = false;
          ui.budget.innerHTML = '<a class="pdx-co-settings-link" href="/compass.html">Review &amp; confirm on the Compass page &rarr;</a>';
        }
        break;
      case 'clear_highlight':
      case 'revert_screen':
        clearHighlight();
        break;
      default:
        break;
    }
  }

  /* ── First-visit Truth-bloom intro ────────────────────────────────────── */
  function findTruthElement() {
    var candidates = [];
    var sel = '.hero-brand-logo, .hero-brand, .pdx-truth-fade, [data-pdx-truth]';
    try { candidates = Array.prototype.slice.call(doc.querySelectorAll(sel)); } catch (e) {}
    for (var i = 0; i < candidates.length; i++) {
      if (visible(candidates[i]) && inViewport(candidates[i])) return { el: candidates[i], fallback: false };
    }
    // Any visible short text node mentioning "Truth" (e.g. "Bound by Truth").
    try {
      var walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, null);
      var n;
      while ((n = walker.nextNode())) {
        var t = String(n.nodeValue || '');
        if (!/\btruth\b/i.test(t) || t.length > 80) continue;
        var p = n.parentElement;
        if (!p || /^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/.test(p.tagName)) continue;
        if (ui && ui.root.contains(p)) continue;
        if (visible(p) && inViewport(p)) return { el: p, fallback: false };
      }
    } catch (e) {}
    return { el: null, fallback: true };
  }

  function cleanupIntroVisuals() {
    if (bloomEl && bloomEl.parentNode) bloomEl.parentNode.removeChild(bloomEl);
    bloomEl = null;
    if (truthSourceEl) { truthSourceEl.classList.remove('pdx-co-truth-source'); truthSourceEl = null; }
    if (ui) {
      ui.root.removeAttribute('data-intro');
      ui.orbWrap.style.left = '';
      ui.orbWrap.style.top = '';
      if (ui.rose) ui.rose.style.removeProperty('--pdx-co-rot');
    }
  }

  function cancelIntro(keepWelcomed) {
    if (!introActive) return;
    introActive = false;
    clearIntroTimers();
    cleanupIntroVisuals();
    if (ui) {
      ui.welcome.hidden = true;
      ui.root.setAttribute('data-mode', 'idle');
      ui.orb.setAttribute('aria-expanded', 'false');
    }
    if (keepWelcomed !== false) markWelcomed(true);
  }

  function playIntro() {
    if (!ui) return;
    markWelcomed(true);
    if (prefersReducedMotion()) {
      showWelcome({ withIntro: true });
      offerHandoff();
      return;
    }
    introActive = true;
    ui.root.setAttribute('data-mode', 'intro');
    var truth = findTruthElement();
    var vw = root.innerWidth || 1024;
    var vh = root.innerHeight || 768;
    var cx, cy, size;
    bloomEl = doc.createElement('div');
    bloomEl.className = 'pdx-co-truth-bloom';
    bloomEl.setAttribute('aria-hidden', 'true');
    bloomEl.setAttribute('data-truth-source', truth.fallback ? 'fallback' : 'page');
    bloomEl.textContent = 'TRUTH';
    if (truth.fallback) {
      bloomEl.classList.add('is-fallback');
      cx = vw / 2; cy = vh * 0.38;
    } else {
      var r = truth.el.getBoundingClientRect();
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
      truthSourceEl = truth.el;
      truthSourceEl.classList.add('pdx-co-truth-source');
      bloomEl.style.fontSize = Math.max(28, Math.min(74, r.height * 0.9)) + 'px';
    }
    bloomEl.style.left = cx + 'px';
    bloomEl.style.top = cy + 'px';
    doc.body.appendChild(bloomEl);

    // Step 1 (0–0.8 s): Truth blooms from small to bold gold.
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (bloomEl) bloomEl.classList.add('is-bloom'); }); });

    // Step 2 (0.8–1.6 s): orb glides so its North point aims at Truth.
    later(function () {
      if (!introActive) return;
      var orbRect = ui.orb.getBoundingClientRect();
      size = orbRect.width || 64;
      var startLeft = orbRect.left, startTop = orbRect.top;
      var dist = size * 1.9;
      var tx = cx, ty = cy + dist;
      if (ty + size > vh - 8) { ty = cy - dist - size; }
      tx = Math.max(8, Math.min(vw - size - 8, tx - size / 2));
      ty = Math.max(8, Math.min(vh - size - 8, ty));
      ui.root.setAttribute('data-intro', 'glide');
      ui.orbWrap.style.left = startLeft + 'px';
      ui.orbWrap.style.top = startTop + 'px';
      // Aim: rotate rose so North (up) points toward Truth.
      var ox = tx + size / 2, oy = ty + size / 2;
      var angle = aimAngle({ x: ox, y: oy }, { x: cx, y: cy });
      requestAnimationFrame(function () {
        if (!introActive) return;
        ui.orbWrap.style.left = tx + 'px';
        ui.orbWrap.style.top = ty + 'px';
        if (ui.rose) ui.rose.style.setProperty('--pdx-co-rot', angle.toFixed(1) + 'deg');
      });
    }, 800);

    // Step 3 (1.6–2.5 s): warm self-introduction → open question + buttons.
    later(function () {
      if (!introActive) return;
      introActive = false;
      if (bloomEl) bloomEl.classList.add('is-out');
      var b = bloomEl, src = truthSourceEl;
      setTimeout(function () {
        if (b && b.parentNode) b.parentNode.removeChild(b);
        if (src) src.classList.remove('pdx-co-truth-source');
      }, 460);
      bloomEl = null;
      truthSourceEl = null;
      ui.root.removeAttribute('data-intro');
      ui.orbWrap.style.transition = 'none';
      ui.orbWrap.style.left = '';
      ui.orbWrap.style.top = '';
      if (ui.rose) ui.rose.style.setProperty('--pdx-co-rot', '0deg');
      setTimeout(function () { if (ui) ui.orbWrap.style.transition = ''; }, 50);
      ui.welcome.hidden = false;
      ui.intro.hidden = false;
      ui.hello.hidden = true;
      ui.root.setAttribute('data-mode', 'welcome');
      ui.orb.setAttribute('aria-expanded', 'true');
      syncDrawerToViewport();
      offerHandoff();
    }, 1700);
  }

  /* ── Coordination with the site's existing Welcome screen ───────────────
     Homepage welcome modal: #pdx-welcome-overlay (politidex_tour_seen).
     First-visit welcome popup: #pdx-first-visit-coach (pdx_coach_seen,
     sessionStorage pdx_coach_visit; fires "pdx:coach-dismissed" on close).
     New visitor whose welcome is open or still due → Compass waits quietly,
     then starts its Truth intro ~400 ms after the welcome is dismissed.
     Returning visitor whose welcome is done / not due → Truth intro once,
     ~600 ms after load. Afterwards Compass stays quiet in the corner. */
  var COACH_KEY = 'pdx_coach_seen';
  var COACH_SESSION_KEY = 'pdx_coach_visit';
  var AFTER_WELCOME_MS = 400;
  var RETURNING_MS = 600;

  function isShown(el) {
    if (!el) return false;
    if (el.hidden) return false;
    try {
      var cs = root.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
    } catch (e) {}
    return true;
  }

  function welcomeOpen() {
    return isShown(doc.getElementById('pdx-welcome-overlay')) || isShown(doc.getElementById('pdx-first-visit-coach'));
  }

  function coachPending() {
    if (!doc.querySelector('script[src="/first-visit-coach.js"]')) return false;
    try {
      if (ss() && ss().getItem(COACH_SESSION_KEY)) return false;
      var raw = ls() && ls().getItem(COACH_KEY);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object' && o.v === 3) {
          if (o.never || (parseInt(o.shows, 10) || 0) >= 5) return false;
        }
      }
      var A = root.PDXAuth;
      if (A && A.state === 'in') return false;
    } catch (e) {}
    return true;
  }

  function introEligible() {
    var s = readSettings();
    return !!(ui && s.floating && s.welcome && s.defaultMode !== 'quiet' && !welcomed() &&
      ui.root.getAttribute('data-mode') === 'idle' && !introActive);
  }

  function startIntroIfIdle() {
    if (!introEligible()) return;
    if (welcomeOpen()) { waitForWelcomeDismissal(); return; }
    playIntro();
  }

  var welcomeWatching = false;
  function waitForWelcomeDismissal() {
    if (welcomeWatching) return;
    welcomeWatching = true;
    var sawOpen = welcomeOpen();
    var done = false;
    var mo = null;
    function finish() {
      if (done) return;
      done = true;
      welcomeWatching = false;
      if (mo) { try { mo.disconnect(); } catch (e) {} }
      doc.removeEventListener('pdx:coach-dismissed', onDismiss);
      clearInterval(poll);
      later(startIntroIfIdle, AFTER_WELCOME_MS);
    }
    function onDismiss() { sawOpen = true; setTimeout(finish, 0); }
    function check() {
      if (done) return;
      var open = welcomeOpen();
      if (open) { sawOpen = true; return; }
      if (sawOpen) { finish(); return; }
      // Welcome never came (e.g. the visitor signed in): stop waiting once it is no longer due.
      if (!coachPending() && waited > 12000) finish();
    }
    var waited = 0;
    var poll = setInterval(function () { waited += 500; check(); }, 500);
    doc.addEventListener('pdx:coach-dismissed', onDismiss);
    try {
      mo = new MutationObserver(check);
      mo.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden', 'class'] });
    } catch (e) {}
  }

  function holdWelcome() {
    try { doc.documentElement.setAttribute('data-pdx-compass-hold-welcome', 'true'); } catch (e) {}
  }
  function releaseWelcomeHold() {
    try { doc.documentElement.removeAttribute('data-pdx-compass-hold-welcome'); } catch (e) {}
  }
  function openWelcome() {
    releaseWelcomeHold();
    handoffPending = false;
    if (handoffTimer) { clearTimeout(handoffTimer); handoffTimer = null; }
    if (ui && ui.handoff) ui.handoff.hidden = true;
    try {
      var coach = root.PDXCoach;
      if (coach && typeof coach._open === 'function' && !doc.getElementById('pdx-first-visit-coach')) coach._open('');
    } catch (e) {}
  }
  function offerHandoff() {
    if (!handoffPending || !ui) return;
    if (ui.handoff) ui.handoff.hidden = false;
    // Hand off automatically after a short beat unless the visitor starts talking/typing.
    handoffTimer = setTimeout(function () {
      handoffTimer = null;
      if (handoffPending && ui && ui.root.getAttribute('data-mode') === 'welcome') openWelcome();
    }, 6000);
  }

  var wovenWelcomes = false;
  function setOverWelcome(on) {
    if (!ui) return;
    ui.root.classList.toggle('pdx-co-over-welcome', !!on);
  }
  function weaveIntoWelcome() {
    if (wovenWelcomes) return;
    var started = false;
    function onWelcomeShown() {
      if (started) return;
      started = true;
      wovenWelcomes = true;
      setOverWelcome(true);
      // Speak / greet right as Welcome appears, before the visitor reads the options.
      playWelcomeVoiceIntro();
      watchWelcomeClose();
    }
    if (welcomeOpen()) { onWelcomeShown(); return; }
    var poll = setInterval(function () {
      if (welcomeOpen()) { clearInterval(poll); onWelcomeShown(); }
      else if (!coachPending() && !welcomeOpen()) { clearInterval(poll); later(startIntroIfIdle, RETURNING_MS); }
    }, 250);
    setTimeout(function () { clearInterval(poll); }, 30000);
  }
  function watchWelcomeClose() {
    function done() {
      if (welcomeOpen()) return;
      setOverWelcome(false);
      doc.removeEventListener('pdx:coach-dismissed', done);
    }
    doc.addEventListener('pdx:coach-dismissed', done);
    var poll = setInterval(function () { if (!welcomeOpen()) { clearInterval(poll); done(); } }, 500);
  }

  /* ── Spoken Welcome intro (default British Concierge voice) ─────────── */
  var WELCOME_SPEECH = "Welcome to PolitiDex. I'm Compass, your guide here. From this Welcome screen you can head in four directions: Join the people, Ballot and location, Explore the record, or District Voice. I'm here to help you find your way around. What brought you to PolitiDex today, and which direction would you like to explore first?";
  var welcomeSpeechState = 'idle'; // idle | speaking | waiting | done
  var gestureArmed = false;
  function voiceAllowed() {
    var s = readSettings();
    return !!s.voiceAutoSpeak && s.voicePreset !== 'text_only';
  }
  function showHearCue(on) {
    if (!ui) return;
    var cue = ui.root.querySelector('.pdx-co-hear');
    if (!cue && on) {
      cue = doc.createElement('button');
      cue.type = 'button';
      cue.className = 'pdx-co-hear';
      cue.setAttribute('aria-label', 'Tap to hear Compass');
      cue.innerHTML = '<span aria-hidden="true">&#128266;</span> Tap to hear Compass';
      cue.addEventListener('click', function (ev) { ev.stopPropagation(); speakWelcomeIntro(true); });
      ui.orbWrap.appendChild(cue);
    }
    if (cue) cue.hidden = !on;
  }
  function armGestureUnlock() {
    if (gestureArmed) return;
    gestureArmed = true;
    var handler = function (ev) {
      if (welcomeSpeechState !== 'waiting') { cleanup(); return; }
      if (ev && ev.target && ev.target.closest && ev.target.closest('.pdx-co-hear')) { cleanup(); return; }
      cleanup();
      speakWelcomeIntro(true);
    };
    function cleanup() {
      gestureArmed = false;
      doc.removeEventListener('pointerdown', handler, true);
      doc.removeEventListener('keydown', handler, true);
      doc.removeEventListener('touchend', handler, true);
    }
    doc.addEventListener('pointerdown', handler, true);
    doc.addEventListener('keydown', handler, true);
    doc.addEventListener('touchend', handler, true);
  }
  function speakWelcomeIntro(fromGesture) {
    if (welcomeSpeechState === 'speaking' || welcomeSpeechState === 'done') return;
    if (!voiceAllowed()) { welcomeSpeechState = 'done'; showHearCue(false); return; }
    if (!root.speechSynthesis || typeof root.SpeechSynthesisUtterance !== 'function') { welcomeSpeechState = 'done'; return; }
    var s = readSettings();
    var started = false;
    try {
      var u = new root.SpeechSynthesisUtterance(WELCOME_SPEECH);
      var v = pickVoice(s.voicePreset || 'british_concierge');
      if (v) { u.voice = v; if (v.lang) u.lang = v.lang; }
      else u.lang = (VOICE_PRESETS[s.voicePreset] || VOICE_PRESETS.british_concierge).lang || 'en-GB';
      u.pitch = (VOICE_PRESETS[s.voicePreset] || VOICE_PRESETS.british_concierge).pitch || 0.9;
      u.rate = SPEED_RATES[s.voiceSpeed] || 1;
      u.onstart = function () { started = true; welcomeSpeechState = 'speaking'; showHearCue(false); setState('speaking'); };
      u.onend = function () { welcomeSpeechState = 'done'; if (state === 'speaking') setState('idle'); };
      u.onerror = function () {
        if (welcomeSpeechState === 'speaking') welcomeSpeechState = 'done';
        if (state === 'speaking') setState('idle');
      };
      welcomeSpeechState = 'speaking';
      root.speechSynthesis.speak(u);
    } catch (e) { welcomeSpeechState = 'idle'; return; }
    if (fromGesture) return;
    setTimeout(function () {
      if (started || welcomeSpeechState === 'done') return;
      // Autoplay blocked (mobile before a gesture): offer a tap cue and speak on first tap.
      welcomeSpeechState = 'waiting';
      try { root.speechSynthesis.cancel(); } catch (e) {}
      showHearCue(true);
      armGestureUnlock();
    }, 900);
  }
  function playWelcomeVoiceIntro() {
    if (!ui) return;
    markWelcomed(true);
    // Keep the orb visible above the Welcome backdrop.
    ui.root.setAttribute('data-mode', ui.root.getAttribute('data-mode') === 'chat' ? 'chat' : 'idle');
    speakWelcomeIntro(false);
  }

  function maybeFirstVisit() {
    var s = readSettings();
    var replay = takeReplay();
    try {
      if (root.location && /[?&]compassIntro=replay\b/.test(root.location.search || '')) replay = true;
    } catch (e) {}
    if (replay) {
      if (welcomeOpen()) { markWelcomed(false); waitForWelcomeDismissal(); }
      else later(function () { playIntro(); }, 300);
      return;
    }
    if (!s.welcome || s.defaultMode === 'quiet' || !s.floating) { releaseWelcomeHold(); return; }
    if (welcomed()) { releaseWelcomeHold(); return; }
    if (welcomeOpen() || coachPending()) {
      // Brand-new visitor: let the Welcome screen open on its own schedule and
      // weave Compass into it as soon as it appears. Compass stays reachable
      // while Welcome is open.
      releaseWelcomeHold();
      weaveIntoWelcome();
      return;
    }
    releaseWelcomeHold();
    later(startIntroIfIdle, RETURNING_MS);
  }

  /* ── Events ──────────────────────────────────────────────────────────── */
  function autoGrowInput() {
    if (!ui || !ui.input) return;
    var el = ui.input;
    el.style.height = 'auto';
    var cs = root.getComputedStyle(el);
    var lh = parseFloat(cs.lineHeight) || 22;
    var pad = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) + 2;
    var max = lh * 5 + pad;
    var min = Math.max(72, lh * 3 + pad);
    var h = Math.max(min, Math.min(max, el.scrollHeight));
    el.style.height = h + 'px';
    el.style.overflowY = el.scrollHeight > max ? 'auto' : 'hidden';
  }

  /* ── Mobile keyboard: keep the open drawer flush above the keyboard ───── */
  function isMobileLayout() {
    try { return (root.innerWidth || 1024) <= 640 || (root.matchMedia && root.matchMedia('(pointer: coarse)').matches && (root.innerWidth || 1024) <= 900); } catch (e) { return false; }
  }
  function scrollLogToBottom() {
    if (!ui || !ui.log) return;
    var go = function () { if (ui && ui.log) ui.log.scrollTop = ui.log.scrollHeight; };
    go();
    if (root.requestAnimationFrame) root.requestAnimationFrame(go);
    setTimeout(go, 180);
  }

  /* Height of fixed bottom chrome overlapping the bottom edge (e.g. the
     "Collaborate / Log in" bar on Deploy Previews, app bottom bars). */
  function bottomChromeHeight() {
    var h = 0;
    try {
      var vh = root.innerHeight || 0;
      var nodes = doc.body ? doc.body.children : [];
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (!n || n.id === ROOT_ID || n.id === 'pdx-first-visit-coach') continue;
        var cs = root.getComputedStyle(n);
        var r = n.getBoundingClientRect();
        var fixed = cs.position === 'fixed' || cs.position === 'sticky';
        if (!fixed && n.firstElementChild) {
          var c0 = n.firstElementChild;
          var cs0 = root.getComputedStyle(c0);
          if (cs0.position === 'fixed') { fixed = true; r = c0.getBoundingClientRect(); cs = cs0; }
        }
        if (!fixed || cs.display === 'none' || cs.visibility === 'hidden') continue;
        if (r.height < 20 || r.height > vh * 0.3 || r.width < (root.innerWidth || 0) * 0.5) continue;
        if (r.bottom >= vh - 24 && r.top > vh * 0.6) h = Math.max(h, Math.ceil(vh - r.top));
      }
    } catch (e) {}
    return h;
  }

  function syncDrawerToViewport() {
    if (!ui) return;
    var open = !ui.chat.hidden || !ui.welcome.hidden;
    ui.root.classList.toggle('pdx-co-drawer-open', !ui.chat.hidden);
    var vv = root.visualViewport;
    if (!open || !vv || !isMobileLayout()) {
      ui.root.classList.remove('pdx-co-vv');
      ui.root.style.removeProperty('--pdx-co-vv-bottom');
      ui.root.style.removeProperty('--pdx-co-vv-max');
      ui.root.style.removeProperty('--pdx-co-vv-top');
      return;
    }
    var layoutH = root.innerHeight || doc.documentElement.clientHeight;
    var gap = Math.max(0, layoutH - (vv.height + vv.offsetTop));
    var keyboardOpen = gap > 80;
    var chrome = keyboardOpen ? 0 : bottomChromeHeight();
    ui.root.classList.add('pdx-co-vv');
    ui.root.style.setProperty('--pdx-co-vv-bottom', Math.round(gap + chrome + 8) + 'px');
    ui.root.style.setProperty('--pdx-co-vv-max', Math.round(vv.height - chrome - 16) + 'px');
    if (!ui.chat.hidden) scrollLogToBottom();
  }
  function wireViewport() {
    var vv = root.visualViewport;
    if (!vv) return;
    vv.addEventListener('resize', syncDrawerToViewport);
    vv.addEventListener('scroll', syncDrawerToViewport);
    root.addEventListener('resize', syncDrawerToViewport);
  }

  function wireOverlayEvents() {
    ui.root.addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('[data-co], .pdx-co-orb, [data-co-topic]');
      if (!b) return;
      if (b.classList.contains('pdx-co-orb')) {
        if (introActive) { cancelIntro(true); return; }
        var mode = ui.root.getAttribute('data-mode');
        if (mode === 'chat' || mode === 'welcome') sitBack();
        else showChat({ focus: false });
        return;
      }
      var topic = b.getAttribute('data-co-topic');
      if (topic) {
        if (controller) controller.selectParkedTopic(topic);
        guideTo(topic, null, 'topic');
        renderParked(controller ? controller.getState().parkedTopics : []);
        return;
      }
      var act = b.getAttribute('data-co');
      if (act === 'handoff') openWelcome();
      else if (act === 'talk') showChat({ mic: true });
      else if (act === 'type') showChat({ focus: true });
      else if (act === 'browse' && handoffPending && ui.root.getAttribute('data-mode') === 'welcome') openWelcome();
      else if (act === 'browse' || act === 'quiet') sitBack();
      else if (act === 'mic') toggleMic();
    });

    ui.form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      sendText(ui.input.value);
    });
    ui.input.addEventListener('input', autoGrowInput);
    ui.input.addEventListener('focus', function () {
      scrollLogToBottom();
      setTimeout(syncDrawerToViewport, 250);
    });
    ui.input.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); sendText(ui.input.value); }
    });

    doc.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      if (introActive) { cancelIntro(true); return; }
      if (ui && (!ui.chat.hidden || !ui.welcome.hidden)) {
        if (controller && state !== 'idle') { try { controller.stopAndRevert(); } catch (e) {} }
        sitBack();
      }
    });

    // Clicking away during the intro never blocks: the intro simply settles.
    doc.addEventListener('pointerdown', function (ev) {
      if (!introActive) return;
      if (ui.root.contains(ev.target)) return;
      cancelIntro(true);
    }, true);

    root.addEventListener('scroll', function () {
      if (pillEl) placePill();
      if (dockTarget && Math.abs((root.pageYOffset || 0) - dockScrollY) > 160) { undock(); }
      else if (dockTarget) { aimNeedleAt(dockTarget); }
    }, { passive: true });
    root.addEventListener('resize', function () { avoidCollisions(); if (pillEl) placePill(); if (dockTarget) undock(); });

    root.addEventListener(SETTINGS_EVENT, function () { applyFloatingSetting(); });
    root.addEventListener('storage', function (ev) { if (!ev || ev.key === SETTINGS_KEY || ev.key === null) applyFloatingSetting(); });
  }

  function applyAppearanceSettings() {
    var s = readSettings();
    var targets = [ui && ui.root, doc.getElementById('settings')];
    targets.forEach(function (el) {
      if (!el) return;
      el.classList.toggle('pdx-co-large-text', !!s.largeText);
      el.classList.toggle('pdx-co-reduced-motion', !!s.reducedMotion);
    });
    if (doc.documentElement) doc.documentElement.classList.toggle('pdx-co-reduced-motion', !!s.reducedMotion);
  }

  function applyFloatingSetting() {
    if (!ui) return;
    applyAppearanceSettings();
    var s = readSettings();
    ui.root.hidden = !s.floating;
    if (!s.floating) { cancelIntro(true); stopMic(true); stopSpeaking(); }
  }

  function mountOverlay() {
    if (pageKind() !== 'public') return null;
    if (!doc.body) return null;
    if (!buildOverlay()) return doc.getElementById(ROOT_ID);
    applyFloatingSetting();
    setState('idle');
    maybeFirstVisit();
    return ui.root;
  }

  function boot() {
    var kind = pageKind();
    if (kind === 'compass') { mountSettingsPanel(); return; }
    if (kind === 'admin') return;
    mountOverlay();
  }

  root.PDXCompassOverlay = {
    SETTINGS_KEY: SETTINGS_KEY,
    WELCOMED_KEY: WELCOMED_KEY,
    welcomeOpen: welcomeOpen,
    openWelcome: openWelcome,
    coachPending: coachPending,
    REPLAY_KEY: REPLAY_KEY,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    HELLO: HELLO,
    INTRO: INTRO,
    QUESTION: QUESTION,
    INTRO_TOTAL_MS: INTRO_TOTAL_MS,
    ROSE_SVG: ROSE_SVG,
    CHAT_KEY: CHAT_KEY,
    VOICE_PRESETS: VOICE_PRESETS,
    SPEED_RATES: SPEED_RATES,
    pickVoice: pickVoice,
    aimAngle: aimAngle,
    dockPosition: dockPosition,
    undock: undock,
    readSettings: readSettings,
    writeSettings: writeSettings,
    pageKind: pageKind,
    mount: mountOverlay,
    replayIntro: function () { markWelcomed(false); if (ui) playIntro(); },
    guideTo: guideTo,
    clearHighlight: clearHighlight,
    setState: setState,
    getState: function () { return state; }
  };

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
