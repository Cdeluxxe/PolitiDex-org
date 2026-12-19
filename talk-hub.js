/* ════════════════════════════════════════════════════════════════════════
   talk-hub.js — TALK: EVERY ROOM WHERE PEOPLE TALK TO EACH OTHER, ON /voice
   ────────────────────────────────────────────────────────────────────────
   /voice was the District Voice hallway and nothing else, while the other
   places people talk sat at three more addresses: USA Voice at /usa, the Open
   Forum and the Evidence Leads board stacked on /community, and the People's
   Proposals on /mandate. This file turns /voice into ONE hub with five tabs:

     district   My District      the existing hallway (voice-room.js), default
     usa        USA Voice        PDXUsaVoice.mount() — the /usa board itself
     forum      Open Forum       /community's #open-forum + community-forum.js
     leads      Evidence Leads   /community's #community-exchange + its controller
     proposals  Proposals        a door to /mandate#peoples-proposals

   EVERY ROOM KEEPS ITS OWN BACKEND, ITS OWN GATE AND ITS OWN WORDS. Nothing
   here posts, verifies, scores or stores anything. Each tab mounts the module
   that already owns that room, against the endpoint that already serves it:
     · verification stays the server's answer (canPost / canVote) — this file
       never decides who may type;
     · Evidence Leads stay community-submitted, unverified and separate from the
       curated Evidence Locker and from ground truth — no item crosses tabs;
     · the Open Forum stays unverified, with no path into the Locker;
     · Proposals stay momentum, not evidence, and feed no score.

   LAZY ON PURPOSE. /voice is a lean document with a byte and request budget
   (scripts/test-voice-shell.mjs). This file arrives with one inline loader, and
   a room's sheet, markup and controller are fetched the first time its tab is
   opened — a reader who only wants their district pays for nothing else.

   THE FORUM AND THE LEADS BOARD ARE NOT COPIED. Their markup lives once, in
   community.html, which still serves /community as a page. The first time one
   of those tabs opens, this file reads /community, lifts that one <section> out
   with DOMParser and mounts it here, then loads the section's own controller.
   The controllers set up on the spot when the document has already loaded, and
   read the same ?issue= / ?topic= / ?post= / ?thread= query and sessionStorage
   handoff they read on /community — so /voice?room=forum&topic=money works.

   ADDRESSES. ?room=<key> picks a tab; the older fragments still land in the
   right room (#open-forum, #community-exchange, #peoples-proposals). Every tab
   is a real <a href> to the room's own page, so with no JavaScript, or with a
   modified click, the link simply goes there. /usa and /community keep working
   as pages — the Didit check returns to /usa, and nothing here changes that.
   ════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXTalkHub) return;

  var ROOMS = ['district', 'usa', 'forum', 'leads', 'proposals'];
  var ALIAS = {
    district: 'district', voice: 'district', 'my-district': 'district',
    usa: 'usa', national: 'usa',
    forum: 'forum', 'open-forum': 'forum', discussion: 'forum',
    leads: 'leads', exchange: 'leads', 'community-exchange': 'leads', evidence: 'leads',
    proposals: 'proposals', mandate: 'proposals', 'peoples-proposals': 'proposals'
  };
  var HASH = { '#open-forum': 'forum', '#community-exchange': 'leads', '#peoples-proposals': 'proposals', '#usa': 'usa' };
  var SECTION = { forum: 'open-forum', leads: 'community-exchange' };
  var CONTROLLER = { forum: '/community-forum.js', leads: '/community-exchange.js' };
  var SLOW_MS = 3000;

  // The words each tab prints above its room. Each line restates the room's
  // OWN rule, in the room's own terms; none of them is new policy.
  var COPY = {
    usa: {
      h: 'USA Voice',
      gate: 'One board for the whole country. Anyone can read. Any verified U.S. person can post, like and vote after one Didit check of a U.S. government ID.',
      solo: '/usa', soloLabel: 'Open USA Voice on its own page'
    },
    forum: {
      h: 'Open Forum',
      gate: 'Open discussion \u00b7 unverified. Sign in to post, vote and reply. Nothing here enters the Evidence Locker.',
      solo: '/community#open-forum', soloLabel: 'Open the forum on its own page'
    },
    leads: {
      h: 'Evidence Leads',
      gate: 'Community submitted \u00b7 unverified leads. Not part of the curated Evidence Locker \u2014 a moderator reviews every lead before anything is added.',
      solo: '/community', soloLabel: 'Open Evidence Leads on its own page'
    },
    proposals: {
      h: 'Proposals',
      gate: 'Momentum, not evidence: support counts show how many people asked for a reform to be tracked. They are not part of any record and feed no score.',
      solo: '/mandate#peoples-proposals', soloLabel: 'Open the People\u2019s Proposals'
    },
    loading: function (h) { return 'Opening ' + h + '\u2026'; },
    slow: 'Still waking the room up \u2014 the first read can take a few seconds.',
    failed: function (h) { return h + ' could not be opened here right now.'; },
    proposalsBody: 'Ideas the public put forward, and how many people backed each one. Propose a change or back one on the Mandate page.',
    proposalsDoor: 'Go to the People\u2019s Proposals \u2192',
    leadsTip: 'Community-submitted leads show up here for public discussion and moderator review. Have a formal record correction or source for the curated Evidence Locker?',
    desc: {
      district: 'Boards for the seats you vote in \u2014 verified residents of each seat.',
      usa: 'One national board \u2014 verified U.S. residents talking across state lines.',
      forum: 'Open discussion \u2014 sign in to post, vote, and reply on any topic.',
      leads: 'Community-submitted leads \u2014 post tips and public sources for moderator review.',
      proposals: 'People\u2019s Proposals \u2014 surface and back reform ideas on the Mandate page.'
    }
  };

  var _active = '';
  var _mounted = {};
  var _communityDoc = null;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function param(name) {
    try {
      var m = new RegExp('[?&]' + name + '=([^&#]*)').exec(location.search || '');
      return m ? decodeURIComponent(m[1].replace(/\+/g, ' ')) : '';
    } catch (e) { return ''; }
  }

  // ── WHICH ROOM AN ADDRESS NAMES ─────────────────────────────────────────
  // ?room= first, then the legacy fragments, then the hallway. An unknown
  // value is the hallway, never an error: it is the room this address always was.
  function roomFrom(search, hash) {
    var m = /[?&]room=([^&#]*)/.exec(search || '');
    var k = '';
    if (m) { try { k = decodeURIComponent(m[1]).toLowerCase(); } catch (e) { k = ''; } }
    if (k && Object.prototype.hasOwnProperty.call(ALIAS, k)) return ALIAS[k];
    var h = String(hash || '').toLowerCase();
    if (Object.prototype.hasOwnProperty.call(HASH, h)) return HASH[h];
    return 'district';
  }
  function hrefFor(room, extra) {
    if (room === 'district') return '/voice';
    return '/voice?room=' + room + (extra || '');
  }

  // ── LOADING FILES, ONCE EACH ────────────────────────────────────────────
  var _loaded = {};
  function loadScript(src) {
    if (_loaded[src]) return _loaded[src];
    _loaded[src] = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = function () { resolve(); };
      s.onerror = function () { _loaded[src] = null; reject(new Error('load ' + src)); };
      document.body.appendChild(s);
    });
    return _loaded[src];
  }
  function loadSheet(href) {
    var key = 'css:' + href;
    if (_loaded[key]) return _loaded[key];
    _loaded[key] = new Promise(function (resolve) {
      var existing = document.querySelector('link[rel="stylesheet"][href="' + href + '"]');
      if (existing) { resolve(); return; }
      var l = document.createElement('link');
      l.rel = 'stylesheet';
      l.href = href;
      l.onload = function () { resolve(); };
      l.onerror = function () { resolve(); };
      document.head.appendChild(l);
    });
    return _loaded[key];
  }
  // The deferred modules (Firebase stub, issue map, the location resolver) must
  // have run before a room's controller does. The inline loader in voice.html
  // records DOMContentLoaded in window.__pdxTalkReady, because readyState alone
  // cannot tell "deferred scripts still running" from "already done".
  function whenReady() {
    return new Promise(function (resolve) {
      if (window.__pdxTalkReady || document.readyState === 'complete') { resolve(); return; }
      document.addEventListener('DOMContentLoaded', function () { resolve(); }, { once: true });
    });
  }

  // ── THE SIGN-IN SEAM ────────────────────────────────────────────────────
  // Same seam community.html declares: the inner shells ship no sign-in modal,
  // so a signed-out reader who presses New Post or New Thread goes to the room
  // that can sign them in — and comes back here, through PDXReturn when present.
  function ensureSignInSeam() {
    if (typeof window.openAuthModal === 'function') return;
    window.openAuthModal = function () {
      var to = '/';
      try {
        var R = window.PDXReturn;
        if (R && typeof R.joinHref === 'function') to = R.joinHref() || '/';
      } catch (e) {}
      try { location.assign(to); return; } catch (e) {}
      try { location.href = to; } catch (e) {}
    };
  }

  // ── THE PANELS ──────────────────────────────────────────────────────────
  function panelsHost() { return document.getElementById('pdx-talk-panels'); }
  function panel(room) {
    if (room === 'district') return document.getElementById('pdx-talk-district');
    var id = 'pdx-talk-' + room;
    var el = document.getElementById(id);
    if (el) return el;
    var host = panelsHost();
    if (!host) return null;
    var c = COPY[room];
    el = document.createElement('section');
    el.id = id;
    el.className = 'pdxth-panel';
    el.setAttribute('data-pdx-room-panel', room);
    el.setAttribute('data-pdxth-state', 'idle');
    el.setAttribute('aria-labelledby', id + '-h');
    el.hidden = true;
    el.innerHTML =
      '<div class="pdxth-head">' +
        '<h2 class="pdxth-h2" id="' + id + '-h">' + esc(c.h) + '</h2>' +
        '<p class="pdxth-gate" data-pdxth-gate="' + room + '">' + esc(c.gate) + '</p>' +
        (room === 'leads'
          ? '<p class="pdxth-leads-tip">' + esc(COPY.leadsTip) + ' <a href="/evidence#submit">Submit directly to the Evidence Locker &rarr;</a></p>'
          : '') +
      '</div>' +
      '<div class="pdxth-body" data-pdxth-body="' + room + '"></div>' +
      '<p class="pdxth-solo"><a href="' + esc(c.solo) + '">' + esc(c.soloLabel) + '</a></p>';
    host.appendChild(el);
    return el;
  }
  function bodyOf(el) { return el && el.querySelector('.pdxth-body'); }
  function setState(el, state, html) {
    if (!el) return;
    el.setAttribute('data-pdxth-state', state);
    var b = bodyOf(el);
    if (b && html != null) b.innerHTML = html;
  }
  function waitCard(room) {
    return '<div class="pdxth-wait" role="status" aria-live="polite"><span class="pdxth-dot" aria-hidden="true"></span>' +
      '<span data-pdxth-wait="1">' + esc(COPY.loading(COPY[room].h)) + '</span></div>';
  }
  function failCard(room) {
    var c = COPY[room];
    return '<div class="pdxth-fail" role="status"><p>' + esc(COPY.failed(c.h)) + '</p>' +
      '<p><a href="' + esc(c.solo) + '">' + esc(c.soloLabel) + '</a></p></div>';
  }
  // A room on a cold database can take a few seconds to answer its first read.
  // The wait card says so once it has been waiting long enough to wonder.
  function slowNote(el) {
    setTimeout(function () {
      try {
        var w = el && el.querySelector('[data-pdxth-wait]');
        if (w && el.getAttribute('data-pdxth-state') === 'loading') w.textContent = COPY.slow;
        // A room module that painted its own "reading…" placeholder keeps it;
        // the hub adds the one sentence under it while that placeholder is up.
        var own = el && el.querySelector('.pdxus-wait, .fbd-skel, .cee-skel');
        if (own && !el.querySelector('[data-pdxth-slow]')) {
          var p = document.createElement('p');
          p.className = 'pdxth-slow';
          p.setAttribute('data-pdxth-slow', '1');
          p.textContent = COPY.slow;
          var b = bodyOf(el);
          if (b) b.insertBefore(p, b.firstChild);
          var watch = setInterval(function () {
            if (!el.querySelector('.pdxus-wait, .fbd-skel, .cee-skel')) {
              clearInterval(watch);
              if (p.parentNode) p.parentNode.removeChild(p);
            }
          }, 400);
          setTimeout(function () { clearInterval(watch); if (p.parentNode) p.parentNode.removeChild(p); }, 30000);
        }
      } catch (e) {}
    }, SLOW_MS);
  }

  // ── EACH ROOM'S MOUNT ───────────────────────────────────────────────────
  function mountUsa(el) {
    setState(el, 'loading', '<div id="pdx-usa-voice" data-pdxus-seat="usa" data-pdxus-boot="waiting">' +
      '<p class="pdxus-wait" role="status">Reading USA Voice&hellip;</p></div>');
    slowNote(el);
    return Promise.all([loadSheet('/usa-voice.css'), whenReady()]).then(function () {
      if (window.PDXUsaVoice && typeof window.PDXUsaVoice.mount === 'function') {
        window.PDXUsaVoice.mount(document.getElementById('pdx-usa-voice'));
        return;
      }
      return loadScript('/usa-voice.js');
    }).then(function () { el.setAttribute('data-pdxth-state', 'ready'); });
  }

  function communityDoc() {
    if (_communityDoc) return _communityDoc;
    _communityDoc = fetch('/community', { credentials: 'same-origin', headers: { 'Accept': 'text/html' } })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
      .then(function (html) { return new DOMParser().parseFromString(html, 'text/html'); })
      .catch(function (e) { _communityDoc = null; throw e; });
    return _communityDoc;
  }
  function mountCommunity(room, el) {
    setState(el, 'loading', waitCard(room));
    slowNote(el);
    // The real controllers are about to run on this document, so the shim that
    // NAVIGATES to /community must never shadow them, and the controllers find
    // the same sign-in seam they find on /community.
    window.__PDX_COMMUNITY_DOC = true;
    ensureSignInSeam();
    return Promise.all([communityDoc(), loadSheet('/community-room.css'), whenReady()]).then(function (got) {
      var doc = got[0];
      var src = doc && doc.getElementById(SECTION[room]);
      if (!src) throw new Error('no #' + SECTION[room] + ' on /community');
      var node = document.importNode(src, true);
      var b = bodyOf(el);
      b.innerHTML = '';
      b.appendChild(node);
      el.setAttribute('data-pdxth-state', 'ready');
      return loadScript(CONTROLLER[room]);
    });
  }

  function mountProposals(el) {
    setState(el, 'ready',
      '<div class="pdxth-door-card pdxth-door-card--proposals">' +
        '<p class="pdxth-prop-eyebrow">People\u2019s Mandate \u00b7 Open Reform Proposals</p>' +
        '<h3 class="pdxth-prop-title">Put reforms on the table and rally public backing</h3>' +
        '<p class="pdxth-line">' + esc(COPY.proposalsBody) + '</p>' +
        '<div class="pdxth-prop-grid">' +
          '<div class="pdxth-prop-step"><strong>1. Propose a reform</strong><span>Submit a concrete policy or accountability idea for your state or the country.</span></div>' +
          '<div class="pdxth-prop-step"><strong>2. Back what matters</strong><span>Support counts show real momentum without changing any official\u2019s record or score.</span></div>' +
          '<div class="pdxth-prop-step"><strong>3. Track on Mandate</strong><span>Open proposals live on the Mandate page where residents rally behind shared priorities.</span></div>' +
        '</div>' +
        '<p class="pdxth-prop-actions">' +
          '<a class="pdxth-door" href="/mandate#peoples-proposals">' + esc(COPY.proposalsDoor) + '</a>' +
          '<a class="pdxth-prop-sec" href="/mandate">Explore the full Mandate page &rarr;</a>' +
        '</p>' +
      '</div>');
    return Promise.resolve();
  }

  function mount(room) {
    if (room === 'district' || _mounted[room]) return;
    var el = panel(room);
    if (!el) return;
    _mounted[room] = true;
    var p = room === 'usa' ? mountUsa(el)
      : room === 'proposals' ? mountProposals(el)
      : mountCommunity(room, el);
    p.catch(function () {
      _mounted[room] = false;
      setState(el, 'failed', failCard(room));
    });
  }

  // ── SWITCHING ───────────────────────────────────────────────────────────
  function tabs() {
    var nav = document.querySelector('[data-pdx-talk-tabs]');
    return nav ? nav.querySelectorAll('a[data-pdx-room]') : [];
  }
  function paintTabs(room) {
    var t = tabs();
    for (var i = 0; i < t.length; i++) {
      var r = t[i].getAttribute('data-pdx-room');
      if (r === room) t[i].setAttribute('aria-current', 'page');
      else t[i].removeAttribute('aria-current');
    }
    var descTxt = document.getElementById('pdx-talk-desc-txt');
    if (descTxt && COPY.desc && COPY.desc[room]) descTxt.textContent = COPY.desc[room];
  }
  function show(room, opts) {
    opts = opts || {};
    if (ROOMS.indexOf(room) < 0) room = 'district';
    _active = room;
    try { document.documentElement.setAttribute('data-pdx-talk', room); } catch (e) {}
    paintTabs(room);
    var d = document.getElementById('pdx-talk-district');
    if (d) d.hidden = room !== 'district';
    var host = panelsHost();
    if (host) {
      var ps = host.querySelectorAll('[data-pdx-room-panel]');
      for (var i = 0; i < ps.length; i++) ps[i].hidden = ps[i].getAttribute('data-pdx-room-panel') !== room;
    }
    mount(room);
    var el = panel(room);
    if (el) el.hidden = false;
    if (opts.url) {
      try { history.replaceState(history.state, '', opts.url); } catch (e) {}
    }
    if (opts.scroll) {
      try {
        var nav = document.querySelector('[data-pdx-talk-tabs]');
        if (nav && nav.getBoundingClientRect().top < 0 && nav.scrollIntoView) nav.scrollIntoView({ block: 'start' });
      } catch (e) {}
    }
  }

  function onTabClick(e) {
    var a = e.target && e.target.closest ? e.target.closest('a[data-pdx-room]') : null;
    if (!a) return;
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var room = a.getAttribute('data-pdx-room');
    if (ROOMS.indexOf(room) < 0) return;
    e.preventDefault();
    if (room === _active) return;
    show(room, { url: hrefFor(room), scroll: true });
  }

  // The two community controllers navigate WITHIN their own page by fragment:
  // openForTopic() sets #open-forum, the cross-links between the two boards are
  // #open-forum and #community-exchange. Here a fragment is a tab, so the hub
  // answers it — switches room, keeps the address a ?room= address — and lets
  // the controller's own scrollIntoView land inside the panel it is now in.
  function onHash() {
    var h = String(location.hash || '').toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(HASH, h)) return;
    var room = HASH[h];
    if (room !== _active) show(room, {});
    var keep = (location.search || '').replace(/[?&]room=[^&#]*/g, '').replace(/^&/, '?');
    var extra = keep && keep !== '?' ? '&' + keep.replace(/^\?/, '') : '';
    try { history.replaceState(history.state, '', hrefFor(room, room === 'district' ? '' : extra) + h); } catch (e) {}
    setTimeout(function () {
      try {
        var target = document.getElementById(h.slice(1));
        if (target && target.scrollIntoView) target.scrollIntoView({ block: 'start' });
      } catch (e) {}
    }, 60);
  }

  function ensureHubStyles() {
    try {
      if (typeof document === 'undefined' || !document.head || document.getElementById('pdxth-ui-css')) return;
      var st = document.createElement('style');
      st.id = 'pdxth-ui-css';
      st.textContent =
        '.pdxth-leads-tip{margin:.55rem 0 0;padding:.5rem .75rem;border:1px solid rgba(251,191,36,.24);border-radius:.55rem;background:rgba(67,47,11,.28);font:400 .84rem/1.5 "Barlow",system-ui,sans-serif;color:#e7d8b1}' +
        '.pdxth-leads-tip a{color:#f5c842;text-decoration:underline;text-underline-offset:2px;font-weight:600}' +
        '.pdxth-door-card--proposals{border-color:rgba(192,132,252,.32);background:linear-gradient(155deg,rgba(49,26,80,.42),rgba(16,24,44,.88));padding:1.25rem}' +
        '.pdxth-prop-eyebrow{margin:0 0 .35rem;font:700 .7rem/1 "Barlow Condensed","Barlow",sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#d8b4fe}' +
        '.pdxth-prop-title{margin:0 0 .45rem;font:600 1.18rem/1.25 "Barlow",system-ui,sans-serif;color:#f5f0ff}' +
        '.pdxth-prop-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.65rem;margin:.9rem 0 1.1rem}' +
        '@media(max-width:600px){.pdxth-prop-grid{grid-template-columns:1fr}}' +
        '.pdxth-prop-step{padding:.75rem .8rem;border-radius:.6rem;border:1px solid rgba(192,132,252,.22);background:rgba(12,18,35,.68)}' +
        '.pdxth-prop-step strong{display:block;margin:0 0 .2rem;font:600 .88rem/1.3 "Barlow",sans-serif;color:#eef4ff}' +
        '.pdxth-prop-step span{display:block;font:400 .8rem/1.45 "Barlow",sans-serif;color:#9fb4d4}' +
        '.pdxth-prop-actions{display:flex;flex-wrap:wrap;align-items:center;gap:.8rem;margin:0}' +
        '.pdxth-prop-sec{color:#d8b4fe;font:600 .86rem/1.2 "Barlow",sans-serif;text-decoration:none}' +
        '.pdxth-prop-sec:hover,.pdxth-prop-sec:focus-visible{text-decoration:underline}' +
        '.pdxth-foot{margin:1.65rem 0 0;padding:1rem 1.1rem;border:1px solid rgba(251,191,36,.22);border-radius:.8rem;background:rgba(15,23,42,.72);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:.75rem}' +
        '.pdxth-foot-copy{margin:0;flex:1 1 16rem;font:400 .84rem/1.5 "Barlow",system-ui,sans-serif;color:#9fb4d4}' +
        '.pdxth-foot-copy strong{color:#f5e2b3}' +
        '.pdxth-foot-links{display:flex;flex-wrap:wrap;align-items:center;gap:.55rem}' +
        '.pdxth-foot-cta{display:inline-flex;align-items:center;padding:.48rem .9rem;border-radius:999px;background:rgba(251,191,36,.16);border:1px solid rgba(251,191,36,.48);color:#fcd34d;font:600 .84rem/1 "Barlow",sans-serif;text-decoration:none}' +
        '.pdxth-foot-cta:hover,.pdxth-foot-cta:focus-visible{background:rgba(251,191,36,.26);color:#fff}' +
        '.pdxth-foot-sub{color:#9ec8ff;font:500 .82rem/1.2 "Barlow",sans-serif;text-decoration:underline;text-underline-offset:2px}' +
        '.pdxvr-sunlight{margin:1.1rem 0 1.5rem;text-align:center;font:500 .84rem/1.5 "Barlow",system-ui,sans-serif;color:#8fa3c2}' +
        '.pdxvr-sunlight a{color:#f5d77a;text-decoration:underline;text-underline-offset:3px}';
      document.head.appendChild(st);
    } catch (e) {}
  }

  function boot() {
    ensureHubStyles();
    var nav = document.querySelector('[data-pdx-talk-tabs]');
    if (!nav || !document.getElementById('pdx-talk-district')) return false;
    nav.addEventListener('click', onTabClick);
    document.addEventListener('click', function (e) {
      var j = e.target && e.target.closest ? e.target.closest('a[data-pdx-room-jump]') : null;
      if (!j || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var rm = j.getAttribute('data-pdx-room-jump');
      if (ROOMS.indexOf(rm) < 0) return;
      e.preventDefault();
      show(rm, { url: hrefFor(rm), scroll: true });
    });
    window.addEventListener('hashchange', onHash);
    show(roomFrom(location.search, location.hash), {});
    return true;
  }

  window.PDXTalkHub = {
    ROOMS: ROOMS, ALIAS: ALIAS, HASH: HASH, COPY: COPY,
    roomFrom: roomFrom, hrefFor: hrefFor, show: show,
    active: function () { return _active; }
  };
  boot();
})();
