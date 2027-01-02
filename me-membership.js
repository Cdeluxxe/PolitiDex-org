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
  var BASE_MEMBERSHIP_LABEL = 'Membership';
  var ULTRA_MEMBERSHIP_LABEL = 'Grand Jury';
  var ULTRA_MEMBERSHIP_FULL = 'Grand Jury \u00b7 Ultra membership';
  var CREDIT_DISCLOSURE = 'Voice replies use 2 credits, text replies use 1.';
  var CREDIT_PACKS = [
    { id: 'pack_250', credits: 250, price: '$3.30', label: '250 credits' },
    { id: 'pack_500', credits: 500, price: '$5.50', label: '500 credits' },
    { id: 'pack_1200', credits: 1200, price: '$11', label: '1,200 credits' }
  ];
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
    active: 'You are on ' + BASE_MEMBERSHIP_LABEL + ' ($20/year). The daily District Voice cap is off on every seat you are verified for, and Compass gives you 35 credits a week (unused credits carry over one week, up to 70; 150 a month max). ' + CREDIT_DISCLOSURE,
    activeUltra: 'You are on ' + ULTRA_MEMBERSHIP_FULL + ' ($50/year). The daily District Voice cap is off, and Compass gives you 100 credits a day (700 a month). ' + CREDIT_DISCLOSURE,
    ultraJoin: 'Join ' + ULTRA_MEMBERSHIP_FULL + ' — $50 a year',
    ultraUpgrade: 'Upgrade to ' + ULTRA_MEMBERSHIP_FULL + ' — $50 a year',
    ultraComingSoon: ULTRA_MEMBERSHIP_FULL + ' ($50/yr) — Coming soon',
    packComingSoon: 'Coming soon',
    creditsPaid: 'Thanks for your top-off. Your credit pack turns on as soon as Stripe confirms the payment.',
    creditsCancelled: 'Credit pack checkout was cancelled. Nothing was charged.',
    creditsUnavailable: 'Credit pack checkout is not available right now.',
    creditsSignedOut: 'Sign in to join ' + ULTRA_MEMBERSHIP_FULL + ' or add non-expiring Compass credit packs.',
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
  var _chost = null;
  var _v = { verified: false, tries: 0, checkout: false };
  var _vbusy = false;
  var _vstatus = '';
  var _vback = '';   // 'paid' | 'cancelled' — Stripe's return, copy only
  var _c = { credits: 0, ultraCheckout: false, packCheckout: { pack_250: false, pack_500: false, pack_1200: false } };
  var _cbusy = '';
  var _cstatus = '';
  var _cback = '';   // 'paid' | 'cancelled' — Stripe's return, copy only
  var _state = { signedIn: false, member: false, tier: 'free' };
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
      html += '<p class="pdxmm-active">' + esc(_state.tier === 'ultra' ? COPY.activeUltra : COPY.active) + '</p>';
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
    paintCompassPacks();
    paintVerify();
  }

  function paintCompassPacks() {
    if (!_chost) return;
    var html = '';
    if (_cback === 'paid') html += '<p class="pdxmm-status" role="status">' + esc(COPY.creditsPaid) + '</p>';
    if (_cback === 'cancelled') html += '<p class="pdxmm-status" role="status">' + esc(COPY.creditsCancelled) + '</p>';
    if (!_known) {
      html += '<p class="pdxmm-note" role="status">' + esc(COPY.checking) + '</p>';
    } else if (!_state.signedIn) {
      html += '<p class="pdxmm-line">' + esc(COPY.creditsSignedOut) + '</p>';
    } else {
      html += '<p class="pdxmm-credit-bal" data-pdxmm-credit-bal="1"><strong>Account credit balance:</strong> ' +
        esc(String(_c.credits)) + ' ' + (_c.credits === 1 ? 'credit' : 'credits') +
        ' <span class="pdxmm-cell-note">(' + esc(CREDIT_DISCLOSURE) + ')</span></p>';
      if (_state.tier !== 'ultra') {
        if (_c.ultraCheckout) {
          var uLabel = _state.member ? COPY.ultraUpgrade : COPY.ultraJoin;
          html += '<button type="button" class="pdxmm-join pdxmm-join--ultra" data-pdxmm-ultra="1"' + (_cbusy === 'ultra' ? ' disabled' : '') + '>' +
            esc(_cbusy === 'ultra' ? COPY.joining : uLabel) + '</button>';
        } else {
          html += '<button type="button" class="pdxmm-join pdxmm-join--soon" data-pdxmm-ultra-soon="1" disabled aria-disabled="true">' +
            esc(COPY.ultraComingSoon) + '</button>';
        }
      }
      html += '<div class="pdxmm-pack-grid">';
      for (var i = 0; i < CREDIT_PACKS.length; i++) {
        var pk = CREDIT_PACKS[i];
        var ready = !!(_c.packCheckout && _c.packCheckout[pk.id]);
        html += '<div class="pdxmm-pack-card" data-pdxmm-pack-card="' + esc(pk.id) + '">' +
          '<div class="pdxmm-pack-title">' + esc(pk.label) + '</div>' +
          '<div class="pdxmm-pack-price">' + esc(pk.price) + ' · never expires</div>';
        if (ready) {
          html += '<button type="button" class="pdxmm-join pdxmm-pack-btn" data-pdxmm-pack="' + esc(pk.id) + '"' + (_cbusy === pk.id ? ' disabled' : '') + '>' +
            esc(_cbusy === pk.id ? COPY.joining : ('Buy ' + pk.label + ' — ' + pk.price)) + '</button>';
        } else {
          html += '<button type="button" class="pdxmm-join pdxmm-join--soon pdxmm-pack-btn" data-pdxmm-pack-soon="' + esc(pk.id) + '" disabled aria-disabled="true">' +
            esc(COPY.packComingSoon) + '</button>';
        }
        html += '</div>';
      }
      html += '</div>';
    }
    if (_cstatus) html += '<p class="pdxmm-status" role="status">' + esc(_cstatus) + '</p>';
    _chost.innerHTML = html;
  }

  function startCompassCheckout(payload, busyKey) {
    if (_cbusy) return;
    _cbusy = busyKey; _cstatus = ''; paintCompassPacks();
    bearer().then(function (t) {
      if (!t) return { ok: false, status: 403, data: {} };
      return fetch(API, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t },
        cache: 'no-store',
        body: JSON.stringify(payload)
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, status: res.status, data: d || {} }; });
      });
    }).catch(function () { return { ok: false, status: 0, data: {} }; }).then(function (res) {
      _cbusy = '';
      var url = res.ok && res.data && typeof res.data.url === 'string' ? res.data.url : '';
      if (/^https:\/\/checkout\.stripe\.com\//.test(url)) {
        if (window.__pdxNative && window.__pdxNative.isNative()) { window.__pdxNative.openWebsiteMembership(url); return; }
        window.location.assign(url);
        return;
      }
      if (res.ok && res.data && res.data.member) { _state.member = true; if (res.data.tier) _state.tier = res.data.tier; paint(); return; }
      _cstatus = (res.data && res.data.error) || COPY.creditsUnavailable;
      paintCompassPacks();
    });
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
    return {
      known: _known,
      signedIn: !!_state.signedIn,
      member: !!_state.member,
      tier: _state.tier || (_state.member ? 'member' : 'free'),
      compassCredits: _c.credits || 0,
      verified: !!_v.verified,
      tries: _v.tries
    };
  }
  function announce() {
    try { window.dispatchEvent(new CustomEvent('pdx-membership-change')); } catch (e) {}
  }

  function load() {
    if (!authKnown()) { paint(); return Promise.resolve(_state); }
    return call('GET').then(function (res) {
      var d = res.data || {};
      _known = true;
      var tier = (res.ok && typeof d.tier === 'string') ? d.tier : ((res.ok && d.member) ? 'member' : 'free');
      _state = { signedIn: !!(res.ok && d.signedIn), member: !!(res.ok && d.member), tier: tier };
      _v = {
        verified: !!(res.ok && d.verified),
        tries: res.ok && Number(d.verifyTries) > 0 ? Math.floor(Number(d.verifyTries)) : 0,
        checkout: !!(res.ok && d.verifyCheckout)
      };
      var pkStatus = (res.ok && d.packCheckout && typeof d.packCheckout === 'object') ? d.packCheckout : {};
      _c = {
        credits: res.ok && Number(d.compassCredits) > 0 ? Math.floor(Number(d.compassCredits)) : 0,
        ultraCheckout: !!(res.ok && d.ultraCheckout),
        packCheckout: {
          pack_250: !!pkStatus.pack_250,
          pack_500: !!pkStatus.pack_500,
          pack_1200: !!pkStatus.pack_1200
        }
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
    _chost = document.getElementById('pdx-me-compass-packs-act');
    try {
      var q = new URLSearchParams(window.location.search).get('membership');
      if (q === 'returned' || q === 'cancelled') _returned = q;
      var vq = new URLSearchParams(window.location.search).get('verify');
      if (vq === 'paid' || vq === 'cancelled') _vback = vq;
      var cq = new URLSearchParams(window.location.search).get('credits');
      if (cq === 'paid' || cq === 'cancelled') _cback = cq;
    } catch (e) {}
    if (_chost) {
      _chost.addEventListener('click', function (e) {
        var uBtn = e.target && e.target.closest ? e.target.closest('[data-pdxmm-ultra]') : null;
        if (uBtn) { startCompassCheckout({ kind: 'ultra', return: '/me' }, 'ultra'); return; }
        var pBtn = e.target && e.target.closest ? e.target.closest('[data-pdxmm-pack]') : null;
        if (pBtn) {
          var packId = pBtn.getAttribute('data-pdxmm-pack');
          if (packId) startCompassCheckout({ kind: 'credit_pack', pack: packId, return: '/me' }, packId);
        }
      });
    }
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
    var intent = '';
    try { intent = String(new URLSearchParams(window.location.search).get('intent') || '').toLowerCase(); } catch (eI) {}
    if (intent !== 'member' && intent !== 'ultra' && intent !== 'packs') intent = '';
    if (!intent) {
      try {
        var savedIntent = String(sessionStorage.getItem('pdx_compass_checkout_intent_v1') || '').toLowerCase();
        if (savedIntent === 'member' || savedIntent === 'ultra' || savedIntent === 'packs') intent = savedIntent;
      } catch (eSI) {}
    }
    var intentDone = false;
    function runIntent() {
      if (!intent || intentDone || !_known) return;
      if (!_state.signedIn) {
        // Carry the chosen tier through sign-up; come back here and continue.
        try { sessionStorage.setItem('pdx_compass_checkout_intent_v1', intent); } catch (eS) {}
        _status = 'Sign in or create your free account to continue. Checkout starts right after.';
        paint();
        try {
          if (typeof window.openAuthModal === 'function' && document.getElementById('auth-overlay')) {
            window.openAuthModal();
          } else {
            // This page has no sign-in sheet: use the homepage one and come back here with the intent.
            try { sessionStorage.setItem('pdx_comment_signin_return', window.location.pathname + window.location.search + window.location.hash); } catch (eR) {}
            window.location.assign('/?comment_signin=1');
          }
        } catch (eA) {}
        return;
      }
      intentDone = true;
      try {
        var u = new URL(window.location.href);
        u.searchParams.delete('intent');
        window.history.replaceState(null, '', u.pathname + u.search + u.hash);
        sessionStorage.removeItem('pdx_compass_checkout_intent_v1');
      } catch (eU) {}
      if (intent === 'packs') {
        var packsEl = document.getElementById('pdx-me-compass-packs');
        if (packsEl && packsEl.scrollIntoView) packsEl.scrollIntoView({ block: 'start' });
        return;
      }
      if (intent === 'ultra') {
        if (_state.tier === 'ultra') return;
        if (!_c.ultraCheckout) { _cstatus = ULTRA_MEMBERSHIP_FULL + ' is coming soon.'; paintCompassPacks(); return; }
        startCompassCheckout({ kind: 'ultra', return: '/me' }, 'ultra');
        return;
      }
      if (_state.member) return;
      join();
    }
    load().then(function () { runIntent(); }, function () {});
    try {
      var aI = authObj();
      if (aI && fn(aI.onAuthStateChanged)) aI.onAuthStateChanged(function () { setTimeout(runIntent, 0); });
    } catch (eAI) {}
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
    if (_cback === 'paid') {
      [4000, 12000, 30000].forEach(function (ms) {
        setTimeout(function () { load(); }, ms);
      });
    }
    try {
      var a = authObj();
      if (a && fn(a.onAuthStateChanged)) a.onAuthStateChanged(function () { load(); });
    } catch (e) {}
  }

  window.PDXMembership = { COPY: COPY, BASE_MEMBERSHIP_LABEL: BASE_MEMBERSHIP_LABEL, ULTRA_MEMBERSHIP_LABEL: ULTRA_MEMBERSHIP_LABEL, ULTRA_MEMBERSHIP_FULL: ULTRA_MEMBERSHIP_FULL, CREDIT_PACKS: CREDIT_PACKS, load: load, state: state };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
