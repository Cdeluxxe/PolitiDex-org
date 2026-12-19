/* ─────────────────────────────────────────────────────────────────────────────
   PolitiDex — THE VOICE HUB (/voice)  ·  a hallway, and never a second answer
   ─────────────────────────────────────────────────────────────────────────────

   WHAT THIS ADDRESS IS NOW, AND WHAT IT WAS

   It was "your district's board": one seat, resolved out of the saved location,
   with the board mounted inline underneath. That was wrong in a way a reader
   felt immediately. A person does not have A district. The saved location
   resolves a state House seat, a state Senate seat, a U.S. House seat, two U.S.
   Senate seats and a governor — six seats, all of them theirs — and a page that
   picked one of the six and called it "your district" was answering a question
   nobody asked with five sixths of the answer missing.

   So /voice is the HOME of District Voice, and it is a HALLWAY. One card per
   seat the location already names, in the resolver's own order, each card saying
   what the seat is, who sits in it, and whether there is a room to walk into.
   Nav District Voice lands here. A location save that began here returns here.

   WHAT A HALLWAY IS NOT

     · NOT A DISTRICT SEARCH. There is no box to type a district into, no state
       picker, no national index. The only seats on this page are the seats the
       reader's own saved location resolved, and the only way to change them is
       to change the location.
     · NOT A BOARD. Nothing mounts here. The board is a document of its own at
       its own address and district-board.js owns every pixel of it. This file
       prints a door or prints that there is no door.
     · NOT A ROOM WITH THE LIGHTS OFF. A seat with no board gets two sentences
       and a person link — never an empty poll with three zeroes in it, never a
       table of no rows, never a composer that cannot post. A shape that could
       hold a feed is a shape somebody will eventually put a feed in.
     · NOT SOMEBODY ELSE'S ROOM. The door on a card is the door to THAT card's
       seat. A reader whose location resolves a state House seat in one county
       does not get a state Senate board from another county offered as theirs.
       That exclusivity is the product: a board is worth reading precisely
       because everyone with a voice in it lives in the seat.

   IT OWNS ONE DECISION AND BORROWS EVERY FACT

   district-voice.js is the one owner of the seat list (seatsForMe(), which reads
   pdxRepsForMe() — the app's one location resolver — and composes nothing of its
   own), of the board allow-list (boardPath(), one table, one row today), of the
   seat-key shape (normalizeSeatKey, inside seatKeyForLevel) and of every
   sentence this page prints about a board (COPY). This file asks it all four and
   answers none of them. voter-hub-location.js owns the location and the return
   intent (PDXReturn). person-link.js owns what a person's URL is.

   A copy of the allow-list HERE, or of a board path, or of a state name, or of
   the absence sentence, would be a second answer — and the second answer is
   always the one that is still there after the table it disagrees with moved.
   There is deliberately not one state name, seat key or board address anywhere
   in this file, and the suite asserts that.

   THE FOUR STANDINGS, AND THE DEFAULT IS THE QUIETEST ONE

     checking   We do not know. The location resolver is 255 KB of deferred
                script and the account it is keyed to arrives with Firebase, so
                for the first moments after paint the honest answer is "asking",
                not "you have nothing". THE SAME RULE THE ACCOUNT CHIP RUNS ON:
                unknown is not empty, and a returning resident must not be told
                we have no idea where they vote because a deferred file has not
                landed. Bounded by GRACE_MS.

     unplaced   No saved location we can read. One door, to the one surface that
                sets a location, carrying the intent to come back here. It names
                no state, no county and no district: there is no default location
                on this page.

     placed     The location resolved seats. One card each.

     boot       District Voice did not load. Said as a load failure, because that
                is what it is — not as "you have no seats", which this file has
                no way of knowing.

   EVERY EARLY RETURN LANDS ON A WEAKER STANDING. A missing module, a missing
   resolver, a missing field or a thrown getter can only ever UNDERSTATE what
   this reader has. Nothing here can invent a seat, and nothing here can put a
   door on a seat the allow-list did not give one.

   THE REPAINT HOOK

   voter-hub-location.js calls window._vhBallotRerender() when the saved location
   resolves or changes. On the homepage and /ballot that name belongs to
   ballot-breakdown.js; on /me to me-desk.js; HERE to this file, claimed only if
   unclaimed, for the same reason /me claims it — an unclaimed hook means the
   resolver lands and nothing on the page notices.
   ───────────────────────────────────────────────────────────────────────────── */

