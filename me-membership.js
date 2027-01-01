/* ─────────────────────────────────────────────────────────────────────────────
   /me — MEMBERSHIP, ONE CONTROL
   ─────────────────────────────────────────────────────────────────────────────
   The block's two notes are static in me.html (#pdx-me-membership): a room is
   only the people who live in the seat, and membership is not residency and
   opens no seat. Everything that depends on WHO IS LOOKING is painted here from
   GET /api/membership's own answer, so a reader sees only the lines for their
   state: signed out, signed in and not verified, signed in and verified, or
   member. A member never sees the $3 offer, and a verified reader never does
   either. This file paints those lines and the one control under them:

     signed out      the sign-in line, no button
     signed in       "Become a member — $20 a year" → POST /api/membership →
                     Stripe Checkout, which returns to /me
     member          the active line, no button

   ?membership=returned|cancelled is Stripe's return; it prints one line and
   then asks the server again, because only the signed webhook turns the flag
   on and that can land a few seconds after the reader does.

   THE ONE-TIME CHECK (#pdx-me-verify-act). For a signed-in account that is
   not a member and whose check is not done: "Pay $3 once for the ID and
   address check, includes 3 tries" → POST /api/membership { kind: "verify" }
   → Stripe Checkout, back to /me?verify=paid. With starts already bought it
   says how many are left; with no one-time price configured it says checkout
   is not available. A member sees nothing here: the year includes the check.

   It never writes a flag, never claims residency, and paying opens no seat.
   ───────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  var API = '/api/membership';
  var ROOMS_HREF = '/voice';
  var COPY = {
    checking: 'Checking membership…',
    signedOut: 'Reading stays free for everyone. Sign in to become a member or to check that you live in your district.',
    // The lines for each signed-in state.
    freeUnverified: 'Reading stays free for everyone. A verified resident gets 3 comments and 5 poll votes a day on that seat. $20 a year removes the cap.',
    freeVerified: 'Reading stays free for everyone. You get 3 comments and 5 poll votes a day on your verified seat. $20 a year removes the cap.',
    coverage: 'One ID and address check covers every board seat your saved location names.',
    memberUnverified: 'Membership includes the ID and address check. Start it from District Voice above, with Verify where you live.',
    verifyOffer: 'Membership includes the ID and address check and lifts the daily cap. Not ready for the year? You can pay $3 once for just the ID and address check. That includes 3 tries, and the daily cap stays on.',
    join: 'Become a member — $20 a year',
    rooms: 'See your district rooms',
    joining: 'Opening checkout…',
    active: 'You are a member. The daily cap is off on every seat you are verified for.',
    returned: 'Thanks. Your membership turns on as soon as Stripe confirms the payment.',
    cancelled: 'Checkout was cancelled. Nothing was charged.',
    unavailable: 'Membership checkout is not available right now.',
    // The one-time check.
    verifyPay: 'Pay $3 once for the ID and address check, includes 3 tries',
    verifyOpening: 'Opening checkout…',
    verifyDone: 'Your ID and address check is done.',
    verifyTriesA: 'You have ',
    verifyTriesB: ' left for the ID and address check. Go to your district room and press Prove you live here.',
    verifyOff: "Verification checkout isn't available right now. Please try again later.",
    verifyPaid: 'Thanks for paying. Your 3 tries turn on as soon as Stripe confirms, which can take a minute.',
    verifyCancelled: 'Checkout was cancelled. Nothing was charged.'
  };

  function fn(v) { return typeof v === 'function'; }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function authObj() {
    try {
      return (typeof auth !== 'undefined' && auth) ? auth
        : (window.firebase && fn(window.firebase.auth) ? window.firebase.auth() : null);
    } catch (e) { return null; }
  }
  function tokenUser() {
    try {
      var a = authObj();
      var u = a && a.currentUser;
      return (u && u.isAnonymous !== true && fn(u.getIdToken)) ? u : null;
    } catch (e) { return null; }
  }
  // The SDK loads after the desk now, so on a cold load nobody has answered
  // who is signed in. Until someone has, the control says it is checking —
  // never "Sign in", which would be a claim about a session not yet read.
  function authKnown() {
    try {
      var A = window.PDXAuth;
      return !A || !!A.known || !!tokenUser();
    } catch (e) { return true; }
  }
  function bearer() {
    var u = tokenUser();
    if (!u) return Promise.resolve(null);
    try {
      return Promise.resolve(u.getIdToken()).then(function (t) { return t || null; }, function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  function call(method) {
    return bearer().then(function (t) {
      if (!t) return { ok: false, status: 403, data: { signedIn: false } };
      return fetch(API, {
        method: method,
        headers: { 'Accept': 'application/json', 'Authorization': 'Bearer ' + t },
        cache: 'no-store'
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (d) {
          return { ok: res.ok, status: res.status, data: d || {} };
        });
      });
    }).catch(function () { return { ok: false, status: 0, data: {} }; });
  }

  var _host = null;
  var _vhost = null;
  var _v = { verified: false, tries: 0, checkout: false };
  var _vbusy = false;
  var _vstatus = '';
  var _vback = '';   // 'paid' | 'cancelled' — Stripe's return, copy only
  var _state = { signedIn: false, member: false };
  var _known = false;
  var _busy = false;
  var _status = '';
  var _returned = '';

  function paint() {
    if (!_host) return;
    var html = '';
    if (_returned === 'returned' && !_state.member) html += '<p class="pdxmm-status" role="status">' + esc(COPY.returned) + '</p>';
    if (_returned === 'cancelled') html += '<p class="pdxmm-status" role="status">' + esc(COPY.cancelled) + '</p>';
    if (!_known) {
      html += '<p class="pdxmm-note" role="status">' + esc(COPY.checking) + '</p>';
    } else if (_state.member) {
      html += '<p class="pdxmm-active">' + esc(COPY.active) + '</p>';
      html += '<p class="pdxmm-note">' + esc(_v.verified ? COPY.verifyDone : COPY.memberUnverified) + '</p>';
    } else if (!_state.signedIn) {
      html += '<p class="pdxmm-line">' + esc(COPY.signedOut) + '</p>';
    } else {
      // THE LINES FOR THIS STATE, THEN THE PRIMARY CONTROL and the district rooms one line under it.
      html += '<p class="pdxmm-line" data-pdxmm-state="' + (_v.verified ? 'verified' : 'unverified') + '">' +
        esc(_v.verified ? COPY.freeVerified : COPY.freeUnverified) + '</p>' +
        '<p class="pdxmm-line">' + esc(COPY.coverage) + '</p>';
      html += '<button type="button" class="pdxmm-join pdxmm-join--primary" data-pdxmm-join="1"' + (_busy ? ' disabled' : '') + '>' +
        esc(_busy ? COPY.joining : COPY.join) + '</button>' +
        '<p class="pdxmm-rooms" data-pdxmm-rooms="1"><a href="' + esc(ROOMS_HREF) + '">' + esc(COPY.rooms) + '</a></p>';
    }
    if (_status) html += '<p class="pdxmm-status" role="status">' + esc(_status) + '</p>';
    _host.innerHTML = html;
    paintVerify();
  }

  // THE ONE-TIME CHECK'S CONTROL, under the year's.
  function paintVerify() {
    if (!_vhost) return;
    var html = '';
    if (_vback === 'paid' && !_v.verified) html += '<p class="pdxmm-status" role="status">' + esc(COPY.verifyPaid) + '</p>';
    if (_vback === 'cancelled') html += '<p class="pdxmm-status" role="status">' + esc(COPY.verifyCancelled) + '</p>';
    // Only a signed-in reader who is not a member sees anything here. Verified
    // readers get the done line; the $3 offer is for unverified free readers only.
    if (_known && _state.signedIn && !_state.member && _v.verified) {
      html += '<p class="pdxmm-note">' + esc(COPY.verifyDone) + '</p>';
    } else if (_known && _state.signedIn && !_state.member) {
      if (_v.tries > 0) {
        html += '<p class="pdxmm-note" data-pdxmm-verify-tries="1">' + esc(COPY.verifyTriesA + _v.tries +
          (_v.tries === 1 ? ' try' : ' tries') + COPY.verifyTriesB) + '</p>' +
          '<p class="pdxmm-rooms"><a href="' + esc(ROOMS_HREF) + '">' + esc(COPY.rooms) + '</a></p>';
      } else if (!_v.checkout) {
        html += '<p class="pdxmm-note" data-pdxmm-verify-off="1">' + esc(COPY.verifyOff) + '</p>';
      } else {
        html += '<p class="pdxmm-line" data-pdxmm-verify-line="1">' + esc(COPY.verifyOffer) + '</p>' +
          '<button type="button" class="pdxmm-join" data-pdxmm-verify="1"' + (_vbusy ? ' disabled' : '') + '>' +
          esc(_vbusy ? COPY.verifyOpening : COPY.verifyPay) + '</button>';
      }
    }
    if (_vstatus) html += '<p class="pdxmm-status" role="status">' + esc(_vstatus) + '</p>';
    _vhost.innerHTML = html;
  }

  function payForCheck() {
    if (_vbusy) return;
    _vbusy = true; _vstatus = ''; paintVerify();
    bearer().then(function (t) {
      if (!t) return { ok: false, status: 403, data: {} };
      return fetch(API, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t },
        cache: 'no-store',
        body: JSON.stringify({ kind: 'verify', return: '/me' })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, status: res.status, data: d || {} }; });
      });
    }).catch(function () { return { ok: false, status: 0, data: {} }; }).then(function (res) {
      _vbusy = false;
      var url = res.ok && res.data && typeof res.data.url === 'string' ? res.data.url : '';
      if (/^https:\/\/checkout\.stripe\.com\//.test(url)) { if (window.__pdxNative && window.__pdxNative.isNative()) { window.__pdxNative.openWebsiteMembership(url); return; } window.location.assign(url); return; }
      if (res.ok && res.data && res.data.message) { _vstatus = res.data.message; load(); return; }
      _vstatus = (res.data && res.data.error) || COPY.verifyOff;
      paintVerify();
    });
  }

  // The desk's District Voice card needs one fact from this answer: is the ID
  // and address check done. It asks state() and repaints on this event; it
  // never calls the API itself.
  function state() {
    return { known: _known, signedIn: !!_state.signedIn, member: !!_state.member, verified: !!_v.verified, tries: _v.tries };
  }
  function announce() {
    try { window.dispatchEvent(new CustomEvent('pdx-membership-change')); } catch (e) {}
  }

  function load() {
    if (!authKnown()) { paint(); return Promise.resolve(_state); }
    return call('GET').then(function (res) {
      var d = res.data || {};
      _known = true;
      _state = { signedIn: !!(res.ok && d.signedIn), member: !!(res.ok && d.member) };
      _v = {
        verified: !!(res.ok && d.verified),
        tries: res.ok && Number(d.verifyTries) > 0 ? Math.floor(Number(d.verifyTries)) : 0,
        checkout: !!(res.ok && d.verifyCheckout)
      };
      paint();
      announce();
      return _state;
    });
  }

  function join() {
    if (_busy) return;
    _busy = true; _status = ''; paint();
    call('POST').then(function (res) {
      _busy = false;
      var url = res.ok && res.data && typeof res.data.url === 'string' ? res.data.url : '';
      if (/^https:\/\/checkout\.stripe\.com\//.test(url)) { if (window.__pdxNative && window.__pdxNative.isNative()) { window.__pdxNative.openWebsiteMembership(url); return; } window.location.assign(url); return; }
      if (res.ok && res.data && res.data.member) { _state.member = true; paint(); return; }
      _status = (res.data && res.data.error) || COPY.unavailable;
      paint();
    });
  }

  function boot() {
    _host = document.getElementById('pdx-me-membership-act');
    if (!_host) return;
    _vhost = document.getElementById('pdx-me-verify-act');
    try {
      var q = new URLSearchParams(window.location.search).get('membership');
      if (q === 'returned' || q === 'cancelled') _returned = q;
      var vq = new URLSearchParams(window.location.search).get('verify');
      if (vq === 'paid' || vq === 'cancelled') _vback = vq;
    } catch (e) {}
    if (_vhost) {
      _vhost.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('[data-pdxmm-verify]') : null;
        if (t) payForCheck();
      });
    }
    _host.addEventListener('click', function (e) {
      var t = e.target && e.target.closest ? e.target.closest('[data-pdxmm-join]') : null;
      if (t) join();
    });
    paint();
    load();
    if (_returned === 'returned') {
      [5000, 15000, 40000].forEach(function (ms) {
        setTimeout(function () { if (!_state.member) load(); }, ms);
      });
    }
    if (_vback === 'paid') {
      [5000, 15000, 40000].forEach(function (ms) {
        setTimeout(function () { if (!_v.tries && !_v.verified) load(); }, ms);
      });
    }
    try {
      var a = authObj();
      if (a && fn(a.onAuthStateChanged)) a.onAuthStateChanged(function () { load(); });
    } catch (e) {}
  }

  window.PDXMembership = { COPY: COPY, load: load, state: state };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
