/* ═══════════════════════════════════════════════════════════════════════════
   pdx-tools.js — THE THREE TOOLS, BY ADDRESS
   ───────────────────────────────────────────────────────────────────────────
   Who Represents Me, the Politician Tracker (browse every politician; it was
   called the Promise Tracker) and Submit Evidence used to be closed
   sections of the homepage document. Their scripts ran only there, so every
   link to one of them — the ~2,500 district boards' "Who Represents Me", the
   nav, the destinations grid, the first-visit coach's guided path and a shared
   ?team= link — had to boot the front page to reach a tool the front page no
   longer showed.

   Each tool now lives in a document that carries its own scripts:

       Who Represents Me   /reps                 reps.html
       Politician Tracker  /tracker              tracker.html
       Alignment Tool      /align                align.html (its own page since Dec 2026)
       Submit Evidence     /evidence#submit      evidence.html (the receipts room)

   This file is the one table of those addresses and the one opener. It is
   loaded by the homepage and by the three rooms. It owns no data, paints
   nothing and changes no tool: on a document that carries the named tool it
   reveals and scrolls to it in place, and on any other document it navigates
   to the tool's address. A caller that used to ask the homepage for a closed
   tool (pdxShowTool, pdxOpenSurface, pdxFindMyReps) gets the same answer, now
   from any page.

   THE OLD FRAGMENTS STILL LAND. index.html forwards /#who-represents-me,
   /#tracker, /#alignment-panel, /#submit (and the rest of the ids below) from
   the top of its <head>, before anything else parses, and a ?team= share link
   is forwarded to /ballot (where its import banner is) with its query intact. Bookmarks and messages sent
   before the split keep working.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXTools) return;

  // id named by a link or a module → the address of the document that holds it.
  // An address may carry a fragment when the id is a part of the tool rather
  // than the tool itself, so the room lands on that part.
  var ROOM = {
    'who-represents-me': '/reps',
    'wrm-reps': '/reps',
    'wrm-locbar': '/reps',
    'compare-hub': '/tracker',
    'tracker': '/tracker',
    'myteam-browse-panel': '/tracker#myteam-browse-panel',
    'alignment-panel': '/align',
    'align-board': '/align',
    'myteam-import-banner': '/ballot',
    'submit': '/evidence#submit'
  };

  function clean(id) { return String(id == null ? '' : id).replace(/^#/, ''); }

  function href(id) {
    id = clean(id);
    return Object.prototype.hasOwnProperty.call(ROOM, id) ? ROOM[id] : '';
  }

  function go(to) {
    try { location.assign(to); return true; } catch (e) {}
    try { location.href = to; return true; } catch (e2) {}
    return false;
  }

  // Reveal the tool's section if it is still closed, then bring the named part
  // into view. The rooms ship their tool open; the [hidden] branch is for a
  // cached older document only.
  function reveal(el) {
    try {
      var sec = el.closest ? el.closest('[data-pdx-tool-surface]') : null;
      if (sec && sec.hidden) sec.hidden = false;
      if (el.hidden && el.hasAttribute('data-pdx-tool-surface')) el.hidden = false;
    } catch (e) {}
  }
  function scrollTo(el) {
    try {
      var still = typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
    } catch (e) {}
  }

  // in place when the tool is on this document; otherwise a real navigation.
  // `opts.noScroll` reveals without moving the page (a module that does its
  // own scroll, like who-represents-me.js, asks for this).
  function open(id, opts) {
    id = clean(id);
    var to = href(id);
    if (!to) return false;
    var el = document.getElementById(id);
    if (el) {
      reveal(el);
      if (!(opts && opts.noScroll)) scrollTo(el);
      return true;
    }
    return go(to);
  }

  window.PDXTools = { ROOM: ROOM, href: href, open: open, has: function (id) { return !!href(id); } };

  // THE NAMES THE MODULES ALREADY CALL. pdxShowTool(id) is how the coach and
  // who-represents-me.js asked the homepage to open a closed tool before they
  // scrolled to it, so it reveals without scrolling. pdxFindMyReps() belongs to
  // who-represents-me.js wherever that file is loaded; this is only the answer
  // on a document without it, and it is the band's address.
  window.pdxShowTool = function (id) { return open(id, { noScroll: true }); };
  // With no location the band's answer is the finder, exactly as
  // who-represents-me.js's own pdxFindMyReps sends a reader there (no `next`,
  // so a save on /find comes back to /reps).
  if (typeof window.pdxFindMyReps !== 'function') {
    window.pdxFindMyReps = function () {
      if (!window._hasUserLocation && !document.getElementById('who-represents-me')) {
        var to = '/find';
        try { if (window.PDXReturn && window.PDXReturn.FINDER) to = window.PDXReturn.FINDER; } catch (e) {}
        return go(to);
      }
      return open('who-represents-me');
    };
  }

  // ARRIVAL. A room reached as /tracker#alignment-panel or /evidence#submit
  // gets the browser's own jump while the page is still filling in above the
  // target, so the jump lands short or under the fixed bar. Once the page has
  // loaded, settle on the named part (the alignment panel is also opened,
  // because it ships collapsed and the link asked for the tool).
  function arrive() {
    var id = '';
    try { id = clean(location.hash); } catch (e) { return; }
    if (!id || !href(id)) return;
    var el = document.getElementById(id);
    if (!el) return;
    reveal(el);
    if (id === 'alignment-panel' && typeof window.alignTogglePanel === 'function') {
      try { window.alignTogglePanel(true); } catch (e) {}
    }
    scrollTo(el);
  }
  function arriveSoon() { setTimeout(arrive, 600); }
  if (document.readyState === 'complete') arriveSoon();
  else window.addEventListener('load', arriveSoon);
})();
