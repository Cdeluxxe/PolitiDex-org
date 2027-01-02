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

  // Visit kind, same keys and rule as first-visit-coach.js: decided once per
  // browser session, then the last-visit stamp moves to now. 'first' = never
  // been here, 'lapsed' = back after WELCOME_LAPSE_DAYS or more away.
  var VISIT_KIND = '';
  try {
    var vk = root.sessionStorage.getItem('pdx_visit_kind') || '';
    if (vk === 'first' || vk === 'lapsed' || vk === 'returning') VISIT_KIND = vk;
    else {
      var nowMs = Date.now();
      var prevMs = parseInt(root.localStorage.getItem('pdx_last_visit_at') || '0', 10) || 0;
      var cRaw = root.localStorage.getItem('pdx_coach_seen');
      var cObj = cRaw ? JSON.parse(cRaw) : null;
      var beenHere = !!prevMs || !!(cObj && typeof cObj === 'object' && ((parseInt(cObj.shows, 10) || 0) > 0 || cObj.never || cObj.v !== 3));
      if (!beenHere) VISIT_KIND = 'first';
      else if (prevMs && nowMs - prevMs >= 30 * 86400000) VISIT_KIND = 'lapsed';
      else VISIT_KIND = 'returning';
      root.sessionStorage.setItem('pdx_visit_kind', VISIT_KIND);
      if (VISIT_KIND === 'lapsed') root.sessionStorage.setItem('pdx_welcome_lapse', '1');
      root.localStorage.setItem('pdx_last_visit_at', String(nowMs));
    }
  } catch (e) { VISIT_KIND = VISIT_KIND || 'returning'; }

  // First visit (or a lapsed return) on a page that shows the "Welcome to
  // PolitiDex" popup: hold that popup from the very first moment so the
  // Compass card can show first, alone. Released when the card hands off.
  try {
    var earlyPath = String((root.location && root.location.pathname) || '/').toLowerCase();
    var earlyFile = earlyPath.replace(/\/+$/, '').split('/').pop() || '';
    var earlyPublic = !(earlyFile === 'compass' || earlyFile === 'compass.html' || /^admin/.test(earlyFile) || earlyFile === 'crawler.html');
    if (earlyPublic && doc.querySelector('script[src="/first-visit-coach.js"]')) {
      var setRaw = root.localStorage.getItem('pdx_compass_overlay_settings_v1');
      var setObj = setRaw ? JSON.parse(setRaw) : {};
      var compassOn = setObj.floating !== false && setObj.welcome !== false && setObj.defaultMode !== 'quiet';
      var coachRaw = root.localStorage.getItem('pdx_coach_seen');
      var coachObj = coachRaw ? JSON.parse(coachRaw) : null;
      var coachNever = !!(coachObj && typeof coachObj === 'object' && coachObj.never);
      var coachShown = !!(coachObj && typeof coachObj === 'object' && (coachObj.v !== 3 || (parseInt(coachObj.shows, 10) || 0) > 0));
      var lapseOwed = false;
      try { lapseOwed = root.sessionStorage.getItem('pdx_welcome_lapse') === '1'; } catch (e2) {}
      var visitShown = !!root.sessionStorage.getItem('pdx_coach_visit');
      var welcomeDue = !coachNever && !visitShown && (!coachShown || lapseOwed);
      if (compassOn && welcomeDue) doc.documentElement.setAttribute('data-pdx-compass-hold-welcome', 'true');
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
      // Male voices only: natural US male voices first, male en-GB Daniel as a fallback. Never a female voice.
      names: ['Microsoft Andrew', 'Andrew', 'Microsoft Guy', 'Guy', 'Christopher', 'Matthew', 'Alex', 'Aaron', 'Fred', 'Google US English Male', 'Daniel', 'Google UK English Male', 'Arthur', 'Oliver', 'George'],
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
    reducedMotion: false,
    roamingMode: 'roam'          // 'roam' (active roaming) | 'dock' (minimized fixed side-dock)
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
          if (p.roamingMode === 'dock' || p.roamingMode === 'roam') out.roamingMode = p.roamingMode;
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
    if (next.roamingMode !== 'dock') next.roamingMode = 'roam';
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

  /* Male-voice preference for dynamic chat replies (Colt, Dec 20 2026: a warm
     "Jarvis"-style male voice, never a robotic female default). Female-named
     voices are skipped whenever any male English voice exists. */
  var MALE_VOICE_NAMES = ['microsoft andrew', 'google uk english male', 'en-gb-x-gbb', 'en-gb-x-gbd', 'en-gb-x-rjs',
    'en-us-x-iom', 'en-us-x-iol', 'en-us-x-tpd', 'en-au-x-aub', 'en-au-x-aud', 'en-in-x-end', 'en-in-x-ene',
    'microsoft guy', 'microsoft andrew', 'microsoft brian', 'microsoft david', 'microsoft mark', 'microsoft ryan',
    'microsoft guy online', 'daniel', 'alex', 'aaron', 'arthur', 'oliver', 'george', 'fred', 'tom', 'guy',
    'andrew', 'brian', 'david', 'christopher', 'eric', 'roger', 'steffan', 'ryan', 'james', 'rishi', 'gordon',
    'lee', 'nathan', 'matthew', 'joey', 'justin', 'stephen'];
  var FEMALE_VOICE_NAMES = ['female', 'en-us-x-sfg', 'en-us-x-tpf', 'en-us-x-tpc', 'en-us-x-iob', 'en-us-x-iog',
    'en-gb-x-gba', 'en-gb-x-gbc', 'en-gb-x-gbg', 'en-gb-x-fis', 'en-au-x-aua', 'en-au-x-auc', 'en-in-x-ena', 'en-in-x-enc',
    'samantha', 'karen', 'moira', 'aria', 'jenny', 'fiona', 'tessa', 'serena', 'kate', 'zira', 'susan', 'victoria',
    'catherine', 'hazel', 'linda', 'heera', 'amelie', 'anna', 'ellen', 'allison', 'ava', 'nicky', 'kathy', 'vicki',
    'princess', 'shelley', 'sonia', 'libby', 'maisie', 'natasha', 'clara', 'emma', 'michelle', 'ana', 'jane',
    'joanna', 'salli', 'kimberly', 'ivy', 'nicole', 'kendra', 'amy', 'olivia'];
  function voiceHaystack(v) {
    return (String((v && v.name) || '') + ' ' + String((v && v.voiceURI) || '')).toLowerCase();
  }
  function isFemaleVoice(v) {
    var n = voiceHaystack(v);
    if (/\bmale\b/.test(n) && !/female/.test(n)) return false;
    for (var i = 0; i < FEMALE_VOICE_NAMES.length; i++) if (n.indexOf(FEMALE_VOICE_NAMES[i]) !== -1) return true;
    return false;
  }
  function isMaleVoice(v) {
    var n = voiceHaystack(v);
    if (isFemaleVoice(v)) return false;
    if (/\bmale\b/.test(n)) return true;
    for (var i = 0; i < MALE_VOICE_NAMES.length; i++) {
      var m = MALE_VOICE_NAMES[i];
      if (n === m || (n.indexOf(m) !== -1 && (m.indexOf('-') !== -1 || new RegExp('(^|\\s|\\(|-)' + m + '(\\s|$|\\)|-)').test(n)))) return true;
    }
    return false;
  }
  function pickMaleEnglishVoice(voices, lang) {
    var best = null, bestScore = -1;
    for (var j = 0; j < voices.length; j++) {
      var v = voices[j];
      var vl = String(v.lang || '').toLowerCase().replace('_', '-');
      if (vl.indexOf('en') !== 0 || !isMaleVoice(v)) continue;
      var n = voiceHaystack(v);
      var score = 10;
      for (var i = 0; i < MALE_VOICE_NAMES.length; i++) if (n.indexOf(MALE_VOICE_NAMES[i]) !== -1) { score += (MALE_VOICE_NAMES.length - i); break; }
      if (/natural|neural|online|network/.test(n)) score += 40;
      if (/enhanced|premium/.test(n)) score += 20;
      if (lang && vl.indexOf(lang) === 0) score += 3;
      if (score > bestScore) { bestScore = score; best = v; }
    }
    return best;
  }
  /* Voice lock (Colt, Dec 20 2026): live Q&A answers must always be a natural
     US male voice. Order: Andrew → Guy → Christopher → Matthew → Alex → Aaron →
     Fred → Google US English Male, then any other male en-US voice, then any
     other male English voice, with male en-GB Daniel as the last male fallback.
     Female voices (including British female Serena / Kate / Google UK English
     Female) are never chosen; if no male voice exists the utterance stays on
     the browser default with lang en-US. */
  var US_MALE_VOICE_ORDER = ['microsoft andrew', 'andrew', 'microsoft guy', 'guy', 'christopher', 'matthew', 'alex', 'aaron', 'fred', 'google us english male'];
  function voiceLang(v) { return String((v && v.lang) || '').toLowerCase().replace('_', '-'); }
  function maleNameRank(v) {
    var n = voiceHaystack(v);
    for (var i = 0; i < US_MALE_VOICE_ORDER.length; i++) {
      var m = US_MALE_VOICE_ORDER[i];
      if (new RegExp('(^|[\\s(-])' + m + '($|[\\s)-])').test(n)) return i;
    }
    return -1;
  }
  function pickLockedMaleVoice(voices) {
    var best = null, bestScore = -1;
    for (var j = 0; j < voices.length; j++) {
      var v = voices[j];
      var vl = voiceLang(v);
      if (vl.indexOf('en') !== 0 || isFemaleVoice(v) || !isMaleVoice(v)) continue;
      var n = voiceHaystack(v);
      var rank = maleNameRank(v);
      var score;
      if (rank !== -1 && vl.indexOf('en-us') === 0) score = 1000 - rank;
      else if (vl.indexOf('en-us') === 0) score = 800;
      else if (/(^|[\\s(-])daniel($|[\\s)-])/.test(n) && vl.indexOf('en-gb') === 0) score = 500;
      else score = 600;
      if (rank !== -1 && vl.indexOf('en-us') !== 0) score += 10;
      if (/natural|neural|online|network/.test(n)) score += 40;
      if (/enhanced|premium/.test(n)) score += 20;
      if (score > bestScore) { bestScore = score; best = v; }
    }
    return best;
  }
  function pickVoice(presetKey) {
    if (presetKey === 'text_only') return null;
    var voices = listVoices();
    if (!voices.length) return null;
    var male = pickLockedMaleVoice(voices);
    if (male) return male;
    // No recognized male voice: a gender-neutral English voice (e.g. "Google US
    // English") is acceptable, preferring en-US. Known female voices never are.
    var neutral = null;
    for (var j = 0; j < voices.length; j++) {
      var vl = voiceLang(voices[j]);
      if (vl.indexOf('en') !== 0 || isFemaleVoice(voices[j])) continue;
      if (!neutral || (vl.indexOf('en-us') === 0 && voiceLang(neutral).indexOf('en-us') !== 0)) neutral = voices[j];
    }
    return neutral; // null → browser default, utterance lang forced to en-US
  }
  try {
    if (root.speechSynthesis) {
      if (typeof root.speechSynthesis.getVoices === 'function') root.speechSynthesis.getVoices();
      if (typeof root.speechSynthesis.addEventListener === 'function') {
        root.speechSynthesis.addEventListener('voiceschanged', function () { try { listVoices(); } catch (e) {} });
      }
    }
  } catch (e) {}

  function compassWatermarkSvg() {
    return '<span class="pdx-tn-hybrid pdx-tn-watermark-wrap" aria-hidden="true"><picture class="pdx-tn-art"><source srcset="/assets/compass-truth-north.webp" type="image/webp"/><img src="/assets/compass-truth-north.png" alt="" aria-hidden="true" decoding="async" draggable="false"/></picture><svg class="pdx-tn pdx-tn-fx pdx-tn-watermark" width="200" height="200" viewBox="0 0 120 120" aria-hidden="true" focusable="false" data-north-dominant="true" data-emblem="truth-north-eye"><defs><radialGradient id="pdx-wm-iris" cx="50%" cy="46%" r="55%"><stop offset="0%" stop-color="#F0F9FF"/><stop offset="22%" stop-color="#BAE6FD"/><stop offset="50%" stop-color="#7DD3FC"/><stop offset="80%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#1D6FA8"/></radialGradient><radialGradient id="pdx-wm-eye-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#E0F2FE" stop-opacity="0.75"/><stop offset="45%" stop-color="#7DD3FC" stop-opacity="0.45"/><stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/></radialGradient><clipPath id="pdx-wm-eye-clip"><circle cx="60" cy="60" r="6.3"/></clipPath><clipPath id="pdx-wm-ray-clip"><circle cx="60" cy="60" r="29.6"/></clipPath><linearGradient id="pdx-wm-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FBEBC0"/><stop offset="100%" stop-color="#D9B36A"/></linearGradient></defs><g class="pdx-tn-points" fill="none" stroke="none" aria-hidden="true"><polygon data-point="east" data-tip-x="100.4" data-tip-y="60" points="60,60 107,60 66,57"/><polygon data-point="west" data-tip-x="19.6" data-tip-y="60" points="60,60 13,60 54,57"/><polygon data-point="south" data-tip-x="60" data-tip-y="100.4" points="60,60 60,107 57,66"/><polygon data-point="north" data-tip-x="60" data-tip-y="1" points="60,60 60,1 56,52"/></g><g class="pdx-tn-rays" clip-path="url(#pdx-wm-ray-clip)"><g class="pdx-tn-ray-sweep"><foreignObject x="28" y="28" width="64" height="64"><div xmlns="http://www.w3.org/1999/xhtml" class="pdx-tn-sunwash"></div></foreignObject></g><circle class="pdx-tn-ray-pulse" cx="60" cy="60" r="29.6"/></g><g class="pdx-tn-orbits" fill="none" stroke="#D4AF37" stroke-width="0.01" opacity="0"><ellipse class="pdx-tn-orbit pdx-tn-orbit-a" cx="60" cy="60" rx="46" ry="40" transform="rotate(-32 60 60)"/><ellipse class="pdx-tn-orbit pdx-tn-orbit-b" cx="60" cy="60" rx="46" ry="40" transform="rotate(32 60 60)"/></g><g class="pdx-tn-stars" fill="#FFF4CC"><path class="pdx-tn-star pdx-tn-star-1" d="M18.5 31.3 L19.0 32.5 L20.2 33.0 L19.0 33.5 L18.5 34.7 L18.0 33.5 L16.8 33.0 L18.0 32.5 Z"/><path class="pdx-tn-star pdx-tn-star-2" d="M101.5 30.0 L101.9 31.1 L103.0 31.5 L101.9 31.9 L101.5 33.0 L101.1 31.9 L100.0 31.5 L101.1 31.1 Z"/><path class="pdx-tn-star pdx-tn-star-3" d="M108.0 78.4 L108.4 79.6 L109.6 80.0 L108.4 80.4 L108.0 81.6 L107.6 80.4 L106.4 80.0 L107.6 79.6 Z"/><path class="pdx-tn-star pdx-tn-star-4" d="M15.0 82.5 L15.4 83.6 L16.5 84.0 L15.4 84.4 L15.0 85.5 L14.6 84.4 L13.5 84.0 L14.6 83.6 Z"/><path class="pdx-tn-star pdx-tn-star-5" d="M60.0 104.9 L60.4 106.1 L61.6 106.5 L60.4 106.9 L60.0 108.1 L59.6 106.9 L58.4 106.5 L59.6 106.1 Z"/><path class="pdx-tn-star pdx-tn-star-6" d="M84.0 14.2 L84.4 15.1 L85.3 15.5 L84.4 15.9 L84.0 16.8 L83.6 15.9 L82.7 15.5 L83.6 15.1 Z"/></g><g class="pdx-tn-eye"><circle class="pdx-tn-eye-aura" cx="60" cy="60" r="7.2" fill="url(#pdx-wm-eye-glow)"/><g clip-path="url(#pdx-wm-eye-clip)"><g class="pdx-co-eye-iris pdx-tn-iris"><circle cx="60" cy="60" r="4.5" fill="url(#pdx-wm-iris)"/><g class="pdx-tn-iris-fibers"><line x1="61.67" y1="60.34" x2="63.63" y2="60.74" stroke="#F0F9FF" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="61.41" y1="60.95" x2="62.65" y2="61.79" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="60.94" y1="61.42" x2="62.04" y2="63.08" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="60.33" y1="61.67" x2="60.61" y2="63.14" stroke="#F0F9FF" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="59.66" y1="61.67" x2="59.26" y2="63.63" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="59.05" y1="61.41" x2="58.21" y2="62.65" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="58.58" y1="60.94" x2="56.92" y2="62.04" stroke="#F0F9FF" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="58.33" y1="60.33" x2="56.86" y2="60.61" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="58.33" y1="59.66" x2="56.37" y2="59.26" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="58.59" y1="59.05" x2="57.35" y2="58.21" stroke="#F0F9FF" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="59.06" y1="58.58" x2="57.96" y2="56.92" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="59.67" y1="58.33" x2="59.39" y2="56.86" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="60.34" y1="58.33" x2="60.74" y2="56.37" stroke="#F0F9FF" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="60.95" y1="58.59" x2="61.79" y2="57.35" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="61.42" y1="59.06" x2="63.08" y2="57.96" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="61.67" y1="59.67" x2="63.14" y2="59.39" stroke="#F0F9FF" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/></g><circle cx="60" cy="60" r="4.25" fill="none" stroke="#0B3A66" stroke-width="0.35" opacity="0.55"/><circle class="pdx-tn-pupil" cx="60" cy="60" r="1.55" fill="#0A2540"/><circle cx="60" cy="60" r="0.7" fill="#E0F2FE" opacity="0.8"/><circle class="pdx-tn-eye-glint" cx="58.7" cy="58.6" r="0.75" fill="#FFFFFF"/></g></g><g class="pdx-tn-eyelids" clip-path="url(#pdx-wm-eye-clip)"><path class="pdx-tn-lid pdx-tn-lid-upper" d="M55.2 60 A4.8 4.8 0 0 1 64.8 60 L64.8 54.6 L55.2 54.6 Z" fill="url(#pdx-wm-lid)"/><path class="pdx-tn-lid pdx-tn-lid-lower" d="M55.2 60 A4.8 4.8 0 0 0 64.8 60 L64.8 65.4 L55.2 65.4 Z" fill="url(#pdx-wm-lid)"/></g></g><circle class="pdx-tn-eye-rim" cx="60" cy="60" r="4.55" fill="none" stroke="#8a6a1e" stroke-width="0.25" opacity="0.6"/></g></svg></span>';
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
    '<span class="pdx-co-rose pdx-tn-hybrid" aria-hidden="true"><picture class="pdx-tn-art"><source srcset="/assets/compass-truth-north.webp" type="image/webp"/><img src="/assets/compass-truth-north.png" alt="" aria-hidden="true" decoding="async" draggable="false"/></picture><svg class="pdx-tn pdx-tn-fx" viewBox="0 0 120 120" aria-hidden="true" focusable="false" data-north-dominant="true" data-emblem="truth-north-eye"><defs><radialGradient id="pdx-co-iris" cx="50%" cy="46%" r="55%"><stop offset="0%" stop-color="#F0F9FF"/><stop offset="22%" stop-color="#BAE6FD"/><stop offset="50%" stop-color="#7DD3FC"/><stop offset="80%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#1D6FA8"/></radialGradient><radialGradient id="pdx-co-eye-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#E0F2FE" stop-opacity="0.75"/><stop offset="45%" stop-color="#7DD3FC" stop-opacity="0.45"/><stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/></radialGradient><clipPath id="pdx-co-eye-clip"><circle cx="60" cy="60" r="6.3"/></clipPath><clipPath id="pdx-co-ray-clip"><circle cx="60" cy="60" r="29.6"/></clipPath><linearGradient id="pdx-co-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FBEBC0"/><stop offset="100%" stop-color="#D9B36A"/></linearGradient></defs><g class="pdx-tn-points" fill="none" stroke="none" aria-hidden="true"><polygon data-point="east" data-tip-x="100.4" data-tip-y="60" points="60,60 107,60 66,57"/><polygon data-point="west" data-tip-x="19.6" data-tip-y="60" points="60,60 13,60 54,57"/><polygon data-point="south" data-tip-x="60" data-tip-y="100.4" points="60,60 60,107 57,66"/><polygon data-point="north" data-tip-x="60" data-tip-y="1" points="60,60 60,1 56,52"/></g><g class="pdx-tn-rays" clip-path="url(#pdx-co-ray-clip)"><g class="pdx-tn-ray-sweep"><foreignObject x="28" y="28" width="64" height="64"><div xmlns="http://www.w3.org/1999/xhtml" class="pdx-tn-sunwash"></div></foreignObject></g><circle class="pdx-tn-ray-pulse" cx="60" cy="60" r="29.6"/></g><g class="pdx-tn-orbits" fill="none" stroke="#D4AF37" stroke-width="0.01" opacity="0"><ellipse class="pdx-tn-orbit pdx-tn-orbit-a" cx="60" cy="60" rx="46" ry="40" transform="rotate(-32 60 60)"/><ellipse class="pdx-tn-orbit pdx-tn-orbit-b" cx="60" cy="60" rx="46" ry="40" transform="rotate(32 60 60)"/></g><g class="pdx-tn-stars" fill="#FFF4CC"><path class="pdx-tn-star pdx-tn-star-1" d="M18.5 31.3 L19.0 32.5 L20.2 33.0 L19.0 33.5 L18.5 34.7 L18.0 33.5 L16.8 33.0 L18.0 32.5 Z"/><path class="pdx-tn-star pdx-tn-star-2" d="M101.5 30.0 L101.9 31.1 L103.0 31.5 L101.9 31.9 L101.5 33.0 L101.1 31.9 L100.0 31.5 L101.1 31.1 Z"/><path class="pdx-tn-star pdx-tn-star-3" d="M108.0 78.4 L108.4 79.6 L109.6 80.0 L108.4 80.4 L108.0 81.6 L107.6 80.4 L106.4 80.0 L107.6 79.6 Z"/><path class="pdx-tn-star pdx-tn-star-4" d="M15.0 82.5 L15.4 83.6 L16.5 84.0 L15.4 84.4 L15.0 85.5 L14.6 84.4 L13.5 84.0 L14.6 83.6 Z"/><path class="pdx-tn-star pdx-tn-star-5" d="M60.0 104.9 L60.4 106.1 L61.6 106.5 L60.4 106.9 L60.0 108.1 L59.6 106.9 L58.4 106.5 L59.6 106.1 Z"/><path class="pdx-tn-star pdx-tn-star-6" d="M84.0 14.2 L84.4 15.1 L85.3 15.5 L84.4 15.9 L84.0 16.8 L83.6 15.9 L82.7 15.5 L83.6 15.1 Z"/></g><g class="pdx-tn-eye"><circle class="pdx-tn-eye-aura" cx="60" cy="60" r="7.2" fill="url(#pdx-co-eye-glow)"/><g clip-path="url(#pdx-co-eye-clip)"><g class="pdx-co-eye-iris pdx-tn-iris"><circle cx="60" cy="60" r="4.5" fill="url(#pdx-co-iris)"/><g class="pdx-tn-iris-fibers"><line x1="61.67" y1="60.34" x2="63.63" y2="60.74" stroke="#F0F9FF" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="61.41" y1="60.95" x2="62.65" y2="61.79" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="60.94" y1="61.42" x2="62.04" y2="63.08" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="60.33" y1="61.67" x2="60.61" y2="63.14" stroke="#F0F9FF" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="59.66" y1="61.67" x2="59.26" y2="63.63" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="59.05" y1="61.41" x2="58.21" y2="62.65" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="58.58" y1="60.94" x2="56.92" y2="62.04" stroke="#F0F9FF" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="58.33" y1="60.33" x2="56.86" y2="60.61" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="58.33" y1="59.66" x2="56.37" y2="59.26" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="58.59" y1="59.05" x2="57.35" y2="58.21" stroke="#F0F9FF" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="59.06" y1="58.58" x2="57.96" y2="56.92" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="59.67" y1="58.33" x2="59.39" y2="56.86" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="60.34" y1="58.33" x2="60.74" y2="56.37" stroke="#F0F9FF" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="60.95" y1="58.59" x2="61.79" y2="57.35" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/><line x1="61.42" y1="59.06" x2="63.08" y2="57.96" stroke="#7DD3FC" stroke-width="0.22" stroke-linecap="round" opacity="0.75"/><line x1="61.67" y1="59.67" x2="63.14" y2="59.39" stroke="#F0F9FF" stroke-width="0.22" stroke-linecap="round" opacity="0.5"/></g><circle cx="60" cy="60" r="4.25" fill="none" stroke="#0B3A66" stroke-width="0.35" opacity="0.55"/><circle class="pdx-tn-pupil" cx="60" cy="60" r="1.55" fill="#0A2540"/><circle cx="60" cy="60" r="0.7" fill="#E0F2FE" opacity="0.8"/><circle class="pdx-tn-eye-glint" cx="58.7" cy="58.6" r="0.75" fill="#FFFFFF"/></g></g><g class="pdx-tn-eyelids" clip-path="url(#pdx-co-eye-clip)"><path class="pdx-tn-lid pdx-tn-lid-upper" d="M55.2 60 A4.8 4.8 0 0 1 64.8 60 L64.8 54.6 L55.2 54.6 Z" fill="url(#pdx-co-lid)"/><path class="pdx-tn-lid pdx-tn-lid-lower" d="M55.2 60 A4.8 4.8 0 0 0 64.8 60 L64.8 65.4 L55.2 65.4 Z" fill="url(#pdx-co-lid)"/></g></g><circle class="pdx-tn-eye-rim" cx="60" cy="60" r="4.55" fill="none" stroke="#8a6a1e" stroke-width="0.25" opacity="0.6"/></g></svg></span>';
    '<svg class="pdx-co-rose pdx-tn" viewBox="0 0 120 120" aria-hidden="true" focusable="false" data-north-dominant="true" data-emblem="truth-north-eye"><defs><radialGradient id="pdx-co-depth" cx="38%" cy="32%" r="75%"><stop offset="0%" stop-color="#1b3158"/><stop offset="60%" stop-color="#0d1a31"/><stop offset="100%" stop-color="#050a15"/></radialGradient><linearGradient id="pdx-co-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FFF4C4"/><stop offset="45%" stop-color="#F5C542"/><stop offset="100%" stop-color="#A87B1C"/></linearGradient><linearGradient id="pdx-co-needle" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#FFF1B8"/><stop offset="100%" stop-color="#D4AF37"/></linearGradient><radialGradient id="pdx-co-iris" cx="50%" cy="48%" r="55%"><stop offset="0%" stop-color="#FFFFFF"/><stop offset="22%" stop-color="#DDF4FF"/><stop offset="48%" stop-color="#7DD3FC"/><stop offset="78%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#0B3A66"/></radialGradient><radialGradient id="pdx-co-eye-glow" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#7DD3FC" stop-opacity="0.55"/><stop offset="100%" stop-color="#7DD3FC" stop-opacity="0"/></radialGradient><radialGradient id="pdx-co-eye-halo" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#F0F9FF" stop-opacity="0.95"/><stop offset="28%" stop-color="#E0F2FE" stop-opacity="0.8"/><stop offset="55%" stop-color="#7DD3FC" stop-opacity="0.5"/><stop offset="80%" stop-color="#38BDF8" stop-opacity="0.2"/><stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/></radialGradient><filter id="pdx-co-eye-bloom" x="-60%" y="-120%" width="220%" height="340%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="1.5"/></filter></defs><g class="pdx-tn-fit" transform="translate(60 60) scale(0.8) translate(-60 -60)"><g class="pdx-tn-orbits" fill="none" stroke="#D4AF37" stroke-width="0.55" opacity="0.8"><ellipse class="pdx-tn-orbit pdx-tn-orbit-a" cx="60" cy="60" rx="58" ry="47" transform="rotate(-32 60 60)"/><ellipse class="pdx-tn-orbit pdx-tn-orbit-b" cx="60" cy="60" rx="58" ry="47" transform="rotate(32 60 60)"/></g><g class="pdx-tn-stars" fill="#FFF1B8"><path class="pdx-tn-star pdx-tn-star-1" d="M14 27.4 L14.73 29.27 L16.6 30 L14.73 30.73 L14 32.6 L13.27 30.73 L11.4 30 L13.27 29.27 Z"/><path class="pdx-tn-star pdx-tn-star-2" d="M104 24.8 L104.62 26.38 L106.2 27 L104.62 27.62 L104 29.2 L103.38 27.62 L101.8 27 L103.38 26.38 Z"/><path class="pdx-tn-star pdx-tn-star-3" d="M110 83.6 L110.67 85.33 L112.4 86 L110.67 86.67 L110 88.4 L109.33 86.67 L107.6 86 L109.33 85.33 Z"/><path class="pdx-tn-star pdx-tn-star-4" d="M20 94 L20.56 95.44 L22 96 L20.56 96.56 L20 98 L19.44 96.56 L18 96 L19.44 95.44 Z"/><path class="pdx-tn-star pdx-tn-star-5" d="M60 111.2 L60.5 112.5 L61.8 113 L60.5 113.5 L60 114.8 L59.5 113.5 L58.2 113 L59.5 112.5 Z"/><circle class="pdx-tn-dot" cx="30" cy="12" r="0.7"/><circle class="pdx-tn-dot" cx="93" cy="12" r="0.7"/><circle class="pdx-tn-dot" cx="8" cy="62" r="0.7"/><circle class="pdx-tn-dot" cx="113" cy="60" r="0.7"/><circle class="pdx-tn-dot" cx="44" cy="110" r="0.7"/><circle class="pdx-tn-dot" cx="80" cy="109" r="0.7"/></g><circle class="pdx-tn-dial" cx="60" cy="60" r="44" fill="url(#pdx-co-depth)"/><g class="pdx-tn-bezel" fill="none"><circle cx="60" cy="60" r="44" stroke="#8a6a1e" stroke-width="0.8"/><circle cx="60" cy="60" r="42.6" stroke="url(#pdx-co-sheen)" stroke-width="2.2"/><circle cx="60" cy="60" r="40.6" stroke="#FFF1B8" stroke-width="0.45" opacity="0.7"/></g><g class="pdx-tn-rays" fill="none" stroke="url(#pdx-co-sheen)" stroke-linecap="round"><path class="pdx-tn-ray pdx-tn-ray-long" style="animation-delay:0ms" pathLength="100" d="M62.63 46.76 C66.34 39.42 63.57 30.79 67.32 23.22" stroke-width="1.3" opacity="0.95"/><path class="pdx-tn-ray" style="animation-delay:140ms" pathLength="100" d="M67.5 48.78 C72.54 45.2 72.09 37.95 77.22 34.22" stroke-width="0.9" opacity="0.7"/><path class="pdx-tn-ray pdx-tn-ray-long" style="animation-delay:280ms" pathLength="100" d="M71.22 52.5 C79.03 49.93 83.17 41.87 91.18 39.17" stroke-width="1.3" opacity="0.95"/><path class="pdx-tn-ray" style="animation-delay:420ms" pathLength="100" d="M73.24 57.37 C79.33 58.4 84.14 52.96 90.4 53.95" stroke-width="0.9" opacity="0.7"/><path class="pdx-tn-ray pdx-tn-ray-long" style="animation-delay:560ms" pathLength="100" d="M73.24 62.63 C80.58 66.34 89.21 63.57 96.78 67.32" stroke-width="1.3" opacity="0.95"/><path class="pdx-tn-ray" style="animation-delay:700ms" pathLength="100" d="M71.22 67.5 C74.8 72.54 82.05 72.09 85.78 77.22" stroke-width="0.9" opacity="0.7"/><path class="pdx-tn-ray pdx-tn-ray-long" style="animation-delay:840ms" pathLength="100" d="M67.5 71.22 C70.07 79.03 78.13 83.17 80.83 91.18" stroke-width="1.3" opacity="0.95"/><path class="pdx-tn-ray" style="animation-delay:980ms" pathLength="100" d="M62.63 73.24 C61.6 79.33 67.04 84.14 66.05 90.4" stroke-width="0.9" opacity="0.7"/><path class="pdx-tn-ray pdx-tn-ray-long" style="animation-delay:1120ms" pathLength="100" d="M57.37 73.24 C53.66 80.58 56.43 89.21 52.68 96.78" stroke-width="1.3" opacity="0.95"/><path class="pdx-tn-ray" style="animation-delay:1260ms" pathLength="100" d="M52.5 71.22 C47.46 74.8 47.91 82.05 42.78 85.78" stroke-width="0.9" opacity="0.7"/><path class="pdx-tn-ray pdx-tn-ray-long" style="animation-delay:1400ms" pathLength="100" d="M48.78 67.5 C40.97 70.07 36.83 78.13 28.82 80.83" stroke-width="1.3" opacity="0.95"/><path class="pdx-tn-ray" style="animation-delay:1540ms" pathLength="100" d="M46.76 62.63 C40.67 61.6 35.86 67.04 29.6 66.05" stroke-width="0.9" opacity="0.7"/><path class="pdx-tn-ray pdx-tn-ray-long" style="animation-delay:1680ms" pathLength="100" d="M46.76 57.37 C39.42 53.66 30.79 56.43 23.22 52.68" stroke-width="1.3" opacity="0.95"/><path class="pdx-tn-ray" style="animation-delay:1820ms" pathLength="100" d="M48.78 52.5 C45.2 47.46 37.95 47.91 34.22 42.78" stroke-width="0.9" opacity="0.7"/><path class="pdx-tn-ray pdx-tn-ray-long" style="animation-delay:1960ms" pathLength="100" d="M52.5 48.78 C49.93 40.97 41.87 36.83 39.17 28.82" stroke-width="1.3" opacity="0.95"/><path class="pdx-tn-ray" style="animation-delay:2100ms" pathLength="100" d="M57.37 46.76 C58.4 40.67 52.96 35.86 53.95 29.6" stroke-width="0.9" opacity="0.7"/><line x1="65.36" y1="47.07" x2="75.12" y2="23.51" stroke-width="0.45" opacity="0.55"/><line x1="72.93" y1="54.64" x2="96.49" y2="44.88" stroke-width="0.45" opacity="0.55"/><line x1="72.93" y1="65.36" x2="96.49" y2="75.12" stroke-width="0.45" opacity="0.55"/><line x1="65.36" y1="72.93" x2="75.12" y2="96.49" stroke-width="0.45" opacity="0.55"/><line x1="54.64" y1="72.93" x2="44.88" y2="96.49" stroke-width="0.45" opacity="0.55"/><line x1="47.07" y1="65.36" x2="23.51" y2="75.12" stroke-width="0.45" opacity="0.55"/><line x1="47.07" y1="54.64" x2="23.51" y2="44.88" stroke-width="0.45" opacity="0.55"/><line x1="54.64" y1="47.07" x2="44.88" y2="23.51" stroke-width="0.45" opacity="0.55"/></g><g class="pdx-tn-minor" opacity="0.85"><g transform="rotate(45 60 60)"><polygon points="60,60 62.2,55 60,27 57.8,55" fill="#F5C542"/><polygon points="60,60 62.2,55 60,27" fill="#FFF1B8" opacity="0.6"/></g><g transform="rotate(135 60 60)"><polygon points="60,60 62.2,55 60,27 57.8,55" fill="#F5C542"/><polygon points="60,60 62.2,55 60,27" fill="#FFF1B8" opacity="0.6"/></g><g transform="rotate(225 60 60)"><polygon points="60,60 62.2,55 60,27 57.8,55" fill="#F5C542"/><polygon points="60,60 62.2,55 60,27" fill="#FFF1B8" opacity="0.6"/></g><g transform="rotate(315 60 60)"><polygon points="60,60 62.2,55 60,27 57.8,55" fill="#F5C542"/><polygon points="60,60 62.2,55 60,27" fill="#FFF1B8" opacity="0.6"/></g></g><g class="pdx-tn-cardinal"><g transform="translate(60 60) scale(0.86) translate(-60 -60)"><g data-point-group="east"><polygon points="60,60 66,56.6 98,58.4 98,61.6 66,63.4" fill="url(#pdx-co-needle)"/><polygon points="60,60 66,63.4 98,61.6" fill="#9C7C22"/><path d="M97 55.6 L107 60 L97 64.4 L99.4 60 Z" fill="#F5C542" stroke="#8a6a1e" stroke-width="0.3"/><path class="pdx-tn-fleury" d="M95.2 56.4 C97.6 55.2 97.8 53.2 96.4 52.2 C98.8 52.4 99.4 54.8 97.6 56.6 Z M95.2 63.6 C97.6 64.8 97.8 66.8 96.4 67.8 C98.8 67.6 99.4 65.2 97.6 63.4 Z" fill="#D4AF37"/></g></g><polygon data-point="east" data-tip-x="100.4" data-tip-y="60" points="60,60 107,60 66,57" fill="none"/><g transform="translate(60 60) scale(0.86) translate(-60 -60)"><g transform="rotate(180 60 60)"><polygon points="60,60 66,56.6 98,58.4 98,61.6 66,63.4" fill="url(#pdx-co-needle)"/><polygon points="60,60 66,63.4 98,61.6" fill="#9C7C22"/><path d="M97 55.6 L107 60 L97 64.4 L99.4 60 Z" fill="#F5C542" stroke="#8a6a1e" stroke-width="0.3"/><path d="M95.2 56.4 C97.6 55.2 97.8 53.2 96.4 52.2 C98.8 52.4 99.4 54.8 97.6 56.6 Z M95.2 63.6 C97.6 64.8 97.8 66.8 96.4 67.8 C98.8 67.6 99.4 65.2 97.6 63.4 Z" fill="#D4AF37"/></g></g><polygon data-point="west" data-tip-x="19.6" data-tip-y="60" points="60,60 13,60 54,57" fill="none"/><g transform="translate(60 60) scale(0.86) translate(-60 -60)"><g transform="rotate(90 60 60)"><polygon points="60,60 66,56.6 98,58.4 98,61.6 66,63.4" fill="url(#pdx-co-needle)"/><polygon points="60,60 66,63.4 98,61.6" fill="#9C7C22"/><path d="M97 55.6 L107 60 L97 64.4 L99.4 60 Z" fill="#F5C542" stroke="#8a6a1e" stroke-width="0.3"/><path d="M95.2 56.4 C97.6 55.2 97.8 53.2 96.4 52.2 C98.8 52.4 99.4 54.8 97.6 56.6 Z M95.2 63.6 C97.6 64.8 97.8 66.8 96.4 67.8 C98.8 67.6 99.4 65.2 97.6 63.4 Z" fill="#D4AF37"/></g></g><polygon data-point="south" data-tip-x="60" data-tip-y="100.4" points="60,60 60,107 57,66" fill="none"/><g data-point-group="north" transform="rotate(-90 60 60)"><polygon points="60,60 67,56.2 104,58.2 104,61.8 67,63.8" fill="url(#pdx-co-needle)"/><polygon points="60,60 67,63.8 104,61.8" fill="#B8891F"/></g><polygon data-point="north" data-tip-x="60" data-tip-y="1" points="60,60 60,1 56,52" fill="none"/><g transform="translate(60 16.2) scale(1.6) translate(-60 -15.6)"><g class="pdx-tn-fleur" fill="url(#pdx-co-sheen)" stroke="#8a6a1e" stroke-width="0.35"><path d="M60 1 C62.2 4.2 63.4 7.2 62.4 10.4 C61.8 12.2 60.8 13.2 60 14.6 C59.2 13.2 58.2 12.2 57.6 10.4 C56.6 7.2 57.8 4.2 60 1 Z"/><path d="M57.4 9.2 C54.2 8.6 51.8 6.2 52.6 3.8 C53.2 2.2 55.4 2.4 55.6 4.2 C55.8 6 54.4 6.8 55.4 8.2 C56.2 9.2 57.4 9.4 58.4 10.2 Z"/><path d="M62.6 9.2 C65.8 8.6 68.2 6.2 67.4 3.8 C66.8 2.2 64.6 2.4 64.4 4.2 C64.2 6 65.6 6.8 64.6 8.2 C63.8 9.2 62.6 9.4 61.6 10.2 Z"/><rect x="56.2" y="11.2" width="7.6" height="1.8" rx="0.7"/><path d="M58 13 L62 13 L61.2 15.6 L58.8 15.6 Z"/></g></g></g><g class="pdx-tn-eye"><g class="pdx-tn-eye-fit" transform="translate(60 60) scale(1.18) translate(-60 -60)"><defs><clipPath id="pdx-co-eye-clip"><path d="M45.5 60 C51 52.6 69 52.6 74.5 60 C69 67.4 51 67.4 45.5 60 Z"/></clipPath></defs><circle class="pdx-tn-eye-bloom" cx="60" cy="60" r="15.5" fill="url(#pdx-co-eye-halo)" filter="url(#pdx-co-eye-bloom)"/><ellipse class="pdx-tn-eye-halo" cx="60" cy="60" rx="19" ry="12.5" fill="url(#pdx-co-eye-halo)" opacity="0.75"/><circle class="pdx-tn-eye-aura" cx="60" cy="60" r="19" fill="url(#pdx-co-eye-glow)"/><path class="pdx-tn-eye-lid" d="M45.5 60 C51 52.6 69 52.6 74.5 60 C69 67.4 51 67.4 45.5 60 Z" fill="#0B1628" stroke="url(#pdx-co-sheen)" stroke-width="1.6"/><g clip-path="url(#pdx-co-eye-clip)"><g class="pdx-co-eye-iris pdx-tn-iris"><circle cx="60" cy="60" r="5.6" fill="url(#pdx-co-iris)" stroke="#FFF1B8" stroke-width="0.5"/><g class="pdx-tn-iris-fibers" pointer-events="none"><line x1="62.46" y1="60.42" x2="65.22" y2="60.90" stroke="#E0F2FE" stroke-width="0.32" stroke-linecap="round" opacity="0.85"/><line x1="62.17" y1="61.24" x2="64.08" y2="62.33" stroke="#38BDF8" stroke-width="0.32" stroke-linecap="round" opacity="0.6"/><line x1="61.62" y1="61.91" x2="63.43" y2="64.04" stroke="#38BDF8" stroke-width="0.32" stroke-linecap="round" opacity="0.85"/><line x1="60.87" y1="62.35" x2="61.63" y2="64.41" stroke="#E0F2FE" stroke-width="0.32" stroke-linecap="round" opacity="0.6"/><line x1="60.01" y1="62.50" x2="60.02" y2="65.30" stroke="#38BDF8" stroke-width="0.32" stroke-linecap="round" opacity="0.85"/><line x1="59.16" y1="62.35" x2="58.41" y2="64.42" stroke="#38BDF8" stroke-width="0.32" stroke-linecap="round" opacity="0.6"/><line x1="58.40" y1="61.92" x2="56.61" y2="64.08" stroke="#E0F2FE" stroke-width="0.32" stroke-linecap="round" opacity="0.85"/><line x1="57.84" y1="61.26" x2="55.94" y2="62.37" stroke="#38BDF8" stroke-width="0.32" stroke-linecap="round" opacity="0.6"/><line x1="57.54" y1="60.45" x2="54.78" y2="60.94" stroke="#38BDF8" stroke-width="0.32" stroke-linecap="round" opacity="0.85"/><line x1="57.54" y1="59.58" x2="55.37" y2="59.20" stroke="#E0F2FE" stroke-width="0.32" stroke-linecap="round" opacity="0.6"/><line x1="57.83" y1="58.76" x2="55.40" y2="57.37" stroke="#38BDF8" stroke-width="0.32" stroke-linecap="round" opacity="0.85"/><line x1="58.38" y1="58.09" x2="56.96" y2="56.41" stroke="#38BDF8" stroke-width="0.32" stroke-linecap="round" opacity="0.6"/><line x1="59.13" y1="57.65" x2="58.16" y2="55.03" stroke="#E0F2FE" stroke-width="0.32" stroke-linecap="round" opacity="0.85"/><line x1="59.99" y1="57.50" x2="59.98" y2="55.30" stroke="#38BDF8" stroke-width="0.32" stroke-linecap="round" opacity="0.6"/><line x1="60.84" y1="57.65" x2="61.79" y2="55.01" stroke="#38BDF8" stroke-width="0.32" stroke-linecap="round" opacity="0.85"/><line x1="61.60" y1="58.08" x2="63.00" y2="56.39" stroke="#E0F2FE" stroke-width="0.32" stroke-linecap="round" opacity="0.6"/><line x1="62.16" y1="58.74" x2="64.58" y2="57.33" stroke="#38BDF8" stroke-width="0.32" stroke-linecap="round" opacity="0.85"/><line x1="62.46" y1="59.55" x2="64.62" y2="59.16" stroke="#38BDF8" stroke-width="0.32" stroke-linecap="round" opacity="0.6"/></g><circle class="pdx-tn-pupil" cx="60" cy="60" r="2.3" fill="#0A2540"/><circle cx="60" cy="60" r="1.2" fill="#E0F2FE" opacity="0.9"/><circle class="pdx-tn-eye-glint" cx="58.5" cy="58.4" r="1.05" fill="#FFFFFF"/><circle cx="61.3" cy="61.4" r="0.45" fill="#E0F2FE" opacity="0.85"/></g><g class="pdx-tn-wisps" pointer-events="none"><path class="pdx-tn-wisp pdx-tn-wisp-1" d="M53.1 56.4 C53.6 54.6 55.4 53.2 57.4 52.9" fill="none" stroke="#BAE6FD" stroke-width="0.38" stroke-linecap="round"/><path class="pdx-tn-wisp pdx-tn-wisp-2" d="M66.9 63.8 C66.2 65.6 64.4 66.8 62.4 67.1" fill="none" stroke="#BAE6FD" stroke-width="0.38" stroke-linecap="round"/><path class="pdx-tn-wisp pdx-tn-wisp-3" d="M65.8 55.2 C67.1 56.2 67.7 57.8 67.6 59.4" fill="none" stroke="#BAE6FD" stroke-width="0.38" stroke-linecap="round"/></g><g class="pdx-tn-eyelids"><path class="pdx-tn-lid pdx-tn-lid-upper" d="M45.5 60 C51 52.6 69 52.6 74.5 60 L74.5 50 L45.5 50 Z"/><path class="pdx-tn-lid pdx-tn-lid-lower" d="M45.5 60 C51 67.4 69 67.4 74.5 60 L74.5 70 L45.5 70 Z"/></g></g><path class="pdx-tn-eye-rim" d="M45.5 60 C51 52.6 69 52.6 74.5 60 C69 67.4 51 67.4 45.5 60 Z" fill="none" stroke="url(#pdx-co-sheen)" stroke-width="1.4"/></g></g></g></svg>';

  function ensureCss() {
    if (doc.getElementById(CSS_ID)) return;
    if (doc.querySelector('link[href="/compass-overlay.css"]')) return;
    var link = doc.createElement('link');
    link.id = CSS_ID;
    link.rel = 'stylesheet';
    link.href = '/compass-overlay.css';
    var settled = function () {
      try { doc.documentElement.setAttribute('data-pdx-compass-css', '1'); } catch (e) {}
      try { placeDockControls(); } catch (e2) {}
    };
    link.addEventListener('load', settled);
    link.addEventListener('error', settled);
    (doc.head || doc.documentElement).appendChild(link);
  }

  /* ═══════════════ Settings panel (/compass.html#settings) ═══════════════ */
  var BASE_MEMBERSHIP_LABEL = 'Membership';
  var ULTRA_MEMBERSHIP_LABEL = 'Grand Jury';
  var ULTRA_MEMBERSHIP_DESCRIPTOR = 'Grand Jury · Ultra membership';
  var COMPASS_CREDIT_DISCLOSURE = 'Voice replies use 2 credits, text replies use 1.';

  function budgetSummary() {
    if (knownTaste && knownTaste.limit > 0) {
      var unit = knownTaste.unit === 'credits' ? 'credits' : 'AI replies';
      var line = 'Compass allowance: ' + knownTaste.used + ' of ' + knownTaste.limit + ' ' + unit + ' used today.';
      if (knownTaste.packCredits > 0) line += ' ' + knownTaste.packCredits + ' pack credits available.';
      if (knownTaste.scope === 'ultra' || knownTaste.packCredits > 0) line += ' ' + COMPASS_CREDIT_DISCLOSURE;
      return line;
    }
    return 'Compass allowance: only real answers to your questions count. Manual browsing stays 100% open.';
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
      '<div class="pdx-co-profile-hero">' +
        '<picture class="pdx-co-profile-art" aria-hidden="true">' +
          '<source srcset="/assets/compass-truth-north.webp" type="image/webp" />' +
          '<img src="/assets/compass-truth-north.png" alt="" width="76" height="76" decoding="async" />' +
        '</picture>' +
        '<div class="pdx-co-profile-hero-copy">' +
          '<p class="pdx-co-profile-kicker">Compass Profile &middot; Bound by Truth</p>' +
          '<h2 id="pdx-co-settings-title">Compass Profile &amp; Settings</h2>' +
          '<p class="pdx-co-set-note">Neutral two-sided civic guide with live page spotlighting, ZIP-to-reps lookup, and hands-free voice. Saved on this device only.</p>' +
          '<div class="pdx-co-cap-pills">' +
            '<span>Two-Sided Debate</span><span>Live Page Spotlight</span><span>ZIP &rarr; Reps</span><span>Hands-Free Voice</span><span>Hard Sunlight: Never Auto-Saves</span>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<fieldset class="pdx-co-set-group" data-group="presence"><legend>Presence &amp; Behavior</legend>' +
        row('pdx-co-set-floating', 'floating', 'Floating Compass across the site', 'Show the North-Star Compass orb in the corner of every page.') +
        row('pdx-co-set-welcome', 'welcome', 'First-visit welcome greeting', 'The one-time Truth intro and welcome question for new visitors.') +
        sel('pdx-co-set-mode', 'defaultMode', 'Default mode', 'How the floating Compass greets a first-time visitor.', [['welcome', 'Welcome prompt'], ['quiet', 'Quiet orb']]) +
        sel('pdx-co-set-roam', 'roamingMode', 'Movement &amp; side-dock', 'Active Roaming lets Compass glide beside targets; Fixed Side-Dock parks it quietly on the edge until clicked.', [['roam', 'Active Roaming (alive)'], ['dock', 'Minimized Fixed Side-Dock']]) +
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
        '<div class="pdx-co-quota-track" aria-hidden="true"><div class="pdx-co-quota-fill" id="pdx-co-set-quota-fill"></div></div>' +
        '<p class="pdx-co-set-meter" id="pdx-co-set-meter"></p>' +
        '<p class="pdx-co-set-note">Nothing is saved without your click.</p>' +
        '<div class="pdx-co-set-actions">' +
          '<button type="button" class="cp-btn" id="pdx-co-clear-chat">Clear history</button>' +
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
      var qFill = sec.querySelector('#pdx-co-set-quota-fill');
      if (qFill) qFill.style.width = budgetStats().pct + '%';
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
          var u = new root.SpeechSynthesisUtterance(formatForSpeech("Hello, I'm Compass. I'm here to help you find true north on PolitiDex."));
          var v = pickVoice(st.voicePreset);
          if (v) { u.voice = v; if (v.lang) u.lang = v.lang; }
          else u.lang = 'en-US'; // no voice object: avoid a British-female browser default
          u.pitch = (VOICE_PRESETS[st.voicePreset] || {}).pitch || 1;
          u.rate = SPEED_RATES[st.voiceSpeed] || 1;
          logSpokenText(u.text);
          root.speechSynthesis.speak(u);
          note('Playing ' + ((VOICE_PRESETS[st.voicePreset] || {}).label || 'voice') + (v ? ' · ' + v.name : ' · browser default voice') + '.');
        } catch (e) { note('Voice playback is not available in this browser.'); }
      });
    }

    var clearChat = sec.querySelector('#pdx-co-clear-chat');
    if (clearChat) {
      clearChat.addEventListener('click', function () {
        try { if (ss()) ss().removeItem(CHAT_KEY); } catch (e) {}
        try { if (ls()) ls().removeItem(CHAT_KEY); } catch (e) {}
        note('Compass chat history cleared.');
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

  /* Visual orb state: idle | listening | thinking | talking (speechSynthesis
     reports "speaking", which maps to the talking visuals). */
  function setOrbState(next) {
    if (!ui || !ui.root) return;
    var v = next === 'speaking' ? 'talking' : (next || 'idle');
    if (!/^(idle|listening|thinking|talking)$/.test(v)) v = 'idle';
    var prev = ui.root.getAttribute('data-orb-state');
    if (prev !== v && (v === 'thinking' || (v === 'talking' && !(typeof emblemDismissed !== 'undefined' && emblemDismissed)))) {
      ui.root.removeAttribute('data-compass-settled');
    }
    ui.root.setAttribute('data-orb-state', v);
    if (ui.orb) ui.orb.setAttribute('data-orb-state', v);
    if (prev !== v) {
      blinkEye();
      if (v === 'listening') setGaze(0, 0);
      else if (v === 'thinking') setGaze(thinkingSide ? 2.6 : -2.6, -1.8);
      else if (v === 'talking') lookTowardChat();
      else if (v === 'idle') setGaze(0, 0);
    }
    thinkingSide = !thinkingSide;
  }

  /* ── Eye of Light: gaze + blinking ─────────────────────────────────── */
  var thinkingSide = false;
  var blinkTimer = null;
  var saccadeTimer = null;
  function eyeMotionOff() {
    try { return prefersReducedMotion() || (ui && ui.root.classList.contains('pdx-co-reduced-motion')); } catch (e) { return false; }
  }
  function setGaze(dx, dy) {
    if (!ui || !ui.orb) return;
    dx = Math.max(-3.5, Math.min(3.5, dx || 0));
    dy = Math.max(-2, Math.min(2, dy || 0));
    var svg = ui.orb.querySelector('.pdx-tn');
    if (!svg) return;
    svg.style.setProperty('--pdx-eye-x', dx.toFixed(2) + 'px');
    svg.style.setProperty('--pdx-eye-y', dy.toFixed(2) + 'px');
  }
  function blinkEye() {
    if (!ui || !ui.orb || eyeMotionOff()) return;
    var eye = ui.orb.querySelector('.pdx-tn-eye');
    if (!eye) return;
    eye.classList.remove('is-blinking');
    void eye.getBoundingClientRect();
    eye.classList.add('is-blinking');
    setTimeout(function () { eye.classList.remove('is-blinking'); }, 220);
  }
  function lookAtElement(el) {
    if (!ui || !ui.orb || !el || !el.getBoundingClientRect) return false;
    var o = ui.orb.getBoundingClientRect();
    var r = el.getBoundingClientRect();
    if (!r.width && !r.height) return false;
    var dx = (r.left + r.width / 2) - (o.left + o.width / 2);
    var dy = (r.top + r.height / 2) - (o.top + o.height / 2);
    var m = Math.sqrt(dx * dx + dy * dy) || 1;
    setGaze((dx / m) * 3.2, (dy / m) * 1.8);
    return true;
  }
  function lookTowardChat() {
    if (!ui) return;
    if (highlightEl && lookAtElement(highlightEl)) return;
    var target = ui.chat && !ui.chat.hidden ? (ui.log || ui.chat) : null;
    if (target && lookAtElement(target)) return;
    setGaze(-2.4, -1.2);
  }
  function scheduleBlink() {
    if (blinkTimer) clearTimeout(blinkTimer);
    blinkTimer = setTimeout(function () {
      blinkEye();
      if (Math.random() < 0.25) setTimeout(blinkEye, 320); // occasional double blink
      scheduleBlink();
    }, 4000 + Math.random() * 3000);
  }
  function scheduleSaccade() {
    if (saccadeTimer) clearTimeout(saccadeTimer);
    saccadeTimer = setTimeout(function () {
      if (ui && ui.root.getAttribute('data-orb-state') === 'idle' && !eyeMotionOff()) {
        if (highlightEl && Math.random() < 0.5) lookAtElement(highlightEl);
        else setGaze((Math.random() * 2 - 1) * 3, (Math.random() * 2 - 1) * 1.5);
        setTimeout(function () {
          if (ui && ui.root.getAttribute('data-orb-state') === 'idle') setGaze(0, 0);
        }, 900 + Math.random() * 700);
      }
      scheduleSaccade();
    }, 3500 + Math.random() * 3500);
  }

  /* ── Minimized Compass: working animation + unread reply alert ──────────
     Colt's Dec 27 screen recording: after sending a question and minimizing
     the Compass drawer, the minimized side dock gave no sign Compass was
     still working, and the reply arrived silently. While a turn is pending
     and the drawer is closed, the floating Compass button spins its emblem
     inside a glowing pulsing ring and says "Compass is working…". When the
     reply lands while the drawer is still closed, the button shows an unread
     badge and a small "Compass answered — tap to read" pill until opened. */
  var compassTurnPending = false;
  var compassUnreadReply = false;
  var compassBaseOrbLabel = '';

  function compassDrawerClosed() {
    if (!ui || !ui.chat) return false;
    return ui.chat.hidden !== false;
  }

  function ensureCompassAlertBits() {
    if (!ui || !ui.orbWrap) return;
    if (!ui.workRing) {
      var ring = doc.createElement('span');
      ring.className = 'pdx-co-work-ring';
      ring.setAttribute('aria-hidden', 'true');
      ui.orbWrap.insertBefore(ring, ui.orbWrap.firstChild);
      ui.workRing = ring;
    }
    if (!ui.unreadBadge) {
      var badge = doc.createElement('span');
      badge.className = 'pdx-co-unread-badge';
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = '1';
      badge.hidden = true;
      ui.orbWrap.appendChild(badge);
      ui.unreadBadge = badge;
    }
    if (!ui.replyPill) {
      var pill = doc.createElement('button');
      pill.type = 'button';
      pill.className = 'pdx-co-reply-pill';
      pill.hidden = true;
      pill.setAttribute('aria-live', 'polite');
      pill.textContent = 'Compass answered — tap to read';
      pill.addEventListener('click', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        try { if (isCompassTucked()) setCompassTucked(false); } catch (e) {}
        showChat({ focus: false });
      });
      ui.orbWrap.appendChild(pill);
      ui.replyPill = pill;
    }
    if (!ui.workStatus) {
      var st = doc.createElement('span');
      st.className = 'pdx-co-sr-status';
      st.setAttribute('role', 'status');
      st.setAttribute('aria-live', 'polite');
      ui.orbWrap.appendChild(st);
      ui.workStatus = st;
    }
  }

  function syncCompassMinimizedActivity() {
    if (!ui || !ui.root) return;
    try { ensureCompassAlertBits(); } catch (e) {}
    var closed = compassDrawerClosed() || (typeof compassSheetIsMinimized === 'function' && compassSheetIsMinimized() && !(ui.chat && ui.chat.hidden));
    var working = !!(compassTurnPending && closed && state === 'thinking');
    var unread = !!(compassUnreadReply && closed && !working);
    try { syncMinimizedBarBadge(unread); } catch (eBadge) {}
    ui.root.setAttribute('data-compass-working', working ? 'true' : 'false');
    ui.root.setAttribute('data-compass-unread', unread ? 'true' : 'false');
    if (ui.orb) {
      if (!compassBaseOrbLabel) compassBaseOrbLabel = ui.orb.getAttribute('aria-label') || 'Compass — open your guide';
      var roamDock = ui.root.getAttribute('data-roam-mode') === 'dock';
      var base = roamDock ? 'Compass (side-docked) — click to wake' : 'Compass — open your guide';
      var label = working ? 'Compass is working on your question — open to see the reply'
        : unread ? 'Compass answered — 1 unread reply, tap to read'
        : base;
      if (ui.orb.getAttribute('aria-label') !== label) ui.orb.setAttribute('aria-label', label);
      if (working) ui.orb.setAttribute('aria-busy', 'true'); else ui.orb.removeAttribute('aria-busy');
    }
    if (ui.unreadBadge) ui.unreadBadge.hidden = !unread;
    if (ui.replyPill) ui.replyPill.hidden = !unread;
    if (ui.workStatus) {
      var msg = working ? 'Compass is working on your question.' : unread ? 'Compass answered. Tap Compass to read the reply.' : '';
      if (ui.workStatus.textContent !== msg) ui.workStatus.textContent = msg;
    }
    try {
      if (tuckTabEl) {
        tuckTabEl.classList.toggle('is-compass-working', working);
        tuckTabEl.classList.toggle('is-compass-unread', unread);
        if (working) tuckTabEl.setAttribute('aria-label', 'Restore Compass — Compass is working on your question');
        else if (unread) tuckTabEl.setAttribute('aria-label', 'Restore Compass — Compass answered, tap to read');
        else tuckTabEl.setAttribute('aria-label', 'Restore Compass');
      }
    } catch (e) {}
  }

  function syncMinimizedBarBadge(unread) {
    if (!ui || !ui.chat) return;
    var badge = ui.chat.querySelector('.pdx-co-sheet-badge');
    if (!badge) {
      badge = doc.createElement('span');
      badge.className = 'pdx-co-sheet-badge';
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = '!';
      badge.hidden = true;
      ui.chat.appendChild(badge);
    }
    badge.hidden = !(unread && compassSheetIsMinimized());
    ui.chat.classList.toggle('pdx-co-sheet-unread', !badge.hidden);
  }

  function markCompassTurnStarted() {
    compassTurnPending = true;
    compassUnreadReply = false;
    syncCompassMinimizedActivity();
  }

  function markCompassTurnFinished(hasReply) {
    var wasPending = compassTurnPending;
    compassTurnPending = false;
    if (wasPending && hasReply && (compassDrawerClosed() || compassSheetIsMinimized())) compassUnreadReply = true;
    syncCompassMinimizedActivity();
  }

  // Client-side replies (navigation confirmations, page-nav fallbacks, hands-free
  // cursor answers) are inserted without handleResult. If the drawer is closed
  // when one lands, raise the same unread alert.
  function noteCompassClientReply(reply) {
    try {
      if (!reply) return;
      compassTurnPending = false;
      if (compassDrawerClosed() || compassSheetIsMinimized()) compassUnreadReply = true;
      syncCompassMinimizedActivity();
    } catch (e) {}
  }

  // Colt, Jan 1 2027 second video: a reply or system message (like the guest
  // limit) that arrives while the panel is minimized shows a red badge on the
  // minimized bar / Compass button.
  function noteMinimizedArrival(text) {
    try {
      if (!text) return;
      var minimized = compassDrawerClosed() || (typeof compassSheetIsMinimized === 'function' && compassSheetIsMinimized());
      if (!minimized) return;
      compassTurnPending = false;
      compassUnreadReply = true;
      syncCompassMinimizedActivity();
    } catch (e) {}
  }

  function clearCompassUnreadReply() {
    if (!compassUnreadReply) { syncCompassMinimizedActivity(); return; }
    compassUnreadReply = false;
    syncCompassMinimizedActivity();
  }

  function audibleMedia(a) {
    try {
      return !!(a && !a.paused && !a.ended && !a.muted && a.volume > 0 &&
        a.src && a.src.indexOf('data:audio/wav') !== 0 &&
        (typeof a.readyState !== 'number' || a.readyState >= 2));
    } catch (e) { return false; }
  }
  function compassIsAudible() {
    try {
      if (typeof compassPaused !== 'undefined' && compassPaused) return false;
      if (typeof andrewBufferSource !== 'undefined' && andrewBufferSource &&
          typeof unlockCtx !== 'undefined' && unlockCtx && unlockCtx.state === 'running') return true;
      if (typeof andrewActive !== 'undefined' && andrewActive && typeof andrewEl !== 'undefined' && audibleMedia(andrewEl)) return true;
      if (typeof clipActive !== 'undefined' && clipActive && clipActive.started && typeof clipEl !== 'undefined' && audibleMedia(clipEl)) return true;
      if (typeof turnAckState !== 'undefined' && turnAckState && !turnAckState.done && audibleMedia(turnAckState.audio)) return true;
      var synth = root.speechSynthesis;
      if (synth && !synth.paused && typeof audibleUtterances !== 'undefined') {
        for (var i = 0; i < audibleUtterances.length; i++) {
          if (audibleUtterances[i] && audibleUtterances[i].pdxAudible) return true;
        }
      }
    } catch (e) {}
    return false;
  }
  function microphoneIsCapturing() {
    try {
      if (typeof recorder !== 'undefined' && recorder && recorder.state === 'recording') {
        if (typeof recStream === 'undefined' || !recStream) return false;
        var tracks = recStream.getTracks();
        return tracks.some(function (t) { return t.readyState === 'live' && !t.muted; });
      }
      if (typeof recog !== 'undefined' && recog && recog.pdxStarted && typeof voiceLoop !== 'undefined' && voiceLoop &&
          typeof micMuted === 'function' && !micMuted()) return true;
    } catch (e) {}
    return false;
  }
  var audibleUtterances = [];
  function trackAudibleUtterance(u) {
    audibleUtterances.forEach(function (x) { if (x) x.pdxAudible = false; });
    audibleUtterances = [u];
    u.pdxAudible = true;
  }
  function clearAudibleUtterances() {
    audibleUtterances.forEach(function (x) { if (x) x.pdxAudible = false; });
    audibleUtterances = [];
  }

  function setState(next) {
    var target = next || 'idle';
    if (target === 'speaking' && !compassIsAudible()) target = 'idle';
    if (target === 'listening' && !microphoneIsCapturing()) target = 'idle';
    var changed = target !== state;
    state = target;
    if (target === 'thinking' && changed) { compassTurnPending = true; compassUnreadReply = false; }
    if (ui && ui.root && ui.root.getAttribute('data-state') !== state) {
      ui.root.setAttribute('data-state', state);
    }
    if (changed) setOrbState(state);
    if (ui && ui.status) {
      var label =
        state === 'listening' ? 'Listening…' :
        state === 'thinking' ? 'Thinking…' :
        state === 'speaking' ? 'Speaking…' : 'Ready';
      if (ui.status.textContent !== label) ui.status.textContent = label;
    }
    if (changed && typeof syncDockControls === 'function') syncDockControls();
    if (changed && typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
    try { syncCompassMinimizedActivity(); } catch (e) {}
  }

  function clearIntroTimers() {
    introTimers.forEach(function (t) { clearTimeout(t); });
    introTimers = [];
  }
  function later(fn, ms) { var t = setTimeout(fn, ms); introTimers.push(t); return t; }


  // ── Public gap / idea submission (fire-and-forget, never blocks chat) ──
  var gapSubmitBusy = false;
  var gapConfirmTimer = null;

  function toggleGapSubmit(open) {
    if (!ui || !ui.gapBox) return;
    var show = open === true ? true : open === false ? false : ui.gapBox.hidden;
    ui.gapBox.hidden = !show;
    if (ui.gapTrigger) ui.gapTrigger.setAttribute('aria-expanded', show ? 'true' : 'false');
    if (show && ui.gapLabel) {
      try { ui.gapLabel.focus({ preventScroll: true }); } catch (e) { try { ui.gapLabel.focus(); } catch (e2) {} }
    }
    if (!show && ui.gapNote && !gapSubmitBusy) ui.gapNote.textContent = '';
  }

  function submitGapReport() {
    if (!ui || !ui.gapForm || gapSubmitBusy) return;
    var label = ui.gapLabel ? String(ui.gapLabel.value || '').trim() : '';
    var kindEl = ui.gapForm.querySelector('input[name="pdx-co-gap-kind"]:checked');
    var kind = kindEl ? String(kindEl.value || 'missing_politician') : 'missing_politician';
    if (label.length < 3) {
      if (ui.gapNote) ui.gapNote.textContent = 'Add a short label first.';
      return;
    }
    var payload = {
      kind: kind,
      label: label.slice(0, 80),
      page: (function () {
        try { return String(location.pathname || '/').slice(0, 120); } catch (e) { return '/'; }
      })(),
      website: ui.gapHp ? String(ui.gapHp.value || '') : ''
    };
    gapSubmitBusy = true;
    if (ui.gapNote) ui.gapNote.textContent = 'Sending…';
    var done = function (msg) {
      gapSubmitBusy = false;
      if (ui.gapNote) ui.gapNote.textContent = msg;
      if (ui.gapLabel) ui.gapLabel.value = '';
      if (gapConfirmTimer) clearTimeout(gapConfirmTimer);
      gapConfirmTimer = setTimeout(function () {
        if (ui && ui.gapBox) toggleGapSubmit(false);
      }, 2200);
    };
    try {
      fetch('/api/compass-gap-submit', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true
      }).then(function (r) {
        if (r.status === 429) done('Thanks. Please wait a bit before sending another flag.');
        else if (r.ok) done('Thanks. Flagged for review.');
        else done('Could not send that flag just now.');
      }).catch(function () {
        done('Could not send that flag just now.');
      });
    } catch (e) {
      done('Could not send that flag just now.');
    }
  }

  function buildOverlay() {
    if (doc.getElementById(ROOT_ID)) return null;
    ensureCss();
    var el = doc.createElement('div');
    el.id = ROOT_ID;
    el.setAttribute('data-state', 'idle');
    el.setAttribute('data-mode', 'idle');
    el.innerHTML =
      '<section class="pdx-co-card pdx-co-welcome" role="dialog" aria-modal="false" aria-labelledby="pdx-co-hello" aria-describedby="pdx-co-question" hidden>' +
        '<span class="pdx-co-head-watermark pdx-co-welcome-watermark" aria-hidden="true">' + compassWatermarkSvg() + '</span>' +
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
      '<section class="pdx-co-card pdx-co-chat" role="dialog" aria-modal="false" aria-label="Talk with Compass" data-view="chat" hidden>' +
        '<span class="pdx-co-head-watermark" aria-hidden="true">' + compassWatermarkSvg() + '</span>' +
        '<button type="button" class="pdx-co-sheet-handle" data-co="sheet-handle" aria-label="Minimize Compass to the bottom panel" aria-expanded="true"><span aria-hidden="true"></span></button>' +
        '<div class="pdx-co-card-head">' +
          '<span class="pdx-co-head-emblem" aria-hidden="true"><picture><source srcset="/assets/compass-truth-north.webp" type="image/webp" /><img src="/assets/compass-truth-north.png" alt="" width="28" height="28" decoding="async" draggable="false" /></picture></span>' +
          '<span class="pdx-co-badge pdx-co-wordmark">Compass</span>' +
          '<span id="pdx-co-jarvis-wave" class="pdx-co-jarvis-wave" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span>' +
          '<div class="pdx-co-head-actions">' +
            '<button type="button" class="pdx-co-btn pdx-co-btn-sm pdx-co-wt-toggle" data-co="walkthroughs" role="tab" aria-selected="false" aria-expanded="false" title="Tutorial: guided walkthroughs of PolitiDex" aria-label="Tutorial">Tutorial</button>' +
            '<button type="button" class="pdx-co-btn pdx-co-btn-sm pdx-co-chat-tab" data-co="chat-view" role="tab" aria-selected="true" title="Chat with Compass">Chat</button>' +
            '<button type="button" class="pdx-co-btn pdx-co-btn-sm pdx-co-profile-toggle" data-co="profile" role="tab" aria-selected="false" title="Open Compass Profile">Profile</button>' +
            '<button type="button" class="pdx-co-x" data-co="quiet" aria-label="Close conversation">&times;</button>' +
          '</div>' +
        '</div>' +
        '<div class="pdx-co-chat-body">' +
          '<div class="pdx-co-wt-picker" hidden role="region" aria-label="Guided Walkthroughs">' +
            '<div class="pdx-co-wt-picker-head">' +
              '<span class="pdx-co-wt-picker-title">&#129517; Guided Walkthroughs</span>' +
              '<button type="button" class="pdx-co-btn pdx-co-btn-sm" data-co="education-hub" title="Open Voter Academy Education Hub">&#127891; Education Hub</button>' +
            '</div>' +
            '<div class="pdx-co-wt-picker-grid">' +
              '<button type="button" class="pdx-co-wt-pick-btn" data-co-walkthrough="who-reps-me"><strong>Who Reps Me</strong><span>Find your exact federal &amp; state reps</span></button>' +
              '<button type="button" class="pdx-co-wt-pick-btn" data-co-walkthrough="word-vs-action"><strong>Word vs Action</strong><span>Compare public stances against real votes</span></button>' +
              '<button type="button" class="pdx-co-wt-pick-btn" data-co-walkthrough="read-a-bill"><strong>Read a Bill</strong><span>Decode a bill timeline &amp; roll-call votes</span></button>' +
              '<button type="button" class="pdx-co-wt-pick-btn" data-co-walkthrough="compare-and-align"><strong>Compare &amp; Align</strong><span>Set your stances &amp; view saved work</span></button>' +
              '<button type="button" class="pdx-co-wt-pick-btn" data-co-walkthrough="grab-a-share-card"><strong>Grab a Share Card</strong><span>Create a verifiable receipt to share</span></button>' +
              '<button type="button" class="pdx-co-wt-pick-btn" data-co-walkthrough="education-hub-tour"><strong>Education Hub Tour</strong><span>Visual tour of the Voter Academy lessons</span></button>' +
            '</div>' +
          '</div>' +
          '<div class="pdx-co-log" role="log" aria-live="polite"></div>' +
          '<div class="pdx-co-chips" hidden aria-label="Topics you also touched on"></div>' +
          '<form class="pdx-co-form">' +
            '<label class="sr-only" for="pdx-co-input" style="position:absolute;left:-9999px">Your question for Compass</label>' +
            '<textarea id="pdx-co-input" class="pdx-co-input" rows="1" inputmode="text" enterkeyhint="send" autocomplete="off" autocapitalize="sentences" autocorrect="on" spellcheck="true" placeholder="What\'s on your mind — a bill, an issue, someone in office?"></textarea>' +
            '<button type="submit" class="pdx-co-btn pdx-co-btn-gold pdx-co-btn-sm">Send</button>' +
            '<button type="button" class="pdx-co-btn pdx-co-btn-sm pdx-co-chat-mic" data-co="mic" aria-pressed="false" aria-label="Unmute mic — start listening" title="Unmute mic to talk (stops Compass) / mute mic"><span class="pdx-co-chat-mic-ico" aria-hidden="true">&#127908;</span><span class="pdx-co-mic-label">Unmute mic</span></button>' +
          '</form>' +
          '<div class="pdx-co-gap-submit" hidden>' +
            '<form class="pdx-co-gap-form" novalidate>' +
              '<p class="pdx-co-gap-title">Report a gap or share an idea</p>' +
              '<div class="pdx-co-gap-kinds" role="radiogroup" aria-label="What are you flagging?">' +
                '<label><input type="radio" name="pdx-co-gap-kind" value="missing_politician" checked /> Missing politician</label>' +
                '<label><input type="radio" name="pdx-co-gap-kind" value="wrong_stance" /> Wrong stance</label>' +
                '<label><input type="radio" name="pdx-co-gap-kind" value="broken_link" /> Broken link</label>' +
                '<label><input type="radio" name="pdx-co-gap-kind" value="feature_idea" /> Feature idea</label>' +
              '</div>' +
              '<label class="sr-only" for="pdx-co-gap-label" style="position:absolute;left:-9999px">Short label for the gap or idea</label>' +
              '<input id="pdx-co-gap-label" class="pdx-co-gap-label" type="text" maxlength="80" autocomplete="off" placeholder="Short label, like Jane Doe or dark mode" />' +
              '<input class="pdx-co-gap-hp" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />' +
              '<div class="pdx-co-gap-actions">' +
                '<button type="submit" class="pdx-co-btn pdx-co-btn-gold pdx-co-btn-sm">Send flag</button>' +
                '<button type="button" class="pdx-co-btn pdx-co-btn-sm" data-co="gap-cancel">Cancel</button>' +
              '</div>' +
              '<p class="pdx-co-gap-note" role="status" aria-live="polite"></p>' +
            '</form>' +
          '</div>' +
          '<div class="pdx-co-livebar">' +
            '<span class="pdx-co-status" aria-live="polite">Ready</span>' +
            '<button type="button" class="pdx-co-btn pdx-co-btn-sm pdx-co-voice-stop" data-co="voice-stop" hidden>&#9632; Stop voice</button>' +
            '<button type="button" class="pdx-co-btn pdx-co-minimize" data-co="dock-side" title="Minimize Compass to the bottom panel" aria-label="Minimize Compass" aria-expanded="true"><span class="pdx-co-minimize-ico" aria-hidden="true">&#x2015;</span><span class="pdx-co-minimize-label">Minimize</span></button>' +
            '<button type="button" class="pdx-co-btn pdx-co-btn-sm pdx-co-playback" data-co="playback-pause" aria-pressed="false" aria-label="Pause Compass speaking" title="Pause: pause what Compass is saying (tap again to resume)"><span class="pdx-co-playback-ico" aria-hidden="true"></span><span class="pdx-co-playback-label">Pause</span></button>' +
            '<button type="button" class="pdx-co-btn pdx-co-btn-sm pdx-co-chat-pause" data-co="pause" aria-pressed="false" aria-label="End Compass session" title="End session: stop Compass speaking and listening until you start it again"><span class="pdx-co-conn-ico" aria-hidden="true"></span><span class="pdx-co-conn-label">End session</span></button>' +
            '<button type="button" class="pdx-co-settings-link pdx-co-settings-btn" data-co="profile">Compass Profile</button>' +
            '<button type="button" class="pdx-co-gap-trigger" data-co="gap-open" aria-expanded="false" aria-controls="pdx-co-gap-label">Didn&apos;t find what you needed?</button>' +
            '<span class="pdx-co-budget" hidden></span>' +
          '</div>' +
        '</div>' +
        '<div class="pdx-co-profile" hidden aria-label="Compass Profile">' +
          '<div class="pdx-co-profile-banner">' +
            '<picture class="pdx-co-profile-emblem" aria-hidden="true">' +
              '<source srcset="/assets/compass-truth-north.webp" type="image/webp" />' +
              '<img src="/assets/compass-truth-north.png" alt="" width="64" height="64" decoding="async" />' +
            '</picture>' +
            '<div>' +
              '<h3 class="pdx-co-profile-title">Compass Profile</h3>' +
              '<p class="pdx-co-profile-sub">Bound by Truth &middot; Neutral civic guide, live page spotlight, ZIP-to-reps, and hands-free voice. Never saves without your click.</p>' +
            '</div>' +
          '</div>' +
          '<div class="pdx-co-profile-card">' +
            '<div class="pdx-co-profile-row-head"><span>Compass allowance</span><span class="pdx-co-profile-quota-txt"></span></div>' +
            '<div class="pdx-co-quota-track" aria-hidden="true"><div class="pdx-co-quota-fill pdx-co-profile-quota-fill"></div></div>' +
            '<p class="pdx-co-profile-status pdx-co-profile-quota-status" role="status"></p>' +
            '<details class="pdx-co-profile-details"><summary>See details</summary>' +
            '<p class="pdx-co-profile-hint pdx-co-profile-quota-detail"></p>' +
            '<p class="pdx-co-profile-hint pdx-co-profile-quota-disclosure" hidden></p>' +
            '<p class="pdx-co-profile-hint">If reached, manual browsing stays 100% open. Top-off packs never expire and are used only after your allowance runs out, up to 200 pack credits a day.</p>' +
            '</details>' +
          '</div>' +
          '<div class="pdx-co-profile-card">' +
            '<span class="pdx-co-profile-label">Movement &amp; Presence</span>' +
            '<div class="pdx-co-roam-seg" role="group" aria-label="Compass movement mode">' +
              '<button type="button" class="pdx-co-seg-btn" data-co-roam="roam" aria-pressed="true">Active Roaming</button>' +
              '<button type="button" class="pdx-co-seg-btn" data-co-roam="dock" aria-pressed="false">Fixed Side-Dock</button>' +
            '</div>' +
            '<p class="pdx-co-profile-hint">Active Roaming glides beside items and yields when you scroll or type. Side-Dock parks still on the edge until clicked.</p>' +
            '<label class="pdx-co-p-check"><input type="checkbox" data-p-setting="screenGuide" /> <span>Live spotlight &amp; smooth scroll</span></label>' +
            '<label class="pdx-co-p-check"><input type="checkbox" data-p-setting="reducedMotion" /> <span>Reduced motion</span></label>' +
          '</div>' +
          '<div class="pdx-co-profile-card">' +
            '<span class="pdx-co-profile-label">Voice &amp; Concierge</span>' +
            '<div class="pdx-co-p-field"><label for="pdx-co-p-voice">Voice</label>' +
              '<select id="pdx-co-p-voice" data-p-setting="voicePreset">' +
                '<option value="british_concierge">British Concierge</option>' +
                '<option value="warm_guide">Warm Guide</option>' +
                '<option value="clear_anchor">Clear Anchor</option>' +
                '<option value="text_only">Text-only</option>' +
              '</select></div>' +
            '<div class="pdx-co-p-field"><label for="pdx-co-p-speed">Speed</label>' +
              '<select id="pdx-co-p-speed" data-p-setting="voiceSpeed">' +
                '<option value="calm">Calm</option><option value="normal">Normal</option><option value="brisk">Brisk</option>' +
              '</select></div>' +
            '<label class="pdx-co-p-check"><input type="checkbox" data-p-setting="voiceAutoSpeak" /> <span>Auto-speak replies (hands-free loop)</span></label>' +
            '<div class="pdx-co-p-field"><label for="pdx-co-p-depth">Replies</label>' +
              '<select id="pdx-co-p-depth" data-p-setting="replyDepth">' +
                '<option value="brief">Plain &amp; Brief</option><option value="deep">Deep Dive</option>' +
              '</select></div>' +
            '<label class="pdx-co-p-check"><input type="checkbox" data-p-setting="citeSources" /> <span>Always cite official quotes &amp; bills</span></label>' +
            '<label class="pdx-co-p-check"><input type="checkbox" data-p-setting="largeText" /> <span>Larger text</span></label>' +
          '</div>' +
          '<div class="pdx-co-profile-foot">' +
            '<button type="button" class="pdx-co-btn pdx-co-btn-gold pdx-co-btn-sm" data-co="chat-view">&larr; Back to Chat</button>' +
            '<button type="button" class="pdx-co-btn pdx-co-btn-sm" data-co="preview-voice">&#128266; Test Voice</button>' +
            '<a class="pdx-co-settings-link" href="/compass.html#settings">Full Compass page &rarr;</a>' +
          '</div>' +
          '<p class="pdx-co-profile-status" role="status" aria-live="polite"></p>' +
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
      rose: el.querySelector('.pdx-co-rose'),
      chatBody: el.querySelector('.pdx-co-chat-body'),
      profile: el.querySelector('.pdx-co-profile'),
      profileToggle: el.querySelector('.pdx-co-profile-toggle'),
      wtPicker: el.querySelector('.pdx-co-wt-picker'),
      wtToggle: el.querySelector('[data-co="walkthroughs"]'),
      gapBox: el.querySelector('.pdx-co-gap-submit'),
      gapForm: el.querySelector('.pdx-co-gap-form'),
      gapLabel: el.querySelector('#pdx-co-gap-label'),
      gapNote: el.querySelector('.pdx-co-gap-note'),
      gapTrigger: el.querySelector('[data-co="gap-open"]'),
      gapHp: el.querySelector('.pdx-co-gap-hp'),
      profileQuotaTxt: el.querySelector('.pdx-co-profile-quota-txt'),
      profileQuotaFill: el.querySelector('.pdx-co-profile-quota-fill'),
      profileStatus: el.querySelector('.pdx-co-profile-status')
    };
    ui.hello.textContent = HELLO;
    ui.intro.textContent = INTRO;
    ui.question.textContent = QUESTION;

    wireOverlayEvents();
    wireViewport();
    avoidCollisions();
    setOrbState('idle');
    scheduleBlink();
    scheduleSaccade();
    return el;
  }

  /* Lift above the homepage alignment launcher if it is visible bottom-right. */
  function avoidCollisions() {
    if (!ui) return;
    {
      // Only a real PolitiDex bottom bar lifts the resting FAB. Generic fixed
      // bottom elements (such as the Netlify Deploy Preview "Collaborate / Log in"
      // drawer) are ignored, so the FAB stays anchored at the bottom-right.
      try {
        var barD = politidexBottomBarHeight();
        ui.root.style.setProperty('--pdx-co-lift', barD ? (barD + 8) + 'px' : '0px');
        if (barD) return;
      } catch (e) {}
    }
    try {
      var fab = doc.getElementById('align-fab');
      var lift = 0;
      if (fab) {
        var cs = root.getComputedStyle(fab);
        var r = fab.getBoundingClientRect();
        // Only a launcher that is actually floating in the viewport's bottom-right
        // corner lifts the Compass. The homepage #align-fab is position: relative
        // and sits in the page flow, so its rect can be far below the fold while
        // still passing the old right/bottom test, which lifted the resting
        // Compass ~56px too high on phones.
        var floating = cs.position === 'fixed' || cs.position === 'sticky';
        var inView = r.top < root.innerHeight && r.bottom > 0;
        if (floating && inView && cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0 && r.height > 0 &&
            r.right > root.innerWidth - 260 && r.bottom > root.innerHeight - 200) {
          lift = Math.min(Math.ceil(r.height + 12), 56);
        }
      }
      ui.root.style.setProperty('--pdx-co-lift', lift + 'px');
    } catch (e) {}
  }

  /* Speech-only text cleanup: visible text is never changed by this.
     - [Name](/p/slug) → Name; bare (/p/slug) or /p/slug routes are dropped so TTS
       never reads a URL slug aloud.
     - "PolitiDex" is spoken as "Po-lit-e-Dex", the pronunciation Colt
       approved from the voice samples (Dec 21). Visible text
       stays "PolitiDex". */
  function formatForSpeech(text) {
    var t = plainCompassText(text);
    t = t.replace(/\[([^\]\n]+)\]\(\s*\/[^)\s]*\s*\)/g, '$1');
    t = t.replace(/\(\s*\/(?:p|b|bill|bills|find|reps|voice|education|learn|ballot|me|compare|issues?)(?:\/[A-Za-z0-9_.%-]+)*\/?\s*\)/g, '');
    t = t.replace(/(^|[\s(\[{"'])\/(?:p|b|bill)\/[A-Za-z0-9_.%-]+\/?/g, '$1');
    t = t.replace(/\(\s*\/sunlight[A-Za-z0-9_\/.%-]*(?:#[A-Za-z0-9_-]+)?\s*\)/g, '');
    t = t.replace(/(^|[\s(\[{"'])\/sunlight(?:[\/-][A-Za-z0-9_.%-]+)*\/?(?:#[A-Za-z0-9_-]+)?/g, '$1');
    t = t.replace(/\bpoliti\s*dex\b/gi, 'Po-lit-e-Dex');
    return t.replace(/[ \t]{2,}/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
  }

  /* Safe inline links for PolitiDex relative paths in Compass replies
     (e.g. /p/bmoore, (/p/lee), /bills, /find). Builds text nodes + <a>
     elements only; never assigns innerHTML from reply text. */
  var INLINE_PATH_RE = /(^|[\s(\[{"'])(\/(?:p|b|bill|bills|find|voice|education|learn|ballot|me|compare|issues?|terms|privacy|district|vote|committee)(?:\/[A-Za-z0-9_-]+)*\/?)(?=$|[\s)\]}"'.,;:!?])/g;
  var SAFE_HREF_RE = /^\/[a-z0-9\/_-]+$/i;
  function repMiniCard(slug, name) {
    var a = doc.createElement('a');
    a.className = 'pdx-co-repcard';
    a.setAttribute('href', '/p/' + encodeURIComponent(slug));
    a.setAttribute('data-rep', slug);
    var rec = null;
    try { rec = root.CMP_DATA && root.CMP_DATA[slug]; } catch (e) {}
    var label = name || (rec && rec.name) || slug.replace(/[_-]+/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    if (rec && rec.photo) {
      var img = doc.createElement('img');
      img.className = 'pdx-co-repcard-photo';
      img.src = rec.photo; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async';
      a.appendChild(img);
    } else {
      var ph = doc.createElement('span');
      ph.className = 'pdx-co-repcard-photo pdx-co-repcard-photo--empty';
      ph.setAttribute('aria-hidden', 'true');
      ph.textContent = '\u{1F3DB}';
      a.appendChild(ph);
    }
    var body = doc.createElement('span');
    body.className = 'pdx-co-repcard-body';
    var nm = doc.createElement('span');
    nm.className = 'pdx-co-repcard-name';
    nm.textContent = label;
    body.appendChild(nm);
    var sub = rec && rec.office ? rec.office + (rec.state ? ' \u00b7 ' + rec.state : '') : 'See their record';
    var sb = doc.createElement('span');
    sb.className = 'pdx-co-repcard-sub';
    sb.textContent = sub;
    body.appendChild(sb);
    a.appendChild(body);
    var go = doc.createElement('span');
    go.className = 'pdx-co-repcard-go';
    go.setAttribute('aria-hidden', 'true');
    go.textContent = '\u203a';
    a.appendChild(go);
    return a;
  }

  // Markdown rep links [Name](/p/slug), "Name (/p/slug)" and bare /p/slug → compact rep cards.
  var REP_REF_RE = /\[([^\]\n]+)\]\(\s*\/p\/([A-Za-z0-9_-]+)\/?\s*\)|([A-Z][\w.'\u2019-]*(?:\s+[A-Z][\w.'\u2019-]*){0,3})\s*\(\s*\/p\/([A-Za-z0-9_-]+)\/?\s*\)|(^|[\s(\[{"'])\/p\/([A-Za-z0-9_-]+)\/?/g;
  function appendLinkedText(container, text) {
    var str = String(text == null ? '' : text);
    var last = 0;
    var rm;
    var pieces = [];
    REP_REF_RE.lastIndex = 0;
    while ((rm = REP_REF_RE.exec(str))) {
      var start = rm.index, end = rm.index + rm[0].length, pre = '', slug, name = '';
      if (rm[2]) { slug = rm[2]; name = rm[1]; }
      else if (rm[4]) { slug = rm[4]; name = rm[3]; }
      else { slug = rm[6]; pre = rm[5] || ''; start += pre.length; }
      pieces.push({ start: start, end: end, slug: slug, name: name });
      if (rm[0].length === 0) REP_REF_RE.lastIndex++;
    }
    if (pieces.length) {
      pieces.forEach(function (pc) {
        if (pc.start > last) appendPlainLinkedText(container, str.slice(last, pc.start));
        container.appendChild(repMiniCard(pc.slug, pc.name));
        last = pc.end;
      });
      if (last < str.length) appendPlainLinkedText(container, str.slice(last));
      return;
    }
    appendPlainLinkedText(container, str);
  }
  // Allowlist: https only, no credentials or port, host is a .gov domain.
  function isOfficialSourceHref(href) {
    var m = /^https:\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)*\.gov)(?:[\/?#][^\s]*)?$/i.exec(String(href || ''));
    return !!m;
  }
  var MD_LINK_RE = /\[([^\]\n]+)\]\(\s*((?:\/|https:\/\/)[^)\s]*)\s*\)/g;
  function appendPlainLinkedText(container, text) {
    var str = String(text == null ? '' : text);
    var mdLast = 0;
    var md;
    var sawMd = false;
    MD_LINK_RE.lastIndex = 0;
    while ((md = MD_LINK_RE.exec(str))) {
      sawMd = true;
      if (md.index > mdLast) appendBareLinkedText(container, str.slice(mdLast, md.index));
      var href = md[2];
      // Official-source links (FEC, Congress, GovInfo, other .gov sites) open in a new tab.
      if (/^https:\/\//i.test(href)) {
        if (isOfficialSourceHref(href)) {
          var ext = doc.createElement('a');
          ext.className = 'pdx-co-inline-link pdx-co-external-link';
          ext.setAttribute('href', href);
          ext.setAttribute('target', '_blank');
          ext.setAttribute('rel', 'noopener noreferrer');
          ext.textContent = md[1];
          container.appendChild(ext);
        } else {
          container.appendChild(doc.createTextNode(md[1]));
        }
        mdLast = md.index + md[0].length;
        continue;
      }
      // Bill files (/b/<sitting>/<number>) carry dots and %20, e.g. /b/119/H.R.%204405.
      var billHref = typeof canonicalCompassBillFileRoute === 'function' ? canonicalCompassBillFileRoute(href) : '';
      if (billHref || (/^\/[a-z0-9\/_-]+(?:\?[a-z0-9_=&%-]+)?(?:#[a-z0-9_-]+)?$/i.test(href) && href.indexOf('//') !== 0)) {
        var mda = doc.createElement('a');
        mda.className = 'pdx-co-inline-link' + (billHref ? ' pdx-co-bill-link' : '');
        if (billHref) href = billHref;
        mda.setAttribute('href', enrichFindHref(href));
        if (/^\/sunlight/i.test(href)) mda.setAttribute('data-sunlight-link', '1');
        mda.textContent = md[1];
        container.appendChild(mda);
      } else {
        container.appendChild(doc.createTextNode(md[1]));
      }
      mdLast = md.index + md[0].length;
    }
    if (sawMd) {
      if (mdLast < str.length) appendBareLinkedText(container, str.slice(mdLast));
      return;
    }
    appendBareLinkedText(container, str);
  }
  function appendBareLinkedText(container, text) {
    var str = String(text == null ? '' : text);
    var last = 0;
    var m;
    INLINE_PATH_RE.lastIndex = 0;
    while ((m = INLINE_PATH_RE.exec(str))) {
      var pre = m[1] || '';
      var path = m[2];
      var pathStart = m.index + pre.length;
      if (pathStart > last) container.appendChild(doc.createTextNode(str.slice(last, pathStart)));
      if (SAFE_HREF_RE.test(path) && path.indexOf('//') !== 0) {
        var a = doc.createElement('a');
        a.className = 'pdx-co-inline-link';
        a.setAttribute('href', enrichFindHref(path));
        a.textContent = path;
        container.appendChild(a);
      } else {
        container.appendChild(doc.createTextNode(path));
      }
      last = pathStart + path.length;
      if (m[0].length === 0) INLINE_PATH_RE.lastIndex++;
    }
    if (last < str.length) container.appendChild(doc.createTextNode(str.slice(last)));
  }

  function appendMessage(role, text) {
    if (!ui || !ui.log || !text) return;
    if (!restoringChat && !ui.log.children.length) restoreChat();
    // Shared history with the Eye: remember what the visitor asked Compass, and
    // open the reply with what they were just looking at or searching.
    if (!restoringChat && role === 'user') {
      try { if (root.PDXSharedHistory) root.PDXSharedHistory.record({ kind: 'compass', label: String(text).slice(0, 140) }); } catch (e) {}
    }
    if (!restoringChat && role === 'compass' && sharedHistoryContextPending) {
      sharedHistoryContextPending = false;
      try {
        var ctxLine = root.PDXSharedHistory ? root.PDXSharedHistory.contextLine() : '';
        if (ctxLine && String(text).indexOf(ctxLine) !== 0) text = ctxLine + '\n' + text;
      } catch (e) {}
    }
    if (!restoringChat && role === 'user') sharedHistoryContextPending = true;
    // Any new visitor message supersedes a claim check still waiting on
    // /api/claim-resolve, so a slow receipt never lands under a newer turn.
    if (role === 'user' && !restoringChat) claimTurnSeq++;
    var d = doc.createElement('div');
    d.className = 'pdx-co-msg pdx-co-msg-' + role;
    if (role === 'compass') {
      // Bill choice replies list one bill link per line.
      d.classList.toggle('pdx-co-msg-lines', String(text).indexOf('\n') !== -1);
      appendLinkedText(d, text);
      if (typeof setTopStripLine === 'function') setTopStripLine(text);
    } else d.textContent = text;
    ui.log.appendChild(d);
    ui.log.scrollTop = ui.log.scrollHeight;
    if (!restoringChat) saveChat();
  }

  function logSpokenText(text) {
    if (!ui || !ui.log || !text) return;
    var line = String(text).trim();
    if (!line) return;
    try {
      restoreChat();
      var norm = function (v) {
        return String(v || '').toLowerCase().replace(/po-lit-e-dex/g, 'politidex')
          .replace(/[^a-z0-9]+/g, ' ').trim();
      };
      var bare = function (v) {
        return typeof formatForSpeech === 'function' ? formatForSpeech(v) : String(v || '');
      };
      var target = norm(bare(line));
      var children = ui.log.children;
      for (var i = children.length - 1; i >= 0; i--) {
        var d = children[i];
        if (d.classList.contains('pdx-co-msg-user')) break;
        if (!d.classList.contains('pdx-co-msg-compass')) continue;
        var existing = norm(bare(d.textContent));
        if (existing && target && (' ' + existing + ' ').indexOf(' ' + target + ' ') !== -1) {
          saveChat();
          return;
        }
      }
      // Shared context was already attached to the written reply, if any.
      var pendingContext = sharedHistoryContextPending;
      sharedHistoryContextPending = false;
      try { appendMessage('compass', line.replace(/Po-lit-e-Dex/gi, 'PolitiDex')); }
      finally { sharedHistoryContextPending = pendingContext; }
    } catch (e) {}
  }

  var restoringChat = false;
  var sharedHistoryContextPending = false;
  (function loadSharedHistory() {
    if (root.PDXSharedHistory || typeof doc.createElement !== 'function' || doc.getElementById('pdx-shared-history-js')) return;
    var sc = doc.createElement('script');
    sc.id = 'pdx-shared-history-js';
    sc.src = '/pdx-shared-history.js';
    sc.defer = true;
    (doc.head || doc.documentElement).appendChild(sc);
  })();
  (function loadCompassHistory() {
    if (root.PDXCompassHistory || typeof doc.createElement !== 'function' || doc.getElementById('pdx-compass-history-js')) return;
    var sc = doc.createElement('script');
    sc.id = 'pdx-compass-history-js';
    sc.src = '/compass-history.js';
    sc.defer = true;
    (doc.head || doc.documentElement).appendChild(sc);
  })();
  // Chat history lives for the browser session only (sessionStorage): it follows
  // the visitor from page to page during the visit and is gone when they leave.
  // Signed-in accounts also keep it server-side (compass-history.js).
  function chatStore() { try { return root.sessionStorage || null; } catch (e) { return null; } }
  // Older builds saved this chat in localStorage. Move it into this session
  // once, then remove it so no chat stays on the device.
  try {
    var legacyChat = ls() && ls().getItem(CHAT_KEY);
    if (legacyChat !== null && legacyChat !== undefined) {
      if (chatStore() && !chatStore().getItem(CHAT_KEY)) chatStore().setItem(CHAT_KEY, legacyChat);
      ls().removeItem(CHAT_KEY);
    }
  } catch (e) {}
  function saveChat() {
    try {
      if (!ui || !ui.log || !chatStore()) return;
      var items = Array.prototype.slice.call(ui.log.children).slice(-40).map(function (d) {
        var role = d.className.replace('pdx-co-msg pdx-co-msg-', '');
        if (role === 'compass pdx-co-msg-ack' && d.getAttribute('data-compass-ack-spoken') === '1') role = 'compass';
        return { role: role, text: d.textContent };
      });
      chatStore().setItem(CHAT_KEY, JSON.stringify(items));
    } catch (e) {}
  }
  function restoreChat() {
    try {
      var raw = chatStore() && chatStore().getItem(CHAT_KEY);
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
    if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
  }

  function cancelActiveTourForQuery() {
    if (typeof tourActive !== 'undefined' && tourActive) {
      try { finishTourReturn(); } catch (e) {}
    }
    try { clearTourAdvance(); } catch (e) {}
    try { cancelIntro(true); } catch (e) {}
    try { stopClip(); } catch (e) {}
  }

  /* ── Back-button / swipe-back sentinel (Colt, Dec 31 2026) ───────────────
     When Compass is open (expanded overlay/welcome or actively guiding a page),
     browser/phone Back (Android back gesture, iOS swipe-back) collapses Compass
     to its docked state instead of leaving PolitiDex. When already minimized,
     Back follows normal in-site history. Cleaned up on normal close so the
     history stack never grows and repeated opens never stack entries. */
  var compassBackSentinel = false;
  var compassBackPopping = false;
  var compassBackPopTimer = null;

  function isCompassExpandedOrGuiding() {
    if (!ui) return false;
    var chatOpen = ui.chat && !ui.chat.hidden;
    var welcomeShown = ui.welcome && !ui.welcome.hidden;
    var guiding = ui.root && (ui.root.getAttribute('data-compass-pointing') === 'true' || ui.root.getAttribute('data-compass-guided') === 'active');
    return !!(chatOpen || welcomeShown || guiding);
  }

  function pushCompassBackSentinel() {
    if (compassBackSentinel) return;
    try {
      if (!root.history || typeof root.history.pushState !== 'function') return;
      if (root.history.state && root.history.state.pdxCompassOpen === true) {
        compassBackSentinel = true;
        return;
      }
      var nextState = Object.assign({}, (root.history.state && typeof root.history.state === 'object') ? root.history.state : {}, { pdxCompassOpen: true });
      root.history.pushState(nextState, '', root.location.href);
      compassBackSentinel = true;
    } catch (e) {}
  }

  function clearCompassBackSentinel(fromPopstate) {
    if (!compassBackSentinel) return;
    compassBackSentinel = false;
    if (fromPopstate) return;
    try {
      if (root.history && root.history.state && root.history.state.pdxCompassOpen === true && typeof root.history.back === 'function') {
        compassBackPopping = true;
        if (compassBackPopTimer) clearTimeout(compassBackPopTimer);
        compassBackPopTimer = setTimeout(function () { compassBackPopping = false; compassBackPopTimer = null; }, 500);
        root.history.back();
      }
    } catch (e) { compassBackPopping = false; }
  }

  try {
    root.addEventListener('popstate', function () {
      if (compassBackPopping) {
        compassBackPopping = false;
        if (compassBackPopTimer) { clearTimeout(compassBackPopTimer); compassBackPopTimer = null; }
        return;
      }
      if (typeof tourActive !== 'undefined' && tourActive) {
        compassBackSentinel = false;
        tourOwnsBackSentinel = false;
        skipWelcomeTour();
        return;
      }
      if (!compassBackSentinel && !isCompassExpandedOrGuiding()) return;
      compassBackSentinel = false;
      try { if (glimpseEl) glimpseEl.hidden = true; } catch (e) {}
      try { if (typeof returnPointingEmblemHome === 'function') returnPointingEmblemHome(); } catch (e) {}
      try { sitBack(true); } catch (e) {}
    });
  } catch (e) {}

    function showChat(opts) {
    if (!ui) return;
    opts = opts || {};
    if (handoffTimer) { clearTimeout(handoffTimer); handoffTimer = null; }
    cancelActiveTourForQuery();
    markWelcomed(true);
    ui.welcome.hidden = true;
    ui.chat.hidden = false;
    inPlaceVoice = false;
    if (glimpseEl) glimpseEl.hidden = true;
    try { clearCompassUnreadReply(); } catch (e) {}
    setDrawerView(opts.view === 'profile' ? 'profile' : 'chat');
    ui.root.setAttribute('data-mode', 'chat');
    ui.orb.setAttribute('aria-expanded', 'true');
    // Restore the saved conversation BEFORE the default greeting, and only greet
    // when there is nothing to restore (fixes the cross-page chat reset).
    restoreChat();
    if (!ui.log.children.length) {
      appendMessage('compass', HELLO + ' ' + QUESTION);
    }
    markChatSessionOpen(true);
    markCompassMinimized(false);
    if (compassSheetMinimized) setCompassSheetMinimized(false);
    ensureController();
    if (opts.focus && !isMobileLayout()) { try { ui.input.focus({ preventScroll: true }); } catch (e) { try { ui.input.focus(); } catch (e2) {} } }
    if (opts.mic) toggleMic();
    autoGrowInput();
    syncDrawerToViewport();
    if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
    if (typeof pushCompassBackSentinel === 'function') pushCompassBackSentinel();
  }

  function sitBack(fromPopstate) {
    if (!ui) return;
    if (handoffTimer) { clearTimeout(handoffTimer); handoffTimer = null; }
    cancelIntro(true);
    if (heroActive || heroEl) dockHero(true);
    stopMiniPageTour(false);
    clearHighlight();
    ui.welcome.hidden = true;
    ui.chat.hidden = true;
    ui.root.setAttribute('data-mode', 'idle');
    ui.orb.setAttribute('aria-expanded', 'false');
    markWelcomed(true);
    var keepListening = !micMuted() && !firstIntroLocked && !micButtonLocked() && (voiceLoop || recorderActive());
    if (keepListening) {
      inPlaceVoice = true;
      if (!voiceLoop) startInPlaceListening();
      else if (state !== 'speaking' && state !== 'thinking') setState('listening');
    } else {
      stopMic(true);
      stopVoiceLoop();
      // Minimizing while Compass is still working keeps the thinking state so
      // the minimized button can show its working animation.
      if (!andrewActive && !andrewIsPlaying() && !clipIsPlaying() && !(compassTurnPending && state === 'thinking')) setState('idle');
    }
    try { ensureDockControls(); syncDockControls(); } catch (e) {}
    try { syncCompassMinimizedActivity(); } catch (e) {}
    syncDrawerToViewport();
    if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
    try { placeDockControls(); } catch (e) {}
    if (!emblemOut && (!ui || ui.root.getAttribute('data-compass-pointing') !== 'true')) {
      if (typeof clearCompassBackSentinel === 'function') clearCompassBackSentinel(fromPopstate === true);
    }
  }

  var speakSeq = 0;
  var activeUtterance = null;
  var speakDelayTimer = null;
  var speakResumeTimer = null;


  /* ══ Live chat replies in the intro's Andrew voice (Compass fix #4) ═══════
     Colt's Dec 21 phone test: the welcome intro (pre-rendered
     en-US-AndrewNeural clip) played, then every later reply was silent, both
     on the same page and after Compass navigated. Root cause: live replies
     were spoken with the browser's speechSynthesis, and (a) typed turns never
     called speak() at all (handleResult/executeClientNavigation only spoke
     when the question came from the mic), (b) on phones speechSynthesis that
     starts after the async reply lands is refused or stuck paused, and (c) a
     full page navigation kills any in-flight speech, while the destination
     page never spoke the carried-over reply. speechSynthesis also picks a
     system voice, which is female on many phones.
     Fix: replies are fetched from /api/compass-tts (same en-US-AndrewNeural
     voice as the intro clips) and played through one HTMLAudioElement that is
     unlocked on the visitor's first tap (Send / Talk / orb). Every reply is
     spoken unless voice is muted. When Compass navigates, the reply (or a
     short arrival line) is carried in sessionStorage and spoken on arrival. */
  var ANDREW_TTS_URL = '/api/compass-tts?text=';
  var andrewEl = null;
  var andrewUnlocked = false;
  var andrewSeq = 0;
  var andrewActive = false;
  var andrewUrl = null;
  var andrewGestureAt = 0;
  var andrewPendingGesture = null;
  var SPEAK_CARRY_KEY = 'pdx_compass_speak_next';

  function ensureAndrewEl() {
    if (andrewEl || typeof root.Audio !== 'function') return andrewEl;
    try {
      andrewEl = new root.Audio();
      andrewEl.preload = 'auto';
      andrewEl.setAttribute('playsinline', '');
    } catch (e) { andrewEl = null; }
    return andrewEl;
  }
  // Prime each output element synchronously inside the visitor's gesture.
  // Never pause or replace a real reply that started after this silent primer.
  var audioPrimers = [];
  function primeOutputElement(a, busy) {
    if (!a || busy) return;
    var primer = null;
    for (var i = 0; i < audioPrimers.length; i++) if (audioPrimers[i].el === a) primer = audioPrimers[i];
    if (primer && (primer.pending || primer.unlocked)) return;
    if (a.src && a.src.indexOf('data:audio/wav') !== 0 && !a.ended &&
        !(a === andrewEl && !andrewActive && !andrewUnlocked)) return;
    if (!a.paused) return;
    if (!primer) {
      primer = { el: a, pending: false, unlocked: false };
      audioPrimers.push(primer);
    }
    try {
      if (!a.src || a.ended || (a === andrewEl && !andrewActive && !andrewUnlocked && a.src.indexOf('data:audio/wav') !== 0)) a.src = SILENT_WAV;
      a.muted = false;
      a.volume = 1;
      primer.pending = true;
      var silentSrc = a.src;
      var finish = function () {
        primer.pending = false;
        primer.unlocked = true;
        // A real clip or reply may now own this element.
        if (a.src === silentSrc) {
          try { a.pause(); } catch (e) {}
        }
        if (a === andrewEl && a.src === silentSrc) andrewUnlocked = true;
      };
      var pr = a.play();
      if (pr && pr.then) pr.then(finish).catch(function () { primer.pending = false; });
      else finish();
    } catch (e) { if (primer) primer.pending = false; }
  }

  // Call inside a user gesture: unlock the reply audio element for later plays.
  function unlockAndrewAudio() {
    andrewGestureAt = Date.now();
    if (andrewPendingGesture) {
      var pend = andrewPendingGesture;
      andrewPendingGesture = null;
      if (!voiceMuted()) {
        try { pend(); } catch (e) {}
        return;
      }
    }
    var a = ensureAndrewEl();
    if (!a) return;
    if (!andrewUnlocked && !andrewActive) primeOutputElement(a, false);
    try {
      if (typeof turnAckEl !== 'undefined') primeOutputElement(ensureTurnAckEl(), !!(turnAckState && turnAckState.speaking));
      if (typeof clipEl !== 'undefined') primeOutputElement(ensureClipEl(), !!clipActive);
    } catch (e) {}
    try {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (AC) {
        if (!unlockCtx) unlockCtx = new AC();
        if (unlockCtx.state !== 'running' && unlockCtx.state !== 'closed' && unlockCtx.resume) {
          var rp = unlockCtx.resume();
          if (rp && rp.catch) rp.catch(function () {});
        }
      }
    } catch (e) {}
  }
  function andrewIsPlaying() {
    if (typeof andrewBufferSource !== 'undefined' && andrewActive && andrewBufferSource) return true;
    return !!(andrewActive && andrewEl && !andrewEl.paused && !andrewEl.ended);
  }
  var andrewDoneTimer = null;
  function clearAndrewDoneTimer() {
    if (andrewDoneTimer) { clearTimeout(andrewDoneTimer); andrewDoneTimer = null; }
  }
  function stopAndrew() {
    clearAndrewDoneTimer();
    if (typeof stopAndrewBuffer === 'function') stopAndrewBuffer();
    try { if (typeof andrewKaraokeStop === 'function') andrewKaraokeStop(); } catch (e) {}
    andrewSeq++;
    andrewActive = false;
    if (andrewEl) {
      try { andrewEl.onended = null; andrewEl.onerror = null; andrewEl.pause(); } catch (e) {}
    }
    if (andrewUrl) { try { URL.revokeObjectURL(andrewUrl); } catch (e) {} andrewUrl = null; }
  }
  function pauseRecognitionForSpeechSafe() {
    try { if (typeof pauseRecognitionForSpeech === 'function') pauseRecognitionForSpeech(); } catch (e) {}
  }

  // Colt, Jan 1 2027: minimizing Compass (bottom panel / side dock) must not
  // silence it. Speech stops only on Stop voice, a new prompt, or closing
  // Compass, so the minimized panel is not treated as a muted state.
  function isCompassMinimizedState() {
    return false;
  }

  // Short requests start speaking sooner and recover better from upstream
  // connection resets than one long text-to-speech request.
  function splitAndrewText(text) {
    var max = 180;
    var parts = [];
    var sentences = String(text || '').match(/[^.!?]+(?:[.!?]+["')\]]*|$)|[.!?]+/g) || [String(text || '')];
    var current = '';
    function pushCurrent() {
      if (current.trim()) parts.push(current.trim());
      current = '';
    }
    sentences.forEach(function (sentence) {
      sentence = sentence.trim();
      if (!sentence) return;
      if (current && current.length + 1 + sentence.length > max) pushCurrent();
      while (sentence.length > max) {
        var cut = sentence.lastIndexOf(' ', max);
        if (cut < max / 2) cut = max;
        parts.push(sentence.slice(0, cut).trim());
        sentence = sentence.slice(cut).trim();
      }
      if (sentence) current += (current ? ' ' : '') + sentence;
    });
    pushCurrent();
    return parts;
  }

  function fetchAndrewChunk(text, seq) {
    function attempt(n) {
      return Promise.resolve().then(function () {
        if (seq !== andrewSeq) throw new Error('superseded');
        var controller = typeof root.AbortController === 'function' ? new root.AbortController() : null;
        var options = { credentials: 'same-origin' };
        if (controller) options.signal = controller.signal;
        return new Promise(function (resolve, reject) {
          var timer = setTimeout(function () {
            if (controller) { try { controller.abort(); } catch (e) {} }
            reject(new Error('tts timeout'));
          }, 9000);
          Promise.resolve().then(function () {
            return root.fetch(ANDREW_TTS_URL + encodeURIComponent(text), options);
          }).then(function (r) {
            if (!r.ok) throw new Error('tts ' + r.status);
            var ct = r.headers && typeof r.headers.get === 'function' ? r.headers.get('content-type') : '';
            if (ct && !/audio|octet-stream/i.test(ct)) throw new Error('tts invalid content');
            return r.blob();
          }).then(function (blob) {
            if (!blob || !blob.size) throw new Error('empty');
            clearTimeout(timer);
            resolve(blob);
          }).catch(function (e) { clearTimeout(timer); reject(e); });
        });
      }).catch(function (e) {
        if (seq !== andrewSeq || n >= 1) throw e;
        return new Promise(function (resolve) { setTimeout(resolve, 350); }).then(function () { return attempt(n + 1); });
      });
    }
    // Attach a handler immediately because later chunks may fail before they play.
    var promise = attempt(0);
    promise.catch(function () {});
    return promise;
  }

  var andrewBufferSource = null;
  function stopAndrewBuffer() {
    if (!andrewBufferSource) return;
    var source = andrewBufferSource;
    andrewBufferSource = null;
    try { source.onended = null; source.stop(); } catch (e) {}
    try { source.disconnect(); } catch (e) {}
  }

  // Play text in Andrew's voice. Resolves via cb.onEnd / cb.onFail.
  function playAndrew(text, cb) {
    cb = cb || {};
    logSpokenText(text);
    if (compassDisconnected || isCompassMinimizedState()) { if (cb.onEnd) cb.onEnd(); return; }
    var a = ensureAndrewEl();
    if (!a || typeof root.fetch !== 'function') { if (cb.onFail) cb.onFail('no-audio'); return; }
    stopAndrew();
    // Echo gate: stop listening before Andrew's voice plays.
    try { if (typeof pauseRecognitionForSpeech === 'function') pauseRecognitionForSpeech(); } catch (e) {}
    var seq = andrewSeq;
    andrewActive = true;
    var spokenText = formatForSpeech(text).slice(0, 900);
    var parts = splitAndrewText(spokenText);
    if (!parts.length) { andrewActive = false; if (cb.onEnd) cb.onEnd(); return; }
    var requests = parts.map(function (part) { return fetchAndrewChunk(part, seq); });
    var started = false;
    var offsets = [0];

    function fail(index, reason) {
      if (seq !== andrewSeq) return;
      andrewActive = false;
      andrewPendingGesture = null;
      stopAndrewBuffer();
      try { a.pause(); } catch (e) {}
      if (state === 'speaking') setState('idle');
      if (cb.onFail) cb.onFail(String(reason && reason.message || reason), parts.slice(index).join(' '));
    }

    function playPart(index) {
      requests[index].then(function (blob) {
        // A superseded reply must not clear the active state of the reply now playing.
        if (seq !== andrewSeq) return;
        if (voiceMuted() || compassDisconnected || isCompassMinimizedState()) {
          andrewActive = false;
          if (state === 'speaking') setState('idle');
          if (cb.onEnd) cb.onEnd();
          return;
        }
        if (andrewUrl) { try { URL.revokeObjectURL(andrewUrl); } catch (e) {} }
        var url = URL.createObjectURL(blob);
        andrewUrl = url;
        a.src = url;
        a.muted = false;
        a.volume = 1;
        var ended = false;
        var watchdog = null;
        var usingWebAudio = false;
        var webAttempted = false;
        var lastTime = -1;
        var lastProgress = Date.now();

        function clearWatchdog() {
          if (watchdog) { clearInterval(watchdog); watchdog = null; }
        }
        function markStarted() {
          if (seq !== andrewSeq || ended) return;
          setState('speaking');
          if (!started) {
            started = true;
            andrewKaraokeStart(seq, spokenText);
            if (cb.onStart) cb.onStart();
          }
        }
        function silentStatus() {
          if (state === 'speaking' && !compassIsAudible()) setState('idle');
        }
        function finishPart(duration) {
          if (seq !== andrewSeq || ended) return;
          ended = true;
          clearWatchdog();
          stopAndrewBuffer();
          andrewPendingGesture = null;
          silentStatus();
          if (index + 1 < parts.length) {
            offsets[index + 1] = offsets[index] + (isFinite(duration) && duration > 0 ? duration : parts[index].split(/\s+/).length * 0.36);
            playPart(index + 1);
            return;
          }
          andrewActive = false;
          andrewKaraokeStop();
          if (state === 'speaking') setState('idle');
          if (cb.onEnd) cb.onEnd();
          resumeListeningAfterCompassAudio();
        }
        function partFailed(reason) {
          if (seq !== andrewSeq || ended) return;
          ended = true;
          clearWatchdog();
          andrewKaraokeStop();
          fail(index, reason);
        }
        function waitForTap(blocked) {
          if (seq !== andrewSeq || ended) return;
          clearWatchdog();
          silentStatus();
          andrewUnlocked = false;
          audioPrimers = audioPrimers.filter(function (p) { return p.el !== a; });
          andrewPendingGesture = function () {
            if (seq === andrewSeq && !ended) {
              webAttempted = false;
              tryPlay();
            }
          };
          if (blocked && cb.onBlocked) cb.onBlocked();
          else if (!cb.onBlocked) {
            try { setGlimpse('Tap anywhere to hear Compass.', 'muted', 7000); } catch (e) {}
          }
        }

        // An independent Web Audio output survives mobile audio-element stalls
        // after microphone use or a change of application state.
        function tryWebAudio(reason, autoplayBlocked) {
          if (seq !== andrewSeq || ended) return;
          clearWatchdog();
          try { a.pause(); } catch (e) {}
          silentStatus();
          var ctx = unlockCtx;
          if (webAttempted || !ctx || ctx.state !== 'running' || typeof blob.arrayBuffer !== 'function' || typeof ctx.decodeAudioData !== 'function') {
            if (autoplayBlocked) waitForTap(true);
            else partFailed(reason);
            return;
          }
          webAttempted = true;
          usingWebAudio = true;
          var decodeTimer = setTimeout(function () {
            if (seq !== andrewSeq || ended || andrewBufferSource) return;
            usingWebAudio = false;
            partFailed('web audio timeout');
          }, 4000);
          blob.arrayBuffer().then(function (data) {
            return new Promise(function (resolve, reject) {
              var result = ctx.decodeAudioData(data, resolve, reject);
              if (result && result.then) result.then(resolve, reject);
            });
          }).then(function (buffer) {
            clearTimeout(decodeTimer);
            if (seq !== andrewSeq || ended) return;
            if (voiceMuted()) { finishPart(0); return; }
            if (ctx.state !== 'running' || compassPaused) {
              usingWebAudio = false;
              waitForTap(true);
              return;
            }
            var source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);
            andrewBufferSource = source;
            source.onended = function () {
              if (andrewBufferSource !== source) return;
              andrewBufferSource = null;
              finishPart(buffer.duration);
            };
            source.start(0);
            if (ctx.state === 'running') markStarted();
            var startedAt = Date.now();
            watchdog = setInterval(function () {
              if (seq !== andrewSeq || ended) { clearWatchdog(); return; }
              if (compassPaused) { startedAt += 300; return; }
              if (ctx.state !== 'running' || Date.now() - startedAt > (buffer.duration + 4) * 1000) {
                stopAndrewBuffer();
                clearWatchdog();
                silentStatus();
                partFailed('web audio stopped');
                return;
              }
              if (state !== 'speaking') setState('speaking');
            }, 300);
          }).catch(function (e) {
            clearTimeout(decodeTimer);
            if (seq !== andrewSeq || ended) return;
            usingWebAudio = false;
            stopAndrewBuffer();
            silentStatus();
            if (autoplayBlocked) waitForTap(true);
            else partFailed(e || reason);
          });
        }

        a.onended = function () {
          if (seq !== andrewSeq || ended || usingWebAudio) return;
          finishPart(a.duration);
        };
        a.onerror = function () {
          if (seq !== andrewSeq || ended || usingWebAudio) return;
          if (a.src !== url) return;
          tryWebAudio('error', false);
        };
        a.onplaying = function () {
          if (seq !== andrewSeq || ended || usingWebAudio) return;
          if (a.src === url) markStarted();
        };
        a.ontimeupdate = function () {
          if (seq !== andrewSeq || ended || usingWebAudio) return;
          andrewKaraokeFromAudio();
          if (audibleMedia(a) && a.currentTime > 0 && state !== 'speaking' && !compassPaused) markStarted();
        };

        var tryPlay = function () {
          if (seq !== andrewSeq || ended || usingWebAudio) return;
          if (voiceMuted()) { finishPart(0); return; }
          if (typeof compassPaused !== 'undefined' && compassPaused) return;
          clearWatchdog();
          lastProgress = Date.now();
          lastTime = a.currentTime;
          watchdog = setInterval(function () {
            if (seq !== andrewSeq || ended || usingWebAudio) { clearWatchdog(); return; }
            if (compassPaused) { lastProgress = Date.now(); silentStatus(); return; }
            if (voiceMuted()) { clearWatchdog(); try { a.pause(); } catch (e) {} finishPart(0); return; }
            if (audibleMedia(a) && a.currentTime !== lastTime) {
              lastTime = a.currentTime;
              lastProgress = Date.now();
              if (state !== 'speaking') markStarted();
            } else {
              silentStatus();
              if (Date.now() - lastProgress >= 3500) tryWebAudio('playback stalled', false);
            }
          }, 350);
          var pr;
          try { pr = a.play(); } catch (e) { pr = Promise.reject(e); }
          if (pr && pr.then) {
            pr.then(function () {
              if (seq !== andrewSeq || ended || usingWebAudio) return;
              andrewUnlocked = true;
              if (audibleMedia(a)) markStarted();
            }).catch(function (err) {
              if (seq !== andrewSeq || ended || usingWebAudio) return;
              if (typeof compassPaused !== 'undefined' && compassPaused) return;
              clearWatchdog();
              silentStatus();
              tryWebAudio(err || 'playback failed', !!(err && (err.name === 'NotAllowedError' || err.name === 'AbortError')));
            });
          } else {
            if (audibleMedia(a)) markStarted();
          }
        };
        andrewChunkState = parts.length > 1 ? { seq: seq, index: index, offsets: offsets, text: spokenText } : null;
        tryPlay();
      }).catch(function (e) { fail(index, e); });
    }
    playPart(0);
  }
  var andrewChunkState = null;

  var MINI_TOUR_KEY = 'pdx_compass_mini_tour_v1';
  var MINI_PAGE_TOURS = [
    {
      key: 'personaldex',
      match: function (p) { return p === '/me' || p === '/my-stances' || p === '/align'; },
      selectors: ['#my-stances', '#ms-door', '#mst', '#me-desk', '#pdx-me-membership', 'main'],
      line: 'Welcome to PersonalDex. Set where you stand on the issues right here to see which politicians actually line up with your values.'
    },
    {
      key: 'politician',
      match: function (p) { return p.indexOf('/p/') === 0; },
      selectors: ['#pdxsec-stancetree', '#pdxsec-stances', '#pdxsec-stated', '[data-pdxtree-filter]', '#modal-content', 'main'],
      line: 'Here is their Word versus Action breakdown. Tap any topic below to compare what they say against how they actually vote.'
    },
    {
      key: 'sunlight',
      match: function (p) { return p === '/sunlight' || p.indexOf('/sunlight') === 0; },
      selectors: ['#sh-ledger', '#sh-before-after', '#sunlight-governance', 'main'],
      line: 'Here is Sunlight Governance, where every cost, profit, and contract is laid out in an open public ledger.'
    },
    {
      key: 'find',
      match: function (p) { return p === '/find'; },
      selectors: ['#pdx-map-search-input', '.pdx-map-search', '#pdx-find', 'main'],
      line: 'Enter your address or ZIP code right here to see your exact federal and state districts and who represents you.'
    }
  ];
  var miniTourActive = false;
  var miniTourEl = null;
  var miniTourTimer = null;
  var miniTourRetryTimer = null;

  function findMiniPageTourForPath(pathname) {
    var p = String(pathname || '').split('?')[0].split('#')[0].replace(/\.html$/i, '').replace(/\/+$/, '') || '/';
    for (var i = 0; i < MINI_PAGE_TOURS.length; i++) {
      try { if (MINI_PAGE_TOURS[i].match(p)) return MINI_PAGE_TOURS[i]; } catch (e) {}
    }
    return null;
  }

  function stopMiniPageTour(stopAudio) {
    if (miniTourTimer) { clearTimeout(miniTourTimer); miniTourTimer = null; }
    if (miniTourRetryTimer) { clearTimeout(miniTourRetryTimer); miniTourRetryTimer = null; }
    if (miniTourEl) {
      try { miniTourEl.classList.remove('pdx-co-minitour-spot'); } catch (e) {}
      miniTourEl = null;
    }
    var wasActive = miniTourActive;
    miniTourActive = false;
    if (wasActive) {
      try { undock(); } catch (e) {}
      if (stopAudio) { try { stopSpeaking(); } catch (e) {} }
    }
    return wasActive;
  }

  function armMiniPageTour(href, hasRichSpeech) {
    try {
      var st = ss();
      if (!st) return;
      var targetPath = href ? String(href).split('?')[0].split('#')[0].replace(/\.html$/i, '').replace(/\/+$/, '') || '/' : '';
      if (targetPath && !findMiniPageTourForPath(targetPath)) return;
      st.setItem(MINI_TOUR_KEY, JSON.stringify({ path: targetPath, hasRichSpeech: !!hasRichSpeech, at: Date.now() }));
    } catch (e) {}
  }

  function pickMiniTourTarget(tour) {
    if (!tour || !tour.selectors) return null;
    for (var i = 0; i < tour.selectors.length; i++) {
      var el = null;
      try { el = doc.querySelector(tour.selectors[i]); } catch (e) { el = null; }
      if (el) {
        try {
          var r = el.getBoundingClientRect();
          if (r && (r.width > 0 || r.height > 0)) return el;
        } catch (e) { return el; }
      }
    }
    return null;
  }

  function generalProfileArrival() {
    try {
      var path = String((root.location && root.location.pathname) || '');
      if (path.indexOf('/p/') !== 0) return false;
      var hash = String((root.location && root.location.hash) || '').replace(/^#/, '').toLowerCase();
      if (hash && hash !== 'top') return false;
      var q = String((root.location && root.location.search) || '');
      if (/[?&](topic|filter|tab|issue|record)=/i.test(q)) return false;
      return true;
    } catch (e) { return false; }
  }
  function scrollGeneralProfileToTop() {
    if (!generalProfileArrival()) return;
    var snap = function () {
      if (!generalProfileArrival()) return;
      try { root.scrollTo(0, 0); } catch (e) { try { root.scrollTo({ top: 0, left: 0 }); } catch (e2) {} }
      try { if (doc.documentElement) doc.documentElement.scrollTop = 0; } catch (e) {}
      try { if (doc.body) doc.body.scrollTop = 0; } catch (e) {}
      try {
        var mb = doc.getElementById('modal-body');
        if (mb) mb.scrollTop = 0;
      } catch (e) {}
    };
    snap();
    [80, 250, 600, 1200, 2200].forEach(function (ms) { setTimeout(snap, ms); });
  }

  function runArrivalMiniPageTour(opts) {
    opts = opts || {};
    if (tourActive || heroActive || firstIntroLocked) return false;
    if (recorderActive() || (userInterruptedCompass && voiceLoop)) return false;
    if (typeof isCompassTucked === 'function' && isCompassTucked()) return false;
    var curPath = (root.location && root.location.pathname) || '/';
    var tour = findMiniPageTourForPath(curPath);
    if (!tour) return false;
    var armed = null;
    if (!opts.force) {
      try {
        var st = ss();
        var raw = st && st.getItem(MINI_TOUR_KEY);
        if (raw) { st.removeItem(MINI_TOUR_KEY); armed = JSON.parse(raw); }
      } catch (e) { armed = null; }
      if (!armed || Date.now() - Number(armed.at || 0) > 60000) return false;
    }
    // A requested Word vs Action tier is the destination. The generic arrival
    // tour would scroll away to All Issues by Topic and compete with that landing.
    try {
      if (tour.key === 'politician' && root._pdxCompassTierLandingUntil && Date.now() < root._pdxCompassTierLandingUntil) {
        try { var tourSt = ss(); if (tourSt) tourSt.removeItem(MINI_TOUR_KEY); } catch (eTour) {}
        return false;
      }
    } catch (e) {}
    var silent = !!opts.silent || !!(armed && armed.hasRichSpeech);
    var tries = 0;
    function startOnTarget() {
      if (tourActive || heroActive || (typeof isCompassTucked === 'function' && isCompassTucked())) return;
      var target = pickMiniTourTarget(tour);
      if (!target && tries < 8) {
        tries++;
        miniTourRetryTimer = setTimeout(startOnTarget, 260);
        return;
      }
      miniTourRetryTimer = null;
      stopMiniPageTour(false);
      miniTourActive = true;
      if (target) {
        miniTourEl = target;
        try { target.classList.add('pdx-co-minitour-spot'); } catch (e) {}
        try {
          var tr = target.getBoundingClientRect();
          // A general politician-profile arrival must stay at the top of the
          // profile. The Word vs Action mini-tour used to scroll that section
          // into the middle of the screen.
          if (tour.key === 'politician' && generalProfileArrival()) {
            scrollGeneralProfileToTop();
          } else if (tr.top < 0 || tr.top > (root.innerHeight || 800) * 0.78) {
            target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
          }
        } catch (e) {}
        try {
          if (readSettings().roamingMode !== 'dock') dockBeside(target);
          aimNeedleAt(target);
        } catch (e) {}
      }
      if (!silent) {
        if (ui && ui.chat && ui.chat.hidden) setGlimpse(tour.line, 'reply', 8500);
        var s = readSettings();
        if (s.voiceAutoSpeak && s.voicePreset !== 'text_only' && !voiceMuted()) {
          speakAndrewOnly(tour.line, function () {
            if (miniTourActive) stopMiniPageTour(false);
          });
        }
      }
      miniTourTimer = setTimeout(function () {
        if (miniTourActive) stopMiniPageTour(false);
      }, silent ? 5500 : 12000);
    }
    startOnTarget();
    return true;
  }

  function carrySpeechAcrossNavigation(text, href) {
    try {
      var st = ss();
      if (!st || !text) return;
      var cleanText = String(text).slice(0, 600);
      var isGeneric = /^You're here:/i.test(cleanText.trim());
      st.setItem(SPEAK_CARRY_KEY, JSON.stringify({ text: cleanText, isGeneric: isGeneric, at: Date.now() }));
      armMiniPageTour(href || '', !isGeneric);
    } catch (e) {}
  }
  function arrivalLineFor(href, label) {
    var l = String(label || '').replace(/\s*\u2192\s*$/, '').replace(/^Open\s+/i, '').trim();
    if (!l) {
      var h = String(href || '');
      if (/^\/p\//.test(h)) l = /#stances/.test(h) ? 'All Issues by Topic' : 'this profile';
      else if (/^\/find/.test(h)) l = 'Ballot & Location';
      else if (/^\/sunlight/.test(h)) l = 'Sunlight Governance';
      else if (/^\/(me|my-stances|align)/.test(h)) l = 'PersonalDex';
      else l = 'the page';
    }
    return "You're here: " + l + '.';
  }
  function speakCarriedReplyOnArrival() {
    if (ui && ui.root && ui.root.getAttribute('data-compass-guided') === 'active') return;
    var o = null;
    try {
      var st = ss();
      var raw = st && st.getItem(SPEAK_CARRY_KEY);
      if (raw) { st.removeItem(SPEAK_CARRY_KEY); o = JSON.parse(raw); }
    } catch (e) { o = null; }
    var curTour = findMiniPageTourForPath(root.location && root.location.pathname);
    if (!o || !o.text || Date.now() - Number(o.at || 0) > 60000) {
      if (curTour) setTimeout(function () { runArrivalMiniPageTour(); }, 250);
      return;
    }
    var isGeneric = !!o.isGeneric || /^You're here:/i.test(String(o.text).trim());
    if (curTour && isGeneric) {
      // Let the arrival mini page-tour speak its richer 1-2 sentence orientation once (no double talk).
      setTimeout(function () { runArrivalMiniPageTour({ force: true, silent: false }); }, 450);
      return;
    }
    var s = readSettings();
    if (curTour) setTimeout(function () { runArrivalMiniPageTour({ force: true, silent: true }); }, 500);
    if (!s.voiceAutoSpeak || s.voicePreset === 'text_only' || voiceMuted()) return;
    setTimeout(function () {
      if (voiceMuted()) return;
      speakAndrewOnly(o.text);
    }, 450);
  }

  var pendingSynthGesture = null;
  function stopSpeaking() {
    speakSeq++;
    pendingSynthGesture = null;
    if (typeof clearAudibleUtterances === 'function') clearAudibleUtterances();
    stopAndrew();
    try { stopClip(); } catch (e) {}
    activeUtterance = null;
    if (speakDelayTimer) { clearTimeout(speakDelayTimer); speakDelayTimer = null; }
    if (speakResumeTimer) { clearTimeout(speakResumeTimer); speakResumeTimer = null; }
    // Only cancel when synth is actually active/queued (same Android rule as below).
    try { var sy = root.speechSynthesis; if (sy && sy.cancel && (sy.speaking || sy.pending)) sy.cancel(); } catch (e) {}
  }

  function stopCompassSpeechForUser() {
    queuedSpeechGeneration++;
    try { stopTurnAck(); } catch (e) {}
    stopSpeaking();
    // Local speech for fixed system messages may still be active.
    try { var sy = root.speechSynthesis; if (sy && sy.cancel && (sy.speaking || sy.pending)) sy.cancel(); } catch (e2) {}
  }

  function isStopVoiceCommand(text) {
    return /^stop (the )?voice[.!?]*$/i.test(String(text || '').trim());
  }

  function speakAndrewOnly(text, onDone) {
    if (compassDisconnected || isCompassMinimizedState()) {
      if (text && typeof setTopStripLine === 'function') setTopStripLine(text);
      setState('idle');
      if (typeof onDone === 'function') { try { onDone(); } catch (e) {} }
      return;
    }
    var finished = false;
    function done() {
      if (finished) return;
      finished = true;
      clearAndrewDoneTimer();
      if (typeof onDone === 'function') { try { onDone(); } catch (e) {} }
    }
    stopSpeaking();
    pauseRecognitionForSpeechSafe();
    if (state === 'speaking') setState('idle');
    var mySeq = andrewSeq + 1;
    playAndrew(text, {
      onStart: function () {
        if (typeof onDone === 'function' && !finished) {
          clearAndrewDoneTimer();
          var estMs = Math.max(15000, Math.round((andrewKaraokeDuration() + 8) * 1000));
          andrewDoneTimer = setTimeout(function () {
            andrewDoneTimer = null;
            if (andrewSeq === mySeq && !andrewIsPlaying()) done();
          }, Math.min(60000, estMs));
        }
      },
      onEnd: done,
      onBlocked: function () {
        clearAndrewDoneTimer();
        setState('idle');
        try { setGlimpse('Tap anywhere to hear Compass.', 'muted', 7000); } catch (e) {}
      },
      onFail: function (reason, remaining) { clearAndrewDoneTimer(); speakSynthFallback(remaining || text, done); }
    });
  }

  // Speak a cap / error line (voice or typed turn) and resume listening after.
  function speakTurnMessage(line, spoken) {
    var resume = function () {
      if (state === 'speaking') setState('idle');
      if (voiceLoop) { try { afterSpokenReply(); } catch (e) {} }
    };
    try { speak(line, resume); } catch (e) { resume(); }
    void spoken;
  }

  function speak(text, onDone) {
    if (turnAckState && !turnAckState.done && turnAckState.speaking && !speakAfterAck) {
      var queuedGeneration = queuedSpeechGeneration;
      afterTurnAck(function () {
        if (queuedGeneration !== queuedSpeechGeneration) return;
        speakAfterAck = true;
        try { speak(text, onDone); } finally { speakAfterAck = false; }
      });
      return;
    }
    if (turnAckState && turnAckState.done) turnAckState = null;
    var s = readSettings();
    var finished = false;
    function done() { if (finished) return; finished = true; if (typeof onDone === 'function') { try { onDone(); } catch (e) {} } }
    if (text && typeof setTopStripLine === 'function') setTopStripLine(text);
    if (compassDisconnected || isCompassMinimizedState() || !s.voiceAutoSpeak || !text || s.voicePreset === 'text_only' || voiceMuted()) { setState('idle'); done(); return; }
    if (typeof root.fetch === 'function' && typeof root.Audio === 'function' && typeof root.URL === 'function' && root.URL.createObjectURL) {
      lastSpokenReply = String(text);
      speakAndrewOnly(text, onDone);
      return;
    }
    speakSynthFallback(text, onDone);
  }

  var lastSpokenReply = '';
  var speakAfterAck = false;
  var queuedSpeechGeneration = 0;
  // Browser speechSynthesis only if the Andrew endpoint is unreachable.
  // Prefer a male voice, but use an available voice rather than leaving the reply silent.
  function speakSynthFallback(text, onDone) {
    var s = readSettings();
    var finished = false;
    function done() { if (finished) return; finished = true; if (typeof onDone === 'function') { try { onDone(); } catch (e) {} } }
    if (isCompassMinimizedState() || !s.voiceAutoSpeak || !text || s.voicePreset === 'text_only' || voiceMuted()) { setState('idle'); done(); return; }
    try {
      var availableVoices = listVoices() || [];
      var fallbackVoice = pickLockedMaleVoice(availableVoices) || pickVoice(s.voicePreset);
    } catch (e) { setState('idle'); done(); return; }
    stopClip();
    if (typeof compassPaused !== 'undefined') compassPaused = false;
    logSpokenText(text);
    try {
      if (!root.speechSynthesis || typeof root.SpeechSynthesisUtterance !== 'function') { setState('idle'); done(); return; }
      var synth = root.speechSynthesis;
      var mySeq = ++speakSeq;
      if (speakDelayTimer) { clearTimeout(speakDelayTimer); speakDelayTimer = null; }
      if (speakResumeTimer) { clearTimeout(speakResumeTimer); speakResumeTimer = null; }
      var hadRecog = !!recog;
      pauseRecognitionForSpeech();
      // Only cancel when synth is actually active/queued — synchronous cancel()+speak()
      // in the same tick silently drops the new utterance on Android Chrome.
      var wasBusy = !!(synth.speaking || synth.pending);
      if (wasBusy && typeof synth.cancel === 'function') {
        try { synth.cancel(); } catch (eC) {}
      }
      var u = new root.SpeechSynthesisUtterance(formatForSpeech(text));
      var v = fallbackVoice;
      if (v) { u.voice = v; if (v.lang) u.lang = v.lang; }
      else u.lang = 'en-US'; // no voice object: avoid a British-female browser default
      var basePitch = (VOICE_PRESETS[s.voicePreset] || {}).pitch || 1;
      u.pitch = (v && !isMaleVoice(v)) ? Math.min(basePitch, 0.90) : basePitch;
      u.rate = SPEED_RATES[s.voiceSpeed] || 1;
      var started = false;
      u.onstart = function () {
        if (mySeq !== speakSeq) return;
        started = true;
        trackAudibleUtterance(u);
        setState('speaking');
      };
      u.onend = function () {
        u.pdxAudible = false;
        if (activeUtterance === u) activeUtterance = null;
        if (mySeq !== speakSeq) return;
        if (state === 'speaking') setState('idle');
        done();
      };
      u.onerror = function (ev) {
        u.pdxAudible = false;
        if (activeUtterance === u) activeUtterance = null;
        if (mySeq !== speakSeq) return;
        if (state === 'speaking') setState('idle');
        if (!started && ev && ev.error === 'not-allowed') {
          waitForSpeechTap();
          return;
        }
        done();
      };
      var synthRetriedOnTap = false;
      var waitForSpeechTap = function () {
        u.pdxAudible = false;
        if (state === 'speaking') setState('idle');
        if (synthRetriedOnTap) { done(); return; }
        synthRetriedOnTap = true;
        pendingSynthGesture = function () {
          if (mySeq !== speakSeq || voiceMuted()) { done(); return; }
          speakSynthFallback(text, done);
        };
        try { setGlimpse('Tap anywhere to hear Compass.', 'muted', 7000); } catch (e) {}
      };
      if (state === 'speaking') setState('idle');
      var doSpeak = function () {
        if (mySeq !== speakSeq || voiceMuted()) {
          if (state === 'speaking') setState('idle');
          done();
          return;
        }
        try {
          if (synth.paused && typeof synth.resume === 'function') synth.resume();
        } catch (eR) {}
        activeUtterance = u; // hold strong ref so mobile Chrome never GCs mid-utterance
        synth.speak(u);
        // Mobile Chrome sometimes leaves synth paused after mic release; nudge resume once.
        speakResumeTimer = setTimeout(function () {
          speakResumeTimer = null;
          if (mySeq !== speakSeq || started) return;
          try { if (synth.paused && typeof synth.resume === 'function') synth.resume(); } catch (eN) {}
        }, 320);
        setTimeout(function () {
          if (mySeq !== speakSeq || started || finished || pendingSynthGesture) return;
          u.pdxAudible = false;
          if (activeUtterance === u) activeUtterance = null;
          try { synth.cancel(); } catch (e) {}
          waitForSpeechTap();
        }, 3500);
      };
      // If we just aborted SpeechRecognition or canceled prior TTS, give Android Chrome
      // a short breath (~120ms) to release audio focus before calling speak().
      if (wasBusy || hadRecog) {
        speakDelayTimer = setTimeout(function () { speakDelayTimer = null; doSpeak(); }, 120);
      } else {
        doSpeak();
      }
      // Safety: if the engine never fires onend (some mobile browsers), continue anyway.
      if (typeof onDone === 'function') setTimeout(done, Math.min(45000, 2500 + String(text).length * 90));
    } catch (e) { setState('idle'); done(); }
  }

  // Every new document (including a profile reached through Compass or an
  // installed PWA) gets its own audio unlock on the visitor's next gesture.
  function unlockOnVisitorGesture(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    if (ev.type === 'keydown' && (ev.key === 'Shift' || ev.key === 'Control' || ev.key === 'Alt' || ev.key === 'Meta' || ev.key === 'Escape')) return;
    var control = t.closest('[data-dock="mic"], [data-co="mic"], [data-co="mic-legacy"], [data-co="talk"], [data-co-bar="mic"], [data-co-bar="talk"], [data-hero="mic"], .pdx-co-form button[type="submit"], [data-co-topic], [data-co-sunlight="ask"]');
    var mic = t.closest('[data-dock="mic"], [data-co="mic"], [data-co="mic-legacy"], [data-co="talk"], [data-co-bar="mic"], [data-co-bar="talk"], [data-hero="mic"]');
    var stopping = t.closest('[data-dock="playback"], [data-dock="pause"], [data-co="voice-mute"], [data-co="pause"], [data-co="playback-pause"], [data-co="stop-compass"], [data-tour="mute"], [data-tour="skip"], [data-hero="dismiss"]');
    if (voiceMuted()) {
      if (control) { try { unlockSpeech(); } catch (e) {} }
      return;
    }
    if (stopping) return;
    if (mic) {
      // Starting the microphone takes precedence over a pending spoken reply.
      if (ev.type === 'click') {
        if (micMuted()) {
          pendingSynthGesture = null;
          andrewPendingGesture = null;
        }
        try { unlockSpeech(); } catch (e) {}
      }
      return;
    }
    if (pendingSynthGesture) {
      var retrySynth = pendingSynthGesture;
      pendingSynthGesture = null;
      try { unlockAndrewAudio(); retrySynth(); } catch (e) {}
      return;
    }
    if (control && ev.type === 'click') {
      try { unlockSpeech(); } catch (e) {}
      return;
    }
    if (andrewPendingGesture) {
      var pending = andrewPendingGesture;
      andrewPendingGesture = null;
      try {
        if (unlockCtx && unlockCtx.state !== 'running' && unlockCtx.resume) {
          var resumed = unlockCtx.resume();
          if (resumed && resumed.catch) resumed.catch(function () {});
        }
        pending();
      } catch (e) {}
      // Still allow a blocked reply to use Web Audio on this gesture.
      try {
        var AC = root.AudioContext || root.webkitAudioContext;
        if (AC && !unlockCtx) unlockCtx = new AC();
        if (unlockCtx && unlockCtx.state !== 'running' && unlockCtx.resume) {
          var again = unlockCtx.resume();
          if (again && again.catch) again.catch(function () {});
        }
      } catch (e) {}
      return;
    }
    if (!andrewUnlocked || (unlockCtx && unlockCtx.state !== 'running')) {
      try { unlockAndrewAudio(); } catch (e) {}
    }
  }
  doc.addEventListener('click', unlockOnVisitorGesture, true);
  doc.addEventListener('touchend', unlockOnVisitorGesture, { capture: true, passive: true });
  doc.addEventListener('keydown', unlockOnVisitorGesture, true);

  doc.addEventListener('submit', function (ev) {
    if (ev.target && ev.target.classList && ev.target.classList.contains('pdx-co-form')) {
      try { unlockSpeech(); } catch (e) {}
    }
  }, true);

  /* Mobile speech unlock: iOS/Android only allow speechSynthesis after a speak()
     that started inside a user gesture. Prime it with a silent utterance on the
     first tap of Talk / Send / the orb / the hear cue. */
  var speechPrimed = false;
  function unlockSpeech() {
    try { unlockAndrewAudio(); } catch (e) {}
    try {
      if (!(typeof compassPaused !== 'undefined' && compassPaused) &&
          root.speechSynthesis && root.speechSynthesis.paused && root.speechSynthesis.resume) root.speechSynthesis.resume();
    } catch (e) {}
    if (speechPrimed) return;
    try {
      if (!root.speechSynthesis || typeof root.SpeechSynthesisUtterance !== 'function') return;
      try { root.speechSynthesis.getVoices(); } catch (e) {}
      // Never queue a silent utterance while the Compass intro is speaking or
      // waiting for a tap — and do NOT mark speechPrimed=true yet so a later
      // user gesture (e.g. tapping the mic) still primes speechSynthesis cleanly.
      if (heroSpeechState === 'starting' || heroSpeechState === 'speaking' || heroSpeechState === 'waiting') return;
      try { if (root.speechSynthesis.paused && root.speechSynthesis.resume) root.speechSynthesis.resume(); } catch (e2) {}
      var u = new root.SpeechSynthesisUtterance(' ');
      u.volume = 0;
      root.speechSynthesis.speak(u);
      speechPrimed = true;
    } catch (e) {}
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
        onStateChange: function (st) { renderBudget(st); paintProfileView(); },
        onScreenAction: function (act) { handleScreenAction(act); },
        onStageDirections: function (dirs) { executeStageDirections(dirs); },
        getPageManifest: function () { return collectPageManifest(); }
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
    var al = st.allowance || knownTaste;
    if (!al || !al.daily) return;
    ui.budget.hidden = false;
    var leftToday = Math.max(0, Number(al.daily.limit || 0) - Number(al.daily.used || 0));
    var unitLabel = al.unit === 'credits' ? 'credits' : 'replies';
    ui.budget.textContent = leftToday + ' ' + unitLabel + ' left today' + (al.packCredits > 0 ? ' · ' + al.packCredits + ' pack credits' : '');
  }

  /* ══ Phase 4: guest taste → Join the People cap card ═══════════════════════
     When the server says a signed-out visitor used up the guest taste
     ({ guest_capped: true, scope: 'guest', ... , ctaUrl, ctaLabel }), show the
     warm reply plus a calm Join the People card. PolitiDex stays free to
     browse; joining unlocks a bigger daily and monthly Compass allowance. */
  var GUEST_CAP_CTA_URL = '/me.html#pdx-me-membership';
  var GUEST_CAP_CTA_LABEL = 'Join the People';

  // 4-tier caps: guest, free account, Base Membership, and Grand Jury · Ultra.
  // Tapping a join/upgrade option puts the guest in the signup flow, where the
  // 2 reserved guest answers can be used.
  function markGuestJoinFlow() {
    try { if (ss()) ss().setItem('pdx_compass_guest_join_flow_v1', String(Date.now())); } catch (e) {}
  }

  // After the 18th general guest answer: card + local speech with the three options.
  function showGuestJoinOffer(offer, spoken) {
    if (!offer || !ui || !ui.log) return;
    try {
      renderGuestCapCard({
        guest_capped: true,
        scope: 'guest',
        guest_cap: {
          scope: 'guest',
          period: 'guest_join',
          options: offer.options || null,
          resetAt: ''
        },
        reply: offer.reply || ''
      });
      var cards = ui.log.querySelectorAll('[data-guest-cap]');
      var card = cards[cards.length - 1];
      if (card) {
        card.setAttribute('data-guest-join-offer', '1');
        var t = card.querySelector('.pdx-co-guest-cap-title');
        if (t && offer.title) t.textContent = offer.title;
        var b = card.querySelector('.pdx-co-guest-cap-body');
        if (b && offer.reply) b.textContent = offer.reply;
      }
      if (spoken) speakCapMessageLocally(offer.spokenText || "You've used your guest answers. Pick an option below if you want more.", true);
    } catch (e) {}
  }

  // Grand Jury stays "Coming soon" while its Stripe price is not configured.
  var ultraCheckoutKnown = null;
  function refreshUltraCheckout(card) {
    function apply() {
      if (ultraCheckoutKnown !== false || !card) return;
      var links = card.querySelectorAll('[data-cap-option="ultra"]');
      Array.prototype.forEach.call(links, function (link) {
        if (link.getAttribute('data-cap-coming-soon') === '1') return;
        link.setAttribute('aria-disabled', 'true');
        link.setAttribute('data-cap-coming-soon', '1');
        link.textContent = link.textContent + ' — Coming soon';
        link.addEventListener('click', function (ev) { ev.preventDefault(); });
      });
    }
    if (ultraCheckoutKnown !== null) { apply(); return; }
    try {
      fetch('/api/membership', { headers: { Accept: 'application/json' }, cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (d) { ultraCheckoutKnown = !!(d && d.ultraCheckout); apply(); })
        .catch(function () {});
    } catch (e) {}
  }

  function isGuestCapResult(res) {
    return !!(res && (res.guest_capped === true || res.account_capped === true ||
      res.member_capped === true || res.ultra_capped === true ||
      (res.capped === true && (res.scope === 'guest' || res.scope === 'account' || res.scope === 'member' || res.scope === 'ultra'))));
  }

  function safeGuestCapUrl(u) {
    u = String(u || '');
    return /^\/[a-z0-9\-._~\/]*(\?[a-z0-9\-._~=&%]*)?(#[a-z0-9\-_]+)?$/i.test(u) ? u : GUEST_CAP_CTA_URL;
  }

  function guestCapResetText(iso) {
    try {
      var d = new Date(iso);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleString('en-US', { timeZone: 'America/Denver', weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' MT';
    } catch (e) { return ''; }
  }

  function capScopeOf(res, meta) {
    if (res && (res.scope === 'ultra' || res.ultra_capped === true)) return 'ultra';
    if (meta && meta.scope === 'ultra') return 'ultra';
    if (res && (res.scope === 'member' || res.member_capped === true)) return 'member';
    if (meta && meta.scope === 'member') return 'member';
    if (res && (res.scope === 'account' || res.account_capped === true)) return 'account';
    if (meta && meta.scope === 'account') return 'account';
    return 'guest';
  }

  function primaryOptionsPresent(opts) {
    return !!(opts && typeof opts === 'object' && Array.isArray(opts.primary) && opts.primary.length);
  }
  // Same option sets the server sends, used if a cap reply arrives without them.
  function defaultCapOptions(scope) {
    var join = { id: 'free_account', label: 'Join the People — free (14 a week)', url: '/?comment_signin=1&intent=join' };
    var member = { id: 'member', label: BASE_MEMBERSHIP_LABEL + ' — $20/yr (35 a week)', url: '/me?intent=member' };
    var ultra = { id: 'ultra', label: ULTRA_MEMBERSHIP_LABEL + ' · Ultra — $50/yr (700 credits a month)', url: '/me?intent=ultra' };
    var packs = { id: 'packs', label: 'Credit packs', url: scope === 'guest' ? '/me?intent=packs#pdx-me-compass-packs' : '/me.html#pdx-me-compass-packs' };
    if (scope === 'guest') return { primary: [join, member, ultra], secondary: packs };
    if (scope === 'account') return { primary: [member, ultra], secondary: packs };
    if (scope === 'member') return { primary: [ultra], secondary: packs };
    return null;
  }

  function renderGuestCapCard(res) {
    if (!ui || !ui.log) return null;
    var meta = (res && res.guest_cap && typeof res.guest_cap === 'object') ? res.guest_cap
      : (res && res.account_cap && typeof res.account_cap === 'object') ? res.account_cap : (res || {});
    var scope = capScopeOf(res, meta);
    var old = ui.log.querySelector('[data-guest-cap]');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var card = doc.createElement('div');
    card.className = 'pdx-co-msg pdx-co-guest-cap';
    card.setAttribute('data-guest-cap', '1');
    card.setAttribute('data-cap-scope', scope);
    card.setAttribute('role', 'note');
    var title = doc.createElement('p');
    title.className = 'pdx-co-guest-cap-title';
    title.textContent = scope === 'ultra'
      ? 'Need more credits? Add a Compass Credit Pack'
      : scope === 'member'
        ? 'Need more Compass? Upgrade to ' + ULTRA_MEMBERSHIP_LABEL + ' or add Credit Packs'
        : scope === 'account'
          ? 'Want more Compass? See ' + BASE_MEMBERSHIP_LABEL + ' or Credit Packs'
          : 'Enjoying Compass? Join the People';
    var body = doc.createElement('p');
    body.className = 'pdx-co-guest-cap-body';
    var weeklyScope = scope === 'account' || scope === 'member';
    var period = meta.period === 'monthly' ? 'monthly' : (meta.period === 'pack_daily_ceiling' ? 'pack_daily_ceiling' : (weeklyScope || meta.period === 'weekly') ? 'weekly' : 'daily');
    var limit = Number(meta.limit);
    var unitWord = (meta.unit === 'credits' || scope === 'ultra') ? 'credits' : (limit === 1 ? 'AI reply' : 'AI replies');
    var usedLine = period === 'pack_daily_ceiling'
      ? 'You\'ve reached today\'s safety ceiling for top-off pack credits (' + (Number.isFinite(limit) && limit > 0 ? limit : 200) + ' credits/day). '
      : (Number.isFinite(limit) && limit > 0
        ? 'You\'ve used ' + (period === 'monthly' ? 'this month\'s ' : period === 'weekly' ? 'this week\'s ' : 'today\'s ') +
          (scope === 'ultra' ? ULTRA_MEMBERSHIP_DESCRIPTOR + ' allowance ('
            : scope === 'member' ? BASE_MEMBERSHIP_LABEL + ' allowance ('
            : scope === 'account' ? 'free account allowance ('
            : 'guest taste (') + limit + ' ' + unitWord + '). '
        : '');
    if (scope === 'ultra') {
      body.textContent = usedLine + 'PolitiDex stays free to browse. Add a non-expiring credit top-off pack (250/$3.30, 500/$5.50, or 1,200/$11) to keep talking right away. ' + COMPASS_CREDIT_DISCLOSURE;
    } else if (scope === 'member') {
      body.textContent = usedLine + 'PolitiDex stays free to browse. Upgrade to ' + ULTRA_MEMBERSHIP_DESCRIPTOR + ' ($50/yr: 700 credits/month, 100/day) or add non-expiring credit top-off packs. ' + COMPASS_CREDIT_DISCLOSURE;
    } else if (scope === 'account') {
      body.textContent = usedLine + 'PolitiDex is free to browse, always. ' + BASE_MEMBERSHIP_LABEL + ' ($20/yr: 35 credits a week, unused credits carry over one week, up to 70), ' + ULTRA_MEMBERSHIP_DESCRIPTOR + ' ($50/yr: 700 credits/mo), or credit top-off packs unlock more Compass. ' + COMPASS_CREDIT_DISCLOSURE;
    } else if (meta.period === 'guest_join') {
      body.textContent = "You've used your guest answers. If you want more, Join the People is the way: it's free and gives you 14 credits a week, and unused credits carry over one week. Pick an option below to sign up. Two guest answers are saved for signing up and saving your stance. " + COMPASS_CREDIT_DISCLOSURE;
    } else {
      body.textContent = "You've used all 20 of your guest answers this month. PolitiDex is free to browse, always. Join the People (free) to get 14 credits a week, and unused credits carry over one week (up to 28). " + COMPASS_CREDIT_DISCLOSURE;
    }
    card.appendChild(title);
    card.appendChild(body);
    var reset = guestCapResetText(meta.resetAt);
    if (reset) {
      var r = doc.createElement('p');
      r.className = 'pdx-co-guest-cap-reset';
      var resetLead = scope === 'guest' ? 'Your guest taste opens up again '
        : scope === 'account' ? 'Your free allowance opens up again '
        : scope === 'member' ? 'Your ' + BASE_MEMBERSHIP_LABEL + ' allowance opens up again '
        : 'Your ' + ULTRA_MEMBERSHIP_LABEL + ' allowance opens up again ';
      r.textContent = resetLead + reset + '.';
      card.appendChild(r);
    }
    var row = doc.createElement('div');
    row.className = 'pdx-co-guest-cap-actions';
    var opts = (meta.options && typeof meta.options === 'object') ? meta.options
      : (res && res.options && typeof res.options === 'object') ? res.options
      : (res && res.join_offer && res.join_offer.options) || null;
    if (!primaryOptionsPresent(opts) && scope !== 'ultra') opts = defaultCapOptions(scope);
    var primary = opts && Array.isArray(opts.primary) ? opts.primary : [];
    if (primary.length) {
      row.className += ' pdx-co-cap-options';
      primary.forEach(function (o, i) {
        if (!o || !o.label) return;
        var link = doc.createElement('a');
        link.className = 'pdx-co-btn pdx-co-btn-sm pdx-co-guest-cap-cta' + (i === 0 ? ' pdx-co-btn-gold' : '');
        link.setAttribute('data-cap-option', String(o.id || ''));
        if (o.comingSoon) {
          link.setAttribute('aria-disabled', 'true');
          link.setAttribute('data-cap-coming-soon', '1');
          link.textContent = String(o.label) + ' — Coming soon';
          link.href = '#';
          link.addEventListener('click', function (ev) { ev.preventDefault(); });
        } else {
          link.href = safeGuestCapUrl(o.url);
          link.textContent = String(o.label);
          link.addEventListener('click', function () { markGuestJoinFlow(); });
        }
        row.appendChild(link);
      });
      if (opts.secondary && opts.secondary.label) {
        var sec = doc.createElement('a');
        sec.className = 'pdx-co-cap-packs-link';
        sec.setAttribute('data-cap-option', 'packs');
        sec.href = safeGuestCapUrl(opts.secondary.url);
        sec.textContent = String(opts.secondary.label);
        sec.style.fontSize = '0.8em';
        sec.addEventListener('click', function () { markGuestJoinFlow(); });
        row.appendChild(sec);
      }
    } else {
      var a = doc.createElement('a');
      a.className = 'pdx-co-btn pdx-co-btn-gold pdx-co-btn-sm pdx-co-guest-cap-cta';
      a.href = safeGuestCapUrl(meta.ctaUrl || res.ctaUrl || (scope === 'ultra' ? '/me.html#pdx-me-compass-packs' : GUEST_CAP_CTA_URL));
      var defaultCta = scope === 'ultra' ? 'Buy Credit Packs'
        : scope === 'member' ? 'Upgrade to ' + ULTRA_MEMBERSHIP_LABEL + ' or Buy Credits'
        : scope === 'account' ? 'See ' + BASE_MEMBERSHIP_LABEL + ' & Credit Packs'
        : GUEST_CAP_CTA_LABEL;
      a.textContent = String(meta.ctaLabel || res.ctaLabel || defaultCta);
      row.appendChild(a);
    }
    var dismiss = doc.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'pdx-co-btn pdx-co-btn-sm pdx-co-btn-quiet pdx-co-guest-cap-dismiss';
    dismiss.textContent = 'Keep browsing';
    dismiss.addEventListener('click', function () { if (card.parentNode) card.parentNode.removeChild(card); });
    row.appendChild(dismiss);
    card.appendChild(row);
    if (primary.length) refreshUltraCheckout(card);
    ui.log.appendChild(card);
    ui.log.scrollTop = ui.log.scrollHeight;
    return card;
  }

  function finishCompassTurnForResult(res) {
    try { markCompassTurnFinished(Boolean(res && (res.reply || res.fallback_to_manual || res.mode === 'manual' || res.interrupted))); } catch (e) {}
  }

  function handleResult(res, spoken) {
    // Guest and free-account allowance display: only the server's count of
    // real answers is shown. Tour lines, fillers and system messages never move it.
    try {
      var taste = res && (res.allowance || res.guest_taste || res.account_taste);
      if (!taste && res && isGuestCapResult(res)) taste = res.account_cap || res.guest_cap || null;
      if (taste && taste.daily) {
        knownTaste = {
          scope: taste.scope || (res && res.viewer && res.viewer.scope) || 'guest',
          tierLabel: taste.tierLabel || '',
          unit: taste.unit || (taste.scope === 'ultra' ? 'credits' : 'replies'),
          used: Number(taste.daily.used) || 0,
          limit: Number(taste.daily.limit) || 0,
          monthUsed: taste.monthly ? Number(taste.monthly.used) || 0 : null,
          monthLimit: taste.monthly ? Number(taste.monthly.limit) || 0 : 0,
          weekly: taste.weekly && typeof taste.weekly === 'object' ? {
            allowance: Number(taste.weekly.allowance) || 0,
            carriedOver: Number(taste.weekly.carriedOver) || 0,
            bank: Number(taste.weekly.bank) || 0,
            used: Number(taste.weekly.used) || 0,
            left: Math.max(0, Number(taste.weekly.left) || 0),
            resetAt: taste.weekly.resetAt || ''
          } : null,
          packCredits: Number(taste.packCredits) || 0,
          packDailyUsed: Number(taste.packDailyUsed) || 0,
          packDailyCeiling: Number(taste.packDailyCeiling) || 200,
          resetAt: taste.daily.resetAt || '',
          capped: !!taste.capped,
          period: taste.period || ''
        };
        knownViewerScope = knownTaste.scope;
      } else if (res && res.viewer && res.viewer.scope) {
        knownViewerScope = res.viewer.scope;
      }
      if (taste || (res && res.viewer)) {
        try { if (ss()) ss().setItem('pdx_compass_allowance_v1', JSON.stringify({ taste: knownTaste, scope: knownViewerScope })); } catch (eSaveT) {}
        try { paintProfileView(); } catch (eT) {}
      }
    } catch (eTaste) {}
    // Recorded-mic turns (Android) come back with the transcript: a yes/no to
    // the issue-page offer is handled here without using the AI reply.
    if (res && spoken && res.transcript && pendingIssueOffer && !res.interrupted && handleIssueOfferAnswer(res.transcript, true)) {
      stopTurnAck();
      finishCompassTurnForResult(res);
      return;
    }
    if (res && res.transcript && !res.interrupted && isWelcomeTourRequest(res.transcript)) {
      stopTurnAck();
      requestWelcomeTour(res.transcript);
      finishCompassTurnForResult(res);
      return;
    }
    // Recorded voice (Android) reaches the server before the client sees its text.
    if (res && res.transcript && isStopVoiceCommand(res.transcript)) {
      stopCompassSpeechForUser();
      setState('idle');
      finishCompassTurnForResult(res);
      return;
    }
    var keepCompact = !!(spoken && inPlaceVoice && ui && ui.chat.hidden);
    if (!res) {
      stopTurnAck();
      setState('idle');
      if (voiceLoop) { try { afterSpokenReply(); } catch (e) {} }
      finishCompassTurnForResult(res);
      return;
    }
    if (res.transcript) appendMessage('user', res.transcript);
    if (res.interrupted) {
      stopTurnAck();
      appendMessage('system', 'Stopped and reverted.');
      clearHighlight();
      setState('idle');
      finishCompassTurnForResult(res);
      return;
    }
    if (isGuestCapResult(res)) {
      // Item 1: cut off any acknowledgement and speak the cap message itself,
      // then go back to listening so the conversation never hangs.
      stopTurnAck();
      knownCappedScope = capScopeOf(res, res.account_cap || res.guest_cap);
      if (res.reply) appendMessage('compass', res.reply);
      renderGuestCapCard(res);
      setState('idle');
      if (voiceLoop && !micMuted()) { try { syncDockControls(); } catch (e) {} }
      speakCapMessageLocally(spokenCapMessage(res), spoken);
      noteMinimizedArrival(res.reply || spokenCapMessage(res));
      finishCompassTurnForResult(res);
      return;
    }
    if (res.fallback_to_manual || res.mode === 'manual') {
      stopTurnAck();
      var restingLine = "I can't reach my AI side right now, but the full Compass page has every topic ready to browse.";
      appendMessage('compass', restingLine);
      renderBudget({ mode: 'manual' });
      setState('idle');
      // Compass fix #6: an error / resting reply never mutes a mic the visitor
      // left on; keep the voice conversation listening until they tap mute.
      if (voiceLoop && micMuted()) stopVoiceLoop('Compass AI is resting — voice conversation paused.');
      else if (voiceLoop) { try { syncDockControls(); } catch (e) {} }
      speakTurnMessage(restingLine, spoken);
      finishCompassTurnForResult(res);
      return;
    }
    knownCappedScope = '';
    if (res.visitor_location && res.visitor_location.zip) {
      rememberGuidedTurn('', res.visitor_location);
      renderVisitorReps(res.visitor_location);
    }
    var guidedPlan = (res.stage_directions && res.stage_directions.guided_answer) || pendingGuidedAnswer || null;
    if (guidedPlan) {
      pendingGuidedAnswer = null;
      if (pendingGuidedAnswerTimer) { clearTimeout(pendingGuidedAnswerTimer); pendingGuidedAnswerTimer = null; }
    }
    try { handleCompassStanceDraft(res); } catch (eDraft) {}
    try { addIssueOfferToReply(res); } catch (eOffer) {}
    var joinOffer = res && res.guest_join_offer && res.join_offer ? res.join_offer : null;
    if (res.reply) {
      appendMessage('compass', res.reply);
      if (keepCompact) setGlimpse('Compass: ' + res.reply, 'reply');
      try { blinkEye(); } catch (e) {}
      if (!guidedPlan) {
        speak(res.reply, spoken ? function () { afterSpokenReply(); showGuestJoinOffer(joinOffer, spoken); } : null);
        if (!spoken) { afterSpokenReply(); showGuestJoinOffer(joinOffer, spoken); }
      } else {
        showGuestJoinOffer(joinOffer, spoken);
      }
    } else {
      showGuestJoinOffer(joinOffer, spoken);
      setState('idle');
    }
    if (guidedPlan) {
      try { executeGuidedAnswer(guidedPlan, { reply: res.reply || '', spoken: !!spoken }); } catch (e) {}
    } else if (res.client_stage && res.stage_directions) {
      try { executeStageDirections(res.stage_directions); } catch (e) {}
    }
    stripFalseOpenedClaimInLog(res);
    renderParked(res.suggested_topics);
    if (keepCompact && ui && ui.chat.hidden === false) {
      // A spoken reply while docked / minimized never reopens the full chat.
      ui.chat.hidden = true;
      if (ui.root.getAttribute('data-mode') === 'chat') ui.root.setAttribute('data-mode', 'idle');
      ui.orb.setAttribute('aria-expanded', 'false');
    }
    finishCompassPageNavTurn(res);
    finishCompassTurnForResult(res);
  }

  /* ── Sunlight Governance solution grounding (client side) ─────────────────
     Mirrors netlify/lib/compass-sunlight-solutions.mjs so a clear solution
     question ("how do we fix drug prices?", "what is Sunlight Governance?")
     still gets the grounded answer with links to the live Sunlight pages when
     the Compass companion's online side is resting or unreachable. */
  var SUNLIGHT_ROUTES = {
    hub: '/sunlight',
    pharma: '/sunlight-pharma',
    healthcare: '/sunlight-healthcare',
    banking: '/sunlight-banking',
    concrete: '/sunlight-concrete',
    rmp: '/sunlight/rocky-mountain-power'
  };
  var SG_SOLUTION_CUE = /\b(how (do|can|could|should|would) (we|i|you|they)|how to fix|what('s| is| are)? (the |a |some )?(solution|solutions|fix|answer)|any solutions?|solutions? (for|to)|fix (this|that|it)|solve|the fix|ideas? (for|to) fix|what can be done|what should be done)\b/;
  var SG_TOPICS = [
    { key: "pharma", re: /\b(pharma\w*|drug (prices?|pricing|costs?)|prescription (drug )?(prices?|costs?)|medicine (prices?|costs?)|insulin)\b/ },
    { key: "healthcare", re: /\b(health ?care (costs?|prices?|pricing|bills?)|health insurance|medical (bills?|costs?|prices?)|hospital (bills?|prices?|costs?|pricing)|hospitals?)\b/ },
    { key: "banking", re: /\b(banks?|banking|public deposits|bank deposits)\b/ },
    { key: "utilities", re: /\b(rocky mountain power|utilit(y|ies) (rates?|bills?|rate case)|power bill|electric(ity)? (bill|rates?)|rate case)\b/ },
    { key: "publicworks", re: /\b(concrete|public works|construction bids?)\b/ },
  ];
  var SG_SITE_HOWTO = /\b(set(ting)?( up)? (my |your |our |their )?(first |own )?stances?|my stances|stances? on (my |your )?profile|my profile|your profile|personaldex|compare (my |two |the |some )?(reps?|representatives?|politicians?|candidates)|use (this |the )?(site|website|app|politidex)|politidex work|find (my |your )?(reps?|representatives?|districts?|ballot|senators?|congress\w*)|who represents me|sign (in|up)|log ?in|create an account|save (my |your )?stances|navigate|where (is|are|do i find) (the |my )?(page|tab|button|stances?|reps?|ballot|bills?)|(four|4) tabs)\b/;
  var SG_SITE_CONTEXT = /\b(politidex|this (site|website|app|page)|your (site|website|app)|profile|stances?|reps?|representatives?|ballot|tabs?|account)\b/;
  var SG_HOWTO_PERSONAL = /\bhow (do|can|could|should|would) (i|you)\b/;
  function isSiteHowToQuestion(text) {
    var t = String(text || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
    if (!t) return false;
    if (SG_SITE_HOWTO.test(t)) return true;
    return SG_HOWTO_PERSONAL.test(t) && SG_SITE_CONTEXT.test(t) &&
      !/\b(fix|solve|stop|end|change|reform|clean up|hold .* accountable)\b/.test(t);
  }
  function detectSunlightSolutionIntent(text) {
    var t = String(text || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
    if (!t) return null;
    var topic = null;
    for (var i = 0; i < SG_TOPICS.length; i++) { if (SG_TOPICS[i].re.test(t)) { topic = SG_TOPICS[i].key; break; } }
    if (/\bsunlight( governance| ledger)?\b/.test(t)) return { intent: 'sunlight', topic: topic };
    if (isSiteHowToQuestion(t)) return null;
    if (!topic) return null;
    if (SG_SOLUTION_CUE.test(t)) return { intent: 'solution', topic: topic };
    if (topic && /\b(prices?|pricing|costs?|greed|gouging|overcharg\w*|too expensive|too high|so high|rip(ping)? off)\b/.test(t) && /\?|\b(why|what|how)\b/.test(t)) {
      return { intent: 'solution', topic: topic };
    }
    return null;
  }
  function sunlightTopicLine(topic) {
    var R = SUNLIGHT_ROUTES;
    switch (topic) {
      case 'pharma': return 'For drug prices, [Sunlight Pharma & Drug Pricing](' + R.pharma + ') puts Medicare negotiated prices, company payments, patents and drug company margins in one open place, with the Utah hospital side on [Sunlight Healthcare](' + R.healthcare + ').';
      case 'healthcare': return 'For health care costs, [Sunlight Healthcare](' + R.healthcare + ') gathers Utah hospital prices, company payments and nonprofit hospital books, and [Sunlight Pharma & Drug Pricing](' + R.pharma + ') does the same for medicine.';
      case 'utilities': return 'The [Rocky Mountain Power rate case](' + R.rmp + ') is the first working example: what was asked for, what was approved, and what stayed confidential, side by side.';
      case 'publicworks': return '[Sunlight Concrete](' + R.concrete + ') follows who bids, who wins and who supplies concrete for public works in northern Utah.';
      default: return 'You can see it in action on [Sunlight Pharma & Drug Pricing](' + R.pharma + '), [Sunlight Healthcare](' + R.healthcare + '), [Sunlight Banking](' + R.banking + '), [Sunlight Concrete](' + R.concrete + ') and the [Rocky Mountain Power rate case](' + R.rmp + ').';
    }
  }
  function buildSunlightSolutionReply(text) {
    var hit = detectSunlightSolutionIntent(text);
    if (!hit) return null;
    var hub = '[Sunlight Governance](' + SUNLIGHT_ROUTES.hub + ')';
    var opener = hit.intent === 'sunlight'
      ? hub + " is PolitiDex's open-ledger approach for systems people can't opt out of: every cost, profit, contract and decision in one public place."
      : 'One concrete approach PolitiDex lays out is ' + hub + ', which opens up the full ledger of costs, profits, contracts and decisions so everyone can see the whole picture.';
    var pillars = 'It rests on four founding ideas: radical transparency (everything out on the table — costs, pricing, margins and decisions), ' +
      'cost-anchored fair pricing (never overcharging people for essential services), broad wealth-sharing (sharing the gains across everyone an organization touches), ' +
      'and impact-scaled idea rewards, paired with recognizing genuine effort, showing up and helping the team, not raw output alone.';
    return [opener, pillars, sunlightTopicLine(hit.topic), 'Which part of this would you like to look at more closely?'].join(' ');
  }

  var SET_STANCES_HOWTO = /\bhow (do|can|could|should|would) (i|we|you)\b[^.?!]*\b(set|add|pick|choose|record|save|enter|lock in|create)\b[^.?!]*\bstances?\b|\bwhere (do|can) i (set|add|pick|choose|save|record)\b[^.?!]*\bstances?\b/;
  var SET_STANCES_HOWTO_REPLY =
    'Taking you to Your Stances, where you can add and pick where you stand on the issues you care about in your PersonalDex profile. ' +
    'Once your stances are saved, PolitiDex can compare them with your reps\' records, ' +
    'and Alignment shows who lines up with you. Nothing is saved until you tap Confirm & Save yourself.';
  function buildSetStancesHowToReply(text) {
    var t = String(text || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
    if (!t || /\bsunlight\b/.test(t)) return null;
    return SET_STANCES_HOWTO.test(t) ? SET_STANCES_HOWTO_REPLY : null;
  }
  // Offline / fallback reply: site how-to first, then the Sunlight solution answer.
  // Executive-order questions (a named order, or any question asked on an
  // /exec/... page) never fall back to the canned Sunlight Governance answer.
  function isExecOrderQuestion(text) {
    var t = String(text || '');
    if (/\bsunlight\b/i.test(t)) return false;
    if (/\b(?:executive\s+orders?|exec\.?\s+orders?|e\.?\s?o\.?)\s*(?:no\.?\s*|number\s*|#\s*)?\d{4,5}\b/i.test(t)) return true;
    try { return /^\/exec\/[a-z0-9]/i.test(currentPath()); } catch (e) { return false; }
  }
  function buildLocalCompassReply(text) {
    var howto = buildSetStancesHowToReply(text);
    if (howto) return howto;
    if (isExecOrderQuestion(text)) return null;
    return buildSunlightSolutionReply(text);
  }

  /* ── PolitiDex site map for full-site navigation ─────────────────────────
     Mirrors netlify/lib/compass-site-map.mjs. Every route is a real page in
     the repo (pretty-URL *.html or a netlify.toml rewrite). /education,
     /learn, /bills and /compare are not live pages, so they are aliases only. */
  var COMPASS_SITE_MAP = [
    { key: 'home', route: '/', label: 'PolitiDex Home' },
    { key: 'say_vs_do', route: '/#say-vs-do', label: 'Search / Say vs Do (Find the Record)' },
    { key: 'find', route: '/find', label: 'Find My Districts (Voting Location)' },
    { key: 'reps', route: '/reps', label: 'Who Represents Me' },
    { key: 'me', route: '/me', label: 'Join the People (PersonalDex)' },
    { key: 'my_stances', route: '/my-stances', label: 'Your Stances' },
    { key: 'align', route: '/align', label: 'Alignment' },
    { key: 'ballot', route: '/ballot', label: 'Ballot & Ballot Workshop' },
    { key: 'bills', route: '/library?mode=legislation', label: 'Bills & Legislation' },
    { key: 'library', route: '/library', label: 'The Library' },
    { key: 'tracker', route: '/tracker', label: 'Politician Tracker (Compare Reps)' },
    { key: 'voice', route: '/voice', label: 'District Voice' },
    { key: 'usa', route: '/usa', label: 'USA Voice' },
    { key: 'academy', route: '/academy', label: 'Voter Academy (Education Hub)' },
    { key: 'stances', route: '/stances', label: 'Browse Issues' },
    { key: 'evidence', route: '/evidence', label: 'Evidence Locker' },
    { key: 'money', route: '/money', label: 'Follow the Money' },
    { key: 'mandate', route: '/mandate', label: "The People's Mandate" },
    { key: 'courts', route: '/courts', label: 'Utah Courts' },
    { key: 'community', route: '/community', label: 'Community' },
    { key: 'about', route: '/about', label: 'About PolitiDex' },
    { key: 'terms', route: '/terms', label: 'Terms of Use' },
    { key: 'privacy', route: '/privacy', label: 'Privacy Policy' },
    { key: 'compass', route: '/compass', label: 'Full Compass Session' },
    { key: 'sunlight', route: '/sunlight', label: 'Sunlight Governance' },
    { key: 'sunlight_pharma', route: '/sunlight-pharma', label: 'Sunlight Pharma & Drug Pricing' },
    { key: 'sunlight_healthcare', route: '/sunlight-healthcare', label: 'Sunlight Healthcare' },
    { key: 'sunlight_banking', route: '/sunlight-banking', label: 'Sunlight Banking' },
    { key: 'sunlight_concrete', route: '/sunlight-concrete', label: 'Sunlight Concrete' },
    { key: 'sunlight_rmp', route: '/sunlight/rocky-mountain-power', label: 'Rocky Mountain Power Rate Case' }
  ];
  var COMPASS_ROUTE_ALIASES = {
    '/compass.html': '/compass',
    '/education': '/academy',
    '/learn': '/academy',
    '/bills': '/library?mode=legislation',
    '/compare': '/tracker',
    '/sunlight-governance': '/sunlight',
    '/terms-of-service': '/terms',
    '/terms-of-use': '/terms',
    '/tos': '/terms',
    '/privacy-policy': '/privacy',
    '/index.html': '/',
    '/home': '/'
  };
  var COMPASS_DETAIL_ROUTE_RE = /^\/(?:p|b|i|issue|d)\/[a-z0-9_-]{1,80}$/i;
  // Real bill files: /b/<sitting>/<number>, e.g. /b/118/H.R.%208035. Keeps exact
  // case, dots and %20 (and %2D / %E2%80%94); rejects other escapes and "..".
  var BILL_SITTING_RE = /^(?:1\d{2}|20\d{2}GS)$/;
  function canonicalCompassBillFileRoute(path) {
    var m = /^\/(?:b|bill)\/([^\/?#]+)\/([^\/?#]+)\/?$/i.exec(String(path || ''));
    if (!m) return '';
    var sitting = m[1], num = m[2];
    if (!BILL_SITTING_RE.test(sitting) || !/^[A-Za-z0-9.%\-]+$/.test(num)) return '';
    // Percent escapes are validated by decoding below: any escape whose decoded
    // text is a safe bill character (incl. multi-byte UTF-8 like %E2%80%94) is
    // accepted; encoded slash / backslash / dot, control bytes, ".." and
    // double-encoded escapes decode to text the checks below reject.
    var decoded;
    try { decoded = decodeURIComponent(num); } catch (e) { return ''; }
    if (!/^[A-Za-z0-9][A-Za-z0-9.\- \u2014]{0,79}$/.test(decoded) || decoded.indexOf('..') !== -1 || decoded !== decoded.trim()) return '';
    return '/b/' + sitting + '/' + num;
  }
  function canonicalCompassDistrictRoute(path) {
    var m = /^\/district\/([a-z]{2}-[a-z0-9_-]{1,60})(?:\.html)?\/?$/i.exec(String(path || ''));
    return m ? '/district/' + m[1].toLowerCase() : '';
  }
  function canonicalCompassVoteRoute(path) {
    var m = /^\/vote\/(\d{1,3})\/(house|senate)\/(\d{1,2})\/(?!0+$)(\d{1,5})\/?$/i.exec(String(path || ''));
    if (!m) return '';
    var congress = Number(m[1]), chamber = m[2].toLowerCase(), session = Number(m[3]), roll = Number(m[4]);
    if (congress < 1 || congress > 125 || (session !== 1 && session !== 2) || roll < 1 || roll > 2000) return '';
    return '/vote/' + congress + '/' + chamber + '/' + session + '/' + roll;
  }
  function canonicalCompassCommitteeRoute(path) {
    var m = /^\/committee\/([A-Za-z]{2,6}[0-9]{2})\/?$/.exec(String(path || ''));
    return m ? '/committee/' + m[1].toUpperCase() : '';
  }
  var COMPASS_BALLOT_SUBPAGES = ['az', 'ca', 'co', 'fl', 'fl-amendment-3', 'ga', 'il', 'mi', 'mn', 'nc', 'nv', 'ny', 'oh', 'pa', 'tx', 'ut-amendment-a', 'ut-amendment-b', 'wa', 'wi'].map(function (x) { return '/ballot/' + x; });

  function splitCompassRoute(route) {
    var s = String(route || '').trim();
    var hash = '', query = '';
    var h = s.indexOf('#');
    if (h >= 0) { hash = s.slice(h); s = s.slice(0, h); }
    var q = s.indexOf('?');
    if (q >= 0) { query = s.slice(q); s = s.slice(0, q); }
    return { path: s, query: query, hash: hash };
  }

  // Returns a verified same-origin PolitiDex route, or '' when unsafe/unknown.

  // Mission 2: client mirror of verifyCompassInpageRoute (server). Returns the
  // canonical route, '' when the route is one of these but invalid, or null when
  // it is not one of these routes.
  var COMPASS_VOICE_ROOM_ALIASES = { district: 'district', voice: 'district', 'my-district': 'district', usa: 'usa', national: 'usa', forum: 'forum', 'open-forum': 'forum', discussion: 'forum', leads: 'leads', exchange: 'leads', 'community-exchange': 'leads', evidence: 'leads', proposals: 'proposals', mandate: 'proposals', 'peoples-proposals': 'proposals' };
  var COMPASS_BALLOT_SEAT_KEYS = ['senate', 'house', 'governor', 'statesenate', 'statehouse', 'local'];
  function verifyClientInpageRoute(route) {
    var r = String(route || '').trim();
    var d = splitCompassRoute(r);
    var base = String(d.path || '').toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/';
    var q = d.query ? d.query.slice(1) : '';
    function keysOk(p, allowed) { var ok = true; p.forEach(function (_, k) { if (allowed.indexOf(k) === -1) ok = false; }); return ok; }
    if (base === '/find' && q) {
      var pf = new URLSearchParams(q);
      if (!keysOk(pf, ['zip', 'topic'])) return '';
      var z = pf.get('zip'), t = pf.get('topic');
      if (z !== null && !/^\d{5}$/.test(z)) return '';
      if (t !== null && !/^[a-z0-9_]{1,60}$/.test(t)) return '';
      var parts = [];
      if (z !== null) parts.push('zip=' + z);
      if (t !== null) parts.push('topic=' + t);
      return '/find' + (parts.length ? '?' + parts.join('&') : '');
    }
    if (base === '/voice' && q) {
      var pv = new URLSearchParams(q);
      if (!keysOk(pv, ['room'])) return '';
      var room = String(pv.get('room') || '').toLowerCase();
      if (!Object.prototype.hasOwnProperty.call(COMPASS_VOICE_ROOM_ALIASES, room)) return '';
      var cr = COMPASS_VOICE_ROOM_ALIASES[room];
      return cr === 'district' ? '/voice' : '/voice?room=' + cr;
    }
    if (base === '/ballot' && q) {
      var pb = new URLSearchParams(q);
      if (!keysOk(pb, ['seat'])) return '';
      var seat = String(pb.get('seat') || '').toLowerCase();
      return COMPASS_BALLOT_SEAT_KEYS.indexOf(seat) !== -1 ? '/ballot?seat=' + seat : '';
    }
    if (base === '/me' && q) {
      var pm = new URLSearchParams(q);
      if (!keysOk(pm, ['tab'])) return '';
      var tab = String(pm.get('tab') || '').toLowerCase();
      return ['positions', 'stars', 'ballot', 'saved'].indexOf(tab) !== -1 ? '/me?tab=' + tab : '';
    }
    return null;
  }
  function resolveCompassSiteRoute(route) {
    if (typeof route !== 'string') return '';
    var raw = route.trim();
    if (!raw || raw.length > 200) return '';
    if (raw.charAt(0) !== '/' || raw.charAt(1) === '/' || raw.charAt(1) === '\\') return '';
    if (/[\\\s<>"'\x60]/.test(raw)) return '';
    var parts = splitCompassRoute(raw);
    var path = parts.path, query = parts.query, hash = parts.hash;
    if (query && !/^\?[a-z0-9_=&%.,+-]*$/i.test(query)) return '';
    if (hash && !/^#[a-z0-9_-]{1,80}$/i.test(hash)) return '';
    if (path.indexOf('//') !== -1 || path.indexOf('..') !== -1 || /%2f|%5c|%2e/i.test(path)) return '';
    var billFile = canonicalCompassBillFileRoute(path);
    if (billFile) return billFile + query + hash;
    var committeeRoute = canonicalCompassCommitteeRoute(path);
    if (committeeRoute) return committeeRoute + query + hash;
    var voteRoute = canonicalCompassVoteRoute(path);
    if (voteRoute) return voteRoute + query + hash;
    var districtRoute = canonicalCompassDistrictRoute(path);
    if (districtRoute) return districtRoute + query + hash;
    var p = path.toLowerCase();
    if (p.length > 1) p = p.replace(/\/+$/, '') || '/';
    if (/\.html$/.test(p) && p !== '/compass.html' && p !== '/index.html') {
      var pretty = p.slice(0, -5);
      if (COMPASS_SITE_MAP.some(function (e) { return e.route.split(/[?#]/)[0] === pretty; })) p = pretty;
    }
    if (p.indexOf('/bill/') === 0) p = '/b/' + p.slice(6);
    if (p.indexOf('/person/') === 0) p = '/p/' + p.slice(8);
    var aliasQuery = '';
    if (Object.prototype.hasOwnProperty.call(COMPASS_ROUTE_ALIASES, p)) {
      var a = splitCompassRoute(COMPASS_ROUTE_ALIASES[p]);
      p = a.path;
      aliasQuery = a.query;
    }
    if (COMPASS_DETAIL_ROUTE_RE.test(p) || COMPASS_BALLOT_SUBPAGES.indexOf(p) !== -1) return p + query + hash;
    var entries = COMPASS_SITE_MAP.filter(function (e) { return splitCompassRoute(e.route).path === p; });
    if (!entries.length) return '';
    if (query) return p + query + hash;
    var exact = entries.filter(function (e) { return !splitCompassRoute(e.route).query; })[0] || entries[0];
    var b = splitCompassRoute(exact.route);
    return b.path + (b.query || aliasQuery) + (hash || b.hash);
  }

  function compassSiteMapLabel(route) {
    var r = resolveCompassSiteRoute(route);
    if (!r) return '';
    for (var i = 0; i < COMPASS_SITE_MAP.length; i++) if (COMPASS_SITE_MAP[i].route === r) return COMPASS_SITE_MAP[i].label;
    if (/^\/p\//.test(r)) return 'Politician Profile';
    if (/^\/b\//.test(r)) return 'Bill File';
    if (/^\/district\//.test(r)) return 'District Board';
    if (/^\/vote\//.test(r)) return 'Roll Call Vote';
    if (/^\/committee\//.test(r)) return 'Committee';
    return '';
  }

  // Final safety gate before any programmatic navigation: same-origin relative
  // path only, and it must resolve to a verified site-map route.
  function safeCompassNavHref(route) {
    var resolved = resolveCompassSiteRoute(route);
    if (!resolved) return '';
    var inpage = verifyClientInpageRoute(resolved);
    if (inpage === '') return '';
    if (inpage) resolved = inpage;
    var base = resolved.split('#')[0].split('?')[0];
    if (base.charAt(0) !== '/' || base.charAt(1) === '/') return '';
    if (base !== '/' && !SAFE_HREF_RE.test(base) && !canonicalCompassBillFileRoute(base)) return '';
    try {
      var u = new URL(resolved, root.location && root.location.href ? root.location.href : 'https://politidex.fyi/');
      if (root.location && root.location.origin && root.location.origin !== 'null' && u.origin !== root.location.origin) return '';
    } catch (e) { return ''; }
    return enrichFindHref(resolved);
  }

  function compassNavIsCurrent(href) {
    try {
      var loc = root.location || {};
      var d = splitCompassRoute(href);
      var dp = d.path.toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/';
      var cp = String(loc.pathname || '/').toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/';
      if (dp === '/index') dp = '/';
      if (cp === '/index') cp = '/';
      if (dp !== cp) return false;
      if (d.query && d.query !== String(loc.search || '')) return false;
      if (d.hash && d.hash !== String(loc.hash || '')) return false;
      return true;
    } catch (e) { return false; }
  }

  var pendingPageNav = null;
  function cancelPendingPageNavigation() {
    if (pendingPageNav && pendingPageNav.timer) clearTimeout(pendingPageNav.timer);
    pendingPageNav = null;
  }
  // Compass compare (/tracker?compare=a,b) and topic (/p/<slug>?topic=<key>#stances)
  // jumps that land on the page the visitor is already on: change the address in
  // place and let that page's own handler (compare-table.js / person-file.js)
  // open the comparison or jump to the issue row, instead of reloading.
  function compassSamePageDeepLink(href) {
    try {
      var safe = safeCompassNavHref(href);
      if (!safe) return false;
      var d = splitCompassRoute(safe);
      var loc = root.location || {};
      var norm = function (x) { return String(x || '/').toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/'; };
      var dp = norm(d.path), cp = norm(loc.pathname);
      var isCompare = dp === '/tracker' && /[?&]compare=/.test(d.query || '');
      var isTopic = /^\/p\/[a-z0-9_]+$/i.test(dp) && /[?&]topic=/.test(d.query || '');
      if (!isCompare && !isTopic) return false;
      if (dp !== cp) return false;
      if (isTopic) {
        var here = cp.replace(/^\/p\//, '');
        if (!here) return false;
      }
      var before = String(loc.search || '') + String(loc.hash || '');
      var next = d.path + (d.query || '') + (d.hash || '');
      root.history.pushState(null, '', next);
      var after = String(loc.search || '') + String(loc.hash || '');
      if (before !== after) {
        try { root.dispatchEvent(new PopStateEvent('popstate', { state: null })); } catch (e) { try { root.dispatchEvent(new Event('popstate')); } catch (e2) {} }
        if (String(loc.hash || '') && d.hash && before.split('#')[1] !== String(loc.hash || '').slice(1)) {
          try { root.dispatchEvent(new HashChangeEvent('hashchange')); } catch (e) { try { root.dispatchEvent(new Event('hashchange')); } catch (e2) {} }
        }
      }
      if (isCompare && typeof root._cmpOpenFromUrl === 'function') { try { root._cmpOpenFromUrl(true); } catch (e) {} }
      if (isTopic && typeof root._pdxJumpToTopicFromUrl === 'function') { try { root._pdxJumpToTopicFromUrl(); } catch (e) {} }
      return true;
    } catch (e) { return false; }
  }

  function goToCompassHref(href) {
    try {
      if (compassSamePageDeepLink(href)) return;
      if (typeof root.__pdxNavigate === 'function') root.__pdxNavigate(href);
      else root.location.assign(href);
    } catch (e) {}
  }
  // Navigate after a short pause so the reply (and spoken confirmation) lands
  // first. If Compass is still speaking, wait for it (bounded), then go.
  function scheduleCompassPageNavigation(href, opts) {
    if (!href || compassNavIsCurrent(href)) return false;
    cancelPendingPageNavigation();
    var spoken = !!(opts && opts.spoken);
    var started = Date.now();
    var nav = { href: href, timer: null };
    pendingPageNav = nav;
    function tick() {
      if (pendingPageNav !== nav) return;
      var synthSpeaking = false;
      try { synthSpeaking = !!(root.speechSynthesis && (root.speechSynthesis.speaking || root.speechSynthesis.pending)); } catch (e) {}
      var andrewWaiting = !!(andrewActive || andrewIsPlaying());
      if (spoken && ((synthSpeaking && Date.now() - started < 12000) || (andrewWaiting && Date.now() - started < 1100))) { nav.timer = setTimeout(tick, 250); return; }
      pendingPageNav = null;
      if (compassNavIsCurrent(href)) return;
      carrySpeechAcrossNavigation(lastSpokenReply || arrivalLineFor(href, ''), href);
      goToCompassHref(href);
    }
    nav.timer = setTimeout(tick, spoken ? 700 : 900);
    return true;
  }

  function detectClientNavigationIntent(text) {
    var t = String(text || '').toLowerCase().replace(/[\u2019']/g, "'").replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return null;
    var hasNavVerb = /\b(take me|go to|bring me|open|show me|navigate|head to|jump to|where (can|do) i|let me|send me|get me to)\b/.test(t);
    if (!hasNavVerb) return null;
    // Conversational questions ("show me how the bills work", "open question: why...")
    // stay with the AI backend unless the phrasing is an explicit "take me" request.
    if (/\b(how|why|what|who|when|whether|explain|mean|means|work|works)\b/.test(t) &&
        !/\b(take me|bring me|go to|navigate|head to|jump to|send me|where (can|do) i)\b/.test(t)) return null;
    function hit(route, label, reply, tile) { var o = { route: route, label: label, reply: reply }; if (tile) o.tile = tile; return o; }
    // Sunlight ledgers first (specific before the hub).
    if (/\bsunlight\b/.test(t) || /\b(rocky mountain power|rate case)\b/.test(t)) {
      if (/\b(pharma\w*|drug (prices?|pricing)|prescription)\b/.test(t)) return hit('/sunlight-pharma', 'Sunlight Pharma & Drug Pricing', 'Taking you to Sunlight Pharma and Drug Pricing.');
      if (/\b(health ?care|hospitals?)\b/.test(t)) return hit('/sunlight-healthcare', 'Sunlight Healthcare', 'Taking you to Sunlight Healthcare.');
      if (/\b(banking|banks?)\b/.test(t)) return hit('/sunlight-banking', 'Sunlight Banking', 'Taking you to Sunlight Banking.');
      if (/\bconcrete\b/.test(t)) return hit('/sunlight-concrete', 'Sunlight Concrete', 'Taking you to Sunlight Concrete.');
      if (/\b(rocky mountain power|rate case|utilities|power)\b/.test(t)) return hit('/sunlight/rocky-mountain-power', 'Rocky Mountain Power Rate Case', 'Taking you to the Rocky Mountain Power rate case page.');
      if (/\bsunlight\b/.test(t)) return hit('/sunlight', 'Sunlight Governance', 'Taking you to Sunlight Governance.');
    }
    if (/\b(set (my |your )?stances?|my stances?|join the people|start my profile|my profile)\b/.test(t)) {
      return hit('/me', 'Join the People (Set Your Stances)', 'Taking you to Join the People where you can set your stances and compare them with politicians.', 'join');
    }
    if (/\b(alignment tool|alignment page|alignment hub|my alignment|who lines up with me|align page|alignment)\b/.test(t)) {
      return hit('/align', 'Alignment', 'Opening Alignment so you can see who lines up with your stances.');
    }
    if (/\b(build (my |a )?ballot|my ballot|ballot and location|ballot workshop|the ballot|ballot)\b/.test(t)) {
      return hit('/ballot', 'Ballot & Location', 'Opening Ballot & Location so you can see your seats and build your ballot.', 'ballot');
    }
    if (/\b(find my reps?|who represents me|set my location|my representatives?|voting location|find my districts?)\b/.test(t)) {
      return hit('/find', 'Find My Reps', 'Opening the location finder so you can see who represents you.', 'ballot');
    }
    if (/\b(compare (two |some |the )?(reps?|politicians?|candidates|records)|politician tracker|all politicians|tracker)\b/.test(t) || /\blet me compare\b/.test(t)) {
      return hit('/tracker', 'Politician Tracker (Compare Reps)', 'Opening the Politician Tracker where you can browse and compare reps side by side.');
    }
    if (/\b(bills? page|bills and legislation|legislation( library| page)?|the bills|bills library|library of bills)\b/.test(t)) {
      return hit('/library?mode=legislation', 'Bills & Legislation', 'Opening the Legislation library with the bills and measures.');
    }
    if (/\b(the library|digital library)\b/.test(t)) {
      return hit('/library', 'The Library', 'Opening the Library.');
    }
    if (/\busa voice\b/.test(t)) {
      return hit('/usa', 'USA Voice', 'Taking you to USA Voice.');
    }
    if (/\b(district voice|my rooms?|community rooms?|voice rooms?)\b/.test(t)) {
      return hit('/voice', 'District Voice', 'Taking you to District Voice.', 'voice');
    }
    if (/\b(education hub|voter academy|the academy|academy|learn page|education page|lessons)\b/.test(t)) {
      return hit('/academy', 'Voter Academy (Education Hub)', 'Opening the Voter Academy, the PolitiDex education hub.');
    }
    if (/\b(full compass|compass page|compass session)\b/.test(t)) {
      return hit('/compass', 'Full Compass Session', 'Opening the full Compass page.');
    }
    if (/\b(evidence locker|evidence page)\b/.test(t)) {
      return hit('/evidence', 'Evidence Locker', 'Opening the Evidence Locker.');
    }
    if (/\b(follow the money|money page)\b/.test(t)) {
      return hit('/money', 'Follow the Money', 'Opening Follow the Money.');
    }
    if (/\b(browse issues|issues page|stances page)\b/.test(t)) {
      return hit('/stances', 'Browse Issues', 'Opening Browse Issues.');
    }
    if (/\b(about politidex|about page)\b/.test(t)) {
      return hit('/about', 'About PolitiDex', 'Opening About PolitiDex.');
    }
    if (/\b(terms of service|terms of use|terms page|the terms|tos)\b/.test(t) || /^(take me to|go to|bring me to|open|show me|navigate to|head to|jump to|pull up|view|visit)\s+(the\s+)?terms$/.test(t)) {
      return hit('/terms', 'Terms of Use', 'Opening PolitiDex Terms of Use.');
    }
    if (/\b(privacy policy|privacy page|privacy notice|the privacy)\b/.test(t) || /^(take me to|go to|bring me to|open|show me|navigate to|head to|jump to|pull up|view|visit)\s+(the\s+)?privacy$/.test(t)) {
      return hit('/privacy', 'Privacy Policy', 'Opening the PolitiDex Privacy Policy.');
    }
    if (/\b(explore the record|all seeing eye|search politicians?|say vs do|find the record|search page)\b/.test(t)) {
      return hit('/#say-vs-do', 'Explore the Record', 'Taking you to Explore the Record.', 'record');
    }
    if (/\b(home ?page|go home|back home|take me home|bring me home|main page|front page)\b/.test(t)) {
      return hit('/', 'PolitiDex Home', 'Taking you back to the PolitiDex homepage.');
    }
    return null;
  }

  function executeClientNavigation(nav, spoken) {
    if (!nav || !nav.route) return false;
    var keepCompact = !!(spoken && inPlaceVoice && ui && ui.chat.hidden);
    appendMessage('compass', nav.reply);
    noteCompassClientReply(nav.reply);
    if (keepCompact) setGlimpse('Compass: ' + nav.reply, 'reply');
    if (nav.tile && welcomeOpen()) {
      var tileBtn = doc.querySelector('#pdx-first-visit-coach [data-pdxfc-tile="' + nav.tile + '"]');
      if (tileBtn) { try { tileBtn.click(); } catch (e) {} }
    }
    executeStageDirections({ navigate: { route: nav.route, label: nav.label } });
    var targetHref = safeCompassNavHref(nav.route);
    var curPath = (root.location && root.location.pathname) || '/';
    var shouldNavigate = !!targetHref && targetHref.indexOf('/#') !== 0 && !compassNavIsCurrent(targetHref);
    if (targetHref && targetHref.indexOf('/#') === 0 && curPath !== '/' && curPath !== '/index.html') shouldNavigate = true;
    speak(nav.reply, spoken ? function () {
      if (shouldNavigate) {
        carrySpeechAcrossNavigation(arrivalLineFor(targetHref, nav.label), targetHref);
        goToCompassHref(targetHref);
      } else {
        afterSpokenReply();
      }
    } : null);
    if (!spoken) {
      setState('idle');
      if (shouldNavigate) {
        setTimeout(function () {
          carrySpeechAcrossNavigation(arrivalLineFor(targetHref, nav.label), targetHref);
          goToCompassHref(targetHref);
        }, 450);
      }
    }
    return true;
  }

  /* Education Hub visual tour: "tour the education hub", "walk me through the
     voter academy", "show me around the academy" start the guided tour locally. */
  function isEducationHubTourRequest(text) {
    var t = String(text || '').toLowerCase().replace(/[\u2019']/g, "'").replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return false;
    if (!/\b(education hub|voter academy|academy|learn page|education page)\b/.test(t)) return false;
    return /\b(tour|walk me through|walk through|walkthrough|show me around|guide me (through|around)|step by step)\b/.test(t);
  }

  function startEducationHubTourFromRequest(text) {
    appendMessage('user', text);
    if (ui && ui.input) { ui.input.value = ''; autoGrowInput(); }
    if (startGuidedWalkthrough('education-hub-tour')) {
      appendMessage('bot', 'Starting the Education Hub tour. I will walk you through each section of the Voter Academy.');
      return true;
    }
    return false;
  }

  /* ══ Claim → Official Record receipt, inside Compass ═══════════════════════
     The search box no longer runs claim checks. A claim typed or spoken into
     Compass is checked against /api/claim-resolve (the same resolver the Door 1
     "Check a claim" desk uses). When the resolver returns a confident address
     (resolved, confidence >= 0.72) Compass shows the sourced receipt — the
     person's own stated position beside their own cited vote — plus a button
     that takes the reader to that issue on the person's profile and highlights
     it, using the existing page-navigation handoff. No Compass AI turn is sent,
     so a guest's Compass allowance is not spent.

     Anything the resolver cannot place confidently (no tracked politician, no
     issue, low confidence, an error, a timeout) falls through silently to the
     normal Compass turn. Compass never prints the resolver's "could not find a
     politician" reason for an ordinary question. ═══════════════════════════ */
  var CLAIM_RESOLVE_ENDPOINT = '/api/claim-resolve';
  var CLAIM_CONFIDENCE_GATE = 0.72;
  var CLAIM_MIN_CHARS = 40;
  var CLAIM_MIN_WORDS = 6;
  var CLAIM_MAX_CHARS = 1200;
  var CLAIM_RESOLVE_TIMEOUT_MS = 9000;
  var claimTurnSeq = 0;

  function compassClaimInvoked(text) {
    return /\b(check|verify|fact[- ]?check) (this |that |the )?claim\b|\bclaim check\b|\bis it true that\b|\btrue or false\b/i.test(String(text || ''));
  }
  // Paste-shaped, the same blunt gate claim-check.js uses, or an explicit
  // request to check a claim. Questions (ending in "?") stay questions unless
  // the reader explicitly asks for a claim check.
  function compassLooksLikeClaim(text) {
    var s = String(text || '').trim();
    if (!s || s.length > CLAIM_MAX_CHARS) return false;
    var invoked = compassClaimInvoked(s);
    if (/\?\s*$/.test(s) && !invoked) return false;
    if (/^(how|where|what|who|which|when|why|can|could|do|does|show|take|open|tell|find|list)\b/i.test(s) && !invoked) return false;
    if (invoked) return s.split(/\s+/).filter(Boolean).length >= 4;
    return s.length >= CLAIM_MIN_CHARS && s.split(/\s+/).filter(Boolean).length >= CLAIM_MIN_WORDS;
  }

  function compassLoadScript(src, ready) {
    return new Promise(function (resolve) {
      try { if (ready()) return resolve(true); } catch (e) {}
      var sel = 'script[src="' + src + '"], script[src="' + src.replace(/^\//, '') + '"]';
      var ex = null;
      try { ex = doc.querySelector(sel); } catch (e) {}
      var s = ex;
      if (!s) {
        s = doc.createElement('script');
        s.src = src;
        s.async = false;
        (doc.head || doc.documentElement).appendChild(s);
      }
      var tries = 0;
      (function poll() {
        var ok = false;
        try { ok = !!ready(); } catch (e) {}
        if (ok) return resolve(true);
        if (++tries > 60) return resolve(false);
        setTimeout(poll, 100);
      })();
      s.addEventListener('error', function () { resolve(false); });
    });
  }
  function compassEnsureReceiptModules() {
    var hasCss = false;
    try { hasCss = !!doc.querySelector('link[href*="say-vs-do.css"]'); } catch (e) {}
    if (!hasCss) {
      try {
        var l = doc.createElement('link');
        l.rel = 'stylesheet'; l.href = '/say-vs-do.css';
        (doc.head || doc.documentElement).appendChild(l);
      } catch (e) {}
    }
    return compassLoadScript('/voting-record.js', function () { return root.PDXVotingRecord && typeof root.PDXVotingRecord.fetchMember === 'function'; })
      .then(function () { return compassLoadScript('/say-vs-do.js', function () { return root.PDXReceipts && typeof root.PDXReceipts.cardHTML === 'function'; }); })
      .then(function () { return compassLoadScript('/receipt-cards.js', function () { return root.PDXReceiptCards && typeof root.PDXReceiptCards.find === 'function'; }); });
  }

  // Same comparison claim-check.js makes: the direction the claim asserts
  // against the direction the record points (stated position + engine verdict).
  function compassClaimStatus(card, direction) {
    try {
      if (root.PDXClaimCheck && typeof root.PDXClaimCheck.statusFor === 'function') {
        return root.PDXClaimCheck.statusFor(card, direction) || '';
      }
    } catch (e) {}
    if (!card || !card.said || !card.verdict) return '';
    if (direction !== 'supports' && direction !== 'opposes') return '';
    var stanceDir = card.said.word === 'Supports' ? 'supports' : card.said.word === 'Opposes' ? 'opposes' : '';
    if (!stanceDir) return '';
    var key = card.verdict.key;
    if (key === 'omnibus') key = (card.saydoVerdict && card.saydoVerdict.key) || '';
    if (key !== 'consistent' && key !== 'contradicts') return '';
    var recordDir = key === 'consistent' ? stanceDir : (stanceDir === 'supports' ? 'opposes' : 'supports');
    return recordDir === direction ? 'supported' : 'contradicted';
  }

  function compassClaimIssueLabel(issueKey, fallback) {
    try {
      var def = (root.ISSUE_MAP || {})[issueKey];
      if (def && def.label) return String(def.label).replace(/^[\W_]+/, '').trim();
    } catch (e) {}
    return String(fallback || issueKey || '').replace(/_/g, ' ').trim();
  }

  function compassClaimProfileHref(pid, issueKey) {
    var href = '/p/' + encodeURIComponent(pid);
    if (issueKey && /^[a-z0-9_]{1,80}$/.test(issueKey)) href += '?topic=' + encodeURIComponent(issueKey);
    return href;
  }

  function compassGoToClaimRecord(href) {
    var safe = safeCompassNavHref(href);
    if (!safe) return;
    var pn = inferCompassPageNav(safe) || { kind: 'person', collapse: true };
    dismissBlockingWelcomeForPageNav();
    collapseCompassPanelForPageNav();
    writeCompassPageNavHandoff(pn, safe);
    if (compassNavIsCurrent(safe) || pageNavPath(splitCompassRoute(safe).path) === pageNavPath(root.location && root.location.pathname)) {
      resumeCompassPageNav();
      return;
    }
    scheduleCompassPageNavigation(safe, { spoken: false });
  }

  function renderCompassClaimReceipt(claim, reading, card) {
    if (!ui || !ui.log) return;
    var wrap = doc.createElement('div');
    wrap.className = 'pdx-co-msg pdx-co-msg-compass pdx-co-claim-receipt';
    wrap.setAttribute('data-compass-claim-receipt', '1');
    var issueLabel = reading.issueLabel;
    var dirText = reading.direction === 'opposes' ? 'oppose it' : 'support it';
    var status = card ? compassClaimStatus(card, reading.direction) : '';
    var statusText = status === 'supported' ? '✓ Supported by the record'
      : status === 'contradicted' ? '⚠ Contradicted by the record'
      : card ? 'Related record' : '';

    var head = doc.createElement('div');
    head.className = 'pdx-co-claim-head';
    head.style.cssText = 'font-weight:700;margin:0 0 .35rem;';
    head.textContent = '🧾 Official Record receipt';
    wrap.appendChild(head);

    var rd = doc.createElement('div');
    rd.className = 'pdx-co-claim-reading';
    rd.style.cssText = 'font-size:.85rem;opacity:.9;margin:0 0 .4rem;';
    rd.textContent = 'Read as ' + reading.politician + ' · ' + issueLabel + ' · the claim says they ' + dirText + '.';
    wrap.appendChild(rd);

    if (card) {
      if (statusText) {
        var st = doc.createElement('div');
        st.className = 'pdx-co-claim-status';
        st.style.cssText = 'font-weight:700;margin:0 0 .4rem;';
        st.textContent = statusText;
        wrap.appendChild(st);
      }
      var cardHost = doc.createElement('div');
      cardHost.className = 'pdx-co-claim-card pdxcc-card';
      var cardHtml = '';
      try {
        if (root.PDXReceipts && typeof root.PDXReceipts.cardHTML === 'function') {
          cardHtml = root.PDXReceipts.cardHTML(card, { actions: false }) || '';
        }
      } catch (e) { cardHtml = ''; }
      if (cardHtml) {
        cardHost.innerHTML = cardHtml;
      } else {
        var saidWord = card.said && card.said.word ? String(card.said.word) + ' ' : '';
        cardHost.textContent = 'Stated position: ' + saidWord + issueLabel + '. ' +
          (card.headline ? 'Cited record: ' + card.headline + '. ' : '') +
          (card.date ? card.date + '. ' : '');
        if (card.source && card.source.url) {
          var src = doc.createElement('a');
          src.href = card.source.url; src.target = '_blank'; src.rel = 'noopener';
          src.textContent = '🔗 ' + (card.source.label || 'Official record');
          cardHost.appendChild(src);
        }
      }
      wrap.appendChild(cardHost);
    } else {
      var miss = doc.createElement('p');
      miss.style.cssText = 'margin:0 0 .4rem;';
      miss.textContent = 'No matching formal act on file yet for ' + reading.politician + ' on ' + issueLabel + ' — not the same as they never did it.';
      wrap.appendChild(miss);
    }

    var href = compassClaimProfileHref(reading.pid, reading.issueKey);
    var row = doc.createElement('div');
    row.className = 'pdx-co-nav-cue';
    row.style.cssText = 'margin-top:.5rem;';
    var a = doc.createElement('a');
    a.className = 'pdx-co-btn pdx-co-btn-gold pdx-co-btn-sm';
    a.href = href;
    a.setAttribute('data-compass-claim-goto', '1');
    a.textContent = 'Show me on ' + reading.politician + '’s ' + issueLabel + ' record →';
    a.addEventListener('click', function (ev) {
      try { if (ev && (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button)) return; } catch (e) {}
      if (ev && ev.preventDefault) ev.preventDefault();
      compassGoToClaimRecord(href);
    });
    row.appendChild(a);
    wrap.appendChild(row);

    var fine = doc.createElement('p');
    fine.style.cssText = 'margin:.45rem 0 0;font-size:.75rem;opacity:.75;';
    fine.textContent = 'One receipt, not a whole record. It cites one act on one issue.';
    wrap.appendChild(fine);

    ui.log.appendChild(wrap);
    scrollLogToBottom();
    saveChat();
  }

  // Returns true when the claim was answered here; false means "carry on with
  // the normal Compass turn".
  function tryCompassClaimReceipt(text, spoken, continueNormal) {
    if (!compassLooksLikeClaim(text)) return false;
    var seq = ++claimTurnSeq;
    var claim = String(text || '').trim().slice(0, CLAIM_MAX_CHARS);
    var settled = false;
    var fallThrough = function () {
      if (settled || seq !== claimTurnSeq) return;
      settled = true;
      try { continueNormal(); } catch (e) { handleResult({ fallback_to_manual: true }, !!spoken); }
    };
    var timer = setTimeout(fallThrough, CLAIM_RESOLVE_TIMEOUT_MS);
    var ctrl = null;
    try { if (typeof AbortController === 'function') ctrl = new AbortController(); } catch (e) {}
    if (ctrl) setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, CLAIM_RESOLVE_TIMEOUT_MS);
    fetch(CLAIM_RESOLVE_ENDPOINT, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ claim: claim }),
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      return res.json().then(function (d) { return { ok: res.ok, d: d }; }, function () { return { ok: false, d: null }; });
    }).then(function (r) {
      var d = r.d;
      if (!r.ok || !d || d.resolved !== true || !(Number(d.confidence) >= CLAIM_CONFIDENCE_GATE) || !d.pid || !d.issueKey) {
        clearTimeout(timer);
        fallThrough();
        return null;
      }
      var reading = {
        pid: String(d.pid),
        issueKey: String(d.issueKey),
        direction: d.direction === 'opposes' ? 'opposes' : 'supports',
        politician: String((d.display && d.display.politician) || d.pid),
        issueLabel: compassClaimIssueLabel(d.issueKey, d.display && d.display.issue),
        confidence: Number(d.confidence)
      };
      return compassEnsureReceiptModules().then(function () {
        var RC = root.PDXReceiptCards;
        if (!RC || typeof RC.warm !== 'function' || typeof RC.find !== 'function') return { reading: reading, card: null };
        return RC.warm(reading.pid).then(function () {
          var card = null;
          try { card = RC.find(reading.pid, reading.issueKey); } catch (e) { card = null; }
          return { reading: reading, card: card };
        }, function () { return { reading: reading, card: null }; });
      });
    }).then(function (out) {
      if (!out) return;
      clearTimeout(timer);
      if (settled || seq !== claimTurnSeq) return;
      settled = true;
      renderCompassClaimReceipt(claim, out.reading, out.card);
      var line = out.card
        ? 'Here is the Official Record receipt for ' + out.reading.politician + ' on ' + out.reading.issueLabel + '. Use the button to see it on their profile.'
        : 'I found ' + out.reading.politician + ' on ' + out.reading.issueLabel + ', but there is no matching formal act on file yet.';
      noteCompassClientReply(line);
      try { speak(line, spoken ? afterSpokenReply : null); } catch (e) {}
      if (!spoken) setState('idle');
      else if (!voiceLoop) setState('idle');
    }).catch(function () {
      clearTimeout(timer);
      fallThrough();
    });
    return true;
  }

  // Item 9 (Colt, Dec 31 2026): questions about the Word vs Action lens toggle
  // are answered from the toggle labels actually rendered on this profile.
  function lensToggleAnswer(text) {
    var t = String(text || '').toLowerCase();
    if (!/\b(toggle|switch|buttons?|tabs?|options?|lens|lenses)\b/.test(t)) return null;
    if (!/\b(all actions|all votes|bills signed|bills|word verse|word vs|lens|lenses|toggle)\b/.test(t)) return null;
    if (!/\b(what|which|mean|means|difference|wording|say|says|label|labels|about|explain|does|do)\b/.test(t)) return null;
    if (/^\s*(switch|change|use)\b/.test(t)) return null;
    var list = collectLensToggleLabels();
    if (list.length < 2) return null;
    var names = list.map(function (x) { return '\u201c' + x.label.replace(/\s*\d+(\.\d+)?%.*$/, '').trim() + '\u201d'; });
    var sel = list.filter(function (x) { return x.active; })[0];
    var joined = names.length === 2 ? names[0] + ' and ' + names[1] : names.slice(0, -1).join(', ') + ', and ' + names[names.length - 1];
    var reply = 'The Word vs Action toggle on this page has ' + names.length + ' options: ' + joined + '.' +
      (sel ? ' Right now ' + '\u201c' + sel.label.replace(/\s*\d+(\.\d+)?%.*$/, '').trim() + '\u201d is selected.' : '') +
      ' Each option scores the same words against a different slice of the official record.';
    return reply;
  }
  function answerLensToggleLocally(text, spoken) {
    var reply = null;
    try { reply = lensToggleAnswer(text); } catch (e) { reply = null; }
    if (!reply) return false;
    appendMessage('compass', reply);
    noteCompassClientReply(reply);
    speak(reply, spoken ? afterSpokenReply : null);
    if (!spoken) setState('idle');
    return true;
  }

  function sendText(text) {
    text = String(text || '').trim();
    if (!text) return;
    stopCompassSpeechForUser();
    if (isStopVoiceCommand(text)) {
      if (ui && ui.input) { ui.input.value = ''; autoGrowInput(); }
      setState('idle');
      return;
    }
    if (handleIssueOfferAnswer(text, false)) { if (ui && ui.input) { ui.input.value = ''; autoGrowInput(); } return; }
    claimTurnSeq++;
    if (isWelcomeTourRequest(text)) { requestWelcomeTour(text); return; }
    if (tryHandsFreeCursorCommand(text, false)) {
      cancelActiveTourForQuery();
      return;
    }
    if (tryBillJumpCommand(text, false, function () { billJumperForwardText(text); })) {
      return;
    }
    if (isEducationHubTourRequest(text)) {
      cancelActiveTourForQuery();
      stopMiniPageTour(true);
      if (startEducationHubTourFromRequest(text)) return;
    }
    if (isFourTabsRequest(text) && welcomeOpen() && startTour()) {
      if (ui && ui.input) { ui.input.value = ''; autoGrowInput(); }
      return;
    }
    cancelActiveTourForQuery();
    stopMiniPageTour(true);
    appendMessage('user', text);
    if (ui && ui.input) { ui.input.value = ''; autoGrowInput(); }
    rememberGuidedTurn(text, null);
    lastInputWasVoice = false;
    if (voiceLoop) stopVoiceLoop();
    var navIntent = detectClientNavigationIntent(text);
    if (navIntent) { executeClientNavigation(navIntent, false); return; }
    var pnFallback = detectClientPageNavFallback(text);
    if (answerLensToggleLocally(text, false)) return;
    setState('thinking');
    startTurnAck(text);
    var sgReply = buildLocalCompassReply(text);
    var pnOffline = function () {
      if (pnFallback) { runClientPageNavFallback(pnFallback, false); return true; }
      return false;
    };
    var continueNormalTurn = function () {
    ensureController().then(function (c) {
      if (!c) { if (!pnOffline()) handleResult(sgReply ? sunlightLocalResult(sgReply) : { fallback_to_manual: true }); return; }
      return c.sendTurn(text).then(function (res) {
        if ((!res || res.fallback_to_manual || res.mode === 'manual') && pnOffline()) return;
        if (sgReply && (!res || res.fallback_to_manual || res.mode === 'manual')) res = sunlightLocalResult(sgReply);
        handleResult(res, false);
      });
    }).catch(function () { if (!pnOffline()) handleResult(sgReply ? sunlightLocalResult(sgReply) : { fallback_to_manual: true }); });
    };
    // A confident claim is answered from the resolver with no AI turn (no guest quota).
    if (tryCompassClaimReceipt(text, false, continueNormalTurn)) return;
    continueNormalTurn();
  }

  function sunlightLocalResult(reply) {
    var out = { mode: 'frontier', fallback_to_manual: false, reply: reply, suggested_topics: [], actions: [], sunlight_solution: true };
    if (reply && reply === SET_STANCES_HOWTO_REPLY) {
      out.stage_directions = { navigate: { route: '/my-stances', label: 'Your Stances' }, page_nav: { kind: 'stances', collapse: true } };
      out.site_howto = 'set_stances';
      out.client_stage = true;
    }
    return out;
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
    var managedSubmit = recorderManaged && !discard && recorder && recorder.state === 'recording';
    if (!managedSubmit && (recorderPending || recorderManaged)) {
      recorderSeq++;
      recorderPending = false;
      recorderManaged = false;
    }
    cleanupRecorderMonitor();
    if (managedSubmit) {
      try { recorder.stop(); } catch (e) {
        recorderSeq++;
        recorderManaged = false;
        if (recStream) { try { recStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e2) {} }
        recStream = null;
        recorder = null;
        setMicMuted(true);
        setState('idle');
      }
      return;
    }
    if (recorder && recorder.state === 'recording') {
      if (discard) recorder.onstop = null;
      try { recorder.stop(); } catch (e) {}
    }
    if (recStream) { try { recStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} recStream = null; }
    recorder = null;
    if (ui && ui.mic) { ui.mic.setAttribute('aria-pressed', 'false'); if (ui.micLabel) ui.micLabel.textContent = 'Unmute mic'; }
    if (state === 'listening') setState('idle');
  }

  /* ── Hands-free back-and-forth voice loop ──────────────────────────────
     Tap Talk → Compass listens (browser SpeechRecognition when available, so the
     words go to the AI as text — the same reliable path as typing). After the
     reply is spoken, listening restarts automatically until Stop / close / typing. */
  // Raised from 2s to 2.8s (Colt, Jan 1 2027): natural pauses mid-answer must not end the turn.
  var VOICE_SILENCE_DEBOUNCE_MS = 2800;
  // Fix 7 echo/7s: when the mic is open and Compass is not guiding a tour or
  // direction, give the visitor 7 seconds of silence to think and speak.
  var VOICE_LISTEN_WINDOW_MS = 7000;
  // Fix 7 echo gate: never listen while Compass audio is playing, during gaps
  // between tour clips, or within this cooldown after Compass stops speaking.
  var ECHO_COOLDOWN_MS = 400;
  var compassAudioQuietSince = 0;
  var compassAudioWasActive = false;
  var voiceLoop = false;
  var inPlaceVoice = false; // conversation running while the chat drawer stays closed
  var firstIntroLocked = false; // Fix 7: true while the first welcome intro + handoff plays
  var firstIntroHandoffDone = false;
  var recog = null;
  var voiceTurnBuf = null;
  var voiceRestartTimer = null;
  var recogStartedAt = 0;
  var recogGotSpeech = false;
  var recogRapidEnds = 0;
  var recogInputFocused = false;
  var lastMicUiMode = null;
  function SR() {
    var ua = (root.navigator && root.navigator.userAgent) || '';
    if (/Firefox\/|FxiOS\//i.test(ua)) return null;
    return root.SpeechRecognition || root.webkitSpeechRecognition || null;
  }

  function isNoiseFragment(text) {
    var clean = String(text || '').replace(/[^a-z0-9\s]/gi, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    if (!clean) return true;
    if (/^\d+$/.test(clean)) return false;
    if (clean.length < 2) return true;
    if (/^(uh|um|umm|uhh|hm|hmm|hmmm|ah|ahh|er|erm|eh|oh|mhm)$/.test(clean)) return true;
    return false;
  }

  function createVoiceTurnBuffer(opts) {
    opts = opts || {};
    var debounceMs = typeof opts.debounceMs === 'number' ? opts.debounceMs : VOICE_SILENCE_DEBOUNCE_MS;
    var finalParts = [];
    var interimText = '';
    var timer = null;
    var committed = false;

    function combined() {
      return (finalParts.join(' ') + ' ' + interimText).replace(/\s+/g, ' ').trim();
    }
    function clearTimer() {
      if (timer) { clearTimeout(timer); timer = null; }
    }
    function flush() {
      clearTimer();
      if (committed) return '';
      var out = combined();
      finalParts = [];
      interimText = '';
      if (isNoiseFragment(out)) return '';
      committed = true;
      if (typeof opts.onCommit === 'function') opts.onCommit(out);
      return out;
    }
    function schedule() {
      clearTimer();
      // The 7s listening window is the time a visitor gets to think and start
      // speaking. Once they have spoken, keep the established ~2s end-of-
      // utterance silence so a finished sentence is not held for 7s.
      var wait = debounceMs > VOICE_SILENCE_DEBOUNCE_MS ? VOICE_SILENCE_DEBOUNCE_MS : debounceMs;
      timer = setTimeout(function () { hideAutoSendCountdown(); flush(); }, wait);
      try { showAutoSendCountdown(wait); } catch (e) {}
    }
    return {
      push: function (finalSeg, interimSeg) {
        if (committed) return;
        var f = String(finalSeg || '').trim();
        var im = String(interimSeg || '').trim();
        if (f) finalParts.push(f);
        interimText = im;
        var cur = combined();
        if (cur) {
          if (typeof opts.onInterim === 'function') opts.onInterim(cur);
          schedule();
        }
      },
      hasPending: function () { return !committed && !!combined(); },
      hasFinal: function () { return !committed && finalParts.length > 0; },
      commitInterim: function () {
        if (committed) return;
        var im = String(interimText || '').trim();
        if (im) { finalParts.push(im); interimText = ''; }
      },
      text: combined,
      flushNow: flush,
      cancel: function () {
        committed = true;
        clearTimer();
        finalParts = [];
        interimText = '';
      }
    };
  }

  function pauseRecognitionForSpeech() {
    if (voiceRestartTimer) { clearTimeout(voiceRestartTimer); voiceRestartTimer = null; }
    if (voiceTurnBuf) { voiceTurnBuf.cancel(); voiceTurnBuf = null; }
    if (recog) {
      var r = recog;
      recog = null;
      try { r.onend = null; r.onresult = null; r.onerror = null; r.abort(); } catch (e) {}
    }
    if (voiceLoop) setMicUi('speaking');
  }

  function setMicUi(mode) {
    if (!ui || !ui.mic) return;
    var showStop = !!(voiceLoop && mode !== 'idle');
    var sb = ui.root.querySelector('.pdx-co-voice-stop');
    if (mode === lastMicUiMode && (!sb || sb.hidden === !showStop)) return;
    lastMicUiMode = mode;
    ui.mic.setAttribute('aria-pressed', mode === 'idle' ? 'false' : 'true');
    ui.mic.classList.toggle('is-live-listening', mode === 'listening');
    ui.mic.classList.toggle('is-live-speaking', mode === 'speaking');
    if (ui.micLabel && ui.mic && ui.mic.classList.contains('pdx-co-chat-mic')) {
      var cmmNow = micMuted() || (!voiceLoop && !(typeof recorderActive === 'function' && recorderActive()));
      ui.micLabel.textContent = cmmNow ? 'Unmute mic' : 'Mute mic';
    } else if (ui.micLabel) {
      if (mode === 'idle') ui.micLabel.textContent = 'Talk';
      else if (mode === 'recorder') ui.micLabel.textContent = 'Done';
      else if (mode === 'speaking') ui.micLabel.textContent = 'Interrupt';
      else if (mode === 'busy') ui.micLabel.textContent = 'Thinking…';
      else ui.micLabel.textContent = 'Listening…';
    }
    if (sb) sb.hidden = !showStop;
  }

  /* Stop ONLY the user's microphone / SpeechRecognition loop.
     CRITICAL: Never stops, cancels, or interrupts Compass while it is
     thinking, speaking, or running the tour. */
  function stopVoiceLoop(noteText) {
    voiceLoop = false;
    inPlaceVoice = false;
    recogRapidEnds = 0;
    if (voiceRestartTimer) { clearTimeout(voiceRestartTimer); voiceRestartTimer = null; }
    if (voiceTurnBuf) { voiceTurnBuf.cancel(); voiceTurnBuf = null; }
    if (recog) { var r = recog; recog = null; try { r.onend = null; r.onresult = null; r.onerror = null; r.abort(); } catch (e) {} }
    if ((recorder && recorder.state === 'recording') || recorderPending || recorderManaged) stopMic(true);
    var g = readGuided();
    if (g && g.liveVoice) { g.liveVoice = false; writeGuided(g); }
    setMicUi('idle');
    if (state === 'listening') setState('idle');
    if (noteText) appendMessage('system', noteText);
    try { if (typeof syncDockControls === 'function') syncDockControls(); } catch (e) {}
  }

  // Listening may continue while the chat drawer is closed (docked / minimized /
  // talking in place) as long as the visitor started an in-place conversation.
  function listeningSurfaceOpen() {
    if (!ui) return false;
    if (!ui.chat.hidden) return true;
    return !!inPlaceVoice;
  }
  function afterSpokenReply() {
    if (!voiceLoop || !ui || !listeningSurfaceOpen() || micMuted() || recogInputFocused) return;
    if (andrewActive || andrewIsPlaying() || clipIsPlaying() || state === 'speaking' || state === 'thinking') return;
    if (voiceRestartTimer) clearTimeout(voiceRestartTimer);
    voiceRestartTimer = setTimeout(function () {
      voiceRestartTimer = null;
      if (voiceLoop && !recog && !micMuted() && !recogInputFocused && ui && listeningSurfaceOpen() && !andrewActive && !andrewIsPlaying() && !clipIsPlaying() && state !== 'thinking' && state !== 'speaking') startRecognitionTurn();
    }, 350);
  }

  function isCompassOwnScriptedLine(text) {
    var t = String(text || '').toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
    return /^(explore the record\b|ballot and location\b|sure,? one moment\b|okay,? let me check on that\b|got it,? give me a second\b|alright,? looking into that\b)/.test(t);
  }

  function sendVoiceTranscript(text) {
    text = String(text || '').trim();
    if (!text || isNoiseFragment(text)) { afterSpokenReply(); return; }
    // Echo of Compass's own tour narration or filler is not a question.
    if (isCompassOwnScriptedLine(text)) { afterSpokenReply(); return; }
    if (isStopVoiceCommand(text)) { stopCompassSpeechForUser(); setState('idle'); afterSpokenReply(); return; }
    stopCompassSpeechForUser();
    if (handleIssueOfferAnswer(text, true)) return;
    claimTurnSeq++;
    if (isWelcomeTourRequest(text)) { requestWelcomeTour(text); return; }
    if (tryHandsFreeCursorCommand(text, true)) {
      cancelActiveTourForQuery();
      return;
    }
    if (tryBillJumpCommand(text, true, function () { billJumperForwardVoice(text); })) {
      return;
    }
    if (isFourTabsRequest(text) && welcomeOpen() && startTour()) return;
    if (isEducationHubTourRequest(text)) {
      cancelActiveTourForQuery();
      stopMiniPageTour(true);
      if (startEducationHubTourFromRequest(text)) return;
    }
    cancelActiveTourForQuery();
    stopMiniPageTour(true);
    if (inPlaceVoice && ui && ui.chat.hidden) setGlimpse('You: "' + text + '"', 'thinking');
    appendMessage('user', text);
    rememberGuidedTurn(text, null);
    lastInputWasVoice = true;
    var navIntent = detectClientNavigationIntent(text);
    if (navIntent) { executeClientNavigation(navIntent, true); return; }
    var pnFallback = detectClientPageNavFallback(text);
    if (answerLensToggleLocally(text, true)) return;
    setState('thinking');
    setMicUi(voiceLoop ? 'busy' : 'idle');
    startTurnAck(text);
    var sgReply = buildLocalCompassReply(text);
    var pnOffline = function () {
      if (pnFallback) { runClientPageNavFallback(pnFallback, true); return true; }
      return false;
    };
    var continueNormalTurn = function () {
    ensureController().then(function (c) {
      if (!c) { if (!pnOffline()) handleResult(sgReply ? sunlightLocalResult(sgReply) : { fallback_to_manual: true }, true); return; }
      return c.sendTurn(text).then(function (res) {
        if ((!res || res.fallback_to_manual || res.mode === 'manual') && pnOffline()) return;
        if (sgReply && (!res || res.fallback_to_manual || res.mode === 'manual')) res = sunlightLocalResult(sgReply);
        handleResult(res, true);
      });
    }).catch(function () { if (!pnOffline()) handleResult(sgReply ? sunlightLocalResult(sgReply) : { fallback_to_manual: true }, true); });
    };
    if (tryCompassClaimReceipt(text, true, continueNormalTurn)) return;
    continueNormalTurn();
  }


  function compassAudioPlayingNow() {
    try {
      if (state === 'speaking') return true;
      if (heroSpeechState === 'speaking' || heroSpeechState === 'starting') return true;
      if (andrewIsPlaying()) return true;
      if (clipIsPlaying()) return true;
      if (typeof clipActive !== 'undefined' && clipActive && !(typeof compassPaused !== 'undefined' && compassPaused)) return true;
    } catch (e) {}
    return false;
  }

  // True while Compass itself is producing (or about to produce) speaker audio,
  // or is actively guiding a tour / direction (including gaps between clips).
  function compassOutputActive() {
    try {
      if (typeof tourActive !== 'undefined' && tourActive) return true;
      if (typeof miniTourActive !== 'undefined' && miniTourActive) return true;
      if (typeof walkthroughActive !== 'undefined' && walkthroughActive) return true;
      // introActive / firstIntroLocked stay listed for the echo gate, but they
      // also cover silent phases (the visual Truth bloom, the gap after the
      // handoff clip). Only real Compass audio closes the gate, and every
      // audible intro / handoff / tour clip is caught by the audio checks below.
      if (typeof introActive !== 'undefined' && introActive && compassAudioPlayingNow()) return true;
      if (firstIntroLocked && compassAudioPlayingNow()) return true;
      if (typeof heroActive !== 'undefined' && heroActive &&
          (heroSpeechState === 'speaking' || heroSpeechState === 'starting')) return true;
      if (heroSpeechState === 'speaking' || heroSpeechState === 'starting') return true;
      if (state === 'speaking') return true;
      if (typeof andrewActive !== 'undefined' && andrewActive) return true;
      if (andrewIsPlaying()) return true;
      // A clip that is loaded but not yet playing is about to speak.
      if (typeof clipActive !== 'undefined' && clipActive && !(typeof compassPaused !== 'undefined' && compassPaused)) return true;
      if (clipIsPlaying()) return true;
      // NOTE: deliberately NOT checking root.speechSynthesis.speaking here — the
      // silent mic-unlock utterance (volume 0) sets it and would delay listening.
      // Real Compass synth speech always sets state === 'speaking' (checked above).
    } catch (e) {}
    return false;
  }

  function echoGateClosed() {
    var now = Date.now();
    if (compassOutputActive()) {
      compassAudioWasActive = true;
      compassAudioQuietSince = 0;
      return true;
    }
    if (compassAudioWasActive) {
      compassAudioWasActive = false;
      compassAudioQuietSince = now;
    }
    return !!(compassAudioQuietSince && now - compassAudioQuietSince < ECHO_COOLDOWN_MS);
  }

  function compassGuidingDirection() {
    try {
      return !!((typeof tourActive !== 'undefined' && tourActive) ||
        (typeof miniTourActive !== 'undefined' && miniTourActive) ||
        (typeof walkthroughActive !== 'undefined' && walkthroughActive) ||
        (typeof introActive !== 'undefined' && introActive) ||
        firstIntroLocked ||
        (typeof heroActive !== 'undefined' && heroActive));
    } catch (e) { return false; }
  }

  function voiceSilenceDebounceMs() {
    if (!micMuted() && !compassGuidingDirection()) return VOICE_LISTEN_WINDOW_MS;
    return VOICE_SILENCE_DEBOUNCE_MS;
  }

  // Listening is deferred (not failed) while the echo gate is closed: keep the
  // voice loop alive and retry once Compass has been quiet for the cooldown.
  function deferRecognitionUntilQuiet(keepBuffer) {
    if (voiceRestartTimer) clearTimeout(voiceRestartTimer);
    voiceRestartTimer = setTimeout(function () {
      voiceRestartTimer = null;
      if (!voiceLoop || recog || micMuted() || recogInputFocused || !ui || !listeningSurfaceOpen()) return;
      startRecognitionTurn(!!keepBuffer && !!voiceTurnBuf && voiceTurnBuf.hasPending());
    }, 150);
  }

  // After a Compass clip / Andrew reply / tour finishes, resume listening if the
  // visitor left the mic open (the echo gate still holds it for the cooldown).
  function resumeListeningAfterCompassAudio() {
    try {
      if (!voiceLoop || recog || micMuted() || recogInputFocused || !ui || !listeningSurfaceOpen()) return;
      if (voiceRestartTimer) return; // a restart / deferred retry is already pending
      voiceRestartTimer = setTimeout(function () {
        voiceRestartTimer = null;
        if (!voiceLoop || recog || micMuted() || recogInputFocused || !ui || !listeningSurfaceOpen()) return;
        if (state === 'thinking') return;
        startRecognitionTurn(false);
      }, ECHO_COOLDOWN_MS + 50);
    } catch (e) {}
  }

  function startRecognitionTurn(keepBuffer) {
    if (compassDisconnected) return false;
    if (micMuted() || recogInputFocused) return false;
    var Ctor = SR();
    if (!Ctor) return false;
    var explicitIntroTap = micTapStartsListening && firstIntroLocked;
    if (echoGateClosed()) {
      // Never open the mic while Compass is speaking, between tour clips, or
      // during the post-speech cooldown (prevents hearing its own audio).
      // Exception: an explicit mic tap during the first welcome handoff opens
      // recognition right away (existing Fix 7 behavior); anything heard while
      // Compass audio plays is still dropped by onresult / the commit guard.
      if (!explicitIntroTap) {
        if (voiceLoop) deferRecognitionUntilQuiet(keepBuffer);
        return true;
      }
    }
    var r;
    try { r = new Ctor(); } catch (e) { return false; }
    recog = r;
    recogStartedAt = Date.now();
    recogGotSpeech = false;
    var failed = false;
    if (!keepBuffer || !voiceTurnBuf) {
      if (voiceTurnBuf) voiceTurnBuf.cancel();
      voiceTurnBuf = createVoiceTurnBuffer({
        debounceMs: voiceSilenceDebounceMs(),
        onInterim: function (cur) {
          if (ui && ui.status && voiceLoop) {
            var preview = cur.length > 54 ? '…' + cur.slice(-51) : cur;
            ui.status.textContent = 'Listening: "' + preview + '"';
          }
          if (inPlaceVoice && ui && ui.chat.hidden) setGlimpse('You: "' + cur + '"', 'listening');
        },
        onCommit: function (finalText) {
          voiceTurnBuf = null;
          recogRapidEnds = 0;
          if (recog) {
            var activeR = recog;
            recog = null;
            try { activeR.onend = null; activeR.onresult = null; activeR.onerror = null; activeR.stop(); } catch (e) {}
          }
          if (!voiceLoop) return;
          if (micMuted() || echoGateClosed()) { afterSpokenReply(); return; }
          if (firstIntroLocked && firstIntroMicLocked) { afterSpokenReply(); return; } // brief initial hold
          setMicUi('busy');
          sendVoiceTranscript(finalText);
        }
      });
    }
    var buf = voiceTurnBuf;
    r.lang = (doc.documentElement && doc.documentElement.lang) || 'en-US';
    r.interimResults = true;
    r.continuous = true;
    r.maxAlternatives = 1;
    r.onresult = function (ev) {
      // Drop anything heard while muted or while Compass audio could leak in.
      if (recog !== r || micMuted() || echoGateClosed()) return;
      if (!r.pdxStarted && r.onstart) r.onstart({});
      try {
        var finals = '';
        var interims = '';
        for (var i = ev.resultIndex || 0; i < ev.results.length; i++) {
          var res = ev.results[i];
          var txt = (res && res[0] && res[0].transcript) || '';
          if (res && res.isFinal) finals += txt + ' ';
          else interims += txt + ' ';
        }
        if ((finals + interims).trim()) {
          recogGotSpeech = true;
          recogRapidEnds = 0;
        }
        if (buf === voiceTurnBuf) buf.push(finals, interims);
      } catch (e) {}
    };
    r.onerror = function (ev) {
      var err = ev && ev.error;
      if (err !== 'no-speech' && recog !== r) return;
      if (err === 'service-not-allowed' || err === 'language-not-supported') {
        failed = true;
        fallbackRecognitionToRecorder();
        return;
      }
      if (err === 'not-allowed') {
        failed = true;
        setMicMuted(true);
        stopVoiceLoop('Microphone permission was not granted — you can type right here anytime.');
        syncDockControls();
      } else if (err === 'audio-capture') {
        failed = true;
        stopVoiceLoop('No microphone was found — you can type right here anytime.');
        syncDockControls();
      } else if (err === 'no-speech') {
        // Benign silence timeout: never mute the mic; keep any pending debounce
        // timer running and let onend smoothly restart listening.
      } else if (err === 'aborted' || err === 'network') {
        // Transient hiccup: never flip micMuted = true; let onend restart cleanly.
        recogRapidEnds++;
        if (recogRapidEnds >= 5 && !(buf === voiceTurnBuf && buf.hasPending())) {
          failed = true;
          fallbackRecognitionToRecorder();
          syncDockControls();
        }
      }
    };
    r.onend = function () {
      if (recog !== r) return;
      recog = null;
      if (failed || !voiceLoop || micMuted()) return;
      var elapsed = Date.now() - recogStartedAt;
      // If a transcript is pending, do NOT cut the user off mid-sentence!
      // Promote any interim text into finalParts and restart recognition with
      // keepBuffer=true so continued speech appends and resets the 1.3s silence
      // debounce timer; if the user is done talking, the debounce timer commits.
      var hasPendingSpeech = (buf === voiceTurnBuf && buf.hasPending());
      if (hasPendingSpeech) {
        buf.commitInterim();
        recogRapidEnds = 0;
        voiceRestartTimer = setTimeout(function () {
          voiceRestartTimer = null;
          if (voiceLoop && !recog && !micMuted() && !recogInputFocused && ui && listeningSurfaceOpen() && !andrewActive && !andrewIsPlaying() && !clipIsPlaying() && state !== 'thinking' && state !== 'speaking') {
            startRecognitionTurn(buf === voiceTurnBuf && buf.hasPending());
          }
        }, 120);
        return;
      }
      // Rapid empty-end circuit breaker: only trips on broken instant-fail loops
      // (<700ms with zero speech), and NEVER flips micMuted = true.
      if (!recogGotSpeech && elapsed < 700) {
        recogRapidEnds++;
        if (recogRapidEnds >= 3) {
          fallbackRecognitionToRecorder();
          syncDockControls();
          return;
        }
      } else if (elapsed >= 700 || recogGotSpeech) {
        recogRapidEnds = 0;
      }
      var delay = Math.min(2000, 350 * Math.pow(2, Math.min(recogRapidEnds, 3)));
      voiceRestartTimer = setTimeout(function () {
        voiceRestartTimer = null;
        if (voiceLoop && !recog && !micMuted() && !recogInputFocused && ui && listeningSurfaceOpen() && !andrewActive && !andrewIsPlaying() && !clipIsPlaying() && state !== 'thinking' && state !== 'speaking') startRecognitionTurn(false);
      }, delay);
    };
    var recognitionStarted = false;
    r.onstart = function () {
      if (recog !== r || !voiceLoop || micMuted()) return;
      recognitionStarted = true;
      r.pdxStarted = true;
      setMicUi('listening');
      setState('listening');
      syncDockControls();
    };
    r.pdxStarted = false;
    try { r.start(); } catch (e) { recog = null; return false; }
    try { if (typeof syncDockControls === 'function') syncDockControls(); } catch (e) {}
    setTimeout(function () {
      if (recog !== r || recognitionStarted || !voiceLoop || micMuted()) return;
      fallbackRecognitionToRecorder();
    }, 15000);
    return true;
  }

  function fallbackRecognitionToRecorder() {
    if (voiceTurnBuf && voiceTurnBuf.hasPending()) {
      voiceTurnBuf.flushNow();
      return;
    }
    var keepInPlace = !!(ui && ui.chat.hidden);
    stopVoiceLoop();
    if (canRecordMic()) {
      setMicMuted(false);
      inPlaceVoice = keepInPlace;
      startRecorderTurn(true);
    } else {
      setMicMuted(true);
      setState('idle');
      reportMicError(null, 'Voice listening is not available in this browser — you can type right here anytime.');
      syncDockControls();
    }
  }

  function bargeInSpeech() {
    // Fix 7: the first welcome intro (and its AI-guide handoff) always plays through.
    if (firstIntroLocked) return false;
    stopSpeaking();
    stopClip();
    if (heroSpeechState === 'speaking' || heroSpeechState === 'starting') muteHeroVoice(false);
    if (voiceLoop && SR()) {
      startRecognitionTurn(false);
      return true;
    }
    return false;
  }

  function toggleMic() {
    if (compassDisconnected) { syncDockControls(); return; }
    if (!voiceLoop && !recorderActive() && (firstIntroLocked || firstIntroMicLocked || heroActive || tourActive || miniTourActive || walkthroughActive)) {
      interruptCompassForMic();
    }
    clearFirstIntroMicCue();
    if (micMuted() && firstIntroHandoffStarted) firstIntroUserUnmutedMic = true;
    if (micMuted()) { setMicMuted(false); syncDockControls(); }
    unlockSpeech();
    var isSpeakingNow = state === 'speaking' || clipIsPlaying() ||
      !!(root.speechSynthesis && root.speechSynthesis.speaking);
    if (voiceLoop) {
      if (isSpeakingNow && !firstIntroLocked) { bargeInSpeech(); return; }
      if (isSpeakingNow && firstIntroLocked) return;
      if (voiceTurnBuf && voiceTurnBuf.hasPending()) {
        voiceTurnBuf.flushNow();
        return;
      }
      stopVoiceLoop();
      return;
    }
    if (recorder && recorder.state === 'recording') { stopMic(false); return; }
    if (SR()) {
      recogInputFocused = false;
      try { if (ui && ui.input && doc.activeElement === ui.input) ui.input.blur(); } catch (e) {}
      voiceLoop = true;
      var g = readGuided();
      if (g) { g.liveVoice = true; writeGuided(g); }
      if (!firstIntroLocked) { stopSpeaking(); stopClip(); }
      if (startRecognitionTurn(false)) return;
      voiceLoop = false;
    }
    startRecorderTurn(true);
  }

  var recorderPending = false;
  var recorderManaged = false;
  var recorderSeq = 0;
  var recorderMonitor = null;
  var micInterruptionSeq = 0;
  var userInterruptedCompass = false;

  function recorderActive() {
    return !!(recorderPending || (recorder && recorder.state === 'recording'));
  }
  function nativeAndroidCompass() {
    var c = root.Capacitor;
    try {
      return !!(c && typeof c.isNativePlatform === 'function' && c.isNativePlatform() &&
        (typeof c.getPlatform !== 'function' || c.getPlatform() === 'android'));
    } catch (e) { return false; }
  }
  function canRecordMic() {
    return !!(root.navigator && root.navigator.mediaDevices &&
      typeof root.navigator.mediaDevices.getUserMedia === 'function' && typeof root.MediaRecorder === 'function');
  }
  function useRecordedMic() {
    var android = /Android/i.test((root.navigator && root.navigator.userAgent) || '');
    return canRecordMic() && (nativeAndroidCompass() || android || !SR());
  }
  function cleanupRecorderMonitor() {
    if (recorderMonitor) {
      var cleanup = recorderMonitor;
      recorderMonitor = null;
      try { cleanup(); } catch (e) {}
    }
  }
  function micErrorMessage(err) {
    var name = err && err.name;
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return 'No microphone was found — you can type right here anytime.';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return 'The microphone is busy or unavailable. Close other apps using it and tap Unmute mic to try again.';
    }
    if (nativeAndroidCompass()) {
      return 'Microphone permission was not granted. Tap Unmute mic to allow it, or enable Microphone in Android Settings > Apps > PolitiDex > Permissions. You can also type here.';
    }
    return 'Microphone permission was not granted. Allow microphone access in your browser settings and tap Unmute mic to try again, or type here.';
  }
  function reportMicError(err, message) {
    var msg = message || micErrorMessage(err);
    appendMessage('system', msg);
    if (ui && ui.chat && ui.chat.hidden) {
      try { setGlimpse(msg, 'muted', 7000); } catch (e) {}
    }
  }

  // An explicit tap to unmute always takes priority over Compass output.
  function interruptCompassForMic() {
    micInterruptionSeq++;
    var wasHero = !!(heroActive || heroEl);
    var guiding = wasHero || tourActive || miniTourActive || walkthroughActive || introActive ||
      firstIntroLocked || firstIntroMicLocked || !!activeWalkthrough;
    if (guiding) {
      userInterruptedCompass = true;
      firstIntroUserStopped = true;
      firstIntroUserUnmutedMic = true;
    }
    if (tourActive) {
      try { endTour(true); } catch (e) { tourActive = false; }
    }
    if (miniTourTimer || miniTourRetryTimer || miniTourActive) {
      try { stopMiniPageTour(false); } catch (e) {}
    }
    if (walkthroughActive || activeWalkthrough) {
      try { stopGuidedWalkthrough(); } catch (e) {}
      try { cancelWalkthrough(); } catch (e) {}
    }
    try { if (guidedAnswerRunning()) stopGuidedAnswer(); } catch (e) {}
    if (introActive) {
      var chatWasHidden = !ui || !ui.chat || ui.chat.hidden;
      try { cancelIntro(true); } catch (e) {}
      if (ui && !chatWasHidden) {
        ui.chat.hidden = false;
        ui.root.setAttribute('data-mode', 'chat');
        ui.orb.setAttribute('aria-expanded', 'true');
      }
    }
    if (wasHero || guiding || firstIntroHandoffStarted) {
      heroSkipped = true;
      heroSpeechState = 'muted';
      firstIntroHandoffStarted = true;
      firstIntroHandoffDone = true;
      if (heroWatchdog) { clearTimeout(heroWatchdog); heroWatchdog = null; }
      clearHeroTimers();
    }
    firstIntroLocked = false;
    firstIntroMicLocked = false;
    clearFirstIntroMicCue();
    if (ui && ui.root) {
      ui.root.removeAttribute('data-first-intro');
      if (guiding) ui.root.setAttribute('data-first-intro-mic', 'unlocked');
    }
    try { stopTurnAck(); } catch (e) {}
    andrewPendingGesture = null;
    stopSpeaking();
    stopClip();
    compassPaused = false;
    try {
      if (root.speechSynthesis && root.speechSynthesis.paused && root.speechSynthesis.resume) root.speechSynthesis.resume();
    } catch (e) {}
    if (wasHero) {
      heroNoFollowup = true;
      var lead = heroLeadWelcome;
      heroLeadWelcome = false;
      markWelcomed(true);
      dockHero(true);
      if (lead && ui && ui.chat.hidden) handOffToWelcome();
    }
    try { hideFollowup(); } catch (e) {}
    try { karaokeStopTimers(); karaokeHide(); } catch (e) {}
    try { showHearCue(false); } catch (e) {}
    if (state === 'speaking') setState('idle');
    compassAudioWasActive = false;
    compassAudioQuietSince = 0;
    if (voiceRestartTimer) { clearTimeout(voiceRestartTimer); voiceRestartTimer = null; }
    try { ensureDockControls(); placeDockControls(); } catch (e) {}
  }

  // Colt, Jan 1 2027 Compass test: the mic cut him off mid-sentence after about
  // 15 seconds. A recorded turn now ends only after a real pause of about
  // 2.8 seconds of silence once speech was heard, or when the visitor taps.
  // The length cap is a safety net well past a minute, not a sentence limit.
  var RECORDED_SILENCE_STOP_MS = 2800;
  var RECORDED_MAX_TURN_MS = 180000;
  var RECORDED_NO_SPEECH_MS = 12000;
  // Visible countdown before a voice turn auto-sends (Colt, Jan 1 2027, item 20).
  var autoSendCountdownTimer = null;
  function showAutoSendCountdown(totalMs) {
    hideAutoSendCountdown();
    if (!ui || !ui.root) return;
    var el = ui.root.querySelector('.pdx-co-autosend');
    if (!el) {
      el = doc.createElement('div');
      el.className = 'pdx-co-autosend';
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      (ui.chat || ui.root).appendChild(el);
    }
    var ends = Date.now() + totalMs;
    el.hidden = false;
    var tick = function () {
      var left = Math.max(0, ends - Date.now());
      el.textContent = 'Sending in ' + (Math.ceil(left / 1000) || 1) + '… keep talking or tap the mic to send now';
      if (left <= 0) hideAutoSendCountdown();
    };
    tick();
    autoSendCountdownTimer = setInterval(tick, 250);
  }
  function hideAutoSendCountdown() {
    if (autoSendCountdownTimer) { clearInterval(autoSendCountdownTimer); autoSendCountdownTimer = null; }
    try { var el = ui && ui.root && ui.root.querySelector('.pdx-co-autosend'); if (el) el.hidden = true; } catch (e) {}
  }

  function recordedTurnShouldStop(heard, silentForMs, elapsedMs) {
    if (elapsedMs >= RECORDED_MAX_TURN_MS) return 'max';
    if (heard && silentForMs >= RECORDED_SILENCE_STOP_MS) return 'silence';
    if (!heard && elapsedMs >= RECORDED_NO_SPEECH_MS) return 'no-speech';
    return '';
  }

  function monitorRecordedSpeech(stream, rec) {
    var started = Date.now(), heard = false, loudSamples = 0, lastSound = started;
    var AC = root.AudioContext || root.webkitAudioContext;
    var ctx = null, source = null, analyser = null, data = null;
    try {
      if (AC) {
        ctx = new AC();
        source = ctx.createMediaStreamSource(stream);
        analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        source.connect(analyser);
        data = new Uint8Array(analyser.fftSize);
        if (ctx.state === 'suspended' && ctx.resume) {
          var resumed = ctx.resume();
          if (resumed && resumed.catch) resumed.catch(function () {});
        }
      }
    } catch (e) { analyser = null; }
    var countdownShownFor = 0;
    var timer = setInterval(function () {
      if (recorder !== rec || rec.state !== 'recording') { cleanupRecorderMonitor(); return; }
      var now = Date.now();
      var analyzing = !!(analyser && ctx && ctx.state === 'running');
      if (analyzing) {
        try {
          analyser.getByteTimeDomainData(data);
          var sum = 0;
          for (var i = 0; i < data.length; i++) {
            var v = (data[i] - 128) / 128;
            sum += v * v;
          }
          if (Math.sqrt(sum / data.length) > 0.025) {
            loudSamples++;
            if (loudSamples >= 2) heard = true;
            if (heard) lastSound = now;
          } else loudSamples = 0;
        } catch (e) {}
      }
      var silentFor = now - lastSound;
      if (heard && silentFor >= 700 && silentFor < RECORDED_SILENCE_STOP_MS) {
        if (!countdownShownFor || countdownShownFor !== lastSound) {
          countdownShownFor = lastSound;
          try { showAutoSendCountdown(RECORDED_SILENCE_STOP_MS - silentFor); } catch (eC) {}
        }
      } else if (!heard || silentFor < 700) {
        if (countdownShownFor) { countdownShownFor = 0; hideAutoSendCountdown(); }
      }
      var stopReason = recordedTurnShouldStop(heard, now - lastSound, now - started);
      if (stopReason === 'silence' || stopReason === 'max') {
        stopMic(analyzing && !heard);
        setMicMuted(true);
        if (state === 'idle' && ui && ui.chat.hidden) setGlimpse('Mic muted — tap the mic to talk again.', 'muted', 3000);
        syncDockControls();
      } else if (analyzing && stopReason === 'no-speech') {
        stopMic(true);
        setMicMuted(true);
        if (ui && ui.chat.hidden) setGlimpse('No speech heard — tap the mic to talk again.', 'muted', 3500);
        syncDockControls();
      }
    }, 150);
    recorderMonitor = function () {
      clearInterval(timer);
      try { if (source) source.disconnect(); } catch (e) {}
      try { if (ctx) { var closed = ctx.close(); if (closed && closed.catch) closed.catch(function () {}); } } catch (e) {}
    };
  }

  function startRecorderTurn(managed) {
    if (recorder && recorder.state === 'recording') { stopMic(false); return; }
    if (recorderPending) return;
    if (!canRecordMic()) {
      setMicMuted(true);
      if (state === 'listening') setState('idle');
      reportMicError(null, 'Voice is not available in this browser — you can type right here anytime.');
      syncDockControls();
      return;
    }
    var seq = ++recorderSeq;
    recorderPending = true;
    recorderManaged = !!managed;
    var requestStream = null;
    var permission;
    try {
      // Called directly from the tap so Android Chrome and the Capacitor WebView
      // can show their microphone permission prompt.
      permission = root.navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
      });
    } catch (e) { permission = Promise.reject(e); }
    Promise.resolve(permission).then(function (stream) {
      if (seq !== recorderSeq) {
        stream.getTracks().forEach(function (t) { t.stop(); });
        return;
      }
      requestStream = stream;
      recorderPending = false;
      recStream = stream;
      recChunks = [];
      var options = {};
      try {
        if (typeof root.MediaRecorder.isTypeSupported === 'function') {
          var types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
          for (var i = 0; i < types.length; i++) {
            if (root.MediaRecorder.isTypeSupported(types[i])) { options.mimeType = types[i]; break; }
          }
        }
      } catch (e) {}
      var rec;
      try { rec = new root.MediaRecorder(stream, options); }
      catch (e) { rec = new root.MediaRecorder(stream); }
      recorder = rec;
      if (controller && controller.setActiveRecorder) controller.setActiveRecorder(rec);
      var chunks = [];
      recChunks = chunks;
      rec.ondataavailable = function (ev) { if (ev.data && ev.data.size > 0) chunks.push(ev.data); };
      rec.onstop = function () {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        if (recorder === rec) {
          cleanupRecorderMonitor();
          recorder = null;
          recStream = null;
        }
        if (managed) {
          if (seq === recorderSeq) {
            recorderManaged = false;
            setMicMuted(true);
          }
        }
        if (seq === recorderSeq && ui && ui.mic) {
          ui.mic.setAttribute('aria-pressed', 'false');
          if (ui.micLabel) ui.micLabel.textContent = 'Unmute mic';
          try { syncDockControls(); } catch (e) {}
        }
        if (!chunks.length) { if (seq === recorderSeq) setState('idle'); return; }
        var type = rec.mimeType || (chunks[0] && chunks[0].type) || 'audio/webm';
        var blob = new Blob(chunks, { type: type });
        lastInputWasVoice = true;
        setState('thinking');
        startTurnAck('');
        Promise.all([blobToBase64(blob), ensureController()]).then(function (r) {
          var c = r[1];
          if (!c) { handleResult({ fallback_to_manual: true }); return; }
          return c.sendVoiceAudio(r[0], String(blob.type || 'audio/webm').split(';')[0].trim() || 'audio/webm').then(function (res) { handleResult(res, true); });
        }).catch(function () { handleResult({ fallback_to_manual: true }); });
      };
      rec.onerror = function (ev) {
        if (recorder !== rec) return;
        stopMic(true);
        setMicMuted(true);
        setState('idle');
        reportMicError(ev && ev.error);
        syncDockControls();
      };
      stream.getTracks().forEach(function (track) {
        if (track && typeof track.addEventListener === 'function') {
          track.addEventListener('ended', function () {
            if (recorder !== rec || rec.state !== 'recording') return;
            stopMic(false);
            setMicMuted(true);
            if (state === 'listening') setState('idle');
            syncDockControls();
          });
          ['mute', 'unmute'].forEach(function (name) {
            track.addEventListener(name, function () {
              if (recorder !== rec || rec.state !== 'recording') return;
              setState(microphoneIsCapturing() ? 'listening' : 'idle');
            });
          });
        }
      });
      if (managed) rec.start(250); else rec.start();
      if (managed) {
        setMicMuted(false);
        monitorRecordedSpeech(stream, rec);
      }
      if (ui && ui.mic) { ui.mic.setAttribute('aria-pressed', 'true'); if (ui.micLabel) ui.micLabel.textContent = 'Done'; }
      setState('listening');
      if (managed && ui && ui.chat.hidden) setGlimpse('Listening… tap the mic again to send.', 'listening');
      syncDockControls();
    }).catch(function (err) {
      if (seq !== recorderSeq) return;
      recorderPending = false;
      cleanupRecorderMonitor();
      if (requestStream) { try { requestStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} }
      recorder = null;
      recStream = null;
      if (managed || !voiceLoop) setMicMuted(true);
      recorderManaged = false;
      if (state === 'listening') setState('idle');
      reportMicError(err);
      syncDockControls();
    });
    syncDockControls();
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

  // ── Offer the issue page when Compass suggests issue chips ──────────────
  // Colt, Jan 1 2027: when Compass shows suggested issue chips, it also asks
  // out loud whether to open that issue page, and a yes opens it.
  var pendingIssueOffer = null;
  var lastIssueOfferKey = '';
  function issueOfferForResult(res) {
    if (!res || typeof res !== 'object') return null;
    if (resultHasNavigation(res)) return null;
    if (compassDraftFromResult(res)) return null;
    var list = Array.isArray(res.suggested_topics) ? res.suggested_topics : [];
    var key = res.active_topic_key || '';
    if (!key) {
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].topic_key) { key = list[i].topic_key; break; }
    }
    if (!key && !list.length) return null;
    if (!key) return null;
    if (!/^[a-z0-9_]{1,80}$/.test(String(key))) return null;
    if (key === lastIssueOfferKey) return null;
    return String(key);
  }
  function addIssueOfferToReply(res) {
    var key = issueOfferForResult(res);
    if (!key || typeof res.reply !== 'string') return;
    var label = String(topicLabel(key) || key).replace(/^[^\p{L}\p{N}]+/u, '').trim();
    var ask = "Sounds like you're interested in " + label + ". Want me to open that issue page?";
    if (res.reply.indexOf('Want me to open that issue page?') === -1) res.reply = (res.reply.trim() + ' ' + ask).trim();
    pendingIssueOffer = { key: key, label: label };
    lastIssueOfferKey = key;
  }
  var ISSUE_OFFER_YES_RE = /^(?:yes|yeah|yep|yup|sure|ok|okay|please|yes please|go ahead|do it|open it|let's go|lets go|sounds good)\b/i;
  var ISSUE_OFFER_NO_RE = /^(?:no|nope|nah|not now|no thanks|don't|do not)\b/i;
  function handleIssueOfferAnswer(text, spoken) {
    if (!pendingIssueOffer) return false;
    var t = String(text || '').trim();
    if (!t || t.length > 40) { pendingIssueOffer = null; return false; }
    if (ISSUE_OFFER_NO_RE.test(t)) {
      pendingIssueOffer = null;
      appendMessage('user', t);
      appendMessage('compass', "Okay, we can stay here.");
      return true;
    }
    if (!ISSUE_OFFER_YES_RE.test(t)) { pendingIssueOffer = null; return false; }
    var offer = pendingIssueOffer;
    pendingIssueOffer = null;
    appendMessage('user', t);
    var line = 'Opening the ' + offer.label + ' issue page.';
    appendMessage('compass', line);
    try { speak(line, null); } catch (e) {}
    collapseCompassPanelForPageNav();
    scheduleCompassPageNavigation('/i/' + encodeURIComponent(offer.key), { spoken: !!spoken });
    return true;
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
    var center = { x: o.left + o.width / 2, y: o.top + o.height / 2 };
    // Aim from the landing position, even while the emblem is still flying.
    if (typeof emblemOut !== 'undefined' && emblemOut && emblemPointEl === el && ui.orbWrap) {
      var l = parseFloat(ui.orbWrap.style.left), tp = parseFloat(ui.orbWrap.style.top);
      if (isFinite(l) && isFinite(tp)) {
        var sz = emblemWrapSize();
        center = { x: l + sz.w / 2, y: tp + sz.h / 2 };
      }
    }
    setNeedle(aimAngle(
      center,
      { x: t.left + t.width / 2, y: t.top + t.height / 2 }
    ));
  }

  function dockBeside(el) {
    if (!ui || !el || introActive) return;
    // Delayed highlight callbacks must leave a returned guided emblem docked.
    if (typeof emblemDismissed !== 'undefined' && emblemDismissed && ui.root.getAttribute('data-compass-guided')) return;
    if (readSettings().roamingMode === 'dock') return;
    if (prefersReducedMotion()) {
      // Reduced motion: stay in the corner, just aim the needle & apply instant crisp lock-on.
      dockTarget = el;
      aimNeedleAt(el);
      triggerScaleFocusEasing(el);
      return;
    }
    var wasDocked = ui.root.getAttribute('data-docked') === 'true';
    ui.root.setAttribute('data-docked', 'true');
    if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
    var home = ui.orb.getBoundingClientRect();
    var size = home.width || 64;
    var pos = dockPosition(el.getBoundingClientRect(), size, root.innerWidth, root.innerHeight);
    if (!wasDocked) {
      ui.orbWrap.style.left = home.left + 'px';
      ui.orbWrap.style.top = home.top + 'px';
    }
    dockTarget = el;
    dockScrollY = root.pageYOffset || 0;
    triggerScaleFocusEasing(el);
    requestAnimationFrame(function () {
      if (!dockTarget) return;
      ui.orbWrap.style.left = pos.left + 'px';
      ui.orbWrap.style.top = pos.top + 'px';
      setTimeout(function () { if (dockTarget) aimNeedleAt(dockTarget); }, 60);
      setTimeout(function () { if (dockTarget) aimNeedleAt(dockTarget); }, 760);
    });
  }

  function undock() {
    // While the emblem is out pointing, it floats home instead of snapping.
    if (emblemOut) { returnPointingEmblemHome(); return; }
    dockTarget = null;
    clearFocusEasing();
    if (!ui) return;
    setNeedle(0);
    if (ui.root.getAttribute('data-docked') === 'true') {
      ui.root.removeAttribute('data-docked');
      ui.orbWrap.style.left = '';
      ui.orbWrap.style.top = '';
    }
    if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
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

  // Item 5 (Colt, Dec 31 2026): anchor the "Showing:" pill to the real target's
  // current viewport rect. The pill is position: fixed, so page scroll offsets,
  // a scroll-locked (position: fixed) body and inner scroll containers no longer
  // shift it into the gap beside the target. Tabs are re-measured on every
  // scroll / resize / layout change while the highlight is up.
  function pillAnchorElement(el) {
    if (!el) return el;
    try {
      if (el.matches && el.matches('.pdxwa-oc-seg, [role="tablist"]')) {
        var on = el.querySelector('[role="tab"][aria-selected="true"], [role="tab"].is-on');
        if (on) return on;
      }
    } catch (e) {}
    return el;
  }
  function placePill() {
    if (!pillEl || !pillTarget) return;
    var anchor = pillAnchorElement(pillTarget);
    if (anchor !== pillTarget && anchor) pillTarget = anchor;
    if (!anchor || !anchor.getBoundingClientRect || !anchor.isConnected) return;
    var r = anchor.getBoundingClientRect();
    if (!r.width && !r.height) return;
    var vw = root.innerWidth || (doc.documentElement && doc.documentElement.clientWidth) || 1024;
    var pw = pillEl.offsetWidth || 120;
    var ph = pillEl.offsetHeight || 24;
    var cx = r.left + r.width / 2;
    var left = Math.max(pw / 2 + 4, Math.min(vw - pw / 2 - 4, cx));
    var top = r.top - 6;
    if (top - ph < 4) {
      // Not enough room above: sit just below the target instead of off-screen.
      pillEl.classList.add('is-below');
      top = r.bottom + 6 + ph;
    } else {
      pillEl.classList.remove('is-below');
    }
    pillEl.style.position = 'fixed';
    pillEl.style.top = Math.round(top) + 'px';
    pillEl.style.left = Math.round(left) + 'px';
  }


  try {
    root.addEventListener('scroll', function () { if (pillEl) placePill(); }, { capture: true, passive: true });
    if (root.visualViewport) root.visualViewport.addEventListener('resize', function () { if (pillEl) placePill(); });
  } catch (e) {}

  var teachState = null;

  function placeTeachTip() {
    if (!teachState || !teachState.tipEl || !teachState.el) return;
    var r = teachState.el.getBoundingClientRect();
    var vw = root.innerWidth || (doc.documentElement && doc.documentElement.clientWidth) || 1024;
    var vh = root.innerHeight || (doc.documentElement && doc.documentElement.clientHeight) || 768;
    var tip = teachState.tipEl;
    var tw = Math.min(tip.offsetWidth || 320, vw - 24);
    var th = tip.offsetHeight || 44;
    var margin = 12;
    var left = r.left + (r.width / 2) - (tw / 2);
    left = Math.max(margin, Math.min(vw - tw - margin, left));
    var top = r.top - th - 12;
    var placement = 'above';
    if (top < 12) {
      top = r.bottom + 12;
      placement = 'below';
    }
    if (top + th > vh - 12) {
      top = Math.max(12, vh - th - 12);
    }
    tip.setAttribute('data-placement', placement);
    tip.style.left = Math.round(left) + 'px';
    tip.style.top = Math.round(top) + 'px';
    // Grow out of the element being pointed at.
    var ox = Math.max(0, Math.min(tw, (r.left + r.width / 2) - left));
    tip.style.transformOrigin = Math.round(ox) + 'px ' + (placement === 'above' ? '100%' : '0%');
  }

  function clearPointAndTeach() {
    if (!teachState) return;
    var st = teachState;
    teachState = null;
    if (st.el) {
      try { st.el.classList.remove('pdx-co-spotlight'); } catch (e) {}
      if (st.onTargetClick) {
        try { st.el.removeEventListener('click', st.onTargetClick); } catch (e) {}
      }
    }
    if (st.onScroll) {
      try { root.removeEventListener('scroll', st.onScroll, true); } catch (e) {}
    }
    if (st.onResize) {
      try { root.removeEventListener('resize', st.onResize); } catch (e) {}
    }
    if (st.onKeyDown) {
      try { doc.removeEventListener('keydown', st.onKeyDown); } catch (e) {}
    }
    if (st.tipEl && st.tipEl.parentNode) {
      try { st.tipEl.parentNode.removeChild(st.tipEl); } catch (e) {}
    }
  }

  function pointAndTeach(cfg) {
    if (!cfg) return false;
    var targetRef = typeof cfg === 'string' ? cfg : cfg.target;
    var el = resolveCompassTarget(targetRef);
    if (!el) return false;
    clearHighlight();
    clearPointAndTeach();

    var tipText = (typeof cfg === 'object' && cfg.tip) ? String(cfg.tip).replace(/[\r\n]+/g, ' ').trim().slice(0, 220) : '';
    if (!tipText) tipText = 'Click here: ' + describeTarget(el);
    var allowAutoClick = Boolean(typeof cfg === 'object' && cfg.allowAutoClick);

    programmaticScrollUntil = Date.now() + 900;
    try {
      el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' });
    } catch (e) {
      try { el.scrollIntoView(); } catch (e2) {}
    }

    el.classList.add('pdx-co-spotlight');
    try { lookAtElement(el); aimNeedleAt(el); blinkEye(); } catch (e) {}
    var isDocked = readSettings().roamingMode === 'dock';
    if (!isDocked) {
      dockBeside(el);
    }

    var tipEl = doc.createElement('div');
    tipEl.className = 'pdx-co-teach-tip';
    tipEl.setAttribute('role', 'status');
    tipEl.setAttribute('aria-live', 'polite');

    var dot = doc.createElement('span');
    dot.className = 'pdx-co-teach-dot';
    dot.setAttribute('aria-hidden', 'true');
    dot.textContent = '✦';
    tipEl.appendChild(dot);

    var textEl = doc.createElement('span');
    textEl.className = 'pdx-co-teach-text';
    textEl.textContent = tipText;
    tipEl.appendChild(textEl);

    var actionsEl = doc.createElement('span');
    actionsEl.className = 'pdx-co-teach-actions';

    if (allowAutoClick) {
      var autoBtn = doc.createElement('button');
      autoBtn.type = 'button';
      autoBtn.className = 'pdx-co-teach-auto';
      autoBtn.textContent = 'Do it for me';
      autoBtn.addEventListener('click', function (ev) {
        if (ev && ev.stopPropagation) ev.stopPropagation();
        var targetEl = el;
        clearPointAndTeach();
        programmaticClickUntil = Date.now() + 600;
        try {
          if (targetEl.tagName === 'INPUT' || targetEl.tagName === 'TEXTAREA' || targetEl.tagName === 'SELECT') {
            if (typeof targetEl.focus === 'function') targetEl.focus();
          }
          if (typeof targetEl.click === 'function') targetEl.click();
        } catch (e) {}
      });
      actionsEl.appendChild(autoBtn);
    }

    var dismissBtn = doc.createElement('button');
    dismissBtn.type = 'button';
    dismissBtn.className = 'pdx-co-teach-dismiss';
    dismissBtn.setAttribute('aria-label', 'Dismiss tip');
    dismissBtn.textContent = 'Dismiss';
    dismissBtn.addEventListener('click', function (ev) {
      if (ev && ev.stopPropagation) ev.stopPropagation();
      clearPointAndTeach();
    });
    actionsEl.appendChild(dismissBtn);
    tipEl.appendChild(actionsEl);

    doc.body.appendChild(tipEl);

    var onTargetClick = function () {
      clearPointAndTeach();
    };
    var onScroll = function () { placeTeachTip(); };
    var onResize = function () { placeTeachTip(); };
    var onKeyDown = function (ev) {
      if (ev && ev.key === 'Escape') clearPointAndTeach();
    };

    try { el.addEventListener('click', onTargetClick, { once: true }); } catch (e) {}
    try { root.addEventListener('scroll', onScroll, true); } catch (e) {}
    try { root.addEventListener('resize', onResize); } catch (e) {}
    try { doc.addEventListener('keydown', onKeyDown); } catch (e) {}

    teachState = {
      el: el,
      tipEl: tipEl,
      onTargetClick: onTargetClick,
      onScroll: onScroll,
      onResize: onResize,
      onKeyDown: onKeyDown
    };

    placeTeachTip();
    setTimeout(function () {
      if (teachState && teachState.el === el) {
        if (readSettings().roamingMode !== 'dock') dockBeside(el);
        try { aimNeedleAt(el); } catch (e) {}
        placeTeachTip();
      }
    }, prefersReducedMotion() ? 0 : 420);
    setTimeout(placeTeachTip, 850);
    return true;
  }


  /* ══ Compass Phase 3: 5 Multi-Step Guided Walkthroughs ════════════════════ */
  var WALKTHROUGH_STATE_KEY = 'pdx_compass_walkthrough_v1';
  var WALKTHROUGH_TTL_MS = 30 * 60 * 1000;
  var GUIDED_WALKTHROUGHS = [
    {
      id: 'who-reps-me',
      title: 'Who Reps Me',
      summary: 'Find your exact federal and state representatives.',
      steps: [
        {
          route: '/find',
          matchPathRe: /^\/find(?:\.html)?\/?$/i,
          target: 'who-reps-me-search',
          fallbackSelector: '#pdx-map-search-input',
          tip: 'Type your full street address here — ZIP codes can split districts, so a street address gives your exact federal and state reps.',
          allowAutoClick: false
        },
        {
          route: '/find',
          matchPathRe: /^\/find(?:\.html)?\/?$/i,
          target: 'who-reps-me-search',
          fallbackSelector: '#pdx-map-search-input',
          tip: 'Once your districts load, tap any federal or state rep card to open their full PolitiDex profile and verified voting record.',
          allowAutoClick: false
        }
      ]
    },
    {
      id: 'word-vs-action',
      title: 'Word vs Action',
      summary: 'Compare what a politician says against how they vote.',
      steps: [
        {
          route: '/p/lee',
          matchPathRe: /^\/p\/[^/]+/i,
          target: 'profile-word-vs-action',
          tip: 'Start at the Word vs Action scoreboard — it compares what this politician has publicly said against their verified votes and actions.',
          allowAutoClick: false
        },
        {
          route: '/p/lee',
          matchPathRe: /^\/p\/[^/]+/i,
          target: 'profile-issues-tree',
          tip: 'Expand any branch in the Issues Tree to explore every policy stance on their record.',
          allowAutoClick: false
        },
        {
          route: '/p/lee',
          matchPathRe: /^\/p\/[^/]+/i,
          target: 'profile-evidence',
          tip: 'Open Proof & Evidence on a stance card to inspect primary-source quotes, roll-call votes, and timestamps.',
          allowAutoClick: true
        }
      ]
    },
    {
      id: 'read-a-bill',
      title: 'Read a Bill',
      summary: 'Decode a bill timeline and roll-call vote breakdown.',
      steps: [
        {
          route: '/b/119/H.R.%201',
          matchPathRe: /^\/b\/.+/i,
          target: 'bill-timeline',
          tip: 'Follow the Bill Timeline from introduction through House and Senate actions to see exactly where this bill stands.',
          allowAutoClick: false
        },
        {
          route: '/b/119/H.R.%201',
          matchPathRe: /^\/b\/.+/i,
          target: 'bill-votes',
          tip: 'Check the Roll-Call Votes section to see how each chamber and lawmaker actually voted — no spin, just the record.',
          allowAutoClick: false
        }
      ]
    },
    {
      id: 'compare-and-align',
      title: 'Compare & Align',
      summary: 'Set your own stances and review your saved work.',
      steps: [
        {
          route: '/align.html',
          matchPathRe: /^\/align(?:\.html)?\/?$/i,
          target: 'align-stance-buttons',
          fallbackSelector: '.ap-pos-row, .ap-pos',
          tip: 'Tap Support, Oppose, or Mixed to set your own stance on each issue and compare yourself directly against lawmakers.',
          allowAutoClick: false
        },
        {
          route: '/me.html',
          matchPathRe: /^\/me(?:\.html)?\/?$/i,
          target: 'me-saved-work',
          tip: 'Your saved stances, tracked reps, and ballot notes stay organized right here in your PersonalDex.',
          allowAutoClick: false
        }
      ]
    },
    {
      id: 'grab-a-share-card',
      title: 'Grab a Share Card',
      summary: 'Generate a clean, source-backed PolitiDex receipt to share.',
      steps: [
        {
          route: '/p/lee',
          matchPathRe: /^\/p\/[^/]+/i,
          target: 'profile-share',
          tip: 'Tap Share Card to grab a verifiable, source-backed PolitiDex receipt you can download or post anywhere.',
          allowAutoClick: true
        }
      ]
    },
    {
      id: 'education-hub-tour',
      title: 'Education Hub Tour',
      summary: 'A visual tour of the Voter Academy Education Hub, section by section.',
      steps: [
        {
          route: '/academy',
          matchPathRe: /^\/(?:academy|education|learn)(?:\.html)?\/?$/i,
          target: 'academy-lessons',
          tip: 'Welcome to the Voter Academy, the PolitiDex Education Hub. Ten short, self-paced lessons show how power, money, and your vote really work.',
          allowAutoClick: false
        },
        {
          route: '/academy',
          matchPathRe: /^\/(?:academy|education|learn)(?:\.html)?\/?$/i,
          target: 'academy-progress',
          fallbackSelector: '.va-progress-wrap',
          tip: 'Your Progress tracks how many lessons you have opened, so you can pick up right where you left off.',
          allowAutoClick: false
        },
        {
          route: '/academy',
          matchPathRe: /^\/(?:academy|education|learn)(?:\.html)?\/?$/i,
          target: 'academy-controls',
          fallbackSelector: '.va-controls',
          tip: 'Use Expand All Lessons to open every lesson at once, or Collapse All to tidy the page back up.',
          allowAutoClick: false
        },
        {
          route: '/academy',
          matchPathRe: /^\/(?:academy|education|learn)(?:\.html)?\/?$/i,
          target: 'academy-track-foundations',
          fallbackSelector: '#va-track-foundations',
          tip: 'Track I, Foundations: how the U.S. government works, what each office actually controls, and how a bill becomes law.',
          allowAutoClick: false
        },
        {
          route: '/academy',
          matchPathRe: /^\/(?:academy|education|learn)(?:\.html)?\/?$/i,
          target: 'academy-lesson-first',
          tip: 'Tap any lesson title to open it. Inside, Compass handoff buttons can walk you through the same idea live on the real site.',
          allowAutoClick: false
        },
        {
          route: '/academy',
          matchPathRe: /^\/(?:academy|education|learn)(?:\.html)?\/?$/i,
          target: 'academy-track-documents',
          fallbackSelector: '#va-track-documents',
          tip: 'Track II, Decode the Documents: how to read a bill, promises versus reality, and how to spot media spin.',
          allowAutoClick: false
        },
        {
          route: '/academy',
          matchPathRe: /^\/(?:academy|education|learn)(?:\.html)?\/?$/i,
          target: 'academy-track-money',
          fallbackSelector: '#va-track-money',
          tip: 'Track III, Follow the Money: campaign finance, wealth transparency, and the red flags worth watching.',
          allowAutoClick: false
        },
        {
          route: '/academy',
          matchPathRe: /^\/(?:academy|education|learn)(?:\.html)?\/?$/i,
          target: 'academy-track-rights',
          fallbackSelector: '#va-track-rights',
          tip: 'Track IV, Know Your Rights: the Constitution, your rights as a voter, and links to check your registration and polling place.',
          allowAutoClick: false
        },
        {
          route: '/academy',
          matchPathRe: /^\/(?:academy|education|learn)(?:\.html)?\/?$/i,
          target: 'academy-next-steps',
          fallbackSelector: '.va-foot',
          tip: 'That is the Education Hub tour. When you are ready, head to See Your Reps or Work Your Ballot and put what you learned to work.',
          allowAutoClick: false
        }
      ]
    }
  ];

  var activeWalkthrough = null;
  var walkthroughRetryTimer = null;
  var walkthroughAdvanceTimer = null;

  function getGuidedWalkthrough(id) {
    var clean = String(id || '').trim().toLowerCase();
    for (var i = 0; i < GUIDED_WALKTHROUGHS.length; i++) {
      if (GUIDED_WALKTHROUGHS[i].id === clean) return GUIDED_WALKTHROUGHS[i];
    }
    return null;
  }

  function readGuidedWalkthroughState() {
    try {
      var st = ss();
      if (!st) return null;
      var raw = st.getItem(WALKTHROUGH_STATE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      var wt = getGuidedWalkthrough(parsed.id);
      if (!wt) return null;
      var startedAt = Number(parsed.startedAt || 0);
      if (!startedAt || (Date.now() - startedAt) > WALKTHROUGH_TTL_MS) {
        st.removeItem(WALKTHROUGH_STATE_KEY);
        return null;
      }
      var idx = Math.max(0, Math.min(wt.steps.length - 1, Math.floor(Number(parsed.stepIndex) || 0)));
      return { id: wt.id, stepIndex: idx, startedAt: startedAt };
    } catch (e) {
      return null;
    }
  }

  function writeGuidedWalkthroughState(stateObj) {
    try {
      var st = ss();
      if (!st) return;
      st.setItem(WALKTHROUGH_STATE_KEY, JSON.stringify({
        id: stateObj.id,
        stepIndex: stateObj.stepIndex,
        startedAt: stateObj.startedAt || Date.now()
      }));
    } catch (e) {}
  }

  function clearGuidedWalkthroughState() {
    try {
      var st = ss();
      if (st) st.removeItem(WALKTHROUGH_STATE_KEY);
    } catch (e) {}
  }

  function removeWalkthroughBar() {
    var bar = doc.getElementById('pdx-co-wt-bar');
    if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
    if (activeWalkthrough && activeWalkthrough.onTargetClick && activeWalkthrough.targetEl) {
      try { activeWalkthrough.targetEl.removeEventListener('click', activeWalkthrough.onTargetClick); } catch (e) {}
    }
    if (activeWalkthrough && activeWalkthrough.onKeyDown) {
      try { doc.removeEventListener('keydown', activeWalkthrough.onKeyDown); } catch (e) {}
    }
  }

  function stopGuidedWalkthrough() {
    if (walkthroughRetryTimer) { clearTimeout(walkthroughRetryTimer); walkthroughRetryTimer = null; }
    if (walkthroughAdvanceTimer) { clearTimeout(walkthroughAdvanceTimer); walkthroughAdvanceTimer = null; }
    removeWalkthroughBar();
    activeWalkthrough = null;
    clearGuidedWalkthroughState();
    clearPointAndTeach();
  }

  function walkthroughStepMatchesCurrentPage(step) {
    var p = currentPath();
    if (step.matchPathRe && step.matchPathRe.test(p)) return true;
    var targetPath = String(step.route || '').split('?')[0].split('#')[0];
    return p === targetPath || p === targetPath.replace(/\.html$/i, '');
  }

  function resolveWalkthroughStepElement(step) {
    var el = resolveCompassTarget(step.target);
    if (el) return el;
    if (step.fallbackSelector) {
      try { el = doc.querySelector(step.fallbackSelector); } catch (e) { el = null; }
      if (el) return el;
    }
    return null;
  }

  // Colt, Jan 1 2027 second video: the walkthrough step bar covered the
  // highlighted section's "See what's missing" button and could not be moved.
  // It now sits where it does not cover the highlighted target or the buttons
  // inside it, and press-and-drag moves it anywhere.
  function walkthroughAvoidRects(targetEl) {
    var rects = [];
    if (!targetEl) return rects;
    try { rects.push(targetEl.getBoundingClientRect()); } catch (e) {}
    try {
      var btns = targetEl.querySelectorAll('a, button, summary, [role="button"]');
      for (var i = 0; i < btns.length && i < 40; i++) {
        var r = btns[i].getBoundingClientRect();
        if (r.width > 0 && r.height > 0) rects.push(r);
      }
    } catch (e2) {}
    return rects;
  }
  function placeWalkthroughBar(bar, targetEl) {
    if (!bar) return;
    var vw = root.innerWidth || 390, vh = root.innerHeight || 800;
    var bw = bar.offsetWidth || 300, bh = bar.offsetHeight || 90;
    var avoid = walkthroughAvoidRects(targetEl);
    var margin = 8;
    var cands = [
      { left: (vw - bw) / 2, top: vh - bh - 12 },
      { left: (vw - bw) / 2, top: margin + 56 },
      { left: (vw - bw) / 2, top: (vh - bh) / 2 }
    ];
    if (targetEl) {
      var t = avoid[0];
      cands.unshift({ left: (vw - bw) / 2, top: t.top - bh - 10 });
      cands.unshift({ left: (vw - bw) / 2, top: t.bottom + 10 });
    }
    var best = null, bestScore = Infinity;
    for (var i = 0; i < cands.length; i++) {
      var c = {
        left: Math.max(margin, Math.min(vw - bw - margin, cands[i].left)),
        top: Math.max(margin, Math.min(vh - bh - margin, cands[i].top))
      };
      var score = i;
      for (var j = 0; j < avoid.length; j++) {
        var a = avoid[j];
        var ox = Math.max(0, Math.min(c.left + bw, a.right) - Math.max(c.left, a.left));
        var oy = Math.max(0, Math.min(c.top + bh, a.bottom) - Math.max(c.top, a.top));
        score += ox * oy * (j === 0 ? 2 : 20);
      }
      if (score < bestScore) { bestScore = score; best = c; }
    }
    if (!best) return;
    bar.style.left = Math.round(best.left) + 'px';
    bar.style.top = Math.round(best.top) + 'px';
    bar.style.bottom = 'auto';
    bar.style.transform = 'none';
  }
  function makeWalkthroughBarDraggable(bar) {
    if (!bar || bar.getAttribute('data-drag') === '1') return;
    bar.setAttribute('data-drag', '1');
    bar.style.touchAction = 'none';
    var sx = 0, sy = 0, ox = 0, oy = 0, active = false, moved = false;
    bar.addEventListener('pointerdown', function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest('button, a')) return;
      active = true; moved = false;
      sx = ev.clientX; sy = ev.clientY;
      var r = bar.getBoundingClientRect();
      ox = r.left; oy = r.top;
      try { bar.setPointerCapture(ev.pointerId); } catch (e) {}
    });
    bar.addEventListener('pointermove', function (ev) {
      if (!active) return;
      var dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
      moved = true;
      bar.setAttribute('data-user-moved', '1');
      var vw = root.innerWidth || 390, vh = root.innerHeight || 800;
      var left = Math.max(4, Math.min(vw - bar.offsetWidth - 4, ox + dx));
      var top = Math.max(4, Math.min(vh - bar.offsetHeight - 4, oy + dy));
      bar.style.left = Math.round(left) + 'px';
      bar.style.top = Math.round(top) + 'px';
      bar.style.bottom = 'auto';
      bar.style.transform = 'none';
    });
    function end() { active = false; }
    bar.addEventListener('pointerup', end);
    bar.addEventListener('pointercancel', end);
  }

  function mountWalkthroughBar(wt, stepIndex, step, targetEl) {
    removeWalkthroughBar();
    var bar = doc.createElement('div');
    bar.id = 'pdx-co-wt-bar';
    bar.className = 'pdx-co-wt-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', wt.title + ' walkthrough');

    var meta = doc.createElement('div');
    meta.className = 'pdx-co-wt-bar-meta';
    var badge = doc.createElement('span');
    badge.className = 'pdx-co-wt-badge';
    badge.textContent = wt.title;
    var count = doc.createElement('span');
    count.className = 'pdx-co-wt-count';
    count.textContent = 'Step ' + (stepIndex + 1) + ' of ' + wt.steps.length;
    meta.appendChild(badge);
    meta.appendChild(count);
    bar.appendChild(meta);

    var tip = doc.createElement('span');
    tip.className = 'pdx-co-wt-step-tip';
    tip.textContent = step.tip;
    bar.appendChild(tip);

    var actions = doc.createElement('div');
    actions.className = 'pdx-co-wt-bar-actions';

    var backBtn = doc.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'pdx-co-wt-btn';
    backBtn.textContent = 'Back';
    backBtn.disabled = stepIndex <= 0;
    backBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      advanceGuidedWalkthrough(-1);
    });
    actions.appendChild(backBtn);

    if (step.allowAutoClick && targetEl) {
      var doBtn = doc.createElement('button');
      doBtn.type = 'button';
      doBtn.className = 'pdx-co-wt-btn pdx-co-wt-btn-gold';
      doBtn.textContent = 'Do it for me';
      doBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        try { if (typeof targetEl.click === 'function') targetEl.click(); } catch (e) {}
        advanceGuidedWalkthrough(1);
      });
      actions.appendChild(doBtn);
    }

    var isLast = stepIndex >= wt.steps.length - 1;
    var nextBtn = doc.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'pdx-co-wt-btn pdx-co-wt-btn-gold';
    nextBtn.textContent = isLast ? 'Finish' : 'Next';
    nextBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (isLast) stopGuidedWalkthrough();
      else advanceGuidedWalkthrough(1);
    });
    actions.appendChild(nextBtn);

    var exitBtn = doc.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'pdx-co-wt-btn';
    exitBtn.textContent = 'Exit';
    exitBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      stopGuidedWalkthrough();
    });
    actions.appendChild(exitBtn);

    bar.appendChild(actions);
    doc.body.appendChild(bar);
    placeWalkthroughBar(bar, targetEl);
    makeWalkthroughBarDraggable(bar);
    setTimeout(function () { if (bar.isConnected && !bar.getAttribute('data-user-moved')) placeWalkthroughBar(bar, targetEl); }, 350);

    var onTargetClick = null;
    if (targetEl) {
      onTargetClick = function () {
        if (walkthroughAdvanceTimer) clearTimeout(walkthroughAdvanceTimer);
        walkthroughAdvanceTimer = setTimeout(function () {
          if (!activeWalkthrough || activeWalkthrough.id !== wt.id || activeWalkthrough.stepIndex !== stepIndex) return;
          if (stepIndex < wt.steps.length - 1) advanceGuidedWalkthrough(1);
          else stopGuidedWalkthrough();
        }, 280);
      };
      try { targetEl.addEventListener('click', onTargetClick, { once: true }); } catch (e) {}
    }

    var onKeyDown = function (ev) {
      if (ev && ev.key === 'Escape') stopGuidedWalkthrough();
    };
    try { doc.addEventListener('keydown', onKeyDown); } catch (e) {}

    activeWalkthrough = {
      id: wt.id,
      stepIndex: stepIndex,
      startedAt: (activeWalkthrough && activeWalkthrough.startedAt) || Date.now(),
      targetEl: targetEl || null,
      onTargetClick: onTargetClick,
      onKeyDown: onKeyDown
    };
  }

  function runGuidedWalkthroughStep(id, stepIndex, startedAt, attempt) {
    var wt = getGuidedWalkthrough(id);
    if (!wt) return false;
    var idx = Math.max(0, Math.min(wt.steps.length - 1, Math.floor(Number(stepIndex) || 0)));
    var step = wt.steps[idx];
    var ts = startedAt || Date.now();
    writeGuidedWalkthroughState({ id: wt.id, stepIndex: idx, startedAt: ts });

    if (!walkthroughStepMatchesCurrentPage(step)) {
      var href = safeCompassNavHref(step.route) || step.route;
      if (href) {
        collapseCompassPanelForPageNav();
        goToCompassHref(href);
        return true;
      }
    }

    var el = resolveWalkthroughStepElement(step);
    var tries = attempt || 0;
    if (!el && tries < 16) {
      if (walkthroughRetryTimer) clearTimeout(walkthroughRetryTimer);
      walkthroughRetryTimer = setTimeout(function () {
        runGuidedWalkthroughStep(wt.id, idx, ts, tries + 1);
      }, 250);
      return true;
    }

    if (el) {
      pointAndTeach({
        target: step.target,
        tip: step.tip,
        allowAutoClick: !!step.allowAutoClick
      });
    } else {
      clearPointAndTeach();
    }
    activeWalkthrough = { id: wt.id, stepIndex: idx, startedAt: ts };
    mountWalkthroughBar(wt, idx, step, el);
    return true;
  }

  function startGuidedWalkthrough(id, startStepIndex) {
    var wt = getGuidedWalkthrough(id);
    if (!wt) return false;
    if (ui && ui.wtPicker) ui.wtPicker.hidden = true;
    if (ui && ui.wtToggle) ui.wtToggle.setAttribute('aria-expanded', 'false');
    if (ui && ui.root && ui.root.getAttribute('data-mode') === 'chat') sitBack();
    return runGuidedWalkthroughStep(wt.id, startStepIndex || 0, Date.now(), 0);
  }

  function advanceGuidedWalkthrough(delta) {
    var st = activeWalkthrough || readGuidedWalkthroughState();
    if (!st) return false;
    var wt = getGuidedWalkthrough(st.id);
    if (!wt) { stopGuidedWalkthrough(); return false; }
    var nextIdx = st.stepIndex + (Number(delta) || 1);
    if (nextIdx < 0) nextIdx = 0;
    if (nextIdx >= wt.steps.length) {
      stopGuidedWalkthrough();
      return true;
    }
    return runGuidedWalkthroughStep(wt.id, nextIdx, st.startedAt, 0);
  }

  function resumeGuidedWalkthrough() {
    var st = readGuidedWalkthroughState();
    if (!st) return false;
    return runGuidedWalkthroughStep(st.id, st.stepIndex, st.startedAt, 0);
  }

  function clearHighlight() {
    clearPointAndTeach();
    // Let an in-progress return animation finish instead of snapping home.
    if (!emblemOut && !emblemReturnTimer) undock();
    if (highlightEl) { highlightEl.classList.remove('pdx-co-highlight'); highlightEl.classList.remove('pdx-co-spotlight'); highlightEl = null; }
    if (pillEl && pillEl.parentNode) pillEl.parentNode.removeChild(pillEl);
    pillEl = null;
    pillTarget = null;
  }

  function highlightTarget(el, label) {
    if (!el) return false;
    clearHighlight();
    highlightEl = el;
    el.classList.add('pdx-co-highlight');
    try { lookAtElement(el); blinkEye(); } catch (e) {}
    try { el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) {} }
    pillEl = doc.createElement('div');
    pillEl.className = 'pdx-co-pill';
    pillEl.setAttribute('role', 'status');
    pillEl.textContent = 'Showing: ' + label;
    doc.body.appendChild(pillEl);
    pillTarget = el;
    placePill();
    programmaticScrollUntil = Math.max(programmaticScrollUntil, Date.now() + 1400);
    setTimeout(function () { if (highlightEl === el && !emblemOut && !guidedAnswerRunning()) dockBeside(el); }, prefersReducedMotion() ? 0 : 500);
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

  /* ── AI-Directed Spatial Agency + Roaming vs. Fixed Side-Dock ────────── */
  var yieldTimer = null;
  var programmaticScrollUntil = 0;
  var programmaticClickUntil = 0;

  /* ── Scale-and-Focus Easing (Attention Swell -> Tight Lock-On) ───────── */
  var focusPhaseTimers = [];

  function clearFocusEasing() {
    for (var i = 0; i < focusPhaseTimers.length; i++) clearTimeout(focusPhaseTimers[i]);
    focusPhaseTimers = [];
    if (ui && ui.root) {
      ui.root.classList.remove('is-attention-swell');
      ui.root.classList.remove('is-focus-lock');
      ui.root.removeAttribute('data-focus-phase');
    }
  }

  function triggerScaleFocusEasing(targetEl, opts) {
    opts = opts || {};
    if (!ui || !ui.root || introActive) return null;
    if (readSettings().roamingMode === 'dock') return null;
    clearFocusEasing();
    if (targetEl) {
      try { lookAtElement(targetEl); aimNeedleAt(targetEl); } catch (e) {}
    }
    if (prefersReducedMotion()) {
      ui.root.classList.add('is-focus-lock');
      ui.root.setAttribute('data-focus-phase', 'lock');
      return 'lock';
    }
    ui.root.classList.add('is-attention-swell');
    ui.root.setAttribute('data-focus-phase', 'swell');
    var swellMs = typeof opts.swellMs === 'number' && opts.swellMs >= 40 ? opts.swellMs : 380;
    var tLock = setTimeout(function () {
      if (!ui || !ui.root || readSettings().roamingMode === 'dock') return;
      ui.root.classList.remove('is-attention-swell');
      ui.root.classList.add('is-focus-lock');
      ui.root.setAttribute('data-focus-phase', 'lock');
      var aimEl = targetEl || dockTarget;
      if (aimEl && aimEl !== doc.body) {
        try { lookAtElement(aimEl); aimNeedleAt(aimEl); } catch (e) {}
      }
    }, swellMs);
    focusPhaseTimers.push(tLock);
    return 'swell';
  }

  /* ── Visible Compass Guided Pointer (Multi-Step Walkthrough) ─────────── */
  var walkthroughActive = false;
  var walkthroughRunId = 0;
  var walkthroughTimers = [];
  var walkthroughSpotEl = null;


  /* ── Compass emblem is the cursor ──────────────────────────────────────
     Colt (Dec 31, 2026): "compass is the cursor! We dont need another cursor".
     The little Compass emblem itself flies out of its minimized spot and
     glides to the edge of whatever it is pointing at (never covering its text), moves on
     to the next target as the answer moves through its points, and floats
     back to its minimized spot when the answer is done and nothing happens
     for a few seconds, or as soon as the visitor scrolls, taps or types. */
  var EMBLEM_IDLE_RETURN_MS = 7000;
  var emblemOut = false;          // emblem is away from its minimized spot
  var emblemHome = null;          // minimized spot rect captured before flying out
  var emblemPointEl = null;       // element the emblem is pointing at
  var emblemReturnTimer = null;
  var emblemIdleTimer = null;
  var emblemDismissed = false;    // visitor took over (scroll / tap / typing)
  var emblemActivityBound = false;
  var emblemLastProgrammaticScroll = 0;
  var emblemLastUserScrollIntent = 0;

  function emblemMarkProgrammaticScroll() { emblemLastProgrammaticScroll = Date.now(); }

  function emblemOverlaps(a, b, pad) {
    pad = pad || 0;
    return !(a.right + pad <= b.left || a.left - pad >= b.right || a.bottom + pad <= b.top || a.top - pad >= b.bottom);
  }

  function emblemVisibleRect(el) {
    if (!el || !el.getBoundingClientRect) return null;
    if (el.hidden) return null;
    var cs;
    try { cs = root.getComputedStyle(el); } catch (e) { cs = null; }
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return null;
    var r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    return r;
  }

  // Things the emblem must not sit on top of: the answer banner, the caption
  // strip, the Compass input / chat panel, and the dock controls.
  function emblemAvoidRects() {
    var out = [];
    var sels = ['.pdx-co-glimpse', '#pdx-compass-standalone-strip', '#pdx-compass-overlay .pdx-co-chat',
      '#pdx-compass-overlay .pdx-co-input', '#pdx-compass-dockctl', '.pdx-co-pill'];
    for (var i = 0; i < sels.length; i++) {
      var list = [];
      try { list = Array.prototype.slice.call(doc.querySelectorAll(sels[i])); } catch (e) {}
      for (var j = 0; j < list.length; j++) {
        var r = emblemVisibleRect(list[j]);
        if (r) out.push(r);
      }
    }
    return out;
  }

  function emblemWrapSize() {
    if (ui.root.getAttribute('data-compass-pointing') === 'true' && typeof doc.createTreeWalker === 'function') {
      var fixed = (root.innerWidth || 1024) <= 640 ? 56 : 64;
      return { w: fixed, h: fixed };
    }
    var r = ui.orbWrap.getBoundingClientRect();
    var o = ui.orb.getBoundingClientRect();
    return { w: Math.max(r.width, o.width) || 60, h: Math.max(o.height, 40) };
  }

  function emblemTargetTextRects(el) {
    var out = [];
    if (!el || typeof doc.createTreeWalker !== 'function' || typeof doc.createRange !== 'function') return out;
    try {
      var walker = doc.createTreeWalker(el, 4);
      var n, count = 0;
      var range = doc.createRange();
      while ((n = walker.nextNode()) && count++ < 500) {
        if (!n.nodeValue || !n.nodeValue.trim()) continue;
        var p = n.parentElement;
        if (p && /^(SCRIPT|STYLE|NOSCRIPT)$/.test(p.tagName)) continue;
        range.selectNodeContents(n);
        var rects = range.getClientRects();
        for (var i = 0; i < rects.length; i++) {
          if (rects[i].width > 0 && rects[i].height > 0) out.push(rects[i]);
        }
      }
    } catch (e) {}
    return out;
  }

  function emblemArea(a, b) {
    var w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    var h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    return w > 0 && h > 0 ? w * h : 0;
  }

  /** Pin the emblem to the highlighted edge, inside its profile panel.
      Mobile: top-right corner. Desktop: right edge. Keep the text readable. */
  function emblemPointPosition(targetRect, vw, vh, el) {
    var size = emblemWrapSize();
    var w = size.w, h = size.h;
    var margin = 6;
    var t = targetRect;
    var mobile = vw <= 640;
    var minX = margin, maxX = vw - w - margin;
    var minY = margin, maxY = vh - h - margin;
    var avoid = emblemAvoidRects();
    var panel = null, body = null;
    try {
      if (el && typeof el.closest === 'function') {
        panel = el.closest('#modal-panel, dialog, [role="dialog"], [aria-modal="true"]');
        body = panel ? el.closest('#modal-body') : null;
      }
    } catch (e) {}
    if (panel && ui && ui.root.contains && ui.root.contains(panel)) panel = body = null;
    var pr = panel ? emblemVisibleRect(panel) : null;
    if (pr) {
      minX = Math.max(minX, pr.left + margin);
      maxX = Math.min(maxX, pr.right - w - margin);
      minY = Math.max(minY, pr.top + margin);
      maxY = Math.min(maxY, pr.bottom - h - margin);
    }
    var br = body ? emblemVisibleRect(body) : null;
    for (var a = 0; a < avoid.length; a++) {
      if (avoid[a].top <= 4 && avoid[a].bottom < vh * 0.5) minY = Math.max(minY, Math.round(avoid[a].bottom + 6));
    }
    minX = Math.ceil(minX); minY = Math.ceil(minY);
    maxX = Math.floor(Math.max(minX, maxX)); maxY = Math.floor(Math.max(minY, maxY));

    var candidates = [];
    var rightX = t.right + 5 - Math.round(w * 0.4);
    var topY = t.top - 5 - h * 0.58;
    if (mobile) candidates.push({ left: t.right + 2 - w * 0.58, top: topY });
    var visTop = Math.max(t.top, minY);
    var visBottom = Math.min(t.bottom, maxY + h);
    if (visBottom < visTop) { visTop = t.top; visBottom = t.bottom; }
    var span = Math.max(0, visBottom - visTop);
    var fractions = [0.5, 0.35, 0.65, 0.22, 0.78];
    for (var f = 0; f < fractions.length; f++) {
      candidates.push({ left: rightX, top: visTop + span * fractions[f] - h / 2 });
    }
    candidates.push({ left: rightX, top: topY });
    candidates.push({ left: rightX, top: t.bottom + 5 - h * 0.42 });
    for (var y = visTop; y <= visBottom; y += 24) {
      candidates.push({ left: rightX, top: y - h / 2 });
    }

    var texts = emblemTargetTextRects(el);
    var best = null, bestScore = -Infinity;
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      var left = Math.max(minX, Math.min(maxX, Math.round(c.left)));
      var top = Math.max(minY, Math.min(maxY, Math.round(c.top)));
      var box = { left: left, top: top, right: left + w, bottom: top + h };
      var score = -i * 3 - (Math.abs(left - c.left) + Math.abs(top - c.top)) * 0.15;
      var inner = { left: left + 3, top: top + 3, right: left + w - 3, bottom: top + h - 3 };
      var covered = 0;
      for (var x = 0; x < texts.length; x++) {
        var tx = texts[x], area = emblemArea(inner, tx);
        if (!area) continue;
        var cx = left + w / 2, cy = top + h / 2;
        var nx = Math.max(tx.left, Math.min(cx, tx.right));
        var ny = Math.max(tx.top, Math.min(cy, tx.bottom));
        if (Math.hypot(nx - cx, ny - cy) < w / 2 - 2) covered += area;
      }
      if (covered > 0) score -= 2000 + covered * 4;
      for (var k = 0; k < avoid.length; k++) if (emblemOverlaps(box, avoid[k], 4)) score -= 1200;
      if (br && (box.top < br.top - 2 || box.bottom > br.bottom + 2)) score -= 700;
      if (box.left > t.right + 7 || box.right < t.left - 7 || box.top > t.bottom + 7 || box.bottom < t.top - 7) score -= 1500;
      if (score > bestScore) { bestScore = score; best = { left: left, top: top }; }
    }
    return best;
  }

  var emblemArrivalTimer = null;

  function clearEmblemArrival() {
    if (emblemArrivalTimer) { clearTimeout(emblemArrivalTimer); emblemArrivalTimer = null; }
    if (ui && ui.root) ui.root.removeAttribute('data-compass-arrival');
  }

  function scheduleEmblemArrival(el) {
    clearEmblemArrival();
    if (prefersReducedMotion()) return;
    emblemArrivalTimer = setTimeout(function () {
      emblemArrivalTimer = null;
      if (!emblemOut || emblemPointEl !== el || !ui) return;
      ui.root.setAttribute('data-compass-arrival', 'true');
      emblemArrivalTimer = setTimeout(function () {
        emblemArrivalTimer = null;
        if (ui) ui.root.removeAttribute('data-compass-arrival');
      }, 1100);
    }, 680);
  }

  function emblemSetTransition(animate) {
    if (!ui || !ui.orbWrap) return;
    ui.orbWrap.style.transition = (!animate || prefersReducedMotion()) ? 'none' : '';
  }

  function clearEmblemIdleTimer() {
    if (emblemIdleTimer) { clearTimeout(emblemIdleTimer); emblemIdleTimer = null; }
  }

  function pointEmblemAt(el) {
    if (!ui || !ui.orbWrap || !ui.orb || !el || introActive) return false;
    if (emblemDismissed) return false;
    bindEmblemActivity();
    if (emblemReturnTimer) { clearTimeout(emblemReturnTimer); emblemReturnTimer = null; }
    var wrap = ui.orbWrap;
    if (!emblemOut) {
      var hr = wrap.getBoundingClientRect();
      if (hr.width > 0) emblemHome = { left: hr.left, top: hr.top };
    }
    var wasDocked = ui.root.getAttribute('data-docked') === 'true';
    var cur = wrap.getBoundingClientRect();
    ui.root.setAttribute('data-docked', 'true');
    ui.root.setAttribute('data-compass-pointing', 'true');
    ui.root.removeAttribute('data-compass-settled');
    if (!wasDocked) {
      // Start the flight from wherever the emblem is right now.
      emblemSetTransition(false);
      wrap.style.left = cur.left + 'px';
      wrap.style.top = cur.top + 'px';
      try { void wrap.offsetWidth; } catch (e) {}
    }
    var newTarget = !emblemOut || emblemPointEl !== el;
    emblemOut = true;
    emblemPointEl = el;
    if (newTarget) scheduleEmblemArrival(el);
    dockTarget = el;
    dockScrollY = root.pageYOffset || 0;
    var safeVw = Math.min(root.innerWidth || 1024, (doc.documentElement && doc.documentElement.clientWidth) || (root.innerWidth || 1024));
    var safeVh = Math.min(root.innerHeight || 768, (doc.documentElement && doc.documentElement.clientHeight) || (root.innerHeight || 768));
    var pos = emblemPointPosition(el.getBoundingClientRect(), safeVw, safeVh, el);
    if (!pos) return false;
    var apply = function () {
      if (!emblemOut || emblemPointEl !== el) return;
      wrap.style.left = pos.left + 'px';
      wrap.style.top = pos.top + 'px';
      try { aimNeedleAt(el); } catch (e) {}
    };
    if (prefersReducedMotion()) { emblemSetTransition(false); apply(); }
    else { emblemSetTransition(true); requestAnimationFrame(apply); }
    if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
    if (typeof pushCompassBackSentinel === 'function') pushCompassBackSentinel();
    return true;
  }

  // Re-place beside the same target after layout shifts, without restarting the flight.
  function refreshEmblemPoint() {
    if (!emblemOut || !emblemPointEl || !doc.contains(emblemPointEl)) return;
    var safeVw2 = Math.min(root.innerWidth || 1024, (doc.documentElement && doc.documentElement.clientWidth) || (root.innerWidth || 1024));
    var safeVh2 = Math.min(root.innerHeight || 768, (doc.documentElement && doc.documentElement.clientHeight) || (root.innerHeight || 768));
    var pos = emblemPointPosition(emblemPointEl.getBoundingClientRect(), safeVw2, safeVh2, emblemPointEl);
    if (!pos) return;
    var wrap = ui.orbWrap;
    if (wrap.style.left !== pos.left + 'px') wrap.style.left = pos.left + 'px';
    if (wrap.style.top !== pos.top + 'px') wrap.style.top = pos.top + 'px';
    try { aimNeedleAt(emblemPointEl); } catch (e) {}
  }

  function returnPointingEmblemHome() {
    clearEmblemIdleTimer();
    if (emblemReturnTimer) { clearTimeout(emblemReturnTimer); emblemReturnTimer = null; }
    if (!ui || !ui.orbWrap) return;
    if (!emblemOut) return;
    var wrap = ui.orbWrap;
    emblemOut = false;
    emblemPointEl = null;
    dockTarget = null;
    // Once home starts, layout tracking and scroll/resize handlers must not
    // launch the emblem again. A new guided answer or tour resets this.
    // Closing the first-visit Welcome card during an active answer also calls
    // this function; that early return must not stop the active answer.
    if (ui.root.getAttribute('data-compass-guided') === 'done' || emblemDismissed) {
      emblemDismissed = true;
      if (stopGuidedPointTracking) { stopGuidedPointTracking(); stopGuidedPointTracking = null; }
      guidedPointSeq++;
      guidedAnswerUserScrolledAt = Date.now();
    }
    clearEmblemArrival();
    clearFocusEasing();
    setNeedle(0);
    ui.root.removeAttribute('data-compass-pointing');
    ui.root.setAttribute('data-compass-settled', 'true');
    if (ui.chat && ui.chat.hidden && (!ui.welcome || ui.welcome.hidden) && typeof clearCompassBackSentinel === 'function') if (typeof clearCompassBackSentinel === 'function') clearCompassBackSentinel(false);
    var home = emblemHome;
    var finish = function () {
      emblemReturnTimer = null;
      if (emblemOut) return;
      ui.root.removeAttribute('data-docked');
      wrap.style.left = '';
      wrap.style.top = '';
      wrap.style.transition = '';
      emblemHome = null;
      if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
    };
    if (!home || prefersReducedMotion()) { finish(); return; }
    emblemSetTransition(true);
    wrap.style.left = Math.round(home.left) + 'px';
    wrap.style.top = Math.round(home.top) + 'px';
    emblemReturnTimer = setTimeout(finish, 780);
  }

  function scheduleEmblemIdleReturn(ms) {
    clearEmblemIdleTimer();
    if (!emblemOut) return;
    emblemIdleTimer = setTimeout(function () {
      emblemIdleTimer = null;
      returnPointingEmblemHome();
    }, typeof ms === 'number' ? ms : EMBLEM_IDLE_RETURN_MS);
  }

  function emblemUserTookOver() {
    if (!emblemOut && !guidedAnswerRunning()) return;
    emblemDismissed = true;
    if (stopGuidedPointTracking) { stopGuidedPointTracking(); stopGuidedPointTracking = null; }
    returnPointingEmblemHome();
  }

  function guidedAnswerRunning() {
    return !!(ui && ui.root && ui.root.getAttribute('data-compass-guided') === 'active');
  }

  function bindEmblemActivity() {
    if (emblemActivityBound) return;
    emblemActivityBound = true;
    var active = function () { return emblemOut || guidedAnswerRunning(); };
    var onScroll = function (ev) {
      if (!active()) return;
      if (Date.now() - emblemLastUserScrollIntent > 1200) return;
      if (Date.now() <= programmaticScrollUntil || Date.now() - emblemLastProgrammaticScroll < 50) return;
      // Scrolls inside Compass itself (chat log) are not the visitor reading the page.
      var t = ev && ev.target;
      if (t && t.nodeType === 1 && ui && ui.root && ui.root.contains(t)) return;
      emblemUserTookOver();
    };
    var onTap = function (ev) {
      if (!active()) return;
      var t = ev && ev.target;
      if (t && t.nodeType === 1 && ui && ui.root && ui.root.contains(t)) {
        // Tapping the emblem itself opens Compass; leave pointing alone unless it is idle.
        if (!(t.closest && t.closest('.pdx-co-orb'))) return;
      }
      emblemUserTookOver();
    };
    var onKey = function (ev) {
      if (!active() || !ev) return;
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      var k = ev.key || '';
      if (k === 'Shift' || k === 'Control' || k === 'Alt' || k === 'Meta') return;
      if (/^(Arrow|Page|Home|End| )/.test(k) || k === 'Spacebar') emblemLastUserScrollIntent = Date.now();
      emblemUserTookOver();
    };
    var onWheel = function () { emblemLastUserScrollIntent = Date.now(); if (active()) emblemUserTookOver(); };
    try { root.addEventListener('wheel', onWheel, { passive: true, capture: true }); } catch (e) {}
    try { root.addEventListener('touchmove', onWheel, { passive: true, capture: true }); } catch (e) {}
    try { doc.addEventListener('pointerdown', onTap, true); } catch (e) {}
    try { doc.addEventListener('keydown', onKey, true); } catch (e) {}
    try { root.addEventListener('scroll', onScroll, { passive: true, capture: true }); } catch (e) {}
  }

  var DESTRUCTIVE_TAP_RE = /\b(delete|remove|logout|log\s*out|sign\s*out|submit|save|confirm|publish|send|post|pay|checkout|purchase|reset|revoke|disconnect|deactivate)\b/i;

  function isSafeWalkthroughTapTarget(el) {
    if (!el || !el.tagName) return false;
    if (ui && ui.root && ui.root.contains(el)) return false;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') return false;
    var tag = el.tagName.toUpperCase();
    var typeAttr = String(el.getAttribute('type') || '').toLowerCase();
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return false;
    if (typeAttr === 'submit' || typeAttr === 'reset') return false;
    if (tag === 'BUTTON' && el.closest && el.closest('form') && typeAttr !== 'button') return false;
    var textBlob = [
      el.getAttribute('aria-label') || '',
      el.getAttribute('data-action') || '',
      el.id || '',
      (el.textContent || '').slice(0, 80)
    ].join(' ');
    if (DESTRUCTIVE_TAP_RE.test(textBlob)) return false;
    if (tag === 'A') {
      var href = String(el.getAttribute('href') || '').trim();
      var targetAttr = String(el.getAttribute('target') || '').toLowerCase();
      if (targetAttr === '_blank') return false;
      if (/^(javascript:|mailto:|tel:|https?:|\/\/)/i.test(href)) return false;
      if (href.charAt(0) === '#') return true;
      return false;
    }
    if (el.getAttribute('role') === 'tab') return true;
    if (el.getAttribute('data-compass-safe-tap') === 'true') return true;
    if (tag === 'BUTTON' && (
      el.hasAttribute('aria-controls') ||
      el.hasAttribute('aria-expanded') ||
      el.hasAttribute('data-tab') ||
      el.hasAttribute('data-view') ||
      el.hasAttribute('data-filter') ||
      el.hasAttribute('data-section')
    )) return true;
    return false;
  }

  function clearWalkthroughTimers() {
    for (var i = 0; i < walkthroughTimers.length; i++) clearTimeout(walkthroughTimers[i]);
    walkthroughTimers = [];
  }

  function cancelWalkthrough() {
    walkthroughRunId++;
    walkthroughActive = false;
    clearWalkthroughTimers();
    if (walkthroughSpotEl) {
      walkthroughSpotEl.classList.remove('pdx-co-spotlight');
      walkthroughSpotEl = null;
    }
    if (pillEl && pillEl.hasAttribute('data-walkthrough-pill')) {
      if (pillEl.parentNode) pillEl.parentNode.removeChild(pillEl);
      pillEl = null;
      pillTarget = null;
    }
    if (ui && ui.root) {
      ui.root.removeAttribute('data-walkthrough');
      ui.root.classList.remove('is-walkthrough-tap');
    }
  }

  function runWalkthrough(rawSteps, opts) {
    opts = opts || {};
    if (!ui || !ui.root || introActive) return false;
    if (readSettings().roamingMode === 'dock') return false;
    if (!Array.isArray(rawSteps) || !rawSteps.length) return false;

    var steps = [];
    for (var i = 0; i < rawSteps.length && steps.length < 8; i++) {
      var item = rawSteps[i];
      var obj = typeof item === 'string' ? { target: item } : (item && typeof item === 'object' ? item : null);
      if (!obj || !obj.target) continue;
      steps.push({
        target: String(obj.target).trim(),
        label: obj.label ? String(obj.label).trim().slice(0, 80) : '',
        action: String(obj.action || 'tap').toLowerCase() === 'hover' ? 'hover' : 'tap',
        waitMs: (typeof obj.waitMs === 'number' && obj.waitMs >= 120) ? Math.min(5000, obj.waitMs) : null
      });
    }
    if (!steps.length) return false;

    cancelWalkthrough();
    var runId = walkthroughRunId;
    walkthroughActive = true;
    ui.root.setAttribute('data-walkthrough', 'active');
    ui.root.setAttribute('data-walkthrough-taps', '0');

    // The Compass emblem itself flies out and points at each step.
    emblemDismissed = false;

    var reduced = prefersReducedMotion();
    var travelMs = typeof opts.travelMs === 'number' ? opts.travelMs : (reduced ? 0 : 420);
    var tapDurationMs = reduced ? 120 : 480;

    function finishWalkthrough() {
      if (runId !== walkthroughRunId) return;
      if (opts.keepVisible) return;
      var holdMs = typeof opts.endHoldMs === 'number' ? opts.endHoldMs : (reduced ? 250 : 750);
      var tEnd = setTimeout(function () {
        if (runId !== walkthroughRunId) return;
        cancelWalkthrough();
        scheduleEmblemIdleReturn();
      }, holdMs);
      walkthroughTimers.push(tEnd);
    }

    function executeStep(idx) {
      if (runId !== walkthroughRunId) return;
      if (readSettings().roamingMode === 'dock') { cancelWalkthrough(); return; }
      if (idx >= steps.length) { finishWalkthrough(); return; }

      var step = steps[idx];
      var el = resolveCompassTarget(step.target);
      if (!el) {
        executeStep(idx + 1);
        return;
      }

      var needsScroll = !inViewport(el);
      if (needsScroll) {
        programmaticScrollUntil = Date.now() + 1200;
        try { el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'center' }); } catch (e) {}
      }

      function positionAndRunStep() {
        if (runId !== walkthroughRunId) return;
        if (readSettings().roamingMode === 'dock') { cancelWalkthrough(); return; }

        if (walkthroughSpotEl && walkthroughSpotEl !== el) {
          walkthroughSpotEl.classList.remove('pdx-co-spotlight');
        }
        walkthroughSpotEl = el;
        el.classList.add('pdx-co-spotlight');

        if (idx !== 0) triggerScaleFocusEasing(el);
        pointEmblemAt(el);
        ui.root.setAttribute('data-walkthrough-step', String(idx));
        // Keep the walkthrough step label in Compass's existing section pill.
        if (!pillEl) {
          pillEl = doc.createElement('div');
          pillEl.className = 'pdx-co-pill';
          pillEl.setAttribute('role', 'status');
          doc.body.appendChild(pillEl);
        }
        pillEl.setAttribute('data-walkthrough-pill', 'true');
        pillEl.textContent = step.label || ((idx + 1) + '. ' + (step.action === 'hover' ? 'See ' : 'Tap ') + describeTarget(el));
        pillTarget = el;
        placePill();

        var tArrive = setTimeout(function () {
          if (runId !== walkthroughRunId) return;
          if (step.action !== 'hover') {
            ui.root.setAttribute('data-walkthrough-taps', String((Number(ui.root.getAttribute('data-walkthrough-taps')) || 0) + 1));
            ui.root.classList.add('is-walkthrough-tap');
            if (isSafeWalkthroughTapTarget(el)) {
              programmaticClickUntil = Date.now() + 140;
              try { el.click(); } catch (e) {}
            }
            var tRelease = setTimeout(function () {
              if (runId !== walkthroughRunId) return;
              if (!opts.keepTapping) ui.root.classList.remove('is-walkthrough-tap');
            }, tapDurationMs);
            walkthroughTimers.push(tRelease);
          }
          var waitMs = step.waitMs != null ? step.waitMs : (typeof opts.defaultWaitMs === 'number' ? opts.defaultWaitMs : (reduced ? 280 : 900));
          var tNext = setTimeout(function () {
            executeStep(idx + 1);
          }, waitMs);
          walkthroughTimers.push(tNext);
        }, travelMs);
        walkthroughTimers.push(tArrive);
      }

      if (needsScroll && !reduced) {
        var tScroll = setTimeout(positionAndRunStep, 340);
        walkthroughTimers.push(tScroll);
      } else {
        positionAndRunStep();
      }
    }

    executeStep(0);
    return true;
  }

  function setOrbScale(scale) {
    if (!ui || !ui.root) return;
    if (scale === 'compact' || scale === 'engaged') ui.root.setAttribute('data-scale', scale);
    else ui.root.setAttribute('data-scale', 'normal');
  }

  function yieldActiveGlide() {
    if (!ui || !ui.root) return;
    var wasDocked = ui.root.getAttribute('data-docked') === 'true';
    var wasWalking = walkthroughActive;
    if (wasWalking) cancelWalkthrough();
    clearFocusEasing();
    if (wasDocked) undock();
    setOrbScale('normal');
    if (wasWalking && readSettings().roamingMode === 'roam' && ui.root.getAttribute('data-mode') === 'idle') {
      ui.root.classList.add('pdx-co-yielding');
      if (yieldTimer) clearTimeout(yieldTimer);
      yieldTimer = setTimeout(function () {
        yieldTimer = null;
        if (ui && ui.root) ui.root.classList.remove('pdx-co-yielding');
      }, 900);
    }
  }

  function setRoamingMode(mode, opts) {
    opts = opts || {};
    var nextMode = mode === 'dock' ? 'dock' : 'roam';
    writeSettings({ roamingMode: nextMode });
    if (nextMode === 'dock') {
      cancelIntro(true);
      cancelWalkthrough();
      clearFocusEasing();
      undock();
      clearHighlight();
      setOrbScale('normal');
      if (opts.closeDrawer && ui && !ui.chat.hidden) sitBack();
    }
    applyRoamingMode();
    paintProfileView();
    return nextMode;
  }

  function applyRoamingMode() {
    if (!ui || !ui.root) return;
    var s = readSettings();
    var mode = s.roamingMode === 'dock' ? 'dock' : 'roam';
    ui.root.setAttribute('data-roam-mode', mode);
    if (mode === 'dock') {
      cancelWalkthrough();
      clearFocusEasing();
      undock();
      ui.root.classList.remove('pdx-co-yielding');
      if (ui.orb) ui.orb.setAttribute('aria-label', 'Compass (side-docked) — click to wake');
    } else {
      if (ui.orb) ui.orb.setAttribute('aria-label', 'Compass — open your guide');
    }
  }

  function syncCompassTabs() {
    if (!ui || !ui.chat) return;
    var isProfile = ui.chat.getAttribute('data-view') === 'profile';
    var tutorialOpen = !!(ui.wtPicker && !ui.wtPicker.hidden);
    var chatTab = ui.root.querySelector('.pdx-co-chat-tab');
    var set = function (btn, on) {
      if (!btn) return;
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
      btn.classList.toggle('is-active-tab', !!on);
    };
    set(chatTab, !isProfile && !tutorialOpen);
    set(ui.profileToggle, isProfile && !tutorialOpen);
    set(ui.wtToggle, tutorialOpen);
    if (ui.profileToggle) {
      ui.profileToggle.textContent = 'Profile';
      ui.profileToggle.setAttribute('aria-pressed', isProfile ? 'true' : 'false');
    }
  }

  function setDrawerView(view) {
    if (!ui || !ui.chat) return;
    var isProfile = view === 'profile';
    ui.chat.setAttribute('data-view', isProfile ? 'profile' : 'chat');
    if (ui.chatBody) ui.chatBody.hidden = isProfile;
    if (ui.profile) ui.profile.hidden = !isProfile;
    // Stable tab row (Colt, Jan 1 2027): labels never swap; the active tab is highlighted.
    syncCompassTabs();
    if (isProfile) paintProfileView();
  }

  function paintProfileView() {
    if (!ui || !ui.profile) return;
    var s = readSettings();
    var left = 100;
    var capped = !!knownCappedScope;
    var authKnown = !!(root.PDXAuth && root.PDXAuth.known);
    var signedInProfile = typeof compassSignedIn === 'function' && compassSignedIn();
    // After signing in or out, don't show the previous tier's allowance.
    var isSignedInScope = function (sc) { return sc === 'account' || sc === 'member' || sc === 'ultra'; };
    var scopeMatches = function (scope) { return !authKnown || (isSignedInScope(scope) === signedInProfile); };
    var meterTaste = knownTaste && scopeMatches(knownTaste.scope) ? knownTaste : null;
    var viewerScope = knownViewerScope && scopeMatches(knownViewerScope) ? knownViewerScope : (authKnown ? (signedInProfile ? '' : 'guest') : '');
    var tasteMeter = !!(meterTaste && meterTaste.limit > 0);
    if (!meterTaste && knownTaste) capped = false;
    var tierScope = tasteMeter ? meterTaste.scope : viewerScope;
    var isUltra = tierScope === 'ultra';
    var packCredits = tasteMeter ? Math.max(0, Number(meterTaste.packCredits) || 0) : 0;
    var weeklyMeter = !!(tasteMeter && meterTaste.weekly && meterTaste.weekly.allowance > 0);
    var unitLabel = (isUltra || weeklyMeter) ? 'credits' : 'AI replies';
    var monthUsedUp = !!(tasteMeter && ((meterTaste.monthLimit > 0 && meterTaste.monthUsed != null && meterTaste.monthUsed >= meterTaste.monthLimit) || (meterTaste.capped && meterTaste.period === 'monthly')));
    var dayRemaining = tasteMeter ? Math.max(0, meterTaste.limit - meterTaste.used) : null;
    var monthRemaining = (tasteMeter && meterTaste.monthLimit > 0 && meterTaste.monthUsed != null) ? Math.max(0, meterTaste.monthLimit - meterTaste.monthUsed) : null;
    var effectiveLeft = dayRemaining != null && monthRemaining != null ? Math.min(dayRemaining, monthRemaining) : dayRemaining;
    if (tasteMeter) {
      left = (capped || meterTaste.capped) ? 0 : Math.max(0, Math.round(((meterTaste.limit - meterTaste.used) / meterTaste.limit) * 100));
      if (meterTaste.monthLimit > 0 && meterTaste.monthUsed != null) {
        left = Math.min(left, Math.max(0, Math.round(((meterTaste.monthLimit - meterTaste.monthUsed) / meterTaste.monthLimit) * 100)));
      }
      if (left <= 0 && packCredits > 0 && !meterTaste.capped) left = 15;
    } else if (capped) {
      left = 0;
    }
    var status = (left <= 0 && packCredits <= 0)
      ? (monthUsedUp ? 'Used up for this month' : weeklyMeter ? 'Used up for this week' : 'Used up for today')
      : (effectiveLeft === 0 && packCredits > 0)
        ? 'Using top-off pack credits (' + packCredits + ' left)'
        : left <= 25 ? 'Getting close' : 'Plenty left';
    if (tierScope === 'ultra') status += ' · ' + ULTRA_MEMBERSHIP_DESCRIPTOR + ': 100 credits/day, 700/month';
    else if (tierScope === 'member') status += ' · ' + BASE_MEMBERSHIP_LABEL + ': 35 credits a week, unused carry over one week (up to 70)';
    else if (tierScope === 'account') status += ' · Free account: 14 credits a week, unused carry over one week (up to 28)';
    else if (tierScope === 'guest') status += ' · Guest: 20 AI answers a month, no daily cap';
    if (ui.profileQuotaTxt && weeklyMeter) {
      var wk = meterTaste.weekly;
      ui.profileQuotaTxt.textContent = wk.left + ' of ' + wk.allowance + ' this week, ' + wk.carriedOver + ' carried over';
    } else if (ui.profileQuotaTxt) {
      if (isUltra && effectiveLeft != null) {
        ui.profileQuotaTxt.textContent = (effectiveLeft + packCredits) + ' credits left';
      } else if (packCredits > 0 && effectiveLeft != null) {
        ui.profileQuotaTxt.textContent = effectiveLeft + ' replies + ' + packCredits + ' pack credits left';
      } else if (packCredits > 0) {
        ui.profileQuotaTxt.textContent = packCredits + ' pack credits left';
      } else {
        ui.profileQuotaTxt.textContent = left + '% left';
      }
    }
    var statusEl = ui.profile.querySelector('.pdx-co-profile-quota-status');
    if (statusEl) statusEl.textContent = status;
    var discEl = ui.profile.querySelector('.pdx-co-profile-quota-disclosure');
    if (discEl) {
      var showDisc = isUltra || weeklyMeter || tierScope === 'account' || tierScope === 'member' || packCredits > 0;
      discEl.hidden = !showDisc;
      discEl.textContent = showDisc ? COMPASS_CREDIT_DISCLOSURE : '';
    }
    var detailEl = ui.profile.querySelector('.pdx-co-profile-quota-detail');
    if (detailEl) {
      if (tasteMeter) {
        var dTxt = weeklyMeter
          ? meterTaste.weekly.used + ' of ' + meterTaste.weekly.bank + ' credits used this week (' + meterTaste.weekly.allowance + ' this week + ' + meterTaste.weekly.carriedOver + ' carried over from last week). Resets Monday 12:00 AM MT.'
          : meterTaste.used + ' of ' + meterTaste.limit + ' ' + unitLabel + (tierScope === 'guest' ? ' used this month.' : ' used today.');
        if (meterTaste.monthLimit > 0 && meterTaste.monthUsed != null) {
          dTxt += ' ' + meterTaste.monthUsed + ' of ' + meterTaste.monthLimit + ' used this month.';
        }
        if (packCredits > 0) {
          dTxt += ' ' + packCredits + ' non-expiring pack credits available (up to ' + (meterTaste.packDailyCeiling || 200) + '/day).';
        }
        dTxt += ' Only real answers to your questions count.';
        if (isUltra || weeklyMeter || packCredits > 0) dTxt += ' ' + COMPASS_CREDIT_DISCLOSURE;
        detailEl.textContent = dTxt;
      } else {
        detailEl.textContent = 'Ask Compass a question to load your current allowance. Only real answers to your questions count.';
      }
    }
    if (ui.profileQuotaFill) ui.profileQuotaFill.style.width = left + '%';
    Array.prototype.forEach.call(ui.profile.querySelectorAll('[data-co-roam]'), function (btn) {
      var active = btn.getAttribute('data-co-roam') === (s.roamingMode === 'dock' ? 'dock' : 'roam');
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    var P_BOOLS = ['screenGuide', 'reducedMotion', 'voiceAutoSpeak', 'citeSources', 'largeText'];
    Array.prototype.forEach.call(ui.profile.querySelectorAll('[data-p-setting]'), function (el) {
      var k = el.getAttribute('data-p-setting');
      if (P_BOOLS.indexOf(k) !== -1) el.checked = !!s[k];
      else if (s[k] != null) el.value = s[k];
    });
  }

  // Item 9: the actual Word vs Action lens toggle labels rendered on this page.
  function collectLensToggleLabels() {
    var out = [];
    try {
      var btns = doc.querySelectorAll('button[data-pdxv3-lens], button[data-lens], button[data-bill-lens], .pdx-wva-lens-btn');
      for (var i = 0; i < btns.length && out.length < 6; i++) {
        var b = btns[i];
        if (ui && ui.root && ui.root.contains(b)) continue;
        var label = String(b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
        if (!label) continue;
        var active = b.classList.contains('is-active') || b.getAttribute('aria-pressed') === 'true' || b.getAttribute('aria-selected') === 'true';
        out.push({ label: label, active: active });
      }
    } catch (e) {}
    return out;
  }

  function collectPageManifest() {
    var targets = [];
    var seen = {};
    var vw = root.innerWidth || (doc.documentElement && doc.documentElement.clientWidth) || 0;
    var vh = root.innerHeight || (doc.documentElement && doc.documentElement.clientHeight) || 0;
    var selectors = [
      '[data-compass-target]',
      '#hero-showcase',
      '#pdx-eye',
      '#pdx-home-destinations a[href]',
      '[role="tab"]',
      '.pdxwa-oc-tab',
      'button[data-pdxv3-lens]',
      '.pdxv3-lens-btn',
      'button[data-lens]',
      'button[data-bill-lens]',
      'main section[id]',
      'article[id]'
    ];
    function addEl(el) {
      if (!el || !el.getBoundingClientRect) return;
      if (ui && ui.root && ui.root.contains(el)) return;
      if (!visible(el)) return;
      var explicitTarget = el.getAttribute('data-compass-target') || '';
      var id = explicitTarget || el.id || '';
      var interactive = false;
      if (!id && el.getAttribute('data-pdxwa-seg') && el.classList.contains('pdxwa-oc-tab')) {
        id = (el.id || ('wva-tier-' + el.getAttribute('data-pdxwa-seg')));
        interactive = true;
      }
      if (!id && el.hasAttribute('data-pdxv3-lens')) {
        id = 'wva-lens-' + el.getAttribute('data-pdxv3-lens');
        interactive = true;
      }
      if (!id && (el.hasAttribute('data-lens') || el.hasAttribute('data-bill-lens'))) {
        id = 'wva-lens-' + (el.getAttribute('data-lens') || el.getAttribute('data-bill-lens'));
        interactive = true;
      }
      if (el.classList && (el.classList.contains('pdxwa-oc-tab') || el.classList.contains('pdxv3-lens-btn'))) interactive = true;
      if (!id) return;
      id = String(id).trim().slice(0, 80);
      if (!id || seen[id]) return;
      seen[id] = true;
      var r = el.getBoundingClientRect();
      var vis = r.bottom > 0 && r.top < vh && r.right > 0 && r.left < vw;
      var label = el.getAttribute('aria-label') || el.getAttribute('data-compass-label') ||
        (el.querySelector && (el.querySelector('.pdxdest-lb, h1, h2, h3') || {}).textContent) ||
        el.textContent || id;
      label = String(label || id).replace(/\s+/g, ' ').trim().slice(0, 96);
      var tag = (el.tagName || '').toLowerCase();
      var kind = (el.getAttribute('role') === 'tab' || (el.classList && el.classList.contains('pdxwa-oc-tab'))) ? 'tab'
        : tag === 'button' ? 'button'
        : tag === 'input' || tag === 'textarea' || tag === 'select' ? 'input'
        : tag === 'a' ? 'link'
        : tag === 'section' || tag === 'nav' ? 'section'
        : 'card';
      targets.push({
        id: id,
        label: label,
        kind: kind,
        teachable: Boolean(explicitTarget) || interactive,
        interactive: interactive || tag === 'button' || tag === 'a' || el.getAttribute('role') === 'tab',
        visible: vis,
        rect: { x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) }
      });
    }
    for (var i = 0; i < selectors.length; i++) {
      var list = doc.querySelectorAll(selectors[i]);
      for (var j = 0; j < list.length; j++) addEl(list[j]);
    }
    targets.sort(function (a, b) {
      if (a.visible !== b.visible) return a.visible ? -1 : 1;
      if (!!a.interactive !== !!b.interactive) return a.interactive ? -1 : 1;
      if (a.teachable !== b.teachable) return a.teachable ? -1 : 1;
      return a.rect.y - b.rect.y;
    });
    var billCtx = typeof collectBillPageContext === 'function' ? collectBillPageContext() : null;
    return {
      path: (root.location && root.location.pathname) ? root.location.pathname : '/',
      bill: billCtx || undefined,
      title: (doc.title || '').slice(0, 96),
      viewport: { w: vw, h: vh },
      targets: targets.slice(0, 36),
      lensToggles: collectLensToggleLabels()
    };
  }

  function resolveCompassTarget(ref) {
    if (!ref) return null;
    if (typeof ref === 'object' && ref.target) ref = ref.target;
    var s = String(ref || '').trim();
    if (!s) return null;
    var clean = s.replace(/^#/, '');
    var el = doc.querySelector('[data-compass-target="' + cssEscape(clean) + '"]') || doc.getElementById(clean);
    if (el && visible(el)) return el;
    if (/^[#.]?[a-zA-Z0-9_-]{1,80}$/.test(s)) {
      try {
        var q = doc.querySelector(s);
        if (q && visible(q)) return q;
      } catch (e) {}
    }
    return null;
  }

  function glideToAnchor(anchor) {
    if (!ui || !ui.orbWrap || introActive) return false;
    if (readSettings().roamingMode === 'dock' || prefersReducedMotion()) return false;
    var vw = root.innerWidth || 1024;
    var vh = root.innerHeight || 768;
    var size = (ui.orb && ui.orb.getBoundingClientRect().width) || 64;
    var m = 18;
    var coords = {
      'top-left': { left: m, top: 76 },
      'top-right': { left: vw - size - m, top: 76 },
      'center-left': { left: m, top: Math.round((vh - size) / 2) },
      'center-right': { left: vw - size - m, top: Math.round((vh - size) / 2) },
      'bottom-left': { left: m, top: vh - size - 28 },
      'bottom-right': { left: vw - size - m, top: vh - size - 28 }
    }[anchor];
    if (!coords) return false;
    var home = ui.orb.getBoundingClientRect();
    if (ui.root.getAttribute('data-docked') !== 'true') {
      ui.orbWrap.style.left = home.left + 'px';
      ui.orbWrap.style.top = home.top + 'px';
    }
    ui.root.setAttribute('data-docked', 'true');
    dockTarget = doc.body;
    dockScrollY = root.pageYOffset || 0;
    triggerScaleFocusEasing(null);
    requestAnimationFrame(function () {
      ui.orbWrap.style.left = Math.max(m, Math.min(vw - size - m, coords.left)) + 'px';
      ui.orbWrap.style.top = Math.max(64, Math.min(vh - size - m, coords.top)) + 'px';
    });
    return true;
  }


  /* ══ Mission 2: safe in-page ZIP, click & filter actions ═══════════════════
     Mirrors netlify/lib/compass-inpage-actions.mjs. Only allowlisted action ids
     with allowlisted values run, only on their own page, and only on the fixed
     hooks below (never a selector from the model). Nothing here saves, confirms,
     submits, deletes or signs in/out: any control that looks like one of those,
     sits in a <form> as a submit control, or is a link to another page or an
     outside URL is refused. Cross-page: the action is stored in sessionStorage
     (COMPASS_ACTION_HANDOFF_KEY) and run once when the target page loads. */
  var COMPASS_ACTION_HANDOFF_KEY = 'pdx_compass_inpage_action_v1';
  var COMPASS_ACTION_HANDOFF_TTL_MS = 120000;
  var COMPASS_ACTION_STATES = ['Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware','District of Columbia','Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky','Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania','Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont','Virginia','Washington','West Virginia','Wisconsin','Wyoming'];
  var COMPASS_ACTION_STATE_ABBR = { al:'Alabama',ak:'Alaska',az:'Arizona',ar:'Arkansas',ca:'California',co:'Colorado',ct:'Connecticut',de:'Delaware',dc:'District of Columbia',fl:'Florida',ga:'Georgia',hi:'Hawaii',id:'Idaho',il:'Illinois',in:'Indiana',ia:'Iowa',ks:'Kansas',ky:'Kentucky',la:'Louisiana',me:'Maine',md:'Maryland',ma:'Massachusetts',mi:'Michigan',mn:'Minnesota',ms:'Mississippi',mo:'Missouri',mt:'Montana',ne:'Nebraska',nv:'Nevada',nh:'New Hampshire',nj:'New Jersey',nm:'New Mexico',ny:'New York',nc:'North Carolina',nd:'North Dakota',oh:'Ohio',ok:'Oklahoma',or:'Oregon',pa:'Pennsylvania',ri:'Rhode Island',sc:'South Carolina',sd:'South Dakota',tn:'Tennessee',tx:'Texas',ut:'Utah',vt:'Vermont',va:'Virginia',wa:'Washington',wv:'West Virginia',wi:'Wisconsin',wy:'Wyoming' };
  var COMPASS_LIBRARY_TOPICS = ['economy','spending','health','immigration','energy','defense','elections','government','education','tech','justice','social','rural'];
  var COMPASS_LIBRARY_STATUSES = ['introduced','passed_house','passed_senate','enacted','failed','vetoed','pending'];
  var COMPASS_INPAGE_ACTIONS = {
    zip_lookup: { page: '/find', kind: 'zip' },
    tracker_office: { page: '/tracker', kind: 'select', values: ['', 'president', 'senator', 'representative', 'governor', 'state', 'local', 'candidate', 'cabinet'] },
    tracker_status: { page: '/tracker', kind: 'select', values: ['', 'office', 'candidate'] },
    tracker_party: { page: '/tracker', kind: 'select', values: ['', 'R', 'D', 'I'] },
    tracker_state: { page: '/tracker', kind: 'select', state: true },
    tracker_reset: { page: '/tracker', kind: 'click' },
    library_mode: { page: '/library', kind: 'click', values: ['legislation', 'library'] },
    library_phase: { page: '/library', kind: 'click', values: ['all', 'active', 'upcoming', 'enacted', 'followed'], needsMode: 'legislation' },
    library_topic: { page: '/library', kind: 'click', values: [''].concat(COMPASS_LIBRARY_TOPICS), needsMode: 'legislation' },
    library_chamber: { page: '/library', kind: 'select', values: ['', 'house', 'senate'], needsMode: 'legislation' },
    library_status: { page: '/library', kind: 'select', values: [''].concat(COMPASS_LIBRARY_STATUSES), needsMode: 'legislation' },
    align_scope: { page: '/align', kind: 'click', values: ['ballot', 'all'] },
    mandate_sort: { page: '/mandate', kind: 'click', values: ['top', 'new'] },
    mandate_team: { page: '/mandate', kind: 'click', toggle: true },
    me_tab: { page: '/me', kind: 'click', values: ['positions', 'stars', 'ballot', 'saved'] },
    sunlight_section: { page: '/sunlight', kind: 'scroll', values: ['sh-ledger', 'sh-bill', 'sh-before-after', 'sh-graph-h', 'sh-aim'] },
    person_lens: { page: '/p/', kind: 'click', values: ['all', 'bundled', 'board'] },
    person_wva_tier: { page: '/p/', kind: 'click', values: ['contradicted', 'mostly_contradicts', 'mixed', 'mostly_backed', 'backed_up'] }
  };
  var COMPASS_ACTION_UNSAFE_RE = /\b(save|saved|confirm|submit|delete|remove|logout|log\s*out|sign\s*out|sign\s*in|log\s*in|publish|send|post|pay|checkout|purchase|revoke|disconnect|deactivate|clear\s*all|unfollow|unsubscribe)\b/i;
  var COMPASS_ME_TAB_SECTIONS = { positions: 'me-positions', stars: 'me-stars', ballot: 'me-ballot', saved: 'me-saved' };

  function compassCanonState(v) {
    var s = String(v == null ? '' : v).trim();
    if (!s) return '';
    if (/^national$/i.test(s)) return 'National';
    var low = s.toLowerCase().replace(/\./g, '');
    if (Object.prototype.hasOwnProperty.call(COMPASS_ACTION_STATE_ABBR, low)) return COMPASS_ACTION_STATE_ABBR[low];
    for (var i = 0; i < COMPASS_ACTION_STATES.length; i++) if (COMPASS_ACTION_STATES[i].toLowerCase() === low) return COMPASS_ACTION_STATES[i];
    return null;
  }

  // Mirrors isCompassStreetAddress() in netlify/lib/compass-inpage-actions.mjs.
  function isCompassStreetAddress(v) {
    var s = String(v == null ? '' : v).trim();
    if (s.length < 6 || s.length > 120) return false;
    if (!/^[0-9][0-9A-Za-z .,'#-]*$/.test(s)) return false;
    if (!/^\d{1,6}[A-Za-z]?\s+\S/.test(s)) return false;
    if (!/[A-Za-z]{2}/.test(s)) return false;
    if (/https?:|javascript:|www\./i.test(s)) return false;
    return true;
  }

  function validateCompassInpageAction(raw) {
    var obj = raw;
    if (typeof raw === 'string') obj = { id: raw };
    if (!obj || typeof obj !== 'object' || Object.prototype.toString.call(obj) === '[object Array]') return null;
    var keys = Object.keys(obj);
    for (var k = 0; k < keys.length; k++) if (['id', 'action', 'value', 'zip', 'page', 'state', 'status'].indexOf(keys[k]) === -1) return null;
    var id = String(obj.id || obj.action || '').trim().toLowerCase();
    if (!/^[a-z_]{2,40}$/.test(id) || !Object.prototype.hasOwnProperty.call(COMPASS_INPAGE_ACTIONS, id)) return null;
    var spec = COMPASS_INPAGE_ACTIONS[id];
    var out = { id: id, page: spec.page };
    if (obj.page !== undefined && obj.page !== spec.page) return null;
    var v = obj.value !== undefined ? obj.value : obj.zip;
    if (spec.kind === 'zip') {
      v = (typeof v === 'number' && Math.floor(v) === v) ? String(v) : String(v == null ? '' : v).trim().replace(/\s+/g, ' ');
      // Who Reps Me handoff: a 5-digit ZIP or a full street address.
      if (!/^\d{5}$/.test(v) && !isCompassStreetAddress(v)) return null;
      out.value = v;
      return out;
    }
    if (!spec.values && !spec.state) {
      if (v !== undefined && v !== null && v !== '') return null;
      return out;
    }
    if (v === undefined || v === null) v = '';
    if (typeof v !== 'string') return null;
    v = v.trim();
    if (v.length > 40 || /[<>"'\/\\\x60]|javascript:|https?:/i.test(v)) return null;
    if (spec.state) {
      var st = compassCanonState(v);
      if (st === null) return null;
      out.value = st;
      return out;
    }
    var hit;
    for (var j = 0; j < spec.values.length; j++) {
      if (spec.values[j].toLowerCase() === v.toLowerCase()) { hit = spec.values[j]; break; }
    }
    if (hit === undefined && id === 'tracker_office' && v.toLowerCase() === 'state_leg') hit = 'state';
    if (hit === undefined) return null;
    out.value = hit;
    if (obj.state !== undefined && obj.state !== null && obj.state !== '') {
      // tracker_office can carry a state too, so one action sets both filters.
      if (id !== 'tracker_office' || typeof obj.state !== 'string') return null;
      var st2 = compassCanonState(obj.state);
      if (!st2) return null;
      out.state = st2;
    }
    if (obj.status !== undefined && obj.status !== null && obj.status !== '') {
      if (id !== 'tracker_office' || (obj.status !== 'office' && obj.status !== 'candidate')) return null;
      out.status = obj.status;
    }
    return out;
  }

  function compassActionPath() {
    var p = String((root.location && root.location.pathname) || '/').toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/';
    return p === '/index' ? '/' : p;
  }

  // A control Compass may operate: never its own UI, never disabled, never a
  // submit/reset control, never inside a form unless type=button, never a link
  // that leaves the page, never anything that reads like save/confirm/submit.
  function isSafeCompassActionControl(el, kind) {
    if (!el || !el.tagName) return false;
    if (ui && ui.root && ui.root.contains(el)) return false;
    if (el.disabled || (el.getAttribute && el.getAttribute('aria-disabled') === 'true')) return false;
    var tag = el.tagName.toUpperCase();
    var typeAttr = String((el.getAttribute && el.getAttribute('type')) || '').toLowerCase();
    if (typeAttr === 'submit' || typeAttr === 'reset') return false;
    if (el.closest && el.closest('form') && !(tag === 'BUTTON' && typeAttr === 'button') && tag !== 'SELECT' && !(tag === 'INPUT' && kind === 'zip')) return false;
    if (kind === 'zip') return tag === 'INPUT';
    if (kind === 'select') return tag === 'SELECT';
    var blob = [
      (el.getAttribute && el.getAttribute('aria-label')) || '',
      (el.getAttribute && el.getAttribute('data-action')) || '',
      (el.getAttribute && el.getAttribute('data-compass-action')) || '',
      el.id || '',
      String(el.textContent || '').slice(0, 80),
      (el.getAttribute && el.getAttribute('onclick')) || ''
    ].join(' ');
    if (COMPASS_ACTION_UNSAFE_RE.test(blob)) return false;
    if (tag === 'A') {
      var href = String(el.getAttribute('href') || '').trim();
      if (String(el.getAttribute('target') || '').toLowerCase() === '_blank') return false;
      if (!href || href.charAt(0) === '#') return true;
      // Same-page links only (e.g. /me?tab=saved on /me).
      try {
        var u = new URL(href, root.location.href);
        if (u.origin !== root.location.origin) return false;
        var tp = u.pathname.toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/';
        return tp === compassActionPath();
      } catch (e) { return false; }
    }
    return tag === 'BUTTON';
  }

  function compassActionHook(id, value) {
    var v = String(value == null ? '' : value).replace(/["\\\]]/g, '');
    switch (id) {
      case 'zip_lookup': return '#pdx-map-search-input';
      case 'tracker_office': return '#myteam-browse-office';
      case 'tracker_status': return '#myteam-browse-status';
      case 'tracker_party': return '#myteam-browse-party';
      case 'tracker_state': return '#myteam-browse-state';
      case 'tracker_reset': return '[data-compass-action="tracker_reset"]';
      case 'library_mode': return '#dlib-modes [data-mode="' + v + '"]';
      case 'library_phase': return '#dlib-bill-facets [data-jump="' + v + '"]';
      case 'library_topic': return '#dlib-bill-facets [data-topic="' + v + '"]';
      case 'library_chamber': return '#dlib-bill-facets select[data-bf="chamber"]';
      case 'library_status': return '#dlib-bill-facets select[data-bf="status"]';
      case 'align_scope': return '#ap-scope [data-compass-action="align_scope:' + v + '"]';
      case 'mandate_sort': return '.pp-sort-btn[data-sort="' + v + '"]';
      case 'mandate_team': return '#pp-team-toggle';
      case 'me_tab': return '[data-me-tab="' + v + '"]';
      case 'sunlight_section': return '#' + v;
      default: return '';
    }
  }

  function compassAlignSetScope(v) {
    try {
      if (root.PDXAlignPage && typeof root.PDXAlignPage.setScope === 'function') { root.PDXAlignPage.setScope(v === 'ballot' ? 'ballot' : 'all'); return true; }
    } catch (e) {}
    return false;
  }

  function compassFireChange(el) {
    try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (e) {
      try { var ev = doc.createEvent('HTMLEvents'); ev.initEvent('change', true, false); el.dispatchEvent(ev); } catch (e2) {}
    }
  }

  function compassSetSelect(el, value) {
    var opts = el.options || [];
    var found = false;
    for (var i = 0; i < opts.length; i++) if (String(opts[i].value) === String(value)) { found = true; break; }
    if (!found) return false;
    el.value = value;
    compassFireChange(el);
    return true;
  }

  // Runs one validated action on the current page. Returns true when done,
  // false when the control is not there (yet) or refused.
  function runCompassInpageAction(action) {
    var a = validateCompassInpageAction(action);
    if (!a) return false;
    var spec = COMPASS_INPAGE_ACTIONS[a.id];
    function wvaScrollerOf(el) {
      var sc = el.parentElement;
      while (sc && sc !== doc.body && sc !== doc.documentElement) {
        var cs = root.getComputedStyle(sc);
        if (/(auto|scroll)/.test(cs.overflowY) && sc.scrollHeight > sc.clientHeight + 4) break;
        sc = sc.parentElement;
      }
      return sc;
    }
    function scrollWvaTierTabIntoView(tab) {
      // Scroll the profile's own scroller (#modal-body on /p/) so the tab strip
      // lands in the upper part of the screen with its issue list starting below.
      try {
        var sc = wvaScrollerOf(tab);
        var strip = tab.closest('.pdxwa-oc-seg') || tab;
        var sr = strip.getBoundingClientRect();
        if (sc && sc !== doc.body && sc !== doc.documentElement) {
          var cr = sc.getBoundingClientRect();
          sc.scrollTop = Math.max(0, sc.scrollTop + (sr.top - cr.top) - Math.round(sc.clientHeight * 0.28));
        } else {
          var y = (root.pageYOffset || 0) + sr.top - Math.round((root.innerHeight || 800) * 0.28);
          root.scrollTo({ top: Math.max(0, y), behavior: 'auto' });
        }
      } catch (e) {
        try { tab.scrollIntoView({ block: 'center' }); } catch (e2) {}
      }
    }
    // Landing fix: scroll once, after the profile's layout has settled. On a
    // cross-page arrival the profile keeps rendering (and its own section jump
    // for #word-vs-action can run) after the tab first appears, which pushed the
    // tab back below the fold. Watch the scroll container's content with a
    // ResizeObserver; once its size has been quiet for a moment, scroll once.
    // A hard cap keeps a never-quiet page from waiting forever.
    var wvaTierSettleSeq = 0;
    function settleWvaTierTab(value) {
      var seq = ++wvaTierSettleSeq;
      var QUIET_MS = 400;
      var CAP_MS = 4500;
      var ro = null;
      var quietTimer = 0;
      var done = false;
      var settleStart = Date.now();
      function findTab() {
        return doc.querySelector('.pdxwa-oc-seg [role="tab"][data-pdxwa-seg="' + value + '"]');
      }
      function finish() {
        if (done) return;
        // Profile data can land after the first paint and re-render the card,
        // which resets the tab to its default. Re-apply once the dust settles.
        var t0 = findTab();
        if (t0 && t0.getAttribute('aria-selected') !== 'true' && Date.now() - settleStart < CAP_MS) {
          try { t0.click(); } catch (e) {}
          armQuiet();
          return;
        }
        done = true;
        try { if (ro) ro.disconnect(); } catch (e) {}
        clearTimeout(quietTimer);
        if (seq !== wvaTierSettleSeq) return;
        var tab = findTab();
        if (!tab) return;
        if (tab.getAttribute('aria-selected') !== 'true') { try { tab.click(); } catch (e) {} }
        scrollWvaTierTabIntoView(tab);
        try { if (pillEl) { pillTarget = tab; placePill(); } } catch (e) {}
        keepWvaTierSelected(value, seq);
      }
      function armQuiet() {
        clearTimeout(quietTimer);
        quietTimer = setTimeout(finish, QUIET_MS);
      }
      var tab0 = findTab();
      var sc = tab0 ? wvaScrollerOf(tab0) : doc.getElementById('modal-body');
      var content = (sc && sc.firstElementChild) || doc.getElementById('modal-content') || doc.body;
      try {
        if (typeof root.ResizeObserver === 'function') {
          ro = new root.ResizeObserver(function () { if (!done) armQuiet(); });
          ro.observe(content);
        }
      } catch (e) {}
      setTimeout(finish, CAP_MS);
      armQuiet();
    }
    // Visible band: below the profile's sticky header / top strip, above the
    // bottom edge and any open Compass panel.
    function wvaTierTabInView(tab) {
      try {
        var strip = tab.closest('.pdxwa-oc-seg') || tab;
        var rr = strip.getBoundingClientRect();
        var vh = root.innerHeight || 800;
        var top = 8;
        var sc = wvaScrollerOf(tab);
        if (sc && sc !== doc.body && sc !== doc.documentElement) top = Math.max(top, sc.getBoundingClientRect().top + 4);
        var heads = doc.querySelectorAll('#pdx-compass-standalone-strip, .pdx-person-sticky, #modal-topbar, .modal-topbar');
        for (var i = 0; i < heads.length; i++) {
          var hr = heads[i].getBoundingClientRect();
          if (hr.height > 0 && hr.top < vh * 0.4 && hr.bottom > top) top = hr.bottom + 4;
        }
        var bottom = vh - 8;
        try {
          if (ui && ui.chat && !ui.chat.hidden) {
            var pr = ui.chat.getBoundingClientRect();
            if (pr.height > 0 && pr.top > vh * 0.3 && pr.top < bottom) bottom = pr.top - 4;
          }
        } catch (e) {}
        return rr.height > 0 && rr.top >= top && rr.bottom <= bottom;
      } catch (e) { return true; }
    }
    // Late profile data can repaint the Word vs Action card after the tab
    // was selected and reset it to the default tier. Watch for that repaint
    // (MutationObserver, bounded to 12 s) and re-select the requested tier
    // when it happens, without scrolling again unless the tab left the screen.
    function keepWvaTierSelected(value, seq) {
      if (typeof root.MutationObserver !== 'function') return;
      var host = doc.getElementById('modal-content') || doc.getElementById('modal-body') || doc.body;
      var until = Date.now() + 20000;
      var pending = false;
      var mo = null;
      var roKeep = null;
      var ivKeep = 0;
      function stop() { try { if (mo) mo.disconnect(); } catch (e) {} try { if (roKeep) roKeep.disconnect(); } catch (e) {} clearInterval(ivKeep); }
      function kick() { if (pending) return; pending = true; setTimeout(check, 150); }
      // A reader who scrolls or taps takes over; stop correcting.
      var userStop = function () { stop(); };
      try {
        root.addEventListener('wheel', userStop, { passive: true, once: true });
        root.addEventListener('touchmove', userStop, { passive: true, once: true });
        root.addEventListener('keydown', userStop, { once: true });
      } catch (e) {}
      function check() {
        pending = false;
        if (seq !== wvaTierSettleSeq || Date.now() > until) { stop(); return; }
        var tab = doc.querySelector('.pdxwa-oc-seg [role="tab"][data-pdxwa-seg="' + value + '"]');
        if (!tab) {
          var lid = doc.getElementById('pdxsp-lid-wa-index');
          if (lid && lid.classList && !lid.classList.contains('dd-open') && typeof root.toggleDD === 'function') {
            try { root.toggleDD('pdxsp-lid-wa-index'); } catch (e) {}
          }
          return;
        }
        var reselected = false;
        if (tab.getAttribute('aria-selected') !== 'true') {
          try { tab.click(); } catch (e) {}
          reselected = true;
        }
        // A late repaint or layout shift can leave the requested tab selected
        // but pushed below the fold (top ~900 on an 844px phone). Put it back
        // in view whenever it is off screen, not only when it was re-selected.
        if (reselected || !wvaTierTabInView(tab)) scrollWvaTierTabIntoView(tab);
        try { if (pillEl) { pillTarget = tab; placePill(); } } catch (e) {}
      }
      try {
        mo = new root.MutationObserver(function () {
          if (pending) return;
          pending = true;
          setTimeout(check, 150);
        });
        mo.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected', 'class'] });
      } catch (e) { return; }
      try {
        if (typeof root.ResizeObserver === 'function') {
          roKeep = new root.ResizeObserver(kick);
          roKeep.observe(host);
        }
      } catch (e) {}
      ivKeep = setInterval(kick, 700);
      setTimeout(stop, 20000);
    }
    if (a.id === 'person_wva_tier') {
      if (compassActionPath().indexOf('/p/') !== 0) return false;
      try { root._pdxCompassTierLandingUntil = Date.now() + 22000; } catch (e) {}
      // Open the Issue by issue lid if it is shut, then tap the real tier tab.
      var lid = doc.getElementById('pdxsp-lid-wa-index');
      if (lid && lid.classList && !lid.classList.contains('dd-open') && typeof root.toggleDD === 'function') {
        try { root.toggleDD('pdxsp-lid-wa-index'); } catch (e) {}
      }
      var tabs = doc.querySelectorAll('.pdxwa-oc-seg [role="tab"][data-pdxwa-seg="' + a.value + '"]');
      var tab = null;
      for (var ti = 0; ti < tabs.length; ti++) {
        if (tabs[ti].getBoundingClientRect().height > 0 || tabs[ti].offsetParent) { tab = tabs[ti]; break; }
      }
      if (!tab && tabs.length && lid && lid.classList && lid.classList.contains('dd-open')) tab = tabs[0];
      if (!tab) return false;
      if (tab.getAttribute('aria-selected') !== 'true') {
        try { tab.click(); } catch (e) {}
      }
      if (tab.getAttribute('aria-selected') !== 'true') return false;
      try {
        var tierLabel = String(tab.textContent || '').replace(/\s+/g, ' ').replace(/^\d+\s*/, '').trim();
        highlightTarget(tab, tierLabel || 'Word vs Action tab');
      } catch (e) {}
      settleWvaTierTab(a.value);
      return true;
    }
    if (a.id === 'person_lens') {
      if (compassActionPath().indexOf('/p/') !== 0) return false;
      var switched = false;
      try {
        if (root.PDXVotingRecord && typeof root.PDXVotingRecord.setBillFocusLens === 'function') {
          root.PDXVotingRecord.setBillFocusLens(a.value);
          switched = true;
        }
      } catch (e) {}
      if (!switched) {
        var lensRe = a.value === 'board' ? /board[- ]?approved/i : (a.value === 'bundled' ? /bills?\s+signed|bills?\s+only/i : /all\s+(?:actions|votes)/i);
        var btns = doc.querySelectorAll('button[data-lens], button[data-bill-lens], .pdx-wva-lens-btn, #pdxsec-wva button');
        for (var bi = 0; bi < btns.length; bi++) {
          if (lensRe.test(String(btns[bi].textContent || '')) && isSafeCompassActionControl(btns[bi], 'click')) {
            btns[bi].click();
            switched = true;
            break;
          }
        }
      }
      var wvaSec = doc.getElementById('pdxsec-wva') || doc.querySelector('[data-pdx-section="word-vs-action"]');
      if (wvaSec) {
        try { wvaSec.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); } catch (e) {}
      }
      return switched;
    }
    if (compassActionPath() !== spec.page) return false;
    var sel = compassActionHook(a.id, a.value);
    if (!sel) return false;
    var el = null;
    try { el = doc.querySelector(sel); } catch (e) { return false; }

    if (a.id === 'zip_lookup') {
      if (!el || !isSafeCompassActionControl(el, 'zip')) return false;
      el.value = a.value;
      try { if (typeof root.pdxMapSearchAddress === 'function') root.pdxMapSearchAddress(); } catch (e) {}
      try { el.scrollIntoView({ block: 'center' }); } catch (e) {}
      return true;
    }
    if (a.id === 'tracker_reset') {
      if (!el || !isSafeCompassActionControl(el, 'click')) return false;
      el.click();
      return true;
    }
    if (a.id === 'mandate_team') {
      if (!el || el.hidden || el.style.display === 'none' || !isSafeCompassActionControl(el, 'click')) return false;
      if (el.getAttribute('aria-pressed') !== 'true') el.click();
      return true;
    }
    if (a.id === 'me_tab') {
      if (el && isSafeCompassActionControl(el, 'click')) { el.click(); return true; }
      // Stat links render only once the desk paints; fall back to the region.
      var sec = doc.getElementById(COMPASS_ME_TAB_SECTIONS[a.value] || '');
      if (!sec) return false;
      try { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { try { sec.scrollIntoView(); } catch (e2) {} }
      return true;
    }
    if (a.id === 'align_scope' && !el) {
      // The scope switch only paints once the visitor has saved stances; the
      // page's own setter is the same safe, reversible switch.
      return compassAlignSetScope(a.value);
    }

    if (a.id === 'sunlight_section') {
      if (!el) return false;
      try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) {} }
      return true;
    }
    if (spec.kind === 'select') {
      if (!el || !isSafeCompassActionControl(el, 'select')) return false;
      if (a.id === 'tracker_office' && a.state) {
        var stEl = doc.getElementById('myteam-browse-state');
        if (!stEl) return false;
        var stOk = false;
        for (var si = 0; si < (stEl.options || []).length; si++) if (String(stEl.options[si].value) === String(a.state)) stOk = true;
        if (!stOk) return false;
      }
      if (a.id === 'tracker_state' && typeof root._pdxSetStateFilter === 'function') {
        var ok = false;
        var options = el.options || [];
        for (var i = 0; i < options.length; i++) if (String(options[i].value) === String(a.value)) ok = true;
        if (!ok && a.value !== '') return false;
        try { root._pdxSetStateFilter(a.value); return true; } catch (e) { return false; }
      }
      if (a.id === 'tracker_office' && typeof root._pdxManageTrackerUrl === 'function') root._pdxManageTrackerUrl();
      if (a.id === 'tracker_office' && a.status) {
        var statusControl = doc.getElementById('myteam-browse-status');
        if (!statusControl || !isSafeCompassActionControl(statusControl, 'select')) return false;
        statusControl.value = a.status;
      } else if (a.id === 'tracker_office' && a.value === 'governor') {
        var previousStatus = doc.getElementById('myteam-browse-status');
        if (previousStatus) previousStatus.value = '';
      }
      var setOk = compassSetSelect(el, a.value);
      if (setOk && a.id === 'tracker_office' && a.state) {
        var stEl2 = doc.getElementById('myteam-browse-state');
        if (stEl2 && typeof root._pdxSetStateFilter === 'function') {
          try { root._pdxSetStateFilter(a.state); } catch (e) { compassSetSelect(stEl2, a.state); }
        } else if (stEl2) {
          compassSetSelect(stEl2, a.state);
        }
      }
      return setOk;
    }
    // click kinds
    if (spec.needsMode === 'legislation') {
      var modeBtn = doc.querySelector('#dlib-modes [data-mode="legislation"]');
      if (modeBtn && modeBtn.getAttribute('aria-selected') !== 'true' && isSafeCompassActionControl(modeBtn, 'click')) modeBtn.click();
      try { el = doc.querySelector(sel); } catch (e) { el = null; }
    }
    if (!el || !isSafeCompassActionControl(el, 'click')) return false;
    if (a.id === 'library_phase' && a.value === 'followed' && el.getAttribute('aria-pressed') === 'true') return true;
    if ((a.id === 'library_phase' || a.id === 'library_topic') && (el.classList.contains('is-on')) && a.value !== 'all' && a.value !== '') return true;
    el.click();
    return true;
  }

  function writeCompassActionHandoff(action) {
    try { var st = ss(); if (st) st.setItem(COMPASS_ACTION_HANDOFF_KEY, JSON.stringify({ action: action, at: Date.now() })); } catch (e) {}
  }
  // peek=true reads without consuming, so the page that stored the handoff
  // (still waiting to navigate) never eats it before the target page loads.
  function takeCompassActionHandoff(peek) {
    try {
      var st = ss();
      if (!st) return null;
      var raw = st.getItem(COMPASS_ACTION_HANDOFF_KEY);
      if (!raw) return null;
      if (!peek) st.removeItem(COMPASS_ACTION_HANDOFF_KEY);
      var o = JSON.parse(raw);
      if (!o || !o.action || Date.now() - Number(o.at || 0) > COMPASS_ACTION_HANDOFF_TTL_MS) return null;
      return validateCompassInpageAction(o.action);
    } catch (e) { return null; }
  }

  function compassActionHref(action, navRoute) {
    var a = validateCompassInpageAction(action);
    if (!a) return '';
    var safeNav = navRoute ? safeCompassNavHref(navRoute) : '';
    if (safeNav) {
      var np = splitCompassRoute(safeNav).path.toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/';
      if (np === a.page) return safeNav;
      // Person-file actions use the '/p/' prefix; keep the named profile route.
      if (a.page === '/p/' && np.indexOf('/p/') === 0) return safeNav;
    }
    // A street address can't ride in ?zip= (that only accepts 5 digits); it is
    // carried to /find in the sessionStorage action handoff and typed into the box.
    if (a.id === 'zip_lookup') return /^\d{5}$/.test(a.value) ? '/find?zip=' + a.value : '/find';
    if (a.id === 'me_tab') return '/me?tab=' + a.value;
    if (a.id === 'sunlight_section') return '/sunlight#' + a.value;
    if (a.id === 'library_mode') return '/library?mode=' + a.value;
    if (a.id === 'library_phase') return '/library?mode=legislation' + (a.value === 'followed' ? '&followed=1' : (a.value && a.value !== 'all' ? '&phase=' + a.value : ''));
    if (a.id === 'library_topic' && a.value) return '/library?mode=legislation&category=' + a.value;
    if (COMPASS_INPAGE_ACTIONS[a.id].needsMode === 'legislation') return '/library?mode=legislation';
    return a.page;
  }

  var compassTrackerPointSeq = 0;
  function pointCompassAtTrackerList(action) {
    var seq = ++compassTrackerPointSeq;
    var tries = 0;
    var userMoved = false;
    var events = ['wheel', 'touchstart', 'keydown'];
    function onUser(ev) {
      if (ev && ev.type === 'keydown' && !/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| )$/.test(ev.key || '')) return;
      userMoved = true;
    }
    function cleanup() {
      events.forEach(function (name) { try { root.removeEventListener(name, onUser, true); } catch (e) {} });
    }
    events.forEach(function (name) { try { root.addEventListener(name, onUser, { capture: true, passive: true }); } catch (e) {} });

    function target() {
      var grid = doc.getElementById('myteam-browse-grid');
      if (!grid) return null;
      var first = grid.querySelector('.browse-type-group') || grid.firstElementChild;
      if (first) return first;
      var empty = doc.getElementById('myteam-browse-empty');
      return empty && !empty.classList.contains('hidden') ? empty : null;
    }
    function anchor() {
      return doc.getElementById('browse-office-results') || doc.getElementById('myteam-browse-count-label') || target();
    }
    function position() {
      var a = anchor();
      if (!a) return;
      if (glimpseEl && !glimpseEl.hidden) placeGlimpse();
      var bottom = 80;
      var bars = doc.querySelectorAll('header, #pdx-topnav, #pdx-compass-standalone-strip, #pdx-eye, #pdx-compass-glimpse, #browse-toolbar');
      for (var i = 0; i < bars.length; i++) {
        var bar = bars[i];
        if (bar.hidden) continue;
        var cs = root.getComputedStyle(bar);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        if (bar.id !== 'pdx-compass-glimpse' && cs.position !== 'fixed' && cs.position !== 'sticky') continue;
        var br = bar.getBoundingClientRect();
        if (br.width <= 0 || br.height <= 0 || br.top > (root.innerHeight || 800) * 0.4 || br.bottom <= 0) continue;
        // The tracker toolbar is tall; scrolling starts below it, but it should
        // not consume the whole mobile screen.
        if (bar.id === 'browse-toolbar' && (br.bottom > 190 || bar.contains(a))) continue;
        bottom = Math.max(bottom, br.bottom + 12);
      }
      var r = a.getBoundingClientRect();
      programmaticScrollUntil = Date.now() + 1200;
      root.scrollTo({ top: Math.max(0, (root.pageYOffset || 0) + r.top - bottom), behavior: 'instant' });
    }
    function mark() {
      var el = target();
      if (!el) return false;
      if (typeof highlightEl !== 'undefined' && highlightEl && highlightEl !== el) {
        highlightEl.classList.remove('pdx-co-highlight');
      }
      highlightEl = el;
      // Highlight the top of the first filtered group; a whole group can extend
      // thousands of pixels.
      var visible = el.querySelector('.browse-type-header') || el;
      highlightEl = visible;
      visible.classList.add('pdx-co-highlight');
      return true;
    }
    (function attempt() {
      if (seq !== compassTrackerPointSeq || compassActionPath() !== '/tracker') { cleanup(); return; }
      var settings = readSettings();
      if (!settings.screenGuide) { cleanup(); return; }
      if (!ui || !target()) {
        if (tries++ < 40) { setTimeout(attempt, 150); return; }
        cleanup();
        return;
      }
      try { dismissBlockingWelcomeForPageNav(); } catch (e) {}
      try { if (ui.chat && !ui.chat.hidden) collapseCompassPanelForPageNav(); } catch (e) {}
      if (!userMoved) position();
      try { clearHighlight(); } catch (e) {}
      mark();
      // The summary directly above the list already names the active filter.
      var trackerGrid = doc.getElementById('myteam-browse-grid');
      var trackerObserver = null;
      if (trackerGrid && typeof root.MutationObserver === 'function') {
        trackerObserver = new root.MutationObserver(function () {
          if (seq !== compassTrackerPointSeq) { trackerObserver.disconnect(); return; }
          var t = target();
          var h = t && (t.querySelector('.browse-type-header') || t);
          if (h && !h.classList.contains('pdx-co-highlight')) mark();
        });
        trackerObserver.observe(trackerGrid, { childList: true, subtree: false });
      }
      ui.root.setAttribute('data-compass-pointing', 'true');
      function aim() {
        var current = highlightEl;
        if (!current) return;
        try { lookAtElement(current); dockBeside(current); } catch (e) {}
        try { placePill(); } catch (e) {}
      }
      setTimeout(function () { if (seq === compassTrackerPointSeq) aim(); }, prefersReducedMotion() ? 0 : 250);
      // Late roster data can rebuild the list and shift the page. Reapply the
      // highlight and keep the list in view unless the visitor has scrolled.
      [700, 1600, 3000].forEach(function (ms) {
        setTimeout(function () {
          if (seq !== compassTrackerPointSeq || compassActionPath() !== '/tracker') return;
          var t = target();
          if (!t) return;
          if (!highlightEl || !highlightEl.isConnected) {
            mark();
            pillTarget = highlightEl;
          } else {
            highlightEl.classList.add('pdx-co-highlight');
          }
          if (!userMoved) {
            var a = anchor();
            var ar = a && a.getBoundingClientRect();
            var gb = glimpseEl && !glimpseEl.hidden ? glimpseEl.getBoundingClientRect().bottom : 80;
            if (ar && (ar.top < gb || ar.top > (root.innerHeight || 800) * 0.55)) position();
          }
          aim();
        }, ms);
      });
      setTimeout(function () {
        cleanup();
        if (seq === compassTrackerPointSeq) ui.root.removeAttribute('data-compass-pointing');
      }, 3200);
      if (trackerObserver) {
        setTimeout(function () { trackerObserver.disconnect(); }, 12000);
      }
    })();
  }

  function scheduleCompassActionRetries(action, point) {
    var tries = 0;
    (function attempt() {
      if (runCompassInpageAction(action)) {
        if (point && action && action.value && (action.id === 'tracker_office' || action.id === 'tracker_state')) {
          try { pointCompassAtTrackerList(action); } catch (e) {}
        }
        return;
      }
      // The tier tabs render only after the profile's voting data arrives,
      // which can take well over 6 s on a fresh cross-page arrival.
      var maxTries = action && action.id === 'person_wva_tier' ? 100 : 30;
      if (tries++ < maxTries) setTimeout(attempt, 200);
    })();
  }

  // Entry point for stage_directions.action. Returns true if handled.
  function executeCompassInpageAction(rawAction, navRoute) {
    var a = validateCompassInpageAction(rawAction);
    if (!a) return false;
    if (compassActionPath() === a.page || ((a.id === 'person_lens' || a.id === 'person_wva_tier') && compassActionPath().indexOf('/p/') === 0)) {
      scheduleCompassActionRetries(a, true);
      return true;
    }
    var href = compassActionHref(a, navRoute);
    if (!href) return false;
    writeCompassActionHandoff(a);
    scheduleCompassPageNavigation(href, { spoken: !!lastInputWasVoice });
    return true;
  }

  // /tracker?office=state_leg&state=CA sets both tracker filters from the URL,
  // so a shared or navigated link opens the filtered list even without a handoff.
  function compassTrackerFiltersFromUrl() {
    try {
      if (compassActionPath() !== '/tracker') return null;
      var p = new URLSearchParams((root.location && root.location.search) || '');
      var office = p.get('office');
      var state = p.get('state');
      if (office === null && state === null) return null;
      if (office !== null) {
        var urlAction = state ? { id: 'tracker_office', value: office, state: state } : { id: 'tracker_office', value: office };
        var urlStatus = p.get('status');
        if (urlStatus) urlAction.status = urlStatus;
        var a = validateCompassInpageAction(urlAction);
        return a;
      }
      return validateCompassInpageAction({ id: 'tracker_state', value: state });
    } catch (e) { return null; }
  }

  function resumeCompassInpageAction() {
    var fromUrl = compassTrackerFiltersFromUrl();
    if (fromUrl && !takeCompassActionHandoff(true)) {
      scheduleCompassActionRetries(fromUrl, true);
      return;
    }
    var a = takeCompassActionHandoff(true);
    if (!a) return;
    if (compassActionPath() !== a.page && !(a.page === '/p/' && compassActionPath().indexOf('/p/') === 0)) return; // belongs to another page: leave it for that page
    takeCompassActionHandoff(false);
    scheduleCompassActionRetries(a, true);
  }
  /* ══ Compass fix #3: "show, don't tell" page navigation ═══════════════════
     Colt's Dec 21 mobile tests: Compass should drive the real page instead of
     trapping the visitor in a chat panel full of text. When a turn carries
     stage_directions.page_nav (netlify/lib/compass-page-nav.mjs) or navigates to
     a politician profile, /find or a Sunlight page, Compass:
       · dismisses a blocking homepage welcome modal / first-visit popup;
       · collapses the chat panel WITHOUT stopping speech;
       · stores the landing target in sessionStorage so the next page scrolls to
         All Issues by Topic (#pdxsec-stancetree / the matching topic row) or
         focuses + highlights the ZIP box (#pdx-map-search-input) on /find, and
         keeps the chat panel collapsed on arrival;
       · shows a compact "Open Sunlight Governance" chip for concept questions.
     Client fallbacks cover "my reps" and Sunlight questions when the online
     side is resting. */
  var PAGE_NAV_KEY = 'pdx_compass_page_nav';
  var PAGE_NAV_TTL_MS = 60000;
  var pageNavChipPending = null;
  var pageNavArrived = false;
  var pageNavHighlightTimer = null;

  function pageNavPath(p) {
    var x = String(p || '/').toLowerCase().split(/[?#]/)[0].replace(/\.html$/, '').replace(/\/+$/, '') || '/';
    return x === '/index' ? '/' : x;
  }
  function sanitizeCompassPageNav(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var kind = String(raw.kind || '');
    if (['person', 'reps', 'sunlight', 'issue', 'stances'].indexOf(kind) === -1) return null;
    var out = { kind: kind };
    if (raw.scroll === 'stances' || raw.scroll === 'topic' || raw.scroll === 'wva_tier') out.scroll = raw.scroll;
    if (typeof raw.topic === 'string' && /^[a-z0-9_]{1,80}$/.test(raw.topic)) out.topic = raw.topic;
    if (typeof raw.filter === 'string' && /^(aligns|cuts_against|mixed|pattern|onfile|nofile|all)$/.test(raw.filter)) out.filter = raw.filter;
    if (raw.focus === 'zip') out.focus = 'zip';
    if (raw.collapse) out.collapse = true;
    if (raw.chip && typeof raw.chip === 'object' && typeof raw.chip.route === 'string') {
      var href = safeCompassNavHref(raw.chip.route);
      if (href) out.chip = { route: href, label: String(raw.chip.label || 'Open page').replace(/[<>]/g, '').slice(0, 80) };
    }
    return out;
  }
  // Existing navigation actions (entity jumps, client "take me to" intents) get
  // the same landing hints from their route.
  function inferCompassPageNav(route) {
    var safe = route ? safeCompassNavHref(route) : '';
    if (!safe) return null;
    var d = splitCompassRoute(safe);
    var p = pageNavPath(d.path);
    if (/^\/p\/[a-z0-9_]+$/i.test(p)) {
      var tm = /[?&]topic=([a-z0-9_]+)/i.exec(d.query || '');
      var fm = /[?&]filter=(aligns|cuts_against|mixed|pattern|onfile|nofile|all)\b/i.exec(d.query || '');
      var flt = fm ? fm[1].toLowerCase() : null;
      if (tm) return { kind: 'person', scroll: 'topic', topic: tm[1].toLowerCase(), collapse: true };
      if (d.hash === '#stances' || flt) {
        var res = { kind: 'person', scroll: 'stances', collapse: true };
        if (flt) res.filter = flt;
        return res;
      }
      return { kind: 'person', collapse: true };
    }
    if (p === '/find') return { kind: 'reps', focus: 'zip', collapse: true };
    if (/^\/sunlight(\b|[-\/])/i.test(p)) return { kind: 'sunlight', collapse: true };
    return null;
  }
  function writeCompassPageNavHandoff(pn, href) {
    try {
      var st = ss();
      if (!st || !pn) return;
      var target = href ? pageNavPath(splitCompassRoute(href).path) : pageNavPath(root.location && root.location.pathname);
      st.setItem(PAGE_NAV_KEY, JSON.stringify({ pn: pn, path: target, at: Date.now() }));
      st.setItem(PAGE_NAV_KEY + '_collapsed', '1');
    } catch (e) {}
  }
  function readCompassPageNavHandoff(consume) {
    try {
      var st = ss();
      if (!st) return null;
      var raw = st.getItem(PAGE_NAV_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.pn || Date.now() - Number(o.at || 0) > PAGE_NAV_TTL_MS) { st.removeItem(PAGE_NAV_KEY); return null; }
      if (consume) st.removeItem(PAGE_NAV_KEY);
      return o;
    } catch (e) { return null; }
  }
  function compassPageNavWantsCollapsed() {
    try { return !!(ss() && ss().getItem(PAGE_NAV_KEY + '_collapsed') === '1'); } catch (e) { return false; }
  }

  // Close the homepage welcome modal / first-visit popup that can block the page.
  function dismissBlockingWelcomeForPageNav() {
    try { if (heroActive || heroEl) dockHero(true); } catch (e) {}
    try {
      var coach = doc.getElementById('pdx-first-visit-coach');
      if (coach && isShown(coach)) {
        var skip = coach.querySelector('[data-pdxfc-act="skip"]');
        if (skip) { try { skip.click(); } catch (e) {} }
        if (isShown(coach)) { coach.hidden = true; try { coach.style.display = 'none'; } catch (e) {} }
        try { doc.dispatchEvent(new CustomEvent('pdx:coach-dismissed')); } catch (e) {}
      }
    } catch (e) {}
    try {
      var ov = doc.getElementById('pdx-welcome-overlay');
      if (ov && isShown(ov)) {
        if (typeof root.pdxCloseWelcome === 'function') { try { root.pdxCloseWelcome(); } catch (e) {} }
        if (isShown(ov)) { ov.style.display = 'none'; ov.hidden = true; }
      }
    } catch (e) {}
  }

  // Collapse the chat panel to the orb. Unlike sitBack(), never stops speech,
  // the mic loop or clips, so a spoken confirmation finishes.
  function collapseCompassPanelForPageNav() {
    if (!ui) return;
    try {
      if (heroActive || heroEl) dockHero(true);
      if (ui.welcome) ui.welcome.hidden = true;
      if (ui.chat) ui.chat.hidden = true;
      ui.root.setAttribute('data-mode', 'idle');
      if (ui.orb) ui.orb.setAttribute('aria-expanded', 'false');
      markChatSessionOpen(false);
      if (typeof syncDrawerToViewport === 'function') syncDrawerToViewport();
      if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
    } catch (e) {}
  }

  function highlightPageNavTarget(el) {
    try {
      var prevShadow = el.style.boxShadow, prevTrans = el.style.transition;
      el.style.transition = 'box-shadow .3s ease';
      el.style.boxShadow = '0 0 0 4px rgba(245,200,66,.85)';
      el.setAttribute('data-pdx-compass-page-nav-highlight', '1');
      if (pageNavHighlightTimer) clearTimeout(pageNavHighlightTimer);
      pageNavHighlightTimer = setTimeout(function () {
        try { el.style.boxShadow = prevShadow; el.removeAttribute('data-pdx-compass-page-nav-highlight'); setTimeout(function () { el.style.transition = prevTrans; }, 350); } catch (e) {}
      }, 3200);
    } catch (e) {}
  }
  function pageNavScrollTo(el) {
    programmaticScrollUntil = Date.now() + 1200;
    try { el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) {} }
  }
  // Item 7: after opening All Issues by Topic, make sure the start of the
  // list (the first topic / issue row) is on screen, not below the fold.
  function pageNavRevealListStart(sec) {
    try {
      var list = sec.querySelector('.pdxtree-topics-lead, .pdxtree-body .pdxtree-fam, .pdxtree-body > *');
      if (!list) return;
      var lr = list.getBoundingClientRect();
      var vh = root.innerHeight || 800;
      // The list start only peeking in at the bottom edge is not "visible":
      // bring it up to about a third of the way down the screen.
      if (lr.top >= 0 && lr.top < vh * 0.45) return;
      var sc = list.parentElement;
      while (sc && sc !== doc.body && sc !== doc.documentElement) {
        var cs = root.getComputedStyle(sc);
        if (/(auto|scroll)/.test(cs.overflowY) && sc.scrollHeight > sc.clientHeight + 4) break;
        sc = sc.parentElement;
      }
      var delta = lr.top - Math.round(vh * 0.32);
      programmaticScrollUntil = Date.now() + 1200;
      if (sc && sc !== doc.body && sc !== doc.documentElement) sc.scrollTop += delta;
      else root.scrollBy(0, delta);
    } catch (e) {}
  }
  // Item 7: late profile data restores collapsed drawers and can move the
  // profile away from All Issues by Topic after the initial landing. Keep that
  // section at the top of the view until the profile has finished loading.
  var pageNavListKeepStop = null;
  function pageNavKeepListStart(sec) {
    if (pageNavListKeepStop) pageNavListKeepStop();
    var started = Date.now();
    var path = root.location.pathname;
    var hash = root.location.hash;
    var timer = null;
    var expected = null;
    function stop() {
      if (timer) clearInterval(timer);
      timer = null;
      ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(function (n) {
        try { root.removeEventListener(n, userTookOver, true); } catch (e) {}
      });
      if (pageNavListKeepStop === stop) pageNavListKeepStop = null;
    }
    function userTookOver(ev) {
      if (ev && ev.isTrusted === false) return;
      stop();
    }
    function check() {
      if (Date.now() - started > 20000 || root.location.pathname !== path) { stop(); return; }
      if (root.location.hash !== hash) {
        var h = root.location.hash;
        if (h !== '#stances' && h !== '#jump-pdxsec-stancetree') { stop(); return; }
        hash = h;
      }
      if (root._pdxCompassTierLandingUntil && Date.now() < root._pdxCompassTierLandingUntil) { stop(); return; }
      if (Date.now() - started < 1500) return;
      var tree = doc.querySelector('.pdxtree-sec');
      var target = tree && tree.getBoundingClientRect().height > 0 ? tree : null;
      if (!target) return;
      var sc = target.closest('#modal-body') || doc.getElementById('modal-body');
      if (!sc) return;
      var navH = 0;
      try { navH = typeof root._pdxNavStickyH === 'function' ? Number(root._pdxNavStickyH()) || 0 : 0; } catch (e) {}
      var base = sc.getBoundingClientRect().top + navH;
      var top = target.getBoundingClientRect().top;
      if (top >= base - 16 && top <= base + 140) {
        expected = top;
        return;
      }
      var desired = expected != null ? expected : base + 12;
      programmaticScrollUntil = Date.now() + 1200;
      sc.scrollTop = Math.max(0, sc.scrollTop + top - desired);
    }
    ['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(function (n) {
      try { root.addEventListener(n, userTookOver, true); } catch (e) {}
    });
    timer = setInterval(check, 250);
    pageNavListKeepStop = stop;
  }

  function firstVisibleById(ids) {
    for (var i = 0; i < ids.length; i++) {
      var el = doc.getElementById(ids[i]);
      if (el) return el;
    }
    return null;
  }
  // Land on the stored target, retrying while the page's sections mount.
  function landCompassPageNav(pn) {
    var tries = 0;
    (function attempt() {
      var done = false;
      try {
        if (pn.kind === 'reps' || pn.focus === 'zip') {
          var inp = doc.getElementById('pdx-map-search-input');
          if (inp) {
            try { inp.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); } catch (e) {}
            try { inp.focus({ preventScroll: true }); } catch (e) { try { inp.focus(); } catch (e2) {} }
            highlightPageNavTarget(inp.closest && inp.closest('.pdx-map-search, form, label') && inp.closest('.pdx-map-search') ? inp.closest('.pdx-map-search') : inp);
            done = true;
          }
        } else if (pn.kind === 'person' && (pn.scroll === 'stances' || pn.scroll === 'topic')) {
          if (pn.scroll === 'topic' && pn.topic) {
            var row = null;
            try {
              var rows = doc.querySelectorAll('[data-pdxtree-issue="' + pn.topic + '"]');
              for (var i = 0; i < rows.length && !row; i++) if (!rows[i].closest('[data-pdxtree-flat]')) row = rows[i];
              if (!row && rows.length) row = rows[0];
            } catch (e) {}
            if (typeof root._pdxJumpToTopicFromUrl === 'function' && tries === 0) { try { root._pdxJumpToTopicFromUrl(); } catch (e) {} }
            if (row && row.getBoundingClientRect().height > 0) { done = true; }
            else if (tries >= 20) {
              var sec0 = firstVisibleById(['pdxsec-stancetree', 'pdxsec-stances', 'pdxsec-stated']);
              if (sec0) { pageNavScrollTo(sec0); done = true; }
            }
          } else {
            var sec = firstVisibleById(['pdxsec-stancetree', 'pdxsec-stances', 'pdxsec-stated']);
            if (sec) {
              if (pn.filter) {
                var fbtn = doc.querySelector('button[data-pdxtree-filter="' + pn.filter + '"]');
                if (fbtn) {
                  if (fbtn.getAttribute('aria-pressed') !== 'true') {
                    try { fbtn.click(); } catch (e) {}
                  }
                  pageNavScrollTo(sec);
                  setTimeout(function () { pageNavRevealListStart(sec); }, 700);
                  highlightPageNavTarget(fbtn);
                  done = true;
                } else if (tries >= 20) {
                  pageNavScrollTo(sec);
                  setTimeout(function () { pageNavRevealListStart(sec); }, 700);
                  done = true;
                }
              } else {
                pageNavScrollTo(sec);
                  setTimeout(function () { pageNavRevealListStart(sec); }, 700);
                  pageNavKeepListStart(sec);
                done = true;
              }
            }
          }
        } else {
          done = true;
        }
      } catch (e) { done = true; }
      if (!done && tries++ < 40) setTimeout(attempt, 250);
    })();
  }

  function renderCompassPageNavChip(chip) {
    if (!ui || !ui.log || !chip || !chip.route) return;
    var href = safeCompassNavHref(chip.route);
    if (!href) return;
    var row = doc.createElement('div');
    row.className = 'pdx-co-nav-cue pdx-co-page-nav-chip';
    var a = doc.createElement('a');
    a.className = 'pdx-co-btn pdx-co-btn-gold pdx-co-btn-sm';
    a.href = href;
    a.textContent = (chip.label || 'Open page') + ' \u2192';
    a.addEventListener('click', function (ev) {
      try { if (ev && (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.button)) return; } catch (e) {}
      if (ev && ev.preventDefault) ev.preventDefault();
      var pn = inferCompassPageNav(href) || { kind: 'sunlight', collapse: true };
      dismissBlockingWelcomeForPageNav();
      collapseCompassPanelForPageNav();
      writeCompassPageNavHandoff(pn, href);
      if (compassNavIsCurrent(href)) { resumeCompassPageNav(); return; }
      lastSpokenReply = arrivalLineFor(href, chip.label || '');
      scheduleCompassPageNavigation(href, { spoken: !!lastInputWasVoice });
    });
    row.appendChild(a);
    ui.log.appendChild(row);
    scrollLogToBottom();
  }

  // Called from executeStageDirections for every turn's stage directions.
  function applyCompassPageNavDirections(dirs) {
    try {
      var pn = sanitizeCompassPageNav(dirs.page_nav);
      if (!pn) {
        var nav = dirs.navigate || dirs.open_tab;
        var route = nav ? (typeof nav === 'string' ? nav : (nav.route || nav.tab || '')) : '';
        if (route && String(route).charAt(0) === '/') pn = inferCompassPageNav(route);
      }
      if (!pn) {
        // Routes such as /me are real navigations but have no page-nav hint.
        // Still close the full overlay so it does not cover the destination.
        var navAny = dirs.navigate || dirs.open_tab;
        var routeAny = navAny ? (typeof navAny === 'string' ? navAny : (navAny.route || navAny.tab || '')) : '';
        if (routeAny && String(routeAny).charAt(0) === '/' && String(routeAny).indexOf('//') !== 0) {
          dismissBlockingWelcomeForPageNav();
          collapseCompassPanelForPageNav();
          try { if (ss()) ss().setItem(PAGE_NAV_KEY + '_collapsed', '1'); } catch (e) {}
        }
        return;
      }
      if (pn.chip) { pageNavChipPending = pn.chip; return; }
      var nav2 = dirs.navigate || dirs.open_tab;
      var route2 = nav2 ? (typeof nav2 === 'string' ? nav2 : (nav2.route || nav2.tab || '')) : '';
      var href = route2 ? safeCompassNavHref(route2) : '';
      dismissBlockingWelcomeForPageNav();
      if (pn.collapse !== false) collapseCompassPanelForPageNav();
      writeCompassPageNavHandoff(pn, href);
      // Already on the target page: land now instead of waiting for a load.
      if (!href || compassNavIsCurrent(href) || pageNavPath(splitCompassRoute(href).path) === pageNavPath(root.location && root.location.pathname)) {
        setTimeout(resumeCompassPageNav, 300);
      }
    } catch (e) {}
  }

  // After handleResult appended the reply: place any pending chip under it and
  // keep the panel collapsed for navigation turns (handleResult may re-render).
  function finishCompassPageNavTurn(res) {
    try {
      var sd = res && res.stage_directions;
      if (pageNavChipPending) {
        var chip = pageNavChipPending;
        pageNavChipPending = null;
        renderCompassPageNavChip(chip);
      }
      var pn = sd ? (sanitizeCompassPageNav(sd.page_nav) || null) : null;
      if (pn && pn.collapse && ui && ui.chat && !ui.chat.hidden) collapseCompassPanelForPageNav();
    } catch (e) {}
  }

  // Arrival on the target page (or same-page landing).
  function resumeCompassPageNav() {
    if ((ui && ui.root && ui.root.getAttribute('data-compass-guided') === 'active') || readGuidedAnswerHandoff(false)) return;
    var o = readCompassPageNavHandoff(false);
    if (!o) return;
    if (pageNavPath(o.path) !== pageNavPath(root.location && root.location.pathname)) return; // belongs to another page
    readCompassPageNavHandoff(true);
    pageNavArrived = true;
    dismissBlockingWelcomeForPageNav();
    collapseCompassPanelForPageNav();
    landCompassPageNav(o.pn || {});
    if (!(o.pn && (o.pn.scroll === 'stances' || o.pn.scroll === 'topic' || o.pn.scroll === 'wva_tier'))) scrollGeneralProfileToTop();
    // Late welcome popups / chat restores: keep the page clear for a few seconds.
    [600, 1500, 3000].forEach(function (ms) {
      setTimeout(function () {
        dismissBlockingWelcomeForPageNav();
        if (ui && ui.chat && !ui.chat.hidden && compassPageNavWantsCollapsed()) collapseCompassPanelForPageNav();
      }, ms);
    });
    setTimeout(function () { pageNavArrived = false; try { ss() && ss().removeItem(PAGE_NAV_KEY + '_collapsed'); } catch (e) {} }, 8000);
  }

  /* Client fallbacks (offline / resting AI) for "my reps" and Sunlight. */
  function pageNavNorm(text) {
    return String(text || '').replace(/[\u2019\u2018`]/g, "'").toLowerCase().replace(/\s+/g, ' ').trim();
  }
  var PAGE_NAV_MY_REPS_RE = /\b(my|our) (reps?|representatives?|senators?|congress(man|woman|member|people)|house member|legislators?|lawmakers?|elected officials?|delegation)\b|\bwho (represents|is representing) (me|us)\b|\bwho are (my|our)\b|\bwho('s| is| are) (my|our)\b|\bmy (ballot|districts?)\b|\b(ballot (and|&) location)\b/;
  function detectClientPageNavFallback(text) {
    var t = pageNavNorm(text);
    if (!t || t.length > 300) return null;
    if (/\b\d{5}\b/.test(t) || /\b(compare|comparison|side by side)\b/.test(t)) return null;
    if (/\bwhere (can|do|could|would|should) (i|we) (find|see|look)\b|\bshow me where\b/.test(t)) return null;
    if (/\bhow (do|does|can) (i|we)\b.*\bset (my|our) stances?\b/.test(t)) return null;
    if (PAGE_NAV_MY_REPS_RE.test(t)) {
      return { reply: "Opening Ballot & Location. Enter your ZIP or address in the lookup box and I'll show you your reps and their votes.",
        stage_directions: { navigate: { route: '/find', label: 'Ballot & Location' }, page_nav: { kind: 'reps', focus: 'zip', collapse: true } } };
    }
    if (/\bsunlight\b/.test(t)) {
      if (/\b(fix|fixes|solve|solutions?|how does it help|help fix)\b/.test(t) && !/\b(take me|go to|bring me|open|navigate|head to|jump to|send me|show me|pull up|visit)\b/.test(t)) return null;
      var route = '/sunlight', label = 'Sunlight Governance';
      if (/\b(pharma\w*|drug (prices?|pricing)|prescription)\b/.test(t)) { route = '/sunlight-pharma'; label = 'Sunlight Pharma & Drug Pricing'; }
      else if (/\b(health ?care|hospitals?)\b/.test(t)) { route = '/sunlight-healthcare'; label = 'Sunlight Healthcare'; }
      else if (/\b(banking|banks?)\b/.test(t)) { route = '/sunlight-banking'; label = 'Sunlight Banking'; }
      else if (/\bconcrete\b/.test(t)) { route = '/sunlight-concrete'; label = 'Sunlight Concrete'; }
      else if (/\b(rocky mountain power|rate case)\b/.test(t)) { route = '/sunlight/rocky-mountain-power'; label = 'Rocky Mountain Power Rate Case'; }
      if (/\b(take me|go to|bring me|open|navigate|head to|jump to|send me|show me|pull up|visit)\b/.test(t) && !/\bhow (do|does|can)\b/.test(t)) {
        return { reply: 'Opening ' + label + '.', stage_directions: { navigate: { route: route, label: label }, page_nav: { kind: 'sunlight', collapse: true } } };
      }
      var reply = route === '/sunlight'
        ? "Sunlight Governance is PolitiDex's open ledger for systems people can't opt out of, putting costs, profits, contracts and decisions in one public place. Tap below to see it on the page."
        : label + " is one of PolitiDex's open Sunlight Governance ledgers. Tap below to see it on the page.";
      return { reply: reply, stage_directions: { page_nav: { kind: 'sunlight', chip: { route: route, label: 'Open ' + label } } }, sunlight_solution: true };
    }
    return null;
  }
  // Compass fix #6: offline / resting AI fallbacks.
  var CLIENT_ISSUE_ALIASES = [
    [/\b(ban|band|banned|banning|bands)\s+(congressional\s+|congress\s+|member\s+)?stock\s+trad(ing|e)\b|\bstock\s+trad(ing|e)\s+ban\b|\bcongressional\s+stock\s+trad(ing|e)\b|\binsider\s+trad(ing|e)\b|\bstock\s+trading\b/, 'stock_trading_ban']
  ];
  function detectClientIssueFileNav(text) {
    var t = pageNavNorm(text);
    if (!t || t.length > 240) return null;
    if (/\b(compare|versus|vs|side by side|sunlight)\b/.test(t)) return null;
    if (/\bhow (do|can|could|should|would) (i|we|you)\b/.test(t)) return null;
    if (/\b(where|what) (does|do|did)\b.*\b(stand|think|believe)\b/.test(t)) return null;
    if (/\b(trump|biden|sanders|lee|curtis|cruz|paul|newsom|desantis|schumer|thune|jeffries)\b/.test(t)) return null;
    for (var i = 0; i < CLIENT_ISSUE_ALIASES.length; i++) {
      if (CLIENT_ISSUE_ALIASES[i][0].test(t)) {
        var key = CLIENT_ISSUE_ALIASES[i][1];
        return { reply: 'Opening the Ban Congressional Stock Trading issue page, where you can see the bills and votes on this topic.',
          stage_directions: { navigate: { route: '/i/' + key, label: 'Ban Congressional Stock Trading · Issue File' }, page_nav: { kind: 'issue', topic: key, collapse: true } } };
      }
    }
    return null;
  }
  function detectClientStancesHowToNav(text) {
    var reply = buildSetStancesHowToReply(text);
    if (!reply) return null;
    return { reply: reply, stage_directions: { navigate: { route: '/my-stances', label: 'Your Stances' }, page_nav: { kind: 'stances', collapse: true } } };
  }
  var detectClientPageNavFallbackBase = detectClientPageNavFallback;
  detectClientPageNavFallback = function (text) {
    return detectClientPageNavFallbackBase(text) || detectClientStancesHowToNav(text) || detectClientIssueFileNav(text);
  };

  function resultHasNavigation(res) {
    var sd = res && res.stage_directions;
    if (!sd || typeof sd !== 'object') return false;
    return !!(sd.navigate || sd.open_tab || (sd.page_nav && sd.page_nav.chip));
  }
  // ── Compass stance drafts land on Your Stances (Colt, Jan 1 2027 test) ────
  // Compass twice said "I've put a draft on screen for you to check" while no
  // draft was anywhere on screen. A draft now really opens the Stance page
  // (/my-stances), where the stance studio shows it for confirmation, for
  // guests and signed-in visitors alike. A reply may only claim a draft is on
  // screen when that handoff is actually happening.
  var COMPASS_DRAFT_KEY = 'pdx_compass_stance_draft_v1';
  var DRAFT_CLAIM_RE = /\b(draft|confirm(ation)? card)\b/i;
  var DRAFT_SCREEN_RE = /\b(on (the |your )?screen|on screen|below|above|here for you|for you to (check|review|confirm))\b/i;

  function compassSignedIn() {
    try {
      var A = root.PDXAuth;
      if (A && A.known) return A.state === 'in' && !!A.user && !A.user.isAnonymous;
      var a = root.firebase && root.firebase.auth ? root.firebase.auth() : null;
      var u = a && a.currentUser;
      return !!(u && !u.isAnonymous);
    } catch (e) { return false; }
  }
  // After a guest leaves the Stance page to create an account (?join=1 on the
  // homepage), bring them back to the draft once they are signed in. Session
  // only: the draft and this marker live in sessionStorage, never by IP.
  function returnToDraftAfterSignup() {
    try {
      var st = root.sessionStorage;
      if (!st) return;
      var raw = st.getItem('pdx_compass_draft_signup_v1');
      if (!raw || !compassSignedIn()) return;
      var m = JSON.parse(raw);
      if (!m || !m.topic_key || Date.now() - (m.at || 0) > 60 * 60 * 1000) { st.removeItem('pdx_compass_draft_signup_v1'); return; }
      if (!st.getItem(COMPASS_DRAFT_KEY)) { st.removeItem('pdx_compass_draft_signup_v1'); return; }
      st.removeItem('pdx_compass_draft_signup_v1');
      var href = '/my-stances?issue=' + encodeURIComponent(m.topic_key) + '&draft=compass';
      if (/^\/my-stances\/?$/.test(currentPath())) return;
      root.location.assign(href);
    } catch (e) {}
  }
  try {
    root.addEventListener('pdx-auth-changed', returnToDraftAfterSignup);
    // Signing in on the homepage can happen in a sheet without a reload, so
    // check for a little while, only while a signup marker is waiting.
    var draftReturnTries = 0;
    var draftReturnTimer = setInterval(function () {
      draftReturnTries++;
      var waiting = false;
      try { waiting = !!root.sessionStorage.getItem('pdx_compass_draft_signup_v1'); } catch (e) {}
      if (waiting) returnToDraftAfterSignup();
      if (draftReturnTries > 240) clearInterval(draftReturnTimer);
    }, 1000);
  } catch (eRet) {}

  function compassDraftFromResult(res) {
    if (!res || typeof res !== 'object') return null;
    var ps = res.proposed_stance;
    if ((!ps || typeof ps !== 'object') && Array.isArray(res.actions)) {
      for (var i = 0; i < res.actions.length; i++) {
        var a = res.actions[i];
        if (a && a.type === 'open_confirm_card' && a.topic_key) { ps = a; break; }
      }
    }
    if (!ps || typeof ps !== 'object') return null;
    var key = String(ps.topic_key || '').trim();
    if (!/^[a-z0-9_]{1,80}$/.test(key)) return null;
    var dir = String(ps.direction || 'unclear').trim().toLowerCase();
    if (['support', 'oppose', 'mixed', 'unclear'].indexOf(dir) === -1) dir = 'unclear';
    return { topic_key: key, direction: dir, exact_user_words: String(ps.exact_user_words || '').slice(0, 600), at: Date.now() };
  }

  function storeCompassDraft(draft) {
    try {
      if (!root.sessionStorage) return false;
      root.sessionStorage.setItem(COMPASS_DRAFT_KEY, JSON.stringify(draft));
      return root.sessionStorage.getItem(COMPASS_DRAFT_KEY) !== null;
    } catch (e) { return false; }
  }

  function rewriteLastCompassReply(from, to) {
    try {
      if (!ui || !ui.log || from === to) return;
      var msgs = ui.log.querySelectorAll('.pdx-co-msg-compass');
      var last = msgs[msgs.length - 1];
      if (last && last.textContent === from) { last.textContent = ''; appendLinkedText(last, to); }
    } catch (e) {}
  }

  // Returns the reply text that should be spoken (possibly rewritten).
  function handleCompassStanceDraft(res) {
    if (!res || typeof res !== 'object') return null;
    var reply = typeof res.reply === 'string' ? res.reply : '';
    var draft = compassDraftFromResult(res);
    var claims = DRAFT_CLAIM_RE.test(reply) && DRAFT_SCREEN_RE.test(reply);
    if (!draft) {
      if (!claims) return null;
      var honest = reply
        .replace(/[^.!?]*\b(draft|confirm(ation)? card)\b[^.!?]*\b(on (the |your )?screen|on screen|below|above|here for you|for you to (check|review|confirm))[^.!?]*[.!?]*\s*/gi, '')
        .replace(/\s+/g, ' ').trim();
      if (!honest) honest = "I don't have a draft ready to show yet. Tell me a little more about where you stand and I'll draft it for you to confirm.";
      rewriteLastCompassReply(reply, honest);
      res.reply = honest;
      return honest;
    }
    var stored = storeCompassDraft(draft);
    var href = '/my-stances?issue=' + encodeURIComponent(draft.topic_key) + '&draft=compass';
    var onStancePage = /^\/my-stances\/?$/.test(currentPath());
    var label = String(topicLabel(draft.topic_key) || draft.topic_key.replace(/_/g, ' ')).replace(/^[^\p{L}\p{N}]+/u, '').trim();
    var guest = !compassSignedIn();
    var pitch = guest ? " Sounds like you've got a stance on " + label + ". Create a free account and I'll save it to your profile so politicians get matched to your views." : '';
    var lead;
    if (!stored) {
      lead = "I drafted a stance on " + label + ", but couldn't open it for you to confirm. Open Your Stances to set it yourself.";
    } else if (onStancePage) {
      lead = "I've put a draft stance on " + label + " on this page for you to check. Nothing is saved unless you confirm it." + pitch;
    } else {
      lead = "I've drafted a stance on " + label + " from what you said. I'm taking you to Your Stances, where the draft is filled in for you to confirm. Nothing is saved unless you confirm it." + pitch;
    }
    var rest = reply
      .replace(/[^.!?]*\b(draft|confirm(ation)? card)\b[^.!?]*[.!?]*\s*/gi, '')
      .replace(/\s+/g, ' ').trim();
    var next = (lead + (rest ? ' ' + rest : '')).trim();
    rewriteLastCompassReply(reply, next);
    res.reply = next;
    if (stored) {
      if (onStancePage) {
        try { root.location.assign(href); } catch (e) {}
      } else {
        try { collapseCompassPanelForPageNav(); } catch (e2) {}
        scheduleCompassPageNavigation(href, { spoken: !!lastInputWasVoice });
      }
    }
    return next;
  }

  function stripFalseOpenedClaimInLog(res) {
    try {
      if (!res || typeof res.reply !== 'string' || resultHasNavigation(res)) return;
      if (!/\b(opened|opening)\b/i.test(res.reply) || !/\b(topic|issue|page)\b/i.test(res.reply)) return;
      if (!/\b(i(?:'ve| have)?(?: just)? opened|i(?:'m| am) opening|opening)\b/i.test(res.reply)) return;
      var fixed = res.reply
        .replace(/\bI've opened\b/gi, 'Here is')
        .replace(/\bI have opened\b/gi, 'Here is')
        .replace(/\bI opened\b/gi, 'Here is')
        .replace(/\bI'm opening\b/gi, 'Here is')
        .replace(/\bI am opening\b/gi, 'Here is')
        .replace(/\bOpening\b/g, 'Here is')
        .replace(/\bopening\b/g, 'here is');
      if (fixed === res.reply || !ui || !ui.log) return;
      var msgs = ui.log.querySelectorAll('.pdx-co-msg-compass');
      var last = msgs[msgs.length - 1];
      if (last && last.textContent === res.reply) { last.textContent = ''; appendLinkedText(last, fixed); }
      if (getTopStripLine() === res.reply || stripCompassMarkdownLinks(res.reply).replace(/\s+/g, ' ').trim().indexOf(getTopStripLine().slice(0, 40)) === 0) setTopStripLine(fixed);
    } catch (e) {}
  }

  function runClientPageNavFallback(fb, spoken) {
    var keepCompact = !!(spoken && inPlaceVoice && ui && ui.chat.hidden);
    appendMessage('compass', fb.reply);
    noteCompassClientReply(fb.reply);
    if (keepCompact) setGlimpse('Compass: ' + fb.reply, 'reply');
    executeStageDirections(fb.stage_directions);
    finishCompassPageNavTurn(fb);
    speak(fb.reply, spoken ? afterSpokenReply : null);
    if (!spoken) setState('idle');
  }


  /* ══ Guided Answer Navigation + Synced Pointing ═════════════════════════════
     Reuses collapseCompassPanelForPageNav, dismissBlockingWelcomeForPageNav,
     scheduleCompassPageNavigation, handsFreeResolveElement, handsFreeOpenAncestors,
     pointEmblemAt, dockBeside, aimNeedleAt, highlightTarget, setTopStripLine
     and setGlimpse so Compass navigates to the right PolitiDex page and points
     at the proof in sync with the answer (both voice and silent text mode). */
  var GUIDED_ANSWER_KEY = 'pdx_compass_guided_answer_v1';
  var GUIDED_ANSWER_TTL_MS = 90000;
  var pendingGuidedAnswer = null;
  var pendingGuidedAnswerTimer = null;
  var guidedAnswerRunId = 0;
  var guidedAnswerTimers = [];
  var guidedAnswerObserver = null;
  var guidedAnswerResizeHandler = null;
  var guidedAnswerActiveEl = null;
  var guidedAnswerReplyText = '';
  var guidedAnswerActiveStep = null;
  var guidedPointSeq = 0;
  var stopGuidedPointTracking = null;
  var guidedAnswerUserScrollBound = false;
  var guidedAnswerUserScrolledAt = 0;
  var guidedAnswerSpeakActive = false;

  function clearGuidedAnswerTimers() {
    if (stopGuidedPointTracking) { stopGuidedPointTracking(); stopGuidedPointTracking = null; }
    for (var i = 0; i < guidedAnswerTimers.length; i++) clearTimeout(guidedAnswerTimers[i]);
    guidedAnswerTimers = [];
    if (guidedAnswerObserver) {
      try { guidedAnswerObserver.disconnect(); } catch (e) {}
      guidedAnswerObserver = null;
    }
  }

  function stopGuidedAnswer() {
    guidedAnswerRunId++;
    clearGuidedAnswerTimers();
    guidedAnswerActiveEl = null;
    if (guidedAnswerResizeHandler) {
      try { root.removeEventListener('scroll', guidedAnswerResizeHandler, true); } catch (e) {}
      try { root.removeEventListener('resize', guidedAnswerResizeHandler); } catch (e) {}
      guidedAnswerResizeHandler = null;
    }
    if (ui && ui.root) ui.root.removeAttribute('data-compass-guided');
  }

  function writeGuidedAnswerHandoff(plan, reply, spoken) {
    try {
      var st = ss();
      if (!st || !plan || !plan.route) return;
      st.setItem(GUIDED_ANSWER_KEY, JSON.stringify({
        plan: plan,
        path: pageNavPath(splitCompassRoute(plan.route).path),
        reply: String(reply || ''),
        spoken: !!spoken,
        at: Date.now()
      }));
    } catch (e) {}
  }

  function readGuidedAnswerHandoff(consume) {
    try {
      var st = ss();
      if (!st) return null;
      var raw = st.getItem(GUIDED_ANSWER_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.plan || !o.at || (Date.now() - o.at > GUIDED_ANSWER_TTL_MS)) {
        st.removeItem(GUIDED_ANSWER_KEY);
        return null;
      }
      if (consume) st.removeItem(GUIDED_ANSWER_KEY);
      return o;
    } catch (e) { return null; }
  }

  function guidedResolveVisible(el) {
    if (!el) return null;
    if (visible(el)) return el;
    try {
      var next = el.nextElementSibling;
      if (next && visible(next)) return next;
      var par = el.parentNode;
      if (par && par.nodeType === 1 && visible(par)) return par;
    } catch (e) {}
    return null;
  }

  // Bill votes: prefer a substantive roll-call card (final passage first), then
  // the vote or status timeline. Never link-only records such as "Official text".
  function guidedResolveBillVotes(selectors) {
    var rolls = [];
    var alternatives = [];
    for (var i = 0; i < selectors.length; i++) {
      var nodes = [];
      try { nodes = Array.prototype.slice.call(doc.querySelectorAll(selectors[i])); } catch (e) { continue; }
      nodes.forEach(function (n) {
        if (!visible(n)) return;
        var tag = String(n.tagName || '').toUpperCase();
        if (tag === 'A' || tag === 'BUTTON' || (n.closest && n.closest('.pdx-bill-src'))) return;
        if (n.matches('.pdx-bill-rolls-r, [data-pdx-bill-roll]')) rolls.push(n);
        else alternatives.push(n);
      });
      if (rolls.length) break;
    }
    if (rolls.length) {
      var ranked = rolls.map(function (n, idx) {
        var q = n.querySelector('.pdx-bill-rolls-q');
        var text = String((q || n).textContent || '');
        var time = n.querySelector('time');
        var procedural = /procedural/i.test(String(time ? time.textContent : ''));
        var score = 1;
        if (/\b(on\s+)?passage\b|\bpass(ed)?\b.*\bbill\b|\bon\s+the\s+joint\s+resolution\b|\bvotes?\s+on\s+final\b/i.test(text)) score = 4;
        else if (/\bfinal\b|\bconcurr|\boverride\b|\bconfirm/i.test(text)) score = 3;
        if (procedural) score -= 2;
        return { n: n, score: score, idx: idx };
      });
      // Among equally important votes, the latest one shows the latest outcome.
      ranked.sort(function (a, b) { return (b.score - a.score) || (b.idx - a.idx); });
      return ranked[0].n;
    }
    if (alternatives.length) return alternatives[0];
    // A tallied history entry is the next best thing when no roll-call card loaded.
    var pills = doc.querySelectorAll('#pdx-bill-doc [data-pdx-vote-pill]');
    for (var j = pills.length - 1; j >= 0; j--) {
      var row = pills[j].closest('li');
      if (row && visible(row) && selectors.some(function (s) { return /pdx-bill-(rolls-r|hx-main|history)/.test(s); })) return row;
    }
    return null;
  }

  function guidedResolveSelectors(selectors, step) {
    if (step && step.id === 'bill_votes' && Array.isArray(selectors)) return guidedResolveBillVotes(selectors);
    if (Array.isArray(selectors)) {
      for (var i = 0; i < selectors.length; i++) {
        var sel = selectors[i];
        if (!sel) continue;
        try {
          if (sel.charAt(0) === '#' && root._pdxRevealTarget && !doc.getElementById(sel.slice(1))) {
            root._pdxRevealTarget(sel.slice(1));
          }
          var found = doc.querySelector(sel);
          if (found) {
            try { handsFreeOpenAncestors(found); } catch (e) {}
            var vis = guidedResolveVisible(found);
            if (vis) return vis;
          }
        } catch (e) {}
      }
    }
    // A step that names its own selectors waits for them (late sections such as
    // the AIPAC filings block) instead of settling for the broader section.
    if (step && step.topic) {
      try {
        var hf = handsFreeResolveElement({
          section: step.section || '',
          topic: step.topic || '',
          topicPhrase: step.topicPhrase || '',
          label: step.label || ''
        });
        if (hf) {
          try { handsFreeOpenAncestors(hf); } catch (e) {}
          var visHf = guidedResolveVisible(hf);
          if (visHf) return visHf;
        }
      } catch (e) {}
    }
    return null;
  }

  // The Compass emblem itself is the pointer: it glides beside the target.
  function placeGuidedPointerAt(el, label, stepIndex) {
    if (!el || !visible(el)) return false;
    if (emblemDismissed) return false;
    if (emblemOut && emblemPointEl === el) { refreshEmblemPoint(); return true; }
    return pointEmblemAt(el);
  }


  // Profile pages scroll inside #modal-body (the window itself does not move),
  // and late sections keep changing the layout for several seconds. Scroll the
  // element's own scroll container so the target lands in view, then keep it
  // there while the page settles.
  function guidedScrollContainer(el) {
    var n = el && el.parentNode;
    while (n && n.nodeType === 1 && n !== doc.body && n !== doc.documentElement) {
      var oy = '';
      try { oy = root.getComputedStyle(n).overflowY; } catch (e) {}
      if (/(auto|scroll|overlay)/.test(oy) && n.scrollHeight > n.clientHeight + 4) return n;
      n = n.parentNode;
    }
    return null;
  }

  function scrollGuidedTargetIntoView(el) {
    if (!el || !el.getBoundingClientRect) return;
    programmaticScrollUntil = Date.now() + 1200;
    // Instant anchoring avoids competing or interrupted smooth scrolls while
    // late sections are still changing the page layout.
    var behavior = 'instant';
    var box = guidedScrollContainer(el);
    try {
      if (box) {
        var br = box.getBoundingClientRect();
        var er = el.getBoundingClientRect();
        var offset = el.offsetHeight > box.clientHeight * 0.7 ? 72 : Math.max(72, (box.clientHeight - er.height) / 2);
        if (typeof glimpseEl !== 'undefined' && glimpseEl && !glimpseEl.hidden) {
          if (typeof placeGlimpse === 'function') placeGlimpse();
          var captionRect = glimpseEl.getBoundingClientRect();
          if (captionRect.height > 0) offset = Math.max(offset, Math.round(captionRect.bottom - br.top + 12));
        }
        var top = box.scrollTop + (er.top - br.top) - offset;
        box.scrollTo({ top: Math.max(0, top), behavior: behavior });
      } else {
        var r = el.getBoundingClientRect();
        var vh = root.innerHeight || 768;
        var off = r.height > vh * 0.7 ? 80 : Math.max(80, (vh - r.height) / 2);
        root.scrollTo({ top: Math.max(0, (root.pageYOffset || 0) + r.top - off), behavior: behavior });
      }
    } catch (e) {
      try { el.scrollIntoView({ block: 'center' }); } catch (e2) {}
    }
  }

  function guidedTargetInView(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var r = el.getBoundingClientRect();
    var box = guidedScrollContainer(el);
    var top = 0, bottom = root.innerHeight || 768;
    if (box) {
      var br = box.getBoundingClientRect();
      top = Math.max(0, br.top);
      bottom = Math.min(bottom, br.bottom);
    }
    // Partly visible at the bottom edge is not enough: most of the target
    // (or most of the viewport, for a tall target) must be on screen.
    var overlap = Math.min(r.bottom, bottom) - Math.max(r.top, top);
    var need = Math.min(r.height, bottom - top) * 0.75;
    return r.height > 0 && overlap >= need && r.top >= top - 4;
  }

  function pointGuidedElement(el, label, caption, stepIndex) {
    if (!el || !visible(el)) return false;
    // The visitor took over: keep showing the answer without moving the page
    // or launching the emblem again.
    if (emblemDismissed) {
      if (caption && typeof setTopStripLine === 'function') setTopStripLine(caption);
      return false;
    }
    if (stopGuidedPointTracking) { stopGuidedPointTracking(); stopGuidedPointTracking = null; }
    var seq = ++guidedPointSeq;
    var runId = guidedAnswerRunId;
    var step = guidedAnswerActiveStep;
    guidedAnswerActiveEl = el;
    try { handsFreeOpenAncestors(el); } catch (e) {}
    highlightTarget(el, label || describeTarget(el));
    scrollGuidedTargetIntoView(el);
    try { aimNeedleAt(el); } catch (e) {}
    if (guidedTargetInView(el)) placeGuidedPointerAt(el, label, stepIndex);

    // Re-anchor as soon as the DOM or layout changes, for as long as late
    // sections keep loading. Only one pointing step tracks the page at a time.
    var settleUntil = Date.now() + 30000;
    var stopped = false;
    var frame = 0;
    var timer = 0;
    var mo = null, ro = null;

    function cleanup() {
      stopped = true;
      if (timer) { clearTimeout(timer); timer = 0; }
      if (frame) {
        try { if (root.cancelAnimationFrame) root.cancelAnimationFrame(frame); else clearTimeout(frame); } catch (e) {}
        frame = 0;
      }
      if (mo) { try { mo.disconnect(); } catch (e) {} mo = null; }
      if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; }
      try {
        root.removeEventListener('scroll', schedule, true);
        root.removeEventListener('resize', schedule);
      } catch (e) {}
    }
    stopGuidedPointTracking = cleanup;

    function live() { return !stopped && !emblemDismissed && seq === guidedPointSeq && runId === guidedAnswerRunId; }

    function schedule() {
      if (!live() || frame) return;
      var run = function () { frame = 0; resync(false); };
      frame = root.requestAnimationFrame ? root.requestAnimationFrame(run) : setTimeout(run, 16);
    }

    var lastPointerTop = null;
    function resync(fromTimer) {
      if (!live()) return;
      var userScrolled = !!(guidedAnswerUserScrolledAt);
      if (!doc.contains(el)) {
        var again = step ? guidedResolveSelectors(step.selectors, step) : null;
        // A disconnected target may be temporarily absent during a re-render.
        // Keep waiting for the real target before using the broader section.
        if (!again && step && Date.now() >= settleUntil - 25000) again = guidedFallbackForStep(step);
        if (again) {
          if (highlightEl === el || highlightEl && !doc.contains(highlightEl)) {
            try { el.classList.remove('pdx-co-highlight'); } catch (e) {}
            highlightEl = again;
            pillTarget = again;
          }
          el = again;
          guidedAnswerActiveEl = el;
          if (!userScrolled) scrollGuidedTargetIntoView(el);
        }
      } else if (step && step.id === 'bill_votes') {
        // Roll-call cards can arrive after the timeline: move to the vote card.
        var better = guidedResolveBillVotes(step.selectors || []);
        if (better && better !== el && !el.matches('.pdx-bill-rolls-r, [data-pdx-bill-roll]') &&
            better.matches('.pdx-bill-rolls-r, [data-pdx-bill-roll]')) {
          el.classList.remove('pdx-co-highlight');
          el = better;
          highlightEl = el;
          pillTarget = el;
          guidedAnswerActiveEl = el;
          if (!userScrolled) scrollGuidedTargetIntoView(el);
        }
      }

      if (doc.contains(el)) {
        if (!userScrolled && !guidedTargetInView(el)) scrollGuidedTargetIntoView(el);
        if (!el.classList.contains('pdx-co-highlight')) el.classList.add('pdx-co-highlight');
        if (guidedTargetInView(el)) {
          var topNow = Math.round(el.getBoundingClientRect().top);
          if (lastPointerTop !== topNow || !emblemOut || emblemPointEl !== el) {
            placeGuidedPointerAt(el, label, stepIndex);
            lastPointerTop = topNow;
            try { aimNeedleAt(el); } catch (e) {}
          } else {
            refreshEmblemPoint();
          }
        } else {
          lastPointerTop = null;
        }
      }

      if (Date.now() >= settleUntil) { cleanup(); return; }
      if (fromTimer) timer = setTimeout(function () { resync(true); }, 250);
    }

    try {
      if (typeof MutationObserver === 'function' && doc.body) {
        mo = new MutationObserver(function (records) {
          // Ignore changes inside Compass itself (pointer movement), which
          // would otherwise keep waking this observer.
          for (var i = 0; i < records.length; i++) {
            var t = records[i].target;
            if (t && t.nodeType === 3) t = t.parentNode;
            if (ui && ui.root && t && ui.root.contains && ui.root.contains(t)) continue;
            schedule();
            break;
          }
        });
        mo.observe(doc.body, { childList: true, subtree: true });
      }
      if (typeof root.ResizeObserver === 'function') {
        ro = new root.ResizeObserver(schedule);
        if (doc.body) ro.observe(doc.body);
        var container = guidedScrollContainer(el);
        if (container) {
          ro.observe(container);
          for (var ci = 0; ci < container.children.length && ci < 30; ci++) ro.observe(container.children[ci]);
        }
      }
      root.addEventListener('scroll', schedule, true);
      root.addEventListener('resize', schedule);
    } catch (e) {}
    timer = setTimeout(function () { resync(true); }, 60);

    var shown = (!guidedAnswerSpeakActive && guidedAnswerReplyText) ? guidedAnswerReplyText : caption;
    if (shown) {
      if (typeof setTopStripLine === 'function') setTopStripLine(caption || shown);
      setGlimpse(shown, 'reply', 0);
    }
    return true;
  }

  function guidedFallbackForStep(step, list) {
    var sels = list || step.fallbackSelectors || [];
    if (step && step.id === 'bill_votes') return guidedResolveBillVotes(sels);
    return guidedResolveSelectors(sels, null);
  }

  function waitForGuidedTarget(step, runId, onFound) {
    var immediate = guidedResolveSelectors(step.selectors, step);
    if (immediate) { onFound(immediate, false); return; }

    var waitMs = (typeof step.waitMs === 'number' && step.waitMs >= 0) ? Math.min(15000, step.waitMs) : 6000;
    var started = Date.now();
    var previewedFallback = false;
    var finished = false;

    function finish(el, isFallback) {
      if (finished || runId !== guidedAnswerRunId) return;
      finished = true;
      if (guidedAnswerObserver) {
        try { guidedAnswerObserver.disconnect(); } catch (e) {}
        guidedAnswerObserver = null;
      }
      onFound(el, isFallback);
    }

    function check() {
      if (finished || runId !== guidedAnswerRunId) return;
      var el = guidedResolveSelectors(step.selectors, step);
      if (el) { finish(el, false); return; }

      var elapsed = Date.now() - started;
      // While waiting on late-loading sections (like FEC money), show the closest real
      // parent section after 1.2s so Compass is never idle or pointing at nothing.
      if (!previewedFallback && elapsed >= 1200 && step.fallbackSelectors && step.fallbackSelectors.length) {
        var pre = guidedFallbackForStep(step);
        if (pre) {
          previewedFallback = true;
          guidedAnswerActiveStep = step;
          pointGuidedElement(pre, step.label, 'Loading ' + (step.label || 'section') + '…', 0);
        }
      }
      if (elapsed >= waitMs) {
        var fb = guidedFallbackForStep(step, step.fallbackSelectors || ['#modal-body', 'main']);
        finish(fb || null, true);
        return;
      }
      guidedAnswerTimers.push(setTimeout(check, 220));
    }

    try {
      if (typeof MutationObserver === 'function' && doc.body) {
        guidedAnswerObserver = new MutationObserver(function () {
          if (finished || runId !== guidedAnswerRunId) return;
          var el = guidedResolveSelectors(step.selectors, step);
          if (el) finish(el, false);
        });
        guidedAnswerObserver.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'hidden', 'class', 'open'] });
      }
    } catch (e) {}

    guidedAnswerTimers.push(setTimeout(check, 180));
  }

  function runGuidedAnswerPlan(plan, reply, spoken) {
    if (!plan || !Array.isArray(plan.steps) || !plan.steps.length) return false;
    stopGuidedAnswer();
    var runId = guidedAnswerRunId;
    emblemDismissed = false;
    clearEmblemIdleTimer();
    bindEmblemActivity();
    if (ui && ui.root) ui.root.setAttribute('data-compass-guided', 'active');

    dismissBlockingWelcomeForPageNav();
    collapseCompassPanelForPageNav();

    // Keep pointer & needle locked to the highlighted element on scroll/resize.
    guidedAnswerResizeHandler = function () {
      if (runId !== guidedAnswerRunId || !guidedAnswerActiveEl || emblemDismissed || !emblemOut) return;
      if (visible(guidedAnswerActiveEl)) {
        placeGuidedPointerAt(guidedAnswerActiveEl, '', 0);
        try { aimNeedleAt(guidedAnswerActiveEl); } catch (e) {}
      }
    };
    try { root.addEventListener('scroll', guidedAnswerResizeHandler, true); } catch (e) {}
    guidedAnswerUserScrolledAt = 0;
    if (!guidedAnswerUserScrollBound) {
      guidedAnswerUserScrollBound = true;
      var markUserScroll = function () { if (ui && ui.root && ui.root.getAttribute('data-compass-guided') === 'active') guidedAnswerUserScrolledAt = Date.now(); };
      try { root.addEventListener('wheel', markUserScroll, { passive: true, capture: true }); } catch (e) {}
      try { root.addEventListener('touchmove', markUserScroll, { passive: true, capture: true }); } catch (e) {}
    }
    try { root.addEventListener('resize', guidedAnswerResizeHandler); } catch (e) {}

    var steps = plan.steps;
    var speakActive = Boolean(spoken && !voiceMuted());
    guidedAnswerSpeakActive = speakActive;
    guidedAnswerReplyText = String(reply || '').trim();

    function runStep(idx) {
      if (runId !== guidedAnswerRunId) return;
      if (idx >= steps.length) {
        if (plan.followup) {
          // Text mode: the answer stays in the banner and the follow-up sits on
          // its own line under it, without repeating the question.
          var endText = (!speakActive && guidedAnswerReplyText) ? guidedAnswerReplyText : plan.followup;
          var endFollow = (!speakActive && guidedAnswerReplyText) ? plan.followup : '';
          if (endFollow) {
            var atFollow = endText.indexOf(plan.followup);
            if (atFollow > 0) {
              endText = (endText.slice(0, atFollow) + endText.slice(atFollow + plan.followup.length)).trim();
            } else if (/\?\s*$/.test(endText)) {
              var parts = endText.split(/\n\s*\n/);
              if (parts.length > 1 && /\?\s*$/.test(parts[parts.length - 1])) {
                endFollow = parts.pop().trim();
                endText = parts.join('\n\n').trim();
              } else {
                var qm = /[.!]\s+([^.!?\n]+\?)\s*$/.exec(endText);
                if (qm && qm[1]) {
                  endFollow = qm[1].trim();
                  endText = endText.slice(0, endText.lastIndexOf(qm[1])).trim();
                } else {
                  endFollow = '';
                }
              }
            }
          }
          if (typeof setTopStripLine === 'function') setTopStripLine(plan.followup);
          setGlimpse(endText, 'reply', 0, endFollow);
          if (speakActive) speak(plan.followup, afterSpokenReply);
        } else if (speakActive) {
          afterSpokenReply();
        }
        // Answer finished: float the emblem home after 7s of nothing happening.
        scheduleEmblemIdleReturn();
        if (ui && ui.root) ui.root.setAttribute('data-compass-guided', 'done');
        return;
      }

      var step = steps[idx];
      waitForGuidedTarget(step, runId, function (el, usedFallback) {
        if (runId !== guidedAnswerRunId) return;
        var caption = usedFallback
          ? (step.missingNote || ('That section isn\'t on file here — showing ' + (el ? describeTarget(el) : 'this page') + ' instead.'))
          : (step.caption || step.label);
        var pillLabel = usedFallback ? (el ? describeTarget(el) : step.label) : step.label;

        guidedAnswerActiveStep = step;
        if (el && visible(el)) {
          pointGuidedElement(el, pillLabel, caption, idx);
        } else {
          // Never point at nothing: state plainly in the caption strip.
          if (typeof setTopStripLine === 'function') setTopStripLine(caption);
          setGlimpse(caption, 'reply', 0);
        }

        var nextFn = function () {
          if (runId !== guidedAnswerRunId) return;
          runStep(idx + 1);
        };

        if (speakActive && caption) {
          speak(caption, function () {
            guidedAnswerTimers.push(setTimeout(nextFn, 450));
          });
        } else {
          // Text mode (mic & speech off): pace steps cleanly so each highlight is readable.
          var paceMs = idx === steps.length - 1 ? 3200 : (prefersReducedMotion() ? 2400 : 3000);
          guidedAnswerTimers.push(setTimeout(nextFn, paceMs));
        }
      });
    }

    // If voice is active and the full reply is richer than a single step caption,
    // step 0 starts immediately and narrates each step in sync with the pointer.
    runStep(0);
    return true;
  }

  function executeGuidedAnswer(plan, opts) {
    opts = opts || {};
    if (!plan || !plan.route || !Array.isArray(plan.steps) || !plan.steps.length) return false;
    var href = safeCompassNavHref(plan.route);
    if (!href) return false;
    var samePage = compassNavIsCurrent(href) || pageNavPath(splitCompassRoute(href).path) === pageNavPath(root.location && root.location.pathname);

    dismissBlockingWelcomeForPageNav();
    collapseCompassPanelForPageNav();

    if (samePage) {
      return runGuidedAnswerPlan(plan, opts.reply || '', !!opts.spoken);
    }

    writeGuidedAnswerHandoff(plan, opts.reply || '', !!opts.spoken);
    try { if (ss()) ss().setItem(PAGE_NAV_KEY + '_collapsed', '1'); } catch (e) {}
    if (typeof setTopStripLine === 'function') setTopStripLine('Taking you to ' + (plan.label || plan.route) + '…');
    scheduleCompassPageNavigation(href, { spoken: false });
    return true;
  }

  function resumeGuidedAnswer() {
    var o = readGuidedAnswerHandoff(false);
    if (!o || !o.plan) return false;
    if (pageNavPath(o.path) !== pageNavPath(root.location && root.location.pathname)) return false;
    readGuidedAnswerHandoff(true);
    pageNavArrived = true;
    dismissBlockingWelcomeForPageNav();
    collapseCompassPanelForPageNav();
    [600, 1500, 3000].forEach(function (ms) {
      setTimeout(function () {
        dismissBlockingWelcomeForPageNav();
        if (ui && ui.chat && !ui.chat.hidden && compassPageNavWantsCollapsed()) collapseCompassPanelForPageNav();
      }, ms);
    });
    runGuidedAnswerPlan(o.plan, o.reply || '', !!o.spoken);
    return true;
  }

  function executeStageDirections(dirs) {
    if (!dirs || typeof dirs !== 'object') return false;
    if (dirs.guided_answer && dirs.guided_answer.route && Array.isArray(dirs.guided_answer.steps) && dirs.guided_answer.steps.length) {
      pendingGuidedAnswer = dirs.guided_answer;
      if (pendingGuidedAnswerTimer) clearTimeout(pendingGuidedAnswerTimer);
      pendingGuidedAnswerTimer = setTimeout(function () {
        if (pendingGuidedAnswer) {
          var ga = pendingGuidedAnswer;
          pendingGuidedAnswer = null;
          executeGuidedAnswer(ga, { reply: '', spoken: !!lastInputWasVoice });
        }
      }, 120);
      return true;
    }
    applyCompassPageNavDirections(dirs);
    try {
      var pendNav = dirs.navigate || dirs.open_tab;
      var pendRoute = pendNav ? (typeof pendNav === 'string' ? pendNav : (pendNav.route || pendNav.tab || '')) : '';
      if (pendRoute) handsFreeAttachPendingToRoute(pendRoute);
    } catch (e) {}
    if (dirs.cursor_action && executeCursorAction(dirs.cursor_action)) return true;
    var s = readSettings();
    var isDocked = s.roamingMode === 'dock';
    var acted = false;

    if (dirs.scale && !isDocked) {
      setOrbScale(dirs.scale);
      acted = true;
    }

    if (dirs.scroll_to && s.screenGuide) {
      var scrollEl = resolveCompassTarget(dirs.scroll_to);
      if (scrollEl) {
        programmaticScrollUntil = Date.now() + 900;
        try { scrollEl.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); } catch (e) {}
        acted = true;
      }
    }

    if (dirs.spotlight && s.screenGuide) {
      var spotRef = typeof dirs.spotlight === 'object' ? dirs.spotlight.target : dirs.spotlight;
      var spotLabel = (typeof dirs.spotlight === 'object' && dirs.spotlight.label) ? dirs.spotlight.label : '';
      var spotEl = resolveCompassTarget(spotRef);
      if (spotEl) {
        highlightTarget(spotEl, spotLabel || describeTarget(spotEl));
        spotEl.classList.add('pdx-co-spotlight');
        acted = true;
      }
    }

    if (dirs.start_walkthrough && s.screenGuide) {
      var swId = typeof dirs.start_walkthrough === 'string'
        ? dirs.start_walkthrough
        : (dirs.start_walkthrough && typeof dirs.start_walkthrough.id === 'string' ? dirs.start_walkthrough.id : '');
      if (swId && startGuidedWalkthrough(swId)) {
        acted = true;
        return true;
      }
    }

    if (dirs.point_and_teach && s.screenGuide) {
      if (pointAndTeach(dirs.point_and_teach)) acted = true;
    }

    if (dirs.glide_to && !isDocked) {
      var glideEl = resolveCompassTarget(dirs.glide_to);
      if (glideEl) {
        dockBeside(glideEl);
        acted = true;
      } else if (typeof dirs.glide_to === 'string') {
        if (glideToAnchor(dirs.glide_to)) acted = true;
      }
    }

    if (dirs.gaze_at) {
      var gazeEl = resolveCompassTarget(dirs.gaze_at);
      if (gazeEl) {
        lookAtElement(gazeEl);
        aimNeedleAt(gazeEl);
        if (!isDocked && !dirs.glide_to && !dirs.spotlight) {
          triggerScaleFocusEasing(gazeEl);
        }
        acted = true;
      }
    }

    var walkSteps = Array.isArray(dirs.walkthrough)
      ? dirs.walkthrough
      : Array.isArray(dirs.tap_sequence)
        ? dirs.tap_sequence
        : null;
    if (walkSteps && walkSteps.length && !isDocked && s.screenGuide) {
      if (runWalkthrough(walkSteps)) acted = true;
    }

    // Mission 2: allowlisted in-page action (runs here, or hands off across pages).
    var actionHandled = false;
    if (dirs.action !== undefined && dirs.action !== null) {
      var navForAction = dirs.navigate || dirs.open_tab;
      var navRouteForAction = navForAction ? (typeof navForAction === 'string' ? navForAction : (navForAction.route || navForAction.tab || '')) : '';
      if (executeCompassInpageAction(dirs.action, navRouteForAction)) { acted = true; actionHandled = true; }
    }

    var nav = actionHandled ? null : (dirs.navigate || dirs.open_tab);
    if (nav) {
      var route = typeof nav === 'string' ? nav : (nav.route || nav.tab || '');
      var navLabel = (typeof nav === 'object' && nav.label) ? nav.label : route;
      if (route) {
        var tabEl = resolveCompassTarget(route);
        if (tabEl && (tabEl.getAttribute('role') === 'tab' || tabEl.tagName === 'BUTTON')) {
          if (!isDocked && s.screenGuide && (!walkSteps || !walkSteps.length)) {
            runWalkthrough([{ target: route, label: navLabel ? 'Tap ' + navLabel : '', action: 'tap' }]);
          } else if (isSafeWalkthroughTapTarget(tabEl)) {
            try { tabEl.click(); } catch (e) {}
          }
          acted = true;
        } else if (route === '/#say-vs-do' && typeof root.pdxOpenEye === 'function') {
          try { root.pdxOpenEye(); } catch (e) {}
          acted = true;
        } else if (route === '/reps' && typeof root.pdxFindMyReps === 'function' && (root.location && root.location.pathname === '/')) {
          try { root.pdxFindMyReps(); } catch (e) {}
          acted = true;
        } else {
          // Cross-page route from Compass: keep the clickable fallback pill AND
          // take the visitor there with a safe same-origin navigation.
          var safeHref = safeCompassNavHref(route);
          if (safeHref && ui && ui.log) {
            var row = doc.createElement('div');
            row.className = 'pdx-co-nav-cue';
            var a = doc.createElement('a');
            a.className = 'pdx-co-btn pdx-co-btn-gold pdx-co-btn-sm';
            a.href = safeHref;
            a.textContent = 'Open ' + (navLabel && navLabel !== route ? navLabel : (compassSiteMapLabel(route) || navLabel || route)) + ' →';
            row.appendChild(a);
            ui.log.appendChild(row);
            scrollLogToBottom();
            acted = true;
            var resolvedRoute = resolveCompassSiteRoute(route);
            var crossPage = resolvedRoute.indexOf('/#') !== 0 || !/^\/(index\.html)?$/.test(String((root.location && root.location.pathname) || '/'));
            if (crossPage && !compassNavIsCurrent(safeHref)) {
              scheduleCompassPageNavigation(safeHref, { spoken: !!lastInputWasVoice });
            } else if (resolvedRoute.indexOf('/#') === 0) {
              var hashEl = doc.getElementById(resolvedRoute.split('#')[1]);
              if (hashEl) { try { hashEl.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); } catch (e) {} }
            }
          }
        }
      }
    }

    return acted;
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
          var lapseOwed = false;
          try { lapseOwed = !!(ss() && ss().getItem('pdx_welcome_lapse') === '1'); } catch (e3) {}
          if (o.never || ((parseInt(o.shows, 10) || 0) > 0 && !lapseOwed)) return false;
        }
      }
      var A = root.PDXAuth;
      if (A && A.state === 'in') return false;
    } catch (e) {}
    return true;
  }

  function holdWelcome() {
    try { doc.documentElement.setAttribute('data-pdx-compass-hold-welcome', 'true'); } catch (e) {}
  }
  function releaseWelcomeHold() {
    try { doc.documentElement.removeAttribute('data-pdx-compass-hold-welcome'); } catch (e) {}
  }
  function openWelcome() {
    releaseWelcomeHold();
    if (typeof pushCompassBackSentinel === 'function') pushCompassBackSentinel();
    handoffPending = false;
    if (handoffTimer) { clearTimeout(handoffTimer); handoffTimer = null; }
    if (ui && ui.handoff) ui.handoff.hidden = true;
    try {
      var coach = root.PDXCoach;
      if (coach && typeof coach._open === 'function' && !doc.getElementById('pdx-first-visit-coach')) coach._open('');
    } catch (e) {}
  }
  function setOverWelcome(on) {
    if (!ui) return;
    ui.root.classList.toggle('pdx-co-over-welcome', !!on);
  }
  // Welcome now opens promptly (~0.6 s). Keep the corner Compass above the
  // Welcome backdrop whenever Welcome is on screen, for every visitor (not only
  // the first-visit weave), so the orb stays reachable.
  function keepReachableOverWelcome() {
    setInterval(function () {
      if (!ui) return;
      var open = welcomeOpen();
      if (open !== ui.root.classList.contains('pdx-co-over-welcome')) setOverWelcome(open);
    }, 300);
  }

  /* ── Compass first-visit intro: big hello → tab tour → corner dock ─────
     For a brand-new visitor Compass pops up big near the top of the screen,
     introduces himself (spoken where the browser allows it, otherwise on the
     visitor's very first tap anywhere), points out the four Welcome
     directions (or the main nav tabs when Welcome is not on screen) with the
     Spatial Agency golden pointer + spotlight, then shrinks down into the
     bottom-right corner and leaves an open-ended question there. */
  var HERO_SPEECH = "Hey, I'm Compass. Welcome to PolitiDex. I'm here to help, and I can even click buttons and move around the pages for you if you tell me where you want to go.";
  var HERO_FOLLOWUP = "What’s one thing you think is broken in government—or an issue you care strongly about? Tell me and I’ll help you lock in your first few stances, or ask me to walk you through these four tabs.";
  var TOUR_TILES = [
    ['[data-pdxfc-tile="join"]', 'Join the people'],
    ['[data-pdxfc-tile="ballot"]', 'Ballot and location'],
    ['[data-pdxfc-tile="record"]', 'Explore the record'],
    ['[data-pdxfc-tile="voice"]', 'District Voice']
  ];
  var TOUR_NAV = [
    ['#pdx-topnav a[href="/reps"]', 'Who Represents Me'],
    ['#pdx-topnav a[href="#say-vs-do"]', 'Find the Record'],
    ['#pdx-topnav a[href="/ballot"]', 'Your Ballot'],
    ['#pdx-topnav a[href="/evidence"]', 'Evidence Locker']
  ];
  var MUTED_KEY = 'pdx_compass_voice_muted_v1';
  var FOLLOWUP_KEY = 'pdx_compass_intro_followup_done_v1';
  var heroSpeechState = 'idle'; // idle | starting | speaking | waiting | done | muted
  var heroEl = null;
  var heroActive = false;
  var heroTimers = [];
  var heroTourSpots = [];
  var heroGestureArmed = false;
  var heroWatchdog = null;
  var followupEl = null;

  function heroLater(fn, ms) { var t = setTimeout(fn, ms); heroTimers.push(t); return t; }
  function clearHeroTimers() { for (var i = 0; i < heroTimers.length; i++) clearTimeout(heroTimers[i]); heroTimers = []; }
  function voiceMuted() {
    try {
      if (ls() && ls().getItem(MUTED_KEY) === '1') return true;
      if (ss() && ss().getItem(MUTED_KEY) === '1') return true;
    } catch (e) {}
    return false;
  }
  function setVoiceMuted(v) {
    try { var s = ls(); if (s) { if (v) s.setItem(MUTED_KEY, '1'); else s.removeItem(MUTED_KEY); } } catch (e) {}
    try { var st = ss(); if (st) { if (v) st.setItem(MUTED_KEY, '1'); else st.removeItem(MUTED_KEY); } } catch (e) {}
  }
  function voiceAllowed() {
    var s = readSettings();
    return !!s.voiceAutoSpeak && s.voicePreset !== 'text_only';
  }
  function heroVoiceAllowed() { return voiceAllowed() && !voiceMuted(); }

  /* Audio unlock. Must run synchronously inside the user-gesture handler,
     BEFORE any asynchronous work: resume a paused synth, start (and keep) one
     Audio element + AudioContext from the gesture, and speak the real line in
     the same call stack. */
  var unlockAudioEl = null;
  var unlockCtx = null;
  var SILENT_WAV = 'data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'; // fix #4: valid silent WAV (the old one was malformed, so the audio unlock never played)
  function unlockAudioSync() {
    try { if (root.speechSynthesis && root.speechSynthesis.paused && root.speechSynthesis.resume) root.speechSynthesis.resume(); } catch (e) {}
    try {
      if (!unlockAudioEl && typeof root.Audio === 'function') {
        unlockAudioEl = new root.Audio(SILENT_WAV);
        unlockAudioEl.preload = 'auto';
        unlockAudioEl.setAttribute('playsinline', '');
      }
      if (unlockAudioEl) { var pr = unlockAudioEl.play(); if (pr && pr.catch) pr.catch(function () {}); }
    } catch (e) {}
    try {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (AC) {
        if (!unlockCtx) unlockCtx = new AC();
        if (unlockCtx.state === 'suspended' && unlockCtx.resume) { var rp = unlockCtx.resume(); if (rp && rp.catch) rp.catch(function () {}); }
      }
    } catch (e) {}
    speechPrimed = true;
  }

  /* Corner pill: "Tap to mute" while speaking, "Tap to turn on voice" while waiting for a tap. */
  function showHearCue(mode) {
    if (!ui) return;
    var cue = doc.querySelector('.pdx-co-hear');
    if (!cue && mode) {
      cue = doc.createElement('button');
      cue.type = 'button';
      cue.className = 'pdx-co-hear';
      cue.addEventListener('click', function (ev) {
        ev.stopPropagation();
        ev.preventDefault();
        var m = cue.getAttribute('data-cue');
        if (m === 'mute') { muteHeroVoice(true); return; }
        unlockAudioSync();
        if (m === 'hear') playHeroClip(true);
        else speakHeroIntro(true);
      });
      doc.body.appendChild(cue);
    }
    if (!cue) return;
    if (!mode) { cue.hidden = true; return; }
    cue.hidden = false;
    cue.setAttribute('data-cue', mode);
    if (mode === 'mute') {
      cue.setAttribute('aria-label', 'Tap to mute Compass');
      cue.innerHTML = '<span aria-hidden="true">&#128263;</span> Tap to mute';
    } else if (mode === 'hear') {
      cue.setAttribute('aria-label', 'Tap to hear Compass');
      cue.innerHTML = '<span aria-hidden="true">&#128266;</span> Tap to hear Compass';
    } else {
      cue.setAttribute('aria-label', 'Tap to turn on Compass voice');
      cue.innerHTML = '<span aria-hidden="true">&#128266;</span> Tap to turn on voice';
    }
  }

  function armGestureUnlock() {
    if (heroGestureArmed) return;
    heroGestureArmed = true;
    // click / touchend / keydown carry user activation on Android Chrome and iOS Safari.
    var handler = function (ev) {
      if (heroSpeechState !== 'waiting') { cleanup(); return; }
      if (ev && ev.type === 'keydown' && (ev.key === 'Shift' || ev.key === 'Control' || ev.key === 'Alt' || ev.key === 'Meta')) return;
      if (ev && ev.target && ev.target.closest && ev.target.closest('.pdx-co-hear')) { cleanup(); return; }
      cleanup();
      if (ev && ev.target && ev.target.closest && ev.target.closest('[data-dock="mic"], [data-co="mic"], [data-co="mic-legacy"], [data-co="talk"], [data-co-bar="mic"], [data-co-bar="talk"], [data-hero="mic"]')) return;
      unlockAudioSync();
      speakHeroIntro(true);
    };
    function cleanup() {
      heroGestureArmed = false;
      doc.removeEventListener('click', handler, true);
      doc.removeEventListener('touchend', handler, true);
      doc.removeEventListener('keydown', handler, true);
    }
    doc.addEventListener('click', handler, true);
    doc.addEventListener('touchend', handler, true);
    doc.addEventListener('keydown', handler, true);
  }

  function setHeroCaptionSpeaking(on) {
    if (heroEl) heroEl.classList.toggle('is-speaking', !!on);
  }

  function speakHeroIntro(fromGesture) {
    if (heroSpeechState === 'speaking' || heroSpeechState === 'starting' || heroSpeechState === 'done' || heroSpeechState === 'muted') return;
    if (!heroVoiceAllowed()) { heroSpeechState = 'muted'; showHearCue(false); return; }
    if (!root.speechSynthesis || typeof root.SpeechSynthesisUtterance !== 'function') { heroSpeechState = 'done'; showHearCue(false); return; }
    var s = readSettings();
    var started = false;
    var u;
    try {
      if (root.speechSynthesis.paused && root.speechSynthesis.resume) root.speechSynthesis.resume();
      u = new root.SpeechSynthesisUtterance(formatForSpeech(HERO_SPEECH));
      var v = pickVoice(s.voicePreset || 'british_concierge');
      if (v) { u.voice = v; if (v.lang) u.lang = v.lang; }
      else u.lang = 'en-US'; // never inherit a British-female browser default
      var ip = (VOICE_PRESETS[s.voicePreset] || VOICE_PRESETS.british_concierge).pitch || 0.9;
      u.pitch = (v && !isMaleVoice(v)) ? Math.min(ip, 0.85) : ip;
      u.rate = SPEED_RATES[s.voiceSpeed] || 1;
      u.volume = 1;
      u.onstart = function () {
        started = true;
        if (heroSpeechState === 'muted') return;
        trackAudibleUtterance(u);
        heroSpeechState = 'speaking';
        showHearCue('mute');
        setHeroCaptionSpeaking(true);
        setState('speaking');
      };
      u.onend = function () {
        u.pdxAudible = false;
        if (heroSpeechState === 'muted') return;
        heroSpeechState = 'done';
        showHearCue(false);
        setHeroCaptionSpeaking(false);
        if (state === 'speaking') setState('idle');
      };
      u.onerror = function (ev) {
        u.pdxAudible = false;
        var err = ev && ev.error;
        if (heroSpeechState === 'muted' || heroSpeechState === 'done') return;
        if (!started && err !== 'interrupted' && err !== 'canceled') {
          // Blocked (not-allowed) or failed before a word was spoken: keep the
          // intro retryable on the next tap instead of giving up silently.
          heroSpeechState = 'waiting';
          showHearCue('wait');
          armGestureUnlock();
          return;
        }
        heroSpeechState = 'done';
        showHearCue(false);
        if (state === 'speaking') setState('idle');
      };
      heroSpeechState = 'starting';
      root.speechSynthesis.speak(u);
    } catch (e) { heroSpeechState = 'waiting'; showHearCue('wait'); armGestureUnlock(); return; }
    if (heroWatchdog) clearTimeout(heroWatchdog);
    heroWatchdog = setTimeout(function () {
      heroWatchdog = null;
      if (started || heroSpeechState === 'done' || heroSpeechState === 'muted' || heroSpeechState === 'speaking') return;
      // Autoplay blocked (Android Chrome / iOS Safari before a gesture): the
      // first tap anywhere starts Compass talking.
      heroSpeechState = 'waiting';
      showHearCue('wait');
      armGestureUnlock();
    }, fromGesture ? 2500 : 900);
  }

  function muteHeroVoice(remember) {
    heroSpeechState = 'muted';
    stopClip();
    karaokeHide();
    if (heroWatchdog) { clearTimeout(heroWatchdog); heroWatchdog = null; }
    try { if (root.speechSynthesis && root.speechSynthesis.cancel) root.speechSynthesis.cancel(); } catch (e) {}
    if (remember) setVoiceMuted(true);
    showHearCue(false);
    setHeroCaptionSpeaking(false);
    if (state === 'speaking') setState('idle');
  }

  /* Fix 7: uninterrupted first welcome intro + "ready to listen" handoff */
  var HERO_READY_HANDOFF = "I'm your AI guide for PolitiDex — now you can unmute your mic anytime to talk with me whenever you're ready.";
  var firstIntroHandoffStarted = false;
  var firstIntroMicLocked = false; // first welcome intro is playing; an explicit unmute overrides it
  var firstIntroMicCue = false;    // brief pulse/pointer cue on the mic button after unlock
  var firstIntroMicCueTimer = null;
  var firstIntroUserStopped = false;
  var firstIntroUserUnmutedMic = false;
  function micButtonLocked() { return !!firstIntroMicLocked; }
  function lockFirstIntroMic() {
    firstIntroMicLocked = true;
    firstIntroMicCue = false;
    firstIntroUserUnmutedMic = false;
    setMicMuted(true); // first welcome: mic starts muted by default
    if (ui && ui.root) ui.root.setAttribute('data-first-intro-mic', 'locked');
    syncDockControls();
  }
  function unlockFirstIntroMic() {
    if (!firstIntroMicLocked) return;
    firstIntroMicLocked = false;
    if (ui && ui.root) ui.root.setAttribute('data-first-intro-mic', 'unlocked');
    // Stays muted: the visitor chooses when to unmute / tap Talk (no forced mic prompt).
    firstIntroMicCue = true;
    syncDockControls();
    if (firstIntroMicCueTimer) clearTimeout(firstIntroMicCueTimer);
    firstIntroMicCueTimer = setTimeout(function () { firstIntroMicCueTimer = null; firstIntroMicCue = false; syncDockControls(); }, 9000);
  }
  function clearFirstIntroMicCue() {
    if (!firstIntroMicCue) return;
    firstIntroMicCue = false;
    if (firstIntroMicCueTimer) { clearTimeout(firstIntroMicCueTimer); firstIntroMicCueTimer = null; }
  }
  function beginFirstIntroLock() {
    firstIntroLocked = true;
    firstIntroHandoffStarted = false;
    firstIntroHandoffDone = false;
    firstIntroUserStopped = false;
    lockFirstIntroMic();
    // Nothing listens (and nothing can barge in) while the first welcome intro plays.
    try { if (voiceLoop) stopVoiceLoop(); } catch (e) {}
    try { pauseRecognitionForSpeech(); } catch (e) {}
    if (ui && ui.root) ui.root.setAttribute('data-first-intro', 'locked');
    setTimeout(function () {
      if (firstIntroLocked) unlockFirstIntroMic();
    }, 2000);
  }
  function releaseFirstIntroLock() {
    if (!firstIntroLocked) return;
    firstIntroLocked = false;
    if (ui && ui.root) ui.root.removeAttribute('data-first-intro');
    // Mic stays muted until the visitor unmutes it or taps Talk — never auto-listen.
    unlockFirstIntroMic();
    syncDockControls();
  }
  function firstIntroTourAllowed() {
    if (firstIntroUserStopped || firstIntroUserUnmutedMic) return false;
    if (voiceMuted()) return false;
    if (!welcomeOpen()) return false;
    if (ui && !ui.chat.hidden) return false;
    if (!micMuted() || voiceLoop) return false;
    return true;
  }
  function showHandoffCaption() {
    try { setTopStripLine(HERO_READY_HANDOFF); } catch (e) {}
    if (heroEl) {
      var sub = heroEl.querySelector('.pdx-co-hero-sub');
      if (sub) sub.textContent = HERO_READY_HANDOFF;
    }
    setGlimpse(HERO_READY_HANDOFF, 'handoff');
  }
  function speakFirstIntroHandoff() {
    if (firstIntroHandoffStarted) return;
    firstIntroHandoffStarted = true;
    showHandoffCaption();
    var finish = function () {
      if (firstIntroHandoffDone) return;
      firstIntroHandoffDone = true;
      heroSpeechState = 'done';
      if (state === 'speaking') setState('idle');
      if (!heroActive) releaseFirstIntroLock();
    };
    if (!heroVoiceAllowed()) {
      // Muted: keep the caption up long enough to read, then hand off.
      heroLater(finish, 2600);
      return;
    }
    // Same pre-rendered warm male neural voice (en-US-AndrewNeural) as the intro
    // clip and the four-tab tour clips, so the handoff never switches to the
    // browser's built-in speechSynthesis voice (British female on many phones).
    heroSpeechState = 'starting';
    playClip('handoff', {
      onStart: function () { heroSpeechState = 'speaking'; setState('speaking'); },
      onEnd: finish,
      onBlocked: function () { speakFirstIntroHandoffFallback(finish); }
    });
    heroLater(finish, Math.min(20000, 3000 + HERO_READY_HANDOFF.length * 90));
  }

  /* Only if handoff.mp3 cannot load/play: built-in voice, male-preferred. */
  function speakFirstIntroHandoffFallback(finish) {
    if (firstIntroHandoffDone) return;
    if (!heroVoiceAllowed() || !root.speechSynthesis || typeof root.SpeechSynthesisUtterance !== 'function') {
      heroLater(finish, 2600);
      return;
    }
    try {
      var s = readSettings();
      var u = new root.SpeechSynthesisUtterance(formatForSpeech(HERO_READY_HANDOFF));
      var v = pickVoice(s.voicePreset || 'british_concierge');
      if (v) { u.voice = v; if (v.lang) u.lang = v.lang; }
      else u.lang = 'en-US'; // never inherit a British-female browser default
      var hp = (VOICE_PRESETS[s.voicePreset] || VOICE_PRESETS.british_concierge).pitch || 0.9;
      u.pitch = (v && !isMaleVoice(v)) ? Math.min(hp, 0.85) : hp;
      u.rate = SPEED_RATES[s.voiceSpeed] || 1;
      u.onstart = function () { trackAudibleUtterance(u); heroSpeechState = 'speaking'; setState('speaking'); };
      u.onend = function () { u.pdxAudible = false; finish(); };
      u.onerror = function () { u.pdxAudible = false; finish(); };
      logSpokenText(HERO_READY_HANDOFF);
      heroSpeechState = 'starting';
      root.speechSynthesis.speak(u);
      heroLater(finish, Math.min(20000, 3000 + HERO_READY_HANDOFF.length * 90));
    } catch (e) { finish(); }
  }

  function beginHeroIntroFromGesture() {
    if (!heroActive) return;
    clearHeroTimers();
    try { unlockAudioSync(); } catch (e) {}
    try { unlockSpeech(); } catch (e) {}
    clipUnlocked = true;
    if (heroEl) {
      var startBtn = heroEl.querySelector('[data-hero="start"]');
      if (startBtn) startBtn.hidden = true;
    }
    heroSpeechState = 'idle';
    beginFirstIntroLock();
    playHeroClip(true);
    heroLater(function () {
      var waited = 0;
      (function waitIntroSpeech() {
        if (!heroActive) return;
        if (firstIntroLocked && !firstIntroHandoffStarted && heroSpeechState !== 'waiting' &&
            heroSpeechState !== 'speaking' && heroSpeechState !== 'starting') {
          // Intro clip finished (or was muted): unlock the mic button (still muted) with a cue,
          // then speak the AI-guide "unmute your mic" handoff.
          unlockFirstIntroMic();
          speakFirstIntroHandoff();
        }
        if (((heroSpeechState === 'speaking' || heroSpeechState === 'starting') ||
             (firstIntroLocked && !firstIntroHandoffDone && heroSpeechState !== 'waiting')) && waited < 32000) {
          waited += 300;
          heroLater(waitIntroSpeech, 300);
          return;
        }
        releaseFirstIntroLock();
        heroNoFollowup = true;
        var leadTap = heroLeadWelcome;
        heroLeadWelcome = false;
        dockHero(true);
        if (leadTap) {
          handOffToWelcome();
          // Compass walks through the four pick-a-direction choices on the welcome.
          heroLater(function () { if (!firstIntroUserStopped && !userInterruptedCompass && welcomeOpen()) startTour(); }, 450);
        }
      })();
    }, 1200);
  }

  function buildHero() {
    if (heroEl && heroEl.parentNode) return heroEl;
    var el = doc.createElement('div');
    el.className = 'pdx-co-hero';
    el.id = 'pdx-compass-hero';
    el.setAttribute('data-compass-intro', 'hero');
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    var art = '';
    try { art = ui && ui.rose ? ui.rose.outerHTML : ROSE_SVG; } catch (e) { art = ROSE_SVG; }
    el.innerHTML =
      '<div class="pdx-co-hero-emblem" aria-hidden="true">' + art + '</div>' +
      '<p class="pdx-co-hero-kicker">Compass &middot; Bound by Truth</p>' +
      '<p class="pdx-co-hero-line">Hey, I&rsquo;m Compass. Welcome to PolitiDex.</p>' +
      '<p class="pdx-co-hero-sub">I&rsquo;m here to help &mdash; and I can even click buttons and move around the pages for you if you tell me where you want to go.</p>' +
      '<div class="pdx-co-hero-actions">' +
        '<button type="button" class="pdx-co-tap-start pdx-co-tap-start--hero" data-hero="start"><span aria-hidden="true"><img class="pdx-co-tap-start-emblem" src="/assets/compass-truth-north.png" alt="" aria-hidden="true" width="20" height="20" /></span> Tap to let Compass introduce PolitiDex</button>' +
        '<button type="button" class="pdx-co-hero-dismiss" data-hero="dismiss">Not right now</button>' +
        '<button type="button" class="pdx-co-hero-dismiss" data-hero="mic" aria-label="Unmute mic — start listening">&#127908; Unmute mic</button>' +
      '</div>';
    el.addEventListener('click', function (ev) {
      var heroMic = ev.target && ev.target.closest && ev.target.closest('[data-hero="mic"]');
      if (heroMic) {
        ev.preventDefault();
        ev.stopPropagation();
        ensureDockControls();
        toggleMicMuted();
        return;
      }
      var dismiss = ev.target && ev.target.closest && ev.target.closest('[data-hero="dismiss"]');
      if (dismiss) {
        ev.preventDefault();
        ev.stopPropagation();
        muteHeroVoice(false);
        markWelcomed(true);
        heroSkipped = true;
        heroNoFollowup = true;
        var leadSkip = heroLeadWelcome;
        heroLeadWelcome = false;
        dockHero(true);
        if (leadSkip) handOffToWelcome();
        else releaseWelcomeHold();
        firstIntroLocked = false;
        firstIntroUserStopped = true;
        if (ui && ui.root) ui.root.removeAttribute('data-first-intro');
        unlockFirstIntroMic();
        return;
      }
      var startBtn = ev.target && ev.target.closest && ev.target.closest('[data-hero="start"]');
      if (startBtn && heroLeadWelcome) {
        // Leading a first visit: the card steps aside, the welcome opens by
        // itself, and Compass walks through the four pick-a-direction choices.
        ev.preventDefault();
        ev.stopPropagation();
        try { unlockAudioSync(); } catch (e) {}
        try { unlockSpeech(); } catch (e) {}
        clipUnlocked = true;
        markWelcomed(true);
        heroLeadWelcome = false;
        heroNoFollowup = true;
        dockHero(true);
        releaseFirstIntroLock();
        firstIntroMicLocked = false;
        if (ui && ui.root) ui.root.setAttribute('data-first-intro-mic', 'unlocked');
        syncDockControls();
        handOffToWelcome();
        var startInterruption = micInterruptionSeq;
        setTimeout(function () { if (startInterruption === micInterruptionSeq && welcomeOpen()) startTour(); }, 450);
        return;
      }
      if (startBtn || heroSpeechState === 'waiting') {
        ev.preventDefault();
        ev.stopPropagation();
        beginHeroIntroFromGesture();
        return;
      }
      ev.stopPropagation();
    });
    doc.body.appendChild(el);
    heroEl = el;
    return el;
  }

  function tourTargets() {
    var out = [];
    var i, el;
    if (welcomeOpen()) {
      for (i = 0; i < TOUR_TILES.length; i++) {
        el = doc.querySelector('#pdx-first-visit-coach ' + TOUR_TILES[i][0]);
        if (el && isShown(el)) out.push({ el: el, label: TOUR_TILES[i][1] });
      }
      if (out.length) return out;
    }
    for (i = 0; i < TOUR_NAV.length; i++) {
      try { el = doc.querySelector(TOUR_NAV[i][0]); } catch (e) { el = null; }
      if (el && isShown(el)) out.push({ el: el, label: TOUR_NAV[i][1] });
    }
    return out;
  }

  function clearTourSpots() {
    for (var i = 0; i < heroTourSpots.length; i++) {
      try { heroTourSpots[i].classList.remove('pdx-co-spotlight'); } catch (e) {}
    }
    heroTourSpots = [];
  }

  function runHeroTour(done) {
    var steps = tourTargets();
    if (!steps.length || prefersReducedMotion()) { heroLater(done, steps.length ? 1200 : 2600); return; }
    // The Compass emblem itself points at each Welcome direction.
    emblemDismissed = false;
    steps.forEach(function (st, idx) {
      heroLater(function () {
        if (!heroActive) return;
        for (var j = 0; j < heroTourSpots.length; j++) heroTourSpots[j].classList.remove('pdx-co-spotlight');
        st.el.classList.add('pdx-co-spotlight');
        heroTourSpots.push(st.el);
        pointEmblemAt(st.el);
        if (ui && ui.root) ui.root.setAttribute('data-intro-step', String(idx));
      }, 300 + idx * 1150);
    });
    heroLater(done, 300 + steps.length * 1150 + 500);
  }

  function showFollowup() {
    try { if (ss() && ss().getItem(FOLLOWUP_KEY)) return; } catch (e) {}
    if (!ui || followupEl) return;
    var el = doc.createElement('div');
    el.className = 'pdx-co-followup';
    el.id = 'pdx-compass-followup';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Compass asks');
    el.innerHTML =
      '<button type="button" class="pdx-co-followup-x" aria-label="Dismiss Compass question">&times;</button>' +
      '<p class="pdx-co-followup-q"></p>' +
      '<div class="pdx-co-followup-actions">' +
        '<button type="button" class="pdx-co-followup-btn pdx-co-followup-btn-gold" data-followup="tour">Show me the four tabs</button>' +
        '<button type="button" class="pdx-co-followup-btn" data-followup="ask">Share an issue</button>' +
      '</div>';
    el.querySelector('.pdx-co-followup-q').textContent = HERO_FOLLOWUP;
    el.addEventListener('click', function (ev) {
      var t = ev.target;
      ev.stopPropagation();
      if (t.closest && t.closest('.pdx-co-followup-x')) { hideFollowup(); return; }
      var b = t.closest && t.closest('[data-followup]');
      if (!b) return;
      var kind = b.getAttribute('data-followup');
      unlockAudioSync();
      if (kind === 'tour') {
        // Client-side only: never open the chat drawer or send this to the AI.
        if (startTour()) return;
        hideFollowup();
        return;
      }
      hideFollowup();
      showChat({ focus: true });
    });
    ui.root.insertBefore(el, ui.orbWrap);
    followupEl = el;
    if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
    requestAnimationFrame(function () { if (followupEl) followupEl.classList.add('is-in'); });
  }
  function hideFollowup() {
    try { if (ss()) ss().setItem(FOLLOWUP_KEY, '1'); } catch (e) {}
    if (!followupEl) return;
    var el = followupEl;
    followupEl = null;
    if (el.parentNode) el.parentNode.removeChild(el);
    if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
  }

  function dockHero(immediate) {
    if (!heroActive && !heroEl) return;
    heroActive = false;
    try { if (dockCtlEl) placeDockControls(); } catch (e) {}
    clearHeroTimers();
    clearTourSpots();
    if (emblemOut && !guidedAnswerRunning()) returnPointingEmblemHome();
    if (ui) ui.root.removeAttribute('data-hero-intro');
    var el = heroEl;
    heroEl = null;
    var finish = function () {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      if (ui && ui.root.getAttribute('data-mode') !== 'chat' && !heroNoFollowup) showFollowup();
      heroNoFollowup = false;
    };
    if (!el) { finish(); return; }
    if (immediate || prefersReducedMotion() || !ui || !ui.orb) {
      finish();
      return;
    }
    try {
      var from = el.getBoundingClientRect();
      var to = ui.orb.getBoundingClientRect();
      var dx = (to.left + to.width / 2) - (from.left + from.width / 2);
      var dy = (to.top + to.height / 2) - (from.top + from.height / 2);
      el.style.pointerEvents = 'none';
      el.classList.add('is-docking');
      el.style.transform = 'translate(' + Math.round(dx) + 'px,' + Math.round(dy) + 'px) scale(0.18)';
      el.style.opacity = '0';
    } catch (e) {}
    setTimeout(finish, 760);
  }

  var heroNoFollowup = false;
  var heroLeadWelcome = false;   // this card is leading a welcome that is still due
  var heroSkipped = false;       // the reader chose "Not right now" on the card

  function startHeroIntro(opts) {
    if (!ui || heroActive) return;
    if (userInterruptedCompass && !(opts && opts.replay)) return;
    var s = readSettings();
    if (!s.floating || !s.welcome || s.defaultMode === 'quiet') return;
    // One overlay at a time: the Compass card never opens on top of the welcome.
    if (welcomeOpen()) return;
    heroActive = true;
    heroNoFollowup = true;
    markWelcomed(true);
    ui.root.setAttribute('data-hero-intro', 'active');
    ui.root.setAttribute('data-mode', ui.root.getAttribute('data-mode') === 'chat' ? 'chat' : 'idle');
    buildHero();
    requestAnimationFrame(function () { requestAnimationFrame(function () { if (heroEl) heroEl.classList.add('is-in'); }); });
    ensureDockControls();
    try { placeDockControls(); } catch (e) {}
    // First welcome: mic starts muted and locked until the welcome intro finishes.
    lockFirstIntroMic();
    if (opts && opts.fromGesture) {
      beginHeroIntroFromGesture();
    } else {
      heroSpeechState = 'waiting';
    }
  }

  function welcomeDueNow() {
    try {
      if (root.PDXCoach && typeof root.PDXCoach.shouldShow === 'function') return !!root.PDXCoach.shouldShow();
    } catch (e) {}
    return coachPending();
  }

  // Hand off from the Compass card to the welcome, by itself.
  function handOffToWelcome() {
    releaseWelcomeHold();
    if (welcomeOpen()) return;
    if (!welcomeDueNow()) return;
    try {
      var coach = root.PDXCoach;
      if (coach && typeof coach._open === 'function') coach._open('');
    } catch (e) {}
    // The reader may leave the Compass card up longer than the 20-second
    // welcome-extras watcher runs. Add the extras now, on every handoff.
    welcomeExtras();
  }

  function leadWithCompassCard() {
    if (welcomeOpen()) {
      // The welcome beat the hold (should not happen): leave it alone, one overlay.
      releaseWelcomeHold();
      return;
    }
    if (!welcomeDueNow() && !coachPending()) {
      // Welcome is not due after all (signed in, for example).
      releaseWelcomeHold();
      if (!welcomed()) later(startHeroIntro, RETURNING_MS);
      return;
    }
    heroLeadWelcome = true;
    startHeroIntro();
  }

  function maybeFirstVisit() {
    var s = readSettings();
    var replay = takeReplay();
    try {
      if (root.location && /[?&]compassIntro=replay\b/.test(root.location.search || '')) replay = true;
    } catch (e) {}
    if (!s.welcome || s.defaultMode === 'quiet' || !s.floating) { releaseWelcomeHold(); return; }
    if (replay) {
      if (!welcomeOpen()) later(function () { startHeroIntro(); }, 300);
      return;
    }
    var held = doc.documentElement.getAttribute('data-pdx-compass-hold-welcome') === 'true';
    if (held || ((welcomeOpen() || coachPending()) && welcomeDueNow())) {
      // First visit, or a return after WELCOME_LAPSE_DAYS away: the Compass card
      // shows first, alone. The welcome follows only after the reader answers it.
      holdWelcome();
      later(leadWithCompassCard, 350);
      return;
    }
    releaseWelcomeHold();
    // Returning visitor past the welcome. Only one who never saw the Compass
    // card gets it, once, alone. Never the old greeting after a welcome.
    if (welcomed()) return;
    if (VISIT_KIND === 'first' && coachPending()) return;
    later(function () { if (!welcomeOpen() && !welcomed()) startHeroIntro(); }, RETURNING_MS);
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
    // Batch C (item 2): one row at rest; grows only while typing or when
    // the typed text needs more than one line, as an overlay above the form.
    var focused = doc.activeElement === el;
    var oneLine = lh + pad;
    var needsRoom = focused || (el.value && el.scrollHeight > oneLine + 4);
    var min = focused ? lh * 3 + pad : oneLine;
    // At rest the box is exactly one row (a wrapped placeholder must not
    // make it taller); while typing it follows the text up to five rows.
    var h = needsRoom ? Math.max(min, Math.min(max, el.scrollHeight)) : oneLine;
    var form = el.form || (el.closest && el.closest('.pdx-co-form'));
    if (form) form.classList.toggle('is-typing', !!needsRoom && h > oneLine + 4);
    el.classList.toggle('is-grown', !!needsRoom && h > oneLine + 4);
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
  /* Height of a visible PolitiDex bottom bar (e.g. the Journey breadcrumb bar
     .pj-bar.is-open) overlapping the bottom edge. Third-party or preview chrome
     is deliberately not counted. */
  function politidexBottomBarHeight() {
    var h = 0;
    try {
      var vh = root.innerHeight || 0;
      var bars = doc.querySelectorAll('.pj-bar.is-open, [data-pdx-bottom-bar]');
      for (var i = 0; i < bars.length; i++) {
        var b = bars[i];
        if (b.closest && b.closest('#' + ROOT_ID)) continue;
        var cs = root.getComputedStyle(b);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.position !== 'fixed') continue;
        var r = b.getBoundingClientRect();
        if (r.height < 20 || r.height > vh * 0.3) continue;
        if (r.bottom >= vh - 24 && r.top > vh * 0.6) h = Math.max(h, Math.ceil(vh - r.top));
      }
    } catch (e) {}
    return h;
  }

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

  var lastVvBottom = null;
  var lastVvMax = null;
  var lastKeyboardOpen = false;

  // Full-screen Compass chat on phones: lock the page behind it so scrolling the
  // conversation never drags the page underneath.
  var pageScrollLocked = false;
  var pageScrollLockY = 0;
  function syncPageScrollLock() {
    var lock = false;
    // A minimized bottom sheet leaves the page usable, so it does not lock scrolling.
    try { lock = !!(ui && ui.chat && !ui.chat.hidden && isMobileLayout() && !compassSheetMinimized); } catch (e) { lock = false; }
    if (lock === pageScrollLocked) return;
    pageScrollLocked = lock;
    try {
      var b = doc.body, h = doc.documentElement;
      if (lock) {
        pageScrollLockY = root.pageYOffset || (h && h.scrollTop) || 0;
        if (h) h.classList.add('pdx-co-modal-scroll-lock');
        if (b) {
          b.classList.add('pdx-co-modal-scroll-lock');
          b.style.top = '-' + pageScrollLockY + 'px';
        }
      } else {
        if (h) h.classList.remove('pdx-co-modal-scroll-lock');
        if (b) {
          b.classList.remove('pdx-co-modal-scroll-lock');
          b.style.top = '';
        }
        try { root.scrollTo(0, pageScrollLockY); } catch (e) {}
      }
    } catch (e) {}
  }

  var pageScrollLockWatched = false;
  function watchChatVisibilityForScrollLock() {
    if (pageScrollLockWatched || !ui || !ui.chat || typeof root.MutationObserver !== 'function') return;
    pageScrollLockWatched = true;
    try {
      new root.MutationObserver(function () { syncPageScrollLock(); }).observe(ui.chat, { attributes: true, attributeFilter: ['hidden'] });
      root.addEventListener('resize', syncPageScrollLock);
    } catch (e) {}
  }

  function syncDrawerToViewport() {
    if (!ui) return;
    watchChatVisibilityForScrollLock();
    try { bindCompassSheetHandle(); } catch (eBind) {}
    var open = !ui.chat.hidden || !ui.welcome.hidden;
    ui.root.classList.toggle('pdx-co-drawer-open', !ui.chat.hidden);
    syncPageScrollLock();
    var vv = root.visualViewport;
    if (!open || !vv || !isMobileLayout()) {
      if (lastVvBottom !== null || lastVvMax !== null) {
        lastVvBottom = null;
        lastVvMax = null;
        lastKeyboardOpen = false;
        ui.root.classList.remove('pdx-co-vv');
        ui.root.style.removeProperty('--pdx-co-vv-bottom');
        ui.root.style.removeProperty('--pdx-co-vv-max');
        ui.root.style.removeProperty('--pdx-co-vv-top');
      }
      return;
    }
    var layoutH = root.innerHeight || doc.documentElement.clientHeight;
    var gap = Math.max(0, layoutH - (vv.height + vv.offsetTop));
    var keyboardOpen = gap > 80;
    var chrome = keyboardOpen ? 0 : bottomChromeHeight();
    var nextBottom = Math.round(gap + chrome + 8);
    var nextMax = Math.max(220, Math.round(vv.height - chrome - 16));
    ui.root.classList.add('pdx-co-vv');
    ui.root.style.setProperty('--pdx-co-full-top', Math.round(vv.offsetTop || 0) + 'px');
    ui.root.style.setProperty('--pdx-co-full-height', Math.round(vv.height || layoutH) + 'px');
    ui.root.style.setProperty('--pdx-co-full-bottom', Math.round(gap) + 'px');
    if (lastVvBottom === null || Math.abs(nextBottom - lastVvBottom) >= 2) {
      lastVvBottom = nextBottom;
      ui.root.style.setProperty('--pdx-co-vv-bottom', nextBottom + 'px');
    }
    if (lastVvMax === null || Math.abs(nextMax - lastVvMax) >= 2) {
      lastVvMax = nextMax;
      ui.root.style.setProperty('--pdx-co-vv-max', nextMax + 'px');
    }
    // Only scroll the chat log when the mobile keyboard transitions from closed to open,
    // never on every visualViewport scroll/resize tick (which caused scroll thrashing).
    if (!ui.chat.hidden && keyboardOpen && !lastKeyboardOpen) scrollLogToBottom();
    lastKeyboardOpen = keyboardOpen;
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
      var sgOpen = ev.target.closest && ev.target.closest('[data-co-sunlight="open"]');
      if (sgOpen) {
        // Sunlight Governance chip: cancel any pending nav/tour, clear open-chat
        // session state so /sunlight lands cleanly without reopening the old chat,
        // and navigate directly to /sunlight.
        var sgHref = safeCompassNavHref(sgOpen.getAttribute('href') || '/sunlight') || '/sunlight';
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
        ev.preventDefault();
        try { unlockAndrewAudio(); } catch (e) {}
        cancelPendingPageNavigation();
        cancelActiveTourForQuery();
        markChatSessionOpen(false);
        writeCompassPageNavHandoff({ kind: 'sunlight', collapse: true }, sgHref);
        collapseCompassPanelForPageNav();
        if (compassNavIsCurrent(sgHref)) return;
        lastSpokenReply = arrivalLineFor(sgHref, 'Sunlight Governance');
        carrySpeechAcrossNavigation(lastSpokenReply, sgHref);
        goToCompassHref(sgHref);
        return;
      }
      var sgAsk = ev.target.closest && ev.target.closest('[data-co-sunlight="ask"]');
      if (sgAsk) {
        ev.preventDefault();
        sendText('What is Sunlight Governance, and how does it help fix things?');
        return;
      }
      var wtPick = ev.target.closest && ev.target.closest('[data-co-walkthrough]');
      if (wtPick) {
        ev.preventDefault();
        var pickId = wtPick.getAttribute('data-co-walkthrough') || '';
        if (pickId) startGuidedWalkthrough(pickId);
        return;
      }
      var b = ev.target.closest && ev.target.closest('[data-co], .pdx-co-orb, [data-co-topic]');
      if (!b) return;
      if (b.classList.contains('pdx-co-orb')) {
        if (heroActive) dockHero(true);
        hideFollowup();
        unlockSpeech();
        if (introActive) { cancelIntro(true); return; }
        var mode = ui.root.getAttribute('data-mode');
        if (mode === 'chat' || mode === 'welcome') sitBack();
        else showChat({ focus: false });
        return;
      }
      var topic = b.getAttribute('data-co-topic');
      if (topic) {
        ev.preventDefault();
        if (controller) controller.selectParkedTopic(topic);
        var topicHref = safeCompassNavHref('/i/' + encodeURIComponent(topic));
        var onPageEl = findTopicElement(topic);
        if (onPageEl && (!topicHref || compassNavIsCurrent(topicHref))) {
          guideTo(topic, null, 'topic');
          renderParked(controller ? controller.getState().parkedTopics : []);
          if (isMobileLayout()) sitBack();
          return;
        }
        if (topicHref && !compassNavIsCurrent(topicHref)) {
          collapseCompassPanelForPageNav();
          goToCompassHref(topicHref);
          return;
        }
        if (guideTo(topic, null, 'topic')) {
          renderParked(controller ? controller.getState().parkedTopics : []);
          if (isMobileLayout()) sitBack();
          return;
        }
        sendText('Tell me about ' + topicLabel(topic));
        return;
      }
      var act = b.getAttribute('data-co');
      if (act === 'handoff') openWelcome();
      else if (act === 'talk') showChat({ mic: true });
      else if (act === 'type') showChat({ focus: true });
      else if (act === 'browse' && handoffPending && ui.root.getAttribute('data-mode') === 'welcome') openWelcome();
      else if (act === 'browse' || act === 'quiet') { stopCompassSpeechForUser(); markChatSessionOpen(false); sitBack(); }
      else if (act === 'stop-compass') stopCompassGuide();
      else if (act === 'pause') toggleCompassPauseOnly();
      else if (act === 'playback-pause') toggleCompassPlaybackPause();
      else if (act === 'mic') {
        // Unmuting interrupts Compass and starts listening; muting leaves output alone.
        toggleMicMuted();
      }
      else if (act === 'mic-legacy') {
        var chatWasOpen = !!(ui.chat && !ui.chat.hidden);
        var coachWasOpen = welcomeOpen();
        toggleMic();
        if (chatWasOpen) {
          ui.chat.hidden = false;
          ui.welcome.hidden = true;
          ui.root.setAttribute('data-mode', 'chat');
          ui.orb.setAttribute('aria-expanded', 'true');
          inPlaceVoice = false;
          void coachWasOpen;
        }
      }
      else if (act === 'voice-mute') toggleVoiceMuted();
      else if (act === 'voice-stop') stopVoiceAndMute();
      else if (act === 'walkthroughs') {
        if (ui.wtPicker) {
          var nextHidden = !ui.wtPicker.hidden;
          ui.wtPicker.hidden = nextHidden;
          if (ui.wtToggle) ui.wtToggle.setAttribute('aria-expanded', nextHidden ? 'false' : 'true');
          syncCompassTabs();
        }
      }
      else if (act === 'education-hub') {
        var edHref = safeCompassNavHref('/academy') || '/academy';
        collapseCompassPanelForPageNav();
        goToCompassHref(edHref);
      }
      else if (act === 'profile') {
        var curView = ui.chat.getAttribute('data-view');
        setDrawerView(curView === 'profile' ? 'chat' : 'profile');
      }
      else if (act === 'chat-view') setDrawerView('chat');
      else if (act === 'gap-open') toggleGapSubmit(ui.gapBox ? ui.gapBox.hidden : true);
      else if (act === 'gap-cancel') toggleGapSubmit(false);
      else if (act === 'dock-side') { toggleCompassSheet(); }
      else if (act === 'sheet-handle') { /* handled by the handle's own pointer/keyboard handlers */ }
      else if (act === 'preview-voice') {
        unlockSpeech();
        speak("Hello, I'm Compass. I'm here to help you find true north on PolitiDex.");
        if (ui.profileStatus) ui.profileStatus.textContent = 'Playing voice preview…';
      }
    });

    if (ui.profile) {
      ui.profile.addEventListener('click', function (ev) {
        var seg = ev.target.closest && ev.target.closest('[data-co-roam]');
        if (!seg) return;
        var next = setRoamingMode(seg.getAttribute('data-co-roam'));
        if (ui.profileStatus) {
          ui.profileStatus.textContent = next === 'dock'
            ? 'Parked to Fixed Side-Dock. Click the side tab anytime to wake Compass.'
            : 'Active Roaming enabled — Compass will glide beside targets and yield when you scroll.';
        }
      });
      ui.profile.addEventListener('change', function (ev) {
        var t = ev.target;
        var key = t && t.getAttribute && t.getAttribute('data-p-setting');
        if (!key) return;
        var P_BOOLS = ['screenGuide', 'reducedMotion', 'voiceAutoSpeak', 'citeSources', 'largeText'];
        var patch = {};
        patch[key] = P_BOOLS.indexOf(key) !== -1 ? !!t.checked : t.value;
        writeSettings(patch);
        if (ui.profileStatus) ui.profileStatus.textContent = 'Saved on this device. ✓';
      });
    }

    if (ui.gapForm) {
      ui.gapForm.addEventListener('submit', function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        submitGapReport();
      });
    }

    ui.form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      unlockSpeech();
      sendText(ui.input.value);
    });
    ui.input.addEventListener('input', autoGrowInput);
    ui.input.addEventListener('focus', autoGrowInput);
    // Batch C: tuck the help link, profile link and budget line into a small
    // "More" disclosure so the controls fit one compact row.
    try {
      var livebar = ui.root.querySelector('.pdx-co-chat .pdx-co-livebar');
      if (livebar && !livebar.querySelector('.pdx-co-more')) {
        var more = doc.createElement('details');
        more.className = 'pdx-co-more';
        var sum = doc.createElement('summary');
        sum.textContent = 'More';
        sum.setAttribute('aria-label', 'More Compass options');
        var body = doc.createElement('div');
        body.className = 'pdx-co-more-body';
        more.appendChild(sum);
        more.appendChild(body);
        var moving = [livebar.querySelector('.pdx-co-settings-link'), livebar.querySelector('.pdx-co-gap-trigger'), livebar.querySelector('.pdx-co-budget')];
        var anchor = null;
        for (var mi = 0; mi < moving.length; mi++) {
          if (!moving[mi]) continue;
          if (!anchor) anchor = moving[mi];
        }
        if (anchor) livebar.insertBefore(more, anchor);
        else livebar.appendChild(more);
        for (var mj = 0; mj < moving.length; mj++) if (moving[mj]) body.appendChild(moving[mj]);
      }
    } catch (e) {}
    ui.input.addEventListener('blur', function () { setTimeout(autoGrowInput, 0); });
    ui.input.addEventListener('focus', function () {
      recogInputFocused = true;
      if (recog) {
        var activeR = recog;
        recog = null;
        try { activeR.onend = null; activeR.onresult = null; activeR.onerror = null; activeR.abort(); } catch (e) {}
      }
      scrollLogToBottom();
      setTimeout(syncDrawerToViewport, 250);
    });
    ui.input.addEventListener('blur', function () {
      recogInputFocused = false;
    });
    ui.input.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) { ev.preventDefault(); unlockSpeech(); sendText(ui.input.value); }
    });

    doc.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      if (ui && ui.gapBox && !ui.gapBox.hidden) { toggleGapSubmit(false); return; }
      if (introActive) { cancelIntro(true); return; }
      if (ui && (!ui.chat.hidden || !ui.welcome.hidden)) {
        if (controller && state !== 'idle') { try { controller.stopAndRevert(); } catch (e) {} }
        stopCompassSpeechForUser();
        sitBack();
      }
    });

    // Clicking away during the intro or an active walkthrough never blocks: it yields immediately.
    doc.addEventListener('pointerdown', function (ev) {
      if (introActive && !ui.root.contains(ev.target)) {
        cancelIntro(true);
      }
      if (walkthroughActive && Date.now() > programmaticClickUntil && (!ui || !ui.root || !ui.root.contains(ev.target))) {
        yieldActiveGlide();
      }
    }, true);
    doc.addEventListener('click', function (ev) {
      if (walkthroughActive && Date.now() > programmaticClickUntil && (!ui || !ui.root || !ui.root.contains(ev.target))) {
        yieldActiveGlide();
      }
    }, true);
    doc.addEventListener('keydown', function (ev) {
      if (walkthroughActive && ev && !ev.metaKey && !ev.ctrlKey && !ev.altKey) {
        yieldActiveGlide();
      }
    }, true);

    root.addEventListener('scroll', function () {
      if (pillEl) placePill();
      if (Date.now() <= programmaticScrollUntil) { dockScrollY = root.pageYOffset || 0; if (dockTarget) aimNeedleAt(dockTarget); }
      else if (dockTarget && Math.abs((root.pageYOffset || 0) - dockScrollY) > 48) { yieldActiveGlide(); }
      else if (dockTarget) { aimNeedleAt(dockTarget); }
    }, { passive: true });

    var touchStartX = 0, touchStartY = 0;
    doc.addEventListener('touchstart', function (ev) {
      if (!ev.touches || !ev.touches.length) return;
      touchStartX = ev.touches[0].clientX;
      touchStartY = ev.touches[0].clientY;
    }, { passive: true });
    doc.addEventListener('touchmove', function (ev) {
      if (!ev.touches || !ev.touches.length) return;
      if (ui && ui.root && ui.root.contains(ev.target)) return;
      if (!walkthroughActive && !dockTarget) return;
      var dx = Math.abs(ev.touches[0].clientX - touchStartX);
      var dy = Math.abs(ev.touches[0].clientY - touchStartY);
      if (dx > 24 || dy > 24) yieldActiveGlide();
    }, { passive: true });
    doc.addEventListener('focusin', function (ev) {
      var t = ev.target;
      if (!t || (ui && ui.root && ui.root.contains(t))) return;
      var tag = (t.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || t.isContentEditable) {
        yieldActiveGlide();
      }
    });
    root.addEventListener('scroll', function () { avoidCollisions(); }, { passive: true });
    setTimeout(avoidCollisions, 1200);
    setTimeout(avoidCollisions, 3000);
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
    applyRoamingMode();
    paintProfileView();
    var s = readSettings();
    ui.root.hidden = !s.floating;
    if (!s.floating) { cancelIntro(true); stopMic(true); stopSpeaking(); }
  }

  function mountOverlay() {
    if (pageKind() !== 'public') return null;
    if (!doc.body) return null;
    if (!buildOverlay()) return doc.getElementById(ROOT_ID);
    applyFloatingSetting();
    if (typeof bindUnifiedTopStrip === 'function') bindUnifiedTopStrip();
    setState('idle');
    keepReachableOverWelcome();
    maybeFirstVisit();
    if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
    try { ensureDockControls(); placeDockControls(); setTimeout(placeDockControls, 250); } catch (e) {}
    setTimeout(resumeAcrossPages, 400);
    setTimeout(resumeCompassInpageAction, 450);
    setTimeout(resumeGuidedAnswer, 320);
    setTimeout(resumeCompassPageNav, 350);
    setTimeout(resumeGuidedWalkthrough, 480);
    setTimeout(resumeHandsFreeCursor, 650);
    setInterval(function () {
      if (!ui) return;
      if (state === 'speaking' && !compassIsAudible()) setState('idle');
      else if (state === 'listening' && !microphoneIsCapturing()) setState('idle');
      else if (state === 'idle' && microphoneIsCapturing()) setState('listening');
      if (ui.status) {
        var label = String(ui.status.textContent || '');
        if ((/^Listening/.test(label) && !microphoneIsCapturing()) ||
            (/^Speaking/.test(label) && !compassIsAudible())) ui.status.textContent = 'Ready';
      }
    }, 250);
    mountBillExplainerChip();
    setTimeout(speakCarriedReplyOnArrival, 500);
    try {
      var requestedTourAt = ss() && ss().getItem('pdx_compass_requested_tour');
      if (requestedTourAt) {
        ss().removeItem('pdx_compass_requested_tour');
        if (Date.now() - Number(requestedTourAt) < 60000) {
          setTimeout(function () { requestWelcomeTour('Show me around'); }, 1200);
        }
      }
    } catch (e) {}
    watchWelcomeExtras();
    return ui.root;
  }


  /* ══ Cross-page guided loop + chat continuity ═══════════════════════════════
     Compass's conversation and active guided flow survive page navigations
     (chat → /find set ZIP → /reps) until the visitor explicitly taps
     "Stop Compass". Guided state lives in sessionStorage
     pdx_compass_guided_flow_v1; chat history stays in localStorage CHAT_KEY. */
  var GUIDED_KEY = 'pdx_compass_guided_flow_v1';
  var CHAT_OPEN_KEY = 'pdx_compass_chat_open_v1';
  var LOC_KEY = 'politidex_voter_location';
  var FIND_GUIDE_LINE = "Let's confirm your location — tap Detect or type your ZIP code";
  var REPS_RESUME_LINE = "Your districts are set — here are your reps. Let's pick up right where we left off.";
  var WELCOME_BACK_LINE = "Welcome back! Pick a direction, or ask Compass anything.";

  function readGuided() {
    try { var raw = ss() && ss().getItem(GUIDED_KEY); var o = raw ? JSON.parse(raw) : null; return o && o.active ? o : null; } catch (e) { return null; }
  }
  function writeGuided(o) { try { var st = ss(); if (st) st.setItem(GUIDED_KEY, JSON.stringify(o)); } catch (e) {} }
  function clearGuided() { try { var st = ss(); if (st) st.removeItem(GUIDED_KEY); } catch (e) {} }
  function markChatSessionOpen(v) { try { var st = ss(); if (!st) return; if (v) st.setItem(CHAT_OPEN_KEY, '1'); else st.removeItem(CHAT_OPEN_KEY); } catch (e) {} }
  // Compass fix #7 modal: remember that the visitor minimized Compass, so the
  // next page keeps the minimized dock instead of reopening the full chat.
  var MINIMIZED_KEY = 'pdx_compass_minimized_v1';
  // ── Bottom-sheet minimize (Colt, Jan 1 2027 videos) ─────────────────────
  // Minimize keeps the chat as a small bottom panel instead of closing it, so
  // the handle and the Expand button stay reachable, and speech keeps playing.
  var compassSheetMinimized = false;
  function compassSheetIsMinimized() { return compassSheetMinimized; }
  function setCompassSheetMinimized(v) {
    if (!ui || !ui.chat) return;
    v = !!v;
    if (v && ui.chat.hidden) return;
    compassSheetMinimized = v;
    ui.root.setAttribute('data-sheet', v ? 'minimized' : 'expanded');
    ui.chat.classList.toggle('pdx-co-sheet-minimized', v);
    markCompassMinimized(v);
    if (!v) { try { clearCompassUnreadReply(); } catch (e) {} }
    syncSheetControls();
    try { syncPageScrollLock(); } catch (e2) {}
    try { syncCompassMinimizedActivity(); } catch (e3) {}
  }
  function toggleCompassSheet() {
    if (!ui || !ui.chat || ui.chat.hidden) return;
    setCompassSheetMinimized(!compassSheetMinimized);
  }
  function syncSheetControls() {
    if (!ui || !ui.root) return;
    var min = compassSheetMinimized;
    var label = min ? 'Expand' : 'Minimize';
    var title = min ? 'Expand Compass to full-screen chat' : 'Minimize Compass to the bottom panel';
    Array.prototype.forEach.call(ui.root.querySelectorAll('.pdx-co-minimize'), function (b) {
      var lab = b.querySelector('.pdx-co-minimize-label');
      if (lab) lab.textContent = label;
      b.setAttribute('aria-label', label + ' Compass');
      b.setAttribute('title', title);
      b.setAttribute('aria-expanded', min ? 'false' : 'true');
      b.classList.toggle('is-expand', min);
    });
    Array.prototype.forEach.call(ui.root.querySelectorAll('.pdx-co-sheet-handle'), function (h) {
      h.setAttribute('aria-label', title);
      h.setAttribute('aria-expanded', min ? 'false' : 'true');
    });
  }
  function bindCompassSheetHandle() {
    if (!ui || !ui.chat) return;
    var handle = ui.chat.querySelector('.pdx-co-sheet-handle');
    if (!handle || handle.getAttribute('data-bound') === '1') return;
    handle.setAttribute('data-bound', '1');
    var startY = 0, dy = 0, dragging = false, moved = false, pid = null;
    handle.addEventListener('pointerdown', function (ev) {
      dragging = true; moved = false; dy = 0;
      startY = ev.clientY; pid = ev.pointerId;
      try { handle.setPointerCapture(pid); } catch (e) {}
      ui.chat.classList.add('pdx-co-sheet-dragging');
    });
    handle.addEventListener('pointermove', function (ev) {
      if (!dragging) return;
      dy = ev.clientY - startY;
      if (Math.abs(dy) > 6) moved = true;
      var shift = compassSheetMinimized ? Math.min(0, dy) : Math.max(0, dy);
      ui.chat.style.transform = 'translateY(' + Math.round(shift) + 'px)';
    });
    function end(ev) {
      if (!dragging) return;
      dragging = false;
      ui.chat.classList.remove('pdx-co-sheet-dragging');
      ui.chat.style.transform = '';
      if (!moved) { toggleCompassSheet(); return; }
      if (!compassSheetMinimized && dy > 48) setCompassSheetMinimized(true);
      else if (compassSheetMinimized && dy < -48) setCompassSheetMinimized(false);
    }
    handle.addEventListener('pointerup', end);
    handle.addEventListener('pointercancel', end);
    handle.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); toggleCompassSheet(); }
    });
  }

  function markCompassMinimized(v) {
    if (v) { try { cancelIntro(true); } catch (e) {} }
    try { var st = ss(); if (!st) return; if (v) st.setItem(MINIMIZED_KEY, '1'); else st.removeItem(MINIMIZED_KEY); } catch (e) {}
  }
  function compassMinimized() { try { return !!(ss() && ss().getItem(MINIMIZED_KEY) === '1'); } catch (e) { return false; } }
  function chatSessionOpen() { try { return !!(ss() && ss().getItem(CHAT_OPEN_KEY) === '1'); } catch (e) { return false; } }
  function hasSavedChat() { try { var raw = ss() && ss().getItem(CHAT_KEY); var a = raw ? JSON.parse(raw) : null; return Array.isArray(a) && a.length > 0; } catch (e) { return false; } }
  function currentPath() { return String((root.location && root.location.pathname) || '/').toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/'; }
  function savedLocation() { try { var raw = ls() && ls().getItem(LOC_KEY); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
  function syncStopButton() {
    if (!ui) return;
    var b = ui.root.querySelector('.pdx-co-stop-compass');
    if (b) b.hidden = !(readGuided() || chatSessionOpen());
  }
  function stopCompassGuide() {
    stopCompassSpeechForUser();
    clearGuided();
    markChatSessionOpen(false);
    hideGuidePrompt();
    syncStopButton();
    sitBack();
  }
  var TOPIC_INTENT_PATTERNS = [
    { key: 'public_lands', re: /\b(public lands?|blm|national parks?|national monuments?|federal lands?|forest service|land transfer|sell(ing)? public land)\b/i },
    { key: 'epstein_files_transparency', re: /\b(epstein|client list|epstein files?|epstein transparency)\b/i },
    { key: 'medicaid_cuts', re: /\b(medicaid|medicaid cuts?)\b/i },
    { key: 'healthcare', re: /\b(health ?care|health insurance|drug prices?|prescription|pharma|medical bills?|hospitals?|aca|obamacare)\b/i },
    { key: 'immigration', re: /\b(immigration|border|deport|asylum|migrants?|visas?)\b/i },
    { key: 'economy', re: /\b(economy|inflation|cost of living|groceries|jobs|wages|tariffs?)\b/i },
    { key: 'guns', re: /\b(guns?|second amendment|2a|firearms?|background checks?)\b/i },
    { key: 'abortion', re: /\b(abortion|reproductive|roe|pro-life|pro-choice)\b/i },
    { key: 'energy', re: /\b(energy|oil|gas|solar|nuclear|climate|utilities|power bill|electricity)\b/i },
    { key: 'education', re: /\b(education|schools?|teachers?|vouchers?|student loans?)\b/i },
    { key: 'taxes', re: /\b(tax|taxes|tax cuts?|irs)\b/i },
    { key: 'housing', re: /\b(housing|rent|mortgage|home prices?|affordable housing)\b/i },
    { key: 'term_limits', re: /\b(term limits?)\b/i },
    { key: 'stock_trading_ban', re: /\b(stock trading|insider trading|congress.*stocks?)\b/i },
    { key: 'campaign_finance', re: /\b(campaign finance|lobbying|dark money|pac|super pac|citizens united)\b/i },
    { key: 'social_security', re: /\b(social security|medicare|retirement)\b/i },
    { key: 'foreign_policy', re: /\b(foreign policy|ukraine|israel|gaza|nato|china|taiwan|iran|war)\b/i },
    { key: 'free_speech', re: /\b(free speech|censorship|first amendment)\b/i },
    { key: 'voting_rights', re: /\b(voting rights?|voter id|elections?|gerrymander|ballot access)\b/i }
  ];

  function detectClientZip(text) {
    var m = String(text || '').match(/\b(\d{5})(?:-\d{4})?\b/);
    return m ? m[1] : '';
  }

  function detectTopicIntent(text) {
    var raw = String(text || '').trim();
    if (!raw) return '';
    try {
      var im = root.ISSUE_MAP;
      if (im && typeof im === 'object') {
        var low = raw.toLowerCase();
        var keys = Object.keys(im);
        for (var k = 0; k < keys.length; k++) {
          var key = keys[k];
          var lbl = String((im[key] && im[key].label) || '').toLowerCase();
          if (lbl && lbl.length >= 4 && low.indexOf(lbl) !== -1) return key;
          if (low.indexOf(key.replace(/_/g, ' ')) !== -1) return key;
        }
      }
    } catch (e) {}
    for (var i = 0; i < TOPIC_INTENT_PATTERNS.length; i++) {
      if (TOPIC_INTENT_PATTERNS[i].re.test(raw)) return TOPIC_INTENT_PATTERNS[i].key;
    }
    return '';
  }

  function rememberGuidedTurn(text, visitorLoc) {
    var prev = readGuided() || {};
    var zip = (visitorLoc && visitorLoc.zip) ? String(visitorLoc.zip) : (detectClientZip(text) || prev.zip || '');
    var topicKey = detectTopicIntent(text) || prev.topicKey || '';
    var isBareZip = /^\s*(my\s+zip(\s+code)?\s*(is)?\s*)?\d{5}\s*$/i.test(String(text || ''));
    var question = (!isBareZip && String(text || '').trim()) ? String(text).trim() : (prev.question || prev.lastQuery || '');
    var nextLoc = visitorLoc || prev.visitorLocation || null;
    if (zip || topicKey || prev.active) {
      writeGuided({
        active: true,
        step: prev.step || (currentPath() === '/reps' ? 'reps' : 'chat'),
        lastQuery: question,
        question: question,
        topicKey: topicKey,
        zip: zip,
        liveVoice: !!(voiceLoop || prev.liveVoice),
        visitorLocation: nextLoc,
        at: Date.now()
      });
      syncStopButton();
    }
    if (zip && currentPath() === '/find') {
      try {
        var inp = doc.getElementById('pdx-map-search-input');
        if (inp && inp.value !== zip) {
          inp.value = zip;
          if (typeof root.pdxMapSearchAddress === 'function') root.pdxMapSearchAddress();
        }
      } catch (e) {}
    }
  }

  function enrichFindHref(href) {
    var raw = String(href || '');
    if (!/^\/find(\.html)?([?#\/]|$)/i.test(raw)) return raw;
    var g = readGuided();
    var zip = (g && g.zip) || detectClientZip(lastUserQuery()) || '';
    var topic = (g && g.topicKey) || detectTopicIntent(lastUserQuery()) || '';
    if (!zip && !topic) return raw;
    try {
      var hashIdx = raw.indexOf('#');
      var hash = hashIdx >= 0 ? raw.slice(hashIdx) : '';
      var baseAndQ = hashIdx >= 0 ? raw.slice(0, hashIdx) : raw;
      var qIdx = baseAndQ.indexOf('?');
      var base = qIdx >= 0 ? baseAndQ.slice(0, qIdx) : baseAndQ;
      var sp = new URLSearchParams(qIdx >= 0 ? baseAndQ.slice(qIdx + 1) : '');
      if (zip && !sp.get('zip')) sp.set('zip', zip);
      if (topic && !sp.get('topic')) sp.set('topic', topic);
      var qs = sp.toString();
      return base + (qs ? '?' + qs : '') + hash;
    } catch (e) { return raw; }
  }

  function startGuidedFlow(step, lastQuery) {
    var prev = readGuided() || {};
    var zip = detectClientZip(lastQuery) || prev.zip || '';
    var topicKey = detectTopicIntent(lastQuery) || prev.topicKey || '';
    var isBareZip = /^\s*(my\s+zip(\s+code)?\s*(is)?\s*)?\d{5}\s*$/i.test(String(lastQuery || ''));
    var question = (!isBareZip && String(lastQuery || '').trim()) ? String(lastQuery).trim() : (prev.question || prev.lastQuery || '');
    writeGuided({
      active: true,
      step: step || 'set-location',
      lastQuery: question,
      question: question,
      topicKey: topicKey,
      zip: zip,
      liveVoice: !!(voiceLoop || prev.liveVoice),
      visitorLocation: prev.visitorLocation || null,
      at: Date.now()
    });
    markChatSessionOpen(true);
    syncStopButton();
  }

  var guidePromptEl = null;
  function hideGuidePrompt() { if (guidePromptEl) guidePromptEl.hidden = true; }
  function showGuidePrompt(text) {
    if (!guidePromptEl) {
      guidePromptEl = doc.createElement('div');
      guidePromptEl.className = 'pdx-co-guide-prompt';
      guidePromptEl.id = 'pdx-compass-guide-prompt';
      guidePromptEl.setAttribute('role', 'status');
      guidePromptEl.innerHTML = '<span class="pdx-co-guide-prompt-badge">Compass</span><span class="pdx-co-guide-prompt-text"></span>' +
        '<button type="button" class="pdx-co-guide-prompt-stop" data-guide="stop">Stop Compass</button>';
      guidePromptEl.addEventListener('click', function (ev) {
        var b = ev.target.closest && ev.target.closest('[data-guide="stop"]');
        if (b) { ev.preventDefault(); stopCompassGuide(); }
      });
      doc.body.appendChild(guidePromptEl);
    }
    guidePromptEl.querySelector('.pdx-co-guide-prompt-text').textContent = text;
    guidePromptEl.hidden = false;
  }

  function lastUserQuery() {
    try {
      if (!ui || !ui.log) return '';
      var us = ui.log.querySelectorAll('.pdx-co-msg-user');
      return us.length ? us[us.length - 1].textContent : '';
    } catch (e) { return ''; }
  }

  // Any link to Voting Location (/find) tapped while Compass is in a conversation
  // starts (or continues) the guided location loop.
  doc.addEventListener('click', function (ev) {
    try {
      var a = ev.target && ev.target.closest && ev.target.closest('a[href]');
      if (!a) return;
      var href = a.getAttribute('href') || '';
      if (!/^\/find(\.html)?([?#/]|$)/.test(href)) return;
      var inChat = ui && ui.root.getAttribute('data-mode') === 'chat';
      if (inChat || chatSessionOpen() || readGuided()) {
        startGuidedFlow('set-location', lastUserQuery());
        var enriched = enrichFindHref(href);
        if (enriched !== href) a.setAttribute('href', enriched);
      }
    } catch (e) {}
  }, true);
  // Stage-direction nav cues to /find count too.

  function resumeAcrossPages() {
    if (!ui) return;
    var path = currentPath();
    var g = readGuided();
    var onFind = path === '/find';
    var onReps = path === '/reps';
    if (g && onFind) {
      restoreChat();
      var findZip = g.zip || '';
      var findLine = findZip
        ? ('Looking up ZIP ' + findZip + (g.topicKey ? ' for ' + topicLabel(g.topicKey) : '') + ' — confirm your districts to see your reps.')
        : FIND_GUIDE_LINE;
      showGuidePrompt(findLine);
      if (typeof setTopStripLine === 'function') setTopStripLine(findLine);
      if (findZip) {
        var fTries = 0;
        (function fillFindZip() {
          var inp = doc.getElementById('pdx-map-search-input');
          if (!inp && fTries++ < 25) { setTimeout(fillFindZip, 150); return; }
          if (inp && !inp.value) {
            inp.value = findZip;
            try { if (typeof root.pdxMapSearchAddress === 'function') root.pdxMapSearchAddress(); } catch (e) {}
          }
        })();
      }
      syncStopButton();
      return;
    }
    if (onReps) {
      var urlTopic = '';
      try { urlTopic = new URLSearchParams((root.location && root.location.search) || '').get('topic') || ''; } catch (e) {}
      if (!g && urlTopic) {
        g = { active: true, step: 'reps', topicKey: urlTopic, question: '', lastQuery: '', at: Date.now() };
        writeGuided(g);
      }
    }
    if (g && onReps) {
      var loc = savedLocation();
      var confirmed = false;
      try { confirmed = !!(ss() && ss().getItem('pdx_finder_confirm') === '1'); } catch (e) {}
      if (loc || confirmed || g.step === 'set-location' || g.step === 'reps' || g.topicKey) {
        showChat({ focus: false });
        var topicKey = g.topicKey || detectTopicIntent(g.question || g.lastQuery || '');
        var topicLine = topicKey
          ? ('Your reps are loaded — tap any rep below to jump straight to their ' + topicLabel(topicKey) + ' Word vs. Action record, or step through them on the page.')
          : REPS_RESUME_LINE;
        var already = false;
        try { var kids = ui.log.children; already = kids.length && kids[kids.length - 1].textContent === topicLine; } catch (e) {}
        if (!already) appendMessage('compass', topicLine);
        writeGuided({
          active: true,
          step: 'reps',
          lastQuery: g.lastQuery || '',
          question: g.question || g.lastQuery || '',
          topicKey: topicKey,
          zip: g.zip || '',
          liveVoice: !!g.liveVoice,
          visitorLocation: g.visitorLocation || null,
          at: Date.now()
        });
        if (typeof setTopStripLine === 'function') setTopStripLine(topicLine);
        scheduleRepsIssueGuide(topicKey, g);
        syncStopButton();
        return;
      }
    }
    // Compass fix #7: the redundant "Compass is still with you" popup is gone.
    // The top caption strip + dock already show Compass is with the visitor.
    if (g && !onFind) hideGuidePrompt();
    // Conversation left open on the previous page → reopen it with full history.
    if (!g && chatSessionOpen() && hasSavedChat() && ui.root.getAttribute('data-mode') !== 'chat' && !welcomeOpen() &&
        !compassMinimized() &&
        !(pageNavArrived || compassPageNavWantsCollapsed() || readCompassPageNavHandoff(false))) {
      showChat({ focus: false });
    }
    if (compassMinimized()) {
      try { ensureDockControls(); placeDockControls(); } catch (e) {}
    }
    syncStopButton();
  }

  function buildRepIssueHref(pid, topicKey) {
    var base = '/p/' + encodeURIComponent(String(pid || '').trim());
    return topicKey ? base + '?issue=' + encodeURIComponent(String(topicKey).trim()) : base;
  }

  function collectRepsFromPage(guided) {
    var out = [];
    var seen = {};
    try {
      var rows = doc.querySelectorAll('.wrm-repcard .wrm-row, .wrm-row');
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        if (r.classList.contains('wrm-row--unresolved')) continue;
        var href = r.getAttribute('href') || '';
        var pm = href.match(/\/p\/([^/?#]+)/);
        var pid = (pm && decodeURIComponent(pm[1])) || r.getAttribute('data-pid') || '';
        var nameEl = r.querySelector('.wrm-rowname');
        var seatEl = r.querySelector('.wrm-rowlevel') || r.querySelector('.wrm-rowsub');
        var name = nameEl ? String(nameEl.textContent || '').trim() : '';
        var seat = seatEl ? String(seatEl.textContent || '').trim() : '';
        var rk = r.getAttribute('data-rk') || '';
        if (!name || (!pid && !rk)) continue;
        var key = pid || rk;
        if (seen[key]) continue;
        seen[key] = true;
        out.push({ pid: pid, name: name, seat: seat, rk: rk, cardEl: r.closest('.wrm-repcard') || r });
      }
    } catch (e) {}
    if (!out.length && guided && guided.visitorLocation && Array.isArray(guided.visitorLocation.reps)) {
      guided.visitorLocation.reps.forEach(function (r) {
        if (!r || !r.id || !r.name || seen[r.id]) return;
        seen[r.id] = true;
        out.push({ pid: r.id, name: r.name, seat: r.seat || 'Representative', rk: '', cardEl: null });
      });
    }
    return out;
  }

  function renderRepsIssueGuide(topicKey, guided) {
    if (!ui || !ui.log) return false;
    var reps = collectRepsFromPage(guided);
    if (!reps.length) return false;
    var guideKey = (topicKey || 'all') + ':' + reps.map(function (r) { return r.pid || r.rk; }).join(',');
    var existing = ui.log.querySelector('[data-reps-guide="' + guideKey + '"]');
    if (existing) return true;
    var old = ui.log.querySelector('.pdx-co-reps-guide');
    if (old && old.parentNode) old.parentNode.removeChild(old);

    var box = doc.createElement('div');
    box.className = 'pdx-co-msg pdx-co-msg-system pdx-co-reps-guide';
    box.setAttribute('data-reps-guide', guideKey);

    var head = doc.createElement('div');
    head.className = 'pdx-co-reps-guide-head';
    var title = doc.createElement('span');
    title.className = 'pdx-co-reps-guide-title';
    title.textContent = topicKey ? 'Jump straight to each rep’s record' : 'Step through your reps';
    head.appendChild(title);

    if (topicKey) {
      var badge = doc.createElement('span');
      badge.className = 'pdx-co-reps-guide-topic';
      badge.textContent = topicLabel(topicKey);
      try {
        var ic = root.PDXIssueColors;
        var col = ic && (typeof ic.forKey === 'function' ? ic.forKey(topicKey) : (typeof ic.color === 'function' ? ic.color(topicKey) : ''));
        if (col) badge.style.setProperty('--pdx-topic-color', col);
      } catch (e) {}
      head.appendChild(badge);
    }
    box.appendChild(head);

    var list = doc.createElement('div');
    list.className = 'pdx-co-reps-guide-list';
    var activeIdx = 0;

    function spotRep(idx) {
      if (!reps.length) return;
      activeIdx = (idx + reps.length) % reps.length;
      var items = list.querySelectorAll('.pdx-co-reps-guide-item');
      for (var k = 0; k < items.length; k++) items[k].classList.toggle('is-active', k === activeIdx);
      var stepEl = box.querySelector('.pdx-co-reps-guide-step');
      if (stepEl) stepEl.textContent = 'Rep ' + (activeIdx + 1) + ' of ' + reps.length;
      var target = reps[activeIdx];
      if (target && target.cardEl) {
        highlightTarget(target.cardEl, target.name);
      }
    }

    reps.forEach(function (rep, idx) {
      var item = doc.createElement('div');
      item.className = 'pdx-co-reps-guide-item' + (idx === 0 ? ' is-active' : '');
      var meta = doc.createElement('div');
      meta.className = 'pdx-co-reps-guide-meta';
      var nm = doc.createElement('span');
      nm.className = 'pdx-co-reps-guide-name';
      nm.textContent = rep.name;
      var st = doc.createElement('span');
      st.className = 'pdx-co-reps-guide-seat';
      st.textContent = rep.seat || 'Representative';
      meta.appendChild(nm);
      meta.appendChild(st);
      item.appendChild(meta);

      var btns = doc.createElement('div');
      btns.className = 'pdx-co-reps-guide-btns';
      if (rep.cardEl) {
        var spotBtn = doc.createElement('button');
        spotBtn.type = 'button';
        spotBtn.className = 'pdx-co-reps-guide-spot';
        spotBtn.textContent = 'Show';
        spotBtn.addEventListener('click', function () { spotRep(idx); });
        btns.appendChild(spotBtn);
      }
      if (rep.pid) {
        var openA = doc.createElement('a');
        openA.className = 'pdx-co-reps-guide-open';
        openA.href = buildRepIssueHref(rep.pid, topicKey);
        openA.textContent = topicKey ? 'Issue record →' : 'Profile →';
        btns.appendChild(openA);
      }
      item.appendChild(btns);
      list.appendChild(item);
    });
    box.appendChild(list);

    if (reps.length > 1 && reps.some(function (r) { return !!r.cardEl; })) {
      var nav = doc.createElement('div');
      nav.className = 'pdx-co-reps-guide-nav';
      var prevB = doc.createElement('button');
      prevB.type = 'button';
      prevB.className = 'pdx-co-reps-guide-spot';
      prevB.textContent = '‹ Prev rep';
      prevB.addEventListener('click', function () { spotRep(activeIdx - 1); });
      var stepTxt = doc.createElement('span');
      stepTxt.className = 'pdx-co-reps-guide-step';
      stepTxt.textContent = 'Rep 1 of ' + reps.length;
      var nextB = doc.createElement('button');
      nextB.type = 'button';
      nextB.className = 'pdx-co-reps-guide-spot';
      nextB.textContent = 'Next rep ›';
      nextB.addEventListener('click', function () { spotRep(activeIdx + 1); });
      nav.appendChild(prevB);
      nav.appendChild(stepTxt);
      nav.appendChild(nextB);
      box.appendChild(nav);
    }

    ui.log.appendChild(box);
    scrollLogToBottom();
    return true;
  }

  function scheduleRepsIssueGuide(topicKey, guided) {
    var tries = 0;
    (function poll() {
      if (renderRepsIssueGuide(topicKey, guided)) return;
      if (tries++ < 20) setTimeout(poll, 200);
    })();
  }

  /* ── Welcome extras: welcome back line + small Ask Compass link ─────────────────────── */
  var welcomeExtrasDone = false;
  var returningAtLoad = welcomed();
  function welcomeCard() {
    return doc.querySelector('#pdx-first-visit-coach .pdxfc-card') || doc.querySelector('#pdx-welcome-overlay .pdx-co-welcome, #pdx-welcome-overlay [role="dialog"]') || doc.getElementById('pdx-welcome-overlay');
  }
  function showWelcomeBack(card) {
    if (!card || card.querySelector('.pdx-co-welcome-back')) return;
    var el = doc.createElement('p');
    el.className = 'pdx-co-welcome-back';
    el.setAttribute('role', 'status');
    el.textContent = WELCOME_BACK_LINE;
    var title = card.querySelector('.pdxfc-title, h2');
    if (title && title.parentNode) title.parentNode.insertBefore(el, title.nextSibling);
    else card.insertBefore(el, card.firstChild);
    if (typeof setTopStripLine === 'function' && !tourActive) setTopStripLine('Welcome back!');
    try {
      var st = readSettings();
      if (!tourActive && st.voiceAutoSpeak && st.voicePreset !== 'text_only' && !voiceMuted() && clipUnlocked) {
        speak('Welcome back! Pick a direction, or ask me anything.');
      }
    } catch (e) {}
  }
  // A small way back to Compass for a reader who skipped the Compass card.
  function showAskCompassLink() {
    var card = welcomeCard();
    if (!card || card.querySelector('.pdx-co-ask-compass')) return;
    var b = doc.createElement('button');
    b.type = 'button';
    b.className = 'pdx-co-ask-compass';
    b.textContent = 'Ask Compass';
    b.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      try {
        var coach = root.PDXCoach;
        if (coach && typeof coach._close === 'function') coach._close('skip');
      } catch (e) {}
      try { showChat({ focus: true }); } catch (e) {}
    });
    var tiles = card.querySelector('.pdxfc-tiles');
    if (tiles && tiles.parentNode) tiles.parentNode.insertBefore(b, tiles);
    else card.appendChild(b);
  }
  function welcomeExtras() {
    if (welcomeExtrasDone || !welcomeOpen()) return;
    var card = welcomeCard();
    if (!card) return;
    welcomeExtrasDone = true;
    if (returningAtLoad && VISIT_KIND === 'lapsed') showWelcomeBack(card);
    if (heroSkipped) showAskCompassLink();
  }
  function watchWelcomeExtras() {
    var tries = 0;
    var t = setInterval(function () {
      tries++;
      welcomeExtras();
      if (welcomeExtrasDone || tries > 80) clearInterval(t);
    }, 250);
  }

  // A tier-tab action carried across navigation is known before the profile's
  // hash jump runs, so mark the landing early and let that jump stand down.
  function markTierLandingFromHandoff() {
    try {
      var st = ss();
      var raw = st && st.getItem('pdx_compass_inpage_action_v1');
      if (!raw) return;
      var o = JSON.parse(raw);
      if (o && o.action && o.action.id === 'person_wva_tier' && (!o.at || Date.now() - o.at < 60000)) {
        root._pdxCompassTierLandingUntil = Date.now() + 25000;
      }
    } catch (e) {}
  }
  try { markTierLandingFromHandoff(); } catch (e) {}

  function boot() {
    var kind = pageKind();
    if (kind === 'compass') { mountSettingsPanel(); return; }
    if (kind === 'admin') return;
    mountOverlay();
  }


  /* ══ Compass male neural voice clips + live interactive 4-tab tour ═══════════
     Scripted lines (intro + four-tab tour) play pre-rendered MP3 clips in a
     warm male neural voice (assets/compass-audio/*.mp3) — instant on mobile,
     no per-visit API cost. Dynamic chat replies keep speechSynthesis, now with
     a male-voice preference. "Show me the four tabs" is handled client-side:
     the Welcome modal stays open and the Compass emblem glides to each of the
     four Welcome tiles in turn, narrating with the matching clip and a
     karaoke-style caption bubble. */
  var CLIP_BASE = '/assets/compass-audio/';
  var CLIP_VERSION = '?v=andrew-7'; // cache-bust so phones never replay a stale cached clip (andrew-7: Colt-approved "Po-lit-e-Dex" intro + handoff)
  var CLIP_TEXT = {
    'intro': "Hey, I'm Compass — welcome to PolitiDex. Tap to let Compass introduce PolitiDex and I'll walk you through the four places to start, or ask me anything.",
    'tour-record': "Explore the Record. Dive into the politicians who represent you, brush up on the bills, and see the legislation and laws that actually govern you.",
    'tour-ballot': "Ballot and Location. Want to know who represents you? Click here to pull up your exact ballot and compare your reps side by side.",
    'tour-people': "Over here is Join the People. Set your own stances on the issues that matter — the more stances you add, the clearer it becomes which reps actually align with your views and have your best interest.",
    'tour-district': "District Voice — where verified constituents speak up, organize locally, and reach their representatives directly.",
    'tour-outro': "That's the tour. Pick any of the four to get started, or ask me anything.",
    'handoff': "I'm your AI guide for PolitiDex — now you can unmute your mic anytime to talk with me whenever you're ready."
  };
  var CLIP_SECONDS = { 'intro': 9.4, 'handoff': 5.8, 'tour-record': 8.6, 'tour-ballot': 7.4, 'tour-people': 10.4, 'tour-district': 7.0, 'tour-outro': 4.4 };
  var compassPaused = false;
  // Compass fix #7 modal: Connect / Disconnect is the Compass voice session on/off.
  // Disconnected = Compass is not doing anything (no speaking, no listening).
  // The visitor's mic mute flag is never changed by Connect / Disconnect.
  var compassDisconnected = false;
  var disconnectedLoopWasOn = false;
  function compassSessionDisconnected() { return !!compassDisconnected; }
  var MIC_MUTED_KEY = 'pdx_compass_mic_muted_v1';
  var clipEl = null;
  var clipSeq = 0;
  var clipActive = null; // { key, onEnd, onBlocked, started }
  var clipUnlocked = false;
  var preloadedClips = false;

  // Honest initial mic state: every fresh page load starts with the mic OFF until
  // the visitor explicitly taps the mic (or Talk) to unmute and start listening.
  // Previously an unset/cleared stored flag rendered the mic as "on" (gold) even
  // though SpeechRecognition had never started and no mic permission was asked.
  var micSessionUnmuted = false;
  try { if (ls() && ls().getItem(MIC_MUTED_KEY) !== '1') ls().setItem(MIC_MUTED_KEY, '1'); } catch (e) {}
  function micMuted() {
    if (!micSessionUnmuted) return true;
    try { return !!(ls() && ls().getItem(MIC_MUTED_KEY) === '1'); } catch (e) { return false; }
  }
  function setMicMuted(v) { if (!v) micSessionUnmuted = true; try { var s = ls(); if (!s) return; if (v) s.setItem(MIC_MUTED_KEY, '1'); else s.removeItem(MIC_MUTED_KEY); } catch (e) {} }

  function ensureClipEl() {
    if (clipEl || typeof root.Audio !== 'function') return clipEl;
    try {
      clipEl = new root.Audio();
      clipEl.preload = 'auto';
      clipEl.setAttribute('playsinline', '');
    } catch (e) { clipEl = null; }
    return clipEl;
  }
  function preloadClips() {
    if (preloadedClips) return;
    preloadedClips = true;
    try {
      Object.keys(CLIP_TEXT).forEach(function (k) {
        var a = new root.Audio();
        a.preload = 'auto';
        a.src = CLIP_BASE + k + '.mp3' + CLIP_VERSION;
        try { a.load(); } catch (e) {}
      });
    } catch (e) {}
  }

  /* Stop any playing clip. Does not fire its onEnd. */
  function stopClip() {
    clipSeq++;
    clipActive = null;
    compassPaused = false;
    if (clipEl) {
      try { clipEl.onplaying = null; clipEl.ontimeupdate = null; clipEl.onended = null; clipEl.onerror = null; } catch (e) {}
      try { clipEl.pause(); } catch (e) {}
    }
  }
  function clipIsPlaying() { return !!(clipActive && clipActive.started && clipEl && !clipEl.paused); }

  function pauseCompassPlayback() {
    var didPause = false;
    if (andrewBufferSource && unlockCtx && unlockCtx.state === 'running') {
      try { unlockCtx.suspend(); didPause = true; } catch (e) {}
    }
    if (clipActive && clipEl && !clipEl.paused) {
      try { clipEl.pause(); } catch (e) {}
      karaokeStopTimers();
      clearTourAdvance();
      didPause = true;
    } else if (tourActive) {
      karaokeStopTimers();
      clearTourAdvance();
      didPause = true;
    }
    if (andrewIsPlaying()) {
      try { andrewEl.pause(); } catch (e) {}
      didPause = true;
    }
    if (root.speechSynthesis && root.speechSynthesis.speaking) {
      try {
        if (typeof root.speechSynthesis.pause === 'function') root.speechSynthesis.pause();
        else root.speechSynthesis.cancel();
      } catch (e) {}
      didPause = true;
    }
    if (turnAckState && turnAckState.audio && !turnAckState.audio.paused && !turnAckState.done) {
      try { turnAckState.audio.pause(); didPause = true; } catch (eAck) {}
    }
    if (didPause) {
      compassPaused = true;
      syncDockControls();
    }
    return didPause;
  }

  function resumeCompassPlayback() {
    if (!compassPaused) return false;
    compassPaused = false;
    if (unlockCtx && unlockCtx.state === 'suspended' && unlockCtx.resume) {
      try {
        var resumeCtx = unlockCtx.resume();
        if (resumeCtx && resumeCtx.catch) resumeCtx.catch(function () {});
      } catch (e) {}
    }
    if (clipActive && clipEl && clipEl.paused) {
      try {
        var p = clipEl.play();
        if (p && p.catch) p.catch(function () {});
      } catch (e) {}
      karaokeTick(clipActive);
    } else if (tourActive && tourClipKey && !tourEnding) {
      tourSpeak(tourClipKey, tourSeq);
    }
    if (!andrewBufferSource && andrewActive && andrewEl && andrewEl.paused && !andrewEl.ended && andrewEl.src && !/^data:/.test(andrewEl.src)) {
      try { var ap = andrewEl.play(); if (ap && ap.then) ap.then(function () { setState('speaking'); }, function () { setState('idle'); }); } catch (e) {}
    }
    if (turnAckState && turnAckState.audio && turnAckState.audio.paused && !turnAckState.done) {
      try { var ackP = turnAckState.audio.play(); if (ackP && ackP.catch) ackP.catch(function () {}); } catch (eAck) {}
    }
    if (root.speechSynthesis && root.speechSynthesis.paused && typeof root.speechSynthesis.resume === 'function') {
      try { root.speechSynthesis.resume(); } catch (e) {}
    }
    syncDockControls();
    return true;
  }

  function isCompassTalkingOrPaused() {
    return !!(compassPaused || clipIsPlaying() || tourActive || state === 'speaking' || (root.speechSynthesis && root.speechSynthesis.speaking));
  }

  function toggleCompassPause() {
    if (compassPaused) return resumeCompassPlayback();
    if (miniTourActive) stopMiniPageTour(false);
    if (isCompassTalkingOrPaused()) return pauseCompassPlayback();
    return toggleVoiceMuted();
  }

  // Compass fix #7: the dock Pause/Resume button ONLY pauses/resumes Andrew's
  // (or a clip's) spoken playback. It never mutes, stops, or restarts the mic,
  // It still skips an arrival mini tour's highlight, as in Fix #5.
  // Compass fix #7 modal: the dock + modal Connect / Disconnect button turns the
  // Compass voice session off or on. Disconnect stops Compass speaking and
  // listening (Compass is not doing anything). Connect brings the session back
  // and resumes listening only if the visitor's mic is not muted. Neither ever
  // changes the visitor's mic mute setting. Disconnect also skips an arrival
  // mini page-tour highlight, as Pause did in Fix #5.
  function toggleCompassPauseOnly() {
    return toggleCompassConnection();
  }

  /* Item 3 (Colt, Dec 31 2026): a real, labeled Pause / Resume for what Compass
     is saying. It pauses and resumes playback only; it never ends the session
     and never changes the mic mute setting. */
  function toggleCompassPlaybackPause() {
    if (compassPaused) { resumeCompassPlayback(); syncDockControls(); return true; }
    var did = pauseCompassPlayback();
    if (!did && turnAckState && turnAckState.speaking && turnAckState.utter) {
      try { root.speechSynthesis.pause(); compassPaused = true; did = true; } catch (e) {}
    }
    syncDockControls();
    return did;
  }
  function toggleCompassConnection() {
    var micWasMuted = micMuted();
    if (!compassDisconnected) {
      disconnectedLoopWasOn = !!voiceLoop;
      if (miniTourActive) { try { stopMiniPageTour(true); } catch (e) {} }
      compassDisconnected = true;
      try { stopClip(); } catch (e) {}
      try { stopAndrew(); } catch (e) {}
      try { if (root.speechSynthesis && root.speechSynthesis.cancel) root.speechSynthesis.cancel(); } catch (e) {}
      compassPaused = false;
      try { stopVoiceLoop(); } catch (e) {}
      if (state === 'speaking') setState('idle');
    } else {
      compassDisconnected = false;
      if (!micWasMuted && (disconnectedLoopWasOn || (ui && ui.chat && !ui.chat.hidden))) {
        try {
          if (ui && ui.chat && !ui.chat.hidden) { if (!voiceLoop) toggleMic(); }
          else startInPlaceListening();
        } catch (e) {}
      }
      disconnectedLoopWasOn = false;
    }
    // Connect / Disconnect never changes the visitor's own mic mute setting.
    if (micMuted() !== micWasMuted) setMicMuted(micWasMuted);
    syncDockControls();
    return !compassDisconnected;
  }

  /* ══ Items 1 + 10 (Colt, Dec 31 2026): instant, varied, fitted acknowledgements ══
     Right after every user turn (voice or typed) Compass says a short local
     acknowledgement built from what was asked, and shows the same line in the
     log, so nobody wonders "did it hear me?". The line is spoken with the
     browser's own male voice so it starts immediately (no network round trip),
     and the phrasing rotates so it never repeats back to back. When the answer
     is a guest / account cap or an error, the acknowledgement is cut off and
     Compass speaks the real cap / error message instead. */
  var turnAckSeq = 0;
  var turnAckState = null; // { seq, text, speaking, done, el, waiters: [] }
  var turnAckRecent = [];
  var turnAckRotate = 0;
  var knownCappedScope = '';
  var knownTaste = null;
  var knownViewerScope = '';
  try {
    var savedAllowance = ss() && JSON.parse(ss().getItem('pdx_compass_allowance_v1') || 'null');
    if (savedAllowance) {
      knownViewerScope = savedAllowance.scope || '';
      if (savedAllowance.taste && savedAllowance.taste.resetAt && Date.parse(savedAllowance.taste.resetAt) > Date.now()) knownTaste = savedAllowance.taste;
    }
  } catch (eLoadT) {}

  // Pre-generated in the Compass voice (en-US-AndrewNeural, the same voice as
  // the answers and the intro / tour clips): assets/compass-audio/acks/<key>.mp3.
  var TURN_ACK_POOLS = {
    gov: [['gov-1', 'Sure, opening the governors list.'], ['gov-2', 'Okay, pulling up the governors.'], ['gov-3', 'Got it, let me get the governors list.']],
    open: [['open-1', 'Sure, opening that for you.'], ['open-2', 'Okay, let me take you there.'], ['open-3', 'Got it, heading there now.']],
    record: [['record-1', 'Good question, let me check their record on that.'], ['record-2', 'Sure, looking at their record.'], ['record-3', 'Okay, checking what they said and did.'], ['record-4', 'Let me look through their record.']],
    person: [['person-1', 'Sure, let me look them up.'], ['person-2', 'Good question, checking on them.'], ['person-3', 'Okay, pulling together what I have on them.']],
    hi: [['hi-1', 'Hey there, one moment.'], ['hi-2', 'Hi, let me get that for you.']],
    question: [['question-1', 'Good question, let me check.'], ['question-2', 'Sure, let me look into that.'], ['question-3', 'Okay, checking that for you.'], ['question-4', 'Let me see what the record says.']],
    general: [['general-1', 'Sure, one moment.'], ['general-2', 'Okay, let me check on that.'], ['general-3', 'Got it, give me a second.'], ['general-4', 'Alright, looking into that.']]
  };
  var TURN_ACK_NAME_RE = /\b(trump|biden|harris|vance|newsom|cruz|lee|cox|sanders|obama|desantis|ocasio-cortez|aoc|jeffries|schumer|johnson|scott|rubio|haley|kennedy|paul|warren|pelosi|mcconnell|booker|buttigieg|whitmer|shapiro|pritzker|abbott|khanna|massie|greene|jordan|omar|tlaib|schiff|padilla|fetterman|collins|murkowski|romney|hawley|graham|thune|klobuchar|warnock|ossoff|kelly|gallego|curtis|maloy|owens)\b/;

  function turnAckHasName(text) {
    var raw = String(text || '');
    if (TURN_ACK_NAME_RE.test(raw.toLowerCase())) return true;
    return /\b[A-Z][a-z]+\s+[A-Z][a-z]+\b/.test(raw);
  }

  // Returns { key, text } so the spoken clip and the log line are the same words.
  function buildTurnAck(text) {
    var raw = String(text || '');
    var t = raw.toLowerCase();
    var name = turnAckHasName(raw);
    var cat;
    if (/\bgovernors?\b/.test(t) && /\b(list|show|open|which|who|all)\b/.test(t)) cat = 'gov';
    else if (/\b(open|show|take me|go to|bring up|jump to|navigate)\b/.test(t) && !name) cat = 'open';
    else if (name && /\b(record|vote|votes|voted|stance|stances|stand|stands|position|word|action|promise|promised|said|align|conflict|contradict)\b/.test(t)) cat = 'record';
    else if (name) cat = 'person';
    else if (/^(hi|hello|hey)\b/.test(t)) cat = 'hi';
    else if (/\?$|^(what|which|who|where|when|why|how|does|do|did|is|are|can)\b/.test(t.trim())) cat = 'question';
    else cat = 'general';
    var pool = TURN_ACK_POOLS[cat];
    var pick = null;
    for (var k = 0; k < pool.length; k++) {
      var cand = pool[(turnAckRotate + k) % pool.length];
      if (turnAckRecent.indexOf(cand[0]) === -1) { pick = cand; break; }
    }
    if (!pick) pick = pool[turnAckRotate % pool.length];
    turnAckRotate++;
    turnAckRecent.push(pick[0]);
    if (turnAckRecent.length > 3) turnAckRecent.shift();
    return { key: pick[0], text: pick[1] };
  }

  var turnAckEl = null;
  function ensureTurnAckEl() {
    if (turnAckEl || typeof root.Audio !== 'function') return turnAckEl;
    try { turnAckEl = new root.Audio(); turnAckEl.preload = 'auto'; turnAckEl.setAttribute('playsinline', ''); } catch (e) { turnAckEl = null; }
    return turnAckEl;
  }
  var turnAckPreloaded = false;
  function preloadTurnAcks() {
    if (turnAckPreloaded || typeof root.Audio !== 'function') return;
    turnAckPreloaded = true;
    try {
      Object.keys(TURN_ACK_POOLS).forEach(function (c) {
        TURN_ACK_POOLS[c].forEach(function (pair) {
          var a = new root.Audio();
          a.preload = 'auto';
          a.src = CLIP_BASE + 'acks/' + pair[0] + '.mp3' + CLIP_VERSION;
          try { a.load(); } catch (e) {}
        });
      });
    } catch (e) {}
  }

  function keepSpokenAck(st) {
    if (!st || st.ackLogged) return;
    st.ackLogged = true;
    if (st.el && st.el.parentNode && ui && ui.log) {
      st.el.setAttribute('data-compass-ack-spoken', '1');
      saveChat();
    } else logSpokenText(st.text);
  }

  // Browser voice only if the Compass-voice clip cannot play.
  function speakTurnAckFallback(st) {
    st.audio = null;
    try {
      var synth = root.speechSynthesis;
      if (!synth || typeof root.SpeechSynthesisUtterance !== 'function') { turnAckFinish(st); return; }
      var mv = pickLockedMaleVoice(listVoices() || []);
      if (!mv) { turnAckFinish(st); return; }
      var u = new root.SpeechSynthesisUtterance(formatForSpeech(st.text));
      u.voice = mv;
      u.lang = mv.lang || 'en-US';
      u.rate = 1.05;
      st.utter = u;
      st.speaking = true;
      u.onstart = function () { keepSpokenAck(st); };
      u.onend = function () { if (turnAckState === st) turnAckFinish(st); };
      u.onerror = function () { if (turnAckState === st) turnAckFinish(st); };
      synth.speak(u);
    } catch (e) { turnAckFinish(st); }
  }

  function playTurnAckClip(st) {
    var a = ensureTurnAckEl();
    if (!a) { speakTurnAckFallback(st); return; }
    var started = false;
    st.audio = a;
    st.speaking = true;
    try {
      a.onplaying = function () {
        started = true;
        keepSpokenAck(st);
      };
      a.onended = function () { if (turnAckState === st) turnAckFinish(st); };
      a.onerror = function () { if (turnAckState === st && !started) speakTurnAckFallback(st); };
      a.src = CLIP_BASE + 'acks/' + st.key + '.mp3' + CLIP_VERSION;
      a.muted = false;
      a.volume = 1;
      var pr = a.play();
      if (pr && pr.then) pr.then(function () { started = true; }, function () {
        if (turnAckState !== st || started) return;
        speakTurnAckFallback(st);
      });
    } catch (e) { speakTurnAckFallback(st); }
  }

  function turnAckFinish(st) {
    if (!st || st.done) return;
    st.done = true;
    st.speaking = false;
    var w = st.waiters.splice(0);
    w.forEach(function (fn) { try { fn(); } catch (e) {} });
  }

  function stopTurnAck() {
    var st = turnAckState;
    if (!st) return;
    if (st.speaking) {
      if (st.audio) { try { st.audio.pause(); } catch (eA) {} }
      else { try { var sy = root.speechSynthesis; if (sy && sy.cancel) sy.cancel(); } catch (e) {} }
    }
    if (st.el && st.el.parentNode && st.el.getAttribute('data-compass-ack-spoken') !== '1') st.el.parentNode.removeChild(st.el);
    turnAckFinish(st);
    turnAckState = null;
  }

  function startTurnAck(text) {
    stopTurnAck();
    if (knownCappedScope) return; // capped: the cap message itself answers, no "let me check"
    var ack = buildTurnAck(text);
    var line = ack.text;
    var st = { seq: ++turnAckSeq, key: ack.key, text: line, speaking: false, done: false, el: null, waiters: [] };
    turnAckState = st;
    try {
      if (ui && ui.log) {
        restoreChat();
        var d = doc.createElement('div');
        d.className = 'pdx-co-msg pdx-co-msg-compass pdx-co-msg-ack';
        d.setAttribute('data-compass-ack', '1');
        d.textContent = line;
        ui.log.appendChild(d);
        ui.log.scrollTop = ui.log.scrollHeight;
        st.el = d;
      }
      if (inPlaceVoice && ui && ui.chat && ui.chat.hidden) setGlimpse('Compass: ' + line, 'thinking');
    } catch (e) {}
    var s = readSettings();
    if (compassDisconnected || isCompassMinimizedState() || !s.voiceAutoSpeak || s.voicePreset === 'text_only' || voiceMuted()) { turnAckFinish(st); return; }
    try { if (typeof pauseRecognitionForSpeech === 'function') pauseRecognitionForSpeech(); } catch (eP) {}
    playTurnAckClip(st);
    setTimeout(function () { if (turnAckState === st) turnAckFinish(st); }, 6000);
  }

  // Run fn once the acknowledgement has finished speaking, so the real answer
  // never talks over it. Caps / errors call stopTurnAck() first instead.
  function afterTurnAck(fn) {
    var st = turnAckState;
    if (!st || st.done || !st.speaking) { if (st && st.el) { /* keep the ack line in the log */ } turnAckState = null; fn(); return; }
    st.waiters.push(function () { if (turnAckState === st) turnAckState = null; fn(); });
  }

  // The guest / account limit line is fixed text, so it is spoken with the
  // browser's own speech (no model call, no AI turn, no TTS request). It is
  // spoken whenever voice is on, including typed prompts and while minimized.
  function speakCapMessageLocally(line, spoken) {
    var resume = function () {
      if (state === 'speaking') setState('idle');
      if (voiceLoop) { try { afterSpokenReply(); } catch (e) {} }
    };
    try {
      var s = readSettings();
      if (!line || compassDisconnected || voiceMuted() || !s.voiceAutoSpeak || s.voicePreset === 'text_only') { resume(); return; }
      if (!root.speechSynthesis || typeof root.SpeechSynthesisUtterance !== 'function') {
        // No local speech engine: fall back to the normal voice path.
        speakTurnMessage(line, spoken);
        return;
      }
      stopSpeaking();
      var u = new root.SpeechSynthesisUtterance(formatForSpeech(line));
      var v = null;
      try { v = pickLockedMaleVoice(listVoices() || []) || pickVoice(s.voicePreset); } catch (eV) { v = null; }
      if (v) { u.voice = v; if (v.lang) u.lang = v.lang; } else u.lang = 'en-US';
      u.rate = SPEED_RATES[s.voiceSpeed] || 1;
      logSpokenText(u.text);
      u.onstart = function () { setState('speaking'); };
      u.onend = function () { resume(); };
      u.onerror = function () { resume(); };
      root.speechSynthesis.speak(u);
    } catch (e) { resume(); }
  }

  function spokenCapMessage(res) {
    var meta = (res && res.guest_cap && typeof res.guest_cap === 'object') ? res.guest_cap
      : (res && res.account_cap && typeof res.account_cap === 'object') ? res.account_cap : (res || {});
    var scope = capScopeOf(res, meta);
    var monthly = meta.period === 'monthly';
    if (meta.period === 'pack_daily_ceiling') {
      return "You've reached today's pack credit limit. Your credits open up again tomorrow.";
    }
    if (scope === 'ultra') {
      return "You've used " + (monthly ? "this month's" : "today's") + " Grand Jury credits. You can add a credit pack to keep going.";
    }
    if (scope === 'member') {
      return "You've used " + (monthly ? "this month's" : "this week's") + " " + BASE_MEMBERSHIP_LABEL + " credits. You can upgrade to Grand Jury or add a credit pack.";
    }
    if (scope === 'account') {
      return "You've used " + (monthly ? "this month's" : "this week's") + " free credits. You can get " + BASE_MEMBERSHIP_LABEL + ", Grand Jury, or a credit pack for more.";
    }
    if (meta.period === 'guest_join') {
      return "You've used your guest answers. Join the People, it's free, to get more.";
    }
    return "You've used all your guest answers this month. Join the People, it's free, to keep talking with me.";
  }

  /* Play a scripted clip. cb: { onStart, onEnd(reason), onBlocked, onProgress(frac) } */
  function playClip(key, cb) {
    cb = cb || {};
    // Echo gate: stop listening before any Compass clip (intro / tour) plays.
    try { if (typeof pauseRecognitionForSpeech === 'function') pauseRecognitionForSpeech(); } catch (e) {}
    stopClip();
    var seq = clipSeq;
    var a = ensureClipEl();
    if (!a) { if (cb.onBlocked) cb.onBlocked('no-audio'); return; }
    var entry = { key: key, cb: cb, started: false, seq: seq };
    clipActive = entry;
    if (CLIP_TEXT[key]) logSpokenText(CLIP_TEXT[key]);
    var retried = false;
    try {
      a.src = CLIP_BASE + key + '.mp3' + CLIP_VERSION;
      a.muted = false;
      a.volume = 1;
      try { a.currentTime = 0; } catch (e) {}
    } catch (e) {}
    a.onplaying = function () {
      if (seq === clipSeq && entry.started && !compassPaused && audibleMedia(a)) setState('speaking');
      if (seq !== clipSeq || entry.started) return;
      entry.started = true;
      clipUnlocked = true;
      if (cb.onStart) cb.onStart();
      karaokeTick(entry);
      if (typeof syncDockControls === 'function') syncDockControls();
    };
    a.ontimeupdate = function () { if (seq === clipSeq) karaokeFromAudio(entry); };
    a.onended = function () {
      if (seq !== clipSeq) return;
      clipActive = null;
      compassPaused = false;
      if (typeof syncDockControls === 'function') syncDockControls();
      if (cb.onEnd) cb.onEnd('ended');
      resumeListeningAfterCompassAudio();
    };
    a.onerror = function () {
      if (seq !== clipSeq || entry.started) return;
      clipActive = null;
      if (cb.onBlocked) cb.onBlocked('error');
    };
    function attemptPlay() {
      var p;
      try { p = a.play(); } catch (e) { p = null; if (cb.onBlocked) { clipActive = null; cb.onBlocked('throw'); } return; }
      if (p && p.then) {
        p.then(function () {
          if (seq !== clipSeq || entry.started) return;
          // Some browsers resolve play() without firing onplaying immediately.
          entry.started = true;
          clipUnlocked = true;
          if (cb.onStart) cb.onStart();
          karaokeTick(entry);
          if (typeof syncDockControls === 'function') syncDockControls();
        }, function (err) {
          if (seq !== clipSeq) return;
          if (!retried && err && err.name === 'AbortError') {
            retried = true;
            setTimeout(function () { if (seq === clipSeq) attemptPlay(); }, 80);
            return;
          }
          clipActive = null;
          if (cb.onBlocked) cb.onBlocked((err && err.name) || 'rejected');
        });
      }
    }
    attemptPlay();
  }

  /* ── Karaoke caption bubble ─────────────────────────────────────────── */
  var karaokeEl = null;
  var karaokeWords = [];
  var karaokeRaf = 0;
  function ensureKaraoke() {
    if (karaokeEl && karaokeEl.parentNode) return karaokeEl;
    var el = doc.createElement('div');
    el.className = 'pdx-co-karaoke';
    el.id = 'pdx-compass-karaoke';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.hidden = true;
    doc.body.appendChild(el);
    karaokeEl = el;
    return el;
  }
  function karaokeShow(key, stepLabel) {
    var el = ensureKaraoke();
    var text = CLIP_TEXT[key] || '';
    if (text && typeof setTopStripLine === 'function') setTopStripLine(text);
    karaokeWords = text.split(/\s+/).filter(Boolean);
    el.innerHTML = (stepLabel ? '<span class="pdx-co-karaoke-step">' + stepLabel + '</span>' : '') +
      '<span class="pdx-co-karaoke-words">' + karaokeWords.map(function (w, i) {
        return '<span class="pdx-co-kw" data-w="' + i + '">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>';
      }).join(' ') + '</span>';
    el.hidden = false;
    el.setAttribute('data-clip', key);
    karaokePaint(-1);
    placeKaraoke();
  }
  function karaokePaint(idx) {
    if (!karaokeEl && !glimpseEl) return;
    // Compass fix #7: paint each caption surface by its own word index (data-w).
    // Previously the bubble spans and the top-strip spans were concatenated, so the
    // top strip's words sat at offsets >= word count and never got highlighted.
    var topEl = doc.getElementById('pdx-compass-topstrip-text');
    var glText = glimpseEl ? glimpseEl.querySelector('.pdx-co-glimpse-text') : null;
    var lists = [];
    if (karaokeEl) lists.push(karaokeEl.querySelectorAll('.pdx-co-kw'));
    if (topEl && topEl.getAttribute('data-karaoke') === 'live') lists.push(topEl.querySelectorAll('.pdx-co-kw'));
    if (glText && glText.getAttribute('data-karaoke') === 'live') lists.push(glText.querySelectorAll('.pdx-co-kw'));
    for (var L = 0; L < lists.length; L++) {
      var spans = lists[L];
      for (var i = 0; i < spans.length; i++) {
        var wi = parseInt(spans[i].getAttribute('data-w'), 10);
        if (isNaN(wi)) wi = i;
        spans[i].classList.toggle('is-said', wi < idx);
        spans[i].classList.toggle('is-now', wi === idx);
        if (wi === idx && glText && spans[i].parentNode === glText && glText.scrollHeight > glText.clientHeight + 2) {
          var targetScroll = Math.max(0, spans[i].offsetTop - 2);
          if (Math.abs(glText.scrollTop - targetScroll) > 4) glText.scrollTop = targetScroll;
        }
      }
    }
  }
  function karaokeProgress(frac) {
    if (!karaokeWords.length) return;
    frac = Math.max(0, Math.min(1, frac));
    // Weight by word length so long words hold the highlight a little longer.
    var total = 0, i;
    for (i = 0; i < karaokeWords.length; i++) total += karaokeWords[i].length + 1;
    var target = frac * total, acc = 0, idx = karaokeWords.length - 1;
    for (i = 0; i < karaokeWords.length; i++) {
      acc += karaokeWords[i].length + 1;
      if (target <= acc) { idx = i; break; }
    }
    karaokePaint(frac >= 1 ? karaokeWords.length : idx);
  }
  // Compass fix #6: live Andrew replies (/api/compass-tts) get the same
  // word-by-word karaoke highlight, shown in the top caption strip.
  var andrewKaraoke = null;
  var andrewKaraokeRaf = 0;
  function karaokeShowText(text) {
    try { if (typeof ensureStandaloneTopStrip === 'function') ensureStandaloneTopStrip(); } catch (e) {}
    var sWrap = doc.getElementById('pdx-compass-standalone-strip');
    var sStrip = doc.getElementById('pdx-compass-topstrip');
    var isIssue = typeof isIssueFileSurface === 'function' && isIssueFileSurface();
    if (readSettings().floating && !isIssue) {
      if (sWrap) sWrap.hidden = false;
      if (sStrip) sStrip.hidden = false;
    } else if (isIssue && sWrap) {
      sWrap.hidden = true;
    }
    var el = ensureKaraoke();
    var clean = stripCompassMarkdownLinks(formatForSpeech(text)).replace(/\s+/g, ' ').trim();
    karaokeWords = clean.split(/\s+/).filter(Boolean);
    var html = '<span class="pdx-co-karaoke-words">' + karaokeWords.map(function (w, i) {
      return '<span class="pdx-co-kw" data-w="' + i + '">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>';
    }).join(' ') + '</span>';
    el.innerHTML = html;
    // The top strip is the caption for live replies; without it, use the bubble.
    el.hidden = false; // captions stay with Compass, not the All-Seeing Eye strip
    if (clean && !tourActive && typeof setGlimpse === 'function' && ui && ui.chat && ui.chat.hidden) {
      setGlimpse(clean, 'reply', 0);
      stopGlimpseKaraoke();
      var liveTop = glimpseEl.querySelector('.pdx-co-glimpse-text');
      if (liveTop) {
        liveTop.innerHTML = karaokeWords.map(function (w, i) {
          return '<span class="pdx-co-kw" data-w="' + i + '">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>';
        }).join(' ');
        liveTop.setAttribute('data-karaoke', 'live');
        liveTop.setAttribute('data-andrew-live', '1');
        placeGlimpse();
      }
    }
    if (!el.hidden) placeKaraoke();
    el.setAttribute('data-clip', 'andrew-live');
    var txtEl = null; // Eye strip no longer carries Compass captions
    if (txtEl && karaokeWords.length) {
      txtEl.innerHTML = karaokeWords.map(function (w, i) {
        return '<span class="pdx-co-kw" data-w="' + i + '">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>';
      }).join(' ');
      txtEl.setAttribute('data-karaoke', 'live');
    } else if (clean) {
      setTopStripLine(clean);
    }
    karaokePaint(-1);
  }
  function andrewKaraokeStop() {
    if (andrewKaraokeRaf) { try { cancelAnimationFrame(andrewKaraokeRaf); } catch (e) {} andrewKaraokeRaf = 0; }
    if (!andrewKaraoke) return;
    andrewKaraoke = null;
    karaokeProgress(1);
    var txtEl = null; // Eye strip no longer carries Compass captions
    if (txtEl && txtEl.getAttribute('data-karaoke') === 'live') {
      txtEl.removeAttribute('data-karaoke');
      var plain = karaokeWords.join(' ');
      if (plain.length > 220) plain = plain.slice(0, 217).trimEnd() + '\u2026';
      txtEl.textContent = plain;
    }
    if (karaokeEl && karaokeEl.getAttribute('data-clip') === 'andrew-live') karaokeEl.hidden = true;
    var finishedTop = typeof glimpseEl !== 'undefined' && glimpseEl ? glimpseEl.querySelector('.pdx-co-glimpse-text[data-andrew-live="1"]') : null;
    if (finishedTop) {
      finishedTop.removeAttribute('data-andrew-live');
      if (glimpseTimer) clearTimeout(glimpseTimer);
      var finishedHtml = finishedTop.innerHTML;
      glimpseTimer = setTimeout(function () {
        glimpseTimer = null;
        if (glimpseEl && !voiceLoop && finishedTop.innerHTML === finishedHtml) glimpseEl.hidden = true;
      }, 4000);
    }
  }
  // Streamed / chunked MP3s can report duration NaN or Infinity until fully
  // buffered; fall back to a spoken-rate estimate (~165 wpm) so the highlight runs.
  function andrewKaraokeDuration() {
    if (andrewChunkState && andrewChunkState.seq === andrewSeq) {
      return Math.max(2, karaokeWords.length * 0.36);
    }
    var d = andrewEl ? andrewEl.duration : NaN;
    if (d && isFinite(d) && d > 0) return d;
    return Math.max(2, karaokeWords.length * 0.36);
  }
  function andrewKaraokeFromAudio() {
    if (!andrewKaraoke || !andrewEl) return;
    var t = andrewEl.currentTime;
    if (andrewChunkState && andrewChunkState.seq === andrewSeq) t += andrewChunkState.offsets[andrewChunkState.index] || 0;
    karaokeProgress(t / andrewKaraokeDuration());
  }
  function andrewKaraokeTick() {
    if (andrewKaraokeRaf) { try { cancelAnimationFrame(andrewKaraokeRaf); } catch (e) {} }
    var step = function () {
      if (!andrewKaraoke) { andrewKaraokeRaf = 0; return; }
      andrewKaraokeFromAudio();
      andrewKaraokeRaf = requestAnimationFrame(step);
    };
    andrewKaraokeRaf = requestAnimationFrame(step);
  }
  function andrewKaraokeStart(seq, text) {
    if (seq !== andrewSeq || tourActive) return;
    try { stopClip(); } catch (e) {}
    andrewKaraoke = { seq: seq };
    karaokeShowText(text);
    try {
      andrewEl.onloadedmetadata = function () { if (seq === andrewSeq) andrewKaraokeFromAudio(); };
      andrewEl.ondurationchange = function () { if (seq === andrewSeq) andrewKaraokeFromAudio(); };
      andrewEl.onplay = function () {
        if (seq !== andrewSeq || !andrewKaraoke || andrewKaraokeRaf) return;
        andrewKaraokeTick();
      };
      andrewEl.onpause = function () {
        if (seq !== andrewSeq) return;
        if (andrewKaraokeRaf) { try { cancelAnimationFrame(andrewKaraokeRaf); } catch (e) {} andrewKaraokeRaf = 0; }
      };
    } catch (e) {}
    andrewKaraokeTick();
  }

  function karaokeFromAudio(entry) {
    if (!clipEl || !entry || clipActive !== entry) return;
    var d = clipEl.duration;
    if (!d || !isFinite(d)) d = CLIP_SECONDS[entry.key] || 8;
    karaokeProgress(clipEl.currentTime / d);
  }
  function karaokeTick(entry) {
    if (karaokeRaf) { try { cancelAnimationFrame(karaokeRaf); } catch (e) {} }
    var step = function () {
      if (!entry || clipActive !== entry) return;
      karaokeFromAudio(entry);
      placeKaraoke();
      karaokeRaf = requestAnimationFrame(step);
    };
    karaokeRaf = requestAnimationFrame(step);
  }
  /* Muted / no-audio: advance the highlight on a timer matching the clip length. */
  var karaokeTimer = null;
  function karaokeTimed(key, onDone) {
    if (karaokeTimer) clearInterval(karaokeTimer);
    var dur = (CLIP_SECONDS[key] || 8) * 1000;
    var t0 = Date.now();
    karaokeTimer = setInterval(function () {
      var f = (Date.now() - t0) / dur;
      karaokeProgress(f);
      placeKaraoke();
      if (f >= 1) { clearInterval(karaokeTimer); karaokeTimer = null; if (onDone) onDone(); }
    }, 80);
  }
  function karaokeStopTimers() {
    if (karaokeTimer) { clearInterval(karaokeTimer); karaokeTimer = null; }
    if (karaokeRaf) { try { cancelAnimationFrame(karaokeRaf); } catch (e) {} karaokeRaf = 0; }
  }
  function karaokeHide() {
    karaokeStopTimers();
    if (karaokeEl) karaokeEl.hidden = true;
  }

  function overlapArea(c, w, h, r) {
    if (!r) return 0;
    var ox = Math.max(0, Math.min(c.left + w, r.right) - Math.max(c.left, r.left));
    var oy = Math.max(0, Math.min(c.top + h, r.bottom) - Math.max(c.top, r.top));
    return ox * oy;
  }

  /* Pure geometry helper: guarantees the tour description tooltip NEVER obscures
     the highlighted Welcome tab on mobile (360x800 / 390x844) or desktop. */
  function computeTourCalloutPosition(avoid, anchor, bw, bh, vw, vh, bar) {
    var margin = 8;
    var topSafe = (bar && bar.top < vh / 2) ? Math.max(margin, bar.bottom + 8) : margin;
    var bottomSafe = (bar && bar.top >= vh / 2) ? Math.min(vh - margin, bar.top - 8) : (vh - margin);
    var centerX = Math.max(margin, Math.min(vw - bw - margin, (vw - bw) / 2));
    var acx = anchor ? (anchor.left + anchor.width / 2) : (vw / 2);

    var cands = [];
    if (anchor) {
      cands.push(
        { left: acx - bw / 2, top: anchor.top - bh - 10 },
        { left: acx - bw / 2, top: anchor.bottom + 10 },
        { left: anchor.left - bw - 10, top: anchor.top + anchor.height / 2 - bh / 2 },
        { left: anchor.right + 10, top: anchor.top + anchor.height / 2 - bh / 2 }
      );
    }
    if (avoid) {
      cands.push(
        { left: centerX, top: avoid.top - bh - 10 },
        { left: centerX, top: avoid.bottom + 10 }
      );
    }
    cands.push(
      { left: centerX, top: topSafe },
      { left: centerX, top: bottomSafe - bh }
    );

    var best = null;
    var bestScore = Infinity;
    for (var i = 0; i < cands.length; i++) {
      var c = {
        left: Math.max(margin, Math.min(vw - bw - margin, cands[i].left)),
        top: Math.max(topSafe, Math.min(Math.max(topSafe, bottomSafe - bh), cands[i].top))
      };
      var ovTarget = avoid ? overlapArea(c, bw, bh, avoid) : 0;
      var ovBar = bar ? overlapArea(c, bw, bh, bar) : 0;
      var ovOrb = anchor ? overlapArea(c, bw, bh, anchor) : 0;
      var padHit = avoid && rectsOverlap(c, bw, bh, avoid, 6) ? 1 : 0;
      var score = ovTarget * 10000 + padHit * 5000 + ovBar * 500 + ovOrb * 10 + i;
      if (score < bestScore) { bestScore = score; best = c; }
      if (ovTarget === 0 && !padHit && ovBar === 0 && ovOrb === 0) break;
    }
    return best || { left: centerX, top: topSafe };
  }

  /* Position the bubble next to the Compass emblem, never over the card being
     pointed at. Uses computeTourCalloutPosition for guaranteed non-overlap. */
  function placeKaraoke() {
    if (!karaokeEl || karaokeEl.hidden || !ui) return;
    var vw = root.innerWidth || 400, vh = root.innerHeight || 800;
    var anchor = null;
    try {
      if (heroEl && heroActive) anchor = (heroEl.querySelector('.pdx-co-hero-emblem') || heroEl).getBoundingClientRect();
      else anchor = ui.orb.getBoundingClientRect();
    } catch (e) { return; }
    var avoid = tourCurrentRect();
    var bw = karaokeEl.offsetWidth || 240, bh = karaokeEl.offsetHeight || 60;
    var bar = tourBarRect();
    // End of tour: caption sits directly under the top options + controls bar.
    if (tourBarEl && tourBarEl.getAttribute('data-complete') === 'true' && bar) {
      karaokeEl.style.left = Math.round(Math.max(8, Math.min(vw - bw - 8, (vw - bw) / 2))) + 'px';
      karaokeEl.style.top = Math.round(Math.min(vh - bh - 8, bar.bottom + 8)) + 'px';
      return;
    }
    var best = computeTourCalloutPosition(avoid, anchor, bw, bh, vw, vh, bar);
    karaokeEl.style.left = Math.round(best.left) + 'px';
    karaokeEl.style.top = Math.round(best.top) + 'px';
  }
  function rectsOverlap(c, w, h, r, pad) {
    pad = pad || 0;
    return !(c.left + w < r.left - pad || c.left > r.right + pad || c.top + h < r.top - pad || c.top > r.bottom + pad);
  }

  /* ── Corner dock controls: mic, voice mute, pause/resume, tuck away ───── */
  var TUCKED_KEY = 'pdx_compass_tucked_v1';
  var dockCtlEl = null;
  var dockGhostEl = null;
  var tuckTabEl = null;
  function isCompassTucked() {
    try { return !!(ss() && ss().getItem(TUCKED_KEY) === '1'); } catch (e) { return false; }
  }
  function ensureTuckTab() {
    if (tuckTabEl && tuckTabEl.parentNode) return tuckTabEl;
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'pdx-co-tuck-tab';
    btn.id = 'pdx-compass-tuck-tab';
    btn.setAttribute('aria-label', 'Restore Compass');
    btn.title = 'Restore Compass';
    btn.hidden = true;
    btn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Compass</span>';
    btn.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      setCompassTucked(false);
    });
    doc.body.appendChild(btn);
    tuckTabEl = btn;
    return btn;
  }
  function setCompassTucked(v) {
    v = !!v;
    try {
      var st = ss();
      if (st) { if (v) st.setItem(TUCKED_KEY, '1'); else st.removeItem(TUCKED_KEY); }
    } catch (e) {}
    ensureTuckTab();
    if (v) {
      stopMiniPageTour(true);
      if (ui && ui.chat && !ui.chat.hidden) {
        ui.chat.hidden = true;
        if (ui.root) ui.root.setAttribute('data-mode', 'idle');
      }
      if (ui && ui.root) ui.root.classList.add('is-tucked');
      if (dockCtlEl) dockCtlEl.hidden = true;
      if (dockGhostEl) dockGhostEl.hidden = true;
      if (tuckTabEl) tuckTabEl.hidden = false;
    } else {
      if (ui && ui.root) ui.root.classList.remove('is-tucked');
      if (tuckTabEl) tuckTabEl.hidden = true;
      cornerHome = null;
      syncDockControls();
      placeDockControls();
    }
    return v;
  }
  function ensureDockControls() {
    if (dockCtlEl && dockCtlEl.parentNode) return dockCtlEl;
    var el = doc.createElement('div');
    el.className = 'pdx-co-dockctl';
    el.id = 'pdx-compass-dockctl';
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', 'Compass mic, pause, and tuck controls');
    el.innerHTML =
      '<button type="button" class="pdx-co-dockbtn" data-dock="mic" aria-pressed="false"></button>' +
      '<button type="button" class="pdx-co-dockbtn" data-dock="pause" aria-pressed="false"></button>' +
      '<button type="button" class="pdx-co-dockbtn" data-dock="playback" aria-pressed="false"></button>' +
      '<button type="button" class="pdx-co-dockbtn" data-dock="tuck" aria-pressed="false"></button>';
    ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup'].forEach(function (type) {
      el.addEventListener(type, function (ev) { ev.stopPropagation(); }, { passive: true });
    });
    el.addEventListener('click', function (ev) {
      var b = ev.target.closest && ev.target.closest('[data-dock]');
      ev.stopPropagation();
      if (!b) return;
      ev.preventDefault();
      var kind = b.getAttribute('data-dock');
      if (kind === 'mic') toggleMicMuted();
      else if (kind === 'voice') toggleVoiceMuted();
      else if (kind === 'pause') toggleCompassPauseOnly();
      else if (kind === 'playback') toggleCompassPlaybackPause();
      else if (kind === 'tuck') setCompassTucked(true);
      keepCompactSurface();
    });
    doc.body.appendChild(el);
    dockCtlEl = el;
    var g = doc.createElement('div');
    g.className = 'pdx-co-dock-ghost';
    g.setAttribute('aria-hidden', 'true');
    g.hidden = true;
    doc.body.appendChild(g);
    dockGhostEl = g;
    ensureTuckTab();
    if (isCompassTucked()) setCompassTucked(true);
    syncDockControls();
    return el;
  }
  var ICON_MIC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z" fill="currentColor"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var ICON_MIC_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z" fill="currentColor" opacity=".55"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var ICON_SPK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var ICON_SPK_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" opacity=".55"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>';
  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5.5v13l11-6.5-11-6.5z" fill="currentColor"/></svg>';
  var ICON_LINK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 14.5l5-5M8 12l-2.2 2.2a3.4 3.4 0 0 0 4.8 4.8L12.8 17M16 12l2.2-2.2a3.4 3.4 0 0 0-4.8-4.8L11.2 7" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_LINK_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 12l-2.2 2.2a3.4 3.4 0 0 0 4.8 4.8L12.8 17M16 12l2.2-2.2a3.4 3.4 0 0 0-4.8-4.8L11.2 7M4 4l16 16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var ICON_TUCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6l6 6-6 6M17 5v14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function syncDockControls() {
    if (!dockCtlEl) return;
    var m = dockCtlEl.querySelector('[data-dock="mic"]');
    var v = dockCtlEl.querySelector('[data-dock="voice"]');
    var p = dockCtlEl.querySelector('[data-dock="pause"]');
    var t = dockCtlEl.querySelector('[data-dock="tuck"]');
    var mm = micMuted() || (!voiceLoop && !recorderActive() && !compassDisconnected), vm = voiceMuted();
    m.innerHTML = mm ? ICON_MIC_OFF : ICON_MIC;
    m.setAttribute('aria-pressed', mm ? 'true' : 'false');
    m.setAttribute('aria-label', mm ? 'Unmute mic — start listening' : 'Mute mic — stop listening');
    m.title = mm ? 'Unmute mic (start listening)' : 'Mute mic (stop listening)';
    m.classList.toggle('is-locked', false);
    m.setAttribute('aria-disabled', 'false');
    m.classList.toggle('is-mic-cue', firstIntroMicCue && mm);
    if (firstIntroMicCue && mm) m.title = 'Unmute mic to talk with Compass whenever you are ready';
    m.classList.toggle('is-off', mm);
    /* Dedicated Voice mute/unmute button (removed from dock; guarded if present) */
    if (v) {
      v.innerHTML = vm ? ICON_SPK_OFF : ICON_SPK;
      v.setAttribute('aria-pressed', vm ? 'true' : 'false');
      v.setAttribute('aria-label', vm ? 'Unmute voice — turn Compass spoken audio back on' : 'Mute voice — turn Compass spoken audio off');
      v.title = vm ? 'Unmute voice (audio on)' : 'Mute voice (audio off)';
      v.classList.toggle('is-off', vm);
    }
    /* Connect / Disconnect button (session on/off), icon only on the dock */
    if (p) {
      if (compassDisconnected) {
        p.innerHTML = ICON_LINK_OFF;
        p.setAttribute('aria-pressed', 'true');
        p.setAttribute('aria-label', 'Start Compass session again');
        p.title = 'Start session: turn Compass speaking and listening back on';
        p.classList.add('is-off');
        p.classList.remove('is-active');
      } else {
        p.innerHTML = ICON_LINK;
        p.setAttribute('aria-pressed', 'false');
        p.setAttribute('aria-label', 'End Compass session');
        p.title = 'End session: stop Compass speaking and listening';
        p.classList.remove('is-off');
        p.classList.add('is-active');
      }
    }
    /* Minimize-more (tuck away) button */
    if (t) {
      t.innerHTML = ICON_TUCK;
      t.setAttribute('aria-pressed', 'false');
      t.setAttribute('aria-label', 'Minimize more — tuck Compass into the corner');
      t.title = 'Minimize more (tuck away)';
    }
    var tb = tourBarEl && tourBarEl.querySelector('[data-tour="mute"]');
    if (tb) { tb.innerHTML = vm ? '&#128263; Unmute' : '&#128266; Mute'; tb.setAttribute('aria-pressed', vm ? 'true' : 'false'); }
    if (ui && ui.root) {
      var chatVm = ui.root.querySelector('[data-co="voice-mute"]');
      if (chatVm) {
        chatVm.setAttribute('aria-pressed', vm ? 'true' : 'false');
        chatVm.setAttribute('aria-label', vm ? 'Write only is on — tap to let Compass speak again' : 'Write only — Compass writes replies and does not speak');
        chatVm.title = vm ? 'Write only: On (tap to turn speaking back on)' : 'Write only (Compass writes, no speaking)';
        chatVm.classList.toggle('is-muted', vm);
        chatVm.innerHTML = vm ? '&#9997;&#65039; Write only: On' : '&#9997;&#65039; Write only';
      }
    }
    if (ui && ui.root) {
      // Modal composer Mic Mute / Unmute button
      var cm = ui.root.querySelector('.pdx-co-chat-mic');
      if (cm) {
        var cmm = micMuted() || (!voiceLoop && !recorderActive());
        cm.setAttribute('aria-pressed', cmm ? 'true' : 'false');
        cm.setAttribute('aria-label', cmm ? 'Unmute mic — start listening' : 'Mute mic — stop listening');
        cm.title = cmm ? 'Unmute mic (stop Compass and start listening)' : 'Mute mic (Compass keeps going)';
        cm.classList.toggle('is-off', cmm);
        var ci = cm.querySelector('.pdx-co-chat-mic-ico');
        if (ci) ci.innerHTML = cmm ? '&#127908;&#10060;' : '&#127908;';
        if (ui.micLabel) ui.micLabel.textContent = cmm ? 'Unmute mic' : 'Mute mic';
      }
      // Modal Connect / Disconnect button (same session on/off as the minimized dock)
      var cp = ui.root.querySelector('.pdx-co-chat-pause');
      if (cp) {
        var ico = cp.querySelector('.pdx-co-conn-ico');
        var lab = cp.querySelector('.pdx-co-conn-label');
        if (ico) ico.innerHTML = compassDisconnected ? ICON_LINK_OFF : ICON_LINK;
        if (lab) lab.textContent = compassDisconnected ? 'Start session' : 'End session';
        cp.setAttribute('aria-pressed', compassDisconnected ? 'true' : 'false');
        cp.setAttribute('aria-label', compassDisconnected ? 'Start Compass session again' : 'End Compass session');
        cp.title = compassDisconnected ? 'Start session: turn Compass speaking and listening back on' : 'End session: stop Compass speaking and listening until you start it again';
        cp.classList.toggle('is-paused', !!compassDisconnected);
      }
    }
    // Real playback Pause / Resume (icon + label), panel and minimized dock.
    var pbPaused = !!compassPaused;
    var pbTalking = false;
    try { pbTalking = isCompassTalkingOrPaused() || !!(turnAckState && turnAckState.speaking); } catch (e) {}
    var pbLabel = pbPaused ? 'Resume' : 'Pause';
    var pbAria = pbPaused ? 'Resume Compass speaking' : 'Pause Compass speaking';
    var pbTitle = pbPaused ? 'Resume: continue what Compass was saying' : 'Pause: pause what Compass is saying (tap again to resume)';
    if (dockCtlEl) {
      var pb = dockCtlEl.querySelector('[data-dock="playback"]');
      if (pb) {
        pb.innerHTML = pbPaused ? ICON_PLAY : ICON_PAUSE;
        pb.setAttribute('data-pb', pbPaused ? 'resume' : 'pause');
        pb.setAttribute('aria-pressed', pbPaused ? 'true' : 'false');
        pb.setAttribute('aria-label', pbAria);
        pb.title = pbTitle;
        pb.classList.toggle('is-paused', pbPaused);
        pb.classList.toggle('is-idle', !pbTalking);
      }
    }
    if (ui && ui.root) {
      var cpb = ui.root.querySelector('.pdx-co-playback');
      if (cpb) {
        var pi = cpb.querySelector('.pdx-co-playback-ico');
        var pl = cpb.querySelector('.pdx-co-playback-label');
        if (pi && pi.getAttribute('data-pb') !== (pbPaused ? 'resume' : 'pause')) { pi.innerHTML = pbPaused ? ICON_PLAY : ICON_PAUSE; pi.setAttribute('data-pb', pbPaused ? 'resume' : 'pause'); }
        if (pl) pl.textContent = pbLabel;
        cpb.setAttribute('aria-pressed', pbPaused ? 'true' : 'false');
        cpb.setAttribute('aria-label', pbAria);
        cpb.title = pbTitle;
        cpb.classList.toggle('is-paused', pbPaused);
      }
    }
    if (typeof syncTopBarMuteButtons === 'function') syncTopBarMuteButtons(mm, vm);
  }
  // Full-overlay "Stop voice": same one-tap behavior as the mic button.
  // Submit any buffered speech first, then mute the visitor mic and stop listening.
  function stopVoiceAndMute() {
    // Stop what Compass is saying before submitting any buffered visitor speech.
    stopCompassSpeechForUser();
    if (state === 'speaking') setState('idle');
    if (!micMuted() && voiceTurnBuf && voiceTurnBuf.hasPending()) {
      try { voiceTurnBuf.flushNow(); } catch (e) {}
    }
    setMicMuted(true);
    try { stopVoiceLoop(); } catch (e) {}
    try { if (recorder && recorder.state === 'recording') stopMic(true); } catch (e) {}
    syncDockControls();
  }

  function toggleMicMuted() {
    // Microphone toggles only unlock speaker output; they never change its mute setting.
    try { unlockSpeech(); } catch (e) {}
    if (recorderManaged && recorderActive()) {
      if (recorderPending) {
        stopMic(true);
      } else {
        // Finish this recording and send it to Compass.
        stopMic(false);
      }
      setMicMuted(true);
      syncDockControls();
      return;
    }
    if (compassDisconnected) {
      if (!micMuted()) {
        setMicMuted(true);
        syncDockControls();
        return;
      }
      // Explicitly unmuting reconnects Compass so the visitor can talk.
      compassDisconnected = false;
      disconnectedLoopWasOn = false;
    }
    clearFirstIntroMicCue();
    // One tap = one toggle. A tap on a mic that is ON mutes right away.
    // If the visitor already spoke and that speech is still buffered, submit
    // it first so the spoken command is not discarded, then mute in the same tap.
    // flushNow must run BEFORE mute/stopVoiceLoop: stopVoiceLoop cancels the
    // buffer, and onCommit drops the transcript once the mic is muted.
    if (!micMuted() && voiceLoop) {
      if (voiceTurnBuf && voiceTurnBuf.hasPending()) {
        try { voiceTurnBuf.flushNow(); } catch (e) {}
      }
      setMicMuted(true);
      // Mute ONLY the user's mic — NEVER stop, cancel, or interrupt Compass while
      // it is thinking, speaking, or running the tour.
      try { stopVoiceLoop(); } catch (e) {}
      try { if (recorder && recorder.state === 'recording') stopMic(true); } catch (e) {}
      if (ui && ui.chat.hidden && state !== 'thinking' && state !== 'speaking' && !tourActive) {
        setGlimpse('Mic muted — Compass is not listening. Tap the mic to talk again.', 'muted', 3500);
      }
      syncDockControls();
      return;
    }
    // An idle microphone is off even if a previous listening session left the
    // stored preference unmuted. The next tap starts listening again.
    // Mic shows OFF whenever it is not actually listening: a tap turns it ON and
    // starts listening (never flips an idle mic into "muted").
    if (micMuted() || !voiceLoop) {
      interruptCompassForMic();
      setMicMuted(false);
      recogInputFocused = false;
      try { if (ui && ui.input && doc.activeElement === ui.input) ui.input.blur(); } catch (e) {}
      unlockSpeech();
      compassAudioWasActive = false;
      compassAudioQuietSince = 0;
      if (useRecordedMic()) {
        inPlaceVoice = !!(ui && ui.chat.hidden);
        startRecorderTurn(true);
      } else {
        micTapStartsListening = true;
        try {
          if (ui && !ui.chat.hidden) {
            if (!voiceLoop) toggleMic();
          } else {
            startInPlaceListening();
          }
        } finally { micTapStartsListening = false; }
        if (!voiceLoop && !recorderActive()) setMicMuted(true);
      }
      syncDockControls();
      return;
    }
  }

  /* ── Talk in place (docked / minimized / top bar) + compact top glimpse ── */
  var glimpseEl = null;
  var glimpseTimer = null;
  function ensureGlimpse() {
    if (glimpseEl && glimpseEl.parentNode) return glimpseEl;
    var el = doc.createElement('div');
    el.className = 'pdx-co-glimpse';
    el.id = 'pdx-compass-glimpse';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.hidden = true;
    el.innerHTML = '<span class="pdx-co-glimpse-dot" aria-hidden="true"></span><span class="pdx-co-glimpse-body"><span class="pdx-co-glimpse-text"></span><span class="pdx-co-glimpse-followup" hidden></span></span>';
    el.addEventListener('click', function () {
      if (el.getAttribute('data-kind') === 'reply') {
        el.hidden = true;
        showChat({ focus: false });
      }
    });
    doc.body.appendChild(el);
    glimpseEl = el;
    return el;
  }
  var glimpsePlacementBound = false;
  var glimpsePlacementFrame = 0;
  var glimpsePlacementTimer = null;

  function placeGlimpse() {
    if (!glimpseEl) return;
    var top = 8;
    try {
      var vh = root.innerHeight || 800;
      var vw = (doc.documentElement && doc.documentElement.clientWidth) || root.innerWidth || 1200;
      var stripW = Math.min(608, vw - 16);
      var left = (vw - stripW) / 2;
      var right = left + stripW;
      var own = glimpseEl.getBoundingClientRect();
      if (own.width > 0) { left = own.left; right = own.right; }
      var height = own.height || (vw <= 640 ? 44 : 48);

      var selectors = [
        '#pdx-eye', '.pdx-eye-row', '#pdx-compass-standalone-strip', '#pdx-topnav',
        '#modal-top-bar', 'header', '#pdx-sticky-jump', '#pdx-profile-nav',
        '.vr-quickjump', '#browse-toolbar'
      ];
      var candidates = Array.prototype.slice.call(doc.querySelectorAll(selectors.join(',')));
      var body = doc.getElementById('modal-body');
      if (body) {
        for (var b = 0; b < body.children.length && b < 8; b++) {
          if (candidates.indexOf(body.children[b]) === -1) candidates.push(body.children[b]);
        }
      }

      var obstacles = [];
      for (var i = 0; i < candidates.length; i++) {
        var el = candidates[i];
        if (el === glimpseEl || el.hidden || (el.closest && el.closest('#pdx-compass-overlay, #pdx-compass-hero'))) continue;
        var r = el.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0 || r.bottom <= 0 || r.top >= vh) continue;
        if (r.right <= left || r.left >= right) continue;
        var cs = root.getComputedStyle ? root.getComputedStyle(el) : null;
        if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0')) continue;
        var fixed = !!(cs && (cs.position === 'fixed' || cs.position === 'sticky'));
        var mandatory = el.id === 'pdx-eye' || el.id === 'pdx-compass-standalone-strip' ||
          el.id === 'pdx-topnav' || el.id === 'modal-top-bar' ||
          (el.classList && el.classList.contains('pdx-eye-row')) ||
          (el.tagName === 'HEADER' && (fixed || r.top <= 160));
        if (r.height > Math.max(240, vh * 0.35)) continue;
        if (!mandatory) {
          if (!fixed) continue;
          // Side rails (the desktop profile outline) are not horizontal headers.
          if (r.height > 130 && r.width < vw * 0.4) continue;
        }
        if (mandatory) {
          // Ignore content that has moved far down the page; a header near the top
          // still pushes the caption below it.
          if (r.top > vh * 0.45) continue;
          top = Math.max(top, Math.round(r.bottom + 6));
        } else {
          obstacles.push(r);
        }
      }
      // Sticky navigation inside a profile or the tracker can sit directly below
      // the header. Move past any bar the caption would touch.
      obstacles.sort(function (a, b2) { return a.top - b2.top; });
      for (var j = 0; j < obstacles.length; j++) {
        var o = obstacles[j];
        if (o.top < top + height + 4 && o.bottom > top) top = Math.round(o.bottom + 6);
      }
    } catch (e) {}
    var value = top + 'px';
    if (glimpseEl.style.top !== value) glimpseEl.style.top = value;
  }

  function watchGlimpsePlacement() {
    if (glimpsePlacementBound) {
      startGlimpsePlacementTimer();
      return;
    }
    glimpsePlacementBound = true;
    function schedule() {
      if (!glimpseEl || glimpseEl.hidden || glimpsePlacementFrame) return;
      if (root.requestAnimationFrame) {
        glimpsePlacementFrame = root.requestAnimationFrame(function () {
          glimpsePlacementFrame = 0;
          if (glimpseEl && !glimpseEl.hidden) placeGlimpse();
        });
      } else placeGlimpse();
    }
    if (root.addEventListener) {
      root.addEventListener('scroll', schedule, { capture: true, passive: true });
      root.addEventListener('resize', schedule, { passive: true });
      root.addEventListener('load', schedule, true);
    }
    startGlimpsePlacementTimer();
  }

  function startGlimpsePlacementTimer() {
    if (glimpsePlacementTimer) return;
    // Headers and the Eye bar can mount or change height after the reply appears.
    glimpsePlacementTimer = setInterval(function () {
      if (!glimpseEl || glimpseEl.hidden) {
        clearInterval(glimpsePlacementTimer);
        glimpsePlacementTimer = null;
        return;
      }
      placeGlimpse();
    }, 300);
  }

  /* Plain, spoken-style text for banners and speech: markdown links become
     their label, source parentheticals that only hold a link are dropped,
     bare URLs and markdown marks are removed, and bullets become pauses. */
  function plainCompassText(text) {
    var t = String(text == null ? '' : text);
    t = t.replace(/\s*\(\s*!?\[[^\]\n]*\]\(\s*[^)\s]*\s*\)\s*\)/g, '');
    t = t.replace(/!?\[([^\]\n]*)\]\(\s*[^)\s]*\s*\)/g, '$1');
    t = t.replace(/\[([^\]\n]+)\]\[[^\]\n]*\]/g, '$1');
    t = t.replace(/\s*\(\s*https?:\/\/[^)\s]*\s*\)/gi, '');
    t = t.replace(/https?:\/\/\S+/gi, '');
    t = t.replace(/(^|\s)www\.\S+/gi, '$1');
    t = t.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/__([^_\n]+)__/g, '$1');
    t = t.replace(/(^|[\s(])\*([^*\n]+)\*(?=$|[\s).,;:!?])/g, '$1$2');
    t = t.replace(/`([^`\n]*)`/g, '$1');
    t = t.replace(/(^|\n)\s{0,3}#{1,6}\s+/g, '$1');
    t = t.replace(/\s*(?:[\u2022\u25E6\u2023])\s*/g, function (m, off, all) {
      var before = all.slice(0, off).replace(/\s+$/, '');
      return (!before || /[:.;!?]$/.test(before)) ? ' ' : '. ';
    });
    t = t.replace(/(^|\n)\s*[-*]\s+/g, '$1');
    // Join separate lines as sentences, keeping headings that end in a colon.
    t = t.split(/\n+/).map(function (line, idx, lines) {
      var lineText = line.trim();
      if (!lineText) return '';
      var next = '';
      for (var k = idx + 1; k < lines.length; k++) { if (lines[k].trim()) { next = lines[k].trim(); break; } }
      if (next && !/[.!?:;,…—–-]$/.test(lineText)) lineText += '.';
      return lineText;
    }).filter(Boolean).join(' ');
    t = t.replace(/\(\s*\)/g, '');
    return t.replace(/[ \t]{2,}/g, ' ').replace(/\s+([.,;:!?])/g, '$1').trim();
  }

  var glimpseKaraokeTimer = null;
  function stopGlimpseKaraoke() {
    if (glimpseKaraokeTimer) { clearInterval(glimpseKaraokeTimer); glimpseKaraokeTimer = null; }
  }
  function setGlimpse(text, kind, autoHideMs, followup) {
    var el = ensureGlimpse();
    if (glimpseTimer) { clearTimeout(glimpseTimer); glimpseTimer = null; }
    stopGlimpseKaraoke();
    if (!text) { el.hidden = true; return; }
    if (kind === 'handoff' && tourActive) { dismissHandoffGlimpse(); return; }
    var clean = plainCompassText(text).replace(/\s+/g, ' ').trim();
    var maxLen = kind === 'reply' ? 420 : 180;
    if (clean.length > maxLen) clean = clean.slice(0, maxLen - 3).trimEnd() + '…';
    var textEl = el.querySelector('.pdx-co-glimpse-text');
    if ((kind === 'reply' || !kind) && clean) {
      var words = clean.split(/\s+/).filter(Boolean);
      textEl.innerHTML = words.map(function (w, i) {
        return '<span class="pdx-co-kw" data-w="' + i + '">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>';
      }).join(' ');
      textEl.setAttribute('data-karaoke', 'live');
      textEl.scrollTop = 0;
      if (prefersReducedMotion()) {
        karaokePaint(words.length);
      } else {
        var kIdx = 0;
        karaokePaint(0);
        glimpseKaraokeTimer = setInterval(function () {
          if (andrewKaraoke) { stopGlimpseKaraoke(); return; }
          kIdx++;
          if (kIdx >= words.length) { karaokePaint(words.length); stopGlimpseKaraoke(); return; }
          karaokePaint(kIdx);
        }, 210);
      }
    } else {
      textEl.removeAttribute('data-karaoke');
      textEl.textContent = clean;
    }
    var fu = el.querySelector('.pdx-co-glimpse-followup');
    if (fu) {
      var fuText = followup ? plainCompassText(followup).replace(/\s+/g, ' ').trim() : '';
      fu.textContent = fuText;
      fu.hidden = !fuText;
    }
    textEl.removeAttribute('data-andrew-live');
    el.setAttribute('data-kind', kind || 'reply');
    el.hidden = false;
    placeGlimpse();
    watchGlimpsePlacement();
    if (autoHideMs) glimpseTimer = setTimeout(function () { glimpseTimer = null; if (glimpseEl && !voiceLoop) glimpseEl.hidden = true; }, autoHideMs);
  }
  /* PD-646: the first-welcome AI-guide handoff bubble ("I'm your AI guide for
     PolitiDex — now you can unmute your mic…") is shown with no auto-hide, so it
     stayed pinned on screen through the whole four-tab tour and sat over the
     tour stop captions. Once a tour starts it has done its job: dismiss it. */
  function dismissHandoffGlimpse() {
    if (!glimpseEl || glimpseEl.getAttribute('data-kind') !== 'handoff') return;
    if (glimpseTimer) { clearTimeout(glimpseTimer); glimpseTimer = null; }
    glimpseEl.hidden = true;
  }
  function keepCompactSurface() {
    // Docked mic / voice / Talk controls never open the full chat drawer.
    if (!ui || !inPlaceVoice) return;
    if (!ui.chat.hidden) {
      ui.chat.hidden = true;
      if (ui.root.getAttribute('data-mode') === 'chat') ui.root.setAttribute('data-mode', 'idle');
      ui.orb.setAttribute('aria-expanded', 'false');
    }
  }
  var micTapStartsListening = false;
  function startInPlaceListening() {
    if (!ui) return false;
    if (compassDisconnected) return false;
    if (firstIntroLocked || firstIntroMicLocked || heroActive || tourActive || miniTourActive || walkthroughActive) {
      interruptCompassForMic();
    }
    clearFirstIntroMicCue();
    if (firstIntroHandoffStarted) firstIntroUserUnmutedMic = true;
    if (micMuted()) setMicMuted(false);
    unlockSpeech();
    if (!ui.chat.hidden) { if (!voiceLoop) toggleMic(); return true; }
    inPlaceVoice = true;
    if (!voiceLoop && useRecordedMic() && micTapStartsListening) {
      startRecorderTurn(true);
      return true;
    }
    if (voiceLoop) {
      if (!recog && !micMuted() && !recogInputFocused && state !== 'thinking' && state !== 'speaking') {
        if (voiceRestartTimer) { clearTimeout(voiceRestartTimer); voiceRestartTimer = null; }
        startRecognitionTurn(false);
      }
      syncDockControls();
      return true;
    }
    if (SR()) {
      voiceLoop = true;
      var g = readGuided();
      if (g) { g.liveVoice = true; writeGuided(g); }
      if (startRecognitionTurn(false)) {
        setGlimpse('Listening… ask Compass anything.', 'listening');
        syncDockControls();
        return true;
      }
      voiceLoop = false;
    }
    if (canRecordMic()) {
      inPlaceVoice = true;
      startRecorderTurn(true);
      return true;
    }
    inPlaceVoice = false;
    setMicMuted(true);
    if (state === 'listening') setState('idle');
    setGlimpse('Voice listening is not available in this browser — tap the Compass emblem to type.', 'muted', 5000);
    syncDockControls();
    return false;
  }
  function toggleInPlaceTalk() {
    if (voiceLoop && !micMuted()) {
      var compact = !!(ui && ui.chat.hidden);
      stopVoiceLoop();
      if (compact) setGlimpse('Stopped listening. Tap Talk to start again.', 'muted', 3500);
      syncDockControls();
      return false;
    }
    return startInPlaceListening();
  }
  function toggleVoiceMuted() {
    var v = !voiceMuted();
    setVoiceMuted(v);
    if (v) {
      stopClip();
      andrewPendingGesture = null;
      if (andrewActive || activeUtterance) stopSpeaking();
      try { if (root.speechSynthesis && root.speechSynthesis.cancel) root.speechSynthesis.cancel(); } catch (e) {}
      if (heroSpeechState === 'speaking' || heroSpeechState === 'starting' || heroSpeechState === 'waiting') muteHeroVoice(false);
      showHearCue(false);
      if (state === 'speaking') setState('idle');
      // Keep the tour advancing on a timer while muted.
      if (tourActive && tourClipKey) karaokeTimed(tourClipKey, tourAfterClip);
    } else {
      unlockAudioSync();
      if (tourActive && tourClipKey && !tourEnding) tourSpeak(tourClipKey, tourSeq);
      else if (heroSpeechState === 'muted' && heroActive) { heroSpeechState = 'idle'; playHeroClip(true); }
    }
    syncDockControls();
  }
  var cornerHome = null;
  function viewportDims() {
    var dw = (doc.documentElement && doc.documentElement.clientWidth) || 0;
    var dh = (doc.documentElement && doc.documentElement.clientHeight) || 0;
    var vw = dw && root.innerWidth ? Math.min(dw, root.innerWidth) : (dw || root.innerWidth || 400);
    var vh = dh && root.innerHeight ? Math.min(dh, root.innerHeight) : (dh || root.innerHeight || 800);
    return { vw: vw, vh: vh };
  }
  function cornerHomeRect() {
    var dims = viewportDims();
    var vw = dims.vw, vh = dims.vh;
    try {
      if (!tourActive && ui.root.getAttribute('data-docked') !== 'true' && !heroActive) {
        var r = ui.orb.getBoundingClientRect();
        if (r.width) {
          cornerHome = {
            left: Math.max(8, Math.min(vw - r.width - 10, r.left)),
            top: Math.max(8, Math.min(vh - r.height - 10, r.top)),
            width: r.width,
            height: r.height
          };
        }
      }
    } catch (e) {}
    if (cornerHome) {
      return {
        left: Math.max(8, Math.min(vw - cornerHome.width - 10, cornerHome.left)),
        top: Math.max(8, Math.min(vh - cornerHome.height - 10, cornerHome.top)),
        width: cornerHome.width,
        height: cornerHome.height
      };
    }
    return { left: Math.max(8, vw - 74), top: Math.max(8, vh - 84), width: 56, height: 56 };
  }
  function placeDockControls() {
    if (!dockCtlEl || !ui) return;
    if (isCompassTucked()) {
      dockCtlEl.hidden = true;
      if (dockGhostEl) dockGhostEl.hidden = true;
      ensureTuckTab();
      if (tuckTabEl) tuckTabEl.hidden = false;
      return;
    }
    if (tuckTabEl) tuckTabEl.hidden = true;
    // Colt (Dec 27 2026): the mic left the top All-Seeing Eye bar, so the
    // bottom-right dock controls (mic, connect, tuck) stay attached to the
    // corner Compass even while it idles on the unified top-strip surface.
    var heroShowing = !!(heroActive && heroEl && !heroEl.hidden && !heroEl.classList.contains('is-docking'));
    // The floating mini-controls overlapped "Not right now" on the Compass hello
    // on phones, so they stay hidden while that welcome is open.
    var show = readSettings().floating && ui.root && !ui.root.hidden && !heroShowing;
    // Batch C (item 2): with the compact chat panel open, the parked corner
    // pill sat on top of the panel's Minimize / Pause / End session row.
    // The panel carries those same controls, so the pill steps aside.
    if (show && ui.chat && !ui.chat.hidden) show = false;
    dockCtlEl.hidden = !show;
    if (!show) { if (dockGhostEl) dockGhostEl.hidden = true; return; }
    var dims = viewportDims();
    var vw = dims.vw, vh = dims.vh;
    var pad = 10;
    var away = tourActive || ui.root.getAttribute('data-docked') === 'true' || heroActive;
    var r;
    try { r = ui.orb.getBoundingClientRect(); } catch (e) { return; }
    var w = Math.min(dockCtlEl.offsetWidth || 104, Math.max(80, vw - pad * 2));
    var h = dockCtlEl.offsetHeight || 36;
    // Colt (Dec 27 2026): with the chat drawer open the corner orb is hidden
    // (0x0 box at 0,0), which parked the mic/connect/tuck pill at the top-right
    // of the screen. Keep it attached to the bottom-right Compass corner.
    var orbHidden = !r || !r.width || !r.height;
    if (away || orbHidden) {
      // Orb is busy elsewhere (hero intro, tour, roaming): keep the controls parked by the corner home spot.
      dockCtlEl.classList.add('is-parked');
      var home = tourActive ? tourHome : cornerHomeRect();
      if (orbHidden && !away) home = cornerHomeRect();
      var homeLeft = Math.max(pad, Math.min(vw - (home.width || 56) - pad, home.left));
      var pl = homeLeft - w - 6;
      var pt = home.top + home.height / 2 - h / 2;
      if (pl < pad) { pl = vw - w - pad; pt = home.top - h - 8; }
      var tb = tourBarRect();
      if (tb && rectsOverlap({ left: pl, top: pt }, w, h, tb, 4)) pt = tb.top - h - 6;
      pl = Math.max(pad, Math.min(vw - w - pad, pl));
      pt = Math.max(pad, Math.min(vh - h - pad, pt));
      dockCtlEl.style.left = Math.round(pl) + 'px';
      dockCtlEl.style.top = Math.round(pt) + 'px';
    } else {
      dockCtlEl.classList.remove('is-parked');
      var orbW = r.width || 52;
      var orbLeft = Math.max(pad, Math.min(vw - orbW - pad, r.left));
      var left = orbLeft - w - 6;
      var top = r.top + (r.height || 52) / 2 - h / 2;
      if (left < pad) { left = vw - w - pad; top = r.top - h - 8; }
      if (followupEl) {
        try {
          var fr = followupEl.getBoundingClientRect();
          if (rectsOverlap({ left: left, top: top }, w, h, fr, 2)) top = fr.top - h - 4;
        } catch (e) {}
      }
      left = Math.max(pad, Math.min(vw - w - pad, left));
      top = Math.max(pad, Math.min(vh - h - pad, top));
      dockCtlEl.style.left = Math.round(left) + 'px';
      dockCtlEl.style.top = Math.round(top) + 'px';
    }
    if (dockGhostEl) {
      dockGhostEl.hidden = !tourActive;
      if (tourActive) {
        dockGhostEl.style.left = Math.round(tourHome.left) + 'px';
        dockGhostEl.style.top = Math.round(tourHome.top) + 'px';
        dockGhostEl.style.width = Math.round(tourHome.width) + 'px';
        dockGhostEl.style.height = Math.round(tourHome.height) + 'px';
      }
    }
  }

  /* ── Live interactive 4-tab guided tour ──────────────────────────────── */
  var TOUR_STEPS = [
    { tile: 'record', clip: 'tour-record', label: 'Explore the Record', color: '#f5c842' },
    { tile: 'ballot', clip: 'tour-ballot', label: 'Ballot and Location', color: '#7dd3fc' },
    { tile: 'join', clip: 'tour-people', label: 'Join the People', color: '#ef4444' },
    { tile: 'voice', clip: 'tour-district', label: 'District Voice', color: '#c084fc' }
  ];
  var tourActive = false;
  var tourIdx = -1;
  var tourSeq = 0;
  var tourClipKey = null;
  var tourAfterClip = null;
  var tourEnding = false;
  var tourBarEl = null;
  var tourHome = { left: 0, top: 0, width: 64, height: 64 };
  var tourAdvanceTimer = null;
  var tourSpots = [];

  function tourTiles() {
    return TOUR_STEPS.map(function (s) {
      var el = doc.querySelector('#pdx-first-visit-coach [data-pdxfc-tile="' + s.tile + '"]');
      return el && isShown(el) ? el : null;
    });
  }
  function isFourTabsRequest(text) {
    var t = String(text || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!t) return false;
    return /\b(show|walk|take|guide|tour|explain|tell)\b.*\b(four|4) (tabs|buttons|cards|directions|places|tiles)\b/.test(t) ||
      /^(the )?(four|4) (tabs|buttons|cards)$/.test(t);
  }
  function tourCurrentRect() {
    if (!tourActive || tourIdx < 0 || tourIdx >= TOUR_STEPS.length) return null;
    var el = tourTiles()[tourIdx];
    try { return el ? el.getBoundingClientRect() : null; } catch (e) { return null; }
  }
  function tourBarRect() {
    try { return tourBarEl && !tourBarEl.hidden ? tourBarEl.getBoundingClientRect() : null; } catch (e) { return null; }
  }
  function tourPillsHtml() {
    return TOUR_STEPS.map(function (st, k) {
      return '<button type="button" class="pdx-co-tourpill" data-tour-pill="' + k + '" aria-pressed="false" style="--pdx-co-pill-c:' + st.color + '">' + st.label.replace(' and ', ' &amp; ') + '</button>';
    }).join('');
  }
  function tourPaintPills(i, complete) {
    if (!tourBarEl) return;
    var pills = tourBarEl.querySelectorAll('[data-tour-pill]');
    for (var k = 0; k < pills.length; k++) {
      var on = !complete && k === i;
      pills[k].classList.toggle('is-on', on);
      pills[k].setAttribute('aria-pressed', on ? 'true' : 'false');
      if (complete) pills[k].classList.add('is-seen');
      else if (k === i) pills[k].classList.add('is-seen');
    }
  }
  function ensureTourBar() {
    if (tourBarEl && tourBarEl.parentNode) return tourBarEl;
    var el = doc.createElement('div');
    el.className = 'pdx-co-tourbar';
    el.id = 'pdx-compass-tourbar';
    el.setAttribute('role', 'toolbar');
    el.setAttribute('aria-label', 'Compass four-tab tour controls');
    el.innerHTML =
      '<span class="pdx-co-tourbar-step pdx-co-tourbar-pills" role="group" aria-label="Pick any direction">' + tourPillsHtml() + '</span>' +
      '<button type="button" class="pdx-co-tourbar-btn pdx-co-tourbar-next" data-tour="next">Next &rsaquo;</button>' +
      '<button type="button" class="pdx-co-tourbar-btn" data-tour="mute" aria-pressed="false">&#128266; Mute</button>' +
      '<button type="button" class="pdx-co-tourbar-btn" data-tour="skip">Skip</button>';
    el.addEventListener('click', function (ev) {
      var pill = ev.target.closest && ev.target.closest('[data-tour-pill]');
      if (pill && tourActive) {
        ev.stopPropagation();
        ev.preventDefault();
        stopClip();
        karaokeStopTimers();
        tourEnding = false;
        tourGo(parseInt(pill.getAttribute('data-tour-pill'), 10) || 0);
        return;
      }
      var b = ev.target.closest && ev.target.closest('[data-tour]');
      if (!b) return;
      ev.stopPropagation();
      ev.preventDefault();
      var k = b.getAttribute('data-tour');
      if (k === 'next') tourNext(true);
      else if (k === 'skip') {
        if (!b.disabled && b.getAttribute('aria-disabled') !== 'true') skipWelcomeTour();
      }
      else if (k === 'mute') toggleVoiceMuted();
    });
    doc.body.appendChild(el);
    tourBarEl = el;
    return el;
  }
  function placeTourBar() {
    if (!tourBarEl || tourBarEl.hidden) return;
    var tiles = tourTiles().filter(Boolean);
    if (!tiles.length) return;
    var top = Infinity, bottom = -Infinity;
    tiles.forEach(function (t) { var r = t.getBoundingClientRect(); top = Math.min(top, r.top); bottom = Math.max(bottom, r.bottom); });
    var vh = root.innerHeight || 800;
    var bh = tourBarEl.offsetHeight || 40;
    // Pin the control bar to the bottom edge (or the top edge if the tiles reach
    // down there) so the emblem + karaoke bubble own the space around the tiles.
    var y = vh - bh - 10;
    var where = 'bottom';
    if (bottom + 8 > y) { y = 8; where = 'top'; }
    if (where === 'top' && top < bh + 16) { y = vh - bh - 10; where = 'bottom'; }
    // End of tour: the 4 starting options sit in one row across the top.
    if (tourEnding || tourBarEl.getAttribute('data-complete') === 'true') { y = 8; where = 'top'; }
    tourBarEl.style.top = Math.round(y) + 'px';
    tourBarEl.setAttribute('data-edge', where);
  }

  function clearTourAdvance() { if (tourAdvanceTimer) { clearTimeout(tourAdvanceTimer); tourAdvanceTimer = null; } }
  function tourClearSpots() {
    for (var i = 0; i < tourSpots.length; i++) {
      try { tourSpots[i].classList.remove('pdx-co-tour-spot'); tourSpots[i].style.removeProperty('--pdx-co-tour-c'); } catch (e) {}
    }
    tourSpots = [];
  }

  function moveEmblemNear(target) {
    if (!ui || !ui.orbWrap) return;
    var wrap = ui.orbWrap;
    var size = ui.orb.getBoundingClientRect().width || 64;
    if (ui.root.getAttribute('data-docked') !== 'true') {
      var home = ui.orb.getBoundingClientRect();
      wrap.style.transition = 'none';
      wrap.style.left = home.left + 'px';
      wrap.style.top = home.top + 'px';
      ui.root.setAttribute('data-docked', 'true');
      try { void wrap.offsetWidth; } catch (e) {}
      wrap.style.transition = '';
    }
    if (!target) return;
    var r = target.getBoundingClientRect();
    var vw = root.innerWidth || 400, vh = root.innerHeight || 800;
    var left = r.left + r.width / 2 - size / 2;
    var top;
    var gridTop = Infinity, gridBottom = -Infinity;
    tourTiles().forEach(function (t) {
      if (!t) return;
      var tr = t.getBoundingClientRect();
      gridTop = Math.min(gridTop, tr.top);
      gridBottom = Math.max(gridBottom, tr.bottom);
    });
    if (!isFinite(gridTop)) { gridTop = r.top; gridBottom = r.bottom; }
    var bar = tourBarRect();
    var barBottom = bar && tourBarEl.getAttribute('data-edge') === 'bottom';
    var barTop = bar && tourBarEl.getAttribute('data-edge') === 'top';
    var belowTop = gridBottom + 10;
    var aboveTop = gridTop - size - 10;
    var belowFits = belowTop + size <= vh - 8 && !(barBottom && belowTop + size > bar.top - 6);
    var aboveFits = aboveTop >= 8 && !(barTop && aboveTop < bar.bottom + 6);
    var topRow = r.top < gridBottom - r.height - 2; // another row of tiles sits below this one
    if (topRow && aboveFits) top = aboveTop;
    else if (belowFits) top = belowTop;
    else if (aboveFits) top = aboveTop;
    else top = belowTop;
    left = Math.max(6, Math.min(vw - size - 6, left));
    top = Math.max(6, Math.min(vh - size - 6, top));
    wrap.style.left = Math.round(left) + 'px';
    wrap.style.top = Math.round(top) + 'px';
    setTimeout(function () { if (tourActive && target) aimNeedleAt(target); placeKaraoke(); placeDockControls(); }, 80);
    setTimeout(function () { if (tourActive && target) aimNeedleAt(target); placeKaraoke(); placeDockControls(); }, 760);
  }

  function isWelcomeTourRequest(text) {
    var t = String(text || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    t = t.replace(/^(hey |ok |okay |please )*(compass )?(please )*/, '');
    t = t.replace(/ (please|compass)$/, '').trim();
    return /^(can you |could you |would you |will you )?(please )?(show me around( politidex| the site| this site| here)?|give me (a|the) (tour|welcome tour)|take me on (a|the) tour|start (the |a )?(welcome |guided )?tour|(welcome|guided) tour|tour( me)?( the site)?|show me the site|walk me through (the )?site)$/.test(t);
  }

  var tourOwnsBackSentinel = false;
  var tourSkipTimer = null;
  var requestedWelcomeTour = false;

  function closeChatForWelcomeTour() {
    if (!ui) return;
    if (handoffTimer) { clearTimeout(handoffTimer); handoffTimer = null; }
    try { cancelIntro(true); } catch (e) {}
    if (ui.input) {
      ui.input.value = '';
      try { ui.input.blur(); } catch (e) {}
      autoGrowInput();
    }
    recogInputFocused = false;
    ui.welcome.hidden = true;
    ui.chat.hidden = true;
    ui.root.setAttribute('data-mode', 'idle');
    ui.orb.setAttribute('aria-expanded', 'false');
    markChatSessionOpen(false);
    if (compassBackSentinel) tourOwnsBackSentinel = true;
    // Reuse the chat's Back entry for the tour. Calling history.back() here
    // races with the tour and can take the visitor away from the page.
    pushCompassBackSentinel();
    if (compassBackSentinel) tourOwnsBackSentinel = true;
    try { ensureDockControls(); syncDockControls(); } catch (e) {}
    syncDrawerToViewport();
    syncUnifiedSurface();
    try { placeDockControls(); } catch (e) {}
  }

  function requestWelcomeTour(text) {
    restoreChat();
    appendMessage('user', text);
    queuedSpeechGeneration++;
    setMicMuted(true);
    stopVoiceLoop();
    stopMic(true);
    stopTurnAck();
    stopSpeaking();
    stopClip();
    stopMiniPageTour(false);
    firstIntroLocked = false;
    firstIntroMicLocked = false;
    if (ui.root) {
      ui.root.removeAttribute('data-first-intro');
      ui.root.setAttribute('data-first-intro-mic', 'unlocked');
    }
    try { unlockSpeech(); } catch (e) {}
    setState('idle');
    closeChatForWelcomeTour();
    releaseWelcomeHold();
    var interruption = micInterruptionSeq;
    var request = ++welcomeTourRequestSeq;

    function begin() {
      if (interruption !== micInterruptionSeq || request !== welcomeTourRequestSeq) return;
      if (ui && !ui.chat.hidden) return;
      var coach = root.PDXCoach;
      if (!coach || typeof coach._open !== 'function') {
        // No welcome component available: use the homepage and keep the request.
        try {
          ss().setItem('pdx_compass_requested_tour', String(Date.now()));
          root.location.assign('/');
        } catch (e) {}
        return;
      }
      var existing = doc.getElementById('pdx-first-visit-coach');
      if (existing && !tourTiles().some(Boolean) && typeof coach._close === 'function') {
        coach._close('skip');
      }
      if (!doc.getElementById('pdx-first-visit-coach')) coach._open('loc');
      try { welcomeExtras(); } catch (e) {}
      var tries = 0;
      (function attempt() {
        if (interruption !== micInterruptionSeq || request !== welcomeTourRequestSeq) return;
        if (ui && !ui.chat.hidden) return;
        if (startTour()) { requestedWelcomeTour = true; return; }
        if (++tries < 15) { setTimeout(attempt, 100); return; }
        appendMessage('system', 'The welcome tour could not open here. Try again from the homepage.');
      })();
    }
    if (root.PDXCoach) begin();
    else {
      var script = doc.createElement('script');
      var settled = false;
      var loaded = function () { if (settled) return; settled = true; begin(); };
      script.src = '/first-visit-coach.js';
      script.onload = loaded;
      script.onerror = loaded;
      (doc.head || doc.documentElement).appendChild(script);
      setTimeout(loaded, 5000);
    }
  }
  var welcomeTourRequestSeq = 0;

  function skipWelcomeTour() {
    if (tourActive) {
      try { markTutorialDone(); } catch (e) {}
      finishTourReturn();
    }
    // Skip leaves both the narration and the welcome overlay.
    try {
      var coach = root.PDXCoach;
      if (doc.getElementById('pdx-first-visit-coach') && coach && typeof coach._close === 'function') coach._close('skip');
    } catch (e) {}
    markWelcomed(true);
    setState('idle');
  }

  function startTour() {
    if (!ui) return false;
    var tiles = tourTiles();
    if (!tiles.some(Boolean)) return false;
    queuedSpeechGeneration++;
    stopSpeaking();
    hideFollowup();
    dismissHandoffGlimpse();
    if (heroActive) dockHero(true);
    if (ui.root.getAttribute('data-mode') === 'chat' || !ui.chat.hidden) closeChatForWelcomeTour();
    stopClip();
    try { if (root.speechSynthesis && root.speechSynthesis.cancel) root.speechSynthesis.cancel(); } catch (e) {}
    showHearCue(false);
    var wasTour = tourActive;
    tourActive = true;
    tourEnding = false;
    if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
    if (!wasTour) {
      try { var h = ui.orb.getBoundingClientRect(); tourHome = h.width ? { left: h.left, top: h.top, width: h.width, height: h.height } : cornerHomeRect(); } catch (e) {}
    }
    ui.root.setAttribute('data-compass-tour', 'active');
    doc.documentElement.setAttribute('data-pdx-compass-tour', 'active');
    ensureDockControls();
    var bar = ensureTourBar();
    bar.hidden = false;
    if (!wasTour) {
      requestedWelcomeTour = false;
      var skipButton = bar.querySelector('[data-tour="skip"]');
      if (tourSkipTimer) clearTimeout(tourSkipTimer);
      skipButton.disabled = true;
      skipButton.setAttribute('aria-disabled', 'true');
      skipButton.textContent = 'Skip';
      tourSkipTimer = setTimeout(function () {
        tourSkipTimer = null;
        skipButton.disabled = false;
        skipButton.setAttribute('aria-disabled', 'false');
        skipButton.textContent = 'Skip tour';
        firstIntroMicLocked = false;
        if (ui && ui.root) ui.root.setAttribute('data-first-intro-mic', 'unlocked');
        placeTourBar();
      }, 2000);
    }
    preloadClips();
    try { preloadTurnAcks(); } catch (eAck) {}
    tourGo(0);
    return true;
  }

  function tourGo(i) {
    if (!tourActive || (ui && ui.chat && !ui.chat.hidden)) return;
    dismissHandoffGlimpse();
    clearTourAdvance();
    tourSeq++;
    var seq = tourSeq;
    if (i >= TOUR_STEPS.length) { tourOutro(); return; }
    if (i < 0) i = 0;
    tourIdx = i;
    var step = TOUR_STEPS[i];
    var el = tourTiles()[i];
    tourClearSpots();
    if (el) {
      try {
        var rr = el.getBoundingClientRect();
        if (rr.top < 8 || rr.bottom > (root.innerHeight || 800) - 8) el.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      } catch (e) {}
      el.classList.add('pdx-co-tour-spot');
      el.style.setProperty('--pdx-co-tour-c', step.color);
      tourSpots.push(el);
      moveEmblemNear(el);
    }
    if (tourBarEl) {
      tourBarEl.removeAttribute('data-complete');
      tourPaintPills(i, false);
      tourBarEl.querySelector('[data-tour="next"]').innerHTML = i === TOUR_STEPS.length - 1 ? 'Finish &rsaquo;' : 'Next &rsaquo;';
    }
    placeTourBar();
    tourSpeak(step.clip, seq, step.label.replace(' and ', ' & '));
  }

  function tourSpeak(key, seq, stepLabel) {
    if (!tourActive || (ui && ui.chat && !ui.chat.hidden)) return;
    tourClipKey = key;
    karaokeShow(key, stepLabel || (tourEnding ? 'Tour' : ''));
    var after = tourAfterClip = function () {
      if (!tourActive || seq !== tourSeq) return;
      karaokeProgress(1);
      clearTourAdvance();
      tourAdvanceTimer = setTimeout(function () {
        tourAdvanceTimer = null;
        if (!tourActive || seq !== tourSeq) return;
        if (tourEnding) { finishTourReturn(); return; }
        tourGo(tourIdx + 1);
      }, 600);
    };
    if (voiceMuted() || !voiceAllowed()) { karaokeTimed(key, after); return; }
    playClip(key, {
      onStart: function () { setState('speaking'); },
      onEnd: function () { if (state === 'speaking') setState('idle'); after(); },
      onBlocked: function () {
        // Could not play (autoplay policy or load error): keep the visual tour going on a timer.
        karaokeTimed(key, after);
      }
    });
  }

  function tourNext() {
    if (!tourActive) return;
    if (tourEnding) { finishTourReturn(); return; }
    stopClip();
    karaokeStopTimers();
    tourGo(tourIdx + 1);
  }

  function tourOutro() {
    tourSeq++;
    var seq = tourSeq;
    tourEnding = true;
    tourIdx = -1;
    tourClearSpots();
    if (tourBarEl) {
      tourPaintPills(-1, true);
      tourBarEl.setAttribute('data-complete', 'true');
      tourBarEl.querySelector('[data-tour="next"]').textContent = 'Done';
      placeTourBar(); // end of tour: move the full-width options row to the top
    }
    returnEmblemHome();
    tourSpeak('tour-outro', seq, '');
  }

  function returnEmblemHome() {
    if (!ui) return;
    setNeedle(0);
    if (ui.root.getAttribute('data-docked') === 'true') {
      ui.root.removeAttribute('data-docked');
      ui.orbWrap.style.left = '';
      ui.orbWrap.style.top = '';
    }
    setTimeout(function () { placeKaraoke(); placeDockControls(); }, 120);
    setTimeout(function () { placeKaraoke(); placeDockControls(); }, 760);
  }

  function finishTourReturn() {
    if (!tourActive) return;
    tourActive = false;
    requestedWelcomeTour = false;
    if (tourSkipTimer) { clearTimeout(tourSkipTimer); tourSkipTimer = null; }
    if (tourOwnsBackSentinel) {
      tourOwnsBackSentinel = false;
      setTimeout(function () {
        if (tourActive || !ui || !ui.chat.hidden) {
          if (tourActive && compassBackSentinel) tourOwnsBackSentinel = true;
          return;
        }
        if (!ui.welcome.hidden) return;
        clearCompassBackSentinel(false);
      }, 0);
    }
    tourEnding = false;
    tourClipKey = null;
    tourSeq++;
    clearTourAdvance();
    stopClip();
    if (state === 'speaking') setState('idle');
    tourClearSpots();
    karaokeHide();
    if (tourBarEl) tourBarEl.hidden = true;
    dismissHandoffGlimpse();
    resumeListeningAfterCompassAudio();
    ui.root.removeAttribute('data-compass-tour');
    doc.documentElement.removeAttribute('data-pdx-compass-tour');
    returnEmblemHome();
    if (dockGhostEl) dockGhostEl.hidden = true;
    if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
    setTimeout(function () { placeDockControls(); if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface(); }, 800);
  }
  function endTour(skip) {
    if (!tourActive) return;
    try { markTutorialDone(); } catch (e) {}
    if (skip) { finishTourReturn(); return; }
    tourOutro();
  }

  // Tap any of the four Welcome tiles during the tour → jump straight to that stop.
  doc.addEventListener('click', function (ev) {
    if (!tourActive) return;
    var t = ev.target && ev.target.closest && ev.target.closest('#pdx-first-visit-coach [data-pdxfc-tile]');
    if (!t) return;
    var k = t.getAttribute('data-pdxfc-tile');
    for (var i = 0; i < TOUR_STEPS.length; i++) {
      if (TOUR_STEPS[i].tile === k) {
        ev.preventDefault();
        ev.stopPropagation();
        stopClip();
        karaokeStopTimers();
        tourEnding = false;
        tourGo(i);
        return;
      }
    }
  }, true);
  // Welcome closed mid-tour → end the tour cleanly.
  if (typeof setInterval === 'function') setInterval(function () {
    if (tourActive && !welcomeOpen()) finishTourReturn();
    if (ui) {
      if (typeof syncUnifiedSurface === 'function') syncUnifiedSurface();
      placeDockControls();
      if (karaokeEl && !karaokeEl.hidden) placeKaraoke();
    }
  }, 250);
  root.addEventListener('resize', function () { cornerHome = null; placeTourBar(); placeKaraoke(); placeDockControls(); });

  /* ── Intro clip (male neural voice) ─────────────────────────────────── */
  var introTapArmed = false;
  function armIntroTap() {
    if (introTapArmed) return;
    introTapArmed = true;
    var handler = function (ev) {
      if (heroSpeechState !== 'waiting') { cleanup(); return; }
      if (ev && ev.type === 'keydown' && (ev.key === 'Shift' || ev.key === 'Control' || ev.key === 'Alt' || ev.key === 'Meta')) return;
      var onCue = ev && ev.target && ev.target.closest && ev.target.closest('.pdx-co-hear');
      var onMic = ev && ev.target && ev.target.closest && ev.target.closest('[data-dock="mic"], [data-co="mic"], [data-co="mic-legacy"], [data-co="talk"], [data-co-bar="mic"], [data-co-bar="talk"], [data-hero="mic"]');
      cleanup();
      if (onCue || onMic) return; // microphone controls take priority over the greeting
      unlockAudioSync();
      playHeroClip(true);
    };
    function cleanup() {
      introTapArmed = false;
      doc.removeEventListener('click', handler, true);
      doc.removeEventListener('touchend', handler, true);
      doc.removeEventListener('keydown', handler, true);
      doc.removeEventListener('pointerdown', handler, true);
    }
    doc.addEventListener('click', handler, true);
    doc.addEventListener('touchend', handler, true);
    doc.addEventListener('keydown', handler, true);
  }

  function playHeroClip(fromGesture) {
    if (heroSpeechState === 'speaking' || heroSpeechState === 'starting' || heroSpeechState === 'done') return;
    if (heroSpeechState === 'muted') return;
    if (!heroVoiceAllowed()) { heroSpeechState = 'muted'; showHearCue(false); return; }
    if (heroActive && !firstIntroLocked && !firstIntroHandoffStarted) beginFirstIntroLock();
    heroSpeechState = 'starting';
    preloadClips();
    try { preloadTurnAcks(); } catch (eAck) {}
    playClip('intro', {
      onStart: function () {
        if (heroSpeechState === 'muted') { stopClip(); return; }
        heroSpeechState = 'speaking';
        showHearCue('mute');
        setHeroCaptionSpeaking(true);
        setState('speaking');
        karaokeShow('intro', '');
      },
      onEnd: function () {
        if (heroSpeechState === 'muted') return;
        heroSpeechState = 'done';
        showHearCue(false);
        setHeroCaptionSpeaking(false);
        karaokeHide();
        if (state === 'speaking') setState('idle');
      },
      onBlocked: function (why) {
        if (heroSpeechState === 'muted' || heroSpeechState === 'done') return;
        if (why === 'error' || why === 'no-audio') {
          // Clip failed to load: fall back to the built-in voice.
          heroSpeechState = 'idle';
          speakHeroIntro(fromGesture);
          return;
        }
        heroSpeechState = 'waiting';
        showHearCue('hear');
        armIntroTap();
      }
    });
  }


  /* ══ Unified Compass + All-Seeing Eye slim sticky top strip ═══════════ */
  var TOP_LINE_KEY = 'pdx_compass_last_line_v1';
  var DEFAULT_TOP_LINE = 'Search the record: a name, a bill number, or an issue.';
  var topStripBound = false;
  var lastTopStripLine = DEFAULT_TOP_LINE;

  function hasUnifiedEyeBar() {
    return !!(doc.getElementById('pdx-eye') && doc.getElementById('pdx-compass-topstrip'));
  }

  function isCompassActiveSurface() {
    if (heroActive || tourActive || walkthroughActive || introActive || followupEl || inPlaceVoice) return true;
    if (welcomeOpen()) return true;
    if (ui && ui.root) {
      if (ui.root.getAttribute('data-docked') === 'true') return true;
      var m = ui.root.getAttribute('data-mode');
      if (m === 'chat' || m === 'welcome' || m === 'intro') return true;
    }
    if (state === 'speaking' || state === 'listening' || state === 'thinking') return true;
    return false;
  }

  function syncTopBarMuteButtons(mm, vm) {
    mm = !!mm || (!voiceLoop && !recorderActive()); // honest: mic reads OFF until it is actually listening
    var eye = doc.getElementById('pdx-eye');
    if (!eye) return;
    var m = eye.querySelector('[data-co-bar="mic"]');
    var v = eye.querySelector('[data-co-bar="voice"]');
    var t = eye.querySelector('[data-co-bar="talk"]');
    if (t) {
      var live = voiceLoop && !mm;
      t.setAttribute('aria-pressed', live ? 'true' : 'false');
      t.setAttribute('aria-label', live ? 'Compass is listening — tap to stop listening' : 'Talk to Compass — start listening');
      t.title = live ? 'Listening… tap to stop' : 'Talk to Compass';
      t.classList.toggle('is-live', live);
      var tl = t.querySelector('.pdx-co-bar-talk-label');
      if (tl) tl.textContent = live ? 'Listening' : 'Talk';
    }
    if (m) {
      m.innerHTML = mm ? ICON_MIC_OFF : ICON_MIC;
      m.setAttribute('aria-pressed', mm ? 'true' : 'false');
      m.setAttribute('aria-label', mm ? 'Unmute mic — start listening' : 'Mute mic — stop listening');
      m.title = mm ? 'Unmute mic (start listening)' : 'Mute mic (stop listening)';
      m.classList.toggle('is-locked', false);
      m.setAttribute('aria-disabled', 'false');
      m.classList.toggle('is-mic-cue', firstIntroMicCue && mm);
      m.classList.toggle('is-off', mm);
    }
    if (v) {
      v.innerHTML = vm ? ICON_SPK_OFF : ICON_SPK;
      v.setAttribute('aria-pressed', vm ? 'true' : 'false');
      v.setAttribute('aria-label', vm ? 'Unmute voice — turn Compass spoken audio back on' : 'Mute voice — turn Compass spoken audio off');
      v.title = vm ? 'Unmute voice (audio on)' : 'Mute voice (audio off)';
      v.classList.toggle('is-off', vm);
    }
  }

  // Compass fix #6: raw Markdown links ([Your Stances](/my-stances)) never show
  // in the top caption bar or the karaoke captions.
  function stripCompassMarkdownLinks(text) {
    return String(text == null ? '' : text)
      .replace(/!?\[([^\]\n]*)\]\(\s*[^)\s]*\s*\)/g, '$1')
      .replace(/\*\*([^*\n]+)\*\*/g, '$1');
  }

  // Colt (Dec 27 2026): the All-Seeing Eye caption strip is the search side
  // only. It no longer mirrors Compass greetings, replies, or karaoke captions.
  var EYE_STRIP_LINE = 'Search the record: a name, a bill number, or an issue.';
  function setTopStripLine(text) {
    text = EYE_STRIP_LINE;
    var clean = stripCompassMarkdownLinks(text).replace(/\s+/g, ' ').trim();
    if (!clean) return;
    if (clean.length > 220) clean = clean.slice(0, 217).trimEnd() + '…';
    lastTopStripLine = clean;
    try { if (ss()) ss().setItem(TOP_LINE_KEY, clean); } catch (e) {}
    var txtEl = doc.getElementById('pdx-compass-topstrip-text');
    // Compass fix #7: while a live Andrew reply is karaoke-highlighted, a repeat of
    // the same line (log append, arrival sync) must not flatten the word spans.
    var liveSame = !!(txtEl && txtEl.getAttribute('data-karaoke') === 'live' && andrewKaraoke &&
      txtEl.querySelector('.pdx-co-kw') &&
      (txtEl.textContent.replace(/\s+/g, ' ').trim() === clean ||
       karaokeWords.join(' ').slice(0, 220).indexOf(clean.replace(/…$/, '').trim()) === 0));
    if (txtEl && !liveSame) {
      if (txtEl.getAttribute('data-karaoke') === 'live') txtEl.removeAttribute('data-karaoke');
      txtEl.textContent = clean;
    }
    var lineBtn = doc.querySelector('#pdx-compass-topstrip .pdx-co-topstrip-line');
    if (lineBtn) lineBtn.title = clean;
  }

  function getTopStripLine() {
    var txtEl = doc.getElementById('pdx-compass-topstrip-text');
    return (txtEl && txtEl.textContent) ? txtEl.textContent : lastTopStripLine;
  }

  function launchGuidedTour() {
    unlockAudioSync();
    if (ui && ui.root.getAttribute('data-mode') === 'chat') sitBack();
    if (startTour()) return true;
    try {
      var coach = root.PDXCoach;
      if (coach && typeof coach._open === 'function' && !doc.getElementById('pdx-first-visit-coach')) {
        if (!coach._open('')) coach._open('loc');
      } else {
        openWelcome();
      }
    } catch (e) { openWelcome(); }
    var launchInterruption = micInterruptionSeq;
    setTimeout(function () { if (launchInterruption === micInterruptionSeq) startTour(); }, 90);
    return true;
  }

  function syncUnifiedSurface() {
    if (!ui || !ui.root) return 'active';
    var unified = hasUnifiedEyeBar();
    ui.root.setAttribute('data-unified-eye', unified ? 'true' : 'false');
    var surface = (unified && !isCompassActiveSurface()) ? 'topstrip' : 'active';
    ui.root.setAttribute('data-surface', surface);
    try { doc.documentElement.setAttribute('data-pdx-compass-surface', surface); } catch (e) {}
    var strip = doc.getElementById('pdx-compass-topstrip');
    if (strip) {
      strip.setAttribute('data-state', state || 'idle');
      strip.setAttribute('data-surface', surface);
      strip.hidden = !readSettings().floating;
    }
    var embBtn = doc.getElementById('pdx-eye-compass-btn');
    if (embBtn) {
      embBtn.setAttribute('aria-expanded', ui.root.getAttribute('data-mode') === 'chat' ? 'true' : 'false');
    }
    syncTopBarMuteButtons(micMuted(), voiceMuted());
    if (dockCtlEl) placeDockControls();
    return surface;
  }

  // Compass fix #7: pages without the homepage All-Seeing Eye bar (Find Your
  // Districts /find, Ballot & Location) get their own slim Compass caption strip
  // pinned under the page header, so Compass stays visible and captions (with the
  // live karaoke highlight) keep showing after Compass navigates there.
  function isIssueFileSurface() {
    var p = currentPath();
    if (/^\/(i|issue)(\/|$)/.test(p)) return true;
    if (doc.querySelector('.pdx-issue-bar')) return true;
    var ov = doc.getElementById('pdx-issue-file');
    if (ov && !ov.hidden) return true;
    return false;
  }

  function ensureStandaloneTopStrip() {
    if (isIssueFileSurface()) {
      var existingWrap = doc.getElementById('pdx-compass-standalone-strip');
      if (existingWrap) {
        existingWrap.hidden = true;
        existingWrap.setAttribute('data-pdx-hidden-issue', '1');
      }
      return null;
    }
    if (doc.getElementById('pdx-compass-topstrip')) return doc.getElementById('pdx-compass-topstrip');
    if (doc.getElementById('pdx-eye')) return null;
    if (!doc.body || pageKind() !== 'public') return null;
    var path = currentPath();
    if (path === '/stance-guide' || path === '/compass') return null;
    if (!doc.getElementById('pdx-co-standalone-strip-css')) {
      var st = doc.createElement('style');
      st.id = 'pdx-co-standalone-strip-css';
      st.textContent =
        '#pdx-compass-standalone-strip{position:sticky;top:0;z-index:2147482000;display:flex;justify-content:center;padding:4px 8px;background:rgba(7,14,28,0.92);border-bottom:1px solid rgba(245,200,66,0.22);}' +
        '#pdx-compass-standalone-strip[hidden]{display:none !important;}' +
        '#pdx-compass-standalone-strip .pdx-co-topstrip{display:flex;align-items:center;gap:0.42rem;width:100%;max-width:720px;padding:0.2rem 0.5rem 0.2rem 0.62rem;min-height:26px;border-radius:9999px;background:rgba(11,22,40,0.82);border:1px solid rgba(245,200,66,0.28);overflow:hidden;}' +
        '#pdx-compass-standalone-strip .pdx-co-topstrip[hidden]{display:none !important;}' +
        '#pdx-compass-standalone-strip .pdx-co-topstrip-dot{flex-shrink:0;width:6px;height:6px;border-radius:9999px;background:#f5c842;box-shadow:0 0 6px rgba(245,200,66,0.7);}' +
        '#pdx-compass-standalone-strip .pdx-co-topstrip[data-state="listening"] .pdx-co-topstrip-dot{background:#38bdf8;}' +
        '#pdx-compass-standalone-strip .pdx-co-topstrip-who{flex-shrink:0;font:700 0.66rem/1 "Barlow Condensed","Barlow",sans-serif;letter-spacing:0.08em;text-transform:uppercase;color:#f5c842;}' +
        '#pdx-compass-standalone-strip .pdx-co-topstrip-line{flex:1;min-width:0;appearance:none;border:0;background:transparent;padding:0;margin:0;text-align:left;color:#e7eefb;font:400 0.76rem/1.25 "Barlow",sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer;}' +
        '#pdx-compass-standalone-strip .pdx-co-topstrip-tour{flex-shrink:0;appearance:none;border:1px solid rgba(148,163,184,0.3);background:rgba(19,35,63,0.82);color:#dbe7ff;border-radius:9999px;padding:0 0.5rem;height:18px;font:700 0.62rem/1 "Barlow Condensed","Barlow",sans-serif;letter-spacing:0.06em;text-transform:uppercase;cursor:pointer;}' +
        '@media (max-width:768px){#pdx-compass-standalone-strip[data-pdx-profile="1"]{display:none !important;}}';
      (doc.head || doc.documentElement).appendChild(st);
    }
    var wrap = doc.createElement('div');
    wrap.id = 'pdx-compass-standalone-strip';
    wrap.className = 'pdx-co-standalone-strip';
    wrap.setAttribute('data-standalone', 'true');
    if (/^\/p\//.test(path) || doc.querySelector('.profile-hero')) wrap.setAttribute('data-pdx-profile', '1');
    wrap.innerHTML =
      '<div id="pdx-compass-topstrip" class="pdx-co-topstrip" data-state="idle" role="status" aria-live="polite">' +
        '<span class="pdx-co-topstrip-dot" aria-hidden="true"></span>' +
        '<span class="pdx-co-topstrip-who">All-Seeing Eye</span>' +
        '<span class="pdx-co-topstrip-line"><span id="pdx-compass-topstrip-text"></span></span>' +
      '</div>';
    var hdr = doc.querySelector('header.pdx-sh-bar, body > header');
    if (hdr && hdr.parentNode) hdr.parentNode.insertBefore(wrap, hdr.nextSibling);
    else doc.body.insertBefore(wrap, doc.body.firstChild);
    var txt = doc.getElementById('pdx-compass-topstrip-text');
    var line = lastTopStripLine || DEFAULT_TOP_LINE;
    try { var saved = ss() && ss().getItem(TOP_LINE_KEY); if (saved) line = saved; } catch (e) {}
    if (txt) txt.textContent = stripCompassMarkdownLinks(line);
    wrap.hidden = !readSettings().floating;
    try { dockStandaloneStripInIssueFile(); } catch (e) {}
    return doc.getElementById('pdx-compass-topstrip');
  }

  // Issue File (/i/<key>): the document's own bar is fixed and <body> does not
  // scroll (the panel's .pdxif-body does), so a sticky strip left after that bar
  // just sat ~64px down the screen, and its z-index painted it over the fixed
  // panel, slicing through the issue title and the bill cards. Dock it inside
  // .pdxif-panel right after .pdxif-top, where it takes its own row in the
  // panel's column and stays put above the scrolling body.
  var issueFileDockWatch = null;
  function dockStandaloneStripInIssueFile() {
    if (!isIssueFileSurface()) return;
    var wrap = doc.getElementById('pdx-compass-standalone-strip');
    if (!wrap) return;
    wrap.hidden = true;
    wrap.setAttribute('data-pdx-hidden-issue', '1');
  }

  // Tutorial button (formerly "Walkthroughs"): shown for a visitor's first
  // 3 visits only, and hidden for good once they finish or skip the guided tour.
  var TUTORIAL_VISITS_KEY = 'pdx_tutorial_visits_v1';
  var TUTORIAL_VISIT_SESSION_KEY = 'pdx_tutorial_visit_counted_v1';
  var TUTORIAL_DONE_KEY = 'pdx_tutorial_done_v1';
  var tutorialVisitsCache = null;
  function tutorialVisitCount() {
    if (tutorialVisitsCache != null) return tutorialVisitsCache;
    var n = 0;
    try { n = parseInt((ls() && ls().getItem(TUTORIAL_VISITS_KEY)) || '0', 10) || 0; } catch (e) { n = 0; }
    var counted = false;
    try { counted = !!(ss() && ss().getItem(TUTORIAL_VISIT_SESSION_KEY) === '1'); } catch (e) {}
    if (!counted) {
      n += 1;
      try { if (ls()) ls().setItem(TUTORIAL_VISITS_KEY, String(n)); } catch (e) {}
      try { if (ss()) ss().setItem(TUTORIAL_VISIT_SESSION_KEY, '1'); } catch (e) {}
    }
    tutorialVisitsCache = n;
    return n;
  }
  function markTutorialDone() {
    try { if (ls()) ls().setItem(TUTORIAL_DONE_KEY, '1'); } catch (e) {}
    syncTutorialButton();
  }
  function tutorialButtonHidden() {
    try { if (ls() && ls().getItem(TUTORIAL_DONE_KEY) === '1') return true; } catch (e) {}
    return tutorialVisitCount() > 3;
  }
  function syncTutorialButton() {
    if (!ui || !ui.wtToggle) return;
    var hide = tutorialButtonHidden();
    ui.wtToggle.hidden = hide;
    if (hide && ui.wtPicker) ui.wtPicker.hidden = true;
  }

  function bindUnifiedTopStrip() {
    try { syncTutorialButton(); } catch (e) {}
    if (topStripBound) return;
    try { ensureStandaloneTopStrip(); } catch (e) {}
    var eye = doc.getElementById('pdx-eye') || doc.getElementById('pdx-compass-standalone-strip');
    if (!eye) return;
    topStripBound = true;
    try {
      var saved = ss() && ss().getItem(TOP_LINE_KEY);
      if (saved) setTopStripLine(saved);
    } catch (e) {}
    eye.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest && ev.target.closest('[data-co-bar]');
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      var action = btn.getAttribute('data-co-bar');
      if (action === 'ask') {
        unlockAudioSync();
        if (ui && ui.root.getAttribute('data-mode') === 'chat') sitBack();
        else showChat({ focus: true });
      } else if (action === 'tour') {
        launchGuidedTour();
      } else if (action === 'talk') {
        ensureDockControls();
        toggleInPlaceTalk();
      } else if (action === 'mic') {
        ensureDockControls();
        toggleMicMuted();
        keepCompactSurface();
      } else if (action === 'voice') {
        ensureDockControls();
        toggleVoiceMuted();
        keepCompactSurface();
      }
    });
    doc.addEventListener('pdx:coach-dismissed', function () {
      if ((heroActive || heroEl) && !tourActive && heroSpeechState !== 'speaking') dockHero(true);
      setTimeout(syncUnifiedSurface, 20);
    });
    syncTopBarMuteButtons(micMuted(), voiceMuted());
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
    formatForSpeech: formatForSpeech,
    SUNLIGHT_ROUTES: SUNLIGHT_ROUTES,
    detectSunlightSolutionIntent: detectSunlightSolutionIntent,
    buildSunlightSolutionReply: buildSunlightSolutionReply,
    buildSetStancesHowToReply: buildSetStancesHowToReply,
    isSiteHowToQuestion: isSiteHowToQuestion,
    readGuidedFlow: readGuided,
    stopCompassGuide: stopCompassGuide,
    QUESTION: QUESTION,
    isGuestCapResult: isGuestCapResult,
    renderGuestCapCard: renderGuestCapCard,
    INTRO_TOTAL_MS: INTRO_TOTAL_MS,
    ROSE_SVG: ROSE_SVG,
    CHAT_KEY: CHAT_KEY,
    VOICE_PRESETS: VOICE_PRESETS,
    SPEED_RATES: SPEED_RATES,
    pickVoice: pickVoice,
    isMaleVoice: isMaleVoice,
    isFemaleVoice: isFemaleVoice,
    startTour: startTour,
    isFourTabsRequest: isFourTabsRequest,
    TOUR_STEPS: TOUR_STEPS,
    CLIP_TEXT: CLIP_TEXT,
    aimAngle: aimAngle,
    dockPosition: dockPosition,
    undock: undock,
    readSettings: readSettings,
    writeSettings: writeSettings,
    pageKind: pageKind,
    mount: mountOverlay,
    replayIntro: function () { markWelcomed(false); if (ui && !welcomeOpen()) { userInterruptedCompass = false; startHeroIntro({ replay: true }); } },
    guideTo: guideTo,
    clearHighlight: clearHighlight,
    pointAndTeach: pointAndTeach,
    clearPointAndTeach: clearPointAndTeach,
    GUIDED_WALKTHROUGHS: GUIDED_WALKTHROUGHS,
    WALKTHROUGH_STATE_KEY: WALKTHROUGH_STATE_KEY,
    startGuidedWalkthrough: startGuidedWalkthrough,
    stopGuidedWalkthrough: stopGuidedWalkthrough,
    advanceGuidedWalkthrough: advanceGuidedWalkthrough,
    resumeGuidedWalkthrough: resumeGuidedWalkthrough,
    readGuidedWalkthroughState: readGuidedWalkthroughState,
    collectPageManifest: collectPageManifest,
    resolveCompassTarget: resolveCompassTarget,
    executeStageDirections: executeStageDirections,
    triggerScaleFocusEasing: triggerScaleFocusEasing,
    clearFocusEasing: clearFocusEasing,
    runWalkthrough: runWalkthrough,
    cancelWalkthrough: cancelWalkthrough,
    isSafeWalkthroughTapTarget: isSafeWalkthroughTapTarget,
    yieldActiveGlide: yieldActiveGlide,
    setRoamingMode: setRoamingMode,
    setDrawerView: setDrawerView,
    openProfile: function () { showChat({ view: 'profile' }); },
    setState: setState,
    getState: function () { return state; },
    syncUnifiedSurface: syncUnifiedSurface,
    setTopStripLine: setTopStripLine,
    getTopStripLine: getTopStripLine,
    getSurface: function () { return ui && ui.root ? ui.root.getAttribute('data-surface') : 'active'; },
    launchGuidedTour: launchGuidedTour,
    computeTourCalloutPosition: computeTourCalloutPosition,
    VOICE_SILENCE_DEBOUNCE_MS: VOICE_SILENCE_DEBOUNCE_MS,
    RECORDED_SILENCE_STOP_MS: RECORDED_SILENCE_STOP_MS,
    RECORDED_MAX_TURN_MS: RECORDED_MAX_TURN_MS,
    recordedTurnShouldStop: recordedTurnShouldStop,
    VOICE_LISTEN_WINDOW_MS: VOICE_LISTEN_WINDOW_MS,
    ECHO_COOLDOWN_MS: ECHO_COOLDOWN_MS,
    voiceSilenceDebounceMs: voiceSilenceDebounceMs,
    echoGateClosed: echoGateClosed,
    compassOutputActive: compassOutputActive,
    createVoiceTurnBuffer: createVoiceTurnBuffer,
    isNoiseFragment: isNoiseFragment,
    bargeInSpeech: bargeInSpeech,
    firstIntroLocked: function () { return !!firstIntroLocked; },
    voiceLoopActive: function () { return !!voiceLoop; },
    inPlaceVoiceActive: function () { return !!inPlaceVoice; },
    micMuted: micMuted,
    micButtonLocked: micButtonLocked,
    firstIntroMicCue: function () { return !!firstIntroMicCue; },
    startInPlaceListening: startInPlaceListening,
    HERO_READY_HANDOFF: HERO_READY_HANDOFF,
    detectClientZip: detectClientZip,
    detectTopicIntent: detectTopicIntent,
    enrichFindHref: enrichFindHref,
    buildRepIssueHref: buildRepIssueHref,
    voiceMuted: voiceMuted,
    toggleVoiceMuted: toggleVoiceMuted,
    toggleMicMuted: toggleMicMuted,
    interruptForMic: interruptCompassForMic,
    toggleCompassPause: toggleCompassPause,
    toggleCompassPauseOnly: toggleCompassPauseOnly,
    pauseCompassPlayback: pauseCompassPlayback,
    resumeCompassPlayback: resumeCompassPlayback,
    setCompassTucked: setCompassTucked,
    isCompassTucked: isCompassTucked,
    runArrivalMiniPageTour: runArrivalMiniPageTour,
    stopMiniPageTour: stopMiniPageTour,
    MINI_PAGE_TOURS: MINI_PAGE_TOURS,
    isCompassPaused: function () { return !!compassPaused; },
    isCompassDisconnected: function () { return !!compassDisconnected; },
    detectClientNavigationIntent: detectClientNavigationIntent,
    COMPASS_SITE_MAP: COMPASS_SITE_MAP,
    COMPASS_ROUTE_ALIASES: COMPASS_ROUTE_ALIASES,
    resolveCompassSiteRoute: resolveCompassSiteRoute,
    safeCompassNavHref: safeCompassNavHref,
    executeStageDirections: executeStageDirections,
    cancelPendingPageNavigation: cancelPendingPageNavigation,
    speak: speak,
    sendVoiceTranscript: sendVoiceTranscript,
    validateCompassInpageAction: validateCompassInpageAction,
    runCompassInpageAction: runCompassInpageAction,
    executeCompassInpageAction: executeCompassInpageAction,
    resumeCompassInpageAction: resumeCompassInpageAction,
    resumeCompassPageNav: resumeCompassPageNav,
    executeGuidedAnswer: executeGuidedAnswer,
    resumeGuidedAnswer: resumeGuidedAnswer,
    stopGuidedAnswer: stopGuidedAnswer,
    GUIDED_ANSWER_KEY: GUIDED_ANSWER_KEY,
    detectClientPageNavFallback: detectClientPageNavFallback,
    inferCompassPageNav: inferCompassPageNav,
    COMPASS_INPAGE_ACTIONS: COMPASS_INPAGE_ACTIONS,
    COMPASS_ACTION_HANDOFF_KEY: COMPASS_ACTION_HANDOFF_KEY,
    glideAndClickTarget: glideAndClickTarget,
    resumeHandsFreeCursor: resumeHandsFreeCursor,
    tryHandsFreeCursorCommand: tryHandsFreeCursorCommand,
    parseHandsFreeCursorCommand: parseHandsFreeCursorCommand,
    executeCursorAction: executeCursorAction,
    HANDSFREE_CURSOR_HANDOFF_KEY: HANDSFREE_CURSOR_HANDOFF_KEY
  };


  /* Hands-free cursor: browser mirror of netlify/lib/compass-handsfree-cursor.mjs */
  // "HANDSFREE-CURSOR-PURE-BEGIN" and "HANDSFREE-CURSOR-PURE-END";
// HANDSFREE-CURSOR-PURE-BEGIN
var HANDSFREE_CURSOR_HANDOFF_KEY = 'pdx_compass_cursor_handoff_v1';
var HANDSFREE_CURSOR_HANDOFF_TTL_MS = 120000;
var HANDSFREE_CURSOR_SECTIONS = ['word-vs-action', 'executive-actions', 'voting-record', 'stances', 'stance-topic', 'bills', 'money', 'evidence', 'overview'];
var HANDSFREE_CURSOR_ACADEMY_OPS = ['expand_all', 'collapse_all', 'open_lesson', 'track'];
var HANDSFREE_CURSOR_TRACKS = ['foundations', 'documents', 'money', 'rights'];
var HANDSFREE_CURSOR_TOUR_OPS = ['next', 'back', 'stop'];
var HANDSFREE_CURSOR_UNSAFE_RE = /\b(save|saved|confirm|submit|delete|remove|logout|log\s*out|sign\s*out|sign\s*in|log\s*in|publish|send|post|pay|checkout|purchase|buy|donate|revoke|disconnect|deactivate|clear\s*all|reset|unfollow|unsubscribe|download)\b/i;
var HANDSFREE_CURSOR_SELECTOR_RE = /^(?:\[data-compass-target="[a-z0-9-]{1,60}"\]|#[a-zA-Z][a-zA-Z0-9_-]{0,60}|\[data-pdx-sj="[a-z0-9_-]{1,60}"\]|\[data-pdxtree-issue="[a-z0-9_]{1,80}"\])$/;
var HANDSFREE_CURSOR_PATH_RE = /^\/(?:p\/[a-z0-9_]+|academy|education|learn|[a-z0-9-]+(?:\/[a-z0-9._-]+)*)?$/i;
// Bill files (/b/<sitting>/<number>) percent-encode the space in the number, e.g. /b/119/H.R.%20142.
var HANDSFREE_CURSOR_BILL_PATH_RE = /^\/b\/(?:1\d{2}|20\d{2}[a-z]{2})\/[a-z0-9._%\-]+$/i;

function handsFreeCursorNorm(text) {
  return String(text || '')
    .replace(/[\u2019\u2018`]/g, "'")
    .replace(/\bw\s*\.\s*v\s*\.\s*a\b\.?/gi, ' wva ')
    .toLowerCase()
    .replace(/\bword\s+verses\s+action\b/g, 'word versus action')
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function handsFreeStripLead(t) {
  return t.replace(/^(?:(?:hey|ok|okay|hi|yo)\s+)?(?:compass\s+)?(?:(?:please|can you|could you|would you|will you|i want to|i wanna|i would like to|id like to|lets|let us|now)\s+)*(?:please\s+)?/, '');
}

function handsFreeCleanPerson(p) {
  var s = String(p || '').replace(/'s$/, '').replace(/'$/, '').trim();
  s = s.replace(/^(?:the\s+)?(?:senator|sen|representative|rep|congressman|congresswoman|governor|gov|president|mayor|mr|mrs|ms|dr)\s+/, '');
  s = s.replace(/\s+(?:does|do|did)$/, '').trim();
  if (!s || s.split(' ').length > 5) return '';
  if (/\b(page|site|politidex|compass|tracker|me|my|your|our|this|that|it|here|the|his|her|their)\b/.test(s)) return '';
  if (!/^[a-z][a-z'\s.-]*$/.test(s)) return '';
  return s;
}

function handsFreeSectionFromPhrase(t) {
  if (/\b(?:word|words)\s+(?:vs|versus|v|and)\s+(?:action|actions|deed|deeds)\b|\bwva\b|\bword action\b/.test(t)) return 'word-vs-action';
  if (/\bexecutive (?:actions?|orders?|record)\b/.test(t)) return 'executive-actions';
  if (/\b(?:voting records?|voting history|vote history|roll call votes?|roll calls?|recorded votes?|votes)\b/.test(t)) return 'voting-record';
  if (/\b(?:sponsored bills|bills)\b/.test(t)) return 'bills';
  if (/\b(?:donors?|campaign finance|funding|money)\b/.test(t)) return 'money';
  if (/\b(?:evidence|receipts)\b/.test(t)) return 'evidence';
  if (/\b(?:stances|stance|positions|position)\b/.test(t)) return 'stances';
  return '';
}

var HANDSFREE_NAV_VERB_RE = /^(?:take me to|take me|go to|bring me to|bring me|navigate to|navigate me to|head to|jump to|send me to|get me to|show me|show|open|pull up|see|view|find|click|tap|scroll to|expand)\b/;

/**
 * Parse a hands-free cursor command. ctx: { walkthroughActive, onAcademy, onProfile }.
 * Returns null or one of:
 *   { kind: 'tour', op: 'next'|'back'|'stop' }
 *   { kind: 'academy', op: 'expand_all'|'collapse_all'|'open_lesson'|'track', track? }
 *   { kind: 'person_section', person, section }
 *   { kind: 'person_stance', person, topic }
 *   { kind: 'click_label', label }
 */
function parseHandsFreeCursorCommand(text, ctx) {
  ctx = ctx || {};
  var raw = String(text || '').trim();
  if (!raw || raw.length > 240) return null;
  var t = handsFreeStripLead(handsFreeCursorNorm(raw));
  if (!t) return null;

  // Tour controls only count while a guided walkthrough is running, so a bare
  // "next" in conversation never gets hijacked.
  if (ctx.walkthroughActive) {
    if (/^(?:next|next step|next one|continue|go on|keep going|move on)(?: step)?(?: please)?$/.test(t)) return { kind: 'tour', op: 'next' };
    if (/^(?:back|go back|previous|previous step|prev|last step)(?: please)?$/.test(t)) return { kind: 'tour', op: 'back' };
    if (/^(?:stop|end|exit|close|quit|finish|cancel)(?: the| this)?(?: tour| walkthrough)?(?: please)?$/.test(t) && /tour|walkthrough|stop|end tour|exit/.test(t)) return { kind: 'tour', op: 'stop' };
  }
  if (/^(?:stop|end|exit|quit)(?: the| this)? (?:tour|walkthrough)$/.test(t)) return { kind: 'tour', op: 'stop' };

  // Education Hub controls.
  var academyish = !!ctx.onAcademy;
  if (/^(?:expand|open|show)(?: all)?(?: the)?(?: lessons| tracks)?(?: all)?$/.test(t) && /\ball\b/.test(t)) return { kind: 'academy', op: 'expand_all' };
  if (/^(?:collapse|close|hide)(?: all)?(?: the)?(?: lessons| tracks)?$/.test(t) && (/\ball\b/.test(t) || academyish)) return { kind: 'academy', op: 'collapse_all' };
  if (/^(?:open|click|tap|expand|read) (?:that|this|the current|the highlighted|the first)?\s*(?:lesson|one)?$/.test(t) && /\b(that|this|current|highlighted|lesson)\b/.test(t) && (academyish || ctx.walkthroughActive || /lesson/.test(t))) {
    return { kind: 'academy', op: 'open_lesson' };
  }
  var tm = /^(?:jump to|go to|take me to|show me|open|scroll to|head to|bring me to)?\s*(?:the\s+)?track\s+(i|ii|iii|iv|1|2|3|4|one|two|three|four)\b/.exec(t);
  if (!tm) {
    var named = /^(?:jump to|go to|take me to|show me|open|scroll to|head to|bring me to)\s+(?:the\s+)?(foundations|decode the documents|follow the money|know your rights)(?: track)?$/.exec(t);
    if (named && (academyish || /track/.test(t))) tm = [null, named[1]];
  }
  if (tm) {
    var map = { i: 'foundations', '1': 'foundations', one: 'foundations', foundations: 'foundations',
      ii: 'documents', '2': 'documents', two: 'documents', 'decode the documents': 'documents',
      iii: 'money', '3': 'money', three: 'money', 'follow the money': 'money',
      iv: 'rights', '4': 'rights', four: 'rights', 'know your rights': 'rights' };
    var track = map[tm[1]];
    if (track) return { kind: 'academy', op: 'track', track: track };
  }

  // "open <person>'s stance on <topic>" / "take me to <person>'s stance on <topic>".
  var sm = /^(?:take me to|go to|bring me to|open|show me|show|pull up|jump to|click|see|view)?\s*(.+?)(?:'s|s')?\s+(?:stance|position|view|stand)\s+(?:on|about|regarding)\s+(.+)$/.exec(t);
  if (!sm) sm = /^(?:take me to|go to|open|show me|pull up|jump to|click)\s+(.+?)\s+on\s+(.+)$/.exec(t);
  if (sm && HANDSFREE_NAV_VERB_RE.test(t) && !handsFreeSectionFromPhrase(sm[1]) && !/^(?:the\s+)?(?:word|words)\b/.test(sm[1].trim())) {
    var sp = handsFreeCleanPerson(sm[1].replace(/'s$/, ''));
    var topic = sm[2].replace(/\s+(?:please|for me)$/, '').trim();
    if (sp && topic && topic.split(' ').length <= 8) return { kind: 'person_stance', person: sp, topic: topic };
  }

  // Politician section deep-links.
  var section = handsFreeSectionFromPhrase(t);
  if (section && HANDSFREE_NAV_VERB_RE.test(t) && !/\b(how|why|what is|what's|explain)\b/.test(t)) {
    var person = '';
    var m;
    if ((m = /\b(?:on|for|of)\s+(.+)$/.exec(t)) && handsFreeSectionFromPhrase(t.slice(0, m.index))) person = m[1];
    if (!person && (m = /^(?:take me to|take me|go to|bring me to|bring me|navigate to|navigate me to|head to|jump to|send me to|get me to|show me|show|open|pull up|see|view|find|click|tap|scroll to|expand)\s+(?:to\s+)?(.+?)\s+(?:word|words|wva|executive|voting|vote|roll|recorded|sponsored|bills|donors?|campaign|funding|money|evidence|receipts|stances?|positions?)\b/.exec(t))) person = m[1];
    if (!person && (m = /^(.+?)\s+(?:word|words|wva|executive|voting|vote|roll|recorded|sponsored|bills|donors?|campaign|funding|money|evidence|receipts|stances?|positions?)\b/.exec(t))) person = m[1];
    person = handsFreeCleanPerson(String(person || '').replace(/^(?:the\s+)?/, ''));
    if (!person && ctx.onProfile && /\b(his|her|their|this)\b|^(?:take me to|go to|show me|open|jump to|scroll to)\s+(?:the\s+)?/.test(t)) person = '__current__';
    if (person) return { kind: 'person_section', person: person, section: section };
  }

  // On-page label click.
  var cm = /^(?:click|tap|press|hit)(?:\s+on)?\s+(?:the\s+)?(.+?)(?:\s+(?:button|tab|link))?$/.exec(t);
  if (cm) {
    var label = cm[1].replace(/\s+(?:please|for me)$/, '').trim();
    if (label && label.length <= 60 && !/^(?:that|this|it)$/.test(label)) return { kind: 'click_label', label: label };
    if (/^(?:that|this|it)$/.test(label) && (academyish || ctx.walkthroughActive)) return { kind: 'academy', op: 'open_lesson' };
  }
  return null;
}

function handsFreeCursorPath(p) {
  var x = String(p || '/').toLowerCase().split(/[?#]/)[0].replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  if (x === '/index') x = '/';
  if (x === '/education' || x === '/learn') x = '/academy';
  return x;
}

/** Validate a cursor target spec. Returns a clean spec or null. */
function validateHandsFreeCursorSpec(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  var allowed = ['action', 'path', 'section', 'topic', 'label', 'academy', 'track', 'selector', 'click', 'at', 'v'];
  var keys = Object.keys(raw);
  for (var i = 0; i < keys.length; i++) if (allowed.indexOf(keys[i]) === -1) return null;
  var out = { action: 'glide_click' };
  if (raw.action !== undefined && String(raw.action) !== 'glide_click') return null;
  if (raw.path !== undefined && raw.path !== null && raw.path !== '') {
    var p = String(raw.path).trim();
    if (p.length > 120 || !(HANDSFREE_CURSOR_PATH_RE.test(p.split(/[?#]/)[0].replace(/\.html$/i, '')) || HANDSFREE_CURSOR_BILL_PATH_RE.test(p.split(/[?#]/)[0])) || /\.\.|\/\//.test(p)) return null;
    out.path = handsFreeCursorPath(p);
  }
  if (raw.section !== undefined && raw.section !== null && raw.section !== '') {
    var s = String(raw.section).trim().toLowerCase().replace(/_/g, '-');
    var alias = { wva: 'word-vs-action', 'word-action': 'word-vs-action', votes: 'voting-record', voting: 'voting-record', exec: 'executive-actions', 'executive-record': 'executive-actions', positions: 'stances', stance: 'stances', topic: 'stance-topic' };
    if (alias[s]) s = alias[s];
    if (HANDSFREE_CURSOR_SECTIONS.indexOf(s) === -1) return null;
    out.section = s;
  }
  if (raw.topic !== undefined && raw.topic !== null && raw.topic !== '') {
    var k = String(raw.topic).trim().toLowerCase();
    if (!/^[a-z0-9_]{1,80}$/.test(k)) return null;
    out.topic = k;
  }
  if (raw.label !== undefined && raw.label !== null && raw.label !== '') {
    var l = String(raw.label).replace(/[\r\n<>]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!l || l.length > 60 || /javascript:|https?:|[{}]/i.test(l)) return null;
    out.label = l;
  }
  if (raw.academy !== undefined && raw.academy !== null && raw.academy !== '') {
    var a = String(raw.academy).trim().toLowerCase();
    if (HANDSFREE_CURSOR_ACADEMY_OPS.indexOf(a) === -1) return null;
    out.academy = a;
  }
  if (raw.track !== undefined && raw.track !== null && raw.track !== '') {
    var tr = String(raw.track).trim().toLowerCase();
    if (HANDSFREE_CURSOR_TRACKS.indexOf(tr) === -1) return null;
    out.track = tr;
  }
  if (raw.selector !== undefined && raw.selector !== null && raw.selector !== '') {
    var sel = String(raw.selector).trim();
    if (!HANDSFREE_CURSOR_SELECTOR_RE.test(sel)) return null;
    out.selector = sel;
  }
  out.click = raw.click === false ? false : true;
  if (!out.section && !out.label && !out.academy && !out.selector && !out.topic) return null;
  if (out.academy === 'track' && !out.track) return null;
  return out;
}

function serializeHandsFreeCursorHandoff(spec, now) {
  var clean = validateHandsFreeCursorSpec(spec);
  if (!clean || !clean.path) return '';
  clean.v = 1;
  clean.at = Number(now) || Date.now();
  return JSON.stringify(clean);
}

/** Parse a stored handoff. Returns the spec when fresh and (optionally) for this path. */
function deserializeHandsFreeCursorHandoff(raw, currentPath, now) {
  try {
    if (!raw) return null;
    var o = JSON.parse(raw);
    if (!o || o.v !== 1) return null;
    var t = Number(now) || Date.now();
    if (!o.at || t - Number(o.at) > HANDSFREE_CURSOR_HANDOFF_TTL_MS || Number(o.at) - t > 60000) return null;
    var spec = validateHandsFreeCursorSpec(o);
    if (!spec || !spec.path) return null;
    if (currentPath !== undefined && currentPath !== null && handsFreeCursorPath(currentPath) !== spec.path) return null;
    return spec;
  } catch (e) { return null; }
}

/**
 * Safe on-page click filter over a plain description of an element:
 * { tag, type, role, href, target, download, inForm, inCompass, disabled, hidden, text, ariaLabel, origin, pageOrigin, pagePath }
 * Allows visible buttons, summaries, tabs, role=button and same-site links.
 * Refuses Compass's own UI, disabled/hidden controls, submits, form submits,
 * downloads, new-tab links, external links, and save/confirm/delete-like controls.
 */
function isSafeHandsFreeClickDescriptor(d) {
  if (!d || typeof d !== 'object') return false;
  if (d.inCompass || d.disabled || d.hidden) return false;
  var tag = String(d.tag || '').toUpperCase();
  var type = String(d.type || '').toLowerCase();
  var role = String(d.role || '').toLowerCase();
  if (type === 'submit' || type === 'reset' || type === 'file' || type === 'password') return false;
  if (d.inForm && !(tag === 'BUTTON' && type === 'button') && tag !== 'SUMMARY' && role !== 'tab') return false;
  var blob = [d.ariaLabel || '', d.text || '', d.id || ''].join(' ').slice(0, 200);
  if (HANDSFREE_CURSOR_UNSAFE_RE.test(blob)) return false;
  if (tag === 'A') {
    if (d.download) return false;
    var href = String(d.href || '').trim();
    if (/^(?:javascript|data|mailto|tel|blob):/i.test(href)) return false;
    if (String(d.target || '').toLowerCase() === '_blank') return false;
    if (!href) return false;
    if (d.origin && d.pageOrigin && d.origin !== d.pageOrigin) return false;
    return true;
  }
  if (tag === 'BUTTON' || tag === 'SUMMARY') return true;
  if (role === 'tab' || role === 'button') return tag !== 'INPUT' && tag !== 'FORM';
  if (tag === 'INPUT') return type === 'button' || type === 'checkbox' || type === 'radio';
  return false;
}

function handsFreeLabelNorm(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Score how well a candidate's visible label matches the spoken label (0 = no match). */
function handsFreeLabelMatchScore(candidateText, wanted) {
  var c = handsFreeLabelNorm(candidateText), w = handsFreeLabelNorm(wanted);
  if (!c || !w) return 0;
  if (c === w) return 3;
  if (c.indexOf(w) === 0 && w.length >= 3) return 2;
  if ((' ' + c + ' ').indexOf(' ' + w + ' ') !== -1 && w.length >= 3) return 1;
  return 0;
}

/** AI cursor_action allowlist. Accepts { type:'glide_click', path?, selector?, label?, section?, topic?, academy?, track? }. */
function validateCursorAction(raw, verifyPath) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  var keys = Object.keys(raw);
  for (var i = 0; i < keys.length; i++) if (['type', 'path', 'selector', 'label', 'section', 'topic', 'academy', 'track', 'click'].indexOf(keys[i]) === -1) return null;
  if (raw.type !== undefined && String(raw.type).trim().toLowerCase() !== 'glide_click') return null;
  var spec = {};
  ['path', 'selector', 'label', 'section', 'topic', 'academy', 'track', 'click'].forEach(function (k) { if (raw[k] !== undefined) spec[k] = raw[k]; });
  if (spec.path !== undefined && spec.path !== null && spec.path !== '') {
    var p = String(spec.path).trim();
    if (!p.startsWith('/') || p.startsWith('//')) return null;
    if (typeof verifyPath === 'function') {
      var v = verifyPath(p);
      if (!v) return null;
      p = v;
    }
    spec.path = p.split(/[?#]/)[0];
  }
  var clean = validateHandsFreeCursorSpec(spec);
  if (!clean) return null;
  clean.type = 'glide_click';
  return clean;
}
// HANDSFREE-CURSOR-PURE-END


  /* ══ Compass Site-Wide Hands-Free Cursor & Action Engine — Phase 1 ═════════
     Spoken or typed commands ("next", "expand all", "jump to Track II",
     "take me to Word vs Action on Thomas Massie", "open Massie's stance on
     guns", "click Expand All Lessons") and AI cursor_action directions make
     Compass act like a cursor: navigate if needed (cross-page handoff in
     sessionStorage), scroll the target into view, glide beside it, spotlight
     it, point the needle, pulse a click cue, and click / expand it. */
  var handsFreeLastLesson = null;
  var handsFreeSpotlit = null;
  var handsFreePendingPerson = null;
  var HANDSFREE_PENDING_KEY = 'pdx_compass_cursor_pending_v1';
  var HANDSFREE_TRACK_IDS = { foundations: 'va-track-foundations', documents: 'va-track-documents', money: 'va-track-money', rights: 'va-track-rights' };
  var HANDSFREE_SECTION_IDS = {
    'word-vs-action': ['pdxsec-wordaction'],
    'executive-actions': ['pdxsec-exec-record', 'pdxsec-voting', 'pdxsec-official-record'],
    'voting-record': ['pdxsec-voting', 'pdxsec-state-votes', 'pdxsec-official-record'],
    stances: ['pdxsec-stancetree', 'pdxsec-stances', 'pdxsec-stated'],
    'stance-topic': ['pdxsec-stancetree', 'pdxsec-stances'],
    bills: ['pdx-sponsored', 'pdxsec-official-record'],
    money: ['pdxsec-funding'],
    evidence: ['pdxsec-evidence'],
    overview: []
  };
  var HANDSFREE_SECTION_JUMP = { 'word-vs-action': 'pdxsec-wordaction', stances: 'pdxsec-stancetree', 'stance-topic': 'pdxsec-stancetree', 'voting-record': 'pdxsec-voting' };
  var HANDSFREE_SECTION_LABEL = { 'word-vs-action': 'Word vs Action', 'executive-actions': 'Executive Actions', 'voting-record': 'Voting Record', stances: 'Stances', 'stance-topic': 'Stance', bills: 'Sponsored Bills', money: 'Money & Funding', evidence: 'Evidence', overview: 'Overview' };

  function handsFreeHere() { return handsFreeCursorPath(root.location && root.location.pathname); }
  function handsFreeOnAcademy() { return handsFreeHere() === '/academy'; }
  function handsFreeCurrentPid() {
    var m = /^\/p\/([a-z0-9_]+)$/i.exec(handsFreeHere());
    return m ? m[1].toLowerCase() : '';
  }
  function handsFreeWalkthroughRunning() {
    try { return !!(activeWalkthrough || readGuidedWalkthroughState()); } catch (e) { return !!activeWalkthrough; }
  }

  function handsFreeDescribe(el) {
    var d = { tag: el.tagName, type: el.getAttribute('type') || '', role: el.getAttribute('role') || '',
      href: el.getAttribute('href') || '', target: el.getAttribute('target') || '', download: el.hasAttribute('download'),
      inForm: !!(el.closest && el.closest('form')), inCompass: !!(ui && ui.root && ui.root.contains(el)),
      disabled: !!(el.disabled || el.getAttribute('aria-disabled') === 'true'), hidden: !visible(el),
      text: String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120), ariaLabel: el.getAttribute('aria-label') || '',
      id: el.id || '', origin: '', pageOrigin: '' };
    if (d.tag === 'A' && d.href && d.href.charAt(0) !== '#') {
      try { d.origin = new URL(d.href, root.location.href).origin; d.pageOrigin = root.location.origin; } catch (e) { d.origin = 'bad'; d.pageOrigin = 'x'; }
    }
    return d;
  }

  function handsFreePulse(el) {
    try {
      el.classList.add('pdx-co-cursor-click');
      setTimeout(function () { try { el.classList.remove('pdx-co-cursor-click'); } catch (e) {} }, 900);
    } catch (e) {}
  }

  function handsFreeSpotlight(el) {
    try {
      if (handsFreeSpotlit && handsFreeSpotlit !== el) handsFreeSpotlit.classList.remove('pdx-co-spotlight');
      el.classList.add('pdx-co-spotlight');
      handsFreeSpotlit = el;
      setTimeout(function () { try { if (handsFreeSpotlit === el) { el.classList.remove('pdx-co-spotlight'); handsFreeSpotlit = null; } } catch (e) {} }, 6000);
    } catch (e) {}
  }

  function handsFreeOpenAncestors(el) {
    try {
      var d = el.closest && el.closest('details:not([open])');
      while (d) { d.open = true; d = d.parentNode && d.parentNode.closest ? d.parentNode.closest('details:not([open])') : null; }
      var branch = el.closest && el.closest('[data-pdxtree-branch][data-pdxtree-open="0"]');
      if (branch) {
        var toggle = branch.querySelector('[data-pdxtree-toggle]');
        if (toggle) toggle.click();
      }
    } catch (e) {}
  }

  // Click / expand the resolved target. Sections that are not themselves
  // controls get their matching sticky "Jump" button clicked instead, which
  // opens and scrolls to that section through the profile's own jump handler.
  function handsFreeActivate(el, spec) {
    if (!spec.click) return false;
    programmaticClickUntil = Date.now() + 1500;
    try {
      if (el.tagName === 'SUMMARY') {
        var det = el.parentNode;
        if (det && det.tagName === 'DETAILS') { det.open = !det.open; handsFreeLastLesson = det; return true; }
      }
      if (el.tagName === 'DETAILS') { el.open = !el.open; handsFreeLastLesson = el; return true; }
      if (isSafeHandsFreeClickDescriptor(handsFreeDescribe(el))) {
        if (el.tagName === 'A') {
          var href = String(el.getAttribute('href') || '');
          if (href.charAt(0) === '#') { el.click(); return true; }
        }
        el.click();
        return true;
      }
      if (spec.section && HANDSFREE_SECTION_JUMP[spec.section]) {
        var jb = doc.querySelector('#pdx-sticky-jump [data-pdx-sj="' + HANDSFREE_SECTION_JUMP[spec.section] + '"]');
        if (jb) { jb.click(); return true; }
      }
      if (spec.section && typeof root._pdxNavJump === 'function' && el.id) { root._pdxNavJump(el.id); return true; }
    } catch (e) {}
    return false;
  }

  function handsFreeVisibleSection(ids) {
    for (var i = 0; i < ids.length; i++) {
      var a = doc.getElementById(ids[i]);
      if (!a) { try { if (root._pdxRevealTarget) root._pdxRevealTarget(ids[i]); a = doc.getElementById(ids[i]); } catch (e) {} }
      if (!a) continue;
      if (visible(a)) return a;
      var n = a.nextElementSibling;
      if (n && visible(n)) return n;
      var p = a.parentNode;
      if (p && p.nodeType === 1 && visible(p)) return p;
    }
    return null;
  }

  function handsFreeAcademyButton(re) {
    var btns = doc.querySelectorAll('.va-controls button, button.va-ctrl-btn');
    for (var i = 0; i < btns.length; i++) if (re.test(String(btns[i].textContent || ''))) return btns[i];
    return null;
  }

  function handsFreeFindLesson() {
    var st = activeWalkthrough;
    if (st && st.targetEl && doc.contains(st.targetEl)) {
      var s = st.targetEl.tagName === 'SUMMARY' ? st.targetEl : (st.targetEl.closest && st.targetEl.closest('details'));
      if (s) return s.tagName === 'DETAILS' ? s.querySelector('summary') || s : s;
    }
    if (handsFreeSpotlit && doc.contains(handsFreeSpotlit)) {
      var d = handsFreeSpotlit.tagName === 'SUMMARY' ? handsFreeSpotlit : (handsFreeSpotlit.closest && handsFreeSpotlit.closest('details.va-item'));
      if (d) return d.tagName === 'DETAILS' ? d.querySelector('summary') || d : d;
    }
    if (highlightEl && highlightEl.closest && highlightEl.closest('details.va-item')) return highlightEl.closest('details.va-item').querySelector('summary');
    var items = doc.querySelectorAll('details.va-item');
    for (var i = 0; i < items.length; i++) if (inViewport(items[i]) && visible(items[i])) return items[i].querySelector('summary') || items[i];
    return items.length ? (items[0].querySelector('summary') || items[0]) : null;
  }

  function handsFreeFindStance(spec) {
    var leaves = doc.querySelectorAll('.pdxtree-leaf');
    var want = handsFreeLabelNorm(spec.topicPhrase || spec.label || '');
    var best = null, bestScore = 0;
    for (var i = 0; i < leaves.length; i++) {
      var lf = leaves[i];
      if (spec.topic && (lf.getAttribute('data-pdxtree-issue') === spec.topic || lf.getAttribute('data-pdxtree-topic') === spec.topic)) { best = lf; break; }
      if (want) {
        var nm = lf.querySelector('.pdxtree-name');
        var sc = handsFreeLabelMatchScore(nm ? nm.textContent : '', want);
        if (sc > bestScore) { bestScore = sc; best = lf; }
      }
    }
    if (!best && spec.topic) {
      try { best = doc.querySelector('[data-issuekey="' + cssEscape(spec.topic) + '"], [data-topic-key="' + cssEscape(spec.topic) + '"]'); } catch (e) {}
    }
    if (!best) return null;
    return best.querySelector('.pdxtree-face') || best;
  }

  function handsFreeFindLabel(label) {
    var nodes = doc.querySelectorAll('button, a[href], summary, [role="tab"], [role="button"], input[type="button"]');
    var best = null, bestScore = 0, ties = 0;
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (!visible(el)) continue;
      var d = handsFreeDescribe(el);
      if (!isSafeHandsFreeClickDescriptor(d)) continue;
      var sc = Math.max(handsFreeLabelMatchScore(d.text, label), handsFreeLabelMatchScore(d.ariaLabel, label), handsFreeLabelMatchScore(el.getAttribute('title') || '', label));
      if (sc > bestScore) { bestScore = sc; best = el; ties = 1; }
      else if (sc && sc === bestScore) ties++;
    }
    return best;
  }

  function handsFreeResolveElement(spec) {
    if (spec.academy) {
      if (!handsFreeOnAcademy()) return null;
      if (spec.academy === 'expand_all') return handsFreeAcademyButton(/expand all/i);
      if (spec.academy === 'collapse_all') return handsFreeAcademyButton(/collapse all/i);
      if (spec.academy === 'open_lesson') return handsFreeFindLesson();
      if (spec.academy === 'track') return doc.getElementById(HANDSFREE_TRACK_IDS[spec.track] || '');
    }
    if (spec.selector) {
      try { var s = doc.querySelector(spec.selector); if (s) return s; } catch (e) {}
    }
    if (spec.topic || spec.section === 'stance-topic') {
      var leaf = handsFreeFindStance(spec);
      if (leaf) return leaf;
      if (spec.topic && !spec.label) return null; // keep waiting for the tree to paint
    }
    if (spec.section) {
      if (spec.section === 'overview') return doc.getElementById('modal-body') || doc.body;
      var sec = handsFreeVisibleSection(HANDSFREE_SECTION_IDS[spec.section] || []);
      if (sec) return sec;
    }
    if (spec.label && !spec.section) return handsFreeFindLabel(spec.label);
    return null;
  }

  /**
   * Reusable visual cursor action. Resolves the target (retrying while the page
   * paints), scrolls it into view, glides Compass beside it, spotlights it,
   * aims the needle, pulses a click cue, then clicks / expands it.
   * Returns true when the spec is valid (the run itself is asynchronous).
   */
  function glideAndClickTarget(rawSpec, opts) {
    opts = opts || {};
    var spec = rawSpec && rawSpec.type ? validateCursorAction(rawSpec) : validateHandsFreeCursorSpec(rawSpec);
    if (!spec) return false;
    if (rawSpec && rawSpec.topicPhrase) spec.topicPhrase = String(rawSpec.topicPhrase).slice(0, 80);
    if (spec.path && handsFreeCursorPath(spec.path) !== handsFreeHere()) {
      var packed = serializeHandsFreeCursorHandoff(spec);
      if (!packed) return false;
      try { ss() && ss().setItem(HANDSFREE_CURSOR_HANDOFF_KEY, packed); } catch (e) {}
      try { collapseCompassPanelForPageNav(); } catch (e) {}
      scheduleCompassPageNavigation(spec.path, { spoken: !!opts.spoken });
      return true;
    }
    var tries = 0;
    (function attempt() {
      var el = handsFreeResolveElement(spec);
      if (!el && tries++ < 24) { setTimeout(attempt, 250); return; }
      if (!el) {
        if (typeof opts.onMiss === 'function') opts.onMiss(spec);
        return;
      }
      handsFreeOpenAncestors(el);
      programmaticScrollUntil = Date.now() + 1400;
      try { el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); } catch (e) { try { el.scrollIntoView(); } catch (e2) {} }
      handsFreeSpotlight(el);
      var glideDelay = prefersReducedMotion() ? 0 : 450;
      setTimeout(function () {
        try { dockBeside(el); } catch (e) {}
        try { aimNeedleAt(el); } catch (e) {}
      }, glideDelay);
      setTimeout(function () { try { aimNeedleAt(el); } catch (e) {} }, glideDelay + 760);
      setTimeout(function () {
        if (spec.click) handsFreePulse(el);
        setTimeout(function () {
          var did = handsFreeActivate(el, spec);
          if (spec.academy === 'open_lesson' && el.tagName !== 'SUMMARY' && el.tagName !== 'DETAILS') did = did;
          try { aimNeedleAt(el); } catch (e) {}
          if (typeof opts.onDone === 'function') opts.onDone(spec, el, did);
        }, spec.click ? 380 : 0);
      }, glideDelay + 500);
    })();
    return true;
  }

  function resumeHandsFreeCursor() {
    try {
      var st = ss();
      if (!st) return false;
      var raw = st.getItem(HANDSFREE_CURSOR_HANDOFF_KEY);
      if (!raw) return false;
      var spec = deserializeHandsFreeCursorHandoff(raw, null);
      if (!spec) { st.removeItem(HANDSFREE_CURSOR_HANDOFF_KEY); return false; }
      if (handsFreeCursorPath(spec.path) !== handsFreeHere()) return false; // belongs to another page
      st.removeItem(HANDSFREE_CURSOR_HANDOFF_KEY);
      try { collapseCompassPanelForPageNav(); } catch (e) {}
      return glideAndClickTarget(spec, {});
    } catch (e) { return false; }
  }

  // ── Person + topic resolution from the roster already on the page ──
  function handsFreeNameNorm(s) {
    return String(s || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function handsFreeResolvePersonLocal(phrase) {
    var data = root.CMP_DATA;
    if (!data || typeof data !== 'object') return { status: 'nodata' };
    var want = handsFreeNameNorm(phrase);
    if (!want) return { status: 'none' };
    var slug = want.replace(/\s+/g, '_');
    if (Object.prototype.hasOwnProperty.call(data, slug) && data[slug]) return { status: 'one', pid: slug };
    var exact = [], last = [];
    var keys = Object.keys(data);
    for (var i = 0; i < keys.length; i++) {
      var rec = data[keys[i]];
      if (!rec || typeof rec !== 'object' || !rec.name) continue;
      var nm = handsFreeNameNorm(rec.name);
      if (nm === want) exact.push(keys[i]);
      else if (want.indexOf(' ') === -1 && nm.split(' ').pop() === want) last.push(keys[i]);
    }
    if (exact.length === 1) return { status: 'one', pid: exact[0] };
    if (exact.length > 1) return { status: 'many' };
    if (last.length === 1) return { status: 'one', pid: last[0] };
    if (last.length > 1) {
      // Prefer the single federal member when state namesakes share a surname.
      var fed = last.filter(function (k) { return /\bU\.?S\.?\b|United States|Representative|Senator|President/i.test(String(data[k].office || '')) && !/state/i.test(String(data[k].office || '')); });
      if (fed.length === 1) return { status: 'one', pid: fed[0] };
      return { status: 'many' };
    }
    return { status: 'none' };
  }
  function handsFreeResolveTopicLocal(phrase) {
    var want = handsFreeLabelNorm(phrase);
    if (!want) return '';
    var key = want.replace(/\s+/g, '_');
    var map = root.ISSUE_MAP;
    if (map && typeof map === 'object') {
      if (map[key]) return key;
      var best = '';
      Object.keys(map).forEach(function (k) {
        if (best) return;
        var e = map[k] || {};
        if (handsFreeLabelNorm(e.label) === want) best = k;
      });
      if (best) return best;
      Object.keys(map).forEach(function (k) {
        if (best) return;
        var kw = (map[k] && map[k].keywords) || [];
        for (var i = 0; i < kw.length; i++) if (handsFreeLabelNorm(kw[i]) === want) { best = k; return; }
      });
      if (best) return best;
    }
    return '';
  }
  function handsFreeEnsureRoster(cb) {
    if (root.CMP_DATA && Object.keys(root.CMP_DATA).length) { cb(true); return; }
    try {
      var s = doc.createElement('script');
      s.src = '/cmp-data.js';
      s.async = true;
      s.onload = function () { cb(!!(root.CMP_DATA && Object.keys(root.CMP_DATA).length)); };
      s.onerror = function () { cb(false); };
      doc.head.appendChild(s);
    } catch (e) { cb(false); }
  }

  function handsFreeSay(reply, spoken) {
    appendMessage('compass', reply);
    noteCompassClientReply(reply);
    try { speak(reply, spoken ? afterSpokenReply : null); } catch (e) {}
    if (!spoken) setState('idle');
  }

  function handsFreeRunPersonCommand(cmd, spoken) {
    var res = cmd.person === '__current__' ? { status: handsFreeCurrentPid() ? 'one' : 'none', pid: handsFreeCurrentPid() } : handsFreeResolvePersonLocal(cmd.person);
    if (res.status !== 'one') return false;
    var pid = String(res.pid).toLowerCase();
    var spec = { action: 'glide_click', path: '/p/' + pid };
    var what;
    if (cmd.kind === 'person_stance') {
      spec.section = 'stance-topic';
      var key = handsFreeResolveTopicLocal(cmd.topic);
      if (key) spec.topic = key;
      spec.label = cmd.topic.slice(0, 60);
      what = 'stance on ' + cmd.topic;
    } else {
      spec.section = cmd.section;
      what = HANDSFREE_SECTION_LABEL[cmd.section] || cmd.section;
    }
    var clean = validateHandsFreeCursorSpec(spec);
    if (!clean) return false;
    if (spec.label && !clean.label) clean.label = spec.label;
    var name = (root.CMP_DATA && root.CMP_DATA[pid] && root.CMP_DATA[pid].name) || cmd.person;
    var poss = cmd.person === '__current__' ? "this profile's" : name + (/s$/i.test(name) ? "'" : "'s");
    handsFreeSay((clean.path !== handsFreeHere() ? 'Taking you to ' : 'Heading to ') + poss + ' ' + what + '. Watch the Compass.', spoken);
    if (clean.path !== handsFreeHere()) {
      var packed = serializeHandsFreeCursorHandoff(clean);
      try { if (packed) ss() && ss().setItem(HANDSFREE_CURSOR_HANDOFF_KEY, packed); } catch (e) {}
      try { collapseCompassPanelForPageNav(); } catch (e) {}
      scheduleCompassPageNavigation(clean.path, { spoken: !!spoken });
    } else {
      glideAndClickTarget(clean, { spoken: spoken });
    }
    return true;
  }

  /**
   * Voice/text entry point. Returns true when the command was handled locally.
   */
  function tryHandsFreeCursorCommand(text, spoken) {
    var here = handsFreeHere();
    var cmd = parseHandsFreeCursorCommand(text, { walkthroughActive: handsFreeWalkthroughRunning(), onAcademy: handsFreeOnAcademy(), onProfile: !!handsFreeCurrentPid() });
    if (!cmd) return false;
    var handled = true;
    if (cmd.kind === 'tour') {
      if (cmd.op === 'stop') { stopGuidedWalkthrough(); handsFreeSay('Tour stopped.', spoken); }
      else if (!handsFreeWalkthroughRunning()) return false;
      else { advanceGuidedWalkthrough(cmd.op === 'back' ? -1 : 1); if (spoken) setTimeout(afterSpokenReply, 300); }
    } else if (cmd.kind === 'academy') {
      var aspec = { action: 'glide_click', path: '/academy', academy: cmd.op };
      if (cmd.track) aspec.track = cmd.track;
      var words = { expand_all: 'Expanding all lessons.', collapse_all: 'Collapsing all lessons.', open_lesson: 'Opening that lesson.', track: 'Jumping to that track.' };
      if (!handsFreeOnAcademy()) {
        var packed = serializeHandsFreeCursorHandoff(aspec);
        if (!packed) return false;
        try { ss() && ss().setItem(HANDSFREE_CURSOR_HANDOFF_KEY, packed); } catch (e) {}
        handsFreeSay('Opening the Education Hub. ' + words[cmd.op], spoken);
        scheduleCompassPageNavigation('/academy', { spoken: !!spoken });
      } else {
        handsFreeSay(words[cmd.op], spoken);
        glideAndClickTarget(aspec, { spoken: spoken });
      }
    } else if (cmd.kind === 'click_label') {
      var target = handsFreeFindLabel(cmd.label);
      if (!target) return false;
      handsFreeSay('Clicking ' + cmd.label + '.', spoken);
      glideAndClickTarget({ action: 'glide_click', label: cmd.label }, { spoken: spoken });
    } else if (cmd.kind === 'person_section' || cmd.kind === 'person_stance') {
      if (!handsFreeRunPersonCommand(cmd, spoken)) {
        // Roster not on this page yet: load it once, then retry; otherwise let
        // the existing Compass routing answer and finish the cursor on arrival.
        handled = false;
        if (!(root.CMP_DATA && Object.keys(root.CMP_DATA).length) && cmd.person !== '__current__') {
          handled = true;
          handsFreeEnsureRoster(function (ok) {
            if (ok && handsFreeRunPersonCommand(cmd, spoken)) return;
            handsFreeDeferPersonCommand(cmd, text, spoken);
          });
        } else {
          handsFreeRememberPending(cmd);
        }
      }
    }
    if (handled) {
      if (!(spoken && inPlaceVoice && ui && ui.chat.hidden)) appendMessage('user', text);
      if (ui && ui.input) { try { ui.input.value = ''; autoGrowInput(); } catch (e) {} }
    }
    return handled;
  }

  function handsFreeRememberPending(cmd) {
    try { ss() && ss().setItem(HANDSFREE_PENDING_KEY, JSON.stringify({ cmd: cmd, at: Date.now() })); } catch (e) {}
  }
  function handsFreeDeferPersonCommand(cmd, text, spoken) {
    handsFreeRememberPending(cmd);
    appendMessage('user', text);
    lastInputWasVoice = !!spoken;
    var navIntent = detectClientNavigationIntent(text);
    if (navIntent) { executeClientNavigation(navIntent, !!spoken); return; }
    setState('thinking');
    startTurnAck(text);
    ensureController().then(function (c) {
      if (!c) { handleResult({ fallback_to_manual: true }, !!spoken); return; }
      return c.sendTurn(text).then(function (res) { handleResult(res, !!spoken); });
    }).catch(function () { handleResult({ fallback_to_manual: true }, !!spoken); });
  }

  // When existing routing navigates to a profile after a deferred person
  // command, attach the cursor so it glides and clicks on arrival.
  function handsFreeAttachPendingToRoute(route) {
    try {
      var st = ss();
      if (!st) return;
      var raw = st.getItem(HANDSFREE_PENDING_KEY);
      if (!raw) return;
      var o = JSON.parse(raw);
      if (!o || !o.cmd || Date.now() - Number(o.at || 0) > 60000) { st.removeItem(HANDSFREE_PENDING_KEY); return; }
      var safe = route ? safeCompassNavHref(route) : '';
      var m = safe && /^\/p\/([a-z0-9_]+)/i.exec(safe);
      if (!m) return;
      st.removeItem(HANDSFREE_PENDING_KEY);
      var spec = { action: 'glide_click', path: '/p/' + m[1].toLowerCase() };
      if (o.cmd.kind === 'person_stance') { spec.section = 'stance-topic'; spec.label = String(o.cmd.topic || '').slice(0, 60); var tm = /[?&]topic=([a-z0-9_]+)/i.exec(safe); if (tm) spec.topic = tm[1]; }
      else spec.section = o.cmd.section;
      var packed = serializeHandsFreeCursorHandoff(spec);
      if (!packed) return;
      if (handsFreeCursorPath(spec.path) === handsFreeHere()) { glideAndClickTarget(spec, {}); return; }
      st.setItem(HANDSFREE_CURSOR_HANDOFF_KEY, packed);
    } catch (e) {}
  }

  // AI-emitted cursor_action (already allowlist-validated on the server; re-validated here).
  function executeCursorAction(raw) {
    var clean = validateCursorAction(raw);
    if (!clean) return false;
    return glideAndClickTarget(clean, { spoken: !!lastInputWasVoice });
  }


  /* Bill jumper: browser mirror of netlify/lib/compass-bill-explainer.mjs */
  // "BILL-JUMPER-PURE-BEGIN" and "BILL-JUMPER-PURE-END";
// BILL-JUMPER-PURE-BEGIN
var BILL_JUMPER_TYPES = [
  ['house joint resolution', 'hjres'], ['h j res', 'hjres'], ['hj res', 'hjres'], ['hjres', 'hjres'], ['hjr', 'hjres'],
  ['senate joint resolution', 'sjres'], ['s j res', 'sjres'], ['sj res', 'sjres'], ['sjres', 'sjres'], ['sjr', 'sjres'],
  ['house concurrent resolution', 'hconres'], ['h con res', 'hconres'], ['hconres', 'hconres'], ['hcr', 'hconres'],
  ['senate concurrent resolution', 'sconres'], ['s con res', 'sconres'], ['sconres', 'sconres'], ['scr', 'sconres'],
  ['house resolution', 'hres'], ['h res', 'hres'], ['hres', 'hres'],
  ['senate resolution', 'sres'], ['s res', 'sres'], ['sres', 'sres'],
  ['house amendment', 'hamdt'], ['h amdt', 'hamdt'], ['hamdt', 'hamdt'],
  ['senate amendment', 'samdt'], ['s amdt', 'samdt'], ['samdt', 'samdt'],
  ['utah house bill', 'hb'], ['h b', 'hb'], ['hb', 'hb'],
  ['utah senate bill', 'sb'], ['s b', 'sb'], ['sb', 'sb'],
  ['house bill', 'hr'], ['h r', 'hr'], ['hr', 'hr'],
  ['senate bill', 's'], ['s', 's']
];
var BILL_JUMPER_TYPE_LABEL = { hr: 'H.R.', s: 'S.', hjres: 'H.J.Res.', sjres: 'S.J.Res.', hconres: 'H.Con.Res.', sconres: 'S.Con.Res.', hres: 'H.Res.', sres: 'S.Res.', hamdt: 'H.Amdt.', samdt: 'S.Amdt.', hb: 'H.B.', sb: 'S.B.' };
var BILL_JUMPER_NAV_RE = /^(?:take me to|take me|go to|bring me to|bring me|navigate to|navigate me to|head to|jump to|jump|send me to|get me to|show me|show|open|pull up|pull|see|view|find|load|look up)\b/;
var BILL_JUMPER_QUESTION_RE = /\b(?:explain|how|why|what|who|when|whether|affect|affects|mean|means|vote|voted|votes|support|supports|oppose|opposes|sponsor|sponsored|cost|costs)\b/;
// Nicknames people actually say. A list with more than one bill asks which one.
var BILL_JUMPER_NICKNAMES = {
  'reins act': [['119', 'H.R. 142', 'REINS Act (House)'], ['119', 'S. 485', 'REINS Act (Senate companion)']],
  'reins': [['119', 'H.R. 142', 'REINS Act (House)'], ['119', 'S. 485', 'REINS Act (Senate companion)']],
  'reins act of 2025': [['119', 'H.R. 142', 'REINS Act (House)'], ['119', 'S. 485', 'REINS Act (Senate companion)']],
  'big beautiful': [['119', 'H.R. 1', 'One Big Beautiful Bill Act']],
  'big beautiful bill': [['119', 'H.R. 1', 'One Big Beautiful Bill Act']],
  'one big beautiful bill': [['119', 'H.R. 1', 'One Big Beautiful Bill Act']],
  'one big beautiful bill act': [['119', 'H.R. 1', 'One Big Beautiful Bill Act']],
  'obbb': [['119', 'H.R. 1', 'One Big Beautiful Bill Act']],
  'obbba': [['119', 'H.R. 1', 'One Big Beautiful Bill Act']],
  'farm bill': [['119', 'H.R. 11270', 'Farm, Food, and National Security Act of 2026']],
  '2026 farm bill': [['119', 'H.R. 11270', 'Farm, Food, and National Security Act of 2026']],
  'epstein files': [['119', 'H.R. 4405', 'Epstein Files Transparency Act']],
  'epstein files transparency act': [['119', 'H.R. 4405', 'Epstein Files Transparency Act']],
  'infrastructure bill': [['117', 'H.R. 3684', 'Infrastructure Investment and Jobs Act']],
  'bipartisan infrastructure law': [['117', 'H.R. 3684', 'Infrastructure Investment and Jobs Act']],
  'chips act': [['117', 'H.R. 4346', 'CHIPS and Science Act']],
  'chips and science act': [['117', 'H.R. 4346', 'CHIPS and Science Act']],
  'inflation reduction act': [['117', 'H.R. 5376', 'Inflation Reduction Act of 2022']],
  'respect for marriage act': [['117', 'H.R. 8404', 'Respect for Marriage Act']]
};

function billJumperStripLead(t) {
  return String(t || '').replace(/^(?:(?:hey|ok|okay|hi|yo)\s+)?(?:compass\s+)?(?:(?:please|can you|could you|would you|will you|i want to|i wanna|i would like to|id like to|lets|let us|now)\s+)*(?:please\s+)?/, '');
}

/** Lowercase, drop punctuation, keep word boundaries. "H.J.Res. 10" -> "h j res 10". */
function billJumperNorm(text) {
  var t = String(text || '').replace(/[\u2019\u2018\u0060]/g, "'").toLowerCase();
  t = t.replace(/\blet's\b/g, 'lets');
  t = t.replace(/&/g, ' and ');
  t = t.replace(/[^a-z0-9'\s]/g, ' ');
  t = t.replace(/'s(?=\s|$)/g, ' ').replace(/'/g, '');
  t = t.replace(/([a-z])(\d)/g, '$1 $2').replace(/(\d)([a-z])/g, '$1 $2');
  return t.replace(/\s+/g, ' ').trim();
}

function billJumperTypeOfNumber(number) {
  var m = /^(.+?)\s*\d+\s*$/.exec(String(number || '').trim());
  if (!m) return '';
  var t = m[1].toLowerCase().replace(/[^a-z]+/g, ' ').trim();
  for (var i = 0; i < BILL_JUMPER_TYPES.length; i++) if (BILL_JUMPER_TYPES[i][0] === t) return BILL_JUMPER_TYPES[i][1];
  return '';
}

/** Find a bill citation in normalized text. Returns { type, num, raw } or null. */
function billJumperFindCitation(norm) {
  var t = ' ' + String(norm || '') + ' ';
  for (var i = 0; i < BILL_JUMPER_TYPES.length; i++) {
    var re = new RegExp('\\b' + BILL_JUMPER_TYPES[i][0] + ' (\\d+)\\b');
    var m = re.exec(t);
    if (m) return { type: BILL_JUMPER_TYPES[i][1], num: String(Number(m[1])), raw: m[0].trim() };
  }
  return null;
}

function billJumperCongress(norm) {
  var m = /\b(\d{3})(?: st| nd| rd| th)? congress\b/.exec(norm) || /\bcongress (\d{3})\b/.exec(norm);
  if (m) return m[1];
  var u = /\b(20\d{2}) (?:utah )?(?:general session|gs)\b/.exec(norm);
  return u ? u[1] + 'GS' : '';
}

function billJumperRoute(sitting, number) {
  var s = String(sitting || ''), n = String(number || '');
  if (!/^(?:1\d{2}|20\d{2}[A-Z]{2})$/.test(s) || !n || n.length > 80) return '';
  return '/b/' + s + '/' + encodeURIComponent(n);
}

function billJumperSittingLabel(s) {
  s = String(s || '');
  if (/^\d+$/.test(s)) {
    var n = Number(s), suf = 'th';
    if (n % 100 < 11 || n % 100 > 13) suf = n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th';
    return s + suf + ' Congress';
  }
  var u = /^(20\d{2})GS$/.exec(s);
  return u ? 'Utah ' + u[1] + ' General Session' : s;
}

function billJumperRow(r) {
  if (!Array.isArray(r) || r.length < 3) return null;
  var route = billJumperRoute(r[0], r[1]);
  if (!route) return null;
  return { sitting: String(r[0]), number: String(r[1]), title: String(r[2] || ''), status: String(r[3] || ''), route: route, type: billJumperTypeOfNumber(r[1]) };
}

function billJumperTitleNorm(t) {
  return billJumperNorm(t).replace(/^(?:the|a|an)\s+/, '').trim();
}
function billJumperTitleCore(t) {
  return billJumperTitleNorm(t).replace(/\s+(?:of )?(?:19|20) \d{2}$/, '').replace(/\s+(?:of )?(?:19|20)\d{2}$/, '').trim();
}

function billJumperFind(rows, sitting, number) {
  for (var i = 0; i < rows.length; i++) {
    var b = billJumperRow(rows[i]);
    if (b && b.sitting === String(sitting) && b.number === String(number)) return b;
  }
  return null;
}

function billJumperNewestFirst(list) {
  return list.slice().sort(function (a, b) { return String(b.sitting).localeCompare(String(a.sitting)); });
}

function billJumperDedupe(list) {
  var out = [], seen = {};
  for (var i = 0; i < list.length; i++) if (list[i] && !seen[list[i].route]) { seen[list[i].route] = 1; out.push(list[i]); }
  return out;
}

/**
 * Parse a voice/text bill-jump command.
 * Returns null, or { kind: 'bill_jump', citation?, congress, title?, bare }.
 */
function parseBillJumpCommand(text) {
  var raw = String(text || '').trim();
  if (!raw || raw.length > 200) return null;
  var norm = billJumperNorm(raw);
  var t = billJumperStripLead(norm);
  if (!t) return null;
  if (BILL_JUMPER_QUESTION_RE.test(t)) return null;
  var verb = BILL_JUMPER_NAV_RE.test(t);
  var congress = billJumperCongress(t);
  var body = t.replace(BILL_JUMPER_NAV_RE, '').replace(/^(?:to\s+)?/, '').trim();
  body = body.replace(/\s+(?:please|for me|now|thanks|thank you)$/, '').trim();
  var citation = billJumperFindCitation(body);
  if (citation) {
    // The citation must be essentially the whole target ("hr 142", "the bill hr 142",
    // "hr 142 bill page", "hr 142 in the 119th congress"), not a sentence about it.
    var rest = (' ' + body + ' ').replace(' ' + citation.raw + ' ', ' ')
      .replace(/\b\d{3}(?: st| nd| rd| th)? congress\b|\bcongress \d{3}\b|\b20\d{2} (?:utah )?(?:general session|gs)\b/g, ' ')
      .replace(/\b(?:the|a|bill|page|file|of|in|from|for)\b/g, ' ').replace(/\s+/g, ' ').trim();
    if (rest) return null;
    return { kind: 'bill_jump', citation: citation, congress: congress, bare: !verb };
  }
  if (!verb) return null;
  var title = body.replace(/^(?:the\s+)?(?:bill\s+(?:called\s+|named\s+)?)?/, '').replace(/\s+(?:bill\s+)?(?:page|file)$/, '').trim();
  title = title.replace(/\b\d{3}(?: st| nd| rd| th)? congress\b|\bcongress \d{3}\b/g, ' ').replace(/\s+/g, ' ').trim();
  title = title.replace(/^(?:the|a|an)\s+/, '').trim();
  if (!title || title.split(' ').length > 16) return null;
  var nick = Object.prototype.hasOwnProperty.call(BILL_JUMPER_NICKNAMES, title);
  if (!nick && !/\b(?:act|bill|resolution|law)$/.test(title)) return null;
  return { kind: 'bill_jump', title: title, congress: congress, bare: false };
}

/**
 * Resolve a parsed jump against bill-search-index.js rows.
 * Returns { status: 'one', bill } | { status: 'many', bills, labels? } | { status: 'none', label }.
 */
function resolveBillJump(cmd, rows) {
  rows = Array.isArray(rows) ? rows : [];
  if (!cmd || cmd.kind !== 'bill_jump') return { status: 'none', label: '' };
  if (cmd.citation) {
    var c = cmd.citation;
    var hits = [];
    for (var i = 0; i < rows.length; i++) {
      var b = billJumperRow(rows[i]);
      if (!b || b.type !== c.type) continue;
      var n = /(\d+)\s*$/.exec(b.number);
      if (!n || String(Number(n[1])) !== c.num) continue;
      if (cmd.congress && b.sitting !== cmd.congress) continue;
      hits.push(b);
    }
    hits = billJumperNewestFirst(billJumperDedupe(hits));
    var label = (BILL_JUMPER_TYPE_LABEL[c.type] || c.type) + ' ' + c.num;
    if (hits.length === 1) return { status: 'one', bill: hits[0] };
    if (hits.length > 1) return { status: 'many', bills: hits };
    return { status: 'none', label: label };
  }
  var want = String(cmd.title || '');
  if (Object.prototype.hasOwnProperty.call(BILL_JUMPER_NICKNAMES, want)) {
    var list = BILL_JUMPER_NICKNAMES[want], found = [], labels = [];
    for (var j = 0; j < list.length; j++) {
      var hit = billJumperFind(rows, list[j][0], list[j][1]);
      if (hit && (!cmd.congress || hit.sitting === cmd.congress)) { found.push(hit); labels.push(list[j][2]); }
    }
    if (found.length === 1) return { status: 'one', bill: found[0] };
    if (found.length > 1) return { status: 'many', bills: found, labels: labels };
    return { status: 'none', label: want };
  }
  var w = billJumperTitleCore(want);
  var wNoAct = w.replace(/\s+(?:act|bill|law)$/, '');
  var pool = [];
  for (var k = 0; k < rows.length; k++) {
    var rb = billJumperRow(rows[k]);
    if (rb && (!cmd.congress || rb.sitting === cmd.congress)) pool.push(rb);
  }
  var exact = pool.filter(function (b) { return billJumperTitleNorm(b.title) === w || billJumperTitleCore(b.title) === w || billJumperTitleCore(b.title).replace(/\s+act$/, '') === wNoAct; });
  var matches = billJumperDedupe(exact);
  if (!matches.length && w.split(' ').length >= 2) {
    var re = new RegExp('\\b' + w.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&') + '\\b');
    var reNoAct = new RegExp('\\b' + wNoAct.replace(/[.*+?^\${}()|[\]\\]/g, '\\$&') + '\\b');
    matches = billJumperDedupe(pool.filter(function (b) { var tn = billJumperNorm(b.title); return re.test(tn) || (wNoAct.split(' ').length >= 2 && reNoAct.test(tn)); }));
  }
  matches = billJumperNewestFirst(matches);
  if (matches.length === 1) return { status: 'one', bill: matches[0] };
  if (matches.length > 1) return { status: 'many', bills: matches };
  return { status: 'none', label: want };
}

/** Short spoken/printed reply for a resolution. */
function billJumpReply(res) {
  if (!res) return '';
  if (res.status === 'one') return 'Taking you to ' + res.bill.number + (res.bill.title ? ', ' + res.bill.title.replace(/\.$/, '') : '') + ' (' + billJumperSittingLabel(res.bill.sitting) + '). Watch the Compass.';
  if (res.status === 'many') {
    var parts = res.bills.slice(0, 4).map(function (b, i) { return (res.labels && res.labels[i] ? res.labels[i] + ', ' : '') + b.number + ' ' + b.title.replace(/\.$/, '') + ' (' + billJumperSittingLabel(b.sitting) + ')'; });
    return 'More than one bill file matches: ' + parts.join('; ') + '. Which one should I open? You can say the bill number or the Congress.';
  }
  return 'I couldn\'t find a PolitiDex bill file for "' + (res.label || 'that bill') + '", so I won\'t open a page that may not exist. You can browse bills in the Legislation library.';
}
// BILL-JUMPER-PURE-END

  /* ── Voice-driven bill jumper + bill-page explainer chip ───────────────── */
  function billJumperEnsureIndex(cb) {
    if (Array.isArray(root.PDX_BILL_SEARCH) && root.PDX_BILL_SEARCH.length) { cb(true); return; }
    try {
      var s = doc.createElement('script');
      s.src = '/bill-search-index.js';
      s.async = true;
      s.onload = function () { cb(!!(Array.isArray(root.PDX_BILL_SEARCH) && root.PDX_BILL_SEARCH.length)); };
      s.onerror = function () { cb(false); };
      doc.head.appendChild(s);
    } catch (e) { cb(false); }
  }

  function billJumperCurrentRoute() {
    try {
      var p = String((root.location && root.location.pathname) || '');
      var m = /^\/(?:b|bill)\/([^\/]+)\/([^\/]+)\/?$/i.exec(p);
      if (!m) return '';
      return '/b/' + decodeURIComponent(m[1]) + '/' + encodeURIComponent(decodeURIComponent(m[2]).replace(/\s+/g, ' '));
    } catch (e) { return ''; }
  }

  function billJumperGo(bill, spoken) {
    var spec = { action: 'glide_click', path: bill.route, selector: '#pdx-bill-doc', click: false };
    var packed = serializeHandsFreeCursorHandoff(spec);
    var here = billJumperCurrentRoute();
    if (here && here.toLowerCase() === bill.route.toLowerCase()) {
      handsFreeSay('You are already on ' + bill.number + (bill.title ? ', ' + bill.title.replace(/\.$/, '') : '') + '. Watch the Compass.', spoken);
      glideAndClickTarget(spec, { spoken: spoken });
      return;
    }
    handsFreeSay(billJumpReply({ status: 'one', bill: bill }), spoken);
    try { if (packed) ss() && ss().setItem(HANDSFREE_CURSOR_HANDOFF_KEY, packed); } catch (e) {}
    try { collapseCompassPanelForPageNav(); } catch (e) {}
    scheduleCompassPageNavigation(bill.route, { spoken: !!spoken });
  }

  function billJumperFinish(cmd, text, spoken, forward) {
    var res = resolveBillJump(cmd, root.PDX_BILL_SEARCH || []);
    if (res.status === 'none' && cmd.bare) { forward(); return; }
    if (!(spoken && inPlaceVoice && ui && ui.chat.hidden)) appendMessage('user', text);
    if (ui && ui.input) { try { ui.input.value = ''; autoGrowInput(); } catch (e) {} }
    if (res.status === 'one') { billJumperGo(res.bill, spoken); return; }
    if (res.status === 'many') {
      var reply = billJumpReply(res);
      var links = res.bills.slice(0, 4).map(function (b, i) { return (i + 1) + '. [' + b.number + (res.labels && res.labels[i] ? ' (' + res.labels[i] + ')' : '') + '](' + b.route + ')'; }).join('\n');
      handsFreeSay(reply + '\n' + links, spoken);
      return;
    }
    handsFreeSay(billJumpReply(res), spoken);
  }

  /**
   * Voice/text entry point for "take me to HR 142" style commands.
   * Returns true when handled locally. forward() continues the normal send path
   * when the bill index cannot load or a bare citation matches nothing.
   */
  function tryBillJumpCommand(text, spoken, forward) {
    var cmd = null;
    try { cmd = parseBillJumpCommand(text); } catch (e) { cmd = null; }
    if (!cmd) return false;
    cancelActiveTourForQuery();
    billJumperEnsureIndex(function (ok) {
      if (!ok) { forward(); return; }
      try { billJumperFinish(cmd, text, spoken, forward); } catch (e) { forward(); }
    });
    return true;
  }

  function billJumperForwardText(text) {
    cancelActiveTourForQuery();
    stopMiniPageTour(true);
    appendMessage('user', text);
    if (ui && ui.input) { ui.input.value = ''; autoGrowInput(); }
    rememberGuidedTurn(text, null);
    lastInputWasVoice = false;
    if (voiceLoop) stopVoiceLoop();
    var navIntent = detectClientNavigationIntent(text);
    if (navIntent) { executeClientNavigation(navIntent, false); return; }
    setState('thinking');
    startTurnAck(text);
    ensureController().then(function (c) {
      if (!c) { handleResult({ fallback_to_manual: true }, false); return; }
      return c.sendTurn(text).then(function (res) { handleResult(res, false); });
    }).catch(function () { handleResult({ fallback_to_manual: true }, false); });
  }

  function billJumperForwardVoice(text) {
    cancelActiveTourForQuery();
    stopMiniPageTour(true);
    if (inPlaceVoice && ui && ui.chat.hidden) setGlimpse('You: "' + text + '"', 'thinking');
    appendMessage('user', text);
    rememberGuidedTurn(text, null);
    lastInputWasVoice = true;
    var navIntent = detectClientNavigationIntent(text);
    if (navIntent) { executeClientNavigation(navIntent, true); return; }
    setState('thinking');
    startTurnAck(text);
    ensureController().then(function (c) {
      if (!c) { handleResult({ fallback_to_manual: true }, true); return; }
      return c.sendTurn(text).then(function (res) { handleResult(res, true); });
    }).catch(function () { handleResult({ fallback_to_manual: true }, true); });
  }

  function billExplainerText(el) {
    if (!el) return '';
    return String(el.textContent || '').replace(/\s+/g, ' ').trim();
  }

  /** Bill details read straight off the bill page the visitor is on. */
  function collectBillPageContext() {
    try {
      var main = doc.querySelector('[data-pdx-bill-doc][data-sitting][data-number]');
      if (!main) return null;
      var sitting = String(main.getAttribute('data-sitting') || '').trim();
      var number = String(main.getAttribute('data-number') || '').replace(/\s+/g, ' ').trim();
      if (!sitting || !number) return null;
      var statusEl = main.querySelector('[data-pdx-bill-status]');
      var status = billExplainerText(statusEl).replace(/^Status\s*/i, '');
      var issues = [];
      var lis = main.querySelectorAll('[data-pdx-bill-issue]');
      for (var i = 0; i < lis.length && issues.length < 24; i++) {
        var lab = billExplainerText(lis[i].querySelector('.pdx-bill-iss-i') || lis[i].querySelector('a'));
        var line = billExplainerText(lis[i].querySelector('.pdx-bill-iss-l'));
        if (lab) issues.push({ label: lab.slice(0, 120), line: line.slice(0, 300) });
      }
      if (!issues.length) {
        var chips = main.querySelectorAll('[data-pdx-bill-issue-summary] [data-pdx-bill-tag]');
        for (var c = 0; c < chips.length && issues.length < 24; c++) { var cl = billExplainerText(chips[c]); if (cl) issues.push({ label: cl.slice(0, 120), line: '' }); }
      }
      var provisions = [];
      var pts = main.querySelectorAll('[data-pdx-bill-provision] .pdx-bill-does-t');
      for (var k = 0; k < pts.length && provisions.length < 10; k++) { var pt = billExplainerText(pts[k]); if (pt) provisions.push(pt.slice(0, 400)); }
      return {
        sitting: sitting,
        number: number,
        title: billExplainerText(main.querySelector('.pdx-bill-title')).slice(0, 300),
        status: status.slice(0, 120),
        summary: billExplainerText(main.querySelector('.pdx-bill-crs-blurb')).slice(0, 900),
        summaryMore: billExplainerText(main.querySelector('.pdx-bill-crs-more p')).slice(0, 1800),
        provisions: provisions,
        issues: issues
      };
    } catch (e) { return null; }
  }

  var BILL_EXPLAIN_CHIP_TEXT = 'Explain how this affects me';
  function mountBillExplainerChip() {
    try {
      if (!ui || !ui.root || !billJumperCurrentRoute()) return;
      if (ui.root.querySelector('[data-co-bill-explain]')) return;
      var form = ui.root.querySelector('.pdx-co-form');
      if (!form || !form.parentNode) return;
      var wrap = doc.createElement('div');
      wrap.className = 'pdx-co-bill-explain';
      wrap.setAttribute('aria-label', 'Bill quick actions');
      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'pdx-co-chip pdx-co-bill-explain-chip';
      btn.setAttribute('data-co-bill-explain', '1');
      btn.textContent = BILL_EXPLAIN_CHIP_TEXT;
      btn.addEventListener('click', function () { sendText(BILL_EXPLAIN_CHIP_TEXT); });
      wrap.appendChild(btn);
      form.parentNode.insertBefore(wrap, form);
    } catch (e) {}
  }


  // Long-lived tabs and back-forward cache keep the overlay they already
  // loaded. When the tab is shown again, reload if the published overlay
  // script is newer, or if this page should have the launcher and does not.
  (function watchOverlayFreshness() {
    var checking = false;
    function overlayName(text) {
      var m = String(text || '').match(/compass-overlay(?:\.[0-9a-f]{10})?\.js/);
      return m ? m[0] : '';
    }
    function currentOverlayName() {
      var nodes = doc.querySelectorAll('script[src*="compass-overlay"]');
      for (var i = 0; i < nodes.length; i++) {
        var name = overlayName(nodes[i].getAttribute('src'));
        if (name) return name;
      }
      return '';
    }
    function busy() {
      try {
        var a = doc.activeElement;
        if (a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable)) return true;
      } catch (e) {}
      return false;
    }
    function check() {
      if (checking || busy()) return;
      checking = true;
      fetch('/?pdx-fresh=' + Date.now(), { cache: 'no-store', credentials: 'same-origin' }).then(function (res) {
        if (!res || !res.ok) return '';
        return res.text();
      }).then(function (html) {
        checking = false;
        if (!html) return;
        var want = overlayName(html);
        if (!want) return;
        var have = currentOverlayName();
        var missing = !doc.getElementById('pdx-compass-overlay');
        if (have === want && !missing) return;
        if (busy()) return;
        try {
          if (sessionStorage.getItem('pdx_compass_fresh_reload') === want + '|' + have) return;
          sessionStorage.setItem('pdx_compass_fresh_reload', want + '|' + have);
        } catch (e) {}
        window.location.reload();
      }).catch(function () { checking = false; });
    }
    window.addEventListener('pageshow', function (e) { if (e && e.persisted) check(); });
    doc.addEventListener('visibilitychange', function () {
      if (doc.visibilityState === 'visible') check();
    });
  })();

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
