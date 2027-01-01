/* ─────────────────────────────────────────────────────────────────────────────
   pdx-issue-profile.js — /i/<key> is the issue file
   ─────────────────────────────────────────────────────────────────────────────
   THE ADDRESS, AND ONLY THE ADDRESS.

   The person file has had a durable address since Phase 1: /p/<pid>, a 200
   rewrite of this same document, read out of location.pathname by person-file.js.
   The issue file had none. Door 1's issue mode has painted the child ledger for
   a while — crumb, themed chips, census, bands, measures, the honesty lines —
   and seek, OPEN and a chip tap all mount it inside the desk. What none of them
   produced was a citation. There was no /i/lands_preserve, so the Eye's own
   issue hit, the person file's topic tree and a share sheet could point at a
   person, a bill or a roll call, and never at THE ISSUE.

   So this file does exactly one job and paints nothing:

     · it reads a key out of /i/<key>,
     · resolves it through the register the rest of the app resolves through
       (PDXDoor1.issueKeyFor — exact key, stemmed key, label, core, keyword),
     · hands it to the door that already exists (window.pdxDoor1Issue) and
       mounts the result in the issue file's own panel (PDXIssueFile), and
     · publishes html(key) / mount(el, key), which delegate to the SAME builder
       the desk calls: PDXDoor1.issueProfile — door1-workspace.js's
       issueProfileHtml. One function, two doors. There is no second ledger here,
       no issue-shaped page skin, and no characterisation of any kind: this file
       contains no count, no order, no percentage and no party token.

   WHAT ARRIVES IS UNTRUSTED, AND A MISS IS SAID OUT LOUD
     The segment in the bar is whatever a citation, a bookmark or a hand-typed
     phrase says. It is resolved before anything opens, and a phrase the register
     does not carry gets the honest answer in two places at once: the desk's own
     "The register carries no key for …" sentence, through the seek control that
     already owns those words, and a notice at the bottom of the viewport for a
     reader who is nowhere near the desk. Never the front page in silence, and
     never the nearest cousin key — see the resolver's own note in
     door1-workspace.js for why an ambiguous phrase resolves to nothing.

   EXACT KEY IN, EXACT KEY OUT
     An alias arrival (/i/Protect%20Public%20Lands) re-stamps the bar with the
     key it resolved to (/i/lands_preserve) and points rel=canonical at that same
     address, for the reason share-target.ts gives at length: two addresses for
     one record is what a canonical exists to collapse. The canonical is built on
     location.origin rather than on a hostname written in here, because the repo
     has exactly one public origin and exactly one place that names it
     (scripts/test-canonical-and-origin.mjs enforces both halves).

   A BUNDLE IS NOT A KEY
     One of the fourteen cores resolves here too — 'guns' is a shipped key and a
     bundle at once. The desk is the honest destination for it: a bundle has no
     single record to read, so /i/guns opens the desk's inventory and its key
     shelf and the reader picks the key they came for. html('guns') answers ''
     for the same reason, rather than merging thirteen records into one.

   AN ARRIVAL OPENS A FILE, NOT THE HOMEPAGE
     This is the pass that gave /i/ a destination. Resolving the key was never
     the defect: the arrival went through window.pdxDoor1Issue, stopped there,
     and pdxDoor1Issue's job is to paint THE DESK — so a reader who followed a
     citation was landed on the homepage, hero first, Door 1's whole chrome next,
     and the ledger they were sent to somewhere below the fold. /p/<pid> hides
     that shell and opens a file. /i/<key> does the same job now:

       · the pick still goes through window.pdxDoor1Issue — same commitment,
         same roll-call warm, same census, so the two doors are still one paint;
       · the desk's mode is selected QUIETLY first, so the desk's own open()
         cannot scroll the homepage into view. Landing on the desk was the bug;
       · and the ledger is mounted in the issue file's panel — PDXIssueFile,
         the same family as the person-file modal, covering the homepage.

     Two cases still land on the desk, and both are honest: a BUNDLE key, which
     has no single ledger to open (the reader picks a member key on the sub-key
     shelf), and a document served without the panel module, which has no stage
     to open one on. The panel says which by answering false, and this file
     falls back rather than showing an empty file.

   THE BAR, BOTH WAYS
     What this module took, it gives back. stamp() records the surface the reader
     was on before the file opened and restore() puts it back — the front door for
     a cold arrival, exactly as person-file.js answers for /p/. The panel calls
     restore() on close and never writes location itself, so there is one owner of
     the address for one address.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXIssueProfile) return;

  var PREFIX = '/i/';
  // Anchored, single segment, optional trailing slash — /i/lands_preserve and
  // /i/lands_preserve/ are the same file, and /i/lands_preserve/votes is not an
  // issue address this app claims. The segment is deliberately NOT restricted to
  // key characters: an arrival may spell the label ("Protect%20Public%20Lands")
  // and the resolver's job is to say whether that names a key. What it may not
  // contain is a slash, which is what keeps this to one segment.
  var PATH_RE = /^\/i\/([^/]+)\/?$/;

  function fn(x) { return typeof x === 'function'; }
  function desk() { return window.PDXDoor1 || null; }
  function family() { return window.PDXIssueFamily || null; }

  // ── The address ───────────────────────────────────────────────────────────
  // PDXIssueFamily owns the string, because it already owns every other answer
  // about a child key (its parent, its label, its crumb) and one owner is the
  // whole point of that module. The literal below is a fallback for a document
  // served without it, and it is the same literal — asserted equal by
  // scripts/test-issue-file-address.mjs so the two cannot drift.
  function path(key) {
    var k = String(key == null ? '' : key).trim();
    if (!k) return '';
    var F = family();
    if (F && fn(F.profileUrl)) {
      try {
        var u = F.profileUrl(k);
        if (u) return u;
      } catch (e) {}
    }
    // Trimmed and nothing else, which is exactly what norm() does over there. A
    // fallback that also lower-cased would answer a different address from the
    // owner for the same input, and the whole point of a fallback is that a
    // reader cannot tell which one answered.
    return PREFIX + encodeURIComponent(k);
  }
  function origin() {
    try { return location.origin; } catch (e) { return ''; }
  }
  function url(key) {
    var p = path(key);
    return p ? (origin() + p) : '';
  }

  // ── The key an address names ──────────────────────────────────────────────
  function fromPath(p) {
    try {
      var m = String(p == null ? location.pathname : p).match(PATH_RE);
      if (!m) return '';
      try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; }
    } catch (e) { return ''; }
  }
  // ONE RESOLVER, AND IT IS THE DESK'S. The Eye asks the same question, the
  // typeahead asks the same question, and an address in the bar has to get the
  // same answer or a reader follows a citation to something else. Nothing is
  // re-implemented here: no stemming, no keyword table, no nearest-label guess.
  function resolve(raw) {
    var q = String(raw == null ? '' : raw).trim();
    if (!q) return '';
    var D = desk();
    if (!D || !fn(D.issueKeyFor)) return '';
    try { return D.issueKeyFor(q) || ''; } catch (e) { return ''; }
  }

  // ── The paint, borrowed whole ─────────────────────────────────────────────
  // door1-workspace.js's issueProfileHtml. Not a copy of it, not a reduced
  // version of it: the export. A caller that gets '' has been told that this key
  // has no single ledger at this address (a bundle), or that the desk module is
  // not on the page — never that the record is empty, which is a claim only the
  // ledger itself is allowed to make.
  function html(key) {
    var D = desk();
    if (!D || !fn(D.issueProfile)) return '';
    try { return D.issueProfile(key) || ''; } catch (e) { return ''; }
  }
  function mount(el, key) {
    if (!el) return false;
    var body = html(key);
    if (!body) return false;
    try { el.innerHTML = body; } catch (e) { return false; }
    return true;
  }

  // ── The bar, and the one canonical ────────────────────────────────────────
  // WHAT THE READER WAS ON BEFORE THE FILE OPENED. Captured once per open rather
  // than per stamp, so an alias arrival that re-stamps itself with the exact key
  // still returns to the surface it was opened from. Same shape, same reasoning
  // and the same cold-arrival answer as person-file.js's own: re-capturing the
  // /i/ path we are about to rewrite would make close a no-op that leaves a
  // closed issue's address in the bar, so a cold arrival returns to the front
  // door.
  var _return = null;
  // The tab's way home. index.html is where this string is spelled and
  // person-file.js is the only other place; read live where that is safe, so the
  // two cannot drift, and pinned to the literal when this document arrived on an
  // issue address — reading the live title THERE would risk capturing a title
  // written for the file as if it were the front page's, which is the defect
  // person-file.js documents at length for /p/.
// BEGIN shared search titles (netlify/lib/search-meta.ts)
function pdxSeoTitles() {
  function clean(v) { return String(v == null ? "" : v).replace(/\s+/g, " ").trim(); }
  function first(list) {
    for (var i = 0; i < list.length; i++) if (list[i] && list[i].length <= 65) return list[i];
    return "";
  }
  function words(s, max) {
    s = clean(s);
    if (s.length <= max) return s;
    var cut = s.slice(0, max + 1);
    var at = cut.lastIndexOf(" ");
    if (at > 0) cut = cut.slice(0, at);
    else cut = s.slice(0, max);
    for (;;) {
      var next = cut.replace(/[\s,;:.\-–—(&]+$/, "").replace(/\s+(?:a|an|and|or|the|of|to|for|in|on|with|by|from|as|at)$/i, "");
      var open = next.lastIndexOf("(");
      if (open > next.lastIndexOf(")")) next = next.slice(0, open);
      if ((next.match(/[“"]/g) || []).length === 1) next = next.replace(/[“"][^”"]*$/, "");
      if (next === cut) break;
      cut = next;
    }
    return cut.trim();
  }
  function profileKind(office, judicial) {
    if (judicial) return "judicial";
    var o = clean(office).toLowerCase();
    if (!o) return "legislative";
    if (/\b(judges?|magistrate|judicial|justice|supreme court|court of appeals|district court)\b/.test(o) && !/department of justice/.test(o)) return "judicial";
    if (/\b(senator|representative|assembly member|assemblyman|assemblywoman|delegate|legislator|congressman|congresswoman|speaker|council|councilman|councilwoman|councilmember|alderman)\b/.test(o)) return "legislative";
    if (/\bboard\b/.test(o)) return "legislative";
    if (/\b(governor|president|mayor|sheriff|attorney general|secretary|treasurer|auditor|comptroller|controller|superintendent|county executive|city manager|director|administrator|ambassador|envoy|prosecutor|district attorney|county attorney|clerk|assessor|recorder|chief of staff|advisor|adviser|counselor|czar)\b/.test(o)) {
      if (/\b(vice[ -]president|lieutenant governor|lt\.? governor)\b/.test(o)) return "executive";
      if (/\b(senate|house) (president)\b|president of the senate|president pro tem/.test(o)) return "legislative";
      return "executive";
    }
    return "legislative";
  }
  function profile(name, alias, place, office, judicial) {
    name = clean(name);
    alias = clean(alias);
    var who = alias && name.toLowerCase().indexOf(alias.toLowerCase()) < 0 ? name + " (" + alias + ")" : name;
    var list = [];
    var kind = profileKind(office, judicial);
    if (kind !== "legislative") {
      var label = name + (place ? " (" + place + ")" : "");
      var fullLabel = who + (place ? " (" + place + ")" : "");
      var other = kind === "judicial"
        ? [fullLabel + ": Rulings, Record & Positions | PolitiDex", label + ": Rulings, Record & Positions | PolitiDex",
           label + ": Rulings & Positions | PolitiDex", label + ": Judicial Record | PolitiDex",
           label + ": Rulings & Record", label + " | PolitiDex", label]
        : [fullLabel + ": Record & Positions | PolitiDex", label + ": Record & Positions | PolitiDex",
           label + ": Public Record | PolitiDex", label + ": Record & Positions", label + " | PolitiDex", label];
      for (var j = 0; j < other.length; j++) if (other[j].length <= 60) return other[j];
      return words(name, 47) + " | PolitiDex";
    }
    var fullSuffix = " Voting Record & Positions: Words vs. Votes | PolitiDex";
    // The full requested title is already 63 characters for Mike Lee. Keep it
    // for names of ordinary length and shorten only longer names.
    if (place && (who + " (" + place + ")" + fullSuffix).length <= 70) return who + " (" + place + ")" + fullSuffix;
    if (!place && (who + fullSuffix).length <= 70) return who + fullSuffix;
    if (place) {
        return first([
          who + " (" + place + ") Voting Record & Positions | PolitiDex",
          name + " (" + place + "): Votes & Positions | PolitiDex",
          name + " (" + place + ") Voting Record | PolitiDex",
          name + " (" + place + ") Votes | PolitiDex",
          name + " (" + place + "): Votes & Positions"
        ]) || name + " (" + place + "): Votes";
      }
      list.push(
        who + " Voting Record & Positions: Words vs. Votes | PolitiDex",
        ...(who !== name ? [who + " Voting Record & Positions | PolitiDex", who + ": Votes & Positions | PolitiDex"] : []),
        name + " Voting Record & Positions: Words vs. Votes | PolitiDex",
        who + " Voting Record & Positions | PolitiDex",
        name + " Voting Record & Positions | PolitiDex",
        who + ": Votes & Positions | PolitiDex",
        name + ": Votes & Positions | PolitiDex",
        name + " Voting Record | PolitiDex"
      );
    return first(list) || words(name, 43) + " Record | PolitiDex";
  }
  function topic(label, spotlight, place) {
    label = clean(String(label || "").replace(/^[^\p{L}\p{N}]+/u, "")).replace(/(?:…|\.\.\.)$/, "");
    var list = spotlight
      ? [label + ": Issue Guide & Positions | PolitiDex", label + ": Issue Guide | PolitiDex", label + " Guide | PolitiDex", label + " | PolitiDex"]
      : [label + ": Where Politicians Stand vs. How They Vote | PolitiDex", label + ": Where Politicians Stand vs. How They Vote", label + ": Positions vs. Votes | PolitiDex", label + ": Words vs. Votes | PolitiDex", label + ": Positions vs. Votes", label + " | PolitiDex"];
    if (place) {
      var p = clean(place);
      if (p && !/^(national|u\.s\.|united states)$/i.test(p) && p.length <= 24 && label.toLowerCase().indexOf(p.toLowerCase()) < 0) {
        list = [label + " in " + p + (spotlight ? ": Issue Guide | PolitiDex" : ": Positions vs. Votes | PolitiDex"), label + " (" + p + ") | PolitiDex", label + " (" + p + ")"];
      }
    }
    var found = first(list);
    if (found) return found;
    var parts = label.split(/\s+:\s+|:\s+/);
    if (parts.length > 1 && parts[0].length >= 12) {
      var head = parts[0] + (spotlight ? ": Issue Guide | PolitiDex" : ": Positions vs. Votes | PolitiDex");
      if (head.length <= 65) return head;
    }
    return words(label, spotlight ? 40 : 37) + (spotlight ? ": Issue Guide | PolitiDex" : ": Positions vs. Votes | PolitiDex");
  }
  return { clean: clean, first: first, words: words, profile: profile, profileKind: profileKind, topic: topic };
}
var seoTitles = pdxSeoTitles();
function servedSeo(kind, id) {
  try {
    var m = document.querySelector('meta[name="pdx-seo"]');
    if (m && m.getAttribute('content') === kind && m.getAttribute('data-id') === String(id)) return m;
  } catch (e) {}
  return null;
}
// END shared search titles
  var HOME_TITLE = 'PolitiDex | See If Politicians Vote the Way They Talk';
  var _homeTitle = (function () {
    try {
      if (!fromPath(location.pathname) && document.title) return String(document.title);
    } catch (e) {}
    return HOME_TITLE;
  })();

  function stamp(key) {
    var p = path(key);
    if (!p) return false;
    try {
      if (_return === null) {
        _return = fromPath(location.pathname)
          ? '/'
          : location.pathname + (location.search || '');
      }
    } catch (e) {}
    try {
      if (location.pathname !== p) {
        history.replaceState(null, '', p + (location.search || '') + (location.hash || ''));
      }
    } catch (e) {}
    // index.html ships ONE canonical href for the whole single-page app, so an
    // /i/ arrival that left it alone would be telling anything reading the live
    // DOM that this ledger is really the homepage. Same fix the Spotlight makes
    // for its own address, made here for this one.
    try {
      var link = document.querySelector('link[rel="canonical"]');
      if (link) link.setAttribute('href', url(key));
    } catch (e) {}
    return true;
  }
  // The tab, in the words the register already uses for this key. A label, a
  // lane and the brand — no count, no verdict, no direction word.
  function title(key) {
    var D = desk();
    var served = servedSeo('topic', String(key || '').toLowerCase());
    if (served) return served.getAttribute('data-title');
    var label = key;
    try { if (D && fn(D.issueLabelFor)) label = D.issueLabelFor(key) || key; } catch (e) {}
    return seoTitles.topic(label, false, '');
  }

  // ── The honest miss ───────────────────────────────────────────────────────
  // Two surfaces, one sentence each, and neither of them invents a key. The
  // desk's seek control already owns the wording for a phrase the register does
  // not carry, so it is asked to say it rather than paraphrased here; the notice
  // exists because the desk is a long way down the page and a reader who
  // followed a citation is owed the answer where they landed.
  // ── A FAMILY IS NOT A FILE ────────────────────────────────────────────────
  // WHAT WAS WRONG. /i/climate_energy resolved — `climate_energy` is one of the
  // thirteen and the desk's resolver knows it — and then the arrival behaved as
  // though a file had been found: the address was stamped as a citation, the tab
  // was retitled "… — the formal record", rel=canonical was repointed at it, and
  // the panel refused to open because there was nothing to put in it. The reader
  // got the homepage under a file's address and no sentence saying why.
  //
  // A CORE HAS NO FILE AT THIS ADDRESS, AND THAT IS STRUCTURAL, not a gap in the
  // data: issueProfileHtml() scopes a census to ONE key, a core is the set its
  // member keys are filed under, and which of them a reader meant is theirs to
  // say. Eleven of the thirteen are not published ISSUE_MAP keys at all;
  // `healthcare` and `election_integrity` are, and still have no file, because
  // what earns a key a census is having a parent to be scoped inside.
  //
  // SO THE ARRIVAL ANSWERS THE QUESTION IT CAN. The family shelf — Door 1's
  // "Open an issue" with this core selected and its child chips painted, which is
  // exactly what the Eye's family row opens — and the count said out loud, in the
  // desk's own words and the notice's, because the desk is a long way down a
  // single-page document. Nothing is stamped: the address is left exactly as the
  // reader typed it, the tab keeps the front page's title and the canonical keeps
  // pointing at the front page, because none of the three may claim there is a
  // file here. Same shape as missed(), for the same reason.
  //
  // BOTH QUESTIONS GO TO THE FAMILY TABLE and nowhere else. PDXIssueFamily owns
  // "is this one of the thirteen" and "which keys are filed under it", the desk's
  // own child shelf reads the same two answers, and this module is not allowed a
  // second opinion — a core list of its own here is how two surfaces end up
  // disagreeing about what a family contains. A document served without the table
  // answers false and the arrival behaves exactly as it did before this pass:
  // the panel refuses an empty body and the reader lands on the desk.
  function isFamily(key) {
    var F = family();
    try { if (F && fn(F.isCore)) return !!F.isCore(key); } catch (e) {}
    return false;
  }
  function familyKids(key) {
    var F = family();
    try { if (F && fn(F.childrenOf)) return (F.childrenOf(key) || []).length; } catch (e) {}
    return 0;
  }
  // ── THE SHELF ON A DOCUMENT WITH NO DESK ──────────────────────────────────
  // WHAT WAS WRONG. /i/* is served by issue.html, which ships the desk's BUILDER
  // but not its mount (see the comment above door1-workspace.js in that file). So
  // familyLanding()'s toDesk('issue') found nothing to scroll to, no chips were
  // ever painted, and the notice below it promised chips "below" a page that ended
  // right after the edge's topic header. On a phone that was a dead end: a
  // header, a "See all bills" jump to an anchor that does not exist on a family,
  // and nothing else to tap.
  //
  // THE FIX IS THE SHELF ITSELF, in the page: the family's child keys, from the
  // same table the desk's own shelf reads (PDXIssueFamily.childrenOf, labels from
  // the desk's issueLabelFor), each a plain link to that key's own address. Links,
  // not handlers — a chip must still work if nothing else on the page does. It
  // paints only when there is no desk to take the reader to; where the desk is
  // mounted (index.html) its own shelf is the answer and nothing here runs.
  function deskMounted() {
    var D = desk();
    try { if (D && fn(D._deskNode)) return !!D._deskNode(); } catch (e) {}
    return false;
  }
  function loadFamilyTree(key) {
    function run() {
      var T = window.PDXIssueSubtopicTree;
      if (T && fn(T.mountFamily)) { try { T.mountFamily(key); } catch (e) {} }
    }
    try { (window.__pdxIstPending = window.__pdxIstPending || []).push(['family', key]); } catch (e) {}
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
    var first = window.PDX_ISSUE_SUBTOPIC_DATA ? Promise.resolve(true) : load('/issue-subtopic-tree-data.js');
    first.then(function () {
      return window.PDXIssueSubtopicTree ? true : load('/issue-subtopic-tree.js');
    }).then(function () {
      setTimeout(function () { try { window.__pdxIstPending = []; } catch (e) {} run(); }, 0);
    });
  }

  function paintFamilyShelf(key, label) {
    var F = family(), D = desk();
    var kids = [];
    try { kids = (F && fn(F.childrenOf)) ? (F.childrenOf(key) || []) : []; } catch (e) { kids = []; }
    if (!kids.length || !document.body) return false;
    var old = document.getElementById('pdx-family-keys');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    function esc(v) {
      return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    var crawl = document.getElementById('pdx-crawl-topic');
    // A core that is also a published key (healthcare, election_integrity) lists
    // itself among its children. A chip back to this very address would be a
    // loop, so it is left off the shelf.
    kids = kids.filter(function (k) { return k !== key; });
    if (!kids.length) return false;
    var chips = kids.map(function (k) {
      var l = k;
      try { if (D && fn(D.issueLabelFor)) l = D.issueLabelFor(k) || k; } catch (e) {}
      var href = '/i/' + encodeURIComponent(k);
      try { if (F && fn(F.profileUrl)) href = F.profileUrl(k) || href; } catch (e) {}
      return '<a class="pdx-family-chip" href="' + esc(href) + '" style="display:inline-flex;align-items:center;' +
        'min-height:44px;padding:.5rem .9rem;border:1px solid rgba(255,255,255,.18);border-radius:999px;' +
        'color:#eef4ff;text-decoration:none;font-weight:600;font-size:.95rem;line-height:1.2;">' + esc(l) + '</a>';
    }).join('');
    var sec = document.createElement('section');
    sec.id = 'pdx-family-keys';
    sec.setAttribute('data-pdx-family', key);
    sec.setAttribute('aria-label', label + ' topics');
    // Bottom room so the last row can scroll clear of the fixed notice.
    sec.style.cssText = 'padding:' + (crawl ? '18px' : '12px') + ' 20px 360px;color:#eef4ff;' +
      "font-family:'Barlow',system-ui,-apple-system,'Segoe UI',sans-serif;";
    sec.innerHTML =
      '<h2 style="margin:0 0 6px;font-size:1.15rem;">Pick a topic in ' + esc(label) + '</h2>' +
      '<p style="margin:0 0 14px;color:#9fb4d4;font-size:.95rem;line-height:1.5;">' +
      esc(label) + ' is a family of ' + kids.length + ' key' + (kids.length === 1 ? '' : 's') + ', not a single file — its ' +
      'records are the keys filed under it. Tap the one you meant to open its bills and the record on it.</p>' +
      '<div data-pdx-family-chips style="display:flex;flex-wrap:wrap;gap:.6rem;">' + chips + '</div>';
    if (crawl && crawl.parentNode) crawl.parentNode.insertBefore(sec, crawl.nextSibling);
    else document.body.appendChild(sec);
    if (key === 'climate_energy') {
      try {
        if (window.PDXIssueFile && fn(window.PDXIssueFile.mountFamilyDc)) window.PDXIssueFile.mountFamilyDc(sec, key);
        else if (!window.PDXIssueFile) {
          var dcScript = document.createElement('script');
          dcScript.src = '/issue-file.js';
          dcScript.onload = function () {
            try { if (sec.parentNode && window.PDXIssueFile && fn(window.PDXIssueFile.mountFamilyDc)) window.PDXIssueFile.mountFamilyDc(sec, key); } catch (e) {}
          };
          (document.head || document.documentElement).appendChild(dcScript);
        }
      } catch (e) {}
    }
    // Issue Subtopic Tree under the shelf: this family opened, the other cores folded.
    try { loadFamilyTree(key); } catch (e) {}
    // The edge's "See all bills on this topic" points at #pdx-issue-bills, which a
    // family has no file to hold. Point it at the shelf instead, and say so. A
    // scroll, not a hash change: a hash change fires popstate, which re-adopts.
    try {
      var jump = crawl && crawl.querySelector('.pdx-crawl-jump');
      if (jump) {
        jump.textContent = 'See the topics in this family';
        jump.setAttribute('href', '#pdx-family-keys');
        jump.addEventListener('click', function (ev) {
          try { ev.preventDefault(); sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
        });
      }
    } catch (e) {}
    return true;
  }
  function familyLanding(key, opened) {
    var D = desk();
    var label = key;
    try { if (D && fn(D.issueLabelFor)) label = D.issueLabelFor(key) || key; } catch (e) {}
    var n = familyKids(key);
    // Already painted for this key (a popstate re-adopts): do not raise the
    // notice a second time at a reader who dismissed it.
    var had = document.getElementById('pdx-family-keys');
    if (had && had.getAttribute('data-pdx-family') === key) return !!opened;
    var shelf = false;
    try { if (!deskMounted()) shelf = paintFamilyShelf(key, label); } catch (e) { shelf = false; }
    // The shelf, through the desk's own landing — the same destination a chip tap
    // and the Eye's family row reach. Never PDXIssueView: a ranking of people is
    // not what an address naming an issue family asked for.
    try { if (D && fn(D.toDesk)) D.toDesk('issue'); } catch (e) {}
    // With the shelf in the page the same sentence is printed above its chips, so
    // the fixed card (which would sit on top of them) is not raised.
    if (!shelf) try {
      var L = window.PDXShareLinks;
      if (L && fn(L.notice)) {
        L.notice('pdx-issue-family', 'Issue family',
          label + ' is a family of ' + n + ' key' + (n === 1 ? '' : 's') + ', not a single ' +
          'file — its records are the keys filed under it. The issue desk is open on it ' +
          'below, with those keys as chips: pick the one you meant and the record on it is ' +
          'read out. Nothing was approximated.');
      }
    } catch (e) {}
    return !!opened;
  }

  function missed(raw) {
    var D = desk();
    try { if (D && fn(D._seek)) D._seek(raw); } catch (e) {}
    try { if (D && fn(D.open)) D.open('issue'); } catch (e) {}
    try {
      var L = window.PDXShareLinks;
      if (L && fn(L.notice)) {
        L.notice('pdx-issue-unresolved', 'Issue file',
          'We couldn’t open the issue that link named. Rather than quietly show you ' +
          'the front page, here’s the plain answer: “' + raw + '” is not a key the ' +
          'register carries. Nothing was approximated.');
      }
    } catch (e) {}
    return false;
  }

  // ── Giving the bar back ───────────────────────────────────────────────────
  // The panel's close calls this, and it is here rather than there for the same
  // reason person-file.js owns /p/'s restore: this module is what changed the
  // address, and /i/<key> is a PATH — "drop the query string" would leave the
  // closed issue's address in the bar. The tab goes home with it, and the
  // canonical stops claiming the front page is this ledger.
  //
  // Nothing captured means a cold deep link straight onto /i/<key>, and the
  // honest destination for that is the front door — not an issue we just closed.
  //
  // ── AND ON THE ISSUE SHELL, CLOSE HAS TO LEAVE ────────────────────────────
  // WHAT WAS WRONG. /i/* is served by issue.html now, and on that document the
  // issue file is not an overlay over anything: it IS the page. So handing the
  // address back with a replaceState left the reader looking at an empty shell
  // whose URL said "/" — a blank page at the homepage's address, one tap from
  // paying 2.3 MB to get anywhere. Live smoke found exactly that: "the X goes to
  // /, then the reader pays the fat homepage, then /p/lee feels slow again."
  //
  // THE HONEST DESTINATION IS THE ONE THE ADDRESS NAMES. issue.html's bar block
  // reads the ?pid= the door carried and publishes window.PDXIssueBack: the
  // person file when the query names one, the front page when it does not, and
  // history.back() in preference to either when the referrer says this document
  // was opened from that same person's file (their scroll position comes back
  // and no history entry is spent).
  //
  // ITS ABSENCE IS THE SIGNAL, and that is what keeps this scoped. index.html
  // publishes no PDXIssueBack, so the homepage's overlay still closes onto the
  // page underneath through the replaceState below, unchanged. The gap sheet on
  // a person file does not come through here at all. Nothing in this pass turns
  // an in-page overlay into a navigation — the only close that navigates is the
  // one on the document where there is nowhere to close TO.
  function restore() {
    try { document.title = _homeTitle; } catch (e) {}
    try {
      var link = document.querySelector('link[rel="canonical"]');
      if (link) link.setAttribute('href', origin() + '/');
    } catch (e) {}
    var B = null;
    try { B = window.PDXIssueBack || null; } catch (e) { B = null; }
    if (B && fn(B.leave)) {
      _return = null;
      try { if (B.leave()) return true; } catch (e) {}
    }
    try {
      var back = _return;
      _return = null;
      history.replaceState(null, '', (back == null ? '/' : back) + (location.hash || ''));
    } catch (e) {}
    return true;
  }

  // ── The arrival ───────────────────────────────────────────────────────────
  // Returns the key it opened, or '' — including when the address names no key,
  // which is reported rather than swallowed. The open itself goes through
  // window.pdxDoor1Issue, which is the SAME entry point a chip tap and the seek
  // control use: same pick recorded, same roll-call warm, same ledger. That is
  // what makes "the numbers at /i/<key>" and "the numbers on the desk" the same
  // numbers by construction rather than by agreement.
  function adopt() {
    var raw = fromPath();
    if (!raw) return '';
    var key = resolve(raw);
    if (!key) { missed(raw); return ''; }
    var opened = false;
    try {
      // THE MODE, QUIETLY, FIRST. pdxDoor1Issue routes through the desk's own
      // open() when the mode has to change, and that open() scrolls the desk
      // into view — which is precisely how an /i/ arrival used to end up looking
      // at the homepage. Selecting the mode with {quiet:true} beforehand means
      // the pick below finds the mode already set and only re-syncs, so the
      // commitment, the warm and the census are identical and the page does not
      // move under the reader.
      var D = desk();
      if (D && fn(D.open)) D.open('issue', { quiet: true });
      opened = !!(fn(window.pdxDoor1Issue) && window.pdxDoor1Issue(key));
    } catch (e) { opened = false; }
    // ONE OF THE FOURTEEN IS A FAMILY, AND STOPS HERE. Before the stamp, before
    // the title and before the panel: nothing about this address may claim a file
    // exists at it. See A FAMILY IS NOT A FILE above.
    if (isFamily(key)) { familyLanding(key, opened); return key; }
    stamp(key);
    try { document.title = title(key); } catch (e) {}
    // THE FILE. The same string the desk just painted, mounted on a stage that
    // covers the homepage — see AN ARRIVAL OPENS A FILE. The panel answers false
    // for a bundle key and for a document served without it, and both of those
    // land on the desk instead, which is the honest destination for each.
    var filed = false;
    try {
      var P = window.PDXIssueFile;
      filed = !!(P && fn(P.open) && P.open(key));
    } catch (e) { filed = false; }
    if (!filed) {
      try { if (opened && desk() && fn(desk().toDesk)) desk().toDesk('issue'); } catch (e) {}
    }
    return key;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ONE OPENER FOR THE FILE, WHEREVER THE TAP HAPPENED  ·  PDXIssueProfile.open
  // ══════════════════════════════════════════════════════════════════════════
  // WHAT WAS WRONG. adopt() is the whole sequence a file needs — resolve the key,
  // commit the pick so the desk behind it agrees, stamp the address, title the
  // tab, mount the panel — and it was reachable ONLY from the path. So every
  // surface that wanted to send a reader to an issue file had to assemble that
  // sequence itself or send them to something else, and both happened: the Eye's
  // leaf row called the DESK's issue door (which scopes the desk to the key and
  // paints no file, so a reader who tapped "Climate Action & Clean Energy" got no
  // file and, with the desk already in issue mode, no visible answer at all), and
  // the desk scoped to a leaf offered no way into the file at all.
  //
  // So the sequence gets a name and one owner. This is the file's door, the
  // counterpart of the desk's window.pdxDoor1Issue: a key in, the file open at
  // its own address, and true/false out. What it may not do is invent a
  // destination — a key the register does not carry, and a key that names a
  // FAMILY, both answer false and leave the caller to say something honest.
  //
  // THE TAP IS NEVER SWALLOWED. Two cases used to end in nothing happening: the
  // file already open on this key, and the document already sitting on /i/<key>.
  // Both are now a RAISE — PDXIssueFile.focus(), which is that module's own — and
  // not a silent true, because a reader who tapped a row is owed a change on
  // screen either way.
  function openKey(key) {
    var raw = String(key == null ? '' : key).trim();
    if (!raw) return false;
    var k = resolve(raw);
    if (!k) return false;
    // A FAMILY IS THE DESK'S DOOR, NOT THIS ONE. issueProfileHtml answers '' for a
    // core, so the panel would refuse the body and the reader would be left on
    // whatever was underneath. The family shelf is where a core belongs and
    // familyLanding()/the Eye's family row are what take it there.
    if (isFamily(k)) return false;
    var P = window.PDXIssueFile;
    try {
      if (P && fn(P.isOpen) && P.isOpen() && fn(P.key) && P.key() === k) {
        if (fn(P.focus)) P.focus();
        return true;
      }
    } catch (e) {}
    // The pick, exactly as adopt() commits it: the mode quietly first (so the
    // desk's own open() does not scroll the page out from under the file that is
    // about to cover it), then the desk's one issue door, which records the pick
    // and warms the roll-call read the census is built from.
    var D = desk();
    try { if (D && fn(D.open)) D.open('issue', { quiet: true }); } catch (e) {}
    try { if (fn(window.pdxDoor1Issue)) window.pdxDoor1Issue(k); } catch (e) {}
    var filed = false;
    try { filed = !!(P && fn(P.open) && P.open(k)); } catch (e) { filed = false; }
    if (filed) {
      stamp(k);
      try { document.title = title(k); } catch (e) {}
      return true;
    }
    // NO STAGE ON THIS DOCUMENT, so FALSE — and deliberately not a navigation.
    // The panel answers false when issue-file.js is not on the page or the one
    // builder has not landed yet, and the honest destination then is the address
    // itself, /i/<key>, served fresh. But this module does not write the
    // document's address: it OWNS /i/ and hands the string out (path(), url()),
    // and every caller of this door already holds that string on the control the
    // reader tapped — the Eye's leaf row is an <a href>, the desk's lede control
    // is an <a href>. False here means "you still own the tap", and a real
    // anchor answers it by simply doing what an anchor does.
    return false;
  }

  // ── THE WAIT ──────────────────────────────────────────────────────────────
  // ISSUE_MAP and CORE_NATIONAL_ISSUES come from alignment-tool.js, a deferred
  // script, and PDXDoor1 from another one. A macrotask scheduled here cannot run
  // until every remaining deferred script has executed, which is the reason
  // person-file.js kicks the same way — so by the time this runs the register is
  // normally in hand. Normally is not always: alignment-tool.js is also allowed
  // to REPLACE that array later, which is why pdx-issue-family.js and
  // issue-colors.js both read it live. So a first attempt that finds no resolver
  // and no key retries on a short, bounded schedule, and only then says the
  // register carries nothing by that name. Saying it earlier would be a claim
  // about a module that had not loaded yet.
  var CEILING = 4000, STEP = 120, STEP_MAX = 600, STEP_GROW = 1.5;
  var _settled = false;

  function ready() {
    var D = desk();
    if (!D || !fn(D.issueKeyFor)) return false;
    try { return (D.trackedKeys() || []).length > 0; } catch (e) { return false; }
  }
  function attempt(raw, waited, tries) {
    if (_settled) return;
    // The reader moved on, or something else opened a file. Either way the
    // arrival is no longer the thing deciding what is on screen.
    if (fromPath() !== raw) { _settled = true; return; }
    if (ready() || waited >= CEILING) {
      _settled = true;
      try { adopt(); } catch (e) {}
      return;
    }
    var gap = Math.min(STEP_MAX, Math.round(STEP * Math.pow(STEP_GROW, tries || 0)));
    try { setTimeout(function () { attempt(raw, waited + gap, (tries || 0) + 1); }, gap); }
    catch (e) { _settled = true; }
  }
  function bootAdopt() {
    var raw = fromPath();
    if (!raw) return '';
    _settled = false;
    attempt(raw, 0, 0);
    return raw;
  }

  window.PDXIssueProfile = {
    PREFIX: PREFIX,
    PATH_RE: PATH_RE,
    path: path,
    url: url,
    fromPath: fromPath,
    resolve: resolve,
    // The one builder, borrowed from the desk. Named html()/mount() because that
    // is what they are — a string and a place to put it — and because a name
    // like render() would suggest this file decides something about the content.
    html: html,
    mount: mount,
    stamp: stamp,
    restore: restore,
    title: title,
    adopt: adopt,
    // The file's door, for a caller that already holds a key — the counterpart of
    // the desk's window.pdxDoor1Issue, and reached the same way from an inline
    // handler in painted markup: window.PDXIssueProfile.open('<key>'). No second
    // lowercase global was published for it, because the module's own name is
    // already on the window and one name for one door is the whole point.
    open: openKey,
    bootAdopt: bootAdopt,
    _ready: ready
  };

  if (fromPath()) {
    var _kicked = false;
    var kick = function () { if (_kicked) return; _kicked = true; bootAdopt(); };
    try { setTimeout(kick, 0); } catch (e) {}
    try { window.addEventListener('load', kick); } catch (e) {}
  }

  // Back/forward across issue files. Popping to /i/<other> reads that other key
  // through the one door; popping OFF an issue path now means something, because
  // there is a file open over the page to dismiss — the same answer person-file.js
  // gives when a pop leaves /p/. The address is left exactly where the reader's
  // own navigation put it (keepAddress), because restoring it here would fight
  // the button they just pressed.
  try {
    window.addEventListener('popstate', function () {
      try {
        if (fromPath()) { _settled = true; adopt(); return; }
        var P = window.PDXIssueFile;
        if (P && fn(P.isOpen) && P.isOpen()) P.close({ keepAddress: true });
      } catch (e) {}
    });
  } catch (e) {}
})();
