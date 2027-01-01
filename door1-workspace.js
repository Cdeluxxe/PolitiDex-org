/* ═══════════════════════════════════════════════════════════════════════════
   door1-workspace.js — Door 1 is ONE desk: claim → person → issue → measure
   ────────────────────────────────────────────────────────────────────────────
   WHAT DOOR 1 STILL WAS

   Door 2 stopped being a stack. ballot-workspace.js put the whole election loop
   on one surface — a rail of every seat, one open seat — and door2-spine.js said
   out loud which surface owns the loop and which are views of it.

   Door 1 had had the same restructure done to its NAVIGATION and not to its
   WORK. The five doors replaced a five-section brochure, and everything they
   opened was still a separate product with its own heading and its own way out:
   a receipt hero, a receipts library, an issue front door, an H.R.1 showcase.
   A reader who arrived with "did my rep actually vote for that?" landed in the
   first of those and then had to work out, unaided, that the answer continued in
   the third one. Four correct surfaces, four entrances, no loop.

   THE LOOP THIS FILE HOLDS

   A reader arrives with one of four things in hand — a claim, a person, an
   issue, or a measure — and should not leave this desk until they have a receipt
   or an honest empty. Two regions, and only two:

     · THE RAIL. Four modes, one active. Beside each, what this reader has
       already done on that surface THIS VISIT — claims checked, people opened,
       issues opened, measures opened. Counts of things that happened, never a
       score, never a completion figure.
     · THE DESK. Exactly one mode. Each mode is a projection of a module that
       already shipped, and the shipped module does the work:
         claim   → PDXClaimCheck (the resolver, the thresholds, the phases)
         person  → the All-Seeing Eye, then the person file at /p/<pid>
         issue   → PDXIssueView.buildRanking + PDXIssueView.warmVotes
         measure → the bills index, then PDXBillDetail's own measure face

   WHAT IT REFUSES TO DO

   · IT FORKS NO ENGINE. There is no claim parser here, no ranking formula, no
     issue mapping, no vote tally and no bill summary. Every fact printed below
     is read from the module that owns it, and where a module is absent the desk
     says so rather than computing a stand-in.
   · IT DOES NOT EMBED A SECOND PROFILE. Person mode is a strip — you are in
     this file, here are its strongest formal rows — and every one of those rows
     is a link into the file itself. A second profile rendered here would be a
     second thing to keep in sync with the first.
   · NO PARTY, EVER. The issue people-list is built from PDXIssueView's own rows,
     which carry a party chip; this file does not read that field. Party is not a
     group, not a sort and not a mark.
   · NO PUBLIC-LANE FIGURE, NO PROGRESS SHARE. The footer advances to the next
     mode this reader has not used and says nothing about how much of anything is
     done. There is no percentage on this surface and no arithmetic that could
     produce one.
   · IT ORDERS THE PEOPLE-LIST BY THE FORMAL RECORD AND BY NOTHING ELSE.
     buildRanking() sorts by its own `value`; that field is deliberately not read
     here. The desk orders by how many formal acts are on file, then by total
     documented evidence, then by name. Direction Match is not read at all.
   · IT DELETES NOTHING. The four old Door 1 surfaces keep their ids, their
     modules, their self-gating, their bodies and their place in the document,
     and every WORK_ID still opens — now also selecting the desk mode it belongs
     to. What changed is that each one says it is a view of this desk, and that
     once the desk has actually painted, each one COLLAPSES to the line that says
     it: title, "A VIEW of the Door 1 workspace", and one control back to the
     desk. The collapse is one attribute and one CSS rule. Nothing is emptied,
     nothing is re-parented, nothing is removed — with JS off, no attribute is
     ever set and all four sections stand exactly as the static HTML ships them.
   · IT COLLAPSES ONLY ITS OWN FOUR. Who Represents Me and the ballot workspace
     are Door 2's; the person-file modal, the proof band and the politician
     showcase are the homepage's; Voter Academy, Mandate, Community and finance
     are their own doors. VIEWS is the whole list this file will touch, and it is
     four ids long.

   THE THREE HONEST EMPTIES ARE QUOTED, NOT INVENTED

     · a claim the record cannot match  → CLAIM_MISS, locked here.
     · an issue with no readable row    → PDXConsistency.menu's own no-vehicle
       sentence, falling back to recordDirection.NOTE_NONE. Never a sentence of
       this file's own, and never one whose subject is the member rather than
       the calendar and the shape of what we hold.
     · a measure with no issue mapping  → MEASURE_NO_MAP, which is bill-detail's
       own refusal, pinned equal to it by the harness.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXDoor1) return;

  // The surface that owns Door 1's loop. Everything else in Door 1 is a view.
  var AUTHORITY = 'pdx-door1-workspace';
  var BODY_ID = 'pdx-d1-body';

  // ── LOCKED COPY ───────────────────────────────────────────────────────────
  // The claim miss. The second clause is the whole sentence: an empty formal
  // lane is a fact about what we hold, and a reader who is told only the first
  // half will hear an acquittal.
  var CLAIM_MISS = 'No matching formal act on file yet — not the same as they never did it.';
  // The measure-with-no-mapping refusal. bill-detail.js prints this exact
  // sentence in its letterhead; it is a literal there rather than an export, so
  // this is a second copy that scripts/test-door-one-workspace.mjs pins equal to
  // the first. Two copies that cannot drift beats one copy this file cannot see.
  var MEASURE_NO_MAP = 'No topics are mapped to this measure yet, so a vote on it is not counted on any issue.';

  // ── THE FOUR MODES ────────────────────────────────────────────────────────
  // `noun` is what the rail counts beside this mode — an event that already
  // happens on the shipped surface, in that surface's own words.
  var MODES = [
    { key: 'claim', ico: '👁️', label: 'Check a claim',
      sub: 'Paste it. The record answers, or says it cannot.', noun: 'checked' },
    { key: 'person', ico: '🧑‍⚖️', label: 'Open a person',
      sub: 'Their file. Formal record first.', noun: 'opened' },
    { key: 'issue', ico: '🧭', label: 'Open an issue',
      sub: 'Who has a formal row on it.', noun: 'opened' },
    { key: 'measure', ico: '🏛️', label: 'Open a measure / vehicle',
      sub: 'Who voted, and what it touches.', noun: 'opened' }
  ];

  // ── THE VIEWS ─────────────────────────────────────────────────────────────
  // The four surfaces inside #pdx-door-work, in document order. Each is a view
  // OF this desk: `job` is the reason to be on it at all, and `mode` is which
  // desk mode a deep link to it belongs to. Every id here is in index.html's
  // WORK_IDS, which is what keeps the inbound anchors alive.
  // A cold homepage was: proof band → this desk → the same four products again,
  // in full, below it. So each of these collapses to ONE LINE once the desk has
  // painted. `label` is the fallback title; the stub prefers the section's own
  // heading, read off the section, so the stub names the chapter the way the
  // reader would have seen it named.
  var VIEWS = [
    { id: 'hero-receipt', mode: 'claim', label: 'One receipt',
      job: 'a single worked receipt, as an example of the format' },
    { id: 'say-vs-do', mode: 'claim', label: 'Say vs. Do',
      job: 'the receipts library, and how a receipt is built' },
    { id: 'issue-front-door', mode: 'issue', label: 'Start with an issue',
      job: 'every tracked issue at once, with its own coverage read' },
    { id: 'hr1-showcase', mode: 'measure', label: 'H.R.1',
      job: 'one measure taken apart, issue by issue' }
  ];

  // ── ONE ARRIVAL TABLE, AND EVERY ENTRANCE READS IT ────────────────────────
  // WORK_ID → the desk mode that id belongs to. This is the whole map, VIEWS is
  // the whole of its source, and there are exactly three callers: the hash (on
  // load and on hashchange), the stub's own "Open in Door 1" control, and the
  // wrapper on index.html's router. They were three answers to one question
  // before — the router wrapper read VIEWS, the stub read a mode literal baked
  // into its own markup, and the hash read nothing at all and simply scrolled —
  // which is how a reader could land on #say-vs-do with `measure` on the rail.
  // One function, so the three cannot disagree again.
  function modeForWorkId(id) {
    id = String(id == null ? '' : id).replace(/^#/, '');
    for (var i = 0; i < VIEWS.length; i++) if (VIEWS[i].id === id) return VIEWS[i].mode;
    return '';
  }
  // The hash, as an id. A hash that names none of the four returns '' here and
  // every arrival path below then does nothing with it — a hash aimed at Door 2,
  // at a person file or at anything else on this page must not have its scroll
  // taken away by this desk.
  function hashId() {
    try { return String(location.hash || '').replace(/^#/, ''); } catch (e) { return ''; }
  }

  // ── Session state ─────────────────────────────────────────────────────────
  // Which mode is open, which modes this reader has used, and what they have
  // opened on each surface. All within-visit facts, so all sessionStorage: the
  // rail's counts are "this visit", and a count that survived a week would be a
  // history rather than a place in a loop.
  var K_MODE = 'pdx_d1_mode';
  var K_USED = 'pdx_d1_used';
  var K_SEEN = 'pdx_d1_seen';
  var K_ISSUE = 'pdx_d1_issue';
  var K_MEAS = 'pdx_d1_measure';
  var K_CLAIM = 'pdx_d1_claim';

  var LIST_CAP = 12;   // people on an issue, measures on the measure-mode shelf
  // The measure list on the record ledger caps per BAND instead — see MEAS_CAP
  // over MEAS_BANDS. A single cap over a banded list would truncate a band
  // silently, and this pane's rule is that folded is not hidden.
  var ROW_CAP = 3;     // strongest formal rows named on the person strip

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function jsq(s) {
    return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  }
  function fn(x) { return typeof x === 'function'; }
  function el(id) { return document.getElementById(id); }

  function sget(k) { try { return sessionStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function sset(k, v) { try { sessionStorage.setItem(k, String(v == null ? '' : v)); } catch (e) {} }

  function modeOf(key) {
    for (var i = 0; i < MODES.length; i++) if (MODES[i].key === key) return MODES[i];
    return null;
  }

  // ── Which modes have been used, and what has been opened ──────────────────
  function used() {
    var raw = sget(K_USED).split(',');
    var out = [];
    raw.forEach(function (k) { if (modeOf(k) && out.indexOf(k) < 0) out.push(k); });
    return out;
  }
  function markUsed(key) {
    if (!modeOf(key)) return;
    var u = used();
    if (u.indexOf(key) >= 0) return;
    u.push(key);
    sset(K_USED, u.join(','));
  }

  // The seen ledger: per mode, the distinct things opened this visit. Distinct
  // rather than a hit counter, because "3 people opened" should not read 3 after
  // one reader tapped the same file three times.
  function seen() {
    var out = { claim: [], person: [], issue: [], measure: [] };
    var raw = null;
    try { raw = JSON.parse(sget(K_SEEN) || 'null'); } catch (e) { raw = null; }
    if (!raw || typeof raw !== 'object') return out;
    Object.keys(out).forEach(function (k) {
      if (Object.prototype.hasOwnProperty.call(raw, k) && Object.prototype.toString.call(raw[k]) === '[object Array]') {
        raw[k].forEach(function (v) {
          v = String(v || '');
          if (v && out[k].indexOf(v) < 0) out[k].push(v);
        });
      }
    });
    return out;
  }
  function note(kind, id) {
    if (!Object.prototype.hasOwnProperty.call({ claim: 1, person: 1, issue: 1, measure: 1 }, kind)) return;
    id = String(id || '');
    if (!id) return;
    var s = seen();
    if (s[kind].indexOf(id) >= 0) return;
    s[kind].push(id);
    try { sset(K_SEEN, JSON.stringify(s)); } catch (e) {}
  }
  function counts() {
    var s = seen();
    return { claim: s.claim.length, person: s.person.length, issue: s.issue.length, measure: s.measure.length };
  }
  // The last person opened this visit, which is whose file the person strip is
  // reporting from. Read from the same ledger the rail counts, so the strip and
  // the count cannot disagree about whether anyone has been opened.
  function lastPerson() {
    var l = seen().person;
    return l.length ? l[l.length - 1] : '';
  }

  function readMode() {
    var k = sget(K_MODE);
    return modeOf(k) ? k : MODES[0].key;
  }

  // ── Reads into the shipped modules ────────────────────────────────────────
  function claimCheck() {
    var C = window.PDXClaimCheck;
    return (C && fn(C.check) && fn(C.looksLikeClaim)) ? C : null;
  }
  function issueView() {
    var V = window.PDXIssueView;
    return (V && fn(V.buildRanking)) ? V : null;
  }
  function coreIssues() {
    try {
      var l = window.CORE_NATIONAL_ISSUES;
      return (Object.prototype.toString.call(l) === '[object Array]') ? l : [];
    } catch (e) { return []; }
  }
  // ── THE FAMILY TABLE, AND WHY THIS DESK ASKS IT RATHER THAN THE ARRAY ──────
  // window.PDXIssueFamily (pdx-issue-family.js) is the one reader of the one
  // parent table — the same table the person file's topic tree groups by, so a
  // core here and a branch there cannot disagree about which family a key is in.
  // Every call below falls back to the shipped array, so a page that loads the
  // desk without the family module renders exactly as it did before it existed.
  function family() {
    var F = window.PDXIssueFamily;
    return (F && fn(F.coreOf) && fn(F.childrenOf)) ? F : null;
  }
  // ── THE ISSUE HUE, ASKED OF THE ONE PALETTE ───────────────────────────────
  // A chip on this desk is the same issue a reader has already met on /p/<slug>,
  // in the topic tree, on a Word-vs-Action row and in the Eye's issue hits — and
  // until now it was the only one of those that painted it as an untyped dark
  // pill. So it asks the same module they all ask, window.PDXIssueColors
  // (issue-colors.js), and paints what it is handed. There is no palette in this
  // file, no per-issue rule in its stylesheet, and no hex anywhere in either: the
  // token arrives as four inline custom properties (--pdx-ic, -soft, -wash, -ink)
  // and the CSS below consumes them without knowing which issue it got. Change a
  // hue in issue-colors.js and it changes here, which is the point.
  //
  // THE LOOKUP IS THE FAMILY TABLE, NOT A SECOND ANSWER. A leaf key has no colour
  // of its own — it inherits its core's, which is exactly the behaviour asked for
  // ("if a key has no colour, inherit the parent core's hue"). getIssueColor()
  // would resolve that itself through window.coreIssueForKey, but this desk hands
  // it PDXIssueFamily.coreOf instead, so the hue a chip carries comes off the SAME
  // read that decided which branch the chip sits on. A child therefore cannot be
  // painted one family while being filed under another; the two answers are one
  // answer. The older reverse lookup stays underneath as the fallback, so a page
  // without the family module colours exactly as it did before it existed.
  //
  // ALL OF ONE CORE'S CHILDREN SHARE ONE HUE, DELIBERATELY. Seventeen green chips
  // on the Climate, Energy & Land branch is the honest reading: they are seventeen
  // questions in one family, and a per-child hue would be this desk inventing a
  // taxonomy the palette does not have. What separates them is STATE, not
  // identity — see `is-open` in door1-workspace.css: the lit chip takes the loud
  // step of its hue and the unlit ones the quiet step. Nothing here reads a
  // record, a count or a band, so an empty child is painted exactly like a full
  // one. A colour that went grey when a key held nothing would be this desk
  // characterising the key, and 'no measure mapped yet' is a fact about the
  // corpus, not a property of the issue.
  function colors() {
    var C = window.PDXIssueColors;
    return (C && fn(C.styleFor) && fn(C.getIssueColor)) ? C : null;
  }
  function familyLookup() {
    var F = family();
    if (!F) return undefined;
    return function (k) { try { return F.coreOf(k) || ''; } catch (e) { return ''; } };
  }
  // { style, on } — the inline custom properties, and whether the key landed on a
  // real core issue. `on` gates the treatment rather than the colour: an
  // off-register key still gets the palette's own neutral (that is what FALLBACK
  // is for) but does not get the themed chip, so an unknown key reads as unknown
  // instead of borrowing the hue of whatever it was filed near.
  function issueSkin(key) {
    var C = colors();
    if (!C || !key) return { style: '', on: false };
    var lu = familyLookup();
    var on = false, style = '';
    try {
      style = C.styleFor(key, lu) || '';
      on = fn(C.isCore) ? !!C.isCore(key, lu) : !!(C.getIssueColor(key, lu) || {}).mapped;
    } catch (e) { return { style: '', on: false }; }
    return { style: style, on: !!on };
  }
  // The two attributes, spelled once. `data-ic` is the gate the stylesheet keys
  // off — the same attribute name app.css and issue-compare.css already use for
  // exactly this job — so there is one spelling of "this element is themed".
  function skinAttrs(key) {
    var sk = issueSkin(key);
    if (!sk.on || !sk.style) return '';
    return ' data-ic="1" style="' + esc(sk.style) + '"';
  }

  function coreOf(key) {
    var F = family();
    if (F) {
      try { if (F.isCore(key)) return F.coreObject(key); } catch (e) {}
    }
    var l = coreIssues();
    for (var i = 0; i < l.length; i++) if (l[i].key === key) return l[i];
    return null;
  }
  // A picked issue can be a core bundle key OR a raw ISSUE_MAP key, because the
  // keys arriving here come from three places with three vocabularies: the shelf
  // (core keys), a resolved claim (a raw stance key), and a measure's mapping
  // (raw keys again). issue-view.js draws the same distinction and this keeps it:
  // a bundle key means rank the whole bundle, a raw key means rank that ONE
  // sub-issue rather than everything else filed beside it. A key that belongs to
  // no bundle at all still opens, scoped to itself, because a bundle is a curation
  // choice and not a fact about the record — see the note inside resolveIssue.
  // Does the site actually ship this issue key? ISSUE_MAP is alignment-tool.js's
  // register of every issue key on the site — 121 of them. CORE_NATIONAL_ISSUES is
  // the FOURTEEN CORES those keys are filed under, and since September 2026 it is
  // the whole register rather than a curation of it: every published key has
  // exactly one parent, so `lands_preserve` — a shipped key with a label, a chip
  // and four mapped measures — is a child chip on the Climate, Energy & Land
  // branch as well as a key you can open by name.
  function shippedIssue(key) {
    try {
      var m = window.ISSUE_MAP && window.ISSUE_MAP[key];
      return !!(m && (m.label || m.chip));
    } catch (e) { return false; }
  }
  function resolveIssue(key) {
    if (!key) return null;
    var direct = coreOf(key);
    if (direct) return { core: direct, focusKey: '', standalone: false };
    var core = null;
    // THE TABLE FIRST. One question — "which core is this key's parent?" — asked
    // of the module that owns the answer. The two older lookups stay underneath
    // it as fallbacks, in the order they shipped.
    var F = family();
    if (F) {
      try {
        var pid = F.coreOf(key);
        if (pid) core = coreOf(pid);
      } catch (e) { core = null; }
    }
    try {
      if (!core && fn(window.coreIssueForKey)) core = window.coreIssueForKey(key) || null;
    } catch (e) { core = core || null; }
    if (!core) {
      var l = coreIssues();
      for (var i = 0; i < l.length; i++) {
        if ((l[i].keys || []).indexOf(key) !== -1) { core = l[i]; break; }
      }
    }
    if (core) return { core: core, focusKey: key, standalone: false };
    // ── UNDER NO CORE, AND STILL REAL ───────────────────────────────────────
    // A BACKSTOP, NOT A LANE ANY MORE. Returning nothing here was once a bug of
    // the worst kind: the desk printed the record lane's OWN no-vehicle sentence,
    // so a failure of this lookup came out wearing the floor's words and read as
    // "the record holds nothing on public lands". It does hold something. What was
    // missing was a parent — and as of September 2026 every published key has one,
    // which scripts/test-issue-family.mjs enforces. So this branch is unreachable
    // for anything the register publishes; it survives for the case it was always
    // right about, a key that arrives from data older than the table.
    //
    // So a shipped key opens AS ITSELF: one issue, ranked on its own record, with
    // no bundle claimed for it. Nothing is invented to do this — buildRanking's
    // contract is `keys` is the set to rank and `focusKey` narrows it to one, so a
    // single-key target ranks exactly that key. The desk says on the surface that
    // this issue sits inside none of the tracked bundles, because a reader who
    // sees a shelf of thirteen and a list for a fourteenth is owed that sentence.
    // A key ISSUE_MAP does not carry still resolves to nothing: that is an unknown
    // key, not an uncurated one, and folding it into the nearest bundle would
    // answer a question nobody asked.
    if (!shippedIssue(key)) return null;
    return {
      core: { key: key, label: issueLabel(key), keys: [key], blurb: '' },
      focusKey: key,
      standalone: true
    };
  }

  function measures() {
    try {
      var B = window.PDXBills;
      if (B && fn(B.listSync)) return (B.listSync().items || []);
      var idx = window.PDX_BILLS_INDEX;
      return (Object.prototype.toString.call(idx) === '[object Array]') ? idx.slice() : [];
    } catch (e) { return []; }
  }
  function measureOf(num) {
    var l = measures();
    num = String(num || '').toLowerCase();
    for (var i = 0; i < l.length; i++) {
      if (String((l[i] && l[i].number) || '').toLowerCase() === num) return l[i];
    }
    return null;
  }
  function issueLabel(key) {
    try {
      var m = window.ISSUE_MAP && window.ISSUE_MAP[key];
      if (m && m.label) return m.label;
    } catch (e) {}
    var c = coreOf(key);
    return (c && c.label) || String(key || '');
  }
  function personOf(pid) {
    if (!pid) return null;
    try { if (fn(window._pdxPersonById)) return window._pdxPersonById(pid) || null; } catch (e) {}
    try { return (window.PROFILES && window.PROFILES[pid]) || (window.CMP_DATA && window.CMP_DATA[pid]) || null; } catch (e) {}
    return null;
  }
  function nameOf(pid) {
    var p = personOf(pid);
    return (p && p.name) || String(pid || '');
  }

  // The sentence for an issue nobody has a readable formal row on. The floor's
  // own vocabulary first — the subject of that sentence is the calendar, not a
  // member — then the record-direction lane's blank note. Never a phrase of this
  // file's own: an empty lane described in new words is a new claim.
  function emptyIssueNote() {
    var C = window.PDXConsistency;
    try {
      var p = C && C.menu && C.menu.PHRASES && C.menu.PHRASES.no_vehicle;
      if (p && p.note) return String(p.note);
    } catch (e) {}
    try {
      if (C && C.recordDirection && C.recordDirection.NOTE_NONE) return String(C.recordDirection.NOTE_NONE);
    } catch (e) {}
    return '';
  }
  // ── A name is the address of a file ───────────────────────────────────────
  // Same rule as the ballot workspace: every person named here is a real link to
  // /p/<pid>, so it can be middle-clicked and followed. `section:'record'` lands
  // on "What the formal record points to" — person-file.js owns that vocabulary.
  function personLink(pid, label, cls) {
    var PL = window.PDXPersonLink;
    var a = (PL && fn(PL.attrs)) ? PL.attrs(pid, { section: 'record' }) : '';
    if (!a) {
      return '<button type="button" class="' + esc(cls) + '"' +
        ' onclick="window.pdxDoor1Dossier(\'' + jsq(pid) + '\')">' + esc(label) + '</button>';
    }
    return '<a class="' + esc(cls) + '" ' + a + '>' + esc(label) + '</a>';
  }

  // ══════════════════════════════════════════════════════════════════════════
  // THE RAIL
  // ══════════════════════════════════════════════════════════════════════════
  function railHtml(openKey) {
    var c = counts(), u = used();
    var chips = MODES.map(function (m) {
      var n = c[m.key] || 0;
      // Nothing at zero. A "0 checked" chip is a scoreboard telling a reader
      // they are behind before they have started.
      var tally = n ? '<span class="d1-mode-n">' + n + ' ' + esc(m.noun) + '</span>' : '';
      return '<button type="button" class="d1-mode' +
          (m.key === openKey ? ' is-open' : '') + (u.indexOf(m.key) >= 0 ? ' is-used' : '') + '"' +
        ' aria-current="' + (m.key === openKey ? 'true' : 'false') + '"' +
        ' onclick="window.pdxDoor1Open(\'' + jsq(m.key) + '\')"' +
        ' aria-label="' + esc(m.label + ' — ' + m.sub) + '">' +
        '<span class="d1-mode-ico" aria-hidden="true">' + m.ico + '</span>' +
        '<span class="d1-mode-txt">' +
          '<span class="d1-mode-lb">' + esc(m.label) + '</span>' +
          '<span class="d1-mode-sub">' + esc(m.sub) + '</span>' +
        '</span>' + tally +
      '</button>';
    }).join('');
    return '<div class="d1-rail">' +
        '<div class="d1-rail-lbl">Four ways in · one desk</div>' +
        '<div class="d1-modes" role="group" aria-label="The four ways into Door 1">' + chips + '</div>' +
      '</div>';
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DESK · CLAIM
  // ══════════════════════════════════════════════════════════════════════════
  // The field and the three doors. PDXClaimCheck owns the thresholds, the
  // resolver call and every phase; this reads state() and routes.
  function claimDeskHtml() {
    var C = claimCheck();
    if (!C) {
      return deskHead('Check a claim', 'Paste a claim about one person and one issue.') +
        '<p class="d1-empty">The claim checker is not loaded on this page, so nothing here can be ' +
        'tested against the record. Nothing was checked and nothing was guessed.</p>';
    }
    var txt = sget(K_CLAIM);
    var head = deskHead('Check a claim',
      'Paste what you heard. We look for one formal act by one person on one issue — and say so when there is not one.');
    var form =
      '<div class="d1-claim-form">' +
        '<label class="d1-claim-lb" for="pdx-d1-claim">The claim, as you heard it</label>' +
        '<textarea id="pdx-d1-claim" class="d1-claim-in" rows="3"' +
          ' placeholder="e.g. “X voted to gut Y”"' +
          ' oninput="window.pdxDoor1ClaimInput(this.value)">' + esc(txt) + '</textarea>' +
        '<div class="d1-claim-row">' +
          '<button type="button" class="d1-go is-lead" onclick="window.pdxDoor1Claim()">' +
            'Check this claim against the record</button>' +
          '<span class="d1-claim-min">At least ' + (C.MIN_CHARS || 40) + ' characters and ' +
            (C.MIN_WORDS || 6) + ' words — below that it is a search, not a claim.</span>' +
        '</div>' +
      '</div>';
    return head + form + claimResultHtml();
  }

  function claimResultHtml() {
    var C = claimCheck();
    var st = null;
    try { st = C && fn(C.state) ? C.state() : null; } catch (e) { st = null; }
    if (!st) return '';
    var phase = st.phase;

    if (phase === 'loading') {
      return '<p class="d1-claim-busy" role="status">Reading the claim…</p>';
    }
    if (phase === 'unresolved') {
      // Not a finding about the record — a finding about the sentence. The
      // resolver's own reason is printed when it gave one.
      return '<div class="d1-out d1-out-flat">' +
        '<p class="d1-out-h">We could not read that as a claim about one person and one issue.</p>' +
        (st.reason ? '<p class="d1-out-p">' + esc(st.reason) + '</p>' : '') +
        '<p class="d1-out-fine">No act was pulled and no vote was named. A confident wrong answer ' +
        'about a named person is worse than none.</p>' +
      '</div>';
    }
    if (phase === 'unavailable') {
      return '<div class="d1-out d1-out-flat">' +
        '<p class="d1-out-h">We could not reach the record just now.</p>' +
        '<p class="d1-out-p">This is a connection problem on our side, not a finding about the claim.</p>' +
        '<button type="button" class="d1-go" onclick="window.pdxDoor1Claim()">Try again</button>' +
      '</div>';
    }
    if (phase === 'no-record') {
      // THE MISS. One locked sentence, and the ONE door that is still honest:
      // the person's own file. No measure door and no issue door, because there
      // is no act on file to name — offering one would be inventing a vote.
      var r = st.reading || {};
      return '<div class="d1-out d1-out-miss">' +
        '<p class="d1-out-h">' + esc(CLAIM_MISS) + '</p>' +
        (r.politician
          ? '<p class="d1-out-p">Read as: <b>' + esc(r.politician) + '</b>' +
            (r.issueLabel ? ' on <b>' + esc(r.issueLabel) + '</b>' : '') + '.</p>'
          : '') +
        (r.pid ? '<div class="d1-doors">' + personLink(r.pid, 'Open ' + nameOf(r.pid) + '’s file', 'd1-door') + '</div>' : '') +
      '</div>';
    }
    if (phase === 'result' && st.card) {
      // THE HIT, and the three doors. The receipt is RENDERED BY ITS OWN
      // RENDERER — PDXReceipts.cardHTML is the same component the hero, the
      // profile and claim-check itself paint, so the verdict, the instrument
      // strength and the citation are stated once in the codebase and read here.
      // Nothing on this card is re-judged, re-worded or re-derived by this file.
      //
      // `actions:false` because the card's own buttons belong to the surface
      // that owns it; the three doors below are this desk's continuation of the
      // loop, and two rows of controls saying similar things is how a reader
      // stops trusting either.
      var card = st.card;
      var cardHtml = '';
      try {
        if (window.PDXReceipts && fn(window.PDXReceipts.cardHTML)) {
          cardHtml = window.PDXReceipts.cardHTML(card, { actions: false }) || '';
        }
      } catch (e) { cardHtml = ''; }
      if (!cardHtml) {
        // The renderer is not on this page. Print only fields the card already
        // carries as text — the proof line, what kind of act it was, the date,
        // and the citation — rather than composing a sentence about it.
        var instr = (card.instrument && card.instrument.label) || '';
        var meta = [instr, card.date].filter(Boolean).map(esc).join(' · ');
        cardHtml = (card.headline ? '<p class="d1-out-h">' + esc(card.headline) + '</p>' : '') +
          (meta ? '<p class="d1-out-meta">' + meta + '</p>' : '') +
          (card.source && card.source.url
            ? '<a class="d1-src" href="' + esc(card.source.url) + '" target="_blank" rel="noopener">🔗 ' +
              esc(card.source.label || 'Official record') + '</a>'
            : '');
      }
      var doors = '';
      if (card.pid) doors += personLink(card.pid, 'The person’s file', 'd1-door');
      if (card.issueKey) {
        doors += '<button type="button" class="d1-door" onclick="window.pdxDoor1Issue(\'' +
          jsq(card.issueKey) + '\')">The ' + esc(issueLabel(card.issueKey)) + ' dossier</button>';
      }
      if (card.measureNumber) {
        doors += '<button type="button" class="d1-door is-lead" onclick="return window.pdxDoor1Bill(\'' +
          jsq(card.measureNumber) + '\',\'' + jsq(billSitOf(card)) + '\',this)">' +
          esc(card.measureNumber) + ' — who voted</button>';
      }
      return '<div class="d1-out d1-out-hit">' +
        '<p class="d1-out-k">A formal act on file matches this claim’s person and issue.</p>' +
        '<div class="d1-card">' + cardHtml + '</div>' +
        (doors ? '<div class="d1-doors">' + doors + '</div>' : '') +
        '<p class="d1-out-fine">One act, not a whole record. The doors above open the file, the issue ' +
        'and the measure it was cast on.</p>' +
      '</div>';
    }
    return '';
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DESK · PERSON
  // ══════════════════════════════════════════════════════════════════════════
  // A strip, not a profile. When a file has been opened this visit it says so
  // and names that person's strongest formal rows, each a link INTO the file.
  function personDeskHtml() {
    var head = deskHead('Open a person', 'Search by name. The file opens at /p/<id>, formal record first.');
    var eye = '<div class="d1-claim-row">' +
        '<button type="button" class="d1-go is-lead" onclick="window.pdxDoor1Person()">' +
          'Search any politician by name</button>' +
      '</div>';
    var pid = lastPerson();
    if (!pid) {
      return head + eye +
        '<p class="d1-empty">No file open yet this visit. The search above is the person surface — ' +
        'this desk keeps your place in the loop rather than holding a second copy of anyone’s file.</p>';
    }

    var rows = [];
    try {
      var C = window.PDXConsistency;
      if (C && C.formalPatternIndex && fn(C.formalPatternIndex.rows)) {
        rows = (C.formalPatternIndex.rows(pid, { sort: 'strength' }) || []).slice(0, ROW_CAP);
      }
    } catch (e) { rows = []; }

    var body = rows.length
      ? '<ul class="d1-rows">' + rows.map(function (r) {
          var bits = [r.patLabel, r.counts].filter(Boolean).map(esc).join(' · ');
          return '<li class="d1-row">' +
            personLink(pid, r.label || r.key, 'd1-row-a') +
            (bits ? '<span class="d1-row-m">' + bits + '</span>' : '') +
          '</li>';
        }).join('') + '</ul>'
      : '<p class="d1-empty">' + esc(emptyIssueNote() ||
          'Nothing on this file has reached the formal pattern index yet.') + '</p>';

    return head +
      '<div class="d1-strip">' +
        '<span class="d1-strip-k">You are in the file</span>' +
        '<span class="d1-strip-n">' + esc(nameOf(pid)) + '</span>' +
        personLink(pid, 'Back to the file', 'd1-strip-go') +
      '</div>' +
      '<p class="d1-lead">Their strongest rows on the formal record — each one opens that file at ' +
      'what the formal record points to.</p>' + body + eye;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DESK · ISSUE
  // ══════════════════════════════════════════════════════════════════════════
  // The issue shelf, then the people with a readable formal row on the picked
  // issue. Order is the formal record's: acts on file, then total documented
  // evidence, then name. buildRanking's own `value` is never read, and neither
  // is party or any match reading.
  function issuePeople(core, focusKey) {
    var V = issueView();
    if (!V) return null;
    var rows = [];
    try { rows = V.buildRanking(core, focusKey || '') || []; } catch (e) { return null; }
    var keep = rows.filter(function (r) {
      return r && ((r.voteCount || 0) > 0 || (r.receiptCount || 0) > 0);
    });
    keep.sort(function (a, b) {
      if ((b.voteCount || 0) !== (a.voteCount || 0)) return (b.voteCount || 0) - (a.voteCount || 0);
      if ((b.evidenceCount || 0) !== (a.evidenceCount || 0)) return (b.evidenceCount || 0) - (a.evidenceCount || 0);
      return String(a.name || '').localeCompare(String(b.name || ''));
    });
    return keep;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // THE RECORD LEDGER · what an issue's formal file actually says, per person
  // ══════════════════════════════════════════════════════════════════════════
  // WHAT WAS WRONG. Picking an issue produced a list ordered by acts on file and
  // captioned with two counts — "5 formal acts on file · 2 receipts" — and that is
  // an inventory, not a reading. It told a reader HOW MUCH record each person has
  // on the issue and refused to say WHAT IT DID. Which is the one question an issue
  // desk exists to answer: who moved this, who cut against it, who ran both ways,
  // and who only ever touched it folded inside something larger.
  //   Worse, the surface that DOES characterise the same rows — the Eye's issue
  // answer — leads with "ranked by consistency · who backs up their words first",
  // which is the word-vs-action lane wearing the issue desk's clothes. A person
  // with no stated position on an issue cannot be inconsistent about it, so that
  // ordering silently sorts the formal record by whether we happen to hold a quote.
  //
  // WHAT THIS IS. One key at a time, the formal-pattern index's own read of every
  // person who has a readable formal row on it, filed into the index's own bands in
  // the index's own words — via PDXConsistency.formalPatternIndex.rowFor(pid, key),
  // which is literally the builder the person file's 🏛 formal brief prints from.
  // There is no second characterisation here and there must never be one: if the
  // ledger and the person file ever disagree about a row, that is one bug upstream
  // of both, not two surfaces to reconcile.
  //
  // WHAT IT IS NOT, and these are walls rather than preferences:
  //   · NOT A RANKING. The bands are a partition — clearest formal pattern first,
  //     the person file's fixed order. Inside a band the deeper record leads and
  //     the name breaks the tie. Nothing sorts on party, on a stated position, on
  //     "backs up their words", or on any number derived from those.
  //   · NO PERCENTAGE, EVER. Every figure printed here is an integer a reader can
  //     count for themselves off the rows below it.
  //   · STATED POSITIONS DO NOT ENTER THE TALLIES. A stance may appear as a tag on
  //     a row where a real stance card exists. It cannot order the list, cannot
  //     head a section, and cannot change a band.
  //   · THIN STAYS THIN, SPLIT STAYS SPLIT. The tail is folded when it is long, and
  //     folded is not hidden: the census above says how many rows are in it and
  //     what kind of nothing they hold.
  //   · PACKAGE-BORNE IS DISCLOSED, NOT DEMOTED. A vote carried inside a larger
  //     measure is a vote. It bands on what it did and wears the vehicle lane's
  //     own sentence beside it, and it is counted ACROSS the bands rather than
  //     pulled out of one. See the wall over _vehLine in consistency.js.
  //   · DIRECTION MATCH IS NOT HERE AT ALL. Not as a headline, not as a column,
  //     not as a sort term.

  // The shipped /compare cap, and the reason this warms in batches at all — see
  // WARMING THE FIELD below.
  var COMPARE_CAP = 8;
  var LEDGER_CAP = 24;    // people printed per band set, before the "more" line

  function fpi() {
    try {
      var F = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
      return (F && fn(F.rowFor) && fn(F.band) && F.LEDGER_BANDS) ? F : null;
    } catch (e) { return null; }
  }
  // How long a tail has to be before folding it earns its tap. The person file's
  // own threshold, read from the index rather than restated here, so the two
  // surfaces fold at the same length.
  function tailMin() {
    var F = fpi();
    var n = F && F.TAIL_MIN;
    return (typeof n === 'number' && n > 0) ? n : 4;
  }
  // No vehicle, package or main-category reads here (owner's call, Dec 14, 2026):
  // every mapped measure counts the same and none is labelled a rider.
  // ── WHICH CHAMBER, THROUGH THE ROSTER'S OWN CLASSIFIER ────────────────────
  // window._pdxBrowseType is the shipped office classifier — the one the archive
  // browser slices its chamber+state listings with, exported by compare-hub.js
  // for exactly this reason. Its buckets are folded to the three the filter row
  // offers, and everything else answers '' and joins no chamber slice: a governor
  // or an attorney general holds no seat in a chamber, and inventing a fourth
  // chip for them would file an executive under a legislature.
  var _CHAMBER = { senator: 'senate', representative: 'house',
                   state_senator: 'state', state_rep: 'state' };
  function chamberOf(pid) {
    if (!pid || !fn(window._pdxBrowseType)) return '';
    var t = '';
    try { t = window._pdxBrowseType(pid) || ''; } catch (e) { t = ''; }
    return _CHAMBER[t] || '';
  }

  // ── WARMING THE FIELD ─────────────────────────────────────────────────────
  // THE MISMATCH THIS CLOSES. The issue desk discovers its field through the
  // ISSUE-SCOPED read (PDXVotingRecord.fetchIssueRecords, one request for every
  // tracked member on one key) and issue-view.js keeps those items in its own
  // cache — deliberately, because a slice of one issue must never be mistaken for
  // a member's whole record. But the formal-pattern index reads a member's WHOLE
  // record, through PDXVotingRecord.memberRecords, and it has to: the coverage
  // floor that stops two roll calls being read as a pattern is a fact about how
  // much of that member's record we hold, and an issue slice cannot know it.
  //   So asking rowFor() for a pid the issue read just discovered answers null,
  // and the ledger would print an empty band set over a key that has formal acts
  // on file. That is the same failure this pass exists to close, wearing a
  // different sentence.
  //
  // THE FIX IS THE SHIPPED BATCH, NOT A NEW READ. /compare takes up to eight
  // members in one request, returns each one's full record, and seeds the same
  // per-member cache a profile visit would — it is what the comparison board
  // already uses for exactly this reason. The ledger asks for the people it is
  // about to print, in batches of eight, once per visit per person, and repaints
  // when the batch lands. Nothing here derives a direction, and nothing here is
  // stored: it makes the record warm and then asks the index the same question the
  // person file asks.
  //
  // AND IT NEVER PRESENTS A COLD ROW AS AN EMPTY ONE. A person whose record has
  // not landed yet is counted as still reading, out loud, above the bands. "No
  // formal row on this key" is a finding, and a finding may not be produced by a
  // request that has not come back.
  var _warmAsked = {}, _warmWait = 0;
  function recordWarm(pid) {
    try {
      var V = window.PDXVotingRecord;
      return !!(V && fn(V.memberRecords) && V.memberRecords(pid));
    } catch (e) { return false; }
  }
  function warmLedger(pids) {
    var V = window.PDXVotingRecord;
    if (!V || !fn(V.fetchCompare)) return;
    var ask = [];
    (pids || []).forEach(function (pid) {
      if (!pid || _warmAsked[pid]) return;
      _warmAsked[pid] = 1;
      if (!recordWarm(pid)) ask.push(pid);
    });
    if (!ask.length) return;
    for (var i = 0; i < ask.length; i += COMPARE_CAP) {
      (function (batch) {
        var p = null;
        _warmWait++;
        try { p = V.fetchCompare(batch); } catch (e) { p = null; }
        if (!p || !fn(p.then)) { _warmWait--; return; }
        p.then(done, done);
      })(ask.slice(i, i + COMPARE_CAP));
    }
    // ONE REPAINT PER SETTLED FIELD, not one per batch: a three-batch ledger
    // repainting three times is three reflows and two flashes of a shorter list.
    function done() {
      _warmWait--;
      if (_warmWait > 0) return;
      try { if (_live) sync(); } catch (e) {}
      // /i/<key> paints this same ledger through PDXDoor1.issueProfile without
      // mounting the desk, so _live is false there and the sync() above never
      // runs. The records themselves land (every /compare batch answers 200 and
      // noteMember files them), but nothing told the file, so it sat forever on
      // "People rows still loading — N not fetched yet". Announce the settled
      // field on the event the file already repaints on, once per settled field.
      try { window.dispatchEvent(new CustomEvent('pdx-issue-votes', { detail: { warmed: true } })); } catch (e) {}
    }
  }
  function ledgerPending() { return _warmWait > 0; }

  // ── WAS THE ROLL-CALL READ CLIPPED? ─────────────────────────────────
  // The one honest failure of this fetch that arrives looking like a success.
  // `pending` covers a read still on the wire and `cold` covers members not asked
  // for yet, but a TRUNCATED batch is neither: it came back, it came back clean,
  // and it came back short because the read hit a row cap. Every figure built from
  // it is a real count of real rows, and every one of them is low — with nothing
  // in the payload the pane sees to say so.
  //   BORROWED, NOT DERIVED. The flag belongs to the module that made the request,
  // and it is read back off that module rather than re-inferred from row counts
  // here, because a count cannot tell a clipped read from a quiet key: an issue
  // with four roll calls and an issue clipped at four look identical from this
  // side. Guarded and optional so an old cached issue-view, or none at all, reads
  // false and the pane simply says nothing extra.
  function ledgerTrunc() {
    var V = window.PDXIssueView;
    try {
      if (V && fn(V.votesTruncated)) return !!V.votesTruncated();
    } catch (e) { /* fall through */ }
    return false;
  }
  // …and its sentence, which is the ranking's own. See the note over TRUNC_NOTE in
  // issue-view.js: one condition, one wording, so the desk and the ranking cannot
  // end up describing the same cap in two ways a reader has to reconcile. The
  // fallback is the same sentence, for the case where the export is missing.
  function truncNote() {
    var V = window.PDXIssueView;
    try {
      if (V && fn(V.truncNote)) {
        var t = V.truncNote();
        if (t) return String(t);
      }
    } catch (e) { /* fall through */ }
    return 'The vote read hit its row limit, so some roll calls are not counted here yet.';
  }

  // ── ONE ACT'S DIRECTION ON THIS KEY ───────────────────────────────────────
  // For the measure rows only, and through the engine's own function — the same
  // _voteEffectiveSupport the direction index uses, including its procedural
  // inversion, so a Nay on a motion to table reads here exactly as it reads
  // there. true → advanced it, false → cut against it, null → took no side.
  // No second rule about what a vote means lives in this file.
  function actSide(item, key) {
    var m = null;
    ((item && item.issues) || []).forEach(function (g) {
      if (!m && g && g.issueKey === key) m = g;
    });
    if (!m) return undefined;
    var eff;
    try {
      if (!fn(window._voteEffectiveSupport)) return undefined;
      eff = window._voteEffectiveSupport(item, m.supportMeaning);
    } catch (e) { return undefined; }
    return (eff === null || typeof eff === 'undefined') ? null : !!eff;
  }
  // ── A STATED POSITION AGAINST THE BAND IT LANDED IN ───────────────────────
  // `direction` is the curated stance's own number, minted in consistency.js's
  // row model off the stance key: +1 supports, -1 opposes, 0 stated as mixed,
  // null nothing stated. This compares it to the index's own tone and returns
  // true only when the two are on file and disagree. It infers nothing in either
  // direction: no stance is read out of a record, and no record is re-read from a
  // stance. A 0 or a null answers false, because "no direction stated" is not a
  // disagreement.
  //   THE TONE, NOT THE BAND, and the difference matters. A thin one-sided run
  // bands as `thin` — it is too little to lean on — while the chip on the row
  // still reads "Thin opposes", because the index does publish a side for it. A
  // stated Supports over that chip is a disagreement a reader can see with their
  // own eyes, and counting only the two deep bands would have reported it as
  // nothing at all. `directional` is the gate instead: a split read has no side
  // to disagree with, and neither does an unread row.
  function crossRead(x) {
    if (!x || !x.said || !x.directional) return false;
    var st = x.row && x.row.stance;
    var d = (st && typeof st.direction === 'number') ? st.direction : null;
    if (d === null || d === 0) return false;
    if (x.tone === 'support') return d < 0;
    if (x.tone === 'oppose') return d > 0;
    return false;
  }
  // PROPERTY_TAX ON THE ISSUE FILE (Colt's small fix, Dec 10, 2026). property_tax
  // is filed under prop_tax and has no mapping rows of its own, so this ledger
  // listed nobody while /i/prop_tax lists the Utah property tax record. The
  // issue-records read now returns that record for property_tax, marked
  // `viaParent`. The ledger reads each person's FULL member record, though, and
  // the profile fallback there borrows the parent only for a person with a
  // property_tax stance. On this ledger only, and for this one key only, a person
  // with no property_tax row of their own is read on prop_tax instead, and their
  // prop_tax acts are copied onto property_tax with the same `viaParent` mark the
  // profile fallback uses. Profiles, scoring and every other key are untouched.
  var LEDGER_PARENT_READ = { property_tax: 'prop_tax' };
  function ledgerParentOf(key) {
    var par = LEDGER_PARENT_READ[key] || '';
    if (!par) return '';
    try {
      var e = window.ISSUE_MAP && window.ISSUE_MAP[key];
      return (e && e.parent === par) ? par : '';
    } catch (e2) { return ''; }
  }
  function borrowFromParent(items, key, par) {
    var out = [];
    (items || []).forEach(function (it) {
      if (!it || !it.issues) return;
      var ms = it.issues.filter(function (m) { return m && m.issueKey === par; });
      if (!ms.length) return;
      out.push(Object.assign({}, it, {
        issues: ms.map(function (m) { return Object.assign({}, m, { issueKey: key, viaParent: par }); })
      }));
    });
    return out;
  }
  function itemsOn(pid, key) {
    var own = [];
    try {
      own = fn(window._pdxRecordIssueItems) ? (window._pdxRecordIssueItems(pid, key) || []) : [];
    } catch (e) { own = []; }
    var par = ledgerParentOf(key);
    if (!par) return own;
    var onOwn = own.some(function (it) {
      return it && it.issues && it.issues.some(function (m) { return m && m.issueKey === key && !m.viaParent; });
    });
    if (onOwn) return own;
    var borrowed = [];
    try {
      var V = window.PDXVotingRecord;
      var recs = (V && fn(V.memberRecords)) ? V.memberRecords(pid) : null;
      borrowed = borrowFromParent(recs, key, par);
    } catch (e3) { borrowed = []; }
    return borrowed.length ? borrowed : own;
  }
  // Instrument identity, in the same shape voting-record.js and stance-helpers.js
  // both use, so "the same bill" means one thing across the three layers.
  function measureKey(it) {
    if (!it) return '';
    if (it.measureId != null && it.measureId !== '') return 'm:' + it.measureId;
    var n = String(it.number || it.title || '').trim().toLowerCase();
    return n ? 'n:' + n : '';
  }

  // ── MEASURES ON FILE THAT MAP HERE ────────────────────────────────────────
  // Two sources, unioned, because they answer two halves of the same question and
  // neither is complete on its own. The measure index knows every measure whose
  // curation maps it to this key — including the ones nobody in the printed slice
  // has an act on — and the warm records know which acts the people on this ledger
  // actually took. A measure in the index with no act beside it prints its number,
  // its title and its PRIMARY-vs-provision label and says nothing about anyone.
  //   PRIMARY vs PROVISION IS A LABEL ON THE BILL. It is printed because a reader
  // deserves to know whether the measure was about this issue or merely carried it,
  // and it is consulted by nothing: no count, band or order on this pane reads it.
  // ── ONE INSTRUMENT, ONE ROW ON THE FACE ───────────────────────────────────
  // WHAT WAS WRONG. The union slotted a measure under whatever identity its source
  // gave it — the index's measureId, or a warm record's bill number — so one bill
  // could print twice on one key: once as the index's row, once as the row a
  // member's act arrived on. H.R. 1 did exactly that on climate_action, and
  // H.J.Res. 88 and H.J.Res. 89 did it too. Two cards, one instrument, and the tap
  // on each opened the SAME door, because a measure card opens
  // pdxDoor1Bill(number, sitting) and nothing else. A twin row is not a
  // distinction; it is the same bill asked twice.
  //   SO THE FACE IS KEYED ON THE NUMBER — the identity that door already takes.
  // Both appearances fold into one row: the acts unite, the strongest label wins,
  // the more informative of the two titles is kept, and where the two appearances
  // DISAGREE about the label the surviving card says so on itself ("also on file as
  // a provision") rather than standing a second row up beside it.
  //   A NUMBER-LESS SLOT FOLDS WITH NOTHING. "No number" is not an identity two
  // rows can share, and a card with no number carries no door either — so it keeps
  // its own row-level id and is never merged into a neighbour on a guess.
  function faceKey(id, number) {
    var n = String(number || '').trim().toLowerCase();
    return n ? 'f:' + n : id;
  }
  // The more informative of the titles an instrument arrived with. A record row
  // often carries no title beyond its own number while the index carries the real
  // one, so a fold must not let "H.J.Res. 88" win over "Congressional disapproval
  // of the EPA waiver…". Nothing is composed here: every candidate is a string one
  // of the two sources published.
  function faceTitle(s) {
    var n = String(s.number || '');
    for (var i = 0; i < s.titles.length; i++) {
      if (s.titles[i] && s.titles[i] !== n) return s.titles[i];
    }
    return s.titles.length ? s.titles[0] : '';
  }
  function ledgerMeasures(rows, key) {
    var byKey = {}, order = [];
    function slot(id, number, title, sit, rat) {
      if (!id) return null;
      var fid = faceKey(id, number);
      if (!byKey[fid]) {
        // `sit` is the sitting the number is an address IN. Carried on the folded
        // face because the two appearances of one instrument are the same
        // instrument in the same sitting — the fold is keyed on the number — and a
        // card that dropped it would hand the panel a number that repeats every
        // session. First non-empty wins: the index card and the record row spell
        // it in different fields and only one of them may be present.
        byKey[fid] = { id: fid, number: number || '', title: '', titles: [], sit: sit || '',
          apps: 0,
          // PROCEDURAL IS THE ITEM'S OWN FLAG, not a reading of the title. It is
          // set from `isProcedural` on the acts on file — the same flag that puts
          // the "Procedural" pill on a dossier row — and `subst` is its opposite,
          // off the same acts. Neither gates a vote: a procedural measure bands
          // its voters exactly as any other measure does and keeps its own label.
          proc: false, subst: false, procOnly: false,
          // THE WHY, EXACTLY AS THE MAPPING WROTE IT. `rat` is the rationale on
          // the measure→issue row for THIS key and nothing else: no summary, no
          // composition, no reading of the title. It is carried onto the folded
          // face for the same reason `sit` is — the two appearances of one
          // instrument are one mapping — and first non-empty wins because only
          // one of the two sources has it. The static bills index carries no
          // rationale at all, so a measure this ledger only knows from the index
          // arrives with '' and the card says so in words rather than printing a
          // bare number. Cleaning and clipping happen once, at the card.
          rat: '',
          seen: false, adv: [], opp: [], none: [] };
        order.push(fid);
      }
      var s = byKey[fid];
      s.apps++;
      if (!s.number && number) s.number = number;
      if (!s.sit && sit) s.sit = sit;
      if (!s.rat && rat) s.rat = String(rat);
      if (title && s.titles.indexOf(title) < 0) s.titles.push(title);
      return s;
    }
    // ONE NAME PER SIDE PER INSTRUMENT. Two rolls on one bill are two acts and one
    // person, and a "who voted on it" line that named them twice would read as two
    // people. Nothing is dropped by this: both acts are still in that person's
    // dossier, which is where the tap on their row goes.
    function addName(list, name) {
      if (!name || list.indexOf(name) >= 0) return;
      list.push(name);
    }
    measures().forEach(function (b) {
      if (!b) return;
      var keys = (b.issueKeys || []).filter(Boolean);
      if (b.primaryIssue && keys.indexOf(b.primaryIssue) < 0) keys = keys.concat([b.primaryIssue]);
      if (keys.indexOf(key) < 0) return;
      slot(b.measureId != null && b.measureId !== '' ? 'm:' + b.measureId
        : (b.number ? 'n:' + String(b.number).toLowerCase() : ''),
        b.number, b.title || b.shortTitle || '', billSitOf(b));
    });
    (rows || []).forEach(function (r) {
      itemsOn(r.pid, key).forEach(function (it) {
        var side = actSide(it, key);
        if (typeof side === 'undefined') return;
        var m = null;
        (it.issues || []).forEach(function (g) { if (!m && g && g.issueKey === key) m = g; });
        var s = slot(measureKey(it), it.number || '', it.title || '',
          billSitOf(it), m && m.rationale);
        if (!s) return;
        if (m && m.viaParent) s.viaParent = m.viaParent;
        // The measure's own side on this key, off the mapping (never off how
        // the votes split). Two mappings that disagree read as both sides.
        var mm = m;
        try { if (fn(window._pdxIssueMapping)) mm = window._pdxIssueMapping(it, key) || m; } catch (eM) { mm = m; }
        var mean = mm ? String(mm.supportMeaning || '') : '';
        if (mean) s.meaning = (s.meaning && s.meaning !== mean) ? 'both_sides' : mean;
        s.key = key;
        if (!s.status && it.status) s.status = String(it.status);
        if (!s.measureType && it.measureType) s.measureType = String(it.measureType);
        if (!s.chamber && it.chamber) s.chamber = String(it.chamber);
        if (it.execAction && it.actionClass === 'signed_law') { if (!s.status) s.status = 'enacted'; }
        else if (it.execAction && it.actionClass === 'vetoed_law') { if (!s.status) s.status = 'vetoed'; }
        else if (it.execAction) s.exec = true;
        s.seen = true;
        if (it.isProcedural) s.proc = true; else s.subst = true;
        addName(side === true ? s.adv : side === false ? s.opp : s.none, r.name);
      });
    });
    return order.map(function (id) {
      var s = byKey[id];
      s.title = faceTitle(s);
      // FLOOR MACHINERY ONLY, AND THE TEST IS "EVERY ACT", NOT "ANY ACT". A bill
      // with a substantive floor vote AND a motion to table is not a procedural
      // measure — it is a measure that also had machinery on it, and filing it
      // under machinery would demote a vote that counted. So this is true only
      // where every act on file for the instrument was machinery, which is the
      // same comparison the locked procedural_gate sentence makes one level up. A
      // measure nobody on this ledger acted on has no acts to classify and is
      // never called procedural.
      s.procOnly = !!(s.seen && s.proc && !s.subst);
      return s;
    });
  }

  // ── THE MEASURE LIST IS BANDED BY THE LABEL ON THE CARD ───────────────────
  // WHAT WAS WRONG. One long column. climate_action files the CRA disapprovals,
  // the amendments, the two packages and the standalone bills into a single list,
  // so a reader who wants to know WHAT WAS ON THE TABLE has to read every card to
  // discover that most of them were the same kind of thing. The people list above
  // had exactly this problem and was given bands; this is that fix, on the other
  // half of the same pane.
  //
  // THE BANDS ARE THE LABEL THE CARD ALREADY WORE, and they PARTITION: every
  // instrument is in exactly one of them, so the three counts on the headings add
  // up to the headline the census prints and a reader can check them by counting
  // cards. That is the whole reason the procedural band tests "every act was
  // machinery" rather than "any act was" — see the wall over procOnly. A card in
  // the procedural band still wears its own PRIMARY or provision tag, because the
  // label is a fact about the bill and a band is only where the list files it.
  //
  // AND NO BAND IS A STRONGER READING THAN ANOTHER. The order inside a band is
  // the order the union produced — the index first, then the ones an act
  // discovered — and nothing here re-sorts, re-labels or re-reads a measure.
  // Every vote in every band counts.
  var MEAS_CAP = 4;      // cards shown per band before the remainder folds
  var MEAS_BANDS = [
    { id: 'all', lb: 'measures',
      note: 'Every measure mapped to this issue counts the same. It is a count of the mapping, ' +
        'not a reading of anybody’s vote.' },
    { id: 'procedural', lb: 'procedural',
      note: 'Everything on file for these was floor machinery — a motion, a cloture ' +
        'vote, an amendment call. The vote still counts.' }
  ];
  function cap1(t) { t = String(t == null ? '' : t); return t.charAt(0).toUpperCase() + t.slice(1); }
  function measBandOf(m) {
    if (!m) return '';
    if (m.procOnly) return 'procedural';
    return 'all';
  }
  function measBandAnchor(key, id) {
    var a = measAnchor(key);
    return (a && id) ? a + '-' + id : '';
  }
  function measureBands(ms) {
    var out = [], at = {};
    MEAS_BANDS.forEach(function (b) {
      at[b.id] = out.length;
      out.push({ id: b.id, lb: b.lb, note: b.note, rows: [] });
    });
    (ms || []).forEach(function (m) {
      var id = measBandOf(m);
      if (!id) return;
      out[at[id]].rows.push(m);
    });
    return out.filter(function (b) { return b.rows.length > 0; });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // HOW THIS ISSUE WAS TESTED  ·  the process behind the bands
  // ══════════════════════════════════════════════════════════════════════════
  // WHAT WAS MISSING. A settled key prints five bands and a measure list, and
  // between them they answer "who moved this" without ever answering "what was
  // there to move". Two keys with identical band figures can have arrived there
  // by completely different routes — one tested by four standalone resolutions on
  // the floor, the other by a single provision buried in an appropriations
  // package — and a reader given only the bands cannot tell those two files
  // apart. That difference is not a nuance; it is most of what the file means.
  //
  // WHAT THIS IS. Counts of things this pane already prints, sorted into the four
  // questions a reader actually has, and NOT A SCORE. Every integer below is the
  // length of something on file:
  //   · MEASURES. `procedural` is the acts' own isProcedural flag, counted per
  //     measure — the same flag the dossier prints a pill from. No measure is
  //     labelled a main-topic or a rider (owner's call, Dec 14, 2026).
  //   · ACTS. The act mix the formal-pattern index publishes on the row, worded
  //     out of _PDX_ACT_CLASSES so a sponsorship is called a sponsorship. There is
  //     no weight, no strength and no total here — those live in the act layer and
  //     stay there.
  //   · STANCES. How many rows carry a sourced stated position on this key, and
  //     how many of those point the opposite way from the band the record put them
  //     in. Both are comparisons of two facts already on the row — the curated
  //     stance's own `direction` and the index's own band — and neither is a
  //     percentage, a verdict or a re-read. Direction Match is not here, the
  //     word-versus-action verdict is not here, and no stance is inferred from a
  //     record or read out of one.
  //
  // AND THE MENU SENTENCE IS QUOTED, NEVER COMPOSED. Where the whole file was only
  // ever tested inside larger measures, or only ever as floor machinery, the words
  // for saying so are locked in consistency.js's _MENU table and are asked for by
  // key. Nothing here may author a sentence about the calendar: the banned list
  // over _MENU_AVOID — evasion verbs, party framing, named scheduling offices —
  // is the reason that vocabulary is locked, and reaching it through say() is how
  // this surface inherits the ban instead of re-earning it.
  // The id the measure list wears, so the letterhead's summary can hand a reader
  // down to the cards instead of reprinting them. Keyed, because two ledgers on
  // one document must not share an id — and published on the census rather than
  // spelled out by the caller, so /i/'s panel never has to know this desk's class
  // names to find the section it is pointing at.
  function measAnchor(key) {
    var k = String(key || '').replace(/[^a-zA-Z0-9_-]/g, '');
    return k ? 'd1-led-meas-' + k : '';
  }
  function actWord(k, n) {
    var C = null;
    try { C = window._PDX_ACT_CLASSES || null; } catch (e) { C = null; }
    var c = C && C[k];
    if (!c) return '';
    return n + ' ' + (n === 1 ? c.one : c.many);
  }
  var _PROC_ACTS = ['floor', 'committee_vote', 'sponsor'];
  // The locked phrasing for a whole key, or null. Two conditions, in the menu's
  // own ORDER, each one a comparison of counts printed above it:
  //   · provision_only — measures on file, and not one of them was about this
  //     issue. The locked phrase says "Only tested as a provision", and that is
  //     exactly what an empty PRIMARY column means.
  //   · procedural_gate — every measure anyone on this ledger has an act on was
  //     floor machinery. Same comparison the row-level refusal uses, one level up.
  // no_vehicle stays unwired here for the reason it is unwired everywhere else:
  // it is a claim about a chamber's calendar, and nothing here counts a chamber.
  function ledgerMenu(t) {
    var M = null;
    try { M = window.PDXConsistency && window.PDXConsistency.menu; } catch (e) { M = null; }
    if (!M) return null;
    var want = '';
    // THE LABEL TALLY, NOT THE BAND ONE. Whether curation ever called a measure
    // on this key PRIMARY is a question about the bills; which band the list
    // filed them in is a question about the acts. A PRIMARY measure whose only
    // acts were machinery bands under `procedural` and must still stop this
    // sentence, because "only tested as a provision" would then be untrue.
    if (t.mSeen > 0 && t.mProc >= t.mSeen) want = 'procedural_gate';
    if (!want) return null;
    var order = M.ORDER || [];
    if (order.length && order.indexOf(want) < 0) return null;
    var say = null;
    try { if (fn(M.say)) say = M.say(want); } catch (e) { say = null; }
    if (!say) say = (M.PHRASES || {})[want] || null;
    if (!say || !say.lb) return null;
    return { key: want, lb: String(say.lb), note: String(say.note || '') };
  }
  function ledgerProcess(rows, ms, key) {
    // `mAll`/`mProc` are the BANDS the list below files the measures into, and
    // the two partition — every measure is in exactly one, so they add up to
    // `mTotal` and a reader can check them by counting cards.
    var t = { mTotal: 0, mAll: 0, mProc: 0, mSeen: 0 };
    (ms || []).forEach(function (m) {
      if (!m) return;
      t.mTotal++;
      var bid = measBandOf(m);
      if (bid === 'procedural') t.mProc++;
      else t.mAll++;
      if (m.seen) t.mSeen++;
    });
    var mb = measureBands(ms);
    var mix = { floor: 0, committee_vote: 0, sponsor: 0 };
    var said = 0, crossed = 0;
    (rows || []).forEach(function (r) {
      var m = r.mix || null;
      if (m) _PROC_ACTS.forEach(function (k) { mix[k] += (m[k] || 0); });
      if (r.said) said++;
      if (r.cross) crossed++;
    });
    var acts = [];
    _PROC_ACTS.forEach(function (k) {
      if (!mix[k]) return;
      var lb = actWord(k, mix[k]);
      if (lb) acts.push({ k: k, n: mix[k], lb: lb });
    });
    return {
      measures: { total: t.mTotal, procedural: t.mProc, id: measAnchor(key),
                  // THE BANDS, AS THE HEADINGS PRINT THEM, each with the anchor it
                  // wears. Published rather than spelled out by the reader for the
                  // same reason the section's own id is: the file's letterhead must
                  // be able to hand a reader to the band a figure is about without
                  // ever naming this desk's markup.
                  bands: mb.map(function (b) {
                    return { id: b.id, lb: b.lb, n: b.rows.length,
                             at: measBandAnchor(key, b.id) };
                  }) },
      acts: acts,
      menu: ledgerMenu(t),
      stances: { said: said, crossed: crossed }
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // OPENING A SLICE  ·  the filter row above the bands
  // ══════════════════════════════════════════════════════════════════════════
  // WHAT WAS WRONG. A settled key is a phone book. climate_action files 528
  // readable rows into five bands, and the honest ones — the 49 who advanced it,
  // the 55 who cut against it — are findings a reader cannot reach without
  // scrolling past 392 rows that are on file and too thin to lean on. The bands
  // are the right partition and the previews are the right default; what was
  // missing is a way to ASK the list a question.
  //
  // WHAT THIS IS, AND WHAT IT REFUSES TO BE:
  //   · IT IS A VIEW, NOT A SECOND CENSUS. Every chip's integer is the length of
  //     a list this pane already printed, counted off the same rows in the same
  //     bands. A chip at zero is not printed at all, because a chip that filters
  //     to an empty list is an invitation to a dead end.
  //   · IT DOES NOT RE-SORT, RE-BAND OR RE-READ. Direction narrows to one band
  //     and the other bands close in place; vehicle, chamber and name narrow
  //     inside whatever is open. The order inside a band never changes, because
  //     continuing or narrowing a list must not silently re-sort it — the same
  //     rule the band overflow was written under.
  //   · THE ROWS STAY IN THE DOM. Narrowing hides; it does not rebuild. So a
  //     find-in-page still lands, a deep link to a row id still resolves, an
  //     open dossier's return pill still finds the row it came from, and the
  //     builder's output is byte-for-byte the same string with a slice active as
  //     without one. There is no filtered build to drift from the desk's build,
  //     because there is no filtered build.
  //   · NO PARTY CHIP. NO SORT CONTROL. Not by Direction Match, not by a
  //     word-versus-action ranking, not by donations and not by likes. This desk
  //     files by what the formal record did, and a control that re-files it by
  //     anything else is the framing the whole pane exists to refuse.
  //   · AND EACH BAND KEEPS ITS OWN FOLD. Opening one band's remainder leaves
  //     every other band folded, because they are separate controls and always
  //     were.
  var SLICE_DIR = { advanced: 'Advanced', against: 'Cut against', both: 'Ran both ways',
                    thin: 'Too thin', none: 'No side' };
  var SLICE_CH  = [{ v: 'senate', lb: 'U.S. Senate' },
                   { v: 'house',  lb: 'U.S. House' },
                   { v: 'state',  lb: 'State' }];
  function sliceCounts(rows, bands) {
    var dir = [];
    (bands || []).forEach(function (b) {
      if (!b || !b.rows.length) return;
      dir.push({ v: b.id, lb: SLICE_DIR[b.id] || b.lb, n: b.rows.length });
    });
    function tally(list, field) {
      var out = [];
      list.forEach(function (o) {
        var n = 0;
        (rows || []).forEach(function (r) { if (r[field] === o.v) n++; });
        if (n) out.push({ v: o.v, lb: o.lb, n: n });
      });
      return out;
    }
    return { dir: dir, ch: tally(SLICE_CH, 'ch') };
  }

  // The live slice: one key's, one axis each, and DROPPED the moment the key
  // changes — so leaving climate_action and opening lands_preserve does not
  // arrive pre-filtered by a chip the reader pressed on a different issue. Not
  // remembered per key, which would be the same trap with a longer fuse: a
  // reader who comes back to a file they sliced last week and finds two thirds
  // of it missing has been shown a smaller record without being told.
  //   State, not markup: nothing below is read by any builder, which is what
  // keeps the two doors one paint.
  var _sl = { key: '', dir: '', ch: '', q: '' };
  function sliceOn() { return !!(_sl.dir || _sl.ch || _sl.q); }
  function sliceFor(key) {
    var k = String(key || '');
    if (_sl.key !== k) { _sl.key = k; _sl.dir = ''; _sl.ch = ''; _sl.q = ''; }
    return _sl;
  }
  function sliceWords() {
    var w = [];
    if (_sl.dir) w.push(SLICE_DIR[_sl.dir] || _sl.dir);
    SLICE_CH.forEach(function (o) { if (o.v === _sl.ch) w.push(o.lb); });
    if (_sl.q) w.push('name contains \u201c' + _sl.q + '\u201d');
    return w.join(' · ');
  }
  function chipHtml(kind, o, on) {
    return '<button type="button" class="d1-led-chip' + (on ? ' is-on' : '') + '"' +
      ' data-pdx-sl="' + esc(kind) + '" data-pdx-sv="' + esc(o.v) + '"' +
      ' aria-pressed="' + (on ? 'true' : 'false') + '"' +
      ' onclick="return window.pdxDoor1Slice(\'' + jsq(kind) + '\',\'' + jsq(o.v) + '\')">' +
      esc(o.lb) + ' <span class="d1-led-cn">' + o.n + '</span></button>';
  }
  function chipGroup(kind, label, list) {
    if (!list.length) return '';
    return '<div class="d1-led-cg" role="group" aria-label="' + esc(label) + '">' +
      '<span class="d1-led-cgl">' + esc(label) + '</span>' +
      list.map(function (o) { return chipHtml(kind, o, false); }).join('') +
    '</div>';
  }
  // EVERY CHIP PAINTS UNPRESSED. The pressed state is put on by applySlice on the
  // tick after the mount, off the same state the rows are narrowed by, so the
  // chips and the list cannot report different slices — and so this string does
  // not change when a chip is pressed.
  function sliceHtml(led) {
    var c = led.slice || null;
    if (!c) return '';
    var groups = chipGroup('dir', 'Direction', c.dir) +
                 chipGroup('ch', 'Chamber', c.ch);
    if (!groups) return '';
    sliceFor(led.key);
    sliceSoon();
    var busy = ledgerBusy(led);
    return '<div class="d1-led-slice" data-pdx-slice="' + esc(led.key) + '"' +
      // ONE FLAG, READ ONLY BY THE CAPTION. `sliceBox` runs over the DOM a tick
      // after the mount and has no ledger to ask, so the paint tells it whether
      // the rows it is counting were the whole readable set or the arrived part
      // of one. It carries no figure of its own — the denominator the caption
      // prints is still the number of rows on screen, counted off the screen.
      (busy ? ' data-pdx-slice-part="1"' : '') + '>' +
      '<p class="d1-led-sl">Open a slice of this list. The counts are the lists below — ' +
        'nothing here re-reads a record, re-orders a band or changes a reading.</p>' +
      // ── WHILE THE READ IS OUT, A CHIP COUNTS THE SCREEN ───────────────
      // Chips are built from the rows this pane printed, and a direction with
      // nobody behind it gets no chip at all — which is right, because a chip
      // that filters to an empty list is a control that lies. But while the read
      // is out, "no chip" would teach the reader a finding it is not entitled to:
      // that nobody advanced this. So the absence is explained here rather than
      // papered over with a zero-count chip nobody can press.
      (busy
        ? '<p class="d1-led-slpart">These chips count the rows on screen' +
            (led.people ? ' — ' + led.people + ' of them' : '') + ', not the key' +
            (led.cold ? ': ' + led.cold + ' more ' +
              (led.cold === 1 ? 'record has' : 'records have') + ' not come back yet' : '') +
            '. A direction with no chip is one no arrived row is in — not a finding ' +
            'that nobody advanced it.</p>'
        : '') +
      groups +
      '<div class="d1-led-cg">' +
        '<label class="d1-led-nml" for="d1-led-nm">Name</label>' +
        '<input type="search" class="d1-led-nm" id="d1-led-nm" autocomplete="off"' +
          ' placeholder="Filter by name" data-pdx-sl="q"' +
          ' oninput="return window.pdxDoor1Slice(\'q\', this.value)">' +
        '<button type="button" class="d1-led-clear" hidden' +
          ' onclick="return window.pdxDoor1Slice(\'clear\', \'\')">Clear the slice</button>' +
      '</div>' +
      '<p class="d1-led-sn" role="status" aria-live="polite"></p>' +
    '</div>';
  }

  // ── APPLYING IT · hide, never rebuild ─────────────────────────────────────
  // The whole slice is this function. It walks the rows the builder printed,
  // hides the ones outside the slice, closes a band whose rows are all hidden,
  // and restates each band's own count so a heading never claims rows the reader
  // cannot see. Every original figure is stashed on the element the first time it
  // is touched, so clearing the slice restores the desk's own wording exactly
  // rather than recomputing a second version of it.
  //   NAMED HOSTS, NOT A DOCUMENT SWEEP. This module is not allowed to reach the
  // document by selector: it owns four surfaces and collapses nothing else, and
  // scripts/test-door-one-collapse.mjs holds that wall on this file's source
  // rather than on a paint. The slice needs no exception to it. One builder's
  // string is mounted in exactly two places — the desk's own body and the file
  // panel's ledger at /i/<key> — so both are named by id here and every walk
  // below starts inside whichever of them this page has. A third mount would
  // have to be added to this list, on purpose, in the open.
  var SLICE_HOSTS = [BODY_ID, 'pdx-issue-file-ledger'];
  function sliceApply() {
    for (var h = 0; h < SLICE_HOSTS.length; h++) {
      var host = null;
      try { host = document.getElementById(SLICE_HOSTS[h]); } catch (e) { host = null; }
      if (!host || !host.getElementsByClassName) continue;
      var boxes = host.getElementsByClassName('d1-led-slice');
      // getElementsByClassName is live and sliceBox does touch a class (the chips'
      // is-on), so the boxes are copied out before any of them is walked.
      var list = [];
      for (var i = 0; i < boxes.length; i++) list.push(boxes[i]);
      for (var j = 0; j < list.length; j++) sliceBox(list[j]);
    }
  }
  function keep0(el, attr, txt) {
    if (!el) return '';
    var v = el.getAttribute(attr);
    if (v === null) { v = txt; el.setAttribute(attr, v); }
    return v;
  }
  function sliceBox(box) {
    var root = box.parentNode;
    if (!root) return;
    var s = sliceFor(box.getAttribute('data-pdx-slice') || '');
    var on = sliceOn();
    var rows = root.getElementsByClassName('d1-led-p');
    var shown = 0, all = 0;
    for (var i = 0; i < rows.length; i++) {
      var li = rows[i];
      all++;
      var ok = (!s.dir || (li.getAttribute('data-pdx-led-band') || '') === s.dir) &&
               (!s.ch  || (li.getAttribute('data-pdx-led-ch')   || '') === s.ch) &&
               (!s.q   || (li.getAttribute('data-pdx-led-nm')   || '').indexOf(s.q) >= 0);
      li.hidden = !ok;
      if (ok) shown++;
    }
    // Each band restates its own count, and closes when nothing in it survives.
    var bands = root.getElementsByClassName('d1-led-band');
    for (var b = 0; b < bands.length; b++) sliceBand(bands[b], on);
    // …and so does the fold over the thin end, which is a band of bands.
    var tails = root.getElementsByClassName('d1-led-tail');
    for (var t = 0; t < tails.length; t++) {
      var inner = tails[t].getElementsByClassName('d1-led-band'), live = 0;
      for (var j = 0; j < inner.length; j++) if (!inner[j].hidden) live++;
      tails[t].hidden = (inner.length > 0 && !live);
    }
    // The chips, off the same state the rows were narrowed by.
    var chips = box.getElementsByClassName('d1-led-chip');
    for (var c = 0; c < chips.length; c++) {
      var k = chips[c].getAttribute('data-pdx-sl') || '';
      var hit = !!(s[k] && s[k] === chips[c].getAttribute('data-pdx-sv'));
      chips[c].setAttribute('aria-pressed', hit ? 'true' : 'false');
      if (hit) chips[c].classList.add('is-on'); else chips[c].classList.remove('is-on');
    }
    try { applyAllBuckets(); } catch (eB) {}
    var clr = box.querySelector('.d1-led-clear');
    if (clr) clr.hidden = !on;
    var nm = box.querySelector('.d1-led-nm');
    if (nm && nm.value !== s.q && document.activeElement !== nm) nm.value = s.q;
    var say = box.querySelector('.d1-led-sn');
    if (say) {
      // "Of the rows on screen", pinned. `all` is the number of rows this pane
      // printed — never the number of people on the key — and while a read is
      // out those two are different numbers, so the denominator names itself.
      var part = box.getAttribute('data-pdx-slice-part');
      say.textContent = on
        ? (sliceWords() + ' — ' + shown + ' of ' + all + ' ' +
           (all === 1 ? 'row' : 'rows') +
           (part
             ? ' on screen. The rest of the record is still being read; everything ' +
               'else is still on file.'
             : ' shown. Everything else is still on file.'))
        : '';
    }
  }
  function sliceBand(sec, on) {
    var live = 0, more = 0;
    var rows = sec.getElementsByClassName('d1-led-p');
    for (var i = 0; i < rows.length; i++) if (!rows[i].hidden) live++;
    var det = sec.querySelector('.d1-led-more');
    if (det) {
      var hid = det.getElementsByClassName('d1-led-p');
      for (var j = 0; j < hid.length; j++) if (!hid[j].hidden) more++;
      var sum = det.querySelector('.d1-led-msum');
      var t0 = keep0(sum, 'data-pdx-t0', sum ? sum.textContent : '');
      if (sum) sum.textContent = on ? (more + ' more in this band — same reading, same order') : t0;
      det.hidden = (hid.length > 0 && !more);
    }
    var bn = sec.querySelector('.d1-led-bn');
    var n0 = keep0(bn, 'data-pdx-n0', bn ? bn.textContent : '');
    if (bn) bn.textContent = on ? String(live) : n0;
    sec.hidden = (rows.length > 0 && !live);
    // The band's closed drawer goes with it, and its summary count follows the
    // band's own count while a slice is on.
    var fold = sec.parentNode;
    if (fold && fold.classList && fold.classList.contains('d1-led-bfold')) {
      fold.hidden = sec.hidden;
      var fbn = fold.querySelector('.d1-led-bfsum .d1-led-bn');
      if (fbn && bn) fbn.textContent = bn.textContent;
    }
  }
  // ONE PASS PER PAINT, on the tick after the mount. The builder hands back a
  // string; the string is in the DOM one turn later, whichever door mounted it.
  // Deduped, so three repaints in one turn are one pass.
  var _slSoon = 0;
  function sliceSoon() {
    if (_slSoon) return;
    _slSoon = 1;
    try {
      setTimeout(function () { _slSoon = 0; try { sliceApply(); } catch (e) {} }, 0);
    } catch (e) { _slSoon = 0; }
  }

  // ── THE LEDGER MODEL ──────────────────────────────────────────────────────
  // Pure apart from the warm-cache reads it delegates. Every integer below is a
  // count of rows this pane prints, so the census and the bands cannot disagree.
  function sideCount(x, field, word) {
    if (!x) return 0;
    var pat = x.pat || null;
    var v = pat && pat[field] != null ? pat[field] : (x[field] != null ? x[field] : null);
    if (v != null && isFinite(Number(v))) return Number(v);
    var t = String(x.counts || (pat && (pat.sideCounts || pat.counts)) || '');
    var m = t.match(new RegExp('(\\d+)\\s+' + word));
    return m ? parseInt(m[1], 10) : 0;
  }

  function issueLedger(core, focusKey) {
    var key = focusKey || '';
    var F = fpi();
    if (!F || !key) return null;
    // The bundle is the caller's if it has one. It usually does — the pane hands
    // over the target it already resolved. Where it does not, the key resolves
    // itself, so a ledger can be asked for by key alone and answers the same way.
    if (!core) { try { core = (resolveIssue(key) || {}).core || null; } catch (e) { core = null; } }
    var people = issuePeople(core, key);
    if (people === null) return null;
    var BASE = '';
    try { BASE = String(window._PDX_ALIGN_BASE_TAG || ''); } catch (e) { BASE = ''; }

    var rows = [], cold = 0;
    people.forEach(function (p) {
      if (!p || !p.id) return;
      if (!recordWarm(p.id)) { cold++; return; }
      var x = null;
      try { x = F.rowFor(p.id, key); } catch (e) { x = null; }
      // See PROPERTY_TAX ON THE ISSUE FILE above: no row of its own, read the parent's.
      var rowPar = ledgerParentOf(key);
      var rowVia = '';
      if (!x && rowPar) {
        try { x = F.rowFor(p.id, rowPar); } catch (e4) { x = null; }
        if (x) rowVia = rowPar;
      }
      if (!x) return;
      var band = '';
      try { band = F.band(x) || ''; } catch (e) { band = ''; }
      if (!band) return;
      // A BORROWED ROW MAKES NO SIDE CLAIM. The parent's row read the parent's
      // record; on this key the person said nothing, so the row sits in the
      // neutral "On file, no side read" band with a muted chip.
      if (rowVia) band = 'none';
      // The pattern chip, assembled exactly as the person file's formal brief
      // assembles it: the index's label, then the tally it published, then the
      // acts that took no side. `sideCounts` is the split brief's own field — a
      // shallow split withholds `counts` on every chip, and a heading that has
      // already said the record ran both ways is owed the two integers.
      var pat = x.pat || null;
      var n = (x.counts || (pat && pat.sideCounts) || '');
      if (x.noSideCount) n += (n ? ' · ' : '') + x.noSideCount;
      rows.push({
        pid: p.id,
        name: p.name || p.id,
        office: p.sub || '',
        band: band,
        label: rowVia ? 'On file, no side read' : (x.patLabel || ''),
        tally: rowVia ? '' : n,
        tone: rowVia ? 'muted' : (x.tone || 'muted'),
        judged: x.judged || 0,
        held: x.held || 0,
        // The two sides of the tally the row prints ("2 advanced · 7 against"),
        // read off the index's own pattern so the within-band order can lead
        // with the side the band is named for.
        adv: sideCount(x, 'advances', 'advanced'),
        opp: sideCount(x, 'opposes', 'against'),
        // THE FIELDS THE FILTER ROW IS A VIEW OF, reads rather than derivations:
        // the chamber is the roster's own classifier, and the act mix is the
        // index's own field. No count, band, order or sentence above this line
        // reads either of them.
        ch: chamberOf(p.id),
        mix: x.mix || null,
        said: !rowVia && !!x.said,
        // A SOURCED STANCE POINTING THE OTHER WAY, and only where both halves are
        // on file: the curated stance's own +1/-1 direction against the side the
        // index published for the record. Not a verdict, not a percentage, and
        // not the word-versus-action lane — a row with no stated position, a
        // stance curated as explicitly mixed, and a record with no side read all
        // answer false rather than guessing.
        cross: !rowVia && crossRead(x),
        // A STATED POSITION, WHERE ONE REALLY EXISTS. A tag, and only a tag: it
        // is appended after the pattern chip, it is not in any count above, and
        // no band, order or figure on this pane reads it.
        stance: (!rowVia && x.said && x.stance) ? String(x.stance) : '',
        viaParent: rowVia,
        // …and its opposite, marked. A row whose read rests on the record with
        // nothing stated to check it against wears the alignment lane's own
        // record-derived tag. It still feeds nothing.
        base: (!rowVia && !x.said && x.read && BASE) ? BASE : ''
      });
    });

    // THE PARTITION, IN THE INDEX'S FIXED ORDER. Inside a band the deeper record
    // leads, then the wider file, then the name — the person file's own tie-break
    // chain, and every term an integer or a locale compare so two renders of the
    // same data never disagree about the order.
    var bands = [];
    F.LEDGER_BANDS.forEach(function (b) {
      var list = rows.filter(function (r) { return r.band === b.id; });
      list.sort(function (a, c) {
        // "Advanced it" leads with the most advanced acts; "Cut against it"
        // leads with the most acts against. Then the share of judged acts on
        // that side, then the deeper record, then the wider file, then name.
        var side = b.id === 'advanced' ? 'adv' : (b.id === 'against' ? 'opp' : '');
        if (side) {
          if ((a[side] || 0) !== (c[side] || 0)) return (c[side] || 0) - (a[side] || 0);
          var da = (a.adv || 0) + (a.opp || 0), dc = (c.adv || 0) + (c.opp || 0);
          var sa = da ? (a[side] || 0) / da : 0, sc = dc ? (c[side] || 0) / dc : 0;
          if (sa !== sc) return sc - sa;
        }
        if (a.judged !== c.judged) return c.judged - a.judged;
        if (a.held !== c.held) return c.held - a.held;
        return String(a.name || '').localeCompare(String(c.name || ''));
      });
      // YOUR REPS FIRST. When the visitor has saved reps or a location, their
      // own representatives float to the top of this band; the band's own order
      // is kept within the reps and within everyone else (stable partition).
      try {
        var YR = window.PDXYourReps;
        if (YR && typeof YR.prioritize === 'function') list = YR.prioritize(list, function (r) { return r.pid; });
      } catch (eYr) {}
      bands.push({ id: b.id, lb: b.lb, note: b.note, tail: !!b.tail, rows: list });
    });

    var ms = ledgerMeasures(rows, key);
    var by = {};
    bands.forEach(function (b) { by[b.id] = b.rows.length; });
    var tail = bands.filter(function (b) { return b.tail; })
      .reduce(function (n, b) { return n + b.rows.length; }, 0);
    return {
      key: key, label: issueLabel(key),
      people: rows.length, cold: cold, tail: tail,
      by: by, bands: bands,
      measures: ms,
      // Two views of the rows above, both of them counts of rows this pane
      // prints: `slice` is what the filter row offers, `proc` is how the key was
      // tested. Neither is consulted by a band, an order or a sentence.
      slice: sliceCounts(rows, bands),
      proc: ledgerProcess(rows, ms, key),
      pending: ledgerPending(),
      // A read that came back SHORT rather than late. Carried beside `pending` and
      // `cold` because it is the third way this pane's figures can be incomplete,
      // and the only one of the three a reader could not otherwise tell.
      trunc: ledgerTrunc()
    };
  }

  // ── THE CENSUS ────────────────────────────────────────────────────────────
  // Counts, then the partition. No percentage, no share, no grade, and no party
  // anywhere in it — the five band figures sum to the headline by construction,
  // because each is the length of a list printed below.
  // ── THE CRUMB ─────────────────────────────────────────────────────────────
  // Core label → child label, from the family table, printed under the census.
  // It is the sentence that tells a reader where they are: this ledger is one
  // issue, and that issue is filed under one family. Copy only — no count, no
  // share, no order, and it never renames the key it describes.
  function crumbHtml(key) {
    var F = family();
    if (!F || !key) return '';
    var c = null;
    try { c = F.crumb(key); } catch (e) { c = null; }
    if (!c || !c.coreLabel) return '';
    // The crumb takes the child's hue on the whole line, so the family a reader is
    // inside is legible from the colour as well as from the words. Ink only — no
    // fill, because this is a caption under a census and not another control.
    return '<p class="d1-led-crumb"' + skinAttrs(key) + '>' +
      '<button type="button" class="d1-crumb-a" onclick="window.pdxDoor1Issue(\'' +
        jsq(c.core) + '\')">' + esc(c.coreLabel) + '</button>' +
      '<span class="d1-crumb-s" aria-hidden="true">' + esc(F.ARROW || ' \u2192 ') + '</span>' +
      '<span class="d1-crumb-k">' + esc(c.childLabel) + '</span>' +
    '</p>';
  }

  // ── IS A READ STILL OUT? ────────────────────────────────────────────
  // One predicate for the whole pane, and the same one the letterhead's busy
  // gate is written on: `cold` is the people whose record has not come back yet,
  // `pending` is a batch still on the wire. Either one means every figure below
  // is a count of what has ARRIVED, and not a census of the key.
  function ledgerBusy(led) { return !!(led && (led.cold || led.pending)); }

  // ── THE PARTIAL COUNT SAYS SO IN ITS OWN SENTENCE ───────────────────
  // THE DEFECT THIS OWNS. A reader arriving on a cold /i/climate_action was
  // handed "3 people have a readable formal row · 3 cut against" — the grammar
  // of a finished inventory, over a third of one request. The bands under it
  // then read as the shape of the whole key: this issue is three senators who
  // cut against it. That is the same lie as a thin file wearing a finished
  // heading, and the letterhead already refuses to tell it by going integer-free
  // for its process figures while a read is out. This is the people line keeping
  // the same rule: while the read is out the headline may NAME the settled count,
  // and must say in the same breath that it is not the file.
  //   THE GATE IS THE READ, NOT THE SIZE OF THE NUMBER. Once `cold` and
  // `pending` are both 0 the settled wording returns unhedged — including on a
  // key that genuinely holds nobody, or genuinely holds one band. An empty file
  // after a finished read is a finding, and findings are printed straight.
  // ── A MEASURE ALREADY ON THE PAGE OUTRANKS AN ABSENCE ───────────────
  // THE DEFECT THIS OWNS, AND IT WAS LIVE. /i/rural_ag painted "Nothing readable
  // yet · still reading 463" at the top of a page whose own measure list, two
  // inches below and in the SAME frame, printed H.R. 7567 under PRIMARY. The
  // headline reported an emptiness the page itself disproved, because the two
  // halves of this pane are fed by two different reads: the measure list comes off
  // the measure index the moment it is on the document, and the people rows come
  // off a per-member record read that takes hundreds of requests to settle. A
  // count of PEOPLE ROWS STILL IN FLIGHT is not a census of the key, and it may
  // not be spelled as one.
  //   THE RULE IS ONE LINE. With at least one mapped measure on file the headline
  // leads with THAT — the integer ledgerMeasures() already built and the cards
  // below already print — and never with the word for nothing. With no measure on
  // file either, the headline says it is reading and claims nothing at all: the
  // key is not called empty by a read that has not come back.
  //   NOTHING HERE COUNTS ANYTHING. `people`, `cold` and `measures` all arrive on
  // the ledger; this chooses which of them the sentence is about.
  function censusLeadHtml(led) {
    var n = led.people, m = (led.measures || []).length;
    if (n) return '<b>' + n + '</b> readable so far';
    if (m) {
      return '<b>' + m + '</b> measure' + (m === 1 ? '' : 's') +
        ' on file map' + (m === 1 ? 's' : '') + ' here';
    }
    return 'Still reading the record';
  }

  // ── PENDING ROWS ARE A FACT ABOUT THE READ ──────────────────────────
  // One sentence, one wording, and it is about the REQUEST: N people rows have not
  // been fetched, so nothing below is a finding about the issue yet. It replaces
  // the old "Nothing readable yet" reading of the same integer, which put the
  // subject of the sentence on the key instead of on the fetch.
  //   THIS IS NOW THE ONLY SENTENCE ON THE PANE THAT CARRIES THAT INTEGER, and
  // the defect that buys is one this app was shipping. A cold /i/rural_ag printed
  // the same outstanding count four times in a single frame: "· still reading
  // 463" on the headline, "463 not fetched yet" here, ", with 463 more records
  // still being read" in the partial note directly under it, and "Reading the full
  // record for 463 more people" in the status line at the foot. Four integers, one
  // fact. A reader who notices them is either reading a page that is anxious about
  // its own fetch, or — worse — reading them as four different figures and
  // hunting for the difference between them. Repetition is also how a number
  // becomes the subject of a page: 463 was the loudest thing on a file about farm
  // policy, louder than the farm bill listed under it.
  //   So the count is stated HERE, once, in the sentence whose entire subject is
  // the fetch. The other three still say a read is out — the honesty they were
  // added for is not what was wrong with them — they simply stop re-printing the
  // figure. Each of those wordings already carried a countless branch for the case
  // where `cold` is 0 and a batch is merely in flight; this pass makes that branch
  // the only branch, so not one word of new copy was written for any of them.
  function pendingRowsHtml(led) {
    var c = led.cold;
    return '<p class="d1-led-pend">People rows still loading — ' +
      (c ? '<b>' + c + '</b> not fetched yet' : 'the batch has not come back yet') +
      '. That is a fact about this read, not a finding about this issue.</p>';
  }

  function censusHeadHtml(led) {
    if (!ledgerBusy(led)) {
      return '<p class="d1-led-n"><b>' + led.people + '</b> ' +
        (led.people === 1 ? 'person has' : 'people have') +
        ' a readable formal row on <b>' + esc(led.label) + '</b>.</p>';
    }
    var n = led.people;
    // NEITHER OF THESE TWO SENTENCES CARRIES THE COUNT. The headline says a read
    // is out; the note says the figures under it are not the key's count. Both are
    // the shipped countless branch, word for word. The count of what is out is
    // pendingRowsHtml's, because that is the one sentence whose subject is the
    // fetch — and it sits between these two, so a reader loses nothing.
    return '<p class="d1-led-n is-partial">' + censusLeadHtml(led) +
        ' · still reading' +
        ' on <b>' + esc(led.label) + '</b>.</p>' +
      pendingRowsHtml(led) +
      '<p class="d1-led-part">Not the count for this key. It is what has come back so far' +
        ' — every figure and every band below is a read of ' +
        (n === 1 ? 'that one row' : n ? 'those ' + n + ' rows' :
          'the measures on file and of the rows back so far') +
        ' and of nothing else.</p>';
  }

  // ── AN EMPTY BAND WHILE A READ IS OUT IS NOT A ZERO ────────────────
  // The split drops a band nobody is in, which is right once the read has
  // settled: an empty band is then a finding about the key. While the read is
  // out it is a finding about nothing — it is a band nobody has come back for
  // yet. So the missing ones are NAMED, in the index's own fixed order, as
  // closed rather than as nought. Nothing here paints a row, a chip or a count:
  // it is one sentence, and it is what stops Cut against from being read as the
  // only shape this key has.
  function bandsSoonHtml(led) {
    var miss = (led.bands || []).filter(function (b) { return !b.rows.length; })
      .map(function (b) { return b.lb; });
    if (!miss.length) return '';
    return '<p class="d1-led-soon">' + esc(miss.join(' · ')) + ' — no rows here yet, ' +
      'and that is not zero: ' + (miss.length === 1 ? 'that band opens' : 'those bands open') +
      ' when the rest of the record lands.</p>';
  }

  function censusHtml(led) {
    var b = led.by;
    var busy = ledgerBusy(led);
    var parts = [];
    if (b.advanced) parts.push(b.advanced + ' advanced');
    if (b.against) parts.push(b.against + ' cut against');
    if (b.both) parts.push(b.both + ' ran both ways');
    if (b.thin) parts.push(b.thin + ' too thin to lean on');
    if (b.none) parts.push(b.none + ' with no side read');
    var m = led.measures.length;
    return '<div class="d1-led-census' + (busy ? ' is-partial' : '') + '">' +
      crumbHtml(led.key) +
      censusHeadHtml(led) +
      (parts.length
        ? '<p class="d1-led-split">' + esc(parts.join(' · ')) +
          (busy ? ' <span class="d1-led-sofar">— of the rows back so far</span>' : '') + '</p>'
        : '') +
      (busy ? bandsSoonHtml(led) : '') +
      // The measure line is a read of the rows above it, so it is partial for
      // exactly as long as they are, and says which of the two it is.
      '<p class="d1-led-m">' + (busy
        ? (m ? '<b>' + m + '</b> measure' + (m === 1 ? ' on file maps' : 's on file map') +
            ' to this key already — off the measure index, not off anybody\u2019s row. ' +
            'The list can still grow as the people rows land.'
          : 'No measure on file has come back for this key yet.')
        : (m ? '<b>' + m + '</b> measure' + (m === 1 ? '' : 's') +
            ' on file map here.' : 'No measure on file is mapped to this key yet.')) + '</p>' +
      // THE STATUS LINE, MINUS THE FOURTH COPY. This paragraph exists to be
      // ANNOUNCED: role="status" is how a reader who is not looking at the pane
      // learns a read is still out, and that job needs no integer. Hearing the
      // same number four times in one region is the same defect as seeing it four
      // times, and read aloud it is worse.
      (led.cold
        ? '<p class="d1-claim-busy" role="status">Reading the full record for the ' +
          'people on this key who are still out…</p>'
        : '') +
      // ── AND IF THE READ WAS CLIPPED, SAY SO IN EITHER STATE ───────────
      // Not inside the busy branch. A clipped read is the case where the pane has
      // stopped waiting and every sentence above has switched to the finished
      // grammar — "N people have a readable formal row", full stop — over a
      // record the fetch never finished handing over. That is exactly the frame a
      // reader has no way to question, so it is the frame that most needs the
      // caveat. It also prints while busy, where it stacks under the two waiting
      // lines and adds the one thing they do not cover: those will resolve, this
      // will not.
      (led.trunc ? '<p class="d1-led-trunc">' + esc(truncNote()) + '</p>' : '') +
    '</div>';
  }

  // The profile's own words for a borrowed vote (consistency.js _orViaParentTag).
  function viaParentWords(par) {
    var e = null;
    try { e = window.ISSUE_MAP && window.ISSUE_MAP[par]; } catch (e2) { e = null; }
    return 'Vote on the broader topic: ' + ((e && e.label) ? e.label : par);
  }

  // The "Your Rep" badge, same quiet pill the bill roll call prints (bd-rel).
  function yourRepBadge(pid) {
    try {
      var YR = window.PDXYourReps;
      return (YR && typeof YR.badge === 'function') ? (YR.badge(pid) || '') : '';
    } catch (e) { return ''; }
  }

  function compactOffice(office) {
    try {
      if (typeof window.PDXCompactOffice === 'function') return window.PDXCompactOffice(office) || office;
    } catch (e) {}
    return office;
  }

  function ledgerRowHtml(r, key) {
    var chip = '<span class="d1-led-pat is-' + esc(r.tone) + '">' + esc(r.label) +
      (r.tally ? ' <span class="d1-led-t">(' + esc(r.tally) + ')</span>' : '') + '</span>';
    // ONE DOOR, AND IT IS THE SHIPPED ONE. The same delegated dossier gateway the
    // person file's 🏛 formal brief uses, with the same four attributes in the same
    // roles: `dos` is the ISSUE KEY, `pid` is whose file to open, `origin` is the id
    // of the row to come back to, and `focus` asks the dossier to land on the record
    // column rather than the top. So a tap lands on this person's own acts on this
    // key, in the surface that already owns that view — nothing new was engined for
    // it, and the return pill knows where the reader came from.
    var rowId = 'd1-led-' + String(r.pid).replace(/[^a-zA-Z0-9_-]/g, '') + '-' +
      String(key).replace(/[^a-zA-Z0-9_-]/g, '');
    var go = '<button type="button" class="d1-led-go pdxst-open"' +
      ' data-pdxst-dos="' + esc(r.viaParent || key) + '" data-pdxst-pid="' + esc(r.pid) + '"' +
      ' data-pdxst-origin="' + esc(rowId) + '" data-pdxst-focus="record"' +
      ' aria-label="' + esc(r.name + ' — formal record: ' + (r.label || 'on file') +
        (r.tally ? ' (' + r.tally + ')' : '') + '. Open the acts behind it.') +
      '">Open the acts</button>';
    // THE FOUR THINGS THE FILTER ROW READS, on the row, as attributes. They are
    // here rather than in a filtered rebuild because narrowing this list must
    // hide rows and never remove them: a row outside the current slice is still
    // findable, still deep-linkable, and still where an open dossier's return
    // pill expects it. The name is lower-cased once here so the name filter is a
    // substring test and not a second normaliser.
    return '<li class="d1-led-p" id="' + esc(rowId) + '" data-pdx-led-band="' + esc(r.band) + '"' +
      ' data-pdx-led-ch="' + esc(r.ch || '') + '"' +
      ' data-pdx-led-nm="' + esc(String(r.name || '').toLowerCase()) + '"' +
      ' data-pdx-led-st="' + esc(stateOfOffice(r.office)) + '">' +
      '<span class="d1-led-hd">' +
        personLink(r.pid, r.name, 'd1-led-a') +
        yourRepBadge(r.pid) +
        (r.office ? '<span class="d1-led-o">' + esc(compactOffice(r.office)) + '</span>' : '') +
      '</span>' + chip +
      (r.viaParent ? '<span class="d1-led-via" data-pdx-led-via="' + esc(r.viaParent) + '">' +
        esc(viaParentWords(r.viaParent)) + '</span>' : '') +
      (r.base ? '<span class="d1-base">' + esc(r.base) + '</span>' : '') +
      (r.stance ? '<span class="d1-led-say">💬 Stated: ' + esc(r.stance) + '</span>' : '') +
      go +
    '</li>';
  }

  function bandHtml(band, key) {
    if (!band.rows.length) return '';
    var head = '<div class="d1-led-bh"><span class="d1-led-bt">' + esc(band.lb) + '</span>' +
      '<span class="d1-led-bn">' + band.rows.length + '</span></div>' +
      '<p class="d1-led-bnote">' + esc(band.note) + '</p>';
    // ── THE OVERFLOW STAYS IN THE BAND ────────────────────────────────────────
    // A long band folds its remainder here rather than handing the reader off to
    // the ranked overlay. That overlay orders by consistency — word against action
    // — which is a real reading and the wrong one to inherit halfway down a band
    // filed by formal pattern. Continuing a list must not silently re-sort it, so
    // the rest of the band opens in place, in the same order, under a count.
    // ── ONE LIST, PAGED 15 ROWS AT A TIME ───────────────────────────────────
    // Every row is printed into one list, in the band's own order. The bucket
    // tools (search, state) and the pager below decide which of them are on
    // screen: the first 15 matching rows, then the whole band on "Show all N". Nothing is
    // re-sorted and nothing is dropped from the document.
    var list = bucketToolsHtml(band) +
      '<ul class="d1-led-people">' + band.rows.map(function (r) {
      return ledgerRowHtml(r, key);
    }).join('') + '</ul>' +
      '<div class="d1-led-pg" data-d1-pg hidden>' +
        '<span class="d1-led-pgnote" data-d1-pgnote></span>' +
        '<button type="button" class="d1-led-pgmore" data-d1-pgmore aria-expanded="false">Show all</button>' +
      '</div>';
    // ── EACH BAND IS A CLOSED DRAWER ─────────────────────────────────────────
    // Once the records land, three open bands print 24 people each, which on a
    // phone is a scroll of thousands of pixels before the reader reaches the
    // measures. Each band now arrives closed behind its own summary — the band's
    // name and its count — and opens in place. The section inside is unchanged,
    // so the slice, the counts and every reader of `d1-led-band` see the same
    // markup; the rows stay in the document while closed.
    return '<details class="d1-led-bfold"><summary class="d1-led-bfsum">' +
        '<span class="d1-led-bt">' + esc(band.lb) + '</span>' +
        '<span class="d1-led-bn">' + band.rows.length + '</span>' +
        '<span class="d1-led-bfhint" aria-hidden="true"></span>' +
      '</summary>' +
      '<section class="d1-led-band is-' + esc(band.id) + '">' + head + list + '</section>' +
    '</details>';
  }

  // The tail: thin reads and unread rows, under one control, with the census of
  // what is inside it printed on the control itself. Folded only once it is long
  // enough that folding saves more than the tap costs — the person file's own
  // threshold — and never dropped, so a find-in-page and a deep link still land.
  function tailHtml(led, key) {
    var tails = led.bands.filter(function (b) { return b.tail && b.rows.length; });
    if (!tails.length) return '';
    var inner = tails.map(function (b) { return bandHtml(b, key); }).join('');
    if (led.tail < tailMin()) return inner;
    var say = tails.map(function (b) { return b.rows.length + ' ' + b.lb.toLowerCase(); }).join(' · ');
    return '<details class="d1-led-tail"><summary class="d1-led-tsum">' +
      '<b>' + led.tail + '</b> more on file — ' + esc(say) +
      '</summary>' + inner + '</details>';
  }

  // ── THE FACE OF THE MEASURE LIST ──────────────────────────────────────────
  // One card per instrument, filed into the label's own band, four cards deep
  // before the rest of that band folds. Each band's fold is its own control, so
  // opening one leaves the others exactly as the reader left them — the same rule
  // the people bands above are written under.
  //   THE SLICE DOES NOT REACH ANY OF THIS, on purpose. The filter row is a view
  // of the PEOPLE list — direction, vehicle, chamber, name — and a measure is not
  // a person: narrowing to "Cut against it" is a question about who, and answering
  // it by also hiding measures would tell a reader that fewer bills are on file
  // than there are. Every class name below is its own (`d1-led-mband`,
  // `d1-led-bmore`), which is what keeps sliceBox's walk over `d1-led-band` and
  // `d1-led-p` from ever touching a card here.
  // ── EVERY MAPPED MEASURE ROW CARRIES A WHY ────────────────────────────────
  // WHAT WAS WRONG. An H.R. 1949-class row printed a number, a title and a
  // label, and nothing at all about why the bill is filed on this issue. The
  // sentence that answers it already exists — the curator's rationale on the
  // measure→issue row, the one piece of curated prose every mapped act has — and
  // it was reachable from a member's dossier and from the bill file and nowhere
  // on the list a reader actually arrives at.
  //
  // NOTHING IS COMPOSED HERE. What prints is a PREFIX of what the curator wrote,
  // cleaned by the one owner of that question and then cut on a sentence
  // boundary. Three rules, in order:
  //
  //   1. THE CLEANER IS NOT OURS. window._pdxReaderRationale is receipt-cards.js's
  //      reader sentence — the same function the bill file's topic ledger takes —
  //      and it is what drops the notes the curators wrote to each other: weights,
  //      primary/secondary flags, seed and migration ids, raw snake_case keys. A
  //      second implementation of "may a reader see this" is how one of the two
  //      quietly falls behind, so there is not one. If that file has not loaded
  //      the row prints the honest blank rather than the raw field.
  //   2. TWO SENTENCES, CUT NOT SUMMARISED. The splitter is the cleaner's own,
  //      because legislative prose is full of full stops that end nothing
  //      ("H.R. 6644", "Sec. 103", "42 U.S.C. 4333") and a citation cut in half is
  //      worse copy than no copy. A handful of rationales are a single
  //      500-character sentence listing the sections of a division; on a row that
  //      is a paragraph, so a sentence over the budget is cut on a WORD boundary
  //      and says so with an ellipsis. The full text is on the bill file, which is
  //      where the row's tap goes.
  //   3. AN EMPTY RATIONALE IS SAID OUT LOUD. A measure the index knows and no
  //      warm mapping has reached carries no sentence, and neither does one whose
  //      rationale was entirely housekeeping. Either way the row prints WHY_BLANK
  //      — never a blank space, and never a guess at what the measure was about.
  //
  // AND IT IS NOT A CONTROL. The why is a <span>: the lane badge above it is
  // still the only thing that says subject-of-the-bill vs rode-inside, and the
  // row's own tap (see billRowTap) is the one way in. A second button here would
  // be a third destination on a row that already has one.
  var WHY_SENT = 2;    // sentences kept
  var WHY_CHARS = 220; // and the line budget inside them, the dossier row's own
  function whySplit(t) {
    var R = window.PDXReceiptCards;
    var f = R && R.guards && R.guards.splitSentences;
    if (!fn(f)) return [t];
    try {
      var a = f(t);
      return (a && a.length) ? a : [t];
    } catch (e) { return [t]; }
  }
  function measureWhy(m) {
    var raw = (m && m.rat) ? String(m.rat) : '';
    var t = '';
    if (raw) {
      var f = window._pdxReaderRationale;
      if (fn(f)) { try { t = String(f(raw) || ''); } catch (e) { t = ''; } }
    }
    if (!t) return whyFallback(m);
    var sent = whySplit(t);
    if (sent.length > WHY_SENT) t = sent.slice(0, WHY_SENT).join(' ').trim();
    if (t.length > WHY_CHARS) t = t.slice(0, WHY_CHARS).replace(/\s+\S*$/, '') + '…';
    return t || whyFallback(m);
  }

  // NO RATIONALE ON FILE: the card still says what the bill is, in the bill's own
  // title, rather than announcing that a sentence was never written. The topic
  // line from bill-official.json replaces this once it loads (see fillMeasureWhy).
  function whyFallback(m) {
    var t = String((m && (m.title || m.number)) || '').trim();
    return t || 'Bill on file for this topic';
  }

  // ══════════════════════════════════════════════════════════════════════════
  // BILLS ON THIS TOPIC · law status, the law filter, plain-English lines
  // ══════════════════════════════════════════════════════════════════════════
  // The status is the bill index's own (bill-search-index.js, PDX_BILL_SEARCH,
  // row [sitting, number, title, status, ...]), keyed by sitting AND number so
  // H.R. 1 of the 117th (failed) is never read as H.R. 1 of the 119th (enacted).
  // Only `enacted` is law. Everything else is not enacted, and the pill says
  // which kind of not-enacted it is where the index knows.
  // Each pill names the step the bill actually reached, so a reader sees
  // "Passed House" or "Introduced" rather than one flat "Not enacted · Pending".
  var LAW_LABEL = {
    enacted: 'Enacted',
    failed: 'Did not pass',
    vetoed: 'Passed Congress, vetoed',
    passed_house: 'Passed House',
    passed_senate: 'Passed Senate',
    passed_both: 'Passed House and Senate',
    pending: 'Pending',
    introduced: 'Introduced',
    adopted: 'Adopted',
    agreed_to: 'Adopted',
    issued: 'Issued',
    confirmed: 'Confirmed'
  };
  function billStatusIndex() {
    var map = {}, rows = null;
    try { rows = window.PDX_BILL_SEARCH; } catch (e) { rows = null; }
    if (Array.isArray(rows)) {
      rows.forEach(function (r) {
        if (r && r[1]) map[String(r[0] || '') + '|' + String(r[1])] = String(r[3] || '');
      });
    }
    try {
      var idx = window.PDX_BILLS_INDEX;
      if (Array.isArray(idx)) idx.forEach(function (b) {
        if (!b || !b.number || !b.status) return;
        var k = String(billSitOf(b) || b.congress || '') + '|' + String(b.number);
        if (!map[k]) map[k] = String(b.status);
      });
    } catch (e) {}
    return map;
  }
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
  // A concurrent resolution that cleared one chamber and then stalled in the
  // other says both, off its official history.
  function stalledConRes(id) {
    if (!/\|[HS]\.?\s*Con\.?\s*Res/i.test(id)) return '';
    try {
      var d = _official && _official.docs && _official.docs[id];
      var h = d && Array.isArray(d.h) ? d.h : [], won = '', lost = '';
      h.forEach(function (x) {
        var a = String((x && x[1]) || ''), p = /^Passed the (House|Senate)\b/i.exec(a), f = /^Failed on the (House|Senate) floor/i.exec(a);
        if (p) won = p[1];
        if (f) lost = f[1];
      });
      if (!won) return '';
      return 'Passed ' + won + (lost && lost !== won ? ', failed in ' + lost : ', not in ' + (won === 'House' ? 'Senate' : 'House'));
    } catch (e) { return ''; }
  }
  // An order, proclamation or memorandum the executive issued: not a bill, so
  // it is neither enacted nor "not enacted" and gets a filter of its own.
  function isExecAction(st, m) {
    if (!m || st === 'vetoed') return false;
    var type = String(m.measureType || ''), ch = String(m.chamber || '').toLowerCase(), num = String(m.number || '');
    if (m.exec || st === 'issued') return true;
    if (/^(executive_order|exec_order|proclamation|memorandum|memo|directive|executive_action|executive|exec|notice|determination)$/.test(type)) return true;
    if (/^(executive order|e\.?o\.? ?\d|proclamation|presidential|memorandum|national security (presidential )?memorandum|nspm|directive)\b/i.test(num)) return true;
    return ch === 'executive' && !/^(bill|resolution|amendment)$/.test(type);
  }
  function lawOf(status, m) {
    var st = String(status || '');
    if (isExecAction(st, m)) return { group: 'exec', kind: 'issued', label: LAW_LABEL.issued };
    var plain = m ? plainStatus(st, m) : '';
    if (plain) return { group: 'not', kind: /^Adopted/.test(plain) ? 'adopted' : st.replace(/[^a-z_]/g, ''), label: plain };
    if (st === 'failed' && m) {
      var both = stalledConRes(String(m.sit || '') + '|' + String(m.number || ''));
      if (both) return { group: 'not', kind: 'failed', label: both };
    }
    if (st === 'enacted') return { group: 'law', kind: 'enacted', label: LAW_LABEL.enacted };
    if (!st) return { group: 'not', kind: 'unknown', label: 'Not enacted' };
    return { group: 'not', kind: st.replace(/[^a-z_]/g, ''), label: LAW_LABEL[st] || 'Not enacted' };
  }
  function billLawStatus(m) {
    var map = billStatusIndex();
    var k = String((m && m.sit) || '') + '|' + String((m && m.number) || '');
    return lawOf(map[k] || (m && m.status) || '', m);
  }
  function lawFilterHtml(led) {
    var law = 0, not = 0, ex = 0;
    (led.measures || []).forEach(function (m) {
      var g = billLawStatus(m).group;
      if (g === 'law') law++; else if (g === 'exec') ex++; else not++;
    });
    function tab(id, lb, n) {
      return '<button type="button" class="d1-led-lawtab' + (id === 'all' ? ' is-on' : '') + '"' +
        ' data-d1-lawf="' + id + '" aria-pressed="' + (id === 'all' ? 'true' : 'false') + '">' +
        esc(lb) + ' <span class="d1-led-lawtabn">' + n + '</span></button>';
    }
    function stab(id, lb) {
      return '<button type="button" class="d1-led-lawtab d1-led-stancetab' + (id === 'all' ? ' is-on' : '') + ' is-st-' + id + '"' +
        ' data-d1-stancef="' + id + '" aria-pressed="' + (id === 'all' ? 'true' : 'false') + '">' +
        esc(lb) + ' <span class="d1-led-lawtabn">0</span></button>';
    }
    return '<div class="d1-led-lawf" role="group" aria-label="Filter bills by whether they became law">' +
      tab('all', 'All', (led.measures || []).length) +
      tab('law', 'Enacted (In Law)', law) +
      tab('not', 'Not Enacted', not) +
      (ex ? tab('exec', 'Executive actions', ex) : '') +
    '</div>' +
    // STANCE FILTERS, back beside the law filter. Supported / Opposed / Neutral
    // is the bill's curated reading on THIS topic (the Supports / Opposes /
    // Mixed pill the unified list carries). The two filters combine: a bill
    // shows only when it passes both.
    '<div class="d1-led-lawf d1-led-stancef" role="group" aria-label="Filter bills by stance on this topic">' +
      stab('all', 'All stances') +
      stab('supported', 'Supported') +
      stab('opposed', 'Opposed') +
      stab('neutral', 'Neutral') +
    '</div>' +
    '<p class="d1-led-lawnone" data-d1-lawnone hidden>No bills match these filters.</p>';
  }

  // The curator's rationale, cleaned, or '' — the same read measureWhy makes.
  function measureRationale(m) {
    var raw = (m && m.rat) ? String(m.rat) : '';
    if (!raw) return '';
    var f = window._pdxReaderRationale;
    if (!fn(f)) return '';
    try { return String(f(raw) || ''); } catch (e) { return ''; }
  }
  function measureWhyIsRationale(m) { return !!measureRationale(m); }

  var _officialP = null, _official = null;
  function loadOfficial(cb) {
    if (_official) { cb(_official); return; }
    if (!_officialP) {
      _officialP = (typeof fetch === 'function'
        ? fetch('/bill-official.json', { headers: { accept: 'application/json' } })
            .then(function (r) { return r.ok ? r.json() : null; })
        : Promise.resolve(null)).catch(function () { return null; });
    }
    _officialP.then(function (d) { if (d) _official = d; cb(d); });
  }
  var _searchP = null;
  function loadBillSearchIdx(cb) {
    try { if (Array.isArray(window.PDX_BILL_SEARCH)) { cb(); return; } } catch (e) {}
    if (!_searchP) {
      _searchP = new Promise(function (resolve) {
        try {
          var sc = document.createElement('script');
          sc.src = '/bill-search-index.js';
          sc.onload = function () { resolve(); };
          sc.onerror = function () { resolve(); };
          (document.head || document.documentElement).appendChild(sc);
        } catch (e) { resolve(); }
      });
    }
    _searchP.then(function () { cb(); });
  }
  // Topic line for this bill on this key: ledger provision plains first, then the
  // bill page's effect line — the same order issue-file.js's howLinesFor uses.
  function topicLineFor(official, id, key) {
    if (!official) return '';
    var pl = official.plains && official.plains[id] && official.plains[id][key];
    if (Array.isArray(pl) && pl.length) {
      var t = pl.map(function (x) { return typeof x === 'string' ? x : (x && x.line) || ''; }).filter(Boolean).join(' ');
      if (t.trim()) return t.trim();
    }
    var fx = official.effects && official.effects[id] && official.effects[id][key];
    if (typeof fx === 'string' && fx.trim()) return fx.trim();
    return '';
  }
  function anyLineFor(official, id) {
    var fx = official && official.effects && official.effects[id];
    if (!fx || typeof fx !== 'object') return '';
    var ks = Object.keys(fx).sort();
    for (var i = 0; i < ks.length; i++) {
      if (typeof fx[ks[i]] === 'string' && fx[ks[i]].trim()) return fx[ks[i]].trim();
    }
    return '';
  }
  function clipLine(t) {
    t = String(t || '').trim();
    if (t.length > 260) t = t.slice(0, 260).replace(/\s+\S*$/, '') + '…';
    return t;
  }
  function topicTouchCount(official, id, key) {
    try {
      if (official && official.plains && official.plains[id] && official.plains[id][key]) {
        var pl = official.plains[id][key];
        if (Array.isArray(pl)) {
          var n = pl.filter(function (x) { return typeof x === 'string' ? !!x.trim() : !!(x && x.line && String(x.line).trim()); }).length;
          if (n > 0) return n;
        }
      }
    } catch (e) {}
    return 1;
  }
  function touchLabel(n) {
    return n === 1 ? 'Affects this topic 1 way' : ('Affects this topic ' + n + ' ways');
  }
  function touchTitle(n) {
    return n === 1
      ? '1 provision or way this bill touches this topic'
      : (n + ' provisions or ways this bill touches this topic');
  }
  // What a Yea on the measure does to this topic, from the mapping's
  // supportMeaning. A key the stance engine gives no side stays neutral.
  function stanceOfMeasure(m, key) {
    if (!m) return 'neutral';
    var k = String(key || m.key || '');
    var np = window._PDX_RD_NO_POLE || {};
    if (np[k] || (/_balance$/.test(k) && k !== 'gov_balance')) return 'neutral';
    if (m.meaning === 'yea_supports') return 'supported';
    if (m.meaning === 'yea_opposes') return 'opposed';
    if (m.meaning) return 'neutral';
    // Known only from the static index: the same curated reading, as 's' / 'o'.
    var rows = window.PDX_BILL_SEARCH;
    if (k && Array.isArray(rows)) {
      for (var i = 0; i < rows.length; i++) {
        var r = rows[i];
        if (r && String(r[1]) === String(m.number || '') && String(r[0] || '') === String(m.sit || '')) {
          var d = r[6] && r[6][k];
          return d === 's' ? 'supported' : d === 'o' ? 'opposed' : 'neutral';
        }
      }
    }
    return 'neutral';
  }
  function stanceBadgeHtml(st) {
    if (st === 'supported') return '<span class="d1-led-stbadge is-supported" data-pdx-stbadge="supported">Supported</span>';
    if (st === 'opposed') return '<span class="d1-led-stbadge is-opposed" data-pdx-stbadge="opposed">Opposed</span>';
    return '<span class="d1-led-stbadge is-neutral" data-pdx-stbadge="neutral">Neutral</span>';
  }
    function fillMeasureTouches(official) {
    var badges = document.querySelectorAll('[data-pdx-touch-badge]');
    for (var i = 0; i < badges.length; i++) {
      var el = badges[i];
      var id = el.getAttribute('data-pdx-touch-badge') || '';
      var key = el.getAttribute('data-pdx-touch-key') || '';
      var n = topicTouchCount(official, id, key);
      el.textContent = touchLabel(n);
      el.setAttribute('data-pdx-touch-n', String(n));
      el.setAttribute('title', touchTitle(n));
      if (el.classList) {
        if (n > 1) el.classList.add('is-multi');
        else el.classList.remove('is-multi');
      }
    }
  }
    function fillMeasureWhy(official) {
    var slots = document.querySelectorAll('.d1-led-bwhy[data-pdx-mwhy]');
    for (var i = 0; i < slots.length; i++) {
      var el0 = slots[i];
      if (el0.getAttribute('data-pdx-mwhy-rat') === '1') continue;
      var id = el0.getAttribute('data-pdx-mwhy') || '';
      var key = el0.getAttribute('data-pdx-mkey') || '';
      var line = topicLineFor(official, id, key) || anyLineFor(official, id);
      if (line) {
        el0.textContent = clipLine(line);
        el0.setAttribute('data-pdx-mwhy-filled', '1');
      }
    }
    fillMeasureTouches(official);
  }
  // A `pending` bill whose latest recorded action is its introduction is shown
  // as "Introduced"; one that has moved further (reported from committee, etc.)
  // stays "Pending". Read from bill-official.json's own timeline.
  function pendingIsIntroduced(id) {
    try {
      var d = _official && _official.docs && _official.docs[id];
      var h = d && Array.isArray(d.h) ? d.h : [];
      if (!h.length) return false;
      var last = h[h.length - 1];
      return /^Introduced/i.test(String((last && (last[1] || last[2])) || ''));
    } catch (e) { return false; }
  }
  function refreshLawPills() {
    var map = billStatusIndex();
    var pills = document.querySelectorAll('[data-pdx-law-pill]');
    for (var i = 0; i < pills.length; i++) {
      var p = pills[i];
      var pid = String(p.getAttribute('data-pdx-law-pill') || ''), bar = pid.indexOf('|');
      var raw = map[pid] || p.getAttribute('data-pdx-law-raw') || '';
      var st = lawOf(raw, { sit: bar >= 0 ? pid.slice(0, bar) : '', number: pid.slice(bar + 1),
        measureType: p.getAttribute('data-pdx-law-type') || '', exec: p.getAttribute('data-pdx-law-exec') === '1', chamber: p.getAttribute('data-pdx-law-ch') || '' });
      if (raw === 'pending' && pendingIsIntroduced(p.getAttribute('data-pdx-law-pill'))) {
        st = { group: 'not', kind: 'introduced', label: LAW_LABEL.introduced };
      }
      p.textContent = st.label;
      p.className = 'd1-led-law is-' + st.group + (st.kind ? ' is-' + st.kind : '');
      var li = p.closest ? p.closest('li.d1-led-b') : p.parentNode;
      if (li) li.setAttribute('data-pdx-law', st.group);
    }
    var secs = document.querySelectorAll('.d1-led-meas');
    for (var s = 0; s < secs.length; s++) recountLaw(secs[s]);
  }
  function recountLaw(sec) {
    var cards = sec.querySelectorAll('li.d1-led-b');
    var law = 0, ex = 0;
    for (var i = 0; i < cards.length; i++) {
      var g = cards[i].getAttribute('data-pdx-law');
      if (g === 'law') law++; else if (g === 'exec') ex++;
    }
    var tabs = sec.querySelectorAll('[data-d1-lawf]');
    for (var t = 0; t < tabs.length; t++) {
      var id = tabs[t].getAttribute('data-d1-lawf');
      var n = tabs[t].querySelector('.d1-led-lawtabn');
      if (n) n.textContent = String(id === 'all' ? cards.length : id === 'law' ? law : id === 'exec' ? ex : cards.length - law - ex);
    }
    applyLawFilter(sec);
  }
  // supported = the Supports pill; opposed = the Opposes pill; neutral = Mixed
  // or no curated reading (the same rule the old Supports / Opposes / Neutral
  // groups used).
  function stanceOfCard(card) {
    var d = card.querySelector ? card.querySelector('[data-pdx-stbadge]') : null;
    var id = d ? String(d.getAttribute('data-pdx-stbadge') || '') : '';
    return (id === 'supported' || id === 'opposed') ? id : 'neutral';
  }
  // Would picking this pill (kind 'law' or 'stance', id) hide every bill while
  // the list has bills? Counted the same way applyLawFilter counts: the other
  // filter stays as it is. "all" is never empty while any bill is on file.
  function emptyFilterPick(sec, kind, id) {
    if (!sec || !id || id === 'all') return false;
    try {
      var f = kind === 'law' ? id : (sec.getAttribute('data-d1-lawon') || 'all');
      var sf = kind === 'stance' ? id : (sec.getAttribute('data-d1-stanceon') || 'all');
      var cards = sec.querySelectorAll('li.d1-led-b');
      if (!cards.length) return false;
      for (var i = 0; i < cards.length; i++) {
        var card = cards[i];
        var lawOk = f === 'all' || card.getAttribute('data-pdx-law') === f;
        var stOk = sf === 'all' || stanceOfCard(card) === sf;
        if (lawOk && stOk) return false;
      }
      return true;
    } catch (e) { return false; }
  }
  var BILL_PAGE = 15;
  function applyLawFilter(sec) {
    var f = sec.getAttribute('data-d1-lawon') || 'all';
    var sf = sec.getAttribute('data-d1-stanceon') || 'all';
    // A stored pick that now matches nothing (the list changed under it) falls
    // back to "all" rather than leaving the list empty under All 0.
    var cardsNow = sec.querySelectorAll('li.d1-led-b');
    if (cardsNow.length && (f !== 'all' || sf !== 'all')) {
      var anyNow = false;
      for (var z = 0; z < cardsNow.length; z++) {
        var lz = f === 'all' || cardsNow[z].getAttribute('data-pdx-law') === f;
        var sz = sf === 'all' || stanceOfCard(cardsNow[z]) === sf;
        if (lz && sz) { anyNow = true; break; }
      }
      if (!anyNow) {
        if (sf !== 'all' && f !== 'all') {
          // Drop the stance pick first; if the law pick alone still matches, keep it.
          sf = 'all';
          var anyLaw = false;
          for (var z2 = 0; z2 < cardsNow.length; z2++) if (cardsNow[z2].getAttribute('data-pdx-law') === f) { anyLaw = true; break; }
          if (!anyLaw) f = 'all';
        } else { f = 'all'; sf = 'all'; }
        try { sec.setAttribute('data-d1-lawon', f); sec.setAttribute('data-d1-stanceon', sf); } catch (e) {}
      }
    }
    var tabs = sec.querySelectorAll('[data-d1-lawf]');
    for (var t = 0; t < tabs.length; t++) {
      if (tabs[t].hasAttribute('data-d1-stancef')) continue;
      var on = tabs[t].getAttribute('data-d1-lawf') === f;
      tabs[t].setAttribute('aria-pressed', on ? 'true' : 'false');
      tabs[t].classList.toggle('is-on', on);
    }
    var stabs = sec.querySelectorAll('[data-d1-stancef]');
    for (var q = 0; q < stabs.length; q++) {
      var son = stabs[q].getAttribute('data-d1-stancef') === sf;
      stabs[q].setAttribute('aria-pressed', son ? 'true' : 'false');
      stabs[q].classList.toggle('is-on', son);
    }
    var shown = 0;
    var cards = sec.querySelectorAll('li.d1-led-b');
    var openAll = sec.getAttribute('data-d1-ball') === '1';
    // Stance counts are taken within the active law filter, and law counts
    // within the active stance filter, so each pill's number is what tapping it
    // would show.
    var sc = { all: 0, supported: 0, opposed: 0, neutral: 0 };
    var lc = { all: 0, law: 0, not: 0, exec: 0 };
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      var st = stanceOfCard(card);
      card.setAttribute('data-pdx-stance', st);
      var lawOk = f === 'all' || card.getAttribute('data-pdx-law') === f;
      var stOk = sf === 'all' || st === sf;
      if (lawOk) { sc.all++; sc[st]++; }
      if (stOk) { lc.all++; var lg = card.getAttribute('data-pdx-law'); if (lg === 'law') lc.law++; else if (lg === 'exec') lc.exec++; else lc.not++; }
      var ok = lawOk && stOk;
      card.hidden = !ok;
      if (ok) shown++;
      // Paging only hides; filters and counts above still read the full set.
      card.classList.toggle('d1-bpg-off', ok && shown > BILL_PAGE && !openAll);
    }
    var moreB = sec.querySelector('[data-d1-bmore]');
    if (moreB) {
      moreB.hidden = shown <= BILL_PAGE;
      moreB.textContent = openAll ? 'Show fewer' : 'Show more (' + (shown - BILL_PAGE) + ')';
      moreB.setAttribute('aria-expanded', openAll ? 'true' : 'false');
    }
    for (var a = 0; a < stabs.length; a++) {
      var sn = stabs[a].querySelector('.d1-led-lawtabn');
      if (sn) sn.textContent = String(sc[stabs[a].getAttribute('data-d1-stancef')] || 0);
    }
    if (sf !== 'all') {
      for (var b2 = 0; b2 < tabs.length; b2++) {
        if (tabs[b2].hasAttribute('data-d1-stancef')) continue;
        var ln = tabs[b2].querySelector('.d1-led-lawtabn');
        if (ln) ln.textContent = String(lc[tabs[b2].getAttribute('data-d1-lawf')] || 0);
      }
    }
    var bands = sec.querySelectorAll('.d1-led-mband');
    for (var b = 0; b < bands.length; b++) {
      var any = false, bc = bands[b].querySelectorAll('li.d1-led-b');
      for (var j = 0; j < bc.length; j++) if (!bc[j].hidden && !bc[j].classList.contains('d1-bpg-off')) any = true;
      bands[b].hidden = !any;
    }
    var none = sec.querySelector('[data-d1-lawnone]');
    if (none) none.hidden = shown > 0;
    // Pills that would show nothing are marked so they read as unavailable.
    var mark = function (btn, id, count) {
      if (id === 'all') return;
      var empty = cards.length > 0 && !(count > 0);
      if (empty) btn.setAttribute('aria-disabled', 'true'); else btn.removeAttribute('aria-disabled');
      btn.classList.toggle('is-empty', empty);
    };
    for (var m1 = 0; m1 < stabs.length; m1++) {
      var sid2 = stabs[m1].getAttribute('data-d1-stancef');
      mark(stabs[m1], sid2, sc[sid2]);
    }
    for (var m2 = 0; m2 < tabs.length; m2++) {
      if (tabs[m2].hasAttribute('data-d1-stancef')) continue;
      var lid2 = tabs[m2].getAttribute('data-d1-lawf');
      // lc is counted within the active stance filter, which is every card when that filter is "all".
      var lcount = lc[lid2];
      mark(tabs[m2], lid2, lcount);
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // POLITICIAN BUCKETS · search, state, 15 at a time
  // ══════════════════════════════════════════════════════════════════════════
  var US_STATES = ['Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware',
    'Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky','Louisiana','Maine',
    'Maryland','Massachusetts','Michigan','Minnesota','Mississippi','Missouri','Montana','Nebraska','Nevada',
    'New Hampshire','New Jersey','New Mexico','New York','North Carolina','North Dakota','Ohio','Oklahoma',
    'Oregon','Pennsylvania','Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah',
    'Vermont','Virginia','Washington','West Virginia','Wisconsin','Wyoming','District of Columbia',
    'Puerto Rico','Guam','American Samoa','U.S. Virgin Islands','Northern Mariana Islands'];
  function stateOfOffice(office) {
    var t = ' ' + String(office || '').replace(/[·,()]/g, ' ') + ' ';
    var best = '';
    for (var i = 0; i < US_STATES.length; i++) {
      var re = new RegExp('\\s' + US_STATES[i].replace(/\./g, '\\.') + '(?=[\\s\'])', 'i');
      if (re.test(t) && US_STATES[i].length > best.length) best = US_STATES[i];
    }
    return best;
  }
  function bucketToolsHtml(band) {
    var states = {};
    band.rows.forEach(function (r) { var st = stateOfOffice(r.office); if (st) states[st] = 1; });
    var names = Object.keys(states).sort();
    var id = 'd1-bq-' + String(band.id).replace(/[^a-z0-9_-]/gi, '');
    return '<div class="d1-led-btools" data-d1-btools>' +
      '<label class="d1-led-bql"><span class="d1-led-btl">Search</span>' +
        '<input type="search" class="d1-led-bq" data-d1-bq placeholder="Search by name" autocomplete="off"' +
        ' aria-label="' + esc('Search ' + band.lb + ' by name') + '"></label>' +
      (names.length
        ? '<label class="d1-led-bstl"><span class="d1-led-btl">State</span>' +
          '<select class="d1-led-bst" data-d1-bst aria-label="' + esc('Filter ' + band.lb + ' by state') + '">' +
            '<option value="">All states</option>' +
            names.map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '</option>'; }).join('') +
          '</select></label>'
        : '') +
    '</div>';
  }
  var PAGE = 15;
  function bucketOf(node) {
    var sec = node && node.closest ? node.closest('section.d1-led-band') : null;
    return sec;
  }
  function applyBucket(sec) {
    if (!sec) return;
    var q = String(sec.getAttribute('data-d1-bqv') || '').trim().toLowerCase();
    var st = String(sec.getAttribute('data-d1-bstv') || '');
    var shown = parseInt(sec.getAttribute('data-d1-pgshown') || '', 10) || PAGE;
    var rows = sec.querySelectorAll('li.d1-led-p');
    var match = 0, vis = 0;
    for (var i = 0; i < rows.length; i++) {
      var li = rows[i];
      // The page-wide slice hides rows with `hidden`; those stay out.
      if (li.hidden) { li.classList.remove('d1-pg-off'); continue; }
      var ok = (!q || (li.getAttribute('data-pdx-led-nm') || '').indexOf(q) >= 0) &&
        (!st || (li.getAttribute('data-pdx-led-st') || '') === st);
      if (ok) {
        match++;
        if (match <= shown) { li.classList.remove('d1-pg-off'); vis++; }
        else li.classList.add('d1-pg-off');
      } else li.classList.add('d1-pg-off');
    }
    var pg = sec.querySelector('[data-d1-pg]');
    if (!pg) return;
    var note = pg.querySelector('[data-d1-pgnote]');
    var more = pg.querySelector('[data-d1-pgmore]');
    var total = 0;
    for (var k = 0; k < rows.length; k++) if (!rows[k].hidden) total++;
    // 15 rows by default; one tap on "Show all N" opens the whole band, and
    // the same button reads "Show fewer" to fold it back to 15. N is the
    // count that matches the band's own search / state filter.
    var expanded = shown > PAGE && vis > PAGE;
    pg.hidden = match <= PAGE && !expanded;
    if (note) {
      note.textContent = match
        ? 'Showing ' + vis + ' of ' + match + ((q || st) ? ' matching' : '')
        : 'No politicians match.';
    }
    if (more) {
      more.hidden = match <= PAGE && !expanded;
      more.textContent = expanded ? 'Show fewer' : ('Show all ' + match);
      more.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    }
  }
  function applyAllBuckets() {
    var secs = document.querySelectorAll('section.d1-led-band');
    for (var i = 0; i < secs.length; i++) applyBucket(secs[i]);
  }
  function decorateLedgers() {
    try { applyAllBuckets(); } catch (e) {}
    try {
      var secs = document.querySelectorAll('.d1-led-meas');
      for (var i = 0; i < secs.length; i++) recountLaw(secs[i]);
    } catch (e) {}
    if (document.querySelector('.d1-led-bwhy[data-pdx-mwhy]')) {
      loadOfficial(function (d) { if (d) { try { fillMeasureWhy(d); } catch (e) {} try { refreshLawPills(); } catch (e) {} } });
    }
    if (document.querySelector('[data-pdx-law-pill]')) {
      var have = false;
      try { have = Array.isArray(window.PDX_BILL_SEARCH); } catch (e) {}
      if (have) { try { refreshLawPills(); } catch (e) {} }
      else loadBillSearchIdx(function () { try { refreshLawPills(); } catch (e) {} });
    }
  }
  var _decSoon = 0;
  function decorateSoon() {
    if (_decSoon) return;
    _decSoon = 1;
    setTimeout(function () { _decSoon = 0; decorateLedgers(); }, 30);
  }
  function bindLedgerTools() {
    if (typeof document === 'undefined' || !document.addEventListener) return;
    document.addEventListener('click', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;
      var stab2 = t.closest('[data-d1-stancef]');
      if (stab2) {
        var ssec = stab2.closest('.d1-led-meas');
        var sid = stab2.getAttribute('data-d1-stancef');
        // A pill that would leave no bill showing (e.g. "Opposed 0") is not a
        // filter the reader can land on: applying it emptied the list and
        // rewrote the law "All" pill from All N to All 0.
        if (ssec && !emptyFilterPick(ssec, 'stance', sid)) { ssec.setAttribute('data-d1-stanceon', sid); recountLaw(ssec); }
        ev.preventDefault();
        return;
      }
      var tab = t.closest('[data-d1-lawf]');
      if (tab) {
        var lsec = tab.closest('.d1-led-meas');
        var lid = tab.getAttribute('data-d1-lawf');
        if (lsec && !emptyFilterPick(lsec, 'law', lid)) { lsec.setAttribute('data-d1-lawon', lid); recountLaw(lsec); }
        ev.preventDefault();
        return;
      }
      var bmore = t.closest('[data-d1-bmore]');
      if (bmore) {
        var msec = bmore.closest('.d1-led-meas');
        if (msec) {
          var openNow = msec.getAttribute('data-d1-ball') !== '1';
          msec.setAttribute('data-d1-ball', openNow ? '1' : '0');
          applyLawFilter(msec);
          if (!openNow && msec.scrollIntoView) msec.scrollIntoView({ block: 'start' });
        }
        ev.preventDefault();
        return;
      }
      var more = t.closest('[data-d1-pgmore]');
      if (more) {
        var b = bucketOf(more);
        if (b) {
          var cur = parseInt(b.getAttribute('data-d1-pgshown') || '', 10) || PAGE;
          b.setAttribute('data-d1-pgshown', String(cur > PAGE ? PAGE : 1000000));
          applyBucket(b);
        }
        ev.preventDefault();
      }
    });
    document.addEventListener('input', function (ev) {
      var t = ev.target;
      if (!t || !t.getAttribute || !t.hasAttribute('data-d1-bq')) return;
      var b = bucketOf(t);
      if (!b) return;
      b.setAttribute('data-d1-bqv', t.value || '');
      b.setAttribute('data-d1-pgshown', String(PAGE));
      applyBucket(b);
    });
    document.addEventListener('change', function (ev) {
      var t = ev.target;
      if (!t || !t.hasAttribute) return;
      if (t.hasAttribute('data-d1-bst')) {
        var b = bucketOf(t);
        if (!b) return;
        b.setAttribute('data-d1-bstv', t.value || '');
        b.setAttribute('data-d1-pgshown', String(PAGE));
        applyBucket(b);
      }
    });
    try { window.addEventListener('pdx-issue-votes', decorateSoon); } catch (e) {}
    try {
      var MO = window.MutationObserver;
      if (MO) {
        var start = function () {
          if (!document.body) return;
          new MO(function (muts) {
            for (var i = 0; i < muts.length; i++) {
              var a = muts[i].addedNodes;
              for (var j = 0; j < a.length; j++) {
                var n = a[j];
                if (n.nodeType === 1 && ((n.matches && n.matches('.d1-led-meas, .d1-led-band, .d1-led-bfold')) ||
                    (n.querySelector && n.querySelector('.d1-led-meas, .d1-led-band')))) { decorateSoon(); return; }
              }
            }
          }).observe(document.body, { childList: true, subtree: true });
        };
        if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
      }
    } catch (e) {}
    [600, 1500, 3500, 7000].forEach(function (ms) { setTimeout(decorateLedgers, ms); });
  }
  bindLedgerTools();
  try { loadOfficial(function (d) { if (d) { try { fillMeasureWhy(d); } catch (e) {} try { refreshLawPills(); } catch (e) {} } }); } catch (ePre) {}

  function measuresHtml(led) {
    if (!led.measures.length) return '';
    function who(lbl, names) {
      if (!names.length) return '';
      var head = names.slice(0, 3).join(', ');
      var rest = names.length > 3 ? ' +' + (names.length - 3) + ' more' : '';
      return '<span class="d1-led-w">' + esc(lbl) + ': ' + esc(head + rest) + '</span>';
    }
    function card(m) {
      var sides = who('Advanced it', m.adv) + who('Cut against it', m.opp) + who('No side recorded', m.none);
      if (m.viaParent) sides = '<span class="d1-led-via" data-pdx-led-via="' + esc(m.viaParent) + '">' +
        esc(viaParentWords(m.viaParent)) + '</span>' + sides;
      // ── THE IDENTITY IS THE DOOR TO THE INSTRUMENT ────────────────────────
      // This card already had one door — "Who voted on it", which opens the same
      // panel — and the number above it was text. That is the wrong way round for
      // a reader scanning a list of measures: the thing they read is the thing
      // they tap. So the number and the title open the bill file and the button
      // stays exactly where it was, because it says something the identity does
      // not. A real <button> is legal here: the card is an <li>, not a control,
      // and it already holds one.
      //   The slot keeps its class so the layout is untouched, and a card with no
      // number keeps the plain span it always had — "On file" addresses nothing.
      //   THE SLOT STAYS THE SLOT. The door WRAPS the span rather than replacing
      // it: the span is what carries the type and what every reader of this
      // markup — the layout, and the harness that reads the numbers back out of
      // it — already looks for, and a control that renamed the thing it makes
      // tappable would be two changes where one was asked for. What the button
      // needs from the flex row it now sits in is declared beside it in
      // door1-workspace.css.
      function bdoor(cls, mod, inner) {
        var span = '<span class="' + cls + '">' + inner + '</span>';
        if (!m.number) return span;
        return '<button type="button" class="d1-bdoor ' + mod + '"' +
          ' onclick="return window.pdxDoor1Bill(\'' + jsq(m.number) + '\',\'' +
            jsq(m.sit || '') + '\',this)"' +
          ' title="' + esc('Open the bill file for ' + m.number +
            ' \u2014 every member, every mapping, the roll calls') + '"' +
          ' aria-label="' + esc('Open the bill file for ' + m.number) + '">' +
          span + '</button>';
      }
      var bid = String(m.sit || '') + '|' + String(m.number || '');
      var st = billLawStatus(m);
      return '<li class="d1-led-b" data-pdx-bill="' + esc(bid) + '" data-pdx-law="' + esc(st.group) + '">' +
        bdoor('d1-led-bnum', 'is-num', esc(m.number || m.title || 'On file')) +
        // A record row often carries no title beyond its own number, and printing
        // the number twice reads as a title nobody wrote. Withheld when it adds
        // nothing; never substituted with a guess at what the measure was about.
        (m.title && m.title !== m.number
          ? bdoor('d1-led-btitle', 'is-ttl', esc(m.title)) : '') +
        // THE BILL'S OWN STATUS, NOT ONE VOTE'S KIND. The pill used to say
        // "procedural" when the acts on file were floor machinery, which told a
        // reader about one step rather than about the bill. It now says whether
        // the bill itself became law, off the bill index's own status.
        '<span class="d1-led-law is-' + esc(st.group) + (st.kind ? ' is-' + esc(st.kind) : '') + '"' +
          ' data-pdx-law-pill="' + esc(bid) + '"' +
          (m.status ? ' data-pdx-law-raw="' + esc(m.status) + '"' : '') +
          (m.exec ? ' data-pdx-law-exec="1"' : '') +
          (m.measureType ? ' data-pdx-law-type="' + esc(m.measureType) + '"' : '') +
          (m.chamber ? ' data-pdx-law-ch="' + esc(m.chamber) + '"' : '') + '>' + esc(st.label) + '</span>' +
        (function () {
          var tn = topicTouchCount(_official, bid, led.key || '');
          var mst = stanceOfMeasure(m, led.key || '');
          return stanceBadgeHtml(mst) + '<span class="d1-led-touch' + (tn > 1 ? ' is-multi' : '') + '" data-pdx-touch-badge="' + esc(bid) + '" data-pdx-touch-key="' + esc(led.key || '') + '" data-pdx-touch-n="' + tn + '" title="' + esc(touchTitle(tn)) + '">' + esc(touchLabel(tn)) + '</span>';
        }()) +
        // THE WHY-LINE. Under the label it qualifies and above everything the row
        // says about people, because a reader scanning this list is asking what
        // the bill is doing here before they ask who voted on it. Plain text, by
        // the rule in the note over measureWhy.
        '<span class="d1-led-bwhy" data-pdx-mwhy="' + esc(bid) + '" data-pdx-mkey="' + esc(led.key || '') + '"' +
          (measureWhyIsRationale(m) ? ' data-pdx-mwhy-rat="1"' : '') + '>' + esc(measureWhy(m)) + '</span>' +
        (sides ? '<span class="d1-led-bwho">' + sides + '</span>' : '') +
        (m.number
          ? '<button type="button" class="d1-cite" onclick="return window.pdxDoor1Bill(\'' +
            jsq(m.number) + '\',\'' + jsq(m.sit || '') + '\',this)">Who voted on it</button>'
          : '') +
      '</li>';
    }
    function bandOf(b, key) {
      var shown = b.rows.slice(0, MEAS_CAP);
      var rest = b.rows.slice(MEAS_CAP);
      // No band heading: the one "Bills on this topic" header above names the
      // list, and the law filter below it is how a reader narrows it. The band
      // keeps its id so the letterhead's "See the measures" doors still land.
      return '<section class="d1-led-mband is-' + esc(b.id) + '" id="' +
          esc(measBandAnchor(key, b.id)) + '" data-d1-mband="' + esc(b.lb) + '">' +
        '<ul class="d1-led-bills">' + b.rows.map(card).join('') + '</ul>' +
      '</section>';
    }
    return '<section class="d1-led-meas" id="' + esc(measAnchor(led.key)) + '">' +
      '<div class="d1-led-bh d1-led-billsh"><h2 class="d1-led-bt d1-led-billst">Bills on this topic</h2>' +
        '<span class="d1-led-bn">' + led.measures.length + '</span></div>' +
      '<p class="d1-led-msub">Every bill on file that touches this topic, with where each one stands.</p>' +
      lawFilterHtml(led) +
      measureBands(led.measures).map(function (b) { return bandOf(b, led.key); }).join('') +
      '<button type="button" class="d1-led-pgmore d1-led-bmore" data-d1-bmore aria-expanded="false" hidden>Show more</button>' +
      // HOW TO READ THIS PAGE. The explainer that used to sit between the heading and
      // the first card now sits at the bottom, closed. Same words; the page opens on
      // the measures instead of on a paragraph about the badges.
      '<details class="d1-led-how" data-d1-how><summary class="d1-led-howsum">How to read this page</summary>' +
        '<p class="d1-led-bnote">Every measure mapped to this issue counts the same. The bands add up: ' +
          'every measure above is in exactly one of them, and each band opens its own remainder ' +
          'without opening the others. One row per instrument, because one row opens one measure — ' +
          'a bill that reached this key more than once is a single card.</p>' +
        measureBands(led.measures).map(function (b) {
          return '<p class="d1-led-bnote"><b>' + esc(cap1(b.lb)) + '</b> (' + b.rows.length + '). ' + esc(b.note) + '</p>';
        }).join('') +
      '</details>' +
    '</section>';
  }

  // The one sentence that keeps this pane out of the score — the formal-pattern
  // index's own wall, printed once at the foot rather than on every row.
  function ledgerWall() {
    try {
      var F = fpi();
      if (F && F.WALL) return String(F.WALL);
    } catch (e) {}
    return '';
  }

  // ── ONE PAINT, WHATEVER STATE THE READ IS IN ────────────────────────
  // Every block below comes out of the ONE ledger handed in: the headline, the
  // split, the bands-still-closed line, the slice chips and the measure list are
  // all reads of `led.bands`, so there is no order of arrival in which bands
  // appear under a heading that still says three. When the rest of the record
  // lands, warmLedger's settle calls sync() once and this whole string is built
  // again from the settled ledger — a rebuild, not a patch.
  function ledgerHtml(led) {
    var key = led.key;
    var head = censusHtml(led);
    var pplHead = '<h2 class="d1-led-pplh">All politicians who have touched this topic</h2>';
    if (!led.people) {
      // NOT AN EMPTY RECORD WHILE A READ IS OUT. Only once every person the issue
      // read discovered has a warm record may this pane say the key holds nothing.
      var busy = ledgerBusy(led);
      // …AND NOT AN EMPTY LANE OVER A MEASURE THIS PAGE IS ABOUT TO PRINT. The
      // floor's inherited sentence is a claim about the CALENDAR — "no standalone
      // measure on this issue came up for a recorded vote" — and printing it above
      // a PRIMARY card for a measure mapped to this key contradicts the page a
      // reader is looking at. So it prints where it is true, over a key with no
      // mapped instrument at all, and a key that has instruments and no readable
      // row says the narrower true thing instead: the measures are on file and
      // nobody in the tracked field has a readable act on them. Neither sentence
      // is characterised here, and no floor moved: the measure cards below are
      // unchanged, and nobody's row was invented to fill this space.
      var mapped = (led.measures || []).length;
      return head + (busy
        ? '<p class="d1-claim-busy" role="status">Reading the roll-call record for this issue…</p>'
        : mapped
          ? '<p class="d1-empty">' + mapped + ' measure' + (mapped === 1 ? '' : 's') +
            ' on file map' + (mapped === 1 ? 's' : '') + ' to this key, and nobody tracked here has ' +
            'a readable formal act on ' + (mapped === 1 ? 'it' : 'them') + ' yet. The ' +
            (mapped === 1 ? 'card' : 'cards') + ' below ' + (mapped === 1 ? 'is' : 'are') +
            ' what is filed; the absence is of acts, not of the issue.</p>'
          : '<p class="d1-empty">' + esc(emptyIssueNote()) + '</p>') + measuresHtml(led);
    }
    var open = led.bands.filter(function (b) { return !b.tail; })
      .map(function (b) { return bandHtml(b, key); }).join('');
    var wall = ledgerWall();
    return pplHead + head +
      // The two orderings this list is NOT. Said without naming a caucus, because
      // no token of that field is allowed into this desk's markup at all — see the
      // header note. What the sentence promises is what the comparator does.
      '<p class="d1-lead">Filed by what the formal record on this key did — clearest pattern first. ' +
      'Not by which side of the aisle anyone sits on, and not by whether we hold a quote on it.</p>' +
      sliceHtml(led) +
      open + tailHtml(led, key) + measuresHtml(led) +
      (wall ? '<p class="d1-led-wall">' + esc(wall) + '</p>' : '');
  }

  // ══════════════════════════════════════════════════════════════════════════
  // THE ISSUE FILE · one function, two doors
  // ══════════════════════════════════════════════════════════════════════════
  // The person file is /p/<pid>. The issue file is /i/<key>. Until this pass the
  // second address did not exist: the ledger above — crumb, census, bands, tail,
  // measures — was reachable only from inside this desk, so the Eye, the person
  // file's topic tree and a share sheet had nowhere to send a reader who wanted
  // THE ISSUE rather than one person's row on it. PDXIssueFamily.profileUrl(key)
  // named the address that ledger would have and said out loud that nothing
  // routed it. This is the pass that routes it.
  //
  // The fix is NOT a second ledger, a second skin or an issue-shaped page. It is
  // this function: the body the desk already painted, lifted out of
  // issueDeskHtml() unchanged, so pdx-issue-profile.js can mount at /i/<key> the
  // same string a chip tap mounts here. There is no visual fork available to
  // drift, because there is only one builder.
  //
  // IN: one ISSUE_MAP key, exactly as given — resolveIssue does the parent lookup
  // and nothing rounds a key to a cousin. OUT: the scope sentence, the crumb, the
  // census, the bands, the folded tail, the measures on file and the formal
  // lane's own wall, every one of them a call into the helpers this desk has
  // always used. No percentage, no party token, no Direction Match, and nothing
  // characterised here that the formal-pattern index did not publish.
  //
  // A BUNDLE KEY ANSWERS ''. One of the thirteen resolves to a core with no focus
  // key, and a bundle has no single record to read — which key inside it a reader
  // meant is theirs to say, on the sub-key shelf. The desk handles that case
  // below (the bundle overview), and a caller that gets '' has been told honestly
  // that there is no ONE ledger at that address rather than handed a merged one.
  function issueProfileHtml(key) {
    var t = null;
    try { t = resolveIssue(key); } catch (e) { t = null; }
    if (!t || !t.focusKey) return '';
    var core = t.core, focusKey = t.focusKey;
    var scope;
    if (t.standalone) {
      // No bundle to name, and no bundle invented for it. This is the sentence
      // that keeps a fourteenth list from looking like a bug in the shelf.
      scope = '<p class="d1-scope">Scoped to <b>' + esc(issueLabel(focusKey)) +
        '</b> alone — it is not inside any of the tracked issues above, so only its own ' +
        'record is read here.</p>';
    } else {
      scope = '<p class="d1-scope">Scoped to <b>' + esc(issueLabel(focusKey)) + '</b>, inside ' +
        esc(core.label) + ' — not the whole bundle.</p>';
    }
    var led = issueLedger(core, focusKey);
    if (!led) {
      return scope +
        '<p class="d1-empty">The formal-record index is not loaded on this page, so this desk cannot ' +
        'read the bands. Nothing was characterised.</p>';
    }
    // The people the ledger is about to read, warmed in batches. Asked here
    // rather than in pdxDoor1Issue because the field is only known once
    // buildRanking has run, and it re-asks after each repaint for the pids a
    // later batch added — once per person per visit, never per paint.
    try {
      var field = issuePeople(core, focusKey) || [];
      warmLedger(field.map(function (p) { return p && p.id; }));
    } catch (e) {}
    return scope + ledgerHtml(led);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // THE SAME CENSUS, AS INTEGERS  ·  issueCensus(key)
  // ══════════════════════════════════════════════════════════════════════════
  // /i/<key>'s letterhead prints an inventory line — how many people hold a
  // readable formal row, the five band figures under it, and how many measures
  // map here. Those integers already exist: censusHtml() prints them an inch
  // below, out of issueLedger(). So the desk PUBLISHES them rather than letting
  // the file panel count anybody, because the alternative is a second census
  // engine and two surfaces that agree until the day they do not.
  //
  // It is the same two calls issueProfileHtml() makes, in the same order, and
  // nothing is derived on top of them: no percentage, no share, no sum, no
  // ordering, no party token, and not one figure this desk does not already
  // print. `bands` carries the formal-pattern index's OWN ids and labels in the
  // index's own fixed order, so a caller cannot invent a sixth band and cannot
  // silently drop a new one.
  //
  // null — not a zeroed shape — for a key with no single ledger: a bundle (whose
  // records are the keys filed under it) or a page without the formal-record
  // index. That is the same refusal issueProfileHtml answers '' with, and the
  // caller's cue to print no figures at all rather than a census of nothing.
  //
  // `cold` and `pending` are handed over for one reason: a read is still out, and
  // a letterhead that published N while the ledger below it was still saying
  // "Reading the full record for N more…" would be publishing a count it is
  // about to change. See the busy gate in issue-file.js.
  function issueCensus(key) {
    var t = null;
    try { t = resolveIssue(key); } catch (e) { t = null; }
    if (!t || !t.focusKey) return null;
    var led = null;
    try { led = issueLedger(t.core, t.focusKey); } catch (e) { led = null; }
    if (!led) return null;
    return {
      key: led.key,
      label: led.label,
      people: led.people,
      measures: (led.measures || []).length,
      cold: led.cold,
      pending: !!led.pending,
      // The third incompleteness, for the letterhead's own gate. `pending` and
      // `cold` tell /i/<key> to hold its integers back until a read lands; `trunc`
      // tells it that the read it is about to print integers from LANDED SHORT,
      // which the busy gate cannot express because nothing is still coming.
      //   THE SENTENCE TRAVELS WITH THE FLAG, for the same reason the process
      // wording and the band labels do: the letterhead's whole contract is that it
      // prints strings this census resolved and reaches for no engine of its own.
      // It is the ranking's wording, fetched here — where the ledger is already
      // reading that module — rather than there, so /i/<key> gains no new global
      // and the two surfaces still cannot describe one row cap two ways.
      trunc: !!led.trunc,
      truncNote: led.trunc ? truncNote() : '',
      // ── HOW THIS KEY WAS TESTED, AS INTEGERS AND QUOTED WORDS ────────────
      // Handed over whole, for the same reason the band figures are: the file's
      // letterhead has to say measures, people and acts without counting anybody,
      // and the alternative is a second engine that agrees until it does not. The
      // wording that could go wrong is already resolved here — the act names come
      // out of the act layer's own vocabulary, and `menu` is a locked phrase asked
      // for by key — so a reader of this object prints strings and joins them.
      // `measures.id` is the anchor on the measure list below, so a summary can
      // send a reader to the cards instead of reprinting them.
      proc: led.proc || null,
      bands: (led.bands || []).map(function (b) {
        return { id: b.id, lb: b.lb, n: b.rows.length };
      })
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // OPEN ANY TRACKED KEY
  // ══════════════════════════════════════════════════════════════════════════
  // The shelf stays fourteen cores, so a reader can scan it.
  // What thirteen chips cannot be is the whole register — 121 keys — so the desk
  // also carries a control that opens ANY tracked key by name. Every published key
  // now also sits under exactly one core (see the parent table in
  // alignment-tool.js), so seek and the chips are two ways to the same child: the
  // shelf is the browse path, this is the direct one, and both commit the exact
  // key. Nothing here rounds a query to a cousin key to make an answer.
  //
  // WHAT RESOLVES, IN ORDER, AND WHY EACH RUNG IS SAFE:
  //   1 · the key exactly — `lands_preserve`.
  //   2 · the key stemmed, so a reader who types words rather than a slug still
  //       lands: "land preserve" and "lands preserve" both normalise to the same
  //       thing `lands_preserve` does. This is the rung the smoke asks for.
  //   3 · the label exactly, stemmed the same way — "Protect Public Lands".
  //   4 · a core bundle's key or label, so the shelf's own names keep working.
  //   5 · the label CONTAINING the query — "public lands" inside "Protect Public
  //       Lands". Two keys can match that, so the shortest label wins (the most
  //       specific match) and the key breaks the tie alphabetically. Deterministic,
  //       and documented here because a resolver whose answer depends on object
  //       key order is a resolver that changes answer when the register is edited.
  //   6 · a curated keyword, exactly, and ONLY when exactly one key claims it.
  //       Keywords overlap heavily by design — 'climate' is on four keys — so an
  //       ambiguous keyword resolves to nothing rather than to a guess.
  // Nothing here invents a key. A query that matches no rung resolves to null and
  // the pane says so in its own words, which is the honest answer for a phrase the
  // register does not carry.
  function normKey(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ').trim().split(' ')
      .map(function (w) { return w.replace(/ies$/, 'y').replace(/(?:es|s)$/, ''); })
      .filter(Boolean).join('');
  }
  function issueMap() {
    try {
      var m = window.ISSUE_MAP;
      return (m && typeof m === 'object') ? m : null;
    } catch (e) { return null; }
  }
  function trackedKeys() {
    var m = issueMap();
    if (!m) return [];
    var out = [];
    Object.keys(m).forEach(function (k) { if (shippedIssue(k)) out.push(k); });
    out.sort();
    return out;
  }
  function issueKeyFor(query) {
    var m = issueMap();
    var raw = String(query == null ? '' : query).trim();
    if (!raw) return '';
    if (m && shippedIssue(raw)) return raw;                       // 1
    var q = normKey(raw);
    if (!q) return '';
    var keys = trackedKeys(), i;
    for (i = 0; i < keys.length; i++) if (normKey(keys[i]) === q) return keys[i];   // 2
    for (i = 0; i < keys.length; i++) if (normKey(issueLabel(keys[i])) === q) return keys[i];  // 3
    var cores = coreIssues();                                     // 4
    for (i = 0; i < cores.length; i++) {
      if (normKey(cores[i].key) === q || normKey(cores[i].label) === q) return cores[i].key;
    }
    var best = '', bestLen = 0;                                   // 5
    for (i = 0; i < keys.length; i++) {
      var lb = normKey(issueLabel(keys[i]));
      if (!lb || lb.indexOf(q) < 0) continue;
      if (!best || lb.length < bestLen) { best = keys[i]; bestLen = lb.length; }
    }
    if (best) return best;
    var hit = '', many = false;                                   // 6
    for (i = 0; i < keys.length; i++) {
      var kws = (m && m[keys[i]] && m[keys[i]].keywords) || [];
      for (var j = 0; j < kws.length; j++) {
        if (normKey(kws[j]) !== q) continue;
        if (hit && hit !== keys[i]) many = true;
        else hit = keys[i];
        break;
      }
    }
    return (hit && !many) ? hit : '';
  }

  var K_SEEK = 'pdx_d1_seek';
  function seekHtml() {
    var keys = trackedKeys();
    if (!keys.length) return '';
    var miss = sget(K_SEEK);
    var opts = keys.map(function (k) {
      return '<option value="' + esc(k) + '" label="' + esc(issueLabel(k)) + '"></option>';
    }).join('');
    return '<form class="d1-seek" onsubmit="return window.pdxDoor1IssueSeek(this.elements.q.value);">' +
      '<label class="d1-seek-l" for="d1-seek-q">Open any tracked key' +
        '<span class="d1-seek-n">' + keys.length + ' on file</span></label>' +
      '<span class="d1-seek-row">' +
        '<input id="d1-seek-q" name="q" class="d1-seek-i" type="text" list="d1-seek-keys"' +
          ' autocomplete="off" spellcheck="false"' +
          ' placeholder="lands_preserve · Protect Public Lands · land preserve">' +
        '<datalist id="d1-seek-keys">' + opts + '</datalist>' +
        '<button type="submit" class="d1-seek-go">Open</button>' +
      '</span>' +
      (miss
        ? '<p class="d1-seek-miss" role="status">The register carries no key for “' + esc(miss) +
          '”. Nothing was approximated — try a key, its label, or pick from the list.</p>'
        : '<p class="d1-seek-h">Every tracked key sits under one of the fourteen. Opening one by name ' +
          'commits that exact key and names the family it belongs to.</p>') +
    '</form>';
  }

  // ── THE SUB-KEY SHELF ─────────────────────────────────────────────────────
  // A bundle is fourteen curated groups of keys, and the ledger reads ONE key: a
  // person's formal record on `housing` and on `tariffs_china` are two different
  // records and merging them into a bundle-level band would be a characterisation
  // nothing in the engine produced. So a bundle prints its member keys and the
  // reader picks the one they came for. Nothing is chosen for them — picking a
  // default key would be this desk deciding which part of a bundle a reader meant.
  // THE CHILDREN COME FROM THE TABLE, IN THE TABLE'S ORDER. Asked of
  // PDXIssueFamily rather than read off the core object, so the chips a core
  // paints are exactly the keys the parent table files under it — that is what
  // put `lands_preserve`, `lands_keep_public`, `lands_balance` and `lands_local`
  // on the Climate, Energy & Land branch, each as its own chip. Four questions
  // about the public estate, four keys, four chips: nothing is merged onto one
  // chip and no chip stands for two poles.
  function childKeys(core) {
    var F = family();
    if (F && core && core.key) {
      try {
        var kids = F.childrenOf(core.key) || [];
        if (kids.length) return kids.filter(shippedIssue);
      } catch (e) {}
    }
    return ((core && core.keys) || []).filter(shippedIssue);
  }
  // A NESTED CHIP IS DRAWN UNDER ITS PARENT CHIP. PDXIssueFamily.subParentOf()
  // names a child that sits beneath a sibling (Get Money Out of Politics under
  // Transparency & Anti-Corruption); the two are stacked in one column so the
  // child reads as part of the parent. Both stay their own chip, their own key
  // and their own ledger — nothing is merged.
  function subParentKey(k) {
    var F = family();
    try { return (F && fn(F.subParentOf)) ? (F.subParentOf(k) || '') : ''; } catch (e) { return ''; }
  }
  function subKeyShelf(core, focusKey) {
    var keys = childKeys(core);
    if (keys.length < 2) return '';
    function chip(k, sub) {
      return '<button type="button" class="d1-chip is-key' + (sub ? ' is-sub' : '') + (k === focusKey ? ' is-open' : '') + '"' +
        skinAttrs(k) + (sub ? ' data-d1-sub-of="' + esc(sub) + '"' : '') +
        ' onclick="window.pdxDoor1Issue(\'' + jsq(k) + '\')">' +
        (sub ? '<span class="d1-chip-sub" aria-hidden="true">↳ </span>' : '') + esc(issueLabel(k)) + '</button>';
    }
    var nested = {};
    keys.forEach(function (k) { var p = subParentKey(k); if (p && keys.indexOf(p) >= 0) nested[k] = p; });
    return '<div class="d1-shelf d1-shelf-keys" role="group" aria-label="Keys inside ' +
      esc(core.label) + '">' + keys.map(function (k) {
        if (nested[k]) return '';
        var kids = keys.filter(function (c) { return nested[c] === k; });
        if (!kids.length) return chip(k, '');
        return '<span class="d1-chip-nest">' + chip(k, '') +
          kids.map(function (c) { return chip(c, k); }).join('') + '</span>';
      }).join('') + '</div>';
  }

  // ── THE WAY OUT OF THE DESK, INTO THE FILE ────────────────────────────────
  // The desk and the issue file paint the same body from the same function, and
  // until this pass that was the whole relationship: no control anywhere on the
  // desk said the body it was showing ALSO had an address. A reader scoped to
  // Climate Action & Clean Energy could see its census and had nothing to copy,
  // share or open in a tab — the URL existed and was unreachable from the one
  // screen most likely to want it.
  //
  // So: one control, on the lede of a leaf scope, and NOTHING for a family scope
  // — a core has no single ledger and therefore no file (issueProfileHtml answers
  // '' for one), and a control that promised otherwise would be the same broken
  // promise this pass came to fix. The key shelf is what a family scope offers.
  //
  // A REAL ANCHOR ON THE REAL ADDRESS, ASKED FOR AND NEVER SPELLED. One module
  // owns /i/ — pdx-issue-profile.js — and it is the only thing asked here, so
  // this desk cannot invent a path shape and a page without that module paints no
  // control at all rather than a link to nowhere. (The family table's permalink
  // hook is deliberately not consulted either: scripts/test-issue-family.mjs
  // holds the line that this desk paints from the key it already holds and gates
  // on no address, and one asker for one address is the same rule.)
  //
  // A plain click is answered in place by the file's own door, which is faster and
  // keeps the desk underneath; a modified click, a middle click and a document
  // where that door refuses all fall through to the anchor, which is what an
  // anchor is for. Nothing is nested inside anything clickable here.
  function issueFileAddr(key) {
    var A = window.PDXIssueProfile;
    try { if (A && fn(A.path)) { var p = A.path(key); if (p) return p; } } catch (e) {}
    return '';
  }
  function fileDoorClick(ev, key) {
    try {
      if (ev && (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || ev.button === 1)) return true;
      var A = window.PDXIssueProfile;
      if (A && fn(A.open) && A.open(key)) {
        if (ev && ev.preventDefault) ev.preventDefault();
        return false;
      }
    } catch (e) {}
    return true;
  }
  function fileDoorHtml(key) {
    var u = issueFileAddr(key);
    if (!u) return '';
    return '<p class="d1-filedoor"><a class="d1-filedoor-go" href="' + esc(u) +
      '" onclick="return window.PDXDoor1.fileDoorClick(event, \'' + jsq(key) + '\');">' +
      'Open issue file<span class="d1-filedoor-at">' + esc(u) + '</span></a></p>';
  }

  function issueDeskHtml() {
    var head = deskHead('Open an issue', 'Pick one. Then: what the formal record on it did, and who did it.');
    var list = coreIssues();
    if (!list.length) {
      return head + '<p class="d1-empty">The issue set is not loaded on this page yet.</p>';
    }
    var picked = sget(K_ISSUE);
    var t = resolveIssue(picked);
    var core = t && t.core;
    var focusKey = (t && t.focusKey) || '';
    // The cores carry their own hue too — CORE_ISSUE_COLORS is keyed by core id, so
    // the same skinAttrs() call answers for a bundle and for a leaf and no core-id
    // branch was needed here or in issue-colors.js.
    var shelf = '<div class="d1-shelf" role="group" aria-label="Tracked issues">' + list.map(function (c) {
      return '<button type="button" class="d1-chip' + (core && c.key === core.key ? ' is-open' : '') + '"' +
        skinAttrs(c.key) +
        ' onclick="window.pdxDoor1Issue(\'' + jsq(c.key) + '\')">' + esc(c.label) + '</button>';
    }).join('') + '</div>' + seekHtml();
    if (!core) {
      if (picked) {
        // A key we hold no bundle for. Nothing is listed and nothing is
        // approximated: the honest empty is the floor's own no-vehicle sentence.
        return head + shelf + '<p class="d1-empty">' + esc(emptyIssueNote()) + '</p>';
      }
      return head + shelf + '<p class="d1-lead">Pick an issue above.</p>';
    }

    var keyShelf = subKeyShelf(core, focusKey);

    // ── THE ISSUE FILE, WHERE A KEY IS ACTUALLY SELECTED ────────────────────
    // The scope sentence, the crumb, the census, the bands, the tail and the
    // measures are ONE function now — issueProfileHtml(key), above — because that
    // body also has an address of its own: /i/<key>. Two doors, one paint. What
    // stays here is the DESK's own chrome: the head, the thirteen chips, the seek
    // control and the sibling-key shelf. See the note over the function.
    // The file door sits between the desk's own chrome and the shared body, so
    // the body below it stays byte-for-byte what /i/<key> serves.
    if (focusKey) return head + shelf + keyShelf + fileDoorHtml(focusKey) + issueProfileHtml(focusKey);

    // ── THE BUNDLE OVERVIEW ─────────────────────────────────────────────────
    // No key selected yet, so no band set: what this can honestly report is the
    // inventory — who holds something formal somewhere inside the bundle — and
    // the way in to the reading, which is the key shelf above.
    var V = issueView();
    var pending = false;
    try { pending = !!(V && fn(V.votesPending) && V.votesPending()); } catch (e) { pending = false; }

    // The length of the shelf painted an inch above, read once and used by both
    // the footer sentence and the family note below, so the two cannot disagree
    // about how many keys this family holds.
    var kidN = childKeys(core).length;
    var people = issuePeople(core, '');
    var body;
    if (people === null) {
      body = '<p class="d1-empty">The issue ledger is not loaded on this page, so this desk cannot ' +
        'list anyone. Nothing was ranked.</p>';
    } else if (!people.length && pending) {
      // A read in flight is not an empty record. Saying "nothing on file" here
      // would be a finding produced by a pending request.
      body = '<p class="d1-claim-busy" role="status">Reading the roll-call record for this issue…</p>';
    } else if (!people.length) {
      body = '<p class="d1-empty">' + esc(emptyIssueNote()) + '</p>';
    } else {
      var BASE = '';
      try { BASE = String(window._PDX_ALIGN_BASE_TAG || ''); } catch (e) { BASE = ''; }
      body = '<ul class="d1-people">' + people.slice(0, LIST_CAP).map(function (r) {
        var acts = (r.voteCount || 0);
        var recs = (r.receiptCount || 0);
        var facts = [];
        if (acts) facts.push(acts + ' formal act' + (acts === 1 ? '' : 's') + ' on file');
        if (recs) facts.push(recs + ' receipt' + (recs === 1 ? '' : 's'));
        // BASELINE MARKED. tierKey 'voted' is buildRanking's own word for "a
        // record, with nothing stated to check it against" — the row rests on the
        // record baseline. The tag is the alignment lane's own.
        var base = (r.tierKey === 'voted' && BASE)
          ? '<span class="d1-base">' + esc(BASE) + '</span>' : '';
        // The row's own citation, whose LABEL is the bill number — so it was
        // already the door this pass is about, and all it needed was the sitting
        // that makes a repeated number an address.
        var cite = (r.voteCite && r.voteCite.number)
          ? '<button type="button" class="d1-cite" onclick="return window.pdxDoor1Bill(\'' +
            jsq(r.voteCite.number) + '\',\'' + jsq(billSitOf(r.voteCite)) + '\',this)">' +
            esc(r.voteCite.number) + '</button>' : '';
        return '<li class="d1-person">' +
          personLink(r.id, r.name || r.id, 'd1-person-a') + base +
          '<span class="d1-person-m">' + esc(facts.join(' · ')) + '</span>' + cite +
        '</li>';
      }).join('') + '</ul>' +
      // ── THE FOOTER PROMISES WHAT THE FAMILY HAS ───────────────────────
      // WHAT WAS WRONG. This sentence offered to "open the full <core> ledger"
      // and routed through pdxDoor1IssueFace, whose second branch is
      // PDXIssueView.open — so the reader who tapped it got the consistency
      // ranking of every tracked politician, party pills across the top, filed
      // under the family's name. Two wrong things at once: a family has no
      // ledger (a census is scoped to ONE key — see issueProfileHtml), and a
      // ranking of people is not the record on an issue.
      //
      // So it names what is actually there — the family's keys — and opens them
      // through the desk's one issue entry point, pdxDoor1Issue(core), which is
      // the same call the chip an inch above makes and the same landing
      // /i/<core> and the Eye's family row reach.
      (people.length > LIST_CAP
        ? '<p class="d1-more">' + (people.length - LIST_CAP) + ' more with a formal row somewhere in ' +
          'this bundle. ' + esc(core.label) + ' has no ledger of its own — ' +
          '<button type="button" class="d1-link" onclick="window.pdxDoor1Issue(\'' +
          jsq(core.key) + '\')">open its ' + kidN + ' key' + (kidN === 1 ? '' : 's') +
          '</button> and the record on the one you meant is read out.</p>'
        : '');
    }
    // (No scope sentence here, and there never was one: `scope` named a SELECTED
    // key, which is exactly what this branch does not have. It now lives inside
    // issueProfileHtml, where the key is known.)
    // ── A FAMILY OF KEYS, NOT A SINGLE FILE ─────────────────────────────────
    // Said out loud, on the shelf, in a length rather than a reading. A reader
    // who followed a family row in the Eye or an address naming one of the
    // thirteen arrives here, and what they are owed first is why there is no
    // single census on the screen: this core is a FAMILY, its records are the
    // keys filed under it, and which of them they meant is theirs to say. The
    // number is childKeys().length — the same chips painted an inch above — so
    // the sentence cannot claim a shelf that is not there.
    var famNote = '<p class="d1-fam-note"><b>' + esc(core.label) + '</b> is a family of ' +
      kidN + ' key' + (kidN === 1 ? '' : 's') + ', not a single file. ' +
      (kidN ? 'Pick one above to read what the record on it did.'
            : 'No key is filed under it yet, so there is nothing to read here.') + '</p>';
    return head + shelf + keyShelf + famNote +
      '<p class="d1-lead">Until then this is the ' +
      'inventory: who holds something formal somewhere inside ' + esc(core.label) + ', deepest file ' +
      'first. Not a reading, and not a match score.</p>' + body;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // DESK · MEASURE
  // ══════════════════════════════════════════════════════════════════════════
  function measureDeskHtml() {
    var head = deskHead('Open a measure / vehicle', 'Pick one. Then: who voted, and which issues it maps to.');
    var list = measures();
    if (!list.length) {
      return head + '<p class="d1-empty">The measure index has not loaded yet. Nothing here is guessed ' +
        'from a bill number.</p>';
    }
    var picked = sget(K_MEAS);
    var card = measureOf(picked);
    var shelf = '<div class="d1-shelf" role="group" aria-label="Measures on file">' + list.slice(0, LIST_CAP).map(function (b) {
      return '<button type="button" class="d1-chip' + (card && b.number === card.number ? ' is-open' : '') + '"' +
        ' onclick="window.pdxDoor1Measure(\'' + jsq(b.number) + '\')"' +
        ' title="' + esc(b.title || b.shortTitle || '') + '">' + esc(b.number) + '</button>';
    }).join('') + '</div>';
    if (!card) return head + shelf + '<p class="d1-lead">Pick a measure above.</p>';

    // MEMBERSHIP, NOT ORDER. The light index sometimes names a primary the
    // issueKeys array omits, so the flag adds a key that would otherwise be
    // lost — exactly the rule bill-detail.js states for the same field. It does
    // not promote anything to the front, and no key is derived here.
    var keys = (card.issueKeys || []).filter(Boolean);
    if (card.primaryIssue && keys.indexOf(card.primaryIssue) < 0) keys = keys.concat([card.primaryIssue]);

    var meta = [card.chamber, card.congress ? (card.congress + 'th Congress') : '', card.status]
      .filter(Boolean).map(esc).join(' · ');

    var maps = keys.length
      ? '<div class="d1-shelf d1-shelf-issues">' + keys.map(function (k) {
          return '<button type="button" class="d1-chip is-issue" onclick="window.pdxDoor1Issue(\'' +
            jsq(k) + '\')">' + esc(issueLabel(k)) + '</button>';
        }).join('') + '</div>'
      : '<p class="d1-empty">' + esc(MEASURE_NO_MAP) + '</p>';


    return head + shelf +
      '<div class="d1-meas">' +
        '<p class="d1-meas-n">' + esc(card.number) + '</p>' +
        '<p class="d1-meas-t">' + esc(card.title || card.shortTitle || '') + '</p>' +
        (meta ? '<p class="d1-out-meta">' + meta + '</p>' : '') +
        '<div class="d1-doors">' +
          '<button type="button" class="d1-door is-lead" onclick="return window.pdxDoor1Bill(\'' +
            jsq(card.number) + '\',\'' + jsq(billSitOf(card)) + '\',this)">Who voted on it</button>' +
          (card.source && card.source.url
            ? '<a class="d1-src" href="' + esc(card.source.url) + '" target="_blank" rel="noopener">🔗 ' +
              esc((card.source && card.source.label) || 'Official record') + '</a>' : '') +
        '</div>' +
        '<p class="d1-lead">Which issues it maps to</p>' + maps +
      '</div>';
  }

  // ══════════════════════════════════════════════════════════════════════════
  // THE DESK, AND ITS ONE FOOTER CONTROL
  // ══════════════════════════════════════════════════════════════════════════
  function deskHead(title, lead) {
    return '<div class="d1-desk-hd">' +
      '<h4 class="d1-desk-t">' + esc(title) + '</h4>' +
      '<p class="d1-desk-l">' + esc(lead) + '</p>' +
    '</div>';
  }

  // The next mode this reader has not used, in rail order. Null when they have
  // used all four — which is a fact about their path, not a completion figure.
  function nextMode(fromKey) {
    var u = used();
    for (var i = 0; i < MODES.length; i++) {
      var m = MODES[i];
      if (m.key !== fromKey && u.indexOf(m.key) < 0) return m;
    }
    return null;
  }

  function footHtml(openKey) {
    var nx = nextMode(openKey);
    if (nx) {
      return '<div class="d1-foot">' +
        '<button type="button" class="d1-next" onclick="window.pdxDoor1Next()"' +
          ' aria-label="' + esc('Next in Door 1: ' + nx.label) + '">' +
          'Next in Door 1 · ' + esc(nx.label) + ' <span aria-hidden="true">›</span></button>' +
      '</div>';
    }
    return '<div class="d1-foot">' +
      '<button type="button" class="d1-next" onclick="window.pdxDoor1Next()"' +
        ' aria-label="Every way in used this visit — back to the rail">' +
        'Next in Door 1 · back to the rail <span aria-hidden="true">↑</span></button>' +
    '</div>';
  }

  function deskHtml(openKey) {
    var body = '';
    if (openKey === 'claim') body = claimDeskHtml();
    else if (openKey === 'person') body = personDeskHtml();
    else if (openKey === 'issue') body = issueDeskHtml();
    else if (openKey === 'measure') body = measureDeskHtml();
    return '<div class="d1-desk" data-d1-mode="' + esc(openKey) + '">' + body + footHtml(openKey) + '</div>';
  }

  // ── Is there a desk to show at all ────────────────────────────────────────
  // Fail closed, like everything under Door 1's bridge. A mode whose module is
  // absent still paints its own honest line, but a page with NONE of the four
  // modules behind it has no desk, and an empty two-region shell would be
  // chrome promising work it cannot host.
  function anyMode() {
    if (claimCheck()) return true;
    if (issueView() && coreIssues().length) return true;
    if (measures().length) return true;
    if (window.PDXPersonLink && fn(window.PDXPersonLink.attrs)) return true;
    return false;
  }

  // Did the last sync() actually paint a desk? The collapse below hangs on this
  // and on nothing else: a section may only be reduced to "a view of the desk"
  // once the desk it is a view of is on the page and filled. Every path that
  // returns false from sync() clears it first, so a page that loses its mount
  // stops collapsing on the next pass.
  var _live = false;

  function sync() {
    var mount = el(AUTHORITY);
    if (!mount) { _live = false; return false; }
    var host = el(BODY_ID);
    if (!host) { _live = false; return false; }
    if (!anyMode()) {
      _live = false;
      host.innerHTML = '';
      try { mount.setAttribute('hidden', ''); } catch (e) {}
      return false;
    }
    try { mount.removeAttribute('hidden'); } catch (e) {}
    var openKey = readMode();
    markUsed(openKey);
    host.innerHTML =
      '<div class="d1-hd">' +
        '<div class="d1-eyebrow">Door 1 workspace</div>' +
        '<h3 class="d1-title">One desk: a claim, a person, an issue, a measure</h3>' +
        '<p class="d1-sub">Arrive with any one of the four. Stay here until you have a receipt — ' +
        'or until the record says, in its own words, that it does not hold one.</p>' +
      '</div>' +
      '<div class="d1-body">' + railHtml(openKey) + deskHtml(openKey) + '</div>';
    _live = true;
    views();
    // A remembered arrival is spent HERE and nowhere else — after _live, and
    // after views() has painted the stubs. Both matter: before _live the desk is
    // not on the page to be landed on, and before views() the section the reader
    // came from is still standing at full height above it, which moves the ground
    // the landing was measured against.
    if (_pending) { var _p = _pending; _pending = ''; scrollDesk('h:' + _p); }
    return true;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // VIEW CHROME · the four old Door 1 surfaces say what they are
  // ══════════════════════════════════════════════════════════════════════════
  // Same treatment Door 2 gave its three views, for the same reason: a heading
  // that looks like a product IS a product to a reader, and four of them under
  // one desk read as five things that happen to agree. Nothing is moved, nothing
  // is deleted, no module is told about this — each surface gets one strip at its
  // top saying which desk it is a view of and which mode it belongs to.
  // The stub, and it is the whole of the collapsed section: what this chapter was
  // called, that it is a view of the desk, and ONE control that puts it on the
  // desk. Three facts and one button — a second control here would be the start
  // of the section becoming a product again.
  function viewStrip(view, title) {
    // THE MODE COMES FROM THE MAP, NOT FROM THE STRIP. modeForWorkId() is the
    // same function the hash arrival uses, so the control on a stub and a deep
    // link to the section under it cannot land on different modes. `view.mode`
    // is only the fallback for a call that hands over a view this table does not
    // list, which VIEWS itself never does.
    var mode = modeForWorkId(view.id) || view.mode;
    var m = modeOf(mode) || {};
    return '' +
      '<div class="d1-view-strip">' +
        '<span class="d1-view-kick">A VIEW of the Door 1 workspace</span>' +
        '<span class="d1-view-name">' + esc(title || view.label) + '</span>' +
        '<span class="d1-view-job">' + esc(view.job) + '</span>' +
        '<button type="button" class="d1-view-open"' +
          ' data-d1-view="' + esc(view.id) + '" data-d1-to="' + esc(mode) + '"' +
          ' onclick="return window.PDXDoor1.toDesk(\'' + jsq(mode) + '\');"' +
          ' title="' + esc('Opens on the desk as ' + (m.label || 'one mode') +
            ' — one mode at a time, without leaving the page') + '"' +
          ' aria-label="' + esc('Open in Door 1: ' + (m.label || view.label)) + '">' +
          'Open in Door 1 <span aria-hidden="true">↑</span></button>' +
      '</div>';
  }
  // The chapter's own title, read off the section rather than restated here, so
  // the stub cannot end up naming something the section does not call itself.
  // Three sources, strongest first, and no cache — all four of these sections
  // ship EMPTY in index.html and are painted by their own modules on their own
  // schedules, so a title captured on the first pass would be the fallback
  // forever. Re-read on every paint, and the settle schedule upgrades it the
  // moment the module has painted a heading. Hiding the body does not hide it
  // from this: display:none changes nothing about textContent.
  //
  //   1. the heading the module painted — what a sighted reader saw
  //   2. the section's aria-label — its own accessible name, in index.html
  //   3. the short label in VIEWS — always available, never wrong
  function titleOf(host, view) {
    var t = '';
    try {
      var h = host.querySelector && host.querySelector('h1, h2, h3');
      if (h) t = String(h.textContent || '').replace(/\s+/g, ' ').trim();
    } catch (e) { t = ''; }
    if (!t) {
      try { t = String(host.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim(); }
      catch (e) { t = ''; }
    }
    if (t.length > 90) t = '';
    return t || view.label;
  }
  function paintView(view) {
    var host = el(view.id);
    if (!host) return false;
    host.setAttribute('data-door1-view', view.id);
    host.setAttribute('data-door1-of', AUTHORITY);
    host.setAttribute('data-door1-mode', view.mode);
    var slotId = 'd1-strip-' + view.id;
    var slot = el(slotId);
    if (!slot || slot.parentNode !== host) {
      slot = document.createElement('div');
      slot.id = slotId;
      slot.className = 'd1-strip-slot';
      host.insertBefore(slot, host.firstChild);
    }
    slot.innerHTML = viewStrip(view, titleOf(host, view));
    // ── THE COLLAPSE ────────────────────────────────────────────────────────
    // One attribute, and door1-workspace.css hides every child of the section
    // EXCEPT this slot. The body is not emptied, not detached and not moved: it
    // is still in the document, still addressable, and the module that owns it
    // can keep painting into it without knowing any of this happened. Deep links
    // still land here — the router opens the layer and scrolls to the section,
    // and the wrapper on it has already put the matching mode on the desk.
    if (_live) host.setAttribute('data-door1-collapsed', '1');
    return true;
  }
  function views() {
    // Only once there is a desk for them to be views OF. Labelling a surface a
    // view of something that never mounted — or collapsing it in favour of a desk
    // that is not there — would be the one lie this chrome exists to prevent.
    if (!el(AUTHORITY) || !el(BODY_ID)) return;
    VIEWS.forEach(function (v) { paintView(v); });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ACTIONS
  // ══════════════════════════════════════════════════════════════════════════
  // ── WHERE AN ARRIVAL LANDS ────────────────────────────────────────────────
  // One node, and it is the desk's own mount. Stated as a function with a wall
  // in it rather than as `el(AUTHORITY)` inline, because the two wrong answers
  // are both live ids on this page and both were reachable before: a WORK_ID
  // section, which is ONE LINE once the desk has painted and collapsed it, and
  // Door 2's workspace, which belongs to the election loop and is nobody's
  // Door 1 destination. Neither can be returned from here.
  var NEVER = ['pdx-ballot-workspace', 'pdx-door2-spine',
    'hero-receipt', 'say-vs-do', 'issue-front-door', 'hr1-showcase'];
  function deskNode() {
    if (NEVER.indexOf(AUTHORITY) >= 0) return null;   // unreachable by construction
    var mount = el(AUTHORITY);
    if (mount) return mount;
    // No mount, but a painted desk card: land on the card itself rather than
    // give up and leave the reader wherever the router put them.
    var body = el(BODY_ID);
    if (!body) return null;
    try {
      var card = body.querySelector && body.querySelector('.d1-desk');
      if (card) return card;
    } catch (e) {}
    return body;
  }

  // ── CLEARANCE FOR THE FIXED NAV ───────────────────────────────────────────
  // app.css states html{scroll-padding-top: calc(var(--pdx-chrome) + 0.5rem)},
  // and index.html MEASURES --pdx-chrome off the bottom of the nav's Eye row, so
  // every scrollIntoView on this page already comes to rest below the fixed bar
  // rather than under it. That is the primary path here, and reading the same
  // property for the fallback is deliberate: one number for the whole page, so
  // the desk cannot land at a different height from every other jump on it.
  function chromePx() {
    var raw = '';
    try {
      var root = document.documentElement;
      if (root && root.style && root.style.getPropertyValue) raw = root.style.getPropertyValue('--pdx-chrome');
      if (!raw && window.getComputedStyle) raw = window.getComputedStyle(root).getPropertyValue('--pdx-chrome');
    } catch (e) { raw = ''; }
    var n = parseFloat(String(raw || ''));
    if (!isFinite(n) || n <= 0) return 0;
    if (/r?em/.test(String(raw))) n = n * 16;     // the page's own root size
    return n + 8;                                  // the +0.5rem the sheet adds
  }
  function landOn(node) {
    if (!node) return;
    var padded = true;
    try { padded = !!(window.CSS && window.CSS.supports && window.CSS.supports('scroll-padding-top', '1px')); }
    catch (e) { padded = true; }
    if (!padded && node.getBoundingClientRect && window.scrollTo) {
      var top = 0;
      try {
        top = node.getBoundingClientRect().top +
          (window.pageYOffset || (document.documentElement && document.documentElement.scrollTop) || 0) -
          chromePx();
      } catch (e) { top = -1; }
      if (top >= 0) {
        try { window.scrollTo({ top: top, behavior: 'smooth' }); return; }
        catch (e) { try { window.scrollTo(0, top); return; } catch (e2) {} }
      }
    }
    if (!node.scrollIntoView) return;
    try { node.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    catch (e) { try { node.scrollIntoView(true); } catch (e2) {} }
  }

  // The same settle pattern index.html's router uses, for the same reason: the
  // four sections below the desk carry content-visibility:auto, so the browser
  // measures them at a placeholder height on the first frame and the offset
  // computed then can be far off once they render — and the desk's own body is
  // being painted in the same tick. So the scroll is re-issued while the ground
  // is still MOVING and stops the moment it holds still: at most three attempts
  // inside a second, short enough never to fight a reader who has started
  // scrolling somewhere else themselves.
  //
  // The dedupe below is keyed on WHICH arrival asked, not on the clock alone. It
  // exists because one entrance can call in twice — index.html's land() and this
  // file's own hashchange listener both answer the same hash — and a time-only
  // guard also swallowed the next DIFFERENT arrival if it came fast, which is a
  // reader tapping one stub and then another and watching the second do nothing.
  var _land = { key: '', at: 0 };
  function scrollDesk(key) {
    key = String(key == null ? ('m:' + (sget(K_MODE) || '')) : key);
    var now = Date.now ? Date.now() : +new Date();
    if (_land.key === key && (now - _land.at) < 250) return;
    _land.key = key; _land.at = now;
    var tries = 0, prev = null;
    function step() {
      var node = deskNode();
      if (!node) return;
      if (!node.getBoundingClientRect) { landOn(node); return; }
      var top;
      try {
        top = node.getBoundingClientRect().top +
          (window.pageYOffset || (document.documentElement && document.documentElement.scrollTop) || 0);
      } catch (e) { landOn(node); return; }
      if (prev !== null && Math.abs(top - prev) < 24) return;   // settled
      prev = top;
      landOn(node);
      if (++tries >= 3) return;
      try { setTimeout(step, tries === 1 ? 320 : 700); } catch (e) {}
    }
    if (window.requestAnimationFrame) {
      try { window.requestAnimationFrame(function () { setTimeout(step, 40); }); return; } catch (e) {}
    }
    try { setTimeout(step, 60); } catch (e) { step(); }
  }
  // The old name, kept because it is what every mode change on this desk calls.
  function scrollHere() { scrollDesk(); }

  // Opening a mode repaints in place and never navigates. That is the point: the
  // loop's four steps used to be four sections with four headings.
  window.pdxDoor1Open = function (key, opts) {
    if (!modeOf(key)) return false;
    sset(K_MODE, key);
    markUsed(key);
    sync();
    if (!(opts && opts.quiet)) scrollHere();
    return true;
  };

  // ══════════════════════════════════════════════════════════════════════════
  // ARRIVAL · a WORK_ID hash lands on the desk, in the mode that hash means
  // ══════════════════════════════════════════════════════════════════════════
  // WHAT WAS WRONG. index.html's hash handler opened the work layer and scrolled
  // to the SECTION the hash named. That was right while those sections were
  // chapters; it stopped being right the moment the desk collapsed them, because
  // the thing the reader then arrived at was a single line saying "a view of the
  // Door 1 workspace" — sitting immediately above Door 2's headline, which is
  // what filled their screen. Meanwhile the mode was set by a wrapper on the
  // router, so whether the rail agreed with the URL depended on whether this
  // deferred script had booted before that handler ran. Cold, it often had not,
  // and the rail kept whatever mode the session was last left on.
  //
  // WHAT HAPPENS NOW. The hash is read here, on load and on every change, and
  // one function does all four things in one order that cannot come apart:
  // open the layer (so the section still paints, so the stub still has its own
  // title to show), set the mapped mode, paint the desk, land on the desk.
  //
  // A hash that is not a WORK_ID leaves this function immediately and takes no
  // scroll with it.
  var _arr = { id: '', t: 0 };
  var _pending = '';
  function arrive(id, opts) {
    id = String(id == null ? '' : id).replace(/^#/, '');
    var mode = modeForWorkId(id);
    if (!mode) return false;
    // No mount means no desk on this page — an older cached index.html, or any
    // page carrying the four surfaces without the desk. There the sections are
    // standing at full height and the section IS the honest destination, so the
    // shipped router keeps the arrival and this says so by answering false.
    if (!el(AUTHORITY)) return false;
    var now = Date.now ? Date.now() : +new Date();
    // A click on an anchor and the hashchange that same click causes are ONE
    // arrival. Without this the second one restarts the scroll mid-flight, and
    // it would also cancel a still-pending first arrival.
    if (_arr.id === id && (now - _arr.t) < 700) return true;
    _arr.id = id; _arr.t = now;
    // The layer opens and the surface gets its chance to paint — the stub reads
    // its title off the section's own heading, and a section that never painted
    // has no heading to read. `noScroll` is the whole of what changed on the
    // router's side: it does everything it did except take the reader to a stub.
    if (fn(window.pdxDoorWork)) {
      try { window.pdxDoorWork(id, { noScroll: true }); } catch (e) {}
    }
    // The mode goes in whether or not a desk can paint yet, so the rail is
    // already on the right item the first time one can.
    sset(K_MODE, mode);
    markUsed(mode);
    _pending = id;
    sync();          // consumes _pending and lands, if a desk actually painted
    settle(0);       // and keeps the arrival alive while none has
    return true;
  }

  // THE ARRIVAL IS REMEMBERED, NOT DROPPED. This desk is a deferred script
  // reading five other deferred modules, so a cold hash can genuinely land
  // before anyMode() is true and sync() has anything to paint — and that is the
  // exact window in which the reader used to be parked on a section that then
  // turned into a one-line stub underneath them. So the id is held and every
  // later successful sync() takes it. Four passes inside two seconds; after that
  // there is no desk coming, and the scroll goes back to the router that owns
  // the full-height section.
  var _wait = [120, 400, 900, 1600];
  function settle(tries) {
    if (!_pending) return;
    if (_live) { var _p = _pending; _pending = ''; scrollDesk('h:' + _p); return; }
    if (tries >= _wait.length) {
      var id = _pending;
      _pending = '';
      if (fn(window.pdxDoorWork)) { try { window.pdxDoorWork(id); } catch (e) {} }
      return;
    }
    try {
      setTimeout(function () { sync(); settle(tries + 1); }, _wait[tries]);
    } catch (e) {}
  }

  window.pdxDoor1Next = function () {
    var nx = nextMode(readMode());
    if (nx) return window.pdxDoor1Open(nx.key);
    scrollHere();
    return false;
  };

  window.pdxDoor1ClaimInput = function (v) { sset(K_CLAIM, v); };

  window.pdxDoor1Claim = function () {
    var C = claimCheck();
    if (!C) return false;
    var node = el('pdx-d1-claim');
    var txt = node ? String(node.value || '') : sget(K_CLAIM);
    sset(K_CLAIM, txt);
    var shaped = false;
    try { shaped = !!C.looksLikeClaim(txt); } catch (e) { shaped = false; }
    if (!shaped) {
      // The shipped thresholds decide this, and they are already printed under
      // the field. Repaint so the field keeps what was typed and stop.
      sync();
      return false;
    }
    var p = null;
    try { p = C.check(txt); } catch (e) { p = null; }
    sync();
    if (p && fn(p.then)) p.then(function () { sync(); }, function () { sync(); });
    return true;
  };

  window.pdxDoor1Person = function () {
    try { if (fn(window.pdxOpenEye)) { window.pdxOpenEye(); return true; } } catch (e) {}
    var i = el('pdx-eye-input');
    if (i && i.focus) { try { i.focus(); return true; } catch (e) {} }
    return false;
  };

  window.pdxDoor1Dossier = function (pid) {
    var PL = window.PDXPersonLink;
    try { if (PL && fn(PL.open) && PL.open(pid, { section: 'record' })) return true; } catch (e) {}
    try { if (fn(window.showProfile)) { window.showProfile(pid); return true; } } catch (e) {}
    return false;
  };

  window.pdxDoor1Issue = function (key) {
    var t = resolveIssue(key);
    sset(K_ISSUE, String(key || ''));
    if (!t) { sync(); return false; }
    note('issue', t.focusKey || t.core.key);
    // Ask the ledger for this issue's roll-call evidence before ranking it — the
    // read is the ledger's own, and without it a cold page reads an UNLOADED
    // record as an empty one and then prints the record lane's no-vehicle
    // sentence over it.
    //
    // THE TARGET GOES IN, NOT THE KEY. PDXIssueView.warmVotes takes either, and
    // the target resolveIssue already built is the whole answer — the exact key
    // plus the core the parent table files it under — so it is what gets handed
    // over rather than making a second module resolve the same question again.
    //
    // No callback: the export does not take one, and the desk does not need one.
    // The ledger fires 'pdx-issue-votes' once per batch and boot() re-syncs on it,
    // which is one repaint for two surfaces instead of one repaint each.
    var V = issueView();
    try {
      if (V && fn(V.warmVotes)) V.warmVotes(t.core, t.focusKey || '');
    } catch (e) {}
    // …and, where a key is actually selected, the full record for the people that
    // read has already discovered — the ledger reads the formal-pattern index,
    // and the index reads a member's whole record. See WARMING THE FIELD.
    if (t.focusKey) {
      try {
        warmLedger((issuePeople(t.core, t.focusKey) || []).map(function (p) { return p && p.id; }));
      } catch (e) {}
    }
    if (readMode() !== 'issue') return window.pdxDoor1Open('issue');
    sync();
    return true;
  };

  // The typeahead's submit. Resolves through issueKeyFor and then hands off to
  // the ordinary pick, so a key opened by name is the same pick as a key opened
  // from the shelf — same warm, same note, same ledger. A miss is recorded and
  // said out loud rather than being folded into the nearest bundle.
  window.pdxDoor1IssueSeek = function (text) {
    var raw = String(text == null ? '' : text).trim();
    var key = raw ? issueKeyFor(raw) : '';
    if (!key) { sset(K_SEEK, raw); sync(); return false; }
    sset(K_SEEK, '');
    window.pdxDoor1Issue(key);
    return false;
  };

  window.pdxDoor1Measure = function (num) {
    var card = measureOf(num);
    if (!card) return false;
    sset(K_MEAS, card.number);
    note('measure', card.number);
    // Picking lands on the desk that shows the pick, same as an issue. A pick
    // recorded on a mode the reader is not looking at is a pick they cannot see.
    if (readMode() !== 'measure') return window.pdxDoor1Open('measure');
    sync();
    return true;
  };

  // ── THERE IS NO SECOND ISSUE DOOR ON THIS DESK ────────────────────────────
  // window.pdxDoor1IssueFace used to live here: a three-branch cascade whose
  // middle branch was PDXIssueView.open(key), and the desk's bundle footer was
  // its only caller. That footer now calls pdxDoor1Issue, so the cascade had no
  // caller left and its middle branch was a standing invitation to hand a core
  // key to the ranking again. The desk has ONE issue entry point —
  // window.pdxDoor1Issue — and bill-detail.js keeps its own /issue/<key>
  // cascade for the surface that actually wants an issue page.

  // ── THE SLICE CONTROL ─────────────────────────────────────────────────────
  // One handler for every chip and the name box, in the same idiom as this
  // desk's other inline controls. It sets state and re-applies the hide pass; it
  // never repaints, which is what keeps a half-typed name in the box and the
  // focus ring on it. A chip pressed twice clears itself, because the way out of
  // a slice has to be the same tap that got in.
  window.pdxDoor1Slice = function (kind, val) {
    var k = String(kind || ''), v = String(val == null ? '' : val);
    if (k === 'clear') { _sl.dir = ''; _sl.ch = ''; _sl.q = ''; }
    else if (k === 'q') { _sl.q = v.trim().toLowerCase(); }
    else if (k === 'dir' || k === 'ch') { _sl[k] = (_sl[k] === v) ? '' : v; }
    else return false;
    try { sliceApply(); } catch (e) {}
    return false;
  };

  // ── THE ONE BILL DOOR THIS DESK OWNS ────────────────────────────────────────
  // Every measure identity printed on /i/<key> — the ledger's measure cards, the
  // bill number beside a person's row, the measure desk's own headline — opens the
  // shipped bill panel through this one function, and nothing here invents a
  // second address shape for it.
  //
  // THE SITTING TRAVELS WITH THE NUMBER NOW. It did not, and that was a real
  // defect on the state half of the record rather than a tidiness point: "H.B.
  // 208" names a different bill in every Utah general session and "H.R. 22" names
  // a different one in every congress, so a number handed over alone let the panel
  // resolve whichever sitting it happened to see first. `window.pdxBillSit` is
  // consistency.js's own reader for that field and is used rather than copied, so
  // the two surfaces cannot address different sessions from the same number.
  //
  // AND A MISSING BILL FILE IS SAID, NOT SUBSTITUTED. The old fallback opened the
  // bills INDEX when the panel was absent — a reader who asked for H.B. 400 got a
  // list of every measure instead, which looks like the app ignoring the tap. The
  // control now says what is true about it, on itself, and stays put.
  var D1_NOFILE = 'No bill page on file';
  // TWO SHAPES, TWO OWNERS, NO THIRD COPY. A voting-record item spells the sitting
  // as measureIdent.session-or-congress (consistency.js's window.pdxBillSit); a
  // bills-index card spells it as externalIds.utahSession-or-congress
  // (PDXBillDetail.sittingOf). Both are asked, in that order, and nothing here
  // re-implements either — a desk that guessed at the field would be the one place
  // a printed number could open a different session than the one printed with it.
  function billSitOf(o) {
    if (!o) return '';
    try { if (fn(window.pdxBillSit)) { var a = window.pdxBillSit(o); if (a) return a; } } catch (e) {}
    try {
      var B = window.PDXBillDetail;
      if (B && fn(B.sittingOf)) return B.sittingOf(o) || '';
    } catch (e) {}
    return '';
  }
  function billDeny(el, num) {
    try {
      if (!el || !el.setAttribute) return false;
      el.setAttribute('data-d1-nofile', '1');
      el.setAttribute('aria-disabled', 'true');
      el.setAttribute('title', D1_NOFILE + (num ? ' for ' + num : ''));
      if (el.querySelector && el.querySelector('.d1-nofile')) return false;
      var note = document.createElement('span');
      note.className = 'd1-nofile';
      note.textContent = D1_NOFILE;
      el.appendChild(note);
    } catch (e) {}
    return false;
  }
  window.pdxDoor1Bill = function (num, sit, el) {
    if (!num) return false;
    try {
      if (el && el.getAttribute && el.getAttribute('data-d1-nofile')) return false;
    } catch (e) {}
    try {
      if (window.PDXBillDetail && fn(window.PDXBillDetail.open) &&
          window.PDXBillDetail.open(num, String(sit == null ? '' : sit)) !== false) return true;
    } catch (e) {}
    // THE PANEL IS NOT ON EVERY PAGE THAT PRINTS A BILL. /i/<key> (issue.html)
    // loads neither bill-detail.js nor the bills client, so PDXBillDetail is
    // undefined there and every ledger bill door — H.R. 7567 on /i/rural_ag
    // among them — fell through to "No bill page on file", even though the
    // bill has its own page at /b/<sitting>/<number> (and is in
    // bill-search-index.js and bill-official.json). When the panel cannot
    // answer, go to that page instead, the same address the bills added from
    // the topic list already link to. The refusal is kept only for a bill that
    // is genuinely not on file anywhere we can check.
    var href = billPageHrefOnFile(num, sit);
    if (href) {
      try { window.location.assign(href); return true; } catch (e) {}
    }
    return billDeny(el, num);
  };
  function billNorm(n) { return String(n || '').toUpperCase().replace(/\s+/g, ' ').trim(); }
  function billPagePath(sit, num) {
    var e = encodeURIComponent;
    return sit ? '/b/' + e(sit) + '/' + e(num) : '/b/' + e(num);
  }
  // The bill's own page address when it is on file, else ''. On file means: a
  // row in the bill-page index (PDX_BILL_SEARCH), a card in PDX_BILLS_INDEX, or
  // a document in bill-official.json if that file has been read. With a sitting,
  // the match is sitting AND number, so H.R. 1 of one congress never opens
  // another's. If no index is loaded at all, the page address is still the
  // honest destination: the bill page itself says when nothing is on file.
  function billPageHrefOnFile(num, sit) {
    var want = billNorm(num), s = billNorm(sit);
    if (!want) return '';
    var sawIndex = false;
    try {
      var rows = window.PDX_BILL_SEARCH;
      if (Array.isArray(rows)) {
        sawIndex = true;
        var loose = '';
        for (var i = 0; i < rows.length; i++) {
          var r = rows[i];
          if (!r || billNorm(r[1]) !== want) continue;
          var rs = String(r[0] || '');
          if (!s || billNorm(rs) === s) return billPagePath(rs || sit, String(r[1]));
          if (!loose) loose = rs;
        }
      }
    } catch (e) {}
    try {
      var idx = window.PDX_BILLS_INDEX;
      if (Array.isArray(idx)) {
        sawIndex = true;
        for (var j = 0; j < idx.length; j++) {
          var b = idx[j];
          if (b && billNorm(b.number) === want && (!s || billNorm(b.congress || '') === s)) return billPagePath(sit || String(b.congress || ''), String(b.number));
        }
      }
    } catch (e) {}
    try {
      var off = window.__pdxOfficialDocs || null;
      if (off && off[String(sit || '') + '|' + String(num)]) return billPagePath(sit, num);
    } catch (e) {}
    if (!sawIndex) return billPagePath(sit, num);
    // Sitting given but only another sitting is on file: do not open a different
    // bill under the same number.
    if (s) return '';
    return '';
  }

  // ── THE WHOLE ROW IS THE DOOR ─────────────────────────────────────────────
  // WHAT WAS WRONG. A measure row is three controls wide — the number, the title
  // and "Who voted on it" — and the two inches of row between them did nothing.
  // On a phone that is most of the row: a reader taps the card, nothing happens,
  // and they conclude the list is a table rather than a set of doors.
  //
  // WHY IT IS A DELEGATE AND NOT AN ATTRIBUTE ON THE <li>. The row already holds
  // real <button>s, and this row's markup is byte-identical to what the desk has
  // always printed — so there is nothing new inside it to nest and nothing new on
  // it to announce. A tap that landed on one of those controls is THAT control's
  // tap and is left alone; a tap on the row's own space opens the row's first
  // door, which is the bill file the number already points at. The number is read
  // off that button rather than restated on the row, so there is exactly one copy
  // of the address per row and no way for the two to disagree.
  //
  // AND THE ROW IS NOT A CONTROL ITSELF. No role, no tabindex, no accessible name
  // on the <li> — the same shape the dossier's driver rows use, for the same
  // reason (see the note in scripts/test-row-tap-dossier.mjs): announcing a
  // button that contains three buttons gives a screen reader four names for one
  // row and a keyboard no way to reach the inner ones. The buttons inside stay
  // the focus stops; this is the pointer's twin of tapping the number.
  var ROW_CTL = 'button,a,summary,input,select,textarea,label,[role="button"],[role="link"]';
  function billRowTap(ev) {
    try {
      var t = ev && (ev.target || ev.srcElement);
      if (!t || !fn(t.closest)) return;
      var row = t.closest('li.d1-led-b');
      if (!row) return;
      // A control inside this row answers its own tap. (closest() may walk out of
      // the row into an ancestor control, which is not this row's business.)
      var ctl = t.closest(ROW_CTL);
      if (ctl && row.contains && row.contains(ctl)) return;
      var door = row.querySelector ? row.querySelector('.d1-bdoor') : null;
      if (!door || !fn(door.click)) return;
      door.click();
    } catch (e) {}
  }

  window.PDXDoor1 = {
    AUTHORITY: AUTHORITY,
    MODES: MODES,
    VIEWS: VIEWS,
    CLAIM_MISS: CLAIM_MISS,
    MEASURE_NO_MAP: MEASURE_NO_MAP,
    sync: sync,
    views: views,
    // Exposed so scripts/test-issue-file-first-screen.mjs can drive the row tap
    // over a tree rather than only assert that a listener was bound.
    billRowTap: billRowTap,
    open: window.pdxDoor1Open,
    next: window.pdxDoor1Next,
    // Back to the desk from a view, landing on the mode that view belongs to.
    // The ONE handler behind every "Open in Door 1" control on the page, and the
    // same landing the hash gets: set the mode, paint it, then scroll to the
    // desk — never to the stub the reader just left, and never to Door 2.
    toDesk: function (mode) {
      if (modeOf(mode)) window.pdxDoor1Open(mode);
      else scrollDesk();
      return false;
    },
    // The hash arrival, exported so index.html's router can hand a WORK_ID over
    // instead of scrolling to a stub. Answers false for a hash this desk does
    // not own, which is what lets the router keep its own behaviour for it.
    arrive: arrive,
    _workMode: modeForWorkId,
    _hashId: hashId,
    _deskNode: deskNode,
    // Reads, for the harness and for the view chrome. Pure — nothing here
    // computes a score, a share or an order the desk does not already print.
    _mode: readMode,
    _used: used,
    _counts: counts,
    _next: nextMode,
    _seen: seen,
    _note: note,
    _people: issuePeople,
    _resolveIssue: resolveIssue,
    // The key shelf a core paints, for scripts/test-money-out-voice.mjs: a nested
    // chip (PDXIssueFamily.subParentOf) is drawn beneath its parent chip.
    _keyShelf: function (coreKey, focusKey) {
      var list = (window.CORE_NATIONAL_ISSUES || []);
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].key === coreKey) return subKeyShelf(list[i], focusKey || '');
      return '';
    },
    // ── THE ISSUE-KEY RESOLVER, SHARED ────────────────────────────────────
    // The Eye asks the same question this desk's typeahead asks — "does this
    // phrase name a tracked key?" — and it has to get the same answer, or a
    // reader follows a search hit to a desk that opens something else. One
    // resolver, one owner, exported rather than re-implemented.
    issueKeyFor: issueKeyFor,
    issueLabelFor: issueLabel,
    trackedKeys: trackedKeys,
    // ── THE ISSUE FILE'S ONE BUILDER ──────────────────────────────────────
    // Exported for the address at /i/<key>, and for nothing else. This is the
    // SAME function issueDeskHtml() calls when a chip is tapped, which is what
    // makes the two doors one paint rather than two surfaces that agree today.
    // PDXIssueProfile.html(key) is a one-line delegation to it.
    issueProfile: issueProfileHtml,
    // The same census as integers, for the file's letterhead — see the note over
    // the function. One engine, two readers: the desk prints them as prose, /i/
    // prints them as an inventory line, and neither counts anybody twice.
    issueCensus: issueCensus,
    // The filter row's one control, and the state behind it — exported for the
    // inline handlers in the markup above and for a harness that has to prove the
    // builder's string does not change when a chip is pressed.
    issueSlice: window.pdxDoor1Slice,
    _slice: function () { return { key: _sl.key, dir: _sl.dir, ch: _sl.ch, q: _sl.q }; },
    _sliceApply: sliceApply,
    // The lede's file control, for the inline handler in the markup above. It
    // decides one thing — whether the file's own door answered the tap — and
    // hands the click back to the anchor when it did not.
    fileDoorClick: fileDoorClick,
    // ── ONE MEASURE COUNT, AND IT IS THE LEDGER'S ──────────────────────
    // This is the reader every surface OUTSIDE the pane uses to say how many
    // measures a key has — today that is the Eye's key card. It used to call
    // ledgerMeasures with no rows, which is the static index and only the static
    // index, while the pane's own badge and /i/<key>'s letterhead both read the
    // ledger's union of index-mapped and act-discovered measures. Two readers,
    // two answers, and they were not close: warm `climate_action` came back 5
    // from the ledger and 3 from here; `cost_living` 9 and 2.
    //   A reader who saw "2 measures on file map here" on the Eye card and
    //   "9 measures mapped" on the file it opens has no way to decide which
    // number the app means, and both surfaces are the app talking. So there is
    // now one reader: the ledger's, which is the larger and the honest one,
    // because a measure discovered from a member's own act IS on file for this
    // key — the static index simply had not been curated to say so.
    //   The empty-row fallback is kept, not as a second answer but as the answer
    // when the ledger cannot be built at all. It is a floor under a thrown
    // error, and it can only ever undercount.
    issueMeasures: function (key) {
      try {
        var led = issueLedger(null, key);
        if (led && led.measures) return led.measures;
      } catch (e) { /* fall through to the index-only floor */ }
      try { return ledgerMeasures([], key); } catch (e2) { return []; }
    },
    _ledger: issueLedger,
    _seek: window.pdxDoor1IssueSeek,
    _measures: measures,
    _emptyIssueNote: emptyIssueNote,
    _strip: viewStrip,
    _title: titleOf,
    // Is a desk painted right now — the single condition the collapse hangs on.
    _live: function () { return _live; }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // STAYING IN STEP · WORK_IDS still route, and the rail still counts
  // ══════════════════════════════════════════════════════════════════════════
  // Two wrapping jobs, both in the door2-spine idiom — wrap the shipped entry
  // point rather than poll, and mark each wrapper so a double boot cannot stack
  // two of them.
  //
  //   ROUTING. index.html's openWork(id) and pdxDoor(mode) are Door 1's existing
  //   navigation. A deep link to #hr1-showcase, a nav item, a shared hash and a
  //   door in the chooser all pass through one of those two, so wrapping them is
  //   how every one of those entrances also selects the desk mode it belongs to
  //   — without touching the router, and without a fifth door.
  //
  //   COUNTING. The rail's four figures are counts of events that already happen
  //   on the shipped surfaces: a claim checked, a file opened, an issue opened, a
  //   measure opened. Each is recorded where it happens, so the rail cannot
  //   report activity that did not occur and cannot miss activity that did.
  function wrapWin(name, flag, after) {
    if (!fn(window[name]) || window[name][flag]) return;
    var orig = window[name];
    var w = function () {
      var out;
      try { out = orig.apply(this, arguments); } catch (e) { out = undefined; }
      try { after.apply(null, arguments); } catch (e) {}
      return out;
    };
    w[flag] = true;
    try { window[name] = w; } catch (e) {}
  }
  function wrapObj(obj, name, flag, after) {
    if (!obj || !fn(obj[name]) || obj[name][flag]) return;
    var orig = obj[name];
    var w = function () {
      var out;
      try { out = orig.apply(this, arguments); } catch (e) { out = undefined; }
      try { after.apply(null, arguments); } catch (e) {}
      return out;
    };
    w[flag] = true;
    try { obj[name] = w; } catch (e) {}
  }

  // modeForWorkId() is declared once, up beside VIEWS, because it is the arrival
  // table for the hash and the stubs as well as for this wrapper.

  function hook() {
    // WORK_ID → mode. `quiet` because the router is already scrolling the reader
    // to the surface they named; a second scroll to the desk would fight it.
    wrapWin('pdxDoorWork', '__d1Route', function (targetId) {
      var m = modeForWorkId(String(targetId || ''));
      if (m) window.pdxDoor1Open(m, { quiet: true });
    });
    // The chooser's five doors. 'bills' and 'receipts' are not chooser doors but
    // are reached by the nav, and both belong to a mode here.
    wrapWin('pdxDoor', '__d1Door', function (mode) {
      var map = { person: 'person', claim: 'claim', issue: 'issue', bill: 'measure', bills: 'measure', receipts: 'claim' };
      var m = map[String(mode || '')];
      if (m) window.pdxDoor1Open(m, { quiet: true });
    });

    // A file opened, anywhere on the page. openModal is the renderer every path
    // funnels into (PDXPerson.open and showProfile both reach it), so one
    // wrapper counts every way in.
    wrapWin('openModal', '__d1Person', function (pid) {
      note('person', pid);
      sync();
    });
    wrapObj(window.PDXClaimCheck, 'check', '__d1Claim', function (text) {
      var C = window.PDXClaimCheck;
      var shaped = false;
      try { shaped = !!(C && C.looksLikeClaim && C.looksLikeClaim(text)); } catch (e) {}
      if (shaped) { note('claim', String(text || '').slice(0, 160)); sync(); }
    });
    wrapObj(window.PDXIssueView, 'open', '__d1Issue', function (key) {
      note('issue', key); sync();
    });
    wrapObj(window.PDXBillDetail, 'open', '__d1Bill', function (ref) {
      note('measure', ref); sync();
    });
  }

  function boot() {
    hook();
    sync();
    // The measure shelf is fed by bills-index.js, which pdx-lazy-data.js fetches
    // on demand — so ask for it, and repaint when it lands. Without this the
    // measure mode would sit on its honest "not loaded yet" line for a reader who
    // never opened the Legislation tab.
    try {
      if (window.PDXLazyData && fn(window.PDXLazyData.whenReady)) {
        window.PDXLazyData.whenReady('bills', function () { sync(); });
      }
    } catch (e) {}
    // The ledger announces its roll-call reads; a repaint on that event is what
    // turns "reading…" into rows without polling.
    try { window.addEventListener('pdx-issue-votes', function () { sync(); }); } catch (e) {}
    // ONE LISTENER FOR EVERY SURFACE THE LEDGER IS MOUNTED ON. The measure list
    // is painted by this file and mounted in three places — the desk, /i/<key>'s
    // panel and a chip tap — so the row door is bound on the document once
    // instead of being re-bound by each host after every repaint.
    try { document.addEventListener('click', billRowTap); } catch (e) {}
    // Same settle schedule the ballot workspace uses, for the same reason: the
    // modules this reads are a mix of plain and deferred scripts, and the first
    // paint can legitimately land before the roster or the ledger is ready.
    [400, 1200, 3000].forEach(function (ms) {
      setTimeout(function () { hook(); sync(); }, ms);
    });
    // ── THE HASH, ON LOAD AND ON EVERY CHANGE ───────────────────────────────
    // Owned here rather than left to index.html's handler alone, so the mode and
    // the landing are decided by the same code that knows whether a desk exists
    // and which mode a WORK_ID means. index.html delegates to arrive() as well;
    // the two calls dedupe, so whichever runs first is the arrival and the other
    // is a no-op. A hash naming anything else returns false from arrive() and
    // nothing on this desk moves.
    try {
      window.addEventListener('hashchange', function () { arrive(hashId()); });
    } catch (e) {}
    arrive(hashId());
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
