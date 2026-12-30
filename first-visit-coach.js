/* ═══════════════════════════════════════════════════════════════════════════
   first-visit-coach.js — a delayed, skippable welcome popup for new readers
   ────────────────────────────────────────────────────────────────────────────
   WHAT IT IS. One small popup for a reader who has never been here, laid out
   like the first screen of a light game tutorial: four places to start, no
   numbered steps, one short line each and direct jumps to tools that already
   exist —
     Join the people     (top right, where the site keeps its profile) your
                         file at /me: a profile, your own stances to compare
                         with politicians, and how you show up
     Ballot and location "Set my location" (the finder) and the ballot workshop
     Explore the record  politicians (the search), bills and stances
     District Voice      the rooms for your seats, and the Community Exchange
   plus "Got it", "Not now" and a close (×).

   WHEN IT APPEARS. On a visitor's first visit only, and once more on the
   first visit after WELCOME_LAPSE_DAYS (30) or more days away. Returning
   visitors otherwise skip straight to the site. "Don't show this again" is
   respected forever, lapses included, and signed-in readers never get it.
   A visit is one browser session
   (SESSION_KEY in sessionStorage), so moving between pages in one sitting
   never brings it back. It waits DELAY_MS (short, so Welcome appears promptly) after the document is parsed, and checks the gate again when the timer fires. If another dialog is visibly open (the
   location picker, a person file), it waits behind it for up to MAX_WAIT_MS
   and then shows anyway. It runs on the homepage, /voice and /find. Every
   decision is logged to the console under [PolitiDex coach], and
   PDXCoach.reset() replays it on the current page.

   IT DOES NOT TRAP. The backdrop is light and the page stays scrollable. There
   is no focus trap and no inert page: focus moves to the popup when it opens
   so a keyboard reader knows it is there, and returns where it was when it
   closes. Escape anywhere on the page closes it, and so do "Not now", ×, and a
   click on the backdrop.

   WHAT IT WRITES. KEY below: whether the welcome has shown, how it was last
   closed, and whether the reader asked never to see it again. LAST_VISIT_KEY
   below: the last time this browser was here, so a return after
   WELCOME_LAPSE_DAYS away can bring the welcome back once. "Got it", "Not now", × and the backdrop close it for this visit
   only; "Don't show this again" closes it for good. It is not a location key and
   it is not in any synced collection. It does not open the account sheet,
   write a residency row, or touch a location key or a stance store. Its one
   door is the finder that already exists.

   STYLING. The site's own dark navy panel (navy-800 ground, white/10 hairline,
   Bebas Neue title, Barlow Condensed gold kicker — the sign-in modal and /me
   look), under its own pdxfc- prefix because Tailwind is absent from /voice
   and /find. ONLY the District Voice section (and the path's District Voice
   step, "rooms") keeps the deep-forest ground and ballot gold of the
   homepage's District Voice card (.pdxhv-* in index.html). Since v620 the
   welcome opens on the site's full wordmark, and the other three sections
   each carry one accent on that navy — the wordmark's red (Join the people), steel blue
   (Ballot and location), gold (Explore the record) — as a left
   rule, an icon tile shape and a faint tint. No new fonts or
   dependencies: emoji icons in gold rings, one placeholder "Your profile"
   card on "Join the people", an inline map-and-pin graphic on "Ballot and
   location", a faint all-seeing eye behind "Explore the record" with a slowly
   searching magnifier, and soft motion that prefers-reduced-motion turns off.

   THE GUIDED PATH. A reader who wants help is walked from "I don't know where
   to start" to "I can see my seats and open a room", in the same popup:

     1 loc    the welcome above. "Set my location" goes to /find with
              next=/ (PDXReturn.finderHref), so a confirmed pin lands back on
              Who Represents Me (/reps) and the path is on step 2.
     2 see    /reps (Who Represents Me). Scrolls to the band; one sentence says these are
              the people who already hold power over the reader; one control,
              "Open my rooms", goes to /voice.
     3 rooms  /voice only. The rooms are for their seats, anyone can read, and
              only a verified resident gets a voice that counts. "Take a
              stance" opens the stance studio (PDXReturn.studioHref, next=/voice)
              so a save or a skip brings them back here; "I'm good for now"
              ends the path.
     ballot   /voice, after the studio sent them back (a save or a skip).
              "Open the workshop" goes to /ballot, the Your Ballot workshop the
              homepage and /me already link; "Skip for now" moves straight on
              to the alignment step in the same card.
     align    the page they come back to from /ballot (the workshop's
              "← Home", or Back to /voice). "Open alignment" opens the
              Alignment page (/align); "I'm done" ends the path.
     end      /align, the Alignment hub. One line and "Done".

   SINCE THE THREE TOOLS LEFT THE FRONT PAGE (v624), the band is /reps and
   alignment is its own page, /align. "Show me the next step" on the homepage
   takes the reader to /reps for step 2; a running path is never moved off the
   page it is on without being asked.

   The step lives in sessionStorage under PATH_KEY, never in localStorage, so a
   path is one visit long. The path shows itself only while it is running or
   when the reader asks with the small "Show me the next step" control on the
   homepage and /voice. A reader who already has a location starts on step 2.
   Not now, Got it, ×, Escape and the backdrop end it and remember that for
   the session; the control is the only way back in.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXCoach) return;

  var BUILD = 'v624';                  // logged, so DevTools shows which copy is running
  var KEY = 'pdx_coach_seen';          // localStorage: { v:3, shows, never } — the welcome's count
  var WELCOME_LAPSE_DAYS = 30;         // away this many days or more: the welcome may show once more
  var LAST_VISIT_KEY = 'pdx_last_visit_at';   // localStorage: ms timestamp of the last visit
  var VISIT_KIND_KEY = 'pdx_visit_kind';      // sessionStorage: 'first' | 'lapsed' | 'returning', decided once per visit
  var LAPSE_WELCOME_KEY = 'pdx_welcome_lapse'; // sessionStorage: this lapsed visit still owes its one welcome
  var SESSION_KEY = 'pdx_coach_visit'; // sessionStorage: the welcome already showed this visit
  var DELAY_MS = 600;                  // prompt: shortly after the page is parsed (was 9000 — an ~9 s wait before Welcome)
  var AUTH_WAIT_MAX_MS = 1500;         // never hold Welcome longer than this for the account check
  var RETRY_MS = 2000;                 // another dialog is open: look again this soon
  var MAX_WAIT_MS = 30000;             // ...for at most this long, then show anyway
  var PATH_KEY = 'pdx_path_v1';        // sessionStorage: the guided path's step, or that it was ended
  var CONTINUE_MS = 1200;              // a running path: show the next step this soon after arrival
  var NEXT_ID = 'pdx-path-next';       // the "Show me the next step" control

  // WHY IT SKIPPED, IN DEVTOOLS. Every decision — waiting, showing, skipping and
  // the reason — is one console line under the same prefix, so "it never
  // showed" can be answered by filtering the console for [PolitiDex coach].
  function log(msg) {
    try { if (window.console && console.info) console.info('[PolitiDex coach ' + BUILD + '] ' + msg); } catch (e) {}
  }
  var ROOT_ID = 'pdx-first-visit-coach';
  var STYLE_ID = 'pdxfc-style';
  var TITLE_ID = 'pdxfc-title';
  var FINDER = '/find';
  var HOME_BAND = 'who-represents-me';
  var ROOMS = '/voice';
  var BALLOT = '/ballot';
  var ALIGN_ID = 'align-page';          // /align's own <main> (align.html)
  var EYE_ID = 'pdx-eye-input';        // the homepage's search box (the All-Seeing Eye)
  var EYE_HREF = '/#say-vs-do';        // the existing "Find the Record" link other pages carry
  var HOME_VOICE_DOOR = 'pdx-home-voice-door';   // inside the homepage's District Voice card
  var VOICE_ROOM = 'voice-room';       // /voice's own <main>
  // The locked District Voice line, verbatim. district-board.js and /voice's
  // own meta carry the same sentence.
  var VOICE_LINE = 'Anyone can read a board. Only verified residents of that seat get a voice that counts.';

  // THE SCOPE. Since v517 every existing board in every state takes a voice,
  // so the old "Utah first, other states later" note is gone. This is the one
  // line that replaced it, and it ends with VOICE_LINE's rule in the singular.
  // It is on step 3 and the end card, the path's two District Voice steps; the
  // v618 welcome keeps its District Voice section to one short line instead.
  var SCOPE_NOTE = 'District Voice is open for the seats PolitiDex already has. Anyone can read a board. Only a verified resident of that seat gets a voice that counts.';

  function fn(v) { return typeof v === 'function'; }

  // ── State ─────────────────────────────────────────────────────────────────
  // The welcome's record. shows > 0 means the welcome has been shown before.
  // An older flag (v2, written when it closed once and for good) counts as
  // shown before.
  function readState() {
    var raw = null;
    try { raw = window.localStorage.getItem(KEY); } catch (e) { raw = null; }
    if (!raw) return { v: 3, shows: 0, never: false };
    var o = null;
    try { o = JSON.parse(raw); } catch (e) { o = null; }
    if (!o || typeof o !== 'object' || o.v !== 3) return { v: 3, shows: 1, never: false };
    return { v: 3, shows: Math.max(0, parseInt(o.shows, 10) || 0), never: !!o.never, via: o.via, at: o.at };
  }
  function writeState(st) {
    try { window.localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) {}
  }
  function shows() { return readState().shows; }
  function never() { return readState().never; }
  // ── Last visit + lapse ─────────────────────────────────────────────────
  // Decided once per browser session, on the first page that runs this or
  // compass-overlay.js (which carries the same logic), then remembered in
  // sessionStorage so every later page in the visit agrees. The stored last
  // visit is then moved to now.
  function visitKind() {
    var kind = '';
    try { kind = window.sessionStorage.getItem(VISIT_KIND_KEY) || ''; } catch (e) { kind = ''; }
    if (kind === 'first' || kind === 'lapsed' || kind === 'returning') return kind;
    var now = Date.now();
    var prev = 0;
    try { prev = parseInt(window.localStorage.getItem(LAST_VISIT_KEY) || '0', 10) || 0; } catch (e) { prev = 0; }
    var st = readState();
    var beenHere = st.shows > 0 || st.never || !!prev;
    if (!beenHere) kind = 'first';
    else if (prev && now - prev >= WELCOME_LAPSE_DAYS * 86400000) kind = 'lapsed';
    else kind = 'returning';
    try { window.sessionStorage.setItem(VISIT_KIND_KEY, kind); } catch (e) {}
    if (kind === 'lapsed') { try { window.sessionStorage.setItem(LAPSE_WELCOME_KEY, '1'); } catch (e) {} }
    try { window.localStorage.setItem(LAST_VISIT_KEY, String(now)); } catch (e) {}
    return kind;
  }
  function lapseWelcomeOwed() {
    try { return window.sessionStorage.getItem(LAPSE_WELCOME_KEY) === '1'; } catch (e) { return false; }
  }
  // Shown before, and this visit is not the one lapsed return that brings it back.
  function seen() { var st = readState(); return st.never || (st.shows > 0 && !lapseWelcomeOwed()); }
  function shownThisVisit() {
    try { return !!window.sessionStorage.getItem(SESSION_KEY); } catch (e) { return false; }
  }
  function countShow() {
    var st = readState();
    st.shows += 1; st.at = Date.now();
    writeState(st);
    try { window.sessionStorage.setItem(SESSION_KEY, '1'); } catch (e) {}
  }
  function setSeen(via) {
    var st = readState();
    st.via = via; st.at = Date.now();
    if (via === 'never') st.never = true;
    writeState(st);
    try { window.sessionStorage.setItem(SESSION_KEY, '1'); } catch (e) {}
  }
  function located() {
    try { return !!window._hasUserLocation; } catch (e) { return false; }
  }
  // A READER WHO HAS ALREADY JOINED. A real signed-in account (window.PDXAuth
  // .state === 'in', which firebase-boot.js publishes; the anonymous roster
  // session is 'out') has a PersonalDex profile at /me, so "Join the people /
  // Start my profile" has nothing to offer them. The welcome is for new and
  // signed-out readers only. Until Firebase has answered nobody is known, and
  // authPending() lets the timer wait a moment instead of guessing.
  function joined() {
    try { var A = window.PDXAuth; return !!(A && A.state === 'in'); } catch (e) { return false; }
  }
  function authPending() {
    try { var A = window.PDXAuth; return !!(A && !A.known); } catch (e) { return false; }
  }
  function shouldShow() { return !seen() && !shownThisVisit() && !joined(); }

  // ── The guided path's step, for this visit only ──────────────────────────
  // { step: 'loc' | 'see' | 'rooms' | 'stance' | 'ballot' | 'align' } while
  // it runs, { off: 1 }
  // once the reader ended it. Nothing else is written there.
  function readPath() {
    try {
      var v = JSON.parse(window.sessionStorage.getItem(PATH_KEY) || 'null');
      return v && typeof v === 'object' ? v : null;
    } catch (e) { return null; }
  }
  function writePath(v) {
    try { window.sessionStorage.setItem(PATH_KEY, JSON.stringify(v)); } catch (e) {}
  }
  function pathStep() { var v = readPath(); return v && !v.off && v.step ? String(v.step) : ''; }
  function pathOff() { var v = readPath(); return !!(v && v.off); }

  // Which document this is. The path runs on the homepage, /reps, /voice and
  // /align; /find only ever shows the welcome. Each room declares a flag;
  // the homepage is the document with the destinations grid.
  var HOME_MARK = 'pdx-home-destinations';
  function page() {
    if (window.__PDX_FIND_DOC) return 'find';
    if (window.__PDX_VOICE_DOC) return 'voice';
    if (window.__PDX_REPS_DOC) return 'reps';
    if (window.__PDX_ALIGN_DOC) return 'align';
    if (window.__PDX_TRACKER_DOC) return 'tracker';
    try { if (document.getElementById(HOME_MARK)) return 'home'; } catch (e) {}
    return '';
  }
  var REPS = '/reps';
  var ALIGN_HREF = '/align';

  // The step to show on this page. `asked` is the reader pressing "Show me the
  // next step"; without it only a running path continues, and only on the page
  // its step belongs to. No location is always step 1, wherever they are.
  function resolve(asked) {
    var pg = page();
    if (pg !== 'home' && pg !== 'voice' && pg !== 'reps' && pg !== 'align') return '';
    if (!located()) return 'loc';
    var st = asked ? '' : pathStep();
    if (pg === 'align') return st === 'align' ? 'end' : '';     // sent here to see alignment
    if (pg === 'home' || pg === 'reps') {
      // On the homepage step 2 is a trip to /reps, taken only when asked.
      if (asked || (pg === 'reps' && (st === 'loc' || st === 'see'))) return 'see';
      if (st === 'stance' || st === 'ballot') return 'align';   // back from the workshop
      return '';
    }
    if (asked || st === 'loc' || st === 'see' || st === 'rooms') return 'rooms';
    if (st === 'stance') return 'ballot';                       // back from the studio
    return st === 'ballot' ? 'align' : '';                      // back from the workshop
  }

  // The doors, built by PDXReturn when it is on the page so the address is the
  // one /find and the studio already spend; the literals are what it builds.
  function finderHref() {
    try { var R = window.PDXReturn; if (R && fn(R.finderHref)) return String(R.finderHref('/')); } catch (e) {}
    return FINDER + '?next=%2F';
  }
  function studioHref() {
    try { var R = window.PDXReturn; if (R && fn(R.studioHref)) return String(R.studioHref(ROOMS, true)); } catch (e) {}
    return '/my-stances?add=1&next=%2Fvoice';
  }
  function whyNot() {
    var st = readState();
    if (st.never) return 'pdx_coach_seen says never (the reader chose "Don\u2019t show this again")';
    if (st.shows > 0 && !lapseWelcomeOwed()) return 'pdx_coach_seen says the welcome already showed on an earlier visit';
    if (shownThisVisit()) return 'the popup already showed this visit';
    if (joined()) return 'the reader is signed in with a profile; the welcome is for new readers';
    return '';
  }

  // Something else already holds the reader's attention: the location picker,
  // a person file, the account sheet. Read off the page's own dialogs, never
  // opened or changed from here.
  // #modal-overlay is the person file and .pdx-map-overlay the /find map; neither
  // carries aria-modal, so both are named.
  //
  // "OPEN" MEANS THE READER CAN SEE IT. Several of the homepage's dialogs stay
  // laid out while closed — parked off-screen, at opacity 0, or visibility
  // hidden — and an earlier check that only asked for client rects read those as
  // open, waited out its retries and gave up, so the popup never showed. Now a
  // dialog counts only if it is rendered, visible, not transparent, and has an
  // on-screen box with real area. Returns the blocker's label, or ''.
  var BUSY_SEL = '[aria-modal="true"]:not([hidden]), dialog[open], #modal-overlay, .pdx-map-overlay';
  function shown(n) {
    try {
      if (!n || n.id === ROOT_ID) return false;
      var cs = fn(window.getComputedStyle) ? window.getComputedStyle(n) : null;
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05)) return false;
      var r = fn(n.getBoundingClientRect) ? n.getBoundingClientRect() : null;
      if (!r || r.width < 2 || r.height < 2) return false;
      var vw = window.innerWidth || 0, vh = window.innerHeight || 0;
      if (vw && vh && (r.right <= 0 || r.bottom <= 0 || r.left >= vw || r.top >= vh)) return false;
      return true;
    } catch (e) { return false; }
  }
  // AN ACTIVE SEARCH IS BUSY TOO. The welcome opens on a timer, and a reader
  // who is typing in the homepage search (the field focused, or holding a
  // query with its results open) had the welcome land on top of the results
  // and pull focus out of the field. While that search session is active the
  // welcome waits, however long it takes; it can show once the search is done.
  function searchActive() {
    try {
      var i = document.getElementById(EYE_ID);
      if (!i) return false;
      if (document.activeElement === i) return true;
      var box = document.getElementById('pdx-eye');
      if (!box) return false;
      if (box.classList.contains('is-focus')) return true;
      return box.classList.contains('is-open') && String(i.value || '').trim() !== '';
    } catch (e) { return false; }
  }
  function busy() {
    try {
      if (searchActive()) return 'the homepage search';
      // The Compass card goes first and hands off to this welcome when the
      // reader taps "Tap to let Compass introduce PolitiDex" or "Not right now".
      // While that card is on screen the welcome waits, however long it takes.
      var co = document.getElementById('pdx-compass-overlay');
      if (document.documentElement.getAttribute('data-pdx-compass-hold-welcome') === 'true' && !(co && co.hidden)) {
        return document.getElementById('pdx-compass-hero') ? 'the Compass card' : 'the Compass intro';
      }
      var list = document.querySelectorAll(BUSY_SEL);
      for (var i = 0; i < list.length; i++) {
        if (shown(list[i])) return list[i].id ? '#' + list[i].id : (list[i].className || 'a dialog');
      }
    } catch (e) {}
    return '';
  }

  // ── Markup ────────────────────────────────────────────────────────────────
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;';
    });
  }

  // THE GATEWAY. Four places to start, no numbers and no order — a reader
  // picks one, the way a game's first screen offers a few doors:
  //   join    top right, where the site keeps its profile: your file (/me),
  //           where a reader sets their own stances and how they show up
  //   ballot  the location finder (the same "Set my location" door the path
  //           has always used) and the Your Ballot workshop
  //   record  politicians (the homepage search in place, or /#say-vs-do),
  //           bills (the Legislation library) and stances (/stances)
  //   voice   District Voice (/voice, or the room in place) and the
  //           Community Exchange (/community)
  // Every jump is a real link to a place that already exists, so it works with
  // scripting off and with a middle-click.
  var PROFILE = '/me';
  var BILLS = '/library?mode=legislation';
  var STANCES = '/stances';
  var COMMUNITY = '/community';
  function searchHref() { return page() === 'home' ? '#' + EYE_ID : EYE_HREF; }

  var ZONES = {
    // Same person-plus glyph as the top bar's red JOIN THE PEOPLE button
    // (compare-hub.js), drawn inline so it stays crisp at any size.
    join:   { title: 'Join the people', icon: '<svg class="pdxfc-join-svg" fill="none" stroke="currentColor" stroke-width="2.5" viewBox="0 0 24 24" focusable="false"><path stroke-linecap="round" stroke-linejoin="round" d="M18 7.5v3m0 0v3m0-3h3m-3 0h-3m-2.25-4.125a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zM3 19.235v-.11a6.375 6.375 0 0112.75 0v.109A12.318 12.318 0 019.374 21c-2.331 0-4.512-.645-6.374-1.766z"/></svg>',
              line: 'Make a profile, set your stances to compare with politicians, and choose how you show up.',
              more: 'Your profile keeps your stances in one place, so you can compare them with the people on your ballot.' },
    ballot: { title: 'Ballot and location', icon: '🗳️',
              line: 'Set where you vote to see your seats, then build your ballot.',
              more: 'Once you set a place, you can pick the people you want on your ballot and compare them.' },
    record: { title: 'Explore the record', icon: '🔎',
              line: 'Dig into politicians, bills and stances: what they said versus how they voted.',
              more: 'Search any politician, read bills in the Legislation library, or see where people stand on an issue.' },
    voice:  { title: 'District Voice', icon: '💬',
              line: 'Weigh in on the rooms for your seats and reach out to your community.',
              more: 'Every room is open to read. Only a verified resident of a seat gets a voice that counts there.' }
  };
  var ZONE_ORDER = ['join', 'ballot', 'record', 'voice'];
  var FIRST_ZONE = 'join';                 // the tile that opens selected (the red, primary one, matching the top bar's red JOIN THE PEOPLE)
  var PANEL_PREFIX = 'pdxfc-pz-';          // each big card's id, so its tile can point at it

  function jump(href, key, label, cls) {
    return '<a class="' + (cls || 'pdxfc-jump') + '" href="' + esc(href) + '" data-pdxfc-jump="' + key + '">' + esc(label) + '</a>';
  }
  function zoneHead(k) {
    var z = ZONES[k];
    return '<span class="pdxfc-ico" aria-hidden="true">' + z.icon + '</span>' +
      '<h3 class="pdxfc-zt">' + esc(z.title) + '</h3>';
  }
  // The welcome shows ONE big card at a time. All four stay in the markup
  // (so every link works with scripting off); the ones not picked are hidden.
  function zoneOpen(k) { return k === FIRST_ZONE ? '' : ' hidden'; }
  function zoneAttrs(k, cls) {
    return '<section class="pdxfc-zone' + (cls ? ' ' + cls : '') + '" id="' + PANEL_PREFIX + k + '" data-pdxfc-zone="' + k + '" aria-label="' + esc(ZONES[k].title) + '"' + zoneOpen(k) + '>';
  }
  function zone(k, jumps, extra) {
    return zoneAttrs(k) +
        '<div class="pdxfc-zh">' + zoneHead(k) + '</div>' +
        (extra || '') +
        '<p class="pdxfc-zl">' + esc(ZONES[k].line) + '</p>' +
        '<p class="pdxfc-zd">' + esc(ZONES[k].more) + '</p>' +
        '<div class="pdxfc-jumps">' + jumps + '</div>' +
      '</section>';
  }
  // The four small tiles at the top: real buttons, one pressed at a time.
  function tiles() {
    var out = '<div class="pdxfc-tiles" role="group" aria-label="Places to start">';
    for (var i = 0; i < ZONE_ORDER.length; i++) {
      var k = ZONE_ORDER[i], on = k === FIRST_ZONE;
      out += '<button type="button" class="pdxfc-tile' + (on ? ' pdxfc-tile--on' : '') + '" data-pdxfc-tile="' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '" aria-controls="' + PANEL_PREFIX + k + '">' +
          '<span class="pdxfc-ico" aria-hidden="true">' + ZONES[k].icon + '</span>' +
          '<span class="pdxfc-tt">' + esc(ZONES[k].title) + '</span>' +
        '</button>';
    }
    return out + '</div>';
  }

  // YOUR PROFILE. One larger placeholder card beside "Join the people" — a
  // blank avatar, "Your name, your stances" and one short line — so the
  // section reads as "this one is yours". Decorative: no link, no real people.
  var ME_AVATAR = '<svg class="pdxfc-me-av" viewBox="0 0 48 48" aria-hidden="true" focusable="false">' +
      '<circle cx="24" cy="24" r="22.5" fill="rgba(239,68,68,0.06)" stroke="rgba(239,68,68,0.7)" stroke-width="1.5" stroke-dasharray="4 3"/>' +
      '<circle cx="24" cy="19" r="7" fill="rgba(239,68,68,0.55)"/>' +
      '<path d="M11 39C12.5 31.5 17.5 28 24 28S35.5 31.5 37 39" fill="rgba(239,68,68,0.55)"/>' +
    '</svg>';
  function profileCard() {
    return '<div class="pdxfc-me">' +
        ME_AVATAR +
        '<span class="pdxfc-me-tx">' +
          '<span class="pdxfc-me-k">Your profile</span>' +
          '<span class="pdxfc-me-n">Your name, your stances</span>' +
          '<span class="pdxfc-me-o">Set your stances to compare with politicians.</span>' +
        '</span>' +
      '</div>';
  }

  // THE ALL-SEEING EYE. A large, faint eye-in-a-triangle with rays, set
  // behind the Explore the record text. Decorative and low opacity.
  var EYE_SVG = '<svg class="pdxfc-eye" viewBox="0 0 200 180" aria-hidden="true" focusable="false">' +
      '<g fill="none" stroke="#f5c842" stroke-width="2.5" stroke-linejoin="round">' +
        '<path d="M100 22L182 160H18Z"/>' +
        '<path d="M52 112C70 88 84 80 100 80S130 88 148 112C130 136 116 144 100 144S70 136 52 112Z"/>' +
      '</g>' +
      '<circle cx="100" cy="112" r="17" fill="none" stroke="#fad96a" stroke-width="2.5"/>' +
      '<circle cx="100" cy="112" r="7" fill="#f5c842"/>' +
      '<g stroke="#f5c842" stroke-width="2" stroke-linecap="round">' +
        '<path d="M100 2V12M66 10L72 19M134 10L128 19M40 30L49 36M160 30L151 36"/>' +
      '</g>' +
    '</svg>';

  // THE MAP AND PIN. A small drawn graphic, not a live map: a street grid, one
  // district outline and a gold pin dropped inside it.
  var MAP_SVG = '<svg class="pdxfc-map" viewBox="0 0 220 72" aria-hidden="true" focusable="false" preserveAspectRatio="xMidYMid slice">' +
      '<rect width="220" height="72" fill="#0a0f1e"/>' +
      '<g stroke="rgba(148,163,184,0.16)" stroke-width="1">' +
        '<path d="M0 18H220M0 40H220M0 60H220M30 0V72M78 0V72M130 0V72M182 0V72"/>' +
      '</g>' +
      '<path d="M0 52C40 44 70 30 110 34S180 20 220 26" fill="none" stroke="rgba(125,211,252,0.28)" stroke-width="3"/>' +
      '<path d="M86 12L150 8L166 34L144 62L92 58L74 34Z" fill="rgba(245,200,66,0.1)" stroke="rgba(245,200,66,0.6)" stroke-width="1.5" stroke-dasharray="4 3"/>' +
      '<ellipse cx="118" cy="50" rx="7" ry="2.2" fill="rgba(0,0,0,0.45)"/>' +
      '<path d="M118 50C118 50 106 37 106 29A12 12 0 0 1 130 29C130 37 118 50 118 50Z" fill="#f5c842" stroke="#0a0f1e" stroke-width="1.5"/>' +
      '<circle cx="118" cy="29" r="4.2" fill="#0a0f1e"/>' +
    '</svg>';
  // The site's own full wordmark, the one the header and footer carry.
  var LOGO = '/assets/politidex-wordmark-360.png';
  var WHO_LINE = 'Know who represents you: one location lists every seat that answers to you.';

  function html() {
    return '<div class="pdxfc-card pdxfc-gate">' +
        '<button type="button" class="pdxfc-x" data-pdxfc-act="skip" aria-label="Close">×</button>' +
        '<div class="pdxfc-top">' +
          '<div class="pdxfc-hello">' +
            '<img class="pdxfc-logo" src="' + LOGO + '" alt="PolitiDex — Bound by Truth" width="360" height="197" decoding="async" />' +
            '<p class="pdxfc-welcome">Welcome to PolitiDex</p>' +
            '<p class="pdxfc-intro">See how lawmakers voted, from official, sourced records, and compare with your own stances. Compass can explain each.</p>' +
            '<h2 class="pdxfc-title" id="' + TITLE_ID + '" tabindex="-1">Pick a direction to start</h2>' +
          '</div>' +
        '</div>' +
        tiles() +
        '<div class="pdxfc-zones">' +
          zoneAttrs('join', 'pdxfc-join') +
            '<div class="pdxfc-zh">' + zoneHead('join') + '</div>' +
            '<div class="pdxfc-join-b">' +
              '<div class="pdxfc-join-t">' +
                '<p class="pdxfc-zl">' + esc(ZONES.join.line) + '</p>' +
                '<p class="pdxfc-zd">' + esc(ZONES.join.more) + '</p>' +
                jump(PROFILE, 'profile', 'Start my profile', 'pdxfc-jump pdxfc-jump--red pdxfc-jump--lead') +
              '</div>' +
              profileCard() +
            '</div>' +
          '</section>' +
          zone('ballot',
            '<a class="pdxfc-door" href="' + esc(finderHref()) + '" data-pdxfc-door="finder">Set my location</a>' +
            jump(BALLOT, 'ballot', 'Build my ballot'),
            MAP_SVG + '<p class="pdxfc-who">' + esc(WHO_LINE) + '</p>') +
          zone('record',
            '<a class="pdxfc-jump" href="' + esc(searchHref()) + '" data-pdxfc-card="search">Politicians</a>' +
            jump(BILLS, 'bills', 'Bills') +
            jump(STANCES, 'stances', 'Stances'),
            EYE_SVG) +
          zone('voice',
            '<a class="pdxfc-jump" href="' + ROOMS + '" data-pdxfc-card="voice">Open District Voice</a>' +
            jump(COMMUNITY, 'community', 'Community')) +
        '</div>' +
        '<div class="pdxfc-acts">' +
          '<button type="button" class="pdxfc-next" data-pdxfc-act="finish">Got it</button>' +
          '<button type="button" class="pdxfc-skip" data-pdxfc-act="skip">Not now</button>' +
          '<button type="button" class="pdxfc-skip pdxfc-never" data-pdxfc-act="never">Don’t show this again</button>' +
        '</div>' +
      '</div>';
  }

  // ── Steps 2, 3 and the end, in the same card ─────────────────────────────
  var SEE_LINE = 'These are the people who already hold power over you, seat by seat, for the place you set.';
  var ROOMS_LINE = 'These rooms are for your seats. ' + SCOPE_NOTE;
  var STANCE_LINE = 'A stance is one issue and where you stand on it. It goes on your file, and you can change it any time.';
  var BALLOT_LINE = 'See the people who hold your seats and pick who you want on your ballot.';
  var ALIGN_LINE = 'Compare your stances to the people on your ballot.';
  // A reader who already has picks or an alignment on this device is told they
  // can update it. Read only: the coach never writes either store.
  var BALLOT_AGAIN = 'You already have picks on your ballot. You can update them here.';
  var ALIGN_AGAIN = 'You already have an alignment. You can update it here.';
  var BALLOT_STORE = 'politidex_my_team';         // ballot-breakdown.js / compare-hub.js picks
  var ALIGN_STORE = 'politidex_align_issues';     // alignment-tool.js chosen issues
  function stored(key) {
    try {
      var v = JSON.parse(window.localStorage.getItem(key) || 'null');
      if (Array.isArray(v)) return v.length > 0;
      if (v && typeof v === 'object') {
        for (var k in v) { if (Object.prototype.hasOwnProperty.call(v, k) && v[k]) return true; }
      }
    } catch (e) {}
    return false;
  }
  function hasBallot() { return stored(BALLOT_STORE); }
  function hasAlign() { return stored(ALIGN_STORE); }
  var END_LINE = 'Your seats are on Who Represents Me, your rooms are on District Voice, and your ballot is there whenever you come back to it.';

  function stepHtml(step) {
    var kick = '', title = '', line = '', extra = '', acts = '';
    if (step === 'see') {
      kick = 'Step 2 of 5'; title = 'See who represents you'; line = SEE_LINE;
      acts = '<a class="pdxfc-door" href="' + ROOMS + '" data-pdxfc-go="rooms">Open my rooms</a>' +
        '<button type="button" class="pdxfc-skip" data-pdxfc-act="skip">Not now</button>';
    } else if (step === 'rooms') {
      kick = 'Step 3 of 5'; title = 'Open your rooms'; line = ROOMS_LINE;
      extra = '<p class="pdxfc-sub">' + esc(STANCE_LINE) + '</p>';
      acts = '<a class="pdxfc-door" href="' + esc(studioHref()) + '" data-pdxfc-go="stance">Take a stance</a>' +
        '<button type="button" class="pdxfc-next" data-pdxfc-act="finish">I’m good for now</button>';
    } else if (step === 'ballot') {
      kick = 'Step 4 of 5'; title = 'Build your ballot'; line = BALLOT_LINE;
      if (hasBallot()) extra = '<p class="pdxfc-sub" data-pdxfc-again="ballot">' + esc(BALLOT_AGAIN) + '</p>';
      acts = '<a class="pdxfc-door" href="' + BALLOT + '" data-pdxfc-go="ballot">Open the workshop</a>' +
        '<button type="button" class="pdxfc-skip" data-pdxfc-act="skipballot">Skip for now</button>';
    } else if (step === 'align') {
      kick = 'Step 5 of 5'; title = 'See where you line up'; line = ALIGN_LINE;
      if (hasAlign()) extra = '<p class="pdxfc-sub" data-pdxfc-again="align">' + esc(ALIGN_AGAIN) + '</p>';
      acts = '<a class="pdxfc-door" href="' + ALIGN_HREF + '" data-pdxfc-go="align">Open alignment</a>' +
        '<button type="button" class="pdxfc-next" data-pdxfc-act="finish">I’m done</button>';
    } else {
      kick = 'All set'; title = 'That’s the path'; line = END_LINE;
      extra = '<p class="pdxfc-sub">' + esc(SCOPE_NOTE) + '</p>';
      acts = '<button type="button" class="pdxfc-next" data-pdxfc-act="finish">Done</button>';
    }
    return '<div class="pdxfc-card' + (step === 'rooms' ? ' pdxfc-card--voice' : '') + '" data-pdxfc-step="' + esc(step) + '">' +
        '<button type="button" class="pdxfc-x" data-pdxfc-act="skip" aria-label="Close">×</button>' +
        '<p class="pdxfc-kick">' + esc(kick) + '</p>' +
        '<h2 class="pdxfc-title" id="' + TITLE_ID + '" tabindex="-1">' + esc(title) + '</h2>' +
        '<p class="pdxfc-line">' + esc(line) + '</p>' + extra +
        '<div class="pdxfc-acts">' + acts + '</div>' +
      '</div>';
  }

  // Site palette, as literals because Tailwind is not on /voice or /find:
  // navy-900 #0a0f1e, navy-800 #0d1526, steel-300 #9fb4d4, steel-400 #7596c0,
  // gold-300 #fad96a, gold-400 #f5c842. FOREST is District Voice's own ground.
  var FOREST = 'linear-gradient(135deg,rgba(18,58,42,0.97),rgba(14,30,40,0.98))';
  var CSS = [
    '#' + ROOT_ID + '{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:flex-start;justify-content:center;padding:1rem;padding-top:max(1rem,env(safe-area-inset-top,0px));background:rgba(0,0,0,0.55);}',
    '.pdxfc-card{position:relative;width:100%;max-width:30rem;max-height:calc(100% - 1rem);overflow-y:auto;padding:1.4rem 1.4rem 1.2rem;text-align:left;border:1px solid rgba(255,255,255,0.1);border-radius:1rem;background:#0d1526;box-shadow:0 24px 64px rgba(0,0,0,0.7),0 0 0 1px rgba(255,255,255,0.04);color:#e7eefb;font-family:\'Barlow\',system-ui,sans-serif;}',
    '.pdxfc-card--voice{border:1.5px solid rgba(245,200,66,0.55);border-left-width:4px;border-radius:0.9rem;background:' + FOREST + ';box-shadow:0 0 0 1px rgba(245,200,66,0.08),0 0 28px rgba(245,200,66,0.14),0 8px 24px rgba(0,0,0,0.28);color:#d8e8dc;}',
    '.pdxfc-x{position:absolute;top:0.75rem;right:0.75rem;width:36px;height:36px;border:1px solid rgba(255,255,255,0.1);border-radius:0.75rem;background:rgba(255,255,255,0.05);font:400 1.35rem/1 \'Barlow\',system-ui,sans-serif;color:#9fb4d4;cursor:pointer;transition:background 0.2s ease,color 0.2s ease;}',
    '.pdxfc-x:hover,.pdxfc-x:focus-visible{color:#fff;background:rgba(255,255,255,0.1);}',
    '.pdxfc-kick{margin:0 0 0.45rem;font:700 0.78rem/1 \'Barlow Condensed\',\'Barlow\',sans-serif;letter-spacing:0.18em;text-transform:uppercase;color:#f5c842;}',
    '.pdxfc-title{margin:0 2.5rem 0.8rem 0;font:400 clamp(1.7rem,5vw,2.2rem)/1.05 \'Bebas Neue\',\'Barlow Condensed\',sans-serif;letter-spacing:0.05em;color:#fff;outline:none;}',
    '.pdxfc-acts{display:flex;flex-wrap:wrap;align-items:center;gap:0.6rem;}',
    '.pdxfc-door{display:inline-flex;align-items:center;min-height:44px;padding:0.55rem 1.15rem;border:1px solid rgba(245,200,66,0.9);border-radius:0.75rem;font:700 0.85rem/1 \'Barlow Condensed\',\'Barlow\',sans-serif;letter-spacing:0.12em;text-transform:uppercase;color:#0a0f1e;text-decoration:none;background:linear-gradient(135deg,#fad96a,#e6b800);cursor:pointer;transition:filter 0.2s ease,transform 0.2s ease;}',
    '.pdxfc-door:hover,.pdxfc-door:focus-visible{filter:brightness(1.06);}',
    '.pdxfc-next{display:inline-flex;align-items:center;min-height:44px;padding:0.55rem 1.15rem;border:1px solid rgba(255,255,255,0.14);border-radius:0.75rem;font:700 0.85rem/1 \'Barlow Condensed\',\'Barlow\',sans-serif;letter-spacing:0.12em;text-transform:uppercase;color:#fff;background:rgba(255,255,255,0.05);cursor:pointer;transition:background 0.2s ease,border-color 0.2s ease;}',
    '.pdxfc-next:hover,.pdxfc-next:focus-visible{background:rgba(255,255,255,0.1);border-color:rgba(245,200,66,0.6);}',
    '.pdxfc-skip{min-height:44px;padding:0 0.6rem;border:0;background:none;font:600 0.85rem/1 \'Barlow Condensed\',\'Barlow\',sans-serif;letter-spacing:0.1em;text-transform:uppercase;color:#7596c0;text-decoration:underline;text-underline-offset:3px;cursor:pointer;}',
    '.pdxfc-skip:hover,.pdxfc-skip:focus-visible{color:#fff;}',
    '.pdxfc-door:focus-visible,.pdxfc-next:focus-visible,.pdxfc-skip:focus-visible,.pdxfc-x:focus-visible{outline:2px solid #fad96a;outline-offset:3px;}',
    '.pdxfc-line{margin:0 0 0.6rem;font:400 1rem/1.55 \'Barlow\',system-ui,sans-serif;color:#cbd5e1;}',
    '.pdxfc-sub{margin:0 0 1rem;font:400 0.9rem/1.5 \'Barlow\',system-ui,sans-serif;color:#9fb4d4;}',
    // The District Voice step keeps its forest-and-gold text and controls.
    '.pdxfc-card--voice .pdxfc-title{color:#fff7dc;}',
    '.pdxfc-card--voice .pdxfc-line{color:#d8e8dc;}',
    '.pdxfc-card--voice .pdxfc-sub,.pdxfc-card--voice .pdxfc-skip,.pdxfc-card--voice .pdxfc-x{color:#9fb5a8;}',
    '.pdxfc-card--voice .pdxfc-next{border:1.5px solid rgba(245,200,66,0.55);border-radius:999px;color:#fff7dc;background:transparent;}',
    '.pdxfc-card--voice .pdxfc-door{border-radius:999px;}',
    '.pdxfc-card--voice .pdxfc-x{border:0;background:none;}',
    // Steps 2 and 3 sit at the foot of the screen with no veil, so the band
    // and the rooms they point at stay in view and the page stays usable.
    '#' + ROOT_ID + '.pdxfc--dock{align-items:flex-end;background:transparent;pointer-events:none;}',
    '#' + ROOT_ID + '.pdxfc--dock .pdxfc-card{pointer-events:auto;max-width:28rem;}',
    '#' + NEXT_ID + '{position:fixed;left:0.75rem;bottom:0.75rem;z-index:45;min-height:44px;padding:0 1rem;border:1px solid rgba(255,255,255,0.12);border-radius:0.75rem;background:#0d1526;box-shadow:0 8px 24px rgba(0,0,0,0.4);font:700 0.82rem/1 \'Barlow Condensed\',\'Barlow\',sans-serif;letter-spacing:0.12em;text-transform:uppercase;color:#fad96a;cursor:pointer;}',
    '#' + NEXT_ID + '[hidden]{display:none;}',
    // It floats over the page, so it steps aside over the take-action block and the
    // footer (see watchAway) and the page keeps room for it at the very end.
    '#' + NEXT_ID + '{transition:opacity .15s ease,visibility .15s;}',
    '#' + NEXT_ID + '.pdxfc-ask--away{opacity:0;visibility:hidden;pointer-events:none;}',
    'body.pdxfc-has-ask{padding-bottom:calc(44px + 1.5rem + env(safe-area-inset-bottom,0px));}',
    '@media (prefers-reduced-motion:reduce){#' + NEXT_ID + '{transition:none;}}',
    '#' + NEXT_ID + ':hover,#' + NEXT_ID + ':focus-visible{border-color:rgba(245,200,66,0.7);}',
    '#' + NEXT_ID + ':focus-visible{outline:2px solid #fad96a;outline-offset:3px;}',
    '@media (max-width:480px){#' + ROOT_ID + '{align-items:flex-end;padding:0.5rem;}}',
    // THE GATEWAY. Navy cards on the navy panel, two by two after the profile
    // row; District Voice alone keeps the forest ground. Soft motion only:
    // the sections rise in one after another, the profile row glows twice,
    // and a jump lifts a pixel under the pointer. All of it stops under
    // prefers-reduced-motion.
    '.pdxfc-gate{max-width:42rem;padding:1.3rem 1.3rem 1.1rem;}',
    '.pdxfc-gate .pdxfc-title{margin:0 2.5rem 0.9rem 0;}',
    '.pdxfc-top{margin-bottom:0.7rem;}',
    // THE WELCOME. A short greeting and one line on what the site does, between
    // the wordmark and "Pick a direction to start".
    '.pdxfc-welcome{margin:0.1rem 2.5rem 0.3rem 0;font:400 clamp(1.9rem,6vw,2.5rem)/1.05 \'Bebas Neue\',\'Barlow Condensed\',sans-serif;letter-spacing:0.05em;color:#fad96a;}',
    '.pdxfc-intro{margin:0 0 0.75rem;font:400 0.95rem/1.5 \'Barlow\',system-ui,sans-serif;color:#cbd5e1;}',
    '.pdxfc-gate .pdxfc-title{font-size:clamp(1.35rem,4vw,1.7rem);}',
    '@media (max-width:479px){.pdxfc-welcome{font-size:1.75rem;}.pdxfc-intro{margin-bottom:0.55rem;font-size:0.88rem;line-height:1.4;}.pdxfc-gate .pdxfc-title{font-size:1.3rem;}}',
    '.pdxfc-zone{animation:pdxfc-rise 0.25s ease-out both;position:relative;margin:0;padding:0.85rem 0.9rem 0.9rem;border:1px solid rgba(255,255,255,0.1);border-radius:0.85rem;background:rgba(10,15,30,0.7);transition:border-color 0.2s ease,background 0.2s ease;animation:pdxfc-rise 0.42s ease-out both;}',
    '.pdxfc-zone:hover,.pdxfc-zone:focus-within{border-color:rgba(245,200,66,0.45);}',
    '.pdxfc-join{border-color:rgba(239,68,68,0.4);box-shadow:inset 3px 0 0 #ef4444;}',
    '.pdxfc-join:hover,.pdxfc-join:focus-within{border-color:rgba(239,68,68,0.6);}',
    '.pdxfc-join-b{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,15rem);gap:0.9rem;align-items:center;}',
    '.pdxfc-jump--lead{min-height:46px !important;padding:0.6rem 1.2rem !important;font-size:0.9rem !important;}',
    '.pdxfc-me{display:flex;align-items:center;gap:0.8rem;padding:0.85rem 0.95rem;border:1.5px dashed rgba(239,68,68,0.55);border-radius:0.85rem;background:linear-gradient(135deg,rgba(239,68,68,0.08),#0d1526 70%);}',
    '.pdxfc-me-av{flex:none;width:3.4rem;height:3.4rem;}',
    '.pdxfc-me-tx{display:flex;flex-direction:column;gap:0.15rem;min-width:0;}',
    '.pdxfc-me-k{font:700 0.68rem/1.2 \'Barlow Condensed\',\'Barlow\',sans-serif;letter-spacing:0.14em;text-transform:uppercase;color:#fecaca;}',
    '.pdxfc-me-n{font:700 1.05rem/1.2 \'Barlow\',system-ui,sans-serif;color:#fecaca;}',
    '.pdxfc-me-o{font:400 0.82rem/1.4 \'Barlow\',system-ui,sans-serif;color:#9fb4d4;}',
    '.pdxfc-zones{margin-bottom:0.9rem;}',
    // All four cards share one grid cell, so the area is always as tall as the
    // tallest card and switching tiles never moves the top or the buttons.
    '.pdxfc-zones{display:grid;}',
    '.pdxfc-zones > .pdxfc-zone{grid-area:1/1;}',
    '.pdxfc-zones > .pdxfc-zone[hidden]{display:block !important;visibility:hidden;pointer-events:none;animation:none;}',
    // The homepage's own stylesheet pads every <section> 3.5rem top and bottom and
    // sets every button position:relative, so the cards and the close button name
    // their own padding and position here (more specific than those site rules).
    '#' + ROOT_ID + ' .pdxfc-zone{padding:0.85rem 0.9rem 0.9rem !important;}',
    '#' + ROOT_ID + ' .pdxfc-x{position:absolute;top:0.75rem;right:0.75rem;}',
    '.pdxfc-zone[hidden]{display:none !important;}',
    '.pdxfc-zd{margin:-0.25rem 0 0.7rem;font:400 0.88rem/1.45 \'Barlow\',system-ui,sans-serif;color:#9fb4d4;}',
    '.pdxfc-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0.5rem;margin-bottom:0.65rem;}',
    '.pdxfc-tile{display:flex;align-items:center;gap:0.5rem;min-height:3.3rem;padding:0.45rem 0.55rem;text-align:left;cursor:pointer;color:#e7eefb;border:1px solid rgba(255,255,255,0.12);border-radius:0.75rem;background:rgba(10,15,30,0.7);transition:border-color 0.2s ease,background 0.2s ease,box-shadow 0.2s ease;}',
    '.pdxfc-tile .pdxfc-ico{width:1.75rem;height:1.75rem;font-size:0.95rem;}',
    '.pdxfc-tt{min-width:0;font:700 0.8rem/1.15 \'Barlow Condensed\',\'Barlow\',sans-serif;letter-spacing:0.08em;text-transform:uppercase;color:#fad96a;}',
    '.pdxfc-tile:hover{border-color:rgba(245,200,66,0.55);}',
    '.pdxfc-tile:focus-visible{outline:2px solid #fad96a;outline-offset:2px;}',
    '.pdxfc-tile--on,.pdxfc-tile[aria-pressed="true"]{border-color:#f5c842;box-shadow:0 0 0 1px #f5c842,0 4px 14px rgba(245,200,66,0.2);}',
    '.pdxfc-tile[data-pdxfc-tile="join"]{border-color:rgba(239,68,68,0.28);box-shadow:inset 3px 0 0 #ef4444;background:linear-gradient(90deg,rgba(185,28,28,0.14),rgba(10,15,30,0.7) 60%);}',
    '.pdxfc-tile[data-pdxfc-tile="join"] .pdxfc-ico{border-radius:0.35rem;border-color:rgba(239,68,68,0.55);background:rgba(239,68,68,0.12);}',
    '.pdxfc-tile[data-pdxfc-tile="join"] .pdxfc-tt{color:#fecaca;}',
    '.pdxfc-tile[data-pdxfc-tile="ballot"]{border-color:rgba(125,211,252,0.28);box-shadow:inset 3px 0 0 #7dd3fc;background:linear-gradient(180deg,rgba(56,120,190,0.16),rgba(10,15,30,0.72) 70%);}',
    '.pdxfc-tile[data-pdxfc-tile="ballot"] .pdxfc-ico{border-radius:0.6rem;border-color:rgba(125,211,252,0.55);background:rgba(125,211,252,0.12);}',
    '.pdxfc-tile[data-pdxfc-tile="ballot"] .pdxfc-tt{color:#bfe6fb;}',
    '.pdxfc-tile[data-pdxfc-tile="record"]{border-color:rgba(245,200,66,0.28);box-shadow:inset 3px 0 0 #f5c842;background:linear-gradient(180deg,rgba(245,200,66,0.08),rgba(10,15,30,0.72) 70%);}',
    '.pdxfc-tile[data-pdxfc-tile="record"] .pdxfc-ico{border-radius:999px;border-color:rgba(245,200,66,0.55);background:rgba(245,200,66,0.12);}',
    '.pdxfc-tile[data-pdxfc-tile="voice"]{border:1.5px solid rgba(245,200,66,0.55);background:' + FOREST + ';}',
    '.pdxfc-tile[data-pdxfc-tile="voice"] .pdxfc-ico{border-radius:999px;border:1.5px solid rgba(245,200,66,0.55);background:rgba(10,15,30,0.35);}',
    '.pdxfc-tile[data-pdxfc-tile="voice"] .pdxfc-tt{color:#fff7dc;}',
    '.pdxfc-tile[data-pdxfc-tile="ballot"][aria-pressed="true"]{border-color:#7dd3fc;box-shadow:inset 3px 0 0 #7dd3fc,0 0 0 1px #7dd3fc,0 4px 14px rgba(125,211,252,0.2);}',
    '.pdxfc-tile[data-pdxfc-tile="record"][aria-pressed="true"]{border-color:#f5c842;box-shadow:inset 3px 0 0 #f5c842,0 0 0 1px #f5c842,0 4px 14px rgba(245,200,66,0.2);}',
    '.pdxfc-tile[data-pdxfc-tile="join"][aria-pressed="true"]{border-color:#ef4444;box-shadow:inset 3px 0 0 #ef4444,0 0 0 1px #ef4444,0 4px 14px rgba(239,68,68,0.2);}',
    '.pdxfc-tile[data-pdxfc-tile="voice"][aria-pressed="true"]{border-color:#f5c842;box-shadow:0 0 0 1px #f5c842,0 4px 14px rgba(245,200,66,0.2);}',
    '.pdxfc-tile[aria-pressed="false"]{opacity:0.82;}',
    '.pdxfc-tile[aria-pressed="false"]:hover{opacity:1;}',
    '.pdxfc-zh{display:flex;align-items:center;gap:0.55rem;margin-bottom:0.4rem;}',
    // The Join the people person-plus glyph, sized to sit inside its red icon badge on tiles and the card header.
    '.pdxfc-join-svg{display:block;width:1.15rem;height:1.15rem;color:#fecaca;}',
    '.pdxfc-tile .pdxfc-join-svg{width:1.05rem;height:1.05rem;}',
    '.pdxfc-ico{flex:none;display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;border-radius:0.6rem;border:1px solid rgba(245,200,66,0.35);background:rgba(245,200,66,0.1);font-size:1rem;line-height:1;}',
    '.pdxfc-zt{margin:0;font:700 0.95rem/1.15 \'Barlow Condensed\',\'Barlow\',sans-serif;letter-spacing:0.12em;text-transform:uppercase;color:#fad96a;}',
    '.pdxfc-zl{margin:0 0 0.65rem;font:400 0.9rem/1.5 \'Barlow\',system-ui,sans-serif;color:#9fb4d4;}',
    '.pdxfc-map{display:block;width:100%;height:4.25rem;margin:0 0 0.55rem;border:1px solid rgba(255,255,255,0.08);border-radius:0.6rem;}',
    '.pdxfc-who{margin:0 0 0.35rem;font:600 0.9rem/1.4 \'Barlow\',system-ui,sans-serif;color:#e2e8f0;}',
    '.pdxfc-jumps{display:flex;flex-wrap:wrap;gap:0.4rem;}',
    '.pdxfc-zones .pdxfc-door,.pdxfc-jump{min-height:40px;padding:0.45rem 0.8rem;font-size:0.8rem;}',
    '.pdxfc-jump{display:inline-flex;align-items:center;border:1px solid rgba(255,255,255,0.14);border-radius:0.7rem;font-family:\'Barlow Condensed\',\'Barlow\',sans-serif;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;line-height:1;color:#fff;text-decoration:none;background:rgba(255,255,255,0.05);cursor:pointer;transition:border-color 0.2s ease,background 0.2s ease,transform 0.2s ease;}',
    '.pdxfc-jump::after,.pdxfc-zones .pdxfc-door::after{content:"\\203A";margin-left:0.4rem;font-size:1.15em;opacity:0.75;}',
    '.pdxfc-jump--red{color:#fff;border-color:rgba(239,68,68,0.9);background:#ef4444;box-shadow:0 6px 18px rgba(239,68,68,0.18);}',
    '.pdxfc-jump:hover,.pdxfc-jump:focus-visible,.pdxfc-zones .pdxfc-door:hover,.pdxfc-zones .pdxfc-door:focus-visible{border-color:rgba(245,200,66,0.9);transform:translateY(-1px);}',
    '.pdxfc-jump:hover:not(.pdxfc-jump--red),.pdxfc-jump:focus-visible:not(.pdxfc-jump--red){background:rgba(255,255,255,0.1);}',
    '.pdxfc-jump:focus-visible{outline:2px solid #fad96a;outline-offset:3px;}',
    // DISTRICT VOICE, unchanged: forest ground, gold border and gold-ringed
    // icon, cream title and gold-outlined pill jumps.
    '.pdxfc-zone[data-pdxfc-zone="voice"]{border:1.5px solid rgba(245,200,66,0.55);background:' + FOREST + ';box-shadow:0 0 0 1px rgba(245,200,66,0.08),0 0 18px rgba(245,200,66,0.1);}',
    '.pdxfc-zone[data-pdxfc-zone="voice"]:hover,.pdxfc-zone[data-pdxfc-zone="voice"]:focus-within{border-color:rgba(245,200,66,0.85);}',
    '.pdxfc-zone[data-pdxfc-zone="voice"] .pdxfc-ico{border-radius:999px;border:1.5px solid rgba(245,200,66,0.55);background:rgba(10,15,30,0.35);}',
    '.pdxfc-zone[data-pdxfc-zone="voice"] .pdxfc-zt{font:800 1.08rem/1.15 \'Barlow Condensed\',\'Barlow\',sans-serif;letter-spacing:0.02em;text-transform:none;color:#fff7dc;}',
    '.pdxfc-zone[data-pdxfc-zone="voice"] .pdxfc-zl{font-size:0.92rem;line-height:1.45;color:#d8e8dc;}',
    '.pdxfc-zone[data-pdxfc-zone="voice"] .pdxfc-zd{color:#9fb5a8;}',
    '.pdxfc-zone[data-pdxfc-zone="voice"] .pdxfc-jump{border:1.5px solid rgba(245,200,66,0.5);border-radius:999px;font-family:\'Barlow\',system-ui,sans-serif;font-size:0.92rem;letter-spacing:0;text-transform:none;color:#fff7dc;background:rgba(10,15,30,0.25);}',
    '.pdxfc-zone[data-pdxfc-zone="voice"] .pdxfc-jump:hover,.pdxfc-zone[data-pdxfc-zone="voice"] .pdxfc-jump:focus-visible{border-color:rgba(245,200,66,0.95);background:rgba(245,200,66,0.12);}',
    '.pdxfc-zone[data-pdxfc-zone="voice"] .pdxfc-jump:focus-visible{outline-color:#fff7dc;}',
    '.pdxfc-gate .pdxfc-acts{justify-content:flex-end;padding-top:0.85rem;border-top:1px solid rgba(255,255,255,0.08);}',
    '.pdxfc-gate .pdxfc-never{margin-right:auto;order:-1;padding-left:0;color:#9fb4d4;}',
    // THE LOGO. The site's full wordmark heads the welcome, the title under it.
    '.pdxfc-logo{display:block;width:auto;height:clamp(3.6rem,11vw,4.6rem);margin:-0.2rem 0 0.35rem;}',
    // EACH SECTION ITS OWN ACCENT, all on the site's navy: a colored left
    // rule, a matching icon tile and a faint tint of the same color.
    //   join    the wordmark's red, matching the top bar's JOIN THE PEOPLE (square tile)
    //   ballot  steel blue, the color of the map (rounded tile)
    //   record  gold (round tile)
    '.pdxfc-zone[data-pdxfc-zone="join"]{background:linear-gradient(90deg,rgba(185,28,28,0.12),rgba(10,15,30,0.7) 45%);}',
    '.pdxfc-zone[data-pdxfc-zone="join"] .pdxfc-ico{border-radius:0.35rem;border-color:rgba(239,68,68,0.55);background:rgba(239,68,68,0.12);}',
    '.pdxfc-zone[data-pdxfc-zone="join"] .pdxfc-zt{color:#fecaca;}',
    '.pdxfc-zone[data-pdxfc-zone="ballot"]{border-color:rgba(125,211,252,0.28);box-shadow:inset 3px 0 0 #7dd3fc;background:linear-gradient(180deg,rgba(56,120,190,0.14),rgba(10,15,30,0.72) 60%);}',
    '.pdxfc-zone[data-pdxfc-zone="ballot"]:hover,.pdxfc-zone[data-pdxfc-zone="ballot"]:focus-within{border-color:rgba(125,211,252,0.6);}',
    '.pdxfc-zone[data-pdxfc-zone="ballot"] .pdxfc-ico{border-radius:0.6rem;border-color:rgba(125,211,252,0.55);background:rgba(125,211,252,0.12);}',
    '.pdxfc-zone[data-pdxfc-zone="ballot"] .pdxfc-zt{color:#bfe6fb;}',
    '.pdxfc-zone[data-pdxfc-zone="record"]{border-color:rgba(245,200,66,0.28);box-shadow:inset 3px 0 0 #f5c842;background:linear-gradient(180deg,rgba(245,200,66,0.07),rgba(10,15,30,0.72) 60%);}',
    '.pdxfc-zone[data-pdxfc-zone="record"]:hover,.pdxfc-zone[data-pdxfc-zone="record"]:focus-within{border-color:rgba(245,200,66,0.6);}',
    '.pdxfc-zone[data-pdxfc-zone="record"] .pdxfc-ico{border-radius:999px;border-color:rgba(245,200,66,0.55);background:rgba(245,200,66,0.12);}',
    // The record's faint all-seeing eye sits behind the text, and its
    // magnifying glass drifts in a slow searching loop.
    '.pdxfc-zone[data-pdxfc-zone="record"]{overflow:hidden;isolation:isolate;}',
    '.pdxfc-zone[data-pdxfc-zone="record"] > :not(.pdxfc-eye){position:relative;z-index:1;}',
    '.pdxfc-eye{position:absolute;z-index:0;right:-1.2rem;top:50%;width:12rem;height:auto;opacity:0.11;transform:translateY(-50%);pointer-events:none;}',
    '.pdxfc-zone[data-pdxfc-zone="record"] .pdxfc-ico{animation:pdxfc-search 4.8s ease-in-out infinite;}',
    '@keyframes pdxfc-search{0%,100%{transform:translate(0,0) rotate(0deg);}25%{transform:translate(2px,-2px) rotate(-8deg);}50%{transform:translate(0,2px) rotate(4deg);}75%{transform:translate(-2px,-1px) rotate(-4deg);}}',
    '@keyframes pdxfc-rise{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:none;}}',
    '@media (max-width:560px){.pdxfc-join-b{grid-template-columns:1fr;gap:0.7rem;}}',
    // Phones: tiles go 2x2 and the header and cards tighten so the welcome fits one screen.
    '@media (max-width:479px){.pdxfc-tiles{grid-template-columns:repeat(2,minmax(0,1fr));}.pdxfc-gate{padding:1rem 1rem 0.9rem;}.pdxfc-gate .pdxfc-logo{height:2.7rem;margin:0 0 0.2rem;}.pdxfc-gate .pdxfc-title{font-size:1.55rem;margin-bottom:0.6rem;}.pdxfc-gate .pdxfc-x{top:0.55rem;right:0.55rem;}#' + ROOT_ID + ' .pdxfc-gate .pdxfc-zone{padding:0.65rem 0.8rem 0.7rem !important;}.pdxfc-gate .pdxfc-me{padding:0.55rem 0.7rem;}.pdxfc-gate .pdxfc-me-av{width:2.6rem;height:2.6rem;}.pdxfc-gate .pdxfc-acts{padding-top:0.5rem;}}',
    '@media (max-height:760px) and (max-width:479px){.pdxfc-gate .pdxfc-map{height:3.2rem;}.pdxfc-gate .pdxfc-zl,.pdxfc-gate .pdxfc-zd{font-size:0.85rem;line-height:1.4;}}',
    '@media (prefers-reduced-motion:reduce){.pdxfc-door,.pdxfc-jump,.pdxfc-zone,.pdxfc-ico{transition:none;animation:none !important;}.pdxfc-jump:hover,.pdxfc-jump:focus-visible,.pdxfc-zones .pdxfc-door:hover,.pdxfc-zones .pdxfc-door:focus-visible{transform:none;}}',
    '@media print{#' + ROOT_ID + ',#' + NEXT_ID + '{display:none;}}'
  ].join('\n');

  // ── Open / close ──────────────────────────────────────────────────────────
  var root = null;
  var timer = 0;
  var returnFocus = null;
  var current = '';                    // the step on screen: 'loc' | 'see' | 'rooms' | 'end'
  var nextBtn = null;

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);
  }

  function remove() {
    if (timer) { clearTimeout(timer); timer = 0; }
    document.removeEventListener('keydown', onKey);
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null;
    current = '';
    if (nextBtn) nextBtn.hidden = false;
  }

  // Every close writes the welcome's own flag, as it always has. What it does
  // to the path depends on how: a door forward records the next step, and
  // every other way out ends the path for this visit.
  function close(via) {
    setSeen(via);
    if (via === 'finder') writePath({ step: 'see', at: Date.now() });
    else if (via === 'rooms') writePath({ step: 'rooms', at: Date.now() });
    else if (via === 'stance') writePath({ step: 'stance', at: Date.now() });
    else if (via === 'ballot') writePath({ step: 'ballot', at: Date.now() });
    else if (via === 'align') writePath({ step: 'align', at: Date.now() });
    else writePath({ off: 1, via: via, at: Date.now() });
    remove();
    try { if (returnFocus && fn(returnFocus.focus)) returnFocus.focus(); } catch (e) {}
    returnFocus = null;
    try { document.dispatchEvent(new CustomEvent('pdx:coach-dismissed', { detail: { via: via } })); } catch (e) {}
  }

  // THE FINDER DOOR. A real anchor to /find?next=/ in the markup, so it works
  // with scripting off and middle-clicks, and so a confirmed pin brings the
  // reader back to the homepage's band, where the path is on step 2. Taking it
  // counts as finishing the welcome. On /find itself the map opens in place.
  function openFinder(e) {
    var modified = e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0);
    close('finder');
    if (modified) return;
    try {
      if (window.__PDX_FIND_DOC && fn(window.openDistrictMapModal)) {
        if (e) e.preventDefault();
        window.openDistrictMapModal();
      }
    } catch (err) {}
  }

  // Show one big card, press its tile, hide the other three. Nothing else changes.
  function pickTile(k) {
    if (!root || !fn(root.querySelectorAll) || !ZONES[k]) return;
    var ts = root.querySelectorAll('[data-pdxfc-tile]');
    for (var i = 0; i < ts.length; i++) {
      var on = ts[i].getAttribute('data-pdxfc-tile') === k;
      ts[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      if (ts[i].classList) { if (on) ts[i].classList.add('pdxfc-tile--on'); else ts[i].classList.remove('pdxfc-tile--on'); }
    }
    var zs = root.querySelectorAll('[data-pdxfc-zone]');
    for (var j = 0; j < zs.length; j++) zs[j].hidden = zs[j].getAttribute('data-pdxfc-zone') !== k;
  }

  function onClick(e) {
    var t = e.target;
    if (t === root) { close('skip'); return; }           // the backdrop
    // A small tile picks which big card shows. It closes nothing and writes nothing.
    var tile = t && t.closest ? t.closest('[data-pdxfc-tile]') : null;
    if (tile) { pickTile(tile.getAttribute('data-pdxfc-tile')); return; }
    var act = t && t.closest ? t.closest('[data-pdxfc-act]') : null;
    if (act && act.getAttribute('data-pdxfc-act') === 'skipballot') {
      // Skip the workshop, not the path: the alignment step, in the same card.
      writePath({ step: 'ballot', skipped: 1, at: Date.now() });
      remove();
      open('align');
      return;
    }
    if (act) {
      var a = act.getAttribute('data-pdxfc-act');
      close(a === 'finish' ? 'done' : a === 'never' ? 'never' : 'skip');
      return;
    }
    // The gateway's other jumps (profile, ballot, bills, stances, community):
    // real links, followed as they are; taking one ends the welcome like Got it.
    var jmp = t && t.closest ? t.closest('[data-pdxfc-jump]') : null;
    if (jmp) { close('jump:' + jmp.getAttribute('data-pdxfc-jump')); return; }
    var door = t && t.closest ? t.closest('[data-pdxfc-door]') : null;
    if (door) { openFinder(e); return; }
    var card = t && t.closest ? t.closest('[data-pdxfc-card]') : null;
    if (card) { openCard(card.getAttribute('data-pdxfc-card'), e); return; }
    // Steps 2 and 3: real anchors; the click records the step they lead to.
    var go = t && t.closest ? t.closest('[data-pdxfc-go]') : null;
    if (!go) return;
    var to = go.getAttribute('data-pdxfc-go');
    if (to === 'align' && document.getElementById(ALIGN_ID)) {
      // The alignment tool is on this page: open it in place, then the last card.
      var modified = e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0);
      if (modified) { close('align'); return; }
      if (e && fn(e.preventDefault)) e.preventDefault();
      writePath({ step: 'align', at: Date.now() });
      remove();
      open('end');
      return;
    }
    close(to === 'stance' ? 'stance' : to === 'ballot' ? 'ballot' : to === 'align' ? 'align' : 'rooms');
  }

  // THE IN-PLACE JUMPS. "Politicians" (search) and "Open District Voice"
  // (voice) end the welcome the way "Got it" does (no path step is recorded),
  // then take the reader to the place they name — in place when it is on this
  // page, otherwise by following their own link. 'loc' is the finder door.
  function scrollTo(n) {
    try {
      if (!n || !fn(n.scrollIntoView)) return;
      var still = fn(window.matchMedia) && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      n.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    } catch (e) {}
  }
  function openCard(which, e) {
    if (which === 'loc') { openFinder(e); return; }
    var modified = e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button > 0);
    var pg = page();
    if (which === 'search') {
      close('search');
      if (modified || pg !== 'home') return;      // off the homepage: follow /#say-vs-do
      if (e && fn(e.preventDefault)) e.preventDefault();
      // After close(), which hands focus back to where it was.
      try {
        if (fn(window.pdxOpenEye)) window.pdxOpenEye();
        else { var i = document.getElementById(EYE_ID); if (i && fn(i.focus)) i.focus(); }
      } catch (err) {}
      return;
    }
    if (which === 'voice') {
      close('voice');
      if (modified) return;
      var here = null;
      try {
        if (pg === 'home') {
          var d = document.getElementById(HOME_VOICE_DOOR);
          here = d && fn(d.closest) ? (d.closest('.pdxhv-card') || d) : d;
        } else if (pg === 'voice') {
          here = document.getElementById(VOICE_ROOM);
        }
      } catch (err) { here = null; }
      if (!here) return;                          // follow the link to /voice
      if (e && fn(e.preventDefault)) e.preventDefault();
      scrollTo(here);
    }
  }

  function onKey(e) {
    if (root && (e.key === 'Escape' || e.key === 'Esc')) close('skip');
  }

  // Step 2 points at the band: bring it into view under the docked card.
  // PHASE 2: on the homepage the band and the alignment panel are closed tools
  // inside #pdx-door-work; pdxShowTool() (index.html) opens the one named.
  function openTool(id) {
    try { if (fn(window.pdxShowTool)) window.pdxShowTool(id); } catch (e) {}
  }
  function toBand() {
    try {
      openTool(HOME_BAND);
      var band = document.getElementById(HOME_BAND);
      if (!band || !fn(band.scrollIntoView)) return;
      var still = fn(window.matchMedia) && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      band.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    } catch (e) {}
  }

  // The last step's surface: the Alignment hub (/align), in view.
  function toAlign() {
    try {
      var panel = document.getElementById(ALIGN_ID);
      if (!panel || !fn(panel.scrollIntoView)) return;
      var still = fn(window.matchMedia) && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      panel.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    } catch (e) {}
  }

  // `step` is '' for the first-visit welcome (gated as it always was), or a
  // path step, which the caller has already decided belongs on this page.
  function open(step) {
    step = step || '';
    if (root) return false;
    // Step 2 belongs to /reps. Asked for anywhere else, it is a trip there,
    // and the path's step goes with the reader.
    if (step === 'see' && page() !== 'reps') {
      writePath({ step: 'see', at: Date.now(), asked: 1 });
      try { window.location.assign(REPS); return true; } catch (e) { return false; }
    }
    if (!step && !shouldShow()) return false;
    var body = document.body;
    if (!body) return false;
    ensureStyle();
    root = document.createElement('div');
    root.id = ROOT_ID;
    var dock = step === 'see' || step === 'rooms' || step === 'ballot' || step === 'align' || step === 'end';
    root.className = dock ? 'pdxfc pdxfc--dock' : 'pdxfc';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-labelledby', TITLE_ID);
    root.innerHTML = dock ? stepHtml(step) : html();
    current = step || 'loc';
    if (!step) {
      countShow();
      try { window.sessionStorage.removeItem(LAPSE_WELCOME_KEY); } catch (e) {}
    }
    root.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    try { returnFocus = document.activeElement || null; } catch (e) { returnFocus = null; }
    body.appendChild(root);
    if (nextBtn) nextBtn.hidden = true;
    if (step === 'see') toBand();
    // The path is complete once the last card is up; a reload does not replay it.
    if (step === 'end') { writePath({ off: 1, via: 'complete', at: Date.now() }); toAlign(); }
    try {
      var h = document.getElementById(TITLE_ID);
      if (h && fn(h.focus)) h.focus({ preventScroll: true });
    } catch (e) {}
    return true;
  }

  // The timer. Re-checks the gate when it fires. Behind another visible dialog
  // it looks again every RETRY_MS, and after MAX_WAIT_MS it shows anyway, so a
  // first-time reader always gets it — a stuck or misread dialog can delay the
  // popup, never cancel it. `step` is '' for the welcome, or the running
  // path's step, which is resolved again when the timer fires.
  function schedule(delay, waited, step) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(function () {
      timer = 0;
      var want = '';
      if (step) {
        want = pathOff() ? '' : resolve(false);
        if (!want) { log('skipped: the guided path has nothing to show on this page.'); return; }
      } else {
        var why = whyNot();
        if (why) { log('skipped: ' + why + '.'); return; }
      }
      // Nobody knows yet whether this reader is signed in: look again shortly
      // rather than show a new-reader welcome to a member. Bounded, like the rest.
      if (!want && authPending() && waited < AUTH_WAIT_MAX_MS) {
        log('waiting: the account has not answered yet; looking again in ' + (RETRY_MS / 1000) + 's.');
        schedule(RETRY_MS, waited + RETRY_MS, step);
        return;
      }
      var blocker = busy();
      if (blocker && (waited < MAX_WAIT_MS || blocker === 'the homepage search' || blocker === 'the Compass card')) {
        log('waiting: ' + blocker + ' is open; looking again in ' + (RETRY_MS / 1000) + 's.');
        schedule(RETRY_MS, waited + RETRY_MS, step);
        return;
      }
      if (blocker) log('showing anyway: ' + blocker + ' has been open for ' + (MAX_WAIT_MS / 1000) + 's.');
      if (open(want)) log(want ? 'showing path step: ' + want + '.' : 'showing (' + visitKind() + ' visit).');
      else log('could not open: ' + (whyNot() || (root ? 'already open' : 'no <body>')) + '.');
    }, delay);
  }

  // ── "Show me the next step" ───────────────────────────────────────────────
  // The reader asking is the one thing that overrides every gate: the welcome
  // flag, a path ended earlier this visit, and another dialog. It shows the
  // step for where they are now — step 1 with no location, step 2 on the
  // homepage, step 3 on /voice.
  function showNext() {
    var step = resolve(true);
    if (!step) return false;
    // Step 1 with no location is the welcome's job for a new reader. A reader
    // who has joined only needs the finder, so take them straight there.
    if (step === 'loc' && joined()) {
      log('asked: signed in, so step 1 goes straight to the location finder.');
      try { window.location.assign(finderHref()); return true; } catch (e) { return false; }
    }
    if (root) remove();
    writePath({ step: step === 'see' ? 'see' : step === 'loc' ? 'loc' : 'rooms', at: Date.now(), asked: 1 });
    log('asked: showing path step ' + step + '.');
    return open(step === 'loc' ? 'loc' : step);
  }

  // The control floats at the bottom-left, over whatever is scrolled under it. Over
  // the take-action block and the footer that is the thing the reader came to tap,
  // so it hides while either one reaches the band it sits in, and comes back above
  // them. The 56px is its own height plus its gap from the edge.
  function watchAway(btn) {
    var els = [document.getElementById('pdx-take-action'), (document.getElementsByTagName && document.getElementsByTagName('footer')[0])]
      .filter(function (e) { return !!e; });
    if (!els.length || typeof window.IntersectionObserver !== 'function') return;
    var hit = [];
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { hit[els.indexOf(en.target)] = en.isIntersecting; });
      btn.classList.toggle('pdxfc-ask--away', hit.some(Boolean));
    }, { rootMargin: '0px 0px -56px 0px' });
    els.forEach(function (e) { io.observe(e); });
  }

  function mountNext() {
    var pg = page();
    if (pg !== 'home' && pg !== 'voice' && pg !== 'reps') return;
    if (nextBtn || document.getElementById(NEXT_ID) || !document.body) return;
    ensureStyle();
    nextBtn = document.createElement('button');
    nextBtn.id = NEXT_ID;
    nextBtn.setAttribute('type', 'button');
    nextBtn.className = 'pdxfc-ask';
    nextBtn.textContent = 'Show me the next step';
    nextBtn.addEventListener('click', function () { showNext(); });
    if (root) nextBtn.hidden = true;
    document.body.appendChild(nextBtn);
    if (document.body.classList) document.body.classList.add('pdxfc-has-ask');
    watchAway(nextBtn);
  }

  // THE CLOCK STARTS WHEN THE DOCUMENT IS PARSED, not at window 'load'. This
  // script is deferred and listed after voter-hub-location.js on all three
  // documents, so by the time it runs that module has already answered
  // _hasUserLocation. Waiting for 'load' as well made the popup hostage to the
  // slowest image or third-party script on the page — on a slow connection,
  // or with one request that never settled, the nine seconds never started.
  //
  // A running path goes first: it continues on the page its step belongs to,
  // soon after arrival. Otherwise it is the first-visit welcome, as before.
  function boot() {
    visitKind();
    mountNext();
    if (!pathOff() && pathStep()) {
      var st = resolve(false);
      if (st) {
        log('guided path: showing step ' + st + ' in ' + (CONTINUE_MS / 1000) + 's.');
        schedule(CONTINUE_MS, 0, st);
        return;
      }
    }
    if (pathOff()) { log('skipped: the guided path was ended this visit.'); return; }
    var why = whyNot();
    if (why) { log('skipped: ' + why + '.'); return; }
    log('welcome: showing in ' + (DELAY_MS / 1000) + 's (' + visitKind() + ' visit).');
    schedule(DELAY_MS, 0, '');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // "Don't show this again" in another tab: close here too, without writing
  // again. A plain show or close elsewhere only moves the count.
  window.addEventListener('storage', function (e) {
    if (!e || e.key !== KEY || !e.newValue) return;
    var nv = null;
    try { nv = JSON.parse(e.newValue); } catch (err) { nv = null; }
    if (!nv || !nv.never) return;
    if (current && current !== 'loc') return;   // a path step was asked for here; leave it
    remove();
  });

  window.PDXCoach = {
    BUILD: BUILD,
    KEY: KEY,
    WELCOME_LAPSE_DAYS: WELCOME_LAPSE_DAYS,
    visitKind: visitKind,
    SESSION_KEY: SESSION_KEY,
    DELAY_MS: DELAY_MS,
    ZONES: ZONES,
    ZONE_ORDER: ZONE_ORDER,
    SCOPE_NOTE: SCOPE_NOTE,
    PATH_KEY: PATH_KEY,
    CONTINUE_MS: CONTINUE_MS,
    SEE_LINE: SEE_LINE,
    ROOMS_LINE: ROOMS_LINE,
    BALLOT_LINE: BALLOT_LINE,
    ALIGN_LINE: ALIGN_LINE,
    shouldShow: shouldShow,
    joined: joined,
    showNext: showNext,
    step: function () { return current; },
    pathStep: pathStep,
    seen: seen,
    shows: shows,
    never: never,
    // Test/debug seams.
    _html: html,
    _stepHtml: stepHtml,
    _resolve: resolve,
    _open: open,
    _close: close,
    _root: function () { return root; },
    // Clears the popup's own flag only (never the location) and replays the
    // delay on this page view.
    reset: function () {
      try { window.localStorage.removeItem(KEY); } catch (e) {}
      try { window.sessionStorage.removeItem(PATH_KEY); } catch (e) {}
      try { window.sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
      log('reset: pdx_coach_seen, this visit\u2019s flag and the guided path cleared.');
      boot();
    }
  };
})();
