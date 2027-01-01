// ─────────────────────────────────────────────────────────────────────────────
// All-Seeing Eye search
// ─────────────────────────────────────────────────────────────────────────────
// Extracted verbatim from index.html (it began at line 68581 of the pre-split
// document) as part of the first-paint pass. Not a rewrite: the code below is
// byte-for-byte what was inline, and the <script src> that replaced it sits at
// the same position in the document, so execution order and global scope are
// unchanged. It moved out so the HTML stops carrying it on every single visit —
// external scripts are cached and V8-code-cached across loads; inline script in
// a revalidated document is re-downloaded and re-compiled every time.
// ─────────────────────────────────────────────────────────────────────────────
  (function () {
    'use strict';
    var input = document.getElementById('pdx-eye-input');
    var panel = document.getElementById('pdx-eye-panel');
    var eye   = document.getElementById('pdx-eye');
    var clear = document.getElementById('pdx-eye-clear');
    if (!input || !panel || !eye) return;

    // ── tiny helpers ──────────────────────────────────────────────────
    function esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    function norm(s) { return String(s == null ? '' : s).toLowerCase(); }
    // The Arabic digits of a title's standalone capital Roman numerals, II to IX
    // ("… Act II" → "2"), space-separated; '' when it has none. A lone I, V or X
    // is left alone: it is a pronoun, a letter or a "Title V" far more often
    // than it is a sequel.
    var ROMAN_W = { II: 2, III: 3, IV: 4, VI: 6, VII: 7, VIII: 8, IX: 9 };
    function romanDigits(s) {
      var m = String(s == null ? '' : s).match(/\b(?:II|III|IV|VI|VII|VIII|IX)\b/g) || [];
      return m.map(function (w) { return String(ROMAN_W[w]); }).join(' ');
    }
    // A chip that names a vocabulary key is painted by that key, from the one
    // table every other surface reads (issue-colors.js). Same strength as a bill
    // letterhead chip: soft fill, solid border, ink text. Fails open to the
    // stylesheet's own colour when the module has not loaded.
    function issueTint(key) {
      try {
        var IC = window.PDXIssueColors;
        if (!IC || typeof IC.styleFor !== 'function') return '';
        var st = IC.styleFor(key);
        return st ? ' data-ic="on" style="' + esc(st) + '"' : '';
      } catch (e) { return ''; }
    }
    // Canonicalize a party string to a display chip {label,color}.
    function partyChip(raw) {
      var p = String(raw || '').trim().toUpperCase();
      if (!p) return null;
      var c = p.charAt(0);
      if (c === 'R') return { label: 'R', color: '#f87171' };
      if (c === 'D') return { label: 'D', color: '#60a5fa' };
      if (c === 'I') return { label: 'IND', color: '#a78bfa' };
      return { label: p.slice(0, 3), color: '#94a3b8' };
    }
    // Leading emoji (if any) from a label like "🏥 Healthcare …".
    function leadEmoji(s) {
      var m = String(s || '').match(/^\s*(\p{Extended_Pictographic}(?:️)?)/u);
      return m ? m[1] : '';
    }
    function stripEmoji(s) {
      return String(s || '').replace(/^\s*\p{Extended_Pictographic}(?:️)?\s*/u, '').trim();
    }

    // ── data access (defensive — sources may load asynchronously) ─────
    // ONE PERSON IS ONE RESULT.
    //
    // This is the surface the defect was reported from: a query for "chew"
    // returned two current Utah House District 68 officeholders. It got there
    // honestly — the haystack is the union of every CMP_DATA and PROFILES key,
    // and `scott_chew` is a real Firestore document key. What it is not is a
    // second person: PDX_PROFILE_ALIAS (profile-evidence.js) has said `scott_chew`
    // and `chew_h68` are one officeholder the whole time, which is why tapping
    // the stub row already landed on /p/chew_h68 — the reader was shown a choice
    // between two files that were never two files.
    //
    // So the ids are grouped by the address they actually open, through the one
    // resolver the arrival path uses, and each group becomes ONE row. The groups
    // are kept rather than thrown away because the duplicate document is not
    // noise — it holds a bio and topics of its own, and a row that swallowed a
    // record's text would trade a cosmetic defect for a discoverability one. See
    // the haystack union in buildIndex below.
    function polIdGroups() {
      var raw = [];
      try { if (typeof CMP_DATA !== 'undefined' && CMP_DATA) raw = raw.concat(Object.keys(CMP_DATA)); } catch (e) {}
      try { if (window.PROFILES) raw = raw.concat(Object.keys(window.PROFILES)); } catch (e) {}
      var g = null;
      if (typeof window.PDXCanonIds === 'function') {
        try { g = window.PDXCanonIds(raw); } catch (e) { g = null; }
      }
      // Fail open, and fail to the OLD behaviour: with the resolver unavailable
      // the eye still lists everybody, de-duplicated by raw id exactly as it was.
      if (!g || !g.ids) {
        var order = [], groups = Object.create(null);
        raw.forEach(function (id) { if (!groups[id]) { groups[id] = [id]; order.push(id); } });
        g = { ids: order, groups: groups };
      }
      // The RAW count, for the index cache key: it must stay at least as
      // sensitive to a roster arrival as it was before this grouping existed, and
      // a page of Firestore docs that are all retired ids would not move the
      // collapsed count at all.
      g.total = raw.length;
      return g;
    }
    // The same RAW count polIdGroups() reports as `.total`, without the grouping.
    // getIndex()'s cache key and the people lane's warm test read only the count,
    // and both run several times per keystroke; asking PDXCanonIds to resolve
    // every roster id just to learn how many there are was the single largest
    // cost of a keystroke on a phone. Same number, none of the resolving.
    function rawPolCount() {
      var n = 0;
      try { if (typeof CMP_DATA !== 'undefined' && CMP_DATA) n += Object.keys(CMP_DATA).length; } catch (e) {}
      try { if (window.PROFILES) n += Object.keys(window.PROFILES).length; } catch (e) {}
      return n;
    }
    // ── ONE PID PER PERSON, AT EVERY EDGE OF THIS PANEL ─────────────────
    // polIdGroups above answers the question for the PEOPLE LANE, and the receipt
    // lane resolves its own rows (see `var pid = rawPid` in buildIndex). Neither
    // covered the rest of the panel, and the rest of the panel names people too:
    // a related-connection chip, a teammate chip in the Connections map, a ranked
    // row in the issue answer and a saved receipt's stored polId each carry an id
    // straight out of the store that minted it — a Spotlight roster, an
    // ISSUE_STANCE_DATA key, a localStorage team list. EIGHTEEN of the retired ids
    // are exactly such a key (PDX_PROFILE_ALIAS, profile-evidence.js), so a panel
    // whose people lane had correctly collapsed to one Chew could still print
    // `scott_chew` in a chip beside it and hand that id to navigate() on a tap.
    //
    // This asks the same table the same way; it is not a second ruling about
    // anybody. It asks THROUGH PDXPersonLink when that module is on the page,
    // because the href a row prints and the id its handler opens must never be two
    // different people — and person-link.js is the file that owns that agreement.
    //
    // FAILS OPEN TO THE CALLER'S OWN ID, for the reason polIdGroups states at
    // length: an id nobody has ruled on must survive, because printing a duplicate
    // is a cosmetic defect and dropping a real officeholder is a factual one.
    function canonPid(raw) {
      if (!raw) return '';
      var id = String(raw);
      try {
        var PL = window.PDXPersonLink;
        if (PL && typeof PL.pid === 'function') { var p = PL.pid(id); if (p) return p; }
      } catch (e) {}
      try {
        if (typeof window.PDXProfilePid === 'function') return window.PDXProfilePid(id) || id;
      } catch (e) {}
      return id;
    }
    // ── THE ONE PERSON DOOR THIS PANEL KNOWS ────────────────────────────
    // Every person-shaped activation in this file — a people row, a receipt row, a
    // judge row, a related chip, a teammate chip, an issue-answer row that has no
    // receipt and no vote to lead with — ends here, and here reaches for the app's
    // one funnel rather than re-deciding anything.
    //
    // WHAT WAS WRONG. navigate('pol') called window.showProfile and nothing else.
    // showProfile does route back into PDXPerson.open, so the address usually came
    // out right; what it does not do is resolve the id BEFORE the hop, and it is not
    // the funnel person-link.js hands its own clicks to. So the eye had two person
    // doors that agreed by coincidence — one for a row the reader clicked (the
    // anchor's delegated listener, through PDXPersonLink.open) and one for the same
    // row reached with Enter (showProfile). One of them canonicalised, one did not.
    //
    // Now there is one, and the order is the app's own: PDXPersonLink.open (which
    // resolves the pid and calls PDXPerson.open), then PDXPerson.open directly for
    // a page where person-link.js has not arrived, then showProfile last — the same
    // last resort every other surface uses, and the only one that works before
    // person-file.js executes. Returns false when no door was on the page, so a
    // caller can leave the tap unanswered rather than answer it wrongly.
    function personDoor(raw) {
      var id = canonPid(raw);
      if (!id) return false;
      try {
        var PL = window.PDXPersonLink;
        if (PL && typeof PL.open === 'function' && PL.open(id)) return true;
      } catch (e) {}
      try {
        if (window.PDXPerson && typeof window.PDXPerson.open === 'function' &&
            window.PDXPerson.open(id)) return true;
      } catch (e) {}
      try {
        if (typeof window.showProfile === 'function') { window.showProfile(id); return true; }
      } catch (e) {}
      return false;
    }
    function polRec(id) {
      var p = null;
      try { if (window.PROFILES && window.PROFILES[id]) p = window.PROFILES[id]; } catch (e) {}
      if (!p) { try { if (typeof CMP_DATA !== 'undefined' && CMP_DATA[id]) p = CMP_DATA[id]; } catch (e) {} }
      return p;
    }
    // ONE FACE PER PERSON, AND IT IS THE ROSTER FIELD. A pid with a roster row
    // reads pdxPortrait (roster-portrait.js) — the reader /p/<pid> and the
    // district board use — and nothing else. This row used to ask _getPhotoUrl,
    // whose alias hop reached a `photo` on a live alias document
    // (politicians/klisonbee) that no other surface reads: search painted
    // Karianne Lisonbee while /p/lisonbee_h14 and /district/ut-hd-14 painted 🏛.
    // scripts/sweep-roster-portraits.mjs --live moved those faces onto the field.
    // Only an id with no roster row (a candidate the map still holds) keeps
    // _getPhotoUrl, because it has no field to read.
    function photoFor(id) {
      try {
        var onRoster = typeof CMP_DATA !== 'undefined' && CMP_DATA && CMP_DATA[id];
        if (onRoster && typeof window.pdxPortrait === 'function') return window.pdxPortrait(id) || '';
      } catch (e) {}
      try { if (typeof window._getPhotoUrl === 'function') return window._getPhotoUrl(id) || ''; } catch (e) {}
      return '';
    }
    // ── THE STANCE BLOCK THAT BELONGS TO THIS PERSON ────────────────────
    // ISSUE_STANCE_DATA is keyed by the documented stance convention — a slug of
    // the record's own DISPLAY NAME — so eighteen of the blocks in it are filed
    // under an id PDX_PROFILE_ALIAS has already retired: `ISSUE_STANCE_DATA
    // ['scott_chew']` holds eight cards while `ISSUE_STANCE_DATA['chew_h68']` is
    // empty. Three surfaces in this panel read that table by raw key, and each of
    // them therefore read nothing for the one row the collapse kept — the "On
    // record" chip vanished with the duplicate, and a teammate stored under the
    // canonical id was never counted active on any cluster of the Connections map.
    //
    // _resolveStanceList (stance-helpers.js) is the app's own answer to this
    // question and already walks id → STANCE_ALIASES → name slug. It is asked
    // rather than re-implemented, so the eye cannot come to hold a fourth opinion
    // about whose block is whose. The raw read is the fallback for a page where
    // stance-helpers.js has not executed, which is exactly what every caller did
    // before this existed.
    function stanceListFor(id) {
      if (!id) return [];
      try {
        if (typeof window._resolveStanceList === 'function') {
          var l = window._resolveStanceList(id, polRec(id));
          if (l && l.length) return l;
        }
      } catch (e) {}
      return (window.ISSUE_STANCE_DATA || {})[id] || [];
    }
    // ── THE JUDICIAL REGISTRY, AS A SEARCHABLE LANE ─────────────────────
    // A judge is not in CMP_DATA and is not in PROFILES, on purpose and
    // permanently (judicial-retention.js, THE WALL). Both of the rosters above
    // are therefore the wrong place to look for one, which is why "Pohlman"
    // used to come back as "the eye finds nothing" over a file that renders
    // completely at /p/jill_pohlman: the only door into a judge file was the
    // Door 2 retention band, i.e. only for a Utah reader whose county the
    // district map places.
    //
    // So the registry is its OWN lane, read through its own owner. Nothing
    // here decides a retention fact — PDXJudicial.searchRows() hands over the
    // rows, the words and the status sentence, and this module renders them.
    // Guarded because judicial-data.js is a deferred script and this one is a
    // sync tag: an absent registry is an empty lane, not an exception, and
    // getIndex()'s cache key below moves when it arrives.
    function judgeRows() {
      try {
        var J = window.PDXJudicial;
        if (J && typeof J.searchRows === 'function') {
          var rows = J.searchRows();
          if (Array.isArray(rows)) return rows;
        }
      } catch (e) {}
      return [];
    }
    // The searchable text of ONE record. Lifted out of the people loop below so
    // the same fields are harvested from a retired document as from the record it
    // resolves into — collapsing two rows into one must not make a person harder
    // to find by a word only the duplicate happened to carry.
    function hayParts(d) {
      if (!d) return [];
      var parts = [d.name, d.office, d.state, d.district, d.bio, d.quote, d.tagline, d.summary];
      if (Array.isArray(d.issues)) parts = parts.concat(d.issues);
      else if (typeof d.issues === 'string') parts.push(d.issues);
      if (d.stances && typeof d.stances === 'object') {
        for (var k in d.stances) { if (d.stances[k]) parts.push(d.stances[k]); }
      }
      return parts;
    }

    // ── LANE READINESS ────────────────────────────────────
    // THE EYE MUST NOT DENY WHAT IT HAS NOT LOOKED FOR.
    //
    // Typing 6644 used to flash "The eye finds nothing for 6644", and then, a
    // moment later, H.R. 6644 appeared. Both paints were produced by the same
    // code and only one of them was true. The first was a report on an index that
    // did not exist yet: this script is a plain sync tag, so it runs BEFORE the
    // deferred roster and stance bundles, before the lazily-injected light bill
    // index, and long before the paged /measures fetch that is the only place
    // H.R. 6644 lives at all. A search over an empty haystack returns nothing,
    // and the panel published that nothing as a finding.
    //
    // "Nothing found" and "nothing loaded" are different answers to a reader's
    // question, and the difference is the whole credibility of a record archive:
    // one says the record does not contain this, the other says the record has
    // not arrived. So each lane the eye searches carries three states, and the
    // panel is only ever allowed to print the third:
    //
    //   · WARMING          — the lane's sources have not all landed. "Searching
    //                        the record…". Never "finds nothing", at any point,
    //                        for any query.
    //   · READY, WITH HITS — the ordinary result list.
    //   · READY, WITH NONE — and only here, "The eye finds nothing".
    //
    // Three lanes, named for what a reader is looking for rather than for the
    // files behind them:
    //
    //   people — the roster (CMP_DATA / PROFILES) and the receipts filed against
    //            it (ISSUE_STANCE_DATA). A person and that person's positions are
    //            one record, so they warm and clear together.
    //   bills  — the light inline index (bills-index.js, lazily injected) merged
    //            with the authoritative paged /measures list. THIS is the lane the
    //            defect was reported from.
    //   issues — the national issue categories and the Issue Spotlights.
    //
    // Every lane also has a CEILING. A lane whose source never announces itself —
    // an offline boot, a 404, a bundle nobody ever requests — must not leave the
    // eye saying "Searching the record…" for the rest of the session, because a
    // permanent "searching" is a worse lie than a momentary "nothing". After the
    // deadline a lane is treated as ready and reports honestly on whatever it did
    // manage to load.
    var LANE_DEADLINE_MS = 8000;
    var bootAt = Date.now();
    var billsSettled = false;
    // ── THE MEASURES SLICE IS NOT GOVERNED BY A CLOCK ────────────────────
    // WHAT WAS WRONG, AGAIN, AND WITH A DIFFERENT MEASURE. 8245 — the emergency
    // price relief memorandum — was still being denied on a cold load: the panel
    // painted "Formal 0" and "The eye finds nothing for 8245", and a moment later
    // the same query painted the memo under Legislation & Bills. The first frame
    // was a denial of a record that was already on the wire.
    //
    // The clock is why. The memo lives ONLY in the paged /measures list, which is
    // pulled a hundred rows at a time and can take far longer than eight seconds
    // to walk on a cold function and a cold branch. The ceiling expired while the
    // pages were still landing, laneReady() answered true on the strength of a
    // deadline, and the eye reported an index it had not finished reading.
    //
    // So the measures lane is taken off the clock. It is not like the other three:
    // the roster, the register and the issue library are passive globals — nothing
    // ever announces that a bundle is not coming, which is exactly why they need a
    // ceiling. THIS lane owns its request and is told how it ended, so its wait
    // ends on that outcome and on nothing else. A slice that has not been fetched
    // is cold no matter what the clock says, and a cold slice gets a loading line
    // in the measures group rather than a zero in the Formal count.
    //
    // Two things still end the wait without a response, and neither is a parse
    // clock — both are facts about the REQUEST:
    //   · IT STALLED. Nothing has landed for MEASURES_STALL_MS. The window is
    //     stamped when the request goes out and re-stamped by every page that
    //     arrives, so a long walk that is still making progress never trips it;
    //     only a walk that has gone quiet does.
    //   · IT WAS NEVER ISSUED. bills.js itself never executed, so there is no
    //     request to wait on. A deferred module that has not run half a minute
    //     after the parse ended is absent rather than late.
    var MEASURES_STALL_MS = 30000;
    var measuresAt = 0;        // when the paged request last made progress
    function measuresWarm() {
      if (billsSettled) return true;               // a terminal outcome: rows, none, or a failure
      if (!docReady()) return false;               // nothing deferred has had a turn yet
      if (measuresAt) return (Date.now() - measuresAt) > MEASURES_STALL_MS;
      return (Date.now() - bootAt) > MEASURES_STALL_MS;
    }
    // ── AND THE CEILING'S CLOCK STARTS WHEN A LANE COULD HAVE ARRIVED ────
    // WHAT WAS WRONG. bootAt was stamped the moment this file ran, and this file
    // is a plain synchronous tag partway down a very large document. Every
    // source a lane waits on is behind `defer`: the roster, the register and the
    // measures fetch cannot execute until the parse finishes. So at bootAt none
    // of them had been given a chance yet — and on a slow load the parse alone
    // outruns eight seconds. The ceiling then expired while the page was still
    // loading, laneReady() answered true on a technicality, and the eye printed
    // "finds nothing" for a query the record answers. 8245 typed on a cold load
    // was denied that way.
    //
    // The ceiling is still a ceiling — the deadline is unchanged and nothing
    // warms forever. What moved is where its clock starts: the first instant a
    // deferred script could have run, which is DOMContentLoaded. While the
    // document is still parsing, no lane is past anything, because no lane has
    // been offered a turn.
    function docReady() {
      try { return String(document.readyState || '') !== 'loading'; } catch (e) { return true; }
    }
    try {
      if (!docReady() && document.addEventListener) {
        document.addEventListener('DOMContentLoaded', function () { bootAt = Date.now(); });
      }
    } catch (e) {}
    function pastDeadline() {
      if (!docReady()) return false;
      return (Date.now() - bootAt) > LANE_DEADLINE_MS;
    }
    function stanceCount() {
      try { return Object.keys(window.ISSUE_STANCE_DATA || {}).length; } catch (e) { return 0; }
    }
    function spotlightCount() {
      try {
        return (window.PDXSpotlight && typeof window.PDXSpotlight.list === 'function')
          ? window.PDXSpotlight.list().length : 0;
      } catch (e) { return 0; }
    }
    // pdx-lazy-data.js is the honest witness for a bundle that is legitimately
    // empty: `loaded` flips the moment the file has executed, whether or not it
    // put anything in the global.
    function lazyDone(key) {
      try { return !!(window.PDXLazyData && window.PDXLazyData.loaded(key)); } catch (e) { return false; }
    }
    // The issue REGISTER — the map every issue file is built from. It arrives with
    // alignment-tool.js, which is deferred like everything else here.
    function registerCount() {
      try { return Object.keys(window.ISSUE_MAP || {}).length; } catch (e) { return 0; }
    }
    var LANE_ORDER = ['people', 'bills', 'files', 'issues'];
    var LANE_TESTS = {
      people: function () { return rawPolCount() > 0 && stanceCount() > 0; },
      bills: function () { return measuresWarm(); },
      // THE REGISTER IS ITS OWN LANE. The formal lane's first group — the issue
      // files — is built from ISSUE_MAP. The families and the spotlights are
      // not, and neither of them says anything about whether the register has
      // landed. Asking one question for all three meant a cold register could be
      // reported ready on the strength of a core list that ships inline, and a
      // query a file answers got the panel's denial instead of a loading line.
      // One source, one question, one notice.
      files: function () { return registerCount() > 0; },
      issues: function () {
        return (window.CORE_NATIONAL_ISSUES || []).length > 0 && (lazyDone('spotlights') || spotlightCount() > 0);
      }
    };
    // WHICH LANES THE CEILING SPEAKS FOR. The roster, the register and the issue
    // library wait on globals that never announce their own absence, so a clock is
    // the only thing that can end their wait. The measures lane is told how its
    // request ended — see measuresWarm() — and a deadline that fired while the
    // pages were still landing is what denied 8245, so the ceiling does not get a
    // vote on that lane.
    function clockGoverned(lane) { return lane !== 'bills'; }
    function laneReady(lane) {
      var t = LANE_TESTS[lane];
      if (!t) return true;
      var r = false;
      try { r = !!t(); } catch (e) { r = false; }
      return r || (clockGoverned(lane) && pastDeadline());
    }
    function warmingLanes() {
      return LANE_ORDER.filter(function (l) { return !laneReady(l); });
    }
    // Which lane answers which result category. Politicians and their receipts are
    // two categories over one lane, which is why the warming notice is printed per
    // LANE and not per category — one loading roster is one fact.
    var CAT_LANE = {
      pol: 'people', polAlso: 'people', stance: 'people', bill: 'bills',
      // Files come from the register; families and spotlights come from the core
      // list and the spotlight bundle. Two sources, so two lanes.
      file: 'files', fam: 'issues', spot: 'issues'
    };
    var LANE_TITLES = {
      people: 'Politicians & Positions', bills: 'Legislation & Bills',
      files: 'Issue files \u00b7 the formal record', issues: 'Issues & Hot Topics'
    };
    var LANE_DOTS = { people: '#f5c842', bills: '#9ff0bd', files: '#7dd3fc', issues: '#fb923c' };
    var LANE_NOUNS = {
      people: 'the roster and its receipts', bills: 'the legislation index',
      files: 'the issue register', issues: 'the issue library'
    };

    // ── TWO MODES, ONE BOX ────────────────────────────────────────────────
    // WHAT WAS WRONG. One list called "Issues & Hot Topics" held four different
    // kinds of thing at once: /i/<key> issue files, the fourteen core bundles,
    // Spotlights, and whatever names happened to fuzzy-match. Typed "land pres",
    // a reader asking what the RECORD says about public lands got a wildfire
    // Spotlight first, because a deep local investigation and a formal issue file
    // were competing on one relevance number. They are not competing. They are
    // answers to two different questions, read at two different moments, so they
    // get two lists and the reader says which one they are in.
    //
    // FORMAL IS THE DEFAULT, because this site's claim is the record. It holds the
    // issue files, the families they sit in, the roster (formal-row holders
    // first) and the measures. A Spotlight does not appear in it — not demoted,
    // ABSENT, including as a cross-link chip on a person row: in the formal lane
    // a row's neighbours are formal too.
    //
    // PUBLIC is what was said and reported: Spotlights, quotes, stated positions.
    // No /i/ file row appears in it, and neither does the file lead block.
    //
    // WHAT THE TOGGLE IS NOT. It is not a filter on the query — the string in the
    // box is untouched, `curQ` never changes, and an expanded category stays
    // expanded across a switch, because nothing about the reader's question
    // changed. Only the ranking and the visible groups swap. It is not persisted
    // either: a mode is a posture inside one search session, not a preference.
    // And no party letter is a term in either mode's ordering — see rank().
    //
    // AND A MANDATE IS A THIRD LANE — NOT PUBLIC, AND NOT FORMAL.
    // The People's Mandate is the site's third kind of document, and with two
    // lanes it had nowhere honest to sit. In PUBLIC it would read as a quote: a
    // thing somebody SAID, when a proposed reform is a thing citizens are ASKING
    // FOR and nobody may have said a word about it. In FORMAL it would read as a
    // measure: a thing that was VOTED ON, when a proposed vehicle has no tally at
    // all, not even a failed one. Both readings are wrong in the same direction —
    // they lend the document a standing it has not got — so it gets a lane of its
    // own, labelled for what it is, and the empty state says what it is too.
    //
    // WHAT THE MANDATE LANE MAY NOT CARRY. No formal pattern chip, no Word vs
    // Action figure, no "backs it up" action, no percentage and no party term:
    // every one of those is a reading of a RECORD, and this document has none.
    // Nor does its count enter a formal denominator — laneCounts keeps mandate in
    // its own slot, and formalPatternIndex, Direction Match and Word vs Action
    // never see a mandate row. See mandateItem() and the laneCounts note below.
    var laneMode = 'formal';
    var LANE_MODES = [
      { id: 'formal', label: 'Formal record', ico: '🏛' },
      { id: 'public', label: 'Public & spotlights', ico: '🔦' },
      { id: 'mandate', label: 'Mandate', ico: '📜' }
    ];
    // One list, asked instead of a hardcoded pair of strings, so a third lane
    // cannot be half-added: the toggle, the click handler and PDXEye.lane() all
    // read membership from here.
    function isLaneMode(m) {
      for (var i = 0; i < LANE_MODES.length; i++) { if (LANE_MODES[i].id === m) return true; }
      return false;
    }
    // What each lane holds, in the lane's own words, and where the rest of the
    // record went. The trailing clause is kept in the singular-friendly form
    // "in the other lanes" so the sentence is true with three of them.
    var LANE_SAY = {
      formal: 'Issue files, the families they sit in, the roster and the measures. Spotlights, quotes and mandates are in the other lanes',
      'public': 'Spotlights, quotes and stated positions. Issue files, measures and mandates are in the other lanes',
      mandate: 'People\u2019s Mandate reforms only \u2014 a mandate is a proposed vehicle, not a vote and not a quote. Files, measures and spotlights are in the other lanes'
    };
    var LANE_SHORT = { formal: 'Formal record', 'public': 'Public & spotlights', mandate: 'Mandate' };
    // Each mode says what it holds AND what the OTHER TWO hold, with a count
    // each, so no lane can dead-end a reader who picked the wrong one. A bill
    // number typed in the Mandate lane is not "no results"; it is results in the
    // formal lane, and the sentence under the control names the number.
    function laneModeBar(counts, warm) {
      var h = '<div class="pdx-eye-lane" role="group" aria-label="Which lane of the record to search">';
      for (var i = 0; i < LANE_MODES.length; i++) {
        var m = LANE_MODES[i], on = (m.id === laneMode);
        var nHtml = '';
        if (counts) {
          var cold = laneCountCold(m.id, counts, warm);
          var nAttrs = cold ? ' class="pdx-eye-lane-n is-warm" title="Still loading"' : ' class="pdx-eye-lane-n"';
          nHtml = '<span' + nAttrs + '>' + laneCountText(m.id, counts, warm) + '</span>';
        }
        h += '<button type="button" class="pdx-eye-lane-btn' + (on ? ' is-on' : '') +
          '" data-eye-lane="' + m.id + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
          '<span class="pdx-eye-lane-ico" aria-hidden="true">' + m.ico + '</span>' + esc(m.label) +
          nHtml +
          '</button>';
      }
      var others = [];
      for (var j = 0; j < LANE_MODES.length; j++) {
        var oid = LANE_MODES[j].id;
        if (oid === laneMode) continue;
        others.push(esc(LANE_SHORT[oid] || oid) + ' holds <b>' + (counts ? laneCountText(oid, counts, warm) : 0) + '</b>');
      }
      h += '<span class="pdx-eye-lane-say">' + esc(LANE_SAY[laneMode] || '') +
        (counts ? ': ' + others.join(' and ') + ' for this search.' : '.') + '</span>';
      return h + '</div>';
    }
    // ── TYPE TABS INSIDE THE FORMAL LANE ──────────────────────────────────
    // The Formal record lane holds four kinds of row under one number (62 for
    // "campaign"): issue files and the families they sit in, people, and
    // measures. A chip row under the lane control filters THAT SAME LIST by kind
    // so a reader can reach the right kind in one tap. It is a view over the rows
    // the lane already ranked: nothing is re-scored, re-ordered or re-fetched,
    // the lane counts above are unchanged, and the chip counts are the lengths of
    // the same lists, so Issues + Politicians + Bills is exactly the lane's total.
    //   · All is the default and the current combined view, and it is also the
    //     only view that carries the blocks no chip owns: the pasted-claim block,
    //     the Sunlight thread and the judicial-retention group (a retention seat
    //     is counted in no lane, by design).
    //   · A kind with nothing in it prints no chip; the row itself is not printed
    //     unless at least two kinds have rows, since one kind is the whole lane.
    //   · A new question resets to All, so a chip picked for one query can never
    //     hide the answer to the next.
    var typeMode = 'all';
    var typeShown = 'all';   // the chip in force for the paint in progress (see render)
    var TYPE_TABS = [
      { id: 'all', label: 'All' },
      { id: 'issue', label: 'Issues' },
      { id: 'pol', label: 'Politicians' },
      { id: 'bill', label: 'Bills' }
    ];
    // Which result group belongs to which chip, and which warming lanes a chip
    // may wait on.
    var CAT_TYPE = { file: 'issue', fam: 'issue', pol: 'pol', polAlso: 'pol', bill: 'bill' };
    var TYPE_LANES = { issue: ['files', 'issues'], pol: ['people'], bill: ['bills'] };
    function isTypeMode(m) {
      for (var i = 0; i < TYPE_TABS.length; i++) { if (TYPE_TABS[i].id === m) return true; }
      return false;
    }
    function typeCountsOf(fils, fams, pols, polsAlso, bls) {
      var c = { issue: fils.length + fams.length, pol: pols.length + polsAlso.length, bill: bls.length };
      c.all = c.issue + c.pol + c.bill;
      return c;
    }
    // The chip that is really in force: a chip with nothing behind it falls back
    // to All instead of painting an empty lane.
    function effectiveType(tc) {
      return (typeMode !== 'all' && tc && tc[typeMode] > 0) ? typeMode : 'all';
    }
    function typeTabBar(tc, eff) {
      var kinds = 0;
      if (tc.issue) kinds++;
      if (tc.pol) kinds++;
      if (tc.bill) kinds++;
      if (kinds < 2) return '';
      var h = '<div class="pdx-eye-types" role="tablist" aria-label="Filter the formal record by type">';
      for (var i = 0; i < TYPE_TABS.length; i++) {
        var t = TYPE_TABS[i], n = tc[t.id] || 0;
        if (t.id !== 'all' && !n) continue;
        var on = (t.id === eff);
        h += '<button type="button" role="tab" class="pdx-eye-type-btn' + (on ? ' is-on' : '') +
          '" data-eye-type="' + t.id + '" aria-selected="' + (on ? 'true' : 'false') + '">' +
          esc(t.label) + '<span class="pdx-eye-lane-n">' + n + '</span></button>';
      }
      return h + '</div>';
    }
    // ── A ZERO IS A COUNT OF A RECORD THAT ARRIVED ────────────────────────
    // "Formal 0" is the same claim as "the eye finds nothing", printed as a
    // number, and 8245 was denied in both fonts at once: the memo lives only in
    // the paged /measures list, so while that slice is cold the formal lane's
    // total is not zero — it is unknown. A lane whose count is nothing AND one of
    // whose sources is still loading prints the wait instead of the figure. A lane
    // with hits prints the hits: a number that is short by a lane still coming is
    // a floor, not a lie, and the loading line in that lane's own group says which
    // group is still to be added to.
    function laneCountCold(mode, counts, warm) {
      if (!warm || !warm.length) return false;
      if ((counts && counts[mode]) > 0) return false;
      var cats = MODE_CATS[mode] || [];
      for (var i = 0; i < cats.length; i++) {
        if (warm.indexOf(CAT_LANE[cats[i]]) !== -1) return true;
      }
      return false;
    }
    function laneCountText(mode, counts, warm) {
      return laneCountCold(mode, counts, warm) ? '…' : ((counts && counts[mode]) || 0);
    }
    // THE EMPTY STATE IS THE HONEST STATE, so it is a locked sentence rather than
    // a hidden lane. A search that no reform answers gets this, verbatim — the
    // lane is never dropped from the control just because it came back empty, and
    // the copy explains what the reader was looking for in the first place.
    var MANDATE_EMPTY = 'No mandate on file for this search. A mandate is a proposed vehicle \u2014 not a vote and not a quote.';
    function mandateEmptyHtml() {
      return '<div class="pdx-eye-empty pdx-eye-mand-empty">' + esc(MANDATE_EMPTY) + '</div>';
    }
    // ── HOW MUCH FORMAL RECORD IS ON FILE, FOR ONE PERSON ─────────────────
    // WHAT WAS WRONG. `hasFormalRow` asked one boolean question — does the
    // pattern index hold a row — and the answer partitioned the people lane into
    // two halves. That was enough while the only competitor was a person with
    // nothing at all. It is not enough against the three rows this pass is about:
    //
    //   · A STUB. A PROFILES document with a photo, an office string and a
    //     paragraph of bio, and no act on file anywhere. `hasFormalRow` reads it
    //     as "no", which was right, but only tied it with everybody else who read
    //     "no" — including a member whose file simply had not landed yet.
    //   · A RETIRED ALIAS. Folded into one row upstream (polIdGroups), so it no
    //     longer competes. Kept named here because the id still reaches this
    //     function through a chip and a saved receipt, and the answer must be the
    //     canonical person's, not the retired document's.
    //   · A THIN ROSTER ROW. A candidate or a just-seated member: a real record
    //     with a real office and genuinely nothing formal to count. It read "no"
    //     as well, so a query that touched its bio sat wherever relevance put it —
    //     which on a surname query is frequently above the officeholder with a
    //     hundred and twenty-five acts on the same surname.
    //
    // So the question is now HOW MUCH, in the two units the record itself is kept
    // in, and it is asked of every source that can answer synchronously:
    //
    //   · THE PATTERN INDEX'S OWN SHAPE (PDXConsistency.formalPatternIndex.shape)
    //     — acts judged, issues touched, and how many of those the index could
    //     read a pattern on. This is the live lane and it warms in.
    //   · THE SHIPPED FORMAL INDEX (PDXFormalIndex, formal-index.js) — sourced
    //     acts and distinct measures per pid, generated and shipped, so it answers
    //     on the first keystroke of a cold load and never moves. Taken as a FLOOR
    //     rather than a replacement: the live lane is broader (it holds the
    //     federal record too) and the shipped one is earlier.
    //   · THE EDGE'S FIRST-BYTE BRIEF (PDXPerson.crawlRecord) — the only place a
    //     federal record exists before the roll-call cache lands.
    //
    // AND WHETHER THE LANE HAS ANSWERED AT ALL, which is a different fact from
    // "it answered nothing". A row whose lane has not spoken says "record still
    // landing" (see polItem); a row whose lane answered and held nothing says
    // nothing about a record, and the coverage chip keeps its own honest words.
    //
    // NOTHING HERE IS A SCORE. Every field is a count lifted off a source that
    // already published it, or a boolean about load state. No weight, no
    // threshold, no percentage, no party, no finance, and no comparison with
    // anybody else's record. Memoized on the derivation epoch, like every other
    // read of this row model, because a browse list asks for thirty of these
    // while one keystroke paints.
    var _rdCache = {}, _rdEpoch = -1;
    function recordDepth(pid) {
      var id = String(pid == null ? '' : pid);
      if (!id) return { acts: 0, issues: 0, chars: 0, answered: false };
      var ep = 0;
      try { ep = (typeof window.PDXDataEpoch === 'function') ? window.PDXDataEpoch() : 0; } catch (e) { ep = 0; }
      // The measures lane and the roster arrive outside the epoch's knowledge, so
      // the index key rides with it: a rebuild is exactly when a cached zero has
      // to be re-asked.
      var lens = 'all';
      try { var VR = window.PDXVotingRecord; if (VR && typeof VR.billFocusLens === 'function') lens = VR.billFocusLens() || 'all'; } catch (eL) {}
      var ck = id + '||' + ep + '||' + indexKey + '||' + lens;
      if (_rdEpoch !== ep) { _rdCache = {}; _rdEpoch = ep; }
      if (_rdCache[ck]) return _rdCache[ck];
      var out = { acts: 0, issues: 0, chars: 0, answered: false };
      try {
        var F = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
        if (F && typeof F.shape === 'function') {
          var shp = F.shape(id);
          if (shp) {
            out.acts = shp.judged || 0;
            out.issues = shp.issues || 0;
            out.chars = shp.characterised || 0;
            if (out.issues || out.acts) out.answered = true;
          }
        }
      } catch (e) {}
      try {
        var FI = window.PDXFormalIndex;
        if (FI && typeof FI.acts === 'function') {
          var sa = FI.acts(id) || 0, sm = (typeof FI.measures === 'function' ? FI.measures(id) : 0) || 0;
          if (sa > out.acts) out.acts = sa;
          if (sa || sm) out.answered = true;
          // A REVIEWED EMPTY FILE IS AN ANSWER. The shipped index carries a
          // one-line reason for the files it holds nothing for — seated after the
          // last session, left before the first — and a row with one of those is
          // not waiting on anything.
          if (!out.answered && typeof FI.emptyNote === 'function' && FI.emptyNote(id)) out.answered = true;
        }
      } catch (e) {}
      try {
        var PF = window.PDXPerson;
        if (!out.acts && PF && typeof PF.crawlRecord === 'function') {
          var crawl = PF.crawlRecord(id) || [];
          if (crawl.length) { out.acts = crawl.length; out.answered = true; }
        }
      } catch (e) {}
      try {
        var VR = window.PDXVotingRecord;
        if (VR && typeof VR.memberRecords === 'function' && VR.memberRecords(id)) out.answered = true;
      } catch (e) {}
      _rdCache[ck] = out;
      return out;
    }
    // ── THE FIRST KEY: IS THERE A FORMAL RECORD HERE AT ALL ───────────────
    // The claim the report makes, in one boolean: a pid with a formal index
    // outranks a pid holding only a photo, a bio, a retired alias or a thin
    // roster row. Presence, not magnitude — a member with three acts and a
    // member with a hundred and twenty-five are the same answer to this
    // question, and the keys below decide between them.
    function hasRecord(pid) {
      var d = recordDepth(pid);
      return (d.acts > 0 || d.issues > 0 || d.chars > 0) ? 1 : 0;
    }
    // ── THE LAST KEY: HOW MUCH OF IT, IN THE RECORD'S OWN TWO UNITS ───────
    // Acts on file first, then the issues the index could characterise. Weights
    // 2/1 so the two read strictly in that order rather than summing their way
    // past each other; this is a lexicographic band, not a score.
    //
    // WHY IT IS THE LAST KEY AND NOT THE FIRST. Sorting on magnitude ahead of
    // the name demotes the person the reader named. "mike lee" put Mike Kohler,
    // Mike McKell and Mike Schultz — three Utah legislators with a shipped
    // formal index and a hundred acts each — above Senator Mike Lee, whose
    // federal record is real, is deeper than all three, and simply had not
    // finished loading on the keystroke being painted. That is the reported bug
    // wearing the other coat: a cold file losing to a warm one, decided by which
    // lane happened to arrive first rather than by what the reader asked for.
    //
    // So depth decides between people the query does NOT distinguish — a bare
    // surname where four Lees all match equally — and the name decides when it
    // does. Nothing here can promote a deep file that merely mentions the query
    // above the person the query names.
    function depthTier(pid) {
      var d = recordDepth(pid);
      return (d.acts > 0 ? 2 : 0) + (d.chars > 0 ? 1 : 0);
    }
    // HOW STRONGLY DOES THE QUERY NAME THIS PERSON? Four strengths, read off the
    // row's own name and nothing else:
    //   3 — the whole name typed out ("donald trump").
    //   2 — every word typed is a whole word of the name ("trump", "mike lee").
    //   1 — every word typed starts a word of the name ("trum", "mike l") — the
    //       shape a phone keyboard produces on the way to the whole word.
    //   0 — anything else: a substring inside a word, a fuzzy near-miss, a bio,
    //       an office or a state.
    //
    // WHY IT IS THE FIRST KEY. "trump" answered with Chris Garten and Rodric Bray
    // above Donald Trump on any device whose roll-call lanes had already landed:
    // both legislators mention him in their files and both hold a formal record,
    // and a president casts no roll calls, so the record key put two people the
    // reader did not type above the one they did. "donald trump" put Byron
    // Donalds, Donald Norcross and Donald Beyer first for the same reason. A clear
    // name is the answer to a name search; record depth and volume only decide
    // between people the query names equally well (four Lees, two Chews).
    function nameStrength(e, q) {
      var name = String(e && e.titleLc || '');
      if (!name || !q) return 0;
      if (name === q) return 3;
      var toks = e.tokens || [];
      var qt = q.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      if (!toks.length || !qt.length) return 0;
      var whole = true;
      for (var i = 0; i < qt.length; i++) {
        if (toks.indexOf(qt[i]) !== -1) continue;
        whole = false;
        if (!tokenPrefix(toks, qt[i])) return 0;
      }
      return whole ? 2 : 1;
    }
    // The same key as a stable partition, for the lane that has no record keys:
    // the people the query names lead, in the relevance order rank() gave them,
    // and everybody else follows in theirs. Nothing is dropped or re-scored.
    function namedFirst(list, q) {
      var keyed = [];
      for (var i = 0; i < list.length; i++) keyed.push({ e: list[i], i: i, n: nameStrength(list[i], q) });
      keyed.sort(function (a, b) { return (b.n - a.n) || (a.i - b.i); });
      return keyed.map(function (r) { return r.e; });
    }
    // Did the query name the OFFICE — "senator", "utah state representative",
    // "governor"? Read off the row's own sub line, which is office · district ·
    // state and nothing else, so a bio cannot reach it.
    function officeHit(e, terms) {
      var sub = norm(e.sub || '');
      if (!sub || !terms || !terms.length) return 0;
      for (var i = 0; i < terms.length; i++) { if (sub.indexOf(terms[i]) === -1) return 0; }
      return 1;
    }
    // ── THE FORMAL LANE'S PEOPLE ORDER ────────────────────────────────────
    // A STABLE RE-ORDER OF AN ALREADY-RANKED LIST, exactly as the binary
    // partition it replaces was. score() and rank() are untouched: what enters
    // here has already passed the relevance gate, so this decides the order of
    // the answer and never what counts as an answer. A person with nothing on
    // file keeps their place relative to the others and stays findable by name.
    //
    // FOUR KEYS: how strongly the query names the person (see nameStrength —
    // a named person is never buried behind a deeper file), then whether a
    // formal record is on file, then whether the query is the office, then how
    // much record there is.
    // Ties fall through to the relevance order the list arrived in, which is what
    // makes this stable — `i` is the original index and it is the last term.
    //
    // WHAT IS NOT A TERM, AND CANNOT BECOME ONE: party, any Direction Match or
    // Word-vs-Action percentage, and anything from the finance lane. None of the
    // three is read by any function this one calls.
    function recordFirst(list, q, terms) {
      var keyed = [];
      for (var i = 0; i < list.length; i++) {
        keyed.push({
          e: list[i], i: i,
          f: hasRecord(list[i].id),
          n: nameStrength(list[i], q),
          o: officeHit(list[i], terms),
          t: depthTier(list[i].id)
        });
      }
      keyed.sort(function (a, b) {
        return (b.n - a.n) || (b.f - a.f) || (b.o - a.o) || (b.t - a.t) || (a.i - b.i);
      });
      return keyed.map(function (r) { return r.e; });
    }

    // ── A CITATION IS A DESTINATION, NOT A SEARCH TERM ────────────────────
    // WHAT WAS WRONG. "S. 129" is not a description of anything a reader wants
    // ranked: it is the name of one document, and there is exactly one measure it
    // can mean. The panel scored it as prose — the digits landed in eight
    // legislators' haystacks before the measure's own row, and the measures group
    // renders last in this lane, so S. 129 sat ninth and Enter opened a person
    // nobody had asked about. "H.R. 1" was the same defect from the other side:
    // the exact measure ranked fifth behind H.R. 1919, H.R. 1048 and H.R. 1968,
    // because a longer number contains the shorter one as a substring.
    //
    // So a query that IS a citation is answered with that citation's measure, at
    // the top, above the roster. This is not a boost and not a new score: it is
    // the recognition that the query already named its answer. Everything else in
    // the panel is untouched, including the measure's own group, its cap and the
    // relevance order of everything below the promoted row.
    //
    // WHAT COUNTS AS A CITATION. The federal and Utah shapes the record actually
    // holds, with or without the dots and the space — "H.R. 6644", "hr6644",
    // "H.B. 400", "S. 129", "H.J.Res. 88", "S.Con.Res. 7" — and nothing else. A
    // phrase with a citation buried in it ("who voted for H.R. 1") is prose and
    // stays prose: the reader is asking a question, not naming a document.
    var CITE_RE = /^\s*(h|s)\s*\.?\s*(r|b|j\s*\.?\s*res|con\s*\.?\s*res|res)?\s*\.?\s*(\d{1,6})\s*$/i;
    function citeOf(str) {
      var m = CITE_RE.exec(String(str == null ? '' : str));
      if (!m) return null;
      // "S. 129" has no second letter and IS a citation; "H. 129" is not a shape
      // either chamber prints, so a bare "h" is refused.
      var kind = (m[2] || '').replace(/[^a-z]/gi, '').toLowerCase();
      var chamber = m[1].toLowerCase();
      if (!kind && chamber !== 's') return null;
      return { cite: chamber + kind, n: String(parseInt(m[3], 10)) };
    }
    // A BARE NUMBER IS A CITATION ONLY WHEN IT IS UNAMBIGUOUS. "6644" names one
    // measure in the whole index, so a reader who types it has named a document;
    // "1" names seven, so they have not, and the ranking keeps its answer.
    var DIGITS_RE = /^\s*(\d{1,6})\s*$/;
    function citeMatches(list, q) {
      var c = citeOf(q), out = [];
      var digits = c ? null : (DIGITS_RE.exec(String(q || '')) || [])[1];
      if (!c && !digits) return out;
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        if (!e || e.kind !== 'bill' || !e.number) continue;
        var ec = citeOf(e.number);
        if (!ec) continue;
        if (c ? (ec.cite === c.cite && ec.n === c.n) : (ec.n === String(parseInt(digits, 10)))) out.push(e);
      }
      // Two measures can legitimately share a citation — "H.B. 400" names a
      // different bill in every Utah general session — and both are the answer,
      // in the order the ranking already put them in. A bare number that reaches
      // more than one measure is not a citation at all.
      if (!c && out.length !== 1) return [];
      return out;
    }
    // The ranked list with the cited measure(s) at its head. The measure is taken
    // from the FULL index when the ranking never reached it — a citation the
    // panel holds and did not surface is the reported bug, not a ranking opinion
    // — and the cap is respected, so the group's length does not move.
    function citeFirst(ranked, all, q) {
      var hits = citeMatches(ranked, q);
      if (!hits.length) {
        var deep = citeMatches(all || [], q);
        if (!deep.length) return { list: ranked, lead: false };
        hits = deep;
      }
      var head = [], tail = [];
      for (var i = 0; i < ranked.length; i++) {
        if (hits.indexOf(ranked[i]) === -1) tail.push(ranked[i]);
      }
      for (var j = 0; j < hits.length; j++) head.push(hits[j]);
      return { list: head.concat(tail).slice(0, ranked.length || head.length), lead: true };
    }

    // A BILL NAMED BY ITS NAME LEADS THE FORMAL LANE. "save act" is the name of
    // H.R. 22, but the formal lane prints Issue files first, so the bill sat
    // below a stack of issue files and the reader had to scroll to it. When the
    // query is exactly one of a bill's own names (its title, short title,
    // acronym or parenthetical short name, ignoring case and punctuation), or
    // the start of such a name on a word boundary with at least two words or
    // five letters typed, those bills move to the head of the measures list and
    // the measures group moves ahead of the issue files — the same promotion a
    // citation ("H.R. 22") already gets. Exact names lead prefix matches.
    function nameKey(s) { return String(s || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim(); }
    function billNameMatch(e, qk) {
      var names = (e && e.names) || [];
      var best = 0;
      for (var i = 0; i < names.length; i++) {
        var nk = nameKey(names[i]);
        if (!nk) continue;
        if (nk === qk) return 2;
        if (nk.indexOf(qk + ' ') === 0) best = 1;
      }
      // The display title can carry the short name too ("… (BAAJA)").
      var tk = nameKey(e && e.title);
      if (tk && tk === qk) return 2;
      return best;
    }
    function nameFirst(ranked, all, q) {
      var qk = nameKey(q);
      if (qk.length < 3) return { list: ranked, lead: false };
      var words = qk.split(' ').length;
      var allowPrefix = words >= 2;
      var pool = [], seen = [];
      (ranked || []).concat(all || []).forEach(function (e) {
        if (!e || e.kind !== 'bill' || seen.indexOf(e) !== -1) return;
        seen.push(e);
        pool.push(e);
      });
      var exact = [], prefix = [];
      pool.forEach(function (e) {
        var m = billNameMatch(e, qk);
        if (m === 2) exact.push(e);
        else if (m === 1 && allowPrefix) prefix.push(e);
      });
      var hits = exact.concat(prefix);
      if (!hits.length) return { list: ranked, lead: false };
      var tail = (ranked || []).filter(function (e) { return hits.indexOf(e) === -1; });
      return { list: hits.concat(tail), lead: true };
    }

    // ── build the search index (people + issues), memoized ────────────
    var index = null, indexKey = '', relCache = {};
    function buildIndex() {
      // `issues` is Spotlights only now. The fourteen bundles are `families` and
      // the register's own keys are `files`, because the toggle above renders
      // them as three separate answers and one mixed array cannot be ordered
      // three ways at once.
      var people = [], issues = [], families = [], files = [], judges = [];

      // Politicians — mirror the app's browse haystack so a nav search and the
      // "All Politicians" search surface the same records.
      var polGroups = polIdGroups();
      polGroups.ids.forEach(function (id) {
        var alsoKnownAs = polGroups.groups[id] || [id];
        var d = polRec(id);
        // The row reads from the record its own address opens. Only if that record
        // carries no name at all does a retired sibling's stand in, so a collapse
        // can never turn a findable person into no result.
        if (!d || !d.name) {
          for (var ai = 0; ai < alsoKnownAs.length; ai++) {
            var altRec = polRec(alsoKnownAs[ai]);
            if (altRec && altRec.name) { d = altRec; break; }
          }
        }
        if (!d || !d.name) return;
        var parts = hayParts(d);
        // Every address that resolves into this row contributes its text to it, so
        // a term that only ever appeared in the duplicate document still reaches
        // the one person it was about.
        alsoKnownAs.forEach(function (alt) {
          if (alt !== id) parts = parts.concat(hayParts(polRec(alt)));
        });
        var pc = partyChip(d.party);
        if (pc) parts.push(pc.label === 'R' ? 'republican gop' : pc.label === 'D' ? 'democrat democratic' : 'independent');
        var sub = [d.office, d.district, d.state].map(function (x) { return String(x == null ? '' : x).trim(); })
          .filter(Boolean).join(' · ');
        people.push({
          kind: 'pol', id: id, title: d.name,
          titleLc: norm(d.name),
          tokens: norm(d.name).split(/[^\p{L}\p{N}]+/u).filter(Boolean),
          sub: sub, icon: d.icon || '🏛', party: pc,
          hay: parts.filter(Boolean).join(' ').toLowerCase()
        });
      });

      // ── JUDICIAL RETENTION SEATS ─────────────────────────────────────────
      // A SEPARATE LANE, AND EVERY FIELD IN IT IS AN IDENTITY FIELD. Name, the
      // court, the unit that tells two trial judges apart, the word a reader
      // types when they know no name ("retention"), and the pid — because a
      // citation and a share link both spell a judge by id and both should
      // reach the file.
      //
      // WHAT IS DELIBERATELY ABSENT. No `party` key, so polItem's party chip
      // cannot be painted from this row and rank() has no party string to see.
      // No office/state/bio/stance text, so nothing here can be mistaken for a
      // legislator's haystack. The row's kind is 'judge' and not 'pol', which
      // is what keeps it out of entryPolId(), out of relBlock(), out of
      // actionsFor() and out of the formal-record ordering in recordFirst() —
      // four surfaces that would each have read a legislator's apparatus onto a
      // court seat.
      judgeRows().forEach(function (j) {
        if (!j || !j.pid || !j.name) return;
        var unit = (j.unitLabel && j.unitLabel !== 'Statewide') ? j.unitLabel : '';
        judges.push({
          kind: 'judge', id: j.pid, title: j.name,
          titleLc: norm(j.name),
          tokens: norm(j.name).split(/[^\p{L}\p{N}]+/u).filter(Boolean),
          // name · court · status, which is the whole row. The unit rides with
          // the court for a trial seat and is dropped for a statewide one,
          // where "Statewide" next to "Utah Supreme Court" says nothing twice.
          sub: [j.court, unit, j.status].filter(Boolean).join(' \u00b7 '),
          icon: '\u2696',
          hay: [j.name, j.court, j.courtShort, j.courtSeat, j.districtLabel,
                j.unitLabel, j.term, j.pid].filter(Boolean).join(' ').toLowerCase()
        });
      });

      // Issue Spotlights (Hot Topics) — deep, sourced local investigations.
      try {
        if (window.PDXSpotlight && typeof window.PDXSpotlight.list === 'function') {
          window.PDXSpotlight.list().forEach(function (sp) {
            if (!sp || !sp.slug) return;
            var desc = sp.blurb || sp.summary || sp.metaDescription || '';
            var parts = [sp.title, sp.place, sp.eyebrow, desc, sp.summary, sp.controversy, sp.searchKeywords];
            // Phase 2 — pull the key claims/sections into the haystack so a query
            // can reach a Spotlight through its timeline or the way people group.
            if (Array.isArray(sp.timeline)) sp.timeline.forEach(function (t) { if (t && t.text) parts.push(t.text); });
            if (Array.isArray(sp.groups)) sp.groups.forEach(function (g) { if (g && g.label) parts.push(g.label); });
            if (Array.isArray(sp.evidence)) sp.evidence.forEach(function (ev) { if (ev && ev.label) parts.push(ev.label); });
            issues.push({
              kind: 'spotlight', slug: sp.slug, title: sp.title || 'Issue Spotlight',
              titleLc: norm(sp.title),
              tokens: norm(sp.title).split(/[^\p{L}\p{N}]+/u).filter(Boolean),
              sub: sp.place ? ('🔦 Spotlight · ' + sp.place) : '🔦 Issue Spotlight',
              desc: desc, icon: '🔦',
              hay: parts.filter(Boolean).join(' ').toLowerCase()
            });
          });
        }
      } catch (e) {}

      // ── THE THIRTEEN, AS A TABLE OF CONTENTS ────────────────────────────
      // A core is a place to browse from: it has no record of its own and nothing
      // characterises a person "on" a core (see pdx-issue-family.js). So the row
      // is `kind: 'family'`, not `kind: 'issue'`, and activating it opens the
      // desk's own family shelf — the inventory and the child chips under it —
      // instead of the 882-person ranking that used to answer a bundle query as
      // though the bundle itself had been read. The ranking still exists; it is
      // one tap deeper, behind the key the reader actually meant.
      //
      // AND THE ROW IS NOT AN ADDRESS. It used to be an anchor on the core's own
      // path, which resolved to no file and left the reader looking at nothing —
      // see issueFileHref() and navigate('family') below. A family is a door on
      // this page, not a document with a citation.
      try {
        var core = window.CORE_NATIONAL_ISSUES || [];
        core.forEach(function (ci) {
          if (!ci || !ci.label) return;
          var parts = [ci.label, ci.blurb].concat(ci.keys || []);
          var kidN = (ci.keys || []).length;
          families.push({
            kind: 'family', issueKey: ci.key, keys: (ci.keys || []).slice(), title: stripEmoji(ci.label) || ci.label,
            titleLc: norm(stripEmoji(ci.label) || ci.label),
            tokens: norm(ci.label).split(/[^\p{L}\p{N}]+/u).filter(Boolean),
            sub: 'Issue family · ' + (kidN
              ? (kidN + ' key' + (kidN === 1 ? '' : 's') + ' filed under it · opens the issue desk')
              : 'no keys filed under it yet'),
            desc: ci.blurb || '', icon: leadEmoji(ci.label) || '🎯',
            hay: parts.filter(Boolean).join(' ').toLowerCase()
          });
        });
      } catch (e) {}

      // ── THE ISSUE FILES, REACHABLE AS THEMSELVES ────────────────────────
      // `lands_preserve` is a published key with a label, a chip and mapped
      // measures, and it had no row in this index at all: the eye only ever
      // scanned the fourteen bundles, so a query that named a key got whichever
      // bundle's curated keywords happened to contain the word. Every published
      // ISSUE_MAP key is a row here, filed under `file`, and the row's address is
      // the key's own /i/<key>.
      //
      // A CORE KEY IS NOT LISTED TWICE. Some keys are both — `guns` is a shipped
      // key and one of the thirteen — and /i/<coreKey> opens the same desk either
      // way, so the bundle keeps the family row and the file list skips it.
      //
      // THE KEY IS SPELT OUT ("lands preserve") beside its label, so a reader who
      // types the slug and a reader who types the words both land on it. The key
      // itself is never re-spelt, aliased or stemmed: PUBLISHED is the register's
      // own test (a key with no label is scaffolding), asked of PDXIssueFamily.
      try {
        var IM = window.ISSUE_MAP || {};
        var FAM = window.PDXIssueFamily;
        var coreKeySet = {};
        (window.CORE_NATIONAL_ISSUES || []).forEach(function (c) { if (c && c.key) coreKeySet[c.key] = 1; });
        Object.keys(IM).forEach(function (k) {
          var rec = IM[k];
          if (!rec || !rec.label) return;   // unpublished scaffolding has no face to print
          if (coreKeySet[k]) return;        // a bundle is a family row, not a file row
          var lbl = stripEmoji(rec.label) || rec.label;
          var coreKey = '', coreLbl = '';
          try { if (FAM && typeof FAM.coreOf === 'function') coreKey = FAM.coreOf(k) || ''; } catch (fe) {}
          try { if (coreKey && FAM && typeof FAM.label === 'function') coreLbl = stripEmoji(FAM.label(coreKey)) || ''; } catch (fe) {}
          var spelled = k.replace(/_/g, ' ');
          var fparts = [k, spelled, rec.label, rec.chip, coreLbl].concat(rec.keywords || []);
          files.push({
            kind: 'issuefile', issueKey: k, coreKey: coreKey, coreLabel: coreLbl,
            keys: [k],
            title: lbl,
            titleLc: norm(lbl + ' ' + spelled),
            tokens: norm(lbl + ' ' + spelled).split(/[^\p{L}\p{N}]+/u).filter(Boolean),
            sub: coreLbl ? ('Issue file · in ' + coreLbl) : 'Issue file · the formal record',
            desc: '', icon: leadEmoji(rec.label) || '🏛',
            hay: fparts.filter(Boolean).join(' ').toLowerCase()
          });
        });
      } catch (e) {}

      // Individual promises / positions & Evidence Locker receipts. Each stance
      // card (a topic + sourced position, sometimes a campaign pledge) is its own
      // searchable record, tagged to a politician and an issue key. This is what
      // lets the eye surface specifics — "closed-loop cooling", "truth in taxation"
      // — not just names. Resolved from the same live data the Evidence Locker reads.
      var stances = [];
      try {
        var SD = window.ISSUE_STANCE_DATA || {};
        Object.keys(SD).forEach(function (rawPid) {
          var list = SD[rawPid];
          if (!Array.isArray(list)) return;
          // A receipt is tagged to a PERSON, so it is tagged to the id that
          // person's file opens at. 18 of the 29 retired ids carry a curated
          // stance block — that is the documented convention, the block is filed
          // under the roster record's display-name slug — and every receipt row
          // minted from one used to read the slug back out as its name
          // ("scott chew"), file itself under the retired id for My Team and
          // Share, and send "Jump to politician" at an address that redirects.
          // The block is not moved; only the id the ROW carries is canonicalised.
          var pid = rawPid;
          try {
            if (typeof window.PDXProfilePid === 'function') pid = window.PDXProfilePid(rawPid) || rawPid;
          } catch (e) { pid = rawPid; }
          var d = polRec(pid);
          var pname = (d && d.name) || pid.replace(/_/g, ' ');
          var psub = d ? [d.office, d.state].map(function (x) { return String(x == null ? '' : x).trim(); }).filter(Boolean).join(' · ') : '';
          list.forEach(function (st) {
            if (!st || !st.topic) return;
            var srcLabel = (st.source && st.source.label) || '';
            var parts = [st.topic, st.text, st.evidence, pname, psub, st.issueKey, srcLabel];
            stances.push({
              kind: 'stance', id: pid, title: st.topic,
              titleLc: norm(st.topic),
              tokens: norm(st.topic + ' ' + pname).split(/[^\p{L}\p{N}]+/u).filter(Boolean),
              polName: pname, polSub: psub, icon: st.icon || '🧾',
              pos: st.pos || st.issueStance || '', issueKey: st.issueKey || '',
              pledge: !!st.pledge, strength: st.strength || '', sourceLabel: srcLabel,
              snippet: st.text || st.evidence || '',
              hay: parts.filter(Boolean).join(' ').toLowerCase()
            });
          });
        });
      } catch (e) {}

      // Bills & Legislation — the Voting Record measures, made first-class in the eye
      // so it is the ONE place that reaches politicians, positions, issues, Spotlights
      // AND legislation. Sourced from the live /measures list once fetched (full,
      // authoritative) merged with the inline light index (instant + curated search
      // keywords). Live entries win on the natural key; the inline `keywords` are
      // always folded in so a curated bill (e.g. the Farm Bill) stays reachable by the
      // plain-language terms people type — "pesticide liability", "farm bill", "7567".
      var bills = [];
      try {
        var issLabel = (typeof window._issueLabel === 'function') ? window._issueLabel : function () { return ''; };
        // keyword lookup from the inline index, keyed by congress|number
        // THE NATURAL KEY IS SITTING AND NUMBER. "H.B. 208" names a different
        // Utah bill in every general session, and a key of congress|number gave
        // every state bill the same empty congress — so the second session's
        // H.B. 208 was folded into the first and could not be found at all. The
        // sitting is the congress, or the Utah session code the live card
        // carries in externalIds and the bill-page index carries as `sitting`.
        var sittingOf = function (b) {
          if (b.sitting) return String(b.sitting);
          var x = b.externalIds;
          if (x && typeof x === 'object' && x.utahSession) return String(x.utahSession);
          return (b.congress != null && b.congress !== '') ? String(b.congress) : '';
        };
        var inlineKw = {};
        if (Array.isArray(window.PDX_BILLS_INDEX)) {
          window.PDX_BILLS_INDEX.forEach(function (b) {
            if (b && b.number) inlineKw[sittingOf(b) + '|' + b.number] = b.keywords || '';
          });
        }
        // EVERY BILL PAGE, FROM THE BILL PAGES' OWN LIST. bill-search-index.js is
        // generated in the same run as the /b/ documents (gen-bill-docs.mjs), one
        // row per page. It is the last pool, so the live card and the curated
        // inline entry still win on a bill they both hold; it is what makes a bill
        // the live walk has not reached — or never will — findable at all.
        var pageRows = [];
        if (Array.isArray(window.PDX_BILL_SEARCH)) {
          window.PDX_BILL_SEARCH.forEach(function (r) {
            if (!r || !r[1]) return;
            var sit = String(r[0] || '');
            pageRows.push({
              sitting: sit, number: r[1], title: r[2] || '', status: r[3] || '', chamber: r[4] || '',
              issueKeys: Array.isArray(r[5]) ? r[5] : [],
              congress: /^\d+$/.test(sit) ? Number(sit) : null,
              measureType: /\u2014|^PN/.test(r[1]) ? 'nomination' : /Amdt\./.test(r[1]) ? 'amendment' : /Res\./.test(r[1]) ? 'resolution' : 'bill',
              keywords: /GS$/i.test(sit) ? ('utah ' + sit.slice(0, 4) + ' general session state legislature') : ''
            });
          });
        }
        // A LIVE ROW MUST NOT ERASE A PAGE'S SEARCH WORDS. The live list is
        // first so it wins identity (id, status, sitting), but its title is
        // often the official short title without the acronym the bill page
        // is searched by — "BAAJA" lives on S. 5653's page-index row as
        // "(BAAJA)", not in the Voting Record title. Skipping a later row
        // for the same sitting|number used to drop those words, so "baaj"
        // (typed while only the page index was loaded) found the bill and
        // "baaja" (typed after the live list arrived) found nothing.
        function billWords(b) {
          var out = [], seenW = {};
          function add(s) {
            s = String(s == null ? '' : s).trim();
            if (!s) return;
            var k = norm(s);
            if (!k || seenW[k]) return;
            seenW[k] = 1; out.push(s);
          }
          add(b.title); add(b.shortTitle); add(b.acronym); add(b.keywords);
          var joined = out.join(' ');
          var re = /\(([A-Za-z][A-Za-z0-9]{1,11})\)/g, m;
          while ((m = re.exec(joined))) add(m[1]);
          return out;
        }
        function billNames(b) {
          var out = [];
          [b.title, b.shortTitle, b.acronym].concat(Array.isArray(b.aliases) ? b.aliases : []).forEach(function (x) {
            x = String(x == null ? '' : x).trim();
            if (!x) return;
            if (out.indexOf(x) === -1) out.push(x);
            var m, re = /\(([^()]{2,40})\)/g;
            while ((m = re.exec(x))) if (out.indexOf(m[1].trim()) === -1) out.push(m[1].trim());
            var bare = x.replace(/\s*\([^()]*\)\s*/g, ' ').trim();
            if (bare && out.indexOf(bare) === -1) out.push(bare);
          });
          return out;
        }
        function foldBillWords(entry, b) {
          billNames(b).forEach(function (nm) {
            entry.names = entry.names || [];
            if (entry.names.indexOf(nm) === -1) entry.names.push(nm);
          });
          var words = billWords(b);
          for (var wi = 0; wi < words.length; wi++) {
            var lc = norm(words[wi]);
            if (!lc) continue;
            if (entry.hay.indexOf(lc) === -1) entry.hay += ' ' + lc;
            if (entry.titleLc.indexOf(lc) === -1) entry.titleLc += ' ' + lc;
            lc.split(/[^\p{L}\p{N}]+/u).filter(Boolean).forEach(function (tok) {
              if (tok && entry.tokens.indexOf(tok) === -1) entry.tokens.push(tok);
            });
          }
          // Prefer a display title that already carries the short name in
          // parentheses, so the row a reader sees matches the page.
          var incoming = String(b.shortTitle || b.title || '').trim();
          if (incoming && /\(([A-Za-z][A-Za-z0-9]{1,11})\)/.test(incoming) &&
              !/\(([A-Za-z][A-Za-z0-9]{1,11})\)/.test(entry.title || '')) {
            entry.title = incoming;
          }
        }
        var billSeen = {}, billPools = [];
        if (Array.isArray(window.__pdxEyeBillsLive)) billPools.push(window.__pdxEyeBillsLive); // full live list wins identity
        if (Array.isArray(window.PDX_BILLS_INDEX)) billPools.push(window.PDX_BILLS_INDEX);
        if (pageRows.length) billPools.push(pageRows);
        billPools.forEach(function (pool) {
          pool.forEach(function (b) {
            if (!b || !b.number) return;
            var sitting = sittingOf(b);
            var natKey = sitting + '|' + b.number;
            if (billSeen[natKey]) { foldBillWords(billSeen[natKey], b); return; }
            var numRaw = String(b.number);
            var numCompact = numRaw.replace(/[^a-z0-9]/gi, '');          // "hr7567"
            var numDigits = (numRaw.match(/\d+/g) || []).join(' ');       // "7567"
            // The flagged issue joins the set when the index omits it — that is a
            // MEMBERSHIP fix, and it used to `unshift`, which also made it the topic
            // a searcher read first. Membership is kept; the queue-jump is not. The
            // list is then put in the shared Big Picture order so a search result
            // names a bill's topics in the same sequence as the bill's own page.
            var ikeys = (b.issueKeys || []).slice();
            if (b.primaryIssue && ikeys.indexOf(b.primaryIssue) === -1) ikeys.push(b.primaryIssue);
            if (typeof window._pdxBigPictureKeys === 'function') {
              try { ikeys = window._pdxBigPictureKeys(ikeys, { labelFn: issLabel }); } catch (e) {}
            }
            var issueLabels = ikeys.map(function (k) { try { return issLabel(k) || ''; } catch (e) { return ''; } });
            // A result row is one line, so a bundle of twelve topics genuinely does
            // not fit. What it must not do is print three of them and stop, which
            // reads as "this bill is about these three". It now names what it can
            // and states the total it could not, so the number a reader carries to
            // the bill page is the real one.
            // The labels are filtered, so the KEYS are filtered in the same pass. Build
            // them apart and a chip ends up wearing the colour of the topic beside it
            // the moment one key in the middle of the bundle has no label.
            var namedLbls = [], namedKeys = [];
            for (var li = 0; li < issueLabels.length; li++) {
              if (!issueLabels[li]) continue;
              namedLbls.push(issueLabels[li]);
              namedKeys.push(ikeys[li] || '');
            }
            var descTxt = namedLbls.slice(0, 3).join(' · ');
            if (namedLbls.length > 3) descTxt += ' · +' + (namedLbls.length - 3) + ' more of ' + namedLbls.length + ' topics';
            var kw = [b.keywords || inlineKw[natKey] || '', sitting].filter(Boolean).join(' ');
            var disp = b.shortTitle || b.title || numRaw;
            var chamberW = b.chamber === 'senate' ? 'senate' : b.chamber === 'house' ? 'house' : (b.chamber || '');
            var typeW = (b.measureType === 'resolution' ? 'resolution' : b.measureType === 'nomination' ? 'nomination' :
              b.measureType === 'litigation' ? 'litigation lawsuit court case' : b.measureType === 'amendment' ? 'amendment' : 'bill') + ' legislation measure';
            // A SEQUEL'S NUMERAL IS ALSO ITS NUMBER. "Epstein Files Transparency Act
            // II" is the second Act, and a reader types "epstein 2". The title's own
            // Roman numerals (II to IX, standing alone and in capitals, the way a
            // short title prints them) are indexed beside it as Arabic digits, so
            // the digit lands on the title the way a bill number's digits do. One
            // rule for every bill; the printed title is not changed.
            var romanW = romanDigits([b.title, b.shortTitle].filter(Boolean).join(' '));
            var parts = [numRaw, numCompact, numDigits, b.title, b.shortTitle, b.acronym, romanW, kw, typeW, chamberW,
              ('congress ' + (b.congress || '')), b.status].concat(ikeys).concat(issueLabels);
            var chamberLbl = chamberW === 'senate' ? 'Senate' : chamberW === 'house' ? 'House' : '';
            var billEntry = {
              kind: 'bill', number: numRaw, id: (b.id != null ? b.id : null), sitting: sitting,
              title: disp,
              titleLc: norm(numRaw + ' ' + disp + (b.acronym ? ' ' + b.acronym : '')),
              tokens: norm(numRaw + ' ' + numCompact + ' ' + disp + ' ' + (b.acronym || '') + ' ' + romanW + ' ' + kw).split(/[^\p{L}\p{N}]+/u).filter(Boolean),
              sub: numRaw + (chamberLbl ? ' · ' + chamberLbl : '') +
                (sitting ? ' · ' + (/^\d+$/.test(sitting) ? sitting + 'th Congress' : (/GS$/i.test(sitting) ? 'Utah ' + sitting.slice(0, 4) : sitting)) : '') +
                (b.isOmnibus ? ' · omnibus' : ''),
              desc: descTxt,
              // The same labels descTxt is joined from, kept apart. The row prints
              // them as separate chips now and needs the seams; `desc` stays for
              // shape parity with the issue entries above, which do still read it.
              topics: namedLbls.slice(),
              // Paired with `topics` index for index: the label a chip prints and the
              // vocabulary key it takes its colour from.
              topicKeys: namedKeys.slice(),
              icon: '🏛️', issueKey: b.primaryIssue || (ikeys[0] || ''), issueKeys: ikeys,
              status: b.status || '',
              // The curated card's own keywords (hand-written: the plain terms a
              // reader types for the bill's headline provisions). See billBoost.
              kwLc: ' ' + norm(b.keywords || inlineKw[natKey] || '').replace(/[^\p{L}\p{N}]+/gu, ' ') + ' ',
              // The bill's own names (title, short title, acronym, parenthetical
              // short name), kept apart from the haystack so a query that IS one
              // of those names can be recognised as naming this bill. See nameFirst.
              names: billNames(b),
              hay: parts.filter(Boolean).join(' ').toLowerCase()
            };
            foldBillWords(billEntry, b);
            billSeen[natKey] = billEntry;
            bills.push(billEntry);
          });
        });
      } catch (e) {}

      // ── THE MANDATE LANE'S OWN LIST ───────────────────────────────────
      // READ FROM THE ONE REGISTRY. window._pdxMandateItems is the mandate
      // bridge's own array (index.html) \u2014 the same list the Evidence Locker's
      // per-reform filter and every mandate chip already read. No second copy is
      // kept here and no key is minted here: a reform's issueKey is whatever the
      // bridge filed it under, and a reform the bridge left unbridged simply has
      // none. Guarded, because the bridge is inline script and this module can be
      // booted (and tested) without it.
      //
      // The row carries the reform, the tracked issues it is filed against, and
      // its agenda id \u2014 which is the address of the mandate surface that already
      // exists. It carries no pid, no tally and no score, so nothing downstream
      // can mistake it for a person or a measure.
      var mandates = [];
      try {
        var MI = window._pdxMandateItems;
        var mLabel = (typeof window._issueLabel === 'function') ? window._issueLabel : function () { return ''; };
        if (Array.isArray(MI)) {
          MI.forEach(function (m) {
            if (!m || !m.agendaId) return;
            var mname = String(m.name || m.title || m.agendaId);
            var mkeys = (Array.isArray(m.issueKeys) && m.issueKeys.length)
              ? m.issueKeys.slice() : (m.issueKey ? [m.issueKey] : []);
            // The tracked issues, as labels. A label that is simply the reform's
            // own name again is dropped rather than printed twice: several
            // reforms are filed against the key they are named after, and a chip
            // that repeats the row's title tells the reader nothing.
            var mlbls = [], mchipKeys = [], mtitleLc = norm(stripEmoji(mname) || mname);
            mkeys.forEach(function (k) {
              var lb = '';
              try { lb = stripEmoji(mLabel(k) || '') || ''; } catch (e) { lb = ''; }
              if (!lb) return;
              if (norm(lb) === mtitleLc) return;
              mlbls.push(lb); mchipKeys.push(k);
            });
            // The haystack names the reform, its tracked issues and the words the
            // document is called by, so "mandate", "reform" or "term limits" all
            // reach it. It is searched in the mandate lane and nowhere else.
            var mAllLbls = mkeys.map(function (k) {
              try { return stripEmoji(mLabel(k) || '') || ''; } catch (e) { return ''; }
            });
            var mparts = [mname, m.title, String(m.agendaId).replace(/[-_]+/g, ' ')]
              .concat(mkeys).concat(mAllLbls);
            mparts.push('mandate peoples mandate proposed vehicle reform agenda');
            mandates.push({
              kind: 'mandate', agendaId: String(m.agendaId),
              issueKey: mkeys[0] || '', issueKeys: mkeys,
              // Paired index for index, exactly as a bill row's are: the label a
              // chip prints and the vocabulary key it takes its colour from.
              topics: mlbls, topicKeys: mchipKeys,
              title: stripEmoji(mname) || mname,
              titleLc: norm(mname),
              tokens: norm(mname + ' ' + (m.title || '')).split(/[^\p{L}\p{N}]+/u).filter(Boolean),
              sub: 'People\u2019s Mandate \u00b7 proposed vehicle',
              icon: m.icon || '📜',
              hay: mparts.filter(Boolean).join(' ').toLowerCase()
            });
          });
        }
      } catch (e) {}

      index = { people: people, issues: issues, families: families, files: files, stances: stances, bills: bills, mandates: mandates, judges: judges };
      relCache = {};
      return index;
    }
    function getIndex() {
      ensureEyeBills(); // kick off the one-time live Legislation fetch (guarded)
      // Rebuild when the roster size changes (e.g. Firestore profiles arrive).
      var key = rawPolCount() + ':' +
        ((window.PDXSpotlight && window.PDXSpotlight.list) ? window.PDXSpotlight.list().length : 0) + ':' +
        ((window.CORE_NATIONAL_ISSUES || []).length) + ':' +
        // The register itself is a lane now (the issue files), so its arrival has
        // to invalidate the index the same way the roster's does.
        (window.ISSUE_MAP ? Object.keys(window.ISSUE_MAP).length : 0) + ':' +
        (window.ISSUE_STANCE_DATA ? Object.keys(window.ISSUE_STANCE_DATA).length : 0) + ':' +
        (Array.isArray(window.__pdxEyeBillsLive) ? ('L' + window.__pdxEyeBillsLive.length)
          : ('I' + ((window.PDX_BILLS_INDEX || []).length))) + ':' +
        ('B' + (Array.isArray(window.PDX_BILL_SEARCH) ? window.PDX_BILL_SEARCH.length : 0)) + ':' +
        // The mandate bridge is inline script and may register after this module
        // boots, so its arrival invalidates the index exactly as the roster's and
        // the register's do. Zero is a legitimate value here: the lane ships
        // whether or not the bridge is on the page.
        (Array.isArray(window._pdxMandateItems) ? window._pdxMandateItems.length : 0) + ':' +
        // The judicial registry is a DEFERRED script and this module is a sync
        // tag, so on every page the index is first built without it. Its arrival
        // invalidates the index exactly as the roster's and the register's do —
        // without this line the judge lane is permanently empty on any page
        // where somebody searched before the deferred chain ran.
        ('J' + judgeRows().length);
      if (!index || key !== indexKey) { indexKey = key; buildIndex(); }
      return index;
    }
    // Load the full, authoritative Legislation list once (and the inline light index,
    // for its curated search keywords), then rebuild so EVERY bill — not just the
    // marquee inline set — is discoverable in the eye. Guarded so it runs at most once
    // and only after PDXBills is present; failures leave the inline set in place.
    var billsFetchStarted = false, billsLazyAsked = false;
    // HOW MANY TIMES THE MEASURES LIST MAY BE ASKED FOR. PDXBills.list() swallows a
    // failed request and hands back the INLINE marquee index instead (`_inline`),
    // which the eye used to store as `__pdxEyeBillsLive` and then report on as
    // though the record had answered — a permanent, silent denial of every measure
    // that lives only in the database. A papered-over failure is not a response, so
    // it does not settle the lane on the first attempt: the warming recheck asks
    // once more. Bounded, because a second refusal is an answer too.
    var MEASURES_TRIES = 2;
    var measuresTries = 0;
    // The bills lane clears here, and it clears on EVERY terminal path — the list
    // arrived, the list came back empty, the request failed. A lane that only
    // clears on success is a lane that says "Searching the record…" forever the
    // first time the network says no.
    function billsDone() {
      if (billsSettled) return;
      billsSettled = true;
      refreshOpenPanel();
    }
    // A LATE SOURCE IS A REFRESH, NOT A NEW QUESTION. This is called from four
    // places on the measures path alone (ensureIndex resolving, each page
    // settling, the retry re-arm, the lazy bundle landing), and it used to paint
    // synchronously from each of them — three full innerHTML replacements of the
    // scroll container in one frame, each one snapping the reader back to the top
    // of the list. quietRepaint() collapses them into a single frame and stands
    // down entirely while the reader's own keystroke paint is pending.
    function refreshOpenPanel() {
      try {
        if (window.PDXEye) window.PDXEye.rebuild();
        quietRepaint(false);
      } catch (e) {}
    }
    function ensureEyeBills() {
      // THE EYE ASKS FOR THE FILE IT SEARCHES. bills-index.js is injected on
      // demand by pdx-lazy-data.js the first time the Digital Library's Legislation
      // tab opens — which means the eye's bill lane used to sit empty until some
      // other part of the page happened to want it. Waiting for a tab nobody opened
      // is not loading; it is not asking. The eye asks now, and rebuilds when the
      // file lands, so the curated search keywords are in the haystack whether or
      // not the reader has been to the library.
      if (!billsLazyAsked) {
        billsLazyAsked = true;
        // The bill pages' index is asked for here too, and rebuilds the index
        // when it lands. Injected directly rather than through PDXLazyData, so
        // the shell's loader table does not change for it.
        try {
          if (!Array.isArray(window.PDX_BILL_SEARCH) && document.createElement) {
            var bs = document.createElement('script');
            bs.src = '/bill-search-index.js';
            bs.async = true;
            bs.onload = refreshOpenPanel;
            (document.head || document.documentElement).appendChild(bs);
          }
        } catch (e) {}
        try {
          if (window.PDXLazyData && typeof window.PDXLazyData.whenReady === 'function') {
            window.PDXLazyData.whenReady('bills', refreshOpenPanel);
          }
        } catch (e) {}
      }
      if (billsFetchStarted) return;
      if (!(window.PDXBills && typeof window.PDXBills.list === 'function')) return;
      billsFetchStarted = true;
      measuresTries++;
      // THE STALL WINDOW OPENS HERE, not at boot: it measures the request, and a
      // request that has not been issued cannot have gone quiet. Every page that
      // lands re-stamps it, so the walk may take as long as it takes.
      measuresAt = Date.now();
      try { if (typeof window.PDXBills.ensureIndex === 'function') window.PDXBills.ensureIndex().then(refreshOpenPanel).catch(function () {}); } catch (e) {}
      try {
        // Page through the full list (the API caps pageSize at 100) so EVERY measure
        // is indexed, not just the first page — then rebuild once at the end.
        var acc = [], fellBack = false;
        var pull = function (page) {
          return window.PDXBills.list({ pageSize: 100, page: page, sort: 'number' }).then(function (d) {
            if (!d || !Array.isArray(d.items)) return;
            // The client's own fallback, not the record's answer. Flagged rather
            // than accumulated: storing the marquee subset as the live measures
            // list is how a failed request came to look like a fetched one.
            if (d._inline) { fellBack = true; return; }
            measuresAt = Date.now();   // progress: the walk is alive
            acc = acc.concat(d.items);
            var total = (typeof d.total === 'number') ? d.total : acc.length;
            if (acc.length < total && d.items.length > 0 && page < 25) return pull(page + 1);
          });
        };
        // EVERY TERMINAL PATH SETTLES THE LANE — the rows arrived, the list came
        // back empty, the request failed, the handler threw. The ONE path that does
        // not is the deliberate re-arm below, and it leaves the lane warm on
        // purpose: the request is going out again.
        var settleOrRetry = function () {
          if (acc.length) window.__pdxEyeBillsLive = acc;
          // Nothing but a fallback came back, and there is another ask left. Re-arm
          // instead of settling: the lane stays warm, the measures group keeps its
          // loading line, and the warming recheck issues the next attempt.
          if (fellBack && !acc.length && measuresTries < MEASURES_TRIES) {
            billsFetchStarted = false;
            measuresAt = 0;
            // THE RETRY IS A DATA ASK, NOT A PAINT. It used to re-issue the
            // request as a side effect of repainting (refreshOpenPanel → render
            // → getIndex → ensureEyeBills), which tied a bounded retry to a
            // paint — and the paint is deferred to the next frame now and stands
            // down entirely while the reader is typing. So the ask is made
            // directly and the repaint is asked for separately: neither can
            // swallow the other. Still bounded by MEASURES_TRIES.
            ensureEyeBills();
            quietRepaint(false);
            return;
          }
          billsDone();
        };
        pull(1).then(settleOrRetry, billsDone).catch(billsDone);
      } catch (e) { billsDone(); }
    }

    // ── fuzzy scoring ─────────────────────────────────────────────────
    // Subsequence quality: 1 when q's letters appear contiguously in hay, less
    // as they spread out; -1 when q is not a subsequence at all. Gives typo /
    // partial tolerance ("massie" → "Thomas Massie", "healthcre" → Healthcare).
    function subseq(hay, q) {
      if (!q) return -1;
      var hi = 0, qi = 0, first = -1, last = -1;
      while (hi < hay.length && qi < q.length) {
        if (hay.charCodeAt(hi) === q.charCodeAt(qi)) { if (first < 0) first = hi; last = hi; qi++; }
        hi++;
      }
      if (qi < q.length) return -1;
      var span = last - first + 1;
      return q.length / span; // 1 = contiguous run
    }
    // THE FALLBACK RESPECTS A WORD BOUNDARY.
    //
    // Typing "Rawson" used to rank Brad Wilson above Judge Rawson, because
    // "rawson" is a subsequence of "brad wilson" — b-R-A-d W-il-SON — and the
    // fuzzy gate below let a name in on that alone. "Hagen" reached Hoang
    // Nguyen the same way. Neither legislator's own fields hold the query
    // anywhere: not the name, not the office, not the district, not the bio.
    // The letters were scavenged across a space.
    //
    // A typo is a property of ONE word being mistyped ("massie", "healthcre"),
    // so the fallback is measured one token at a time and the best token wins.
    // A query that only matches by crossing from one word into the next is not
    // a near-miss on a name, it is a coincidence, and it now scores nothing.
    // A query that itself spans a boundary ("thomas massie") is still measured
    // against the whole name, because there is no single token for it to be a
    // typo of. Nothing here knows any name: the rule is the boundary.
    function subseqName(entry, q) {
      var toks = entry.tokens;
      if (!toks || !toks.length || /[^\p{L}\p{N}]/u.test(q)) return subseq(String(entry.titleLc || ''), q);
      var best = -1;
      for (var i = 0; i < toks.length; i++) {
        var v = subseq(toks[i], q);
        if (v > best) best = v;
      }
      return best;
    }
    function tokenPrefix(tokens, t) {
      for (var i = 0; i < tokens.length; i++) { if (tokens[i].indexOf(t) === 0) return true; }
      return false;
    }
    // ── A NAME MATCH IS A WORD, NOT A SUBSTRING ───────────────────────────────
    //
    // WHAT WAS WRONG. Typing "cox" answered with Ryan D. Wilcox above Governor
    // Spencer Cox. Nobody's relevance was miscounted: "cox" IS in "wilcox", it is
    // in it contiguously, and score() reads a name with indexOf(), so a run of
    // letters sitting in the MIDDLE of a surname was scored as a hit on that
    // surname. Then the formal lane's first key — does this person hold a formal
    // record — put the Utah representative, whose shipped state index is real,
    // above a governor, who casts no roll calls and therefore holds none. Both
    // halves were behaving as designed, and the reader who typed a surname got
    // somebody else's.
    //
    // THE RULE, AND IT KNOWS NO NAMES. A name is made of words. A query hits a
    // name when it starts one of those words — "cox" starts Cox, "chew" starts
    // Chew, "lee" starts Lee — and merely appearing inside one is a coincidence of
    // spelling, the same coincidence subseqName() already refuses to reward across
    // a space. So the roster's answer is split in two by WHERE the query landed:
    // the people it names lead, and the people it is only spelled inside follow,
    // in their own group, under a heading that says so.
    //
    // WHAT IS DELIBERATELY UNTOUCHED. score() and rank() — what counts as a match
    // and how strongly is not being re-weighted, and a mid-name row keeps every
    // point it ever had inside its own group. recordFirst() and its three keys —
    // the formal lane still puts record-holders first, now within each group
    // rather than across both, which is the whole repair: a formal record can
    // outrank another PERSON THE READER NAMED, and it can no longer outrank the
    // fact of being named. No party letter, no percentage and no money is read
    // here, and nothing is dropped: every row that ranked still prints, still
    // counts in the lane total, and is still one glance further down.
    //
    // AND IT ONLY SPLITS WHEN THERE IS SOMETHING TO LEAD WITH. If no name in the
    // roster starts with the query — "ell" is inside Bell, Mitchell and Powell and
    // starts none of them — then there is no "these lead" to draw, so the group
    // stays whole and ordered exactly as it always was. A partial typed into a
    // search box must never be answered with an empty first group.
    //
    // Boundary, not word-character class: the roster's names are normalised by
    // norm() and split on the same \p{L}\p{N} rule entry.tokens is built with, so
    // "o'brien", "miller-meeks" and "d." all have the boundaries a reader sees.
    function nameEdge(name, needle) {
      if (!name || !needle) return 0;
      var i = name.indexOf(needle), inner = false;
      while (i !== -1) {
        if (i === 0 || /[^\p{L}\p{N}]/u.test(name.charAt(i - 1))) return 1;
        inner = true;
        i = name.indexOf(needle, i + 1);
      }
      return inner ? -1 : 0;
    }
    // 1 = the query (or one of its terms) starts a word in this row's name.
    // -1 = it is only ever inside one. 0 = the name does not hold it at all, which
    // is every row that matched on an office, a state or a bio and is NOT a name
    // match to demote.
    function nameLane(entry, q, terms) {
      var name = String(entry && entry.titleLc || '');
      if (!name) return 0;
      var lane = nameEdge(name, q);
      if (lane === 1) return 1;
      for (var i = 0; i < (terms || []).length; i++) {
        var v = nameEdge(name, terms[i]);
        if (v === 1) return 1;
        if (v === -1) lane = -1;
      }
      return lane === -1 ? -1 : 0;
    }
    // The split, over the list rank() already ranked and capped — so this decides
    // the order of the answer and never what counts as one. Returns the original
    // list untouched unless BOTH sides are non-empty.
    function nameEdgeSplit(list, q, terms) {
      var lead = [], also = [], named = false;
      for (var i = 0; i < list.length; i++) {
        var lane = nameLane(list[i], q, terms);
        if (lane === 1) named = true;
        (lane === -1 ? also : lead).push(list[i]);
      }
      if (!named || !also.length) return { lead: list, also: [] };
      return { lead: lead, also: also };
    }
    // The group's standing sentence. It says what the rows are and what they are
    // not, so a Wilcox sitting a few pixels under a Cox cannot be read as the Cox
    // the reader typed — the same job the judicial group's note does for a
    // retention seat. Not a warning and not an apology: these are real people with
    // real files, reached by a real match, and the group exists so they stay
    // reachable instead of being dropped for spelling.
    var ALSO_NOTE = 'These people are not who you typed — your search is spelled ' +
      'inside their name, not at the start of it. Their files are complete and ' +
      'open the same way.';
    function score(entry, q, terms) {
      var name = entry.titleLc, hay = entry.hay, s = 0;

      // whole-query hits (strongest signal)
      var idxName = name.indexOf(q);
      if (idxName === 0) s += 120;
      else if (idxName > 0) s += 70;
      else if (hay.indexOf(q) !== -1) s += 26;

      // per-term hits
      var allInHay = true, nameHit = false;
      for (var i = 0; i < terms.length; i++) {
        var t = terms[i], inName = name.indexOf(t);
        if (inName === 0) { s += 44; nameHit = true; }
        else if (tokenPrefix(entry.tokens, t)) { s += 38; nameHit = true; }
        else if (inName > 0) { s += 22; nameHit = true; }
        if (hay.indexOf(t) !== -1) s += 9; else allInHay = false;
      }

      // fuzzy subsequence fallback on the name (typo tolerance), token-wise
      var fq = subseqName(entry, q);
      if (fq > 0) { s += Math.round(18 * fq); if (fq >= 0.999) s += 6; }

      // gate: keep only genuinely relevant entries
      if (!allInHay && !nameHit && fq < 0.34) return 0;
      // very short queries: require a name-side hit so we don't dump the DB
      if (q.length <= 2 && !nameHit && idxName !== 0) return 0;
      return s;
    }
    // BILL ORDER, TWO RULES ON TOP OF score(). (1) A query that IS a bill
    // number ("H.R. 1", "HR1", "hr 1", "S. 45") puts that bill first — every
    // sitting's bill of that number, the newest Congress first — so a growing
    // archive of H.R. 1xxx bills can never bury H.R. 1. (2) A query that is
    // exactly one of a bill's topic labels, or a whole phrase in its curated
    // keywords (the plain terms an editor wrote for its headline provisions),
    // counts as a title-side hit (+70, score()'s mid-title whole-query weight):
    // the bill is about that by its own record, not by a passing word, so a
    // pile of newer bills with the word in their titles cannot bury it.
    // Ranking only: what is shown, and every score, stance or count, is unchanged.
    function billNumKey(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
    function billBoost(e, q) {
      if (!e || e.kind !== 'bill') return 0;
      var qk = billNumKey(q);
      if (/^[a-z]+\d+$/.test(qk) && qk === billNumKey(e.number)) {
        var cg = /^\d+$/.test(e.sitting || '') ? Number(e.sitting) : 0;
        return 1000 + (cg > 0 && cg < 300 ? cg / 1000 : 0);
      }
      var ql = String(q || '').trim().toLowerCase();
      if (ql.length < 3) return 0;
      var qa = ql.replace(/[^\p{L}\p{N}]+/gu, '');
      for (var i = 0; i < (e.topics || []).length; i++) if (String(e.topics[i]).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '') === qa) return 70;
      var qw = ' ' + ql.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
      if (qw.trim() && e.kwLc && e.kwLc.indexOf(qw) !== -1) return 70;
      return 0;
    }
    // A FINISHED WORD IN A BILL SEARCH IS A WHOLE WORD. "STOCK Act" matched every
    // "Stockpile Act" bill, because "stock" is the start of "stockpile", and the
    // stockpile bills crowded the stock-trading bills out of the first rows. Only
    // the LAST term may still be a half-typed word (typing "stock" on the way to
    // "stockpile" still finds it); an earlier all-letter term has been finished,
    // so a bill must hold it as a whole word (or its plural). This only trims the
    // pool handed to rank(): score() and rank() are untouched, and a citation
    // ("H.R. 7008") or any term with a digit or a dot is never filtered.
    var wholeWordRe = {};
    function wholeWord(hay, t) {
      var re = wholeWordRe[t] || (wholeWordRe[t] = new RegExp('(^|[^\\p{L}\\p{N}])' + t + '(s|es)?($|[^\\p{L}\\p{N}])', 'u'));
      return re.test(hay);
    }
    function finishedWordBills(list, terms) {
      var done = [];
      for (var i = 0; i < terms.length - 1; i++) if (/^\p{L}{3,}$/u.test(terms[i])) done.push(terms[i]);
      if (!done.length) return list;
      return list.filter(function (b) {
        for (var j = 0; j < done.length; j++) if (!wholeWord(b.hay, done[j])) return false;
        return true;
      });
    }
    function rank(list, q, terms, limit, ctx) {
      var out = [];
      for (var i = 0; i < list.length; i++) {
        var sc = score(list[i], q, terms);
        var bb = billBoost(list[i], q);
        if (bb >= 1000) sc = Math.max(sc, 1) + bb;
        else if (bb < 0) sc = Math.max(sc, -bb);
        else if (sc > 0) sc += bb;
        if (sc > 0) {
          // Personal nudge: only ever added on top of a genuine match, so the
          // gate above still decides *what* shows — this just reorders within it.
          if (ctx) sc += personalBoost(personalOf(list[i], ctx));
          out.push({ e: list[i], s: sc });
        }
      }
      out.sort(function (a, b) { return b.s - a.s || a.e.title.localeCompare(b.e.title); });
      return out.slice(0, limit).map(function (r) { return r.e; });
    }

    // ── connection discovery ──────────────────────────────────────────
    // Small, calm cross-links that let the eye "see" relationships in the data.
    // Everything is derived from existing structures (spotlight rosters + the
    // stance records) and memoized per id, and it only runs for the handful of
    // rows actually shown — so it never touches search-matching performance.
    function stripThe(s) { return String(s || '').replace(/^the\s+/i, ''); }
    // Friendly issue label for an issueKey, via ISSUE_MAP then the national buckets.
    function issueShort(issueKey) {
      if (!issueKey) return '';
      var im = window.ISSUE_MAP || {};
      if (im[issueKey] && im[issueKey].label) return stripEmoji(im[issueKey].label);
      var core = window.CORE_NATIONAL_ISSUES || [];
      for (var i = 0; i < core.length; i++) {
        if ((core[i].keys || []).indexOf(issueKey) !== -1) return stripEmoji(core[i].label);
      }
      return issueKey.replace(/_/g, ' ');
    }
    // The national-issue bucket key an issueKey rolls up into (for a clickable hint).
    function coreKeyForIssue(issueKey) {
      var core = window.CORE_NATIONAL_ISSUES || [];
      for (var i = 0; i < core.length; i++) {
        if ((core[i].keys || []).indexOf(issueKey) !== -1) return core[i].key;
      }
      return '';
    }
    // Which stance topics a Spotlight grades "strong" for each politician. Strength
    // is recorded on the Spotlight receipts (a recorded vote/ruling = Strong), not on
    // the base stance, so we read it from there — this is what earns a "Strong on …"
    // hint rather than a plainer "On record". Built once per index, memoized.
    function strongTopicMap() {
      if (relCache.__strong) return relCache.__strong;
      var m = {};
      try {
        var reg = (window.PDXSpotlight && window.PDXSpotlight.registry) || {};
        Object.keys(reg).forEach(function (slug) {
          var sp = reg[slug];
          (sp.groups || []).forEach(function (g) {
            // Keyed by the person, not by whichever id the Spotlight roster
            // happened to spell them with: relatedForPol asks this map with the
            // id the ROW carries, which polIdGroups has already collapsed.
            (g.people || []).forEach(function (p) { if (p && p.id && p.topic && p.strength === 'strong') { var pk = canonPid(p.id); (m[pk] = m[pk] || {})[p.topic] = 1; } });
          });
          (sp.evidence || []).forEach(function (ev) {
            (ev.items || []).forEach(function (it) { if (it && it.id && it.topic && it.strength === 'strong') { var ik = canonPid(it.id); (m[ik] = m[ik] || {})[it.topic] = 1; } });
          });
        });
      } catch (e) {}
      relCache.__strong = m;
      return m;
    }
    // 1–2 hints for a politician: Spotlights they're central to, then one strongly
    // documented issue ("Strong on Climate Action" / "Central to Stratos …").
    function relatedForPol(id) {
      var ck = 'pol:' + id;
      if (relCache[ck]) return relCache[ck];
      var out = [];
      try {
        if (window.PDXSpotlight && window.PDXSpotlight.forPolitician) {
          window.PDXSpotlight.forPolitician(id).forEach(function (sp) {
            if (out.length < 2 && sp && sp.slug) out.push({ kind: 'spotlight', slug: sp.slug, ico: '🔦', label: 'Central to ' + stripThe(sp.title) });
          });
        }
      } catch (e) {}
      if (out.length < 2) {
        try {
          // THE STUB'S MATERIAL BELONGS TO THE CANONICAL ROW. This used to read
          // ISSUE_STANCE_DATA[id] directly, which is empty for every person whose
          // curated block is filed under their display-name slug — so the collapse
          // that fixed the duplicate Chew quietly took his only chip with it. See
          // stanceListFor above for whose question this is.
          var list = stanceListFor(id);
          var strongTopics = strongTopicMap()[id] || {};
          var pick = null, isStrong = false, i;
          // prefer a base stance the Spotlights grade "strong"
          for (i = 0; i < list.length; i++) { if (list[i] && list[i].issueKey && strongTopics[list[i].topic]) { pick = list[i]; isStrong = true; break; } }
          if (!pick) { for (i = 0; i < list.length; i++) { var p = list[i]; if (p && p.issueKey && (p.pos === 'support' || p.pos === 'oppose')) { pick = p; break; } } }
          if (pick) {
            var lbl = issueShort(pick.issueKey);
            if (lbl) out.push({ kind: 'issue', key: coreKeyForIssue(pick.issueKey), ico: '📍', label: (isStrong ? 'Strong on ' : 'On record: ') + lbl });
          }
        } catch (e) {}
      }
      relCache[ck] = out.slice(0, 2);
      return relCache[ck];
    }
    // 1–2 key politicians with strong documented positions on an issue / spotlight.
    function relatedForIssue(entry) {
      var ck = entry.kind === 'spotlight' ? 'sp:' + entry.slug : 'iss:' + (entry.issueKey || '');
      if (relCache[ck]) return relCache[ck];
      var out = [], seen = {};
      try {
        if (entry.kind === 'spotlight' && window.PDXSpotlight) {
          var sp = (window.PDXSpotlight.registry || {})[entry.slug];
          if (sp && Array.isArray(sp.groups)) {
            var people = [];
            sp.groups.forEach(function (g) { (g.people || []).forEach(function (pp) { people.push(pp); }); });
            people.sort(function (a, b) { return (b.strength === 'strong' ? 1 : 0) - (a.strength === 'strong' ? 1 : 0); });
            // ONE CHIP PER PERSON, AT THE ID THE CHIP WILL OPEN. `seen` used to be
            // keyed on the roster's raw id, so a Spotlight that names the same
            // officeholder under two spellings earned two chips — the duplicate the
            // people lane no longer prints, printed underneath it. The label prefers
            // the canonical record's own name for the same reason a people row does:
            // a retired key is a slug of that name, and a chip that reads
            // "scott chew" is the stub's document talking.
            people.forEach(function (pp) {
              if (out.length >= 2 || !pp.id) return;
              var cid = canonPid(pp.id);
              if (!cid || seen[cid]) return;
              seen[cid] = 1;
              var cd = polRec(cid);
              out.push({ kind: 'pol', id: cid, ico: '👤', label: (cd && cd.name) || pp.name });
            });
          }
        } else {
          var keys = entry.keys || [], SD = window.ISSUE_STANCE_DATA || {}, strong = [], other = [];
          Object.keys(SD).forEach(function (pid) {
            (SD[pid] || []).forEach(function (st) {
              if (!st || !st.issueKey || keys.indexOf(st.issueKey) === -1) return;
              if (st.strength === 'strong') strong.push(pid);
              else if (st.pos === 'support' || st.pos === 'oppose') other.push(pid);
            });
          });
          strong.concat(other).forEach(function (rawPid) {
            if (out.length >= 2) return;
            // The block is filed under the person's name slug, which for eighteen
            // people is a retired id with no record of its own — so `polRec(rawPid)`
            // came back empty and the chip was DROPPED. The person was not missing;
            // the id was. Resolved first, then looked up, so the chip both appears
            // and opens the file it names.
            var pid = canonPid(rawPid);
            if (!pid || seen[pid]) return;
            var d = polRec(pid);
            if (!d || !d.name) return;
            seen[pid] = 1;
            out.push({ kind: 'pol', id: pid, ico: '👤', label: d.name });
          });
        }
      } catch (e) {}
      relCache[ck] = out.slice(0, 2);
      return relCache[ck];
    }
    // Render the little "related" chip row beneath a result (or '' when there's none).
    function relBlock(entry) {
      var hints = entry.kind === 'pol' ? relatedForPol(entry.id)
        : (entry.kind === 'spotlight' || entry.kind === 'issue' ||
           entry.kind === 'family' || entry.kind === 'issuefile') ? relatedForIssue(entry)
        : [];
      if (!hints || !hints.length) return '';
      // FORMAL MEANS FORMAL, DOWN TO THE CROSS-LINKS. A Spotlight is a good
      // neighbour for a person — in the other lane. "Spotlights do not appear in
      // this mode" is not a statement about rows only; a chip that says "Central
      // to <investigation>" is a Spotlight appearing. Filtered here rather than in
      // relatedForPol, because the cache it fills is shared with public mode.
      if (laneMode === 'formal') {
        hints = hints.filter(function (h) { return h.kind !== 'spotlight'; });
        if (!hints.length) return '';
      }
      var chips = hints.map(function (h) {
        var attr = h.kind === 'pol' ? 'data-kind="pol" data-id="' + esc(h.id) + '"'
          : h.kind === 'spotlight' ? 'data-kind="spotlight" data-slug="' + esc(h.slug) + '"'
          : 'data-kind="issue" data-key="' + esc(h.key || '') + '"' + issueTint(h.key || '');
        return '<button type="button" class="pdx-eye-rel-chip" ' + attr + '><span class="pdx-eye-rel-ico" aria-hidden="true">' + esc(h.ico || '↳') + '</span>' + esc(h.label) + '</button>';
      }).join('');
      return '<div class="pdx-eye-rel"><span class="pdx-eye-rel-lead" aria-hidden="true">↳</span>' + chips + '</div>';
    }
    // A tiny stance pill (Supports / Opposes / Mixed) for a receipt row.
    function posPill(pos) {
      var p = String(pos || '').toLowerCase(), c, lbl;
      if (p.indexOf('support') !== -1) { c = '#34d399'; lbl = 'Supports'; }
      else if (p.indexOf('oppose') !== -1) { c = '#f87171'; lbl = 'Opposes'; }
      else if (p.indexOf('mix') !== -1) { c = '#fbbf24'; lbl = 'Mixed'; }
      else return '';
      return '<span class="pdx-eye-pos" style="color:' + c + ';background:' + c + '22;border:1px solid ' + c + '55;">' + lbl + '</span>';
    }

    // ── the action layer (Phase 3) ────────────────────────────────────
    // The eye now lets you *act* on a result, not just open it. Each entry maps
    // to a small, calm set of command-palette actions revealed on focus/hover.
    // "Save" routes into the shared window.PDXSaved collection; the rest reuse
    // the app's existing navigation (team, compare, profile, Evidence Locker,
    // Spotlights) — no new surfaces, just a faster way to reach them.
    function toast(msg) { if (typeof window._showToast === 'function') window._showToast(msg); }

    // The {type,key} identity a saveable entry stores in window.PDXSaved.
    function savedKeyFor(e) {
      if (e.kind === 'stance') return { type: 'receipt', key: e.id + '|' + (e.issueKey || '') + '|' + e.title };
      if (e.kind === 'spotlight') return { type: 'spotlight', key: e.slug };
      if (e.kind === 'issue') return { type: 'issue', key: e.issueKey || e.title };
      return null;
    }
    function isSavedEntry(e) {
      var sk = savedKeyFor(e);
      return !!(sk && window.PDXSaved && window.PDXSaved.has(sk.type, sk.key));
    }
    // A self-contained snapshot so a saved item stays openable even if the live
    // index later changes — it carries its own title/sub/icon and the nav hooks.
    function savedSnapshot(e) {
      var sk = savedKeyFor(e);
      if (!sk) return null;
      var snap = { type: sk.type, key: sk.key, title: e.title, icon: e.icon || '🔖', sub: '', nav: {} };
      if (e.kind === 'stance') {
        snap.icon = e.icon || '🧾';
        snap.sub = posPillText(e.pos) + (e.polName || '') + (e.sourceLabel ? ' · ' + e.sourceLabel : '');
        snap.nav = { polId: e.id, issueKey: e.issueKey || '' };
        // Rich fields so the My Evidence workspace can render a canonical stance
        // pill, the politician + context, and a snippet without re-deriving from
        // the live index (which may have changed since this was saved).
        snap.stance = e.pos || '';
        snap.polId = e.id;
        snap.polName = e.polName || '';
        snap.polSub = e.polSub || '';
        snap.topic = e.title || '';
        snap.sourceLabel = e.sourceLabel || '';
        snap.snippet = e.snippet || '';
        snap.issueKey = e.issueKey || '';
        snap.pledge = !!e.pledge;
      } else if (e.kind === 'spotlight') {
        snap.icon = '🔦'; snap.sub = e.sub || 'Issue Spotlight';
        snap.nav = { slug: e.slug, issueKey: e.issueKey || '' };
        snap.slug = e.slug;
      } else if (e.kind === 'issue') {
        snap.icon = e.icon || '🎯'; snap.sub = 'National issue';
        snap.nav = { issueKey: e.issueKey || '' };
        snap.issueKey = e.issueKey || '';
      }
      return snap;
    }
    function posPillText(pos) {
      var p = String(pos || '').toLowerCase();
      if (p.indexOf('support') !== -1) return 'Supports · ';
      if (p.indexOf('oppose') !== -1) return 'Opposes · ';
      if (p.indexOf('mix') !== -1) return 'Mixed · ';
      return '';
    }

    // ── personal awareness (saved items + My Team) ────────────────────
    // The eye now knows *whose* eye it is. It reads two client-side stores the
    // rest of the app already keeps — the shared window.PDXSaved collection and
    // the My Team roster (localStorage 'politidex_my_politicians' + the ballot
    // map 'politidex_my_team') — and turns them into a small "personal context".
    // That context does two calm things: it *boosts* already-relevant results
    // that matter to this visitor (their saved receipts, their team's positions)
    // so they surface first, and it *badges* those rows so the relevance is
    // legible. Both stores are tiny, so the context is rebuilt per render and is
    // always truthful the instant something is saved or a teammate is added.
    function teamIdSet() {
      var set = {};
      try { var a = JSON.parse(localStorage.getItem('politidex_my_politicians') || '[]'); if (Array.isArray(a)) a.forEach(function (id) { if (id) set[id] = 1; }); } catch (e) {}
      try { var sel = JSON.parse(localStorage.getItem('politidex_my_team') || '{}') || {}; for (var k in sel) { if (sel[k]) set[sel[k]] = 1; } } catch (e) {}
      return set;
    }
    function personalContext() {
      var ctx = { team: teamIdSet(), savedIds: {}, savedIssueKeys: {}, savedPolIds: {} };
      var items = (window.PDXSaved && window.PDXSaved.list) ? window.PDXSaved.list() : [];
      items.forEach(function (s) {
        ctx.savedIds[String(s.type) + '::' + String(s.key)] = 1;
        var ik = s.issueKey || (s.nav && s.nav.issueKey) || '';
        if (ik) ctx.savedIssueKeys[ik] = 1;   // a theme this visitor has been collecting
        var pid = s.polId || (s.nav && s.nav.polId) || '';
        if (pid) ctx.savedPolIds[pid] = 1;    // a person this visitor keeps saving from
      });
      ctx.hasTeam = Object.keys(ctx.team).length > 0;
      ctx.hasSaved = items.length > 0;
      return ctx;
    }
    // The politician an entry is "about" (people + receipts are tied to a person).
    function entryPolId(e) { return (e && (e.kind === 'pol' || e.kind === 'stance')) ? (e.id || '') : ''; }
    // The three personal signals a result can carry, against a context.
    function personalOf(e, ctx) {
      var sig = { saved: false, team: false, theme: false };
      if (!ctx || !e) return sig;
      var sk = savedKeyFor(e);
      if (sk && ctx.savedIds[sk.type + '::' + sk.key]) sig.saved = true;        // literally in their collection
      var pid = entryPolId(e);
      if (pid && ctx.team[pid]) sig.team = true;                                 // one of their people
      var ik = e.issueKey || '';
      if ((ik && ctx.savedIssueKeys[ik]) || (pid && ctx.savedPolIds[pid])) sig.theme = true; // adjacent to a save
      return sig;
    }
    // A calm nudge added on top of a result's base relevance — never enough to
    // outrank a strong name/topic match, just enough to float personal items to
    // the front of the pack they already belong to. Only applied to entries that
    // already scored above the relevance gate, so we never surface unrelated
    // saved/team content into an unrelated query.
    function personalBoost(sig) {
      var b = 0;
      if (sig.saved) b += 60;
      if (sig.team)  b += 40;
      if (sig.theme) b += 20;
      return b;
    }
    // One small pill for the strongest personal signal a row carries (saved wins
    // over team so the collection reads first). Empty when nothing is personal —
    // so a normal search looks exactly as it did before this layer existed.
    function personalBadge(e) {
      if (badgeOff) return '';
      var sig = personalOf(e, curCtx);
      if (sig.saved) return '<span class="pdx-eye-tag pdx-eye-tag--saved" title="In your saved collection">Saved</span>';
      if (sig.team)  return '<span class="pdx-eye-tag pdx-eye-tag--team" title="From a politician on your ballot">★ Your pick</span>';
      return '';
    }

    // The share action, named for what it will actually send. The tier is resolved
    // synchronously from what is already loaded (PDXShareAnywhere.state), so a row
    // whose person has a guard-cleared Official Record card says "Share the card"
    // and a row whose person has nothing on file says "Share profile link" — the
    // label is a promise the tap keeps. Search had no share action at all before
    // this, which is why a reader who found someone here had to open the profile,
    // find the header button and open a sheet before they could pass anything on.
    function shareAct(pid, issueKey) {
      var t = 'link';
      try {
        var SA = window.PDXShareAnywhere;
        if (SA && typeof SA.state === 'function') {
          var st = SA.state(pid, { issueKey: issueKey || '' });
          if (st) t = st.tier;
        }
      } catch (e) {}
      if (t === 'summary') return { id: 'share', ico: '⚖️', label: 'Share their record card' };
      if (t === 'record') return { id: 'share', ico: '🏛️', label: 'Share the record card' };
      if (t === 'receipt') return { id: 'share', ico: '🧾', label: 'Share the receipt' };
      return { id: 'share', ico: '🔗', label: 'Share profile link' };
    }

    // The ordered action list for an entry. `primary` gets the gold treatment;
    // `saved`/`on` reflect current state so the label flips to a confirmation.
    function actionsFor(e) {
      var acts = [];
      if (e.kind === 'pol') {
        var on = (typeof window._pdxIsOnTeam === 'function') && window._pdxIsOnTeam(e.id);
        acts.push({ id: 'team', ico: on ? '★' : '＋', label: on ? 'Your pick' : 'Add to ballot', primary: !on, on: on });
        acts.push({ id: 'compare', ico: '⚖', label: 'Compare' });
        acts.push({ id: 'profile', ico: '👤', label: 'View full profile' });
        acts.push(shareAct(e.id, ''));
      } else if (e.kind === 'stance') {
        var rs = isSavedEntry(e);
        acts.push({ id: 'save', ico: rs ? '✓' : '🔖', label: rs ? 'Saved to My Evidence' : 'Save this receipt', primary: !rs, saved: rs });
        acts.push({ id: 'evidence', ico: '🗄', label: 'View in Evidence Locker' });
        acts.push({ id: 'jump', ico: '👤', label: 'Jump to politician' });
        // Scoped to the issue this row is about, so it shares THIS receipt rather
        // than the person's strongest one on some other issue.
        acts.push(shareAct(e.id, e.issueKey || ''));
      } else if (e.kind === 'spotlight') {
        var ss = isSavedEntry(e);
        acts.push({ id: 'save', ico: ss ? '✓' : '🔖', label: ss ? 'Saved' : 'Save this issue', primary: !ss, saved: ss });
        acts.push({ id: 'open', ico: '🔦', label: 'Open Spotlight' });
        acts.push({ id: 'stands', ico: '🧭', label: 'See who stands where' });
      } else if (e.kind === 'issue') {
        var is = isSavedEntry(e);
        // Ranked comparison leads: it is the shortest path from "this issue" to
        // "who is consistent on it, with the receipt".
        acts.push({ id: 'ranking', ico: '🧭', label: 'See who backs it up', primary: true });
        acts.push({ id: 'topreceipt', ico: '🧾', label: 'Top receipt on this' });
        acts.push({ id: 'save', ico: is ? '✓' : '🔖', label: is ? 'Saved' : 'Save this issue', saved: is });
        acts.push({ id: 'locker', ico: '🗄', label: 'Open Evidence Locker' });
      } else if (e.kind === 'bill') {
        acts.push({ id: 'openbill', ico: '🏛️', label: 'Open bill detail', primary: true });
        if (e.issueKey) acts.push({ id: 'stands', ico: '🧭', label: 'See who stands where' });
      } else if (e.kind === 'saved') {
        acts.push({ id: 'open', ico: '↗', label: 'Open' });
        acts.push({ id: 'unsave', ico: '✕', label: 'Remove', danger: true });
      }
      return acts;
    }
    function actionStrip(e) {
      var acts = actionsFor(e);
      if (!acts.length) return '';
      var btns = acts.map(function (a) {
        var cls = 'pdx-eye-act' + (a.primary ? ' pdx-eye-act--primary' : '') +
          ((a.saved || a.on) ? ' is-saved' : '') + (a.danger ? ' pdx-eye-act--danger' : '');
        return '<button type="button" class="' + cls + '" data-act="' + a.id + '" tabindex="-1">' +
          '<span class="pdx-eye-act-ico" aria-hidden="true">' + esc(a.ico) + '</span>' + esc(a.label) + '</button>';
      }).join('');
      return '<div class="pdx-eye-actions" role="group" aria-label="Actions for this result">' + btns + '</div>';
    }

    // ── A DOOR THAT HAS NOT BOOTED YET IS NOT A DEAD ROW ────────────────────
    // WHAT WAS WRONG. Both issue-class rows opened through modules that arrive
    // LATER than this file does. all-seeing-eye.js is a synchronous tag; the
    // desk (door1-workspace.js), the file's address book (pdx-issue-profile.js)
    // and the family table (pdx-issue-family.js) are all deferred. Tap a family
    // row or a leaf row in the seconds before those execute and every branch
    // missed: no window.pdxDoor1Issue, no window.PDXDoor1, no address — so a
    // family tap fell through to a scroll and a leaf tap did nothing at all. The
    // handler was on the shipped eye the whole time; what it reached for was not
    // on the page yet. That is exactly the report from production, and a row that
    // does nothing when tapped is indistinguishable from a broken one.
    //
    // So the door WAITS for its own opener, on the same cold-arrival schedule
    // door1-workspace.js already uses for its own late arrivals. No path is
    // spelled out here: the address is still asked of the module that owns it,
    // and the last resort is still the section itself.
    var ISSUE_DOOR_WAIT = [120, 400, 900, 1600];
    // ── AND A DOOR THAT IS ALREADY OPEN IS NOT AN ANSWER EITHER ─────────────
    // THE SECOND HALF OF THE SAME DEFECT, and it was worse because it looked
    // like the door was missing when it was in fact already there. Both rows
    // opened through pdxDoor1Issue, the DESK's issue entry point, and that
    // function answers true after re-syncing in place when the desk is already in
    // issue mode — no mode change, so no landing, so no scroll. A reader who
    // searched from the top of the page with the desk scoped to a key somewhere
    // below the fold therefore got: the panel closed, the desk repainted where
    // they could not see it, and nothing else. Reported as "the rows do not
    // navigate", and the row was right: nothing about the screen changed.
    //
    // So a family tap now LANDS on the desk it opened — through the desk's own
    // lander, PDXDoor1.toDesk, which is what /i/<core> and the file panel's own
    // fallback already use, so no path or offset is computed here. And the Eye
    // gets out of the way on the way past: close() is called again on success
    // because a tap can be answered a second and a half later off the wait
    // ladder below, by which time the reader may have reopened the panel over
    // the very desk they asked for.
    function deskLand() {
      try {
        var D = window.PDXDoor1;
        if (D && typeof D.toDesk === 'function') { D.toDesk('issue'); return true; }
      } catch (e) {}
      return false;
    }
    function issueDoorTry(key, isFam) {
      if (isFam) {
        // A core has no file of its own, so the desk IS the answer: never the
        // consistency ranking, and never an address with no document behind it.
        // The pick first — the same call the desk's own chip makes, so the record
        // is warmed identically — and then the landing, which is the half that
        // was missing. Either one alone is a real answer; the pick without the
        // landing is what read as a dead row.
        var picked = false;
        try {
          picked = !!(typeof window.pdxDoor1Issue === 'function' && window.pdxDoor1Issue(key));
        } catch (e) { picked = false; }
        var landed = deskLand();
        if (picked || landed) { close(); return true; }
        return false;
      }
      // ── A LEAF OPENS THE FILE, NOT THE DESK ───────────────────────────────
      // WHAT WAS WRONG. This branch asked pdxDoor1Issue first, so a page with the
      // desk on it never reached the file at all: the desk scoped itself to the
      // key, painted no file, and (already being in issue mode) did not even
      // move. The row's own href said /i/<key> while the tap opened something
      // else, which is the one thing a row carrying an address may not do.
      //
      // The file's own door is what a leaf row opens now — PDXIssueProfile.open,
      // pdx-issue-profile.js's, which resolves the key, commits the same pick,
      // stamps the address and mounts the panel, and RAISES a file already open on
      // that key rather than swallowing the tap. It answers false rather than
      // navigating (that module owns /i/ and does not write the document's
      // address), which is exactly the hand-off this branch already had: the row
      // carries the href, so the row answers for it. issueFileHref is asked for
      // the string as before, and answers only once the register has landed.
      try {
        var A = window.PDXIssueProfile;
        if (A && typeof A.open === 'function' && A.open(key)) { close(); return true; }
      } catch (e) {}
      try { var h = issueFileHref(key); if (h) { close(); window.location.href = h; return true; } } catch (e) {}
      return false;
    }
    function issueDoorLast(key) {
      // The ladder ran out: nothing on this page is going to open. The key's own
      // address is asked of the module that owns it and taken as-is — a leaf's is
      // its census, a core's is the family shelf that /i/ paints for a core (no
      // census, its own notice, pinned by scripts/test-eye-formal-family.mjs), so
      // neither shape can land on an empty file.
      try { var u = issueFileUrl(key); if (u && u !== '#') { window.location.href = u; return; } } catch (e) {}
      try {
        var ht = document.getElementById('hot-topics');
        if (ht && ht.scrollIntoView) ht.scrollIntoView({ behavior: 'smooth' });
      } catch (e) {}
    }
    function issueDoor(key, isFam, tries) {
      var k = String(key == null ? '' : key).trim();
      if (!k) return;
      if (issueDoorTry(k, isFam)) return;
      var t = tries || 0;
      if (t < ISSUE_DOOR_WAIT.length) {
        try {
          setTimeout(function () { issueDoor(k, isFam, t + 1); }, ISSUE_DOOR_WAIT[t]);
          return;
        } catch (e) {}
      }
      issueDoorLast(k);
    }

    // Navigate to a result (the default open) — shared by clicks, Enter, and the
    // related-connection chips, so every path lands in the same place.
    function navigate(kind, data) {
      close();
      // A hop to a /b/ or /p/ document leaves the field with its query. Without
      // this blur, a later close of an overlay can put focus back in the box
      // and reopen search over the page.
      try { input.blur(); } catch (e) {}
      // A PERSON HIT OPENS THE PERSON FILE. Not a summary, not a preview, not a
      // second card that has to be tapped again — the same document /p/<pid>
      // serves, through the same funnel the row's own href hands its clicks to.
      // personDoor owns the order and resolves the id before the hop.
      if (kind === 'pol') { personDoor(data.id); }
      // ── A JUDGE FILE IS A PERSON FILE ────────────────────────────────────
      // One address (/p/<pid>), one funnel — literally the same one, now that
      // personDoor exists. PDXPerson.open is the module that OWNS the address
      // (stamp, kicker, tab, trail) and judge-file.js intercepts the openModal
      // call it makes, so the roster renderer is never reached. It is still
      // routed as its own kind rather than folded into 'pol' so the two can
      // never be confused upstream of here. Nothing re-implements the judge
      // file; if no door is on the page the tap is left unanswered rather than
      // answered wrongly.
      else if (kind === 'judge') { personDoor(data.id); }
      else if (kind === 'spotlight') { if (window.PDXSpotlight && typeof window.PDXSpotlight.open === 'function') window.PDXSpotlight.open(data.slug); }
      else if (kind === 'issue') {
        // Issue-first: an issue result opens the RANKED view of that issue — every
        // tracked politician ordered by consistency, receipts one tap away — rather
        // than the raw locker. `focusKey` narrows it to a single sub-issue when the
        // caller knows one; `mode` preselects the say-vs-do lens.
        if (window.PDXIssueView && typeof window.PDXIssueView.open === 'function' && data.key) {
          window.PDXIssueView.open(data.key, { focusKey: data.focusKey || '', mode: data.mode || '', scope: data.scope || '' });
        }
        else if (typeof window._pdxOpenEvidenceLocker === 'function' && data.key) window._pdxOpenEvidenceLocker({ issue: data.key });
        else { var ht = document.getElementById('hot-topics'); if (ht) ht.scrollIntoView({ behavior: 'smooth' }); }
      }
      else if (kind === 'issuefile') {
        // THE FILE, NOT THE RANKING. A published leaf opens its own ledger at its
        // own address. Routed through the desk's own entry point, so the pick is
        // recorded and the record warmed exactly as it is when the chip is tapped
        // on the desk itself.
        // No desk on the page YET: a leaf's address is real, so go to it rather
        // than falling through to a view that answers a different question — and
        // if neither the desk nor the address has arrived, wait for one instead
        // of leaving the tap unanswered.
        issueDoor(data.key || '', false, 0);
      }
      else if (kind === 'family') {
        // ── A FAMILY ROW OPENS THE FAMILY SHELF ─────────────────────────────
        // NOT the consistency ranking (that characterises people, and this row is
        // about an issue), and NOT an issue file (a core has none — see
        // issueFileHref). What it opens is the door that already exists: Door 1's
        // "Open an issue" desk, with this family selected and its child keys
        // painted as chips, so the reader picks the key they actually meant. One
        // entry point — window.pdxDoor1Issue — which is the same call the desk's
        // own chip makes, so the pick is recorded and the record warmed
        // identically whether the tap happened here or there.
        // No desk painted on this page YET. The honest fallback is the desk's own
        // landing, never the ranking and never an address with no file behind it
        // — and a desk that is merely still deferred is waited for rather than
        // treated as absent.
        issueDoor(data.key || '', true, 0);
      }
      else if (kind === 'bill') {
        // The sitting rides along: a bill number alone names a different Utah
        // bill every session. Without the panel, the bill's own page is the door.
        // A BILL WITH ITS OWN DOCUMENT OPENS THE DOCUMENT. PDX_BILL_SEARCH is one
        // row per /b/ page, so a hit there means the bill-file header and the
        // milestone history exist at that address. The panel claimed the same
        // /b/ address over the homepage with its older layout, which is why a
        // search for "baaja" showed the old header and the full history.
        if (data.sitting && data.number && hasBillDoc(data.sitting, data.number)) location.href = billPageHref(data.sitting, data.number);
        else if (window.PDXBills && typeof window.PDXBills.open === 'function') window.PDXBills.open(data.number || data.id, data.sitting || '');
        else if (data.sitting && data.number) location.href = billPageHref(data.sitting, data.number);
        else { var dl = document.getElementById('digital-library'); if (dl) dl.scrollIntoView({ behavior: 'smooth' }); }
      }
      else if (kind === 'mandate') {
        // THE EXISTING MANDATE SURFACE, not a new workshop. _pdxMandateFocusReform
        // is the bridge's own per-reform opener \u2014 it dismisses whatever is open,
        // scrolls to #agenda and flashes the card carrying this agenda id, which
        // is exactly the address the row already holds. Its per-issue sibling is
        // the fallback for a row the bridge filed under an issue but whose card is
        // addressed some other way; the section itself is the last resort, because
        // it exists whether or not the inline bridge loaded.
        var aid = data.agendaId || '';
        try {
          if (aid && typeof window._pdxMandateFocusReform === 'function') { window._pdxMandateFocusReform(aid); return; }
          if (data.key && typeof window._pdxMandateFocus === 'function') { window._pdxMandateFocus(data.key); return; }
        } catch (e) {}
        var ag = document.getElementById('agenda');
        if (ag && ag.scrollIntoView) ag.scrollIntoView({ behavior: 'smooth' });
      }
    }
    function openSaved(s) {
      close();
      var nav = s.nav || {};
      if (s.type === 'spotlight' && nav.slug) { navigate('spotlight', { slug: nav.slug }); return; }
      if (s.type === 'receipt') {
        // A save is a record of what the visitor kept, written whenever they kept
        // it — possibly under an id that has since been retired. It is read
        // through the same resolver as everything else here rather than migrated,
        // because rewriting somebody's collection to fix a link is not this
        // panel's business.
        var rpid = canonPid(nav.polId);
        if (typeof window._pdxOpenEvidenceLocker === 'function') { window._pdxOpenEvidenceLocker({ pol: rpid, issue: nav.issueKey || '' }); return; }
        personDoor(rpid); return;
      }
      if (s.type === 'issue') { navigate('issue', { key: nav.issueKey }); }
    }
    function activateEntry(e) {
      if (!e) return;
      if (e.kind === 'saved') { openSaved(e.saved); return; }
      if (e.kind === 'pol' || e.kind === 'stance') navigate('pol', { id: e.id });
      // A judge opens /p/<pid> through the SAME funnel a senator does. It is
      // routed as its own kind rather than folded into 'pol' so the two can
      // never be confused upstream of here — but there is only one door, and
      // judge-file.js's openModal intercept is what answers behind it.
      else if (e.kind === 'judge') navigate('judge', { id: e.id });
      else if (e.kind === 'spotlight') navigate('spotlight', { slug: e.slug });
      else if (e.kind === 'issue') navigate('issue', { key: e.issueKey, focusKey: e._focus || '' });
      else if (e.kind === 'family') navigate('family', { key: e.issueKey });
      else if (e.kind === 'issuefile') navigate('issuefile', { key: e.issueKey });
      else if (e.kind === 'bill') navigate('bill', { number: e.number, id: e.id, sitting: e.sitting || '' });
      // A mandate row opens the mandate surface by the issue the bridge filed the
      // reform under, with the agenda id alongside so the right card is flashed
      // when one issue carries several reforms.
      else if (e.kind === 'mandate') navigate('mandate', { key: e.issueKey, agendaId: e.agendaId });
    }
    // Run one command action for an entry. Saving toggles the shared collection
    // (which fires 'pdx-saved-change' → the panel re-renders to flip the label
    // and update the My Saved count); navigation actions close the eye.
    function runAction(e, id) {
      if (!e) return;
      if (id === 'team') {
        // mypolToggleAnimated shows its own rich "added to your team" toast — we
        // just re-render so the action label flips to reflect membership.
        if (typeof window.mypolToggleAnimated === 'function') window.mypolToggleAnimated(null, e.id);
        rerenderKeepFocus();
        return;
      }
      if (id === 'compare') {
        close();
        // Add just this person to the reader's comparison set (the sticky bar);
        // the bar's Jump button opens the right view for the set.
        if (window.PDXCompareTray && typeof window.PDXCompareTray.add === 'function') {
          try { window.PDXCompareTray.add(e.id); } catch (err) {}
          return;
        }
        try {
          if (window._cmpSelected && typeof window._cmpSelected.add === 'function') window._cmpSelected.add(e.id);
          if (typeof window.openCompare === 'function') window.openCompare();
          if (typeof window.cmpAddRacePeers === 'function') window.cmpAddRacePeers(e.id);
        } catch (err) { navigate('pol', { id: e.id }); }
        return;
      }
      if (id === 'profile' || id === 'jump') { navigate('pol', { id: e.id }); return; }
      // Share whatever this person's strongest artifact is. The eye closes first:
      // an image share hands off to the OS sheet and a link share opens the share
      // overlay, and neither should have to layer over a search panel. Because the
      // panel is gone by then the button is detached, so no element is passed as the
      // busy/anchor target — PDXReceipts centres its desktop destination menu when
      // it has nothing to anchor to.
      if (id === 'share') {
        var sid = e.id, siss = (e.kind === 'stance' ? (e.issueKey || '') : '');
        close();
        try {
          var SA = window.PDXShareAnywhere;
          if (SA && typeof SA.share === 'function') { SA.share(sid, null, { issueKey: siss }); return; }
        } catch (err) {}
        if (typeof window.pdxSharePolitician === 'function') window.pdxSharePolitician(sid);
        else navigate('pol', { id: sid });
        return;
      }
      if (id === 'openbill') { close(); if (window.PDXBills && typeof window.PDXBills.open === 'function') window.PDXBills.open(e.number || e.id, e.sitting || ''); else navigate('bill', { number: e.number, id: e.id, sitting: e.sitting || '' }); return; }
      if (id === 'evidence') { close(); if (typeof window._pdxOpenEvidenceLocker === 'function') window._pdxOpenEvidenceLocker({ pol: e.id, issue: e.issueKey || '' }); else navigate('pol', { id: e.id }); return; }
      if (id === 'open') { if (e.kind === 'saved') openSaved(e.saved); else navigate('spotlight', { slug: e.slug }); return; }
      if (id === 'stands') {
        var ik = e.issueKey || '';
        // "Where they stand" now means the ranked comparison, not the raw locker.
        if (ik) { navigate('issue', { key: ik, focusKey: e._focus || '' }); return; }
        if (e.kind === 'spotlight') { navigate('spotlight', { slug: e.slug }); return; }
        close(); var ht = document.getElementById('hot-topics'); if (ht) ht.scrollIntoView({ behavior: 'smooth' });
        return;
      }
      if (id === 'ranking') { navigate('issue', { key: e.issueKey || '', focusKey: e._focus || '' }); return; }
      if (id === 'locker') {
        close();
        if (typeof window._pdxOpenEvidenceLocker === 'function' && e.issueKey) window._pdxOpenEvidenceLocker({ issue: e.issueKey });
        else navigate('issue', { key: e.issueKey || '' });
        return;
      }
      // The single strongest sourced receipt on this issue — one tap from an issue
      // result to the evidence. If nothing is documented yet, say so instead of
      // opening an empty view.
      if (id === 'topreceipt') {
        var rows = [];
        try {
          if (window.PDXIssueView && window.PDXIssueView.buildRanking && window.CORE_NATIONAL_ISSUES) {
            var core = null;
            window.CORE_NATIONAL_ISSUES.forEach(function (c) { if (c && c.key === e.issueKey) core = c; });
            if (core) rows = window.PDXIssueView.buildRanking(core, e._focus || '') || [];
          }
        } catch (err) {}
        var hit = null;
        for (var ri = 0; ri < rows.length && !hit; ri++) { if (rows[ri].receiptCount && rows[ri].topReceiptPid) hit = rows[ri]; }
        if (hit && window.PDXReceipts && typeof window.PDXReceipts.open === 'function') {
          close(); window.PDXReceipts.open(hit.topReceiptPid, hit.topReceiptIssue || '');
        } else if (typeof window._showToast === 'function') {
          window._showToast('No sourced receipt on this issue yet — opening the ranking');
          navigate('issue', { key: e.issueKey || '', focusKey: e._focus || '' });
        } else {
          navigate('issue', { key: e.issueKey || '', focusKey: e._focus || '' });
        }
        return;
      }
      if (id === 'save') {
        var snap = savedSnapshot(e);
        if (snap && window.PDXSaved) {
          var nowSaved = window.PDXSaved.toggle(snap);
          toast(nowSaved ? 'Saved — find it in My Saved ✓' : 'Removed from My Saved');
        }
        return; // 'pdx-saved-change' triggers the re-render
      }
      if (id === 'unsave') {
        if (e.saved && window.PDXSaved) { window.PDXSaved.remove(e.saved.type, e.saved.key); toast('Removed from My Saved'); }
        return;
      }
    }

    // ── render ────────────────────────────────────────────────────────
    var flat = [];      // flattened list of currently-rendered items (for keyboard)
    var active = -1;    // active row index
    var actIdx = -1;    // focused action within the active row (-1 = the row itself)
    var curQ = null;    // last-rendered query (to reset per-category expansion)
    var curCtx = null;  // personal context (saved + team) for the current render
    var badgeOff = false; // suppress the personal badge inside sections that already imply it
    var expand = { pol: false, polAlso: false, stance: false, iss: false, judge: false, saved: false, team: false }; // "see more" per category

    function highlight(text, q, terms) {
      var lc = norm(text), at = -1, len = 0;
      var qi = lc.indexOf(q);
      if (q && qi !== -1) { at = qi; len = q.length; }
      else {
        for (var i = 0; i < terms.length; i++) {
          var ti = lc.indexOf(terms[i]);
          if (ti !== -1 && (at === -1 || ti < at)) { at = ti; len = terms[i].length; }
        }
      }
      if (at === -1) return esc(text);
      return esc(text.slice(0, at)) + '<mark>' + esc(text.slice(at, at + len)) + '</mark>' + esc(text.slice(at + len));
    }

    // ── A result row that names a person opens as a LINK ────────────────────
    // Every other row kind (issue, spotlight, bill, saved) keeps its <button>:
    // those open panels and overlays with no address of their own, and a link to
    // nowhere is worse than a button. Only the two person-shaped rows change,
    // because only they have a URL to advertise.
    //
    // rowOpen/rowClose are a pair so the tag can never disagree with itself: if
    // person-link.js has not loaded, or the id is not pid-shaped, BOTH fall back
    // to the <button> this row has always been and the row behaves exactly as
    // before. The class list and the data-* attributes are identical either way,
    // so wire(), the keyboard model and every selector in this file are untouched.
    function rowOpen(pid, cls, data) {
      var PL = window.PDXPersonLink;
      var a = (PL && typeof PL.attrs === 'function') ? PL.attrs(pid) : '';
      if (!a) return '<button type="button" role="option" class="' + cls + '" ' + data + '>';
      return '<a role="option" class="' + cls + '" ' + a + ' ' + data + '>';
    }
    function rowClose(pid) {
      var PL = window.PDXPersonLink;
      var a = (PL && typeof PL.attrs === 'function') ? PL.attrs(pid) : '';
      return a ? '</a>' : '</button>';
    }

    // ── THE RECORD CLAUSE ON A PERSON ROW ─────────────────────────────────
    // WHAT THE ROW SAYS ABOUT THE RECORD, in the record's own two units and in
    // this order: the acts on file, then the issues they are filed across. It is
    // the sentence a reader needs to tell an officeholder from a stub, and it was
    // the one thing the row did not carry — the sub line was office · district ·
    // state, which a stub has as well.
    //
    // THREE STATES, AND THE MIDDLE ONE IS WHY THIS IS NOT A COUNT WITH A ZERO IN IT:
    //   · ON FILE           "125 acts · 42 issues" — both integers, off recordDepth.
    //   · STILL LANDING     the lane has not answered for this person yet, so the
    //                       row says so rather than printing a zero that a reader
    //                       would take as a finding. Same rule the warming lanes
    //                       above follow: "nothing found" and "nothing loaded" are
    //                       different answers.
    //   · ANSWERED, EMPTY   nothing at all. Not "0 acts", which reads as a verdict
    //                       on the person, and not "still landing", which would be
    //                       a lie: the lane spoke. The row stays at office ·
    //                       district · state and the coverage chip keeps its own
    //                       reviewed words ("Not yet documented").
    //
    // NO PERCENTAGE AND NO DIRECTION. Two counts, which is the size of a record
    // rather than a reading of it — the same rule PDXWordAction.recordBadgeHTML
    // is written under, and the reason a count is safe to print before a figure is.
    var RECORD_LANDING = 'record still landing';
    function recordClause(pid) {
      var d = recordDepth(pid);
      if (d.acts > 0 || d.issues > 0) {
        var bits = [];
        if (d.acts > 0) bits.push(d.acts + ' act' + (d.acts === 1 ? '' : 's'));
        if (d.issues > 0) bits.push(d.issues + ' issue' + (d.issues === 1 ? '' : 's'));
        return bits.join(' · ');
      }
      return d.answered ? '' : RECORD_LANDING;
    }
    // ── ONE WORD-VS-ACTION FIGURE, OR NONE ────────────────────────────────
    // WHAT WAS WRONG, AND IT IS THE SAME DEFECT THE HOMEPAGE CARD FIXED. This slot
    // held up to three different readings, tried in order: the issue index's
    // strongest outcome word (PDXWordAction.searchBadgeHTML), then the curated
    // Say-vs-Do verdict (PDXReceipts.rowBadge), then coverage. The first two are
    // both Word-vs-Action findings off two different evidence bases, so a row could
    // print one of them while the file it opened printed the other — and neither
    // was gated on the ledger having stopped growing, which is how a member reads
    // as one thing on the first paint and another a second later.
    //
    // ONE FIGURE, FROM THE ONE OWNER. PDXWordAction.figure(pid) is the object every
    // other face of this number prints — the letterhead chip, the ⚖️ section, the
    // homepage card — carrying the percentage, the tested count and the one sentence
    // those two integers make. This row prints THAT OBJECT or nothing.
    //
    // AND ONLY WHEN `ready`. A search row is the surface the ready gate was written
    // for: the reader has no ledger next to it to check the figure against and no
    // way to tell one tick from another, so a percentage that clears the publication
    // floor while the roll-call record is still arriving would settle to a different
    // number under them. `ready` is figure()'s own flag — pct, both halves of the
    // fraction, and a coverage read that has stopped warming — and nothing here
    // adds a floor, a rounding or a second judgement to it.
    //
    // NO SECOND WVA ON THE ROW. The outcome word and the receipt verdict are gone
    // from this slot rather than reordered: the record clause in the sub line above
    // already says how large the file is, and one figure is the most this row may
    // say about how it reads.
    function wvaFigureChip(pid) {
      try {
        var WA = window.PDXWordAction;
        if (!WA || typeof WA.figure !== 'function') return '';
        var f = WA.figure(pid);
        if (!f || !f.ready) return '';
        var tip = 'Word vs Action: ' + f.pct + '% over ' + f.fraction +
          '. The same figure the profile prints, published only once the tested set stopped growing.';
        return '<span class="pdx-eye-wva" data-eye-wva="' + esc(f.token || 'read') + '" title="' + esc(tip) + '">' +
          esc(f.pct + '%') + '<span class="pdx-eye-wva-n">' + esc(f.fraction) + '</span></span>';
      } catch (e) { return ''; }
    }
    function polItem(e, q, terms, idx) {
      // THE AVATAR BOX IS RESERVED BEFORE THE BYTES ARRIVE. width/height ride on
      // the element as well as in the stylesheet, so the box exists at the very
      // first layout rather than once the image has something to be sized
      // against — a headshot landing late and changing a row's height is the
      // reflow that restacks the whole list under the reader's thumb.
      var url = photoFor(e.id);
      var thumb = url
        ? '<span class="pdx-eye-thumb"><img src="' + esc(url) + '" alt="" width="38" height="38" loading="lazy" decoding="async" onerror="this.style.display=\'none\';this.parentNode.textContent=\'' + esc(e.icon) + '\'"></span>'
        : '<span class="pdx-eye-thumb">' + esc(e.icon) + '</span>';
      var tag = e.party ? '<span class="pdx-eye-tag" style="color:' + e.party.color + ';background:' + e.party.color + '22;border:1px solid ' + e.party.color + '55;">' + esc(e.party.label) + '</span>' : '';
      // RECORD-FIRST COPY. The office line is the row's identity and the record
      // clause is the row's substance, joined with the same separator the office
      // line already uses so it reads as one sentence rather than as a badge.
      var clause = recordClause(e.id);
      var sub = [e.sub, clause].filter(Boolean).join(' · ');
      // The one figure, ready-gated, and the coverage chip only where there is no
      // record and no figure to show — which is the one case its words were
      // written for and the only case they are true in.
      var receipt = wvaFigureChip(e.id);
      if (!receipt && !clause) {
        try { if (window.PDXCoverage && window.PDXCoverage.badgeHTML) receipt = window.PDXCoverage.badgeHTML(e.id) || ''; } catch (cerr) {}
      }
      // THE ROW IS A LINK, not a button. Everything inside it — thumb, name, sub
      // line, badges — is the same person, so the whole row is the photo+name
      // cluster the address belongs on, and there is nothing interactive inside it
      // to nest: the action strip (Add to My Team, Compare, Share) is a SIBLING in
      // .pdx-eye-res, not a child, precisely so the row can be one control.
      //
      // role="option" is kept, so the combobox contract with the input above is
      // unchanged; wire() still opens the in-app file on a plain click and now
      // leaves a ⌘-click to the browser. What is new is that the address is in the
      // markup: a reader can open a search result in a new tab, and a crawler that
      // reaches this panel can walk from a name to /p/<pid>.
      return rowOpen(e.id, 'pdx-eye-item', 'data-i="' + idx + '" data-kind="pol" data-id="' + esc(e.id) + '"') +
        thumb +
        '<span class="pdx-eye-body"><span class="pdx-eye-name">' + highlight(e.title, q, terms) + '</span>' +
        (sub ? '<span class="pdx-eye-sub">' + esc(sub) + '</span>' : '') + '</span>' +
        personalBadge(e) + receipt + tag + rowClose(e.id);
    }
    // ── A JUDICIAL RETENTION ROW ────────────────────────────────────────────
    // Deliberately the plainest person-shaped row in the panel, and every
    // omission is the point.
    //
    // NO PARTY CHIP. There is no party on a judicial retention ballot, so there
    // is nothing to chip. polItem's `tag` is absent rather than empty.
    //
    // NO WORD-VS-ACTION RING, NO FORMAL-ACT COUNT, NO RECEIPT VERDICT, NO
    // COVERAGE BADGE. polItem asks PDXWordAction, then PDXReceipts, then
    // PDXCoverage, and the third of those answers "not yet documented" for
    // anybody it holds nothing on — which over a court seat is the whole
    // legislator apparatus reporting a gap where there is no gap to report. A
    // retention seat has no promise to weigh an action against and casts no roll
    // calls, so all three are not asked. This row asks nothing about a record
    // because it is not about a record; it is about an office and a ballot.
    //
    // NO "THIN VOTING RECORD" AND NO PUBLICATION-FLOOR NOTICE, for the same
    // reason: an empty roll-call lane on a judge is the CORRECT lane, and the
    // judge file says so in words (PDXJudicial.NO_FORMAL).
    //
    // WHAT IT DOES CARRY. The ⚖ mark, the name with the query highlighted, and
    // one sub-line — court · unit · status — read off the registry's own
    // searchRows(). The row is an anchor on /p/<pid> through the same rowOpen /
    // rowClose pair a person row uses, so it is copyable, middle-clickable and
    // crawlable; a plain tap is the eye's and goes through the judge-file
    // intercept on openModal. No photo lookup: _getPhotoUrl is keyed to the
    // roster, and a judge is not in it.
    function judgeItem(e, q, terms, idx) {
      return rowOpen(e.id, 'pdx-eye-item pdx-eye-item--judge',
          'data-i="' + idx + '" data-kind="judge" data-id="' + esc(e.id) + '"') +
        '<span class="pdx-eye-thumb">' + esc(e.icon) + '</span>' +
        '<span class="pdx-eye-body"><span class="pdx-eye-name">' + highlight(e.title, q, terms) + '</span>' +
        (e.sub ? '<span class="pdx-eye-sub">' + esc(e.sub) + '</span>' : '') + '</span>' +
        rowClose(e.id);
    }
    // Which single sub-issue (an ISSUE_MAP key) the current query is really about,
    // if any — so "housing" reaches housing instead of the whole economy bundle.
    // Stashed on the entry so the row, its actions and Enter all agree.
    function issueFocusFor(e, q) {
      if (!q || e.kind !== 'issue') return '';
      if (e._fq === q) return e._focus || '';
      var f = '';
      try {
        var hits = (window.PDXIssueView && window.PDXIssueView.searchIssues) ? window.PDXIssueView.searchIssues(q, 6) : [];
        for (var i = 0; i < hits.length; i++) { if (hits[i].key === e.issueKey) { f = hits[i].focusKey || ''; break; } }
      } catch (err) {}
      e._fq = q; e._focus = f;
      return f;
    }
    function issueItem(e, q, terms, idx) {
      var attr = e.kind === 'spotlight'
        ? 'data-kind="spotlight" data-slug="' + esc(e.slug) + '"'
        : 'data-kind="issue" data-key="' + esc(e.issueKey || '') + '"';
      var sub = e.desc ? (e.sub.split(' · ')[0] + ' · ' + e.desc) : e.sub;
      var tag = '';
      if (e.kind === 'issue') {
        // Lead with what is actually documented on this issue — a live count, or an
        // honest "not yet documented" — instead of a static promise to compare.
        var focus = issueFocusFor(e, q);
        try {
          var cov = (window.PDXIssueView && window.PDXIssueView.coverage)
            ? window.PDXIssueView.coverage(e.issueKey, { focusKey: focus }) : null;
          if (cov) {
            sub = cov.people === 0
              ? 'National issue · not yet documented'
              : (cov.people + ' ranked by consistency' + (cov.withReceipts ? ' · ' + cov.withReceipts + ' with receipts' : ' · stated positions only'));
            if (focus) {
              var fl = '';
              try { fl = (window.ISSUE_MAP && window.ISSUE_MAP[focus] && window.ISSUE_MAP[focus].label) || ''; } catch (fe) {}
              if (fl) sub = fl + ' · ' + sub;
            }
            if (cov.thin && cov.people > 0) tag = '<span class="pdx-eye-tag pdx-eye-tag--src">Thin coverage</span>';
            else if (cov.people === 0) tag = '<span class="pdx-eye-tag pdx-eye-tag--src">No data yet</span>';
          }
        } catch (err) {}
      }
      return '<button type="button" role="option" class="pdx-eye-item" data-i="' + idx + '" ' + attr + '>' +
        '<span class="pdx-eye-thumb pdx-eye-thumb--issue">' + esc(e.icon) + '</span>' +
        '<span class="pdx-eye-body"><span class="pdx-eye-name">' + highlight(e.title, q, terms) + '</span>' +
        '<span class="pdx-eye-sub">' + esc(sub) + '</span></span>' +
        personalBadge(e) + tag + '</button>';
    }
    // ── AN ISSUE FILE ROW, AND A FAMILY ROW ───────────────────────────────
    // One shape, two kinds, and both of them are ANCHORS. /i/<key> is a served
    // path, so the row can carry a real destination the way a person row carries
    // /p/<pid>: copyable, middle-clickable, openable in a new tab. A plain tap is
    // still the eye's and opens the file in place (see navigate('issuefile')).
    //
    // THE COLOUR IS THE ISSUE'S OWN, taken from PDXIssueColors through the shared
    // issueTint() — the same three tokens a bill letterhead chip and /issue/<key>
    // take for the same key, so Climate, Energy & Land is the same green in a
    // search result as it is on the desk. A key the colour table does not know
    // gets no tint rather than a stand-in colour.
    //
    // NO COUNT, NO SHARE, NO ORDERING CLAIM in either row's sub-line. A family
    // says how many keys are filed under it (a length, not a reading); a file says
    // which family it sits in, or that it sits in none — which is not a gap.
    function fileRowHtml(e, q, terms, idx, cls, chipText, chipKey) {
      var href = issueFileHref(e.issueKey || '');
      var tint = issueTint(chipKey || e.issueKey || '');
      var chip = chipText
        ? '<span class="pdx-eye-topic"' + tint + '>' + esc(chipText) + '</span>'
        : '';
      // ONE SHAPE, TWO ELEMENTS, AND THE ADDRESS DECIDES WHICH. A leaf file has
      // a served path, so its row is an anchor. A family has no file at that
      // address, so its row is a button — the same body, the same tint, the same
      // tap, minus a destination it cannot honour. See issueFileHref() above.
      var open = href
        ? '<a role="option" class="pdx-eye-item ' + cls + '" data-i="' + idx + '"' +
          ' href="' + esc(href) + '"'
        : '<button type="button" role="option" class="pdx-eye-item ' + cls + '" data-i="' + idx + '"';
      return open +
        ' data-kind="' + (e.kind === 'family' ? 'family' : 'issuefile') + '"' +
        ' data-key="' + esc(e.issueKey || '') + '"' + tint + '>' +
        '<span class="pdx-eye-thumb pdx-eye-thumb--issue">' + esc(e.icon) + '</span>' +
        '<span class="pdx-eye-body">' +
          '<span class="pdx-eye-name">' + highlight(e.title, q, terms) + '</span>' +
          '<span class="pdx-eye-sub">' + esc(e.sub) + '</span>' +
        '</span>' +
        chip + personalBadge(e) +
      (href ? '</a>' : '</button>');
    }
    function issueFileItem(e, q, terms, idx) {
      return fileRowHtml(e, q, terms, idx, 'pdx-eye-item--file',
        e.coreLabel || 'Unfiled key', e.coreKey || e.issueKey || '');
    }
    // A FAMILY ROW SAYS WHAT IT OPENS. A length ("17 keys filed under it") and a
    // destination ("opens the issue desk") — no count of people, no share, no
    // ordering claim, and no promise of a file this key has not got.
    function familyItem(e, q, terms, idx) {
      return fileRowHtml(e, q, terms, idx, 'pdx-eye-item--fam', 'Issue family', e.issueKey || '');
    }
    // A bill / measure from the Legislation library. Clicking opens the rich in-app
    // bill detail panel (PDXBills.open → PDXBillDetail), where the omnibus breakdown,
    // sponsors, member actions and related Spotlights live.
    function plainStatus(st, m) {
      st = String(st || ''); m = m || {};
      var num = String(m.number || m.n || ''), type = String(m.measureType || m.type || ''), ch = String(m.chamber || m.c || '').toLowerCase();
      var sit = String(m.sit || m.sitting || m.congress || m.s || '');
      if (st === 'vetoed') return (ch && !/^(house|senate|joint|executive)$/.test(ch)) || (sit && !/^\d+$/.test(sit)) ? 'Passed the Legislature, vetoed' : 'Passed Congress, vetoed';
      if ((st === 'enacted' || st === 'issued') && (ch === 'executive' || /^(executive_order|proclamation|memorandum|directive|executive_action)$/.test(type))) return 'Issued';
      if (/^[HS]\.?\s*Con\.?\s*Res/i.test(num)) {
        if (/^(adopted|agreed_to|passed_both|enacted)$/.test(st)) return "Adopted (doesn't go to the president)";
        if (st === 'passed_house') return 'Passed House';
        if (st === 'passed_senate') return 'Passed Senate';
      }
      if (st === 'agreed_to' || st === 'adopted') return 'Adopted';
      return '';
    }
    function billStatusLabel(s, e) {
      var M = { introduced: 'Introduced', passed_house: 'Passed House', passed_senate: 'Passed Senate', passed_both: 'Passed both chambers', enacted: 'Enacted', failed: 'Failed', vetoed: 'Passed Congress, vetoed', pending: 'Pending', adopted: 'Adopted', agreed_to: 'Adopted', confirmed: 'Confirmed' };
      return (e && plainStatus(s, e)) || M[s] || '';
    }
    // The topics a measure is mapped to, as chips rather than as one more clause on
    // the end of the sub line. Read-only labels, not doors: the row itself already
    // opens the bill, and a chip inside a <button> cannot be a second button.
    var BILL_TOPIC_CAP = 3;
    function billTopicChips(e) {
      var t = (e && e.topics) || [];
      var tk = (e && e.topicKeys) || [];
      if (!t.length) return '';
      var out = '';
      for (var i = 0; i < t.length && i < BILL_TOPIC_CAP; i++) {
        if (!t[i]) continue;
        out += '<span class="pdx-eye-topic"' + issueTint(tk[i] || '') + '>' + esc(t[i]) + '</span>';
      }
      // Same promise the joined form made: name what fits and state the true total,
      // so the number the reader carries to the bill page is the real one. It names
      // no topic, so it takes no topic's colour - it stays the neutral counter.
      if (t.length > BILL_TOPIC_CAP) {
        out += '<span class="pdx-eye-topic pdx-eye-topic--more">+' +
          (t.length - BILL_TOPIC_CAP) + ' of ' + t.length + ' topics</span>';
      }
      return out;
    }
    // WHY THIS ROW WRAPS INSTEAD OF CLIPPING. It used to put the number, the
    // chamber and every topic label on one nowrap sub line and pin the status badge
    // to the right of it. On H.R. 6644 the topic ran straight over PASSED HOUSE:
    // .pdx-eye-sub is an inline span, and overflow/text-overflow do not apply to
    // inline boxes, so the text neither wrapped nor ellipsised - it simply painted
    // on top of the badge. Clipping it would have hidden the collision rather than
    // resolved it, so the row now reads top to bottom - title, number, then a
    // wrapping strip of topic chips and status badges - and takes a second line
    // when it needs one.
    // A BILL ROW IS AN ANCHOR TO ITS PAGE when the row knows its sitting:
    // /b/<sitting>/<number>, the address the sitemap and every drawer publish,
    // so it is copyable and opens in a new tab. A plain tap is still the eye's
    // and opens the bill in place. A row with no sitting has no page address to
    // print and stays a button.
    function hasBillDoc(sitting, number) {
      try {
        var rows = window.PDX_BILL_SEARCH;
        if (!Array.isArray(rows)) return false;
        for (var i = 0; i < rows.length; i++) {
          var r = rows[i];
          if (r && String(r[0]) === String(sitting) && String(r[1]) === String(number)) return true;
        }
      } catch (e) {}
      return false;
    }
    function billPageHref(sitting, number) {
      return '/b/' + encodeURIComponent(String(sitting)) + '/' + encodeURIComponent(String(number));
    }
    function billItem(e, q, terms, idx) {
      var st = billStatusLabel(e.status, e);
      var badge = st ? '<span class="pdx-eye-tag pdx-eye-tag--src">' + esc(st) + '</span>' : '';
      var meta = billTopicChips(e) + badge + personalBadge(e);
      var shown = e.title;
      try {
        var T = window.PDXBillTitle;
        if (T && typeof T.title === 'function') shown = T.title(e.number, e.title) || e.title;
      } catch (err) {}
      var attrs = ' role="option" class="pdx-eye-item pdx-eye-item--bill" data-i="' + idx + '" data-kind="bill" data-number="' + esc(e.number) + '"' +
        (e.sitting ? ' data-sitting="' + esc(e.sitting) + '"' : '');
      var body = '<span class="pdx-eye-thumb pdx-eye-thumb--issue">' + esc(e.icon) + '</span>' +
        '<span class="pdx-eye-body"><span class="pdx-eye-name">' + highlight(shown, q, terms) + '</span>' +
        '<span class="pdx-eye-sub">' + esc(e.sub) + '</span>' +
        (meta ? '<span class="pdx-eye-meta">' + meta + '</span>' : '') +
        '</span>';
      return e.sitting
        ? '<a' + attrs + ' href="' + esc(billPageHref(e.sitting, e.number)) + '">' + body + '</a>'
        : '<button type="button"' + attrs + '>' + body + '</button>';
    }
    // A single promise / position / receipt. Clicking opens the politician's
    // profile (where the full Evidence Locker card lives). The row leads with a
    // stance pill and tails with the source label — the "receipt" at a glance.
    function stanceItem(e, q, terms, idx) {
      var url = photoFor(e.id);
      var thumb = url
        ? '<span class="pdx-eye-thumb"><img src="' + esc(url) + '" alt="" width="38" height="38" loading="lazy" decoding="async" onerror="this.style.display=\'none\';this.parentNode.textContent=\'' + esc(e.icon) + '\'"></span>'
        : '<span class="pdx-eye-thumb">' + esc(e.icon) + '</span>';
      var src = e.sourceLabel ? '<span class="pdx-eye-tag pdx-eye-tag--src">' + esc(e.sourceLabel) + '</span>' : '';
      var sub = posPill(e.pos) + esc(e.polName) + (e.polSub ? ' · ' + esc(e.polSub) : '') + (e.pledge ? ' · pledge' : '');
      // Same treatment as a person row, and for the same reason: this row's click
      // already opened e.id's person file, so the address it opens is the address
      // it should advertise.
      return rowOpen(e.id, 'pdx-eye-item', 'data-i="' + idx + '" data-kind="pol" data-id="' + esc(e.id) + '"') +
        thumb +
        '<span class="pdx-eye-body"><span class="pdx-eye-name">' + highlight(e.title, q, terms) + '</span>' +
        '<span class="pdx-eye-sub">' + sub + '</span></span>' +
        personalBadge(e) + src + rowClose(e.id);
    }
    // A People's Mandate reform. The row is deliberately the plainest one in the
    // panel, and that is the point of the whole pass:
    //   \u00b7 NO ADDRESS IT HAS NOT GOT. It is a <button>, not an <a href="/i/\u2026">,
    //     because a reform is not an issue file and printing a file address on it
    //     would be the Formal lane's lie in a different font.
    //   \u00b7 NO FORMAL PATTERN CHIP, NO WORD-VS-ACTION FIGURE, NO PERCENTAGE, and
    //     no "See who backs it up" \u2014 there is no record here to read one off.
    //     This is not special-cased away: relBlock(), actionsFor() and
    //     savedKeyFor() all decline a kind they do not know, so a mandate row
    //     inherits no chip, no action strip and no badge by construction.
    //   \u00b7 NO PARTY LETTER anywhere, and nothing on the row is sortable by one.
    // What it does carry is what the document actually is: the reform's name, the
    // words "proposed vehicle", and the tracked issues it is filed against, tinted
    // from the one colour table so the chip agrees with every other surface.
    var MANDATE_TOPIC_CAP = 2;
    function mandateTopicChips(e) {
      var t = (e && e.topics) || [], tk = (e && e.topicKeys) || [], out = '';
      for (var i = 0; i < t.length && i < MANDATE_TOPIC_CAP; i++) {
        if (!t[i]) continue;
        out += '<span class="pdx-eye-topic"' + issueTint(tk[i] || '') + '>' + esc(t[i]) + '</span>';
      }
      if (t.length > MANDATE_TOPIC_CAP) {
        out += '<span class="pdx-eye-topic pdx-eye-topic--more">+' + (t.length - MANDATE_TOPIC_CAP) + '</span>';
      }
      return out;
    }
    function mandateItem(e, q, terms, idx) {
      var meta = mandateTopicChips(e);
      // The kind and the agenda id lead the tag, on the same line as the class, for
      // the same reason a bill row's do: this is the row's identity, and the row
      // audits that read the panel (and the source) read it from there.
      return '<button type="button" role="option" class="pdx-eye-item pdx-eye-item--mand" data-kind="mandate"' +
        ' data-key="' + esc(e.agendaId || '') + '" data-i="' + idx + '">' +
        '<span class="pdx-eye-thumb pdx-eye-thumb--issue">' + esc(e.icon) + '</span>' +
        '<span class="pdx-eye-body"><span class="pdx-eye-name">' + highlight(e.title, q, terms) + '</span>' +
        '<span class="pdx-eye-sub">' + esc(e.sub) + '</span>' +
        (meta ? '<span class="pdx-eye-meta">' + meta + '</span>' : '') +
        '</span></button>';
    }
    // Wrap one rendered row so its related hints and its action strip live in a
    // single focus/hover container — this is what lets the eye reveal the action
    // layer for exactly the row you're on, and nothing else.
    function wrapRes(idx, itemHtml, entry, q, terms) {
      return '<div class="pdx-eye-res" data-i="' + idx + '">' + itemHtml + relBlock(entry) + actionStrip(entry) + '</div>';
    }
    // A saved-collection row (rendered in the empty-state "My Saved" section).
    function savedItemHtml(e, idx) {
      var s = e.saved;
      var badge = s.type === 'receipt' ? 'Receipt' : s.type === 'spotlight' ? 'Spotlight' : 'Issue';
      var thumbCls = (s.type === 'spotlight' || s.type === 'issue') ? 'pdx-eye-thumb pdx-eye-thumb--issue' : 'pdx-eye-thumb';
      return '<button type="button" role="option" class="pdx-eye-item" data-i="' + idx + '" data-kind="saved">' +
        '<span class="' + thumbCls + '">' + esc(e.icon) + '</span>' +
        '<span class="pdx-eye-body"><span class="pdx-eye-name">' + esc(e.title) + '</span>' +
        (e.sub ? '<span class="pdx-eye-sub">' + esc(e.sub) + '</span>' : '') + '</span>' +
        '<span class="pdx-eye-tag pdx-eye-tag--saved">' + badge + '</span>' +
        '</button>';
    }
    // The "My Saved" section — the retrievable home of everything the eye let you
    // save. Shown in the calm empty/focused state so a returning visitor sees
    // their collection the moment they open the eye.
    function savedBlock() {
      var items = (window.PDXSaved && window.PDXSaved.list) ? window.PDXSaved.list() : [];
      if (!items.length) return '';
      var cap = expand.saved ? items.length : 6;
      var h = '<div class="pdx-eye-cat" data-cat="saved"><div class="pdx-eye-cat-h"><span class="pdx-eye-cat-dot" style="background:#a78bfa;"></span>My Saved<span class="pdx-eye-cat-n">' + items.length + '</span></div>';
      items.slice(0, cap).forEach(function (s) {
        var e = { kind: 'saved', saved: s, title: s.title, icon: s.icon || '🔖', sub: s.sub || '' };
        var i = flat.length; flat.push(e);
        h += wrapRes(i, savedItemHtml(e, i), e, '', []);
      });
      if (items.length > cap) { h += '<button type="button" class="pdx-eye-more" data-more="saved">See ' + (items.length - cap) + ' more ▾</button>'; }
      return h + '</div>';
    }
    // The "From My Team" section — the visitor's own roster, surfaced the moment
    // the eye opens so a returning user lands on their people first. Rows reuse
    // the normal politician renderer (and its action strip: compare, profile,
    // Evidence Locker), so a teammate here behaves exactly like one found by name.
    function teamBlock() {
      var ctx = curCtx || personalContext();
      var ids = Object.keys(ctx.team);
      if (!ids.length) return '';
      var byId = {};
      getIndex().people.forEach(function (p) { byId[p.id] = p; });
      var entries = [];
      ids.forEach(function (id) { if (byId[id]) entries.push(byId[id]); });
      if (!entries.length) return '';
      var cap = expand.team ? entries.length : 6;
      var h = '<div class="pdx-eye-cat" data-cat="team"><div class="pdx-eye-cat-h"><span class="pdx-eye-cat-dot" style="background:#f5c842;"></span>From Your Ballot<span class="pdx-eye-cat-n">' + entries.length + '</span></div>';
      badgeOff = true; // every row here is a teammate — the section header already says so
      entries.slice(0, cap).forEach(function (e) {
        var i = flat.length; flat.push(e);
        h += wrapRes(i, polItem(e, '', [], i), e, '', []);
      });
      badgeOff = false;
      if (entries.length > cap) { h += '<button type="button" class="pdx-eye-more" data-more="team">See ' + (entries.length - cap) + ' more ▾</button>'; }
      return h + '</div>';
    }
    // ── the personal map (Phase 5) ────────────────────────────────────
    // Per-result boosting told the visitor "this one is yours". The map goes a
    // step further and shows the *shape* of what they watch: it rolls their saved
    // receipts up to national themes, then, for each theme, counts how many of
    // their own teammates are already on record on it. That single crossing —
    // "a theme you collect × a person you back" — is the connection this layer
    // surfaces, plus the people who share a Spotlight with something they saved.
    // Everything is derived live from window.PDXSaved + the My Team roster, so it
    // is always truthful and needs no store of its own.
    var connOpen = true; // the map is calm-but-visible by default; the header collapses it
    // One friendly {label, icon} for a national-issue bucket key (falls back to
    // the raw issueKey when a save doesn't roll up into a known bucket).
    function themeMeta(coreKey, ik) {
      var core = window.CORE_NATIONAL_ISSUES || [];
      for (var i = 0; i < core.length; i++) {
        if (core[i].key === coreKey) return { label: stripEmoji(core[i].label) || core[i].label, icon: leadEmoji(core[i].label) || '📍' };
      }
      return { label: issueShort(ik) || String(coreKey).replace(/_/g, ' '), icon: '📍' };
    }
    // The connection graph for this visitor. Cheap: one pass over the (tiny) saved
    // list, then one pass over each teammate's stances. Rebuilt per open, memoized
    // only within a single render via curCtx.
    function connectionsData(ctx) {
      ctx = ctx || personalContext();
      var out = { tagThemes: [], issueThemes: [], siblings: [], teamActive: 0, itemsById: {} };
      if (!ctx.hasSaved) return out; // the map needs a collection to connect
      var items = (window.PDXSaved && window.PDXSaved.list) ? window.PDXSaved.list() : [];
      var normTags = (window.PDXSaved && window.PDXSaved.normTags)
        ? window.PDXSaved.normTags
        : function (t) { return Array.isArray(t) ? t : []; };

      // 1a · roll each saved item up to a national-issue bucket (the app's own themes)
      var buckets = {}; // coreKey -> { kind:'issue', key, label, icon, savedCount, teamIds:{}, itemIds:{}, items:[] }
      function bucketOf(ik) {
        var ck = coreKeyForIssue(ik) || ik; // fall back to the raw key as its own bucket
        if (!buckets[ck]) { var m = themeMeta(ck, ik); buckets[ck] = { kind: 'issue', key: ck, label: m.label, icon: m.icon, savedCount: 0, teamIds: {}, itemIds: {}, items: [] }; }
        return buckets[ck];
      }
      // 1b · …and cluster the SAME saves by the visitor's own tags — how *they*
      // organize their evidence. Each tag remembers which national issues its
      // receipts span, so we can cross-link the visitor's team to it later.
      var tags = {}; // tag -> { kind:'tag', key, label, icon, savedCount, teamIds:{}, cores:{coreKey:n}, itemIds:{}, items:[] }
      function tagOf(tg) {
        if (!tags[tg]) tags[tg] = { kind: 'tag', key: tg, label: tg, icon: '🏷', savedCount: 0, teamIds: {}, cores: {}, itemIds: {}, items: [] };
        return tags[tg];
      }
      // One compact summary per saved item, so an expanded cluster can list the
      // real receipts (and deep-link each) without re-reading the store. The same
      // summary object is shared across every cluster the item lands in, which is
      // also what lets two clusters be detected as "sharing" a receipt.
      function summarize(s) {
        return {
          id: String(s.type) + '::' + String(s.key),
          type: s.type, key: s.key,
          title: s.title || '(untitled)', sub: s.sub || '', icon: s.icon || '🔖',
          polId: s.polId || (s.nav && s.nav.polId) || '',
          issueKey: s.issueKey || (s.nav && s.nav.issueKey) || ''
        };
      }
      function addItem(cluster, sum) { if (!cluster.itemIds[sum.id]) { cluster.itemIds[sum.id] = 1; cluster.items.push(sum); } }
      items.forEach(function (s) {
        var sum = summarize(s);
        out.itemsById[sum.id] = sum;
        var ik = sum.issueKey;
        var ck = ik ? (coreKeyForIssue(ik) || ik) : '';
        if (ik) { var b = bucketOf(ik); b.savedCount++; addItem(b, sum); }
        normTags(s.tags).forEach(function (tg) {
          var tb = tagOf(tg); tb.savedCount++; addItem(tb, sum);
          if (ck) tb.cores[ck] = (tb.cores[ck] || 0) + 1;
        });
      });

      // 2 · which of the visitor's own teammates are on record on each cluster.
      //   · an issue cluster matches a teammate with a stance in that core theme
      //   · a tag cluster matches a teammate active on ANY theme that tag spans —
      //     i.e. the people already working the issues the visitor tags heavily.
      // THE MAP IS OF PEOPLE, SO IT IS INDEXED BY PERSON. ctx.team is read
      // straight out of two localStorage lists and those lists hold whatever id
      // the surface that made the pick happened to spell — including a retired
      // one. Left raw, the same teammate could occupy two nodes of the map, and a
      // chip printed from one of them would carry a retired id into the markup and
      // hand it to personDoor on a tap. The STORE is not rewritten here: only the
      // map derived from it is keyed by person. See canonPid.
      var teamIds = [], teamSeen = {};
      Object.keys(ctx.team).forEach(function (raw) {
        var c = canonPid(raw);
        if (c && !teamSeen[c]) { teamSeen[c] = 1; teamIds.push(c); }
      });
      var activeAll = {};
      var teamCores = {}; // pid -> { coreKey:1 } — each teammate's themes, indexed once
      teamIds.forEach(function (pid) {
        var cs = {};
        stanceListFor(pid).forEach(function (st) {
          if (!st || !st.issueKey) return;
          cs[coreKeyForIssue(st.issueKey) || st.issueKey] = 1;
        });
        teamCores[pid] = cs;
      });
      teamIds.forEach(function (pid) {
        var cs = teamCores[pid];
        Object.keys(buckets).forEach(function (ck) { if (cs[ck]) { buckets[ck].teamIds[pid] = 1; activeAll[pid] = 1; } });
        Object.keys(tags).forEach(function (tg) {
          var tb = tags[tg];
          for (var ck in tb.cores) { if (cs[ck]) { tb.teamIds[pid] = 1; activeAll[pid] = 1; break; } }
        });
      });
      out.teamActive = Object.keys(activeAll).length;

      function finish(b) {
        b.teamCount = Object.keys(b.teamIds).length;
        // the theme a tag leans on most — scopes a teammate chip's deep-link.
        if (b.kind === 'tag') {
          var top = '', best = 0;
          for (var ck in b.cores) { if (b.cores[ck] > best) { best = b.cores[ck]; top = ck; } }
          b.topIssue = top;
        }
        return b;
      }
      // strongest connection first: most saved, then most of the visitor's people active
      var sortFn = function (a, b) { return (b.savedCount - a.savedCount) || (b.teamCount - a.teamCount) || String(a.label).localeCompare(String(b.label)); };
      Object.keys(tags).forEach(function (k) { out.tagThemes.push(finish(tags[k])); });
      Object.keys(buckets).forEach(function (k) { out.issueThemes.push(finish(buckets[k])); });
      out.tagThemes.sort(sortFn);
      out.issueThemes.sort(sortFn);

      // 3 · Spotlight siblings — people featured alongside a Spotlight the visitor
      // saved, that they neither saved from nor already have on their team. A
      // sibling drawn from a Spotlight the visitor took the trouble to *tag* reads
      // as a stronger signal, so it sorts first and carries that tag as context.
      try {
        var reg = (window.PDXSpotlight && window.PDXSpotlight.registry) || {};
        var seenSib = {};
        // "Already in their world" has to be asked about the PERSON. Both stores
        // and the Spotlight roster spell people independently, so a raw
        // three-way comparison could offer the visitor a teammate they already
        // have as a stranger to discover.
        var known = {};
        Object.keys(ctx.team).forEach(function (k) { var c = canonPid(k); if (c) known[c] = 1; });
        Object.keys(ctx.savedPolIds).forEach(function (k) { var c = canonPid(k); if (c) known[c] = 1; });
        items.forEach(function (s) {
          if (s.type !== 'spotlight') return;
          var slug = s.slug || (s.nav && s.nav.slug) || s.key;
          var sp = reg[slug];
          if (!sp || !Array.isArray(sp.groups)) return;
          var stags = normTags(s.tags);
          sp.groups.forEach(function (g) {
            (g.people || []).forEach(function (pp) {
              if (!pp || !pp.id) return;
              var cid = canonPid(pp.id);
              if (!cid || seenSib[cid]) return;
              if (known[cid]) return; // already in their world
              var d = polRec(cid); if (!d || !d.name) return;
              seenSib[cid] = 1;
              out.siblings.push({ id: cid, name: d.name, from: stripThe(sp.title || 'a Spotlight you saved'), tag: stags[0] || '' });
            });
          });
        });
        out.siblings.sort(function (a, b) { return (b.tag ? 1 : 0) - (a.tag ? 1 : 0); });
      } catch (e) {}

      return out;
    }
    // Which cluster (by id "kind:key") is currently expanded in the map, and the
    // last-built data (so the wire handlers can resolve a receipt by id). A single
    // open cluster keeps the panel calm — an accordion, not a wall of detail.
    var connSel = '';
    var connData = null;
    function connReceiptById(id) { return (connData && connData.itemsById && connData.itemsById[id]) || null; }
    // Deep-link a single saved receipt: prefer its politician's Evidence Locker
    // scoped to the receipt's theme, else fall back to My Evidence.
    function connOpenReceipt(sum) {
      close();
      if (sum && sum.polId && typeof window._pdxOpenEvidenceLocker === 'function') {
        window._pdxOpenEvidenceLocker({ pol: sum.polId, issue: sum.issueKey || '' });
      } else if (typeof window._pdxOpenMyEvidenceByTag === 'function') {
        window._pdxOpenMyEvidenceByTag('');
      }
    }
    // Render the personal map into the eye's resting state. Returns '' (nothing at
    // all) unless the visitor has saved content that rolls up into at least one
    // theme — so a new or empty visitor never sees it.
    function connectionsBlock() {
      var ctx = curCtx || personalContext();
      var data = connectionsData(ctx);
      connData = data;
      if (!data.tagThemes.length && !data.issueThemes.length) return '';

      // Blend: the visitor's own tags lead — mirroring how *they* organize their
      // evidence is the whole point of this layer — but at least one of the app's
      // inferred themes is kept alongside when room remains. So tags are
      // *preferred*, never a wholesale replacement of the national-issue map.
      var themes;
      if (data.tagThemes.length) themes = data.tagThemes.slice(0, 3).concat(data.issueThemes).slice(0, 4);
      else themes = data.issueThemes.slice(0, 4);
      if (!themes.length) return '';
      var sibs = data.siblings.slice(0, 3);

      // Relationships are scoped to the clusters we actually show, so every
      // "overlaps with" chip jumps to something visible on the map. Two clusters
      // overlap when they share a saved receipt (the same item is tagged into both
      // / rolls into both) or a teammate on record across them.
      themes.forEach(function (t) { t._id = t.kind + ':' + t.key; });
      var displayed = {}; themes.forEach(function (t) { displayed[t._id] = t; });
      themes.forEach(function (a) {
        var rel = [];
        themes.forEach(function (b) {
          if (b === a) return;
          var st = 0, sr = 0, p, it;
          for (p in a.teamIds) { if (b.teamIds[p]) st++; }
          for (it in a.itemIds) { if (b.itemIds[it]) sr++; }
          if (st || sr) rel.push({ id: b._id, kind: b.kind, key: b.key, label: b.label, icon: b.icon, st: st, sr: sr });
        });
        rel.sort(function (x, y) { return (y.sr + y.st) - (x.sr + x.st); });
        a._rel = rel;
      });
      // Forget a remembered open cluster that is no longer on the map, then light
      // up the clusters the open one overlaps (the calm "shared highlighting").
      if (connSel && !displayed[connSel]) connSel = '';
      var openT = connSel ? displayed[connSel] : null;
      var linked = {};
      if (openT) openT._rel.forEach(function (r) { linked[r.id] = 1; });

      // header summary — a one-line read that stands alone when collapsed
      var nTag = 0, nIss = 0;
      themes.forEach(function (t) { if (t.kind === 'tag') nTag++; else nIss++; });
      var parts = [];
      if (nTag) parts.push(nTag + ' of your tag' + (nTag === 1 ? '' : 's'));
      if (nIss) parts.push(nIss + ' theme' + (nIss === 1 ? '' : 's'));
      var sum = parts.join(' · ');
      if (data.teamActive) sum += ' · ' + data.teamActive + ' on your ballot active';
      var collapsed = !connOpen;
      var h = '<div class="pdx-eye-conn' + (collapsed ? ' is-collapsed' : '') + '" data-cat="conn">' +
        '<button type="button" class="pdx-eye-conn-h" data-conn-toggle aria-expanded="' + (collapsed ? 'false' : 'true') + '">' +
          '<span class="pdx-eye-conn-eye" aria-hidden="true">◉</span>' +
          '<span class="pdx-eye-conn-t">Your Connections</span>' +
          '<span class="pdx-eye-conn-sum">' + esc(sum) + '</span>' +
          '<span class="pdx-eye-conn-chev" aria-hidden="true">▾</span>' +
        '</button>';
      if (!collapsed) {
        h += '<div class="pdx-eye-conn-body">' +
          '<div class="pdx-eye-conn-lead">The eye traces what you watch — the receipts you’ve saved, grouped the way you tag them and mapped onto the team you’ve built. <b>Open a cluster to follow its threads.</b></div>' +
          '<div class="pdx-eye-conn-map">';
        themes.forEach(function (t) { h += clusterHtml(t, t._id === connSel, !!linked[t._id]); });
        h += '</div>';
        if (sibs.length) {
          h += '<div class="pdx-eye-conn-sib"><span class="pdx-eye-conn-sib-lead"><span class="pdx-eye-conn-thread" aria-hidden="true">↳</span>Shares a Spotlight with your saves</span>';
          sibs.forEach(function (s) {
            var tip = s.tag ? ('From ' + s.from + ' · your “' + s.tag + '” tag') : ('From ' + s.from);
            h += '<button type="button" class="pdx-eye-conn-chip" data-conn-pol="' + esc(s.id) + '" title="' + esc(tip) + '">' + esc(s.name) + '</button>';
          });
          h += '</div>';
        }
        h += '</div>';
      }
      return h + '</div>';
    }
    // One cluster on the map: its theme button (tap to expand), a light teammate
    // preview at rest, and — when open — its receipts, teammates, overlapping
    // clusters and a strip of quick actions.
    function clusterHtml(t, isOpen, isLinked) {
      var isTag = t.kind === 'tag';
      var meta = t.savedCount + ' saved';
      if (t.teamCount) meta += ' · ' + t.teamCount + ' on your ballot';
      var scopeIk = isTag ? (t.topIssue || '') : t.key;
      var cls = 'pdx-eye-conn-cl' + (isOpen ? ' is-open' : '') + (isLinked ? ' is-linked' : '');
      var tip = isOpen ? 'Collapse this cluster' : (isTag ? ('Open your “' + t.label + '” tag cluster') : ('Open the ' + t.label + ' cluster'));
      var h = '<div class="' + cls + '" data-cluster="' + esc(t._id) + '">' +
        '<div class="pdx-eye-conn-row">' +
          '<span class="pdx-eye-conn-node" aria-hidden="true"></span>' +
          '<button type="button" class="pdx-eye-conn-theme' + (isTag ? ' pdx-eye-conn-theme--tag' : '') + '" data-conn-cluster="' + esc(t._id) + '" aria-expanded="' + (isOpen ? 'true' : 'false') + '" title="' + esc(tip) + '">' +
            '<span class="pdx-eye-conn-ico" aria-hidden="true">' + esc(t.icon) + '</span>' +
            '<b>' + esc(t.label) + '</b>' +
            (isTag ? '<span class="pdx-eye-conn-yours">your tag</span>' : '') +
            '<span class="pdx-eye-conn-meta">' + esc(meta) + '</span>' +
            '<span class="pdx-eye-conn-xp" aria-hidden="true">▾</span>' +
          '</button>';
      // At rest, keep a light teammate preview so the map still reads relational
      // when nothing is open (the full roster appears inside the detail).
      if (!isOpen) {
        Object.keys(t.teamIds).slice(0, 3).forEach(function (pid) {
          var d = polRec(pid); if (!d || !d.name) return;
          var chipIssue = scopeIk ? ' data-conn-issue="' + esc(scopeIk) + '"' : '';
          h += '<button type="button" class="pdx-eye-conn-chip" data-conn-pol="' + esc(pid) + '"' + chipIssue + ' title="See where ' + esc(d.name) + ' stands on ' + esc(t.label) + '">' +
            '<span class="pdx-eye-conn-star" aria-hidden="true">★</span>' + esc(d.name) + '</button>';
        });
      }
      h += '</div>'; // row
      if (isOpen) h += clusterDetail(t, scopeIk);
      return h + '</div>'; // cl
    }
    // The expanded body of a cluster: the receipts it holds, the teammates active
    // on it, the other clusters it overlaps, then the quick-action strip.
    function clusterDetail(t, scopeIk) {
      var isTag = t.kind === 'tag';
      var h = '<div class="pdx-eye-conn-detail">';

      // 1 · the actual receipts in this cluster
      var recs = t.items.slice(0, 4);
      if (recs.length) {
        h += '<div class="pdx-eye-conn-sec"><div class="pdx-eye-conn-sec-h"><span class="pdx-eye-conn-thread" aria-hidden="true">↳</span>Receipts here</div><div class="pdx-eye-conn-list">';
        recs.forEach(function (r) {
          h += '<button type="button" class="pdx-eye-conn-rcpt" data-conn-rcpt="' + esc(r.id) + '" title="Open this receipt">' +
            '<span class="pdx-eye-conn-rcpt-ico" aria-hidden="true">' + esc(r.icon) + '</span>' +
            '<span class="pdx-eye-conn-rcpt-tx"><span class="pdx-eye-conn-rcpt-tt">' + esc(r.title) + '</span>' +
            (r.sub ? '<span class="pdx-eye-conn-rcpt-sb">' + esc(r.sub) + '</span>' : '') + '</span></button>';
        });
        if (t.items.length > recs.length) h += '<span class="pdx-eye-conn-rcpt-more">+' + (t.items.length - recs.length) + ' more</span>';
        h += '</div></div>';
      }

      // 2 · teammates active in this cluster
      var tids = Object.keys(t.teamIds);
      if (tids.length) {
        h += '<div class="pdx-eye-conn-sec"><div class="pdx-eye-conn-sec-h"><span class="pdx-eye-conn-thread" aria-hidden="true">↳</span>Teammates on this</div><div class="pdx-eye-conn-list">';
        tids.slice(0, 6).forEach(function (pid) {
          var d = polRec(pid); if (!d || !d.name) return;
          var chipIssue = scopeIk ? ' data-conn-issue="' + esc(scopeIk) + '"' : '';
          h += '<button type="button" class="pdx-eye-conn-chip" data-conn-pol="' + esc(pid) + '"' + chipIssue + ' title="See where ' + esc(d.name) + ' stands on ' + esc(t.label) + '">' +
            '<span class="pdx-eye-conn-star" aria-hidden="true">★</span>' + esc(d.name) + '</button>';
        });
        h += '</div></div>';
      }

      // 3 · related themes / tags this cluster overlaps (shared receipts or teammates)
      if (t._rel && t._rel.length) {
        h += '<div class="pdx-eye-conn-sec"><div class="pdx-eye-conn-sec-h"><span class="pdx-eye-conn-thread" aria-hidden="true">↳</span>Overlaps with</div><div class="pdx-eye-conn-list">';
        t._rel.slice(0, 4).forEach(function (r) {
          var bits = [];
          if (r.sr) bits.push(r.sr + ' receipt' + (r.sr === 1 ? '' : 's'));
          if (r.st) bits.push(r.st + ' teammate' + (r.st === 1 ? '' : 's'));
          h += '<button type="button" class="pdx-eye-conn-rel" data-conn-cluster="' + esc(r.id) + '" data-kind="' + esc(r.kind) + '" title="Jump to ' + esc(r.label) + '">' +
            '<span aria-hidden="true">' + esc(r.icon) + '</span>' + esc(r.label) +
            (bits.length ? '<span class="pdx-eye-conn-rel-share">' + esc(bits.join(' · ')) + '</span>' : '') + '</button>';
        });
        h += '</div></div>';
      }

      // 4 · quick actions — the deep-links out of the map
      h += '<div class="pdx-eye-conn-acts">';
      if (isTag) {
        h += '<button type="button" class="pdx-eye-conn-act pdx-eye-conn-act--primary" data-conn-act="evidence" data-tag="' + esc(t.key) + '"><span class="pdx-eye-conn-act-ico" aria-hidden="true">🗂</span>View in My Evidence</button>';
      } else {
        h += '<button type="button" class="pdx-eye-conn-act pdx-eye-conn-act--primary" data-conn-act="locker" data-issue="' + esc(t.key) + '"><span class="pdx-eye-conn-act-ico" aria-hidden="true">🗄</span>Open Evidence Locker</button>';
      }
      if (scopeIk && tids.length) {
        h += '<button type="button" class="pdx-eye-conn-act" data-conn-act="teammates" data-issue="' + esc(scopeIk) + '"><span class="pdx-eye-conn-act-ico" aria-hidden="true">★</span>See teammates on this</button>';
      }
      if (t._rel && t._rel.length) {
        h += '<button type="button" class="pdx-eye-conn-act" data-conn-act="related" data-target="' + esc(t._rel[0].id) + '"><span class="pdx-eye-conn-act-ico" aria-hidden="true">◈</span>Explore related ' + (t._rel[0].kind === 'tag' ? 'tags' : 'themes') + '</button>';
      }
      h += '</div>';

      return h + '</div>'; // detail
    }
    // hints and its action strip), and a "See more" expander when the ranked
    // list runs deeper.
    // `note` is an OPTIONAL sentence under the heading, for a group whose rows
    // need a standing clarification that the heading alone cannot carry. One
    // caller uses it (judgeBlock), every other passes nothing and gets exactly
    // the block it always got.
    // ── A LIGHTER FIRST PAINT ON A PHONE ──────────────────────────────
    // On a touch screen every row prints its action strip open (there is no
    // hover to reveal it), so six rows in each of five groups was thirty rows,
    // thirty strips and a panel several screens tall rebuilt on every keystroke
    // — most of it below the fold of a 70vh pane. The group that leads the
    // answer keeps its six; every group after it opens on three, with the same
    // "See N more" button carrying the rest. Counts, order and the rows
    // themselves are unchanged; only how many are built before the reader asks.
    // A desktop pointer is never touched by this.
    var touchUI = null;
    function isTouch() {
      if (touchUI === null) {
        try { touchUI = !!(window.matchMedia && window.matchMedia('(hover: none) and (pointer: coarse)').matches); }
        catch (e) { touchUI = false; }
      }
      return touchUI;
    }
    var catPrinted = 0;   // groups printed so far in this paint (reset by render)
    function catBlock(catKey, title, color, listAll, renderItem, q, terms, note) {
      if (!listAll || !listAll.length) return '';
      var cap = expand[catKey] ? listAll.length : ((isTouch() && catPrinted > 0) ? 3 : 6);
      catPrinted++;
      var shown = listAll.slice(0, cap);
      var h = '<div class="pdx-eye-cat" data-cat="' + catKey + '"><div class="pdx-eye-cat-h"><span class="pdx-eye-cat-dot" style="background:' + color + ';"></span>' + title + '<span class="pdx-eye-cat-n">' + listAll.length + '</span></div>' +
        (note ? '<p class="pdx-eye-cat-note">' + esc(note) + '</p>' : '');
      shown.forEach(function (e) { var i = flat.length; flat.push(e); h += wrapRes(i, renderItem(e, q, terms, i), e, q, terms); });
      if (listAll.length > cap) {
        h += '<button type="button" class="pdx-eye-more" data-more="' + catKey + '">See ' + (listAll.length - cap) + ' more ▾</button>';
      }
      return h + '</div>';
    }

    // ── THE JUDICIAL RETENTION GROUP ──────────────────────────────────
    // WHY IT PRINTS IN BOTH LANES AND IS COUNTED IN NEITHER. A retention seat
    // is a third kind of office, the way a mandate is a third kind of document
    // — but unlike a mandate it does not get a lane button of its own, because
    // a lane the reader has to FIND is a lane a name search still dead-ends in,
    // and dead-ending a name search is the exact defect this fixes. So the
    // group renders wherever the reader already is (formal or public), and its
    // count stays out of both denominators (see laneCounts above).
    //
    // THE HEADING IS THE DISCLAIMER. It names the office class and then says,
    // in the group's own words, what a row here is not — so a judge sitting a
    // few pixels under "Politicians · formal record first" cannot be read as a
    // legislator with a thin record. This is the same job the Mandate lane's
    // locked empty sentence does for a proposed vehicle.
    //
    // Slate colour, not the roster's gold and not an issue tint: the judge file
    // and the Door 2 retention band already use the neutral slate, and a colour
    // is a category claim on this panel.
    function judgeBlock(rows, q, terms) {
      return catBlock('judge',
        'Judicial retention \u00b7 an office on a ballot, not a voting record',
        '#94a3b8', rows, judgeItem, q, terms,
        'A retention question is a yes/no on one name. These seats carry no party, ' +
        'no score and no roll-call file, they appear in the formal and public lanes ' +
        'alike, and they are counted in neither.');
    }

    // ── the issue answer ──────────────────────────────────────────────
    // Names are only one kind of question. "Who actually backs housing?",
    // "who's contradictory on immigration", "guns" — all of these name an ISSUE,
    // and sometimes a lens (who delivers / who contradicts). The issue engine
    // parses that, ranks the people on it with the SAME consistency ordering the
    // issue view uses, and hands back rows plus an honest read of how much data
    // there actually is. We render it above the name results, so the answer comes
    // before the list, and every row lands on the receipt itself in one tap.
    // ── THE ISSUE KEY ITSELF, AS THE LEAD ─────────────────────────────────
    // WHAT WAS WRONG. Typed "land preserve", the eye answered with an issue
    // ranking for ⚖️ Practical Stewardship — because that bundle's curated
    // keywords include 'land' — under the heading "ranked by consistency · who
    // backs up their words first", plus a name hit for a member called Landsman.
    // Three things were wrong at once and only one of them was the fuzzy match:
    //   · `lands_preserve` IS a tracked key, with a label, a chip and formal acts
    //     filed against it. It was unreachable as itself, because the issue search
    //     only scans the fourteen bundles and their member keys and no bundle
    //     lists it.
    //   · the ranking that DID answer is the word-vs-action lane. A person with no
    //     stated position on an issue cannot be inconsistent about it, so ordering
    //     an issue by consistency sorts the formal record by whether we happen to
    //     hold a quote — and it says so in the heading, on a query that asked
    //     about a record.
    //   · a person named Landsman is a fine result. It is not the answer to a
    //     question about public lands, and it should not be the first one.
    //
    // WHAT THIS DOES. Asks PDXDoor1 — one resolver, shared with the issue desk's
    // own typeahead, so a hit here opens exactly what the desk opens — whether the
    // query names a tracked key. Where it does, the key leads: its own label, the
    // bundle it does or does not sit inside, how many measures on file map to it,
    // and one door into the record ledger. Person hits stay exactly where they
    // were, below.
    //
    // AND THE CONSISTENCY RANKING DOES NOT RUN ON THIS PATH. Not relabelled —
    // withheld. The block is a real answer to a different question, and a reader
    // who asked what the record on a key did is not served by a second list
    // ordered by something else directly beneath it. The ranking is one tap away
    // through the ledger, which is where the ordering is named honestly.
    // ── AND A WHOLE BUNDLE IS NOT A KEY ───────────────────────────────────
    // One of the thirteen resolves here too — "guns" is a shipped key and a core
    // bundle at once — and it must not be printed as though it were a narrow cut.
    // Two things change on that branch. The lens says it is one of the thirteen
    // instead of claiming it sits in none of them, which is the opposite of true.
    // And the door says DESK, not ledger, because a bundle has no single record to
    // read: the desk opens its inventory and its keys, and which key the reader
    // meant is theirs to say — see the sub-key shelf in door1-workspace.js.
    // The ranked answer below is left standing on that branch, because it is a
    // real answer to a bundle-sized question and nothing else here replaces it.
    // `keyIsBundle` is how that decision reaches the assembly; it is set on every
    // call, so it can never describe a previous query.
    // The issue file's address, asked of the module that owns it. A fallback of
    // '#' rather than a path built here: a wrong address is worse than an inert
    // one, and the click handler below opens the ledger either way.
    function issueFileUrl(key) {
      try {
        var P = window.PDXIssueProfile;
        if (P && typeof P.path === 'function') return P.path(key) || '#';
      } catch (e) {}
      try {
        var F = window.PDXIssueFamily;
        if (F && typeof F.profileUrl === 'function') return F.profileUrl(key) || '#';
      } catch (e) {}
      return '#';
    }
    // ── WHICH KEYS HAVE A FILE AT THAT ADDRESS, AND WHICH DO NOT ──────────
    // WHAT WAS WRONG. Every issue-class row was an anchor on the issue file's
    // own path, family rows included — so tapping Climate, Energy & Land went to
    // /i/climate_energy and nothing usable opened there. The row was promising a
    // destination that does not exist: `climate_energy` is a CORE FAMILY, not a
    // leaf, and the file at that address is a leaf's census.
    //
    // WHAT DECIDES IT NOW, read off the register rather than guessed:
    //   · PUBLISHED. ISSUE_MAP carries a label for the key. Unpublished
    //     scaffolding has no face to print and no file to open.
    //   · NOT ONE OF THE THIRTEEN. A core is a family: its records ARE its member
    //     keys, issueProfileHtml() answers '' for it because there is no single
    //     key to scope a census to, and a core address therefore lands on the
    //     desk's family shelf rather than on a file. Eleven of the thirteen are
    //     not published keys at all; `healthcare` and `election_integrity` are —
    //     and still have no file, because what gives a key a census is having a
    //     parent to be scoped inside, not being published. So coreness is asked
    //     as its own question rather than inferred from publication.
    // A key that fails either test gets NO href and its row is a <button>. A
    // copyable address is a promise about a destination; where there is none the
    // honest control is the one that cannot be copied. The tap is unchanged in
    // both shapes — see navigate('family') and navigate('issuefile').
    function issueFileHref(key) {
      var k = String(key == null ? '' : key).trim();
      if (!k) return '';
      try {
        var IM = window.ISSUE_MAP || {};
        if (!IM[k] || !IM[k].label) return '';
      } catch (e) { return ''; }
      if (isCoreKey(k)) return '';
      var u = issueFileUrl(k);
      return (u && u !== '#') ? u : '';
    }
    // One of the thirteen? The family table owns the answer; the array scan is
    // the fallback for a document served without it, and it reads the same array
    // that table is built from.
    function isCoreKey(k) {
      try {
        var F = window.PDXIssueFamily;
        if (F && typeof F.isCore === 'function') return !!F.isCore(k);
      } catch (e) {}
      try {
        var core = window.CORE_NATIONAL_ISSUES || [];
        for (var i = 0; i < core.length; i++) if (core[i] && core[i].key === k) return true;
      } catch (e) {}
      return false;
    }
    var keyIsBundle = false;
    function issueKeyBlock(q) {
      keyIsBundle = false;
      var D = window.PDXDoor1;
      if (!D || typeof D.issueKeyFor !== 'function') return '';
      var key = '';
      try { key = D.issueKeyFor(q) || ''; } catch (e) { return ''; }
      if (!key) return '';
      var label = key;
      try { if (typeof D.issueLabelFor === 'function') label = D.issueLabelFor(key) || key; } catch (e) {}
      // Which bundle carries it, said honestly in all three cases: the key IS one
      // of the thirteen, the key sits inside one of them, or the key sits inside
      // none — and the last of those is not a gap in the record.
      var parent = '', inside = 0;
      try {
        (window.CORE_NATIONAL_ISSUES || []).forEach(function (c) {
          if (!c) return;
          if (c.key === key) { keyIsBundle = true; inside = (c.keys || []).length; }
          if (!parent && !keyIsBundle && (c.keys || []).indexOf(key) >= 0) parent = c.label || '';
        });
      } catch (e) {}
      var m = 0;
      try { m = (typeof D.issueMeasures === 'function' ? (D.issueMeasures(key) || []) : []).length; } catch (e) { m = 0; }
      var lens = keyIsBundle
        ? esc(key) + ' · one of the fourteen' + (inside ? ' · ' + inside + ' keys inside it' : '')
        : esc(key) + (parent ? ' · inside ' + esc(parent) : ' · in none of the fourteen bundles');
      var say = keyIsBundle
        ? 'A bundle, not a single key. The desk opens its inventory and the keys ' +
          'filed under it; pick one and the record on it is read out — who advanced ' +
          'it, who cut against it, who ran both ways.'
        : 'Who advanced it, who cut against it, who ran both ways, and who ' +
          'only touched it inside a larger measure — read off the formal record only.' +
          (m ? ' <b>' + m + '</b> measure' + (m === 1 ? '' : 's') + ' on file map here.' : '');
      return '<div class="pdx-eye-ans pdx-eye-key" data-eye-key="' + esc(key) + '">' +
        '<div class="pdx-eye-ans-h">' +
          '<span class="pdx-eye-ans-ico" aria-hidden="true">🏛</span>' +
          '<span class="pdx-eye-ans-ht">' +
            '<span class="pdx-eye-ans-eyebrow">Tracked issue · the formal record</span>' +
            '<span class="pdx-eye-ans-title">' + esc(label) + '</span>' +
            '<span class="pdx-eye-ans-lens">' + lens + '</span>' +
          '</span>' +
        '</div>' +
        '<div class="pdx-eye-key-say">' + say + '</div>' +
        '<div class="pdx-eye-ans-foot">' +
          // ── AND NOW IT HAS AN ADDRESS ────────────────────────────────────
          // An <a> rather than a <button>, on /i/<key>. The TAP is unchanged:
          // the delegated handler still preventDefaults and opens in place
          // through window.pdxDoor1Issue, so nothing about this control got
          // slower or reloaded the page. What the element gains is the thing a
          // button cannot have — a real destination. A reader can copy the
          // link, open it in a new tab, or middle-click it, and the address they
          // get is the issue's own file rather than "wherever the Eye was open".
          // The address is asked of PDXIssueProfile so this file spells no path
          // of its own; the bundle branch gets the same address, because
          // /i/<coreKey> opens the desk's inventory and its key shelf, which is
          // exactly what this button has always promised for one of the thirteen.
          // That last clause is only true because pdx-issue-profile.js's arrival
          // now HANDLES a core id — it mounts no empty file, opens the desk on
          // the family and says it is a family of N keys rather than a file. This
          // control keeps its address for copy, new-tab and middle-click; the
          // family ROW below has no address, because a row is a destination and
          // there is no file at /i/<coreKey> to be one. See WHICH KEYS HAVE A
          // FILE AT THAT ADDRESS, AND WHICH DO NOT.
          '<a class="pdx-eye-ans-btn pdx-eye-ans-btn--primary" href="' +
            esc(issueFileUrl(key)) + '" data-eye-key-go="' + esc(key) + '">' +
            '<span aria-hidden="true">🏛</span>' +
            (keyIsBundle ? 'Open the issue desk' : 'Open the record ledger') +
          '</a>' +
        '</div>' +
      '</div>';
    }

    var lastAnswer = null;
    function answerBlock(q) {
      lastAnswer = null;
      if (!window.PDXIssueView || typeof window.PDXIssueView.answer !== 'function') return '';
      var a = null;
      try { a = window.PDXIssueView.answer(q, 3); } catch (e) { return ''; }
      if (!a) return '';
      lastAnswer = a;

      var lens = a.mode === 'consistent' ? 'Ranked by consistency · who backs their words with action'
        : a.mode === 'contradiction' ? 'Ranked by consistency · documented say-vs-do gaps first'
        : 'Ranked by consistency · who backs up their words first';
      if (a.state) lens += ' · ' + esc(a.state) + ' + national';

      var h = '<div class="pdx-eye-ans" data-ans="1">' +
        '<div class="pdx-eye-ans-h">' +
          '<span class="pdx-eye-ans-ico" aria-hidden="true">' + esc(a.icon || '🎯') + '</span>' +
          '<span class="pdx-eye-ans-ht">' +
            '<span class="pdx-eye-ans-eyebrow">Issue answer</span>' +
            '<span class="pdx-eye-ans-title">' + esc(a.label) +
              (a.parentLabel ? ' <span style="color:#8aa0c0;font-weight:400;">· in ' + esc(a.parentLabel) + '</span>' : '') +
            '</span>' +
            '<span class="pdx-eye-ans-lens">' + lens + '</span>' +
          '</span>' +
        '</div>';

      // Honest coverage first — a thin issue says so before it shows a short list.
      // The note is built (and escaped) by the coverage engine, so it goes in as HTML.
      var note = '';
      try { note = window.PDXIssueView.coverageNote(a.coverage, a.label) || ''; } catch (e) {}
      if (note) h += '<div class="pdx-eye-ans-cov pdx-eye-ans-cov--' + esc(a.coverage.level) + '">' + note + '</div>';
      // When a lens or a local scope found nothing, we widened rather than showing
      // an empty wall — and we say which.
      if (a.scopeFellBack) h += '<div class="pdx-eye-ans-cov">No one from <b>' + esc(a.state || 'your state') + '</b> is documented on this yet — showing everywhere.</div>';
      if (a.modeFellBack) {
        h += '<div class="pdx-eye-ans-cov">' + (a.mode === 'contradiction'
          ? 'No documented contradictions on <b>' + esc(a.label) + '</b> yet — showing the full ranking.'
          : 'Nobody has been checked as backing this up yet — showing the full ranking.') + '</div>';
      }

      a.rows.forEach(function (r, i) {
        // Why this row is here, in the strongest evidence it has: a verified receipt
        // first, then the roll call that decided the verdict, then what they merely
        // said. Vote text is assembled from record fields only.
        var why = r.topHeadline || '';
        if (!why && r.voteCite) {
          var vc = r.voteCite;
          var pos = String(vc.position || '').toLowerCase();
          var isVote = vc.kind !== 'position';
          var verb = pos === 'yea' ? 'Voted yes' : pos === 'nay' ? 'Voted no'
            : pos === 'present' ? 'Voted present' : pos === 'not_voting' ? 'Did not vote'
            : (!isVote && vc.action) ? vc.action : 'Voted';
          // "Voted no ON H.R. 3", but "Cosponsored H.R. 3" — a formal action already
          // carries its own preposition.
          why = verb + (isVote ? ' on ' : ' ') + (vc.number || vc.title || 'a measure') +
            (vc.verdict === 'contradicts' ? ' — against their stated position' : ' — in line with what they said');
        }
        if (!why && r.stanceWord) why = r.stanceWord + ' ' + r.stanceText;
        var hasReceipt = !!(r.topReceiptPid && r.receiptCount);
        var hasVote = !hasReceipt && !!(r.voteCite && r.voteCite.measureId != null);
        h += '<button type="button" class="pdx-eye-ans-row" data-ans-row="' + i + '">' +
          '<span class="pdx-eye-ans-rank" aria-hidden="true">' + (i + 1) + '</span>' +
          '<span class="pdx-eye-ans-body">' +
            '<span class="pdx-eye-ans-name">' + esc(r.name) + (r.party ? ' <span style="color:' + esc(r.party.color) + ';">· ' + esc(r.party.label) + '</span>' : '') + '</span>' +
            '<span class="pdx-eye-ans-v pdx-eye-ans-v--' + esc(r.tierKey) + '">' + esc(r.tier.ico + ' ' + r.tier.label) + '</span>' +
            (why ? '<span class="pdx-eye-ans-why">' + esc(why) + '</span>' : '') +
          '</span>' +
          '<span class="pdx-eye-ans-go">' + (hasReceipt ? '🧾 Receipt' : hasVote ? '🗳 Vote' : 'Profile') + ' →</span>' +
        '</button>';
      });

      h += '<div class="pdx-eye-ans-foot">' +
        '<button type="button" class="pdx-eye-ans-btn pdx-eye-ans-btn--primary" data-ans-act="ranking">' +
          '<span aria-hidden="true">🧭</span>See all ' + a.total + (a.total === 1 ? ' person' : ' people') + ' ranked' +
        '</button>' +
        (a.parentLabel ? '<button type="button" class="pdx-eye-ans-btn" data-ans-act="widen"><span aria-hidden="true">⤢</span>Widen to ' + esc(a.parentLabel) + '</button>' : '') +
        '<button type="button" class="pdx-eye-ans-btn" data-ans-act="link"><span aria-hidden="true">🔗</span>Copy link</button>' +
      '</div>';

      return h + '</div>';
    }
    // Open the ranked issue view, falling back to the Evidence Locker where the
    // issue module hasn't loaded.
    function openRanking(coreKey, opts) {
      close();
      if (window.PDXIssueView && typeof window.PDXIssueView.open === 'function') { window.PDXIssueView.open(coreKey, opts || {}); return; }
      if (typeof window._pdxOpenEvidenceLocker === 'function' && coreKey) { window._pdxOpenEvidenceLocker({ issue: coreKey }); return; }
      var ht = document.getElementById('hot-topics'); if (ht) ht.scrollIntoView({ behavior: 'smooth' });
    }
    // The "Ask a question" starter chips were removed from the resting state
    // (Colt, Dec 28 2026): the resting panel goes straight from the invitation
    // to the saved collection and Explore Hot Topics.
    function runAnswerAction(id) {
      var a = lastAnswer;
      if (!a) return;
      if (id === 'ranking') { openRanking(a.coreKey, { focusKey: a.focusKey, mode: a.mode, scope: a.scope }); return; }
      if (id === 'widen') { openRanking(a.coreKey, { mode: a.mode, scope: a.scope }); return; }
      if (id === 'link') {
        var url = a.link || '';
        if (!url) return;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(function () {
              if (typeof window._showToast === 'function') window._showToast('Link copied — it opens this ranking ✓');
            });
            return;
          }
        } catch (e) {}
        if (typeof window._showToast === 'function') window._showToast(url);
      }
    }
    // A row in the answer opens the strongest evidence behind it — the shortest path
    // from a question to the sourced proof: a receipt where one exists, otherwise the
    // measure the deciding vote was cast on, otherwise the profile.
    function openAnswerRow(i) {
      var a = lastAnswer;
      if (!a || !a.rows[i]) return;
      var r = a.rows[i];
      if (r.topReceiptPid && r.receiptCount && window.PDXReceipts && typeof window.PDXReceipts.open === 'function') {
        close();
        window.PDXReceipts.open(r.topReceiptPid, r.topReceiptIssue || a.focusKey || '');
        return;
      }
      if (r.voteCite && r.voteCite.measureId != null && window.PDXBillDetail && typeof window.PDXBillDetail.open === 'function') {
        close();
        window.PDXBillDetail.open(String(r.voteCite.measureId));
        return;
      }
      // No receipt and no roll call to lead with, so the row falls back to the
      // person. The ranking's rows are minted from the stance table, whose keys
      // are display-name slugs, so this id needs resolving like any other — which
      // navigate('pol') now does.
      navigate('pol', { id: r.id });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // THE RESULTS PANE HOLDS STILL WHILE THE RECORD ARRIVES
    // ─────────────────────────────────────────────────────────────────────────
    // WHAT WAS WRONG. Typing "chew" or "lee" produced a list that bounced under
    // the thumb, and it was not one bug — it was four painters and one sort, all
    // of them correct on their own:
    //
    //   · FIVE ENTRY POINTS, NO COORDINATION. `input` (debounced 60ms), `focus`
    //     (immediate), the 420ms warming recheck, refreshOpenPanel() on every
    //     measures page / lazy-bundle arrival / retry, and the pdx-saved-change /
    //     pdx-issue-votes listeners. Focus-then-type painted twice in one frame;
    //     a keystroke landing next to a settling measures page painted three
    //     times. Each paint was a full innerHTML replacement of the scroll
    //     container, so each one snapped scrollTop back to 0.
    //   · SORT ON EVERY KEY, OVER DATA THAT WAS STILL LANDING. recordFirst()
    //     orders the roster by formal depth, and recordDepth() reads a
    //     voting-record index that arrives in pages. The SAME query therefore
    //     sorted differently on paint 1, paint 2 and paint 3: rows the reader was
    //     aiming at swapped places under the finger. personalBoost() does the
    //     same thing when the saved collection loads a moment later.
    //   · THE PANE COLLAPSED AND RE-INFLATED. A refresh that ranked fewer rows,
    //     or that fell back to the warming notice, shrank the panel to a line and
    //     then grew it again — so the first hits moved even when their order
    //     had not changed.
    //   · AND THE HIGHLIGHT SCROLLED UNCONDITIONALLY. setActive() called
    //     scrollIntoView on the active row every time, including on repaints the
    //     reader did not cause, which is the move that scrolls somebody off the
    //     row they were about to tap.
    //
    // The three functions below are the whole fix, and none of them decides a
    // fact: commit() owns the one DOM write, holdOrder() freezes the order a
    // query has already painted, and quietRepaint() collapses every non-keystroke
    // painter into one frame that can never outrun the reader's own.
    //
    // ── ONE DOM WRITE, AND IT MAY NOT SHRINK OR SCROLL ─────────────────────
    // Every paint of the panel goes through here. A paint is one of two things:
    //
    //   · A NEW QUESTION — the query or the lane changed. Geometry is released,
    //     the pane is free to be whatever height the answer is, and the scroll
    //     goes to the top because the reader asked something else.
    //   · A REFRESH — the same question, repainted because a source arrived. The
    //     pane keeps the tallest height it has already occupied for this question
    //     (so nothing below the fold jumps up into the gap) and the reader's
    //     scroll position is restored byte-for-byte (so the row under their thumb
    //     stays under their thumb).
    //
    // The floor is RELEASED on the next question, so it can never accumulate: it
    // is a reservation for one query's worth of loading, not a growing minimum.
    var paintKey = null;   // the question the panel currently shows
    var paintFloor = 0;        // px of height reserved for THIS question
    function commit(html, key) {
      var refresh = (key === paintKey);
      var top = 0, h = 0;
      if (refresh) {
        try { top = panel.scrollTop || 0; } catch (e) {}
        try { h = panel.offsetHeight || 0; } catch (e) {}
        if (h > paintFloor) paintFloor = h;
      } else {
        paintFloor = 0;
      }
      panel.innerHTML = html;
      try { panel.style.minHeight = paintFloor ? paintFloor + 'px' : ''; } catch (e) {}
      try { panel.scrollTop = refresh ? top : 0; } catch (e) {}
      paintKey = key;
    }
    // ── THE ORDER A QUESTION HAS ALREADY PAINTED IS THE ORDER IT KEEPS ─────
    // Relevance is recomputed on every paint — it has to be, because the lane
    // counts the reader is shown are the lengths of those lists and a number
    // nobody computed would be wrong. What is NOT recomputed is the ORDER of the
    // rows a reader can already see: for one question, in one lane, a row that
    // has been painted keeps the slot it was painted in, and rows that only
    // became findable later are appended behind them in their own relevance
    // order.
    //
    // So a measures page landing, a depth index finishing, or a saved collection
    // arriving can ADD to the bottom of a group. None of them can restack the top
    // of it. The lock is dropped the moment the question changes, which is the
    // only moment a reader expects the list to be different.
    //
    // NOTHING HERE IS A RANKING. It reads no record, no party, no score and no
    // depth — only the ids this group printed last time. score(), rank(),
    // recordFirst() and citeFirst() are untouched.
    var orderKey = null, orderSeq = Object.create(null);
    // The disclosure state, as a string. "See more" on a category is a reader
    // action, so it releases the frozen geometry the same way a new query does —
    // the pane is SUPPOSED to grow when somebody asks it to.
    function expandKey() {
      var s = '';
      for (var k in expand) { if (expand[k]) s += k + ','; }
      return s;
    }
    function entrySlot(e) {
      if (!e) return '';
      return String(e.kind || '') + ':' +
        String(e.id || e.key || e.slug || e.num || e.title || '');
    }
    function holdOrder(cat, list, key) {
      if (orderKey !== key) { orderKey = key; orderSeq = Object.create(null); }
      if (!Array.isArray(list) || list.length < 2) {
        if (Array.isArray(list)) orderSeq[cat] = list.map(entrySlot);
        return list;
      }
      var prev = orderSeq[cat];
      if (!prev) { orderSeq[cat] = list.map(entrySlot); return list; }
      var was = Object.create(null);
      for (var i = 0; i < prev.length; i++) { if (!(prev[i] in was)) was[prev[i]] = i; }
      var kept = [], fresh = [];
      list.forEach(function (e) {
        var s = entrySlot(e);
        if (s in was) kept.push({ e: e, r: was[s] }); else fresh.push(e);
      });
      kept.sort(function (a, b) { return a.r - b.r; });
      var out = kept.map(function (k) { return k.e; }).concat(fresh);
      orderSeq[cat] = out.map(entrySlot);
      return out;
    }
    // ── ONE FRAME, ONE PAINT, AND THE READER'S PAINT WINS ──────────────────
    // Every painter that is NOT a keystroke comes through here: the warming
    // recheck, the measures/lazy-bundle arrivals, the saved-collection and
    // issue-vote events. Two of them in the same frame are one paint, and none of
    // them paints at all while the reader's own 60ms debounce is still pending —
    // a late source must never repaint the list a fraction of a second before the
    // keystroke that is about to replace it anyway. That double paint is the
    // "two lists painting, then collapsing" the reader sees.
    var typing = false, quietRaf = 0, quietKeep = false, quietHold = 0;
    var GESTURE_IDLE_MS = 450;
    var lastGesture = -1e9, touchDown = false;
    function gestureNow() {
      try { if (window.performance && typeof window.performance.now === 'function') return window.performance.now(); } catch (e) {}
      return Date.now();
    }
    function gestureWait() {
      if (!isTouch()) return 0;
      if (touchDown) return GESTURE_IDLE_MS;
      var left = GESTURE_IDLE_MS - (gestureNow() - lastGesture);
      return left > 0 ? Math.ceil(left) : 0;
    }
    function markGesture() { lastGesture = gestureNow(); }
    try {
      // Passive, so they can never delay the scroll they are observing.
      var gOpt = { passive: true };
      panel.addEventListener('touchstart', function () { touchDown = true; markGesture(); }, gOpt);
      panel.addEventListener('touchend', function () { touchDown = false; markGesture(); }, gOpt);
      panel.addEventListener('touchcancel', function () { touchDown = false; markGesture(); }, gOpt);
      panel.addEventListener('scroll', markGesture, gOpt);
    } catch (e) {}
    function raf(fn) {
      try {
        if (typeof window.requestAnimationFrame === 'function') return window.requestAnimationFrame(fn);
      } catch (e) {}
      return setTimeout(fn, 16);
    }
    function quietRepaint(keepFocus) {
      if (!eye.classList.contains('is-open')) return;
      if (typing) return;
      if (keepFocus) quietKeep = true;
      if (quietRaf) return;
      // A LATE SOURCE WAITS FOR THE THUMB. On a touch screen a background repaint
      // (a measures page arriving, the warming recheck, a saved-collection event)
      // replaces the panel's whole contents. If that happens mid-swipe, the
      // momentum scroll stops dead and the list freezes under the finger. While
      // the reader is touching or flinging the pane, the repaint is held and tried
      // again once the gesture has been still for GESTURE_IDLE_MS. The repaint
      // itself is unchanged; only its timing moves. Desktop never waits here.
      var wait = gestureWait();
      if (wait > 0) {
        if (!quietHold) quietHold = setTimeout(function () { quietHold = 0; quietRepaint(false); }, wait);
        return;
      }
      quietRaf = raf(function () {
        quietRaf = 0;
        var keep = quietKeep; quietKeep = false;
        if (!eye.classList.contains('is-open') || typing) return;
        if (keep) rerenderKeepFocus(); else render(input.value);
      }) || 1;
    }

    // ── WHAT SHAPE OF QUESTION IS THIS ─────────────────────────────────────
    // THE EYE IS A SEARCH OVER THE ARCHIVE, NOT A ROSTER WITH A FILTER ON IT. A
    // Utah reader typing "public lands" was answered with a wall of legislators
    // from Texas and Connecticut whose bios contain those two words, because the
    // roster group is the biggest haystack in the panel and every group competed
    // on relevance alone. The record is what this site claims to hold, so the
    // record answers first — and the roster answers first only when the question
    // was a person's name in the first place.
    //
    // Three shapes, decided from the STRING and the roster's own name tokens.
    // Nothing here reads a record, a party or a score:
    //
    //   · cite  — the reader named a document ("H.B. 400", "6644"). citeOf() and
    //             citeMatches() already own that judgement; this only asks them.
    //   · name  — a term is a name token in the roster (a surname, a given name).
    //             "chew", "lee", "mike lee". The people group leads.
    //   · issue — everything else: a topic, an office, a state, a county, a
    //             question. Files, families and measures lead; the roster is still
    //             printed, still complete, still one tap away — just not the wall
    //             the panel opens on.
    //
    // A COUNTY OR A STATE IS NOT A NAME. "Utah", "Salt Lake County" and "state
    // senate" are issue-shaped, which is the whole point of the third bucket: a
    // reader who typed a place is asking what the record says about that place,
    // and a list of everybody who happens to sit in it is not that answer.
    var nameTokenSet = null, nameTokenKey = '';
    function nameTokens(data) {
      var key = String((data.people || []).length);
      if (nameTokenSet && nameTokenKey === key) return nameTokenSet;
      var set = Object.create(null);
      (data.people || []).forEach(function (p) {
        (p.tokens || []).forEach(function (t) { if (t && t.length > 1) set[t] = 1; });
      });
      nameTokenKey = key; nameTokenSet = set;
      return set;
    }
    // A HALF-TYPED NAME IS STILL A NAME. "massi" is "massie" with the last
    // letter still to come, but nameTokens holds whole words only, so the
    // partial read as an issue and the formal lane opened on files and bills:
    // "2026 Farm Bill" (matched on the keyword side) sat above Thomas Massie.
    // A term of three or more letters that STARTS a word of somebody's name is
    // that name being typed, so it is name-shaped too.
    function namePrefixHit(set, t) {
      if (!t || t.length < 3 || !/^\p{L}+$/u.test(t)) return false;
      for (var k in set) { if (k.length > t.length && k.indexOf(t) === 0) return true; }
      return false;
    }
    // THE WHOLE QUERY IS THE TITLE OF A RECORD. "farm bill" holds "bill", a
    // first name a hundred legislators carry, so the any-term rule called it a
    // name search and opened on Bill Cassidy, Bill Allemand and thirty other
    // people named Bill, with the Farm Bill itself below them. When two or more
    // words together are a phrase in the title of an issue file, a family or a
    // measure ("farm bill", "stock act"), and the whole query is not itself
    // somebody's full name, the reader named the record, not a person. Office
    // words are not affected: "senator lee" is in no record title.
    function phraseWords(s) {
      return ' ' + norm(stripEmoji(String(s == null ? '' : s))).replace(/[^\p{L}\p{N}]+/gu, ' ').trim() + ' ';
    }
    // A WORD THE RECORD ITSELF USES IS NOT A HALF-TYPED NAME. "border" starts
    // "Borders" and "mass" starts "Massie", but both are whole words in issue
    // titles ("Border Wall", "Mass Deportations"), and the reader typing them is
    // asking about the issue. So a single-word prefix only counts as a name when
    // it is not a whole word of an issue file, family or Spotlight title.
    // "massi", "trum" and "medicai" are nobody's title word, so they stay names.
    var recordWordSet = null, recordWordKey = '';
    function recordWord(t, data) {
      var lists = [data.files || [], data.families || [], data.issues || []];
      var key = lists.map(function (l) { return l.length; }).join('|');
      if (!recordWordSet || recordWordKey !== key) {
        var ws = Object.create(null);
        lists.forEach(function (l) {
          l.forEach(function (e) {
            phraseWords(e.title).trim().split(' ').forEach(function (w) { if (w) ws[w] = 1; });
          });
        });
        recordWordSet = ws; recordWordKey = key;
      }
      return !!recordWordSet[t];
    }
    function queryNamesRecord(q, terms, data) {
      if (!terms || terms.length < 2) return false;
      var phrase = phraseWords(q);
      if (!phrase.trim()) return false;
      var people = data.people || [];
      for (var p = 0; p < people.length; p++) {
        if (phraseWords(people[p].titleLc || people[p].title) === phrase) return false;
      }
      var lists = [data.files || [], data.families || [], data.bills || []];
      for (var l = 0; l < lists.length; l++) {
        for (var i = 0; i < lists[l].length; i++) {
          if (phraseWords(lists[l][i].title).indexOf(phrase) !== -1) return true;
        }
      }
      return false;
    }
    function queryShape(q, terms, data) {
      if (!q) return 'issue';
      try { if (citeOf(q)) return 'cite'; } catch (e) {}
      if (/^\s*\d{1,5}\s*$/.test(q)) return 'cite';
      var set = nameTokens(data);
      var named = false, whole = false;
      for (var i = 0; i < terms.length; i++) {
        if (set[terms[i]]) { named = true; whole = true; break; }
      }
      if (!named) {
        if (terms.length === 1) named = namePrefixHit(set, terms[0]) && !recordWord(terms[0], data);
        else {
          named = true;
          for (var j = 0; j < terms.length; j++) {
            if (!(set[terms[j]] || namePrefixHit(set, terms[j]))) { named = false; break; }
          }
        }
      }
      if (!named) return 'issue';
      if (terms.length > 1 && queryNamesRecord(q, terms, data)) return 'issue';
      return 'name';
    }

    // ── SUNLIGHT GOVERNANCE, ONE THREAD ─────────────────────────────────────
    // A query that names a regulated-utility subject ("utility", "Rocky Mountain
    // Power", "rate case", "PSC" — the list is PDXSunlight.SEARCH_TERMS, owned by
    // sunlight-governance.js) opens ONE thread: the category's landing page
    // first, then every item that carries the Sunlight Governance tag. It is an
    // additive block printed beside the claim block, so no lane's ranking,
    // count or order moves because of it. The module is fetched once, lazily, on
    // a document that did not ship it; until it lands the block is simply absent.
    // The category's live entries (sunlight-entries.js) are fetched the same
    // way, once, beside the module; either file registers the entries with the
    // other whichever lands first.
    var sunlightAsked = false, sunlightEntriesAsked = false;
    function sunScript(src) {
      try {
        var s = document.createElement('script');
        s.src = src;
        s.async = true;
        s.onload = function () { try { quietRepaint(true); } catch (e) {} };
        (document.head || document.body).appendChild(s);
      } catch (e) {}
    }
    function ensureSunlightEntries() {
      if (window.PDXSunlightEntries || sunlightEntriesAsked) return;
      sunlightEntriesAsked = true;
      sunScript('/sunlight-entries.js');
    }
    function ensureSunlight() {
      ensureSunlightEntries();
      if (window.PDXSunlight || sunlightAsked) return;
      sunlightAsked = true;
      sunScript('/sunlight-governance.js');
    }
    var SUN_KIND = { issue: 'Issue', bill: 'Bill', rate_case: 'Rate case', lobbying: 'Lobbying record' };
    function sunlightBlock(q) {
      var S = window.PDXSunlight;
      if (!S || typeof S.search !== 'function') { ensureSunlight(); return ''; }
      ensureSunlightEntries();
      var res = null;
      try { res = S.search(q); } catch (e) { res = null; }
      if (!res || !res.landing) return '';
      var row = 'display:flex;gap:0.6rem;align-items:flex-start;padding:0.55rem 0.65rem;border-radius:10px;' +
        'text-decoration:none;color:inherit;border:1px solid rgba(245,215,122,0.22);background:rgba(245,215,122,0.05);margin:0 0 0.35rem;';
      var h = '<div class="pdx-eye-cat pdx-eye-sunlight" data-eye-sunlight-thread="1">' +
        '<div class="pdx-eye-cat-h"><span class="pdx-eye-cat-dot" style="background:#f5d77a;"></span>' +
        esc(S.TAG.label) + ' · one thread' +
        '<span class="pdx-eye-cat-n">' + (res.items.length + 1) + '</span></div>' +
        '<a href="' + esc(res.landing.href) + '" data-eye-sunlight="landing" style="' + row + '">' +
          '<span aria-hidden="true" style="font-size:1.1rem;line-height:1.3;">' + esc(S.TAG.icon) + '</span>' +
          '<span><b style="color:#fff7d6;">' + esc(res.landing.title) + '</b>' +
          '<span style="display:block;font-size:0.82rem;color:#9fb4d4;">Category page · ' + esc(res.landing.desc) + '</span></span>' +
        '</a>';
      res.items.slice(0, 12).forEach(function (it) {
        var href = it.href || res.landing.href;
        h += '<a href="' + esc(href) + '" data-eye-sunlight="item" data-kind="' + esc(it.kind) + '" style="' + row + '">' +
          '<span aria-hidden="true" style="font-size:1rem;line-height:1.3;">' + esc(S.TAG.icon) + '</span>' +
          '<span><b>' + esc(it.title) + '</b>' +
          '<span style="display:block;font-size:0.82rem;color:#9fb4d4;">' + esc(SUN_KIND[it.kind] || 'Record') +
            (it.tagSource === 'auto' ? ' · auto-tagged' : '') + (it.desc ? ' · ' + esc(it.desc) : '') + '</span></span>' +
        '</a>';
      });
      return h + '</div>';
    }

    // ── Shared history with Compass ─────────────────────────────────────
    // One store (pdx-shared-history.js) holds page views, Eye searches and
    // Compass topics. The Eye records its searches and, on the empty focused
    // panel, shows recent history with a way to clear it.
    function ensureSharedHistory() {
      if (window.PDXSharedHistory || document.getElementById('pdx-shared-history-js')) return;
      var sc = document.createElement('script');
      sc.id = 'pdx-shared-history-js';
      sc.src = '/pdx-shared-history.js';
      sc.defer = true;
      sc.onload = function () {
        try { window.PDXSharedHistory.onChange(function () { if (!norm(input.value).trim() && eye.classList.contains('is-open')) render(''); }); } catch (e) {}
        try { if (!norm(input.value).trim() && eye.classList.contains('is-open')) render(''); } catch (e) {}
      };
      (document.head || document.documentElement).appendChild(sc);
    }
    function recordEyeSearch(q) {
      q = norm(q || '').trim();
      if (q.length < 2) return;
      try { if (window.PDXSharedHistory) window.PDXSharedHistory.record({ kind: 'search', label: q }); } catch (e) {}
    }
    function sharedHistoryBlock() {
      var H = window.PDXSharedHistory;
      if (!H) return '';
      var items = [];
      try { items = H.list(8); } catch (e) { items = []; }
      if (!items.length) return '';
      var kindLabel = { page: 'Visited', search: 'Searched', compass: 'Asked Compass' };
      var h = '<div class="pdx-eye-cat pdx-eye-history" data-eye-history="1">' +
        '<div class="pdx-eye-cat-h"><span class="pdx-eye-cat-dot" style="background:#7dd3fc;"></span>Recent history' +
        '<button type="button" class="pdx-eye-history-clear" data-eye-history-clear="1" style="margin-left:auto;appearance:none;border:1px solid rgba(148,163,184,0.35);background:transparent;color:#c9d8f2;border-radius:999px;padding:0.1rem 0.55rem;min-height:0;text-transform:none;letter-spacing:normal;font:600 0.72rem/1.4 Barlow,sans-serif;cursor:pointer;">Clear history</button></div>';
      items.forEach(function (e) {
        var inner = '<span style="flex:none;font-size:0.7rem;color:#9fb4d4;min-width:5.6rem;">' + esc(kindLabel[e.kind] || 'Recent') + '</span>' +
          '<span style="flex:1 1 auto;min-width:0;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + esc(e.kind === 'page' ? e.label.replace(/\s*[|\u00b7\u2022\u2013\u2014-]\s*PolitiDex.*$/i, '') : e.label) + '</span>';
        var style = 'display:flex;gap:0.55rem;align-items:center;padding:0.4rem 0.6rem;border-radius:9px;text-decoration:none;color:inherit;';
        if (e.kind === 'search') {
          h += '<button type="button" data-eye-history-search="' + esc(e.label) + '" style="' + style + 'width:100%;border:0;background:transparent;text-align:left;cursor:pointer;font:inherit;">' + inner + '</button>';
        } else if (e.href) {
          h += '<a href="' + esc(e.href) + '" style="' + style + '">' + inner + '</a>';
        } else {
          h += '<div style="' + style + '">' + inner + '</div>';
        }
      });
      return h + '</div>';
    }
    ensureSharedHistory();

    function render(q) {
      var data = getIndex();
      curCtx = personalContext();   // who this eye belongs to, refreshed each render
      flat = [];
      catPrinted = 0;
      var html = '';
      q = norm(q).trim();
      // Which lanes have not finished loading. Read ONCE per paint, so the notice,
      // the per-lane rows and the recheck timer cannot disagree about it.
      var warm = warmingLanes();
      // THE QUESTION THIS PAINT ANSWERS. Query plus lane plus whichever
      // in-panel disclosures the reader has opened: those are the only things a
      // reader changes on purpose, so they are the only things allowed to release
      // the pane's reserved height and its scroll position. Everything else —
      // a measures page, the depth index, the saved collection — is a REFRESH of
      // the same question and holds the geometry still. See commit() above.
      var pKey = laneMode + '|' + typeMode + '|' + q + '|' + expandKey() +
        '|' + (connOpen ? '1' : '0') + '|' + connSel;
      // Reset on a NEW QUERY only. Switching lane re-renders the same string, so
      // curQ matches and an expanded category survives the switch — the reader's
      // question did not change, only which lane of it they are reading.
      if (q !== curQ) { expand = { pol: false, polAlso: false, stance: false, bill: false, file: false, fam: false, spot: false, mand: false, judge: false, saved: false, team: false }; curQ = q; typeMode = 'all'; }
      typeShown = 'all';
      var isMandate = (laneMode === 'mandate');

      if (!q) {
        // Empty, focused state — a calm invitation, the visitor's saved
        // collection (retrievable any time the eye opens), then a few Hot Topics.
        var suggest = data.issues.filter(function (x) { return x.kind === 'spotlight'; }).slice(0, 4);
        // THE CONTROL IS PRINTED BEFORE A WORD IS TYPED, because a lane the reader
        // cannot see is a lane they cannot pick, and the Mandate lane is the one
        // most likely to be what they came for. No counts: nothing has been
        // searched yet, and a zero here would be a claim about a query that does
        // not exist.
        html += laneModeBar(null);
        // THE MANDATE LANE'S OWN OPENING SHELF. It does NOT fall through to the
        // shared invitation, and that is deliberate: every block below \u2014 the
        // ask-a-question chips, the personal map, My Saved, From My Team, Explore
        // Hot Topics \u2014 is built out of people, receipts and Spotlights, so
        // showing any of them here would put formal and public rows in the mandate
        // lane on the very first paint. Instead the lane opens with the reforms
        // themselves, or, where the bridge indexed none, with the locked sentence.
        if (isMandate) {
          html += '<div class="pdx-eye-empty">The People\u2019s Mandate, as filed. <b>A mandate is a proposed vehicle</b> \u2014 not a vote and not a quote.</div>';
          html += (data.mandates || []).length
            ? catBlock('mand', 'People\u2019s Mandate \u00b7 proposed vehicles', '#c4b5fd', data.mandates || [], mandateItem, '', [])
            : mandateEmptyHtml();
          html += hintBar();
          commit(html, pKey);
          wire();
          scheduleWarmRecheck(warm.length > 0);
          return flat.length;
        }
        // FIND THE RECORD, NOT "ALL POLITICIANS IN AMERICA". The eye is a search
        // over the archive: a name, a bill number, an issue. The old
        // sentence promised a roster, which is what set a reader up to read the
        // people group as the answer to every question they could type — and it
        // is the one group that is guaranteed to have rows for a query about a
        // subject, because a bio contains words. The roster is still here, still
        // complete, and reachable through All Politicians; it is not what this
        // box is for.
        html += '<div class="pdx-eye-empty"><b>Find the Record.</b> Search the archive — a name, a bill number, or an issue.</div>';
        html += sharedHistoryBlock();
        html += connectionsBlock();
        html += savedBlock();
        html += teamBlock();
        if (suggest.length) {
          html += '<div class="pdx-eye-cat"><div class="pdx-eye-cat-h"><span class="pdx-eye-cat-dot" style="background:#fb923c;"></span>Explore Hot Topics</div>';
          suggest.forEach(function (e) { var i = flat.length; flat.push(e); html += wrapRes(i, issueItem(e, '', [], i), e, '', []); });
          html += '</div>';
        }
        html += hintBar();
        commit(html, pKey);
        wire();
        scheduleWarmRecheck(warm.length > 0);
        return flat.length;
      }

      var terms = q.split(/\s+/).filter(Boolean);
      var LIM = 30; // rank deep enough to power "See more"; the cap of 6 is applied per category
      // Rank every matching person, then apply the formal/name order, then keep LIM.
      // Slicing first dropped a deep record such as Senator Mike Lee for "lee",
      // because more than 30 names that start with Lee tied ahead of him alphabetically.
      var pols = rank(data.people, q, terms, Infinity, curCtx);
      var sts  = rank(data.stances || [], q, terms, LIM, curCtx);
      var bls  = rank(finishedWordBills(data.bills || [], terms), q, terms, LIM, curCtx);
      // Three lists where there was one. Both modes are ranked on every paint,
      // because the toggle prints the OTHER lane's count and a number nobody
      // computed is a number that would be wrong.
      var fils = rank(data.files || [], q, terms, LIM, curCtx);
      var fams = rank(data.families || [], q, terms, LIM, curCtx);
      var spots = rank(data.issues || [], q, terms, LIM, curCtx);
      // Four lists now, and the mandate list is ranked on every paint for the same
      // reason the other lanes are: the control prints the other lanes' counts,
      // and a number nobody computed is a number that would be wrong.
      var mands = rank(data.mandates || [], q, terms, LIM, curCtx);
      // The judicial registry, ranked on every paint like every other lane —
      // and ranked with NO personal context passed. `curCtx` is the saved/team
      // nudge, and both of those are collections of POLITICIANS: a judge cannot
      // be on My Team, so there is no personal signal to boost by and nothing
      // to reorder. Passing it would be harmless and meaningless; not passing
      // it is the honest spelling.
      var jdgs = rank(data.judges || [], q, terms, LIM, null);
      var formal = (laneMode === 'formal');
      // FORMAL PUTS THE RECORD-HOLDERS FIRST, inside the roster's own relevance
      // order and below the person the query names. Keys, in this order and no
      // other: how strongly the query names the person, then whether a formal
      // record is on file, then an office the query actually named, then record
      // depth. Ties keep the relevance order
      // `rank()` already produced, so a person with nothing on file stays
      // exactly as findable by name as they were -- a name search never breaks
      // in this mode, it just stops putting the empty file first.
      //
      // Nothing here is a score, and nothing here reads party, Word-vs-Action
      // percentage, or money. `rank()` and `score()` are untouched: this is a
      // stable re-order of what relevance already chose.
      // THE ROSTER'S ANSWER IS SPLIT ON WHERE THE QUERY LANDED IN THE NAME —
      // the people it names, then the people it is only spelled inside. See the
      // wall over nameEdge(). Done BEFORE recordFirst() so the formal lane's
      // record-first ordering runs inside each group instead of across both,
      // which is what stopped a state representative called Wilcox from
      // answering "cox" ahead of Governor Spencer Cox.
      var polSplit = nameEdgeSplit(pols, q, terms);
      pols = polSplit.lead;
      var polsAlso = polSplit.also;
      if (formal) pols = recordFirst(pols, q, terms);
      // The public lane has no record keys, but the name still leads it: a saved
      // or teammate nudge, or a bio that repeats the query, may reorder people
      // the query names equally — it may not put them above the person named.
      else pols = namedFirst(pols, q);
      // The second group gets the SAME ordering function, unchanged: within a
      // group the lane's one promise still holds. It is a different group, not a
      // different rule.
      if (formal && polsAlso.length) polsAlso = recordFirst(polsAlso, q, terms);
      // The ranked people list stays capped at LIM after the record order, so
      // "See more" still has a bounded list and a deeper record is not cut
      // before that order runs.
      if (pols.length > LIM) pols = pols.slice(0, LIM);
      if (polsAlso.length > LIM) polsAlso = polsAlso.slice(0, LIM);
      // AND A CITATION LEADS THE WHOLE LANE. "H.B. 400" is the name of a
      // document, so the document answers — above the roster, not ninth behind
      // eight legislators whose bios happen to contain the digits. `citeLead` is
      // false for every other query in the app, so nothing about a name search,
      // an issue search or a cold measures lane changes shape.
      var citeLead = false;
      if (formal) {
        var cl = citeFirst(bls, data.bills || [], q);
        bls = cl.list; citeLead = cl.lead;
      }
      if (formal && !citeLead) {
        var nl = nameFirst(bls, data.bills || [], q);
        bls = nl.list; citeLead = nl.lead;
      }
      // ── AND NOW THE ORDER STOPS MOVING ──────────────────────────────────
      // Everything above is relevance, and relevance is recomputed every paint
      // over sources that are still landing. Everything below is what the reader
      // sees, so from here down the order is the order this question already
      // painted. holdOrder() is the last thing to touch a list and the first
      // thing a late arrival has to get past: a row that has been on screen keeps
      // its slot, a row that only just became findable is appended behind it.
      //
      // The LENGTHS are untouched, so every lane count below is still the honest
      // number of hits, and citeLead is decided from the query string above
      // rather than from a position — the promotion still happens, it just cannot
      // be re-decided under the reader once the group has painted.
      pols = holdOrder('pol', pols, pKey);
      polsAlso = holdOrder('polAlso', polsAlso, pKey);
      sts = holdOrder('stance', sts, pKey);
      bls = holdOrder('bill', bls, pKey);
      fils = holdOrder('file', fils, pKey);
      fams = holdOrder('fam', fams, pKey);
      spots = holdOrder('spot', spots, pKey);
      mands = holdOrder('mand', mands, pKey);
      jdgs = holdOrder('judge', jdgs, pKey);
      // ── AND THE LANE OPENS ON THE RECORD UNLESS A NAME WAS TYPED ────────
      // queryShape() (above) says which of three things the reader asked for.
      // Only a name-shaped question puts the roster first; a topic, an office, a
      // state or a county is a question about the RECORD, and the files, the
      // families and the measures answer it before a list of people does.
      var shape = queryShape(q, terms, data);
      // The issue answer is computed first: a question phrased in words nobody is
      // named after ("who actually backs housing?") can answer even when the
      // name/stance/bill ranking finds nothing at all.
      // The issue key leads where the query names one, and the consistency ranking
      // stands down on that path rather than being relabelled. See the wall above.
      var keyHtml = issueKeyBlock(q);
      // `keyIsBundle` no longer gates anything in the assembly — it decides the
      // key block's OWN lens and door copy, and the ranking it used to keep alive
      // on a bundle query is gone from this lane entirely (see below), so there
      // is nothing left for a "was a key found" flag to stand down for.
      // AN /i/ FILE ROW DOES NOT APPEAR IN PUBLIC MODE, and the lead block is one
      // — the whole block is the issue's file, in the file's own words, with the
      // file's own door. Withheld rather than reworded.
      if (!formal) keyHtml = '';
      // ── THE CONSISTENCY RANKING IS NOT A FORMAL ANSWER ───────────────────
      // WHAT WAS WRONG. Formal led with the Issue Answer — "Climate, Energy &
      // Land · Ranked by consistency · who backs up their words first", party
      // letters down the rows and "See all 882 people ranked" under them — on a
      // query that asked what the record did. That block is the WORD-VS-ACTION
      // lane: a person with no stated position on an issue cannot be inconsistent
      // about it, so ordering an issue by consistency sorts the formal record by
      // whether we happen to hold a quote. It was withheld on a narrow key already
      // and KEPT on a bundle, which is how a family query ended up answered by a
      // ranking of people.
      //
      // It is withheld in this lane outright now. Not relabelled, not reordered,
      // not conditioned on what the query resolved to: the formal lane's order is
      // issue files → the families they sit in → people with a formal row →
      // measures, and a reading of who backs up their words is not one of those
      // four. The ranking still exists and is still one tap away — through the key
      // block's own door, and through the Public lane, where the heading names its
      // ordering honestly and the reader chose that lane.
      //
      // AND NEITHER BLOCK APPEARS IN THE MANDATE LANE AT ALL. The key block is an
      // issue file row; the ranked answer is a word-vs-action reading of the
      // roster. Both are answers about a record, and this lane's document has none.
      var ansHtml = (isMandate || formal) ? '' : answerBlock(q);
      // The Sunlight Governance thread (see sunlightBlock). Not in the mandate
      // lane, whose only document is a proposed reform.
      var sunHtml = isMandate ? '' : sunlightBlock(q);
      // What each lane holds for THIS query. The toggle prints both, so a reader
      // in the wrong lane is told where their answer is instead of being told
      // there isn't one. People are counted in both because a name is a name in
      // either lane; the number is a reachability figure, not a share of anything.
      // NO MANDATE HEADCOUNT IN A FORMAL DENOMINATOR: the mandate hits are their
      // own slot and are added to neither of the other two, so nothing the formal
      // lane counts \u2014 here, or in formalPatternIndex, Direction Match and Word
      // vs Action \u2014 grows by one because a reform was filed.
      // AND NO JUDGE ENTERS ANY OF THE THREE. A retention seat is not a
      // legislative record, not a quote and not a proposed vehicle, so adding
      // one to `formal` would publish a legislator's row count that does not
      // exist, and a reader who found Jill M. Pohlman would read "Formal record
      // 1" as a claim that we hold roll calls for her. The lane keeps its own
      // slot, is added to none of the others, and the three counters above stay
      // at zero unless those lanes really do hold something for this query —
      // which is the difference between "no legislative record here" and "the
      // eye finds nothing", the two sentences this whole pass is about.
      var laneCounts = {
        formal: fils.length + fams.length + pols.length + polsAlso.length + bls.length,
        'public': spots.length + sts.length + pols.length + polsAlso.length,
        mandate: mands.length,
        judge: jdgs.length
      };
      // "Nothing else" is now a claim about the VISIBLE lane. It has to be, or the
      // panel would deny a query in public mode because the answer is formal.
      // In the mandate lane the ONLY thing that can answer is a reform, so a
      // person hit does not count as "something": a name that ranks no reform
      // still prints the lane's own empty sentence.
      // A JUDGE HIT IS SOMETHING. The lane prints in both non-mandate modes, so
      // a ranked judge is a visible answer and the panel may not deny the query
      // over the top of it. It is NOT something in the mandate lane, where the
      // only document that can answer is a reform — same rule already applied
      // to a person hit there, and for the same reason.
      var nothingElse = isMandate
        ? !mands.length
        : (!keyHtml && !ansHtml && !sunHtml && !pols.length && !polsAlso.length && !jdgs.length &&
            (formal ? (!fils.length && !fams.length && !bls.length)
                    : (!spots.length && !sts.length)));

      // THE ONE PLACE "FINDS NOTHING" IS ALLOWED. Nothing ranked, and no lane is still loading: every lane is ready and
      // every lane came back empty, so the record genuinely does not hold this.
      // While ANY lane is warming the same zero is reported as what it actually is.
      if (nothingElse) {
        // The toggle survives an empty lane, and it is the whole reason this is not
        // a dead end: a bill number typed in public mode lands here with "Formal
        // record 1" printed an inch above the denial.
        // The mandate lane's empty state is its own locked sentence — not the
        // panel's generic denial, and not a warming notice: the mandate list is
        // inline and never fetched, so it is never "still loading". Empty here
        // means the record genuinely holds no reform for this search.
        // AND THE NOTICE NAMES THE CATEGORY, NOT JUST THE WAIT. A reader who
        // typed a measure number wants to know that the MEASURES are still
        // loading; a reader who typed an issue wants to know that about the
        // register. The panel sentence lists the lanes in prose, and under it
        // each warming category this lane prints gets the same titled row it
        // gets when something else ranked — so the group the answer will appear
        // in is already on screen, holding a loading line instead of a zero.
        commit(laneModeBar(laneCounts, warm) + (isMandate
          ? mandateEmptyHtml()
          : (warm.length
            ? warmPanel(warm) + warmStrip(warm, {})
            : '<div class="pdx-eye-empty">The eye finds nothing for “<b>' + esc(q) + '</b>”.<br>Try a name, an office, a state, an issue, or a bill number.</div>')), pKey);
        wire();
        scheduleWarmRecheck(warm.length > 0);
        return 0;
      }

      html += laneModeBar(laneCounts, warm);
      var typeCounts = typeCountsOf(fils, fams, pols, polsAlso, bls);
      var typeEff = formal ? effectiveType(typeCounts) : 'all';
      typeShown = typeEff;
      if (formal) html += typeTabBar(typeCounts, typeEff);
      // The blocks no chip owns are All-only; the issue key block is an issue row.
      if (typeEff !== 'all') { sunHtml = ''; }
      html += sunHtml;
      if (typeEff !== 'all' && typeEff !== 'issue') keyHtml = '';
      html += keyHtml;
      html += ansHtml;
      // ── THE GROUPS, IN THE ORDER THE LANE ASKS FOR ──────────────────────
      // Every group is LABELLED for what it is, which is the other half of the
      // fix: "Issues & Hot Topics" was one heading over four kinds of record, so
      // no label in it could be true. Formal reads files, then the families they
      // sit in, then the roster, then the measures. Public reads the
      // investigations, then what people said, then the people.
      // Mandate reads one group and only one, labelled for the document it holds.
      // No people group in it: a person is a formal or a public row, and a reform
      // is neither, so pairing them under one control state would put back the
      // exact confusion this lane exists to end.
      if (isMandate) {
        html += catBlock('mand', 'People\u2019s Mandate \u00b7 proposed vehicles', '#c4b5fd', mands, mandateItem, q, terms);
      } else if (formal) {
        // The measures group moves ahead of the files, the families and the
        // roster for a citation query and for nothing else — the reader named
        // one document, and the row they named is the row `flat[0]` opens on
        // Enter. Same group, same label, same cap, same renderer; only its
        // position in the lane depends on the query having been a citation.
        // ── THE GROUPS ARE BUILT IN THE ORDER THEY ARE PRINTED ────────────
        // catBlock() assigns each row its `flat` index as a side effect, and the
        // keyboard model reads `flat[active]` where `active` is a DOM position.
        // So a block that is BUILT in one order and APPENDED in another hands
        // Enter a different row than the one the highlight is on. The lane's
        // order is therefore decided first, as a list, and the blocks are built
        // by walking it — one loop, no block built out of turn.
        //
        // A NAME-SHAPED QUESTION IS ANSWERED BY A PERSON, and by that person
        // first: "chew", "lee", "mike lee" are the one case where the roster is
        // the record the reader asked for. A citation is answered by the
        // document. Everything else — a topic, an office, a state, a county, a
        // question — reads files, families and measures before it reads a list of
        // people, so a Utah reader typing a place or a subject does not open on a
        // wall of Texas and Connecticut names whose bios carry the words.
        // THE SECOND ROSTER GROUP RIDES DIRECTLY BEHIND THE FIRST, in every
        // order this lane can print — it is the same question's answer, continued,
        // so it may never be separated from the group it continues by a measure
        // or an issue file. Same colour, same renderer, same cap; the heading and
        // the note are the whole of the difference, because the heading is the
        // disclaimer: these people are not who you named, the query is just
        // spelled inside their name. It is dropped entirely when there is nothing
        // in it (catBlock returns '' for an empty list).
        var SEQ = { bill: ['bill', 'Legislation &amp; Bills', '#9ff0bd', bls, billItem],
                    file: ['file', 'Issue files · the formal record', '#7dd3fc', fils, issueFileItem],
                    fam:  ['fam', 'Issue families · browse from here', '#fb923c', fams, familyItem],
                    pol:  ['pol', 'Politicians · formal record first', '#f5c842', pols, polItem],
                    polAlso: ['polAlso', 'Also in the name', '#f5c842', polsAlso, polItem, ALSO_NOTE] };
        var order = citeLead ? ['bill', 'file', 'fam', 'pol', 'polAlso']
                  : shape === 'name' ? ['pol', 'polAlso', 'file', 'fam', 'bill']
                  : ['file', 'fam', 'bill', 'pol', 'polAlso'];
        order.forEach(function (k) {
          if (typeEff !== 'all' && CAT_TYPE[k] !== typeEff) return;
          var b = SEQ[k];
          html += catBlock(b[0], b[1], b[2], b[3], b[4], q, terms, b[5]);
        });
        if (typeEff === 'all') html += judgeBlock(jdgs, q, terms);
      } else {
        var SEQP = { spot: ['spot', 'Issue Spotlights · sourced investigations', '#fb923c', spots, issueItem],
                     stance: ['stance', 'Positions, Quotes &amp; Receipts', '#5eead4', sts, stanceItem],
                     pol: ['pol', 'Politicians', '#f5c842', pols, polItem],
                     polAlso: ['polAlso', 'Also in the name', '#f5c842', polsAlso, polItem, ALSO_NOTE] };
        (shape === 'name' ? ['pol', 'polAlso', 'spot', 'stance'] : ['spot', 'stance', 'pol', 'polAlso']).forEach(function (k) {
          var b = SEQP[k];
          html += catBlock(b[0], b[1], b[2], b[3], b[4], q, terms, b[5]);
        });
        html += judgeBlock(jdgs, q, terms);
      }
      // A lane that is still loading AND has nothing to show says so, in the lane's
      // own slot. Without this a half-warm index reads as a complete answer: the one
      // person who matched "6644" would look like the whole of the record's reply.
      // Counted across BOTH modes: the question here is whether the source has
      // arrived, and hiding a Spotlight is not the same as not having loaded one.
      // The warming strip is a formal/public instrument: it reports on the roster,
      // the measures and the issue library, all of which arrive asynchronously.
      // The mandate list is inline and complete on the first paint, so this lane
      // has nothing to be waiting for and prints no notice about it.
      if (!isMandate) {
        html += warmStrip(warm, {
          pol: pols.length, polAlso: polsAlso.length, stance: sts.length, bill: bls.length,
          file: fils.length, fam: fams.length, spot: spots.length
        });
      }
      html += hintBar();
      commit(html, pKey);
      wire();
      scheduleWarmRecheck(warm.length > 0);
      return flat.length;
    }
    // ── WARMING, IN WORDS ─────────────────────────────────
    // Two shapes, because a cold index shows up two different ways. When NOTHING
    // ranked at all the whole panel is the notice, and it names which lanes are
    // still coming so the reader knows what the wait buys them. When something
    // DID rank — a person matched while the measures list was still paging — the
    // notice is a row inside the lane that has not answered yet, in the same
    // position and the same house style as the results it will be replaced by, so
    // the reader can see that a lane exists and is still working rather than
    // concluding it holds nothing.
    function laneList(lanes) {
      var w = lanes.map(function (l) { return LANE_NOUNS[l] || l; });
      if (w.length <= 1) return w[0] || '';
      return w.slice(0, -1).join(', ') + ' and ' + w[w.length - 1];
    }
    function warmPanel(lanes) {
      return '<div class="pdx-eye-empty pdx-eye-warm" role="status" aria-live="polite">' +
        '<span class="pdx-eye-warm-dot" aria-hidden="true"></span>' +
        '<b>Searching the record…</b>' +
        '<span class="pdx-eye-warm-sub">' + esc(laneList(lanes)) + ' ' +
          (lanes.length === 1 ? 'is' : 'are') + ' still loading. Results appear as they arrive.</span>' +
      '</div>';
    }
    function warmRow(lane) {
      return '<div class="pdx-eye-cat" data-cat="warm" data-warm-lane="' + esc(lane) + '">' +
        '<div class="pdx-eye-cat-h"><span class="pdx-eye-cat-dot" style="background:' + (LANE_DOTS[lane] || '#8aa0c0') + ';"></span>' +
          esc(LANE_TITLES[lane] || lane) + '</div>' +
        '<div class="pdx-eye-warmrow" role="status" aria-live="polite">' +
          '<span class="pdx-eye-warm-dot" aria-hidden="true"></span>Searching the record…' +
        '</div>' +
      '</div>';
    }
    // Which result categories the VISIBLE lane can print. A warming row for a
    // category this lane does not render would report a wait the reader is not
    // on: a cold measures index is no part of what the Public lane answers with.
    var MODE_CATS = {
      formal: ['file', 'fam', 'pol', 'bill'],
      'public': ['spot', 'stance', 'pol'],
      mandate: []
    };
    function laneShown(lane) {
      // A type chip narrows the lane to one kind, so only that kind's sources wait.
      if (typeShown !== 'all' && TYPE_LANES[typeShown].indexOf(lane) === -1) return false;
      var cats = MODE_CATS[laneMode] || [];
      for (var i = 0; i < cats.length; i++) { if (CAT_LANE[cats[i]] === lane) return true; }
      return false;
    }
    // The warming rows for the lanes that are BOTH still loading and currently
    // empty. A lane that already produced hits does not get a row: the hits are a
    // better report on that lane than a spinner is. A lane this mode does not
    // print does not get one either.
    function warmStrip(lanes, hits) {
      return lanes.filter(laneShown).filter(function (l) {
        var n = 0;
        for (var cat in CAT_LANE) { if (CAT_LANE[cat] === l) n += (hits[cat] || 0); }
        return n === 0;
      }).map(warmRow).join('');
    }
    // A warming panel has to resolve without being touched. The eye re-renders when
    // a source announces itself, but nothing announces the DEADLINE, and nothing
    // announces a bundle that will never arrive. So a painted warming state checks
    // back on itself, and stops the moment no lane is warming — which laneReady()'s
    // ceiling guarantees will happen, so this poll is bounded by the deadline rather
    // than by the network.
    var warmTimer = 0;
    function scheduleWarmRecheck(isWarm) {
      if (warmTimer) { try { clearTimeout(warmTimer); } catch (e) {} warmTimer = 0; }
      if (!isWarm) return;
      try {
        warmTimer = setTimeout(function () {
          warmTimer = 0;
          quietRepaint(false);
        }, 420);
      } catch (e) {}
    }
    function hintBar() {
      return '<div class="pdx-eye-hint"><span class="pdx-eye-kbd">↑</span><span class="pdx-eye-kbd">↓</span> move &nbsp;·&nbsp; <span class="pdx-eye-kbd">→</span> actions &nbsp;·&nbsp; <span class="pdx-eye-kbd">↵</span> open &nbsp;·&nbsp; <span class="pdx-eye-kbd">esc</span> close</div>';
    }

    // ── activation / navigation ───────────────────────────────────────
    // Navigate from a related-connection chip (which carries its target in data
    // attributes). Result rows go through activateEntry(flat[i]) instead.
    function activate(el) {
      if (!el) return;
      var kind = el.getAttribute('data-kind');
      if (kind === 'pol') navigate('pol', { id: el.getAttribute('data-id') });
      else if (kind === 'judge') navigate('judge', { id: el.getAttribute('data-id') });
      else if (kind === 'spotlight') navigate('spotlight', { slug: el.getAttribute('data-slug') });
      else if (kind === 'issue') navigate('issue', { key: el.getAttribute('data-key') });
      else if (kind === 'family') navigate('family', { key: el.getAttribute('data-key') });
      else if (kind === 'issuefile') navigate('issuefile', { key: el.getAttribute('data-key') });
    }
    function entryAt(el) {
      var res = el && el.closest ? el.closest('.pdx-eye-res') : null;
      if (!res) return null;
      var i = parseInt(res.getAttribute('data-i'), 10);
      return isNaN(i) ? null : flat[i];
    }
    function wire() {
      panel.querySelectorAll('[data-eye-history-clear]').forEach(function (btn) {
        btn.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          try { if (window.PDXSharedHistory) window.PDXSharedHistory.clear(); } catch (e) {}
          render(input.value);
        });
      });
      panel.querySelectorAll('[data-eye-history-search]').forEach(function (btn) {
        btn.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        btn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var q = btn.getAttribute('data-eye-history-search') || '';
          input.value = q;
          eye.classList.add('has-text');
          try { growField(); } catch (e) {}
          render(q);
        });
      });
      // Each result lives in a .pdx-eye-res wrapper: the row opens it, the action
      // strip (revealed on focus/hover) runs a command without leaving the eye.
      panel.querySelectorAll('.pdx-eye-res').forEach(function (res) {
        var i = parseInt(res.getAttribute('data-i'), 10);
        res.addEventListener('mouseenter', function () { setActive(i); });
        var item = res.querySelector('.pdx-eye-item');
        if (item) {
          // Keep input focus — but only for the primary button, so a middle click
          // is left intact for the browser to open in a new tab.
          item.addEventListener('mousedown', function (ev) {
            if (typeof ev.button !== 'number' || ev.button === 0) ev.preventDefault();
          });
          item.addEventListener('click', function (ev) {
            // A person row is now an <a href="/p/<pid>">. A ⌘/Ctrl/Shift-click or a
            // middle click is the reader asking the browser for a new tab: the eye
            // stays open, nothing is activated, and the href does the work. A plain
            // click is the eye's, and preventing the default here is what tells
            // person-link.js's delegated listener that this one is already handled.
            var PL = window.PDXPersonLink;
            if (PL && typeof PL.isBrowserNav === 'function' && PL.isBrowserNav(ev)) return;
            if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
            recordEyeSearch(input.value);
            activateEntry(flat[i]);
          });
        }
        res.querySelectorAll('.pdx-eye-act').forEach(function (btn) {
          btn.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
          btn.addEventListener('click', function (ev) { ev.stopPropagation(); runAction(flat[i], btn.getAttribute('data-act')); });
        });
      });
      // The issue answer — a row jumps straight to its receipt; the footer opens
      // the full ranking or copies the shareable deep link.
      panel.querySelectorAll('.pdx-eye-ans-row').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        el.addEventListener('click', function (ev) {
          ev.stopPropagation();
          openAnswerRow(parseInt(el.getAttribute('data-ans-row'), 10) || 0);
        });
      });
      // The issue-key door: into Door 1's issue mode on that key, through the
      // desk's own entry point so the pick is recorded and the record warmed
      // exactly as it is when the chip is tapped on the desk itself.
      panel.querySelectorAll('[data-eye-key-go]').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        el.addEventListener('click', function (ev) {
          ev.stopPropagation();
          // The control is an anchor on /i/<key> now, so the default action is a
          // full navigation to that address. It is a correct destination and a
          // deliberately unused one: the desk is already on this page and
          // pdxDoor1Issue opens the same ledger without a reload. So the tap is
          // consumed here and the href is left for copy, new-tab and middle-click
          // — the three things a button could not offer. A modified click is NOT
          // intercepted, because a reader holding ⌘ or ctrl has asked for the tab.
          if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button) return;
          ev.preventDefault();
          var key = el.getAttribute('data-eye-key-go') || '';
          close();
          try { if (typeof window.pdxDoor1Issue === 'function') window.pdxDoor1Issue(key); } catch (e) {}
        });
      });
      // The Sunlight Governance thread's rows are plain anchors. Holding focus on
      // mousedown keeps the panel open long enough for the click to navigate.
      panel.querySelectorAll('[data-eye-sunlight]').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        el.addEventListener('click', function (ev) { ev.stopPropagation(); });
      });
      panel.querySelectorAll('[data-ans-act]').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        el.addEventListener('click', function (ev) { ev.stopPropagation(); runAnswerAction(el.getAttribute('data-ans-act')); });
      });
      // Related connection chips — navigate to the linked person / issue / spotlight.
      panel.querySelectorAll('.pdx-eye-rel-chip').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        el.addEventListener('click', function (ev) { ev.stopPropagation(); activate(el); });
      });
      // ── THE LANE TOGGLE ──────────────────────────────────────────────
      // The query string is NOT touched: input.value is re-rendered as it stands,
      // so curQ matches, `expand` survives, and the box still says what the reader
      // typed. Only laneMode moved.
      panel.querySelectorAll('[data-eye-lane]').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        el.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var m = el.getAttribute('data-eye-lane') || '';
          if (!isLaneMode(m) || m === laneMode) return;
          laneMode = m;
          render(input.value);
          setActive(-1);
          try { input.focus(); } catch (e) {}
        });
      });
      // ── THE TYPE CHIPS (formal lane) ─────────────────────────────────
      // Same contract as the lane toggle: the query is untouched, only the view
      // over the rows already ranked moves.
      panel.querySelectorAll('[data-eye-type]').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        el.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var m = el.getAttribute('data-eye-type') || '';
          if (!isTypeMode(m) || m === typeMode) return;
          typeMode = m;
          render(input.value);
          setActive(-1);
          try { input.focus(); } catch (e) {}
        });
      });
      // "See more" — expand that category in place, keeping the query and focus.
      panel.querySelectorAll('.pdx-eye-more').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        el.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var cat = el.getAttribute('data-more');
          if (cat) expand[cat] = true;
          render(input.value);
          setActive(-1);
        });
      });
      // Personal map ("Your Connections") — collapse toggle + its cross-links.
      panel.querySelectorAll('[data-conn-toggle]').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        el.addEventListener('click', function (ev) { ev.stopPropagation(); connOpen = !connOpen; render(input.value); setActive(-1); });
      });
      // A cluster theme (or an "overlaps with" chip) → expand it in place. A
      // single open cluster keeps the map calm; re-opening the same one closes it.
      panel.querySelectorAll('[data-conn-cluster]').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        el.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var id = el.getAttribute('data-conn-cluster') || '';
          connSel = (connSel === id) ? '' : id;
          render(input.value); setActive(-1);
        });
      });
      // A saved receipt inside an expanded cluster → open it.
      panel.querySelectorAll('[data-conn-rcpt]').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        el.addEventListener('click', function (ev) {
          ev.stopPropagation();
          connOpenReceipt(connReceiptById(el.getAttribute('data-conn-rcpt') || ''));
        });
      });
      // Quick actions inside an expanded cluster — deep-links out of the map (or,
      // for "Explore related", a jump to the strongest overlapping cluster).
      panel.querySelectorAll('[data-conn-act]').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        el.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var act = el.getAttribute('data-conn-act');
          if (act === 'related') { connSel = el.getAttribute('data-target') || ''; render(input.value); setActive(-1); return; }
          if (act === 'evidence') {
            var tag = el.getAttribute('data-tag') || '';
            close();
            if (typeof window._pdxOpenMyEvidenceByTag === 'function') window._pdxOpenMyEvidenceByTag(tag);
            return;
          }
          if (act === 'locker') { close(); navigate('issue', { key: el.getAttribute('data-issue') || '' }); return; }
          if (act === 'teammates') {
            var ik = el.getAttribute('data-issue') || '';
            close();
            if (ik && typeof window._pdxOpenEvidenceLocker === 'function') window._pdxOpenEvidenceLocker({ issue: ik });
          }
        });
      });
      // A teammate / sibling chip → open that person, scoped to the theme when known.
      panel.querySelectorAll('.pdx-eye-conn-chip[data-conn-pol]').forEach(function (el) {
        el.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
        el.addEventListener('click', function (ev) {
          ev.stopPropagation();
          var pid = el.getAttribute('data-conn-pol'), ik = el.getAttribute('data-conn-issue') || '';
          close();
          if (ik && typeof window._pdxOpenEvidenceLocker === 'function') window._pdxOpenEvidenceLocker({ pol: pid, issue: ik });
          else navigate('pol', { id: pid });
        });
      });
    }

    // ── active-row + action (keyboard) handling ───────────────────────
    function resEls() { return panel.querySelectorAll('.pdx-eye-res'); }
    function activeRes() { var els = resEls(); return (active >= 0 && els[active]) ? els[active] : null; }
    function actBtns(res) { return res ? res.querySelectorAll('.pdx-eye-act') : []; }
    function clearActFocus(res) { actBtns(res).forEach(function (b) { b.classList.remove('is-focus'); }); }
    // Move the roving highlight across the active row's action strip. j = -1 hands
    // focus back to the row itself.
    function setActFocus(j) {
      var res = activeRes(); if (!res) { actIdx = -1; return; }
      var btns = actBtns(res);
      if (!btns.length) { actIdx = -1; return; }
      if (j < 0) { actIdx = -1; clearActFocus(res); return; }
      if (j >= btns.length) j = btns.length - 1;
      actIdx = j;
      btns.forEach(function (b, n) { b.classList.toggle('is-focus', n === j); });
      btns[j].scrollIntoView({ block: 'nearest' });
    }
    // A ROW THAT IS ALREADY ON SCREEN IS NOT SCROLLED TO. This called
    // scrollIntoView on the active row unconditionally, on every paint — including
    // the repaints a reader did not cause. That is the move that scrolls somebody
    // off the hit they were reaching for: the measures list settles, the panel
    // repaints, the highlight is still on row 1, and the pane jumps back to it
    // from wherever the reader had scrolled to. The scroll is now only performed
    // when the row genuinely is not visible inside the pane, which is the only
    // case it was ever for (arrow-keying past the fold).
    function inPane(el) {
      try {
        var a = el.getBoundingClientRect(), b = panel.getBoundingClientRect();
        if (!a || !b || (!a.height && !b.height)) return true;
        return a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
      } catch (e) { return true; }
    }
    var keyNav = false;   // true only while a keydown handler is running
    function setActive(i) {
      var els = resEls();
      if (!els.length) { active = -1; actIdx = -1; return; }
      if (i < 0) i = els.length - 1;
      if (i >= els.length) i = 0;
      active = i; actIdx = -1;
      els.forEach(function (el, n) {
        var on = n === i;
        el.classList.toggle('is-active', on);
        if (on) {
          input.setAttribute('aria-activedescendant', '');
          // On a touch screen this check is only made for a key press (a
          // hardware keyboard's arrows). Measuring a row straight after a paint
          // forces a synchronous layout on every keystroke, and on a phone the
          // highlighted row is always row 0 of a pane that has just been
          // scrolled to the top.
          if ((!isTouch() || keyNav) && !inPane(el)) { try { el.scrollIntoView({ block: 'nearest' }); } catch (e) {} }
        } else { clearActFocus(el); }
      });
    }
    // Re-render (e.g. after a save toggles a label / the My Saved count) while
    // holding the visitor's place — same active row, same focused action.
    function rerenderKeepFocus() {
      var a = active, ai = actIdx;
      render(input.value);
      if (a >= 0) { setActive(Math.min(a, resEls().length - 1)); if (ai >= 0) setActFocus(ai); }
    }

    // ── open / close ──────────────────────────────────────────────────
    function open() { eye.classList.add('is-open'); input.setAttribute('aria-expanded', 'true'); }
    function close() {
      eye.classList.remove('is-open'); input.setAttribute('aria-expanded', 'false'); active = -1; actIdx = -1;
      if (fitApplied) { fitApplied = false; try { panel.style.maxHeight = ''; } catch (e) {} }
    }

    // ── on a phone the pane ends where the visible screen ends ────────
    // The stylesheet caps the pane at min(70vh, 32rem). On a phone, `vh` is the
    // viewport with the toolbar hidden and the on-screen keyboard ignored, so
    // with the keyboard up the bottom of the pane sat behind the keyboard. The
    // reader could still scroll, but the last rows could never be brought into
    // view, which reads as the list being stuck. On a touch screen, while the
    // pane is open, its cap is also bounded by the visual viewport (the glass
    // the reader can actually see). The pane is measured once per open and once
    // per keyboard or toolbar resize, coalesced into one frame and never per
    // keystroke. Desktop keeps the stylesheet's cap alone.
    var fitApplied = false, fitRaf = 0;
    function fitPanel() {
      if (!isTouch() || fitRaf) return;
      fitRaf = raf(function () {
        fitRaf = 0;
        try {
          if (!eye.classList.contains('is-open')) return;
          var vv = window.visualViewport;
          var vh = (vv && vv.height) ? (vv.height + (vv.offsetTop || 0)) : (window.innerHeight || 0);
          if (!vh) return;
          var top = panel.getBoundingClientRect().top;
          var css = Math.min((window.innerHeight || vh) * 0.7, 512);
          var avail = Math.max(160, Math.floor(vh - top - 8));
          panel.style.maxHeight = Math.min(css, avail) + 'px';
          fitApplied = true;
        } catch (e) {}
      }) || 1;
    }
    // ── and the search row stays inside the visible screen ─────────────
    // The search row is the second row of the fixed top nav. A fixed element is
    // pinned to the LAYOUT viewport; when a phone opens its keyboard and then
    // pans the VISUAL viewport (iOS does this to keep the caret in view), the
    // layout viewport's top can sit above what the reader sees, and the field
    // and its results go with it. While the eye is focused on a touch screen,
    // the nav is offset by the visual viewport's own top, so the field stays at
    // the top of the visible area and the panel hangs directly under it. The
    // offset is cleared as soon as the eye loses focus or the pan ends.
    var pinNav = null, pinApplied = false;
    function mobileSearchPin() {
      if (!isTouch()) return;
      try {
        var vv = window.visualViewport;
        if (!vv) return;
        if (!pinNav) pinNav = document.getElementById('pdx-topnav');
        if (!pinNav) return;
        var focused = document.activeElement === input || eye.classList.contains('is-focus');
        var off = Math.round(vv.offsetTop || 0);
        if (focused && off > 0) { pinNav.style.top = off + 'px'; pinApplied = true; }
        else if (pinApplied) { pinNav.style.top = ''; pinApplied = false; }
      } catch (e) {}
    }
    if (isTouch()) {
      try {
        var vvp = window.visualViewport;
        // `scroll` here is the visual viewport panning (iOS moving the page
        // to keep the field above the keyboard), not a page scroll, so it
        // does not fire on every frame of a normal swipe.
        if (vvp && typeof vvp.addEventListener === 'function') {
          vvp.addEventListener('resize', fitPanel, { passive: true });
          vvp.addEventListener('scroll', fitPanel, { passive: true });
          vvp.addEventListener('resize', mobileSearchPin, { passive: true });
          vvp.addEventListener('scroll', mobileSearchPin, { passive: true });
        }
        else window.addEventListener('resize', fitPanel, { passive: true });
      } catch (e) {}
    }

    // ── the field grows for a paste ────────────────────────────────────
    // The field is a one-line-tall <textarea> so a pasted claim is visible
    // instead of scrolled off to the right. It has always ACCEPTED long text;
    // it just used to hide it, which read as "the box ate my paste".
    //
    // At rest the height is exactly one line, so the resting shape of the eye is
    // unchanged. It grows to at most GROW_MAX_LINES and then scrolls — a cap
    // rather than unbounded growth, because this is a search field that tolerates
    // a paste, not a composer.
    var GROW_MAX_LINES = 4;
    // ON A PHONE, A SHORT ONE-LINE QUERY IS NOT MEASURED. Measuring means writing
    // `height: auto`, reading scrollHeight and reading computed style. That is a
    // forced synchronous layout of the whole document, and it ran on every
    // keystroke, ahead of the browser drawing the letter. Typing "lee" or
    // "chew" can never wrap, so on a touch screen a field that has not grown
    // and holds no newline skips the measurement and keeps the one-line height
    // it already has. The line height is read once and reused. A paste, a
    // newline or a long query still takes the full measured path, so the field
    // grows exactly as before. Desktop always measures, as it did before.
    var GROW_SHORT_CHARS = 16;
    var growLine = 0, grown = false;
    function growField() {
      try {
        if (!input || input.tagName !== 'TEXTAREA') return;
        var touchFast = isTouch();
        if (touchFast && !grown) {
          var v = String(input.value || '');
          if (v.length <= GROW_SHORT_CHARS && v.indexOf('\n') < 0) return;
        }
        input.style.height = 'auto';
        var line = (touchFast && growLine) ? growLine
          : (parseFloat(window.getComputedStyle(input).lineHeight) || 22);
        if (touchFast) growLine = line;
        var want = Math.max(line, input.scrollHeight);
        var cap = line * GROW_MAX_LINES;
        input.style.height = Math.min(want, cap) + 'px';
        // Only past the cap does a scrollbar appear; below it the textarea is
        // exactly as tall as its text and nothing can scroll.
        input.classList.toggle('is-multiline', want > cap + 1);
        grown = want > line + 1;
      } catch (e) {}
    }

    // Enter must never insert a newline in a textarea that is really a search
    // field. It falls through to the row/action behaviour Enter has always had.
    // Claim checking no longer lives in this search box; it is handled by the
    // Door 1 "Check a claim" desk and by Compass.

    // ── events ────────────────────────────────────────────────────────
    var t = null;
    // THE KEYSTROKE DEBOUNCE STRETCHES ON A SLOW PHONE, AND ONLY THERE. A paint
    // that costs longer than the 60ms window means a fast typist's next letter
    // waits behind the previous letter's results — the input lag the panel was
    // reported for. On a touch screen the wait follows the last paint's own
    // cost (twice it, at most 180ms), so the field keeps up and the results land
    // once the reader pauses. A desktop, or a phone that paints quickly, keeps
    // 60ms exactly.
    var lastPaintMs = 0;
    function nowMs() {
      try { if (window.performance && typeof window.performance.now === 'function') return window.performance.now(); } catch (e) {}
      return Date.now();
    }
    function keyWait() {
      if (!isTouch() || lastPaintMs <= 30) return 60;
      return Math.min(180, Math.round(lastPaintMs * 2));
    }
    input.addEventListener('input', function () {
      var has = input.value.length > 0;
      eye.classList.toggle('has-text', has);
      growField(); // immediate, not debounced — the box must track the paste
      clearTimeout(t);
      // `typing` is what stops a late source from painting a list a fraction of a
      // second before the keystroke that replaces it — the "two lists painting,
      // then collapsing" flicker. It is set on the keystroke and cleared by the
      // reader's own paint, so a quiet repaint can never land inside the window.
      typing = true;
      t = setTimeout(function () {
        typing = false;
        var t0 = nowMs();
        render(input.value); setActive(input.value.trim() ? 0 : -1); open();
        mobileSearchPin();
        lastPaintMs = nowMs() - t0;
        if (!fitApplied) fitPanel();
      }, keyWait());
    });
    // ON A PHONE THE CARET COMES FIRST. A focus that builds the index and paints
    // the panel inside the same task holds back the caret and the on-screen
    // keyboard until that work is done, so the field looks frozen right at the
    // first tap. On a touch screen the first paint waits one frame: the focus
    // ring, the caret and the keyboard come up straight away, and the panel
    // paints on the next frame. If a keystroke is already waiting (`typing`),
    // that keystroke's paint is the one that counts and this one stands down.
    // Desktop paints in the same task, as before.
    var focusRaf = 0;
    function focusPaint() {
      render(input.value); open();
      setActive(input.value.trim() ? 0 : -1);
    }
    input.addEventListener('focus', function () {
      eye.classList.add('is-focus');
      mobileSearchPin();
      growField();
      if (!isTouch()) { focusPaint(); return; }
      if (focusRaf) return;
      focusRaf = raf(function () {
        focusRaf = 0;
        if (typing || document.activeElement !== input) return;
        focusPaint();
        fitPanel();
      }) || 1;
    });
    input.addEventListener('keydown', function (ev) {
      keyNav = true;
      try { onKey(ev); } finally { keyNav = false; }
    });
    function onKey(ev) {
      if (ev.key === 'ArrowDown') { ev.preventDefault(); if (!eye.classList.contains('is-open')) { render(input.value); open(); } setActFocus(-1); setActive(active + 1); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); setActFocus(-1); setActive(active - 1); }
      else if (ev.key === 'ArrowRight') {
        // Reveal / step into the active row's action strip (command-palette move).
        if (active >= 0 && actBtns(activeRes()).length) { ev.preventDefault(); setActFocus(actIdx + 1); }
      } else if (ev.key === 'ArrowLeft') {
        if (actIdx >= 0) { ev.preventDefault(); setActFocus(actIdx - 1); }
      } else if (ev.key === 'Tab') {
        // Once inside the action strip, Tab/Shift+Tab roves across it. Before
        // entering (actIdx === -1) Tab keeps its normal behaviour, so keyboard
        // users can still tab out of the search.
        if (actIdx >= 0) { ev.preventDefault(); setActFocus(ev.shiftKey ? actIdx - 1 : actIdx + 1); }
      } else if (ev.key === 'Enter') {
        // preventDefault first and unconditionally: the field is a <textarea>,
        // so an unhandled Enter would insert a newline into a search box.
        ev.preventDefault();
        if (actIdx >= 0) {
          var res = activeRes(), btns = actBtns(res);
          if (res && btns[actIdx]) { runAction(flat[parseInt(res.getAttribute('data-i'), 10)], btns[actIdx].getAttribute('data-act')); }
        } else if (active >= 0 && flat[active]) { recordEyeSearch(input.value); activateEntry(flat[active]); }
        else { recordEyeSearch(input.value); }
      } else if (ev.key === 'Escape') {
        if (actIdx >= 0) { setActFocus(-1); }
        else if (input.value) { input.value = ''; eye.classList.remove('has-text'); growField(); render(''); }
        else { close(); input.blur(); }
      }
    }
    clear.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
    clear.addEventListener('click', function () {
      input.value = ''; eye.classList.remove('has-text'); growField(); input.focus(); render(''); open();
    });

    // click / focus outside closes
    document.addEventListener('mousedown', function (ev) {
      if (!eye.contains(ev.target)) { close(); eye.classList.remove('is-focus'); }
    });
    // A TAP OUTSIDE CLOSES THE PANEL WHEN THE FINGER LIFTS. Mobile Safari only
    // sends the compatibility `mousedown` to elements it treats as clickable, so
    // a tap on plain page background never reached the listener above, and the
    // panel stayed open over the page. A touch that starts outside the eye and
    // lifts within TAP_SLOP px of where it began is a tap, and it closes the
    // panel. A touch that moves is a scroll, and scrolling the page does not
    // dismiss the panel, the same as the mouse path. Touch and pen only; a
    // mouse still goes through `mousedown` above.
    var TAP_SLOP = 10, tapX = null, tapY = 0;
    try {
      document.addEventListener('pointerdown', function (ev) {
        tapX = null;
        if (!ev || ev.pointerType === 'mouse' || !eye.classList.contains('is-open')) return;
        if (eye.contains(ev.target)) return;
        tapX = ev.clientX; tapY = ev.clientY;
      }, { passive: true });
      document.addEventListener('pointercancel', function () { tapX = null; }, { passive: true });
      document.addEventListener('pointerup', function (ev) {
        if (tapX === null || !ev) return;
        var dx = ev.clientX - tapX, dy = ev.clientY - tapY;
        tapX = null;
        if (dx * dx + dy * dy > TAP_SLOP * TAP_SLOP) return;
        if (eye.contains(ev.target)) return;
        close(); eye.classList.remove('is-focus');
      }, { passive: true });
    } catch (e) {}
    input.addEventListener('blur', function () {
      // defer so an item click (which blurs the input) can still fire
      setTimeout(function () {
        if (!eye.contains(document.activeElement)) {
          eye.classList.remove('is-focus');
          mobileSearchPin();
          // Keep the panel open while the field still has a query. A phone
          // blur (the keyboard, a roster toast, a late paint) is not a
          // dismiss. Outside taps already close via mousedown / pointerup.
          if (!String(input.value || '').trim() && !eye.matches(':hover')) close();
        }
      }, 120);
    });

    // Global "/" to focus search (nice-to-have) — ignored while typing elsewhere.
    document.addEventListener('keydown', function (ev) {
      if (ev.key !== '/' || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      var a = document.activeElement, tag = a && a.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (a && a.isContentEditable)) return;
      ev.preventDefault();
      input.focus();
      input.scrollIntoView({ block: 'nearest' });
    });

    // When anything changes the saved collection (a Save action here, or a future
    // My Saved page), keep the open panel truthful: flip Save→Saved labels and
    // refresh the My Saved count/list without losing the visitor's place.
    window.addEventListener('pdx-saved-change', function () {
      quietRepaint(true);
    });

    // An issue answer is computed the moment the question is typed, before the roll-call
    // batch for that issue can land. When it does, re-answer in place: the ordering, the
    // badges and the coverage note are all richer with votes counted, and the visitor
    // never has to retype to see it. Only fires while the panel is open.
    window.addEventListener('pdx-issue-votes', function () {
      if (input.value.trim()) quietRepaint(true);
    });

    // Signal the eye is alive (subtle idle blink), once data can resolve.
    eye.classList.add('is-loaded');
    window.PDXEye = {
      focus: function () { input.focus(); },
      rebuild: function () { index = null; },
      render: render,
      // The lane, read or set. Set does NOT re-render and does not touch the
      // query: the caller decides when to paint, exactly as the toggle does.
      lane: function (m) {
        if (isLaneMode(m)) laneMode = m;
        return laneMode;
      },
      // The formal lane's type chip, read or set. Same contract as lane(): set
      // does not re-render. A new query resets it to 'all'.
      type: function (m) {
        if (isTypeMode(m)) typeMode = m;
        return typeMode;
      },
      // Open the eye pre-filled with a query and run it — used by other panels
      // (e.g. the bill detail) to "link back" into the central discovery hub.
      search: function (q) {
        try {
          input.value = q == null ? '' : String(q);
          eye.classList.toggle('has-text', input.value.length > 0);
          growField();
          open();
          eye.classList.add('is-focus');
          render(input.value);
          setActive(input.value.trim() ? 0 : -1);
          input.focus();
          try { eye.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) {}
        } catch (e) {}
      }
    };
  })();
  
