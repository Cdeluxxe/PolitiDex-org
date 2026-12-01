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

   WHEN IT APPEARS. Only for a first visit: no saved location
   (window._hasUserLocation, voter-hub-location.js's own answer — this file
   never parses the location record) and no coach flag. It waits DELAY_MS after
   the document is parsed so the reader sees the hero first, and it checks both
   conditions again when the timer fires: a reader who set a location in those
   seconds is not asked to set one. If another dialog is visibly open (the
   location picker, a person file), it waits behind it for up to MAX_WAIT_MS
   and then shows anyway. It runs on the homepage, /voice and /find. Every
   decision is logged to the console under [PolitiDex coach], and
   PDXCoach.reset() replays it on the current page.

   IT DOES NOT TRAP. The backdrop is light and the page stays scrollable. There
   is no focus trap and no inert page: focus moves to the popup when it opens
   so a keyboard reader knows it is there, and returns where it was when it
   closes. Escape anywhere on the page closes it, and so do "Not now", ×, and a
   click on the backdrop.

   WHAT IT WRITES. One key, KEY below, set when the popup closes for any
   reason — and after that it never shows again. It is not a location key and
   it is not in any synced collection. It does not open the account sheet,
   write a residency row, or touch a location key or a stance store. Its one
   door is the finder that already exists.

   STYLING. The same deep-forest ground and ballot gold as the homepage's
   District Voice card (.pdxhv-* in index.html), under its own pdxfc- prefix
   because those rules are inline in index.html and absent from /voice and
   /find. No new colors, fonts or dependencies: emoji icons in gold rings (the
   nav menu's own glyph style), a gold accent on the profile corner, and soft
   motion that prefers-reduced-motion turns off.

   THE GUIDED PATH. A reader who wants help is walked from "I don't know where
   to start" to "I can see my seats and open a room", in the same popup:

     1 loc    the welcome above. "Set my location" goes to /find with
              next=/ (PDXReturn.finderHref), so a confirmed pin lands back on
              the homepage's Who Represents Me band and the path is on step 2.
     2 see    homepage only. Scrolls to the band; one sentence says these are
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
              homepage's Personalized Alignment Tool panel (#alignment-panel);
              "I'm done" ends the path.
     end      the homepage, with the alignment panel open. One line and "Done".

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

  var BUILD = 'v618';                  // logged, so DevTools shows which copy is running
  var KEY = 'pdx_coach_seen';          // localStorage: set once, when the popup closes
  var DELAY_MS = 9000;                 // after the page is parsed, so the hero is seen first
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
  var ALIGN_ID = 'alignment-panel';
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
  function seen() {
    try { return !!window.localStorage.getItem(KEY); } catch (e) { return false; }
  }
  function setSeen(via) {
    try { window.localStorage.setItem(KEY, JSON.stringify({ v: 2, via: via, at: Date.now() })); } catch (e) {}
  }
  function located() {
    try { return !!window._hasUserLocation; } catch (e) { return false; }
  }
  function shouldShow() { return !seen() && !located(); }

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

  // Which document this is. The path runs on the homepage and /voice; /find
  // only ever shows the welcome.
  function page() {
    if (window.__PDX_FIND_DOC) return 'find';
    if (window.__PDX_VOICE_DOC) return 'voice';
    try { if (document.getElementById(HOME_BAND)) return 'home'; } catch (e) {}
    return '';
  }

  // The step to show on this page. `asked` is the reader pressing "Show me the
  // next step"; without it only a running path continues, and only on the page
  // its step belongs to. No location is always step 1, wherever they are.
  function resolve(asked) {
    var pg = page();
    if (pg !== 'home' && pg !== 'voice') return '';
    if (!located()) return 'loc';
    var st = asked ? '' : pathStep();
    if (pg === 'home') {
      if (asked || st === 'loc' || st === 'see') return 'see';
      if (st === 'stance' || st === 'ballot') return 'align';   // back from the workshop
      return st === 'align' ? 'end' : '';                       // sent here to open alignment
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
    if (seen()) return 'pdx_coach_seen is set (the popup was already closed once)';
    if (located()) return 'a location is saved (window._hasUserLocation is true)';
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
  function busy() {
    try {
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
    join:   { title: 'Join the people', icon: '🗂️',
              line: 'Make a profile, set your stances to compare with politicians, and choose how you show up.' },
    ballot: { title: 'Ballot and location', icon: '🗳️',
              line: 'Set where you vote to see your seats, then build your ballot.' },
    record: { title: 'Explore the record', icon: '🔎',
              line: 'Dig into politicians, bills and stances: what they said versus how they voted.' },
    voice:  { title: 'District Voice', icon: '💬',
              line: 'Weigh in on the rooms for your seats and reach out to your community.' }
  };
  var ZONE_ORDER = ['join', 'ballot', 'record', 'voice'];

  function jump(href, key, label, cls) {
    return '<a class="' + (cls || 'pdxfc-jump') + '" href="' + esc(href) + '" data-pdxfc-jump="' + key + '">' + esc(label) + '</a>';
  }
  function zoneHead(k) {
    var z = ZONES[k];
    return '<span class="pdxfc-ico" aria-hidden="true">' + z.icon + '</span>' +
      '<h3 class="pdxfc-zt">' + esc(z.title) + '</h3>';
  }
  function zone(k, jumps) {
    return '<section class="pdxfc-zone" data-pdxfc-zone="' + k + '" aria-label="' + esc(ZONES[k].title) + '">' +
        '<div class="pdxfc-zh">' + zoneHead(k) + '</div>' +
        '<p class="pdxfc-zl">' + esc(ZONES[k].line) + '</p>' +
        '<div class="pdxfc-jumps">' + jumps + '</div>' +
      '</section>';
  }

  function html() {
    return '<div class="pdxfc-card pdxfc-gate">' +
        '<button type="button" class="pdxfc-x" data-pdxfc-act="skip" aria-label="Close">×</button>' +
        '<div class="pdxfc-top">' +
          '<div class="pdxfc-hello">' +
            '<p class="pdxfc-kick">Welcome to PolitiDex</p>' +
            '<h2 class="pdxfc-title" id="' + TITLE_ID + '" tabindex="-1">Pick a place to start</h2>' +
          '</div>' +
          '<section class="pdxfc-zone pdxfc-join" data-pdxfc-zone="join" aria-label="' + esc(ZONES.join.title) + '">' +
            '<div class="pdxfc-zh">' + zoneHead('join') + '</div>' +
            '<p class="pdxfc-zl">' + esc(ZONES.join.line) + '</p>' +
            jump(PROFILE, 'profile', 'Start my profile', 'pdxfc-jump pdxfc-jump--gold') +
          '</section>' +
        '</div>' +
        '<div class="pdxfc-zones">' +
          zone('ballot',
            '<a class="pdxfc-door" href="' + esc(finderHref()) + '" data-pdxfc-door="finder">Set my location</a>' +
            jump(BALLOT, 'ballot', 'Build my ballot')) +
          zone('record',
            '<a class="pdxfc-jump" href="' + esc(searchHref()) + '" data-pdxfc-card="search">Politicians</a>' +
            jump(BILLS, 'bills', 'Bills') +
            jump(STANCES, 'stances', 'Stances')) +
          zone('voice',
            '<a class="pdxfc-jump" href="' + ROOMS + '" data-pdxfc-card="voice">Open District Voice</a>' +
            jump(COMMUNITY, 'community', 'Community')) +
        '</div>' +
        '<div class="pdxfc-acts">' +
          '<button type="button" class="pdxfc-next" data-pdxfc-act="finish">Got it</button>' +
          '<button type="button" class="pdxfc-skip" data-pdxfc-act="skip">Not now</button>' +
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
  var END_LINE = 'Your seats are on the front page, your rooms are on District Voice, and your ballot is there whenever you come back to it.';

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
      acts = '<a class="pdxfc-door" href="/#' + ALIGN_ID + '" data-pdxfc-go="align">Open alignment</a>' +
        '<button type="button" class="pdxfc-next" data-pdxfc-act="finish">I’m done</button>';
    } else {
      kick = 'All set'; title = 'That’s the path'; line = END_LINE;
      extra = '<p class="pdxfc-sub">' + esc(SCOPE_NOTE) + '</p>';
      acts = '<button type="button" class="pdxfc-next" data-pdxfc-act="finish">Done</button>';
    }
    return '<div class="pdxfc-card" data-pdxfc-step="' + esc(step) + '">' +
        '<button type="button" class="pdxfc-x" data-pdxfc-act="skip" aria-label="Close">×</button>' +
        '<p class="pdxfc-kick">' + esc(kick) + '</p>' +
        '<h2 class="pdxfc-title" id="' + TITLE_ID + '" tabindex="-1">' + esc(title) + '</h2>' +
        '<p class="pdxfc-line">' + esc(line) + '</p>' + extra +
        '<div class="pdxfc-acts">' + acts + '</div>' +
      '</div>';
  }

  var CSS = [
    '#' + ROOT_ID + '{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:1rem;background:rgba(10,15,30,0.35);}',
    '.pdxfc-card{position:relative;width:100%;max-width:30rem;max-height:calc(100% - 1rem);overflow-y:auto;padding:1.4rem 1.4rem 1.2rem;text-align:left;border:1.5px solid rgba(245,200,66,0.55);border-left-width:4px;border-radius:0.9rem;background:linear-gradient(135deg,rgba(18,58,42,0.97),rgba(14,30,40,0.98));box-shadow:0 0 0 1px rgba(245,200,66,0.08),0 0 28px rgba(245,200,66,0.14),0 8px 24px rgba(0,0,0,0.28);color:#d8e8dc;}',
    '.pdxfc-x{position:absolute;top:0.35rem;right:0.35rem;width:44px;height:44px;border:0;border-radius:999px;background:none;font:400 1.6rem/1 \'Barlow\',system-ui,sans-serif;color:#9fb5a8;cursor:pointer;}',
    '.pdxfc-x:hover,.pdxfc-x:focus-visible{color:#fff7dc;}',
    '.pdxfc-kick{margin:0 0 0.5rem;font:800 0.85rem/1 \'Barlow Condensed\',\'Barlow\',sans-serif;letter-spacing:0.18em;text-transform:uppercase;color:#f5c842;}',
    '.pdxfc-title{margin:0 2rem 0.8rem 0;font:800 clamp(1.35rem,4vw,1.7rem)/1.15 \'Barlow Condensed\',\'Barlow\',sans-serif;color:#fff7dc;outline:none;}',
    '.pdxfc-acts{display:flex;flex-wrap:wrap;align-items:center;gap:0.6rem;}',
    '.pdxfc-door{display:inline-flex;align-items:center;min-height:44px;padding:0.55rem 1.15rem;border:1.5px solid rgba(245,200,66,0.9);border-radius:999px;font:700 1rem/1 \'Barlow\',system-ui,sans-serif;color:#0a0f1e;text-decoration:none;background:linear-gradient(135deg,#fad96a,#e6b800);cursor:pointer;transition:filter 0.2s ease;}',
    '.pdxfc-door:hover,.pdxfc-door:focus-visible{filter:brightness(1.06);}',
    '.pdxfc-next{display:inline-flex;align-items:center;min-height:44px;padding:0.55rem 1.15rem;border:1.5px solid rgba(245,200,66,0.55);border-radius:999px;font:700 1rem/1 \'Barlow\',system-ui,sans-serif;color:#fff7dc;background:transparent;cursor:pointer;}',
    '.pdxfc-skip{min-height:44px;padding:0 0.6rem;border:0;background:none;font:600 0.95rem/1 \'Barlow\',system-ui,sans-serif;color:#9fb5a8;text-decoration:underline;text-underline-offset:3px;cursor:pointer;}',
    '.pdxfc-skip:hover,.pdxfc-skip:focus-visible{color:#fff7dc;}',
    '.pdxfc-door:focus-visible,.pdxfc-next:focus-visible,.pdxfc-skip:focus-visible,.pdxfc-x:focus-visible{outline:2px solid #fff7dc;outline-offset:3px;}',
    '.pdxfc-line{margin:0 0 0.6rem;font:400 1rem/1.5 \'Barlow\',system-ui,sans-serif;color:#d8e8dc;}',
    '.pdxfc-sub{margin:0 0 1rem;font:400 0.9rem/1.5 \'Barlow\',system-ui,sans-serif;color:#9fb5a8;}',
    // Steps 2 and 3 sit at the foot of the screen with no veil, so the band
    // and the rooms they point at stay in view and the page stays usable.
    '#' + ROOT_ID + '.pdxfc--dock{align-items:flex-end;background:transparent;pointer-events:none;}',
    '#' + ROOT_ID + '.pdxfc--dock .pdxfc-card{pointer-events:auto;max-width:28rem;}',
    '#' + NEXT_ID + '{position:fixed;left:0.75rem;bottom:0.75rem;z-index:45;min-height:44px;padding:0 1rem;border:1.5px solid rgba(245,200,66,0.55);border-radius:999px;background:linear-gradient(135deg,rgba(18,58,42,0.97),rgba(14,30,40,0.98));box-shadow:0 8px 24px rgba(0,0,0,0.28);font:700 0.9rem/1 \'Barlow\',system-ui,sans-serif;color:#fff7dc;cursor:pointer;}',
    '#' + NEXT_ID + '[hidden]{display:none;}',
    '#' + NEXT_ID + ':hover,#' + NEXT_ID + ':focus-visible{border-color:rgba(245,200,66,0.9);}',
    '#' + NEXT_ID + ':focus-visible{outline:2px solid #fff7dc;outline-offset:3px;}',
    '@media (max-width:480px){#' + ROOT_ID + '{align-items:flex-end;padding:0.5rem;}}',
    // THE GATEWAY. The same forest ground and ballot gold as every other card
    // here, a little wider so the four sections sit two by two. Soft motion
    // only: the sections rise in one after another, the profile corner glows
    // twice, and a jump lifts a pixel under the pointer. All of it stops under
    // prefers-reduced-motion.
    '.pdxfc-gate{max-width:40rem;padding:1.3rem 1.3rem 1.1rem;}',
    '.pdxfc-gate .pdxfc-title{margin:0 0 0.4rem;}',
    '.pdxfc-top{display:grid;grid-template-columns:1fr minmax(0,15.5rem);gap:0.9rem;align-items:start;margin-bottom:0.9rem;}',
    '.pdxfc-hello{padding-top:0.2rem;}',
    '.pdxfc-zone{position:relative;margin:0;padding:0.8rem 0.85rem 0.85rem;border:1px solid rgba(255,255,255,0.1);border-radius:0.75rem;background:rgba(255,255,255,0.035);transition:border-color 0.2s ease,background 0.2s ease;animation:pdxfc-rise 0.42s ease-out both;}',
    '.pdxfc-zone:hover,.pdxfc-zone:focus-within{border-color:rgba(245,200,66,0.55);background:rgba(245,200,66,0.06);}',
    '.pdxfc-join{margin-top:2.1rem;border-color:rgba(245,200,66,0.6);background:rgba(245,200,66,0.07);box-shadow:inset 3px 0 0 #f5c842;animation:pdxfc-rise 0.42s ease-out both,pdxfc-glow 2.4s ease-in-out 0.6s 2;}',
    '.pdxfc-zones{display:grid;grid-template-columns:repeat(auto-fit,minmax(11.5rem,1fr));gap:0.65rem;margin-bottom:1rem;}',
    '.pdxfc-zones .pdxfc-zone:nth-child(1){animation-delay:0.08s;}',
    '.pdxfc-zones .pdxfc-zone:nth-child(2){animation-delay:0.16s;}',
    '.pdxfc-zones .pdxfc-zone:nth-child(3){animation-delay:0.24s;}',
    '.pdxfc-zh{display:flex;align-items:center;gap:0.55rem;margin-bottom:0.35rem;}',
    '.pdxfc-ico{flex:none;display:inline-flex;align-items:center;justify-content:center;width:2rem;height:2rem;border-radius:999px;border:1.5px solid rgba(245,200,66,0.55);background:rgba(10,15,30,0.35);font-size:1rem;line-height:1;}',
    '.pdxfc-zt{margin:0;font:800 1.08rem/1.15 \'Barlow Condensed\',\'Barlow\',sans-serif;letter-spacing:0.02em;color:#fff7dc;}',
    '.pdxfc-zl{margin:0 0 0.6rem;font:400 0.92rem/1.45 \'Barlow\',system-ui,sans-serif;color:#d8e8dc;}',
    '.pdxfc-jumps{display:flex;flex-wrap:wrap;gap:0.4rem;}',
    '.pdxfc-zones .pdxfc-door,.pdxfc-jump{min-height:40px;padding:0.45rem 0.85rem;font-size:0.92rem;}',
    '.pdxfc-jump{display:inline-flex;align-items:center;border:1.5px solid rgba(245,200,66,0.5);border-radius:999px;font-family:\'Barlow\',system-ui,sans-serif;font-weight:700;line-height:1;color:#fff7dc;text-decoration:none;background:rgba(10,15,30,0.25);cursor:pointer;transition:border-color 0.2s ease,background 0.2s ease,transform 0.2s ease;}',
    '.pdxfc-jump::after,.pdxfc-zones .pdxfc-door::after{content:"\\203A";margin-left:0.4rem;font-size:1.1em;opacity:0.75;}',
    '.pdxfc-jump--gold{color:#0a0f1e;border-color:rgba(245,200,66,0.9);background:linear-gradient(135deg,#fad96a,#e6b800);}',
    '.pdxfc-jump:hover,.pdxfc-jump:focus-visible,.pdxfc-zones .pdxfc-door:hover,.pdxfc-zones .pdxfc-door:focus-visible{border-color:rgba(245,200,66,0.95);transform:translateY(-1px);}',
    '.pdxfc-jump:hover:not(.pdxfc-jump--gold),.pdxfc-jump:focus-visible:not(.pdxfc-jump--gold){background:rgba(245,200,66,0.12);}',
    '.pdxfc-jump:focus-visible{outline:2px solid #fff7dc;outline-offset:3px;}',
    '.pdxfc-gate .pdxfc-acts{justify-content:flex-end;}',
    '@keyframes pdxfc-rise{from{opacity:0;transform:translateY(6px);}to{opacity:1;transform:none;}}',
    '@keyframes pdxfc-glow{0%,100%{box-shadow:inset 3px 0 0 #f5c842;}50%{box-shadow:inset 3px 0 0 #f5c842,0 0 18px rgba(245,200,66,0.28);}}',
    '@media (max-width:560px){.pdxfc-top{grid-template-columns:1fr;gap:0.7rem;}.pdxfc-join{margin-top:0;}.pdxfc-gate .pdxfc-title{margin-right:2rem;}}',
    '@media (prefers-reduced-motion:reduce){.pdxfc-door,.pdxfc-jump,.pdxfc-zone{transition:none;animation:none !important;}.pdxfc-jump:hover,.pdxfc-jump:focus-visible,.pdxfc-zones .pdxfc-door:hover,.pdxfc-zones .pdxfc-door:focus-visible{transform:none;}}',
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

  function onClick(e) {
    var t = e.target;
    if (t === root) { close('skip'); return; }           // the backdrop
    var act = t && t.closest ? t.closest('[data-pdxfc-act]') : null;
    if (act && act.getAttribute('data-pdxfc-act') === 'skipballot') {
      // Skip the workshop, not the path: the alignment step, in the same card.
      writePath({ step: 'ballot', skipped: 1, at: Date.now() });
      remove();
      open('align');
      return;
    }
    if (act) {
      close(act.getAttribute('data-pdxfc-act') === 'finish' ? 'done' : 'skip');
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
    if (to === 'align' && page() === 'home' && document.getElementById(ALIGN_ID)) {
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
  function toBand() {
    try {
      var band = document.getElementById(HOME_BAND);
      if (!band || !fn(band.scrollIntoView)) return;
      var still = fn(window.matchMedia) && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      band.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    } catch (e) {}
  }

  // The last step's surface: the homepage's alignment panel, opened and in view.
  function toAlign() {
    try {
      if (fn(window.alignTogglePanel)) window.alignTogglePanel(true);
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
      var blocker = busy();
      if (blocker && waited < MAX_WAIT_MS) {
        log('waiting: ' + blocker + ' is open; looking again in ' + (RETRY_MS / 1000) + 's.');
        schedule(RETRY_MS, waited + RETRY_MS, step);
        return;
      }
      if (blocker) log('showing anyway: ' + blocker + ' has been open for ' + (MAX_WAIT_MS / 1000) + 's.');
      if (open(want)) log(want ? 'showing path step: ' + want + '.' : 'showing.');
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
    if (root) remove();
    writePath({ step: step === 'see' ? 'see' : step === 'loc' ? 'loc' : 'rooms', at: Date.now(), asked: 1 });
    log('asked: showing path step ' + step + '.');
    return open(step === 'loc' ? 'loc' : step);
  }

  function mountNext() {
    var pg = page();
    if (pg !== 'home' && pg !== 'voice') return;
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
    log('first visit: showing in ' + (DELAY_MS / 1000) + 's unless a location is saved first.');
    schedule(DELAY_MS, 0, '');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  // Dismissed in another tab: close here too, without writing again.
  window.addEventListener('storage', function (e) {
    if (!e || e.key !== KEY || !e.newValue) return;
    if (current && current !== 'loc') return;   // a path step was asked for here; leave it
    remove();
  });

  window.PDXCoach = {
    BUILD: BUILD,
    KEY: KEY,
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
    showNext: showNext,
    step: function () { return current; },
    pathStep: pathStep,
    seen: seen,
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
      log('reset: pdx_coach_seen and the guided path cleared.');
      boot();
    }
  };
})();
