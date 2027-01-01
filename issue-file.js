/* ─────────────────────────────────────────────────────────────────────────────
   issue-file.js — the panel /i/<key> opens in
   ─────────────────────────────────────────────────────────────────────────────
   THE FILE HAD AN ADDRESS AND NO STAGE.

   pdx-issue-profile.js gave the child ledger a citation: /i/lands_preserve
   resolves the key, commits the same pick a chip tap commits, warms the same
   record and paints the same census. What it did not have was a DESTINATION. The
   arrival went through window.pdxDoor1Issue and stopped there, and
   pdxDoor1Issue's job is to paint the desk — so a reader who followed a citation
   landed on the homepage: the hero first ("Live from the record"), the whole of
   Door 1's chrome next ("One desk…", the four ways in, the core shelf), the
   ledger they were sent to somewhere below the fold, and a "Next in Door 1"
   footer under it. /p/<pid> does not do that. It hides the homepage and opens a
   file. This module is that stage for /i/.

   WHAT IT IS NOT
     It is NOT a second ledger. There is exactly one builder for an issue's
     census, bands and measures — door1-workspace.js's issueProfileHtml, exported
     as PDXDoor1.issueProfile and delegated by PDXIssueProfile.html — and this
     file calls it and mounts the string it returns. Unmodified: the ledger host
     below holds html(key) and nothing else, which is what lets a test assert
     BYTE EQUALITY between what the panel shows and what the builder returns. No
     count, no order, no band, no percentage and no party token is computed,
     re-ordered or re-worded here. Search this file: there is no arithmetic in it.
     The letterhead above the host does not change that. Its integers arrive from
     the desk's own census (PDXDoor1.issueCensus) already counted, and are printed
     in the order and with the labels that census hands over.

   WHAT THE CHROME AROUND IT MAY SAY
     The person file's answer, in the issue file's words. Four things, all of them
     identity, none of them a finding:
       · the surface and its citable address — "Issue file · /i/lands_preserve",
         the pf-kick line's own idea;
       · the issue's label, which is the file's name;
       · the ⓘ that opens what the key covers — and ONLY when issue-scope.js
         already holds prose for it, because controlHtml() answers '' otherwise
         and a control that explains nothing is worse than no control;
       · the crumb, core → child. The CHILD half is text — it is this file, so
         there is nowhere for it to go — and the CORE half is a button, because a
         core is a family and a family has no file: tapping it closes this panel
         and opens the desk on that shelf, which is the only honest destination.
         Never an anchor on /i/<core>; pdx-issue-profile.js refuses that address
         and this module does not offer a second opinion.
     A FIGURE in this bar is still out of the question. It would outrank the
     census two lines under it, which is the same reason person-file.js's kicker
     carries no Direction Match. The inventory lives under the bar, inside the
     scroll, in the letterhead — see below.

   THE LETTERHEAD, AND WHY IT IS THE ONLY NEW COPY HERE
     Identity then census left one question unanswered on a page whose whole job
     is to be citable: what does this key MEAN, and how much is filed under it?
     So the first block inside the scrolling body — above the builder's string,
     never inside it — prints the key's own chip, the locked scope prose out of
     issue-scope.js (or that module's own "no definition on file yet", which is
     the honest blank and not a paraphrase), an inventory line of integers, and
     two jumps: the desk scoped to this key, and this file's address.
     Every one of those already existed somewhere on the site. The integers come
     from PDXDoor1.issueCensus — the desk publishing the read it already ran, so
     the line at the top and the prose in the middle are one census and not two.
     And while that read is still out, the line publishes NO integer: it says it
     is reading and it says the rows below are what is on file so far, because a
     headline count that is about to change is worse than no headline at all.
     What is NOT up there: no percentage, no ranking, no grade, no caucus token,
     no "backs up their words", and no stance inferred from the pattern below.

   THE BAR WEARS THE FAMILY'S COLOUR, FROM THE ONE PALETTE
     A child chip on Door 1's shelf is already painted in its family's hue, and
     following that chip's own citation used to land the reader on a bar in the
     desk's generic blue — the same file, in a different livery, which reads as a
     different surface. So the identity block asks PDXIssueColors.skin(key) for
     the treatment, exactly as the shelf does: `data-ic` plus the four --pdx-ic*
     custom properties, and the family table (PDXIssueFamily.coreOf) handed in as
     the lookup so the file's hue and the chip's hue come off ONE read and cannot
     drift apart. skin() answers an empty attribute for a key that lands on no
     Core National Issue, and an empty attribute is the whole fallback: with no
     `data-ic` on the block, every rule in issue-file.css keyed to it drops out
     and the bar is the chrome it has always been. No hex is authored in this
     module or its stylesheet — a colour on this bar came from issue-colors.js or
     it is not a family colour.

   THE DESK IS STILL PAINTED, BEHIND IT
     Deliberately. The arrival commits through pdxDoor1Issue, so the desk holds
     the same pick and paints the same ledger — which is what makes "the numbers
     at /i/<key>" and "the numbers on the desk" the same numbers by construction
     rather than by agreement. What changed is only which of the two the reader is
     looking at when they arrive by address. A chip tap on / still opens the desk
     in place and is untouched: that is a VIEW of the file, and the desk is where
     views live.

   ONE WAY OUT, THE PERSON FILE'S WAY
     Close is the X, Escape, or the backdrop — and it hands the address back to
     PDXIssueProfile.restore(), which owns the bar for /i/ exactly as
     person-file.js owns it for /p/. This module never writes location itself.

   Z-ORDER, ON PURPOSE
     50, inserted before #modal-overlay. The number clears the homepage's own
     fixed z-50 top nav, which at 49 would float over a file reached by citation.
     The position settles the tie with the person modal, which is also 50: a row
     in this ledger opens a person file, and that file has to land on top of this
     one and reveal it again on close. Every floating rail on the page (45, 47,
     48) stays under both.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXIssueFile) return;

  var ID = 'pdx-issue-file';
  var ID_CHROME = 'pdx-issue-file-chrome';
  var ID_HEAD = 'pdx-issue-file-head';
  var ID_LEDGER = 'pdx-issue-file-ledger';
  var ID_TOPIC_BILLS = 'pdx-issue-bills';
  var ID_SUNLIGHT = 'pdx-issue-sunlight';
  // The topic files that cross-link Sunlight Governance (/sunlight, the canonical
  // address; /sunlight-governance is only an alias that forwards there).
  var SUNLIGHT_KEYS = { econ_corp_account: 1, health_drug_prices: 1, pharma_liability: 1 };
  var SUNLIGHT_NOTE = {
    econ_corp_account: 'Public ledgers of costs, profits and contracts for the companies people cannot opt out of.',
    health_drug_prices: 'The public money trail behind drug prices: Medicare negotiated prices, company payments and filings.',
    pharma_liability: 'The public record behind drug and vaccine makers: payments, prices and filings, in one place.'
  };
  function sunlightHtml(key) {
    var k = String(key || '');
    if (!SUNLIGHT_KEYS[k]) return '';
    return '<aside class="pdxif-sunlight" data-pdx-sunlight-crosslink="' + esc(k) + '" aria-label="Sunlight Governance">' +
      '<p class="pdxif-sunlight-k">☀️ See the money in the open</p>' +
      '<a class="pdxif-sunlight-a" href="/sunlight" data-pdx-sunlight-link>Sunlight Governance <span aria-hidden="true">→</span></a>' +
      '<p class="pdxif-sunlight-n">' + esc(SUNLIGHT_NOTE[k]) + '</p>' +
      '</aside>';
  }
  function mountInitialTopicNav(k) {
    if (window.PDXIssueSubtopicTree && window.PDX_ISSUE_SUBTOPIC_DATA) return;
    var tpl = document.getElementById('pdx-issue-nav');
    if (!tpl || !tpl.content || tpl.getAttribute('data-key') !== k) return;
    var head = el(ID_HEAD), title = document.getElementById('pdx-issue-file-title');
    if (!head || !head.parentNode) return;
    var nodes = tpl.content.cloneNode(true);
    ['pdx-issue-subtopic-core', 'pdx-issue-subtopic-strip'].forEach(function (id) {
      var old = document.getElementById(id);
      if (old && old.parentNode) old.parentNode.removeChild(old);
    });
    var core = nodes.querySelector('#pdx-issue-subtopic-core');
    var strip = nodes.querySelector('#pdx-issue-subtopic-strip');
    if (strip) head.parentNode.insertBefore(strip, head.nextSibling);
    if (core) {
      if (title && title.parentNode) title.parentNode.insertBefore(core, title);
      else head.parentNode.insertBefore(core, head);
    }
  }
  var _istPromise = null;
  function loadSubtopicTree(k) {
    function run() {
      var T = window.PDXIssueSubtopicTree;
      if (!T) return;
      try { T.mountStrip(k); } catch (e) {}
    }
    try { (window.__pdxIstPending = window.__pdxIstPending || []).push(['strip', k]); } catch (e) {}
    if (window.PDXIssueSubtopicTree && window.PDX_ISSUE_SUBTOPIC_DATA) {
      try { window.__pdxIstPending = []; } catch (e) {}
      run(); return;
    }
    function load(src) {
      return new Promise(function (resolve) {
        try {
          var s = document.createElement('script');
          s.src = src; s.async = true;
          s.onload = function () { resolve(true); };
          s.onerror = function () { resolve(false); };
          (document.head || document.documentElement).appendChild(s);
        } catch (e) { resolve(false); }
      });
    }
    if (!_istPromise) {
      var first = window.PDX_ISSUE_SUBTOPIC_DATA ? Promise.resolve(true) : load('/issue-subtopic-tree-data.js');
      _istPromise = first.then(function () {
        return window.PDXIssueSubtopicTree ? true : load('/issue-subtopic-tree.js');
      });
    }
    _istPromise.then(function () {
      setTimeout(function () { try { window.__pdxIstPending = []; } catch (e) {} run(); }, 0);
    });
  }

  function paintSunlight(key) {
    var host = el(ID_SUNLIGHT);
    if (!host) return;
    var h = '';
    try { h = sunlightHtml(key); } catch (e) { h = ''; }
    try { host.innerHTML = h; host.hidden = !h; } catch (e2) {}
  }
  var ID_TITLE = 'pdx-issue-file-title';
  var ARROW = ' → ';
  var SEP = ' · ';

  function fn(x) { return typeof x === 'function'; }
  function el(id) { try { return document.getElementById(id); } catch (e) { return null; } }
  function desk() { return window.PDXDoor1 || null; }
  function addr() { return window.PDXIssueProfile || null; }
  function family() { return window.PDXIssueFamily || null; }
  function colors() {
    var C = window.PDXIssueColors;
    return (C && fn(C.skin) && fn(C.styleFor)) ? C : null;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return c === '&' ? '&amp;' : c === '<' ? '&lt;' : c === '>' ? '&gt;' : '&quot;';
    });
  }
  // A key inside a single-quoted JS string inside a double-quoted attribute. The
  // desk's own jsq(), spelled the same way, because both doors paint the same keys
  // into the same shape of inline handler.
  function jsq(s) {
    return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  }

  // ── THE ONE LEDGER PAINT ──────────────────────────────────────────────────
  // The address module first, because that is the published door for this string
  // and asking it keeps one caller between this file and the desk. The desk
  // itself is the fallback for a document that somehow has the builder and not
  // the address module. '' means "no single ledger lives at this address" — a
  // bundle key, or no builder on the page — and it is passed straight through as
  // a refusal to open rather than turned into an empty file.
  function ledger(key) {
    var A = addr();
    if (A && fn(A.html)) {
      try {
        var body = A.html(key);
        if (body) return body;
      } catch (e) {}
    }
    var D = desk();
    if (D && fn(D.issueProfile)) {
      try { return D.issueProfile(key) || ''; } catch (e) {}
    }
    return '';
  }

  // ── The chrome's four strings, each from its existing owner ───────────────
  function labelOf(key) {
    var D = desk();
    try { if (D && fn(D.issueLabelFor)) return D.issueLabelFor(key) || key; } catch (e) {}
    return key;
  }
  function crumbOf(key) {
    var F = family();
    if (!F || !fn(F.crumb)) return null;
    try {
      var c = F.crumb(key);
      return (c && c.coreLabel) ? c : null;
    } catch (e) { return null; }
  }
  function arrow() {
    var F = family();
    try { if (F && F.ARROW) return String(F.ARROW); } catch (e) {}
    return ARROW;
  }
  function pathOf(key) {
    var A = addr();
    if (!A || !fn(A.path)) return '';
    try { return A.path(key) || ''; } catch (e) { return ''; }
  }
  // ⓘ, and only where there is something behind it. issue-scope.js answers ''
  // for a key it holds no prose for, which is the whole condition.
  function scopeControl(key) {
    var S = window.PDXIssueScope;
    if (!S || !fn(S.controlHtml)) return '';
    try { return S.controlHtml(key) || ''; } catch (e) { return ''; }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // THE LETTERHEAD  ·  what this file is, before what the record did
  // ══════════════════════════════════════════════════════════════════════════
  // WHAT WAS MISSING. The panel had identity (surface, address, label, ⓘ, crumb)
  // and then the ledger. So a reader who followed a citation to /i/climate_action
  // was told the key's NAME and then handed a census — and never told what the
  // key MEANS, how much is filed under it, or how to get back to the shelf it
  // came off. Every one of those answers already existed somewhere on the site;
  // none of them was on the file.
  //
  // So the letterhead prints them, and it is the only new copy in this pass:
  //   · the KEY CHIP — the register's own one-line statement of the key, out of
  //     ISSUE_MAP, read through PDXIssueScope.read() because that module already
  //     owns that read and a second reader of ISSUE_MAP is a second vocabulary;
  //   · the LOCKED SCOPE PROSE — issue-scope.js's `inn`, the argued boundary, and
  //     its own NO_DEF sentence when the key's scope was never written down. Not
  //     paraphrased, not summarised, and never invented from the pattern below;
  //   · the INVENTORY — integers, from the desk's published census and nowhere
  //     else (PDXDoor1.issueCensus, which is issueLedger, which is what the body
  //     prints two inches down). Counts only: no percentage, no share, no grade,
  //     no ranking, no caucus token, and nothing about whether anybody backed up
  //     their words — that is a different lane and it is not on this page;
  //   · TWO JUMPS — the desk scoped to this key, and the link. No third.
  //
  // THE BUSY GATE. The ledger below says "Reading the full record for N more…"
  // while the roll-call read is still arriving, and its census moves under that
  // sentence. A letterhead that published an inventory at the same moment would
  // be printing a headline figure it is about to change, at the top of the page,
  // where it outranks everything. So while a read is out this block publishes NO
  // integer at all: it says it is reading, and it says the rows underneath are
  // what is on file so far. repaint() runs on every batch, so the inventory
  // appears when — and only when — that sentence is gone.
  //
  // STILL NO ARITHMETIC. Every integer here arrived from the desk's census as an
  // integer and is printed as it arrived. This module adds nothing, divides
  // nothing, sorts nothing and compares nothing.
  var NO_DEF = 'No definition on file yet.';
  var BUSY = 'Reading the record on this key…';
  var SO_FAR = 'The rows below are what is on file so far — not the final count.';
  // The formal-record index's five band ids, and the shortest honest word for
  // each on a single line. The ids and the ORDER are the index's own — they
  // arrive on the census, they are not listed here — and a band this table has no
  // word for falls back to the index's own label rather than being dropped, so a
  // sixth band cannot go missing from the inventory by omission.
  var BAND_WORD = {
    advanced: 'advanced',
    against: 'cut against',
    both: 'ran both ways',
    thin: 'too thin',
    none: 'no side'
  };

  function census(key) {
    var D = desk();
    if (!D || !fn(D.issueCensus)) return null;
    try { return D.issueCensus(key) || null; } catch (e) { return null; }
  }
  // A read is still out — the ledger below is saying so in its own words, and
  // nothing up here may publish a figure until it stops.
  function reading(c) { return !!(c && (c.cold || c.pending));  }

  // ── AND THE CASE THE BUSY GATE CANNOT COVER ─────────────────────────────
  // `reading()` withholds every integer while a read is in flight, on the rule
  // that a partial count wearing a finished letterhead is a lie. A CLIPPED read
  // slips straight through it: the fetch is not pending and nobody is cold, so
  // this file publishes its inventory in the settled grammar — "3 people with a
  // readable row · 5 measures mapped" — off a batch the data layer cut off at a
  // row cap. Suppressing the inventory instead would be wrong twice: those
  // figures are true counts of real rows, and hiding them would leave the file
  // with nothing where the record is merely short.
  //   So the letterhead publishes and QUALIFIES, in the ranking's own sentence,
  // handed up the same way every other figure on this line is: on the census.
  function clipped(c) { return !!(c && c.trunc); }
  // The sentence itself is the ranking's, and it arrives ON THE CENSUS — see the
  // note beside `truncNote` in door1-workspace.js's issueCensus. This file reads
  // the desk and nothing else for record facts, which is a wall a test keeps, so
  // it does not reach for the ranking module directly even though that is where
  // the wording lives. The literal below is the fallback for a document served
  // without the desk's newer census, spelled exactly as issue-view.js spells it,
  // so the two cannot drift into two descriptions of one row cap.
  function truncNote(c) {
    var t = c && c.truncNote;
    if (t) return String(t);
    return 'The vote read hit its row limit, so some roll calls are not counted here yet.';
  }

  // The register's own line about the key. '' when issue-scope.js is not on the
  // page or does not carry the key, because a chip this file wrote itself would
  // be a definition nobody argued.
  function chipOf(key) {
    var S = window.PDXIssueScope;
    if (!S || !fn(S.read)) return '';
    try {
      var r = S.read(key);
      return (r && r.chip) ? String(r.chip) : '';
    } catch (e) { return ''; }
  }
  // The boundary, or the honest blank in issue-scope.js's own words. The literal
  // below is the fallback for a document served without that module and is the
  // same sentence it publishes — read live where that is possible so the two
  // cannot drift.
  function scopeProse(key) {
    var S = window.PDXIssueScope;
    var blank = NO_DEF;
    try { if (S && S.NO_DEF) blank = String(S.NO_DEF); } catch (e) {}
    var r = null;
    try { if (S && fn(S.read)) r = S.read(key); } catch (e) { r = null; }
    if (r && r.defined && r.inn) return { defined: true, text: String(r.inn) };
    // A key with no argued-out scope but a written one-line definition prints that,
    // not the blank (it is a plain definition, not an error state).
    if (r && r.def) return { defined: false, written: true, text: String(r.def) };
    return { defined: false, text: blank };
  }

  // Counts, joined. A bucket that is zero is DROPPED rather than printed as a 0 —
  // the ledger below already says what an empty band means, and a row of noughts
  // on a letterhead reads as a verdict.
  function inventoryLine(c) {
    if (!c) return '';
    var parts = [];
    if (c.people) {
      parts.push(c.people + ' ' + (c.people === 1 ? 'person' : 'people') + ' with a readable row');
    }
    (c.bands || []).forEach(function (b) {
      if (!b || !b.n) return;
      parts.push(b.n + ' ' + (BAND_WORD[b.id] || String(b.lb || b.id).toLowerCase()));
    });
    if (c.measures) {
      parts.push(c.measures + ' measure' + (c.measures === 1 ? '' : 's') + ' mapped');
    }
    return parts.join(SEP);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // HOW THIS ISSUE WAS TESTED
  // ══════════════════════════════════════════════════════════════════════════
  // WHAT WAS MISSING. The inventory above says how BIG the file is. It does not
  // say how the issue MOVED — whether the record on this key is four standalone
  // resolutions the floor voted on directly or one line folded inside an
  // appropriations package, whether the acts behind it are votes or
  // sponsorships, and whether anybody who stated a position on it has a formal
  // row pointing the other way. Two keys can have the same band figures and
  // completely different answers to all three, and the difference is most of
  // what the file means.
  //
  // NONE OF IT IS COMPUTED HERE. `c.proc` arrives off the desk's published
  // census, already resolved — the act names come out of the act layer's own
  // vocabulary, so a sponsorship is called a lead sponsorship and never a vote,
  // and the menu sentence is a phrase locked in the record lane and asked for by
  // key. This block chooses which of those strings to print, drops the ones that
  // are zero, and joins them. It adds nothing, divides nothing and compares
  // nothing.
  //
  // IT DOES NOT REPRINT THE MEASURES. The cards are two inches down, with their
  // numbers, their titles, their PRIMARY-vs-provision labels and the names on
  // each side. So the measure line summarises and hands the reader down to them
  // through the anchors the desk published — the section's own, on the heading's
  // "See the measures", and one per band, on each figure in the measures row.
  // One list of measures on this page, and now several ways into the part of it
  // a given figure is about.
  //
  // SAME BUSY GATE AS THE INVENTORY, and for the same reason: a process line is
  // made of the same counts, so publishing one while the read is out would put a
  // figure at the top of the page that is about to change. headHtml() gates both
  // blocks on one call, so the two can never disagree about whether the file has
  // settled.
  //
  // AND THE THREE MEASURE FIGURES NOW PARTITION, which is what lets each of them
  // be a door. They are the bands the measure list below is filed into — the
  // label on the card, with floor-machinery-only instruments in their own band —
  // so every measure is in exactly one, the three sum to the total, and a reader
  // can check the arithmetic by counting cards. The note says they sum, because
  // three integers on one line read as a breakdown either way and a breakdown
  // whose behaviour is not stated is the arithmetic lie this whole pane is
  // written against. Earlier this line counted `procedural` a second time inside
  // the first two and the note existed to excuse the non-sum; the count moved
  // when the list gained bands, so the excuse went with it.
  var PROC_H = 'How this issue was tested';
  // ── TWO LINES, TWO DIFFERENT QUESTIONS, AND THE NOTE SAYS SO ──────────────
  // The measures line's PRIMARY is a label on the BILL: curation decided the
  // measure was about this issue rather than merely carrying it. The people
  // line's "primary-only" is a shape in one PERSON's record: every mapped act
  // they took on this key was a vote on the measure itself rather than a narrow
  // slice inside something larger. Those are separate reads of separate things
  // — a key can hold no PRIMARY measure at all and still have people whose acts
  // on it were all standalone votes — so the two lines genuinely can disagree,
  // and a reader who is not told that will read the disagreement as an error.
  // Said here, in the note, rather than by renaming either line: both sets of
  // words are the ones the surfaces above and below this block already use.
  var PROC_NOTE = 'Counts of what is on file, not a reading of it. Every measure mapped to ' +
    'this issue counts the same. Procedural means every act on file for that measure was ' +
    'floor machinery. The bands add up to the number of measures mapped here, and each ' +
    'measure is in exactly one of them.';
  var PROC_SEE = 'See the measures';

  function procRow(lb, text) {
    if (!text) return '';
    return '<p class="pdxif-prow"><span class="pdxif-plb">' + esc(lb) + '</span>' +
      '<span class="pdxif-pv">' + esc(text) + '</span></p>';
  }
  // ── THE MEASURES ROW IS THREE DOORS, NOT THREE WORDS ──────────────────────
  // WHAT WAS MISSING. "8 PRIMARY · 2 provision" told a reader the shape of the
  // list and then left them to scroll and find the shape for themselves. The
  // cards are now filed into those same bands, so each figure has somewhere to
  // land: tapping it puts the reader on that band's heading rather than at the
  // top of a list they have to scan.
  //   THE FIGURES AND THE ANCHORS BOTH ARRIVE ON THE CENSUS. `bands` is the
  // desk's own list of what it printed — id, label, count, and the id that band
  // wears — so this row joins strings and adds nothing. The ids are published
  // for the same reason the section's own id is: this file may not spell the
  // desk's markup, and an anchor it composed itself would break the first time
  // the desk renamed one.
  //   AND THEY ADD UP. The three are a partition of the measure list, so the
  // note under this block says they sum to the total instead of excusing a
  // breakdown that does not.
  function measBandRow(m) {
    var bands = (m && m.bands) || [];
    var out = [];
    bands.forEach(function (b) {
      if (!b || !b.n) return;
      var lb = b.n + ' ' + String(b.lb || b.id);
      out.push(b.at
        ? '<button type="button" class="pdxif-pjump" ' +
            'onclick="return window.PDXIssueFile.seeMeasures(\'' + jsq(b.at) + '\')" ' +
            'aria-label="' + esc('See the ' + lb + ' measures on the list below') + '">' +
            esc(lb) + '</button>'
        : esc(lb));
    });
    if (!out.length) return '';
    return '<p class="pdxif-prow"><span class="pdxif-plb">Measures</span>' +
      '<span class="pdxif-pv">' + out.join(SEP) + '</span></p>';
  }
  function actLine(list) {
    var parts = [];
    (list || []).forEach(function (a) { if (a && a.lb) parts.push(String(a.lb)); });
    return parts.join(SEP);
  }
  function stanceLine(o) {
    if (!o || !o.said) return '';
    var parts = [o.said + ' sourced stance' + (o.said === 1 ? '' : 's') + ' on this key'];
    if (o.crossed) {
      parts.push(o.crossed + ' whose formal row runs the other way');
    }
    return parts.join(SEP);
  }
  function seeHtml(id) {
    if (!id) return '';
    return '<button type="button" class="pdxif-see" ' +
      'onclick="return window.PDXIssueFile.seeMeasures(\'' + jsq(id) + '\')">' +
      esc(PROC_SEE) + '</button>';
  }
  function procHtml(c) {
    var pr = c && c.proc;
    if (!pr) return '';
    var m = measBandRow(pr.measures);
    var body = m +
      procRow('Acts', actLine(pr.acts)) +
      procRow('Stances', stanceLine(pr.stances));
    if (!body) return '';
    var mu = pr.menu || null;
    return '<div class="pdxif-proc">' +
        '<p class="pdxif-ph">' + esc(PROC_H) + (m ? seeHtml(pr.measures && pr.measures.id) : '') + '</p>' +
        body +
        (mu && mu.lb
          ? '<p class="pdxif-pmenu"><b>' + esc(mu.lb) + '</b>' +
            (mu.note ? ' <span class="pdxif-pmn">' + esc(mu.note) + '</span>' : '') + '</p>'
          : '') +
        (m ? '<p class="pdxif-pn">' + esc(PROC_NOTE) + '</p>' : '') +
      '</div>';
  }

  // ── THE TWO JUMPS ─────────────────────────────────────────────────────────
  // The desk, scoped to this key — the surface this body also lives on, reached
  // through the desk's ONE issue door — and the link, which is this file's own
  // address. There is no "add to team" and no third control: a file is a
  // citation, and the two things a reader wants from one are the shelf it came
  // off and the string they can paste.
  function jumpsHtml(key) {
    return '<p class="pdxif-jumps">' +
        '<button type="button" class="pdxif-jump" ' +
          'onclick="return window.PDXIssueFile.deskJump(\'' + jsq(key) + '\')" ' +
          'aria-label="' + esc('Open ' + labelOf(key) + ' in Desk') + '">' +
          'Open in Desk<span class="pdxif-jump-h">See this topic\'s records</span></button>' +
        '<button type="button" class="pdxif-jump" ' +
          'onclick="return window.PDXIssueFile.share(\'' + jsq(key) + '\')" ' +
          'aria-label="' + esc('Share this topic as an image or copy the link') + '">' +
          'Share<span class="pdxif-jump-h">Image or link</span></button>' +
      '</p>';
  }

  // Reader note for one topic only. Does not change the label, chip, key or score.
  var TOPIC_NOTES = {
    cut_spending: 'These bills cut or cap federal spending. Whether a cut targets waste is your call.'
  };

  function headHtml(key) {
    var c = census(key);
    var chip = chipOf(key);
    var sc = scopeProse(key);
    var topicNote = TOPIC_NOTES[key] || '';
    var inv = reading(c) ? '' : inventoryLine(c);
    // Printed in EITHER state, and outside the gate above: while a read is out it
    // is the one caveat the waiting line does not imply, and once the read has
    // settled it is the only thing on the letterhead that says the settled figures
    // are low. The wording is issue-view's, read live off the desk so this file
    // cannot drift into a second sentence about one row cap.
    var clip = clipped(c) ? truncNote(c) : '';
    // ── TWO WRAPPERS, ONE LETTERHEAD ──────────────────────────────────────
    // WHAT WAS WRONG. On a phone this block is the whole first screen: the chip,
    // the scope sentence, the inventory, the clip note, "How this issue was
    // tested" with its four rows, the two jumps and the district room — and the
    // measures the reader came for opened somewhere around the second or third
    // swipe. A file whose first screen is its own letterhead is a letterhead
    // with a record attached.
    //
    // WHY IT IS TWO <div>s AND NOT A SECOND RENDERER. Reordering this page means
    // putting the ledger's measure list between the identity and everything
    // else, and the ledger host is a SIBLING of this block that has to stay
    // byte-identical to PDXDoor1.issueProfile(key). CSS cannot reparent, so the
    // one thing that can move the measures up is `order` — and `order` only
    // reaches flex ITEMS, so the pieces that go above the record and the pieces
    // that go below it have to be two boxes rather than nine loose paragraphs.
    //   · .pdxif-hid   — WHO this file is: the scope, the chip, the counts, the
    //                    clip note that qualifies them. Never folds, on any
    //                    width; it is the identity the address resolved to.
    //   · .pdxif-htail — everything that ELABORATES: how the issue was tested,
    //                    the desk and share jumps, the district room. Below the
    //                    record on a phone, because a reader who has not yet
    //                    seen a single bill has nothing for it to elaborate.
    // The order of the nine pieces INSIDE the two is untouched, which is what
    // keeps every claim about this string true: the process block still sits
    // under the inventory and immediately above the jumps, and issue-file.css
    // gives both wrappers `display: contents` so on every width above the phone
    // breakpoint they are not in the layout at all.
    return '<div class="pdxif-head"' + skinAttr(key) + '>' +
        '<div class="pdxif-hid">' +
          '<p class="pdxif-scope' + (sc.defined ? '' : (sc.written ? ' is-def' : ' is-blank')) + '">' + esc(sc.text) + '</p>' +
          (topicNote ? '<p class="pdxif-topicnote">' + esc(topicNote) + '</p>' : '') +
          (chip ? '<p class="pdxif-chip">' + esc(chip) + '</p>' : '') +
          (reading(c)
            ? '<p class="pdxif-busy" role="status">' + esc(BUSY) +
                '<span class="pdxif-sofar">' + esc(SO_FAR) + '</span></p>'
            : (inv ? '<p class="pdxif-inv">' + esc(inv) + '</p>' : '')) +
          (clip ? '<p class="pdxif-clip">' + esc(clip) + '</p>' : '') +
          subIssuesHtml(key) +
          dcGroupHtml(key) +
        '</div>' +
        '<div class="pdxif-htail">' +
          (reading(c) ? '' : procHtml(c)) +
          jumpsHtml(key) +
          districtRoom(key) +
          issuePoll(key) +
        '</div>' +
      '</div>';
  }

  // Sub-issues of a parent topic: every ISSUE_MAP key whose `parent` is this
  // one, plus the directional children netlify/lib/stance-topic-vocab.mjs files
  // under a parent or an `also` key (that table is server-side only).
  var SUB_ISSUE_LINKS = {
    iran_policy: ['iran_hostilities'],
    ukraine_policy: ['ukraine_aid', 'russia_sanctions'],
    war_powers: ['iran_hostilities']
  };
  function subIssuesHtml(key) {
    try {
      var M = window.ISSUE_MAP, k = String(key || '');
      if (!M || !k) return '';
      var kids = Object.keys(M).filter(function (c) { return c !== k && M[c] && M[c].parent === k; });
      (SUB_ISSUE_LINKS[k] || []).forEach(function (c) { if (M[c] && kids.indexOf(c) < 0) kids.push(c); });
      if (!kids.length) return '';
      var pid = '';
      try { var pm = /[?&]pid=([^&#]*)/.exec((window.location && window.location.search) || ''); if (pm) pid = '?pid=' + pm[1]; } catch (e1) {}
      return '<nav class="pdxif-subs" data-pdx-subs="' + esc(k) + '" aria-label="Sub-issues of this topic">' +
        '<span class="pdxif-subs-l">Sub-issues:</span>' +
        kids.map(function (c) {
          return '<a class="pdxif-sub" href="/i/' + esc(encodeURIComponent(c) + pid) + '">' + esc(M[c].label || c) + '</a>';
        }).join('') + '</nav>';
    } catch (e) { return ''; }
  }

  // ── DATA CENTERS GROUP (middle layer under Climate & Energy) ──────────────
  // Shown on the Climate & Energy file, on the three data center files, and on
  // every topic cross-linked to data centers in #2034. Lists every tied topic.
  // With ?pid=<person> it also prints that person's rolled-up Data Centers
  // Word vs Action figure from PDXBranchFair.groupScore (actual topic
  // percentages) with the five-tier label, and each tied topic's own figure.
  var DC_CORE_KEYS = ['datacenter_growth', 'datacenter_water', 'datacenter_power'];
  var DC_CROSS_KEYS = ['lobbying_revolving_door', 'property_tax', 'corporate_tax_rate', 'lands_local',
    'ai_jobs_automation', 'econ_workers', 'infrastructure', 'chips_manufacturing', 'china_policy'];
  var _dcBfLoading = false;
  function dcTier(pct) {
    try { if (typeof window._pdxHeadlineVerdict === 'function') { var h = window._pdxHeadlineVerdict(pct); if (h) return h; } } catch (e) {}
    var TL = window.PDXStanceTimeline;
    if (TL && typeof TL.tier === 'function') return TL.tier(pct);
    var label = pct >= 85 ? 'Backed up' : pct >= 70 ? 'Mostly backs it up' : pct >= 50 ? 'Mixed record' : pct >= 30 ? 'Mostly contradicts' : 'Says one thing, does another';
    return { label: label, color: '#e2e8f0' };
  }
  var _dcPid = '', _dcOwnEngine = false;
  function dcPending() { return _dcOwnEngine && !_dcReady; }
  var _dcReady = false;
  function dcRefresh() {
    if (typeof document === 'undefined') return;
    try { refreshFamilyDc(); } catch (e0) {}
    var groups = document.querySelectorAll('.pdxif-dc[data-pdx-dc-key]');
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (g.parentNode && g.parentNode.hasAttribute && g.parentNode.hasAttribute('data-pdx-family-dc')) continue;
      var key = g.getAttribute('data-pdx-dc-key');
      var tmp = document.createElement('div');
      tmp.innerHTML = dcGroupHtml(key);
      var next = tmp.firstChild;
      if (!next) continue;
      var oldD = g.querySelector('details');
      var newD = next.querySelector('details');
      if (oldD && newD) newD.open = oldD.open;
      if (next.outerHTML !== g.outerHTML) g.parentNode.replaceChild(next, g);
    }
  }
  function dcEnsureScores(pid) {
    if (_dcBfLoading || typeof document === 'undefined') return;
    if (window.PDXBranchFair && window.PDXWordAction) return;
    _dcBfLoading = true;
    _dcPid = pid || '';
    try {
      var files = [];
      function have(src) {
        var all = document.getElementsByTagName('script');
        for (var i = 0; i < all.length; i++) {
          if (String(all[i].src || '').split('?')[0].slice(-src.length) === src) return true;
        }
        return false;
      }
      if (!window.PDXWordAction) {
        _dcOwnEngine = true;
        ['/acct-spotlight-data.js', '/exec-action-data.js', '/exec-record.js', '/exec-record-ui.js', '/word-action.js'].forEach(function (f) {
          if (!have(f)) files.push(f);
        });
      }
      if (!window.PDXBranchFair) files.push('/wva-branch-fair.js');
      function load(f) {
        return new Promise(function (resolve) {
          var sc = document.createElement('script');
          sc.src = f; sc.async = false;
          sc.onload = function () { resolve(true); };
          sc.onerror = function () { resolve(false); };
          (document.head || document.documentElement).appendChild(sc);
        });
      }
      var record = Promise.resolve(null);
      if (_dcOwnEngine && _dcPid && typeof fetch === 'function') {
        record = fetch('/api/voting-record/member/' + encodeURIComponent(_dcPid) + '?pageSize=1000', { headers: { accept: 'application/json' } })
          .then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
      }
      var chain = Promise.resolve();
      files.forEach(function (f) { chain = chain.then(function () { return load(f); }); });
      Promise.all([chain, record]).then(function (res) {
        var vr = res[1];
        try {
          if (_dcOwnEngine && vr && Array.isArray(vr.items) && window.PDXVotingRecord && typeof window.PDXVotingRecord.noteMember === 'function') {
            window.PDXVotingRecord.noteMember(_dcPid, vr.items);
          }
        } catch (e) {}
        _dcReady = true;
        dcRefresh();
      }).catch(function () { _dcReady = true; try { dcRefresh(); } catch (e) {} });
    } catch (e) { _dcReady = true; }
  }
  function dcProfileLens(pid) {
    var VR = window.PDXVotingRecord, BF = window.PDXBranchFair;
    if (!_dcOwnEngine || !VR || !BF || typeof VR.withBillFocusLens !== 'function') return null;
    try {
      var c = typeof VR.billFocusCounts === 'function' ? VR.billFocusCounts(pid) : null;
      if (!c) return null;
      if (typeof VR.usesExecutiveLenses === 'function' && VR.usesExecutiveLenses(pid)) {
        var e = BF.lensScores(pid).bundled;
        return c.bundled > 0 && e && typeof e.pct === 'number' ? 'bundled' : 'all';
      }
      var execOnly = typeof window.PDXRecordWording === 'function' && window.PDXRecordWording(pid) === 'exec';
      return !execOnly && c.focused > 0 ? 'focused' : 'all';
    } catch (e2) { return null; }
  }
  function dcGroupScore(pid, keys) {
    var BF = window.PDXBranchFair;
    if (!pid || !BF || typeof BF.groupScore !== 'function') return null;
    try {
      var read = function () { return BF.groupScore(pid, function (k, it) { return keys.indexOf((it.test && it.test.parentKey) || k) !== -1; }); };
      var lens = _dcLens[pid];
      var g = lens ? window.PDXVotingRecord.withBillFocusLens(lens, read) : read();
      return g && typeof g.pct === 'number' ? g : null;
    } catch (e) { return null; }
  }
  var _dcLens = {};
  function dcGroupHtml(key) {
    try {
      var k = String(key || '');
      var tied = DC_CORE_KEYS.concat(DC_CROSS_KEYS);
      if (k !== 'climate_energy' && tied.indexOf(k) === -1) return '';
      var M = window.ISSUE_MAP || {};
      var pid = '';
      try { var pm = /[?&]pid=([^&#]*)/.exec((window.location && window.location.search) || ''); if (pm) pid = decodeURIComponent(pm[1]); } catch (e1) {}
      if (pid) dcEnsureScores(pid);
      if (pid && _dcOwnEngine && _dcReady) { var pl = dcProfileLens(pid); if (pl) _dcLens[pid] = pl; }
      var g = pid && !dcPending() ? dcGroupScore(pid, DC_CORE_KEYS) : null;
      var head = '';
      if (g) {
        var t = dcTier(g.pct);
        head = '<span class="pdxif-dc-pct" data-pdx-dc-pct="' + esc(g.pct) + '" style="color:' + esc(t.color) + ';border-color:' + esc(t.color) + '"><b>' + esc(g.pct + '%') + '</b> ' + esc(t.label) + '</span>';
      }
      var who = '';
      if (pid) { try { var p = window.CMP_DATA && window.CMP_DATA[pid]; if (p && p.name) who = p.name; } catch (e2) {} }
      var rows = tied.map(function (c) {
        var cross = DC_CORE_KEYS.indexOf(c) === -1;
        var pct = null;
        if (pid) { var s1 = dcGroupScore(pid, [c]); pct = s1 ? s1.pct : null; }
        var tt = pct === null ? null : dcTier(pct);
        return '<li class="pdxif-dc-row' + (c === k ? ' is-here' : '') + '" data-pdx-dc-topic="' + esc(c) + '">' +
          '<a href="/i/' + esc(encodeURIComponent(c)) + (pid ? '?pid=' + esc(encodeURIComponent(pid)) : '') + '">' + esc((M[c] && M[c].label) || c) + '</a>' +
          (cross ? '<span class="pdxif-dc-x">linked</span>' : '') +
          (pid ? (pct === null ? '<span class="pdxif-dc-p is-none">' + (dcPending() ? 'Loading…' : 'Not tested yet') + '</span>' : '<span class="pdxif-dc-p" style="color:' + esc(tt.color) + '">' + esc(pct + '%') + ' \u00b7 ' + esc(tt.label) + '</span>') : '') +
          '</li>';
      }).join('');
      return '<section class="pdxif-dc" data-pdx-dc-group="1" data-pdx-dc-key="' + esc(k) + '" aria-label="Data Centers group">' +
        '<div class="pdxif-dc-hd"><span class="pdxif-dc-t">\ud83d\udda5 Data Centers</span>' +
          '<span class="pdxif-dc-sub">group under Climate &amp; Energy' + (who ? ' \u00b7 ' + esc(who) : '') + '</span>' + head + '</div>' +
        '<details class="pdxif-dc-list" data-pdx-dc-list="1"' + (tied.indexOf(k) !== -1 ? ' open' : '') + '><summary>All topics tied to data centers (' + tied.length + ')</summary><ul>' + rows + '</ul></details>' +
      '</section>';
    } catch (e) { return ''; }
  }

  function refreshFamilyDc() {
    if (typeof document === 'undefined') return;
    var hosts = document.querySelectorAll('[data-pdx-family-dc]');
    for (var i = 0; i < hosts.length; i++) {
      var wasOpen = hosts[i].querySelector('details[open]');
      var html = dcGroupHtml(hosts[i].getAttribute('data-pdx-family-dc'));
      if (html && hosts[i]._pdxDcHtml !== html) { hosts[i]._pdxDcHtml = html;
        hosts[i].innerHTML = html;
        if (wasOpen) { var d = hosts[i].querySelector('details'); if (d) d.open = true; }
      }
    }
  }
  // Family issue pages (for example /i/climate_energy) are a topic shelf, not an
  // issue file, so pdx-issue-profile.js asks for the same group block here.
  function mountFamilyDc(sec, key) {
    if (!sec || String(key || '') !== 'climate_energy') return;
    var host = document.createElement('div');
    host.setAttribute('data-pdx-family-dc', key);
    host.style.cssText = 'margin:0 0 14px;';
    host._pdxDcHtml = dcGroupHtml(key); host.innerHTML = host._pdxDcHtml;
    var list = sec.querySelector('[data-pdx-family-chips]');
    if (list) sec.insertBefore(host, list); else sec.appendChild(host);
    if (!document.querySelector('link[href="/issue-file.css"]')) {
      try {
        var l = document.createElement('link');
        l.rel = 'stylesheet'; l.href = '/issue-file.css';
        (document.head || document.documentElement).appendChild(l);
      } catch (e) {}
    }
    if (sec.getAttribute('data-pdx-dc-timer')) return;
    sec.setAttribute('data-pdx-dc-timer', '1');
    if (/[?&]pid=/.test((window.location && window.location.search) || '')) {
      var n = 0;
      var timer = setInterval(function () {
        n++;
        if (!document.body.contains(host) || n > 12) { clearInterval(timer); return; }
        try { refreshFamilyDc(); } catch (e) {}
      }, 1000);
    }
  }

  // ── "District Voice" — the room for this issue, in the reader's district ───
  // MOUNT (b) of two. It lives on the LETTERHEAD and never in the ledger host,
  // because the ledger host has to stay byte-identical to what
  // PDXDoor1.issueProfile(key) returns — that equality is what keeps this file
  // and the desk's panel one answer, and a block injected into it would be a
  // second answer that only exists at /i/<key>.
  //
  // The issue is this file's own. The district is the reader's, from the one
  // resolver, so window.PDXDistrictRoom.issueMountHtml() answers '' for a visitor
  // we cannot place or whose state has no district rows — which is most of the
  // country in this pass, and is the honest state rather than a dead link. ''
  // also when district-room.js has not loaded, so the letterhead is unchanged.
  function districtRoom(key) {
    var DR = window.PDXDistrictRoom;
    if (!DR || typeof DR.issueMountHtml !== 'function') return '';
    try { return DR.issueMountHtml(key) || ''; } catch (e) { return ''; }
  }

  // ── The district's voice poll, on the issues that carry one ───────────────
  // Same rule as the district room above: a slot on the LETTERHEAD, never in the
  // ledger host, and '' unless issue-poll.js is on the page and names this key
  // on its own ISSUES table — so every other issue file is unchanged.
  function issuePoll(key) {
    var IP = window.PDXIssuePoll;
    if (!IP || typeof IP.html !== 'function') return '';
    try { return IP.html(key) || ''; } catch (e) { return ''; }
  }

  // ── The family's colour, off the one palette ──────────────────────────────
  // The lookup Door 1 hands the palette for a chip, spelled the same way: a
  // function over PDXIssueFamily.coreOf. undefined when the family table is not
  // on the page, which is not a failure — the palette then falls back to its own
  // globals (window.coreIssueForKey, CORE_NATIONAL_ISSUES) and usually resolves
  // the key anyway.
  function familyLookup() {
    var F = family();
    if (!F || !fn(F.coreOf)) return undefined;
    return function (k) { try { return F.coreOf(k) || ''; } catch (e) { return ''; } };
  }
  // ' data-ic="on" style="--pdx-ic:…"' for a key that lands on a Core National
  // Issue, and '' for every other case — no palette on the page, no resolution,
  // a throw. '' is the fallback the stylesheet is written around: nothing to hook
  // means the bar keeps the chrome it had before the treatment existed.
  function skinAttr(key) {
    var C = colors();
    if (!C || !key) return '';
    try { return (C.skin(key, familyLookup()) || {}).attr || ''; } catch (e) { return ''; }
  }

  function chromeHtml(key) {
    var p = pathOf(key);
    var c = crumbOf(key);
    // ONE ELEMENT CARRIES THE TREATMENT. The four properties are set on the
    // identity block and inherited by the title, the crumb and the rail beside
    // them, so there is exactly one place in this file where a hue is applied
    // and exactly one attribute a test has to read.
    return '<div class="pdxif-bar"' + skinAttr(key) + '>' +
        '<p class="pdxif-kick">' +
          '<span class="pdxif-kick-what">Issue file</span>' +
          (p ? '<a class="pdxif-kick-addr" href="' + esc(p) + '">' + esc(p) + '</a>' : '') +
        '</p>' +
        (c
          ? '<p class="pdxif-crumb">' +
              // ── THE FAMILY CRUMB IS A DOOR NOW, AND IT OPENS THE DESK ─────
              // It was a caption on the grounds that the ledger's own crumb (in
              // the body, from the one builder) was the live one. On a file that
              // is the whole screen that reasoning fails: the desk's crumb is
              // below the fold on a phone, and the family shelf is the one place
              // a reader who arrived at the wrong key has to get to. So the core
              // half is a control — window.pdxDoor1Issue, the desk's ONE issue
              // door, the same call the shelf's chips and the ledger's own crumb
              // make. Never an anchor on /i/<core>: a core is a family, it has no
              // file at that address, and this pass is not the one that invents
              // one. The child half stays text, because that is this file.
              '<button type="button" class="pdxif-core"' +
                ' onclick="return window.PDXIssueFile.familyJump(\'' + jsq(c.core) + '\')"' +
                ' aria-label="' + esc('Open the issue desk on ' + c.coreLabel) + '">' +
                esc(c.coreLabel) + '</button>' +
              '<span class="pdxif-arrow" aria-hidden="true">' + esc(arrow()) + '</span>' +
              '<span class="pdxif-child">' + esc(c.childLabel) + '</span>' +
            '</p>'
          : '') +
        '<h1 class="pdxif-title" id="' + ID_TITLE + '">' +
          '<span class="pdxif-name">' + esc(labelOf(key)) + '</span>' +
          scopeControl(key) +
        '</h1>' +
        '<a class="pdxif-bills-jump" href="#pdx-issue-bills" ' +
          'onclick="return window.PDXIssueFile.seeTopicBills()">' +
          'See all bills on this topic</a>' +
      '</div>';
  }


  // ── All bills that touch this topic ─────────────────────────────────────
  // The ledger's measure list is the formal record (bills-index plus acts on
  // this key). It does not include every bill page tagged with the key — the
  // mandate bills and other documents in bill-search-index.js would otherwise
  // be missing. This block is a SIBLING of the ledger host, never inside it,
  // so the builder's string stays byte-identical. Filled from
  // bill-search-index.js, loaded once when a file opens.
  var _billSearchPromise = null;
  function loadBillSearch(cb) {
    try {
      if (Array.isArray(window.PDX_BILL_SEARCH)) { cb(window.PDX_BILL_SEARCH); return; }
    } catch (e) {}
    if (_billSearchPromise) {
      _billSearchPromise.then(function (rows) { try { cb(rows); } catch (e2) {} });
      return;
    }
    _billSearchPromise = new Promise(function (resolve) {
      try {
        if (Array.isArray(window.PDX_BILL_SEARCH)) { resolve(window.PDX_BILL_SEARCH); return; }
      } catch (e) {}
      try {
        var d = document;
        var s = d.createElement('script');
        s.src = '/bill-search-index.js';
        s.onload = function () {
          try { resolve(Array.isArray(window.PDX_BILL_SEARCH) ? window.PDX_BILL_SEARCH : []); }
          catch (e) { resolve([]); }
        };
        s.onerror = function () { resolve([]); };
        (d.head || d.documentElement).appendChild(s);
      } catch (e) { resolve([]); }
    });
    _billSearchPromise.then(function (rows) { try { cb(rows); } catch (e2) {} });
  }
  function billSearchRowsFor(key, rows) {
    var k = String(key || '');
    var out = [];
    if (!k || !Array.isArray(rows)) return out;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (!r || !r[1]) continue;
      var keys = r[5];
      if (!Array.isArray(keys) || keys.indexOf(k) < 0) continue;
      // r[6], when present, is { issue key: 's' | 'o' }: the Voting Record's curated
      // reading of a Yea on this bill for that issue. Nothing else sets it.
      var d = r[6] && typeof r[6] === 'object' ? r[6][k] : '';
      out.push({ sitting: String(r[0] || ''), number: String(r[1] || ''), title: String(r[2] || ''),
        dir: d === 's' || d === 'o' || d === 'm' ? d : '' });
    }
    out.sort(function (a, b) {
      var s = String(b.sitting).localeCompare(String(a.sitting));
      return s || String(a.number).localeCompare(String(b.number));
    });
    return out;
  }
  // A bill stays on a topic's list or share card when a Yea on it has a curated
  // side for THAT topic (s / o / m), or when bill-official.json already holds a
  // page for it (a docs entry, or an effect / plain line). Auto-tagged roll-call
  // pages the scheduled bill job appends to the served search index have neither,
  // so they stay off the topic list and the card until they are curated. They
  // remain in the index and in search. If the official file has not loaded,
  // nothing is hidden.
  function topicBillOnFile(h, official) {
    if (!h) return false;
    if (h.dir === 's' || h.dir === 'o' || h.dir === 'm') return true;
    if (!official || typeof official !== 'object') return true;
    var id = String(h.sitting || '') + '|' + String(h.number || '');
    if (official.docs && official.docs[id]) return true;
    var fx = official.effects && official.effects[id];
    if (fx && typeof fx === 'object') {
      for (var k in fx) if (Object.prototype.hasOwnProperty.call(fx, k) && String(fx[k] || '').trim()) return true;
    }
    var pl = official.plains && official.plains[id];
    if (pl && typeof pl === 'object') {
      for (var k2 in pl) {
        if (!Object.prototype.hasOwnProperty.call(pl, k2)) continue;
        var v = pl[k2];
        if (Array.isArray(v) ? v.some(function (x) { return String(x || '').trim(); }) : String(v || '').trim()) return true;
      }
    }
    return false;
  }
  function topicBillsOnFile(list, official) {
    if (!official || !Array.isArray(list)) return list;
    return list.filter(function (h) { return topicBillOnFile(h, official); });
  }
  function billDocHref(h) {
    var e = encodeURIComponent;
    return h.sitting ? '/b/' + e(h.sitting) + '/' + e(h.number) : '/b/' + e(h.number);
  }
  var TOPIC_SHOW = 12;
  // A topic the stance engine gives no side to (stance-helpers.js: _RD_NO_POLE and
  // every *_balance key) is never split. If that table is not loaded the list
  // stays whole rather than guess.
  function topicHasPole(key) {
    var k = String(key || '');
    if (!k || (/_balance$/.test(k) && k !== 'gov_balance')) return false;
    var np = null;
    try { np = window._PDX_RD_NO_POLE; } catch (e) {}
    if (!np || typeof np !== 'object') return false;
    return !Object.prototype.hasOwnProperty.call(np, k);
  }
  // The word for a bill's curated direction on this issue. 's' / 'o' are what the
  // Voting Record stores; 'm' (a bill mapped both ways) is accepted if it ever
  // arrives. Anything else, including '', is unknown: no label.
  var DIR_WORDS = {
    s: { id: 'supports', word: 'Supports', tip: 'A yea vote supports this issue' },
    o: { id: 'opposes', word: 'Opposes', tip: 'A yea vote opposes this issue' },
    m: { id: 'mixed', word: 'Mixed', tip: 'A yea vote supports this issue in part and opposes it in part' }
  };
  function dirLabel(d) {
    return Object.prototype.hasOwnProperty.call(DIR_WORDS, d) ? DIR_WORDS[d] : null;
  }
  var TOPIC_GROUPS = [
    { id: 'supports', dirs: { s: 1 }, title: 'Supports', note: 'A Yea on these advances this topic.' },
    { id: 'opposes', dirs: { o: 1 }, title: 'Opposes', note: 'A Yea on these works against this topic.' },
    { id: 'neutral', dirs: { '': 1, m: 1 }, title: 'Neutral', note: 'A Yea on these does not clearly support or oppose this topic, or no reading is on file yet.' }
  ];
  function topicBillsHtml(key, rows, official) {
    var list = topicBillsOnFile(billSearchRowsFor(key, rows), official);
    var n = list.length;
    var head = 'All bills that touch this topic';
    if (!n) {
      return '<section class="pdxif-topics" data-pdx-issue-bills' + skinAttr(key) + '>' +
        '<h2>' + esc(head) + '</h2>' +
        '<p class="pdxif-topics-empty">No bill pages on file for this topic yet.</p>' +
        '</section>';
    }
    // A small direction pill per bill, from the curated reading already stored on
    // the row (h.dir). Shown whenever that reading exists, including on a no-pole
    // or *_balance key: it is a fact about the mapping, not a stance-engine side.
    // Nothing is printed when the direction is unknown. Display only.
    function item(h) {
      var line = h.number ? (function () {
        try {
          var T = window.PDXBillTitle;
          if (T && typeof T.line === 'function') return T.line(h.number, h.title);
        } catch (e) {}
        return String(h.number) + (h.title ? ' — ' + h.title : '');
      }()) : (h.title || '');
      var label = esc(line);
      var dl = dirLabel(h.dir);
      // Pill first, then the title, so the direction is the first thing on the card.
      // The card itself is tinted from the same reading; a bill with no direction
      // gets neither a pill nor a tint.
      var pill = dl ? '<span class="pdxif-dir is-' + dl.id + '" data-pdx-dir="' + dl.id + '" title="' + esc(dl.tip) + '">' + esc(dl.word) + '</span>' : '';
      var hid = String(h.sitting || '') + '|' + String(h.number || '');
      var hpl = official && official.plains && official.plains[hid] && official.plains[hid][key];
      var htn = (Array.isArray(hpl) && hpl.length) ? hpl.length : 1;
      var touchPill = '<span class="pdxif-touch' + (htn > 1 ? ' is-multi' : '') + '" data-pdx-touch-badge="' + esc(hid) + '" data-pdx-touch-key="' + esc(key) + '" data-pdx-touch-n="' + htn + '" title="' + esc(htn === 1 ? '1 provision or way this bill touches this topic' : (htn + ' provisions or ways this bill touches this topic')) + '">' + (htn === 1 ? 'Affects this topic 1 way' : ('Affects this topic ' + htn + ' ways')) + '</span>';
      pill = pill + touchPill;
      var cls = 'pdxif-bill' + (dl ? ' is-' + dl.id : '');
      var attr = dl ? ' data-pdx-bill-dir="' + dl.id + '"' : '';
      // THE TAP KEEPS GOING TO THE BILL'S PAGE (unchanged). Under the link, "how":
      // what the bill does on this topic, filled in from existing data once it loads
      // (fillBillHow); empty means nothing printed. (The /b/ page also lands on a
      // topic row from /b/…#pdx-topic-<key>, should a link want it.)
      var href = billDocHref(h);
      var how = '<span class="pdxif-how" data-pdx-bill-how="' + esc(h.sitting + '|' + h.number) + '"></span>';
      return '<li class="' + cls + '"' + attr + '>' + pill +
        '<a href="' + esc(href) + '">' + label + '</a>' + how + '</li>';
    }
    function folded(items) {
      var lis = items.slice(0, TOPIC_SHOW).map(item).join('');
      var rest = items.slice(TOPIC_SHOW);
      if (rest.length) {
        lis += '<li class="pdxif-topics-more"><details><summary>Show all ' + items.length + ' bills</summary><ul>' +
          rest.map(item).join('') + '</ul></details></li>';
      }
      return '<ul>' + lis + '</ul>';
    }
    var h2 = '<h2>' + esc(head) + ' <span class="pdxif-topics-n">' + n +
      (n === 1 ? ' bill' : ' bills') + '</span></h2>';
    // Share the topic and its bills as a picture (share-links.js owns the button; nothing prints without it).
    var shareBtn = '';
    try { var SL = window.PDXShareLinks; if (SL && fn(SL.topicCardButtonHtml)) shareBtn = SL.topicCardButtonHtml(key) || ''; } catch (e) { shareBtn = ''; }
    if (shareBtn) h2 = '<div class="pdxif-topics-head">' + h2 + shareBtn + '</div>';
    // Split whenever any bill has a curated Supports or Opposes reading — including
    // on a no-pole or *_balance key. That reading is a fact about the bill, not a
    // stance-engine side. Mixed and unrated bills sit under Neutral.
    var rated = list.filter(function (h) { return h.dir === 's' || h.dir === 'o'; }).length;
    if (!rated) {
      return '<section class="pdxif-topics" data-pdx-issue-bills' + skinAttr(key) + '>' + h2 + folded(list) + '</section>';
    }
    var groups = TOPIC_GROUPS.map(function (g) {
      var items = list.filter(function (h) { return Object.prototype.hasOwnProperty.call(g.dirs, h.dir); });
      if (!items.length) return '';
      return '<div class="pdxif-topics-group" data-pdx-topic-group="' + g.id + '">' +
        '<h3>' + esc(g.title) + ' <span class="pdxif-topics-n">' + items.length + '</span></h3>' +
        '<p class="pdxif-topics-note">' + esc(g.note) + '</p>' + folded(items) + '</div>';
    }).join('');
    return '<section class="pdxif-topics" data-pdx-issue-bills data-pdx-topic-grouped' + skinAttr(key) + '>' + h2 + groups + '</section>';
  }
  function wantsTopicBills() {
    try { return (location.hash || '') === '#pdx-issue-bills'; } catch (e) { return false; }
  }
  function scrollTopicBills() {
    if (!wantsTopicBills()) return;
    try {
      var host = el(ID_TOPIC_BILLS);
      if (!host) return;
      // One bill list: when the topic host was folded into the ledger's list,
      // the jump lands on that list instead of a hidden node.
      if (host.hidden) {
        var led = el(ID_LEDGER);
        var meas = led && led.querySelector ? led.querySelector('section.d1-led-meas') : null;
        if (meas) host = meas;
      }
      var scroller = host.closest ? host.closest('.pdxif-body') : null;
      if (scroller && fn(host.getBoundingClientRect) && fn(scroller.getBoundingClientRect)) {
        var top = host.getBoundingClientRect().top - scroller.getBoundingClientRect().top + (scroller.scrollTop || 0);
        scroller.scrollTop = Math.max(0, top - 8);
      } else if (fn(host.scrollIntoView)) {
        host.scrollIntoView({ block: 'start' });
      }
    } catch (e) {}
  }
  // ── WHAT EACH BILL DOES ON THIS TOPIC ────────────────────────────────────
  // Under every bill in "Supports / Opposes / Neutral", one plain line saying HOW
  // the bill touches this key, so the direction pill has its reason beside it. The
  // line is existing data only, never composed here:
  //   1. the ledger's own provision plains for this bill and key
  //      (bill-official.json `plains`), passed through the same rules the bill page
  //      and the panel use (bill-topic-lines.js is a checked copy of them), so a
  //      finding or a topic definition is never printed as "what the bill does";
  //   2. failing that, the one effect line the bill page prints under this topic
  //      (bill-official.json `effects`).
  // A bill with neither prints nothing extra. Both files load on demand and a
  // failed load leaves the list exactly as it was.
  var _howOfficial = null, _howLib = null;
  function loadHowOfficial(cb) {
    if (!_howOfficial) {
      _howOfficial = (typeof fetch === 'function'
        ? fetch('/bill-official.json', { headers: { accept: 'application/json' } })
            .then(function (r) { return r.ok ? r.json() : null; })
        : Promise.resolve(null)).catch(function () { return null; });
    }
    _howOfficial.then(function (d) { try { cb(d); } catch (e) {} });
  }
  function loadHowLib(cb) {
    try { if (window.PDXBillTopicLines) { cb(window.PDXBillTopicLines); return; } } catch (e) {}
    if (!_howLib) {
      _howLib = new Promise(function (resolve) {
        try {
          var sc = document.createElement('script');
          sc.src = '/bill-topic-lines.js';
          sc.onload = function () { resolve(window.PDXBillTopicLines || null); };
          sc.onerror = function () { resolve(null); };
          (document.head || document.documentElement).appendChild(sc);
        } catch (e) { resolve(null); }
      });
    }
    _howLib.then(function (L) { try { cb(L); } catch (e) {} });
  }
  // The issue's own definition and scope copy, so a line that only restates the
  // topic is dropped (the same list the panel passes as `forbidden`).
  function issueCopy(key) {
    var out = [];
    try {
      var S = window.PDXIssueScope;
      var r = (S && fn(S.read)) ? S.read(key) : null;
      if (r) {
        if (r.def) out.push(r.def);
        if (r.inn) out.push(r.inn);
        if (r.chip) out.push(r.chip);
        if (r.label) out.push(r.label);
      } else if (S) {
        if (S.DEFS && S.DEFS[key]) out.push(S.DEFS[key]);
        if (S.SCOPE && S.SCOPE[key] && S.SCOPE[key].inn) out.push(S.SCOPE[key].inn);
      }
    } catch (e) {}
    var lab = labelOf(key);
    if (lab) out.push(lab);
    return out;
  }
  function howLinesFor(official, L, bill, key) {
    var lines = [];
    var plains = official && official.plains && official.plains[bill] && official.plains[bill][key];
    if (L && fn(L.from) && plains && plains.length) {
      try { lines = L.from(plains, '', { forbidden: issueCopy(key) }) || []; } catch (e) { lines = []; }
    }
    if (!lines.length) {
      var fx = official && official.effects && official.effects[bill] && official.effects[bill][key];
      if (typeof fx === 'string' && fx.trim()) lines = [fx.trim()];
    }
    return lines;
  }
  function howHtml(lines) {
    var body = lines.length === 1
      ? '<p>' + esc(lines[0]) + '</p>'
      : '<ul>' + lines.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>';
    return '<span class="pdxif-how-t" data-pdx-how-text>' + body + '</span>' +
      '<button type="button" class="pdxif-how-more" hidden aria-expanded="false">Show full</button>';
  }
  function fillBillHow(host, key) {
    var slots;
    try { slots = host.querySelectorAll('[data-pdx-bill-how]'); } catch (e) { return; }
    if (!slots || !slots.length) return;
    loadHowOfficial(function (official) {
      if (!official) return;
      loadHowLib(function (L) {
        if (_key && String(key) !== _key) return;
        for (var i = 0; i < slots.length; i++) {
          var slot = slots[i];
          var lines = howLinesFor(official, L, slot.getAttribute('data-pdx-bill-how'), key);
          var bId = slot.getAttribute('data-pdx-bill-how') || '';
          var tb = slot.parentNode && slot.parentNode.querySelector && slot.parentNode.querySelector('[data-pdx-touch-badge]');
          if (tb && bId) {
            var plArr = official && official.plains && official.plains[bId] && official.plains[bId][key];
            var tn = (Array.isArray(plArr) && plArr.length) ? plArr.length : (lines && lines.length ? lines.length : 1);
            tb.textContent = tn === 1 ? 'Affects this topic 1 way' : ('Affects this topic ' + tn + ' ways');
            tb.setAttribute('data-pdx-touch-n', String(tn));
            tb.setAttribute('title', tn === 1 ? '1 provision or way this bill touches this topic' : (tn + ' provisions or ways this bill touches this topic'));
            if (tb.classList) { if (tn > 1) tb.classList.add('is-multi'); else tb.classList.remove('is-multi'); }
          }
          if (!lines.length) continue;
          try { slot.innerHTML = howHtml(lines); } catch (e) { continue; }
          try { slot.setAttribute('data-pdx-how-has', ''); } catch (e) {}
          // Clamped to three lines; "Show full" only when the text is actually cut.
          // If the file is not laid out yet it cannot be measured, so it opens in full.
          var t = slot.querySelector('[data-pdx-how-text]');
          var btn = slot.querySelector('.pdxif-how-more');
          if (!t || !btn) continue;
          if (t.clientHeight > 0 && t.scrollHeight > t.clientHeight + 1) {
            btn.hidden = false;
            btn.addEventListener('click', function (ev) {
              var b = ev.currentTarget, w = b.parentNode;
              var open = w.getAttribute('data-open') !== '1';
              w.setAttribute('data-open', open ? '1' : '0');
              b.setAttribute('aria-expanded', open ? 'true' : 'false');
              b.textContent = open ? 'Show less' : 'Show full';
            });
          } else if (t.clientHeight === 0) {
            slot.setAttribute('data-open', '1');
          }
        }
      });
    });
  }
  // ── THE TOPIC SHARE CARD'S DATA ───────────────────────────────────────────
  // topicShareData(key, cb): the same bills, in the same Supports / Opposes /
  // Neutral groups, with the same one plain line under each, that the list above
  // prints. Nothing is composed here: `lines` is howLinesFor()'s own answer
  // (ledger provision plains, else the bill page's effect line), and an empty
  // `lines` means no usable line exists, which the card shows as the bill alone.
  // Read-only; display only. cb(null) if the bill index would not load.
  function topicShareData(key, cb) {
    var k = String(key || '');
    loadBillSearch(function (rows) {
      if (!Array.isArray(rows)) { cb(null); return; }
      var list = billSearchRowsFor(k, rows);
      var meta = {};
      rows.forEach(function (r) { if (r && r[1]) meta[String(r[0] || '') + '|' + String(r[1])] = { status: String(r[3] || ''), chamber: String(r[4] || '') }; });
      loadHowOfficial(function (official) {
        list = topicBillsOnFile(list, official);
        loadHowLib(function (L) {
          var out = list.map(function (h) {
            var id = h.sitting + '|' + h.number;
            var lines = [];
            try { lines = howLinesFor(official, L, id, k) || []; } catch (e) { lines = []; }
            var m = meta[id] || {};
            // The bill's latest recorded action and its date (bill-official.json `docs`, the same
            // timeline the bill page prints), else the day it was introduced. Never composed; none on
            // file means no date.
            var action = null;
            try {
              var dd = official && official.docs && official.docs[id];
              var hh = dd && Array.isArray(dd.h) ? dd.h : [];
              var last = hh.length ? hh[hh.length - 1] : null;
              if (last && /^\d{4}-\d{2}-\d{2}$/.test(String(last[0] || '')) && String(last[1] || '').trim()) action = { label: String(last[1]).trim(), date: String(last[0]) };
              else if (dd && Array.isArray(dd.o) && /^\d{4}-\d{2}-\d{2}$/.test(String(dd.o[1] || ''))) action = { label: 'Introduced', date: String(dd.o[1]) };
            } catch (e) { action = null; }
            return { sitting: h.sitting, number: h.number, title: h.title, status: m.status || '', chamber: m.chamber || '', dir: h.dir, lines: lines, action: action };
          });
          cb({ key: k, rows: out });
        });
      });
    });
  }
  // ── ONE BILL LIST ─────────────────────────────────────────────────────────
  // The ledger's "Bills on this topic" (formal voting-record bills, with law
  // status and who voted) and this host's "All bills that touch this topic"
  // (every bill page tagged with the key) were two nearly identical lists on
  // one page. They are now one list: the ledger section keeps its header, law
  // filter and cards, gains every bill that was only in the topic list (same
  // card shape, linking to the bill page), carries each bill's Supports /
  // Opposes / Mixed pill, and takes the topic list's Share image button. The
  // topic host is then hidden, not emptied, so the share card and the helpers
  // that read it still see the full list. If the ledger has no bill section,
  // the topic list stays visible as before.
  function unifyStatusIndex() {
    var map = {};
    try {
      var rows = window.PDX_BILL_SEARCH;
      if (Array.isArray(rows)) rows.forEach(function (r) {
        if (r && r[1]) map[String(r[0] || '') + '|' + String(r[1])] = String(r[3] || '');
      });
    } catch (e) {}
    return map;
  }
  var UNIFY_LABEL = {
    enacted: 'Enacted', failed: 'Did not pass', vetoed: 'Passed Congress, vetoed',
    passed_house: 'Passed House', passed_senate: 'Passed Senate',
    passed_both: 'Passed House and Senate', pending: 'Pending',
    introduced: 'Introduced', adopted: 'Adopted', agreed_to: 'Adopted', issued: 'Issued', confirmed: 'Confirmed'
  };
  function unifyStatus(id, map, official) {
    var st = map[id] || '';
    if (st === 'pending' && official && official.docs && official.docs[id]) {
      var h = official.docs[id].h;
      var last = Array.isArray(h) && h.length ? h[h.length - 1] : null;
      if (last && /^Introduced/i.test(String(last[1] || last[2] || ''))) st = 'introduced';
    }
    var label = st === 'enacted' ? 'Enacted' : (!st ? 'Status not on file' : (UNIFY_LABEL[st] || 'Pending'));
    if (st === 'vetoed' && !/^\d+\|/.test(id)) label = 'Passed the Legislature, vetoed';
    if (/\|[HS]\.?\s*Con\.?\s*Res/i.test(id)) {
      if (/^(adopted|agreed_to|passed_both|enacted)$/.test(st)) return { group: 'not', kind: 'adopted', label: "Adopted (doesn't go to the president)" };
      var hh = st === 'failed' && official && official.docs && official.docs[id] ? official.docs[id].h : null;
      if (Array.isArray(hh)) {
        var won = '', lost = '';
        hh.forEach(function (x) {
          var a = String((x && x[1]) || ''), p = /^Passed the (House|Senate)\b/i.exec(a), f = /^Failed on the (House|Senate) floor/i.exec(a);
          if (p) won = p[1];
          if (f) lost = f[1];
        });
        if (won) label = 'Passed ' + won + (lost && lost !== won ? ', failed in ' + lost : ', not in ' + (won === 'House' ? 'Senate' : 'House'));
      }
    }
    return { group: st === 'enacted' ? 'law' : 'not', kind: st ? st.replace(/[^a-z_]/g, '') : 'unknown', label: label };
  }
  function unifyBillLists(key) {
    var ledHost = el(ID_LEDGER);
    var topicHost = el(ID_TOPIC_BILLS);
    if (!ledHost || !topicHost) return;
    var sec = null, topic = null;
    try {
      sec = ledHost.querySelector('section.d1-led-meas');
      topic = topicHost.querySelector('.pdxif-topics');
    } catch (e) { return; }
    var ul = sec ? sec.querySelector('ul.d1-led-bills') : null;
    if (!sec || !ul || !topic || !topic.querySelector('li.pdxif-bill')) {
      try { topicHost.hidden = false; topicHost.removeAttribute('data-pdx-unified'); } catch (e) {}
      // Even with nothing to merge, the ledger's own bills get compact rows.
      if (sec && ul) { try { foldBillCards(sec, String(key || '')); } catch (e8) {} }
      return;
    }
    var k = String(key || '');
    var map = unifyStatusIndex();
    var have = {};
    var cards = sec.querySelectorAll('li.d1-led-b');
    for (var c = 0; c < cards.length; c++) have[cards[c].getAttribute('data-pdx-bill') || ''] = cards[c];
    var items = topic.querySelectorAll('li.pdxif-bill');
    for (var i = 0; i < items.length; i++) {
      var li = items[i];
      var how = li.querySelector('[data-pdx-bill-how]');
      var id = how ? String(how.getAttribute('data-pdx-bill-how') || '') : '';
      if (!id) continue;
      var dir = li.querySelector('.pdxif-dir');
      var card = have[id];
      if (!card) {
        var bar = id.indexOf('|');
        var sit = bar >= 0 ? id.slice(0, bar) : '';
        var num = bar >= 0 ? id.slice(bar + 1) : id;
        var a = li.querySelector('a');
        var text = a ? String(a.textContent || '').trim() : num;
        var title = text;
        if (text.indexOf(num) === 0) title = text.slice(num.length).replace(/^\s*[—:\-–]\s*/, '').trim();
        var href = a ? a.getAttribute('href') : billDocHref({ sitting: sit, number: num });
        var st = unifyStatus(id, map, _howOfficialData);
        card = document.createElement('li');
        card.className = 'd1-led-b';
        card.setAttribute('data-pdx-bill', id);
        card.setAttribute('data-pdx-law', st.group);
        card.setAttribute('data-pdx-unified-extra', '1');
        card.innerHTML =
          '<a class="d1-bdoor is-num" href="' + esc(href) + '" aria-label="' + esc('Open the bill page for ' + num) + '"><span class="d1-led-bnum">' + esc(num) + '</span></a>' +
          (title && title !== num
            ? '<a class="d1-bdoor is-ttl" href="' + esc(href) + '" aria-label="' + esc('Open the bill page for ' + num) + '"><span class="d1-led-btitle">' + esc(title) + '</span></a>'
            : '') +
          '<span class="d1-led-law is-' + esc(st.group) + (st.kind ? ' is-' + esc(st.kind) : '') + '" data-pdx-law-pill="' + esc(id) + '">' + esc(st.label) + '</span>' +
          '<span class="d1-led-bwhy pdxif-unified-how"></span>';
        var slot = card.querySelector('.pdxif-unified-how');
        var howText = how ? how.querySelector('[data-pdx-how-text]') : null;
        if (slot && howText) slot.textContent = String(howText.textContent || '').trim();
        else if (slot && how && String(how.textContent || '').trim()) slot.textContent = String(how.textContent || '').trim();
        ul.appendChild(card);
        have[id] = card;
      }
      if (card.getAttribute('data-pdx-unified-extra') === '1') {
        var slot2 = card.querySelector('.pdxif-unified-how');
        if (slot2 && !String(slot2.textContent || '').trim()) {
          var ht = how ? how.querySelector('[data-pdx-how-text]') : null;
          var txt = ht ? String(ht.textContent || '').trim() : (how ? String(how.textContent || '').trim() : '');
          if (txt) slot2.textContent = txt;
          else {
            var lines = [];
            try { lines = howLinesFor(_howOfficialData, window.PDXBillTopicLines || null, id, k) || []; } catch (e) { lines = []; }
            if (lines.length) slot2.textContent = lines.join(' ');
          }
        }
      }
      // One badge per card: the ledger's own. The live mapping wins; the index
      // reading fills in only where the card has no side yet.
      if (dir) {
        var did = String(dir.getAttribute('data-pdx-dir') || '');
        var want = did === 'supports' ? 'supported' : did === 'opposes' ? 'opposed' : 'neutral';
        var badge = card.querySelector('[data-pdx-stbadge]');
        var fresh = !badge;
        if (fresh || (want !== 'neutral' && badge.getAttribute('data-pdx-stbadge') === 'neutral' && card.getAttribute('data-pdx-unified-extra') === '1')) {
          if (fresh) badge = document.createElement('span');
          badge.className = 'd1-led-stbadge is-' + want;
          badge.setAttribute('data-pdx-stbadge', want);
          badge.textContent = want === 'supported' ? 'Supported' : want === 'opposed' ? 'Opposed' : 'Neutral';
          if (dir.getAttribute('title')) badge.setAttribute('title', dir.getAttribute('title'));
          if (fresh) {
            var law = card.querySelector('.d1-led-law');
            if (law && law.nextSibling) card.insertBefore(badge, law.nextSibling);
            else card.appendChild(badge);
          }
        }
      }
    }
    // Header count and law-filter counts over the one combined list.
    var all = sec.querySelectorAll('li.d1-led-b');
    var n = sec.querySelector('.d1-led-bn');
    if (n) n.textContent = String(all.length);
    var lawN = 0, exN = 0;
    for (var q = 0; q < all.length; q++) {
      var gq = all[q].getAttribute('data-pdx-law');
      if (gq === 'law') lawN++; else if (gq === 'exec') exN++;
    }
    var tabs = sec.querySelectorAll('[data-d1-lawf]');
    for (var t = 0; t < tabs.length; t++) {
      var tid = tabs[t].getAttribute('data-d1-lawf');
      var tn = tabs[t].querySelector('.d1-led-lawtabn');
      if (tn) tn.textContent = String(tid === 'all' ? all.length : tid === 'law' ? lawN : tid === 'exec' ? exN : all.length - lawN - exN);
    }
    // The topic list's Share image button moves into the one header.
    var head = sec.querySelector('.d1-led-billsh');
    var share = topic.querySelector('.pdxif-topics-head .pdx-shr-btn, .pdxif-topics-head button');
    if (head && share && !head.querySelector('[data-pdx-tcard]')) head.appendChild(share);
    try { topicHost.hidden = true; topicHost.setAttribute('data-pdx-unified', k); } catch (e) {}
    try { foldBillCards(sec, k); } catch (e6) {}
    // Direction pills just landed, so the stance filter counts are recounted.
    try {
      var law0 = sec.getAttribute('data-d1-lawon') || 'all';
      var stabs = sec.querySelectorAll('[data-d1-stancef]');
      if (stabs.length) {
        var f0 = sec.getAttribute('data-d1-stanceon') || 'all';
        stabs[0].click();
        var back = sec.querySelector('[data-d1-stancef="' + f0 + '"]');
        if (f0 !== 'all' && back) back.click();
      }
      if (law0 && law0 !== 'all') {
        var lback = sec.querySelector('[data-d1-lawf="' + law0 + '"]');
        if (lback) lback.click();
      }
    } catch (e7) {}
  }

  // ── COMPACT, EXPANDABLE BILL ROWS ─────────────────────────────────────────
  // Each bill in the one "Bills on this topic" list is a compact row by
  // default: bill number, bill name, law-status badge, stance badge and an
  // expand chevron. Tapping the row (or the chevron) opens it to show the
  // plain-language "Worth knowing" line, an "Open bill page" link and the
  // "Who voted on it" breakdown. Idempotent: unify runs several times.
  function billHrefOf(card) {
    var id = String(card.getAttribute('data-pdx-bill') || '');
    var bar = id.indexOf('|');
    var sit = bar >= 0 ? id.slice(0, bar) : '';
    var num = bar >= 0 ? id.slice(bar + 1) : id;
    var a = card.querySelector('a.d1-bdoor[href], a[href^="/b/"]');
    if (a) return a.getAttribute('href');
    if (!num) return '';
    return billDocHref({ sitting: sit, number: num });
  }
  function foldBillCards(sec, key) {
    var cards = sec.querySelectorAll('li.d1-led-b');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (card.getAttribute('data-pdx-fold') !== '1') {
        card.setAttribute('data-pdx-fold', '1');
        card.classList.add('is-folded');
      }
      var why = card.querySelector('.d1-led-bwhy');
      if (why && !why.previousElementSibling?.classList?.contains('pdxif-fold-lbl')) {
        var lbl = document.createElement('span');
        lbl.className = 'pdxif-fold-lbl';
        lbl.textContent = 'Worth knowing';
        card.insertBefore(lbl, why);
      }
      var more = card.querySelector('.pdxif-fold-more');
      if (!more) {
        more = document.createElement('span');
        more.className = 'pdxif-fold-more';
        card.appendChild(more);
      }
      var href = billHrefOf(card);
      if (href && !more.querySelector('.pdxif-fold-open')) {
        var open = document.createElement('a');
        open.className = 'pdxif-fold-open';
        open.href = href;
        open.textContent = 'Open bill page';
        more.appendChild(open);
      }
      var cite = card.querySelector('.d1-cite');
      if (cite && cite.parentNode !== more) more.appendChild(cite);
      if (!cite && href && !more.querySelector('.pdxif-fold-who')) {
        var who = document.createElement('a');
        who.className = 'd1-cite pdxif-fold-who';
        who.href = href;
        who.textContent = 'Who voted on it';
        more.appendChild(who);
      }
      if (!card.querySelector('.pdxif-fold-btn')) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pdxif-fold-btn';
        btn.setAttribute('aria-expanded', card.classList.contains('is-open') ? 'true' : 'false');
        btn.setAttribute('aria-label', 'Show details for this bill');
        btn.innerHTML = '<span aria-hidden="true">&#9662;</span>';
        card.appendChild(btn);
      }
    }
  }
  function toggleFold(card, force) {
    var open = typeof force === 'boolean' ? force : !card.classList.contains('is-open');
    card.classList.toggle('is-open', open);
    card.classList.toggle('is-folded', !open);
    var b = card.querySelector('.pdxif-fold-btn');
    if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function bindFoldTaps() {
    if (typeof document === 'undefined' || !document.addEventListener) return;
    // Capture phase, so a tap on a compact row expands it instead of reaching
    // the bill door (the number, the title, or door1's whole-row tap).
    document.addEventListener('click', function (ev) {
      try {
        var t = ev.target;
        if (!t || !t.closest) return;
        var card = t.closest('li.d1-led-b[data-pdx-fold="1"]');
        if (!card) return;
        var btn = t.closest('.pdxif-fold-btn');
        if (btn && card.contains(btn)) {
          ev.preventDefault(); ev.stopPropagation();
          toggleFold(card);
          return;
        }
        if (card.classList.contains('is-open')) return;
        // Compact: any tap on the row that is not a filter expands it.
        ev.preventDefault();
        ev.stopPropagation();
        toggleFold(card, true);
      } catch (e) {}
    }, true);
  }
  bindFoldTaps();
  var _howOfficialData = null;

  // Direct topic pages reserve the final position of the combined bill list.
  // Until the record arrives, phones would otherwise paint a separate bill list
  // and then replace it with the ledger, moving everything below the letterhead.
  var _loadingTimer = null, _loadingPoll = null, _loadingKey = '';
  var _loadingStart = 0, _loadingSawBusy = false, _loadingDone = false, _billsReady = '';
  function stopTopicLoadingTimers() {
    if (_loadingTimer) clearTimeout(_loadingTimer);
    if (_loadingPoll) clearInterval(_loadingPoll);
    _loadingTimer = null;
    _loadingPoll = null;
  }
  function resetTopicLoading() {
    stopTopicLoadingTimers();
    _loadingKey = '';
    _billsReady = '';
  }
  function syncTopicLoading(k) {
    var overlay = el(ID);
    if (!overlay || !overlay.setAttribute) return;
    var direct = false;
    try { direct = /^\/i\/[^/]+\/?$/.test(location.pathname); } catch (e) {}
    if (!direct) { resetTopicLoading(); overlay.removeAttribute('data-pdx-loading'); return; }
    if (_loadingKey !== k) {
      stopTopicLoadingTimers();
      _loadingKey = k;
      _loadingStart = Date.now();
      _loadingSawBusy = false;
      _loadingDone = false;
      _loadingTimer = setTimeout(function () {
        _loadingTimer = null;
        _loadingDone = true;
        stopTopicLoadingTimers();
        var o = el(ID);
        if (o) o.removeAttribute('data-pdx-loading');
      }, 15000);
      _loadingPoll = setInterval(function () {
        if (!_open || _key !== _loadingKey) { stopTopicLoadingTimers(); return; }
        try { syncTopicLoading(_key); } catch (e2) {}
      }, 500);
    }
    var pending = false;
    try {
      if (!_loadingDone) {
        var c = census(k);
        var led = el(ID_LEDGER), bills = el(ID_TOPIC_BILLS);
        var hasMeasures = !!(led && led.querySelector('section.d1-led-meas ul.d1-led-bills'));
        var busy = reading(c);
        if (busy) _loadingSawBusy = true;
        pending = busy;
        // The first paint can precede the start of the read itself.
        if (!pending && !_loadingSawBusy && !hasMeasures && (!c || (!c.people && !c.measures)) &&
            Date.now() - _loadingStart < 2000) pending = true;
        // The ledger can arrive before the separate bill list. Keep the combined
        // position until that list has arrived and the two have been merged.
        if (!pending && hasMeasures && bills && !bills.hidden && _billsReady !== k &&
            !bills.querySelector('.pdxif-topics')) pending = true;
      }
    } catch (e3) { pending = false; }
    if (pending) overlay.setAttribute('data-pdx-loading', '1');
    else {
      _loadingDone = true;
      stopTopicLoadingTimers();
      overlay.removeAttribute('data-pdx-loading');
    }
  }

  function paintTopicBills(key) {
    var host = el(ID_TOPIC_BILLS);
    if (!host) return;
    var k = String(key || '');
    if (host.hidden && host.getAttribute('data-pdx-unified') === k) {
      try { unifyBillLists(k); } catch (e0) { host.hidden = !k; }
    } else {
      try { host.hidden = !k; } catch (e) {}
    }
    if (!k) { try { host.innerHTML = ''; } catch (e2) {} return; }
    loadBillSearch(function (rows) {
      if (_key && k !== _key) return;
      loadHowOfficial(function (official) {
        if (_key && k !== _key) return;
        try { host.innerHTML = topicBillsHtml(k, rows, official); } catch (e) {
          _billsReady = k;
          try { syncTopicLoading(k); } catch (e6s) {}
          return;
        }
        _billsReady = k;
        try { host.hidden = false; } catch (e2) {}
        _howOfficialData = official || _howOfficialData;
        fillBillHow(host, k);
        try { unifyBillLists(k); } catch (e3) {}
        try { syncTopicLoading(k); } catch (e4s) {}
        // The plain lines and the official timeline can land after this paint;
        // run the merge again once they have, so added bills get their line.
        if (!official) loadHowOfficial(function (o2) {
          if (!o2 || (_key && k !== _key)) return;
          _howOfficialData = o2;
          setTimeout(function () { try { unifyBillLists(k); } catch (e4) {} }, 0);
        });
        [60, 400, 1500].forEach(function (ms) {
          setTimeout(function () { if (!_key || k === _key) { try { unifyBillLists(k); } catch (e5) {} } }, ms);
        });
        scrollTopicBills();
      });
    });
  }

  // ── The stage ─────────────────────────────────────────────────────────────
  // Built once, from real elements rather than one innerHTML, for two reasons:
  // the close control keeps its own listener across a chrome repaint (it is a
  // SIBLING of the identity block, not inside it), and the ledger host is a node
  // this module can hand exactly one string to.
  var _key = '';
  var _open = false;
  var _built = false;

  function build() {
    if (_built) return el(ID);
    var d;
    try { d = document; } catch (e) { return null; }
    if (!d || !fn(d.createElement) || !d.body) return null;

    var overlay = d.createElement('div');
    overlay.id = ID;
    overlay.className = 'pdxif';
    overlay.hidden = true;
    try {
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      overlay.setAttribute('aria-labelledby', ID_TITLE);
      overlay.setAttribute('aria-hidden', 'true');
    } catch (e) {}
    try { overlay.style.display = 'none'; } catch (e) {}

    var panel = d.createElement('div');
    panel.className = 'pdxif-panel';

    var top = d.createElement('div');
    top.className = 'pdxif-top';

    var idHost = d.createElement('div');
    idHost.id = ID_CHROME;
    idHost.className = 'pdxif-id';

    var x = d.createElement('button');
    x.className = 'pdxif-x';
    try {
      x.setAttribute('type', 'button');
      x.setAttribute('aria-label', 'Close the issue file');
      x.setAttribute('title', 'Close');
    } catch (e) {}
    try {
      x.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">' +
        '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M6 18L18 6M6 6l12 12"/></svg>';
    } catch (e) {}
    try { x.addEventListener('click', function () { close(); }); } catch (e) {}

    var body = d.createElement('div');
    body.className = 'pdxif-body';
    // Slim header once the reader scrolls. Two thresholds so it cannot flicker,
    // and no collapse on a page too short to stay scrolled after it shrinks.
    try {
      body.addEventListener('scroll', function () {
        var y = body.scrollTop || 0;
        var slim = top.classList.contains('is-slim');
        if (!slim && y > 48 && body.scrollHeight - body.clientHeight > top.offsetHeight + 96) top.classList.add('is-slim');
        else if (slim && y < 8) top.classList.remove('is-slim');
      }, { passive: true });
    } catch (e) {}

    // The letterhead, and the ledger under it. Two hosts rather than one, for the
    // same reason the chrome is its own host: the ledger host holds the builder's
    // string and NOTHING else, so byte equality with PDXDoor1.issueProfile(key)
    // stays assertable. Every word this module writes is outside that node.
    var head = d.createElement('div');
    head.id = ID_HEAD;
    head.className = 'pdxif-headhost';

    var led = d.createElement('div');
    led.id = ID_LEDGER;
    led.className = 'pdxif-led';

    var topics = d.createElement('div');
    topics.id = ID_TOPIC_BILLS;
    topics.className = 'pdxif-topics-host';

    // SUNLIGHT GOVERNANCE CROSS-LINK — its own host, a sibling AFTER the topic
    // bills host, so the ledger host still holds the builder's string and nothing
    // else. Painted only for the three keys the ledger speaks to.
    var sunlight = d.createElement('div');
    sunlight.id = ID_SUNLIGHT;
    sunlight.className = 'pdxif-sunlight-host';

    try { body.appendChild(head); body.appendChild(led); body.appendChild(topics); body.appendChild(sunlight); } catch (e) {}
    try { top.appendChild(idHost); top.appendChild(x); } catch (e) {}
    // THE BRAND MARK, TOP-LEFT — ON THE /i/ DOCUMENT ONLY. issue.html's shell
    // bar carries the PolitiDex mark, but this panel is fixed, full-bleed and
    // above it, so on an issue file page the mark was never visible. The panel's
    // own header gets the same mark, same image, same home link the person page
    // uses. Gated on the shell bar so the homepage overlay is untouched.
    try {
      if (d.querySelector && d.querySelector('.pdx-issue-bar')) {
        var brand = d.createElement('a');
        brand.className = 'pdxif-brand';
        brand.setAttribute('href', '/');
        brand.setAttribute('aria-label', 'PolitiDex home');
        brand.innerHTML = '<img src="/assets/pdx-mark-192.png" alt="PolitiDex" width="32" height="32" decoding="async" />';
        top.insertBefore(brand, idHost);
      }
    } catch (e) {}
    try { panel.appendChild(top); panel.appendChild(body); } catch (e) {}
    try { overlay.appendChild(panel); } catch (e) {}
    // WHERE IN THE DOCUMENT, AND WHY IT IS NOT THE END OF IT. This panel and the
    // person modal are both z-index 50, so the one that wins is the one that
    // comes later in <body>. Appending would make that this panel — and a person
    // opened from a row INSIDE this file would then open underneath the file it
    // was opened from. Inserting immediately before #modal-overlay gives the
    // reader the only order that reads: the homepage's fixed nav is covered, the
    // issue file covers it, and a person lands on top of both. Appended at the
    // end only when that overlay is not on the page at all.
    try {
      var host = el('modal-overlay');
      if (host && host.parentNode === d.body && fn(d.body.insertBefore)) {
        d.body.insertBefore(overlay, host);
      } else {
        d.body.appendChild(overlay);
      }
    } catch (e) {
      try { d.body.appendChild(overlay); } catch (e2) { return null; }
    }
    if (!el(ID)) return null;

    // The backdrop, and only the backdrop. A click that started inside the panel
    // must not close the file it is in.
    try {
      overlay.addEventListener('click', function (ev) {
        if (ev && ev.target === overlay) close();
      });
    } catch (e) {}

    _built = true;
    return overlay;
  }

  // ── Open ──────────────────────────────────────────────────────────────────
  // Answers false rather than opening an empty file: a bundle key has no single
  // ledger (its member keys are the records, and which one a reader meant is
  // theirs to say on the desk's sub-key shelf), and a document with no builder on
  // it has nothing to show. Both are the caller's cue to fall back to the desk,
  // which is what pdx-issue-profile.js does with the answer.
  function open(key) {
    var k = String(key == null ? '' : key).trim();
    if (!k) return false;
    var body = ledger(k);
    if (!body) return false;
    var overlay = build();
    if (!overlay) return false;
    var host = el(ID_LEDGER);
    if (!host) return false;

    var idHost = el(ID_CHROME);
    if (idHost) { try { idHost.innerHTML = chromeHtml(k); } catch (e) {} }
    // THE BODY IS THE BUILDER'S STRING AND NOTHING ELSE. Every piece of chrome
    // this module adds is outside this node.
    try { host.innerHTML = body; } catch (e) { return false; }
    // The letterhead reports on the body, so it is painted after it — same tick,
    // same warm record, same census the string above was built from.
    var headHost = el(ID_HEAD);
    if (headHost) { try { headHost.innerHTML = headHtml(k); } catch (e) {} }

    _key = k;
    _open = true;
    try { mountInitialTopicNav(k); } catch (e) {}
    try { syncTopicLoading(k); } catch (e) {}
    try { overlay.hidden = false; } catch (e) {}
    try { overlay.setAttribute('aria-hidden', 'false'); } catch (e) {}
    try {
      overlay.style.setProperty('display', 'flex', 'important');
    } catch (e) {
      try { overlay.style.display = 'flex'; } catch (e2) {}
    }
    // The page under the file does not scroll while the file is over it — the
    // same lock openModal takes for a person, plus a watch on the one thing that
    // gives it back while this file is still open (see watchModal).
    lock();
    watchModal();
    // A file opens at its top. A second file opened out of the first would
    // otherwise start halfway down the previous one's bands.
    try {
      var scroller = overlay.querySelector ? overlay.querySelector('.pdxif-body') : null;
      if (scroller && !wantsTopicBills()) scroller.scrollTop = 0;
    } catch (e) {}
    paintTopicBills(k);
    paintSunlight(k);
    // Issue Subtopic Tree strip: parent, siblings and subtopics, loaded on demand
    // so this document gains no extra <script> tag.
    try { loadSubtopicTree(k); } catch (e) {}
    hideTopicCrawl();
    return true;
  }

  // ── RAISING A FILE THAT IS ALREADY OPEN ───────────────────────────────────
  // A reader can ask for a file they are already looking at: the Eye's leaf row
  // tapped from /i/<key>, or tapped twice. Answering "already open" with nothing
  // is indistinguishable from a broken row, so the file is RAISED instead — the
  // display and aria state re-asserted (a surface that hid this overlay without
  // closing it is exactly the case that reads as a dead tap), and the keyboard
  // put inside the panel rather than left wherever the tap came from, which is
  // what makes the raise reach a reader who is not looking at the screen.
  //
  // Nothing is repainted and nothing scrolls back to the top: the ledger under
  // this chrome is where the reader left it, and losing their place would be a
  // worse answer than none. Answers false when there is no open file to raise,
  // so a caller can tell a raise from an open.
  function focus() {
    if (!_open) return false;
    var overlay = el(ID);
    if (!overlay) return false;
    try { overlay.hidden = false; } catch (e) {}
    try { overlay.setAttribute('aria-hidden', 'false'); } catch (e) {}
    try {
      overlay.style.setProperty('display', 'flex', 'important');
    } catch (e) {
      try { overlay.style.display = 'flex'; } catch (e2) {}
    }
    lock();
    // The panel itself, not the close button: focusing the one control in this
    // chrome would put Escape and Enter on "dismiss the thing you just asked
    // for". tabindex is set here rather than in build() because it exists for
    // this call and nothing else.
    try {
      var panel = overlay.querySelector ? overlay.querySelector('.pdxif-panel') : null;
      if (panel) {
        try { panel.setAttribute('tabindex', '-1'); } catch (e) {}
        if (fn(panel.focus)) panel.focus();
      }
    } catch (e) {}
    return true;
  }

  // ── THE LOCK, AND THE ONE THING THAT DROPS IT ─────────────────────────────
  // A ledger row opens a person, and the person file is the modal that has
  // always owned this page: it takes the same body lock on open and CLEARS it on
  // close, because until now nothing else could be underneath it. Opened from
  // inside an issue file, that close would hand the homepage its scroll back
  // while the file is still over it — so the reader's next wheel gesture moves a
  // page they cannot see and the file closes onto somewhere else entirely.
  //
  // The fix is watched rather than negotiated: closeModal is not edited, and this
  // module does not ask it to behave differently. The person overlay's own
  // display attribute is the signal, and the lock is simply re-taken when it goes
  // away. Nothing here reads, paints or closes the person file; it only notices
  // that the page beneath THIS file became scrollable and says no again.
  function lock() {
    try { document.body.style.overflow = 'hidden'; } catch (e) {}
  }

  var _watch = null;
  function watchModal() {
    if (_watch) return;
    var M = window.MutationObserver;
    if (!fn(M)) return;
    var over = el('modal-overlay');
    if (!over) return;
    try {
      _watch = new M(function () {
        if (!_open) return;
        try {
          if (document.body && document.body.style.overflow !== 'hidden') lock();
        } catch (e) {}
      });
      _watch.observe(over, { attributes: true, attributeFilter: ['style', 'class'] });
    } catch (e) { _watch = null; }
  }
  function unwatchModal() {
    if (!_watch) return;
    try { _watch.disconnect(); } catch (e) {}
    _watch = null;
  }

  // ── Repaint ───────────────────────────────────────────────────────────────
  // The ledger's roll-call read arrives in batches and fires 'pdx-issue-votes'
  // per batch; the desk re-syncs on it. So does this panel, through the same one
  // builder — otherwise a cold arrival would sit on the census the first batch
  // could see while the desk behind it counted the rest.
  function repaint() {
    if (!_open || !_key) return false;
    var body = ledger(_key);
    if (!body) return false;
    var host = el(ID_LEDGER);
    if (!host) return false;
    var overlay = el(ID);
    var scroller = overlay && overlay.querySelector ? overlay.querySelector('.pdxif-body') : null;
    var prevScroll = scroller ? (scroller.scrollTop || 0) : 0;
    var prevSec = host.querySelector ? host.querySelector('.d1-led-meas') : null;
    var prevLaw = prevSec ? (prevSec.getAttribute('data-d1-lawon') || '') : '';
    var prevStance = prevSec ? (prevSec.getAttribute('data-d1-stanceon') || '') : '';
    try { host.innerHTML = body; } catch (e) { return false; }
    var nextSec = host.querySelector ? host.querySelector('.d1-led-meas') : null;
    if (nextSec) {
      if (prevLaw) nextSec.setAttribute('data-d1-lawon', prevLaw);
      if (prevStance) nextSec.setAttribute('data-d1-stanceon', prevStance);
    }
    // AND THE LETTERHEAD, ON THE SAME BATCH. This is what lifts the busy gate:
    // the inventory is withheld while the ledger is still saying it is reading,
    // so the paint that removes that sentence is the paint that has to publish
    // the integers. Withholding them and never coming back would be the worse
    // half of an honest gate.
    var headHost = el(ID_HEAD);
    if (headHost) { try { headHost.innerHTML = headHtml(_key); } catch (e) {} }
    paintTopicBills(_key);
    paintSunlight(_key);
    try { syncTopicLoading(_key); } catch (e) {}
    if (scroller && prevScroll > 0) {
      try { scroller.scrollTop = prevScroll; } catch (eS) {}
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(function () {
          try { if (scroller) scroller.scrollTop = prevScroll; } catch (eS2) {}
        });
      }
    }
    return true;
  }

  // ── Close ─────────────────────────────────────────────────────────────────
  // opts.keepAddress: the bar has already moved (a back/forward pop off /i/), so
  // restoring it would fight the reader's own navigation. Every other close hands
  // the address back to the module that took it.
  function close(opts) {
    opts = opts || {};
    var overlay = el(ID);
    if (overlay) {
      try { overlay.hidden = true; } catch (e) {}
      try { overlay.setAttribute('aria-hidden', 'true'); } catch (e) {}
      try {
        overlay.style.setProperty('display', 'none', 'important');
      } catch (e) {
        try { overlay.style.display = 'none'; } catch (e2) {}
      }
    }
    // The ledger is dropped rather than left behind a hidden overlay: it is a
    // reading of a record that keeps arriving, and a stale one flashing up under
    // the next open is a worse first paint than an empty node.
    var host = el(ID_LEDGER);
    if (host) { try { host.innerHTML = ''; } catch (e) {} }
    var headHost = el(ID_HEAD);
    if (headHost) { try { headHost.innerHTML = ''; } catch (e) {} }
    var topicHost = el(ID_TOPIC_BILLS);
    if (topicHost) { try { topicHost.innerHTML = ''; } catch (e) {} }
    var sunlightHost = el(ID_SUNLIGHT);
    if (sunlightHost) { try { sunlightHost.innerHTML = ''; sunlightHost.hidden = true; } catch (e) {} }
    _key = '';
    _open = false;
    resetTopicLoading();
    unwatchModal();
    try { document.body.style.overflow = ''; } catch (e) {}
    if (!opts.keepAddress) {
      var A = addr();
      try { if (A && fn(A.restore)) A.restore(); } catch (e) {}
    }
    return true;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // THE THREE CONTROLS THIS MODULE OWNS
  // ══════════════════════════════════════════════════════════════════════════
  // All three are inline handlers in the markup above, all three answer FALSE so
  // the control they are on does nothing else, and none of them writes the
  // document's address — the file closes through close(), which hands /i/ back to
  // the module that took it.
  //
  // familyJump(core) · the crumb. A core is a FAMILY: its records are the keys filed
  // under it, and which one the reader meant is theirs to say on the shelf. So
  // this closes the file and lands the desk on the family through the desk's one
  // issue door, which is the same call the shelf's own chips make. It does not
  // navigate to /i/<core>, because there is no file at that address and
  // pdx-issue-profile.js refuses to pretend otherwise.
  //
  // deskJump(key) · the same body, on the desk, scoped to this key. The desk
  // behind this panel already holds the pick (the arrival committed it through
  // the same door), so this is a re-sync and a landing rather than a new reading.
  //
  // share(key) · the topic image picker (the same Short card / Full list sheet
  // the bill-list chip opens), with Copy link on that sheet. If the image maker
  // is not loaded, or it cannot build a card, the jump falls back to copying
  // this file's address. Copied where the platform allows it and printed in the
  // toast where it does not, so the answer is never "nothing happened".
  function familyJump(core) {
    var k = String(core == null ? '' : core).trim();
    if (!k) return false;
    // ON /i/<key> THERE IS NO DESK TO LAND ON (issue.html ships the builder, not
    // the mount), so closing the file and calling the desk went nowhere and the
    // crumb looked dead. The family's own address paints its keys as links.
    var D0 = desk(), mounted = true;
    try { if (D0 && fn(D0._deskNode)) mounted = !!D0._deskNode(); } catch (e) { mounted = true; }
    if (!mounted && window.PDXIssueBack) {
      try { location.assign('/i/' + encodeURIComponent(k)); return false; } catch (e) {}
    }
    close();
    try { if (fn(window.pdxDoor1Issue)) window.pdxDoor1Issue(k); } catch (e) {}
    var D = desk();
    try { if (D && fn(D.toDesk)) D.toDesk('issue'); } catch (e) {}
    return false;
  }
  function deskJump(key) {
    var k = String(key == null ? '' : key).trim();
    if (!k) return false;
    close();
    try { if (fn(window.pdxDoor1Issue)) window.pdxDoor1Issue(k); } catch (e) {}
    var D = desk();
    try { if (D && fn(D.toDesk)) D.toDesk('issue'); } catch (e) {}
    return false;
  }
  // ── DOWN TO THE CARDS, NOT A SECOND COPY OF THEM ──────────────────────────
  // The id comes off the census — the desk publishes the anchor its own measure
  // list wears — so this panel never has to know one class name inside the body
  // it mounts. It scrolls and it focuses; it does not open, close, filter or
  // re-render anything, and a missing anchor is a no-op rather than a jump to the
  // top of the page.
  // The letterhead jump on /i/<key>: same bills list the hash already names,
  // scrolled inside the file's own scroller (the window does not move).
  // The edge may have written a first-byte topic header into issue.html for
  // crawlers and readers with no script. Once this file is on screen, that
  // header is a summary sitting under a full-bleed panel, so it is hidden
  // (not removed) the same way the person file hides #pdx-crawl-person.
  function hideTopicCrawl() {
    try {
      var node = document.getElementById('pdx-crawl-topic');
      if (!node) return;
      node.hidden = true;
      try { node.style.display = 'none'; } catch (e2) {}
    } catch (e) {}
  }
  function seeTopicBills() {
    // Only the in-page hash, so the address module still owns the path.
    try {
      if ((location.hash || '') !== '#pdx-issue-bills') location.hash = 'pdx-issue-bills';
    } catch (e) {}
    scrollTopicBills();
    return false;
  }
  function seeMeasures(id) {
    var n = null;
    try { n = document.getElementById(String(id == null ? '' : id)); } catch (e) { n = null; }
    if (!n) return false;
    try { n.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {
      try { n.scrollIntoView(); } catch (e2) {}
    }
    return false;
  }
  function said(msg) {
    try { if (fn(window._showToast)) window._showToast(msg); } catch (e) {}
  }
  function copyLink(key) {
    var A = addr();
    var u = '';
    try { if (A && fn(A.url)) u = A.url(key) || ''; } catch (e) { u = ''; }
    if (!u) return false;
    try {
      var c = navigator && navigator.clipboard;
      if (c && fn(c.writeText)) {
        c.writeText(u).then(function () {
          said('Link copied — it opens this issue file ✓');
        }, function () { said(u); });
        return false;
      }
    } catch (e) {}
    said(u);
    return false;
  }
  function share(key) {
    var k = String(key == null ? '' : key).trim();
    if (!k) return false;
    var SL = window.PDXShareLinks;
    if (SL && fn(SL.openTopicCardPicker)) {
      try {
        Promise.resolve(SL.openTopicCardPicker(k, null, { offerLink: true })).catch(function () {
          copyLink(k);
        });
        return false;
      } catch (e) {}
    }
    return copyLink(k);
  }

  // ── The keyboard, and the batches ─────────────────────────────────────────
  try {
    document.addEventListener('keydown', function (ev) {
      if (!_open || !ev) return;
      var k = ev.key || '';
      if (k !== 'Escape' && k !== 'Esc') return;
      // A popover inside the file owns Escape first — issue-scope.js's own card
      // is opened from this chrome, and closing the whole file out from under it
      // would take two surfaces down with one key. The card is READ, not closed
      // here: issue-scope.js binds its own Escape when the ⓘ is first built,
      // which is after this listener, so it closes its card on the same keypress
      // this one declines to act on.
      try {
        var card = el('pdxis-card');
        if (card && card.hidden === false) return;
      } catch (e) {}
      close();
    }, false);
  } catch (e) {}

  try { window.addEventListener('pdx-issue-votes', function () { repaint(); }); } catch (e) {}
  try { window.addEventListener('hashchange', function () { if (_open) scrollTopicBills(); }); } catch (e) {}

  window.PDXIssueFile = {
    ID: ID,
    ID_CHROME: ID_CHROME,
    ID_LEDGER: ID_LEDGER,
    ID_TOPIC_BILLS: ID_TOPIC_BILLS,
    ID_TITLE: ID_TITLE,
    ID_HEAD: ID_HEAD,
    open: open,
    focus: focus,
    close: close,
    repaint: repaint,
    // The letterhead's three controls, reached from the inline handlers in the
    // markup this module paints. Named on the module rather than as three new
    // lowercase globals, because one name for one door is the rule /i/ is built
    // on and the module's own name is already on the window.
    familyJump: familyJump,
    deskJump: deskJump,
    seeTopicBills: seeTopicBills,
    seeMeasures: seeMeasures,
    share: share,
    isOpen: function () { return !!_open; },
    key: function () { return _key; },
    // The chrome's markup, published for the same reason issue-scope.js publishes
    // cardHtml: the copy in it is part of the deliverable, and a test that can
    // only reach it through a real overlay is a test that does not read the copy.
    _chrome: chromeHtml,
    // The letterhead's markup, published for exactly the same reason: the copy in
    // it — the scope sentence, the inventory line, the busy gate's words — is the
    // deliverable of this pass, and a test that can only reach it through a live
    // overlay is a test that does not read the copy.
    _head: headHtml,
    // The census this letterhead printed from, so a test can compare the integers
    // on the line against the desk's own published read without parsing prose.
    _census: census,
    _proc: procHtml,
    // The bar's treatment on its own, so a test can compare the token this file
    // would print against PDXIssueColors.styleFor(key) without parsing markup.
    _skin: function (key) {
      var C = colors();
      if (!C || !key) return { on: false, style: '', attr: '' };
      try { return C.skin(key, familyLookup()) || { on: false, style: '', attr: '' }; }
      catch (e) { return { on: false, style: '', attr: '' }; }
    },
    _relock: lock,
    _ledger: ledger,
    _topicBills: topicBillsHtml,
    _topicRows: billSearchRowsFor,
    _topicBillOnFile: topicBillOnFile,
    _topicBillsOnFile: topicBillsOnFile,
    mountFamilyDc: mountFamilyDc,
    topicShareData: topicShareData,
    _topicHasPole: topicHasPole,
    _node: function () { return el(ID); }
  };
})();