(function () {
  'use strict';

  var STANDING_ID = 'pdx-voice-standing';
  var SEATS_ID = 'pdx-voice-seats';

  // The same grace the account chip runs on (shell-account-chip.js UNKNOWN_MS),
  // for the same reason and deliberately the same number: two quiet "asking"
  // states on one document that expired at different times would read as a bug.
  var GRACE_MS = 6000;

  // The fallback door, for a boot where voter-hub-location.js never landed and
  // PDXReturn is therefore absent. It is the finder's plain address with no
  // intent attached — a STRICT DEGRADATION of the real door and not a second
  // copy of how the intent is spelled. The parameter name, the allow-list and
  // the encoding live in exactly one place and this is not it.
  //
  // IT IS /find AND NOT /#who-represents-me, which is the same correction the
  // real door got: the band on the front page is where a reader READS their
  // seats and the finder is where they SET them, and sending somebody who has no
  // location to the reading surface made them parse the whole archive homepage
  // to reach a picker that then rebuilt it behind itself. The degraded door has
  // to degrade to the right PLACE, or a failed boot of the location module is
  // also a slower page.
  var HREF_FINDER_BARE = '/find';

  var _t0 = Date.now();
  var _lastSig = '';
  var _seats = [];

  function fn(f) { return typeof f === 'function'; }
  function el(id) { try { return document.getElementById(id); } catch (e) { return null; } }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function api() { try { return window.PDXVoice || null; } catch (e) { return null; } }
  function graceOver() { return (Date.now() - _t0) >= GRACE_MS; }

  // Borrowed, never written here. '' when district-voice.js has not landed, and
  // '' prints nothing rather than a sentence of this file's own invention.
  function copy(k) {
    var V = api();
    try { return (V && V.COPY && V.COPY[k]) ? String(V.COPY[k]) : ''; } catch (e) { return ''; }
  }

  // The door that SETS a location, carrying the intent to come back to this
  // address. voter-hub-location.js builds it; here() is what makes it return to
  // wherever this file is running rather than to a hard-coded page.
  function finderHref() {
    try {
      var R = window.PDXReturn;
      if (R && fn(R.finderHref) && fn(R.here)) return R.finderHref(R.here());
    } catch (e) {}
    return HREF_FINDER_BARE;
  }

  // ── A PERSON'S NAME AND ADDRESS ───────────────────────────────────────────
  // THE GATE IS THE PID, NOT THE DISPLAY RECORD — the rule who-represents-me.js,
  // voter-hub-location.js and me-desk.js all state. This document carries no
  // roster (that is the whole reason it is 28 KB and not 1.9 MB), so a name
  // usually does not resolve here at all. A pid with no display record still
  // gets a working anchor to the person's own file; what it does not get is a
  // sentence reading as "nobody", and it does not get a raw id printed as if it
  // were somebody's name.
  //
  // AND THE LOOKUP IS THE RESOLVER'S, NOT A SECOND ONE, AND IT IS ASKED FIRST.
  // window.pdxRosterRec is the read voter-hub-location.js's own roster gate uses
  // to decide whether a pid is still a person on this document — the two
  // indexes, and the retired spellings PDX_PROFILE_ALIAS has ruled are the same
  // officeholder. Asking it here is how the card that says "Sitting member" and
  // the gate that lets the seat keep its member stay one answer: a Utah State
  // House pid the resolver kept is a pid this file can name, rather than one it
  // has to describe as merely "on file".
  //
  // ORDER IS THE WHOLE OF IT. This used to ask window._pdxPersonById first and
  // `return` its answer — including its NULL. That reader is compare-table.js's,
  // it keys the bundled roster only, and on any document carrying it a pid whose
  // row is filed under a retired spelling came back null and ended the search
  // before the join was ever consulted. So the join goes first, and no lane
  // below it can end the walk by answering "nobody".
  //
  // A ROW WITHOUT A NAME IS NOT AN ANSWER EITHER. Each lane is kept only if it
  // can actually name the person; a thin row is remembered as `first` and the
  // walk carries on, so a lite record under the canonical key cannot shadow the
  // full document filed under the slug. The last lane returns whatever row was
  // seen, which is the honest answer "we hold a row for this seat and it names
  // nobody" — and seatHtml already has a sentence for exactly that.
  //
  // NO ALIAS TABLE IS READ HERE. This file knows no ids, no spellings and no
  // rulings about who is whom; the canonical-to-slug walk is the resolver's
  // single one, asked once, in lane 1.
  function named(p) {
    try { return !!(p && p.name && String(p.name).trim()); } catch (e) { return false; }
  }
  function personOf(pid) {
    if (!pid) return null;
    var first = null, r = null;
    // 1 · THE GATE'S OWN JOIN: the canonical record, or the row filed under a
    //     spelling of it that this repo has already ruled is the same person.
    try { if (fn(window.pdxRosterRec)) r = window.pdxRosterRec(pid) || null; } catch (e) { r = null; }
    if (named(r)) return r;
    if (r && !first) first = r;
    // 2 · The bundled roster's own reader, where a document carries one.
    try { if (fn(window._pdxPersonById)) r = window._pdxPersonById(pid) || null; } catch (e2) { r = null; }
    if (named(r)) return r;
    if (r && !first) first = r;
    // 3 · The raw reads, for a boot where the resolver never landed and this
    //     file is all there is.
    try { r = (window.CMP_DATA && window.CMP_DATA[pid]) || null; } catch (e3) { r = null; }
    if (named(r)) return r;
    if (r && !first) first = r;
    try { r = (window.PROFILES && window.PROFILES[pid]) || null; } catch (e4) { r = null; }
    if (named(r)) return r;
    if (r && !first) first = r;
    return first;
  }
  function personHref(pid) {
    try {
      var PL = window.PDXPersonLink;
      if (PL && fn(PL.href)) { var h = PL.href(pid); if (h) return h; }
    } catch (e) {}
    return pid ? '/p/' + encodeURIComponent(String(pid)) : '';
  }

  // ── THE DECISION ──────────────────────────────────────────────────────────
  // Reads district-voice.js and nothing else. Returns a standing and, for the
  // one standing that has earned them, the seat cards exactly as that module
  // composed them.
  function decide() {
    var out = { standing: 'unplaced', seats: [] };
    var V = api();
    if (!V || !fn(V.seatsForMe) || !fn(V.boardPath)) {
      out.standing = 'boot';
      return out;
    }
    var seats = [];
    try { seats = V.seatsForMe() || []; } catch (e) { seats = []; }
    if (!seats.length) return out;
    out.standing = 'placed';
    out.seats = seats;
    return out;
  }

  // ── THE BLOCKS ────────────────────────────────────────────────────────────
  function frameHtml() {
    var f = copy('frame');
    return f ? '<p class="pdxvr-frame">' + esc(f) + '</p>' : '';
  }

  function checkingHtml() {
    return '<div class="pdxvr-card pdxvr-card--wait" aria-live="polite">' +
      '<p class="pdxvr-line"><span class="pdxvr-dot" aria-hidden="true"></span>' +
      'Checking where you vote…</p>' +
      '</div>';
  }

  function bootHtml() {
    // A load failure, said as a load failure. Not "you have no seats" — this
    // file has no idea whether they do, and saying so would be a guess dressed
    // as a finding.
    return '<div class="pdxvr-card">' +
      '<p class="pdxvr-line">District Voice did not load on this page. Reload, ' +
      'or open a board from the seat it belongs to.</p>' +
      '</div>';
  }

  function unplacedHtml() {
    // ONE DOOR, AND IT IS AN ANCHOR. A real href to a real address, so it can be
    // copied, opened in a tab and read by anything that scrapes links — and it
    // carries the intent, so the reader who walks through it comes back here
    // instead of being left standing on the finder.
    return '<div class="pdxvr-card">' +
      '<h2 class="pdxvr-hd">We do not know where you vote</h2>' +
      '<p class="pdxvr-line">Every room here is keyed to a seat, so this page ' +
      'needs the seats you vote in. Set your location once and it lists them. ' +
      'There is no default location on this page, and we do not guess one.</p>' +
      frameHtml() +
      '<p class="pdxvr-doors">' +
        '<a class="pdxvr-door" href="' + esc(finderHref()) + '">Who Represents Me</a>' +
      '</p>' +
      '</div>';
  }

  function portraitOf(pid, p) {
    try {
      var u = p && p.photo ? String(p.photo).trim() : '';
      if (u) return u;
    } catch (e) {}
    try {
      if (pid && fn(window.pdxPortrait)) {
        var r = String(window.pdxPortrait(pid) || '').trim();
        if (r) return r;
      }
    } catch (e) {}
    try {
      if (pid && fn(window._getPhotoUrl)) {
        var g = String(window._getPhotoUrl(pid) || '').trim();
        if (g) return g;
      }
    } catch (e) {}
    try {
      var bp = window.BROWSE_PHOTOS && pid ? window.BROWSE_PHOTOS[pid] : '';
      if (bp) return String(bp).trim();
    } catch (e) {}
    return '';
  }

  function initialsOf(name, icon) {
    var parts = String(name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
    if (parts.length === 1 && parts[0].length >= 2) return parts[0].slice(0, 2).toUpperCase();
    return icon ? String(icon).trim() : '🏛';
  }

  function topicsOf(p) {
    var out = [];
    var seen = {};
    function push(val) {
      var t = String(val || '').trim();
      if (!t || t.length > 36) return;
      var k = t.toLowerCase();
      if (seen[k]) return;
      seen[k] = true;
      out.push(t);
    }
    try {
      if (p && Array.isArray(p.issues)) {
        for (var i = 0; i < p.issues.length && out.length < 3; i++) push(p.issues[i]);
      }
      if (out.length < 3 && p && Array.isArray(p.stances)) {
        for (var j = 0; j < p.stances.length && out.length < 3; j++) {
          if (p.stances[j] && p.stances[j].topic) push(p.stances[j].topic);
        }
      }
    } catch (e) {}
    return out;
  }

  // ── ONE CARD, ONE SEAT ────────────────────────────────────────────────────
  // Portrait, seat & sitting member, top conversation topics when on file, and
  // the primary door or honest empty sentence. No count, no activity dot, no
  // badge, no meter — a hallway says which rooms exist and says nothing about
  // how busy they are.
  function seatHtml(s) {
    var name = String(s && s.name ? s.name : '');
    if (!name) return '';
    var board = String(s && s.board ? s.board : '');

    var who = '';
    var pid = String(s && s.pid ? s.pid : '');
    var href = pid ? personHref(pid) : '';
    var p = href ? personOf(pid) : null;
    var label = (p && p.name) ? String(p.name) : '';
    var photo = pid ? portraitOf(pid, p) : '';
    var fbMark = initialsOf(label, p && p.icon);
    var topics = p ? topicsOf(p) : [];

    if (href) {
      who = label
        ? '<p class="pdxvr-who">Sitting member: ' +
            '<a class="pdxvr-name" href="' + esc(href) + '">' + esc(label) + '</a></p>'
        : '<p class="pdxvr-who">The member who holds this seat is on file. ' +
            '<a class="pdxvr-name" href="' + esc(href) + '">Open the person file</a></p>';
    } else {
      // "On hand", not "on the way". We hold no holder for this seat and that is
      // the whole of the sentence.
      who = '<p class="pdxvr-who">No sitting member on hand for this seat.</p>';
    }

    var avatar = photo
      ? '<span class="pdxvr-avatar" aria-hidden="true">' +
          '<img class="pdxvr-avatar-img" src="' + esc(photo) + '" alt="" loading="lazy" decoding="async" ' +
          'onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'flex\';" />' +
          '<span class="pdxvr-avatar-fb" style="display:none;">' + esc(fbMark) + '</span>' +
        '</span>'
      : '<span class="pdxvr-avatar" aria-hidden="true"><span class="pdxvr-avatar-fb">' + esc(fbMark) + '</span></span>';

    var topicHtml = '';
    if (topics.length) {
      var pills = [];
      for (var ti = 0; ti < topics.length; ti++) {
        pills.push('<span class="pdxvr-topic">' + esc(topics[ti]) + '</span>');
      }
      topicHtml = '<div class="pdxvr-topics" aria-label="Conversation topics">' + pills.join('') + '</div>';
    }

    var door;
    if (board) {
      // THE PRIMARY CONTROL, AND IT GOES TO THAT EXACT ADDRESS. The address is
      // the allow-list's, asked for by seat key; this file composes none of it.
      door = '<p class="pdxvr-doors">' +
        '<a class="pdxvr-door" href="' + esc(board) + '">' +
        esc(copy('boardOpen') || 'Open board') + '</a></p>' +
        (copy('boardRoomFor') ? '<p class="pdxvr-roomfor">' + esc(copy('boardRoomFor')) + '</p>' : '');
    } else {
      // THE EMPTY GRAMMAR. Two sentences and no shape: no door onto nothing, no
      // disabled control, no table of no rows. Both strings are
      // district-voice.js's, so the desk and the hallway say it the same way.
      door = '<p class="pdxvr-none">' + esc(copy('boardNone')) + '</p>' +
        '<p class="pdxvr-why">' + esc(copy('boardWhy')) + '</p>';
    }

    // THE SEAT LINE, IN /me's WORDS. district-voice.js's seatLine() names the
    // sitting member on a boarded seat ("State House District 16 · Trevor Lee")
    // and the line opens that board; a seat with no board keeps its plain name,
    // as text, and carries no person. A module copy without `line` degrades to
    // the plain name.
    var line = (board && s && typeof s.line === 'string' && s.line) ? String(s.line) : name;
    var chamber = board
      ? '<a class="pdxvr-chamber-a" href="' + esc(board) + '">' + esc(line) + '</a>'
      : esc(name);

    return '<li class="pdxvr-seat" data-pdxvr-board="' + (board ? 'on' : 'off') + '">' +
      '<div class="pdxvr-seat-top">' +
        avatar +
        '<div class="pdxvr-seat-info">' +
          '<p class="pdxvr-chamber">' + chamber + '</p>' +
          who + topicHtml +
        '</div>' +
      '</div>' +
      door +
      '</li>';
  }

  function seatsHtml(seats) {
    var rows = [];
    for (var i = 0; i < seats.length; i++) {
      var h = seatHtml(seats[i]);
      if (h) rows.push(h);
    }
    if (!rows.length) return '';
    return '<ul class="pdxvr-seats">' + rows.join('') + '</ul>';
  }

  function standingHtml(d) {
    if (d.standing === 'checking') return checkingHtml();
    if (d.standing === 'boot') return bootHtml();
    // The frame sentence, printed ONCE, above the cards. It is the definition of
    // what a board is and every card below it inherits it, so no card repeats it.
    if (d.standing === 'placed') return frameHtml();
    return unplacedHtml();
  }


  // ── THE VERIFY STEP, FOUND FROM THE TOP ───────────────────────────────────
  // A signed-in reader whose location is saved but whose ID and address check is
  // not done gets one short line under the intro that links to the Prove button
  // on their first board (#prove: district-composer.js scrolls to it and marks
  // it). The one fact comes from GET /api/membership's own `verified` answer,
  // read once for a real signed-in account. Nobody else sees the line, and it
  // starts nothing: the check itself is the board's existing button.
  var VERIFY_ID = 'pdx-voice-verify';
  var _verified = null;       // null = not asked / not signed in; true | false = the server's answer
  var _verifyAsked = false;
  function authUser() {
    try {
      var a = (typeof auth !== 'undefined' && auth) ? auth
        : (window.firebase && fn(window.firebase.auth) ? window.firebase.auth() : null);
      var u = a && a.currentUser;
      return (u && u.isAnonymous !== true && fn(u.getIdToken)) ? u : null;
    } catch (e) { return null; }
  }
  function askVerified() {
    if (_verifyAsked || !fn(window.fetch)) return;
    var u = authUser();
    if (!u) return;
    _verifyAsked = true;
    Promise.resolve(u.getIdToken()).then(function (t) {
      if (!t) throw new Error('no token');
      return fetch('/api/membership', { headers: { 'Accept': 'application/json', 'Authorization': 'Bearer ' + t }, cache: 'no-store' });
    }).then(function (res) { return res.ok ? res.json() : null; }).then(function (d) {
      if (d && d.signedIn === true) { _verified = !!d.verified; paintVerify(); }
      else _verifyAsked = false;
    }).catch(function () { _verifyAsked = false; });
  }
  function paintVerify() {
    var host = el(VERIFY_ID);
    if (!host) return;
    var href = '';
    for (var i = 0; i < _seats.length; i++) {
      if (_seats[i] && _seats[i].board) { href = String(_seats[i].board) + '#prove'; break; }
    }
    if (_verified === false && href) {
      host.innerHTML = 'Next step: <a href="' + esc(href) + '">verify you live there</a> so your voice counts on your board.';
      host.hidden = false;
    } else {
      host.innerHTML = '';
      host.hidden = true;
    }
  }

  // ── PAINT ─────────────────────────────────────────────────────────────────
  // Two hosts, one signature. The signature is every field that can appear on
  // the page, so an unchanged answer never rewrites the DOM — and a card that
  // gains a board, a member or a district number is a different signature and
  // does.
  function sigOf(d) {
    var parts = [d.standing];
    for (var i = 0; i < d.seats.length; i++) {
      var s = d.seats[i] || {};
      var rp = s.pid ? personOf(s.pid) : null;
      parts.push([s.key, s.name, s.line, s.seatKey, s.pid, s.board, rp ? portraitOf(s.pid, rp) : '', rp ? topicsOf(rp).join(',') : ''].join('~'));
    }
    return parts.join('|');
  }

  function paint() {
    var d = decide();

    // The two standings that mean "we have nothing for you" are held back until
    // the grace window closes, because before it closes they are not answers —
    // they are the absence of one.
    if ((d.standing === 'unplaced' || d.standing === 'boot') && !graceOver()) {
      d = { standing: 'checking', seats: [] };
    }

    var sig = sigOf(d);
    if (sig !== _lastSig) {
      var host = el(STANDING_ID);
      if (host) {
        try {
          host.innerHTML = standingHtml(d);
          host.setAttribute('data-pdxvr-standing', d.standing);
        } catch (e) {}
      }
      var seatHost = el(SEATS_ID);
      if (seatHost) {
        try { seatHost.innerHTML = seatsHtml(d.seats); } catch (e2) {}
      }
      _lastSig = sig;
      _seats = d.seats;
      paintVerify();
    }
    if (d.standing === 'placed') askVerified();
    return d.standing;
  }

  // ── WHEN IT RUNS ──────────────────────────────────────────────────────────
  // A bounded schedule, not a poll: the deferred resolver and the deferred SDK
  // both land inside the first few seconds, and the last tick sits just past the
  // grace window so the quiet "checking" state is always replaced by a real one.
  // Every tick runs — unlike the board this page used to mount, a hallway has no
  // half-typed take to protect, and the seat list can still change after the
  // first paint when the roster merges a member's display record.
  var TICKS = [0, 400, 1200, 2500, 4000, GRACE_MS + 120];

  function schedule() {
    for (var i = 0; i < TICKS.length; i++) {
      (function (ms) {
        setTimeout(function () { try { paint(); } catch (e) {} hookRoster(); }, ms);
      })(TICKS[i]);
    }
  }

  // ── AND THE REPAINT WHEN THE ROSTER LANDS ─────────────────────────────────
  // The schedule above ends a few seconds in, and on this document the roster
  // every seat name comes from is the LIVE Firestore index — paged, behind an
  // auth handshake, and on a cold private window slower than the whole
  // schedule. The U.S. House card is the one that shows it: its pid comes from
  // window._pdxUsHouseSeat(), a walk OVER that roster, so a card painted before
  // the roster arrived has no pid at all and printed "No sitting member on hand
  // for this seat" above a board door whose board names the member. The legislative
  // cards read a district table that is on the page from the start, which is
  // why only the congressional card stayed empty.
  //
  // So the hallway takes the subscription /me's desk already takes: the
  // resolver's own pdxRosterReady(), which announces once, as soon as the
  // roster has rows. One announcement is the FIRST page of a paged index, not
  // the last, so it starts a short bounded tail that ends on the first paint
  // after the loader reports it is done (or at the tail's end, whichever comes
  // first). The seat list is the resolver's and the name is the gate's; this
  // only asks them again once there is something to answer from.
  var ROSTER_TAIL = [0, 600, 1500, 3000, 6000, 12000, 20000, 30000];
  var _rosterHooked = false, _rosterSettled = false;
  function rosterDone() {
    var s = '';
    try { s = String(window._pdxRosterState || ''); } catch (e) {}
    return s === 'done' || s === 'error';
  }
  function afterRoster() {
    for (var i = 0; i < ROSTER_TAIL.length; i++) {
      (function (ms) {
        setTimeout(function () {
          if (_rosterSettled) return;
          var done = rosterDone();
          try { paint(); } catch (e) {}
          if (done) _rosterSettled = true;
        }, ms);
      })(ROSTER_TAIL[i]);
    }
  }
  function hookRoster() {
    if (_rosterHooked || !fn(window.pdxRosterReady)) return;
    _rosterHooked = true;
    try { window.pdxRosterReady(afterRoster); } catch (e) { _rosterHooked = false; }
  }

  function ensureCardStyles() {
    try {
      if (typeof document === 'undefined' || !document.head || document.getElementById('pdxvr-ui-css')) return;
      var st = document.createElement('style');
      st.id = 'pdxvr-ui-css';
      st.textContent =
        '.pdxvr-seat{background:linear-gradient(160deg,rgba(22,34,62,.86),rgba(14,22,41,.9));transition:border-color 140ms ease}' +
        '.pdxvr-seat[data-pdxvr-board="on"]{border-color:rgba(91,155,255,.36)}' +
        '.pdxvr-seat[data-pdxvr-board="on"]:hover{border-color:rgba(127,178,255,.6)}' +
        '.pdxvr-seat-top{display:flex;align-items:flex-start;gap:.85rem}' +
        '.pdxvr-avatar{width:3.15rem;height:3.15rem;flex:0 0 auto;border-radius:50%;overflow:hidden;border:2px solid rgba(245,200,66,.38);background:rgba(15,25,48,.95);display:flex;align-items:center;justify-content:center}' +
        '.pdxvr-avatar-img{width:100%;height:100%;object-fit:cover;display:block}' +
        '.pdxvr-avatar-fb{width:100%;height:100%;display:flex;align-items:center;justify-content:center;font:700 .95rem/1 "Barlow Condensed","Barlow",sans-serif;letter-spacing:.04em;color:#f5c842}' +
        '.pdxvr-seat-info{min-width:0;flex:1 1 auto}' +
        '.pdxvr-topics{display:flex;flex-wrap:wrap;gap:.35rem;margin:0 0 .65rem}' +
        '.pdxvr-topic{display:inline-flex;align-items:center;padding:.18rem .55rem;border-radius:999px;border:1px solid rgba(245,200,66,.26);background:rgba(245,200,66,.09);font:600 .74rem/1.2 "Barlow",sans-serif;color:#e9d59c}' +
        '.pdxvr-seat[data-pdxvr-board="on"] .pdxvr-door{padding:.54rem 1.05rem;border-color:rgba(127,178,255,.62);background:linear-gradient(135deg,#2563eb,#1d4ed8);color:#fff;box-shadow:0 6px 16px -6px rgba(37,99,235,.55)}' +
        '.pdxvr-seat[data-pdxvr-board="on"] .pdxvr-door:hover,.pdxvr-seat[data-pdxvr-board="on"] .pdxvr-door:focus-visible{background:linear-gradient(135deg,#3b82f6,#2563eb);border-color:#93c5fd;color:#fff}';
      document.head.appendChild(st);
    } catch (e) {}
  }

  function boot() {
    ensureCardStyles();
    try { paint(); } catch (e) {}
    hookRoster();
    schedule();
    try {
      var a = (typeof auth !== 'undefined' && auth) ? auth : null;
      if (a && fn(a.onAuthStateChanged)) a.onAuthStateChanged(function () { _verifyAsked = false; _verified = null; paintVerify(); try { paint(); } catch (e) {} });
    } catch (e) {}
  }

  // THE RESOLVER'S HOOK, CLAIMED HERE. See the header. Guarded so a future owner
  // on this document cannot be silently overwritten by this file.
  if (!fn(window._vhBallotRerender)) {
    window._vhBallotRerender = function () { try { paint(); } catch (e) {} };
  }

  // Exposed for the suite and for nothing else: the standing as a word and the
  // cards as data, both from the same function that paints them, so a test never
  // has to read the DOM to learn which seats this reader was shown.
  window.PDXVoiceRoom = {
    STANDING_ID: STANDING_ID,
    SEATS_ID: SEATS_ID,
    GRACE_MS: GRACE_MS,
    decide: decide,
    paint: paint,
    seatHtml: seatHtml,
    seatsHtml: seatsHtml,
    standing: function () { return _lastSig.split('|')[0] || ''; },
    seats: function () { return _seats.slice(); }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

(function () {
  'use strict';
  // District Voice first-visit welcome (Dec 18, 2026). Shown once on a reader's
  // first visit to /voice: joining the people in District Voice is free for
  // everyone, and the optional $20/yr Membership lifts the daily limits and
  // supports the platform. Same dialog shape as district-room.js and
  // first-visit-coach.js (role=dialog, aria-modal, labelled title, close by x,
  // Escape or backdrop, focus to the title and back). Dismissal is remembered
  // in ONE localStorage key, pdx_voice_welcome_seen. It waits while the
  // site-wide coach or another visible dialog is open, and while the coach is
  // still due this visit; past MAX_WAIT_MS it stands down for this visit
  // without writing its key. Kept out of voice.html, which has a 16 KB gzip budget.
  var KEY = 'pdx_voice_welcome_seen';
  var ROOT_ID = 'pdx-voice-welcome';
  var COACH_ID = 'pdx-first-visit-coach';
  var COACH_KEY = 'pdx_coach_seen';
  var COACH_SESSION = 'pdx_coach_visit';
  var COACH_MAX_SHOWS = 5;
  var DELAY_MS = 1500;
  var COACH_DUE_MS = 10000;
  var RETRY_MS = 1000;
  var MAX_WAIT_MS = 60000;
  var CSS = [
    '#pdx-voice-welcome{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;padding:1rem;background:rgba(3,7,18,0.62);}',
    '#pdx-voice-welcome .pdxvw-panel{position:relative;width:100%;max-width:27rem;max-height:92vh;overflow-y:auto;padding:1.4rem 1.35rem 1.25rem;border:1px solid rgba(245,200,66,0.32);border-top:3px solid #f5c842;border-radius:1rem;background:#111a2e;box-shadow:0 28px 70px rgba(0,0,0,0.7);color:#dbe6f7;font-family:\'Barlow\',system-ui,sans-serif;}',
    '#pdx-voice-welcome .pdxvw-x{position:absolute;top:0.7rem;right:0.7rem;width:36px;height:36px;border:1px solid rgba(255,255,255,0.1);border-radius:0.7rem;background:rgba(255,255,255,0.05);font:400 1.35rem/1 \'Barlow\',system-ui,sans-serif;color:#9fb4d4;cursor:pointer;}',
    '#pdx-voice-welcome .pdxvw-x:hover{color:#fff;background:rgba(255,255,255,0.1);}',
    '#pdx-voice-welcome .pdxvw-kick{margin:0 2.5rem 0.35rem 0;font:700 0.78rem/1.2 \'Barlow Condensed\',\'Barlow\',sans-serif;letter-spacing:0.18em;text-transform:uppercase;color:#f5c842;}',
    '#pdx-voice-welcome .pdxvw-title{margin:0 2.5rem 0.9rem 0;font:400 1.9rem/1.05 \'Bebas Neue\',\'Barlow Condensed\',sans-serif;letter-spacing:0.04em;color:#fff;outline:none;}',
    '#pdx-voice-welcome .pdxvw-rows{display:grid;gap:0.6rem;margin:0 0 1rem;}',
    '#pdx-voice-welcome .pdxvw-row{padding:0.75rem 0.85rem;border:1px solid rgba(127,178,255,0.18);border-left:3px solid #7fb2ff;border-radius:0.7rem;background:rgba(18,27,48,0.8);}',
    '#pdx-voice-welcome .pdxvw-row--member{border-color:rgba(245,200,66,0.28);border-left-color:#f5c842;background:rgba(26,22,8,0.5);}',
    '#pdx-voice-welcome .pdxvw-row h3{margin:0 0 0.25rem;font:700 0.98rem/1.3 \'Barlow\',system-ui,sans-serif;color:#eef4ff;}',
    '#pdx-voice-welcome .pdxvw-row--member h3{color:#fad96a;}',
    '#pdx-voice-welcome .pdxvw-row p{margin:0;font:400 0.92rem/1.5 \'Barlow\',system-ui,sans-serif;color:#b6c6de;}',
    '#pdx-voice-welcome .pdxvw-acts{display:flex;flex-wrap:wrap;align-items:center;gap:0.6rem 1rem;}',
    '#pdx-voice-welcome .pdxvw-ok{min-height:44px;padding:0 1.3rem;border:0;border-radius:0.7rem;background:linear-gradient(90deg,#f5c842,#fad96a);color:#0a0f1e;font:800 0.9rem/1 \'Barlow Condensed\',\'Barlow\',sans-serif;letter-spacing:0.1em;text-transform:uppercase;cursor:pointer;}',
    '#pdx-voice-welcome .pdxvw-link{font:600 0.92rem/1.4 \'Barlow\',system-ui,sans-serif;color:#f5c842;text-decoration:underline;text-underline-offset:3px;}',
    '#pdx-voice-welcome .pdxvw-link:hover{color:#fad96a;}',
    '#pdx-voice-welcome button:focus-visible,#pdx-voice-welcome a:focus-visible{outline:2px solid #fad96a;outline-offset:3px;}',
    '@media (max-width:479px){#pdx-voice-welcome{align-items:flex-end;padding:0.5rem;}#pdx-voice-welcome .pdxvw-title{font-size:1.65rem;}}'
  ].join('');
  var d = document, root = null, returnFocus = null, started = Date.now();

  function seen() { try { return !!window.localStorage.getItem(KEY); } catch (e) { return true; } }
  function remember() { try { window.localStorage.setItem(KEY, '1'); } catch (e) {} }

  function visible(n) {
    try {
      if (!n || n.hidden) return false;
      var cs = window.getComputedStyle ? window.getComputedStyle(n) : null;
      if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0)) return false;
      var r = n.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0;
    } catch (e) { return false; }
  }
  function otherDialogOpen() {
    if (visible(d.getElementById(COACH_ID))) return true;
    var list = [];
    try { list = d.querySelectorAll('[aria-modal="true"]:not([hidden]), dialog[open], #modal-overlay, .pdx-map-overlay'); } catch (e) {}
    for (var i = 0; i < list.length; i++) if (list[i].id !== ROOT_ID && visible(list[i])) return true;
    return false;
  }
  function coachDue() {
    if (Date.now() - started > COACH_DUE_MS) return false;
    try { if (window.sessionStorage.getItem(COACH_SESSION)) return false; } catch (e) {}
    try { var A = window.PDXAuth; if (A && A.state === 'in') return false; } catch (e) {}
    var raw = null;
    try { raw = window.localStorage.getItem(COACH_KEY); } catch (e) { raw = null; }
    if (!raw) return true;
    var o = null;
    try { o = JSON.parse(raw); } catch (e) { o = null; }
    if (!o || typeof o !== 'object' || o.v !== 3) return COACH_MAX_SHOWS > 1;
    return !o.never && (parseInt(o.shows, 10) || 0) < COACH_MAX_SHOWS;
  }

  function close() {
    if (!root) return;
    remember();
    d.removeEventListener('keydown', onKey);
    try { if (root.parentNode) root.parentNode.removeChild(root); } catch (e) {}
    root = null;
    try { if (returnFocus && returnFocus.focus) returnFocus.focus(); } catch (e) {}
    returnFocus = null;
  }
  function onKey(e) { if (e && (e.key === 'Escape' || e.key === 'Esc')) close(); }

  function open() {
    if (root || seen() || !d.body) return;
    if (!d.getElementById('pdx-voice-welcome-css')) {
      var st = d.createElement('style');
      st.id = 'pdx-voice-welcome-css';
      st.textContent = CSS;
      (d.head || d.body).appendChild(st);
    }
    root = d.createElement('div');
    root.id = ROOT_ID;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'pdx-voice-welcome-title');
    root.setAttribute('aria-describedby', 'pdx-voice-welcome-free');
    root.innerHTML =
      '<div class="pdxvw-panel">' +
        '<button type="button" class="pdxvw-x" data-pdxvw-close="1" aria-label="Close">&times;</button>' +
        '<p class="pdxvw-kick">District Voice</p>' +
        '<h2 class="pdxvw-title" id="pdx-voice-welcome-title" tabindex="-1">Welcome to District Voice</h2>' +
        '<div class="pdxvw-rows">' +
          '<div class="pdxvw-row"><h3>Free for everyone</h3>' +
            '<p id="pdx-voice-welcome-free">Joining the people in District Voice is free for everyone. Read every board, and once you are verified as a resident of your seat, your voice counts there.</p></div>' +
          '<div class="pdxvw-row pdxvw-row--member"><h3>Optional: Membership, $20/yr</h3>' +
            '<p>Membership is optional. For $20 a year it lifts the daily limits and supports the platform. It never buys a voice.</p></div>' +
        '</div>' +
        '<div class="pdxvw-acts">' +
          '<button type="button" class="pdxvw-ok" data-pdxvw-close="1">Got it</button>' +
          '<a class="pdxvw-link" href="/me#membership" data-pdxvw-close="1">See what Membership includes &rarr;</a>' +
        '</div>' +
      '</div>';
    root.addEventListener('click', function (ev) {
      var t = ev.target;
      if (t === root) { close(); return; }
      while (t && t !== root) {
        if (t.getAttribute && t.getAttribute('data-pdxvw-close')) { close(); return; }
        t = t.parentNode;
      }
    });
    d.addEventListener('keydown', onKey);
    try { returnFocus = d.activeElement || null; } catch (e) { returnFocus = null; }
    d.body.appendChild(root);
    try { var h = d.getElementById('pdx-voice-welcome-title'); if (h && h.focus) h.focus({ preventScroll: true }); } catch (e) {}
  }

  function attempt(waited) {
    if (seen()) return;
    if ((otherDialogOpen() || coachDue()) && waited < MAX_WAIT_MS) {
      setTimeout(function () { attempt(waited + RETRY_MS); }, RETRY_MS);
      return;
    }
    if (otherDialogOpen() || coachDue()) return;
    open();
  }
  function bootWelcome() { if (seen()) return; setTimeout(function () { attempt(0); }, DELAY_MS); }
  if (!window.__PDX_VOICE_DOC) return;
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', bootWelcome);
  else bootWelcome();

  window.addEventListener('storage', function (e) { if (e && e.key === KEY && e.newValue) close(); });
})();
