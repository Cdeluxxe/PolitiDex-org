// ─────────────────────────────────────────────────────────────────────────────
// share-links.js — make a server-visible share link open the record it names
// ─────────────────────────────────────────────────────────────────────────────
// A hash never reaches a server. That is why #bill/119/H.R. 1, #receipt=…,
// #record=… and #issue=… — the app's existing deep links — have always unfurled
// as the generic homepage card no matter what they pointed at: the scraper asks
// for "/", and "/" is all it is told.
//
// So the share buttons now emit the same destination in a form the edge can read:
//
//   #bill/119/H.R. 1        →  /b/119/H.R.%201   (?bill=119/H.R.%201 still resolves)
//   #receipt=pid~issue      →  /?receipt=pid~issue
//   #record=pid~issue       →  /?record=pid~issue
//   #issue=guns&key=…       →  /?rank=guns&key=…
//
// This file is the other half of that trade: on arrival it converts the query
// form straight back into the hash the app already understands, and then gets out
// of the way. No existing hash handler changed, and every hash link anyone has
// already shared or bookmarked keeps working exactly as before — those links
// simply skip this file entirely, because their hash is already in place.
//
// It also honours window.__PDX_SHARE_TARGET__, which share-preview.ts injects at
// the edge for URLs whose meaning only the server could resolve — chiefly
// /vote/<congress>/<chamber>/<roll>, which the edge turns into the bill the roll
// call belongs to. When the edge did not run (local dev, an error, a fail-open),
// the query parsing below still covers every case except /vote/, so a share link
// degrades to "works, without the pretty card" rather than to "does nothing".
(function () {
  'use strict';
  if (window.PDXShareLinks) return;

  // Params this module consumes. Deliberately NOT here: `p` (profiles) and
  // `issue` (Issue Spotlights), which are already server-visible and already have
  // their own boot handlers — this file must not race them.
  // `wordrecord` is a whole-person address: one member, no issue. It is listed
  // here — and not folded into `record` — because the two open different surfaces
  // (the formal-pattern index for the person vs one issue's gap view), and a
  // share link that resolves to the wrong one of those is a link that changes the
  // claim it was sent to make.
  // `race` is a SEAT address, not a person address. It is listed here rather
  // than parsed inside race-sheet.js the way `team` is parsed inside
  // ballot-breakdown.js, because that second arrangement is the one this file
  // exists to replace: a private parser gets its own idea of the canonical URL,
  // and ?team= duly grew one built on location.pathname. One list, one strip,
  // one honest-failure path.
  var PARAMS = ['bill', 'receipt', 'record', 'rank', 'wordrecord', 'race'];

  // ══════════════════════════════════════════════════════════════════════════
  // ONE PARAM THIS MODULE DOES NOT OWN ON ONE DOCUMENT
  // ──────────────────────────────────────────────────────────────────────────
  // `record` is a PERSON address: <pid>~<issueKey>, the Official Record for one
  // member on one issue. Since the person file became its own document that card opens ON
  // the person file, at /p/<pid>?record=<pid>~<issue> — and on that document the
  // query is not something to consume and convert, it IS the address.
  //
  // WHAT THIS MODULE WAS DOING TO IT. resolve() turned ?record= into #record=
  // with a replaceState, and cleanedSearch() stripped the query while doing it.
  // On index.html that is the whole point: receipt-cards.js opens #record= and
  // the hash is the in-app form. On person.html it was destructive — the query
  // was deleted, the hash was written, and NOTHING on that document reads
  // #record= (receipt-cards.js is the share-image engine and is deliberately not
  // on the person shell). A reader following a shared record card arrived on the
  // right person's file with the card's address erased and no card.
  //
  // So on the person document this module leaves `record` alone, in both halves:
  // it is not resolved to a hash and it is not stripped. person-file.js reads it
  // and opens the dossier. Everywhere else nothing changes.
  //
  // READ OFF window.__PDX_PERSON_DOC RATHER THAN PDXPerson.isPersonDoc(), for
  // once, because of script order: this file is non-deferred in person.html's
  // head and person-file.js is deferred, so PDXPerson does not exist yet when
  // resolve() runs. The flag is set by an inline block above this script for
  // exactly that reason — it is the earliest honest answer available.
  var DOC_OWNED = ['record'];
  function isPersonDoc() {
    try { return window.__PDX_PERSON_DOC === true; } catch (e) { return false; }
  }
  function docOwns(name) {
    return isPersonDoc() && DOC_OWNED.indexOf(name) !== -1;
  }

  function param(name) {
    try { return new URLSearchParams(location.search).get(name) || ''; }
    catch (e) { return ''; }
  }

  // Build the in-app hash for a share param. Returns '' when the value is not a
  // shape the app can open — a bad link should do nothing rather than open the
  // wrong thing.
  function hashFor(name, value) {
    if (!value) return '';
    if (name === 'bill') {
      var m = String(value).match(/^([^/]*)\/(.+)$/);
      if (!m) return '';
      return '#bill/' + encodeURIComponent(m[1]) + '/' + encodeURIComponent(m[2]);
    }
    if (name === 'receipt' || name === 'record') {
      var parts = String(value).split('~');
      if (!parts[0]) return '';
      return '#' + name + '=' + encodeURIComponent(parts[0]) +
        (parts[1] ? '~' + encodeURIComponent(parts[1]) : '');
    }
    if (name === 'wordrecord') {
      // Member id only. Anything with an issue segment is a single-issue address
      // wearing the wrong param name, and opening it here would land a
      // whole-person card on one issue — so it opens nothing.
      var pid = String(value).split('~')[0];
      if (!pid || pid !== String(value)) return '';
      return '#wordrecord=' + encodeURIComponent(pid);
    }
    if (name === 'race') {
      // The seat key is the address. The two things that shape what the sheet
      // paints — which candidates the sender's ballot actually held, and which
      // ruler was active — ride along as extra hash segments, exactly the way
      // #issue= has always carried key/mode/scope. Neither is required: a bare
      // #race=house is a valid, openable link.
      var seat = String(value).toLowerCase().replace(/[^a-z0-9_]/g, '');
      if (!seat) return '';
      var rh = '#race=' + encodeURIComponent(seat);
      ['cands', 'rmode'].forEach(function (k) {
        var v = param(k);
        if (v) rh += '&' + k + '=' + encodeURIComponent(v);
      });
      return rh;
    }
    if (name === 'rank') {
      // The ranking view keeps its extra state (sub-issue, lens, scope) in the
      // same hash it always used; only the issue itself moved to the query.
      var h = '#issue=' + encodeURIComponent(value);
      ['key', 'mode', 'scope'].forEach(function (k) {
        var v = param(k);
        if (v) h += '&' + k + '=' + encodeURIComponent(v);
      });
      return h;
    }
    return '';
  }

  // Strip the params we just consumed, so the URL settles into the canonical hash
  // form the rest of the app writes and reads. The path is left alone: a /vote/…
  // address stays a /vote/… address, which keeps its (more specific) social card
  // if the reader copies the URL back out of the address bar.
  function cleanedSearch() {
    try {
      var sp = new URLSearchParams(location.search);
      var touched = false;
      PARAMS.concat(['key', 'mode', 'scope', 'cands', 'rmode']).forEach(function (k) {
        // docOwns: on the person document ?record= is that document's own
        // address, not a param in transit. Stripping it there is how a shared
        // record card lost the card it named. See DOC_OWNED.
        if (docOwns(k)) return;
        if (sp.has(k)) { sp.delete(k); touched = true; }
      });
      if (!touched) return null;
      var s = sp.toString();
      return s ? '?' + s : '';
    } catch (e) { return null; }
  }

  // Put the hash in place WITHOUT adding a history entry, then announce it.
  // Modules that boot later read location.hash themselves; modules already booted
  // are listening for hashchange. Between the two, every deep-link handler in the
  // app is covered regardless of script order.
  function applyHash(hash) {
    if (!hash || location.hash === hash) return false;
    var oldURL = location.href;
    var search = cleanedSearch();
    var next = location.pathname + (search === null ? location.search : search) + hash;
    try { history.replaceState(history.state, '', next); }
    catch (e) { try { location.hash = hash; } catch (e2) {} return true; }
    try {
      window.dispatchEvent(
        typeof HashChangeEvent === 'function'
          ? new HashChangeEvent('hashchange', { oldURL: oldURL, newURL: location.href })
          : new Event('hashchange')
      );
    } catch (e) {
      try { window.dispatchEvent(new Event('hashchange')); } catch (e2) {}
    }
    return true;
  }

  function resolve() {
    // An existing hash always wins: the reader asked for something specific and
    // this module's whole job is to be invisible when it is not needed.
    if (location.hash) return false;

    // 1. What the edge resolved for us (today: /vote/… → the bill it belongs to).
    var edge = window.__PDX_SHARE_TARGET__;
    if (edge && typeof edge.hash === 'string' && edge.hash.charAt(0) === '#') {
      if (applyHash(edge.hash)) return true;
    }

    // 2. (A /b/<sitting>/<number> path is NOT turned into a hash any more. It is
    //    the bill's own document — bill.html, with the measure written into its
    //    body at the edge — and bill-detail.js opens the panel from the path
    //    itself. Writing #bill/ over it would put back the panel-over-the-
    //    homepage address that document replaced.)

    // 3. What the URL says on its own — the query forms that still work when the
    //    edge function did not run, and that older shared links still carry.
    for (var i = 0; i < PARAMS.length; i++) {
      var name = PARAMS[i];
      if (docOwns(name)) continue;   // the person file reads its own query
      // ?bill=<sitting>/<number> is a bill address in its older spelling, and a
      // bill has a document now. Go there — replace(), so Back skips the hop —
      // rather than opening a panel over this page under a #bill/ hash.
      if (name === 'bill' && billDoc(param(name))) return true;
      var h = hashFor(name, param(name));
      if (h && applyHash(h)) return true;
    }

    // 4. Nothing opened. If this was a roll-call address, say so out loud. (A /b/
    //    address needs no notice here: its document's body already says whether
    //    the archive holds the measure.)
    voteFallback();
    return false;
  }

  // ── The /vote/ safety net ───────────────────────────────────────────────────
  // A /vote/ link is resolved at the edge (share-preview.ts), which answers an
  // address it can DISPROVE with a real 404. But the edge is not always in the
  // picture: netlify dev serves the netlify.toml rewrite without it, and a
  // database timeout deliberately fails OPEN rather than accusing a good link of
  // being dead. Either way the reader lands on the front page having followed
  // what looked like a citation — the exact silent lie this whole feature exists
  // to remove. So when a /vote/ address opened nothing, the page says nothing
  // opened. It claims only what it knows: we could not open it, not that it does
  // not exist.
  var VOTE_PATH = /^\/vote\/([^/]+)\/([^/]+)\/([^/]+)\/?$/;

  // ── ?bill= → the bill's document ────────────────────────────────────────────
  // The query form of a bill address, still in the wild, sent to the document
  // that address names: /b/<sitting>/<number>. Returns false — and leaves the hash
  // transport below to try — for a value that is not a sitting/number pair, or on
  // a page with no location.replace to call.
  function billDoc(value) {
    try {
      var m = String(value || '').match(/^([^/]*)\/(.+)$/);
      if (!m || typeof location.replace !== 'function') return false;
      var to = API.bill(m[1], m[2]);
      if (!/\/b\//.test(to)) return false;
      location.replace(to);
      return true;
    } catch (e) { return false; }
  }

  // The one "that link didn't resolve" notice. Extracted from voteFallback because
  // /vote/ is not the only address that can arrive unresolvable: a ?p= or ?record=
  // link naming somebody the roster no longer carries lands on the front page just
  // as silently, and the reader has no way to tell a dead link from a slow one. Any
  // arrival handler can call this and get the same honest, dismissible answer.
  // Idempotent by id, never throws, and self-defers until there is a body to
  // attach to.
  function notice(id, kicker, message) {
    try {
      if (!id || document.getElementById(id)) return false;
      if (!document.body) {
        document.addEventListener('DOMContentLoaded', function () { notice(id, kicker, message); });
        return false;
      }
      var el = document.createElement('div');
      el.id = id;
      el.setAttribute('role', 'status');
      el.style.cssText = [
        'position:fixed', 'left:50%', 'bottom:18px', 'transform:translateX(-50%)',
        'z-index:99999', 'max-width:min(560px,calc(100vw - 24px))',
        'background:#141c2e', 'border:1px solid #2a3550', 'border-radius:12px',
        'box-shadow:0 12px 34px rgba(0,0,0,.45)', 'padding:14px 16px',
        'color:#eef4ff', 'font:14px/1.5 Barlow,system-ui,-apple-system,sans-serif'
      ].join(';');
      el.innerHTML =
        '<strong style="display:block;font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#f59e0b;margin-bottom:6px">' +
          esc(kicker) + '</strong>' +
        '<span>' + esc(message) + '</span> ' +
        '<button type="button" style="background:none;border:0;color:#9fb4d4;cursor:pointer;font:inherit;text-decoration:underline">Dismiss</button>';
      var btn = el.querySelector('button');
      if (btn) btn.addEventListener('click', function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      });
      document.body.appendChild(el);
      return true;
    } catch (e) { return false; /* nothing to say, and nothing worth breaking over */ }
  }

  function voteFallback() {
    // Wrapped whole: a notice that a link failed must never itself be the thing
    // that breaks the page it is apologising on.
    try {
      var m = VOTE_PATH.exec(location.pathname || '');
      if (!m) return;
      var chamber = /^senate$/i.test(m[2]) ? 'Senate' : /^house$/i.test(m[2]) ? 'House' : m[2];
      notice('pdx-vote-unresolved', 'Roll-call vote',
        'We couldn’t open ' + chamber + ' roll call ' + m[3] +
        ' of the ' + m[1] + 'th Congress. Rather than quietly show you the front page, ' +
        'here’s the plain answer: that link didn’t resolve to a record we could load.');
    } catch (e) { /* nothing to say, and nothing worth breaking over */ }
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // ── Canonical share URLs ────────────────────────────────────────────────────
  // The single place that knows how to write a link worth pasting. Share buttons
  // call these so every surface emits the same, previewable form.
  //
  // Every builder here anchors on origin() + '/' and NEVER on location.pathname.
  // That is not a style choice. The app is served from several addresses that all
  // rewrite to the same document — '/', '/vote/<congress>/<chamber>/<roll>', and
  // whatever else netlify.toml grows — so a link built by pasting a query onto
  // "wherever the reader happens to be" inherits an address that means something
  // else. A profile shared from a /vote/ page came out as
  // /vote/119/house/12?p=scalise: the profile did open, and then voteFallback()
  // above put a "we couldn't open that roll call" notice on top of it, because the
  // path still claimed to be a roll call nobody had resolved. Rooting the builder
  // removes the whole class.
  // ── The sentinel wall ──────────────────────────────────────────────────────
  // encodeURIComponent(null) === 'null'. person-file.js owns the predicate and
  // the reason behind it (/p/null was the app's second most visited path); this
  // asks that file when it is loaded, and keeps the same three words locally for
  // the case where it is not. A pid this rejects gets NO address at all — never
  // '/p/' plus the word a missing value turned into.
  var PID_SENTINEL = /^(?:null|undefined|nan)$/i;
  function realPid(pid) {
    try {
      var P = window.PDXPerson;
      if (P && typeof P.realPid === 'function') return !!P.realPid(pid);
    } catch (e) {}
    if (pid == null) return false;
    var s = String(pid).trim();
    return !!s && !PID_SENTINEL.test(s);
  }

  function origin() {
    try { return location.origin; } catch (e) { return ''; }
  }
  var API = {
    // /b/<sitting>/<number>, matching canonicalPath() in netlify/lib/share-target.ts.
    // The sitting is a congress for a federal measure and a session code for a state
    // one; a bill number without its sitting is not an identity, but it is still an
    // openable address, so a missing sitting drops the segment rather than the link.
    // An optional third argument names a themed lens of a big bill's share image (?lens=<id>).
    // It is a query on the same /b/ document, not a new route; the page ignores it.
    bill: function (sitting, number, lens) {
      if (!number) return origin() + '/';
      var sit = String(sitting == null ? '' : sitting).trim();
      var q = lens != null && String(lens).trim() ? '?lens=' + encodeURIComponent(String(lens).trim()) : '';
      return origin() + '/b/' + (sit ? encodeURIComponent(sit) + '/' : '') + encodeURIComponent(String(number)) + q;
    },
    receipt: function (pid, issueKey) {
      if (!pid) return origin() + '/';
      return origin() + '/?receipt=' + encodeURIComponent(pid + (issueKey ? '~' + issueKey : ''));
    },
    // ── THE RECORD CARD'S ADDRESS IS THE PERSON'S DOCUMENT ───────────────────
    // This used to emit origin() + '/?record=<pid>~<issue>' — the front page,
    // with the dossier as a query for the homepage to unpack. Three problems,
    // all of them the reader's: the link unfurled as PolitiDex-in-general rather
    // than as this person, it downloaded index.html to show one member's votes,
    // and the sheet it eventually painted had no history entry so Back did
    // nothing. /p/<pid>?record=<pid>~<issue> is the same card at the address of
    // the document that holds it.
    //
    // personRecord() has been building exactly that string since record-card.js
    // needed it, so this delegates rather than growing a second speller of the
    // same URL — which is how ?record= ended up with one canonical form at the
    // edge and a different one in the client. The ~ pair is kept (rather than
    // reduced to ?issue=, which is what the app writes internally) because this
    // is the PUBLISHED form: links already in the wild carry it, share-target.ts
    // parses it, and a published address that changes shape is a link that rots.
    record: function (pid, issueKey) {
      if (!pid) return origin() + '/';
      return API.personRecord(pid, issueKey) || (origin() + '/');
    },
    // The whole-person words-vs-formal-record card. No issue key, ever: the card
    // is a count ACROSS issues, and an address that named one would promise a
    // single-issue page the card never claimed to be about.
    wordrecord: function (pid) {
      if (!pid) return origin() + '/';
      return origin() + '/?wordrecord=' + encodeURIComponent(pid);
    },
    rank: function (coreKey, opts) {
      if (!coreKey) return origin() + '/';
      opts = opts || {};
      var u = origin() + '/?rank=' + encodeURIComponent(coreKey);
      ['key', 'mode', 'scope'].forEach(function (k) {
        var v = opts[k];
        if (v && !(k === 'mode' && v === 'all') && !(k === 'scope' && v === 'all')) {
          u += '&' + k + '=' + encodeURIComponent(v);
        }
      });
      return u;
    },
    // ── One seat, the whole field ──────────────────────────────────────────
    // What a race share has to survive is the recipient standing somewhere else.
    // The seat key alone opens the right sheet but resolves THEIR field, which
    // for a district office is a different set of people — so the sender's field
    // travels as `cands`, a plain list of ids the race sheet pins back in. Ids,
    // not names: a name in a URL is a claim about a person that nothing on
    // arrival can check, while an id either resolves against the roster or is
    // reported missing.
    //
    // What deliberately does NOT travel is the sender's stance list or their
    // computed order. `rmode` names which RULER was in use, never a result. The
    // recipient re-ranks with their own positions, or — having none — gets the
    // sheet's existing unranked state. A share cannot hand someone else's
    // politics over as if it were their match.
    race: function (seatKey, opts) {
      if (!seatKey) return origin() + '/';
      opts = opts || {};
      var u = origin() + '/?race=' + encodeURIComponent(seatKey);
      var c = opts.cands;
      if (c && c.length) u += '&cands=' + encodeURIComponent([].concat(c).join(','));
      if (opts.rmode === 'record' || opts.rmode === 'stated') u += '&rmode=' + opts.rmode;
      return u;
    },
    // A saved slate. The token shape is ballot-breakdown.js's own base64url
    // payload and is passed through untouched, so every link already in the wild
    // keeps working; what changes is only the anchor. This used to be
    // location.origin + location.pathname, which is the exact defect the note
    // above describes — a team shared from /vote/119/house/12 came out as a
    // roll-call address carrying a team token, and voteFallback() then apologised
    // over the top of the slate that had loaded correctly underneath.
    // The anchor is the ballot (/ballot), the document whose import banner
    // reads the token: a slate is a ballot. Links minted earlier still arrive:
    // index.html forwards any /?team= query to /ballot from <head>, and
    // /tracker?team= forwards to /ballot (netlify.toml, plus tracker.html's head).
    team: function (token) {
      if (!token) return '';
      return origin() + '/ballot?team=' + encodeURIComponent(token);
    },
    // Same links, on the public share domain — for anything leaving the device.
    on: function (base, url) {
      try {
        var u = new URL(url);
        return String(base).replace(/\/$/, '') + u.pathname + u.search + u.hash;
      } catch (e) { return url; }
    },
    // A politician profile. Root-anchored on purpose — see the note above, and
    // now PATH-anchored too: /p/<pid> rather than /?p=<pid>.
    //
    // Why the change. A person file is a record, and a record that is worth
    // citing needs an address that looks like one. ?p= worked — it still does,
    // on arrival, for every link already in the wild — but it reads as a
    // parameter handed to the front page rather than as the address of a thing,
    // and it is the one form of the address that a reader cannot tell from a
    // tracking tag. /p/<pid> is what canonicalPath() and the sitemap emit
    // (netlify/lib/share-target.ts, scripts/gen-sitemap.mjs), so a shared link
    // and the canonical link for the same person are now the same string.
    //
    // Note what does NOT gate this: the publication floor. The floor decides
    // what PolitiDex advertises to a search engine, not what a reader is
    // allowed to link to. Handing out a second address shape for thin records
    // would recreate exactly the "a different summary product each time"
    // problem the person file exists to end — so every person file has one
    // address, and the sitemap simply does not list all of them.
    profile: function (pid) {
      if (!realPid(pid)) return '';
      try {
        var P = window.PDXPerson;
        if (P && typeof P.path === 'function') return origin() + P.path(pid);
      } catch (e) {}
      return origin() + '/p/' + encodeURIComponent(pid);
    },
    // ── The record card's address ──────────────────────────────────────────
    // Phase 5. A record card travels off-site, so its link has to satisfy two
    // things at once that used to pull apart: land on the PERSON FILE (the one
    // canonical, crawlable, OG-previewed surface for a human being) and, when
    // the card was about one issue, open THAT issue's record view rather than
    // dumping the reader at the top of a long file to hunt for it.
    //
    // Composing the two existing builders does both, and needed no new server
    // route: profile() gives /p/<pid>, record() gives the ?record= query, and
    // resolve() below converts that query into #record=… on whatever path it
    // arrives on. share-target.ts matches /p/<pid> before ?record=, so the
    // crawler preview is the person card either way — one preview surface, not a
    // second one to keep honest. This is the ONLY builder record-card.js calls,
    // so the link, the copy text and the image payload cannot disagree about
    // where a shared card points.
    personRecord: function (pid, issueKey) {
      if (!realPid(pid)) return origin() + '/';
      var base = API.profile(pid) || (origin() + '/p/' + encodeURIComponent(pid));
      if (!issueKey) return base;
      return base + '?record=' + encodeURIComponent(pid + '~' + issueKey);
    },
    // ── The one answer to "what URL opens what this reader is looking at?" ─────
    // Share controls live on two kinds of surface and used to emit one kind of
    // link. A button inside an issue dossier — Scalise / Secure & Accessible
    // Voting — sent /?p=scalise, and the reader who followed it landed on the
    // profile shell with no idea which of nineteen issues had been shared. The
    // dossier already HAS an address: #record=<pid>~<issue>, which record() puts
    // in server-visible form and which receipt-cards.js opens straight onto the
    // Official Record gap view. This picks the most specific address that is true
    // for the target, and returns '' when there is nothing addressable — a caller
    // that gets '' must say so rather than shipping a link to the front page.
    forTarget: function (t) {
      t = t || {};
      var pid = t.pid ? String(t.pid) : '';
      if (!pid) return '';
      var iss = t.issueKey ? String(t.issueKey) : '';
      if (iss) return API.record(pid, iss);
      return API.profile(pid);
    },
    // What that link will open, in the words a share sheet can print. Kept beside
    // the builder so the promise and the destination can never drift apart.
    targetLabel: function (t) {
      t = t || {};
      if (!t.pid) return '';
      return t.issueKey ? 'the Official Record for this issue' : 'their profile';
    },

    // ══════════════════════════════════════════════════════════════════════════
    // ARTIFACT GUARD  ·  nothing empty may leave the app
    // ──────────────────────────────────────────────────────────────────────────
    // Every image share in this app ends at one of two emitters: a Blob handed to
    // navigator.share({files}), or a data: URL handed to an <a download>. Neither
    // emitter validates what it is given, and neither browser API complains: a
    // canvas that failed to draw encodes to a zero-byte Blob, `new File([blob])`
    // wraps it without objection, and the receiving app — the iOS share sheet,
    // Files, "Print to PDF" — writes exactly what it was handed. Zero bytes. The
    // reader sees a share that reported success and a file that will not open.
    //
    // A PNG cannot be shorter than its 8-byte signature plus an IHDR chunk, so
    // anything under the floor below is not a truncated image, it is not an image.
    // Both guards return a boolean rather than throwing: the caller's job is to
    // say "could not build the card on this device", not to crash the page.
    // ══════════════════════════════════════════════════════════════════════════
    MIN_ARTIFACT_BYTES: 64,
    blobOk: function (blob) {
      if (!blob) return false;
      var n = blob.size;
      if (typeof n !== 'number' || !isFinite(n)) return false;
      return n >= API.MIN_ARTIFACT_BYTES;
    },
    // The data: URL form of the same question. Measured on the payload after the
    // comma, because "data:image/png;base64," is 22 characters of pure nothing and
    // downloads as a zero-length file.
    dataUrlOk: function (s) {
      if (!s || typeof s !== 'string') return false;
      if (s.slice(0, 5) !== 'data:') return false;
      var i = s.indexOf(',');
      if (i < 0) return false;
      var payload = s.slice(i + 1);
      if (!payload) return false;
      // base64 packs 3 bytes into 4 characters; anything else is already bytes.
      var bytes = /;base64/i.test(s.slice(0, i)) ? Math.floor(payload.length * 3 / 4) : payload.length;
      return bytes >= API.MIN_ARTIFACT_BYTES;
    },

    // ══════════════════════════════════════════════════════════════════════════
    // NATIVE SHARE  ·  one call, and it always reports what happened
    // ──────────────────────────────────────────────────────────────────────────
    // Six surfaces called navigator.share() directly and all six ended the same
    // way: .catch(function () {}). That swallows the user cancelling — correct —
    // and it also swallows NotAllowedError (no transient activation), a payload
    // the platform refuses, and a share target that failed mid-flight. Those are
    // indistinguishable from success at the call site, so the button did nothing
    // and said nothing.
    //
    // This resolves — never rejects — to one of four outcomes, so every caller can
    // fall back honestly:
    //   'shared'      handed off to the platform
    //   'cancelled'   the reader dismissed the sheet; do nothing, say nothing
    //   'unsupported' no navigator.share here; caller should copy the link
    //   'invalid'     the payload had no url and no files; caller must not pretend
    //   'failed'      the platform refused or threw; caller should copy the link
    //
    // Only AbortError is a cancellation. The old call sites also treated
    // NotAllowedError as one — but that is the platform saying the gesture had no
    // transient activation, i.e. the share never opened at all. Filed under
    // "cancelled" it looked like the reader had changed their mind; it is in fact
    // the exact case where a fallback is owed.
    //
    // It also enforces the payload contract: a share with neither a url nor a file
    // is a share of nothing, and a title is what the receiving app puts in its
    // subject line. Callers that hand over a file get the url kept alongside it,
    // so the image always travels with a way back to the record behind it.
    // ══════════════════════════════════════════════════════════════════════════
    native: function (payload) {
      var p = payload || {};
      var out = { ok: false, outcome: 'invalid' };
      var hasFiles = !!(p.files && p.files.length);
      if (!p.url && !hasFiles) return Promise.resolve(out);
      var nav = null;
      try { nav = navigator; } catch (e) { nav = null; }
      if (!nav || typeof nav.share !== 'function') {
        return Promise.resolve({ ok: false, outcome: 'unsupported' });
      }
      // Files are the strictest branch: a platform that cannot take THIS file must
      // be asked before the sheet opens, or it throws mid-gesture and the reader
      // is left with an aborted share instead of a link.
      if (hasFiles) {
        var can = false;
        try { can = !!(nav.canShare && nav.canShare({ files: p.files })); } catch (e) { can = false; }
        if (!can) return Promise.resolve({ ok: false, outcome: 'unsupported' });
      }
      var send = {};
      if (p.title) send.title = String(p.title);
      if (p.text) send.text = String(p.text);
      if (p.url) send.url = String(p.url);
      if (hasFiles) send.files = p.files;
      try {
        return Promise.resolve(nav.share(send)).then(
          function () { return { ok: true, outcome: 'shared' }; },
          function (e) {
            var name = (e && e.name) || '';
            if (name === 'AbortError') return { ok: false, outcome: 'cancelled' };
            return { ok: false, outcome: 'failed', error: name || 'share failed' };
          }
        );
      } catch (e) {
        return Promise.resolve({ ok: false, outcome: 'failed', error: (e && e.name) || 'share threw' });
      }
    },
    _hashFor: hashFor,
    notice: notice,
    resolve: resolve
  };

  // ══════════════════════════════════════════════════════════════════════════
  // SHARE ONE RECORD AS AN IMAGE  ·  the button, and the lazy loader behind it
  // ──────────────────────────────────────────────────────────────────────────
  // Links get stripped from social posts, so a post about one vote or one quote
  // needs the record itself in the picture. A row that can be shared prints
  // recordImageButtonHtml(kind, data, pid, extra): a small "Share image" chip
  // carrying the row's own fields as JSON. Nothing else happens until it is
  // tapped. The first tap loads /share-record-image.js (the canvas renderer —
  // no document references it, so no page pays for it up front), which draws a
  // 1080×1350 PNG and opens the share sheet through API.native above.
  //   kind: 'vote' (a roll call, /api/voting-record item), 'state_vote' (a state
  //   legislature floor vote), 'stance' (a stated position card).
  // The click is taken in the CAPTURE phase so a row that is itself a button
  // (a stance card opens the Evidence Locker; a drawer row toggles) does not
  // also fire.
  var SRI_SRC = '/share-record-image.js';
  var _sriLoad = null;
  function loadRecordImage() {
    if (window.PDXShareRecordImage) return Promise.resolve(window.PDXShareRecordImage);
    if (_sriLoad) return _sriLoad;
    _sriLoad = new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = SRI_SRC; s.async = true;
      s.onload = function () { window.PDXShareRecordImage ? ok(window.PDXShareRecordImage) : no(new Error('renderer missing')); };
      s.onerror = function () { _sriLoad = null; no(new Error('renderer failed to load')); };
      (document.head || document.documentElement).appendChild(s);
    });
    return _sriLoad;
  }
  function recordImageStyles() {
    if (document.getElementById('pdx-shr-styles')) return;
    var st = document.createElement('style');
    st.id = 'pdx-shr-styles';
    st.textContent =
      '.pdx-shr-btn{display:inline-flex;align-items:center;gap:.3rem;min-height:32px;padding:.2rem .6rem;' +
      'border-radius:999px;border:1px solid rgba(159,180,212,.3);background:rgba(159,180,212,.08);color:#c3d4ec;' +
      'font:700 .7rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;cursor:pointer;white-space:nowrap;}' +
      '.pdx-shr-btn:hover{color:#fff;background:rgba(159,180,212,.16);}' +
      '.pdx-shr-btn:focus-visible{outline:2px solid #f5c842;outline-offset:2px;}' +
      '.pdx-shr-btn[aria-busy="true"]{opacity:.6;cursor:progress;}';
    (document.head || document.documentElement).appendChild(st);
  }
  function recordImageButtonHtml(kind, data, pid, extra) {
    if (!kind || !data) return '';
    var payload;
    try { payload = JSON.stringify({ k: kind, d: data, p: pid || '', x: extra || null }); } catch (e) { return ''; }
    try { recordImageStyles(); } catch (e) {}
    return '<button type="button" class="pdx-shr-btn" data-pdx-shr="' + esc(payload).replace(/"/g, '&quot;').replace(/'/g, '&#39;') + '"' +
      ' aria-label="Share this record as an image" title="Share this record as an image">' +
      '<span aria-hidden="true">⤴</span> Share image</button>';
  }
  // Every roll call and position on the member's record, for the stance card's linked vote and
  // its list of other votes on the same topic. Read-only: what the page already loaded, else the
  // same voting-record API the profile reads, page by page. A failed page keeps what loaded.
  function memberItems(pid) {
    var VR = window.PDXVotingRecord, have = [];
    try { have = (VR && VR.memberRecords && VR.memberRecords(pid)) || []; } catch (e) {}
    if (!window.fetch || !pid) return Promise.resolve(have);
    var all = [];
    function page(n) {
      return fetch('/api/voting-record/member/' + encodeURIComponent(pid) + '?pageSize=100&page=' + n, { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          if (!d || !d.items) return all;
          all = all.concat(d.items);
          return d.hasMore && n < 12 ? page(n + 1) : all;
        });
    }
    return page(1).then(function (list) { return list.length > have.length ? list : have; }, function () { return have; });
  }
  function onRecordImageTap(ev) {
    var t = ev.target;
    var b = t && t.closest ? t.closest('[data-pdx-shr]') : null;
    if (!b) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (b.getAttribute('aria-busy') === 'true') return;
    var req;
    try { req = JSON.parse(b.getAttribute('data-pdx-shr')); } catch (e) { req = null; }
    if (!req) return;
    var pid = req.p || String(window._pdxCurrentProfileId || '');
    b.setAttribute('aria-busy', 'true');
    loadRecordImage().then(function (R) {
      if (req.k !== 'stance') return { R: R, extra: req.x };
      // A stance card also shows the vote that backs it, when its own source names one. The
      // match is exact (chamber + roll number + congress/year from the stance's source); no
      // match means no vote block. Looks in what the page already loaded, then asks the
      // same read-only voting-record API the profile uses.
      // The same record also gives the other votes on the stance's topic key (listed when there is
      // more than one bill); no record or a single bill means no extra block.
      return memberItems(pid).then(function (items) {
        var v = R.findLinkedVote(req.d, items), t = R.topicVotes(req.d, items);
        return { R: R, extra: Object.assign({}, req.x || {}, v ? { vote: v } : {}, t ? { topic: t } : {}) };
      }, function () { return { R: R, extra: req.x }; });
    }).then(function (ctx) {
      b.removeAttribute('aria-busy');
      var rec = ctx.R.normalize(req.k, req.d, pid, ctx.extra);
      return ctx.R.share(rec, b);
    }).catch(function () {
      b.removeAttribute('aria-busy');
      notice('pdx-shr-fail', 'Share image', 'Could not load the image maker. Check your connection and try again.');
    });
  }
  // ── SHARE A BILL AS AN IMAGE: the overview card, plus one card per lens ───────────────────
  // billCardButtonHtml({ sitting, number, title }) is the chip a bill row prints. Tapped, it lazy-loads
  // the renderer and opens a small picker: "Whole bill" + each lens of the bill (themed cards that show
  // only that group of topics). A bill with no lenses shares its one card straight away; a bill with no
  // sourced "what's in it" has no card, and the picker offers the link. The picture's footer is the
  // bill's existing page, and a lens card's link adds ?lens=<id> to that same address (bill()).
  function openBillCardPicker(ref, detail, btn) {
    if (!ref || !ref.number) return Promise.resolve(null);
    return loadRecordImage().then(function (R) { return R.pickBill(ref, detail || null, btn || null); }).catch(function () {
      notice('pdx-shr-fail', 'Share image', 'Could not load the image maker. Check your connection and try again.');
      return null;
    });
  }
  function billCardButtonHtml(ref) {
    if (!ref || !String(ref.number || '').trim()) return '';
    var payload;
    try { payload = JSON.stringify({ sitting: String(ref.sitting == null ? '' : ref.sitting), number: String(ref.number), title: String(ref.title || ''), id: ref.id == null ? null : ref.id }); } catch (e) { return ''; }
    try { recordImageStyles(); } catch (e) {}
    return '<button type="button" class="pdx-shr-btn pdx-bcard-btn" data-pdx-bcard="' + esc(payload).replace(/"/g, '&quot;').replace(/'/g, '&#39;') + '"' +
      ' aria-label="Share ' + esc(String(ref.number)) + ' as an image" title="Share this bill as an image"><span aria-hidden="true">⤴</span> ' + esc(String(ref.label || 'Share image')) + '</button>';
  }
  function onBillCardTap(ev) {
    var t = ev.target;
    var b = t && t.closest ? t.closest('[data-pdx-bcard]') : null;
    if (!b) return;
    ev.preventDefault();
    ev.stopPropagation();
    var ref;
    try { ref = JSON.parse(b.getAttribute('data-pdx-bcard')); } catch (e) { ref = null; }
    if (ref) openBillCardPicker(ref, null, null);
  }
  // ── SHARE A TOPIC AS AN IMAGE: every bill on file for a topic, by Supports / Opposes / Neutral ──
  // topicCardButtonHtml(key) is the chip the /i/<key> bill list prints (only when the topic has bills).
  // Tapped, it lazy-loads the renderer and opens a small picker: "Short card" (the top bills and "+N more")
  // or "Full list" (every bill, a taller picture). The footer is the topic's existing page, /i/<key>.
  function openTopicCardPicker(key, btn, opts) {
    if (!key) return Promise.resolve(null);
    return loadRecordImage().then(function (R) { return R.pickTopic(String(key), btn || null, opts || null); }).catch(function () {
      notice('pdx-shr-fail', 'Share image', 'Could not load the image maker. Check your connection and try again.');
      return null;
    });
  }
  function topicCardButtonHtml(key) {
    key = String(key || '');
    if (!/^[a-z0-9_]{1,80}$/i.test(key)) return '';
    try { recordImageStyles(); } catch (e) {}
    return '<button type="button" class="pdx-shr-btn pdx-tcard-btn" data-pdx-tcard="' + esc(key) + '"' +
      ' aria-label="Share this topic and its bills as an image" title="Share this topic and its bills as an image"><span aria-hidden="true">⤴</span> Share image</button>';
  }
  function onTopicCardTap(ev) {
    var t = ev.target;
    var b = t && t.closest ? t.closest('[data-pdx-tcard]') : null;
    if (!b) return;
    ev.preventDefault();
    ev.stopPropagation();
    openTopicCardPicker(b.getAttribute('data-pdx-tcard'), null);
  }
  // ── SHARE A POLITICIAN PROFILE AS AN IMAGE (approved v2 Option D card) ───────
  function openProfileCard(pid, btn) {
    pid = String(pid || '').trim();
    if (!pid) return Promise.resolve(null);
    if (btn && btn.getAttribute('aria-busy') === 'true') return Promise.resolve(null);
    if (btn) btn.setAttribute('aria-busy', 'true');
    return loadRecordImage().then(function (R) {
      if (!R || typeof R.shareProfile !== 'function') throw new Error('profile card missing');
      return R.shareProfile(pid, btn || null);
    }).catch(function () {
      notice('pdx-shr-fail', 'Share image', 'Could not load the image maker. Check your connection and try again.');
      return null;
    }).then(function (res) {
      if (btn) btn.removeAttribute('aria-busy');
      return res;
    });
  }
  function profileCardButtonHtml(pid, opts) {
    pid = String(pid || '').trim();
    if (!/^[a-z0-9_-]{1,80}$/i.test(pid)) return '';
    try { recordImageStyles(); } catch (e) {}
    var label = (opts && opts.label) ? String(opts.label) : 'Share profile image';
    return '<button type="button" class="pdx-shr-btn pdx-pcard-btn" data-pdx-pcard="' + esc(pid) + '"' +
      ' aria-label="Share this politician profile as an image" title="Share this politician profile as an image">' +
      '<span aria-hidden="true">⤴</span> ' + esc(label) + '</button>';
  }
  function onProfileCardTap(ev) {
    var t = ev.target;
    var b = t && t.closest ? t.closest('[data-pdx-pcard]') : null;
    if (!b) return;
    ev.preventDefault();
    ev.stopPropagation();
    openProfileCard(b.getAttribute('data-pdx-pcard'), b);
  }
  try { document.addEventListener('click', onProfileCardTap, true); } catch (e) {}
  try { document.addEventListener('click', onTopicCardTap, true); } catch (e) {}
  try { document.addEventListener('click', onBillCardTap, true); } catch (e) {}
  try { document.addEventListener('click', onRecordImageTap, true); } catch (e) {}
  // The /b/ document: one "Share image" chip under the panel button (the edge writes the body, so the
  // chip is added here). Skipped when the page has no bill, so nothing prints for an empty address.
  function addBillPageShare() {
    try {
      if (!window.__PDX_BILL_DOC) return;
      var seam = document.getElementById('pdx-bill-doc');
      if (!seam || seam.hasAttribute('data-pdx-bill-empty') || document.querySelector('.pdx-bill-share')) return;
      var n = seam.getAttribute('data-number');
      if (!n) return;
      var sit = seam.getAttribute('data-sitting') || '';
      if (!sit) { var m = /^\/b\/([A-Za-z0-9]{1,12})\//.exec(location.pathname || ''); sit = m ? m[1] : ''; }
      var tt = document.querySelector('.pdx-bill-title');
      var h = billCardButtonHtml({ sitting: sit, number: n, title: tt ? tt.textContent : '' });
      if (!h) return;
      var p = document.createElement('p');
      p.className = 'pdx-bill-share';
      p.style.cssText = 'margin:.6rem 0 0;';
      p.innerHTML = h;
      var a = document.querySelector('.pdx-bill-panel');
      if (a && a.parentNode) a.parentNode.insertBefore(p, a.nextSibling); else seam.appendChild(p);
      // One small share icon in the top header row of the bill card, so the
      // large Share image button does not take a row of its own. Same
      // data-pdx-bcard payload, so it opens the same share modal as the button lower down.
      var head = seam.querySelector('.pdx-bill-head');
      if (head && !seam.querySelector('.pdx-bill-share-top')) {
        var top = document.createElement('p');
        top.className = 'pdx-bill-share pdx-bill-share-top';
        var icon = '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4"/><path d="M15.4 6.5l-6.8 4"/></svg>';
        top.innerHTML = h.replace(/<span aria-hidden="true">[\s\S]*?<\/span>\s*Share image/, icon).replace(/aria-label="[^"]*"/, 'aria-label="Share image"').replace('title="Share this bill as an image"', 'title="Share image"');
        head.insertBefore(top, head.firstChild);
      }
    } catch (e) {}
  }
  try {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addBillPageShare); else addBillPageShare();
    setTimeout(addBillPageShare, 600);
  } catch (e) {}
  API.profileCardButtonHtml = profileCardButtonHtml;
  API.openProfileCard = openProfileCard;
  API.billCardButtonHtml = billCardButtonHtml;
  API.topicCardButtonHtml = topicCardButtonHtml;
  API.openTopicCardPicker = openTopicCardPicker;
  API.openBillCardPicker = openBillCardPicker;
  API.recordImageButtonHtml = recordImageButtonHtml;
  API.loadRecordImage = loadRecordImage;

  window.PDXShareLinks = API;

  // Run as early as possible so later modules find the hash already set, and once
  // more at DOMContentLoaded to cover a late-injected __PDX_SHARE_TARGET__.
  resolve();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { resolve(); });
  }
})();
