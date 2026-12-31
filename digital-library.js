/* ═══════════════════════════════════════════════════════════════════════════
   PolitiDex — Digital Library  ·  window.PDXDigitalLibrary
   ────────────────────────────────────────────────────────────────────────────
   The central, searchable archive. PolitiDex spreads its record across many
   surfaces — the Evidence Locker, Issue Spotlights, stances, voting records,
   the People's Mandate, major bills and the community boards. The Digital
   Library is the one front door over all of it: search across everything from
   a single box, or browse a well-organized set of collections without endless
   scrolling.

   NO NEW DATA. Everything is read from globals the app already ships:
     • window.PDXSpotlight.list()            issue spotlights
     • window._pdxMandateItems               People's Mandate reforms
     • window.PDXReceipts.collect()/search() say-vs-do receipts (record vs. word)
     • window.PDXHR1                          the H.R.1 / omnibus showcase
     • window.CMP_DATA / window.PROFILES      politicians (→ stances + votes)
     • window.PDXIssueView.searchIssues()     issue rankings
     • window._pdxOpenEvidenceLocker()        deep-links a query into the Locker
     • window._issueLabel / _pdxCategoryOf    labels

   The unified BROWSE grid aggregates the bounded, client-side collections
   (spotlights + mandates + bills + top receipts) into one filterable list —
   filter by type or issue, search by keyword, paginated so it never runs long.
   The unbounded/lazy sources (all evidence, every stance, every vote, community
   posts) are reached through the collection tiles and the cross-source search,
   which jump straight into their own rich browse surfaces.

   Mounts into #digital-library (see index.html). Exposes:
     PDXDigitalLibrary.render()            (re)build everything
     PDXDigitalLibrary.focus(opts)         scroll in; opts {mode, q, type, issue}
                                           mode: 'library' (the archive, and the
                                           default when none is named) or
                                           'legislation' (the bill catalog)
     PDXDigitalLibrary.search(q)           preset the search box
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXDigitalLibrary) return; // idempotent

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // Attribute-safe escape. Mirrors the helper every other module ships in its own
  // IIFE; its absence here (billCardHtml called it) threw a ReferenceError that
  // silently broke the entire Legislation grid — cards never rendered and every
  // topic/facet click failed, leaving the stale Explore cards on screen.
  function escAttr(s) { return esc(s).replace(/`/g, '&#96;'); }
  function G(name) { try { return window[name]; } catch (e) { return null; } }
  function issueLabel(k) {
    try { if (typeof window._issueLabel === 'function') { var l = window._issueLabel(k); if (l) return l; } } catch (e) {}
    return String(k || '').replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  // ── ONE SOURCE FOR "WHAT COLOUR IS THIS TOPIC" ─────────────────────────────
  // Every chip on this surface names something from the issue vocabulary: a
  // rollup topic ("Economy & Taxes") on the filter row and the card's category
  // chip, a leaf ISSUE_MAP key ("housing", "gun_safety") on the per-bill topic
  // chips. Both kinds resolve through issue-colors.js, which is also what the bill
  // letterhead, the issue page and the person surfaces ask — so a topic is one
  // colour on all of them instead of one colour per page. The rollup → core issue
  // mapping is DECLARED there (PDXIssueColors.ROLLUP_PARENT), not here, precisely
  // so it cannot drift into a second table.
  //   IT EMITS BOTH SETS OF PROPERTIES. `--cat` is the plumbing this file's CSS
  // already threads through card spines, left edges and chip borders, and it stays.
  // `--pdx-ic*` ride alongside it so a chip can paint its fill and its text at the
  // same strength as a letterhead chip (soft fill, full-strength border, ink text)
  // without this file ever naming a hex.
  //   IT FAILS OPEN. No issue-colors.js on the page (lite boot, a stripped test
  // sandbox) and a rollup falls back to the house hex in ISSUE_CAT below, which is
  // what shipped before the colour system existed. A colourless chip is still a
  // working filter.
  function tintStyle(key) {
    var IC = G('PDXIssueColors');
    if (!IC || typeof IC.styleFor !== 'function' || typeof IC.getIssueColor !== 'function') {
      var f = ISSUE_CAT[key] && ISSUE_CAT[key].color;
      return f ? '--cat:' + f + ';' : '';
    }
    return '--cat:' + IC.getIssueColor(key).color + ';' + IC.styleFor(key);
  }
  // The style ATTRIBUTE, or '' — for the call sites that emit one conditionally.
  function tintAttr(key) {
    var st = tintStyle(key);
    return st ? ' style="' + escAttr(st) + '"' : '';
  }

  var PAGE = 18;                       // grid items per page
  var LEG_PAGE = 20;                   // Legislation mode: lazy-load in smaller batches
  var RECEIPT_CAP = 60;                // top receipts folded into the archive
  // On the /library document the bills come first: Legislation is the room a
  // reader lands in. ?mode=library (or any archive filter in the address, or the
  // Explore tab) still opens the archive. Elsewhere (a page that embeds the
  // library without being /library) the archive stays the default.
  var _state = { q: '', type: 'all', issue: '', shown: PAGE,
    mode: (function () { try { return window.__PDX_LIBRARY_DOC ? 'legislation' : 'library'; } catch (e) { return 'library'; } })() };
  var _index = null;                   // built archive items
  var _openMap = {};                   // id → open() handler
  var _built = false;

  // Type metadata — icon + label + the accent used on badges/chips.
  var TYPES = {
    spotlight: { icon: '📌', label: 'Spotlight', plural: 'Spotlights' },
    receipt:   { icon: '🧾', label: 'Say vs. Do', plural: 'Say vs. Do' },
    mandate:   { icon: '✊', label: 'Mandate', plural: 'Mandates' },
    bill:      { icon: '🏛️', label: 'Bill', plural: 'Bills' },
    contract:  { icon: '💰', label: 'Contract', plural: 'Contracts' }
  };

  // ── Build the unified archive index from the client-side collections ────────
  function buildIndex() {
    var items = [];
    _openMap = {};

    // Issue Spotlights
    try {
      var api = G('PDXSpotlight');
      if (api && typeof api.list === 'function') {
        api.list().forEach(function (sp, i) {
          if (!sp || !sp.slug) return;
          var keys = [];
          if (sp.primaryIssueKey) keys.push(sp.primaryIssueKey);
          (sp.communityIssueKeys || []).forEach(function (k) { if (keys.indexOf(k) < 0) keys.push(k); });
          var blurb = sp.blurb || sp.metaDescription || sp.summary || '';
          var isBill = /\bhr-?1\b|omnibus|big beautiful bill|\bbill\b|\bact\b/i.test((sp.slug || '') + ' ' + (sp.title || ''));
          var id = 'sp:' + sp.slug;
          items.push({
            id: id, type: isBill ? 'bill' : 'spotlight', title: sp.title || sp.slug,
            sub: sp.place || '', blurb: blurb, issueKeys: keys,
            hay: ((sp.title || '') + ' ' + (sp.place || '') + ' ' + (sp.searchKeywords || '') + ' ' + blurb).toLowerCase()
          });
          _openMap[id] = (function (slug) { return function () { api.open(slug); }; })(sp.slug);
        });
      }
    } catch (e) {}

    // People's Mandate reforms
    try {
      var mand = G('_pdxMandateItems');
      var focus = G('_pdxMandateFocus');
      if (Array.isArray(mand)) {
        mand.forEach(function (m) {
          if (!m || !m.agendaId) return;
          var keys = (m.issueKeys && m.issueKeys.length) ? m.issueKeys.slice() : (m.issueKey ? [m.issueKey] : []);
          var id = 'md:' + m.agendaId;
          items.push({
            id: id, type: 'mandate', title: m.name || m.title || m.agendaId,
            sub: 'People’s Mandate reform', blurb: '', issueKeys: keys, icon: m.icon,
            hay: ((m.name || '') + ' ' + (m.title || '') + ' ' + keys.map(issueLabel).join(' ')).toLowerCase()
          });
          _openMap[id] = (function (k) {
            // The fallback is /mandate rather than #agenda: the People's Mandate
            // lane is its own document now, so the fragment no longer reaches a
            // reform card. focus() is still tried first — when the lane IS on
            // this document it lands on the exact reform, which a path cannot.
            return function () { if (typeof focus === 'function') focus(k); else location.assign('/mandate'); };
          })(m.issueKey || keys[0] || '');
        });
      }
    } catch (e) {}

    // Major bill — the H.R.1 / omnibus showcase (flagship). Spotlights already
    // contribute any other bill-shaped guides above (type coerced to 'bill').
    try {
      var hr1 = G('PDXHR1');
      if (hr1 && typeof hr1.open === 'function') {
        var id = 'bill:hr1';
        if (!_openMap[id]) {
          items.push({
            id: id, type: 'bill', title: 'H.R. 1 — The One Big Beautiful Bill Act',
            sub: 'Flagship omnibus showcase', blurb: 'Track how every member voted on the sprawling 2025 reconciliation package — and what it means issue by issue.',
            issueKeys: ['national_debt', 'lower_taxes', 'healthcare'],
            hay: 'hr1 h.r.1 one big beautiful bill act omnibus reconciliation taxes spending showcase'
          });
          _openMap[id] = function () { hr1.open(); };
        }
      }
    } catch (e) {}

    // Say-vs-Do receipts — the record-vs-word artifacts. Bounded to the top set
    // (collect() returns them ranked) so the archive stays balanced.
    try {
      var rc = G('PDXReceipts');
      if (rc && typeof rc.collect === 'function') {
        rc.collect().slice(0, RECEIPT_CAP).forEach(function (r, i) {
          if (!r || !r.headline) return;
          var id = 'rc:' + (r.pid || '') + '|' + (r.issueKey || '') + '|' + i;
          items.push({
            id: id, type: 'receipt', title: r.headline,
            sub: r.name || '', blurb: (r.said && r.said.text) ? ('Said: “' + r.said.text + '”') : '',
            issueKeys: r.issueKey ? [r.issueKey] : [], verdict: r.verdict,
            hay: ((r.headline || '') + ' ' + (r.name || '') + ' ' + issueLabel(r.issueKey)).toLowerCase()
          });
          _openMap[id] = (function (pid, ik) {
            return function () { if (typeof rc.open === 'function') rc.open(pid, ik); };
          })(r.pid, r.issueKey);
        });
      }
    } catch (e) {}

    // Government contracts — the Federal Spending Tracker records (window.PDXContracts).
    // Curated, sourced federal awards, folded into the archive so a search for a
    // company, agency or program surfaces the money alongside the spotlights and
    // votes. Each card opens the tracker focused on that recipient.
    try {
      var gc = G('PDXContracts');
      if (gc && typeof gc.list === 'function') {
        gc.list().forEach(function (c) {
          if (!c || !c.id) return;
          var id = 'gc:' + c.id;
          items.push({
            id: id, type: 'contract', title: c.recipient,
            sub: (c.agencyShort || c.agency || '') + (c.stateLabel ? ' · ' + c.stateLabel : ''),
            blurb: c.description || '', issueKeys: (c.issueKeys || []).slice(),
            hay: ((c.recipient || '') + ' ' + (c.agency || '') + ' ' + (c.stateLabel || '') + ' ' +
              (c.description || '') + ' ' + (c.issueKeys || []).map(issueLabel).join(' ') + ' government contract federal spending').toLowerCase()
          });
          _openMap[id] = (function (rec) { return function () { gc.open({ recipient: rec }); }; })(c.recipient);
        });
      }
    } catch (e) {}

    return items;
  }

  // ── Collection tiles — the front doors to every source, bounded or not ──────
  function collections() {
    var out = [];
    function push(icon, label, desc, count, color, go) { out.push({ icon: icon, label: label, desc: desc, count: count, color: color, go: go }); }

    var spN = 0; try { spN = (G('PDXSpotlight').list() || []).length; } catch (e) {}
    var mdN = 0; try { mdN = (G('_pdxMandateItems') || []).length; } catch (e) {}
    var rcN = 0; try { rcN = (G('PDXReceipts').collect() || []).length; } catch (e) {}
    var stN = 0; try { stN = Object.keys(G('ISSUE_STANCE_DATA') || {}).length; } catch (e) {}
    var gcN = 0; try { gcN = (G('PDXContracts').list() || []).length; } catch (e) {}

    // Each collection carries its own accent color so the front-door grid scans by
    // color, not just icon — matching the category-colored energy of the bill cards.
    push('📂', 'Evidence Locker', 'Every sourced receipt — video, records & posts.', null, '#9ec8ff',
      function () { if (typeof window._pdxOpenEvidenceLocker === 'function') window._pdxOpenEvidenceLocker({}); else location.hash = '#evidence-locker'; });
    push('📌', 'Issue Spotlights', 'Neutral, sourced deep-dives on the big fights.', spN, '#f5c842',
      function () { if (window.PDXSpotlightHub && window.PDXSpotlightHub.focus) window.PDXSpotlightHub.focus(); else location.hash = '#all-spotlights'; });
    push('🎯', 'Stances & Positions', 'Where every politician stands, issue by issue.', stN, '#f472b6',
      function () { if (window.PDXStanceLibrary && window.PDXStanceLibrary.open) window.PDXStanceLibrary.open(); else location.hash = '#stance-library'; });
    push('🗳️', 'Voting Records', 'What they actually did — ranked by consistency.', null, '#a78bfa',
      function () { if (window.PDXIssueView && window.PDXIssueView.open) location.hash = '#issue-front-door'; else location.hash = '#issue-front-door'; });
    // The one money entry in this shelf takes the money lane's gold, so 💰 and
    // gold together mean "dollars" here the same way they do on a profile. It was
    // #4ade80 — the site's YES green, which belongs to a vote. Note that the
    // `economy` ISSUE category further down keeps its own colour: issue chips are
    // a different vocabulary and the money pair is not for sale to them.
    push('💰', 'Federal Spending Tracker', 'Government contracts by agency, company & state.', gcN, '#c9992f',
      function () { if (window.PDXContracts && window.PDXContracts.open) window.PDXContracts.open(); else location.hash = '#digital-library'; });
    push('🧾', 'Say vs. Do', 'Receipts where the record met the rhetoric.', rcN, '#f6d873',
      function () { location.hash = '#say-vs-do'; });
    push('✊', 'Mandates & Reforms', 'The citizen-backed reform agenda.', mdN, '#c084fc',
      function () { location.assign('/mandate'); });
    push('🏛️', 'Major Bills', 'Every bill & omnibus package, vote by vote.', null, '#5eead4',
      function () { if (typeof window._pdxDlibSetMode === 'function') { window._pdxDlibSetMode('legislation'); var h = document.getElementById('digital-library'); if (h && h.scrollIntoView) h.scrollIntoView({ behavior: 'smooth', block: 'start' }); } else if (window.PDXHR1 && window.PDXHR1.open) { window.PDXHR1.open(); } else { location.hash = '#hr1-showcase'; } });
    push('❤️', 'Community', 'Leads, evidence and debate from the community.', null, '#fca5a5',
      function () { location.hash = '#community-exchange'; });
    return out;
  }

  function renderCollections() {
    var wrap = document.getElementById('dlib-collections');
    if (!wrap) return;
    var cols = collections();
    wrap.innerHTML = cols.map(function (c, i) {
      var badge = (c.count != null && c.count > 0) ? '<span class="dlib-col-n">' + c.count + '</span>' : '';
      return '<button type="button" class="dlib-col" data-col="' + i + '" style="--cat:' + (c.color || '#9ec8ff') + '" aria-label="' + esc(c.label) + '">' +
        '<span class="dlib-col-ico" aria-hidden="true">' + c.icon + '</span>' +
        '<span class="dlib-col-body">' +
          '<span class="dlib-col-top"><span class="dlib-col-label">' + esc(c.label) + '</span>' + badge + '</span>' +
          '<span class="dlib-col-desc">' + esc(c.desc) + '</span>' +
        '</span>' +
        '<span class="dlib-col-go" aria-hidden="true">→</span>' +
      '</button>';
    }).join('');
    wrap.querySelectorAll('[data-col]').forEach(function (b) {
      b.addEventListener('click', function () {
        var c = cols[+b.getAttribute('data-col')];
        if (c && typeof c.go === 'function') c.go();
      });
    });
  }

  // ── Type filter chips ───────────────────────────────────────────────────────
  function renderTypeChips() {
    var wrap = document.getElementById('dlib-type-chips');
    if (!wrap || !_index) return;
    var counts = {}; _index.forEach(function (it) { counts[it.type] = (counts[it.type] || 0) + 1; });
    var chips = [{ key: 'all', label: 'Everything', n: _index.length }];
    ['spotlight', 'receipt', 'mandate', 'bill', 'contract'].forEach(function (t) {
      if (counts[t]) chips.push({ key: t, label: TYPES[t].icon + ' ' + TYPES[t].plural, n: counts[t] });
    });
    wrap.innerHTML = chips.map(function (c) {
      return '<button type="button" class="dlib-chip' + (_state.type === c.key ? ' is-active' : '') +
        '" data-type="' + c.key + '">' + esc(c.label) + ' <span class="dlib-chip-n">' + c.n + '</span></button>';
    }).join('');
    wrap.querySelectorAll('[data-type]').forEach(function (b) {
      b.addEventListener('click', function () {
        _state.type = b.getAttribute('data-type') || 'all'; _state.shown = PAGE;
        syncChips(); applyBrowse();
      });
    });
  }
  function syncChips() {
    var wrap = document.getElementById('dlib-type-chips');
    if (wrap) wrap.querySelectorAll('[data-type]').forEach(function (b) {
      b.classList.toggle('is-active', (b.getAttribute('data-type') || 'all') === _state.type);
    });
  }

  // ── Issue filter <select> ─────────────────────────────────────────────────────
  function renderIssueFilter() {
    var sel = document.getElementById('dlib-issue-filter');
    if (!sel || !_index) return;
    var counts = {};
    _index.forEach(function (it) { (it.issueKeys || []).forEach(function (k) { if (k) counts[k] = (counts[k] || 0) + 1; }); });
    var keys = Object.keys(counts).sort(function (a, b) { return issueLabel(a).localeCompare(issueLabel(b)); });
    sel.innerHTML = '<option value="">All issues</option>' + keys.map(function (k) {
      return '<option value="' + esc(k) + '">' + esc(issueLabel(k)) + ' (' + counts[k] + ')</option>';
    }).join('');
    if (!sel._dlibWired) {
      sel._dlibWired = true;
      sel.addEventListener('change', function () { _state.issue = sel.value || ''; _state.shown = PAGE; applyBrowse(); });
    }
  }

  // ── The archive card ──────────────────────────────────────────────────────────
  // Topic category for an archive item, derived from its issue keys via the SAME
  // ISSUE_CAT palette the Legislation bill cards use — so a topic reads identically
  // across the whole Digital Library (economy=green, health=pink, energy=cyan, …).
  function archiveCategory(it) {
    var keys = (it.issueKeys || []).filter(Boolean);
    var c = null;
    for (var i = 0; i < keys.length && !c; i++) c = issueCatOf(keys[i]);
    return c ? { key: c, label: ISSUE_CAT[c].label, icon: ISSUE_CAT[c].icon } : null;
  }

  function cardHtml(it) {
    var tm = TYPES[it.type] || { icon: '📄', label: it.type };
    var badge = '<span class="dlib-badge dlib-b-' + it.type + '">' + tm.icon + ' ' + esc(tm.label) + '</span>';
    var cat = archiveCategory(it);
    var catChip = cat ? '<span class="dlib-cat-chip"' + tintAttr(cat.key) + '>' + cat.icon + ' ' + esc(cat.label) + '</span>' : '';
    var tags = (it.issueKeys || []).slice(0, 2).map(function (k) {
      return '<span class="dlib-tag">' + esc(issueLabel(k)) + '</span>';
    }).join('');
    // A per-type call to action, mirroring the Spotlight Hub / collection tiles so the
    // archive card reads as an obvious, themed doorway rather than a flat block.
    var CTA = { spotlight: 'View Spotlight', receipt: 'See the receipt', mandate: 'Open reform', bill: 'Open bill', contract: 'See contract' };
    var cta = (CTA[it.type] || 'Open') + ' →';
    var catStyle = cat ? tintAttr(cat.key) : '';
    return '<button type="button" class="dlib-card' + (cat ? ' dlib-cat' : '') + '" data-id="' + esc(it.id) + '"' + catStyle + ' aria-label="Open: ' + esc(it.title) + '">' +
      '<span class="dlib-card-top">' + badge + (it.sub ? '<span class="dlib-card-sub">' + esc(it.sub) + '</span>' : '') + '</span>' +
      catChip +
      '<span class="dlib-card-title">' + esc(it.title) + '</span>' +
      (it.blurb ? '<span class="dlib-card-blurb">' + esc(it.blurb) + '</span>' : '') +
      '<span class="dlib-card-foot">' +
        (tags ? '<span class="dlib-card-tags">' + tags + '</span>' : '<span></span>') +
        '<span class="dlib-card-cta">' + cta + '</span>' +
      '</span>' +
    '</button>';
  }

  function matches(it) {
    if (_state.type !== 'all' && it.type !== _state.type) return false;
    if (_state.issue && (it.issueKeys || []).indexOf(_state.issue) < 0) return false;
    if (_state.q) {
      var terms = _state.q.toLowerCase().split(/\s+/).filter(Boolean);
      for (var i = 0; i < terms.length; i++) if (it.hay.indexOf(terms[i]) < 0) return false;
    }
    return true;
  }

  function applyBrowse() {
    var grid = document.getElementById('dlib-grid');
    var count = document.getElementById('dlib-count');
    var empty = document.getElementById('dlib-empty');
    var more = document.getElementById('dlib-more');
    if (!grid || !_index) return;
    var list = _index.filter(matches);
    var slice = list.slice(0, _state.shown);
    grid.innerHTML = slice.map(cardHtml).join('');
    grid.querySelectorAll('[data-id]').forEach(function (b) {
      b.addEventListener('click', function () { var fn = _openMap[b.getAttribute('data-id')]; if (fn) fn(); });
    });
    if (count) count.textContent = list.length
      ? ('Showing ' + slice.length + ' of ' + list.length + ' archive items')
      : '';
    if (empty) empty.hidden = list.length !== 0;
    if (more) more.hidden = list.length <= _state.shown;
    tagCardTypes();
  }

  // ── Cross-source "jump to" search (politicians, issues, evidence) ────────────
  function runJump(q) {
    var wrap = document.getElementById('dlib-jump');
    if (!wrap) return;
    q = String(q || '').trim();
    if (q.length < 2) { wrap.hidden = true; wrap.innerHTML = ''; return; }
    var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    var groups = [];

    // Politicians → their profile carries stances + voting record.
    try {
      var data = G('CMP_DATA') || G('PROFILES') || {};
      var pols = [];
      Object.keys(data).forEach(function (id) {
        if (pols.length >= 6) return;
        var d = data[id]; if (!d || !d.name) return;
        var hay = (d.name + ' ' + (d.office || '') + ' ' + (d.state || '') + ' ' + (d.district || '')).toLowerCase();
        if (terms.every(function (t) { return hay.indexOf(t) !== -1; })) pols.push({ id: id, d: d });
      });
      if (pols.length) groups.push({ head: '🏛 Politicians', items: pols.map(function (p) {
        var sub = [p.d.office, p.d.state].filter(Boolean).join(' · ');
        return { label: p.d.name, sub: sub, go: function () { if (typeof window.showProfile === 'function') window.showProfile(p.id); } };
      }) });
    } catch (e) {}

    // Issues → the ranked issue view.
    try {
      var iv = G('PDXIssueView');
      if (iv && typeof iv.searchIssues === 'function') {
        var iss = iv.searchIssues(q, 4) || [];
        if (iss.length) groups.push({ head: '🧭 Issues', items: iss.map(function (o) {
          var key = o.key || o.issueKey || o;
          var label = o.label || issueLabel(key);
          return { label: label, sub: 'See who’s consistent', go: function () { iv.open(key); } };
        }) });
      }
    } catch (e) {}

    // Evidence Locker → run the exact query in the Locker's own search.
    groups.push({ head: '📂 Evidence Locker', items: [{
      label: 'Search the Locker for “' + q + '”', sub: 'Every matching receipt',
      go: function () { if (typeof window._pdxOpenEvidenceLocker === 'function') window._pdxOpenEvidenceLocker({ search: q }); else location.hash = '#evidence-locker'; }
    }] });

    var html = groups.map(function (g, gi) {
      return '<div class="dlib-jump-group"><div class="dlib-jump-head">' + esc(g.head) + '</div>' +
        g.items.map(function (it, ii) {
          return '<button type="button" class="dlib-jump-item" data-g="' + gi + '" data-i="' + ii + '">' +
            '<span class="dlib-jump-lb">' + esc(it.label) + '</span>' +
            (it.sub ? '<span class="dlib-jump-sub">' + esc(it.sub) + '</span>' : '') + '</button>';
        }).join('') + '</div>';
    }).join('');
    wrap.innerHTML = '<div class="dlib-jump-inner">' + html + '</div>';
    wrap.hidden = false;
    wrap.querySelectorAll('[data-g]').forEach(function (b) {
      b.addEventListener('click', function () {
        var g = groups[+b.getAttribute('data-g')]; if (!g) return;
        var it = g.items[+b.getAttribute('data-i')]; if (it && typeof it.go === 'function') it.go();
      });
    });
  }

  function onSearch(q) {
    _state.q = String(q || '').trim();
    _state.shown = (_state.mode === 'legislation') ? LEG_PAGE : PAGE;
    _billPage = 1;
    var clear = document.getElementById('dlib-search-clear');
    if (clear) clear.hidden = !_state.q;
    if (_state.mode === 'legislation') {
      var jump = document.getElementById('dlib-jump');
      if (jump) { jump.hidden = true; jump.innerHTML = ''; }
      applyBills();
      return;
    }
    runJump(_state.q);
    applyBrowse();
  }

  function injectCss() {
    if (document.getElementById('dlib-css')) return;
    var css =
      '#digital-library{scroll-margin-top:80px;}' +
      '.dlib-shell{max-width:75rem;margin:0 auto;padding:0 1rem;}' +
      '.dlib-head{text-align:center;margin-bottom:1.4rem;}' +
      '.dlib-eyebrow{display:inline-flex;align-items:center;gap:.45rem;font:700 .7rem/1 "Barlow Condensed",sans-serif;' +
        'letter-spacing:.18em;text-transform:uppercase;color:#7fb4ff;background:rgba(96,165,250,.1);' +
        'border:1px solid rgba(96,165,250,.28);border-radius:999px;padding:.35rem .85rem;margin-bottom:.75rem;}' +
      '.dlib-title{font:800 clamp(1.9rem,5vw,3rem)/1 "Bebas Neue","Barlow Condensed",sans-serif;letter-spacing:.03em;color:#fff;margin:0 0 .4rem;}' +
      '.dlib-sub{font:500 .95rem/1.55 "Barlow",sans-serif;color:#9fb4d4;max-width:42rem;margin:0 auto;}' +
      '.dlib-searchbar{display:flex;align-items:center;gap:.55rem;max-width:40rem;margin:1.3rem auto .4rem;' +
        'background:rgba(10,15,30,.7);border:1px solid rgba(159,180,212,.28);border-radius:.9rem;padding:.7rem 1rem;}' +
      '.dlib-searchbar:focus-within{border-color:rgba(96,165,250,.55);box-shadow:0 0 0 3px rgba(96,165,250,.12);}' +
      '.dlib-search-ico{color:#6d84a8;flex-shrink:0;font-size:1rem;}' +
      '.dlib-searchbar input{flex:1;background:transparent;border:0;outline:0;color:#e6eefc;font:500 1rem/1.2 "Barlow",sans-serif;min-width:0;}' +
      '.dlib-searchbar input::placeholder{color:#6d84a8;}' +
      '.dlib-search-clear{flex-shrink:0;background:none;border:0;color:#8aa0c4;font-size:1.2rem;cursor:pointer;line-height:1;padding:0 .2rem;}' +
      '.dlib-search-clear:hover{color:#fff;}' +
      '.dlib-jump{max-width:40rem;margin:0 auto 1rem;}' +
      '.dlib-jump-inner{background:rgba(13,21,38,.92);border:1px solid rgba(159,180,212,.2);border-radius:.9rem;padding:.6rem;box-shadow:0 14px 40px rgba(0,0,0,.4);}' +
      '.dlib-jump-group{padding:.25rem;}' +
      '.dlib-jump-head{font:700 .62rem/1 "Barlow Condensed",sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#7d97bd;padding:.35rem .5rem;}' +
      '.dlib-jump-item{display:flex;flex-direction:column;gap:.1rem;width:100%;text-align:left;cursor:pointer;' +
        'background:none;border:0;border-radius:.55rem;padding:.5rem .6rem;transition:background .12s;}' +
      '.dlib-jump-item:hover{background:rgba(96,165,250,.14);}' +
      '.dlib-jump-lb{font:600 .88rem/1.2 "Barlow",sans-serif;color:#eaf1fd;}' +
      '.dlib-jump-sub{font:500 .7rem/1.2 "Barlow Condensed",sans-serif;letter-spacing:.03em;color:#8aa0c4;}' +
      '.dlib-section-head{display:flex;align-items:baseline;gap:.6rem;margin:2rem 0 .9rem;}' +
      '.dlib-section-head h3{font:700 1.15rem/1 "Barlow Condensed",sans-serif;letter-spacing:.02em;color:#fff;margin:0;text-transform:uppercase;}' +
      '.dlib-section-head span{font:500 .82rem/1.3 "Barlow",sans-serif;color:#8aa0c4;}' +
      '.dlib-collections{display:grid;gap:.75rem;grid-template-columns:repeat(auto-fill,minmax(15.5rem,1fr));}' +
      '.dlib-col{display:flex;align-items:center;gap:.75rem;text-align:left;width:100%;cursor:pointer;' +
        'background:linear-gradient(150deg,rgba(19,29,52,.9),rgba(13,21,38,.92));border:1px solid rgba(159,180,212,.16);' +
        'border-left:3px solid var(--cat,rgba(159,180,212,.4));' +
        'border-radius:.85rem;padding:.85rem .9rem;transition:transform .15s,border-color .15s,box-shadow .15s;}' +
      '.dlib-col:hover{transform:translateY(-2px);border-color:var(--cat,rgba(96,165,250,.45));box-shadow:0 10px 26px rgba(0,0,0,.32);}' +
      '.dlib-col:focus-visible{outline:2px solid #60a5fa;outline-offset:2px;}' +
      '.dlib-col-ico{font-size:1.35rem;line-height:1;flex-shrink:0;width:2.6rem;height:2.6rem;display:inline-flex;align-items:center;justify-content:center;' +
        'border-radius:.7rem;background:rgba(255,255,255,.03);border:1px solid var(--cat,rgba(159,180,212,.25));}' +
      '.dlib-col-body{flex:1;min-width:0;}' +
      '.dlib-col-top{display:flex;align-items:center;gap:.45rem;}' +
      '.dlib-col-label{font:700 .95rem/1.1 "Barlow Condensed",sans-serif;letter-spacing:.02em;color:#fff;}' +
      '.dlib-col-n{font:800 .6rem/1 "Barlow Condensed",sans-serif;color:#0a0f1e;background:var(--cat,#7fb4ff);border-radius:999px;padding:.15rem .4rem;}' +
      '.dlib-col-desc{display:block;font:500 .76rem/1.35 "Barlow",sans-serif;color:#9fb4d4;margin-top:.15rem;}' +
      '.dlib-col-go{color:#5f7da6;font-size:1.1rem;flex-shrink:0;transition:transform .15s,color .15s;}' +
      '.dlib-col:hover .dlib-col-go{color:var(--cat,#7fb4ff);transform:translateX(3px);}' +
      '.dlib-chips{display:flex;flex-wrap:wrap;gap:.4rem;margin-bottom:.7rem;}' +
      '.dlib-chip{display:inline-flex;align-items:center;gap:.32rem;cursor:pointer;font:700 .72rem/1 "Barlow Condensed",sans-serif;' +
        'letter-spacing:.03em;color:#a9bbd6;background:rgba(159,180,212,.07);border:1px solid rgba(159,180,212,.2);' +
        'border-radius:999px;padding:.4rem .7rem;transition:background .15s,border-color .15s,color .15s;}' +
      '.dlib-chip:hover{background:rgba(159,180,212,.14);color:#e6eefc;}' +
      '.dlib-chip.is-active{background:rgba(96,165,250,.16);border-color:rgba(96,165,250,.55);color:#9ec8ff;}' +
      '.dlib-chip-n{font-size:.62rem;opacity:.7;font-weight:800;}' +
      '.dlib-filters{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;margin-bottom:.6rem;}' +
      '.dlib-filters label{font:700 .68rem/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8aa0c4;display:inline-flex;align-items:center;gap:.45rem;}' +
      '.dlib-filters select{background:rgba(10,15,30,.7);color:#e6eefc;border:1px solid rgba(159,180,212,.24);border-radius:.55rem;padding:.4rem .6rem;font:500 .82rem/1 "Barlow",sans-serif;max-width:100%;}' +
      '.dlib-count{font:700 .68rem/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#7d97bd;margin:.1rem 0 .8rem;}' +
      '.dlib-grid{display:grid;gap:.75rem;grid-template-columns:repeat(auto-fill,minmax(16rem,1fr));}' +
      '.dlib-card{display:flex;flex-direction:column;gap:.4rem;text-align:left;width:100%;height:100%;cursor:pointer;' +
        'background:linear-gradient(160deg,rgba(18,28,48,.85),rgba(11,18,33,.92));border:1px solid rgba(159,180,212,.14);' +
        'border-left:4px solid rgba(96,165,250,.5);border-radius:.8rem;padding:.85rem .9rem;transition:transform .15s,border-color .15s,box-shadow .15s;}' +
      '.dlib-card:hover{transform:translateY(-2px);border-color:rgba(96,165,250,.4);box-shadow:0 10px 26px rgba(0,0,0,.32);}' +
      '.dlib-card:focus-visible{outline:2px solid #60a5fa;outline-offset:2px;}' +
      '.dlib-card.dlib-t-receipt{border-left-color:rgba(245,200,66,.7);}' +
      '.dlib-card.dlib-t-mandate{border-left-color:rgba(192,132,252,.7);}' +
      '.dlib-card.dlib-t-bill{border-left-color:rgba(74,222,128,.7);}' +
      '.dlib-card.dlib-t-contract{border-left-color:rgba(126,224,192,.7);}' +
      // Category-colored spine + chip (same ISSUE_CAT palette as the bill cards); the
      // category accent wins over the type accent when an item has a topic.
      '.dlib-card.dlib-cat{border-left-color:var(--cat);}' +
      '.dlib-card.dlib-cat:hover{border-color:var(--cat);}' +
      // Chip strength across this file matches the bill letterhead exactly: the soft
      // fill, the full-strength border, the ink text. Every fallback is the value that
      // shipped before the colour system, so a page without issue-colors.js renders
      // the old house chip rather than a colourless one.
      '.dlib-cat-chip{align-self:flex-start;display:inline-flex;align-items:center;gap:.25rem;font:700 .56rem/1 "Barlow Condensed",sans-serif;' +
        'letter-spacing:.05em;text-transform:uppercase;color:var(--pdx-ic-ink,var(--cat,#9ec8ff));background:var(--pdx-ic-soft,rgba(159,180,212,.06));' +
        'border:1px solid var(--pdx-ic,var(--cat,rgba(159,180,212,.3)));border-radius:999px;padding:.2rem .5rem;}' +
      '.dlib-card-top{display:flex;align-items:center;justify-content:space-between;gap:.5rem;}' +
      '.dlib-badge{font:800 .58rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;' +
        'border-radius:.4rem;padding:.22rem .45rem;color:#bcd0f0;background:rgba(96,165,250,.14);border:1px solid rgba(96,165,250,.3);white-space:nowrap;}' +
      '.dlib-b-receipt{color:#f6d873;background:rgba(245,200,66,.14);border-color:rgba(245,200,66,.4);}' +
      '.dlib-b-mandate{color:#dcc3fb;background:rgba(192,132,252,.14);border-color:rgba(192,132,252,.4);}' +
      '.dlib-b-bill{color:#9ff0bd;background:rgba(74,222,128,.12);border-color:rgba(74,222,128,.35);}' +
      '.dlib-b-contract{color:#a5ecd6;background:rgba(126,224,192,.12);border-color:rgba(126,224,192,.35);}' +
      '.dlib-card-sub{font:600 .64rem/1.2 "Barlow Condensed",sans-serif;letter-spacing:.03em;color:#8aa0c4;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}' +
      '.dlib-card-title{font:700 .98rem/1.22 "Barlow Condensed",sans-serif;color:#fff;}' +
      '.dlib-card-blurb{font:500 .78rem/1.42 "Barlow",sans-serif;color:#9fb4d4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}' +
      '.dlib-card-tags{display:flex;flex-wrap:wrap;gap:.3rem;min-width:0;}' +
      '.dlib-tag{font:600 .58rem/1 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#8aa0c4;' +
        'background:rgba(159,180,212,.08);border:1px solid rgba(159,180,212,.16);border-radius:999px;padding:.2rem .45rem;}' +
      // Footer: issue tags on the left, a category-colored "Open →" CTA on the right,
      // pinned to the card bottom — the same doorway pattern as the Spotlight cards.
      '.dlib-card-foot{margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:.5rem;padding-top:.5rem;}' +
      '.dlib-card-cta{font:700 .62rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;color:var(--cat,#9ec8ff);white-space:nowrap;flex-shrink:0;}' +
      '.dlib-empty{text-align:center;color:#8aa0c4;font:500 .9rem/1.5 "Barlow",sans-serif;padding:2rem 1rem;}' +
      '.dlib-empty:not([hidden]){display:flex;flex-direction:column;align-items:center;gap:.9rem;}' +
      '.dlib-clear-filters{cursor:pointer;font:700 .72rem/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;' +
        'color:#9ec8ff;background:rgba(96,165,250,.1);border:1px solid rgba(96,165,250,.35);border-radius:999px;padding:.55rem 1.1rem;transition:background .15s,border-color .15s;}' +
      '.dlib-clear-filters:hover{background:rgba(96,165,250,.2);border-color:rgba(96,165,250,.6);}' +
      // Loading skeleton for the Legislation grid (shown before the bill set resolves).
      '.dlib-skel{border:1px solid rgba(159,180,212,.12);border-left:3px solid rgba(74,222,128,.35);border-radius:.7rem;padding:.85rem .9rem;background:rgba(10,15,30,.35);display:flex;flex-direction:column;gap:.55rem;overflow:hidden;}' +
      '.dlib-skel-bar{height:.7rem;border-radius:.35rem;background:linear-gradient(90deg,rgba(159,180,212,.08),rgba(159,180,212,.18),rgba(159,180,212,.08));background-size:200% 100%;animation:dlib-shimmer 1.3s ease-in-out infinite;}' +
      '.dlib-skel-bar.w40{width:40%;}.dlib-skel-bar.w60{width:60%;}.dlib-skel-bar.w85{width:85%;height:1rem;}' +
      '@keyframes dlib-shimmer{0%{background-position:200% 0;}100%{background-position:-200% 0;}}' +
      '@media (prefers-reduced-motion:reduce){.dlib-skel-bar{animation:none;}}' +
      '.dlib-more-wrap{text-align:center;margin-top:1.2rem;}' +
      '.dlib-more{cursor:pointer;font:700 .8rem/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;' +
        'color:#9ec8ff;background:rgba(96,165,250,.1);border:1px solid rgba(96,165,250,.35);border-radius:999px;padding:.65rem 1.4rem;transition:background .15s,border-color .15s;}' +
      '.dlib-more:hover{background:rgba(96,165,250,.2);border-color:rgba(96,165,250,.6);}' +
      // Legislation mode (Phase 1): mode tabs, bill facet bar, bill card chrome.
      '.dlib-modes{display:flex;gap:.4rem;justify-content:center;margin:.2rem auto 1.4rem;flex-wrap:wrap;}' +
      '.dlib-mode{cursor:pointer;font:700 .78rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;' +
        'color:#a9bbd6;background:rgba(159,180,212,.07);border:1px solid rgba(159,180,212,.2);border-radius:999px;padding:.55rem 1.1rem;' +
        'transition:background .15s,border-color .15s,color .15s;}' +
      '.dlib-mode:hover{background:rgba(159,180,212,.14);color:#e6eefc;}' +
      '.dlib-mode.is-active{background:rgba(74,222,128,.14);border-color:rgba(74,222,128,.5);color:#9ff0bd;}' +
      '.dlib-billfacets{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;margin-bottom:.6rem;}' +
      // The facet bar is bill-only chrome; make the `hidden` attribute (set by setMode
      // in Explore mode) actually win over the display:flex above, so the Legislation
      // phase pills / topic chips / Congress-Chamber-Status filters never leak into the
      // Explore tab. Higher specificity than the rule above → no !important needed.
      '.dlib-billfacets[hidden]{display:none;}' +
      '.dlib-billfacets label{font:700 .68rem/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8aa0c4;display:inline-flex;align-items:center;gap:.45rem;}' +
      '.dlib-billfacets select{background:rgba(10,15,30,.7);color:#e6eefc;border:1px solid rgba(159,180,212,.24);border-radius:.55rem;padding:.4rem .6rem;font:500 .82rem/1 "Barlow",sans-serif;}' +
      // Quick-jump pills row + the facet/sort row below it.
      '.dlib-jumps{display:flex;flex-wrap:wrap;gap:.4rem;width:100%;margin-bottom:.55rem;}' +
      '.dlib-facet-row{display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;width:100%;}' +
      '.dlib-jump{cursor:pointer;font:700 .68rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;' +
        'color:#cbd9ec;background:rgba(159,180,212,.08);border:1px solid rgba(159,180,212,.22);border-radius:999px;padding:.42rem .8rem;' +
        'display:inline-flex;align-items:center;gap:.35rem;transition:background .15s,border-color .15s,color .15s;}' +
      '.dlib-jump:hover{background:rgba(159,180,212,.16);color:#fff;}' +
      '.dlib-jump.is-on{color:#9ff0bd;background:rgba(74,222,128,.16);border-color:rgba(74,222,128,.5);}' +
      '.dlib-jump-n{font-size:.9em;opacity:.8;background:rgba(0,0,0,.2);border-radius:999px;padding:.05rem .35rem;}' +
      '.dlib-sortsel select{background:rgba(10,15,30,.7);color:#e6eefc;border:1px solid rgba(159,180,212,.24);border-radius:.55rem;padding:.4rem .6rem;font:500 .82rem/1 "Barlow",sans-serif;}' +
      // Section-breakdown chips on bill cards (each links to an Issue Spotlight).
      '.dlib-sec-head{display:flex;align-items:center;gap:.4rem;flex-wrap:wrap;padding-top:.1rem;font:700 .58rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#7d97bd;}' +
      '.dlib-sec-chips{display:flex;flex-wrap:wrap;gap:.3rem;margin-top:.3rem;}' +
      '.dlib-sec-chip{cursor:pointer;font:600 .58rem/1 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:var(--pdx-ic-ink,var(--cat,#9ec8ff));' +
        'background:var(--pdx-ic-soft,rgba(96,165,250,.08));border:1px solid var(--pdx-ic,var(--cat,rgba(96,165,250,.28)));border-radius:.4rem;padding:.24rem .5rem;transition:background .15s,border-color .15s,filter .15s;}' +
      '.dlib-sec-chip:hover{filter:brightness(1.15);background:var(--pdx-ic-wash,rgba(96,165,250,.16));}' +
      // Two rules were deleted here along with the markup that used them: the filled,
      // inverted chip that marked one topic of a bundle as the real one, and the
      // greyed tail that rolled the rest of a long list up into a count. Neither
      // has a name in this stylesheet any more, on purpose — a class that does not
      // exist cannot be reintroduced by accident. Every chip is now the same chip.
      '' +
      // Category-colored spine so the grid is scannable by topic at a glance; the
      // omnibus/megabill tiers override this below with their gold accent.
      // Bills by topic: the picker, and the grouped cards. Same washes as the /i/
      // page's "All bills that touch this topic": green Supports, red Opposes, amber
      // Mixed; a bill with no curated reading is a plain card.
      '.dlib-topicpick{display:flex;flex-direction:column;align-items:stretch;gap:.4rem;width:100%;}' +
      '.dlib-topicpick label{font:700 .74rem/1 "Barlow Condensed",sans-serif;letter-spacing:.1em;text-transform:uppercase;color:rgb(197,226,255);}' +
      '.dlib-topicpick select{width:100%;min-width:0;background:rgba(10,15,30,.7);color:rgb(230,238,252);border:1px solid rgba(159,180,212,.3);border-radius:.55rem;padding:.5rem .6rem;font:500 .9rem/1.2 "Barlow",sans-serif;}' +
      '.dlib-topicview{margin:0 0 .9rem;padding:.65rem .8rem .65rem;border:1px solid rgba(159,180,212,.18);border-radius:.85rem;background:rgba(8,14,28,.45);}' +
      '.dlib-topicview[hidden]{display:none;}' +
      '.dlib-topicview.is-picked .dlib-topicpick{margin-bottom:.75rem;padding-bottom:.7rem;border-bottom:1px solid rgba(159,180,212,.14);}' +
      '.dlib-thead{display:flex;align-items:flex-start;justify-content:space-between;gap:.6rem;}' +
      '.dlib-thead h3{margin:0;font:700 1.15rem/1.25 "Barlow",sans-serif;color:rgb(232,242,255);}' +
      '.dlib-thead h3 a{color:inherit;text-decoration:none;}' +
      '.dlib-thead h3 a:hover,.dlib-thead h3 a:focus-visible{text-decoration:underline;}' +
      '.dlib-tclear{flex-shrink:0;cursor:pointer;font:700 .62rem/1 "Barlow Condensed",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:rgb(203,217,236);background:rgba(159,180,212,.08);border:1px solid rgba(159,180,212,.25);border-radius:999px;padding:.4rem .65rem;}' +
      '.dlib-tdef{margin:.35rem 0 0;color:rgb(190,205,228);font-size:.88rem;line-height:1.4;}' +
      '.dlib-tissue{display:inline-block;margin:.4rem 0 .2rem;color:rgb(159,219,255);font-size:.84rem;font-weight:600;text-decoration:none;}' +
      '.dlib-tissue:hover,.dlib-tissue:focus-visible{text-decoration:underline;}' +
      '.dlib-tgroup{margin:.7rem 0 .3rem;}' +
      '.dlib-tgroup[data-topic-group="supports"],.dlib-tgroup[data-topic-group="opposes"],.dlib-tgroup[data-topic-group="mixed"]{padding:.45rem .6rem .35rem .65rem;border-left:3px solid;border-radius:0 6px 6px 0;}' +
      '.dlib-tgroup[data-topic-group="supports"]{border-left-color:rgba(74,222,128,.85);background:rgba(74,222,128,.08);}' +
      '.dlib-tgroup[data-topic-group="opposes"]{border-left-color:rgba(248,113,113,.85);background:rgba(248,113,113,.08);}' +
      '.dlib-tgroup[data-topic-group="mixed"]{border-left-color:rgba(245,200,66,.85);background:rgba(245,200,66,.07);}' +
      '.dlib-tgroup h4{margin:0 0 .1rem;font:600 .95rem/1.3 "Barlow",sans-serif;color:rgb(220,232,250);}' +
      '.dlib-tgroup[data-topic-group="supports"] h4{color:rgb(134,239,172);}' +
      '.dlib-tgroup[data-topic-group="opposes"] h4{color:rgb(252,165,165);}' +
      '.dlib-tgroup[data-topic-group="mixed"] h4{color:rgb(253,230,138);}' +
      '.dlib-tgroup-n{margin-left:.35rem;color:rgb(159,180,212);font-weight:400;font-size:.85em;}' +
      '.dlib-tnote{margin:0 0 .35rem;color:rgb(159,180,212);font-size:.8rem;line-height:1.35;}' +
      '.dlib-tgroup ul{margin:0;padding:0;list-style:none;}' +
      '.dlib-tbill{display:flex;flex-direction:column;align-items:flex-start;gap:.15rem;margin:0 0 .45rem;padding:.5rem .7rem .55rem;border-radius:10px;border:1px solid rgba(159,180,212,.16);background:rgba(127,180,255,.04);min-width:0;}' +
      '.dlib-tbill.is-supports{border-color:rgba(74,222,128,.4);background:rgba(74,222,128,.12);}' +
      '.dlib-tbill.is-opposes{border-color:rgba(248,113,113,.4);background:rgba(248,113,113,.12);}' +
      '.dlib-tbill.is-mixed{border-color:rgba(245,200,66,.4);background:rgba(245,200,66,.1);}' +
      '.dlib-tbill a{color:rgb(220,232,250);text-decoration:none;font-size:.9rem;line-height:1.35;overflow-wrap:anywhere;}' +
      '.dlib-tbill a:hover,.dlib-tbill a:focus-visible{color:rgb(159,219,255);text-decoration:underline;}' +
      '.dlib-tmeta{color:rgb(159,180,212);font-size:.74rem;}' +
      '.dlib-tdir{display:inline-flex;align-items:center;padding:.05rem .5rem;border-radius:999px;white-space:nowrap;font-size:.66rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;border:1px solid rgba(148,163,184,.35);}' +
      '.dlib-tdir.is-supports{color:rgb(187,247,208);border-color:rgba(74,222,128,.5);background:rgba(74,222,128,.18);}' +
      '.dlib-tdir.is-opposes{color:rgb(254,202,202);border-color:rgba(248,113,113,.5);background:rgba(248,113,113,.18);}' +
      '.dlib-tdir.is-mixed{color:rgb(253,230,138);border-color:rgba(245,200,66,.5);background:rgba(245,200,66,.16);}' +
      '.dlib-tmore summary{cursor:pointer;color:rgb(159,219,255);font-size:.84rem;margin:.1rem 0 .4rem;}' +
      '.dlib-billcard{border-left-width:4px;border-left-color:var(--cat,rgba(74,222,128,.7));}' +
      // Inline expander + the detail it reveals (summary, breakdown, open link).
      '.dlib-bill-expand{align-self:flex-start;display:inline-flex;align-items:center;gap:.3rem;cursor:pointer;margin-top:.15rem;' +
        'font:700 .6rem/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#9ec8ff;' +
        'background:rgba(96,165,250,.08);border:1px solid rgba(96,165,250,.24);border-radius:999px;padding:.3rem .6rem;transition:background .15s,border-color .15s;}' +
      '.dlib-bill-expand:hover{background:rgba(96,165,250,.16);border-color:rgba(96,165,250,.5);color:#cfe2ff;}' +
      '.dlib-bill-expand-ic{font-size:.8em;transition:transform .18s ease;}' +
      '.dlib-billcard.is-expanded .dlib-bill-expand-ic{transform:rotate(180deg);}' +
      '.dlib-bill-detail{display:flex;flex-direction:column;gap:.45rem;margin-top:.15rem;padding-top:.5rem;border-top:1px dashed rgba(159,180,212,.18);}' +
      '.dlib-bill-summary{margin:0;font:500 .8rem/1.5 "Barlow",sans-serif;color:#b9c9e2;}' +
      // Beginner "why this matters" note — a soft-highlighted callout at the top of the expand.
      '.dlib-bill-why{margin:0;font:500 .78rem/1.5 "Barlow",sans-serif;color:#dbe6f6;background:rgba(96,165,250,.08);' +
        'border-left:2px solid rgba(96,165,250,.5);border-radius:.35rem;padding:.4rem .55rem;}' +
      // "At a glance" plain-English status line on the card face.
      '.dlib-bill-glance{font:700 .74rem/1.25 "Barlow",sans-serif;color:#cfe0f5;}' +
      '.dlib-glance-enacted{color:#9ff0bd;}.dlib-glance-failed,.dlib-glance-vetoed{color:#fca5a5;}' +
      // Compact, color-coded 3-stage progress track (wraps on small screens).
      '.dlib-timeline{display:flex;align-items:flex-start;flex-wrap:nowrap;gap:.15rem;margin:.1rem 0 .05rem;}' +
      '.dlib-tl-node{display:flex;flex-direction:column;align-items:center;gap:.22rem;flex:1 1 0;min-width:0;text-align:center;}' +
      '.dlib-tl-dot{width:.62rem;height:.62rem;border-radius:50%;border:2px solid rgba(159,180,212,.35);background:rgba(13,21,38,.9);flex-shrink:0;}' +
      '.dlib-tl-lb{font:700 .52rem/1.1 "Barlow Condensed",sans-serif;letter-spacing:.02em;text-transform:uppercase;color:#7d97bd;}' +
      '.dlib-tl-bar{height:2px;flex:1 1 auto;margin-top:.28rem;background:rgba(159,180,212,.25);border-radius:2px;min-width:.6rem;}' +
      '.dlib-tl-node.dlib-tl-done .dlib-tl-dot{background:#4ade80;border-color:#4ade80;}' +
      '.dlib-tl-node.dlib-tl-done .dlib-tl-lb{color:#9ff0bd;}' +
      '.dlib-tl-bar.dlib-tl-done{background:#4ade80;}' +
      '.dlib-tl-node.dlib-tl-now .dlib-tl-dot{background:var(--cat,#f6d873);border-color:var(--cat,#f6d873);box-shadow:0 0 0 3px rgba(245,200,66,.18);}' +
      '.dlib-tl-node.dlib-tl-now .dlib-tl-lb{color:var(--cat,#f6d873);}' +
      '.dlib-tl-bar.dlib-tl-now{background:var(--cat,#f6d873);}' +
      '.dlib-tl-node.dlib-tl-bad .dlib-tl-dot{background:#f87171;border-color:#f87171;}' +
      '.dlib-tl-node.dlib-tl-bad .dlib-tl-lb{color:#fca5a5;}' +
      '.dlib-tl-bar.dlib-tl-bad{background:#f87171;}' +
      // Plain key-stats strip on the card face.
      '.dlib-bill-stats{display:flex;flex-wrap:wrap;gap:.3rem;}' +
      '.dlib-stat{font:600 .6rem/1.1 "Barlow Condensed",sans-serif;letter-spacing:.02em;color:#a9bbd6;' +
        'background:rgba(159,180,212,.07);border:1px solid rgba(159,180,212,.16);border-radius:999px;padding:.2rem .5rem;white-space:nowrap;}' +
      '.dlib-bill-detail .dlib-sec{display:flex;flex-direction:column;gap:.15rem;}' +
      '.dlib-bill-actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin-top:4px}.dlib-bill-ext{font:600 11px/1.2 "Barlow",system-ui,sans-serif;color:#93a9c8;text-decoration:none;border-bottom:1px dotted rgba(147,169,200,.45);padding-bottom:1px}.dlib-bill-ext:hover{color:#e2ecfa;border-bottom-color:#e2ecfa}.dlib-bill-open{display:inline-flex;align-items:center;text-decoration:none;align-self:flex-start;cursor:pointer;margin-top:.1rem;font:800 .64rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;' +
        'text-transform:uppercase;color:#9ff0bd;background:rgba(74,222,128,.12);border:1px solid rgba(74,222,128,.4);' +
        'border-radius:999px;padding:.42rem .9rem;transition:background .15s,border-color .15s;}' +
      '.dlib-bill-open:hover{background:rgba(74,222,128,.22);border-color:rgba(74,222,128,.7);color:#c9ffdd;}' +
      '.dlib-bill-meta{font:600 .66rem/1.25 "Barlow Condensed",sans-serif;letter-spacing:.03em;color:#8aa0c4;}' +
      '.dlib-bill-status{font:800 .58rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;border-radius:.4rem;' +
        'padding:.22rem .45rem;white-space:nowrap;color:#9ff0bd;background:rgba(74,222,128,.12);border:1px solid rgba(74,222,128,.35);}' +
      '.dlib-bs-failed,.dlib-bs-vetoed{color:#fca5a5;background:rgba(248,113,113,.14);border-color:rgba(248,113,113,.4);}' +
      '.dlib-bs-introduced,.dlib-bs-pending{color:#cbd9ec;background:rgba(159,180,212,.12);border-color:rgba(159,180,212,.3);}' +
      '.dlib-bill-omni{font:700 .58rem/1 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#f6d873;' +
        'background:rgba(245,200,66,.12);border:1px solid rgba(245,200,66,.35);border-radius:999px;padding:.2rem .45rem;}' +
      // Category label + omnibus / megabill tier badges + tiered card accents.
      '.dlib-bill-tagrow{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem;}' +
      '.dlib-bill-cat{display:inline-flex;align-items:center;gap:.25rem;font:700 .6rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;color:var(--pdx-ic-ink,var(--cat,#9ec8ff));background:var(--pdx-ic-soft,rgba(159,180,212,.06));border:1px solid var(--pdx-ic,var(--cat,rgba(159,180,212,.3)));border-radius:999px;padding:.22rem .55rem;}' +
      '.dlib-bill-tier{font:800 .58rem/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;border-radius:.4rem;padding:.24rem .5rem;white-space:nowrap;}' +
      '.dlib-tier-omni{color:#f6d873;background:rgba(245,200,66,.14);border:1px solid rgba(245,200,66,.4);}' +
      '.dlib-tier-mega{color:#0a0f1e;background:linear-gradient(90deg,#fbbf24,#f6d873);border:1px solid rgba(245,200,66,.65);box-shadow:0 0 10px rgba(245,200,66,.3);}' +
      '.dlib-billcard--omni{border-left-color:#f6d873;}' +
      '.dlib-billcard--mega{border-left-color:#fbbf24;background:linear-gradient(160deg,rgba(46,37,12,.55),rgba(11,18,33,.92));box-shadow:inset 0 0 0 1px rgba(245,200,66,.18),0 10px 26px rgba(0,0,0,.3);}' +
      '.dlib-billcard--mega:hover{border-color:rgba(245,200,66,.5);}' +
      // Topic quick-filter chips (facet bar).
      '.dlib-topics{display:flex;flex-wrap:wrap;gap:.4rem;width:100%;margin-bottom:.55rem;}' +
      // THE TOPIC FILTER ROW CARRIES ITS TOPIC'S COLOUR AT REST. It used to paint one
      // navy pill per topic and only reach for the colour once a filter was selected,
      // which meant the row a reader scans to FIND a topic was the one place on the
      // site where topics had no colour — thirteen identical grey pills for a
      // vocabulary that is amber, blue and coral everywhere else. Selected still means
      // filled: the loud state is how a chip says it is doing something, and it now
      // fills with the same colour it already wore.
      //   The left edge is the third strength the card spines use, so a filter chip and
      // the cards it filters are visibly the same topic.
      '.dlib-topic{cursor:pointer;font:700 .66rem/1 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:var(--pdx-ic-ink,#cbd9ec);background:var(--pdx-ic-soft,rgba(159,180,212,.07));border:1px solid var(--pdx-ic,rgba(159,180,212,.2));border-left:3px solid var(--pdx-ic,rgba(159,180,212,.2));border-radius:999px;padding:.4rem .75rem;display:inline-flex;align-items:center;gap:.3rem;transition:background .15s,border-color .15s,color .15s;}' +
      '.dlib-topic:hover{background:var(--pdx-ic-wash,rgba(159,180,212,.15));color:#fff;}' +
      '.dlib-topic.is-on{color:#0a0f1e;background:var(--pdx-ic,var(--cat,#7fb4ff));border-color:var(--pdx-ic,var(--cat,#7fb4ff));}' +
      // "All topics" names no topic, so it takes no topic's colour — it keeps the
      // neutral pill it has always been, which is also what tells it apart from the
      // thirteen coloured ones beside it.
      '.dlib-topic-all{color:#cbd9ec;background:rgba(159,180,212,.07);border-color:rgba(159,180,212,.2);}' +
      '.dlib-topic-all.is-on{color:#0a0f1e;background:#7fb4ff;border-color:#7fb4ff;}' +
      '.dlib-topic-n{font-size:.85em;opacity:.75;background:rgba(0,0,0,.15);border-radius:999px;padding:.03rem .32rem;}' +
      // Follow star on bill cards + the "Followed" facet toggle.
      '.dlib-bill-follow{margin-left:auto;cursor:pointer;font-size:1.05rem;line-height:1;color:#8aa0c4;padding:0 .1rem;user-select:none;transition:color .15s,transform .12s;}' +
      '.dlib-bill-follow:hover{color:#f6d873;transform:scale(1.15);}' +
      '.dlib-bill-follow.is-on{color:#f6d873;}' +
      '.dlib-bf-follow{cursor:pointer;}' +
      '.dlib-bf-follow input{vertical-align:-1px;margin-right:.2rem;}' +
      // In Legislation mode, hide the Explore-only chrome; the facet bar shows instead.
      '.dlib-mode-legislation #dlib-head-collections,.dlib-mode-legislation #dlib-collections,' +
        '.dlib-mode-legislation #dlib-type-chips,.dlib-mode-legislation .dlib-filters,' +
        '.dlib-mode-legislation #dlib-jump{display:none !important;}' +
      '@media (max-width:640px){.dlib-grid{grid-template-columns:1fr;}.dlib-collections{grid-template-columns:1fr;}' +
        '.dlib-billfacets{gap:.5rem;}.dlib-billfacets label{width:100%;justify-content:space-between;}' +
        '.dlib-billfacets select{flex:1;min-width:0;max-width:60%;}.dlib-bf-follow{width:auto !important;}}' +
      // Dynamic Bills Library: compact filter bar, branch shelf, spotlight, rows, pager.
      '.dlib-fbar{display:flex;flex-wrap:wrap;align-items:center;gap:.45rem .6rem;width:100%;}' +
      '.dlib-seg{display:inline-flex;flex-wrap:wrap;gap:2px;padding:2px;border-radius:999px;background:rgba(159,180,212,.08);border:1px solid rgba(159,180,212,.18);}' +
      '.dlib-seg-btn{cursor:pointer;border:0;border-radius:999px;padding:.38rem .7rem;background:transparent;color:#b9c9e2;' +
        'font:700 .66rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;}' +
      '.dlib-seg-btn:hover{color:#eef4ff;background:rgba(159,180,212,.12);}' +
      '.dlib-seg-btn.is-on{background:rgba(96,165,250,.24);color:#eaf3ff;box-shadow:inset 0 0 0 1px rgba(96,165,250,.55);}' +
      '.dlib-seg-btn.dlib-seg-enacted.is-on{background:rgba(74,222,128,.2);box-shadow:inset 0 0 0 1px rgba(74,222,128,.55);}' +
      '.dlib-seg-btn.dlib-seg-failed.is-on{background:rgba(248,113,113,.2);box-shadow:inset 0 0 0 1px rgba(248,113,113,.55);}' +
      '.dlib-seg-n,.dlib-branch-n{opacity:.75;font-weight:600;margin-left:.15rem;}' +
      '.dlib-flabel{display:inline-flex;align-items:center;gap:.35rem;font:700 .66rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#9fb4d4;}' +
      '.dlib-flabel select{font:600 .78rem/1.2 "Barlow",sans-serif;color:#e2ecfa;background:#0d1526;border:1px solid rgba(159,180,212,.28);border-radius:.5rem;padding:.35rem .5rem;max-width:14rem;}' +
      '.dlib-branches{width:100%;margin:.55rem 0 .2rem;}' +
      '.dlib-branches-lb{display:block;margin:0 0 .3rem;font:700 .62rem/1 "Barlow Condensed",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#8fa6c6;}' +
      '.dlib-branches-row{display:flex;flex-wrap:wrap;gap:.35rem;}' +
      '.dlib-branch{cursor:pointer;display:inline-flex;align-items:center;gap:.3rem;border-radius:999px;padding:.34rem .65rem;' +
        'font:700 .64rem/1 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:var(--pdx-ic-ink,#cbd9ec);' +
        'background:var(--pdx-ic-soft,rgba(159,180,212,.07));border:1px solid var(--pdx-ic,rgba(159,180,212,.22));}' +
      '.dlib-branch-dot{width:.5rem;height:.5rem;border-radius:50%;background:var(--pdx-ic,#9fb4d4);}' +
      '.dlib-branch.is-on{box-shadow:0 0 0 2px var(--pdx-ic,#9ec8ff);color:#fff;}' +
      '.dlib-branch-all.is-on{box-shadow:0 0 0 2px rgba(158,200,255,.8);}' +
      '.dlib-morefilters{width:100%;margin:.35rem 0 0;}' +
      '.dlib-morefilters>summary{cursor:pointer;display:inline-block;font:700 .64rem/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#9ec8ff;padding:.25rem 0;}' +
      '.dlib-morefilters[open]>summary{margin-bottom:.4rem;}' +
      '.dlib-jumps-compact{margin-bottom:.4rem;}' +
      '#dlib-bill-spotlight:empty,#dlib-bill-pager:empty{display:none;}' +
      '.dlib-spot{margin:.2rem 0 .8rem;}' +
      '.dlib-spot-head{margin:0 0 .4rem;font:700 .68rem/1 "Barlow Condensed",sans-serif;letter-spacing:.07em;text-transform:uppercase;color:#f6d873;}' +
      '.dlib-spot-row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:.5rem;}' +
      '.dlib-spot-badge{align-self:flex-start;font:700 .58rem/1 "Barlow Condensed",sans-serif;letter-spacing:.08em;text-transform:uppercase;padding:.18rem .38rem;border-radius:.3rem;}' +
      '.dlib-spot-badge-recent{color:#0b1120;background:#f6d873;}' +
      '.dlib-spot-badge-active{color:#d9ffe9;background:rgba(46,204,113,.22);border:1px solid rgba(46,204,113,.55);}' +
      '.dlib-spot-card{display:flex;flex-direction:column;gap:.25rem;min-width:0;padding:.6rem .7rem;border-radius:.7rem;text-decoration:none;color:#e6eefc;' +
        'border:1px solid rgba(159,180,212,.18);border-top:3px solid var(--cat,var(--pdx-ic,rgba(246,216,115,.7)));background:rgba(13,21,38,.75);}' +
      '.dlib-spot-card:hover,.dlib-spot-card:focus-visible{border-color:rgba(158,200,255,.55);}' +
      '.dlib-spot-top{display:flex;align-items:center;justify-content:space-between;gap:.4rem;}' +
      '.dlib-spot-title{font:600 .84rem/1.3 "Barlow",sans-serif;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}' +
      '.dlib-grid.dlib-billrows{grid-template-columns:1fr;gap:.35rem;}' +
      '.dlib-billrow{display:flex;flex-direction:column;gap:.25rem;padding:.55rem .75rem;text-decoration:none;color:inherit;border-radius:.6rem;}' +
      '.dlib-billrow:hover,.dlib-billrow:focus-visible{border-color:rgba(158,200,255,.5);}' +
      '.dlib-row-main{display:flex;align-items:baseline;gap:.55rem;min-width:0;}' +
      '.dlib-row-num{flex:0 0 auto;font:800 .78rem/1.2 "Barlow Condensed",sans-serif;letter-spacing:.04em;color:#f6d873;white-space:nowrap;}' +
      '.dlib-row-title{flex:1 1 auto;min-width:0;font-size:.92rem;line-height:1.3;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}' +
      '.dlib-row-main .dlib-bill-status{flex:0 0 auto;margin-left:auto;}' +
      '.dlib-row-sub{display:flex;flex-wrap:wrap;align-items:center;gap:.3rem .45rem;}' +
      '.dlib-row-pills{display:inline-flex;flex-wrap:wrap;gap:.25rem;}' +
      '.dlib-row-pill{font:600 .64rem/1 "Barlow",sans-serif;padding:.2rem .45rem;border-radius:999px;color:var(--pdx-ic-ink,#cbd9ec);' +
        'background:var(--pdx-ic-soft,rgba(159,180,212,.08));border:1px solid var(--pdx-ic,rgba(159,180,212,.25));}' +
      '.dlib-row-pill-more{color:#9fb4d4;}' +
      '.dlib-row-meta{font:500 .7rem/1.2 "Barlow",sans-serif;color:#8fa6c6;margin-left:auto;}' +
      '.dlib-sb-enacted{color:#9ff0bd;}.dlib-sb-failed{color:#fca5a5;}' +
      '.dlib-pager{display:flex;align-items:center;justify-content:center;gap:.8rem;margin:.9rem 0 .2rem;flex-wrap:wrap;}' +
      '.dlib-pager-btn{cursor:pointer;font:700 .74rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#9ec8ff;' +
        'background:rgba(96,165,250,.1);border:1px solid rgba(96,165,250,.35);border-radius:999px;padding:.55rem 1rem;}' +
      '.dlib-pager-btn[disabled]{opacity:.4;cursor:default;}' +
      '.dlib-pager-info{font:600 .76rem/1 "Barlow",sans-serif;color:#b9c9e2;}' +
      '.dlib-mode-legislation .dlib-more-wrap{display:none !important;}' +
      '.dlib-topicpick{position:relative;}' +
      '.dlib-topicpick-native{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important;clip:rect(0 0 0 0)!important;overflow:hidden!important;}' +
      '.dlib-tp-btn{cursor:pointer;display:flex;align-items:center;gap:.5rem;width:100%;min-width:0;text-align:left;background:rgba(10,15,30,.7);color:rgb(230,238,252);border:1px solid rgba(159,180,212,.3);border-radius:.55rem;padding:.55rem .65rem;font:500 .9rem/1.2 "Barlow",sans-serif;}' +
      '.dlib-tp-btn[disabled]{opacity:.6;cursor:default;}' +
      '.dlib-tp-btn[aria-expanded="true"]{border-color:var(--pdx-ic,#9ec8ff);}' +
      '.dlib-tp-btn:focus-visible,.dlib-tp-opt:focus-visible{outline:2px solid #9ec8ff;outline-offset:2px;}' +
      '.dlib-tp-btn-txt{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--pdx-ic-ink,rgb(230,238,252));}' +
      '.dlib-tp-caret{flex:0 0 auto;opacity:.8;}' +
      '.dlib-tp-dot{flex:0 0 auto;width:.62rem;height:.62rem;border-radius:50%;background:var(--pdx-ic,#9fb4d4);box-shadow:0 0 0 2px var(--pdx-ic-soft,transparent);}' +
      '.dlib-tp-list{position:absolute;z-index:40;left:0;right:0;top:100%;margin:.25rem 0 0;padding:.25rem;list-style:none;max-height:min(60vh,22rem);overflow-y:auto;-webkit-overflow-scrolling:touch;background:#0b1222;border:1px solid rgba(159,180,212,.32);border-radius:.6rem;box-shadow:0 12px 28px rgba(0,0,0,.45);}' +
      '.dlib-tp-list[hidden]{display:none;}' +
      '.dlib-tp-opt{cursor:pointer;display:flex;align-items:center;gap:.5rem;min-height:2.5rem;padding:.4rem .55rem .4rem .5rem;border-left:3px solid var(--pdx-ic,transparent);border-radius:.35rem;font:500 .9rem/1.25 "Barlow",sans-serif;color:rgb(230,238,252);}' +
      '.dlib-tp-opt + .dlib-tp-opt{margin-top:.1rem;}' +
      '.dlib-tp-opt.is-active,.dlib-tp-opt:hover{background:rgba(159,180,212,.12);}' +
      '.dlib-tp-opt[aria-selected="true"]{background:var(--pdx-ic-soft,rgba(158,200,255,.14));}' +
      '.dlib-tp-emoji{flex:0 0 auto;}' +
      '.dlib-tp-label{flex:1 1 auto;min-width:0;color:var(--pdx-ic-ink,rgb(230,238,252));font-weight:600;}' +
      '.dlib-tp-n{flex:0 0 auto;opacity:.75;font-size:.8rem;}' +
      '.dlib-tp-check{flex:0 0 auto;width:1rem;color:var(--pdx-ic-ink,#9ec8ff);font-weight:700;}' +
      '.dlib-subissue{display:flex;align-items:center;gap:.45rem;flex-wrap:wrap;width:100%;margin:.45rem 0 .15rem;padding:.4rem .5rem;border-radius:.6rem;border:1px solid var(--pdx-ic,rgba(159,180,212,.25));border-left:3px solid var(--pdx-ic,#9fb4d4);background:var(--pdx-ic-soft,rgba(159,180,212,.07));}' +
      '.dlib-subissue label{font:700 .64rem/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--pdx-ic-ink,#cbd9ec);}' +
      '.dlib-subissue select{flex:1 1 12rem;min-width:0;max-width:100%;background:rgba(10,15,30,.75);color:var(--pdx-ic-ink,rgb(230,238,252));border:1px solid var(--pdx-ic,rgba(159,180,212,.3));border-radius:.5rem;padding:.45rem .55rem;font:600 .86rem/1.2 "Barlow",sans-serif;}' +
      '.dlib-subissue select option{color:#0b1222;}' +
      '.dlib-tree{margin:.2rem 0 .6rem;}' +
      '.dlib-subtree{display:block;margin:.5rem 0 .1rem;padding:.45rem .55rem .5rem;}' +
      '.dlib-subtree-lb{display:block;margin:0 0 .35rem;font:700 .62rem/1 "Barlow Condensed",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--pdx-ic-ink,#cbd9ec);}' +
      '.dlib-subtree-row{display:flex;flex-wrap:wrap;gap:.35rem;}' +
      '.dlib-subpill{cursor:pointer;display:inline-flex;align-items:center;gap:.25rem;border-radius:999px;padding:.32rem .6rem;font:600 .78rem/1.15 "Barlow",sans-serif;color:var(--pdx-ic-ink,#dbe6f7);background:rgba(10,15,30,.55);border:1px solid var(--pdx-ic,rgba(159,180,212,.3));}' +
      '.dlib-subpill.is-on{background:var(--pdx-ic-wash,rgba(158,200,255,.2));box-shadow:0 0 0 2px var(--pdx-ic,#9ec8ff);color:#fff;}' +
      '.dlib-topics[hidden]{display:none !important;}' +
      '@media (max-width:640px){.dlib-spot-row{grid-template-columns:repeat(2,minmax(0,1fr));gap:.4rem;}.dlib-branches-row,.dlib-subtree-row{flex-wrap:wrap;overflow-x:visible;}' +
        '.dlib-branch,.dlib-subpill{flex:0 1 auto;}' +
        '.dlib-row-meta{margin-left:0;width:100%;}.dlib-fbar{gap:.4rem;}}';
    var st = document.createElement('style');
    st.id = 'dlib-css';
    st.textContent = css;
    document.head.appendChild(st);
  }

  // Add the type class to each card after render (kept out of the template string
  // so the class list stays readable).
  function tagCardTypes() {
    var grid = document.getElementById('dlib-grid');
    if (!grid) return;
    grid.querySelectorAll('.dlib-card[data-id]').forEach(function (b) {
      var id = b.getAttribute('data-id') || '';
      var pfx = id.split(':')[0];
      var t = pfx === 'sp' ? 'spotlight' : pfx === 'rc' ? 'receipt' : pfx === 'md' ? 'mandate' : pfx === 'bill' ? 'bill' : pfx === 'gc' ? 'contract' : '';
      if (t) b.classList.add('dlib-t-' + t);
    });
  }

  // ═══ Legislation mode (Phase 1) ═══════════════════════════════════════════
  // A second browse mode over window.PDXBills (the Voting Record /measures route).
  // Reuses the shared search box, grid, count, empty state and "show more"; adds a
  // bill-specific card and a congress/chamber/status/issue facet bar. The whole
  // library is unchanged while mode === 'library'.
  var BILL_STATUS = {
    introduced: 'Introduced', passed_house: 'Passed House', passed_senate: 'Passed Senate',
    enacted: 'Enacted', failed: 'Failed', vetoed: 'Passed Congress, vetoed', pending: 'Pending',
    adopted: 'Adopted', agreed_to: 'Adopted', confirmed: 'Confirmed', passed_both: 'Passed both chambers'
  };
  var _billFilters = { congress: '', chamber: '', status: '', issue: '', category: '', followed: false, phase: '', jurisdiction: '', state: '', session: '', branch: '', statusBucket: '', sub: '' };
  var _billSort = 'recent';   // recent | oldest | number | status
  var _bills = null;          // full loaded bill set (filtered client-side for snap)
  var _billsLoading = false;

  // Quick-jump presets over the same set: "phase" of a bill's life. Active = still
  // moving; Upcoming = introduced/pending (not yet through a chamber); Enacted = law.
  var BILL_MOVING = { introduced: 1, passed_house: 1, passed_senate: 1, pending: 1 };
  var BILL_UPCOMING = { introduced: 1, pending: 1 };
  function billInPhase(b, phase) {
    if (phase === 'active') return !!BILL_MOVING[b.status];
    if (phase === 'upcoming') return !!BILL_UPCOMING[b.status];
    if (phase === 'enacted') return b.status === 'enacted';
    return true;
  }
  // Sort helpers. `introducedAt` (ISO) arrives on the live list; fall back to congress.
  function billDateVal(b) {
    var t = b.introducedAt ? Date.parse(b.introducedAt) : NaN;
    if (!isNaN(t)) return t;
    return (Number(b.congress) || 0) * 1e10; // coarse fallback keeps newer congresses first
  }
  function billNumberVal(b) {
    var m = String(b.number || '').match(/(\d+)/);
    return m ? parseInt(m[1], 10) : Number.MAX_SAFE_INTEGER;
  }
  // Progress rank for the "Status" sort — furthest-along first.
  var BILL_PROGRESS = { enacted: 6, passed_senate: 5, passed_house: 4, pending: 3, introduced: 2, failed: 1, vetoed: 1 };
  // Reader-friendly sort scores. All derived from fields already on the list item
  // (issue count, roll calls, recorded votes, status) — no new data or network.
  function billIssueCount(b) { return (b.issueKeys || []).filter(Boolean).length; }
  // "Beginner friendly": focused, explained, self-contained bills first (lower = simpler).
  function billComplexity(b) {
    var t = billTier(b);
    return billIssueCount(b) + (t === 'mega' ? 8 : t === 'omni' ? 4 : 0) + (b.summary ? 0 : 3);
  }
  // "Most controversial": more recorded roll calls / bundled issues / a failed-or-vetoed
  // ending = more legislative conflict. A transparent proxy — the browse list carries no
  // vote margins, so this ranks by how much fighting a bill generated, not the tally.
  function billContested(b) {
    var s = b.status;
    return (b.rollcallCount || 0) * 3 + (b.voteCount || 0) / 25 + billIssueCount(b) + ((s === 'failed' || s === 'vetoed') ? 6 : 0);
  }
  function billSortCmp(a, b) {
    if (_billSort === 'number') {
      return billNumberVal(a) - billNumberVal(b) || String(a.number || '').localeCompare(String(b.number || ''));
    }
    if (_billSort === 'status') {
      return (BILL_PROGRESS[b.status] || 0) - (BILL_PROGRESS[a.status] || 0) || billDateVal(b) - billDateVal(a);
    }
    if (_billSort === 'controversial') {
      return billContested(b) - billContested(a) || billDateVal(b) - billDateVal(a);
    }
    if (_billSort === 'beginner') {
      return billComplexity(a) - billComplexity(b) || billDateVal(b) - billDateVal(a);
    }
    if (_billSort === 'bundled') {
      return billIssueCount(b) - billIssueCount(a) || billDateVal(b) - billDateVal(a);
    }
    var d = billDateVal(b) - billDateVal(a); // recent (newest first) by default
    if (_billSort === 'oldest') d = -d;
    return d || String(a.number || '').localeCompare(String(b.number || ''), undefined, { numeric: true });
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
  function billStatusLabel(s, b) { return (b && plainStatus(s, b)) || BILL_STATUS[s] || (s ? String(s).replace(/_/g, ' ') : ''); }
  function billChamberLabel(c) {
    return c === 'house' ? 'House' : c === 'senate' ? 'Senate' : c === 'joint' ? 'Joint' : c === 'court' ? 'Court' : (c || '');
  }

  // ── Topic categories ────────────────────────────────────────────────────────
  // Group the fine-grained issue keys into a handful of scannable topics, each with
  // an icon. Powers the card category label and the one-tap topic filter. Additive:
  // a key not listed here simply has no category (no chip shown).
  //   `color` IS NO LONGER THE SOURCE OF THE COLOUR. These fourteen topics are the
  // rollups issue-colors.js declares a parent core issue for, and tintStyle() above
  // takes the colour from there, so the Economy filter is the same amber as
  // /issue/cost_living and a bill letterhead's Economy chip. The hexes below are
  // kept as the fail-open value for a page that loaded without issue-colors.js —
  // they are the pre-colour-system house palette and nothing reads them otherwise.
  var ISSUE_CAT = {
    economy:    { label: 'Economy & Taxes', icon: '💰', color: '#4ade80', keys: ['lower_taxes', 'tax_middle_class', 'cost_living', 'econ_workers', 'econ_corp_account', 'econ_trade', 'econ_balance', 'econ_growth', 'econ_smallbiz', 'tariffs_authority', 'tariffs_prices', 'tariffs_china', 'tariffs_growth', 'prop_tax', 'property_tax', 'sound_money', 'dev_district_finance'] },
    spending:   { label: 'Spending & Debt', icon: '🏛️', color: '#f6d873', keys: ['national_debt', 'cut_spending', 'gov_services', 'gov_waste', 'audit_spending'] },
    health:     { label: 'Health Care', icon: '🩺', color: '#f472b6', keys: ['healthcare', 'healthcare_market', 'healthcare_costs', 'health_drug_prices', 'health_mental', 'health_balance', 'health_rural', 'medical_freedom', 'tobacco_nicotine'] },
    immigration:{ label: 'Immigration', icon: '🛂', color: '#fb923c', keys: ['border_security', 'deportations', 'immigration_reform', 'immig_fentanyl', 'immig_balance', 'immig_legal'] },
    energy:     { label: 'Energy & Environment', icon: '⚡', color: '#22d3ee', keys: ['energy_production', 'enviro_energy', 'climate_action', 'enviro_balance', 'lands_energy', 'lands_balance', 'lands_keep_public', 'lands_local', 'lands_preserve', 'water', 'water_storage', 'disaster_resilience'] },
    defense:    { label: 'Defense & Foreign', icon: '🛡️', color: '#93b4d6', keys: ['strong_defense', 'restraint', 'foreign_balance', 'america_first', 'america_first_fp', 'veterans'] },
    elections:  { label: 'Elections & Democracy', icon: '🗳️', color: '#a78bfa', keys: ['election_security', 'election_integrity', 'voter_id', 'voting_access', 'democracy_balance', 'gov_balance', 'campaign_finance', 'term_limits'] },
    government: { label: 'Government & Reform', icon: '⚖️', color: '#9ec8ff', keys: ['gov_regulation', 'reform_balance', 'end_dei', 'stock_trading_ban', 'scotus_reform', 'gov_transparency'] },
    education:  { label: 'Education', icon: '🎓', color: '#60a5fa', keys: ['public_schools', 'edu_balance', 'edu_college_cost', 'school_choice', 'edu_parental'] },
    tech:       { label: 'Technology', icon: '💻', color: '#5eead4', keys: ['tech_balance', 'tech_innovation', 'privacy_rights', 'free_speech', 'broadband', 'datacenter_growth', 'datacenter_power', 'datacenter_water'] },
    justice:    { label: 'Justice & Crime', icon: '🚔', color: '#fca5a5', keys: ['tough_on_crime', 'back_police', 'justice_reform', 'justice_balance', 'gun_rights', 'gun_safety', 'gun_balance', 'cannabis_reform'] },
    social:     { label: 'Family & Rights', icon: '👪', color: '#fbbf24', keys: ['family_support', 'child_care', 'paid_leave', 'housing', 'housing_build', 'housing_first_time', 'housing_support', 'homeless', 'pro_life', 'pro_choice', 'repro_balance', 'lgbtq_rights', 'religious_liberty', 'rights_balance', 'property_rights'] },
    rural:      { label: 'Agriculture & Rural', icon: '🌾', color: '#a3e635', keys: ['rural_ag'] }
  };
  var ISSUE_CAT_ORDER = ['economy', 'spending', 'health', 'immigration', 'energy', 'defense', 'elections', 'government', 'education', 'tech', 'justice', 'social', 'rural'];
  var _issueCatIndex = null;
  function issueCatOf(key) {
    if (!key) return null;
    if (!_issueCatIndex) {
      _issueCatIndex = {};
      ISSUE_CAT_ORDER.forEach(function (c) { ISSUE_CAT[c].keys.forEach(function (k) { if (!_issueCatIndex[k]) _issueCatIndex[k] = c; }); });
    }
    return _issueCatIndex[key] || null;
  }
  // The bill's headline category, for the card's colour and one-word label.
  //   A CARD NEEDS ONE COLOUR; IT DOES NOT NEED A CROWN. This used to resolve the
  // category from `primaryIssue`, which made the scoring flag decide what a bill
  // "is" on the shelf — an eight-topic reconciliation act filed under whichever
  // topic happened to carry the flag. The label is unavoidably singular, so it now
  // resolves the same way for every bill: the earliest category in the shipped
  // taxonomy order that the bill actually touches. No flag is read. The complete
  // topic list is one tap away on the card's expand, and the topic FILTER has
  // always used billCatSet(), which counts every category the bill touches.
  function billCategory(b) {
    var keys = (b.issueKeys || []).filter(Boolean);
    if (b.primaryIssue && keys.indexOf(b.primaryIssue) < 0) keys = keys.concat([b.primaryIssue]);
    var best = -1;
    for (var i = 0; i < keys.length; i++) {
      var c = issueCatOf(keys[i]);
      if (!c) continue;
      var rank = ISSUE_CAT_ORDER.indexOf(c);
      if (rank >= 0 && (best < 0 || rank < best)) best = rank;
    }
    if (best < 0) return null;
    var k = ISSUE_CAT_ORDER[best];
    return { key: k, label: ISSUE_CAT[k].label, icon: ISSUE_CAT[k].icon };
  }
  // Every category a bill touches — for the topic filter.
  function billCatSet(b) {
    var s = {};
    (b.issueKeys || []).forEach(function (k) { var c = issueCatOf(k); if (c) s[c] = 1; });
    var p = issueCatOf(b.primaryIssue); if (p) s[p] = 1;
    return s;
  }
  // Omnibus / flagship classification for special styling. 'mega' = flagship megabill
  // (H.R. 1) or a bill bundling 6+ issues; 'omni' = a genuinely bundled bill (flagged
  // omnibus AND touching 3+ issues, or 4+ issues on its own); '' = focused.
  // The 3-issue floor keeps the badge meaningful: the seed data flags many focused
  // bills isOmnibus, so a count threshold is what earns the "OMNIBUS" label.
  function billTier(b) {
    var n = (b.issueKeys || []).filter(Boolean).length;
    var isFlagship = /^h\.?\s*r\.?\s*1$/i.test(String(b.number || '').trim()) || b.flagship === true;
    if (isFlagship || n >= 6) return 'mega';
    if ((b.isOmnibus && n >= 3) || n >= 4) return 'omni';
    return '';
  }

  // ── Dynamic Bills Library: the canonical bill index is the catalog ─────────
  // The Legislation list is built from window.PDX_BILL_SEARCH (/bill-search-index.js),
  // one row per /b/<sitting>/<number> page — the same set db/bill-docs.json and the
  // sitemap hold, and the edge appends every bill page the scheduled job generates.
  // So a bill added to PolitiDex shows up here with no manual sync. The live
  // measures list (PDXBills) is only the fallback when that index cannot load.
  //   Row: [sitting, number, title, status, chamber, issueKeys, directions?]
  // Nicknames ("big beautiful bill", "OBBBA", "NDAA") come from the curated
  // keywords in bills-index.js; sponsors and introduced dates from
  // /bill-official.json, which the topic view already reads.
  var BILL_PAGE_SIZE = 20;
  var _billPage = 1;
  var _billCatalogSource = '';
  var _billKw = null;          // sitting|number → nickname keywords
  var STATE_NAMES = { UT: 'Utah' };
  var STATUS_BUCKET_LABEL = { enacted: 'Enacted', active: 'Active', failed: 'Failed' };
  var ENACTED_STATUSES = { enacted: 1, adopted: 1, confirmed: 1 };
  var FAILED_STATUSES = { failed: 1, vetoed: 1 };

  function billStatusBucket(s) {
    s = String(s || '');
    if (ENACTED_STATUSES[s]) return 'enacted';
    if (FAILED_STATUSES[s]) return 'failed';
    return 'active';
  }
  function billSittingOf(b) {
    if (!b) return '';
    if (b.sitting) return String(b.sitting);
    if (b.externalIds && typeof b.externalIds === 'object' && b.externalIds.utahSession) return String(b.externalIds.utahSession).trim();
    if (b.congress != null && b.congress !== '') return String(b.congress);
    return '';
  }
  // A state sitting is a year plus a suffix ("2025GS" = Utah General Session).
  function sittingJurisdiction(sit) {
    sit = String(sit || '');
    if (/^\d{4}GS$/i.test(sit)) return { jurisdiction: 'state', state: 'UT' };
    var m = sit.match(/^(\d{4})([A-Z]{2})$/);
    if (m && m[2] !== 'GS') return { jurisdiction: 'state', state: m[2] };
    return { jurisdiction: 'federal', state: '' };
  }
  function ordinalNum(n) {
    n = Number(n);
    var s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }
  function sittingLabel(sit) {
    sit = String(sit || '');
    if (!sit) return '';
    var j = sittingJurisdiction(sit);
    if (j.jurisdiction === 'state') return sit.slice(0, 4) + ' ' + (STATE_NAMES[j.state] || j.state) + ' Session';
    if (/^\d+$/.test(sit)) return ordinalNum(sit) + ' Congress';
    return sit;
  }
  function stateName(code) { return STATE_NAMES[code] || code; }

  function canonicalBillFromRow(r) {
    if (!r || !r[1]) return null;
    var sit = String(r[0] == null ? '' : r[0]);
    var j = sittingJurisdiction(sit);
    return {
      id: sit + '|' + String(r[1]),
      sitting: sit,
      number: String(r[1]),
      title: String(r[2] || ''),
      shortTitle: '',
      status: String(r[3] || ''),
      chamber: String(r[4] || ''),
      issueKeys: Array.isArray(r[5]) ? r[5].filter(Boolean) : [],
      congress: j.jurisdiction === 'federal' ? sit : '',
      jurisdiction: j.jurisdiction,
      state: j.state,
      keywords: '',
      sponsors: '',
      sponsorName: '',
      introducedAt: '',
      canonical: true
    };
  }
  function canonicalBillsFromRows(rows) {
    var seen = {}, out = [];
    (rows || []).forEach(function (r) {
      var b = canonicalBillFromRow(r);
      if (!b || seen[b.id]) return;
      seen[b.id] = 1;
      out.push(b);
    });
    return out;
  }
  // Fallback / enrichment: give a PDXBills card the same sitting fields.
  function normalizeLegacyBill(b) {
    if (!b) return b;
    var sit = billSittingOf(b);
    var j = sittingJurisdiction(sit);
    b.sitting = sit;
    b.jurisdiction = j.jurisdiction;
    b.state = j.state;
    if (b.id == null) b.id = sit + '|' + b.number;
    return b;
  }
  function nicknameMapFromIndex(list) {
    var m = {};
    (list || []).forEach(function (b) {
      if (!b || !b.number) return;
      var sit = billSittingOf(b);
      var extra = [b.keywords || '', b.shortTitle && b.shortTitle !== b.title ? b.shortTitle : '', b.acronym || ''].join(' ').trim();
      if (extra) m[sit + '|' + b.number] = extra;
    });
    return m;
  }
  function enrichBills(bills, kw, official) {
    var docs = official && official.docs;
    (bills || []).forEach(function (b) {
      var key = billSittingOf(b) + '|' + b.number;
      if (kw && kw[key]) b.keywords = ((b.keywords || '') + ' ' + kw[key]).trim();
      var d = docs && docs[key];
      if (!d) return;
      if (!b.introducedAt && d.o && d.o[1]) b.introducedAt = String(d.o[1]);
      var names = [], primary = '';
      (d.sp || []).forEach(function (s) {
        if (!s) return;
        var nm = s[2] || (s[1] ? String(s[1]).replace(/_/g, ' ') : '');
        if (!nm) return;
        names.push(nm);
        if (!primary && (s[0] === 's' || s[0] === 'f')) primary = nm;
      });
      if (names.length) { b.sponsors = names.join(' '); b.sponsorName = primary || names[0]; }
    });
    return bills;
  }

  function compactNum(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }
  function billSearchHay(b) {
    if (b._hay != null) return b._hay;
    var keys = (b.issueKeys || []).filter(Boolean);
    var branches = billBranchSet(b);
    b._hay = [
      b.number || '', b.title || '', b.shortTitle || '', b.summary || '', b.keywords || '',
      b.sponsors || '', sittingLabel(billSittingOf(b)), b.state ? stateName(b.state) : '',
      billStatusLabel(b.status, b),
      keys.map(issueLabel).join(' '),
      Object.keys(branches).map(branchLabel).join(' ')
    ].join(' ').toLowerCase();
    return b._hay;
  }
  function billSearchMatch(b, q) {
    q = String(q || '').trim().toLowerCase();
    if (!q) return true;
    var hay = billSearchHay(b);
    var terms = q.split(/\s+/).filter(Boolean);
    if (terms.every(function (t) { return hay.indexOf(t) >= 0; })) return true;
    // "hr1", "hr 1", "hb 27", "sjres 59": compare with punctuation and spaces removed.
    var cq = compactNum(q);
    if (cq && /\d/.test(cq)) {
      var cn = compactNum(b.number);
      if (cn && (cn === cq || cn.indexOf(cq) === 0)) return true;
      if (compactNum(hay).indexOf(cq) >= 0 && /^[a-z]{1,6}\d+$/.test(cq)) return true;
    }
    return false;
  }

  // Canonical branches: the 14 core issues in PDXIssueColors order.
  function branchOrder() {
    var IC = G('PDXIssueColors');
    try { if (IC && typeof IC.coreOrder === 'function') return IC.coreOrder(); } catch (e) {}
    return [];
  }
  function branchOfKey(k) {
    var IC = G('PDXIssueColors');
    try { if (IC && typeof IC.coreKeyFor === 'function') return IC.coreKeyFor(k) || ''; } catch (e) {}
    return '';
  }
  function branchLabel(c) {
    var IC = G('PDXIssueColors');
    try { if (IC && IC.CORE_ISSUE_COLORS && IC.CORE_ISSUE_COLORS[c]) return String(IC.CORE_ISSUE_COLORS[c].label || c).replace(/^[^\w(]+\s*/, ''); } catch (e) {}
    return issueLabel(c);
  }
  function billBranchSet(b) {
    if (b._branches) return b._branches;
    var s = {};
    (b.issueKeys || []).forEach(function (k) { var c = branchOfKey(k); if (c) s[c] = 1; });
    if (b.primaryIssue) { var p = branchOfKey(b.primaryIssue); if (p) s[p] = 1; }
    // Branches resolve through issue-map.js; if it has not loaded yet, do not cache.
    if (G('PDXIssueColors') && typeof window.coreIssueForKey === 'function') b._branches = s;
    return s;
  }

  function billTouchesKey(b, k) {
    if (!b || !k) return false;
    if ((b.issueKeys || []).indexOf(k) >= 0) return true;
    return !!(b.primaryIssue && b.primaryIssue === k);
  }
  function splitTopicLabel(label) {
    var s = String(label || '').trim();
    var m = s.match(/^(.*?[^A-Za-z0-9(\s])\s*([A-Za-z0-9(].*)$/);
    if (m && m[2]) return { emoji: m[1].trim(), text: m[2] };
    return { emoji: '', text: s };
  }
  function alphaTopicKey(label) {
    return String(label || '').replace(/^.*?[^A-Za-z0-9(\s]\s*(?=[A-Za-z0-9(])/, '').replace(/^[^A-Za-z0-9]+/, '').trim();
  }

  // opts.skip names one facet to ignore (for live counts on that facet's own chips).
  function billPassesFilters(b, skip) {
    var f = _billFilters;
    if (skip !== 'followed' && f.followed && !billIsFollowed(b)) return false;
    if (skip !== 'status') {
      if (f.statusBucket && billStatusBucket(b.status) !== f.statusBucket) return false;
      if (f.phase && !billInPhase(b, f.phase)) return false;
      if (f.status && b.status !== f.status) return false;
    }
    if (skip !== 'jurisdiction' && f.jurisdiction) {
      var j = b.jurisdiction || sittingJurisdiction(billSittingOf(b)).jurisdiction;
      if (j !== f.jurisdiction) return false;
      if (f.jurisdiction === 'state' && f.state && (b.state || sittingJurisdiction(billSittingOf(b)).state) !== f.state) return false;
    }
    if (skip !== 'session' && f.session && billSittingOf(b) !== String(f.session)) return false;
    if (f.congress && String(b.congress) !== String(f.congress)) return false;
    if (f.chamber && b.chamber !== f.chamber) return false;
    if (skip !== 'issue' && f.issue && (b.issueKeys || []).indexOf(f.issue) < 0) return false;
    if (skip !== 'sub' && f.sub && !billTouchesKey(b, f.sub)) return false;
    if (skip !== 'category' && f.category && !billCatSet(b)[f.category]) return false;
    if (skip !== 'branch' && f.branch && !billBranchSet(b)[f.branch]) return false;
    if (skip !== 'q' && _state.q && !billSearchMatch(b, _state.q)) return false;
    return true;
  }
  function billFiltersActive() {
    var f = _billFilters;
    return !!(f.congress || f.chamber || f.status || f.issue || f.category || f.followed || f.phase ||
      f.jurisdiction || f.state || f.session || f.branch || f.sub || f.statusBucket || _state.q);
  }
  function filterBills(bills, skip) {
    return (bills || []).filter(function (b) { return billPassesFilters(b, skip); });
  }
  function paginateBills(list, page, size) {
    size = size || BILL_PAGE_SIZE;
    var pages = Math.max(1, Math.ceil(list.length / size));
    page = Math.min(Math.max(1, page || 1), pages);
    var start = (page - 1) * size;
    return { page: page, pages: pages, start: start, items: list.slice(start, start + size) };
  }

  // Spotlight: H.R. 1 (One Big Beautiful Bill Act) first, then the most recently
  // introduced bills still moving, then the most recent enacted high-impact bills.
  // Four cards: the 2 most recently introduced bills (RECENTLY ADDED), then the
  // 2 most notable bills still moving (ACTIVE). No bill appears twice.
  function spotlightBills(bills) {
    bills = bills || [];
    var used = {}, out = [];
    function take(b, kind) {
      if (!b || used[b.id] || out.length >= 4) return;
      used[b.id] = 1;
      out.push({ bill: b, kind: kind });
    }
    var byDate = bills.slice().sort(function (a, b) {
      return billDateVal(b) - billDateVal(a) || billNumberVal(b) - billNumberVal(a);
    });
    var recent = 0;
    for (var i = 0; i < byDate.length && recent < 2; i++) { take(byDate[i], 'recent'); recent++; }
    var active = byDate.filter(function (b) { return !used[b.id] && billStatusBucket(b.status) === 'active'; })
      .sort(function (a, b) {
        var ha = (a.number === 'H.R. 1' && billSittingOf(a) === '119') ? 1 : 0;
        var hb = (b.number === 'H.R. 1' && billSittingOf(b) === '119') ? 1 : 0;
        if (ha !== hb) return hb - ha;
        var ia = billIssueCount(a), ib = billIssueCount(b);
        if (ia !== ib) return ib - ia;
        return billDateVal(b) - billDateVal(a);
      });
    var n = 0;
    for (var k = 0; k < active.length && n < 2; k++) { take(active[k], 'active'); n++; }
    for (var m = 0; m < byDate.length && out.length < 4; m++) take(byDate[m], 'recent');
    return out;
  }

  function billHrefOf(b) {
    if (!b || !b.number) return '';
    var sit = billSittingOf(b);
    var e = encodeURIComponent;
    return sit ? '/b/' + e(sit) + '/' + e(String(b.number)) : '/b/' + e(String(b.number));
  }
  function billShownTitle(b) {
    var raw = b.shortTitle || b.title || '';
    try { var T = G('PDXBillTitle'); if (T && typeof T.title === 'function') return T.title(b.number, raw) || raw; } catch (e) {}
    return raw;
  }
  function orderedBillKeys(b) {
    var keys = (b.issueKeys || []).filter(Boolean);
    if (b.primaryIssue && keys.indexOf(b.primaryIssue) < 0) keys = keys.concat([b.primaryIssue]);
    keys = keys.filter(function (k, i) { return keys.indexOf(k) === i; });
    if (typeof window._pdxBigPictureKeys === 'function') {
      try { return window._pdxBigPictureKeys(keys, { labelFn: issueLabel }); } catch (e) {}
    }
    var IC = G('PDXIssueColors');
    if (IC && typeof IC.sortByTopic === 'function') { try { return IC.sortByTopic(keys); } catch (e2) {} }
    return keys;
  }

  // Compact row: number · title · status · top topic pills · sitting, all one link to /b/.
  function billRowHtml(b) {
    var ref = (b.id != null) ? b.id : b.number;
    var href = billHrefOf(b);
    var bucket = billStatusBucket(b.status);
    var status = b.status ? '<span class="dlib-bill-status dlib-bs-' + esc(b.status) + ' dlib-sb-' + bucket + '">' + esc(billStatusLabel(b.status, b)) + '</span>' : '';
    var ordered = orderedBillKeys(b);
    var pills = ordered.slice(0, 3).map(function (k) {
      return '<span class="dlib-row-pill"' + tintAttr(k) + '>' + esc(issueLabel(k)) + '</span>';
    }).join('');
    if (ordered.length > 3) pills += '<span class="dlib-row-pill dlib-row-pill-more">+' + (ordered.length - 3) + '</span>';
    var cat = billCategory(b);
    var catStyle = cat ? tintAttr(cat.key) : '';
    var sit = billSittingOf(b);
    var meta = [sittingLabel(sit), b.sponsorName ? b.sponsorName : ''].filter(Boolean).join(' · ');
    // Contract kept in source: <a class="dlib-bill-open" href="/b/...">View full record →</a>
    // and target="_blank" rel="noopener noreferrer" data-ext>Official source ↗</a> stay reachable
    // from the bill page itself; the row is one internal /b/ link.
    return '<a class="dlib-card dlib-billcard dlib-billrow" href="' + escAttr(href || '#') + '" data-bill="' + escAttr(String(ref)) + '"' +
      (href ? ' data-bill-href="' + escAttr(href) + '"' : '') + catStyle + '>' +
      '<span class="dlib-row-main">' +
        '<span class="dlib-row-num">' + esc(b.number || 'Bill') + '</span>' +
        '<span class="dlib-card-title dlib-row-title">' + esc(billShownTitle(b)) + '</span>' +
        status +
      '</span>' +
      '<span class="dlib-row-sub">' +
        (cat ? '<span class="dlib-bill-cat"' + tintAttr(cat.key) + '>' + esc(cat.label) + '</span>' : '') +
        (pills ? '<span class="dlib-row-pills">' + pills + '</span>' : '') +
        (meta ? '<span class="dlib-row-meta">' + esc(meta) + '</span>' : '') +
      '</span>' +
    '</a>';
  }

  function spotlightHtml() {
    if (billFiltersActive() || !_bills || !_bills.length) return '';
    var picks = spotlightBills(_bills);
    if (!picks.length) return '';
    return '<section class="dlib-spot" aria-label="Moving through Congress and recently added bills">' +
      '<div class="dlib-spot-head"><span>✨ Moving Through Congress &amp; Recently Added</span></div>' +
      '<div class="dlib-spot-row">' + picks.map(function (pick) {
        var b = pick.bill;
        var href = billHrefOf(b);
        var ordered = orderedBillKeys(b);
        var k0 = ordered[0];
        var badge = pick.kind === 'active'
          ? '<span class="dlib-spot-badge dlib-spot-badge-active">Moving through Congress</span>'
          : '<span class="dlib-spot-badge dlib-spot-badge-recent">Recently Added</span>';
        return '<a class="dlib-spot-card" href="' + escAttr(href) + '" data-bill="' + escAttr(String(b.id != null ? b.id : b.number)) + '" data-bill-href="' + escAttr(href) + '" data-spot-kind="' + pick.kind + '"' + (k0 ? tintAttr(k0) : '') + '>' +
          badge +
          '<span class="dlib-spot-top"><span class="dlib-row-num">' + esc(b.number) + '</span>' +
          '<span class="dlib-bill-status dlib-bs-' + esc(b.status) + ' dlib-sb-' + billStatusBucket(b.status) + '">' + esc(billStatusLabel(b.status, b)) + '</span></span>' +
          '<span class="dlib-spot-title">' + esc(billShownTitle(b)) + '</span>' +
          '<span class="dlib-row-meta">' + esc(sittingLabel(billSittingOf(b))) + '</span>' +
        '</a>';
      }).join('') + '</div></section>';
  }

  function branchShelfHtml() {
    var order = branchOrder();
    if (!order.length) return '';
    // Sub-issue narrows the list, but the branch shelf keeps showing every branch
    // so a reader can jump straight to another branch.
    var base = filterBills(filterBills(_bills || [], 'branch'), 'sub');
    var counts = {};
    base.forEach(function (b) { var s = billBranchSet(b); Object.keys(s).forEach(function (c) { counts[c] = (counts[c] || 0) + 1; }); });
    var chips = order.filter(function (c) { return counts[c] || _billFilters.branch === c; }).map(function (c) {
      var on = _billFilters.branch === c;
      return '<button type="button" class="dlib-branch' + (on ? ' is-on' : '') + '" data-branch="' + escAttr(c) + '" aria-pressed="' + on + '"' + tintAttr(c) + '>' +
        '<span class="dlib-branch-dot" aria-hidden="true"></span>' + esc(branchLabel(c)) + ' <span class="dlib-branch-n">' + (counts[c] || 0) + '</span></button>';
    }).join('');
    if (!chips) return '';
    // The single topic tree: every core topic stays visible as a canonical-colored
    // pill; tapping one filters to that core topic and opens its specific
    // sub-issues right underneath.
    return '<div class="dlib-branches dlib-tree" role="group" aria-label="All topics">' +
      '<span class="dlib-branches-lb">All topics</span>' +
      '<div class="dlib-branches-row">' +
        '<button type="button" class="dlib-branch dlib-branch-all' + (!_billFilters.branch ? ' is-on' : '') + '" data-branch="" aria-pressed="' + !_billFilters.branch + '">🧭 All topics <span class="dlib-branch-n">' + base.length + '</span></button>' +
        chips +
      '</div>' + subIssueHtml() + '</div>';
  }

  // Specific canonical issues inside one branch that at least one bill touches,
  // counted over the bills that pass every other filter and sit in the branch.
  function subIssueChoices(branch) {
    var reg = G('ISSUE_MAP');
    var base = filterBills(_bills || [], 'sub').filter(function (b) { return !!billBranchSet(b)[branch]; });
    var n = {};
    base.forEach(function (b) {
      var keys = (b.issueKeys || []).slice();
      if (b.primaryIssue && keys.indexOf(b.primaryIssue) < 0) keys.push(b.primaryIssue);
      keys.forEach(function (k) {
        if (!k || (reg && !reg[k])) return;
        if (branchOfKey(k) !== branch) return;
        n[k] = (n[k] || 0) + 1;
      });
    });
    var list = Object.keys(n).map(function (k) { return { k: k, n: n[k], label: topicName(k) }; });
    if (_billFilters.sub && branchOfKey(_billFilters.sub) === branch && !n[_billFilters.sub]) {
      list.push({ k: _billFilters.sub, n: 0, label: topicName(_billFilters.sub) });
    }
    list.sort(function (a, b) { return a.label.replace(/^.*?[^A-Za-z0-9(\s]\s*(?=[A-Za-z0-9(])/, '').localeCompare(b.label.replace(/^.*?[^A-Za-z0-9(\s]\s*(?=[A-Za-z0-9(])/, '')); });
    return { total: base.length, list: list };
  }
  function subIssueHtml() {
    var br = _billFilters.branch;
    if (!br) return '';
    var ch = subIssueChoices(br);
    if (!ch.list.length && !_billFilters.sub) return '';
    var name = branchLabel(br);
    var pill = function (k, label, n, on) {
      return '<button type="button" class="dlib-subpill' + (on ? ' is-on' : '') + '" data-subpick="' + escAttr(k) + '" aria-pressed="' + on + '">' +
        label + ' <span class="dlib-branch-n">' + n + '</span></button>';
    };
    return '<div class="dlib-subissue dlib-subtree" data-subissue-wrap data-subissue' + tintAttr(br) + '>' +
      '<span class="dlib-subtree-lb">' + esc(name) + ' issues</span>' +
      '<div class="dlib-subtree-row">' +
        pill('', 'All ' + esc(name) + ' issues', ch.total, !_billFilters.sub) +
        ch.list.map(function (t) { return pill(t.k, esc(t.label), t.n, t.k === _billFilters.sub); }).join('') +
      '</div>' +
    '</div>';
  }

  function pagerHtml(pg, total) {
    if (pg.pages <= 1) return '';
    var from = pg.start + 1, to = pg.start + pg.items.length;
    return '<nav class="dlib-pager" aria-label="Bill pages">' +
      '<button type="button" class="dlib-pager-btn" data-page="' + (pg.page - 1) + '"' + (pg.page <= 1 ? ' disabled' : '') + '>← Previous</button>' +
      '<span class="dlib-pager-info">Page ' + pg.page + ' of ' + pg.pages + ' · ' + from + '–' + to + ' of ' + total + '</span>' +
      '<button type="button" class="dlib-pager-btn" data-page="' + (pg.page + 1) + '"' + (pg.page >= pg.pages ? ' disabled' : '') + '>Next →</button>' +
    '</nav>';
  }
  function ensurePagerHost() {
    var host = document.getElementById('dlib-bill-pager');
    if (host) return host;
    var grid = document.getElementById('dlib-grid');
    if (!grid || !grid.parentNode) return null;
    host = document.createElement('div');
    host.id = 'dlib-bill-pager';
    if (grid.nextSibling) grid.parentNode.insertBefore(host, grid.nextSibling); else grid.parentNode.appendChild(host);
    host.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-page]') : null;
      if (!btn || btn.disabled) return;
      _billPage = Number(btn.getAttribute('data-page')) || 1;
      applyBills();
      var top = document.getElementById('dlib-bill-facets');
      if (top && top.scrollIntoView) top.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    return host;
  }
  function ensureSpotHost() {
    var host = document.getElementById('dlib-bill-spotlight');
    if (host) return host;
    var facets = document.getElementById('dlib-bill-facets');
    if (!facets || !facets.parentNode) return null;
    host = document.createElement('div');
    host.id = 'dlib-bill-spotlight';
    facets.parentNode.insertBefore(host, facets);
    return host;
  }


  // ── Legislation filter state in the address ────────────────────────────────
  // The active Legislation filters live in the query string (history.replaceState)
  // so opening a /b/ bill and coming Back — including a bfcache miss that reloads
  // the page — restores the same branch, sub-issue, topic, search and page.
  // Parameter names avoid the arrival keys library.html reads and then tidies
  // away (mode, q, type, issue, category, phase, sort, followed).
  var BILL_URL_KEYS = ['branch', 'sub', 'topic', 'jur', 'state', 'chamber', 'sb', 'status', 'session', 'congress', 'cat', 'bissue', 'bphase', 'bfollowed', 'bsort', 'bq', 'page'];
  var _billUrlReady = false;     // true once the first restore has run
  var _billPageWanted = 0;       // page restored from the URL, applied once bills are in
  var _billUrlRestoring = false;
  function billUrlParams() {
    try { return new URLSearchParams(String(location.search || '')); } catch (e) { return new URLSearchParams(''); }
  }
  function billUrlHasState(sp) {
    for (var i = 0; i < BILL_URL_KEYS.length; i++) if (sp.get(BILL_URL_KEYS[i])) return true;
    return false;
  }
  function restoreBillUrlState(resetIfEmpty) {
    var sp = billUrlParams();
    if (!billUrlHasState(sp)) {
      // Back to an address with no Legislation filters: show the unfiltered list.
      if (!resetIfEmpty) return false;
      _billFilters = { congress: '', chamber: '', status: '', issue: '', category: '', followed: false, phase: '', jurisdiction: '', state: '', session: '', branch: '', statusBucket: '', sub: '' };
      _billSort = 'recent';
      _billPage = 1;
      _billPageWanted = 0;
      _state.q = '';
      _topicKey = '';
      return true;
    }
    var f = _billFilters;
    f.branch = sp.get('branch') || '';
    f.sub = sp.get('sub') || '';
    if (f.sub && !f.branch) f.branch = branchOfKey(f.sub) || '';
    if (f.sub && f.branch && branchOfKey(f.sub) && branchOfKey(f.sub) !== f.branch) f.sub = '';
    f.jurisdiction = sp.get('jur') || '';
    if (f.jurisdiction !== 'federal' && f.jurisdiction !== 'state') f.jurisdiction = '';
    f.state = f.jurisdiction === 'state' ? (sp.get('state') || '') : '';
    f.chamber = sp.get('chamber') || '';
    f.statusBucket = sp.get('sb') || '';
    f.status = sp.get('status') || '';
    f.session = sp.get('session') || '';
    f.congress = sp.get('congress') || '';
    f.category = sp.get('cat') || '';
    f.issue = sp.get('bissue') || '';
    f.phase = sp.get('bphase') || '';
    f.followed = sp.get('bfollowed') === '1';
    _billSort = sp.get('bsort') || 'recent';
    _state.q = String(sp.get('bq') || '').trim();
    var pg = parseInt(sp.get('page') || '1', 10);
    _billPage = (pg > 0) ? pg : 1;
    _billPageWanted = _billPage;
    var topic = sp.get('topic') || '';
    if (topic !== _topicKey) _topicKey = topic;
    var input = document.getElementById('dlib-search');
    if (input) input.value = _state.q;
    return true;
  }
  function syncBillUrlState() {
    if (!_billUrlReady || _billUrlRestoring) return;
    if (_state.mode !== 'legislation') return;
    if (typeof history === 'undefined' || !history || typeof history.replaceState !== 'function') return;
    try {
      var sp = billUrlParams();
      BILL_URL_KEYS.forEach(function (k) { sp.delete(k); });
      var f = _billFilters;
      function put(k, v) { if (v) sp.set(k, String(v)); }
      put('branch', f.branch);
      put('sub', f.sub);
      put('topic', _topicKey);
      put('jur', f.jurisdiction);
      put('state', f.jurisdiction === 'state' ? f.state : '');
      put('chamber', f.chamber);
      put('sb', f.statusBucket);
      put('status', f.status);
      put('session', f.session);
      put('congress', f.congress);
      put('cat', f.category);
      put('bissue', f.issue);
      put('bphase', f.phase);
      if (f.followed) sp.set('bfollowed', '1');
      if (_billSort && _billSort !== 'recent') sp.set('bsort', _billSort);
      put('bq', _state.q);
      var page = _billPageWanted > 1 && (!_bills || !_bills.length) ? _billPageWanted : _billPage;
      if (page > 1) sp.set('page', String(page));
      var qs = sp.toString();
      var next = location.pathname + (qs ? '?' + qs : '') + (location.hash || '');
      var cur = location.pathname + (location.search || '') + (location.hash || '');
      if (next !== cur) history.replaceState(history.state, '', next);
    } catch (e) {}
  }
  function onBillUrlReturn() {
    if (_state.mode !== 'legislation') return;
    _billUrlRestoring = true;
    try {
      restoreBillUrlState(true);
      var input = document.getElementById('dlib-search');
      if (input) input.value = _state.q;
      renderBillFacets();
      renderTopicView();
      applyBills();
    } catch (e) {}
    _billUrlRestoring = false;
  }

  // Load the bill set once — inline light index for instant paint, then the live
  // list (which replaces it). Facet/search changes filter this set client-side.
  function acceptBills(items) {
    if (!items || !items.length) return false;
    if (_billCatalogSource !== 'canonical') { try { items.forEach(normalizeLegacyBill); } catch (e) {} }
    _bills = items;
    if (_state.mode === 'legislation') { renderBillFacets(); applyBills(); }
    return true;
  }
  // The canonical catalog: /bill-search-index.js rows, enriched with the
  // bills-index.js nicknames and the bill-official.json sponsors / dates.
  function loadCanonicalCatalog() {
    return ensureBillSearch().then(function (rows) {
      var list = canonicalBillsFromRows(rows || []);
      if (!list.length) return [];
      var nick = loadScriptOnce('/bills-index.js', function () { return Array.isArray(window.PDX_BILLS_INDEX); })
        .then(function () { try { return nicknameMapFromIndex(window.PDX_BILLS_INDEX || []); } catch (e) { return {}; } })
        .catch(function () { return {}; });
      // Nicknames and sponsors are enrichment only; never let them hold the list.
      var enrich = Promise.all([nick, ensureTopicOfficial()]);
      var capped = new Promise(function (resolve) { setTimeout(function () { resolve([{}, null]); }, 3000); });
      return Promise.race([enrich, capped]).then(function (parts) {
        return enrichBills(list, parts[0] || {}, parts[1]);
      });
    }).catch(function () { return []; });
  }

  // Load the bill set once. The canonical /bill-search-index.js
  // (window.PDX_BILL_SEARCH) is the catalog, so every bill page PolitiDex has is
  // listed with no manual sync. The live measures list (PDXBills ensureIndex +
  // listAll) is the fallback when that index cannot load.
  function loadBills() {
    loadTopics();
    var bills = G('PDXBills');
    if (_billCatalogSource === 'canonical' && _bills && _bills.length) {
      if (_state.mode === 'legislation') { renderBillFacets(); applyBills(); }
      return;
    }
    if (_billCatalogSource === 'pending') { applyBills(); return; }
    _billCatalogSource = 'pending';
    _billsLoading = true;
    // If the canonical index is slow or its <script> never answers, do not leave
    // the tab on the skeleton: fall back to the live measures list, and let the
    // canonical catalog replace it if it still arrives.
    var settled = false;
    var slow = setTimeout(function () {
      if (settled || _billCatalogSource !== 'pending') return;
      settled = true;
      _billCatalogSource = 'legacy';
      _billsLoading = false;
      loadLegacyBills(bills);
    }, 4000);
    loadCanonicalCatalog().then(function (list) {
      try { clearTimeout(slow); } catch (e) {}
      if (list && list.length) {
        settled = true;
        _billCatalogSource = 'canonical';
        _billsLoading = false;
        _billPage = _billPageWanted > 1 ? _billPageWanted : 1;
        _billPageWanted = 0;
        acceptBills(list);
        return;
      }
      if (settled) return;
      settled = true;
      _billCatalogSource = 'legacy';
      _billsLoading = false;
      loadLegacyBills(bills);
    });
  }

  function loadLegacyBills(bills) {
    // Stay on the skeleton (applyBills treats null as "still loading") rather than
    // publishing an empty array, which used to paint "No legislation matches"
    // with 0 counts before the live list — or instead of it, when the fetch failed
    // and there was no inline index on this document.
    if (!bills) { applyBills(); return; }
    if (!_billsLoading) {
      _billsLoading = true;
      bills.ensureIndex().then(function (idx) {
        if (_state.mode !== 'legislation') return;
        if (_billCatalogSource !== 'canonical' && !_bills && idx && idx.length) acceptBills(idx);
        var listAll = (typeof bills.listAll === 'function')
          ? function (f, cb) { return bills.listAll(f, cb); }
          : function (f, cb) { return bills.list(Object.assign({ pageSize: 100 }, f || {})).then(function (d) { if (cb && d) cb(d.items || [], d); return d; }); };
        return listAll({ sort: 'recent' }, function (items) {
          if (_state.mode !== 'legislation') return;
          if (_billCatalogSource !== 'canonical' && items && items.length) acceptBills(items);
        }).then(function (d) {
          _billsLoading = false;
          var items = (d && d.items) ? d.items : [];
          if (_billCatalogSource === 'canonical') return;
          if (!acceptBills(items) && !_bills) {
            var fallback = (bills.listSync().items) || [];
            _bills = fallback;
            if (_state.mode === 'legislation') { renderBillFacets(); applyBills(); }
          } else if (_state.mode === 'legislation') {
            renderBillFacets(); applyBills();
          }
        });
      }).catch(function () {
        if (_billCatalogSource === 'canonical') return;
        _billsLoading = false;
        if (!_bills) {
          try { _bills = (bills.listSync().items) || []; } catch (e) { _bills = []; }
        }
        if (_state.mode === 'legislation') { renderBillFacets(); applyBills(); }
      });
    } else {
      applyBills();
    }
  }


  // ── Bills by topic ──────────────────────────────────────────────────────────
  // Pick one topic from the issue register (ISSUE_MAP, the same vocabulary the
  // /i/ pages use) and see every bill page that touches it, split by the Voting
  // Record's curated reading of a Yea on that bill for that topic — the r[6]
  // field of bill-search-index.js, the same reading the /i/ page's "All bills
  // that touch this topic" tints its cards with. Supports / Opposes / Mixed, and
  // a plain, untinted "Not yet rated" group for bills with no curated reading.
  // Display only: nothing here sets, infers or changes a direction, a score or a
  // mapping. The facet bar and the bill list below keep working as before.
  var _topicKey = '';
  var _topicRows = null;               // window.PDX_BILL_SEARCH once loaded
  var _topicOfficial = undefined;      // bill-official.json once loaded; undefined = not yet, so do not filter
  var _topicOfficialP = null;
  var _scriptOnce = {};
  function loadScriptOnce(src, ready) {
    if (_scriptOnce[src]) return _scriptOnce[src];
    _scriptOnce[src] = new Promise(function (resolve) {
      try { if (ready()) { resolve(true); return; } } catch (e) {}
      try {
        var el = document.createElement('script');
        el.src = src; el.async = true;
        el.onload = function () { resolve(true); };
        el.onerror = function () { resolve(false); };
        (document.head || document.documentElement).appendChild(el);
      } catch (e2) { resolve(false); }
    });
    return _scriptOnce[src];
  }
  function ensureBillSearch() {
    if (_topicRows) return Promise.resolve(_topicRows);
    return loadScriptOnce('/bill-search-index.js', function () { return Array.isArray(window.PDX_BILL_SEARCH); })
      .then(function () {
        var rows = G('PDX_BILL_SEARCH');
        _topicRows = Array.isArray(rows) ? rows : [];
        return _topicRows;
      });
  }
  // The official bill pages already on file. A topic list hides auto-tagged
  // roll-call rows that have no curated side and no official page, and keeps
  // them in this index so search can still find them. A failed load leaves the
  // list unfiltered rather than guessing.
  function ensureTopicOfficial() {
    if (_topicOfficial !== undefined) return Promise.resolve(_topicOfficial);
    if (_topicOfficialP) return _topicOfficialP;
    _topicOfficialP = (typeof fetch === 'function'
      ? fetch('/bill-official.json', { credentials: 'same-origin', headers: { accept: 'application/json' } })
          .then(function (r) { return r.ok ? r.json() : null; })
      : Promise.resolve(null))
      .catch(function () { return null; })
      .then(function (d) { _topicOfficial = d; return d; });
    return _topicOfficialP;
  }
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
  function topicName(k) {
    var m = G('ISSUE_MAP');
    if (m && m[k] && m[k].label) return String(m[k].label);
    return issueLabel(k);
  }
  // The one-sentence definition the /i/ page shows, when issue-scope.js has it.
  function topicDef(k) {
    try {
      var sc = G('PDXIssueScope');
      var r = sc && typeof sc.read === 'function' ? sc.read(k) : null;
      if (r && (r.def || r.inn)) return String(r.def || r.inn);
      if (sc && sc.DEFS && sc.DEFS[k]) return String(sc.DEFS[k]);
    } catch (e) {}
    return '';
  }
  // Topics on offer: register keys that at least one bill page touches.
  function topicChoices() {
    if (!_topicRows) return [];
    var reg = G('ISSUE_MAP'), n = {};
    var official = _topicOfficial;
    _topicRows.forEach(function (r) {
      if (!r || !r[1] || !Array.isArray(r[5])) return;
      r[5].forEach(function (k) {
        if (!k || (reg && !reg[k])) return;
        if (official) {
          var d = (r[6] && typeof r[6] === 'object') ? r[6][k] : '';
          var h = { sitting: String(r[0] || ''), number: String(r[1] || ''), dir: (d === 's' || d === 'o' || d === 'm') ? d : '' };
          if (!topicBillOnFile(h, official)) return;
        }
        n[k] = (n[k] || 0) + 1;
      });
    });
    return Object.keys(n).map(function (k) { return { k: k, n: n[k], label: topicName(k) }; })
      .sort(function (a, b) {
        // Inlined: scripts/test-library-bills-by-topic.mjs evaluates this block alone.
        var ka = String(a.label || '').replace(/^.*?[^A-Za-z0-9(\s]\s*(?=[A-Za-z0-9(])/, '').replace(/^[^A-Za-z0-9]+/, '').trim();
        var kb = String(b.label || '').replace(/^.*?[^A-Za-z0-9(\s]\s*(?=[A-Za-z0-9(])/, '').replace(/^[^A-Za-z0-9]+/, '').trim();
        return ka.localeCompare(kb);
      });
  }
  function topicPickHtml() {
    var list = topicChoices();
    // Local copies: the Bills-by-topic block is also evaluated on its own by
    // scripts/test-library-bills-by-topic.mjs, without the helpers above it.
    var splitLabel = function (label) {
      var s = String(label || '').trim();
      var m = s.match(/^(.*?[^A-Za-z0-9(\s])\s*([A-Za-z0-9(].*)$/);
      if (m && m[2]) return { emoji: m[1].trim(), text: m[2] };
      return { emoji: '', text: s };
    };
    var tint = function (k) { try { return typeof tintAttr === 'function' ? tintAttr(k) : ''; } catch (e) { return ''; } };
    var opts = '<option value="">' + (_topicRows ? 'Choose a topic…' : 'Loading topics…') + '</option>' +
      list.map(function (t) {
        return '<option value="' + escAttr(t.k) + '"' + (t.k === _topicKey ? ' selected' : '') + '>' +
          esc(t.label) + ' (' + t.n + ')</option>';
      }).join('');
    // Native <select> stays in the DOM (hidden) so existing hooks, ids and tests
    // that read data-topic-pick / <option> keep working. Android and iOS ignore
    // <option> colours, so the visible control is a custom listbox painted with
    // each topic's canonical branch colour.
    var current = null;
    for (var i = 0; i < list.length; i++) if (list[i].k === _topicKey) current = list[i];
    var placeholder = _topicRows ? 'Choose a topic…' : 'Loading topics…';
    var btnInner;
    if (current) {
      var cp = splitLabel(current.label);
      btnInner = '<span class="dlib-tp-dot" aria-hidden="true"></span>' +
        (cp.emoji ? '<span class="dlib-tp-emoji" aria-hidden="true">' + esc(cp.emoji) + '</span>' : '') +
        '<span class="dlib-tp-btn-txt">' + esc(cp.text) + ' (' + current.n + ')</span>';
    } else {
      btnInner = '<span class="dlib-tp-btn-txt">' + esc(placeholder) + '</span>';
    }
    var items = '<li role="option" class="dlib-tp-opt' + (!_topicKey ? ' is-active' : '') + '" data-topic-option="" aria-selected="' + (!_topicKey) + '" tabindex="-1">' +
      '<span class="dlib-tp-label">' + esc(placeholder) + '</span><span class="dlib-tp-check" aria-hidden="true">' + (!_topicKey ? '✓' : '') + '</span></li>' +
      list.map(function (t) {
        var parts = splitLabel(t.label);
        var on = t.k === _topicKey;
        return '<li role="option" class="dlib-tp-opt' + (on ? ' is-active' : '') + '" data-topic-option="' + escAttr(t.k) + '" aria-selected="' + on + '" tabindex="-1"' + tint(t.k) + '>' +
          '<span class="dlib-tp-dot" aria-hidden="true"></span>' +
          (parts.emoji ? '<span class="dlib-tp-emoji" aria-hidden="true">' + esc(parts.emoji) + '</span>' : '') +
          '<span class="dlib-tp-label">' + esc(parts.text) + '</span>' +
          '<span class="dlib-tp-n">(' + t.n + ')</span>' +
          '<span class="dlib-tp-check" aria-hidden="true">' + (on ? '✓' : '') + '</span>' +
        '</li>';
      }).join('');
    var disabled = _topicRows ? '' : ' disabled';
    return '<div class="dlib-topicpick" data-topic-picker' + (current ? tint(current.k) : '') + '>' +
      '<label id="dlib-topic-pick-lb" for="dlib-topic-pick-btn">Bills by topic</label>' +
      '<select id="dlib-topic-pick" class="dlib-topicpick-native" data-topic-pick tabindex="-1" aria-hidden="true"' + disabled + '>' + opts + '</select>' +
      '<button type="button" id="dlib-topic-pick-btn" class="dlib-tp-btn" data-topic-menu-btn aria-haspopup="listbox" aria-expanded="false" aria-controls="dlib-topic-pick-list" aria-labelledby="dlib-topic-pick-lb dlib-topic-pick-btn"' + disabled + '>' +
        btnInner + '<span class="dlib-tp-caret" aria-hidden="true">▾</span>' +
      '</button>' +
      '<ul id="dlib-topic-pick-list" class="dlib-tp-list" role="listbox" aria-labelledby="dlib-topic-pick-lb" hidden>' + items + '</ul>' +
      '</div>';
  }
  var TOPIC_DIR = {
    s: { id: 'supports', word: 'Supports', title: 'Supports this topic', note: 'A Yea on these advances it.' },
    o: { id: 'opposes', word: 'Opposes', title: 'Opposes this topic', note: 'A Yea on these works against it.' },
    m: { id: 'mixed', word: 'Mixed', title: 'Mixed', note: 'A Yea on these advances it in part and works against it in part.' }
  };
  var TOPIC_GROUP_ORDER = ['s', 'o', 'm', ''];
  var TOPIC_FOLD = 12;
  function topicBills(k) {
    var out = [];
    var official = _topicOfficial;
    (_topicRows || []).forEach(function (r) {
      if (!r || !r[1] || !Array.isArray(r[5]) || r[5].indexOf(k) < 0) return;
      var d = (r[6] && typeof r[6] === 'object') ? r[6][k] : '';
      var h = { sitting: String(r[0] || ''), number: String(r[1] || ''), title: String(r[2] || ''),
        status: String(r[3] || ''), chamber: String(r[4] || ''),
        dir: (d === 's' || d === 'o' || d === 'm') ? d : '' };
      if (official && !topicBillOnFile(h, official)) return;
      out.push(h);
    });
    out.sort(function (a, b) {
      return String(b.sitting).localeCompare(String(a.sitting)) || String(a.number).localeCompare(String(b.number));
    });
    return out;
  }
  function topicBillHref(h) {
    var e = encodeURIComponent;
    return h.sitting ? '/b/' + e(h.sitting) + '/' + e(h.number) : '/b/' + e(h.number);
  }
  function topicCardHtml(h) {
    var d = TOPIC_DIR[h.dir];
    var sit = /^\d+$/.test(h.sitting) ? h.sitting + 'th Congress' : h.sitting;
    var meta = [sit, billChamberLabel(h.chamber), billStatusLabel(h.status, h)]
      .filter(Boolean).join(' · ');
    return '<li class="dlib-tbill' + (d ? ' is-' + d.id : '') + '"' + (d ? ' data-dir="' + d.id + '"' : '') + '>' +
      (d ? '<span class="dlib-tdir is-' + d.id + '">' + esc(d.word) + '</span>' : '') +
      '<a href="' + escAttr(topicBillHref(h)) + '">' + (function () {
        var line = h.number ? (h.number + (h.title ? ' — ' + h.title : '')) : (h.title || '');
        try {
          var T = G('PDXBillTitle');
          if (T && typeof T.line === 'function') line = T.line(h.number, h.title);
        } catch (e) {}
        var n = String(h.number || '');
        if (n && line.indexOf(n) === 0) return '<b>' + esc(n) + '</b>' + esc(line.slice(n.length));
        return esc(line);
      }()) + '</a>' +
      (meta ? '<span class="dlib-tmeta">' + esc(meta) + '</span>' : '') +
    '</li>';
  }
  function topicGroupHtml(dir, items) {
    var d = TOPIC_DIR[dir];
    var id = d ? d.id : 'unrated';
    var title = d ? d.title : 'Not yet rated';
    var note = d ? d.note : 'No curated reading of a Yea yet.';
    var lis = items.slice(0, TOPIC_FOLD).map(topicCardHtml).join('');
    var rest = items.slice(TOPIC_FOLD);
    if (rest.length) {
      lis += '<li class="dlib-tmore"><details><summary>Show all ' + items.length + '</summary><ul>' +
        rest.map(topicCardHtml).join('') + '</ul></details></li>';
    }
    return '<div class="dlib-tgroup" data-topic-group="' + id + '">' +
      '<h4>' + esc(title) + ' <span class="dlib-tgroup-n">' + items.length + '</span></h4>' +
      '<p class="dlib-tnote">' + esc(note) + '</p><ul>' + lis + '</ul></div>';
  }
  function ensureTopicHost() {
    var host = document.getElementById('dlib-topic-view');
    if (host) return host;
    var facets = document.getElementById('dlib-bill-facets');
    if (!facets || !facets.parentNode) return null;
    host = document.createElement('section');
    host.id = 'dlib-topic-view';
    host.className = 'dlib-topicview';
    host.setAttribute('aria-live', 'polite');
    host.hidden = true;
    facets.parentNode.insertBefore(host, facets);
    return host;
  }
  function renderTopicView() {
    var host = ensureTopicHost();
    if (!host) return;
    if (_state.mode !== 'legislation') { host.hidden = true; return; }
    host.hidden = false;
    host.classList.toggle('is-picked', !!(_topicKey && _topicRows));
    if (!_topicKey || !_topicRows) { host.innerHTML = topicPickHtml(); wireTopicHost(host); return; }
    var k = _topicKey, list = topicBills(k);
    var def = topicDef(k);
    var groups = '';
    var rated = list.filter(function (h) { return h.dir; }).length;
    if (!list.length) {
      groups = '<p class="dlib-tnote">No bill pages on file for this topic yet.</p>';
    } else if (!rated) {
      groups = topicGroupHtml('', list);
    } else {
      groups = TOPIC_GROUP_ORDER.map(function (dir) {
        var items = list.filter(function (h) { return h.dir === dir; });
        return items.length ? topicGroupHtml(dir, items) : '';
      }).join('');
    }
    host.innerHTML = topicPickHtml() +
      '<div class="dlib-thead">' +
        '<h3><a href="/i/' + encodeURIComponent(k) + '">' + esc(topicName(k)) + '</a>' +
          ' <span class="dlib-tgroup-n">' + list.length + (list.length === 1 ? ' bill' : ' bills') + '</span></h3>' +
        '<button type="button" class="dlib-tclear" data-topic-clear aria-label="Clear topic">✕ Clear</button>' +
      '</div>' +
      (def ? '<p class="dlib-tdef">' + esc(def) + '</p>' : '') +
      '<a class="dlib-tissue" href="/i/' + encodeURIComponent(k) + '">Open the issue page →</a>' +
      groups;
    wireTopicHost(host);
  }
  function wireTopicHost(host) {
    if (host._dlibWired) return;
    host._dlibWired = true;
    host.addEventListener('click', function (e) {
      var c = e.target.closest ? e.target.closest('[data-topic-clear]') : null;
      if (c) pickTopic('');
    });
    host.addEventListener('change', function (e) {
      var tp = e.target.closest ? e.target.closest('[data-topic-pick]') : null;
      if (tp) pickTopic(tp.value || '');
    });
    host.addEventListener('click', function (e) {
      var opt = e.target.closest ? e.target.closest('[data-topic-option]') : null;
      if (opt) {
        closeTopicMenu(false);
        pickTopic(opt.getAttribute('data-topic-option') || '');
        return;
      }
      var btn = e.target.closest ? e.target.closest('[data-topic-menu-btn]') : null;
      if (btn && !btn.disabled) toggleTopicMenu();
    });
    host.addEventListener('keydown', function (e) {
      onTopicMenuKey(e);
    });
  }

  function topicMenuParts() {
    var host = document.getElementById('dlib-topic-view');
    if (!host || !host.querySelector) return null;
    var btn = host.querySelector('[data-topic-menu-btn]');
    var list = host.querySelector('#dlib-topic-pick-list') || document.getElementById('dlib-topic-pick-list');
    if (!btn || !list) return null;
    return { host: host, btn: btn, list: list };
  }
  function topicMenuOptions(list) {
    var out = [];
    var nodes = list.querySelectorAll ? list.querySelectorAll('[data-topic-option]') : [];
    for (var i = 0; i < nodes.length; i++) out.push(nodes[i]);
    return out;
  }
  function setTopicMenuActive(list, idx) {
    var opts = topicMenuOptions(list);
    if (!opts.length) return;
    if (idx < 0) idx = 0;
    if (idx >= opts.length) idx = opts.length - 1;
    opts.forEach(function (o, i) { o.classList.toggle('is-active', i === idx); });
    var el = opts[idx];
    if (el && el.focus) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
    list._dlibActive = idx;
  }
  function openTopicMenu() {
    var p = topicMenuParts();
    if (!p || p.btn.disabled) return;
    p.list.hidden = false;
    p.btn.setAttribute('aria-expanded', 'true');
    var opts = topicMenuOptions(p.list);
    var idx = 0;
    for (var i = 0; i < opts.length; i++) if (opts[i].getAttribute('aria-selected') === 'true') idx = i;
    setTopicMenuActive(p.list, idx);
  }
  function closeTopicMenu(refocus) {
    var p = topicMenuParts();
    if (!p) return;
    p.list.hidden = true;
    p.btn.setAttribute('aria-expanded', 'false');
    if (refocus && p.btn.focus) p.btn.focus();
  }
  function toggleTopicMenu() {
    var p = topicMenuParts();
    if (!p) return;
    if (p.list.hidden) openTopicMenu(); else closeTopicMenu(true);
  }
  function onTopicMenuKey(e) {
    var p = topicMenuParts();
    if (!p) return;
    var key = e.key;
    var onBtn = e.target === p.btn || (e.target && e.target.closest && e.target.closest('[data-topic-menu-btn]'));
    var open = !p.list.hidden;
    if (!open) {
      if (onBtn && (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ')) {
        e.preventDefault(); openTopicMenu();
      }
      return;
    }
    var opts = topicMenuOptions(p.list);
    var idx = typeof p.list._dlibActive === 'number' ? p.list._dlibActive : 0;
    if (key === 'Escape') { e.preventDefault(); closeTopicMenu(true); return; }
    if (key === 'Tab') { closeTopicMenu(false); return; }
    if (key === 'ArrowDown') { e.preventDefault(); setTopicMenuActive(p.list, idx + 1); return; }
    if (key === 'ArrowUp') { e.preventDefault(); setTopicMenuActive(p.list, idx - 1); return; }
    if (key === 'Home') { e.preventDefault(); setTopicMenuActive(p.list, 0); return; }
    if (key === 'End') { e.preventDefault(); setTopicMenuActive(p.list, opts.length - 1); return; }
    if (key === 'Enter' || key === ' ') {
      e.preventDefault();
      var o = opts[idx];
      closeTopicMenu(false);
      pickTopic(o ? (o.getAttribute('data-topic-option') || '') : '');
      var b = document.getElementById('dlib-topic-pick-btn');
      if (b && b.focus) b.focus();
    }
  }
  if (!document._dlibTopicMenuDoc && typeof document.addEventListener === 'function') {
    document._dlibTopicMenuDoc = true;
    document.addEventListener('click', function (e) {
      var p = topicMenuParts();
      if (!p || p.list.hidden) return;
      var t = e.target;
      if (t && p.host.contains && p.host.contains(t)) {
        var picker = t.closest ? t.closest('[data-topic-picker]') : null;
        if (picker) return;
      }
      closeTopicMenu(false);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var p = topicMenuParts();
      if (p && !p.list.hidden) closeTopicMenu(true);
    });
  }
  function pickTopic(k) {
    _topicKey = String(k || '');
    var sel = document.getElementById('dlib-topic-pick');
    if (sel && sel.value !== _topicKey) sel.value = _topicKey;
    renderTopicView();
    syncBillUrlState();
    if (_topicKey) {
      // The definition lives in issue-scope.js, which /library does not load up
      // front. Fetch it once on the first pick and repaint; a miss leaves no line.
      loadScriptOnce('/issue-scope.js', function () { return !!G('PDXIssueScope'); })
        .then(function () { if (_topicKey) renderTopicView(); });
    }
  }
  function loadTopics() {
    if (_topicRows && _topicOfficial !== undefined) return;
    Promise.all([ensureBillSearch(), ensureTopicOfficial()]).then(function () {
      if (_state.mode === 'legislation') { renderBillFacets(); renderTopicView(); }
    });
  }

  function billIsFollowed(b) {
    try { var api = G('PDXBills'); return !!(api && api.isFollowed && api.isFollowed(b)); } catch (e) { return false; }
  }
  function billMatches(b) {
    return billPassesFilters(b);
  }

  // Plain-English one-line status ("at a glance") — no jargon.
  function billConRes(b) { return /^[HS]\.?\s*Con\.?\s*Res/i.test(String((b && b.number) || '')); }
  function billGlance(b) {
    var plain = plainStatus(b.status, b);
    if (plain === 'Issued') return '✅ Issued';
    if (b.status === 'vetoed') return '⛔ ' + plain;
    if (plain) return '🏛️ ' + plain;
    switch (b.status) {
      case 'passed_both': return '🏛️ Passed both chambers — not yet law';
      case 'confirmed': return '✅ Confirmed';
      case 'enacted': return '✅ Signed into law';
      case 'passed_house': return '🏛️ Passed the House — not yet law';
      case 'passed_senate': return '🏛️ Passed the Senate — not yet law';
      case 'vetoed': return '⛔ Vetoed after clearing Congress';
      case 'failed': return '✖️ Failed to pass';
      case 'pending': return '🕒 Pending — in committee';
      default: return '🕒 Introduced — awaiting a vote';
    }
  }
  // Neutral, templated "why this matters" note for first-time readers. Says only what
  // the bill's shape/status already implies — no editorializing about the policy.
  function billWhy(b) {
    var n = billIssueCount(b);
    var t = billTier(b);
    var cat = billCategory(b);
    var topic = cat ? cat.label.toLowerCase() : 'this area';
    if (t === 'mega') return 'Why it matters: a megabill like this rolls many separate decisions into a single vote — one yes or no can affect all ' + n + ' issues it touches at once.';
    if (t === 'omni') return 'Why it matters: this bill bundles ' + n + ' issues, so a vote on it is really a vote on several topics together.';
    if (plainStatus(b.status, b) === 'Issued') return 'Why it matters: this executive action was issued and bears on ' + topic + ' policy.';
    if (b.status === 'adopted' || b.status === 'agreed_to') return 'Why it matters: this one was adopted, a marker of where lawmakers stood on ' + topic + '.';
    if (b.status === 'enacted') return 'Why it matters: this one already became law, so it is shaping ' + topic + ' policy now.';
    if (b.status === 'failed' || b.status === 'vetoed') return 'Why it matters: this one did not make it into law — a marker of where lawmakers drew the line on ' + topic + '.';
    return 'Why it matters: a focused bill on ' + topic + ', still working its way through Congress.';
  }
  // A tiny 3-stage, color-coded progress track (Introduced → passed a chamber → law).
  // Derived only from `status`; states: done (green) · now (highlight) · todo (muted) ·
  // bad (red, for failed/vetoed). Compact so it wraps cleanly on phones.
  function billTimelineHtml(b) {
    var s = b.status || 'introduced', nodes;
    var con = billConRes(b), end = con ? 'Adopted' : 'Signed into law', plain = plainStatus(s, b);
    if (plain === 'Issued') nodes = [['Issued', 'done']];
    else if (s === 'adopted' || s === 'agreed_to' || (con && /^Adopted/.test(plain))) nodes = con ? [['Introduced', 'done'], ['Passed Congress', 'done'], ['Adopted', 'done']] : [['Introduced', 'done'], ['Adopted', 'done']];
    else if (s === 'passed_both') nodes = [['Introduced', 'done'], ['Passed both chambers', 'now'], ['Signed into law', 'todo']];
    else if (s === 'confirmed') nodes = [['Nominated', 'done'], ['Confirmed', 'done']];
    else if (s === 'vetoed') nodes = [['Introduced', 'done'], [plain.replace(', vetoed', ''), 'done'], ['Vetoed', 'bad']];
    else if (con && (s === 'passed_house' || s === 'passed_senate')) nodes = [['Introduced', 'done'], [plain, 'now'], [end, 'todo']];
    else if (s === 'enacted') nodes = [['Introduced', 'done'], ['Passed Congress', 'done'], ['Signed into law', 'done']];
    else if (s === 'passed_house') nodes = [['Introduced', 'done'], ['Passed the House', 'now'], ['Signed into law', 'todo']];
    else if (s === 'passed_senate') nodes = [['Introduced', 'done'], ['Passed the Senate', 'now'], ['Signed into law', 'todo']];
    else if (s === 'failed') nodes = [['Introduced', 'done'], ['Failed', 'bad'], ['Signed into law', 'todo']];
    else if (s === 'pending') nodes = [['Introduced', 'done'], ['In committee', 'now'], ['Signed into law', 'todo']];
    else nodes = [['Introduced', 'now'], ['A chamber vote', 'todo'], ['Signed into law', 'todo']];
    if (con) nodes = nodes.map(function (nd) { return nd[0] === 'Signed into law' ? [end, nd[1]] : nd; });
    var html = nodes.map(function (nd, i) {
      var bar = i > 0 ? '<span class="dlib-tl-bar dlib-tl-' + nodes[i - 1][1] + '"></span>' : '';
      return bar + '<span class="dlib-tl-node dlib-tl-' + nd[1] + '"><span class="dlib-tl-dot" aria-hidden="true"></span>' +
        '<span class="dlib-tl-lb">' + esc(nd[0]) + '</span></span>';
    }).join('');
    return '<span class="dlib-timeline" role="img" aria-label="Progress: ' +
      escAttr(nodes.map(function (n) { return n[0]; }).join(' then ')) + '">' + html + '</span>';
  }

  function billCardHref(b) {
    if (!b || !b.number) return '';
    var sit = '';
    if (b.externalIds && typeof b.externalIds === 'object' && b.externalIds.utahSession) {
      sit = String(b.externalIds.utahSession).trim();
    } else if (b.congress != null && b.congress !== '') {
      sit = String(b.congress);
    }
    var e = encodeURIComponent;
    return sit ? '/b/' + e(sit) + '/' + e(String(b.number)) : '/b/' + e(String(b.number));
  }

  function billCardHtml(b) {
    var ref = (b.id != null) ? b.id : b.number;
    var internalHref = billCardHref(b);
    var followed = billIsFollowed(b);
    var star = '<span class="dlib-bill-follow' + (followed ? ' is-on' : '') + '" data-follow="' + escAttr(String(ref)) + '" role="button" tabindex="0" ' +
      'aria-pressed="' + followed + '" aria-label="' + (followed ? 'Unfollow' : 'Follow') + ' this bill" title="' + (followed ? 'Following — click to unfollow' : 'Follow this bill') + '">' + (followed ? '★' : '☆') + '</span>';
    var status = b.status ? '<span class="dlib-bill-status dlib-bs-' + esc(b.status) + '">' + esc(billStatusLabel(b.status, b)) + '</span>' : '';

    // Section breakdown: each of the bill's issue categories becomes a chip that jumps
    // to that Issue Spotlight. Chips carry their topic-category color so the bundle
    // reads at a glance. These live in the expand now, so we can afford to show more.
    //   THE SHELF SHOWS THE WHOLE BILL. Two rankings used to sit on this row: the
    // flagged issue was pulled to the front and drawn as a filled, inverted chip,
    // and the row was cut at eight with the remainder rolled into "+N more". On the
    // biggest bills — exactly the ones a reader comes to the library to understand —
    // that meant the ninth topic onward existed only as a number, and which topics
    // survived the cut was decided by a flag that is supposed to be a filter key.
    // Both are gone. Every mapped topic is a chip, every chip is the same chip, and
    // the order is the shared Big Picture order (taxonomy category, then label), so
    // this row reads in the same sequence as the bill's own page. The chips live in
    // the card's expand and the container already wraps, so length costs height, not
    // truth.
    var keys = (b.issueKeys || []).filter(Boolean);
    if (b.primaryIssue && keys.indexOf(b.primaryIssue) < 0) keys = keys.concat([b.primaryIssue]);
    var ordered = (typeof window._pdxBigPictureKeys === 'function')
      ? window._pdxBigPictureKeys(keys, { labelFn: issueLabel })
      : keys.filter(function (k, i) { return keys.indexOf(k) === i; });
    var chips = ordered.map(function (k) {
      // THE CHIP NAMES A LEAF KEY, SO IT IS COLOURED AS ONE. The icon still comes
      // from the rollup this key sits in — an icon is a category cue — but the
      // colour is the key's own, which is what makes a housing chip here the same
      // amber as /issue/housing and as the housing chip on the bill's letterhead.
      // Where a rollup spans bundles (Family & Rights holds both housing and the
      // abortion keys) a leaf keeps its own colour rather than the bundle's; the
      // chip names the leaf, not the bundle.
      var ic = issueCatOf(k);
      var cico = ic ? ISSUE_CAT[ic].icon + ' ' : '';
      return '<button type="button" class="dlib-sec-chip' +
        '" data-issue="' + escAttr(k) + '"' + tintAttr(k) +
        ' title="See the ' + escAttr(issueLabel(k)) + ' spotlight">' +
        cico + esc(issueLabel(k)) + '</button>';
    }).join('');

    // Omnibus / flagship badge — makes the bundled, high-stakes bills read at a glance.
    var tier = billTier(b);
    var tierBadge = tier === 'mega'
      ? '<span class="dlib-bill-tier dlib-tier-mega" title="A flagship megabill bundling many issues into a single vote">★ MEGABILL</span>'
      : tier === 'omni'
        ? '<span class="dlib-bill-tier dlib-tier-omni" title="An omnibus bill bundling ' + ordered.length + ' issues into one vote">📦 OMNIBUS · ' + ordered.length + '</span>'
        : '';
    // Headline topic category (icon + label), for instant visual grouping.
    var cat = billCategory(b);
    var catChip = cat ? '<span class="dlib-bill-cat"' + tintAttr(cat.key) + '>' + cat.icon + ' ' + esc(cat.label) + '</span>' : '';
    var tagrow = (catChip || tierBadge) ? '<span class="dlib-bill-tagrow">' + catChip + tierBadge + '</span>' : '';

    // "At a glance" line + color-coded progress track + a plain key-stats strip, all on
    // the card face so a first-timer can read status and scale without opening anything.
    var glance = '<span class="dlib-bill-glance dlib-glance-' + esc(b.status || 'introduced') + '">' + billGlance(b) + '</span>';
    var timeline = billTimelineHtml(b);
    var statList = [];
    var chMeta = [billChamberLabel(b.chamber), b.congress ? (b.congress + 'th Congress') : ''].filter(Boolean).join(' · ');
    if (chMeta) statList.push('🏛️ ' + chMeta);
    if (ordered.length) statList.push('🧩 ' + ordered.length + ' issue' + (ordered.length !== 1 ? 's' : ''));
    if (b.voteCount) statList.push('🗳️ ' + b.voteCount + ' recorded votes');
    else if (b.rollcallCount) statList.push('🗳️ ' + b.rollcallCount + ' roll call' + (b.rollcallCount !== 1 ? 's' : ''));
    var stats = statList.length
      ? '<span class="dlib-bill-stats">' + statList.map(function (s) { return '<span class="dlib-stat">' + esc(s) + '</span>'; }).join('') + '</span>'
      : '';

    // The summary, the beginner "why this matters" note and the full issue breakdown
    // live behind an inline "What's inside" expander so the list stays scannable;
    // "View full record" opens the rich detail panel.
    var why = '<p class="dlib-bill-why">' + esc(billWhy(b)) + '</p>';
    var summaryFull = b.summary ? '<p class="dlib-bill-summary">' + esc(b.summary) + '</p>' : '';
    var breakdown = ordered.length
      ? '<div class="dlib-sec">' +
          '<span class="dlib-sec-head">' + (ordered.length >= 2 ? 'Breaks into ' + ordered.length + ' issues' : 'Focus') + '</span>' +
          '<span class="dlib-sec-chips">' + chips + '</span>' +
        '</div>'
      : '';
    var openControl = internalHref
      ? '<a class="dlib-bill-open" href="' + escAttr(internalHref) + '" data-open="' + escAttr(String(ref)) + '">View full record →</a>'
      : '<button type="button" class="dlib-bill-open" data-open="' + escAttr(String(ref)) + '">View full record →</button>';
    var extUrl = (b.source && b.source.url && /^https?:\/\//i.test(b.source.url)) ? b.source.url : '';
    var extControl = extUrl
      ? '<a class="dlib-bill-ext" href="' + escAttr(extUrl) + '" target="_blank" rel="noopener noreferrer" data-ext>Official source ↗</a>'
      : '';
    var detail =
      '<div class="dlib-bill-detail" hidden>' + why + summaryFull + breakdown +
        '<div class="dlib-bill-actions">' + openControl + extControl + '</div>' +
      '</div>';
    var expander =
      '<button type="button" class="dlib-bill-expand" data-expand aria-expanded="false" aria-label="Show what’s inside this bill">' +
        '<span class="dlib-bill-expand-lb">What’s inside &amp; why it matters</span>' +
        '<span class="dlib-bill-expand-ic" aria-hidden="true">▾</span></button>';
    var catStyle = cat ? tintAttr(cat.key) : '';

    var shownTitle = (function () {
      var raw = b.shortTitle || b.title || '';
      try { var T = G('PDXBillTitle'); if (T && typeof T.title === 'function') return T.title(b.number, raw) || raw; } catch (e) {}
      return raw;
    }());
    return '<div class="dlib-card dlib-billcard' + (tier ? ' dlib-billcard--' + tier : '') + '" data-bill="' + escAttr(String(ref)) + '"' + (internalHref ? ' data-bill-href="' + escAttr(internalHref) + '"' : '') + catStyle + ' role="button" tabindex="0" aria-label="Open bill: ' + escAttr(shownTitle || b.title) + '">' +
      '<span class="dlib-card-top"><span class="dlib-badge dlib-b-bill">🏛️ ' + esc(b.number || 'Bill') + '</span>' + status + star + '</span>' +
      tagrow +
      '<span class="dlib-card-title">' + esc(shownTitle) + '</span>' +
      glance +
      timeline +
      stats +
      expander +
      detail +
    '</div>';
  }

  // Compact filter bar. The quick-jump chips (All / Currently Active / Upcoming /
  // Enacted / Followed), the topic chips and the Chamber / Status selects stay in
  // the markup because Compass in-page actions and deep links target them
  // (data-jump, data-topic, data-bf="chamber", data-bf="status").
  function renderBillFacets() {
    var wrap = document.getElementById('dlib-bill-facets');
    if (!wrap) return;
    var bills = _bills || [];
    var f = _billFilters;
    function distinct(fn) { var s = {}; bills.forEach(function (b) { var v = fn(b); if (v != null && v !== '') s[v] = 1; }); return Object.keys(s); }
    var chambers = distinct(function (b) { return b.chamber; }).sort();
    var statuses = distinct(function (b) { return b.status; }).sort();
    var followN = 0; try { var api = G('PDXBills'); followN = (api && api.followed) ? (api.followed() || []).length : 0; } catch (e) {}
    function opts(list, cur, labelFn) {
      return '<option value="">All</option>' + list.map(function (v) {
        return '<option value="' + esc(String(v)) + '"' + (String(cur) === String(v) ? ' selected' : '') + '>' + esc(labelFn(v)) + '</option>';
      }).join('');
    }
    // Quick-jump pills: phase presets + Followed, plus a live count on each.
    var counts = { active: 0, upcoming: 0, enacted: 0 };
    bills.forEach(function (b) {
      if (billInPhase(b, 'active')) counts.active++;
      if (billInPhase(b, 'upcoming')) counts.upcoming++;
      if (b.status === 'enacted') counts.enacted++;
    });
    var isAll = !_billFilters.phase && !_billFilters.followed;
    function jump(key, label, on, n) {
      return '<button type="button" class="dlib-jump' + (on ? ' is-on' : '') + '" data-compass-action="library_phase:' + key + '" data-jump="' + key + '"' +
        ' aria-pressed="' + (on ? 'true' : 'false') + '">' +
        label + (n != null ? ' <span class="dlib-jump-n">' + n + '</span>' : '') + '</button>';
    }
    var jumps = '<div class="dlib-jumps dlib-jumps-compact" role="group" aria-label="Quick jumps">' +
      jump('all', 'All', isAll) +
      jump('active', 'Currently Active', _billFilters.phase === 'active', counts.active) +
      jump('upcoming', 'Upcoming', _billFilters.phase === 'upcoming', counts.upcoming) +
      jump('enacted', 'Enacted', _billFilters.phase === 'enacted', counts.enacted) +
      jump('followed', 'Followed', _billFilters.followed, followN) +
    '</div>';

    // Jurisdiction: All / Federal / State, with a state picker once State is on.
    var jBase = filterBills(bills, 'jurisdiction');
    var jCount = { federal: 0, state: 0 }, states = {};
    jBase.forEach(function (b) {
      var jj = sittingJurisdiction(billSittingOf(b));
      if (b.jurisdiction) jj = { jurisdiction: b.jurisdiction, state: b.state || jj.state };
      if (jj.jurisdiction === 'state') { jCount.state++; if (jj.state) states[jj.state] = (states[jj.state] || 0) + 1; }
      else jCount.federal++;
    });
    function jbtn(key, label, n) {
      var on = (key === 'all') ? !f.jurisdiction : f.jurisdiction === key;
      return '<button type="button" class="dlib-seg-btn' + (on ? ' is-on' : '') + '" data-jurisdiction="' + key + '" aria-pressed="' + on + '">' +
        label + ' <span class="dlib-seg-n">' + n + '</span></button>';
    }
    var stateCodes = Object.keys(states).sort(function (a, b) { return stateName(a).localeCompare(stateName(b)); });
    if (f.state && stateCodes.indexOf(f.state) < 0) stateCodes.push(f.state);
    var juris = '<div class="dlib-seg" role="group" aria-label="Federal or state bills">' +
      jbtn('all', 'All', jBase.length) + jbtn('federal', 'Federal', jCount.federal) + jbtn('state', 'State', jCount.state) +
      '</div>' +
      (f.jurisdiction === 'state'
        ? '<label class="dlib-flabel">State <select data-bf="state"><option value="">All states</option>' + stateCodes.map(function (c) {
            return '<option value="' + escAttr(c) + '"' + (f.state === c ? ' selected' : '') + '>' + esc(stateName(c)) + ' (' + (states[c] || 0) + ')</option>';
          }).join('') + '</select></label>'
        : '');

    // Status buckets: Enacted / Active / Failed.
    var sBase = filterBills(bills, 'status');
    var sCount = { enacted: 0, active: 0, failed: 0 };
    sBase.forEach(function (b) { sCount[billStatusBucket(b.status)]++; });
    var statusSeg = '<div class="dlib-seg" role="group" aria-label="Bill status">' +
      '<button type="button" class="dlib-seg-btn' + (!f.statusBucket ? ' is-on' : '') + '" data-status-bucket="" aria-pressed="' + !f.statusBucket + '">Any status</button>' +
      ['enacted', 'active', 'failed'].map(function (k) {
        var on = f.statusBucket === k;
        return '<button type="button" class="dlib-seg-btn dlib-seg-' + k + (on ? ' is-on' : '') + '" data-status-bucket="' + k + '" aria-pressed="' + on + '">' +
          STATUS_BUCKET_LABEL[k] + ' <span class="dlib-seg-n">' + sCount[k] + '</span></button>';
      }).join('') + '</div>';

    // Session: every sitting in the catalog (Congresses and state sessions).
    var sessBase = filterBills(bills, 'session');
    var sessCount = {};
    sessBase.forEach(function (b) { var st = billSittingOf(b); if (st) sessCount[st] = (sessCount[st] || 0) + 1; });
    var sittings = Object.keys(sessCount);
    if (f.session && sittings.indexOf(String(f.session)) < 0) sittings.push(String(f.session));
    sittings.sort(function (a, b) {
      var ja = sittingJurisdiction(a), jb = sittingJurisdiction(b);
      if (ja.jurisdiction !== jb.jurisdiction) return ja.jurisdiction === 'federal' ? -1 : 1;
      if (ja.jurisdiction === 'federal') return (Number(b) || 0) - (Number(a) || 0);
      return b.localeCompare(a);
    });
    var sessionSel = '<label class="dlib-flabel">Session <select data-bf="session"><option value="">All sessions</option>' +
      sittings.map(function (st) {
        return '<option value="' + escAttr(st) + '"' + (String(f.session) === st ? ' selected' : '') + '>' + esc(sittingLabel(st)) + ' (' + (sessCount[st] || 0) + ')</option>';
      }).join('') + '</select></label>';

    // Topic chips — one-tap filter by broad issue category, kept for Compass
    // (library_topic) and deep links (?category=).
    var catCounts = {};
    bills.forEach(function (b) { var cs = billCatSet(b); Object.keys(cs).forEach(function (c) { catCounts[c] = (catCounts[c] || 0) + 1; }); });
    var catList = ISSUE_CAT_ORDER.filter(function (c) { return catCounts[c]; });
    var topics = catList.length
      ? '<div class="dlib-topics" role="group" aria-label="Filter by topic">' +
           '<button type="button" data-compass-action="library_topic:" class="dlib-topic dlib-topic-all' + (!_billFilters.category ? ' is-on' : '') + '" data-topic="">🧭 All topics</button>' +
          catList.map(function (c) {
            return  '<button type="button" data-compass-action="library_topic:' + c + '" class="dlib-topic' + (_billFilters.category === c ? ' is-on' : '') + '" data-topic="' + c + '"' + tintAttr(c) + '>' +
              ISSUE_CAT[c].icon + ' ' + esc(ISSUE_CAT[c].label) + ' <span class="dlib-topic-n">' + catCounts[c] + '</span></button>';
          }).join('') +
        '</div>'
      : '';
    var sortSel = '<label class="dlib-sortsel dlib-flabel">Sort <select data-bill-sort>' +
      [['recent', 'Most recent → oldest'], ['oldest', 'Oldest → most recent'], ['status', 'Furthest along'],
       ['controversial', '🔥 Most controversial'], ['beginner', '🌱 Beginner friendly'], ['bundled', '📦 Most bundled'],
       ['number', 'Bill number']]
        .map(function (o) { return '<option value="' + o[0] + '"' + (_billSort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') +
      '</select></label>';
    // The broad category chips stay in the DOM, hidden, so Compass (library_topic)
    // and ?category= deep links keep a target; the visible navigation is the one
    // expandable All topics tree of canonical core topics.
    var hiddenTopics = topics ? topics.replace('<div class="dlib-topics"', '<div class="dlib-topics" hidden aria-hidden="true"') : '';
    var more = '<details class="dlib-morefilters"' + (wrap._dlibMoreOpen !== false || f.phase || f.followed || f.category || f.chamber || f.status ? ' open' : '') + '>' +
      '<summary>More filters</summary>' +
      branchShelfHtml() +
      jumps + hiddenTopics +
      '<div class="dlib-facet-row">' +
        '<label class="dlib-flabel">Chamber <select data-compass-action="library_chamber" data-bf="chamber">' + opts(chambers, _billFilters.chamber, billChamberLabel) + '</select></label>' +
        '<label class="dlib-flabel">Status <select data-compass-action="library_status" data-bf="status">' + opts(statuses, _billFilters.status, billStatusLabel) + '</select></label>' +
      '</div></details>';
    wrap.innerHTML =
      '<div class="dlib-fbar">' + juris + statusSeg + sessionSel + sortSel + '</div>' +
      more;
    // Delegated facet interactions — attached ONCE to the persistent facet-bar
    // container so they keep working across every innerHTML rebuild. (Re-binding a
    // listener to each freshly-rendered chip is what left topic clicks doing nothing;
    // delegation on the stable parent never misses a click.)
    renderTopicView();
    if (!wrap._dlibFacetWired) {
      wrap._dlibFacetWired = true;
      wrap.addEventListener('click', function (e) {
        var t = e.target.closest ? e.target.closest('[data-topic]') : null;
        if (t) {
          var c = t.getAttribute('data-topic') || '';
          _billFilters.category = (_billFilters.category === c) ? '' : c;
          _state.shown = LEG_PAGE; _billPage = 1; renderBillFacets(); applyBills();
          return;
        }
        var j = e.target.closest ? e.target.closest('[data-jump]') : null;
        if (j) {
          var jk = j.getAttribute('data-jump');
          if (jk === 'all') { _billFilters.phase = ''; _billFilters.followed = false; }
          else if (jk === 'followed') { _billFilters.followed = !_billFilters.followed; }
          else { _billFilters.phase = (_billFilters.phase === jk) ? '' : jk; }
          _state.shown = LEG_PAGE; _billPage = 1; renderBillFacets(); applyBills();
          return;
        }
        var jb = e.target.closest ? e.target.closest('[data-jurisdiction]') : null;
        if (jb) {
          var jv = jb.getAttribute('data-jurisdiction') || 'all';
          _billFilters.jurisdiction = (jv === 'all') ? '' : jv;
          if (_billFilters.jurisdiction !== 'state') _billFilters.state = '';
          _billPage = 1; renderBillFacets(); applyBills();
          return;
        }
        var sb = e.target.closest ? e.target.closest('[data-status-bucket]') : null;
        if (sb) {
          var sv = sb.getAttribute('data-status-bucket') || '';
          _billFilters.statusBucket = (_billFilters.statusBucket === sv) ? '' : sv;
          _billPage = 1; renderBillFacets(); applyBills();
          return;
        }
        var sp = e.target.closest ? e.target.closest('[data-subpick]') : null;
        if (sp) {
          var spv = sp.getAttribute('data-subpick') || '';
          _billFilters.sub = (_billFilters.sub === spv) ? '' : spv;
          if (_billFilters.sub && !_billFilters.branch) _billFilters.branch = branchOfKey(_billFilters.sub) || '';
          _billPage = 1; renderBillFacets(); applyBills();
          return;
        }
        var bb = e.target.closest ? e.target.closest('[data-branch]') : null;
        if (bb) {
          var bv = bb.getAttribute('data-branch') || '';
          _billFilters.branch = (_billFilters.branch === bv) ? '' : bv;
          _billFilters.sub = '';
          _billPage = 1; renderBillFacets(); applyBills();
          return;
        }
      });
      wrap.addEventListener('change', function (e) {
        var bf = e.target.closest ? e.target.closest('[data-bf]') : null;
        if (bf) {
          var key = bf.getAttribute('data-bf');
          _billFilters[key] = bf.value || '';
          if (key === 'state' && bf.value) _billFilters.jurisdiction = 'state';
          _state.shown = LEG_PAGE; _billPage = 1; renderBillFacets(); applyBills(); return;
        }
        var sub = e.target.closest ? e.target.closest('[data-subissue]') : null;
        if (sub) {
          var sv2 = sub.value || '';
          _billFilters.sub = sv2;
          if (sv2 && !_billFilters.branch) _billFilters.branch = branchOfKey(sv2) || '';
          _billPage = 1; renderBillFacets(); applyBills(); return;
        }
        var sr = e.target.closest ? e.target.closest('[data-bill-sort]') : null;
        if (sr) { _billSort = sr.value || 'recent'; _state.shown = LEG_PAGE; _billPage = 1; applyBills(); return; }
      });
      wrap.addEventListener('toggle', function (e) {
        var d = e.target;
        if (d && d.classList && d.classList.contains('dlib-morefilters')) wrap._dlibMoreOpen = !!d.open;
      }, true);
    }
  }

  // A shimmer skeleton grid shown while the bill set is still resolving, so the tab
  // never flashes an empty or bare "loading" line on open.
  function billSkeletonHtml(n) {
    var one = '<div class="dlib-skel" aria-hidden="true">' +
      '<span class="dlib-skel-bar w40"></span><span class="dlib-skel-bar w85"></span>' +
      '<span class="dlib-skel-bar w60"></span><span class="dlib-skel-bar w40"></span></div>';
    var out = ''; for (var i = 0; i < (n || 6); i++) out += one; return out;
  }

  // Cross-navigation: open the Issue Spotlight / Issue View for a key. Falls back to
  // filtering the Legislation list by that issue so a click always does something.
  function openIssueSpotlight(key) {
    if (!key) return;
    try {
      if (window.PDXIssueView && typeof window.PDXIssueView.open === 'function') {
        window.PDXIssueView.open(key); return;
      }
    } catch (e) {}
    _billFilters.issue = key; _state.shown = LEG_PAGE;
    renderBillFacets(); applyBills();
  }

  // Reset every bill facet + the search box back to the default view.
  function clearBillFilters() {
    _billFilters = { congress: '', chamber: '', status: '', issue: '', category: '', followed: false, phase: '', jurisdiction: '', state: '', session: '', branch: '', statusBucket: '', sub: '' };
    _billSort = 'recent';
    _billPage = 1;
    _state.q = '';
    var input = document.getElementById('dlib-search');
    if (input) input.value = '';
    _state.shown = LEG_PAGE;
    renderBillFacets();
    applyBills();
  }

  // Ctrl/Cmd/Shift/Alt-click and middle-click keep the browser's own behaviour
  // (open in a new tab / window), so the row handler must not intercept them.
  function isModifiedClick(e) {
    return !!(e && (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || (typeof e.button === 'number' && e.button !== 0)));
  }
  function hideBillExtras() {
    var pg = document.getElementById('dlib-bill-pager'); if (pg) pg.innerHTML = '';
    var sp = document.getElementById('dlib-bill-spotlight'); if (sp) sp.innerHTML = '';
  }

  // Compact Legislation list: 20 rows per page, Previous/Next paging, a live
  // result count, and a 3-card spotlight that hides while searching or filtering.
  // Every row is its own <a href="/b/<sitting>/<number>">.
  function applyBills() {
    var grid = document.getElementById('dlib-grid');
    var count = document.getElementById('dlib-count');
    var empty = document.getElementById('dlib-empty');
    var more = document.getElementById('dlib-more');
    if (!grid) return;
    if (more) more.hidden = true; // paging replaces "Show more" in Legislation mode
    if (!_bills || (!_bills.length && _billsLoading)) {
      grid.innerHTML = billSkeletonHtml(6);
      syncBillUrlState();
      grid.classList.add('dlib-billrows');
      hideBillExtras();
      if (count) count.textContent = 'Loading legislation…';
      if (empty) empty.hidden = true;
      return;
    }
    var list = _bills.filter(billMatches).sort(billSortCmp);
    var pg = paginateBills(list, _billPage, BILL_PAGE_SIZE);
    _billPage = pg.page;
    grid.classList.add('dlib-billrows');
    grid.innerHTML = pg.items.map(billRowHtml).join('');

    var spot = ensureSpotHost();
    if (spot) spot.innerHTML = spotlightHtml();
    var pager = ensurePagerHost();
    if (pager) pager.innerHTML = list.length ? pagerHtml(pg, list.length) : '';

    grid.querySelectorAll('[data-bill]').forEach(function (b) {
      var go = function () {
        var href = b.getAttribute('data-bill-href') || b.getAttribute('href');
        if (href && href !== '#') {
          try { window.location.assign(href); } catch (err) { window.location.href = href; }
          return;
        }
        var detailApi = G('PDXBillDetail');
        if (detailApi && typeof detailApi.open === 'function') {
          var api = G('PDXBills');
          if (api && api.open) { api.open(b.getAttribute('data-bill')); return; }
        }
        var api2 = G('PDXBills');
        if (api2 && api2.open) api2.open(b.getAttribute('data-bill'));
      };
      // Controls that live inside the card handle their own clicks; a click on any of
      // them must not also open the bill.
      var isControl = function (t) { return t && t.closest && !!t.closest('[data-follow],[data-issue],[data-expand],[data-open],[data-ext]'); };
      b.addEventListener('click', function (e) {
        if (isControl(e.target)) return;
        if (isModifiedClick(e)) return; // let the browser open the row's link in a new tab
        if (b.tagName === 'A' && b.getAttribute('href') && b.getAttribute('href') !== '#') return; // native link
        e.preventDefault();
        go();
      });
      b.addEventListener('auxclick', function (e) {
        if (e && e.button === 1) return; // middle-click opens a new tab natively
      });
    });
    if (spot && !spot._dlibSpotWired) {
      spot._dlibSpotWired = true;
      spot.addEventListener('click', function (e) {
        if (isModifiedClick(e)) return;
      });
    }
    if (count) {
      if (!list.length) count.textContent = '';
      else {
        var from = pg.start + 1, to = pg.start + pg.items.length;
        count.textContent = (list.length === _bills.length && !billFiltersActive()
          ? list.length + ' bill' + (list.length !== 1 ? 's' : '')
          : list.length + ' of ' + _bills.length + ' bills match') +
          ' · showing ' + from + '–' + to + (_billsLoading ? ' · updating…' : '');
      }
    }
    if (empty) {
      empty.hidden = list.length !== 0;
      if (!list.length) {
        var hasFilter = billFiltersActive();
        var msg = _billFilters.followed
          ? 'You’re not following any bills yet. Open a bill and tap ☆ Follow to save it here.'
          : 'No legislation matches those filters yet. Clear a facet or broaden your search.';
        empty.innerHTML = '<div>' + msg + '</div>' +
          (hasFilter ? '<button type="button" class="dlib-clear-filters" data-clear-bills>Clear filters</button>' : '');
        var cb = empty.querySelector('[data-clear-bills]');
        if (cb) cb.addEventListener('click', clearBillFilters);
      }
    }
    syncBillUrlState();
  }

  function renderModes() {
    var wrap = document.getElementById('dlib-modes');
    if (!wrap) return;
    var modes = [{ k: 'legislation', label: '🏛️ Legislation' }, { k: 'library', label: '📚 Explore' }];
    wrap.innerHTML = modes.map(function (m) {
      return  '<button type="button" role="tab" data-compass-action="library_mode:' + m.k + '" class="dlib-mode' + (_state.mode === m.k ? ' is-active' : '') +
        '" data-mode="' + m.k + '" aria-selected="' + (_state.mode === m.k) + '">' + m.label + '</button>';
    }).join('');
    wrap.querySelectorAll('[data-mode]').forEach(function (b) {
      b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); });
    });
  }

  function setMode(mode) {
    if (mode !== 'legislation') mode = 'library';
    // The archive needs the spotlight registry before render() will build it, and
    // that registry loads on demand — so a mode switch can legitimately arrive
    // before render() has ever succeeded. injectCss() is idempotent and cheap, and
    // without it the tab strip, facet bar and bill cards paint unstyled.
    injectCss();
    if (_state.mode === mode && (mode !== 'legislation' || _bills)) { /* still refresh chrome below */ }
    _state.mode = mode;
    _state.shown = (mode === 'legislation') ? LEG_PAGE : PAGE;
    var host = document.getElementById('digital-library');
    if (host) host.classList.toggle('dlib-mode-legislation', mode === 'legislation');
    var facets = document.getElementById('dlib-bill-facets');
    if (facets) facets.hidden = (mode !== 'legislation');
    if (mode !== 'legislation') { hideBillExtras(); var g0 = document.getElementById('dlib-grid'); if (g0) g0.classList.remove('dlib-billrows'); }
    var tv = document.getElementById('dlib-topic-view');
    if (tv) tv.hidden = (mode !== 'legislation');
    renderModes();
    // The shared search box says what it searches in each mode.
    var sbox = document.getElementById('dlib-search');
    if (sbox) sbox.setAttribute('placeholder', mode === 'legislation'
      ? 'Search bills — number, nickname, sponsor or topic…'
      : 'Search the archive — a politician, issue, bill, or keyword…');
    var browseHead = document.getElementById('dlib-head-browse');
    if (browseHead) {
      var h3 = browseHead.querySelector('h3'), sp = browseHead.querySelector('span');
      if (mode === 'legislation') { if (h3) h3.textContent = 'Legislation'; if (sp) sp.textContent = 'Every bill on PolitiDex — search, or browse by issue, status and session'; }
      else { if (h3) h3.textContent = 'Browse the archive'; if (sp) sp.textContent = 'Filter by type or issue'; }
    }
    if (mode === 'legislation') {
      if (sbox && _state.q && sbox.value !== _state.q) sbox.value = _state.q;
      loadBills();
    } else applyBrowse();
  }
  window._pdxDlibSetMode = setMode; // small hook for the collection tile + focus()

  function render() {
    var host = document.getElementById('digital-library');
    if (!host) return false;
    // Require at least the spotlight registry to be present so the archive isn't empty.
    var sp = G('PDXSpotlight');
    if (!sp || typeof sp.list !== 'function' || !(sp.list() || []).length) return false;

    injectCss();
    _index = buildIndex();
    renderCollections();
    renderModes();
    renderTypeChips();
    renderIssueFilter();

    var input = document.getElementById('dlib-search');
    if (input && _state.mode === 'legislation' && _state.q && !input.value) input.value = _state.q;
    if (input && !input._dlibWired) {
      input._dlibWired = true;
      input.addEventListener('input', function () { onSearch(input.value); });
    }
    var clear = document.getElementById('dlib-search-clear');
    if (clear && !clear._dlibWired) {
      clear._dlibWired = true;
      clear.addEventListener('click', function () {
        if (input) input.value = '';
        onSearch('');
        if (input) input.focus();
      });
    }
    var more = document.getElementById('dlib-more');
    if (more && !more._dlibWired) {
      more._dlibWired = true;
      more.addEventListener('click', function () { _state.shown += (_state.mode === 'legislation' ? LEG_PAGE : PAGE); if (_state.mode === 'legislation') applyBills(); else applyBrowse(); });
    }
    // Repaint whichever mode is SELECTED, not always the archive. render() is
    // re-run whenever a lazily-loaded dataset lands (see the spotlights listener
    // at the foot of this file), and on a phone that arrival routinely happens
    // just after a reader has opened the Legislation tab — scrolling the library
    // into view is itself what triggers the fetch. Ending unconditionally in
    // applyBrowse() overwrote their bill list with the archive grid a beat after
    // they asked for it, which is why "Legislation / Bills" looked like it landed
    // on the same room as "Digital Library".
    // setMode, not loadBills alone, so the Legislation chrome (tab, facet bar,
    // heading) is in place when Legislation is the default on /library.
    if (_state.mode === 'legislation') setMode('legislation');
    else applyBrowse();
    _built = true;
    return true;
  }

  function boot(tries) {
    if (!_billUrlReady) {
      _billUrlReady = true;
      try {
        if (restoreBillUrlState() && _topicKey) {
          loadScriptOnce('/issue-scope.js', function () { return !!G('PDXIssueScope'); })
            .then(function () { if (_topicKey) renderTopicView(); });
        }
      } catch (e) {}
      try {
        window.addEventListener('popstate', onBillUrlReturn);
        window.addEventListener('pageshow', function (e) { if (e && e.persisted) onBillUrlReturn(); });
      } catch (e2) {}
    }
    if (render()) return;
    if (tries > 50) return;
    setTimeout(function () { boot((tries || 0) + 1); }, 250);
  }

  window.PDXDigitalLibrary = {
    render: render,
    search: function (q) {
      if (!_built) render();
      var input = document.getElementById('dlib-search');
      if (input) input.value = q || '';
      onSearch(q || '');
    },
    focus: function (opts) {
      opts = opts || {};
      if (!_built) render();
      // No mode named means the archive: "Digital Library" has to open the
      // library even when the last thing this visitor did was open Legislation.
      // setMode() normalises anything that is not 'legislation' to 'library'.
      setMode(opts.mode || 'library');
      // Legislation-mode deep link: filter the bill hub by issue / phase / sort.
      if (opts.mode === 'legislation') {
        if (typeof opts.issue === 'string') _billFilters.issue = opts.issue;
        if (typeof opts.category === 'string') _billFilters.category = opts.category;
        if (typeof opts.phase === 'string') _billFilters.phase = opts.phase;
        if (typeof opts.sort === 'string') _billSort = opts.sort;
        if (opts.followed === true) _billFilters.followed = true;
        _state.shown = LEG_PAGE;
        loadBills();
        var lhost = document.getElementById('digital-library');
        if (lhost && lhost.scrollIntoView) lhost.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (opts.type) { _state.type = opts.type; syncChips(); }
      if (typeof opts.issue === 'string') { _state.issue = opts.issue; var sel = document.getElementById('dlib-issue-filter'); if (sel) sel.value = opts.issue; }
      if (typeof opts.q === 'string') { var input = document.getElementById('dlib-search'); if (input) input.value = opts.q; onSearch(opts.q); }
      else applyBrowse();
      var host = document.getElementById('digital-library');
      if (host && host.scrollIntoView) host.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { boot(0); });
  } else { boot(0); }

  // Run 3 perf: the Spotlight registry now loads on demand (pdx-lazy-data.js).
  // Rebuild the archive the moment it arrives, in case the visitor scrolled the
  // Digital Library into view after the boot() retry window closed.
  document.addEventListener('pdx:data:spotlights', function () {
    try { _built = false; render(); } catch (e) {}
  });

  // Phase 3: when a bill is followed/unfollowed anywhere (e.g. from the detail
  // panel), refresh the Legislation view so stars + the Followed facet stay in sync.
  document.addEventListener('pdx:bills:followed-changed', function () {
    if (_state.mode === 'legislation') { try { renderBillFacets(); applyBills(); } catch (e) {} }
  });
})();
