/**
 * PolitiDex Stance Helper Functions
 * Extracted from index.html for maintainability
 * These functions operate on ISSUE_STANCE_DATA and power politician position lookups.
 */
(function() {
    'use strict';

    // ── THE DERIVATION EPOCH ──────────────────────────────────────────────────
    // One counter that every derived-read cache in the app keys itself on.
    //
    // WHY IT EXISTS. Nothing on a profile is stored — every figure, bucket and row
    // is derived, on demand, from the curated data plus whatever the voting-record
    // fetch has landed. That is the right shape and it was being paid for many
    // times over: opening a presidential profile ran the same derivations from
    // seven independent surfaces, and every one of them walked the whole action
    // pool, re-resolved the same stance list and re-ran the same source gate. The
    // work is pure, so the second answer is always the first answer.
    //
    // The only thing a cache of pure derivations needs is a truthful "the inputs
    // changed" signal, and there are exactly two of those in this app: a full
    // profile document merging in from Firestore, and a member's roll-call record
    // arriving from the Voting Record API. Both now bump this counter, and every
    // cache below stores the epoch it was computed under and recomputes when the
    // two disagree. A missed bump costs a stale read; a spurious bump costs one
    // recomputation. Both are cheap, and the failure mode is the safe direction.
    //
    // It lives here because stance-helpers.js is the earliest module every lane —
    // 🏛️ congressional, ✒️ executive, Say-vs-Do — already depends on.
    var _epoch = 1;
    window.PDXDataEpoch = function () { return _epoch; };
    window.PDXDataChanged = function () { _epoch++; return _epoch; };

    // ── Shared issue linkage (Alignment Tool ⇄ politician profiles) ──────
    // Build a lookup of a politician's documented positions, keyed by the SAME
    // ISSUE_MAP keys the Alignment Tool uses, so a visitor's saved positions can be
    // matched against the politician one-to-one. The curated ISSUE_STANCE_DATA
    // is the single source of truth: any stance carrying an `issueKey` becomes a
    // comparable position. Extend coverage by adding issueKey/issueStance to a
    // stance — no parallel data structure to keep in sync.
    // Aliases so a record stored under a short id still finds curated data keyed
    // under another id (and vice-versa). Maps id → the ISSUE_STANCE_DATA key.
    var STANCE_ALIASES = {
      blake_moore:'bmoore', burgess_owens:'owens', mike_kennedy:'kennedy',
      celeste_maloy:'maloy', spencer_cox:'cox', mike_lee:'lee', john_curtis:'curtis',
      donald_trump:'trump',
      // Name-variant aliases for the 2026-cycle additions, so a record stored under
      // a slightly different display-name slug still lights up the curated data.
      stuart_adams:'j_stuart_adams', president_adams:'j_stuart_adams',
      jen_dailey_provost:'jennifer_dailey_provost',
      gaylynn_bennion:'gay_lynn_bennion',
      kirk_a_cullimore:'kirk_cullimore', val_l_peterson:'val_peterson',
      deidre_m_henderson:'deidre_henderson',
      // 2026-cycle expansion: map the directory's short ids to the curated
      // name-slug stance keys added above so each profile lights up.
      fillmore:'lincoln_fillmore', harper:'wayne_harper', stevenson:'jerry_stevenson',
      millner:'ann_millner', sandall_s:'scott_sandall', sandall:'scott_sandall',
      grover:'keith_grover', teuscher:'jordan_teuscher', spackman_moss:'carol_spackman_moss',
      cbramble:'curt_bramble', dipson:'don_ipson',
      // After duplicate cleanup, the richer McCay/McKell records are kept under
      // their short ids; point them at the curated name-slug stance keys so their
      // profiles still light up the curated positions.
      //
      // NOTE ON THE mmckell ALIAS CHAIN (fragile — documented so it stays intact):
      //   • Canonical roster/Firestore doc id: `mmckell` (the record kept after a
      //     duplicate cleanup).
      //   • Curated stance cards live under the name-slug key `mike_mckell` in
      //     ISSUE_STANCE_DATA — bridged by the `mmckell:'mike_mckell'` alias below.
      //   • index.html ALSO carries browse-tier aliases for the same person
      //     (e.g. `mmckell:['pm-tier-state', ...]` and an ACCT alias
      //     `mmckell:'mckell_s25'`). Those are a SEPARATE mechanism (browse/ACCT),
      //     not this stance map. When touching McKell, update all three or the
      //     profile/cards/tier can desync. Prefer keeping the stance-card key equal
      //     to the roster id for new records to avoid needing an alias at all.
      dmccay:'daniel_mccay', mmckell:'mike_mckell',
      // Batch 6 (Salt Lake County) stored curated cards under new *_slc / *_slco
      // ids while the roster keeps the pre-existing short ids. Bridge them so the
      // existing roster profiles light up the new curated stance cards. (Officials
      // created fresh in Batches 5/7/8 use the SAME id in the roster and in
      // ISSUE_STANCE_DATA, so they need no alias — the id matches directly.)
      emendenhall:'erin_mendenhall_slc', jwilson:'jenny_wilson_slco',
      // ── Retired ids folded into a canonical one ────────────────────────────
      // These are not name variants of two records — they are ONE person who
      // accumulated rows under two ids, since resolved by a merge migration. The
      // canonical id owns the curated stance block; the retired id maps to it so a
      // Firestore doc or saved user record still under the old id lights up. Keep
      // in step with db/vr-pid-aliases.json (server-side write + read path) and
      // PDX_PID_ALIASES below — scripts/test-identity-integrity.mjs enforces it.
      //
      // `cullimore_s19` is the district-ballot id that duplicated Sen. Kirk
      // Cullimore's roster record (District 9 pre-2023 vs District 19 after
      // redistricting — one person, one seat, two numbers). Canonical is
      // `kcullimore`; the curated cards live under the name-slug key
      // `kirk_cullimore`, so `kcullimore` is bridged explicitly below rather than
      // leaning on the display-name slug fallback in _resolveStanceList().
      //
      // `calbrecht` is the content-side duplicate of Rep. Carl Albrecht: it held six
      // bill-sourced stance cards while the roster/browse/Utah-map id held three
      // unsourced ones. The cards were merged into `carl_albrecht` (the roster id,
      // per the note above about keeping the stance key equal to it), so this alias
      // is the plain retired → canonical case with no name-slug hop.
      susan_collins:'collins', kennedy_rfk:'rfkjr', cullimore_s19:'kcullimore',
      kcullimore:'kirk_cullimore', calbrecht:'carl_albrecht',
      // `derek_brown` is the content-side duplicate of Utah AG Derek Brown: it
      // held four sourced cards that ISSUE_STANCE_DATA['derek_brown_ut'] shadowed
      // outright, since the direct id hit wins over every fallback. Folded into
      // the roster id; this keeps an old bookmark or saved pick resolving.
      derek_brown:'derek_brown_ut'
    };
    window.STANCE_ALIASES = STANCE_ALIASES;

    // ── Retired → canonical politician id (voting-record side) ────────────────
    // The mirror of db/vr-pid-aliases.json for the client. `politician_id` is free
    // text in the vr_* tables, so one person could end up with rows under two ids;
    // once a merge migration folds one away, every surface must ask for the
    // canonical id or it gets an empty record. The Voting Record API canonicalizes
    // incoming ids too, but the client caches by id — so it has to agree, or a
    // record fetched as `collins` would never be found by a lookup for
    // `susan_collins`. Only ids an actual merge has retired belong here — normally a
    // shipped migration, but a person with no vr_* rows at all (a cabinet officer
    // casts no roll calls) is merged in the data files instead, with no migration to
    // point at. `kennedy_rfk` is that case; see db/vr-pid-aliases.json for the note.
    // `cullimore_s19` is the same case for a state legislator: the vr_* tables hold
    // congressional roll calls, so he has no rows under either id and the merge was
    // done in the data files. `calbrecht` (Rep. Carl Albrecht's content-side
    // duplicate, merged into the roster id `carl_albrecht`) is that case again.
    // `derek_brown` (the Utah Attorney General's content-side duplicate, merged
    // into the roster id `derek_brown_ut`) is the same case once more — a state
    // officer casts no congressional roll calls, so there are no rows to move.
    var PDX_PID_ALIASES = {
      susan_collins: 'collins', kennedy_rfk: 'rfkjr', cullimore_s19: 'kcullimore',
      calbrecht: 'carl_albrecht', derek_brown: 'derek_brown_ut'
    };
    window.PDX_PID_ALIASES = PDX_PID_ALIASES;
    // Resolve a politician id to the one the voting record is stored under.
    window.PDXCanonicalPid = function (id) {
      return (id && PDX_PID_ALIASES[id]) || id;
    };

    // Slugify a name the same way the directory import builds its document ids.
    function _stanceSlug(s) {
      return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    }
    // Resolve a politician's curated stance list robustly: try the id directly, an
    // explicit alias, then a slug of their display name. This lets the curated data
    // light up whether a record is stored under a short id ("owens") or the
    // name-slug the importer generates ("burgess_owens").
    function _resolveStanceList(id, p) {
      if (typeof ISSUE_STANCE_DATA === 'undefined') return null;
      if (id && ISSUE_STANCE_DATA[id]) return ISSUE_STANCE_DATA[id];
      if (id && STANCE_ALIASES[id] && ISSUE_STANCE_DATA[STANCE_ALIASES[id]]) return ISSUE_STANCE_DATA[STANCE_ALIASES[id]];
      var nameSlug = (p && p.name) ? _stanceSlug(p.name) : '';
      // A different person shares this display name; use only this person's own id.
      if (id === 'stephen_miller_ut') nameSlug = '';
      if (nameSlug && ISSUE_STANCE_DATA[nameSlug]) return ISSUE_STANCE_DATA[nameSlug];
      if (nameSlug && STANCE_ALIASES[nameSlug] && ISSUE_STANCE_DATA[STANCE_ALIASES[nameSlug]]) return ISSUE_STANCE_DATA[STANCE_ALIASES[nameSlug]];
      return null;
    }
    // ── PIPELINE STANCE CARDS (promoted Evidence Locker stances) ───────────
    // The raw-ingest cron promotes Evidence Locker items into stance records
    // (netlify/lib/stated-positions-core.mjs: at least one strong item, or three
    // weak items, on one side of an issue; no even split) and
    // GET /api/stated-positions serves them in this file's card shape, tagged
    // provenance 'pipeline'. They join the curated list HERE, in the one
    // chokepoint every stance surface already reads — the profile's Said rows,
    // Word vs Action, the Alignment Tool, the comparisons and the related-issues
    // drawer — so a pipeline card is a stance card like any other.
    //
    // CURATED ALWAYS WINS. A pipeline card is appended only for an issue key the
    // person's curated list does not carry (any side, including mixed); the
    // curated list itself is returned untouched and in order, and a person with
    // no pipeline cards gets the very same array back as before.
    //
    // Loaded once per page, after first use, at idle time (requestIdleCallback,
    // else a short timer), so it never sits on the arrival's critical path. On arrival the derivation epoch moves, so every memoized
    // read rebuilds, and 'pdx-stated-positions' is dispatched for surfaces that
    // repaint themselves; the open profile is repainted in place. A failed or
    // empty fetch changes nothing.
    var PIPELINE_ENDPOINT = '/api/stated-positions';
    var _pipe = {};          // politician id → [card]
    var _pipeLoading = null;
    function _pipeIcon(key) {
      try {
        var m = window.ISSUE_MAP && window.ISSUE_MAP[key];
        var first = m && m.label ? String(m.label).trim().split(/\s+/)[0] : '';
        return (first && /[^\x00-\x7F]/.test(first)) ? first : '';
      } catch (e) { return ''; }
    }
    function _isPipelineCard(c) {
      return !!(c && c.provenance === 'pipeline' && c.issueKey &&
        (c.issueStance === 'support' || c.issueStance === 'oppose' || c.issueStance === 'mixed') &&
        c.source && /^https?:\/\//.test(String(c.source.url || '')));
    }
    // Fold one endpoint body in. Returns the ids that gained cards.
    function _ingestPipeline(body) {
      var gained = [];
      var cards = body && body.cards;
      if (!cards || typeof cards !== 'object') return gained;
      Object.keys(cards).forEach(function (pid) {
        var arr = cards[pid];
        if (!Array.isArray(arr)) return;
        var mine = _pipe[pid] || (_pipe[pid] = []);
        var have = {};
        mine.forEach(function (c) { have[c.issueKey] = 1; });
        var n = 0;
        arr.forEach(function (c) {
          if (!_isPipelineCard(c) || have[c.issueKey]) return;
          var card = {};
          for (var k in c) if (Object.prototype.hasOwnProperty.call(c, k)) card[k] = c[k];
          if (!card.icon) card.icon = _pipeIcon(card.issueKey);
          if (!card.pos) card.pos = card.issueStance;
          mine.push(card); have[card.issueKey] = 1; n++;
        });
        if (n) gained.push(pid);
      });
      var support = body.supportingEvidence;
      if (support && typeof support === 'object') {
        Object.keys(support).forEach(function (pid) {
          var byKey = support[pid];
          if (!byKey || typeof byKey !== 'object') return;
          var mine = Object.prototype.hasOwnProperty.call(_support, pid) ? _support[pid] : (_support[pid] = {});
          var added = false;
          Object.keys(byKey).forEach(function (key) {
            if (!Array.isArray(byKey[key])) return;
            var list = Object.prototype.hasOwnProperty.call(mine, key) ? mine[key] : (mine[key] = []);
            byKey[key].forEach(function (e) {
              if (!e || !e.source) return;
              if (list.some(function (x) { return x.stance === e.stance && x.source.link === e.source.link && x.source.excerpt === e.source.excerpt; })) return;
              list.push(e); added = true;
            });
          });
          if (added && gained.indexOf(pid) === -1) gained.push(pid);
        });
      }
      if (gained.length) _epoch++;
      return gained;
    }
    // The pipeline cards filed for this person: the id, its canonical and alias
    // forms, then the display-name slug — the same hops the curated list takes.
    function _pipelineFor(id, p) {
      var ids = [];
      var add = function (x) { if (x && ids.indexOf(x) === -1) ids.push(x); };
      add(id);
      try { add(window.PDXCanonicalPid(id)); } catch (e) {}
      if (id && STANCE_ALIASES[id]) add(STANCE_ALIASES[id]);
      try { if (typeof window.PDXProfilePid === 'function') add(window.PDXProfilePid(id)); } catch (e) {}
      if (p && p.name && id !== 'stephen_miller_ut') add(_stanceSlug(p.name));
      for (var i = 0; i < ids.length; i++) if (_pipe[ids[i]] && _pipe[ids[i]].length) return _pipe[ids[i]];
      return null;
    }
    var _mergeCache = {}, _mergeEpoch = 0;
    var _support = {}; // Pipeline Two supporting quotes: pid → issue key → [{ stance, source }]
    function _supportFor(id, p) {
      var ids = [];
      var add = function (x) { if (x && ids.indexOf(x) === -1) ids.push(x); };
      add(id);
      try { add(window.PDXCanonicalPid(id)); } catch (e) {}
      if (id && STANCE_ALIASES[id]) add(STANCE_ALIASES[id]);
      try { if (typeof window.PDXProfilePid === 'function') add(window.PDXProfilePid(id)); } catch (e) {}
      if (p && p.name && id !== 'stephen_miller_ut') add(_stanceSlug(p.name));
      var out = null;
      ids.forEach(function (x) {
        var byKey = Object.prototype.hasOwnProperty.call(_support, x) ? _support[x] : null;
        if (!byKey) return;
        out = out || {};
        Object.keys(byKey).forEach(function (k) { out[k] = (out[k] || []).concat(byKey[k]); });
      });
      return out;
    }
    function _supportUrl(s) { return typeof s === 'string' ? s : (s && (s.url || s.link)) || ''; }
    function _withSupporting(list, support) {
      if (!list || !support) return list;
      var changed = false;
      var out = list.map(function (c) {
        if (!c || !c.issueKey || !Object.prototype.hasOwnProperty.call(support, c.issueKey)) return c;
        var dir = c.issueStance || c.pos;
        var sources = Array.isArray(c.sources) ? c.sources.slice() : [];
        var added = false;
        support[c.issueKey].forEach(function (entry) {
          if (!entry || !entry.source || entry.stance !== dir) return;
          var src = entry.source;
          if (!/^https?:\/\//.test(String(src.link || src.url || '')) || !src.excerpt) return;
          if (!sources.length && c.source) {
            var primary = c.source;
            sources.push(typeof primary === 'string'
              ? { label: 'Source', link: primary, url: primary, excerpt: String(c.text || '') }
              : primary);
          }
          // The same hearing can already be in the evidence under its own link.
          var url = _supportUrl(src);
          if (sources.some(function (s) { return _supportUrl(s) === url && (typeof s === 'string' || s.excerpt === src.excerpt); })) return;
          sources.push(src);
          added = true;
        });
        if (!added) return c;
        var copy = {};
        for (var k in c) if (Object.prototype.hasOwnProperty.call(c, k)) copy[k] = c[k];
        copy.sources = sources;
        changed = true;
        return copy;
      });
      return changed ? out : list;
    }
    function _resolveStanceListMerged(id, p) {
      var curated = _resolveStanceList(id, p);
      var pipe = _pipelineFor(id, p);
      var support = _supportFor(id, p);
      if (!pipe && !support) return curated;
      if (_mergeEpoch !== _epoch) { _mergeCache = {}; _mergeEpoch = _epoch; }
      var mk = String(id == null ? '' : id) + '||' + String((p && p.name) || '') + '||' + _pdxLensTag();
      if (Object.prototype.hasOwnProperty.call(_mergeCache, mk) && _mergeCache[mk].c === curated) return _mergeCache[mk].v;
      var taken = {};
      (curated || []).forEach(function (s) { if (s && s.issueKey) taken[s.issueKey] = 1; });
      var fill = (pipe || []).filter(function (c) { return !taken[c.issueKey]; });
      var v = fill.length ? (curated || []).concat(fill) : curated;
      // Supporting quotes enrich a copy; the curated card's own content stays as it is.
      v = _withSupporting(v, support);
      _mergeCache[mk] = { c: curated, v: v };
      return v;
    }
    // SETTLED = the one fetch has finished, one way or the other (cards, an
    // empty body, a non-OK response, a network failure, or no fetch at all).
    // The profile scoreboard holds its figure until this is true, so it is set
    // on EVERY completion path — including the ones that gained nothing, which
    // used to finish silently and would otherwise hold the figure until the
    // scoreboard's own fallback deadline.
    var _pipeSettled = false;
    function _settlePipeline(gained) {
      if (_pipeSettled) return;
      _pipeSettled = true;
      var detail = { pids: gained || [], settled: true };
      try { document.dispatchEvent(new CustomEvent('pdx-stated-positions', { detail: detail })); } catch (e) {}
      // The hero listens on window (HERO_REPAINT in word-action.js); a document
      // event does not travel up to window, so it is announced there too.
      try { window.dispatchEvent(new CustomEvent('pdx-stated-positions', { detail: detail })); } catch (e) {}
    }
    // A person file (/p/<pid>) shows one person, and opening another person is a
    // new document, so it asks only for that person's cards (?pid=, plus the
    // alias and canonical forms _pipelineFor reads) instead of every
    // politician's ~18k cards. The server applies the same evidence gate.
    function _pipelineUrl() {
      try {
        if (!_isPersonFile()) return PIPELINE_ENDPOINT;
        var m = /^\/p\/([A-Za-z0-9_]+)\/?$/.exec(String(window.location.pathname || ''));
        if (!m) return PIPELINE_ENDPOINT;
        var id = m[1];
        var ids = [];
        var add = function (x) { if (x && typeof x === 'string' && ids.indexOf(x) === -1) ids.push(x); };
        add(id);
        try { add(window.PDXCanonicalPid(id)); } catch (e) {}
        if (STANCE_ALIASES[id]) add(STANCE_ALIASES[id]);
        // Cards can be filed under a spelling that aliases TO this id.
        Object.keys(STANCE_ALIASES).forEach(function (k) { if (STANCE_ALIASES[k] === id || ids.indexOf(STANCE_ALIASES[k]) !== -1) add(k); });
        try { if (typeof window.PDXProfilePid === 'function') add(window.PDXProfilePid(id)); } catch (e) {}
        try {
          var A = window.PDX_PROFILE_ALIAS;
          if (A && typeof A === 'object') {
            if (typeof A[id] === 'string') add(A[id]);
            var canon = ids.slice();
            Object.keys(A).forEach(function (k) { if (canon.indexOf(A[k]) !== -1) add(k); });
          }
        } catch (e) {}
        try {
          var d = (window.CMP_DATA && window.CMP_DATA[id]) || (window.PROFILES && window.PROFILES[id]) || null;
          if (d && d.name && id !== 'stephen_miller_ut') add(_stanceSlug(d.name));
        } catch (e) {}
        return PIPELINE_ENDPOINT + '?pid=' + ids.map(encodeURIComponent).join(',');
      } catch (e) { return PIPELINE_ENDPOINT; }
    }
    function _loadPipeline() {
      if (_pipeLoading) return _pipeLoading;
      if (typeof fetch !== 'function') {
        _pipeLoading = Promise.resolve([]);
        _settlePipeline([]);
        return _pipeLoading;
      }
      _pipeLoading = fetch(_pipelineUrl(), { headers: { accept: 'application/json' } })
        .then(function (res) { return res && res.ok ? res.json() : null; })
        .then(function (body) {
          var gained = (body && (body.count || body.supportingEvidence)) ? _ingestPipeline(body) : [];
          if (gained.length) _onPipeline(gained);
          _settlePipeline(gained);
          return gained;
        })
        .catch(function () { _settlePipeline([]); return []; });
      return _pipeLoading;
    }
    function _onPipeline(gained) {
      // Announced by _settlePipeline once the fetch has finished, gained or not.
      // Repaint the open profile in place when it gained a card (the same
      // in-place repaint the Evidence Locker fold uses).
      try {
        var cur = String(window._pdxCurrentProfileId || '');
        if (!cur || typeof window.openModal !== 'function') return;
        var d = (window.CMP_DATA && window.CMP_DATA[cur]) || (window.PROFILES && window.PROFILES[cur]) || null;
        var mine = _pipelineFor(cur, d);
        if (!mine && !_supportFor(cur, d)) return;
        var F = window._pdxFullIds;
        if (F && typeof F.has === 'function' && !F.has(cur)) return; // the full document repaints when it lands
        var body = document.getElementById('modal-body'), top = body ? body.scrollTop : 0;
        window.openModal(cur);
        if (body && top) body.scrollTop = top;
      } catch (e) {}
    }
    var _pipeArmed = false;
    // A person file (/p/<pid>) is opened to read that person's score, and the
    // score counts promoted pipeline cards. Deferring the fetch to idle time
    // (up to 4s) let the scoreboard paint a figure from the curated cards alone
    // and then jump when the pipeline cards landed, so on a person file the
    // fetch starts at once, beside the record request rather than after it.
    function _isPersonFile() {
      try { return /^\/p\/[A-Za-z0-9_]+\/?$/.test(String(window.location && window.location.pathname || '')); } catch (e) { return false; }
    }
    function _armPipeline() {
      if (_pipeArmed) return;
      _pipeArmed = true;
      try {
        if (_isPersonFile()) { _loadPipeline(); return; }
        // Idle time, never the arrival: the profile's own record request goes
        // first, and the pipeline cards repaint in place when they land.
        if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(function () { _loadPipeline(); }, { timeout: 4000 });
        else if (typeof setTimeout === 'function') setTimeout(_loadPipeline, 1500);
      } catch (e) {}
    }
    window.PDXPipelineStances = {
      endpoint: PIPELINE_ENDPOINT,
      load: _loadPipeline,
      settled: function () { return _pipeSettled; },
      ingest: _ingestPipeline,
      isPipeline: function (c) { return !!(c && c.provenance === 'pipeline'); },
      cards: function (id, p) { return (_pipelineFor(id, p) || []).slice(); },
      has: function (id, key, p) { return (_pipelineFor(id, p) || []).some(function (c) { return c.issueKey === key; }); }
    };
    // Evidence-type pill (display only). Prefers the type the API already
    // classified; otherwise derives it from the card's source label/URL with
    // the same conservative rules as netlify/lib/evidence-type.mjs. No type
    // → no pill, never a guess.
    var _EV_TYPE_LABELS = { vote: 'Vote', own_words: 'Own words', quoted_in_news: 'Quoted in news' };
    var _EV_VOTE = /\b(?:roll[- ]?calls?|recorded votes?|vote records?|voting records?)\b|\bclerk(?: of the house)?\b/i;
    var _EV_OWN = /\b(?:campaign page|campaign site|personal site|official (?:senate|house|government) page|(?:official|campaign) youtube channel|(?:house|senate) .+ committee video|committee video|floor (?:speech|remarks|statement|debate)|congressional record|hearing(?:s| transcript)?|(?:press|news) release|own (?:words|site|channel|social|page)|(?:official|campaign|own) (?:x |twitter |facebook |instagram )?account|x_post|social post)\b/i;
    var _EV_NEWS = /\bnews articles?|\bnews reports?|\bnews stor(?:y|ies)\b|\bpress coverage\b/i;
    function _evHostPath(url) {
      try {
        var u = new URL(String(url || ''));
        return { host: u.hostname.toLowerCase().replace(/^www\./, ''), path: u.pathname.toLowerCase() };
      } catch (e) { return { host: '', path: '' }; }
    }
    function _evBlob(s) {
      var label = String((s && s.source && s.source.label) || s && s.sourceLabel || '').replace(/^Source:\s*/i, '').trim();
      var typ = String((s && s.sourceType) || '');
      return (label + ' ' + typ).trim();
    }
    function _evIsVote(s) {
      if (_EV_VOTE.test(_evBlob(s))) return true;
      var hp = _evHostPath((s && s.source && s.source.url) || (s && s.sourceUrl) || '');
      if (hp.host === 'clerk.house.gov') return true;
      if (/(^|\.)congress\.gov$/.test(hp.host) && /\/(roll-call-vote|house-vote|senate-vote|votes)\b/.test(hp.path)) return true;
      if (/(^|\.)senate\.gov$/.test(hp.host) && /roll_?call|\/legislative\/lis\/roll/.test(hp.path)) return true;
      return false;
    }
    window._pdxEvidenceType = function (s) {
      if (!s) return null;
      var given = s.evidenceType;
      if (given === 'vote' || given === 'own_words' || given === 'quoted_in_news') return given;
      if (_evIsVote(s)) return 'vote';
      if (_EV_OWN.test(_evBlob(s))) return 'own_words';
      if (_EV_NEWS.test(_evBlob(s))) return 'quoted_in_news';
      return null;
    };
    window._pdxEvidenceTypePill = function (s) {
      var t = window._pdxEvidenceType(s);
      var label = t ? _EV_TYPE_LABELS[t] : '';
      if (!label) return '';
      return '<span class="stance-ev-type stance-ev-type-' + t + '">' + label + '</span>';
    };
    window._resolveStanceList = function (id, p) { _armPipeline(); return _resolveStanceListMerged(id, p); };

    // COLLAPSE RULE — first directional card wins.
    // An issueKey routinely carries more than one card: a stated-position card and a
    // narration card describing something that happened. Two rules were in play and
    // they disagreed: this map took LAST-wins while wordLedger (word-action.js) takes
    // FIRST-wins, so the same list could name two different cards as one issue's word.
    // Worse, last-wins let a non-directional ('mixed') narration card overwrite a
    // stated direction — and a 'mixed' stance short-circuits _issueRecordSummary,
    // minting "Mixed record" without the record ever being read. That is exactly the
    // soft middle Mixed is not allowed to be. So: first card wins, except that a
    // directional stance always outranks a non-directional one regardless of order.
    function _polPositionMap(id, p) {
      var out = {};
      var list = window._resolveStanceList(id, p);
      if (!list) return out;
      list.forEach(function(s) {
        if (!s || !s.issueKey) return;
        var stance = s.issueStance || s.pos || 'mixed';
        var prev = out[s.issueKey];
        // Keep the incumbent unless it is non-directional and this one is directional.
        if (prev && !(prev.stance === 'mixed' && stance !== 'mixed')) return;
        out[s.issueKey] = {
          stance: stance,
          topic: s.topic, text: s.text, icon: s.icon,
          evidence: s.evidence, source: s.source
        };
        // A promoted Evidence Locker card (see above) says so; a curated entry
        // carries no extra field at all.
        if (s.provenance === 'pipeline') { out[s.issueKey].provenance = 'pipeline'; out[s.issueKey].pipeline = s.pipeline; }
      });
      return out;
    }
    // MEMOIZED — see THE DERIVATION EPOCH at the top of this file.
    //
    // This map is the single stance source both scoring lanes read, and every read
    // is per (politician, issue): one presidential profile called it 1,295 times to
    // paint one screen, rebuilding the same ~20-key object from the same ~26-card
    // list each time. The result is a pure function of the curated list, so it is
    // computed once per politician per epoch and handed back by reference.
    //
    // Callers must not mutate the returned object. They never did — every call site
    // in the app reads `pm[issueKey].stance` and nothing writes — and the shared
    // reference is what makes the memo worth having.
    var _pmCache = {}, _pmEpoch = 0;
    function _pdxLensTag() {
      try {
        var VR = window.PDXVotingRecord;
        if (VR && typeof VR.billFocusLens === 'function') return VR.billFocusLens() || 'all';
      } catch (e) {}
      return 'all';
    }
    function _polPositionMapMemo(id, p) {
      var ep = _epoch;
      if (_pmEpoch !== ep) { _pmCache = {}; _pmEpoch = ep; }
      // The name is part of the key: _resolveStanceList falls back to a slug of the
      // display name, so the same id with a different profile can resolve a
      // different list. Cheap to include, and it removes the one way this could lie.
      var k = String(id == null ? '' : id) + '||' + String((p && p.name) || '') + '||' + _pdxLensTag();
      if (Object.prototype.hasOwnProperty.call(_pmCache, k)) return _pmCache[k];
      var v = _polPositionMap(id, p);
      _pmCache[k] = v;
      return v;
    }
    window._polPositionMap = _polPositionMapMemo;

    // ── Stance-vs-Record engine ("say vs. do") ─────────────────────────────────
    // Pure, side-effect-free derivation that compares what a politician SAYS (their
    // documented stance, from _polPositionMap / ISSUE_STANCE_DATA) against what they
    // actually DID (their voting record, from the /api/voting-record Function). Both
    // sides are keyed by the SAME ISSUE_MAP issueKey, so the comparison is one-to-one.
    //
    // The linchpin is the `supportMeaning` field the API attaches to every measure↔
    // issue mapping: 'yea_supports' means a YEA vote ADVANCES that issue, 'yea_opposes'
    // means a YEA vote CUTS AGAINST it. This is what makes verdicts correct even for
    // multi-issue / omnibus bills, where a single vote means opposite things for
    // different issues. Concrete example — H.R. 1 (One Big Beautiful Bill Act), on
    // which a member votes YEA:
    //   • issue 'lower_taxes'  mapping supportMeaning 'yea_supports'
    //       → the YEA effectively SUPPORTS lowering taxes.
    //   • issue 'healthcare'   mapping supportMeaning 'yea_opposes' (it cut Medicaid)
    //       → the SAME YEA effectively OPPOSES expanding healthcare access.
    // So a member who SAYS they support both lower taxes and healthcare access is
    // scored 'consistent' on taxes but 'contradicts' on healthcare — from one vote,
    // because each issue mapping carries its own supportMeaning. Without that field a
    // naive "yea = support everything" reading would be wrong on every omnibus bill.
    //
    // Verdict vocabulary (per single record, per issue):
    //   consistent   — the action matches the stated stance
    //   contradicts  — the action runs against the stated stance
    //   mixed        — the stance itself is 'mixed' (no single expectation)
    //   no_position  — the member took no position on the vote (present / not voting)
    //   no_stance    — there is no documented stance to compare against
    // Nothing here renders anything or mutates its inputs — callers (Phase 3 UI) turn
    // these values into badges/highlights.

    // Down-weight procedural/motion votes so a messaging motion can't outweigh a
    // substantive passage vote in the aggregate verdict.
    var _RECORD_PROCEDURAL_FACTOR = 0.25;

    // ── ONE WEIGHTED POINT PER BILL PER ISSUE ─────────────────────────────────
    // A bill can take dozens of roll calls on its way through the Senate — Ossoff's
    // H.R. 1 file is 17 procedural votes (motions to commit, to waive, to proceed)
    // and one passage vote — and each one used to count as its own act on every issue
    // the bill touches. One long bill therefore outweighed a dozen ordinary ones.
    // Now a bill is ONE point on each issue it maps to (a bill still counts on EVERY
    // issue it touches; it just counts once on each):
    //   · BILL      = congress + parent measure. A vote on an amendment folds into the
    //                 bill it amends (parentMeasureId), so "bill and its amendments"
    //                 is one bill. A record with no measureId (a non-vote act, or a
    //                 vote the feed could not tie to a measure) stays its own point.
    //   · WEIGHTS   = the bill's final passage / disposition vote carries 50% of the
    //                 point; every other vote on the bill splits the other 50%. With no
    //                 disposition vote on the issue, all votes split the point evenly.
    //                 Several disposition votes (passage + concur in the House
    //                 amendment) share the 50%.
    //   · NO SHARE  = a vote with no direction (Present, Not Voting) carries no share.
    //                 Direction is the site's own read — _voteEffectiveSupport — so the
    //                 recommit inversion and each mapping's supportMeaning still apply.
    //   · THRESHOLDS = a bill counts as 1 toward every "judged" count and floor. The
    //                 point's SPLIT (say 90% backs it / 10% contradicts) only feeds the
    //                 percentage. The 95/65 bands and the issue floors are unchanged.
    // ── THE MEDIUM PATH (approved by Colt, Dec 17, 2026) ─────────────────────
    // This replaces the old 50/50 split, which shared the 50% among every final
    // vote and let a later vote dilute an earlier one. Now, for ONE bill, ONE
    // chamber, ONE topic:
    //   · ANCHOR    = the LAST final (disposition) vote the member cast on the
    //                 bill: passage, concurrence, or a veto override. A veto
    //                 override REPLACES the original passage vote, it does not
    //                 share with it; an earlier final vote (a failed suspension
    //                 attempt, the first passage before a veto) is listed as
    //                 replaced, with a one-line reason, and carries no share.
    //   · AT LEAST HALF = the anchor always owns at least 0.5 of the bill's
    //                 point, and the whole point when nothing else qualifies.
    //   · THE OTHER HALF = filled by the bill's other votes (amendments,
    //                 motions, cloture). Amendments that substantively change the
    //                 bill's core come first; when they need the room, the other
    //                 votes are listed as excluded (beyond the cap) with a reason.
    //   · SUBSTANTIVE AMENDMENT LINE = each substantive amendment also gets its
    //                 own 0.5 on a separate line, but one bill never totals more
    //                 than 1.5 points in one chamber. Lines past the cap are
    //                 listed as excluded with a reason and earn nothing.
    //   · CLOTURE   = unchanged (PR #1678): procedural, never the anchor, and a
    //                 bill with only procedural / cloture votes counts at the 0.25
    //                 procedural factor until a final vote replaces it.
    // Nothing here is a weight on a bill or a topic: it decides which of one
    // member's votes on one bill speak for that bill, and how many points the
    // bill can hold at most.
    var _DISPOSITION_TYPES = { passage: 1, concurrence: 1, veto_override: 1 };
    var _BILL_BASE_POINT = 1;
    var _BILL_ANCHOR_MIN = 0.5;
    var _SUBSTANTIVE_AMENDMENT_LINE = 0.5;
    var _BILL_CHAMBER_CAP = 1.5;
    // An amendment that substantively changes the bill's core provisions. The
    // curated flag (substantiveAmendment / isSubstantiveAmendment, on the item or on
    // its issue mapping) decides; an amendment in the nature of a substitute
    // rewrites the whole bill, so it qualifies on its face. Anything else is an
    // ordinary amendment. Never a procedural vote.
    var _SUBSTITUTE_RE = /in the nature of a substitute/i;
    function _isSubstantiveAmendment(item, mapping) {
      if (!item || item.kind !== 'vote' || !item.isAmendment || item.isProcedural) return false;
      if (item.substantiveAmendment === true || item.isSubstantiveAmendment === true) return true;
      if (mapping && (mapping.substantiveAmendment === true || mapping.isSubstantiveAmendment === true)) return true;
      if (item.substantiveAmendment === false || item.isSubstantiveAmendment === false) return false;
      return _SUBSTITUTE_RE.test(String(item.title || '')) || _SUBSTITUTE_RE.test(String(item.action || ''));
    }
    // A president's regular veto: the presidential lane's own record item
    // (consistency.js execRecordsFor), never a floor vote.
    function _isExecVeto(item) {
      return !!item && item.execAction === true && item.actionClass === 'vetoed_law';
    }
    function _rowOrder(a, b) {
      var da = String((a.item && a.item.date) || ''), db = String((b.item && b.item.date) || '');
      if (da !== db) return da < db ? -1 : 1;
      var ra = Number(a.item && a.item.rollcallId) || 0, rb = Number(b.item && b.item.rollcallId) || 0;
      if (ra !== rb) return ra < rb ? -1 : 1;
      return a.i - b.i;
    }
    // The bill's point, line by line. rows = [{ item, eff, mapping? }]. Returns
    // { shares: [...] (same length as rows), lines: [{ index, share, part, reason }],
    //   total, anchor (row index or -1) }. part is one of 'final', 'other_half',
    // 'amendment_line', 'split', 'veto', 'excluded', 'no_direction'. Every row
    // gets exactly one line, and every excluded row says why in one line.
    function _billPointLines(rows) {
      rows = rows || [];
      var n = rows.length, shares = [], lines = [], i;
      for (i = 0; i < n; i++) { shares.push(0); lines.push(null); }
      var set = function (k, share, part, reason) { shares[k] = share; lines[k] = { index: k, share: share, part: part, reason: reason || '' }; };
      var dir = [];
      for (i = 0; i < n; i++) {
        var e = rows[i] && rows[i].eff;
        if (e === null || typeof e === 'undefined') set(i, 0, 'no_direction', 'No yea or nay on record (Present or Not Voting), so it carries no share.');
        else dir.push({ i: i, item: rows[i].item, mapping: rows[i].mapping });
      }
      var finish = function (anchor) {
        var t = 0; for (var q = 0; q < n; q++) t += shares[q];
        return { shares: shares, lines: lines, total: t, anchor: anchor };
      };
      if (!dir.length) return finish(-1);
      dir.sort(_rowOrder);
      // THE PRESIDENT'S VETO: full weight, on the president's own axis, and it
      // replaces (never stacks with) any other act on file for that bill.
      var vetoes = dir.filter(function (r) { return _isExecVeto(r.item); });
      if (vetoes.length) {
        var v = vetoes[vetoes.length - 1];
        dir.forEach(function (r) {
          if (r === v) set(r.i, _BILL_BASE_POINT, 'veto', 'Veto: the president’s final action on this bill, counted at full weight.');
          else set(r.i, 0, 'excluded', 'Replaced by the veto, which is the president’s final action on this bill.');
        });
        return finish(v.i);
      }
      var disp = dir.filter(function (r) { return _isDispositionVote(r.item); });
      var anchor = disp.length ? disp[disp.length - 1] : null;
      var subst = [], other = [];
      dir.forEach(function (r) {
        if (r === anchor) return;
        if (_isDispositionVote(r.item)) {
          set(r.i, 0, 'excluded', 'Replaced by a later final vote on this bill' +
            (anchor.item && anchor.item.date ? ' (' + String(anchor.item.date).slice(0, 10) + ')' : '') + '.');
          return;
        }
        if (_isSubstantiveAmendment(r.item, r.mapping)) subst.push(r); else other.push(r);
      });
      var budget = _BILL_CHAMBER_CAP;
      if (!anchor) {
        // No final vote on file: the bill's base point is shared evenly by its
        // votes, exactly as before (and the 0.25 procedural factor still applies
        // where they are all procedural). A substantive amendment still earns its
        // own line, up to the cap.
        var pool = other.concat(subst);
        pool.forEach(function (r) { set(r.i, _BILL_BASE_POINT / pool.length, 'split', 'No final vote on file yet, so the bill’s point is shared by its votes.'); });
        budget -= _BILL_BASE_POINT;
        subst.forEach(function (r) {
          if (budget >= _SUBSTANTIVE_AMENDMENT_LINE - 1e-9) {
            budget -= _SUBSTANTIVE_AMENDMENT_LINE;
            set(r.i, shares[r.i] + _SUBSTANTIVE_AMENDMENT_LINE, 'amendment_line', 'Substantive amendment: its share of the bill plus its own 0.5 line.');
          } else {
            lines[r.i].reason = 'Substantive amendment past the 1.5-point cap for one bill in one chamber: no extra line.';
          }
        });
        return finish(-1);
      }
      // ANCHORED. Own lines for substantive amendments come out of the room above
      // the base point (1.5 - 1 = one line); more of them take the other half
      // before any motion or ordinary amendment does.
      var ownLines = Math.min(subst.length, Math.round((_BILL_CHAMBER_CAP - _BILL_BASE_POINT) / _SUBSTANTIVE_AMENDMENT_LINE));
      var fillBySubst = subst.length > ownLines;
      var anchorShare = (fillBySubst || other.length) ? _BILL_ANCHOR_MIN : _BILL_BASE_POINT;
      set(anchor.i, anchorShare, 'final', anchorShare === _BILL_BASE_POINT
        ? 'Final vote on this bill: it carries the whole point.'
        : 'Final vote on this bill: it always carries at least half the point.');
      var used = anchorShare;
      if (fillBySubst) {
        // The first substantive amendment past the own-line room takes the other half.
        var fillR = subst[ownLines];
        set(fillR.i, _BILL_BASE_POINT - _BILL_ANCHOR_MIN, 'other_half', 'Substantive amendment: it fills the other half of the bill’s point (substantive amendments come first).');
        used += _BILL_BASE_POINT - _BILL_ANCHOR_MIN;
        other.forEach(function (r) {
          set(r.i, 0, 'excluded', 'Beyond the cap: the other half of this bill’s point went to a substantive amendment.');
        });
      } else if (other.length) {
        other.forEach(function (r) {
          set(r.i, (_BILL_BASE_POINT - _BILL_ANCHOR_MIN) / other.length, 'other_half', 'Other vote on this bill: shares the other half of the point.');
        });
        used += _BILL_BASE_POINT - _BILL_ANCHOR_MIN;
      }
      subst.forEach(function (r, k) {
        if (fillBySubst && k === ownLines) return;
        if (k < ownLines && used + _SUBSTANTIVE_AMENDMENT_LINE <= _BILL_CHAMBER_CAP + 1e-9) {
          set(r.i, _SUBSTANTIVE_AMENDMENT_LINE, 'amendment_line', 'Substantive amendment: its own 0.5 line on this bill.');
          used += _SUBSTANTIVE_AMENDMENT_LINE;
        } else {
          set(r.i, 0, 'excluded', 'Beyond the cap: one bill counts at most 1.5 points in one chamber.');
        }
      });
      return finish(anchor.i);
    }
    // THE FEED FILES SOME FLOOR ROLL CALLS UNDER actionType 'passage' THAT ARE NOT
    // THE BILL'S DISPOSITION: 325 rows at the time of writing — chair rulings ("On the
    // Decision of the Chair"), points of order, and conference closings ("On Closing
    // Portions of the Conference"). Without this list a ruling of the chair would take
    // the 50% that belongs to the vote that actually passed or killed the bill. They
    // still count as ordinary (non-disposition) votes on the bill. The other phrases
    // are belt and braces for the same kind of mislabel.
    var _NOT_DISPOSITION_RE =
      /decision of the chair|point of order|closing portions|motion to table|reconsider|motion to waive|motion to proceed|recommit|motion to commit/i;
    // recommit / motion to commit (Dec 17, 2026): some seeded roll calls file "On
    // Motion to Recommit" / "On Motion to Commit" under actionType 'passage'. Under
    // the medium path the last final vote anchors the bill, so a mislabeled motion
    // would otherwise read as a final vote that "replaces" the real passage vote.
    // It is a motion and shares the other half like any motion.
    function _isDispositionVote(item) {
      return !!item && item.kind === 'vote' && !!_DISPOSITION_TYPES[item.actionType] &&
        !item.isProcedural && !item.isAmendment &&
        !_NOT_DISPOSITION_RE.test(String(item.action || ''));
    }
    // 'v|<congress>|<parent measure or measure>' for a roll call tied to a measure;
    // null for anything that must stand alone.
    function _billFoldKey(item) {
      if (!item || item.kind !== 'vote' || !item.measureId) return null;
      // One member sits in one chamber, so a member's bill key is already that
      // chamber's point (Dec 17, 2026). The chamber is deliberately NOT part of the
      // key: the seeds carry some cells filed under both chambers for one member on
      // the same day (a cross-attribution artifact), and splitting on it would
      // count those bills twice.
      return 'v|' + item.congress + '|' + (item.parentMeasureId || item.measureId);
    }
    // A president's acts on one bill (congress + bill number). Used only to let a
    // veto replace any other act the president has on file for the same bill.
    function _execBillKey(item) {
      if (!item || item.execAction !== true || item.kind === 'vote') return null;
      var num = String(item.measureNumber || '').trim();
      if (!num || typeof item.congress !== 'number') return null;
      return 'x|' + item.congress + '|' + num.toUpperCase().replace(/\s+/g, ' ');
    }
    // Shares of ONE bill's point on ONE issue. `rows` = [{ item, eff }] for every vote
    // on the bill mapped to the issue; returns an array of the same length (0 for a vote
    // with no direction). The directional shares sum to exactly 1.
    // Shares of ONE bill's point on ONE issue, from _billPointLines (the medium
    // path above). Same length as rows; 0 for a vote with no direction or an
    // excluded vote. The shares sum to the bill's points: 1, or up to 1.5 with
    // substantive amendment lines.
    function _billShares(rows) {
      return _billPointLines(rows).shares;
    }
    // ── ONE PER IDEA, NO WEIGHTS (Dec 13 and Dec 14, 2026) ───────────────────
    // Bill weights are retired. Nothing here reads a mapping's `weight` or its
    // `isPrimary` flag, and provision levels are never read. The API sends
    // `provisionPoints` on a mapping = the NUMBER of the bill's provision rows
    // (separate ideas) on that key and direction: every row with a key and a side
    // counts exactly 1, removed rows count 0 (netlify/lib/vr-provision-weights-core.mjs).
    // A bill with 6 separate ideas on a topic counts 6 there; a bill with no
    // provision rows on that side counts 1, one full vote. It sizes the bill by how
    // many of its ideas touch the topic; it never picks the bill's side.
    var _PROVISION_DEFAULT_POINTS = 1;
    function _provisionFactor(mapping) {
      var p = mapping ? Number(mapping.provisionPoints) : NaN;
      return (isFinite(p) && p > 0) ? p / _PROVISION_DEFAULT_POINTS : 1;
    }
    // One factor per bill: the bill's own mapping (not an amendment's) when a vote on
    // the bill itself is in the group, else the largest count in the group.
    function _billFactor(rows) {
      var own = null, max = 0, i;
      for (i = 0; i < rows.length; i++) {
        var it = rows[i].item, f = _provisionFactor(rows[i].mapping);
        if (f > max) max = f;
        if (own === null && it && !it.isAmendment && (!it.parentMeasureId || it.parentMeasureId === it.measureId)) own = f;
      }
      return own !== null ? own : (max || 1);
    }
    window._PDX_PROVISION_DEFAULT_POINTS = _PROVISION_DEFAULT_POINTS;
    window._pdxProvisionFactor = _provisionFactor;
    window._pdxBillFactor = _billFactor;

    // For _issueRecordSummary: Map(record item → { g: bill key, p: share of the bill's
    // point, f: score-weight factor, x: the bill's provision-weight factor, first:
    // true on the first row of each bill }).
    function _billPoints(issueKey, records) {
      var groups = {}, order = [], out = new Map();
      // A president's veto replaces their other acts on the same bill: those acts
      // fold with it (and only when a veto is there, so nothing else moves).
      var vetoBills = {};
      records.forEach(function (item) {
        var xk = _isExecVeto(item) ? _execBillKey(item) : null;
        if (xk && _findIssueMapping(item, issueKey)) vetoBills[xk] = 1;
      });
      records.forEach(function (item, idx) {
        var m = _findIssueMapping(item, issueKey);
        if (!m) return;
        var xk2 = _execBillKey(item);
        var gk = _billFoldKey(item) || ((xk2 && vetoBills[xk2]) ? xk2 : null) || ('s|' + idx);
        if (!groups[gk]) { groups[gk] = []; order.push(gk); }
        groups[gk].push({ item: item, mapping: m, eff: _voteEffectiveSupport(item, m.supportMeaning) });
      });
      order.forEach(function (gk) {
        var rows = groups[gk], pl = _billPointLines(rows), sh = pl.shares;
        // Today's procedural discount (a quarter weight) is kept on the SCORE WEIGHT
        // only where a bill's whole point rests on procedural votes. It feeds the
        // evidence units, never the percentage or a count.
        var dirRows = rows.filter(function (r) { return r.eff !== null && typeof r.eff !== 'undefined'; });
        var allProc = dirRows.length > 0 && dirRows.every(function (r) { return r.item && r.item.isProcedural; });
        var bx = _billFactor(rows);
        var both = rows.some(function (r) { return r.mapping && r.mapping.bothSides; });
        // For a bill filed both ways: did the member push the measure forward? The
        // disposition vote decides, else the latest directional vote (same settler
        // rule the one-point fold uses).
        var advM = null;
        if (both) {
          var settler = null;
          rows.forEach(function (r) {
            if (_measureAdvanced(r.item) === null) return;
            var d = _isDispositionVote(r.item), dt = String((r.item && r.item.date) || '');
            if (!settler || (d && !settler.d) || (d === settler.d && dt >= settler.dt)) settler = { d: d, dt: dt, item: r.item };
          });
          if (settler) advM = _measureAdvanced(settler.item);
        }
        rows.forEach(function (r, i) {
          out.set(r.item, { g: gk, p: sh[i], f: allProc ? _RECORD_PROCEDURAL_FACTOR : 1, x: bx, first: i === 0, both: both, advM: advM, line: pl.lines[i] });
        });
      });
      return out;
    }

    // Which side a bill's one weighted point leans on (true = advances the issue).
    // Same arithmetic as the scorer and the direction index: passage 50% / rest 50%,
    // even average when there is no disposition vote, and an exact 50/50 settled by
    // the vote that decided the bill. Null when the bill has no directional vote.
    // Exported so the drawer tally (consistency.js) can count the same bills the chip does.
    function _billPointAdvances(rows) {
      var pl = _billPointLines(rows), sh = pl.shares, half = pl.total / 2, share = 0, settler = null, k, any = false;
      for (k = 0; k < rows.length; k++) {
        if (rows[k].eff === null || typeof rows[k].eff === 'undefined') continue;
        any = true;
        if (rows[k].eff) share += sh[k];
        var d = _isDispositionVote(rows[k].item), dt = String((rows[k].item && rows[k].item.date) || '');
        if (!settler || (d && !settler.d) || (d === settler.d && dt >= settler.dt)) {
          settler = { d: d, dt: dt, eff: rows[k].eff };
        }
      }
      if (!any) return null;
      if (share > half + 1e-9) return true;
      if (share < half - 1e-9) return false;
      return !!(settler && settler.eff);
    }
    window._pdxBillFoldKey = _billFoldKey;
    window._pdxIsDispositionVote = _isDispositionVote;
    window._pdxBillShares = _billShares;
    window._pdxBillPointLines = _billPointLines;
    window._pdxIsSubstantiveAmendment = _isSubstantiveAmendment;
    window._pdxIsExecVeto = _isExecVeto;
    window._PDX_BILL_RULES = { anchorMin: _BILL_ANCHOR_MIN, basePoint: _BILL_BASE_POINT,
      substantiveAmendmentLine: _SUBSTANTIVE_AMENDMENT_LINE, chamberCap: _BILL_CHAMBER_CAP,
      proceduralFactor: _RECORD_PROCEDURAL_FACTOR };
    window._pdxBillPointAdvances = _billPointAdvances;

    // Honest depth on a reading that now starts at one bill. 4+ bills carry no tag
    // because that is already enough record to call a pattern without a caveat.
    function _rdStrengthTag(n) {
      if (typeof n !== 'number' || !isFinite(n) || n < 1) return '';
      if (n <= 1) return 'Early signal';
      if (n <= 3) return 'Light record';
      return '';
    }
    window._pdxRecordStrengthTag = _rdStrengthTag;


    var _RECORD_SUMMARY_LABEL = {
      consistent:  'Backed up',
      contradicts: 'Says one thing, does another',
      mixed:       'Mixed record',
      no_position: 'No clear position in votes',
      no_stance:   'No stated stance',
      no_record:   'No voting record yet'
    };

    // ── EVERY CURATED MAPPING IS EQUAL ─────────────────────────────────────────
    // A curated measure→issue mapping says THAT a bill touches an issue and WHICH
    // WAY a yea cuts on it (supportMeaning). It carries no strength. The `weight`
    // column still exists in the data and still ships on the API, but no scoring,
    // gating or promotion path reads it: every mapping that reaches a vote counts
    // as exactly one unit, _MAPPING_UNIT, before the separate procedural discount
    // (which is about the KIND OF VOTE, not about the mapping). The `isPrimary`
    // flag is a display/filter label for the bill's main topic and is not a score
    // modifier either. Changing either field on a row moves no stance verdict.
    var _MAPPING_UNIT = 100;

    // A bill mapped to BOTH sides of one key — a yea_supports row and a
    // yea_opposes row on the same issueKey, as S. 5653 files for tribal
    // consultation and mine cleanup — has said, in its own curation, that a yea
    // advances the issue and cuts against it at once. Neither row may win by
    // being listed first, so the vote moves that key in NEITHER direction.
    var _BOTH_SIDES = 'both_sides';

    // Find the issue mapping on a record item that matches `issueKey` (a record can
    // map to several issues; we want THIS issue's supportMeaning). Returns null when
    // the record doesn't pertain to the issue. When the record maps the key to both
    // sides, returns a copy of the first row whose supportMeaning is _BOTH_SIDES
    // (and `bothSides: true`), which _voteEffectiveSupport reads as no direction.
    function _findIssueMapping(item, issueKey) {
      if (!item || !item.issues || !item.issues.length) return null;
      var first = null, sup = false, opp = false;
      for (var i = 0; i < item.issues.length; i++) {
        var m = item.issues[i];
        if (!m || m.issueKey !== issueKey) continue;
        if (!first) first = m;
        if (m.supportMeaning === 'yea_opposes') opp = true; else sup = true;
      }
      if (!first) return null;
      if (!(sup && opp)) return first;
      var both = {};
      for (var k in first) if (Object.prototype.hasOwnProperty.call(first, k)) both[k] = first[k];
      both.supportMeaning = _BOTH_SIDES;
      both.bothSides = true;
      // BOTH SIDES EACH COUNT (approved audit fix, Dec 2026). sides holds one
      // mapping per side, so a scorer can count each side on its own: each
      // separate idea counts 1 on its side. A yea that advances the bill supports
      // the yea_supports side and opposes the yea_opposes side; a nay flips both.
      both.sides = [];
      var seenSide = {};
      for (var j = 0; j < item.issues.length; j++) {
        var mj = item.issues[j];
        if (!mj || mj.issueKey !== issueKey) continue;
        var sk = mj.supportMeaning === 'yea_opposes' ? 'yea_opposes' : 'yea_supports';
        if (seenSide[sk]) continue;
        seenSide[sk] = true;
        both.sides.push(mj);
      }
      return both;
    }
    window._pdxIssueMapping = _findIssueMapping;
    window._PDX_BOTH_SIDES = _BOTH_SIDES;
    window._PDX_MAPPING_UNIT = _MAPPING_UNIT;

    // yea → advances the measure; nay → opposes it; present/not-voting → no position.
    function _positionAdvances(position) {
      if (position === 'yea') return true;
      if (position === 'nay') return false;
      return null; // 'present', 'not_voting', or anything unrecognised
    }

    // Does this action effectively SUPPORT the issue, given the mapping's
    // supportMeaning? Returns true (supports), false (opposes) or null (no position).
    //
    // Works for both kinds of record the API returns:
    //   • votes     — item.position is 'yea'|'nay'|'present'|'not_voting'
    //   • positions — item.supports is true|false|null (e.g. sponsor/cosponsor/amicus)
    // For convenience a raw position string may be passed instead of an item object.
    // The mapping direction is applied last: 'yea_opposes' flips the effective read,
    // which is precisely what keeps multi-issue bills correct (see block comment).
    function _voteEffectiveSupport(itemOrPosition, supportMeaning) {
      var advances; // did the actor push the MEASURE forward? true / false / null
      if (typeof itemOrPosition === 'string') {
        advances = _positionAdvances(itemOrPosition);
      } else if (itemOrPosition && itemOrPosition.kind === 'position') {
        // A co-sponsorship / amicus etc.: `supports` says if it advanced the measure.
        advances = (typeof itemOrPosition.supports === 'boolean') ? itemOrPosition.supports : null;
      } else if (itemOrPosition && typeof itemOrPosition === 'object') {
        advances = _positionAdvances(itemOrPosition.position);
      } else {
        return null;
      }
      if (advances === null) return null;
      // Both sides of one key on one bill: no direction on that key (see _BOTH_SIDES).
      if (supportMeaning === _BOTH_SIDES) return null;
      // PROCEDURAL INVERSION: on a motion to recommit or to table, a yea BLOCKS the
      // measure, so `advances` above is backwards. The Function marks those roll calls
      // (item.advanceInverted, from yeaBlocksMeasure() in vr-pack.ts / voting-record.mts)
      // rather than having this file re-parse vote questions. This is a separate step
      // from `supportMeaning` below: this one fixes vote→measure, that one measure→issue.
      // Without it, a member who votes NAY on recommitting a bill they support reads as
      // opposing it — a fabricated contradiction that the procedural down-weight only
      // shrinks, never corrects.
      if (itemOrPosition && typeof itemOrPosition === 'object' && itemOrPosition.advanceInverted) {
        advances = !advances;
      }
      // 'yea_opposes' inverts the mapping; anything else (incl. undefined) is treated
      // as the safe default 'yea_supports'.
      return (supportMeaning === 'yea_opposes') ? !advances : advances;
    }

    // Compare ONE stance to ONE action's effective support → a verdict token.
    // stance ∈ 'support'|'oppose'|'mixed'|falsy; effectiveSupport ∈ true|false|null.
    function _stanceVoteVerdict(stance, effectiveSupport) {
      if (!stance) return 'no_stance';
      if (effectiveSupport === null || typeof effectiveSupport === 'undefined') return 'no_position';
      if (stance === 'mixed') return 'mixed';
      if (stance === 'support') return effectiveSupport ? 'consistent' : 'contradicts';
      if (stance === 'oppose')  return effectiveSupport ? 'contradicts' : 'consistent';
      return 'mixed'; // unknown stance value — defensive
    }

    // ── THE MIXED GATE — one rule, every lane ─────────────────────────────────
    // Mixed is a finding, not a shrug. It is only honest when the record itself
    // points two ways on the same issue and neither direction dominates. Anything
    // else has a truthful name already: a clear break is a contradiction, and a thin
    // or directionless record is "not enough record yet".
    //
    // Given the weighted score each side of an issue carries, this returns the ONE
    // net verdict every surface must use. consistency.js routes its curated
    // formal-action and say-vs-do lanes through the same function (window
    // ._pdxMixedGate) so a homepage tally and a profile issue row cannot reach
    // different conclusions from the same evidence.
    //
    // The split is read against the match cutoffs (_pdxMatchBand below): the share
    // of the weight that backs the word must reach 95% to be "Backed up", 65% to
    // < 95% is Mixed, and under 65% is a contradiction. A lone tested action
    // therefore always resolves — 100% of the weight sits on one side — which is
    // why a signature law that breaks the claim reads "Says one thing, does
    // another" rather than sliding into the middle. _MIXED_DOMINANCE is kept as an
    // exported constant for older readers; the gate no longer uses it.
    var _MIXED_DOMINANCE = 2 / 3;

    // …and weight alone was not enough. A single item can carry weight in BOTH
    // directions — one omnibus law that advances an issue in section 2 and undercuts
    // it in section 7, or one curated receipt scored both ways — and the dominance
    // test read that as a genuine split, so a row with exactly one piece of evidence
    // on it could still print "Mixed record". That is the soft middle wearing the
    // gate's clothes: an argument about ONE document is not a record pulling two
    // ways, it is one document that needs reading, and calling it Mixed launders a
    // thin file into a finding.
    //
    // So Mixed now needs a headcount as well as a balance: at least this many
    // separately judged directional items. Below it the leading side takes the row
    // outright, and a genuine tie with nothing to break it falls through to
    // no_position, which every lane reads out as "Not enough record yet".
    var _MIXED_MIN_ITEMS = 2;

    // `judgedItems` is the number of separately judged directional items behind the
    // two scores — votes, formal actions, receipts, or issue rows, depending on the
    // lane, but always countable things and never a weight. Omitting it is not a way
    // to skip the floor: an unknown headcount is treated as one item, so a caller
    // that has not been taught to count cannot mint Mixed by silence.
    function _pdxMixedGate(consistentScore, contradictScore, judgedItems) {
      var cons = (typeof consistentScore === 'number' && consistentScore > 0) ? consistentScore : 0;
      var contra = (typeof contradictScore === 'number' && contradictScore > 0) ? contradictScore : 0;
      var total = cons + contra;
      if (total <= 0) return 'no_position';            // nothing directional to weigh
      // Both directions must be materially present before "split" is even on the
      // table. One-sided weight resolves here rather than falling through the
      // dominance arithmetic, so the rule reads the way it is written.
      if (contra <= 0) return 'consistent';
      if (cons <= 0) return 'contradicts';
      var n = (typeof judgedItems === 'number' && isFinite(judgedItems)) ? Math.floor(judgedItems) : 1;
      if (n < _MIXED_MIN_ITEMS) {
        // One item cannot be split, but it still has to clear the cutoffs: below
        // 95% it is not "Backed up", below 65% it is a contradiction, and the band
        // in between is thin rather than Mixed.
        var one = _pdxMatchBand(100 * cons / total);
        return one === 'mixed' ? 'no_position' : one;
      }
      return _pdxMatchBand(100 * cons / total);       // ≥95 backed up · 65–<95 mixed · <65 contradicted
    }

    // ── THE MATCH CUTOFFS — one ladder, every surface ─────────────────────────
    // The share of a record that backs the word decides its bucket:
    //   Backed up     ≥ 95%
    //   Mixed         65% to < 95%
    //   Contradicted  < 65%
    // Nothing under 95% is "Backed up". The share is rounded first, so the label
    // always agrees with the whole-number percentage printed beside it.
    var _MATCH_BACKED_MIN = 95;
    var _MATCH_MIXED_MIN = 65;
    function _pdxMatchBand(pct) {
      if (typeof pct !== 'number' || !isFinite(pct)) return null;
      var r = Math.round(pct);
      if (r >= _MATCH_BACKED_MIN) return 'consistent';
      if (r >= _MATCH_MIXED_MIN) return 'mixed';
      return 'contradicts';
    }
    window._pdxMatchBand = _pdxMatchBand;
    // ── THE OVERALL HEADLINE VERDICT — five tiers (Colt, Dec 26, 2026) ───────
    // The overall Word vs Action percentage gets a finer ladder than the
    // per-issue match cutoffs above, so a 91% record no longer reads the same
    // "Mixed record" as a 66% one:
    //   85–100  Backed up                  (green)
    //   70–84   Mostly backs it up         (soft green)
    //   50–69   Mixed record               (gold)
    //   30–49   Mostly contradicts         (orange-red)
    //    0–29   Says one thing, does another (red)
    // DISPLAY ONLY, and only for the overall headline. _pdxMatchBand and the
    // per-issue Mixed gate are untouched, so per-issue tokens, the bucket
    // counts and the percentage arithmetic do not move. The share is rounded
    // first, so the word agrees with the whole-number percentage beside it.
    var _HEADLINE_TIERS = [
      { min: 85, tier: 'backed_up',          label: 'Backed up',                   ico: '✓', tone: 'good',      color: '#6ee7a0', short: 'Their record backs up what they say.' },
      { min: 70, tier: 'mostly_backed',      label: 'Mostly backs it up',          ico: '✓', tone: 'good-soft', color: '#bef5d0', short: 'Their record mostly backs up what they say.' },
      { min: 50, tier: 'mixed',              label: 'Mixed record',                ico: '◑', tone: 'warn',      color: '#f5c842', short: 'Their record cuts both ways on what they say.' },
      { min: 30, tier: 'mostly_contradicts', label: 'Mostly contradicts',          ico: '⚠', tone: 'bad-soft',  color: '#fb923c', short: 'Their record mostly runs against what they say.' },
      { min: 0,  tier: 'contradicted',       label: 'Says one thing, does another', ico: '⚠', tone: 'bad',      color: '#f87171', short: 'Their voting record runs against what they say.' }
    ];
    function _pdxHeadlineVerdict(pct) {
      if (typeof pct !== 'number' || !isFinite(pct)) return null;
      var r = Math.round(pct);
      for (var i = 0; i < _HEADLINE_TIERS.length; i++) {
        if (r >= _HEADLINE_TIERS[i].min) {
          var t = _HEADLINE_TIERS[i], o = {};
          for (var k in t) if (Object.prototype.hasOwnProperty.call(t, k)) o[k] = t[k];
          o.pct = r;
          return o;
        }
      }
      return null;
    }
    // The overall read's verdict descriptor with the five-tier headline word and
    // colour laid over it. key / token / cls stay the three-way token, so every
    // surface that groups or styles by token keeps working; only the word, icon,
    // tone and colour the reader sees follow the new ladder.
    function _pdxHeadlineDescriptor(verdict, pct) {
      var h = _pdxHeadlineVerdict(pct);
      if (!h || !verdict) return verdict;
      var o = {};
      for (var k in verdict) if (Object.prototype.hasOwnProperty.call(verdict, k)) o[k] = verdict[k];
      o.label = h.label;
      o.ico = h.ico;
      o.tone = h.tone;
      o.color = h.color;
      // The one-clause line under the headline word follows the same tier, so a
      // "Mostly backs it up" headline never sits over "cuts both ways".
      if (h.short && typeof o.short === 'string') o.short = h.short;
      o.headlineTier = h.tier;
      return o;
    }
    window._pdxHeadlineVerdict = _pdxHeadlineVerdict;
    // One shared list of the five Word vs Action tier words, so no surface restates them.
    window._PDX_WVA_TIER_LABELS = _HEADLINE_TIERS.map(function (t) { return t.label; });
    window._pdxWvaTierLabel = function (pct) { var h = _pdxHeadlineVerdict(pct); return h ? h.label : ''; };
    window._pdxHeadlineDescriptor = _pdxHeadlineDescriptor;
    window._PDX_MATCH_BACKED_MIN = _MATCH_BACKED_MIN;
    window._PDX_MATCH_MIXED_MIN = _MATCH_MIXED_MIN;
    window._pdxMixedGate = _pdxMixedGate;
    window._PDX_MIXED_DOMINANCE = _MIXED_DOMINANCE;
    window._PDX_MIXED_MIN_ITEMS = _MIXED_MIN_ITEMS;

    // Aggregate every record that pertains to ONE issue against the member's stance
    // on that issue. Every mapping counts as one equal unit; only a procedural vote
    // is discounted, so a messaging motion cannot outweigh a passage vote. A bill
    // mapped to both sides of the key is no position on it. Returns counts + a
    // single net verdict + a human label, plus the first substantive consistent /
    // contradicting record so the UI can cite a concrete receipt. Pure — never
    // mutates `records`.
    // Lens-level weight for approvals by a state board or authority where official
    // records show the governor appointed (or removed and replaced) a majority of
    // its sitting voting members at the time of the vote (Colt, Dec 31 2026).
    // Weighs lighter than the governor's own signature; tune this one constant.
    var BOARD_APPROVAL_WEIGHT = 0.5;
    window.BOARD_APPROVAL_WEIGHT = BOARD_APPROVAL_WEIGHT;
    // GOEO Economic Opportunity Board (now Economic Development Board): Utah Code
    // 63N-1a-401 says voting members are "appointed by the executive director in
    // consultation with the governor" with Senate confirmation, while the state's
    // own page (business.utah.gov/boards/economic-opportunity-board/) states all
    // 9 members were appointed by Gov. Cox. Keep true by default so GOEO approvals
    // count in the Board-approved lens; flip to false to exclude GOEO items.
    var GOEO_COUNTS_AS_GOVERNOR_APPOINTED = true;
    window.GOEO_COUNTS_AS_GOVERNOR_APPOINTED = GOEO_COUNTS_AS_GOVERNOR_APPOINTED;
    function _isGoeoBoardItem(item) {
      if (!item) return false;
      var num = String(item.number || '').trim().toUpperCase();
      if (num.indexOf('GOEO-') === 0) return true;
      var b = String(
        (item.externalIds && item.externalIds.board) ||
        (item.measureIdent && item.measureIdent.board && item.measureIdent.board.boardName) ||
        (item.source && item.source.label) || ''
      ).toLowerCase();
      return b.indexOf('economic opportunity board') >= 0 || b.indexOf('economic development board') >= 0 || /\bgoeo\b/.test(b);
    }
    window._pdxIsGoeoBoardItem = _isGoeoBoardItem;
    function _isRawBoardApproval(item) {
      if (!item || item.kind === 'vote') return false;
      var t = String(item.actionType || item.action || item.position || '')
        .trim().toLowerCase().replace(/[\s-]+/g, '_');
      if (t === 'board_approved') return true;
      var mt = String(item.measureType || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
      return mt === 'board_approval';
    }
    function _isExcludedBoardApproval(item) {
      if (!_isRawBoardApproval(item)) return false;
      var goeoOn = (typeof window.GOEO_COUNTS_AS_GOVERNOR_APPOINTED === 'boolean')
        ? window.GOEO_COUNTS_AS_GOVERNOR_APPOINTED : GOEO_COUNTS_AS_GOVERNOR_APPOINTED;
      return !goeoOn && _isGoeoBoardItem(item);
    }
    window._pdxIsExcludedBoardApproval = _isExcludedBoardApproval;
    function _isBoardApproval(item) {
      if (!_isRawBoardApproval(item)) return false;
      if (_isExcludedBoardApproval(item)) return false;
      return true;
    }
    window._pdxIsBoardApproval = _isBoardApproval;

    function _issueRecordSummary(issueKey, stance, records) {
      records = Array.isArray(records) ? records : [];
      var counts = { consistent: 0, contradicts: 0, mixed: 0, noPosition: 0 };
      var consistentScore = 0, contradictScore = 0, total = 0;
      var topContradiction = null, topConsistent = null, topContraW = -1, topConsW = -1;

      // ONE POINT PER BILL (see the block over _DISPOSITION_TYPES). `pts` gives each record
      // its share of its bill's point; `judgedBills` counts bills, not votes, toward the
      // Mixed gate's headcount and the thin-record floor.
      var pts = _billPoints(issueKey, records);
      var judgedBills = 0, billJudged = {}, bills = 0;
      // Votes the medium path left out of a bill's point, each with its one-line
      // reason (replaced by a later final vote, beyond the cap, replaced by a veto).
      // A disclosure for the ledger; nothing below scores it.
      var excludedVotes = [];
      pts.forEach(function (v, it) { if (v && v.line && v.line.part === 'excluded') excludedVotes.push({ item: it, bill: v.g, reason: v.line.reason }); });
      records.forEach(function (item) {
        var mapping = _findIssueMapping(item, issueKey);
        if (!mapping) return; // record doesn't touch this issue
        var pt = pts.get(item);
        // `total` stays the number of mapped records ON FILE (votes), because the
        // "N votes on file" copy across the site reads it and that sentence is still true.
        // `bills` below is the folded count the scoring runs on.
        total++;
        if (pt && pt.first) bills++;
        var eff = _voteEffectiveSupport(item, mapping.supportMeaning);
        var verdict = _stanceVoteVerdict(stance, eff);
        // BOTH SIDES EACH COUNT: a bill filed both ways on this key counts each side
        // once, on the first row of the bill only. Each side adds its own provision
        // count (separate ideas) to that side's verdict.
        if (pt && pt.both) {
          if (!pt.first) return;
          var bm = mapping.bothSides ? mapping : null;
          if (!bm) {
            for (var bi = 0; bi < records.length; bi++) {
              var bmm = _findIssueMapping(records[bi], issueKey), bpt = pts.get(records[bi]);
              if (bmm && bmm.bothSides && bpt && bpt.g === pt.g) { bm = bmm; break; }
            }
          }
          if (pt.advM === null || !bm) { counts.noPosition++; return; }
          var judgedHere = false;
          bm.sides.forEach(function (sm) {
            var seff = sm.supportMeaning === 'yea_opposes' ? !pt.advM : pt.advM;
            var sv = _stanceVoteVerdict(stance, seff);
            var lensWBoth = _isBoardApproval(item) ? BOARD_APPROVAL_WEIGHT : 1;
            var n = Number(sm.provisionPoints); n = ((isFinite(n) && n > 0) ? n : 1) * lensWBoth;
            var sw = _MAPPING_UNIT * n * pt.f;
            if (sv === 'consistent') {
              counts.consistent += n; consistentScore += sw;
              if (!judgedHere && !billJudged[pt.g]) { billJudged[pt.g] = 1; judgedBills++; }
              judgedHere = true;
              if (sw > topConsW) { topConsW = sw; topConsistent = item; }
            } else if (sv === 'contradicts') {
              counts.contradicts += n; contradictScore += sw;
              if (!judgedHere && !billJudged[pt.g]) { billJudged[pt.g] = 1; judgedBills++; }
              judgedHere = true;
              if (sw > topContraW) { topContraW = sw; topContradiction = item; }
            } else if (sv === 'mixed') {
              counts.mixed += n;
            } else if (sv === 'no_position') {
              counts.noPosition++;
            }
          });
          return;
        }
        // Every mapping is one unit; the curated `weight` is not read (see
        // EVERY CURATED MAPPING IS EQUAL). Only the vote's kind discounts it.
        // ONE PER SCORED PROVISION: the bill's share is sized by how many of its
        // scored sections hit this topic (1 when none are listed). No weights.
        var w = _MAPPING_UNIT;
        var lensW = _isBoardApproval(item) ? BOARD_APPROVAL_WEIGHT : 1;
        var share = (pt ? pt.p : 1) * (pt ? pt.x : _provisionFactor(mapping)) * lensW;
        w = w * share * (pt ? pt.f : 1);
        if (verdict === 'consistent') {
          counts.consistent += share; consistentScore += w; if (pt && !billJudged[pt.g]) { billJudged[pt.g] = 1; judgedBills++; }
          if (w > topConsW) { topConsW = w; topConsistent = item; }
        } else if (verdict === 'contradicts') {
          counts.contradicts += share; contradictScore += w; if (pt && !billJudged[pt.g]) { billJudged[pt.g] = 1; judgedBills++; }
          if (w > topContraW) { topContraW = w; topContradiction = item; }
        } else if (verdict === 'mixed') {
          counts.mixed += share;
        } else if (verdict === 'no_position') {
          counts.noPosition++;
        }
        // 'no_stance' can't occur per-record here (stance is constant); handled below.
      });

      // The ladder below never invents a middle. A stance with no direction is not a
      // Mixed record, it is an issue with nothing testable stated; a record that
      // produced no directional weight is not a Mixed record either. Both resolve to
      // no_position, which the ⚖️ ladder reads out as "Not enough record yet".
      // Everything that DID produce direction goes through the shared Mixed gate.
      var netVerdict;
      if (!stance) netVerdict = 'no_stance';
      else if (total === 0) netVerdict = 'no_record';
      else if (stance === 'mixed') netVerdict = 'no_position';
      else netVerdict = _pdxMixedGate(consistentScore, contradictScore,
        judgedBills);
      // The verdict follows the percentage every surface prints for this issue —
      // the count share, consistent ÷ (consistent + contradicts) — on the match
      // cutoffs, so the summary, the row and the card cannot name different buckets.
      // Shares are fractions of a bill; round the float dust so a judged count is whole bills.
      counts.consistent = Math.round(counts.consistent * 1e6) / 1e6;
      counts.contradicts = Math.round(counts.contradicts * 1e6) / 1e6;
      counts.mixed = Math.round(counts.mixed * 1e6) / 1e6;
      var _judged = counts.consistent + counts.contradicts;
      if (_judged > 0 && (netVerdict === 'consistent' || netVerdict === 'mixed' || netVerdict === 'contradicts' || netVerdict === 'no_position')) {
        var _cb = _pdxMatchBand(100 * counts.consistent / _judged);
        // A single judged bill in the Mixed band is still a reading (Colt: "1 vote is
        // still a signal, just not a big tell"). The 95/65 bands are unchanged. The
        // shared Mixed gate (_pdxMixedGate, used by other lanes) still needs 2 items
        // to mint Mixed; only this issue-record summary shows the 1-bill mixed read,
        // tagged as an early signal rather than hidden as "not enough record".
        if (_cb === 'mixed' && judgedBills < _MIXED_MIN_ITEMS && stance && stance !== 'mixed') {
          /* keep _cb = 'mixed' */
        } else if (_cb === 'mixed' && judgedBills < _MIXED_MIN_ITEMS) {
          _cb = 'no_position';
        }
        if (_cb && (netVerdict !== 'no_stance' && netVerdict !== 'no_record') &&
            !(netVerdict === 'no_position' && (!stance || stance === 'mixed'))) {
          netVerdict = _cb;
        }
      }

      return {
        issueKey: issueKey,
        stance: stance || null,
        hasStance: !!stance,
        total: total,
        bills: bills,
        judgedBills: judgedBills,
        excludedVotes: excludedVotes,
        // 1 bill = "Early signal", 2–3 = "Light record", 4+ = none. Display only; the
        // 95/65 bands and the profile headline floors do not read this.
        strengthTag: (judgedBills >= 1) ? _rdStrengthTag(judgedBills) : '',
        consistent: counts.consistent,
        contradicts: counts.contradicts,
        mixed: counts.mixed,
        noPosition: counts.noPosition,
        consistentScore: consistentScore,
        contradictScore: contradictScore,
        netVerdict: netVerdict,
        hasContradiction: counts.contradicts > 0,
        label: _RECORD_SUMMARY_LABEL[netVerdict] || '',
        topContradiction: topContradiction,
        topConsistent: topConsistent
      };
    }

    // Build a per-issue summary map for a whole politician — the record-side
    // counterpart to _polPositionMap. Pass the API's record items and the member's
    // position map (from _polPositionMap(id, p)); returns { issueKey → summary } over
    // the UNION of issues they have a record on and issues they have a stance on, so
    // "voted but never said" and "said but never voted" are both visible.
    //   Typical call: _polRecordMap(records, _polPositionMap(id, p))
    function _polRecordMap(records, positionMap) {
      records = Array.isArray(records) ? records : [];
      positionMap = positionMap || {};
      // Group records by each issueKey they map to (a multi-issue record lands under
      // every one of its issues).
      var byIssue = {};
      records.forEach(function (item) {
        if (!item || !item.issues) return;
        item.issues.forEach(function (m) {
          if (!m || !m.issueKey) return;
          (byIssue[m.issueKey] = byIssue[m.issueKey] || []).push(item);
        });
      });
      var keys = {};
      Object.keys(byIssue).forEach(function (k) { keys[k] = true; });
      Object.keys(positionMap).forEach(function (k) { keys[k] = true; });
      var out = {};
      Object.keys(keys).forEach(function (k) {
        var stance = positionMap[k] ? positionMap[k].stance : null;
        out[k] = _issueRecordSummary(k, stance, byIssue[k] || []);
      });
      return out;
    }

    window._voteEffectiveSupport = _voteEffectiveSupport;

    // BOTH SIDES EACH COUNT. For a mapping from _findIssueMapping that is filed
    // both ways, returns [{ mapping, eff, n }] - one entry per side, eff = whether
    // this act supports THAT side, n = that side's provision count (separate ideas
    // on that side, 1 when none are listed). Null for any other mapping.
    function _bothSideReads(item, mapping) {
      if (!mapping || !mapping.bothSides || !mapping.sides || mapping.sides.length < 2) return null;
      var adv = _voteEffectiveSupport(item, 'yea_supports');
      if (adv === null || typeof adv === 'undefined') return null; // present / not voting
      return mapping.sides.map(function (sm) {
        var n = Number(sm && sm.provisionPoints);
        return { mapping: sm, eff: sm.supportMeaning === 'yea_opposes' ? !adv : adv, n: (isFinite(n) && n > 0) ? n : 1 };
      });
    }
    window._pdxBothSideReads = _bothSideReads;

    // Did this act push the MEASURE forward? (supportMeaning 'yea_supports' reads it straight.)
    function _measureAdvanced(item) {
      var a = _voteEffectiveSupport(item, 'yea_supports');
      return (a === null || typeof a === 'undefined') ? null : a;
    }
    window._stanceVoteVerdict = _stanceVoteVerdict;
    window._issueRecordSummary = _issueRecordSummary;
    window._polRecordMap = _polRecordMap;

    // ── RECORD DIRECTION INDEX ────────────────────────────────────────────────
    // WHAT THE RECORD DID, WITH NOBODY'S STANCE IN IT.
    //
    // _issueRecordSummary above answers "does the record agree with what they
    // said?", and on ~7,800 live (member, issue) pairs it cannot answer at all,
    // because there is no stated position on that key. It short-circuits to
    // `no_stance` at the top of its ladder and returns zero directional counts —
    // so the row goes on to print an inventory ("18 votes on file") and stops.
    // But the direction of each of those eighteen votes was never in doubt:
    // _voteEffectiveSupport computes it with no stance argument at all. The
    // number was being computed and thrown away.
    //
    // This function keeps it. Same inputs, same weighting, same procedural
    // factor, same inversion rules — it simply counts which way the record ran
    // instead of comparing it to something. It is a DESCRIPTION OF VOTES, and
    // the walls that keep it one are structural rather than editorial:
    //
    //   · NO PERCENTAGE. It returns counts and a sentence. There is no ratio in
    //     the return value for a surface to print, so "72% oppose" cannot be
    //     rendered from it without a caller doing arithmetic this file refuses
    //     to do. Direction Match is the product's one formal percentage.
    //   · SEPARATE TOKENS. Every token here is prefixed `record_` and none of
    //     them appears in consistency.js's VERDICTS or in _RECORD_SUMMARY_LABEL.
    //     The precedent is exec-record.js's EXEC_VERDICTS, which shares no token
    //     with the roll-call scorer for exactly this reason: two vocabularies
    //     that can be passed to each other's functions are one vocabulary.
    //   · NO STANCE, EITHER DIRECTION. It takes no stance argument, so it cannot
    //     read one; and nothing it returns may be written back as one. "13 of 18
    //     cut against it" is a fact about ballots. "They oppose it" is a position
    //     nobody has stated, and this file never produces that sentence.
    //   · IT DOES NOT FEED DIRECTION MATCH. It is not called by
    //     _issueRecordSummary, _polRecordMap, or anything either of them calls.
    //     The dependency runs one way only.

    // ── 🏛 THE NON-VOTE FORMAL ACTS, AND WHAT EACH ONE IS WORTH ────────────────
    // WHY THIS EXISTS. A floor roll call is the strongest thing a legislator does
    // on the record, and for a long time it was the only thing this index treated
    // as an act at all. That is honest about the votes and silent about everything
    // else: a member who leads a bill, moves it through committee and signs an
    // amicus brief has done three formal, dated, sourced things on an issue, and a
    // profile reading "No formal record on this issue yet" over them is making a
    // claim about THEM out of a gap in what WE chose to count. The 44 members whose
    // mapped file is a handful of roll calls are exactly the population this hurts.
    //
    // So the acts are counted. What they are NOT is equal, and this table is the
    // refusal to pretend otherwise. A co-sponsorship is a signature on someone
    // else's bill: it costs little, it is often a courtesy, and it is the single
    // easiest formal act to accumulate — a member can carry two hundred. A floor
    // vote is a recorded, whipped, publicly attributed decision on a question that
    // was actually put. Between them sit a committee vote (a recorded decision, in
    // a smaller room) and the two acts of MOVING something — leading a bill,
    // joining a filing — which are real effort and no decision at all.
    //
    //   floor roll call        1.00   the reference act
    //   committee vote         0.60   a recorded decision, smaller room
    //   lead sponsor           0.45   they moved it
    //   party to a case        0.45   they brought it            (see the note below)
    //   amicus brief           0.35   they signed on to a filing
    //   co-sponsor             0.30   they signed on to a bill
    //
    // WHAT THE NUMBER IS, AND THE ONE THING IT MAY NEVER DO. It is a DEPTH weight.
    // It is summed to answer "how much record is this", which is the question every
    // floor in this file already asks, and it is never summed to answer "which way
    // did it point". Direction and dominance still read the ACT COUNTS a reader can
    // count for themselves on the ledger below the chip — the ledger-first rule,
    // unchanged, and pinned structurally by test-ledger-first.mjs. Weighing which
    // SIDE wins is the thing this product does not do. Weighing how much has been
    // ESTABLISHED is the thing it must do, or three signatures read as a pattern.
    //
    // TWO REFUSALS, BOTH FAIL-CLOSED:
    //   · `statement` — an on-record statement is WORD. It belongs to the lane
    //     Direction Match tests things AGAINST, and letting it accrue formal-record
    //     strength would let a person build a record out of talking. It stays on
    //     the timeline as an item and in the inventory count; it earns no strength,
    //     is never judged here, and cannot move a tier.
    //   · anything this table does not name — an unrecognised action type gets no
    //     default weight. An act we cannot classify is an act we do not understand,
    //     and the honest handling of one is to leave it out of the arithmetic
    //     rather than to guess what it was worth.
    //
    // WHY `plaintiff` IS IN THE TABLE. The four acts the brief named are the four a
    // LEGISLATOR performs. `plaintiff` is the state attorney-general lane — 59
    // seeded acts, and for several of those officers it is the whole of their formal
    // record. Zeroing it would not have been failing closed, it would have been
    // deleting a lane, so it is classed where it belongs: bringing a case is moving
    // something, which is the lead-sponsor tier. It keeps the label the API already
    // ships ("Party to the case"), which does not claim sole authorship.
    //
    // WHY `gov_signed` AND `gov_vetoed` ARE IN THE TABLE, AND WHY THEY ARE NOT CALLED
    // `signed` / `vetoed`. A governor casts no floor vote, sits on no committee and
    // sponsors nothing, so before wave E1 the formal lane for that office was empty
    // by construction and the profile said "No formal pattern on file yet". The
    // formal file for a state executive is the bills the officeholder signed and the
    // bills the officeholder vetoed — a recorded act with a date and a bill number.
    // Those two types are STATE-executive types of their own, deliberately distinct
    // from the pre-existing presidential `signed` / `vetoed` / `issued`, which are
    // absent from this table on purpose (see consistency.js `_anyWeighedAct`) so a
    // president's enactments route to the separate executive-enactment lane with
    // their own verbs. Reusing the federal names would have flipped a dozen
    // presidential measures out of that lane AND relabeled them, because
    // _pdxActLabel is consulted before the exec verb table.
    //   Weight 0.70 — BELOW a floor roll call, above a committee vote. Signing a
    // bill is a decision the officeholder made alone and put a name to, which is
    // more than a committee vote and less than a recorded ballot on the merits. Like
    // every other non-floor act it is depth in the record lane only: it is never
    // offered to Direction Match, and its label is a verb about an act ("Signed",
    // "Vetoed"), never a ballot verb.
    var _ACT_CLASSES = {
      floor:          { key: 'floor',          w: 1.00, floor: true,
                        label: '',                    one: 'floor vote',      many: 'floor votes' },
      gov_signed:     { key: 'gov_signed',     w: 0.70, floor: false,
                        label: 'Signed',              one: 'signed bill',     many: 'signed bills' },
      gov_vetoed:     { key: 'gov_vetoed',     w: 0.70, floor: false,
                        label: 'Vetoed',              one: 'veto',            many: 'vetoes' },
      board_approved: { key: 'board_approved', w: 0.70 * BOARD_APPROVAL_WEIGHT, floor: false,
                        label: 'Board-approved',      one: 'board approval',  many: 'board approvals' },
      committee_vote: { key: 'committee_vote', w: 0.60, floor: false,
                        label: 'Committee vote',      one: 'committee vote',  many: 'committee votes' },
      sponsor:        { key: 'sponsor',        w: 0.45, floor: false,
                        label: 'Lead sponsor',        one: 'lead sponsorship', many: 'lead sponsorships' },
      plaintiff:      { key: 'plaintiff',      w: 0.45, floor: false,
                        label: 'Party to the case',   one: 'case',            many: 'cases' },
      amicus:         { key: 'amicus',         w: 0.35, floor: false,
                        label: 'Joined amicus brief', one: 'amicus brief',    many: 'amicus briefs' },
      cosponsor:      { key: 'cosponsor',      w: 0.30, floor: false,
                        label: 'Co-sponsored',        one: 'co-sponsorship',  many: 'co-sponsorships' }
    };
    // Named refusals, so a row can say WHICH refusal it is rather than reporting
    // every unclassifiable act as the same shrug. Both resolve to "no class", and
    // no caller may read either as a weak class.
    var _ACT_REFUSED = { statement: 'word_not_action' };
    // The order the mix is spoken in — strongest act first, so "1 committee vote
    // and 3 co-sponsorships" never comes out backwards.
    var _ACT_ORDER = ['floor', 'gov_signed', 'gov_vetoed', 'board_approved', 'committee_vote', 'sponsor', 'plaintiff', 'amicus', 'cosponsor'];

    // ONE ITEM → ONE ACT CLASS, or null for "not admitted to the pattern".
    // A floor vote is anything the API did NOT mark as a position — the same test
    // _voteEffectiveSupport applies, so an item can never be a vote to one function
    // and an action to the other.
    function _rdActClass(item) {
      if (!item) return null;
      if (item.kind !== 'position') return _ACT_CLASSES.floor;
      var t = String(item.actionType || item.action || item.position || '')
        .trim().toLowerCase().replace(/[\s-]+/g, '_');
      if (!t || t === 'floor') return null;              // unnamed, or a vote wearing the wrong kind
      if (_ACT_REFUSED[t]) return null;
      return _ACT_CLASSES[t] || null;
    }
    // Why an item earned no class. Copy and telemetry only — nothing gates on it.
    function _rdActRefusal(item) {
      if (!item || item.kind !== 'position') return null;
      var t = String(item.actionType || item.action || item.position || '')
        .trim().toLowerCase().replace(/[\s-]+/g, '_');
      if (_ACT_REFUSED[t]) return _ACT_REFUSED[t];
      return _ACT_CLASSES[t] ? null : 'unmapped_act';
    }
    // The reader-facing name for what was done. '' for a floor vote, whose own
    // ballot word ("Voted Yea") is already the right and stronger sentence.
    //   THIS IS THE ONE PLACE THOSE FOUR WORDS LIVE. consistency.js's row phrasing
    // and voting-record.js's pill both read it, so a co-sponsorship cannot be
    // "Cosponsor" on one surface and "Co-sponsored" on another, and neither of them
    // can ever reach for "Voted for" on an act that was not a vote.
    function _rdActLabel(item) {
      var c = _rdActClass(item);
      return (c && c.label) ? c.label : '';
    }

    // ── DOUBLE COUNTING: ONE INSTRUMENT, ONE ENTRY IN THE DEPTH ───────────────
    // A member who co-sponsors a bill and then votes for it on the floor has done
    // two things, and the ledger shows both — that is what a ledger is for. But
    // they have taken ONE position on ONE instrument, and admitting both would let
    // a single bill carry 1.30 acts of depth and two entries in a dominance ratio
    // that is supposed to be counting independent acts. That is the same bill,
    // counted twice, with a discount on the second.
    //
    // So the pattern admits one act per measure, chosen in the order the record
    // itself ranks them:
    //   · a FLOOR VOTE on the instrument wins outright — every non-floor act on
    //     that measure is superseded and admitted nowhere: not to the depth, not
    //     to the act counts, not to the direction,
    //   · with no floor vote, the STRONGEST single non-floor act stands and the
    //     rest are superseded (lead sponsor + committee vote on one bill is 0.60,
    //     not 1.05).
    // A superseded act is still ON FILE — it stays in `total`, it stays on the
    // ledger, and `superseded` counts it so a surface can say so.
    //
    // WHAT IS DELIBERATELY NOT DEDUPED: two FLOOR VOTES on the same measure.
    // Passage and a motion to recommit are two separate recorded decisions on two
    // separate questions; they have always each counted, the procedural down-weight
    // is what handles their difference, and collapsing them here would change how
    // vote-only records read — which this pass does not do.
    function _rdMeasureKey(item) {
      if (!item) return '';
      if (item.measureId != null && item.measureId !== '') return 'm:' + item.measureId;
      var n = String(item.number || item.title || '').trim().toLowerCase();
      return n ? 'n:' + n : '';
    }

    // ── THE DEPTH FLOORS, ASKED TWICE ─────────────────────────────────────────
    // _RD_MIN_JUDGED has always meant "four judged acts before this record may be
    // characterised". With non-vote acts admitted, four acts is no longer one
    // quantity: four floor votes and four co-sponsorships are both "four", and only
    // one of them is four votes' worth of record. So the act count keeps its floor
    // exactly as it was AND the summed act strength must clear the same number.
    // Four floor votes are 4.00 and pass, as they always did — nothing about a
    // vote-only record moves by a byte. Four co-sponsorships are 1.20 and do not;
    // that row takes the thin door below and states what it holds instead of
    // claiming a pattern. This is requirement 5, and it is one line of arithmetic
    // rather than a new tier ladder.
    var _RD_MIN_STRENGTH = 4;
    // The thin door is the DENSIFICATION door, and it is deliberately lower — it
    // makes the smaller claim ("all 3 advanced it", worded as a beginning, never as
    // a tendency), and it is the whole reason a sparse profile gains anything here.
    // 0.60 is one committee vote, or two co-sponsorships: the point at which there
    // is something on file rather than a single signature.
    var _RD_THIN_MIN_STRENGTH = 0.6;
    // …and the single act that may lean. One recorded committee decision is a
    // beginning worth wording; one signature on someone else's bill is not, and the
    // one-act lean is the loudest thing this engine says about the least evidence.
    var _RD_LEAN_MIN_STRENGTH = 0.6;
    // HOW MUCH OF THE STRENGTH MUST BE FLOOR VOTES before the loudest tier is
    // available. "Strongly opposes" is the strongest sentence this product prints
    // about a formal record, and it should rest on recorded decisions rather than
    // on a stack of signatures that all point one way because signing is how you
    // point. Half is the bar: at or above it the tier is exactly what it was, below
    // it the row is capped at "Mostly" — which is not a demotion of their record,
    // it is the accurate depth of ours.
    var _RD_FLOOR_LED = 0.5;

    // "3 co-sponsorships and 1 committee vote" — the mix, spoken strongest-first,
    // from counts and nothing else. No share, no percentage, no ordinal.
    function _rdMixPhrase(mix) {
      var parts = [];
      _ACT_ORDER.forEach(function (k) {
        var n = (mix && mix[k]) || 0;
        if (!n) return;
        var c = _ACT_CLASSES[k];
        parts.push(n + ' ' + _rdPlural(n, c.one, c.many));
      });
      if (!parts.length) return '';
      if (parts.length === 1) return parts[0];
      return parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1];
    }
    // THE LIGHT DISCLOSURE (requirement 7), and the reason it is light. Where the
    // signal is floor-led there is nothing to disclose — the reader is looking at
    // votes and the chip says votes. Where it is not, the row names the mix in one
    // clause so the strength of the chip is checkable against the acts under it.
    // It is a sentence, never a badge, never a filter, and never a second tier.
    //   THE NOTE TRACKS THE COUNTABLE, NOT JUST THE SHORTFALL. It used to fire only
    // where the row was not floor-led, which left the other mixed shape mute: a row
    // of four recorded votes and two co-sponsorships counts "6 formal acts" — the
    // only word true of all six — and a reader who came for votes was shown a term
    // they did not ask for with nothing explaining it. So any row holding a
    // non-floor act says what the mix was, and the register does the grading:
    // "Mostly floor votes" is reassurance, the other two are disclosure. A row of
    // nothing but floor votes still says nothing, because its chip already counts
    // votes and a note repeating that is noise — and noise is how a real
    // disclosure gets learned as ignorable.
    function _rdMixNote(out) {
      if (!out || !out.nonFloorActs) return '';
      var phrase = _rdMixPhrase(out.mix);
      if (!phrase) return '';
      if (out.floorLed) return 'Mostly floor votes here — ' + phrase + '.';
      return out.floorActs
        ? 'Mostly non-vote acts here — ' + phrase + '.'
        : 'No floor vote on file here — ' + phrase + '.';
    }
    // THE THRESHOLDS, AND WHY THEY ARE NOT THE MIXED GATE'S.
    // _MIXED_DOMINANCE (2/3) and _MIXED_MIN_ITEMS (2) are right for their own
    // job: gating a verdict that already has an independently sourced stance
    // behind it, where the record is the second piece of evidence. Here the
    // record is the ONLY evidence, so the same numbers buy far less. Measured
    // across the live corpus, at 2 items and 2/3 dominance, 46% of every "clear"
    // direction in this index would rest on exactly two votes — a confident-
    // sounding characterisation drawn from a coin flipped twice. Four items at
    // 3/4 cuts the population by 64% and is the trade this index is worth
    // making: the thin rows still print their counts, they just don't get
    // characterised.
    var _RD_MIN_JUDGED = 4;      // …before the record is a full, untagged pattern ("Strongly")
    var _RD_DOMINANCE = 0.75;    // …of the weight, before one side is "the record"
    var _RD_THIN_MIN = 2;        // …items before even a uniform run is worth stating

    // THE PUBLISH BAR FOR A RECORD THAT RAN BOTH WAYS. A split is not a
    // direction and never becomes one — but "they ran both ways" over twenty
    // judged votes hides the very thing a reader came for, and five words are a
    // worse answer than two numbers. So a split states its COUNTS once it is
    // deep enough that both sides are a fact about the record rather than about
    // our sample.
    //   DEPTH is set above the characterisation floor on purpose. Four judged
    // items split 3–1 is a coin landing twice; printing "3 advanced it, 1 cut
    // against it" invites the reader to weigh a margin that is not there. Six is
    // where the smaller side can clear the two-item bar below and still leave a
    // real majority, and it is the depth at which the audit's split population
    // stops being dominated by four- and five-item rows.
    //   BOTH SIDES MATERIAL. One stray item against a run of nine is not a
    // record that ran both ways; it is a one-way record with an exception, and
    // the honest handling of an exception is not to headline it as a side. Two
    // items is the smallest number that is a side rather than an incident — the
    // same reasoning as _RD_THIN_MIN, applied to the minority side.
    // Everything else the split has to clear is already a wall above: the
    // coverage floor, the no-pole and *_balance suppressions, and the
    // primary-mapping rule (asked of splits here for the first time — a split
    // assembled entirely out of incidental omnibus mappings is the same omnibus
    // problem wearing two faces instead of one).
    var _RD_SPLIT_MIN_JUDGED = 6;  // …before a split may state its counts
    var _RD_SPLIT_MIN_SIDE = 2;    // …on the smaller side, before it is a side

    // HOW MUCH OF THE MEMBER'S OWN RECORD WE HOLD, before any of it is read as a
    // pattern. This is the wall against OUR sampling being reported as THEIR
    // conduct. 44 of the 221 attributed members hold one or two mapped roll calls
    // — the residue of a narrow ingest wave — and on an omnibus those two votes
    // reach a dozen issues at once. Characterising that produces a full-looking
    // profile assembled entirely out of which wave we happened to run. The live
    // distribution has a clean break: 44 members at 1–2 records, nothing at 3–5,
    // 22 at 6–11, then the bulk. Twelve sits above the break, and is the point at
    // which a four-vote issue is a subset of a record rather than the whole file.
    var _RD_MEMBER_FLOOR = 12;

    // KEYS WITH NO SUPPORT POLE. "Advances it" is only meaningful where the
    // issue's own curated label states a direction — and for these keys it
    // deliberately does not. The `*_balance` family exists precisely to hold the
    // issues where "for or against" is not a coherent question ("⚖️ Rights +
    // Common-Sense Safety"), and the keys listed below name a subject or a
    // contested authority rather than a proposition ("🪖 Who Commands the
    // National Guard"). On those, the mapping's support_meaning still resolves an
    // arithmetic direction — but printing it would assert a pole nobody curated,
    // which is inventing a stance by another route. They keep the inventory copy.
    //
    // Everywhere else the gloss the sentence needs is ALREADY on the row: the
    // ISSUE_MAP label is a curated directional proposition ("✂️ Cut Federal Red
    // Tape", "🛢 Expand Domestic Energy Production"), so "5 advanced it" resolves
    // against the heading the reader just read. That is why there is no second
    // gloss table here — a duplicate would be a second place for the polarity of
    // an issue to be stated, and therefore a place for it to disagree.
    // EMPTIED ON DEC 29, 2026. The sixteen keys that sat here (and war_powers
    // before them) now each carry a directional title in ISSUE_MAP and a stated
    // Supports / Opposes pole in issue-scope.js. The table stays so a key added
    // without a side can be listed again; word-action.js never scores a listed key.
    var _RD_NO_POLE = {
    };

    // Why this issue may not be characterised, or null when it may.
    function _rdSuppressedKey(issueKey) {
      var k = String(issueKey || '');
      if (!k) return 'no_issue';
      // gov_balance ("Balance the Budget") is a directional proposition, unlike the
      // other *_balance keys, which name a pairing or trade-off with no pole.
      if (/_balance$/.test(k) && k !== 'gov_balance') return 'balance_key';
      if (_RD_NO_POLE[k]) return 'no_pole';
      return null;
    }

    // The five states, plus the two ways there is nothing to state. No token here
    // appears in VERDICTS, _RECORD_SUMMARY_LABEL or EXEC_VERDICTS — see the wall
    // above.
    //   `characterised` marks the two states that make a claim about the record
    // AS A WHOLE — "this is what it did". A split never earns it, however deep,
    // because there is no single thing the record did.
    //   `counted` marks the states whose COUNTS may be printed and may travel on
    // a card. It is the weaker flag on purpose: a deep split has nothing to
    // characterise and two real numbers to state, and those are different
    // permissions. Every characterised state is counted; the reverse is not true,
    // and no surface may read one for the other.
    var _RD_TOKENS = {
      record_direction:    { key: 'record_direction',    label: 'What the record did',   characterised: true,  counted: true },
      record_uniform_thin: { key: 'record_uniform_thin', label: 'Every vote one way',    characterised: true,  counted: true },
      record_split_deep:   { key: 'record_split_deep',   label: 'Ran both ways, counted', characterised: false, counted: true },
      record_split:        { key: 'record_split',        label: 'Ran both ways',         characterised: false, counted: false },
      // "TOO THIN TO CHARACTERISE" WAS A REFUSAL WHERE A READ BELONGED. The old
      // label was printed by the slot on the share card and by the Official Record
      // row, on rows that one click away already carried a Thin / Split / Mostly /
      // Strongly chip: the dossier said "Thin opposes" and the card beside it said
      // "too thin to characterise", which is two answers to one question about one
      // row. What this token actually withholds is DEPTH, not the file — there is a
      // record, it is small, and none of it is a pattern. So the label states the
      // depth it has ("thin read") and denies only the thing it is entitled to deny
      // ("not a deep pattern"), and every surface that prints `label` says the same
      // non-contradictory sentence by construction rather than by agreement.
      //   `characterised` and `counted` are untouched. This is a rename of a
      // refusal, not a promotion of one: nothing that gates on those two flags can
      // see any more than it saw before.
      record_thin:         { key: 'record_thin',         label: 'Thin read, not a deep pattern', characterised: false, counted: false },
      record_none:         { key: 'record_none',         label: 'Nothing directional on file', characterised: false, counted: false }
    };

    // ── WHICH KIND OF NO-SIDE, IN SLUGS ────────────────────────────────────────
    // `noSide` counts the acts on file that took no direction. It could not say
    // WHICH kind of no-side each one was, and that mattered on exactly one surface:
    // a row whose whole mapped file is an abstention printed "no vote here took a
    // side" over a ledger that says, in the clerk's own words, "Did not vote". The
    // reader was handed the refusal and denied the fact behind it.
    //   SLUGS, NEVER WORDS. A recorded Present and a recorded absence are different
    // facts and the phrases for them are already written down once, in
    // consistency.js beside the dossier's own no-side divider (_DOS_NOSGRP). This
    // classifies and hands back a key; the surface that speaks owns the speaking, so
    // there is no second place for "Did not vote" to be spelled differently.
    //   IT IS A DISCLOSURE AND NOTHING ELSE, on the same terms as `noSide` itself:
    // no floor, tier, lead, count or share below reads it, and a row's tier cannot
    // change because one of its abstentions was a Present rather than an absence.
    var _RD_NOSIDE_KIND = {
      present: 'present', abstain: 'present',
      not_voting: 'absent', notvoting: 'absent', absent: 'absent', excused: 'absent'
    };
    function _rdNoSideKind(item) {
      var p = String((item && item.position) || '').toLowerCase().trim().replace(/\s+/g, '_');
      return _RD_NOSIDE_KIND[p] || 'other';
    }

    function _rdPlural(n, one, many) { return n === 1 ? one : many; }

    // Derive the record's own direction on ONE (member, issue) pair. Pure, and
    // computed at read time from the same items _issueRecordSummary aggregates —
    // nothing here is stored, so it cannot drift from the record it describes.
    //   issueKey — the issue being described
    //   records  — API record items, exactly as _issueRecordSummary takes them
    //   opts.memberRecordCount — how many mapped records the member holds IN
    //            TOTAL (from _pdxRecordMappedCounts(pid).votes). Omitted means
    //            unknown, and unknown fails closed: the coverage wall holds.
    //   opts.noun — { one, many } for the office's own countable, default votes
    //   opts.label — the issue's display label, used only in the long sentence
    function _recordDirectionIndex(issueKey, records, opts) {
      opts = opts || {};
      records = Array.isArray(records) ? records : [];
      var noun = opts.noun || { one: 'vote', many: 'votes' };
      var out = {
        issueKey: issueKey || null,
        token: 'record_none', lead: null, characterised: false, counted: false,
        judged: 0, advances: 0, opposes: 0,
        // Provision-count twins of advances/opposes (see ONE PER SCORED PROVISION).
        // Equal to the counts when no bill lists scored provisions.
        advancePoints: 0, opposePoints: 0,
        advanceScore: 0, opposeScore: 0, total: 0, procedural: 0,
        // ── THE ACTS THAT TOOK NO SIDE ────────────────────────────────────────
        // A Present, a Did Not Vote, an absence, a vehicle whose `supports` was
        // never recorded: on file, mapped to this issue, and not a direction. They
        // have always been excluded from `judged`, `advances` and `opposes` — the
        // skip is one line down in pass 1, and every floor, tier and lead in this
        // file has therefore always been computed off the sides only. What was
        // missing was the COUNT, and its absence was a real defect on the surfaces:
        // the dossier enumerates every item on file and labels the no-side ones, so
        // a row reading "4 listed" beside a chip reading "3 advanced · 0 against"
        // left the reader to work out for themselves whether the fourth was a
        // fourth Yea we had lost or an abstention we had correctly declined to
        // count. So the number is published, and a surface may say "· 1 no side".
        //   IT IS A DISCLOSURE AND NOTHING ELSE. Nothing below reads it: not
        // `deepEnough`, not `dominant`, not `thinEnough`, not the split floors,
        // not the noun swap. Adding an abstention to a row can never change its
        // tier, its lead, its counts or its inclusion in anything, which is the
        // property requirement 1 asks for and the property this file already had.
        //   COUNTED IN PASS 1, BEFORE THE ONE-ACT-PER-INSTRUMENT DEDUPE, because
        // an act with no side never reaches pass 2 to be deduped — it is not a
        // candidate to speak for its instrument. Two abstentions on one bill are
        // therefore two no-side acts here and two rows in the dossier, which is
        // what is on file and what the list shows.
        noSide: 0,
        // …and the same count broken out by kind, in _rdNoSideKind's slugs. Sums to
        // `noSide` by construction (every increment below sets exactly one key), and
        // is read only by copy — see the wall over _rdNoSideKind.
        noSideKinds: { present: 0, absent: 0, other: 0 },
        // ── THE ACT MIX (see THE NON-VOTE FORMAL ACTS above) ─────────────────
        // `mix` counts the acts that were ADMITTED, by class. `actStrength` is
        // their summed depth weight and `floorStrength` the part of it that is
        // floor votes; `floorLed` is the one derived flag a tier may read, and it
        // gates depth only — never a direction. `superseded` and `unclassified`
        // are the two disclosures for acts on file that the pattern did not admit:
        // a second act on an instrument already counted, and an act type this
        // build does not recognise. Every one of these is a count. None of them is
        // a share, and nothing downstream may turn one into a percentage.
        mix: { floor: 0, committee_vote: 0, sponsor: 0, plaintiff: 0, amicus: 0, cosponsor: 0 },
        actStrength: 0, floorStrength: 0, floorActs: 0, nonFloorActs: 0,
        // roll calls folded into a bill's single act (see ONE ACT PER BILL); disclosure only
        folded: 0,
        floorLed: true, superseded: 0, unclassified: 0, mixNote: '',
        // `suppressed` IS A GATE. `reason` IS COPY. They were one field, and one
        // field could not carry both jobs: the branches that refuse a row without
        // setting a gate (one judged item; two or three that ran both ways) had
        // nowhere to say WHY, so every surface downstream printed the same
        // catch-all sentence over four different situations. `reason` is always
        // set on a refusal, is read by nothing that decides anything, and — the
        // point of splitting it — setting it can never turn a readable row into a
        // suppressed one. Callers that gate still gate on `suppressed`; callers
        // that write a sentence read `reason` and fall back to `suppressed`.
        suppressed: null, reason: null, clause: '', summary: '', label: '',
        // 1 bill = "Early signal", 2–3 = "Light record", 4+ = none
        strengthTag: ''
      };

      var suppressed = _rdSuppressedKey(issueKey);

      // ── PASS 1: WHAT IS ON FILE, AND WHICH ACT SPEAKS FOR EACH INSTRUMENT ────
      // The inventory (`total`) is taken here and takes everything that maps to the
      // issue — a refused act, a superseded act and an act with no side are all
      // still ON FILE, and the count that says how much is on file has never meant
      // anything else. What this pass decides is only which acts reach the pattern.
      var admits = [], byMeasure = {};
      records.forEach(function (item) {
        var mapping = _findIssueMapping(item, issueKey);
        if (!mapping) return;
        out.total++;
        // The SAME direction function the say-vs-do engine uses, including its
        // procedural inversion — not a second copy of the recommit/table rule.
        var eff = _voteEffectiveSupport(item, mapping.supportMeaning);
        // BOTH SIDES EACH COUNT: a bill filed both ways has a direction on each side.
        var bothReads = _bothSideReads(item, mapping);
        if (bothReads) eff = bothReads[0].eff;
        if (eff === null || typeof eff === 'undefined') {   // present / not voting
          out.noSide++;
          out.noSideKinds[_rdNoSideKind(item)]++;
          return;
        }
        var cls = _rdActClass(item);
        if (!cls) { out.unclassified++; return; }   // statement, or an act we cannot name
        var mk = _rdMeasureKey(item);
        var rec = { item: item, mapping: mapping, eff: eff, cls: cls, mk: mk, both: bothReads };
        admits.push(rec);
        if (!mk) return;                            // no instrument identity: cannot dedupe, so does not
        var b = byMeasure[mk] || (byMeasure[mk] = { floor: 0, best: 0 });
        if (cls.floor) b.floor++;
        else if (cls.w > b.best) b.best = cls.w;
      });

      // ── PASS 2: THE ADMITTED ACTS, ONE PER INSTRUMENT ────────────────────────
      // See DOUBLE COUNTING above. A floor vote on a measure supersedes every
      // non-floor act on it; with no floor vote the strongest single non-floor act
      // stands. A superseded act is counted as superseded and enters nothing else —
      // not the depth, not the act counts, not the direction — so the numbers the
      // chip reasons from and the numbers a reader can tally off the ledger are the
      // same numbers.
      var usedNonFloor = {};
      var foldedBills = {}, foldOrder = [];
      admits.forEach(function (rec) {
        var b = rec.mk ? byMeasure[rec.mk] : null;
        if (b && !rec.cls.floor) {
          if (b.floor > 0) { out.superseded++; return; }        // the vote speaks for this bill
          if (rec.cls.w < b.best) { out.superseded++; return; }  // a stronger act speaks for it
          if (usedNonFloor[rec.mk]) { out.superseded++; return; } // …and only once
          usedNonFloor[rec.mk] = 1;
        }
        var item = rec.item, mapping = rec.mapping, eff = rec.eff, cls = rec.cls;
        // ONE ACT PER BILL, SAME FOLD AS THE SCORER (see the block over
        // _DISPOSITION_TYPES). Floor roll calls on one bill (congress + parent measure)
        // are held here and counted ONCE after this loop, so "13 of 18 cut against it"
        // and the Word-vs-Action percentage are read from the same bills. Anything that
        // is not a floor vote tied to a measure is counted act by act, as before.
        var bk = cls.floor ? _billFoldKey(item) : null;
        if (bk) {
          if (!foldedBills[bk]) { foldedBills[bk] = []; foldOrder.push(bk); }
          foldedBills[bk].push(rec);
          return;
        }
        // THE CURATOR-WEIGHT SUMS ARE A DISCLOSURE, NOT A DECISION. They are still
        // computed — a surface that wants to say "the curation calls this a narrow
        // link" can, and the exec index publishes the same two fields — but no gate
        // below reads them any more. See LEDGER-FIRST directly beneath this loop.
        // One unit per mapping — the curated `weight` is not read here either.
        var w = _MAPPING_UNIT;
        if (item && item.isProcedural) w *= _RECORD_PROCEDURAL_FACTOR;
        out.judged++;
        // THE ACT'S DEPTH, AND ONLY ITS DEPTH. `actStrength` is summed here and
        // read by the size floors below and by nothing else. It is not added to
        // advanceScore/opposeScore, it is never compared against _RD_DOMINANCE, and
        // no side of this row is decided by it.
        out.mix[cls.key] = (out.mix[cls.key] || 0) + 1;
        out.actStrength += cls.w;
        if (cls.floor) { out.floorActs++; out.floorStrength += cls.w; }
        else out.nonFloorActs++;
        // Disclosure, not a gate: no branch below reads it. It exists so a row
        // that refuses can say "and all of them were procedural", which is a
        // materially different fact about a record than "we hold too few".
        if (item && item.isProcedural) out.procedural++;
        if (rec.both) {
          rec.both.forEach(function (sr) {
            if (sr.eff) { out.advances++; out.advancePoints += sr.n; out.advanceScore += w * sr.n; }
            else { out.opposes++; out.opposePoints += sr.n; out.opposeScore += w * sr.n; }
          });
          return;
        }
        var px = _provisionFactor(mapping);
        if (eff) { out.advances++; out.advancePoints += px; out.advanceScore += w * px; }
        else { out.opposes++; out.opposePoints += px; out.opposeScore += w * px; }
      });
      // ── …AND THE FOLDED BILLS, ONE ACT EACH ──────────────────────────────────
      // A bill's point leans the way its weighted shares lean: passage / disposition
      // vote 50%, every other vote on the bill splitting the other 50% (evenly when
      // there is no disposition vote). The index reports whole acts, so a bill counts
      // on the side that holds more than half of its point. An exact 50/50 is decided by
      // the vote that settled the bill — the disposition vote, else the latest vote.
      // `folded` is the number of roll calls absorbed into those bills (a disclosure
      // only; nothing below reads it).
      foldOrder.forEach(function (bk) {
        var recs = foldedBills[bk];
        var bpl = _billPointLines(recs.map(function (r) { return { item: r.item, eff: r.eff, mapping: r.mapping }; }));
        var sh = bpl.shares, half = bpl.total / 2;
        var share = 0, settler = null, k;
        for (k = 0; k < recs.length; k++) {
          if (recs[k].eff) share += sh[k];
          // the vote that settled the bill: latest disposition vote, else latest vote
          var d = _isDispositionVote(recs[k].item), dt = String(recs[k].item.date || '');
          if (!settler || (d && !settler.d) || (d === settler.d && dt >= settler.dt)) settler = { d: d, dt: dt, eff: recs[k].eff };
        }
        var advSide = share > half + 1e-9 ? true : share < half - 1e-9 ? false : !!settler.eff;
        var lead = recs[0], k2;
        for (k2 = 0; k2 < recs.length; k2++) if (_isDispositionVote(recs[k2].item)) { lead = recs[k2]; break; }
        var allProc = recs.every(function (r) { return r.item && r.item.isProcedural; });
        var bx = _billFactor(recs);
        var bw = _MAPPING_UNIT * (allProc ? _RECORD_PROCEDURAL_FACTOR : 1) * bx;
        out.folded += recs.length - 1;
        out.judged++;
        out.mix[lead.cls.key] = (out.mix[lead.cls.key] || 0) + 1;
        out.actStrength += lead.cls.w;
        out.floorActs++; out.floorStrength += lead.cls.w;
        if (allProc) out.procedural++;
        // BOTH SIDES EACH COUNT: a folded bill filed both ways on this key counts
        // once on EACH side. Which way the member pushed the measure comes from the
        // disposition vote, else the latest vote; each side adds its own provision
        // count (separate ideas on that side, 1 when none are listed).
        var bothRec = null;
        for (k2 = 0; k2 < recs.length; k2++) if (recs[k2].both) { bothRec = recs[k2]; break; }
        if (bothRec) {
          var advB = null, settlerB = null;
          for (k2 = 0; k2 < recs.length; k2++) {
            var madv = _measureAdvanced(recs[k2].item);
            if (madv === null) continue;
            var db = _isDispositionVote(recs[k2].item), dtb = String(recs[k2].item.date || '');
            if (!settlerB || (db && !settlerB.d) || (db === settlerB.d && dtb >= settlerB.dt)) settlerB = { d: db, dt: dtb, adv: madv };
          }
          if (settlerB) advB = settlerB.adv;
          if (advB === null) { out.noSide++; return; }
          bothRec.both.forEach(function (sr) {
            var seff = sr.mapping.supportMeaning === 'yea_opposes' ? !advB : advB;
            var sbw = _MAPPING_UNIT * (allProc ? _RECORD_PROCEDURAL_FACTOR : 1) * sr.n;
            if (seff) { out.advances++; out.advancePoints += sr.n; out.advanceScore += sbw; }
            else { out.opposes++; out.opposePoints += sr.n; out.opposeScore += sbw; }
          });
          return;
        }
        if (advSide) { out.advances++; out.advancePoints += bx; out.advanceScore += bw; }
        else { out.opposes++; out.opposePoints += bx; out.opposeScore += bw; }
      });
      // Floor-led is a fact about depth, computed once, read by the tier layer to
      // cap its loudest word. A record with no admitted acts is floor-led by
      // vacuity — there is no weaker act holding it up — which keeps every
      // vote-only and empty row reading exactly as it did before this table existed.
      out.floorLed = !out.actStrength ||
        (out.floorStrength >= out.actStrength * _RD_FLOOR_LED);
      out.mixNote = _rdMixNote(out);
      // The countable follows the acts. "3 recorded votes" over three
      // co-sponsorships is the exact sentence this whole pass exists to stop
      // printing, so a row holding ANY non-floor act names formal acts instead.
      //   ANY, NOT ALL. The first cut of this fired only where the row held no
      // floor vote at all, and that was wrong in the most common mixed shape there
      // is: one recorded vote and eight co-sponsorships kept the noun "votes" and
      // printed "9 recorded votes on immigration", of which eight were signatures.
      // The mix note was carrying that correction, and a disclosure repairing a
      // false count is a worse design than a true count. "Formal act" is the term
      // that is true of every admitted item including the floor votes, so a mixed
      // row uses it and the mix note says what the mix was. A row of nothing but
      // floor votes still counts votes — both fields must be present and non-floor
      // acts must actually be there, so an index built by an older caller, which
      // knows nothing of act classes and is votes by construction, is untouched.
      if (out.nonFloorActs > 0) {
        noun = { one: 'formal act', many: 'formal acts' };
      } else if (out.folded > 0) {
        // Votes were folded into bills, so `judged` counts bills; "35 votes" would be false.
        noun = { one: 'bill', many: 'bills' };
      }

      // ── The gates, outermost first ─────────────────────────────────────────
      // Each one returns the row to its inventory copy rather than degrading to a
      // weaker claim, because a weaker claim about a record we should not be
      // characterising is still a claim.
      var stop = function (token, why, reason) {
        out.token = token; out.suppressed = why || null;
        out.reason = reason || why || null;
        out.characterised = false; out.counted = false;
        out.label = _RD_TOKENS[token].label;
        return out;
      };
      if (!out.judged) {
        // Nothing on file at all, or items on file that all resolved to neither
        // side (Present, Not Voting, a vehicle that never got a vote). Two
        // different facts, and the row is entitled to know which.
        return stop('record_none', suppressed,
          suppressed || (out.total ? 'no_side_taken' : 'no_vehicle'));
      }
      if (suppressed) return stop('record_thin', suppressed);
      var held = opts.memberRecordCount;
      if (typeof held !== 'number' || !isFinite(held) || held < _RD_MEMBER_FLOOR) {
        return stop('record_thin', 'coverage_floor');
      }

      // ── LEDGER-FIRST: THE PATTERN IS READ OFF THE LIST, NOT OFF A SCOREBOARD ──
      // What follows used to divide advanceScore by (advanceScore + opposeScore) —
      // curator weight, procedurally discounted. That made the chip a weighted
      // scoreboard sitting on top of a ledger, and the two could disagree out loud:
      // a row printing "5 advanced · 1 against" could be labelled Split because the
      // five were rider-weight mappings and the one was not. A reader cannot check a
      // number they cannot see, and PolitiDex does not publish curator mass.
      //   So the dominance test and the lead are the ACT COUNTS a reader can count
      // for themselves on the ledger below the chip. Every act is one act: a 35-
      // weight title of a reconciliation bill and a 100-weight standalone are each
      // one recorded act on this issue, and the ledger row for each says which it is
      // in words ("narrow link", "part of a larger measure"). Where the mappings all
      // carry the same weight — the ordinary case — this changes nothing at all; it
      // only stops the unequal cases from being resolved by a number nobody prints.
      //   NOT TOUCHED: the two MEANING walls below (a poleless issue, and a record
      // connected to the issue only incidentally). Those are about what the record is
      // about, not about how much of it there is, and counting instead of weighing is
      // not licence to lower either.
      // Provision counts do not enter this test. The chip's sentence prints act
      // counts ("5 advanced · 1 against"), so its side is read from those counts;
      // advancePoints / opposePoints ride along as a disclosure. The provision-count
      // read lives in _issueRecordSummary (the Word vs Action share).
      var tw = out.advances + out.opposes; // === out.judged, named for the ratio below
      var uniform = (out.advances === 0 || out.opposes === 0);
      var dominant = tw > 0 &&
        (out.advances >= tw * _RD_DOMINANCE || out.opposes >= tw * _RD_DOMINANCE);

      // ── AND THE SAME FLOOR, ASKED IN STRENGTH ────────────────────────────
      // See THE DEPTH FLOORS above. `deepEnough` is the act count's floor and the
      // strength floor together, and it is a SIZE test — it decides whether this
      // record is enough record to characterise, never which way it went. A
      // vote-only row is unaffected in every case: four floor votes are 4.00.
      // `_RD_MIN_JUDGED` (4) is now the FULL-PATTERN floor — enough record to call
      // a direction without a caveat, and to use "Strongly". One bill is already a
      // signal (Colt: "1 vote is still a signal, just not a big tell"), so a
      // dominant or uniform record of 1–3 bills is read as a thin signal with a
      // strength tag, not hidden as "not enough yet".
      var deepEnough = out.judged >= _RD_MIN_JUDGED &&
        out.actStrength >= _RD_MIN_STRENGTH;
      var canSignal = out.judged >= 1 &&
        (out.floorActs > 0 || _rdLeanAllowed(out) || out.judged >= 2);

      if (!dominant) {
        // A record that ran both ways. No lead is invented. One signature still
        // cannot lean; everything else is a split, tagged by how many bills it rests on.
        if (out.judged === 1 && !canSignal) {
          return stop('record_thin', null, 'single_weak_act');
        }
        var smallSide = Math.min(out.advances, out.opposes);
        out.token = (out.judged >= _RD_SPLIT_MIN_JUDGED &&
                     smallSide >= _RD_SPLIT_MIN_SIDE)
          ? 'record_split_deep' : 'record_split';
      } else if (deepEnough) {
        out.token = 'record_direction';
        out.lead = (out.advances >= out.opposes) ? 'advances' : 'opposes';
      } else if (canSignal) {
        // 1–3 bills, or enough bills that are mostly light acts: a signal, not a
        // big tell. The thin token keeps "Strongly" off these rows.
        out.token = 'record_uniform_thin';
        out.lead = (out.advances >= out.opposes) ? 'advances' : 'opposes';
      } else {
        var why = (out.judged === 1) ? 'single_weak_act' : 'weak_acts';
        return stop('record_thin', null, why);
      }
      out.strengthTag = _rdStrengthTag(out.judged);

      out.characterised = !!_RD_TOKENS[out.token].characterised;
      out.counted = !!_RD_TOKENS[out.token].counted;
      // A single bill is a signal on the chip (Early signal), not a characterised
      // pattern and not a card. Two or three bills can already be a stated run.
      if (out.judged <= 1) { out.characterised = false; out.counted = false; }
      out.label = _RD_TOKENS[out.token].label;

      // ── The sentence ───────────────────────────────────────────────────────
      // "it" is the issue whose curated directional label the reader is looking
      // at — which is why keys without such a label were suppressed above rather
      // than glossed here. The long form names the issue for a surface with no
      // heading in earshot (screen-reader summaries, tooltips).
      var many = _rdPlural(out.judged, noun.one, noun.many);
      var subj = opts.label ? String(opts.label) : 'this issue';
      var adv = out.advances, opp = out.opposes;
      if (out.token === 'record_direction') {
        out.clause = (out.lead === 'opposes')
          ? opp + ' cut against it, ' + adv + ' advanced it'
          : adv + ' advanced it, ' + opp + ' cut against it';
        if (uniform) {
          out.clause = 'all ' + out.judged + ' ' +
            (out.lead === 'opposes' ? 'cut against it' : 'advanced it');
        }
        out.summary = out.judged + ' recorded ' + many + ' on ' + subj + ' — ' +
          (uniform
            ? 'all of them ' + (out.lead === 'opposes' ? 'cut against it' : 'advanced it')
            : out.clause) + '.';
      } else if (out.token === 'record_uniform_thin') {
        var word = (out.lead === 'opposes') ? 'cut against it' : 'advanced it';
        out.clause = out.judged === 1 ? 'it ' + word :
          (out.judged === 2 ? 'both' : 'all ' + out.judged) + ' ' + word;
        out.summary = out.judged === 1 ? 'The 1 recorded ' + many + ' on ' + subj + ' ' + word + '.' :
          (out.judged === 2 ? 'Both' : 'All ' + out.judged) + ' recorded ' +
          many + ' on ' + subj + ' ' + word + '.';
      } else if (out.token === 'record_split_deep') {
        // BOTH COUNTS, AND NOTHING ELSE. The larger side is named first because
        // a reader reads a list in order and the alternative — a fixed
        // advances-first order — buries the bigger number half the time. It is
        // an ordering, not a finding: no lead is set, no lean is worded, no
        // share is computed, and the two numbers are printed as the two numbers
        // they are. "20 recorded votes — 13 cut against it, 7 advanced it" is
        // the whole claim, and it is a claim only about arithmetic.
        var advFirst = (out.advances >= out.opposes);
        out.clause = advFirst
          ? adv + ' advanced it, ' + opp + ' cut against it'
          : opp + ' cut against it, ' + adv + ' advanced it';
        out.summary = out.judged + ' recorded ' + many + ' on ' + subj +
          ' ran both ways — ' + out.clause + '.';
      } else if (out.token === 'record_split') {
        out.clause = 'they ran both ways';
        out.summary = 'These ' + out.judged + ' recorded ' + many + ' on ' + subj +
          ' ran both ways.';
      }
      return out;
    }

    window._recordDirectionIndex = _recordDirectionIndex;

    // ── TWO VIEWS OF ONE LEDGER (approved Dec 13, 2026) ──────────────────────
    // Every recorded roll call is on file at full weight, lopsided ones included.
    // The same record can be read two ways:
    //   · "How often"            — _recordDirectionIndex over EVERY item, exactly
    //                              as before. Nothing about that number changes.
    //   · "Compared to everyone" — the same index over the CLOSE votes only: a bill
    //                              whose deciding roll had a losing side under one
    //                              tenth of yea+nay is left out of this view. It is
    //                              never down-weighted anywhere; it is either in a
    //                              view or not.
    // A roll with no stored tally is never called lopsided. Unanimous consent and
    // voice votes have no names and are not on file at all.
    var _LOPSIDED_BELOW = 0.1;
    function _rollMinorityShare(item) {
      var t = item && item.tally;
      if (!t) return null;
      var y = Number(t.yea), n = Number(t.nay);
      if (!isFinite(y) || !isFinite(n) || y < 0 || n < 0 || (y + n) <= 0) return null;
      return Math.min(y, n) / (y + n);
    }
    function _rollLopsided(item) {
      if (!item || item.kind !== 'vote') return false;
      var s = _rollMinorityShare(item);
      return s !== null && s < _LOPSIDED_BELOW;
    }
    // The member stood on the small losing side of a lopsided roll.
    function _onSmallLosingSide(item) {
      if (!_rollLopsided(item)) return false;
      var y = Number(item.tally.yea), n = Number(item.tally.nay);
      if (y === n) return false;
      var p = String(item.position || '').toLowerCase();
      var yea = (p === 'yea' || p === 'aye' || p === 'yes');
      var nay = (p === 'nay' || p === 'no');
      return (y < n) ? yea : nay;
    }
    // Bills (fold keys) on this issue whose deciding roll was lopsided. The
    // deciding roll is the passage / concurrence vote; with none on file for the
    // member, every vote on the bill decides. All of them must carry a tally and
    // all must be lopsided — an unknown tally keeps the bill in the close view.
    function _lopsidedBillSet(issueKey, records) {
      var groups = {}, out = {};
      (records || []).forEach(function (item) {
        if (!_findIssueMapping(item, issueKey)) return;
        var gk = _billFoldKey(item);
        if (!gk) return;
        (groups[gk] = groups[gk] || []).push(item);
      });
      Object.keys(groups).forEach(function (gk) {
        var rows = groups[gk];
        var dec = rows.filter(function (it) { return _isDispositionVote(it); });
        var judge = dec.length ? dec : rows.filter(function (it) { return it && it.kind === 'vote'; });
        if (!judge.length) return;
        for (var i = 0; i < judge.length; i++) if (!_rollLopsided(judge[i])) return;
        out[gk] = 1;
      });
      return out;
    }
    function _contestedRecords(issueKey, records) {
      records = Array.isArray(records) ? records : [];
      var lop = _lopsidedBillSet(issueKey, records);
      return records.filter(function (it) { var gk = _billFoldKey(it); return !(gk && lop[gk]); });
    }
    // The contested-only twin of _recordDirectionIndex. Same function, fewer items.
    function _recordDirectionIndexContested(issueKey, records, opts) {
      return _recordDirectionIndex(issueKey, _contestedRecords(issueKey, records), opts);
    }
    // Both views plus the disclosures the toggle prints. Display only: nothing
    // here feeds a verdict, a band, a floor or a ranking.
    function _recordViews(issueKey, records, opts) {
      records = Array.isArray(records) ? records : [];
      if (_rdSuppressedKey(issueKey)) return null;   // no for-or-against pole to read
      var all = _recordDirectionIndex(issueKey, records, opts);
      var con = _recordDirectionIndexContested(issueKey, records, opts);
      var lopBills = Object.keys(_lopsidedBillSet(issueKey, records)).length;
      var pa = (all.advancePoints || 0) + (all.opposePoints || 0);
      var pc = (con.advancePoints || 0) + (con.opposePoints || 0);
      var against = 0, seen = {};
      records.forEach(function (it, i) {
        if (!_findIssueMapping(it, issueKey) || !_onSmallLosingSide(it)) return;
        var rk = (it.rollcallId != null) ? 'r' + it.rollcallId : 'i' + i;
        if (seen[rk]) return;
        seen[rk] = 1; against++;
      });
      return {
        issueKey: issueKey, all: all, contested: con,
        bills: (all.advances || 0) + (all.opposes || 0),
        closeBills: (con.advances || 0) + (con.opposes || 0),
        lopsidedBills: lopBills,
        allPoints: pa, closePoints: pc,
        lopsidedShare: pa > 0 ? Math.max(0, Math.min(1, 1 - pc / pa)) : 0,
        advancePct: pa > 0 ? Math.round(100 * (all.advancePoints || 0) / pa) : null,
        closeAdvancePct: pc > 0 ? Math.round(100 * (con.advancePoints || 0) / pc) : null,
        againstNearlyAll: against
      };
    }
    function _rvEsc(s) {
      return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    var _RV_TAB_ON = 'background:#1e3a5f;color:#e2ecf8;border-color:#60a5fa;';
    var _RV_TAB_OFF = 'background:transparent;color:#9fb4d4;border-color:#334155;';
    function _rvTab(view, label, on) {
      return '<button type="button" data-pdx-rv-tab="' + view + '" aria-pressed="' + (on ? 'true' : 'false') + '"' +
        ' style="font:inherit;font-size:0.74rem;padding:0.2rem 0.6rem;border:1px solid;border-radius:999px;cursor:pointer;' +
        (on ? _RV_TAB_ON : _RV_TAB_OFF) + '">' + label + '</button>';
    }
    // The two buttons alone, for a surface that switches many rows at once (the
    // topic page). Wrap the rows in an element carrying data-pdx-rv-scope.
    function _recordViewsToggleHtml(view) {
      var v = view === 'close' ? 'close' : 'often';
      return '<div class="pdx-rv-tabs" role="group" aria-label="How to read the votes" ' +
        'style="display:inline-flex;gap:0.35rem;flex-wrap:wrap;margin:0.3rem 0;">' +
        _rvTab('often', 'How often', v === 'often') + _rvTab('close', 'Compared to everyone', v === 'close') + '</div>';
    }
    // HTML for one (member, issue): the two readings, the close-vs-lopsided bar and
    // the "voted against nearly everyone" count. '' when both views are the same
    // record (no lopsided vote and no lone dissent), so a row only grows where the
    // toggle would show something different. opts.compact drops the buttons.
    function _recordViewsHtml(v, opts) {
      var o = opts || {};
      if (!v || !v.allPoints || (!v.lopsidedBills && !v.againstNearlyAll)) return '';
      var view = o.view === 'close' ? 'close' : 'often';
      var bills = function (n) { return n + ' ' + (n === 1 ? 'bill' : 'bills'); };
      var often = 'Every recorded vote counts. Counting each bill once, <b>' + v.advancePct +
        '%</b> of their votes here pushed this topic forward (' + bills(v.bills) + ').';
      var close = v.closeBills
        ? 'Only close votes, where at least 1 in 10 voted the other way. <b>' + v.closeAdvancePct +
          '%</b> of their votes pushed this topic forward (' + bills(v.closeBills) + ').'
        : '<b>No close votes yet.</b> Every vote on file here was one nearly everyone agreed on.';
      var lp = Math.round(100 * v.lopsidedShare), cp = 100 - lp;
      var pane = function (name, html) {
        return '<div data-pdx-rv-pane="' + name + '"' + (name === view ? '' : ' hidden') +
          ' style="font-size:0.78rem;line-height:1.45;color:#cbd5e1;margin:0.25rem 0;">' + html + '</div>';
      };
      var bar = '<div class="pdx-rv-bar" role="img" aria-label="' + _rvEsc(cp + '% of this reading comes from close votes, ' +
          lp + '% from votes nearly everyone agreed on') + '" style="display:flex;height:6px;border-radius:3px;overflow:hidden;' +
          'background:#1f2937;margin:0.3rem 0 0.15rem;">' +
        '<span style="width:' + cp + '%;background:#60a5fa;"></span>' +
        '<span style="width:' + lp + '%;background:#64748b;"></span></div>' +
        '<div style="font-size:0.7rem;color:#9fb4d4;">From close votes: ' + cp + '% · From votes nearly everyone agreed on: ' + lp + '%</div>';
      var dissent = v.againstNearlyAll
        ? '<div class="pdx-rv-dissent" title="' + _rvEsc('On these recorded votes, fewer than 1 in 10 members voted the way they did.') +
          '" style="font-size:0.74rem;color:#fcd34d;margin-top:0.2rem;">Voted against nearly everyone: ' +
          v.againstNearlyAll + (v.againstNearlyAll === 1 ? ' time' : ' times') + '</div>'
        : '';
      return '<div class="pdx-rv" data-pdx-rv="1" data-pdx-rv-view="' + view + '" data-pdx-rv-key="' + _rvEsc(v.issueKey) + '"' +
        ' style="margin:0.4rem 0;padding:0.4rem 0.55rem;border:1px solid #1f2a3a;border-radius:8px;">' +
        (o.compact ? '' : _recordViewsToggleHtml(view)) +
        pane('often', often) + pane('close', close) + bar + dissent + '</div>';
    }
    function _rvSet(scope, view) {
      if (!scope || !scope.querySelectorAll) return;
      view = view === 'close' ? 'close' : 'often';
      scope.setAttribute('data-pdx-rv-view', view);
      var i, panes = scope.querySelectorAll('[data-pdx-rv-pane]');
      for (i = 0; i < panes.length; i++) panes[i].hidden = panes[i].getAttribute('data-pdx-rv-pane') !== view;
      var tabs = scope.querySelectorAll('[data-pdx-rv-tab]');
      for (i = 0; i < tabs.length; i++) {
        var on = tabs[i].getAttribute('data-pdx-rv-tab') === view;
        tabs[i].setAttribute('aria-pressed', on ? 'true' : 'false');
        tabs[i].style.cssText = tabs[i].style.cssText.replace(/background:[^;]*;color:[^;]*;border-color:[^;]*;/, '') + (on ? _RV_TAB_ON : _RV_TAB_OFF);
      }
    }
    try {
      if (typeof document !== 'undefined' && document && document.addEventListener && !window._pdxRvBound) {
        window._pdxRvBound = true;
        document.addEventListener('click', function (e) {
          var t = e && e.target && e.target.closest ? e.target.closest('[data-pdx-rv-tab]') : null;
          if (!t) return;
          var scope = t.closest('[data-pdx-rv-scope]') || t.closest('[data-pdx-rv]');
          if (!scope) return;
          e.preventDefault();
          e.stopPropagation();
          _rvSet(scope, t.getAttribute('data-pdx-rv-tab'));
        }, true);
      }
    } catch (e) {}
    window._PDX_LOPSIDED_BELOW = _LOPSIDED_BELOW;
    window._pdxRollMinorityShare = _rollMinorityShare;
    window._pdxRollLopsided = _rollLopsided;
    window._pdxOnSmallLosingSide = _onSmallLosingSide;
    window._pdxContestedRecords = _contestedRecords;
    window._recordDirectionIndexContested = _recordDirectionIndexContested;
    window._pdxRecordViewsOf = _recordViews;
    window._pdxRecordViewsHtml = _recordViewsHtml;
    window._pdxRecordViewsToggleHtml = _recordViewsToggleHtml;

    // Published so a surface can ask WHY an issue may not be characterised without
    // holding an index for it — the executive lane has no roll-call index at all,
    // and "this issue has no for-or-against pole" is a fact about the issue, not
    // about whichever record happens to be on it.
    window._pdxRecordSuppressedKey = _rdSuppressedKey;
    window._PDX_RD_TOKENS = _RD_TOKENS;
    window._PDX_RD_MIN_JUDGED = _RD_MIN_JUDGED;
    window._PDX_RD_DOMINANCE = _RD_DOMINANCE;
    window._PDX_RD_MEMBER_FLOOR = _RD_MEMBER_FLOOR;
    window._PDX_RD_SPLIT_MIN_JUDGED = _RD_SPLIT_MIN_JUDGED;
    window._PDX_RD_SPLIT_MIN_SIDE = _RD_SPLIT_MIN_SIDE;
    window._PDX_RD_NO_POLE = _RD_NO_POLE;
    // ── THE ACT LAYER, PUBLISHED ───────────────────────────────────────────────
    // The classifier and the label are published because two other files must ask
    // the same question and must get the same answer: consistency.js words a row's
    // action phrase and voting-record.js prints the pill. Neither may keep its own
    // table — that is how "Cosponsor" and "Co-sponsored" end up on one page — and
    // neither may reach for a ballot verb on an act that was not a ballot.
    //   The weights are published for tests and disclosure ONLY. Nothing outside
    // this file sums them, and nothing anywhere divides by them.
    window._pdxActClass = _rdActClass;
    window._pdxActLabel = _rdActLabel;
    window._pdxActRefusal = _rdActRefusal;
    window._pdxActMixPhrase = _rdMixPhrase;
    window._PDX_ACT_CLASSES = _ACT_CLASSES;
    window._PDX_ACT_REFUSED = _ACT_REFUSED;
    window._PDX_RD_MIN_STRENGTH = _RD_MIN_STRENGTH;
    window._PDX_RD_THIN_MIN_STRENGTH = _RD_THIN_MIN_STRENGTH;
    window._PDX_RD_LEAN_MIN_STRENGTH = _RD_LEAN_MIN_STRENGTH;
    window._PDX_RD_FLOOR_LED = _RD_FLOOR_LED;

    // ── FORMAL-RECORD PATTERN TIERS (presentation only) ────────────────────────
    // ONE READ OF THE INDEX ABOVE, WORDED FOR A ROW FACE. This adds no arithmetic:
    // every number it prints is a count _recordDirectionIndex already computed, and
    // every gate it obeys is a gate that function already applied. What it adds is a
    // five-way vocabulary a reader can see at a glance — how one-sided the record was
    // and how much of it there is — because "Too thin to characterise" is honest and
    // unreadable, and a row that stays silent about a real vote reads like a bug.
    //   THE WALL, RESTATED WHERE IT MATTERS. These labels say supports/opposes, which
    // is stance vocabulary, and they are therefore forbidden from every place a stance
    // lives: they are never written into a position map, never counted in Direction
    // Match or the Word-vs-Action ratio, and never outrank a stated position on a row
    // that has one. A tier is a description of arithmetic that already happened. A
    // stance is a claim a person made.
    //   ONE ARTEFACT CARRIES A TIER OFF-APP, and the terms are strict. The
    // words-vs-formal-record card in receipt-cards.js counts how many of a member's
    // stated positions their record backed, cut against or split on, reading this
    // function for each row — and its optional example line quotes one tier label
    // verbatim ("says supports, record strongly opposes"). It may, because the tier
    // is named as the RECORD's pattern on both halves of that sentence, beside the
    // stated position it is being compared to and under a footer that says "formal
    // record only, not Direction Match". What is still forbidden there is everything
    // forbidden here: no tier is written back, no tier is counted into a score, and a
    // thin tier is excluded from that card's totals outright. A tier travelling
    // WITHOUT the stated position beside it would be a stance we invented, which is
    // why no other card may take one.
    //   WHY THE THIN TIER EXISTS AT ALL. The index refuses to characterise one vote,
    // and that refusal is correct — one vote is not a tendency. But the count is a
    // fact, and a reader looking at an issue where their senator voted once, against,
    // is owed that fact. So the thin tier states the direction of the votes on file
    // and is built to look like the small thing it is: its own word ("Thin"), never
    // Mostly/Strongly, quieter styling, and no promotion path — `characterised` and
    // `counted` on the index are untouched, so nothing that gates on them (cards,
    // decision slots) can see a thin tier at all.
    var _RD_TIER_DIR = {
      advances: { tone: 'support', word: 'supports' },
      opposes:  { tone: 'oppose',  word: 'opposes'  }
    };
    // weight is a rendering rank, not a score: full > strong > thin > flat. It exists
    // so the chip can be styled by confidence without any surface inventing its own
    // idea of which tier is the loud one.
    var _RD_TIERS = {
      strong: { key: 'strong', weight: 'full',   directional: true,  lead: 'Strongly' },
      mostly: { key: 'mostly', weight: 'strong', directional: true,  lead: 'Mostly'   },
      split:  { key: 'split',  weight: 'full',   directional: false, label: 'Split', tone: 'mixed' },
      thin:   { key: 'thin',   weight: 'thin',   directional: true,  lead: 'Thin'     },
      none:   { key: 'none',   weight: 'flat',   directional: false, label: 'No clear pattern yet', tone: 'muted' }
    };
    // One sentence, one place. Every chip carries it; the tests assert it is this one.
    var _RD_TIER_NOTE = 'What the formal record did — a pattern in the votes on file, ' +
      'not a stated position, and never counted in Direction Match.';
    // Issue-level suppressions mean the ISSUE has no directional pole (a balance key,
    // an unmapped key), so there is nothing for a record to lean on. Those rows print
    // no chip at all rather than "No clear pattern yet", which would be a false claim
    // about the member's record instead of a true one about the issue's shape.
    var _RD_TIER_MUTE = { no_issue: 1, balance_key: 1, no_pole: 1 };

    // ── THE READER-FACING RECORD VOCABULARY ────────────────────────────────────
    // FIVE WORDS FOR WHAT A FORMAL RECORD DID, and they are the words a reader
    // gets. The tiers above are the ENGINE's vocabulary: they carry a depth
    // qualifier ("Strongly", "Thin") because the surfaces that print them are
    // arguing about how much record there is. A profile face asking the plainer
    // question — which way does this record point — needs a plainer answer, and it
    // needs the SAME answer everywhere, so it is fixed here and never typed at a
    // call site.
    //
    //   Supports · Mostly supports · Mixed · Mostly opposes · Opposes
    //
    // THE MERGE, STATED ONCE. This is not a second reading of the record; it is a
    // renaming of the read that already happened, one tier to one word:
    //
    //   strong + advances → Supports          strong + opposes → Opposes
    //   mostly + advances → Mostly supports   mostly + opposes → Mostly opposes
    //   split             → Mixed
    //
    // WHY "MIXED" HERE AND "SPLIT" ON THE CHIP. They are the same bucket and they
    // are deliberately worded differently, because the chip sits on a row that can
    // ALSO be showing a Direction Match verdict, and that vocabulary already owns
    // the word "Mixed". Two "Mixed"es on one row meaning two different things is
    // the collision this vocabulary exists to avoid, so the depth-qualified chip
    // keeps "Split" and the plain-language lead — which never appears beside a
    // Direction Match word, because it only renders where there is no score — says
    // "Mixed". Same tier, same arithmetic, one of them is never in the room with
    // the other.
    //
    // AND FOUR STATES THAT ARE NOT IN THE FIVE, on purpose. A record too thin to
    // characterise and a record the engine could read nothing from are not weak
    // versions of "Supports"; they are refusals, and they are worded as refusals.
    // Two of the four name a side anyway — a thin record that all went one way did
    // go one way, and withholding that while printing its count is a refusal only
    // in form. What none of the four do is promote: `characterising` is the flag a
    // surface gates on, and it is false for all four, so a thin side can be read
    // and can never be counted as a characterisation of the record.
    //
    // WHAT THIS IS NOT. Not a stance — the frame words below are the whole reason
    // this layer is safe to print, and they never say "their position is". Not a
    // score: no percentage, nothing ordinal, and Direction Match does not read it.
    // Not a party read: the only subject of every one of these words is one
    // person's own formal record.
    var _RD_SAYS_LEAD = 'The record indicates';
    var _RD_SAYS_ON = 'Record on this issue';
    var _RD_SAYS = {
      supports:        { key: 'supports',        label: 'Supports',        tone: 'support', characterising: true,  rank: 0 },
      mostly_supports: { key: 'mostly_supports', label: 'Mostly supports', tone: 'support', characterising: true,  rank: 1 },
      mixed:           { key: 'mixed',           label: 'Mixed',           tone: 'mixed',   characterising: true,  rank: 2 },
      mostly_opposes:  { key: 'mostly_opposes',  label: 'Mostly opposes',  tone: 'oppose',  characterising: true,  rank: 1 },
      opposes:         { key: 'opposes',         label: 'Opposes',         tone: 'oppose',  characterising: true,  rank: 0 },
      early:           { key: 'early',           label: 'Too early to say', tone: 'muted',  characterising: false, rank: 8 },
      // A THIN RECORD WITH A KNOWN SIDE IS STILL A SIDE. "Too early to say" is the
      // right refusal for a record that ran both ways too shallowly to weigh, and it
      // was the wrong one for a record of one mapped vote that went one way: the row
      // beside it was already printing "1 vote advanced", so the reader was handed
      // the depth and denied the direction — a count with the answer removed. These
      // two say which way the items on file went and, in the same phrase, how little
      // of it there is. They never say Strongly, Mostly or "pattern".
      //   THEY DO NOT PROMOTE. `characterising` stays false, exactly as it is on
      // `early`, so every surface that gates on that flag still sees a refusal, and
      // `_RD_TOKENS.characterised` / `.counted` on the index are untouched.
      early_supports:  { key: 'early_supports',  label: 'Supports, on a thin record', tone: 'support', characterising: false, rank: 8 },
      early_opposes:   { key: 'early_opposes',   label: 'Opposes, on a thin record',  tone: 'oppose',  characterising: false, rank: 8 },
      unread:          { key: 'unread',          label: 'No clear pattern yet', tone: 'muted', characterising: false, rank: 9 }
    };
    // tier key + direction word → one of the nine above. Fails closed on anything
    // it does not recognise, which is the same direction every other read here
    // fails in: an unrecognised state is unread, never a lean.
    function _recordSays(tierKey, dirWord) {
      if (tierKey === 'split') return _RD_SAYS.mixed;
      if (tierKey === 'thin') {
        // The thin tier is directional by construction (_RD_TIERS.thin), so the
        // side is normally known; the wordless fallback is kept because a caller
        // that loses the direction must not be handed one back.
        if (dirWord === 'supports') return _RD_SAYS.early_supports;
        if (dirWord === 'opposes') return _RD_SAYS.early_opposes;
        return _RD_SAYS.early;
      }
      if (tierKey === 'strong' || tierKey === 'mostly') {
        var pre = (tierKey === 'strong') ? '' : 'mostly_';
        if (dirWord === 'supports') return _RD_SAYS[pre + 'supports'] || _RD_SAYS.supports;
        if (dirWord === 'opposes') return _RD_SAYS[pre + 'opposes'] || _RD_SAYS.opposes;
      }
      return _RD_SAYS.unread;
    }
    window._PDX_RD_SAYS = _RD_SAYS;
    window._PDX_RD_SAYS_LEAD = _RD_SAYS_LEAD;
    window._PDX_RD_SAYS_ON = _RD_SAYS_ON;
    window._recordSays = _recordSays;

    // ── THE TWO-SIDED TALLY, IN ONE PLACE ─────────────────────────────────────
    // "7 advanced · 0 against" is the product's one phrase for what the judged acts
    // on an issue did, and it is written here once so that every surface allowed to
    // print it prints the same words in the same order. It is arithmetic off the
    // index and nothing else: no tier, no lead, no direction word, no rate.
    function _rdSidePhrase(idx) {
      if (!idx) return '';
      var a = idx.advances, o = idx.opposes;
      if (typeof a !== 'number' || typeof o !== 'number') return '';
      if (!(a + o)) return '';
      return a + ' advanced · ' + o + ' against';
    }
    window._recordSidePhrase = _rdSidePhrase;

    // …and the LEFTOVER, worded once for the same reason. "1 no side" is the
    // fragment a surface appends to the phrase above when the row holds acts that
    // are on file and took no direction, so the two integers stop having to account
    // for an inventory they were never counting. Deliberately not a side and
    // deliberately not spelled "0 no side": where nothing abstained there is
    // nothing to disclose, and a third zero on every chip in the product would
    // teach a reader to stop reading the first two.
    function _rdNoSidePhrase(idx) {
      if (!idx) return '';
      var n = idx.noSide;
      if (typeof n !== 'number' || n <= 0) return '';
      return n + ' neutral';
    }
    window._recordNoSidePhrase = _rdNoSidePhrase;

    // Word the two counts. Printed only where the index permits counts, or where the
    // tier's own label already denies depth (thin) — a shallow split still withholds
    // its margin, exactly as the index does.
    //   THE THIN TIER COUNTS ITSELF DIFFERENTLY, because it is always one-sided (a
    // uniform run, or the single vote) and "0 advanced · 2 against" spends a number
    // on a side that has nothing on it. It names its own countable instead — "1 vote
    // against", "2 votes against" — which is the smaller claim and the shorter chip.
    function _rdTierCounts(idx, noun, tier) {
      noun = noun || { one: 'vote', many: 'votes' };
      // THE COUNTABLE FOLLOWS THE ACTS, on the same rule as the index that fed it
      // (see the long note over the noun swap in _recordDirectionIndex): a row
      // holding ANY non-floor act counts formal acts, because "9 votes advanced"
      // over one vote and eight signatures is the single most misleading sentence
      // this layer could produce. A pure floor row keeps the office's own noun, and
      // an index from an older caller has no nonFloorActs field and so is untouched.
      if (idx && idx.nonFloorActs > 0) {
        noun = { one: 'formal act', many: 'formal acts' };
      } else if (idx && idx.folded > 0) {
        noun = { one: 'bill', many: 'bills' };   // judged counts bills once votes are folded
      }
      if (tier === 'thin') {
        return idx.judged + ' ' + _rdPlural(idx.judged, noun.one, noun.many) + ' ' +
          (idx.advances ? 'advanced' : 'against');
      }
      return _rdSidePhrase(idx);
    }

    // MAY ONE ACT LEAN? The one-item read is the loudest thing this engine says
    // about the least evidence, and it was written when the only item it could ever
    // be was a recorded floor vote. One recorded committee decision is still a
    // beginning worth wording. One signature on someone else's bill is not — it is
    // the cheapest formal act there is, and "Thin supports" over a single
    // co-sponsorship would be the exact over-claim this whole pass exists to
    // prevent. Fails open only where the index carries no act strength at all,
    // which is the vote-only shape this rule was already correct for.
    function _rdLeanAllowed(idx) {
      if (!idx || typeof idx.actStrength !== 'number') return true;
      if (idx.floorActs > 0) return true;
      return idx.actStrength >= _RD_LEAN_MIN_STRENGTH;
    }

    // idx — a _recordDirectionIndex() result. Returns null when no chip should render,
    // otherwise the tier shape. Fails closed everywhere: any state this does not
    // recognise lands on 'none'.
    function _recordPatternTier(idx, opts) {
      opts = opts || {};
      if (!idx || typeof idx !== 'object') return null;
      var noun = opts.noun || { one: 'vote', many: 'votes' };
      if (idx.suppressed && _RD_TIER_MUTE[idx.suppressed]) return null;
      if (!idx.total) return null; // nothing on file for this issue at all

      var t = null, dir = null;
      if (idx.token === 'record_direction') {
        dir = _RD_TIER_DIR[idx.lead] || null;
        // ── THE LOUDEST TIER IS FLOOR-LED, OR IT IS NOT THE LOUDEST TIER ──────
        // "Strongly opposes" is the strongest sentence this product prints about a
        // formal record. A uniform run of co-sponsorships can reach the depth floor
        // — signing is how you point, and a member who signs twenty bills one way
        // has twenty acts all pointing one way — without being twenty decisions. So
        // the strong tier asks one further question, and it is a question about
        // DEPTH, not about side: is at least half of this record's act-strength
        // floor votes? Below that the row is capped at "Mostly", which is not a
        // demotion of their record but the accurate depth of ours. The direction
        // itself is untouched; a capped row leans exactly where it leaned.
        //   `!== false` on purpose. An index that carries no act mix at all is a
        // vote-only index by construction — which is what every index was before
        // this table existed — so the absent case is floor-led and reads exactly
        // as it did.
        var uniformActs = (idx.advances === 0 || idx.opposes === 0);
        t = dir ? ((uniformActs && idx.floorLed !== false) ? _RD_TIERS.strong : _RD_TIERS.mostly) : null;
      } else if (idx.token === 'record_uniform_thin') {
        dir = _RD_TIER_DIR[idx.lead] || null;
        t = dir ? _RD_TIERS.thin : null;
      } else if (idx.token === 'record_split_deep' || idx.token === 'record_split') {
        t = _RD_TIERS.split;
      } else if (idx.token === 'record_thin' && !idx.suppressed &&
                 idx.judged === 1 && _rdLeanAllowed(idx)) {
        // The one-vote lean. Only when the single act is heavy enough to be a
        // beginning rather than a signature (see _rdLeanAllowed).
        //   `idx.primary >= _RD_MIN_PRIMARY` WAS A THIRD TERM HERE AND IS GONE.
        // It said an act that reached this issue inside a larger package was "a
        // coincidence, not a lean", and that was this file deciding a member's
        // one recorded act on an issue did not happen because of the shape of the
        // bill it travelled in. A vote is a vote: it was cast, it is dated, it is
        // sourced, and it went one way. No label on the bill gates it.
        dir = _RD_TIER_DIR[idx.advances ? 'advances' : 'opposes'];
        t = _RD_TIERS.thin;
      }
      if (!t) t = _RD_TIERS.none; // coverage_floor, judged 0, anything new

      var showCounts = idx.judged > 0 && t.key !== 'none' &&
        (idx.counted === true || t.key === 'thin');
      return {
        tier: t.key,
        weight: t.weight,
        tone: t.directional ? dir.tone : t.tone,
        label: t.directional ? (t.lead + ' ' + dir.word) : t.label,
        // The plain-language name for this same read. Derived, never chosen: one
        // tier and one direction word in, one of the seven fixed words out.
        says: _recordSays(t.key, dir ? dir.word : ''),
        counts: showCounts ? _rdTierCounts(idx, noun, t.key) : '',
        // ── THE TALLY, CARRIED WHETHER OR NOT THE CHIP MAY PRINT IT ──────────
        // `counts` above is the PUBLICATION decision and it is unchanged: a shallow
        // split still withholds its margin on every chip that reads `counts`, and
        // nothing here moves a floor, a tier, a lead or a direction word.
        //   `sideCounts` is the arithmetic on its own, exposed for the one surface
        // that asks a different question. The 🏛 formal brief lists a handful of
        // named issues with a heading over them that already says the record ran
        // both ways; there, a row reading "Split" and nothing else is not restraint
        // but a missing number, next to sibling rows that print theirs. So the
        // brief prints the tally under the same phrase, and says so where there is
        // none. Every other surface reads `counts` and is untouched.
        //   NEVER A DIRECTION. Two integers a reader can count on the ledger below
        // the chip, in the order the phrase always states them. No lead is derived
        // from them here and none may be derived from them downstream — a split has
        // no side, however the two numbers compare.
        sideCounts: _rdSidePhrase(idx),
        judged: idx.judged, advances: idx.advances, opposes: idx.opposes,
        strengthTag: (idx && idx.strengthTag) || _rdStrengthTag(idx && idx.judged) || '',
        // THE LEFTOVER, CARRIED BESIDE THE TALLY AND NEVER INSIDE IT. `sideCounts`
        // above is the two integers and stays the two integers on every surface
        // that prints it; this is the count of acts on file that took no side, and
        // the phrase for it, for the one surface that has room to account for the
        // whole inventory. Nothing here is a side and nothing here moved a floor.
        noSide: idx.noSide || 0,
        noSideCount: _rdNoSidePhrase(idx),
        directional: !!t.directional,
        token: idx.token,
        // THE LANE DISCLOSURE: the one pinned sentence that keeps this chip out of
        // the integrity score. No package or main-category sentence is added to it.
        note: _RD_TIER_NOTE,
        // ── THE ACT MIX, CARRIED BUT NEVER MERGED ────────────────────────────
        // Requirement 7's light disclosure, and it is a SECOND sentence on purpose.
        // `note` is the one fixed line every chip carries and every test pins; the
        // mix is a fact about THIS row and belongs beside that line, not inside it.
        // Presentation only: no surface may sort, filter, bucket or score on any of
        // these, and none of them is a share of anything.
        mix: idx.mix || null,
        mixNote: idx.mixNote || '',
        floorLed: idx.floorLed !== false,
        floorActs: (typeof idx.floorActs === 'number') ? idx.floorActs : null,
        actStrength: (typeof idx.actStrength === 'number') ? idx.actStrength : null
      };
    }

    window._recordPatternTier = _recordPatternTier;
    window._PDX_RD_TIERS = _RD_TIERS;
    window._PDX_RD_TIER_NOTE = _RD_TIER_NOTE;

    // ── THE DISPLAY BAR: ONE FORMAL ITEM IS ALREADY A RECORD ───────────────────
    // _recordPatternTier answers "may we characterise this record?" and its floors
    // are right for that question: a member we hold twelve mapped votes of, four
    // judged items on the issue, a primary mapping, a dominant side. This function
    // answers a DIFFERENT question — "is there a record here at all, and what did
    // it do?" — for the surfaces that must not print a blank where one formal item
    // exists. One vote is the start of a pattern, not a finished one, and hiding it
    // until the twelfth is the wrong end of the fail-closed trade: the reader draws
    // "nothing on record" from an empty slot, which is a stronger and falser claim
    // than "one vote, and here it is".
    //
    // WHAT IT MAY NOT DO, and this is the whole of it:
    //   · IT CHANGES NO SCORE. Nothing here is read by Direction Match, by the
    //     Word-vs-Action ratio, by _issueRecordSummary or by any verdict. Every
    //     floor above (_RD_MEMBER_FLOOR, _RD_MIN_JUDGED, _RD_THIN_MIN,
    //     _RD_DOMINANCE, _RD_SPLIT_*) is untouched and still gates every one of
    //     those reads, and `characterised` / `counted` on the index stay exactly as
    //     the index set them — so a display read cannot promote itself into a card
    //     total or a decision slot.
    //   · IT NEVER OVERRULES THE PATTERN ENGINE. The first thing it does is ask,
    //     and any read that engine was willing to make is returned verbatim.
    //   · IT INVENTS NO VOCABULARY. Strongly / Mostly / Thin / Split and the two
    //     direction words are _RD_TIERS' own, so a display read and a pattern read
    //     cannot be worded differently on one page.
    //   · IT NEVER CLAIMS A DIRECTION IT HAS NOT EARNED. One wall does not move an
    //     inch: an issue with no for-or-against pole gets no direction, because
    //     there is nothing to lean on. Nor does a record with nothing judged in it,
    //     and nor does a record that ran both ways without clearing the same
    //     depth-and-dominance pair any other record must clear to be led.
    //       WHAT IS NOT ON THAT LIST, DELIBERATELY: how the acts arrived. A vote
    //     cast on a measure that carried this issue is a vote on this issue, at full
    //     strength. No primary flag, weight or package label is consulted on any
    //     lane in this file, for a tier or for a sentence.
    //
    // `display: true` marks a read that only exists because of this bar, `early`
    // marks the one-item read that must be worded as a beginning, and `partial`
    // marks the reads where the shortfall is OUR coverage rather than their record
    // — those are held to thin styling however one-sided their arithmetic looks,
    // because a fifth of a member's file is not a tendency.
    function _recordDisplayTier(idx, opts) {
      opts = opts || {};
      var t = _recordPatternTier(idx, opts);
      if (t && t.tier !== 'none') return t; // the engine's own read, untouched
      if (!idx || typeof idx !== 'object') return null;
      if (!idx.total) return null; // nothing formal on this issue at all
      var sup = idx.suppressed || _rdSuppressedKey(idx.issueKey);
      if (sup && _RD_TIER_MUTE[sup]) return null; // no pole: no direction, at any depth
      var judged = idx.judged || 0;
      if (judged < 1) return null;                       // nothing judged: nothing did anything

      var noun = opts.noun || { one: 'vote', many: 'votes' };
      var adv = idx.advances || 0, opp = idx.opposes || 0;
      var uniform = (adv === 0 || opp === 0);
      // ONE INSTRUMENT, ONE OFFICIAL YEA OR NAY. Every topic side that instrument
      // maps to gets that vote at full strength, and nothing about how a bill is
      // packaged decides the tier. What decides it, as for any other formal act:
      // the depth floor (_RD_MIN_JUDGED), the act-strength floor (_RD_MIN_STRENGTH),
      // the dominance floor (_RD_DOMINANCE), the coverage floor that produces
      // `partial`, and the member floor the pattern engine already applied upstream.
      // No pole, no direction (`_RD_TIER_MUTE` returns null), and nothing without a
      // judged side gains one. This lane is still read by nothing that scores.
      var partial = (sup === 'coverage_floor');
      // THE SAME TWO SIZE FLOORS THE PATTERN ENGINE ASKS, AND NO THIRD ONE. This
      // lane exists to stop a browse surface printing a blank over one real act,
      // and lowering the DEPTH bar is exactly what it is for — but "deep" here
      // still means the same thing it means everywhere else, and a stack of
      // co-sponsorships is not it.
      var deep = !partial && judged >= _RD_MIN_JUDGED &&
        (typeof idx.actStrength !== 'number' || idx.actStrength >= _RD_MIN_STRENGTH);
      // Act counts, not curator weight — the same ledger-first rule as the index
      // above. The chip sits directly on top of a list of acts; the number it is
      // reasoning from has to be the number under it. (idx.advanceScore and
      // idx.opposeScore are still carried for disclosure and are still read by
      // nothing that decides anything.)
      var tw = adv + opp;
      var dominant = tw > 0 &&
        (adv >= tw * _RD_DOMINANCE || opp >= tw * _RD_DOMINANCE);

      var key, weight, tone, label, dir = null;
      if (!uniform && !(deep && dominant)) {
        // Ran both ways, and no lead is derived from it — 'Split' is the pattern
        // engine's own word for a record with no single thing it did, and the two
        // counts beside it are the whole claim.
        key = 'split';
        weight = (!partial && judged >= _RD_SPLIT_MIN_JUDGED) ? _RD_TIERS.split.weight : 'thin';
        tone = _RD_TIERS.split.tone;
        label = _RD_TIERS.split.label;
      } else {
        var leadKey = uniform ? (adv ? 'advances' : 'opposes')
          : ((adv >= opp) ? 'advances' : 'opposes');
        dir = _RD_TIER_DIR[leadKey];
        // …and the same floor-led cap on the loudest word. See the block in
        // _recordPatternTier: a uniform run that is mostly non-vote acts is
        // "Mostly", not "Strongly", on every surface that prints either.
        key = deep ? ((uniform && idx.floorLed !== false) ? 'strong' : 'mostly') : 'thin';
        weight = deep ? _RD_TIERS[key].weight : 'thin';
        tone = dir.tone;
        label = _RD_TIERS[key].lead + ' ' + dir.word;
      }
      return {
        tier: key, weight: weight, tone: tone, label: label,
        says: _recordSays(key, dir ? dir.word : ''),
        // A uniform record counts itself the way the thin tier does — "3 actions
        // advanced" — because "3 advanced · 0 against" spends a number on a side
        // with nothing on it.
        counts: _rdTierCounts(idx, noun, (uniform || key === 'thin') ? 'thin' : key),
        // The same two integers the pattern tier carries, in the same phrase, so a
        // surface reading one field does not have to know which of the two reads it
        // was handed. This lane already prints its split counts above; this is the
        // identical arithmetic under a stable name.
        sideCounts: _rdSidePhrase(idx),
        judged: judged, advances: adv, opposes: opp,
        strengthTag: (idx && idx.strengthTag) || _rdStrengthTag(judged) || '',
        // The leftover, in the same two fields the pattern tier publishes it in, so
        // a surface reading one of the two reads does not have to know which.
        noSide: idx.noSide || 0,
        noSideCount: _rdNoSidePhrase(idx),
        directional: key !== 'split',
        token: idx.token,
        // THE LANE DISCLOSURE: the one pinned sentence that keeps this chip out of
        // the integrity score. Nothing is appended to it.
        note: _RD_TIER_NOTE,
        // Carried in the same shape the pattern tier carries it, so a surface that
        // prints the mix does not have to know which of the two reads it got.
        //   THE ONE-ACT LEAN IS NOT GATED ON THIS LANE, and that is deliberate.
        // _recordPatternTier refuses to CHARACTERISE a record off one signature;
        // this lane characterises nothing (`display: true`, `early: true`, and
        // `says.characterising` false on every thin read), and its whole job is
        // that a browse surface must not print a blank over a real, dated, sourced
        // act. It prints the act, in the act's own countable, with the mix beside
        // it — which is more honest than the empty slot it replaced, not less.
        mix: idx.mix || null,
        mixNote: idx.mixNote || '',
        floorLed: idx.floorLed !== false,
        floorActs: (typeof idx.floorActs === 'number') ? idx.floorActs : null,
        actStrength: (typeof idx.actStrength === 'number') ? idx.actStrength : null,
        display: true, early: judged <= 1, partial: partial
      };
    }

    window._recordDisplayTier = _recordDisplayTier;

    // ── Omnibus component breakdown (the reusable primitive) ───────────────────
    // Break ONE record (a floor vote or a non-roll-call position) into its component
    // issues. An omnibus bill maps to many issues via vr_measure_issues, so this is
    // how a SINGLE vote yields MANY say-vs-do verdicts at once — "consistent" on the
    // issues the vote advances that the member campaigned for, "contradicts" on the
    // ones it cuts against. For each component it reports:
    //   effect  — does THIS action advance ('advances') or oppose ('opposes') the
    //             issue, per the mapping's supportMeaning (null position → 'none'),
    //   verdict — the say-vs-do token vs the member's stated stance, when there is
    //             one ('consistent' | 'contradicts' | 'mixed' | 'no_position' |
    //             'no_stance'), reusing the exact same engine the aggregate uses.
    // Pure; never mutates its inputs. Any surface (the Voting Record cards, the H.R.1
    // Showcase, a profile) can render the same breakdown from this one function.
    //   item        — API record item: { issues:[{issueKey,weight,
    //                 supportMeaning,rationale,sourceUrl}], position|supports, isProcedural }
    //   positionMap — _polPositionMap(id,p): { issueKey -> { stance } }   (optional)
    //   opts.labelFn(issueKey) -> display label                            (optional)
    // Returns { isOmnibus, count, components:[…] }; each topic
    // side is listed with its effect and verdict, in the order the record lists them.
    function _measureComponentBreakdown(item, positionMap, opts) {
      opts = opts || {};
      positionMap = positionMap || {};
      var labelFn = (typeof opts.labelFn === 'function') ? opts.labelFn : function (k) { return k; };
      var issues = (item && Array.isArray(item.issues)) ? item.issues : [];
      var comps = issues.map(function (m) {
        var eff = _voteEffectiveSupport(item, m.supportMeaning); // true | false | null
        var pm = positionMap[m.issueKey];
        var stance = pm ? pm.stance : null;
        return {
          issueKey: m.issueKey,
          label: labelFn(m.issueKey),
          supportMeaning: m.supportMeaning || 'yea_supports',
          rationale: m.rationale || '',
          sourceUrl: m.sourceUrl || null,
          effect: eff === true ? 'advances' : eff === false ? 'opposes' : 'none',
          hasStance: !!stance,
          stance: stance || null,
          verdict: _stanceVoteVerdict(stance, eff) // 'no_stance' when stance is falsy
        };
      });
      // No sort by weight: every topic on the bill counts the same, so the list
      // keeps the order the record lists them in.
      return { isOmnibus: comps.length >= 2, count: comps.length, components: comps };
    }
    window._measureComponentBreakdown = _measureComponentBreakdown;

    // ── Big Picture presentation order (a fork, not a change) ─────────────────
    // _measureComponentBreakdown sorts primary-first then weight-desc. That order is
    // load-bearing for the SCORE path — the API ships issues in it, and surfaces that
    // pick a single internal example read the head of that list — so it does not move.
    //
    // But a citizen list is a different question. When a reader opens an act, every
    // topic it maps to is equally something the vote decided; handing them the
    // curator's ranking as the reading order tells them, by position alone, which
    // topics matter. bill-detail.js forked its own order for exactly this reason.
    // This is that fork, lifted to one place so the record card, the profile
    // highlight and the library card cannot each drift back to the score sort.
    //
    // The order is the SHIPPED TAXONOMY'S OWN INDEX — the category sequence a reader
    // already meets in the Alignment Tool — then the issue label alphabetically, then
    // the key. It is derived from the vocabulary, stable, and carries no judgement
    // about which topic the act was really about, because that is not a fact this
    // codebase has. Nothing here reads isPrimary or weight, so no presentation
    // decision can be inherited from a curation decision.
    //
    //   list   — anything with an `issueKey` (mappings, or breakdown components)
    //   opts.labelFn  — key → label; defaults to window._issueLabel then the key
    //   opts.firstKeys — keys to float to the top (bill-detail floats the reader's
    //                    own aligned issues). A personalisation, never a rank.
    var _BP_CAT_RANK = null;
    function _bpCatRank(key) {
      if (!_BP_CAT_RANK) {
        var built = {}, n = 0;
        try {
          var cats = (typeof window._pdxIssueCategories === 'function') ? window._pdxIssueCategories() : [];
          for (var i = 0; i < cats.length; i++) { if (cats[i] && cats[i].key) { built[cats[i].key] = i; n++; } }
        } catch (e) {}
        if (!n) return 999; // taxonomy not loaded yet — don't cache an empty table
        _BP_CAT_RANK = built;
      }
      var cat = '';
      try { if (typeof window._pdxIssueCatOf === 'function') cat = window._pdxIssueCatOf(key) || ''; } catch (e) {}
      var r = _BP_CAT_RANK[cat];
      return (typeof r === 'number') ? r : 999;
    }
    function _pdxBigPictureOrder(list, opts) {
      opts = opts || {};
      var labelFn = (typeof opts.labelFn === 'function') ? opts.labelFn : function (k) {
        try { if (typeof window._issueLabel === 'function') return window._issueLabel(k) || k; } catch (e) {}
        return k;
      };
      var first = null;
      if (opts.firstKeys) {
        first = {};
        var fk = opts.firstKeys;
        if (typeof fk.forEach === 'function') fk.forEach(function (k) { first[k] = 1; });
        else Object.keys(fk).forEach(function (k) { first[k] = 1; });
      }
      return (list || []).slice().sort(function (a, b) {
        var ka = (a && a.issueKey) || '', kb = (b && b.issueKey) || '';
        if (first) {
          var fa = first[ka] ? 0 : 1, fb = first[kb] ? 0 : 1;
          if (fa !== fb) return fa - fb;
        }
        var ca = _bpCatRank(ka), cb = _bpCatRank(kb);
        if (ca !== cb) return ca - cb;
        var cmp = String(labelFn(ka)).localeCompare(String(labelFn(kb)));
        if (cmp) return cmp;
        return ka < kb ? -1 : ka > kb ? 1 : 0;
      });
    }
    window._pdxBigPictureOrder = _pdxBigPictureOrder;
    // Same order for a bare list of issue KEYS (the library and search cards hold
    // keys, not mappings), so a chip row and a ledger row never disagree.
    window._pdxBigPictureKeys = function (keys, opts) {
      return _pdxBigPictureOrder((keys || []).filter(Boolean).map(function (k) { return { issueKey: k }; }), opts)
        .map(function (o) { return o.issueKey; });
    };

    // ── Omnibus PROVENANCE (presentation metadata — changes no verdict) ────────
    // The breakdown above answers "what did this one vote do to each issue?". These
    // two helpers answer the companion question a voter asks on a comparison surface:
    // "wait — is this verdict coming from a bill that was ALSO about five other
    // things?". They read the exact same mappings and the exact same
    // _measureComponentBreakdown output, and deliberately compute NO score: nothing
    // here can move a verdict, a count or a percentage. They only describe where an
    // already-computed verdict came from, so a surface can say so plainly.

    // Provenance for ONE record as seen FROM one issue. Returns null for a
    // single-issue record (the ordinary case — nothing to disclose), else the issue's
    // own component plus the sibling issues the same vote also touched, split by
    // whether this action advanced or cut against each of them.
    //   item, positionMap, opts — exactly as _measureComponentBreakdown takes them
    //   issueKey               — the issue whose verdict is being displayed
    function _measureOmnibusContext(item, issueKey, positionMap, opts) {
      var brk = _measureComponentBreakdown(item, positionMap, opts);
      if (!brk.isOmnibus) return null; // single-issue vote → no provenance to show
      var self = null, others = [];
      brk.components.forEach(function (c) {
        // Take the FIRST match as "this issue" so a duplicated mapping can't vanish.
        if (self === null && c.issueKey === issueKey) self = c;
        else others.push(c);
      });
      // The sibling issues are a CITIZEN-FACING LIST — every consumer of this
      // function renders them as prose, chips or a trail — and they were inheriting
      // _measureComponentBreakdown's weight-descending order,
      // which is the scoring path's order. Nothing here can move a verdict, a count
      // or a percentage (see the note above), so the sequence is pure presentation
      // and is forked to the shared Big Picture order. `self` keeps its place at the
      // head of the trail — that is the issue the reader is standing on, not a rank —
      // and identity is preserved, so callers comparing against ctx.thisIssue still
      // match. Same members, same count; only the reading order changes.
      others = _pdxBigPictureOrder(others, opts);
      var advances = [], opposes = [], neutral = [];
      others.forEach(function (c) {
        if (c.effect === 'advances') advances.push(c);
        else if (c.effect === 'opposes') opposes.push(c);
        else neutral.push(c);
      });
      return {
        count: brk.count,
        thisIssue: self,             // null when the record doesn't map to issueKey
        others: others,
        labels: (self ? [self] : []).concat(others).map(function (c) { return c.label; }),
        otherLabels: others.map(function (c) { return c.label; }),
        advances: advances,          // sibling issues this action pushed forward
        opposes: opposes,            // sibling issues this action cut against
        neutral: neutral,            // sibling issues with no position taken
        // True when the SAME action moves this issue and a sibling in opposite
        // directions — the "one yea, two answers" case worth calling out.
        splits: !!(self && self.effect !== 'none' &&
          (self.effect === 'advances' ? opposes.length > 0 : advances.length > 0))
      };
    }
    window._measureOmnibusContext = _measureOmnibusContext;

    // How much of an issue's record comes from multi-issue bills. Pure counting over
    // the same records _issueRecordSummary already aggregated — no weighting, no
    // scoring — so a surface can print "2 of 3 votes came from multi-issue bills".
    // Returns { total, omnibus, single, maxCount, otherLabels } ; otherLabels is the
    // de-duplicated set of OTHER issues those bills also touched, in first-seen order.
    function _recordOmnibusStats(issueKey, records, opts) {
      records = Array.isArray(records) ? records : [];
      var total = 0, omnibus = 0, maxCount = 0, otherLabels = [], seen = {};
      records.forEach(function (item) {
        if (!_findIssueMapping(item, issueKey)) return; // record doesn't touch this issue
        total++;
        var ctx = _measureOmnibusContext(item, issueKey, {}, opts);
        if (!ctx) return;
        omnibus++;
        if (ctx.count > maxCount) maxCount = ctx.count;
        ctx.otherLabels.forEach(function (l) {
          if (l && !seen[l]) { seen[l] = 1; otherLabels.push(l); }
        });
      });
      return {
        issueKey: issueKey, total: total, omnibus: omnibus, single: total - omnibus,
        maxCount: maxCount, otherLabels: otherLabels, any: omnibus > 0
      };
    }
    window._recordOmnibusStats = _recordOmnibusStats;

    // No vehicle, rider, stowaway or main-category reads live here any more
    // (owner's call, Dec 14, 2026). A vote on a bill is a vote on everything in it,
    // so no mapping is labelled as riding inside a larger measure and no topic is
    // labelled the bill's main category. The Voting Record gives every mapped
    // topic side the same standing.

    // ── Multi-issue SPREAD (presentation aggregate — invents no score) ─────────
    // _measureComponentBreakdown already decides, per component issue, what one vote
    // did ('advances'/'opposes') and how that reads against the member's stance
    // ('consistent'/'contradicts'/…). But a card's top-level badge shows only the
    // PRIMARY issue's verdict, so the multi-issue nature of the vote used to live in
    // a hover — weak on touch and for some screen readers. This tallies the
    // components that are ALREADY computed so a surface can print the whole-card
    // story as always-visible text. No new weighting, no new thresholds: it counts.
    //   brk — the object returned by _measureComponentBreakdown
    // Returns null for a single-issue record, else { count, judged, consistent,
    // contradicts, mixed, advances, opposes, tone, lead, detail, label, … }.
    // `detail` uses the VERDICT flavour when at least one component could be judged
    // against a stated stance, and falls back to the EFFECT flavour otherwise, so the
    // token is never empty on a multi-issue card — including for a member with no
    // stances at all.
    function _multiIssueSpread(brk) {
      if (!brk || !brk.isOmnibus) return null; // single-issue → nothing to summarise
      var comps = Array.isArray(brk.components) ? brk.components : [];
      var v = { consistent: 0, contradicts: 0, mixed: 0, no_position: 0, no_stance: 0 };
      var e = { advances: 0, opposes: 0, none: 0 };
      comps.forEach(function (c) {
        if (v[c.verdict] !== undefined) v[c.verdict]++;
        if (e[c.effect] !== undefined) e[c.effect]++;
      });
      var judged = v.consistent + v.contradicts;
      var parts = [];
      if (judged > 0 || v.mixed > 0) {
        if (v.consistent) parts.push(v.consistent + ' match');
        if (v.contradicts) parts.push(v.contradicts + ' against');
        if (v.mixed) parts.push(v.mixed + ' mixed');
      } else if (e.advances || e.opposes) {
        if (e.advances) parts.push('advances ' + e.advances);
        if (e.opposes) parts.push('cuts against ' + e.opposes);
      } else {
        parts.push('no position taken');
      }
      var tone = (v.consistent && v.contradicts) ? 'mixed'
        : v.consistent ? 'match'
          : v.contradicts ? 'against'
            : (e.advances && e.opposes) ? 'mixed' : 'neutral';
      var lead = brk.count + ' issues';
      return {
        count: brk.count,
        judged: judged,
        consistent: v.consistent, contradicts: v.contradicts, mixed: v.mixed,
        noPosition: v.no_position, noStance: v.no_stance,
        advances: e.advances, opposes: e.opposes, neutral: e.none,
        // True when the SAME vote pushed one issue forward and another back — the
        // "one yea, two answers" case the badge most needs to stop hiding.
        splits: !!(e.advances && e.opposes),
        stanceBased: judged > 0 || v.mixed > 0,
        tone: tone,
        lead: lead,
        detail: parts.join(' · '),
        label: lead + ' · ' + parts.join(' · ')
      };
    }
    window._multiIssueSpread = _multiIssueSpread;

    // ── Record COMPOSITION / confidence (describes a %, never changes one) ─────
    // The Official Record percentage is consistent / (consistent + contradicts), so a
    // member whose whole percentage rests on ONE omnibus vote renders identically to
    // one with several single-issue votes. This reports how thin that denominator is
    // and how much of it came from multi-issue bills, reusing _issueRecordSummary's
    // counts and _recordOmnibusStats's tallies verbatim. It computes NO score and
    // must never be allowed to move the number it annotates.
    //   rec   — an _issueRecordSummary result (or the overall equivalent)
    //   stats — a _recordOmnibusStats result for the same issue (optional)
    // Returns null when there is no percentage to qualify (judged === 0), else
    // { judged, total, unjudged, omnibus, single, maxCount, strength, level, thin,
    //   omnibusDriven, note, detail }.
    // The noun a composition counts in. The 🏛️ lane counts roll calls; the ✒️ lane
    // counts documents, and "1 judged vote sits behind this percentage" is simply
    // false about a signature on a bill. Passed in by the caller rather than sniffed
    // from the records, so this function stays pure and neither lane's wording is
    // silently imposed on the other. Omit it and nothing changes.
    var _COMP_NOUN = {
      one: 'vote', many: 'votes',
      multiOne: 'a multi-issue bill', multiMany: 'multi-issue bills'
    };
    function _recordComposition(rec, stats, opts) {
      if (!rec) return null;
      var judged = (rec.consistent || 0) + (rec.contradicts || 0);
      if (!judged) return null; // no % is displayed → nothing to annotate
      // ONE POINT PER BILL: `judged` is now bills, so the unjudged count is bills on file
      // that carried no direction. `total` (raw votes) stays the denominator of the omnibus
      // clause, which counts votes. A record that folded votes names bills, not votes.
      var folded = typeof rec.bills === 'number' && rec.bills < (rec.total || 0);
      var n = (opts && opts.noun) || (folded
        ? { one: 'bill', many: 'bills', multiOne: 'a multi-issue bill', multiMany: 'multi-issue bills' }
        : _COMP_NOUN);
      var total = Math.max(rec.total || 0, judged);
      var billsOnFile = (typeof rec.bills === 'number') ? rec.bills : (rec.total || 0);
      var unjudged = Math.max(0, Math.max(billsOnFile, judged) - judged);
      var omnibus = stats ? (stats.omnibus || 0) : 0;
      var single = stats ? (stats.single || 0) : 0;
      var maxCount = stats ? (stats.maxCount || 0) : 0;
      var level = judged >= 3 ? 'solid' : judged === 2 ? 'limited' : 'single';
      var omnibusDriven = omnibus > 0 && omnibus >= single;
      var note = '';
      if (level === 'single') note = omnibus >= 1 ? '1 multi-issue ' + n.one : '1 ' + n.one;
      else if (level === 'limited') note = omnibusDriven ? '2 ' + n.many + ', multi-issue' : '2 ' + n.many;
      else if (omnibusDriven) note = 'mostly multi-issue';
      // Each bit is joined with '. ' below, so each one has to read as its own sentence.
      var bits = [judged + ' judged ' + (judged === 1 ? n.one + ' sits' : n.many + ' sit') + ' behind this percentage'];
      if (unjudged) {
        bits.push(unjudged + ' further record' + (unjudged === 1 ? '' : 's') + ' on this issue took no position either way, so ' +
          (unjudged === 1 ? 'it is' : 'they are') + ' not counted in it');
      }
      if (omnibus) {
        bits.push(omnibus + ' of ' + total + ' came from ' + (omnibus === 1 ? n.multiOne : n.multiMany) +
          (maxCount >= 2 ? ' (' + (omnibus === 1 ? 'it covered ' : 'one of them covered ') + maxCount + ' issues at once)' : ''));
      }
      if (level !== 'solid') bits.push('A read this thin can swing a long way on one more ' + n.one);
      return {
        judged: judged, total: total, unjudged: unjudged,
        omnibus: omnibus, single: single, maxCount: maxCount,
        strength: judged >= 3 ? 3 : judged, // filled segments out of 3
        level: level, thin: level !== 'solid', omnibusDriven: omnibusDriven,
        note: note, detail: bits.join('. ') + '.'
      };
    }
    window._recordComposition = _recordComposition;

    // Runnable, dependency-free self-test for the stance-vs-record engine. Never runs
    // on its own (pure) — call window._stanceRecordSelfTest() from the console or a
    // node harness. Returns { passed, failed, failures[] }. The cases pin down the
    // supportMeaning behaviour, especially the multi-issue omnibus case.
    function _stanceRecordSelfTest() {
      var failures = [];
      function ok(cond, msg) { if (!cond) failures.push(msg); }
      function eq(a, b, msg) { if (a !== b) failures.push(msg + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }

      // ── _voteEffectiveSupport: a YEA under each supportMeaning ──
      eq(_voteEffectiveSupport('yea', 'yea_supports'), true,  'yea+yea_supports → supports');
      eq(_voteEffectiveSupport('yea', 'yea_opposes'),  false, 'yea+yea_opposes → opposes');
      eq(_voteEffectiveSupport('nay', 'yea_supports'), false, 'nay+yea_supports → opposes');
      eq(_voteEffectiveSupport('nay', 'yea_opposes'),  true,  'nay+yea_opposes → supports');
      eq(_voteEffectiveSupport('present', 'yea_supports'), null, 'present → no position');
      eq(_voteEffectiveSupport('not_voting', 'yea_supports'), null, 'not_voting → no position');
      eq(_voteEffectiveSupport('yea', undefined), true, 'missing supportMeaning defaults to yea_supports');

      // A position (co-sponsorship) that advances a measure whose YEA opposes the
      // issue → effectively opposes the issue.
      eq(_voteEffectiveSupport({ kind: 'position', supports: true }, 'yea_opposes'), false, 'cosponsor(advances)+yea_opposes → opposes');
      eq(_voteEffectiveSupport({ kind: 'position', supports: true }, 'yea_supports'), true, 'cosponsor(advances)+yea_supports → supports');
      eq(_voteEffectiveSupport({ kind: 'position', supports: null }, 'yea_supports'), null, 'position with null supports → no position');

      // ── Procedural inversion: recommit / table flip the vote→measure read ──
      // The real case this exists for: H.R. 4758 (repeals IRA home-electrification
      // subsidies) is mapped cut_spending → yea_supports. Roll 119/2/77 was a Motion to
      // Recommit; Boebert, Massie and Owens voted NAY, i.e. "do not send it back" —
      // support for the bill, hence support for the spending cut. Read without the
      // inversion, that NAY became "opposes cut_spending" and manufactured a
      // contradiction against their stated support.
      var recommitNay = { kind: 'vote', position: 'nay', isProcedural: true, advanceInverted: true };
      var recommitYea = { kind: 'vote', position: 'yea', isProcedural: true, advanceInverted: true };
      eq(_voteEffectiveSupport(recommitNay, 'yea_supports'), true, 'recommit nay → advances the measure');
      eq(_voteEffectiveSupport(recommitYea, 'yea_supports'), false, 'recommit yea → blocks the measure');
      eq(_voteEffectiveSupport(recommitYea, 'yea_opposes'), true, 'recommit + yea_opposes → both flips compose');
      eq(_voteEffectiveSupport({ kind: 'vote', position: 'nay', advanceInverted: false }, 'yea_supports'), false,
         'advanceInverted:false leaves an ordinary nay alone');
      eq(_voteEffectiveSupport({ kind: 'vote', position: 'present', advanceInverted: true }, 'yea_supports'), null,
         'inversion never invents a position out of present/not_voting');
      eq(_stanceVoteVerdict('support', _voteEffectiveSupport(recommitNay, 'yea_supports')), 'consistent',
         'recommit nay + pro-measure stance → consistent, not a fabricated contradiction');

      // ── _stanceVoteVerdict: the truth table ──
      eq(_stanceVoteVerdict('support', true),  'consistent',  'support + supports → consistent');
      eq(_stanceVoteVerdict('support', false), 'contradicts', 'support + opposes → contradicts');
      eq(_stanceVoteVerdict('oppose',  false), 'consistent',  'oppose + opposes → consistent');
      eq(_stanceVoteVerdict('oppose',  true),  'contradicts', 'oppose + supports → contradicts');
      eq(_stanceVoteVerdict('mixed',   true),  'mixed',       'mixed stance → mixed');
      eq(_stanceVoteVerdict('support', null),  'no_position', 'no position taken → no_position');
      eq(_stanceVoteVerdict(null,      true),  'no_stance',   'no stance → no_stance');

      // ── Multi-issue omnibus: ONE yea, TWO opposite verdicts (the key case) ──
      var hr1 = {
        kind: 'vote', position: 'yea', isProcedural: false, isAmendment: false,
        number: 'H.R. 1', title: 'One Big Beautiful Bill Act',
        issues: [
          { issueKey: 'lower_taxes', weight: 100, supportMeaning: 'yea_supports' },
          { issueKey: 'healthcare',  weight: 60,  supportMeaning: 'yea_opposes'  }
        ]
      };
      // Member SAYS they support both lowering taxes and healthcare access.
      var posMap = { lower_taxes: { stance: 'support' }, healthcare: { stance: 'support' } };
      var recMap = _polRecordMap([hr1], posMap);
      eq(recMap.lower_taxes.netVerdict, 'consistent',  'omnibus: yea consistent with pro-tax-cut stance');
      eq(recMap.healthcare.netVerdict,  'contradicts', 'omnibus: SAME yea contradicts pro-healthcare stance');
      ok(recMap.healthcare.hasContradiction, 'omnibus: healthcare flagged as contradiction');

      // ── Weighting: a procedural pro vote can't outweigh a substantive con vote ──
      var subCon = { kind: 'vote', position: 'nay', isProcedural: false, issues: [{ issueKey: 'x', weight: 100, supportMeaning: 'yea_supports' }] };
      var procPro = { kind: 'vote', position: 'yea', isProcedural: true, issues: [{ issueKey: 'x', weight: 100, supportMeaning: 'yea_supports' }] };
      var wSum = _issueRecordSummary('x', 'support', [subCon, procPro]);
      // stance 'support': nay(sub) → contradicts (weight 100); yea(proc) → consistent (weight 25).
      eq(wSum.netVerdict, 'contradicts', 'weighting: substantive con outranks procedural pro');
      eq(wSum.consistent, 1, 'weighting: one consistent counted');
      eq(wSum.contradicts, 1, 'weighting: one contradiction counted');

      // ── Edge cases ──
      eq(_issueRecordSummary('x', null, [subCon]).netVerdict, 'no_stance', 'no stance → no_stance');
      eq(_issueRecordSummary('x', 'support', []).netVerdict, 'no_record', 'no records → no_record');
      var pv = { kind: 'vote', position: 'present', issues: [{ issueKey: 'x', weight: 100, supportMeaning: 'yea_supports' }] };
      eq(_issueRecordSummary('x', 'support', [pv]).netVerdict, 'no_position', 'only present votes → no_position');
      // A "said but never voted" issue still appears in the map via the position side.
      var sm = _polRecordMap([], { housing_build: { stance: 'support' } });
      eq(sm.housing_build.netVerdict, 'no_record', 'stance with no record → no_record entry present');

      // ── _measureComponentBreakdown: one vote → many per-issue verdicts ──
      // Reuse the omnibus fixture: a YEA on H.R. 1 by a member who says they back
      // both lower taxes and healthcare access — one action, two opposite verdicts.
      var brk = _measureComponentBreakdown(hr1, posMap, { labelFn: function (k) { return k.toUpperCase(); } });
      eq(brk.isOmnibus, true, 'breakdown: multi-issue measure flagged omnibus');
      eq(brk.count, 2, 'breakdown: two components');
      eq(brk.components[0].issueKey, 'lower_taxes', 'breakdown: primary sorts first');
      eq(brk.components[0].label, 'LOWER_TAXES', 'breakdown: labelFn applied');
      eq(brk.components[0].effect, 'advances', 'breakdown: yea advances lower_taxes');
      eq(brk.components[0].verdict, 'consistent', 'breakdown: consistent on taxes');
      eq(brk.components[1].effect, 'opposes', 'breakdown: SAME yea opposes healthcare');
      eq(brk.components[1].verdict, 'contradicts', 'breakdown: contradicts on healthcare');
      // No stance on an issue → no_stance verdict but the component is still listed.
      var brk2 = _measureComponentBreakdown(hr1, {});
      eq(brk2.components[0].verdict, 'no_stance', 'breakdown: no stance → no_stance token');
      eq(brk2.isOmnibus, true, 'breakdown: omnibus regardless of stance coverage');
      // A single-issue vote is not flagged omnibus.
      eq(_measureComponentBreakdown(subCon, {}).isOmnibus, false, 'breakdown: single-issue not omnibus');

      // ── Omnibus provenance: same mappings, no new scoring ──────────────────
      // Seen from the taxes side, the H.R.1 yea also cut against healthcare.
      var ctxTax = _measureOmnibusContext(hr1, 'lower_taxes', posMap);
      ok(!!ctxTax, 'provenance: multi-issue record has context');
      eq(ctxTax.count, 2, 'provenance: two component issues');
      eq(ctxTax.thisIssue.issueKey, 'lower_taxes', 'provenance: thisIssue is the displayed issue');
      eq(ctxTax.others.length, 1, 'provenance: one sibling issue');
      eq(ctxTax.otherLabels.join(','), 'healthcare', 'provenance: sibling label listed');
      eq(ctxTax.opposes.length, 1, 'provenance: sibling was cut against');
      eq(ctxTax.advances.length, 0, 'provenance: no sibling advanced');
      eq(ctxTax.splits, true, 'provenance: one action, opposite directions → splits');
      // Seen from the healthcare side, the same vote advanced taxes — mirror image.
      var ctxHc = _measureOmnibusContext(hr1, 'healthcare', posMap);
      eq(ctxHc.thisIssue.issueKey, 'healthcare', 'provenance: mirrored view keeps its own issue');
      eq(ctxHc.advances.length, 1, 'provenance: mirrored view sees taxes advanced');
      eq(ctxHc.splits, true, 'provenance: mirrored view also splits');
      // A single-issue vote discloses nothing.
      eq(_measureOmnibusContext(subCon, 'x', {}), null, 'provenance: single-issue → null');
      // An issue the record does not map to still lists the components it does.
      var ctxNone = _measureOmnibusContext(hr1, 'housing_build', {});
      eq(ctxNone.thisIssue, null, 'provenance: unrelated issue → no thisIssue');
      eq(ctxNone.others.length, 2, 'provenance: unrelated issue → both components are siblings');
      eq(ctxNone.splits, false, 'provenance: no displayed issue → nothing to split');
      // A present/not-voting record has no direction, so nothing splits.
      var hr1Present = { kind: 'vote', position: 'present', issues: hr1.issues };
      eq(_measureOmnibusContext(hr1Present, 'lower_taxes', posMap).splits, false,
        'provenance: no position taken → no split claimed');

      // Counting across a whole issue record: 1 of 2 votes came from a multi-issue bill.
      var singleTax = { kind: 'vote', position: 'yea', issues: [{ issueKey: 'lower_taxes', weight: 100, supportMeaning: 'yea_supports' }] };
      var st = _recordOmnibusStats('lower_taxes', [hr1, singleTax]);
      eq(st.total, 2, 'provenance stats: both records touch the issue');
      eq(st.omnibus, 1, 'provenance stats: one came from a multi-issue bill');
      eq(st.single, 1, 'provenance stats: one was single-issue');
      eq(st.maxCount, 2, 'provenance stats: widest bill touched two issues');
      eq(st.otherLabels.join(','), 'healthcare', 'provenance stats: sibling issues de-duplicated');
      eq(st.any, true, 'provenance stats: any → true');
      // Records that do not touch the issue are ignored entirely.
      var stNone = _recordOmnibusStats('housing_build', [hr1, singleTax]);
      eq(stNone.total, 0, 'provenance stats: unrelated records not counted');
      eq(stNone.any, false, 'provenance stats: nothing to disclose → any false');
      // Provenance NEVER changes a verdict — the summary is identical either way.
      var before = _issueRecordSummary('lower_taxes', 'support', [hr1, singleTax]);
      _recordOmnibusStats('lower_taxes', [hr1, singleTax]);
      var after = _issueRecordSummary('lower_taxes', 'support', [hr1, singleTax]);
      eq(JSON.stringify(after.netVerdict) + after.consistent + after.contradicts,
         JSON.stringify(before.netVerdict) + before.consistent + before.contradicts,
         'provenance: reading provenance leaves the verdict untouched');

      // ── _multiIssueSpread: the always-visible whole-card summary ─────────────
      // hr1 splits: a yea advances lower_taxes (support → consistent) and opposes
      // healthcare (support → contradicts). So the badge summary must say BOTH.
      var sp = _multiIssueSpread(_measureComponentBreakdown(hr1, posMap));
      eq(sp.count, 2, 'spread: counts every component');
      eq(sp.consistent, 1, 'spread: one component matches the stance');
      eq(sp.contradicts, 1, 'spread: one component cuts against it');
      eq(sp.judged, 2, 'spread: judged is match + against');
      eq(sp.tone, 'mixed', 'spread: match AND against → mixed tone');
      eq(sp.splits, true, 'spread: one vote moved two issues opposite ways');
      eq(sp.stanceBased, true, 'spread: stance flavour available');
      eq(sp.detail, '1 match · 1 against', 'spread: verdict flavour reads plainly');
      eq(sp.label, '2 issues · 1 match · 1 against', 'spread: label leads with the issue count');
      // A single-issue record has no spread to show at all.
      eq(_multiIssueSpread(_measureComponentBreakdown(subCon, posMap)), null,
        'spread: single-issue → null (badge stays as it was)');
      // NO stances anywhere → the token must still say something, via EFFECT flavour.
      var spNo = _multiIssueSpread(_measureComponentBreakdown(hr1, {}));
      eq(spNo.judged, 0, 'spread: nothing judged without stances');
      eq(spNo.stanceBased, false, 'spread: falls back off the stance flavour');
      eq(spNo.detail, 'advances 1 · cuts against 1', 'spread: effect flavour when no stance exists');
      eq(spNo.splits, true, 'spread: split is a property of the vote, not of the stances');
      eq(spNo.tone, 'mixed', 'spread: opposite effects → mixed tone even with no stance');
      // No direction at all (present/not voting) → still never an empty token.
      var spPres = _multiIssueSpread(_measureComponentBreakdown(hr1Present, {}));
      eq(spPres.detail, 'no position taken', 'spread: no direction → explicit token, never blank');
      eq(spPres.splits, false, 'spread: no direction cannot split');
      ok(_multiIssueSpread(_measureComponentBreakdown(hr1, posMap)).detail.length > 0 &&
        _multiIssueSpread(_measureComponentBreakdown(hr1, {})).detail.length > 0 &&
        spPres.detail.length > 0, 'spread: detail is never empty on a multi-issue card');

      // ── _recordComposition: how thin is the % and what drives it ─────────────
      // One omnibus vote judged against a stance → the % is 100% off a single vote.
      var recThin = _issueRecordSummary('lower_taxes', 'support', [hr1]);
      var compThin = _recordComposition(recThin, _recordOmnibusStats('lower_taxes', [hr1]));
      eq(compThin.judged, 1, 'composition: denominator is consistent + contradicts');
      eq(compThin.level, 'single', 'composition: one judged vote → single');
      eq(compThin.thin, true, 'composition: one judged vote is a thin read');
      eq(compThin.strength, 1, 'composition: one filled segment of three');
      eq(compThin.omnibusDriven, true, 'composition: the only vote was an omnibus');
      eq(compThin.note, '1 multi-issue vote', 'composition: note names both thinness and composition');
      // Three single-issue votes → solid, nothing to warn about, token stays quiet.
      var singles = [singleTax,
        { kind: 'vote', position: 'yea', issues: [{ issueKey: 'lower_taxes', weight: 90, supportMeaning: 'yea_supports' }] },
        { kind: 'vote', position: 'nay', issues: [{ issueKey: 'lower_taxes', weight: 80, supportMeaning: 'yea_supports' }] }];
      var compSolid = _recordComposition(_issueRecordSummary('lower_taxes', 'support', singles),
        _recordOmnibusStats('lower_taxes', singles));
      eq(compSolid.judged, 3, 'composition: three judged votes');
      eq(compSolid.level, 'solid', 'composition: three judged votes → solid');
      eq(compSolid.thin, false, 'composition: solid read is not thin');
      eq(compSolid.omnibusDriven, false, 'composition: no omnibus in the mix');
      eq(compSolid.note, '', 'composition: nothing to warn about → no visible note');
      // Mixed depth: 2 judged, majority from omnibus bills.
      var two = [hr1, singleTax];
      var compTwo = _recordComposition(_issueRecordSummary('lower_taxes', 'support', two),
        _recordOmnibusStats('lower_taxes', two));
      eq(compTwo.level, 'limited', 'composition: two judged votes → limited');
      eq(compTwo.omnibus + '/' + compTwo.total, '1/2', 'composition: reuses the omnibus tally verbatim');
      eq(compTwo.omnibusDriven, true, 'composition: omnibus >= single counts as driven');
      eq(compTwo.note, '2 votes, multi-issue', 'composition: limited + driven note');
      // No stance → no percentage is rendered → nothing to annotate.
      eq(_recordComposition(_issueRecordSummary('lower_taxes', null, [hr1]), null), null,
        'composition: no stance → null');
      // A record that took no position is counted in total but not in the denominator.
      var recPresent = _issueRecordSummary('lower_taxes', 'support', [singleTax, hr1Present]);
      var compPresent = _recordComposition(recPresent, _recordOmnibusStats('lower_taxes', [singleTax, hr1Present]));
      eq(compPresent.judged, 1, 'composition: present/not-voting is not in the denominator');
      eq(compPresent.unjudged, 1, 'composition: but it is reported as an uncounted record');
      ok(/not counted in it/.test(compPresent.detail), 'composition: detail explains the uncounted record');
      // The detail string is read aloud by screen readers, so each '. '-joined clause
      // has to be a grammatical sentence — singular/plural agreement and sentence case.
      ok(/^1 judged vote sits behind this percentage\./.test(compPresent.detail),
        'composition: singular judged count agrees with its verb');
      ok(/^3 judged votes sit behind this percentage\./.test(compSolid.detail),
        'composition: plural judged count agrees with its verb');
      ok(/came from a multi-issue bill\b/.test(compThin.detail),
        'composition: a lone omnibus vote is described in the singular');
      ok(!/came from a multi-issue bills/.test(compThin.detail),
        'composition: singular article never collides with the plural noun');
      compThin.detail.split('. ').forEach(function (sentence, i) {
        ok(/^[A-Z0-9]/.test(sentence), 'composition: sentence ' + (i + 1) + ' of the detail starts in sentence case');
      });
      // Composition NEVER moves the number it annotates.
      var pctBefore = _issueRecordSummary('lower_taxes', 'support', two);
      _recordComposition(pctBefore, _recordOmnibusStats('lower_taxes', two));
      var pctAfter = _issueRecordSummary('lower_taxes', 'support', two);
      eq(pctAfter.consistent + '/' + pctAfter.contradicts + '/' + pctAfter.netVerdict,
         pctBefore.consistent + '/' + pctBefore.contradicts + '/' + pctBefore.netVerdict,
         'composition: annotating a percentage leaves the percentage untouched');

      return { passed: (failures.length === 0), failed: failures.length, failures: failures };
    }
    window._stanceRecordSelfTest = _stanceRecordSelfTest;

  // ── Connected-evidence map + Stance-at-a-Glance chips ──────────────────────
  // Moved from index.html. These operate on the same curated ISSUE_STANCE_DATA /
  // _resolveStanceList above, so they live beside the data and helpers they use.
    // ── Connected-evidence map (foundation for a future "evidence view") ─────────
    // Groups everything PolitiDex knows about a politician by ISSUE_MAP key, so a
    // single issue can be shown as a stance PLUS the dots that back or contradict
    // it — without any new data work at render time. This is the structural payoff
    // of giving all three layers a shared 'issueKey':
    //   • position : the documented stance on this issue (from ISSUE_STANCE_DATA)
    //   • promises : tracked promises tagged to this issue. A 'kept' promise is
    //                supporting evidence, 'broken' is contradicting, 'pending' is
    //                in-progress — the raw material for "backed by X, undercut by Y".
    //   • spotlight: Spotlight items tagged to this issue (statements / events).
    //   • counts   : { promisesKept, promisesBroken, promisesPending, spotlight }
    // Returns {} for an unknown/empty record, so callers can render a clean,
    // unconnected view and light up the evidence view only where dots exist. This
    // is intentionally NOT rendered yet — it just makes the relationship queryable.
    function _issueEvidenceMap(id, p) {
      var out = {};
      function bucket(ik) {
        if (!out[ik]) out[ik] = { issueKey: ik, position: null, promises: [], spotlight: [],
          counts: { promisesKept: 0, promisesBroken: 0, promisesPending: 0, spotlight: 0,
            spotlightPositive: 0, spotlightNegative: 0 } };
        return out[ik];
      }
      // Documented positions
      var list = (typeof window._resolveStanceList === 'function') ? (window._resolveStanceList(id, p) || []) : [];
      list.forEach(function(s) {
        if (!s || !s.issueKey) return;
        var b = bucket(s.issueKey);
        if (!b.position) b.position = { stance: s.issueStance || s.pos || 'mixed', topic: s.topic,
          text: s.text, icon: s.icon, evidence: s.evidence, source: s.source,
          detail: s.detail, issueKey: s.issueKey };
        if (!b.position.provenance && s.provenance === 'pipeline') b.position.provenance = 'pipeline';
      });
      // THE PLEDGE TRACKER IS RETIRED (December 2026). This map only feeds display, so
      // kept / broken / pending items no longer join it. The data stays on the record.
      // Spotlight items — drawn from BOTH the curated news layer (SPOTLIGHT_DATA)
      // and the integrity layer (ACCT_SPOTLIGHT), each resolved through the
      // browse↔CMP_DATA alias (the same _slKey logic _slComputeDrivers uses) so the
      // dots light up on whichever id the surface passed in. Only items carrying an
      // issueKey join the evidence map; ACCT items also bring their ▲/▼ impact, so a
      // future view can show what BACKS a stance (positive) vs. what CUTS AGAINST it
      // (negative) alongside the kept/broken promise ledger. Deduped by headline.
      // Hops mirror _resolveStanceList above — id, then ACCT_ALIAS, then a slug of
      // the display name. That third hop is the documented stance-key convention,
      // and without it evidence filed under the name slug never joins a profile
      // opened on its roster id (kwan_s12 and bolinder_h68 rendered an empty
      // Connected Evidence panel for exactly that reason). Additive by
      // construction: the first two branches only fire where a key actually holds
      // ACCT items, which is precisely what the original expression picked, and
      // the final fallback is unchanged — so no key that used to resolve moves.
      var _slHasAcct = function (k) {
        return !!(k && window.ACCT_SPOTLIGHT && Array.isArray(window.ACCT_SPOTLIGHT[k]));
      };
      var _slHasNews = function (k) {
        return !!(k && window.SPOTLIGHT_DATA && Array.isArray(window.SPOTLIGHT_DATA[k]));
      };
      var _slNameKey = (p && p.name) ? _stanceSlug(p.name) : '';
      // A different person shares this display name; use only this person's own id.
      if (id === 'stephen_miller_ut') _slNameKey = '';
      var _slKey = _slHasAcct(id) ? id
                 : (id && window.ACCT_ALIAS && _slHasAcct(window.ACCT_ALIAS[id])) ? window.ACCT_ALIAS[id]
                 : (_slHasAcct(_slNameKey) || _slHasNews(_slNameKey)) ? _slNameKey
                 : (id && window.ACCT_ALIAS && window.ACCT_ALIAS[id]) ? window.ACCT_ALIAS[id] : id;
      var _seenSl = {};
      function addSpot(it) {
        if (!it || !it.issueKey) return;
        var hk = String(it.headline || '').toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 70);
        if (hk && _seenSl[hk]) return;
        if (hk) _seenSl[hk] = 1;
        var b = bucket(it.issueKey);
        var impact = (it.impact === 'positive' || it.impact === 'negative') ? it.impact : null;
        // Carry the full evidence payload so a visible view can render the
        // recorded words/actions in place — video & X links with timestamps, the
        // sourced citation, and the supporting/contradicting impact — without any
        // second lookup. Additive: callers that only read headline/date/impact are
        // unaffected.
        b.spotlight.push({ headline: it.headline, date: it.date, impact: impact,
          media: it.media || null, source: it.source || null, sourceType: it.sourceType || null,
          category: it.category || null, facts: it.facts || null, why: it.why || null,
          issueKey: it.issueKey });
        b.counts.spotlight++;
        if (impact === 'positive') b.counts.spotlightPositive++;
        else if (impact === 'negative') b.counts.spotlightNegative++;
      }
      // The live Firestore document's OWN spotlight array is the authoritative
      // source for a profile's recorded statements/actions — it is where the
      // video & X-post evidence (with timestamps) is patched for the sitting Utah
      // legislators. The static SPOTLIGHT_DATA / ACCT_SPOTLIGHT maps key off
      // different browse aliases and don't carry these items, so read p.spotlight
      // FIRST and let its rich media entries win the headline dedupe.
      var slDoc = (p && Array.isArray(p.spotlight)) ? p.spotlight : [];
      slDoc.forEach(addSpot);
      var slNews = (typeof window !== 'undefined' && window.SPOTLIGHT_DATA &&
        (window.SPOTLIGHT_DATA[id] || (_slKey && window.SPOTLIGHT_DATA[_slKey]))) || [];
      slNews.forEach(addSpot);
      var slAcct = (typeof window !== 'undefined' && window.ACCT_SPOTLIGHT && _slKey &&
        Array.isArray(window.ACCT_SPOTLIGHT[_slKey])) ? window.ACCT_SPOTLIGHT[_slKey] : [];
      slAcct.forEach(addSpot);
      return out;
    }
    window._issueEvidenceMap = _issueEvidenceMap;

    // ── At-a-glance stance chips for browse cards ────────────────────────────
    // Compact, color-coded row of a politician's REAL documented positions, drawn
    // straight from ISSUE_STANCE_DATA via _resolveStanceList. Each chip is the
    // issue topic with a direction marker (✓ supports · ✗ opposes · ~ mixed) and a
    // hover tooltip carrying the full sourced one-liner. Returns '' when there are
    // no documented stances, so a card is NEVER given fabricated content — thin
    // profiles with no data simply fall back to their existing "being compiled"
    // note. This is the single chokepoint every card surface reuses, so the same
    // positions read appears on the district tree, All Politicians, Relevant to
    // Me, Key Races, Favorites and the Compare hub.
    //   opts.max    — max chips to show (default 3); the rest collapse to "+N more"
    //   opts.label  — set false to drop the "Where X stands · N positions" eyebrow
    var _PDX_STANCE_DIR = {
      support: { cls: 'is-support', ico: '✓' },
      oppose:  { cls: 'is-oppose',  ico: '✗' },
      mixed:   { cls: 'is-mixed',   ico: '~' }
    };
    function _pdxStanceAttr(s) {
      return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    }
    // Verdict marker shown on a chip the visitor ALSO picked in the Alignment Tool:
    // a compact "you" badge — agree (green) · partly (amber) · differ (red) — so a
    // card reads, at a glance, how this official lines up with the visitor's own
    // saved positions. Glyphs are kept distinct from the leading direction icon.
    var _PDX_MINE_DIR = {
      match:    { cls: 'mine-match',  ico: '✓', word: 'You match'  },
      partial:  { cls: 'mine-partial', ico: '≈', word: 'Partial'    },
      mismatch: { cls: 'mine-differ', ico: '✗', word: 'You differ' }
    };
    window._pdxStanceChips = function(pid, d, opts) {
      opts = opts || {};
      if (typeof window._resolveStanceList !== 'function') return '';
      var rec = d || ((typeof CMP_DATA !== 'undefined') ? CMP_DATA[pid] : null);
      var list = window._resolveStanceList(pid, rec) || [];
      // Only genuine topical positions count — skip any malformed entry with no topic.
      list = list.filter(function(s) { return s && String(s.topic || '').trim(); });
      if (!list.length) return '';

      // ── Evidence threading (opt-in) ──────────────────────────────────────────
      // When a caller passes opts.evidence = { id, p } (the medium-card modal does),
      // each stance can carry the SAME video proof and People's Mandate tie the full
      // profile already surfaces — so a stance in the compact modal threads straight
      // to its clip and its reform instead of dead-ending as a static chip. Every
      // other caller omits opts.evidence and renders exactly as before.
      var _evCtx = opts.evidence || null;
      var _evId = (_evCtx && _evCtx.id != null) ? _evCtx.id : pid;
      var _evP = (_evCtx && _evCtx.p) ? _evCtx.p : rec;
      function _stanceVideo(s) {
        if (!_evCtx || !s || !s.issueKey || typeof window._pdxIssueVideo !== 'function') return null;
        try { return window._pdxIssueVideo(_evId, _evP, s.issueKey); } catch (e) { return null; }
      }

      // ── Alignment Tool linkage ───────────────────────────────────────────────
      // When the visitor has saved positions, mark each chip that lands on one of
      // THEIR issues with how the two line up. This is what ties the cards to the
      // Alignment Tool everywhere a voter browses — the same matched/partial/differs
      // read shown in the profile's "How You Compare", now surfaced inline on the
      // card. Everything degrades gracefully: no saved issues → plain stance chips.
      var hasAlign = (typeof _alignIssues !== 'undefined' && _alignIssues && _alignIssues.size > 0);
      function _mineVerdict(s) {
        if (!hasAlign || !s || !s.issueKey || !_alignIssues.has(s.issueKey)) return null;
        var inten = (typeof _alignIntensity !== 'undefined' && _alignIntensity[s.issueKey]) || 'support';
        var polStance = String(s.issueStance || s.pos || 'mixed').toLowerCase();
        return (typeof window._issueVerdict === 'function') ? window._issueVerdict(inten, polStance) : 'partial';
      }
      // Lead with the visitor's own issues so a card opens on what's relevant to them
      // (stable within each group, so curated ordering is otherwise preserved).
      if (hasAlign) {
        var mineList = [], restList = [];
        list.forEach(function(s) { (_mineVerdict(s) ? mineList : restList).push(s); });
        list = mineList.concat(restList);
      }

      var max = opts.max || 3;
      var shown = list.slice(0, max);
      var chips = shown.map(function(s) {
        var pos = String(s.issueStance || s.pos || 'mixed').toLowerCase();
        var meta = _PDX_STANCE_DIR[pos] || _PDX_STANCE_DIR.mixed;
        var topic = String(s.topic || '').trim();
        var label = topic.length > 26 ? topic.slice(0, 24).replace(/\s+\S*$/, '') + '…' : topic;
        var verb = pos === 'support' ? 'Supports' : pos === 'oppose' ? 'Opposes' : 'Mixed record on';
        var tip = verb + ' — ' + (s.text || topic);
        var v = _mineVerdict(s);
        var mineCls = '', youMark = '';
        if (v) {
          var mm = _PDX_MINE_DIR[v] || _PDX_MINE_DIR.partial;
          mineCls = ' pdx-stance-chip--mine ' + mm.cls;
          tip = '🎯 On your issue · ' + mm.word + ' — ' + (s.text || topic);
          youMark = '<span class="pdx-stance-you" aria-hidden="true">' + mm.ico + '<span class="pdx-stance-you-lbl">you</span></span>';
        }
        // A tappable camera-eye when verified video proof backs this exact stance —
        // the most concrete "receipts" cue, now visible right on the stance chip.
        var chipEye = '';
        if (_evCtx) {
          var _cv = _stanceVideo(s);
          if (_cv && typeof window._pdxVideoEye === 'function') chipEye = window._pdxVideoEye(_cv, { asSpan: true, cls: 'pdx-stance-eye' });
        }
        return '<span class="pdx-stance-chip ' + meta.cls + mineCls + '" title="' + _pdxStanceAttr(tip) + '">' +
          '<span class="pdx-stance-ico">' + meta.ico + '</span>' + _pdxStanceAttr(label) + youMark + chipEye + '</span>';
      }).join('');
      var moreN = list.length - shown.length;
      var more = moreN > 0 ? '<span class="pdx-stance-more">+' + moreN + ' more</span>' : '';
      var label = '';
      if (opts.label !== false) {
        var first = (rec && rec.name) ? String(rec.name).split(' ')[0] : 'They';
        // At-a-glance balance of the FULL documented record — a literal count of how
        // many positions lean support vs oppose vs mixed, color-coded to match the
        // chips. The counts are factual (never derived or editorialized), so the
        // summary stays honest while giving a values gist even when the card only has
        // room to show the first few chips. This is the quick read a voter scans to
        // see whether someone's record skews for or against before opening anything.
        var nSup = 0, nOpp = 0, nMix = 0;
        list.forEach(function(s) {
          var p = String(s.issueStance || s.pos || 'mixed').toLowerCase();
          if (p === 'support') nSup++; else if (p === 'oppose') nOpp++; else nMix++;
        });
        var sum = '';
        if (list.length >= 2) {
          sum = '<span class="pdx-stance-sum">' +
            (nSup ? '<span class="pdx-stance-sum-i is-support" title="' + nSup + ' position' + (nSup === 1 ? '' : 's') + ' supported">✓ ' + nSup + '</span>' : '') +
            (nOpp ? '<span class="pdx-stance-sum-i is-oppose" title="' + nOpp + ' position' + (nOpp === 1 ? '' : 's') + ' opposed">✗ ' + nOpp + '</span>' : '') +
            (nMix ? '<span class="pdx-stance-sum-i is-mixed" title="' + nMix + ' mixed / nuanced position' + (nMix === 1 ? '' : 's') + '">~ ' + nMix + '</span>' : '') +
            '</span>';
        }
        // Personalized read: how many of the visitor's own picked issues this
        // official has a documented position on, color-cued to how they line up.
        var mineEb = '';
        if (hasAlign) {
          var mineN = 0, mAgree = 0, mDiff = 0;
          list.forEach(function(s) { var mv = _mineVerdict(s); if (mv) { mineN++; if (mv === 'match') mAgree++; else if (mv === 'mismatch') mDiff++; } });
          if (mineN > 0) {
            var leanCls = mDiff > mAgree ? 'is-differ' : (mAgree >= mDiff && mAgree > 0 ? 'is-agree' : 'is-partial');
            mineEb = '<span class="pdx-stance-mine-eb ' + leanCls + '" title="Has a documented position on ' + mineN +
              ' of the issues you picked in the Alignment Tool">🎯 <b>' + mineN + '</b> of your issues</span>';
          }
        }
        label = '<div class="pdx-stance-eyebrow"><span class="pdx-stance-eyebrow-ico">\u{1F4CC}</span>' +
          '<span class="pdx-stance-eyebrow-txt">Where ' + _pdxStanceAttr(first) + ' stands · <b>' +
          list.length + ' position' + (list.length === 1 ? '' : 's') + '</b></span>' + mineEb + sum + '</div>';
      }

      // ── Signature stance line ────────────────────────────────────────────────
      // The chips are the scannable index of WHICH issues a politician has a record
      // on; this one readable line surfaces WHAT the lead position actually says,
      // quoted verbatim from the sourced `text` of the top stance — the visitor's
      // own aligned issue when they have one, otherwise the first documented
      // position. It turns the hover-only tooltip into visible, touch-friendly
      // substance and gives even a single-position card a real, quotable statement
      // of values. Drawn straight from ISSUE_STANCE_DATA, so nothing is fabricated;
      // when no position carries readable text the line is simply omitted.
      var lead = '';
      var leadMandate = '';
      if (opts.summary !== false) {
        var leadPos = null;
        for (var li = 0; li < list.length; li++) {
          if (list[li] && String(list[li].text || '').trim()) { leadPos = list[li]; break; }
        }
        if (leadPos) {
          var lp = String(leadPos.issueStance || leadPos.pos || 'mixed').toLowerCase();
          var lmeta = _PDX_STANCE_DIR[lp] || _PDX_STANCE_DIR.mixed;
          var ltext = String(leadPos.text).trim();
          if (ltext.length > 116) ltext = ltext.slice(0, 113).replace(/\s+\S*$/, '') + '…';
          var leadMine = (hasAlign && _mineVerdict(leadPos)) ? ' pdx-stance-lead--mine' : '';
          lead = '<div class="pdx-stance-lead ' + lmeta.cls + leadMine + '">' +
            '<span class="pdx-stance-lead-ico" aria-hidden="true">' + lmeta.ico + '</span>' +
            '<span class="pdx-stance-lead-txt">' + _pdxStanceAttr(ltext) + '</span></div>';
          // When this headline stance sits on an issue citizens are voting on, tie
          // it straight to its People's Mandate reform — the stance → Mandate leg of
          // the thread, placed on the stance itself rather than only in a separate
          // section, so the connection reads as natural.
          if (_evCtx && leadPos.issueKey && typeof window._pdxMandateChip === 'function') {
            var _lm = window._pdxMandateChip(leadPos.issueKey, { compact: true });
            if (_lm) leadMandate = '<div class="pdx-stance-lead-mandate">' + _lm + '</div>';
          }
        }
      }
      return '<div class="pdx-snap-stances">' + label + lead + leadMandate + '<div class="pdx-stance-chips">' + chips + more + '</div></div>';
    };

  // ── Seat issue board + "How You Compare" family ────────────────────────────
  // Moved from index.html. These read documented stances (via _polPositionMap /
  // _resolveStanceList above) and compare them against the visitor's Alignment
  // Tool picks, so they live beside the data and helpers they use. Cross-file
  // dependencies (CMP_DATA, ISSUE_MAP, _alignIssues, _calcAlignmentScore, …)
  // resolve as globals exactly as they did in index.html.
  // ── At-a-glance issue comparison for one district seat ─────────────────────
  // Lays a unified seat's WHOLE live field (the sitting officeholder plus every
  // challenger for that same seat) against the SAME key issues in one compact,
  // aligned grid: issues down the side, people across the top, every cell a
  // color-coded ✓ supports · ✗ opposes · ~ mixed · — no-position read. This is
  // what makes the district view answer "where does everyone in this race
  // stand?" without opening a single profile — and, because the rows are shared
  // issues rather than each person's own top tags, a voter can scan straight
  // ACROSS a row to compare the field head-to-head.
  //
  // TWO LANES, MARKED, NEVER MIXED. The board reads documented ISSUE_STANCE_DATA
  // via _polPositionMap AND the formal-pattern index via PDXConsistency, and it
  // keeps them apart on every axis it has: a filled tile is a STATED position, an
  // outlined tile under a 🏛 lane mark is what that person's FORMAL RECORD did,
  // and the two are never averaged, never promoted into one another and never
  // counted in the same tally. Nothing here is fabricated: a person with nothing
  // in either lane still reads "·".
  //
  // WHY THE RECORD LANE IS HERE AT ALL. It used to not be, and the cost was a
  // board that went dark over a full file. A candidate with sixty roll calls on
  // housing and no quote we could source printed a column of "·", and — worse —
  // the whole board was suppressed unless two people had documented positions, so
  // a race between two members with deep voting records and no stance ledger got
  // no comparison surface at all. Missing stance is not missing record. The gate
  // below now asks for two people with a signal in EITHER lane.
  //
  // WHAT THE RECORD TILE MAY SAY. Only what the pattern engine already published
  // for that issue — _recordPatternTier's own plain-language word, via `says` —
  // and only when that word is characterising. A thin or unread record shows the
  // 🏛 mark and its depth and no direction, because the engine declined to read
  // one and this surface does not get a second opinion. No tile ever says "their
  // position is": the row tooltip leads with the engine's own frame, "Record on
  // this issue".
  //
  // Rows are prioritized by what actually decides the race — the visitor's own
  // Alignment Tool issues first, then issues the field openly disagrees on
  // (support AND oppose both present, within the stated lane), then issues whose
  // RECORDS diverge (within the formal lane), then the most widely-held.
  // ── 🏛 THE BOARD'S FORMAL LANE ────────────────────────────────────────────
  // One person's readable formal record, keyed by issueKey, in the shape the grid
  // cell wants. It is a PROJECTION of PDXConsistency's formal-pattern index and
  // nothing more — every direction word below is `pat.says`, the engine's own
  // seven-word plain-language layer, and this function never picks one. It cannot
  // widen the engine's read either: where `says.characterising` is false (a thin
  // record, or one the engine could read no direction from) the tile carries the
  // lane mark and the depth and NO direction, which is the same refusal the
  // profile prints.
  //
  // Fails closed on everything — no index, no rows, a throw — because a board that
  // guesses a lean is worse than a board with a "·" in it.
  var _SIB_REC_LEAD = 'Record on this issue';
  // The index's labels arrive as "🏠 Housing Supply" — one emoji, one space, the
  // name. The board keeps those in two columns, so they come apart here rather
  // than in the row builder. Anything that does not match is left whole.
  function _sibSplitLabel(s) {
    var m = /^(\S{1,2})\s+(\S.*)$/.exec(String(s || '').trim());
    if (m && !/[\w(]/.test(m[1])) return { ico: m[1], text: m[2] };
    return { ico: '', text: String(s || '').trim() };
  }
  var _SIB_REC_TONE = {
    support: { cls: 'is-support', ico: '✓' },
    oppose:  { cls: 'is-oppose',  ico: '✗' },
    mixed:   { cls: 'is-mixed',   ico: '~' }
  };
  function _sibFormalMap(pid) {
    var out = {};
    try {
      var C = window.PDXConsistency;
      if (!C || !C.formalPatternIndex || typeof C.formalPatternIndex.rows !== 'function') return out;
      (C.formalPatternIndex.rows(pid) || []).forEach(function(x) {
        if (!x || !x.key) return;
        var says = (x.pat && x.pat.says) || null;
        var m = (says && says.characterising) ? _SIB_REC_TONE[says.tone] : null;
        var noun = x.noun || { one: 'item', many: 'items' };
        var held = x.held || 0;
        var depth = held + ' ' + (held === 1 ? noun.one : noun.many) + ' on file';
        // `dir` is the DIRECTION word and `issueLabel` is the name of the issue.
        // They are separate fields because they are separate facts, and a row
        // that took the direction word for its heading would print a board of
        // four issues all called "Supports".
        var lb = _sibSplitLabel(x.label || '');
        var base = { issueLabel: lb.text, issueIco: lb.ico, counts: x.counts || depth, held: held };
        out[x.key] = m
          ? { tone: says.tone, cls: m.cls, ico: m.ico, lane: true,
              dir: says.label, issueLabel: base.issueLabel, issueIco: base.issueIco,
              counts: base.counts, held: held }
          : { tone: 'muted', cls: 'is-onfile', ico: '🏛', lane: false,
              // THE LAST-RESORT WORD IS AN ADMISSION, NOT A FINDING. The index
              // hands every unread row a specific reason label (`patLabel`), so
              // this fallback fires only if a row arrives with neither a says
              // word nor a reason — and in that state the true thing to say is
              // that we have not read it, not that their record has no pattern.
              dir: (says && says.label) || x.patLabel || 'Pattern not read yet',
              issueLabel: base.issueLabel, issueIco: base.issueIco,
              counts: depth, held: held };
      });
    } catch (e) {}
    return out;
  }
  window._pdxSeatFormalMap = _sibFormalMap;

  window._pdxSeatIssueBoard = function(fieldPids, opts) {
    opts = opts || {};
    if (typeof window._polPositionMap !== 'function' || typeof CMP_DATA === 'undefined') return '';

    // Gather each person's documented position map, preserving the caller's order
    // (the field arrives incumbent-first), so the columns mirror the cards below.
    var people = [];
    (fieldPids || []).forEach(function(pid) {
      var d = CMP_DATA[pid];
      if (!d) return;
      var map = window._polPositionMap(pid, d) || {};
      var rec = _sibFormalMap(pid);
      people.push({ pid: pid, d: d, map: map, rec: rec,
        n: Object.keys(map).length, rn: Object.keys(rec).length });
    });
    if (people.length < 2) return '';
    // A genuine comparison needs a readable signal from at least two people —
    // otherwise the grid would be one filled column beside a wall of "·". It does
    // NOT need two stance ledgers: two formal records compare perfectly well, and
    // refusing to draw the board over a missing quote was the bug.
    if (people.filter(function(p) { return p.n > 0 || p.rn > 0; }).length < 2) return '';

    var hasAlign = (typeof _alignIssues !== 'undefined' && _alignIssues && _alignIssues.size > 0);

    // Aggregate every documented issue across the field, keyed by canonical
    // issueKey so the same topic from different people lands on one shared row.
    var issues = {};
    function slot(k) {
      if (!issues[k]) issues[k] = { key: k, topics: [], icon: '', byPid: {}, txt: {}, recByPid: {}, recLbl: '' };
      return issues[k];
    }
    people.forEach(function(p) {
      Object.keys(p.map).forEach(function(k) {
        var e = p.map[k] || {};
        var st = String(e.stance || 'mixed').toLowerCase();
        if (st !== 'support' && st !== 'oppose') st = 'mixed';
        var it = slot(k);
        it.byPid[p.pid] = st;
        it.txt[p.pid] = e.text || '';
        if (e.topic) it.topics.push(String(e.topic).trim());
        if (!it.icon && e.icon) it.icon = e.icon;
      });
      // The formal lane lands in its OWN map on the same row. Same issueKey, same
      // column, separate storage — so a stance and a record on one cell can never
      // be read as one signal, and the tallies below can each stay inside a lane.
      Object.keys(p.rec).forEach(function(k) {
        var it = slot(k);
        it.recByPid[p.pid] = p.rec[k];
        if (!it.recLbl && p.rec[k].issueLabel) it.recLbl = p.rec[k].issueLabel;
        if (!it.icon && p.rec[k].issueIco) it.icon = p.rec[k].issueIco;
      });
    });

    var arr = Object.keys(issues).map(function(k) {
      var it = issues[k];
      var stances = Object.keys(it.byPid).map(function(pid) { return it.byPid[pid]; });
      var distinct = {};
      stances.forEach(function(s) { distinct[s] = 1; });
      it.cov = stances.length;
      it.contested = it.cov >= 2 && distinct.support && distinct.oppose;   // open disagreement
      it.divergent = it.cov >= 2 && Object.keys(distinct).length > 1;      // any difference
      // THE SAME TWO READS, TAKEN AGAIN INSIDE THE FORMAL LANE. Deliberately a
      // second pair of counters rather than a wider one: a stated "support"
      // against a record that mostly opposed is a said-vs-did finding, it is
      // Direction Match's to make on a profile, and it is not a disagreement
      // between two candidates. Nothing crosses.
      var tones = Object.keys(it.recByPid)
        .map(function(pid) { return it.recByPid[pid].tone; })
        .filter(function(t) { return t === 'support' || t === 'oppose' || t === 'mixed'; });
      var rdist = {};
      tones.forEach(function(t) { rdist[t] = 1; });
      it.rcov = Object.keys(it.recByPid).length;
      it.recContested = tones.length >= 2 && rdist.support && rdist.oppose;
      it.recDivergent = tones.length >= 2 && Object.keys(rdist).length > 1;
      it.mine = !!(hasAlign && _alignIssues.has(k));
      // Representative label: the shortest topic phrasing seen for this issue
      // (keeps the row compact); then the pattern index's own label for a row
      // that only the formal lane put here; then a de-slugged key.
      it.label = it.topics.slice().sort(function(a, b) { return a.length - b.length; })[0] ||
        it.recLbl ||
        k.replace(/_/g, ' ').replace(/\b\w/g, function(c) { return c.toUpperCase(); });
      if (!it.icon) it.icon = '📌';
      return it;
    });

    // Most decision-relevant first: your issues → openly contested → any
    // divergence → widest coverage → stable alphabetical. The formal lane's two
    // reads sit directly under the stated lane's, in the same order, so a row
    // that only the record put on the board still competes for the four slots —
    // it just never outranks an equally-interesting stated one.
    arr.sort(function(a, b) {
      return (b.mine - a.mine) || (b.contested - a.contested) || (b.divergent - a.divergent) ||
        (b.recContested - a.recContested) || (b.recDivergent - a.recDivergent) ||
        (b.cov - a.cov) || (b.rcov - a.rcov) || a.label.localeCompare(b.label);
    });

    var max = opts.max || 4;
    var rows = arr.slice(0, max);
    if (!rows.length) return '';
    var moreIssues = arr.length - rows.length;

    function esc(s) {
      return String(s == null ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function partyCol(party) {
      return party === 'R' ? '#f87171' : party === 'D' ? '#60a5fa'
        : (party === 'F' || party === 'Forward') ? '#22d3ee' : '#a78bfa';
    }

    // Person column headers — a small party-tinted avatar + first name, the same
    // people shown as cards below, each tappable to open the full profile.
    var headCells = people.map(function(p) {
      var d = p.d;
      var first = d.name ? String(d.name).split(/\s+/)[0] : '—';
      var url = d.photo ? d.photo
        : ((typeof window._getPhotoUrl === 'function') ? window._getPhotoUrl(p.pid) : ((typeof BROWSE_PHOTOS !== 'undefined' && BROWSE_PHOTOS[p.pid]) ? BROWSE_PHOTOS[p.pid] : ''));
      var col = partyCol(d.party);
      var status = (typeof window._pdxOfficeStatus === 'function') ? window._pdxOfficeStatus(d) : 'office';
      var roleIco = status === 'office' ? '★' : status === 'candidate' ? '🗳' : '◷';
      var av = url
        ? '<span class="pdx-sib-av" style="border-color:' + col + '99;"><img src="' + esc(url) + '" alt="' + esc(d.name) + '" loading="lazy" onerror="this.style.display=\'none\'"></span>'
        : '<span class="pdx-sib-av pdx-sib-av-ph" style="border-color:' + col + '99;color:' + col + ';">' + esc(first.slice(0, 1)) + '</span>';
      return '<th class="pdx-sib-person" title="' + esc(d.name) + ' — open profile" ' +
          'onclick="event.stopPropagation();showProfile(\'' + p.pid + '\')">' +
          av +
          '<span class="pdx-sib-name" style="color:' + col + ';">' + esc(first) + '</span>' +
          '<span class="pdx-sib-role" aria-hidden="true">' + roleIco + '</span>' +
        '</th>';
    }).join('');

    var DIR = {
      support: { cls: 'is-support', ico: '✓', verb: 'Supports' },
      oppose:  { cls: 'is-oppose',  ico: '✗', verb: 'Opposes' },
      mixed:   { cls: 'is-mixed',   ico: '~', verb: 'Mixed record on' }
    };
    var anyRec = false;
    var bodyRows = rows.map(function(it) {
      var cells = people.map(function(p) {
        var st = it.byPid[p.pid];
        var who = p.d.name ? String(p.d.name).split(/\s+/)[0] : 'They';
        if (!st) {
          // NO STATED POSITION IS NOT AN EMPTY CELL WHEN THERE IS A FILE. The
          // record tile is outlined rather than filled and wears the 🏛 lane mark,
          // and it prints the pattern engine's own word — or, where the engine
          // declined to characterise, the depth alone and no direction.
          var rc = it.recByPid[p.pid];
          if (!rc) return '<td class="pdx-sib-cell is-none" title="Nothing on file for ' + esc(who) + ' on this issue — no documented position and no formal record">·</td>';
          anyRec = true;
          var rtip = who + ' — ' + _SIB_REC_LEAD + ' ' + it.label + ': ' + rc.dir +
            (rc.counts ? ' (' + rc.counts + ')' : '') +
            ' · no stated position on file, so this is the record, not a stance.';
          return '<td class="pdx-sib-cell is-rec ' + rc.cls + '" title="' + esc(rtip) + '" aria-label="' + esc(rtip) + '">' +
            '<span class="pdx-sib-ico">' + rc.ico + '</span>' +
            (rc.lane ? '<span class="pdx-sib-lane" aria-hidden="true">🏛</span>' : '') + '</td>';
        }
        var m = DIR[st] || DIR.mixed;
        var tip = who + ' — ' + m.verb + ' ' + it.label + (it.txt[p.pid] ? ': ' + it.txt[p.pid] : '');
        // Consistency dot placeholder — hydrated from /api/voting-record/compare so
        // a stated stance can be checked against how they actually voted. Blank
        // (and invisible) until/unless a record on this issue exists.
        return '<td class="pdx-sib-cell ' + m.cls + '" title="' + esc(tip) + '"><span class="pdx-sib-ico">' + m.ico + '</span>' +
          '<span class="pdx-sib-vdot" data-vrdot="' + esc(p.pid) + '|' + esc(it.key) + '"></span></td>';
      }).join('');
      var rowCls = 'pdx-sib-row' + (it.mine ? ' is-mine' : (it.contested ? ' is-contested' : (it.recContested ? ' is-reccontested' : '')));
      var flag = it.mine
        ? '<span class="pdx-sib-flag is-mine" title="One of your Alignment Tool issues">🎯 yours</span>'
        : (it.contested
            ? '<span class="pdx-sib-flag" title="The field openly disagrees here">⚡ split</span>'
            : (it.recContested
                ? '<span class="pdx-sib-flag is-rec" title="Their formal records ran opposite ways here — this is the record, not a stated disagreement">🏛 records differ</span>'
                : ''));
      return '<tr class="' + rowCls + '">' +
          '<th class="pdx-sib-issue" scope="row">' +
            '<span class="pdx-sib-issue-ico" aria-hidden="true">' + (it.icon || '📌') + '</span>' +
            '<span class="pdx-sib-issue-lbl">' + esc(it.label) + '</span>' + flag +
          '</th>' + cells +
        '</tr>';
    }).join('');

    var anyStated = rows.some(function(it) { return Object.keys(it.byPid).length > 0; });
    // The heading has to be true of what is under it. "Where they stand" over a
    // board of nothing but record tiles would be the exact claim the lane marks
    // exist to prevent, so a record-only board says what it actually shows.
    var title = anyStated ? 'Where they stand' : 'What their records did';
    var sub = moreIssues > 0
      ? rows.length + ' of ' + arr.length + ' issues · most distinctive first'
      : rows.length + ' issue' + (rows.length === 1 ? '' : 's') + ' across this race';

    // Hydrate the consistency dots once this board is in the DOM (macrotask).
    if (typeof window._pdxHydrateVoteDots === 'function') {
      setTimeout(function () { try { window._pdxHydrateVoteDots(); } catch (e) {} }, 0);
    }

    return '<div class="pdx-seat-board" onclick="event.stopPropagation();">' +
        '<div class="pdx-seat-board-head">' +
          '<span class="pdx-seat-board-ico" aria-hidden="true">📊</span>' +
          '<span class="pdx-seat-board-title">' + esc(title) + '</span>' +
          '<span class="pdx-seat-board-sub">' + sub + '</span>' +
        '</div>' +
        '<div class="pdx-seat-board-scroll">' +
          '<table class="pdx-sib-grid"><thead><tr><th class="pdx-sib-corner" scope="col">Key issue</th>' +
            headCells + '</tr></thead><tbody>' + bodyRows + '</tbody></table>' +
        '</div>' +
        '<div class="pdx-seat-board-legend">' +
          '<span class="pdx-sib-lg is-support">✓ Supports</span>' +
          '<span class="pdx-sib-lg is-oppose">✗ Opposes</span>' +
          '<span class="pdx-sib-lg is-mixed">~ Mixed</span>' +
          '<span class="pdx-sib-lg is-none">· Nothing on file yet</span>' +
          (anyRec ? '<span class="pdx-sib-lg is-rec"><span class="pdx-sib-lg-rec" aria-hidden="true">🏛</span> outlined = formal record, no stated position</span>' : '') +
          '<span class="pdx-sib-lg pdx-sib-lg-vdot">✓/⚠ vote matches / contradicts stance</span>' +
          (moreIssues > 0 ? '<span class="pdx-sib-lg-more">Open a profile for the full record</span>' : '') +
        '</div>' +
      '</div>';
  };

  // Compare one of the visitor's selected positions to the politician's stance.
  //   userIntensity : a 5-point level — strongly_support | support | neutral |
  //                   oppose | strongly_oppose  (legacy strong/moderate/opposed
  //                   are migrated).  polStance : 'support' | 'oppose' | 'mixed'.
  // Returns 'match' | 'partial' | 'mismatch'. A user who opposes a position flips
  // the read — agreeing with a politician who rejects it too. Neutral is 'partial'.
  function _issueVerdict(userIntensity, polStance) {
    var lvl = (typeof window._alignMigrateLevel === 'function') ? window._alignMigrateLevel(userIntensity) : userIntensity;
    if (polStance === 'mixed' || lvl === 'neutral') return 'partial';
    var userAgrees = (lvl === 'support' || lvl === 'strongly_support');
    var polHolds = polStance === 'support';
    return (userAgrees === polHolds) ? 'match' : 'mismatch';
  }
  window._issueVerdict = _issueVerdict;

  var _CMP_VERDICT_META = {
    match:    { cls:'cmp-match',    ico:'✓', link:'=', label:'Match',    full:'Match'         },
    partial:  { cls:'cmp-partial',  ico:'~', link:'≈', label:'Partial',  full:'Partial Match' },
    mismatch: { cls:'cmp-mismatch', ico:'✗', link:'≠', label:'Mismatch', full:'Mismatch'      }
  };
  function _userStanceLabel(intensity) {
    var lvl = (typeof window._alignMigrateLevel === 'function') ? window._alignMigrateLevel(intensity) : intensity;
    if (lvl === 'strongly_support') return 'Strongly support';
    if (lvl === 'oppose')           return 'You oppose';
    if (lvl === 'strongly_oppose')  return 'Strongly oppose';
    if (lvl === 'neutral')          return 'Neutral';
    return 'You support';
  }
  function _polStanceLabel(stance) {
    if (stance === 'support') return 'Supports';
    if (stance === 'oppose')  return 'Opposes';
    return 'Mixed record';
  }
  // The visitor's saved Alignment Tool stance, surfaced as a clear badge across the
  // 5-point scale — exactly the choices offered in the tool.
  function _userIntensityMeta(intensity) {
    var lvl = (typeof window._alignMigrateLevel === 'function') ? window._alignMigrateLevel(intensity) : intensity;
    if (lvl === 'strongly_support') return { cls:'lvl-strong',   icon:'💪', label:'Strongly Support', sub:'You strongly support this' };
    if (lvl === 'neutral')          return { cls:'lvl-neutral',  icon:'😐', label:'Neutral',          sub:'You feel neutral / mixed' };
    if (lvl === 'oppose')           return { cls:'lvl-oppose',   icon:'👎', label:'Oppose',           sub:'You oppose this' };
    if (lvl === 'strongly_oppose')  return { cls:'lvl-opposed',  icon:'✋', label:'Strongly Oppose',   sub:'You strongly oppose this' };
    return                                 { cls:'lvl-moderate', icon:'👍', label:'Support',          sub:'You support this' };
  }
  function _polStanceMeta(stance) {
    if (stance === 'support') return { cls:'pol-support', icon:'✓', label:'Supports', sub:'Backs this position' };
    if (stance === 'oppose')  return { cls:'pol-oppose',  icon:'✗', label:'Opposes',  sub:'Rejects this position' };
    return                           { cls:'pol-mixed',   icon:'~', label:'Mixed',     sub:'Has a mixed record' };
  }
  // Expose the verdict metadata + label/meta helpers so the surfaces still using
  // them by bare name in index.html (Stance at a Glance and friends) keep resolving
  // to these definitions now that they live in this module's scope.
  window._CMP_VERDICT_META = _CMP_VERDICT_META;
  window._userStanceLabel = _userStanceLabel;
  window._polStanceLabel = _polStanceLabel;
  window._userIntensityMeta = _userIntensityMeta;
  window._polStanceMeta = _polStanceMeta;

  // "How You Compare" — the per-issue linkage between a visitor's saved Alignment
  // Tool positions and this politician's documented stances. Shown whenever the
  // visitor has any positions selected (their saved Alignment Signature loads
  // automatically when signed in). Each comparable issue gets a side-by-side read
  // — your view vs. theirs — with a colored match / partial / differs indicator,
  // so it's obvious at a glance where you line up and where you don't.
  window._renderIssueComparison = function(id, p) {
    p = p || {};
    var hasTool = (typeof _alignIssues !== 'undefined' && _alignIssues && _alignIssues.size > 0
                   && typeof ISSUE_MAP !== 'undefined');
    var name = (p.name || 'this official');
    var first = String(name).split(' ')[0] || 'They';

    // No positions chosen yet → a friendly prompt to use the Alignment Tool. This
    // is what most clearly ties the two features together for new visitors.
    if (!hasTool) {
      return '<div class="modal-section">' +
        '<div class="modal-section-title">🤝 How You Compare</div>' +
        '<div class="cmp-empty">' +
          '<p style="font-size:0.82rem;color:#cbd9ec;line-height:1.6;margin:0;">Pick the positions you care about in the <b style="color:#c4b5fd;">Personalized Alignment Tool</b> and this section shows, issue by issue, where you and ' + name + ' agree — and where you part ways.</p>' +
          '<button type="button" class="cmp-empty-cta" onclick="closeModal();setTimeout(function(){if(window.alignTogglePanel)window.alignTogglePanel(true);var el=document.getElementById(\'alignment-panel\')||document.getElementById(\'alignment\');if(el)el.scrollIntoView({behavior:\'smooth\',block:\'start\'});},320);">🎯 Set your alignment</button>' +
        '</div>' +
      '</div>';
    }

    var polMap = _polPositionMapMemo(id, p);
    var documented = [];
    var researching = [];
    _alignIssues.forEach(function(key) {
      var def = ISSUE_MAP[key];
      if (!def) return;
      var intensity = (typeof _alignIntensity !== 'undefined' && _alignIntensity[key]) || 'support';
      if (polMap[key]) documented.push({ key:key, def:def, intensity:intensity, pos:polMap[key] });
      else researching.push({ key:key, def:def, intensity:intensity });
    });

    if (!documented.length && !researching.length) return '';

    documented.forEach(function(r) { r.verdict = _issueVerdict(r.intensity, r.pos.stance); });
    var order = { match:0, partial:1, mismatch:2 };
    documented.sort(function(a, b) { return order[a.verdict] - order[b.verdict]; });

    var nMatch    = documented.filter(function(r){ return r.verdict === 'match'; }).length;
    var nPartial  = documented.filter(function(r){ return r.verdict === 'partial'; }).length;
    var nMismatch = documented.filter(function(r){ return r.verdict === 'mismatch'; }).length;

    // Headline % reuses the existing alignment engine so this read can never drift
    // from the "Personalized Alignment" bar or the card scores. Suppressed entirely
    // when none of the visitor's issues have a documented position to stand on —
    // a precise "% Aligned" with zero comparable positions would be misleading, so
    // the section leads with the honest "no documented position yet" message instead.
    var overall = (documented.length && typeof _calcAlignmentScore === 'function') ? _calcAlignmentScore(id) : null;
    var col = (typeof _alignScoreColor === 'function') ? _alignScoreColor(overall)
              : (overall >= 70 ? '#4ade80' : overall >= 50 ? '#f5c842' : '#f87171');

    var countChip = function(n, kind, label) {
      if (!n) return '';
      return '<span class="cmp-count ' + kind + '">' + n + ' ' + label + '</span>';
    };
    var matchLine = documented.length
      ? 'You line up with ' + first + ' on <b style="color:#4ade80;">' + nMatch + ' of ' + documented.length + '</b> shared issue' + (documented.length > 1 ? 's' : '') + '.'
      : 'None of your selected issues have a documented position for ' + first + ' yet.';

    var summary =
      '<div class="cmp-summary">' +
        (overall !== null
          ? '<div class="cmp-summary-score"><span class="cmp-summary-num" style="color:' + col + ';">' + overall + '%</span><span class="cmp-summary-lab">Aligned</span></div>'
          : '') +
        '<div class="cmp-summary-body">' +
          '<div class="cmp-summary-head">You vs. ' + name + '</div>' +
          '<p style="font-size:0.72rem;color:#9fb4d4;line-height:1.45;margin:0.25rem 0 0;">' + matchLine + '</p>' +
          (documented.length ? '<div class="cmp-counts">' +
            countChip(nMatch, 'cmp-match', 'match' + (nMatch === 1 ? '' : 'es')) +
            countChip(nPartial, 'cmp-partial', 'partial') +
            countChip(nMismatch, 'cmp-mismatch', 'mismatch' + (nMismatch === 1 ? '' : 'es')) +
          '</div>' : '') +
        '</div>' +
      '</div>';

    // Segmented meter + legend: the colored proportion of match / partial /
    // mismatch is the fastest read in the whole section, and the legend spells
    // out exactly what each color (and label) means.
    var meterLegend = '';
    if (documented.length) {
      var pct = function(n) { return (n / documented.length * 100); };
      var seg = function(n, kind) { return n ? '<div class="cmp-meter-seg ' + kind + '" style="width:' + pct(n) + '%;"></div>' : ''; };
      meterLegend =
        '<div class="cmp-meter">' +
          seg(nMatch, 'cmp-match') + seg(nPartial, 'cmp-partial') + seg(nMismatch, 'cmp-mismatch') +
        '</div>' +
        '<div class="cmp-legend">' +
          '<span class="cmp-legend-item"><span class="cmp-legend-dot cmp-match"></span><b>Match</b>&nbsp;— you agree</span>' +
          '<span class="cmp-legend-item"><span class="cmp-legend-dot cmp-partial"></span><b>Partial</b>&nbsp;— mixed record</span>' +
          '<span class="cmp-legend-item"><span class="cmp-legend-dot cmp-mismatch"></span><b>Mismatch</b>&nbsp;— you differ</span>' +
        '</div>';
    }

    var rows = documented.map(function(r) {
      var m = _CMP_VERDICT_META[r.verdict];
      var icon = (r.def.label || '').split(' ')[0] || '🎯';
      var labelText = (r.def.label || '').split(' ').slice(1).join(' ') || r.def.label;
      var youM = _userIntensityMeta(r.intensity);
      var polM = _polStanceMeta(r.pos.stance);
      // The politician's own one-line stance, surfaced right in the comparison so
      // the reader sees WHY it's a match without scrolling to Key Issue Stances.
      var note = r.pos.text
        ? '<p class="cmp-issue-note"><b>' + first + ':</b> ' + r.pos.text + '</p>'
        : '';
      // Direct video proof for this issue + its People's Mandate tie, so the
      // comparison row carries the same evidence cues as Stance at a Glance.
      var _cmpVid = (typeof window._pdxIssueVideo === 'function') ? window._pdxIssueVideo(id, p, r.key) : null;
      var _cmpEye = (_cmpVid && typeof window._pdxVideoEye === 'function') ? window._pdxVideoEye(_cmpVid, { cls: 'sag-eye' }) : '';
      var _cmpMandate = (r.key && typeof window._pdxMandateChip === 'function') ? window._pdxMandateChip(r.key, { compact: true }) : '';
      return '<div class="cmp-issue ' + m.cls + '">' +
        '<div class="cmp-issue-top">' +
          '<span class="cmp-issue-name">' + icon + ' ' + labelText + '</span>' +
          _cmpEye +
          '<span class="cmp-verdict ' + m.cls + '">' + m.ico + ' ' + m.full + '</span>' +
        '</div>' +
        (_cmpMandate ? '<div style="margin:0.1rem 0 0.3rem;">' + _cmpMandate + '</div>' : '') +
        '<div class="cmp-vs">' +
          '<div class="cmp-side cmp-side-you">' +
            '<span class="cmp-side-h">You picked</span>' +
            '<span class="cmp-chip ' + youM.cls + '">' + youM.icon + ' ' + youM.label + '</span>' +
            '<span class="cmp-sub">' + youM.sub + '</span>' +
          '</div>' +
          '<div class="cmp-vs-link ' + m.cls + '" title="' + m.full + '">' + m.link + '</div>' +
          '<div class="cmp-side cmp-side-pol">' +
            '<span class="cmp-side-h">' + first + '</span>' +
            '<span class="cmp-chip ' + polM.cls + '">' + polM.icon + ' ' + polM.label + '</span>' +
            '<span class="cmp-sub">' + polM.sub + '</span>' +
          '</div>' +
        '</div>' +
        note +
      '</div>';
    }).join('');

    // Honest read for the limited-data case: the visitor has picks but none of
    // them line up with a documented position yet (common for new officials and
    // 2026 candidates). Rather than a blank-looking section, explain what's
    // happening and point back to the stated positions that ARE on record.
    var limitedNote = '';
    if (!documented.length) {
      limitedNote =
        '<div class="cmp-limited">' +
          '<span class="cmp-limited-ico" aria-hidden="true">🌱</span>' +
          '<p class="cmp-limited-text">This is expected for a new or 2026 candidate — ' + first + ' doesn\'t have a documented position on your specific issues <em>yet</em>. As statements and votes are verified, each one is matched here automatically. In the meantime, <strong>⚖️ Word vs Action</strong> above indexes every position ' + first + ' <em>has</em> stated — including the ones no formal action can test yet — so you can still get a read.</p>' +
        '</div>';
    }

    // Selected issues we can't yet compare → listed compactly so it's clear the
    // structure is ready and only the data is still being filled in.
    var researchingBlock = '';
    if (researching.length) {
      var pills = researching.map(function(r) {
        return '<span class="cmp-research-pill">' + r.def.label + '</span>';
      }).join('');
      researchingBlock =
        '<div style="margin-top:0.7rem;">' +
          '<div style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.6rem;letter-spacing:0.08em;text-transform:uppercase;color:#7596c0;">' + researching.length + ' more of your issue' + (researching.length > 1 ? 's' : '') + ' — position being documented</div>' +
          '<div class="cmp-researching">' + pills + '</div>' +
        '</div>';
    }

    return '<div class="modal-section" id="cs-howcompare-anchor">' +
      '<div class="modal-section-title">🤝 How You Compare</div>' +
      '<p class="modal-section-sub">Your saved Alignment Tool picks, matched issue by issue against ' + first + '\'s documented positions.</p>' +
      summary +
      meterLegend +
      limitedNote +
      rows +
      researchingBlock +
      '<p class="src-note">Your saved Alignment Tool positions matched against ' + name + '\'s documented stances. Sign in to save your picks across devices — the comparison updates as more positions are verified.</p>' +
    '</div>';
  };

  // ══════════════════════════════════════════════════════════════════════
  // Stance-at-a-Glance rendering helpers (moved from index.html)
  // The final stance-driven rendering family: the whole-card → Evidence
  // Locker bridges, the camera-eye video-evidence indicator, the Full Stance
  // Record links, and the People's Mandate chip. Pure extraction — the
  // function bodies are unchanged. A few tiny, static internals they relied on
  // in the inline script (the eye SVG, the escapers, the js-id escaper) are
  // duplicated here as private helpers so the moved functions stay
  // self-contained; the originals remain in index.html for the sibling
  // helpers there that still use them.
  // ══════════════════════════════════════════════════════════════════════

  // Bridge an Issue Position card to the Evidence Locker, keyed off the
  // stance's own issueKey. Defers to the shared chip builder in index.html
  // (exposed as window._pdxEvChip) so the connected-evidence cue reads the same
  // everywhere.
  window._pdxStanceEvidenceLink = function(id, p, s) {
    try {
      if (!s || !s.issueKey) return '';
      if (typeof window._issueEvidenceMap !== 'function') return '';
      var map = window._issueEvidenceMap(id, p) || {};
      // The chip is a link to filed evidence, so require filed evidence — the
      // bucket exists as soon as a position does, which is not the same thing.
      var _b = map[s.issueKey];
      if (!_b) return '';
      if (!((_b.spotlight && _b.spotlight.length) || (_b.promises && _b.promises.length))) return '';
      return (typeof window._pdxEvChip === 'function') ? window._pdxEvChip(id, map[s.issueKey], 'stance') : '';
    } catch (e) { return ''; }
  };

  // Whole-card → Evidence Locker bridge for a documented stance. A Key Issue
  // Stance card is the clickable surface (it carries role="button"), so tapping
  // anywhere on it opens the Locker filtered to this politician + issue — the
  // same drill-in the Locker's own stance rows offer. Taps that land on an inner
  // control (source link, video eye, vote buttons, the connected-evidence chip)
  // keep their own behavior; the guard below simply defers to them. pol + issue
  // ride on data attributes so the raw, unsanitized id reaches the Locker filter.
  window._pdxStanceCardOpen = function (el, ev) {
    try {
      if (!el) return;
      if (ev && ev.target && ev.target !== el) {
        var inner = ev.target.closest && ev.target.closest('a,button,input,select,textarea,label');
        if (inner && inner !== el) return;   // let the inner control act
      }
      var pol = el.getAttribute('data-ev-pol');
      var iss = el.getAttribute('data-ev-issue');
      if (pol && typeof window._pdxOpenEvidenceLocker === 'function') {
        window._pdxOpenEvidenceLocker({ pol: pol, issue: iss || '' });
      }
    } catch (e) {}
  };

  // ── Camera-eye · video-evidence indicator ─────────────────────────────────
  // Private internals duplicated from index.html so _pdxVideoEye is
  // self-contained here. Inline SVG: a video camera outline with an eye looking
  // out of the lens — reads instantly as "video evidence available, tap to
  // watch". Uses currentColor so the gold theme + glow come from the .pdx-eye CSS.
  var _PDX_EYE_SVG =
    '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">' +
      '<rect x="2" y="7" width="20" height="13" rx="2.6" fill="none" stroke="currentColor" stroke-width="1.6"/>' +
      '<path d="M8.2 7 L9.5 4.6 L14.5 4.6 L15.8 7 Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' +
      '<circle cx="12" cy="13.6" r="4.7" fill="none" stroke="currentColor" stroke-width="1.5"/>' +
      '<path d="M8.6 13.6 C10 11.9 14 11.9 15.4 13.6 C14 15.3 10 15.3 8.6 13.6 Z" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linejoin="round"/>' +
      '<circle cx="12" cy="13.6" r="1.55" fill="currentColor"/>' +
      '<circle cx="18.4" cy="9.6" r="0.95" fill="currentColor"/>' +
    '</svg>';

  function _pdxEyeEsc(s) {
    if (typeof window._slEsc === 'function') return window._slEsc(s);
    return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){
      return ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' })[c];
    });
  }

  // Resolve a single spotlight/evidence item to a watchable video link, or null.
  // Floor-video records keep the medium + timestamp on `media` but the URL on
  // `source.url`; committee/other clips carry it on `media.url`. Recovers either.
  window._pdxItemVideo = function(it) {
    if (!it) return null;
    var m = it.media || null;
    var st = String(it.sourceType || '');
    var isVideo = (m && m.type === 'video') ||
      st === 'official_floor_video' || st === 'official_committee_video' || /video/.test(st);
    if (!isVideo) return null;
    var url = (m && m.url) ? m.url : (it.source && it.source.url ? it.source.url : '');
    if (!url) return null;
    var kind = (typeof window._slVideoKindWord === 'function') ? String(window._slVideoKindWord(m) || '').trim() : '';
    return { url: url, timestamp: (m && m.timestamp) || '', kind: kind };
  };

  // Best video tied to one issue (for a Promise or Issue Position), or null.
  // Supporting (positive-impact) items and ones with a pinpoint timestamp win,
  // so the cue leads with the strongest, most precise clip.
  window._pdxIssueVideo = function(id, p, issueKey) {
    try {
      if (!issueKey || typeof window._issueEvidenceMap !== 'function') return null;
      var e = (window._issueEvidenceMap(id, p) || {})[issueKey];
      if (!e || !Array.isArray(e.spotlight)) return null;
      var best = null, bestScore = -1;
      e.spotlight.forEach(function(s) {
        var v = window._pdxItemVideo(s);
        if (!v) return;
        var score = (s.impact === 'positive' ? 2 : 1) + (v.timestamp ? 1 : 0);
        if (score > bestScore) { bestScore = score; best = v; }
      });
      return best;
    } catch (e) { return null; }
  };

  // Render the eye for a resolved video link, or '' when there is none.
  //   opts.asSpan — render a <span role="link"> (for use inside a <button>, where
  //                 a nested <a> would be invalid); it opens the video on tap.
  //   opts.stop   — false to drop stopPropagation (default keeps it, so the icon
  //                 never also triggers the card it sits on).
  //   opts.cls    — extra class (e.g. 'sag-eye' for the tighter glance size).
  window._pdxVideoEye = function(video, opts) {
    if (!video || !video.url) return '';
    opts = opts || {};
    var url = _pdxEyeEsc(video.url);
    var tip = 'Watch video evidence' + (video.timestamp ? ' — jumps to ' + _pdxEyeEsc(video.timestamp) : '');
    var cls = 'pdx-eye' + (opts.cls ? ' ' + opts.cls : '');
    var inner = _PDX_EYE_SVG + '<span class="pdx-eye-sr">Video proof available</span>';
    // Open the clip in the in-app player (inline, mobile-friendly), passing the
    // timestamp so the header shows it even before the stream resolves. The
    // raw archive URL stays on the <a href> as a right-click / no-JS fallback.
    var jsUrl = String(video.url).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    var jsTs = String(video.timestamp || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    var open = 'event.stopPropagation();event.preventDefault();window._pdxOpenVideo(\'' + jsUrl + '\',{timestamp:\'' + jsTs + '\'});';
    if (opts.asSpan) {
      return '<span class="' + cls + '" role="link" tabindex="0" title="' + tip + '" aria-label="' + tip +
        '" onclick="' + open + '" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){' + open + '}">' + inner + '</span>';
    }
    var stop = (opts.stop === false) ? '' : 'event.stopPropagation();';
    return '<a href="' + url + '" target="_blank" rel="noopener" onclick="' + stop + '" class="' + cls +
      '" title="' + tip + '" aria-label="' + tip + '">' + inner + '</a>';
  };

  // ── View Full Stance Record ──────────────────────────────────────────
  // The compact stat shown inside the CTA: how many issues the record tracks and
  // how many of those carry real evidence. Drawn from the same cached maps the
  // destination uses, so the promise on the button matches what opens.
  function _pdxStanceRecordStats(id, p) {
    p = p || {};
    var stanceList = (typeof window._resolveStanceList === 'function') ? (window._resolveStanceList(id, p) || []) : [];
    var documented = stanceList.filter(function (s) { return s && s.topic; });
    var evMap = (typeof window._issueEvidenceMap === 'function') ? (window._issueEvidenceMap(id, p) || {}) : {};
    var depth = (typeof window._pdxEvidenceDepthForPerson === 'function') ? window._pdxEvidenceDepthForPerson(id) : null;
    var issueSet = Object.create(null);
    documented.forEach(function (s) { if (s.issueKey) issueSet[s.issueKey] = 1; });
    Object.keys(evMap).forEach(function (k) { issueSet[k] = 1; });
    if (depth) Object.keys(depth).forEach(function (k) { issueSet[k] = 1; });
    // The curated issue list is stored as `issues` on roster records and
    // `keyIssues` on Firestore/admin ones — read both, or this fallback is dead
    // for the entire static roster.
    var curatedN = (typeof window._pdxKeyIssues === 'function')
      ? window._pdxKeyIssues(p).length
      : ((Array.isArray(p.issues) && p.issues.length) ? p.issues.length
          : (Array.isArray(p.keyIssues) ? p.keyIssues.length : 0));
    var tracked = documented.length || curatedN || Object.keys(issueSet).length;
    // Issues that appear in the full record but have no documented stance card —
    // the honest "gaps" surfaced only in the Full Stance Record overlay.
    var docKeys = Object.create(null);
    documented.forEach(function (s) { if (s.issueKey) docKeys[s.issueKey] = 1; });
    var withEv = 0, gaps = 0;
    Object.keys(issueSet).forEach(function (k) {
      var e = evMap[k];
      var connected = e && ((e.promises && e.promises.length) || (e.spotlight && e.spotlight.length));
      var rec = depth && depth[k] && depth[k].count;
      if (connected || rec) withEv++;
      if (!docKeys[k]) gaps++;
    });
    // HOW MANY ISSUES THE FORMAL RECORD TOUCHED. Everything above this line counts
    // CURATED material — documented cards, connected evidence, receipt depth — and
    // that is the whole reason a CTA promising "the complete picture" said "7 issues
    // tracked" over a senator with sixty-four issues of roll-call votes on file. The
    // destination now lists both; the button has to be able to say so. Read from the
    // consistency engine's own index (memoised row model, no new work, no network),
    // and guarded so a surface that loads before it simply keeps the old wording.
    var formal = 0;
    try {
      var FPI = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
      if (FPI && typeof FPI.count === 'function') formal = FPI.count(id) || 0;
    } catch (e) { formal = 0; }
    // ── AND HOW MANY ACTS THOSE ISSUES ARE MADE OF ──────────────────────────
    // `formal` counts ISSUE ROWS. That is the right number for a label, and the
    // wrong number for the question "do we hold a formal record for this person
    // at all" — which is the question the CTA above it answers with the words
    // "still being built". A file whose own letterhead read "11 issues · 23 acts
    // · 3 characterized" printed that phrase mid-page, because the CTA renders
    // before the roll-call cache warms and the letterhead repaints after it, so
    // the two surfaces were reading the same record at two different times and
    // only one of them was honest about it. Three reads, cheapest first, none of
    // them new work and none of them network:
    //
    //   · the index's own SHAPE (memoised beside the count it already asked for)
    //     — acts, not issues;
    //   · the EDGE'S FIRST-BYTE BRIEF, via PDXPerson.crawlRecord. On a cold
    //     arrival this is the only place the formal record exists yet, and it is
    //     the very surface the reader can see while the CTA is claiming there is
    //     nothing to see. Identity-guarded and six-row capped at its source;
    //   · whether the roll-call lane has ANSWERED for this person yet, so
    //     "we hold nothing" can be told apart from "we have not looked".
    //
    // Nothing here is a tier, a score, a floor or a characterisation: it is a
    // count of acts and a boolean about load state.
    var formalActs = 0, formalRead = false;
    try {
      var FPI2 = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
      if (FPI2 && typeof FPI2.shape === 'function') {
        var shp = FPI2.shape(id);
        if (shp) {
          formalActs = shp.judged || 0;
          if (!formal) formal = shp.issues || 0;
        }
      }
    } catch (e) { formalActs = 0; }
    try {
      var PF = window.PDXPerson;
      if (!formalActs && PF && typeof PF.crawlRecord === 'function') {
        formalActs = (PF.crawlRecord(id) || []).length;
      }
    } catch (e) {}
    try {
      var VR = window.PDXVotingRecord;
      formalRead = !!(VR && typeof VR.memberRecords === 'function' && VR.memberRecords(id));
    } catch (e) { formalRead = false; }
    return {
      tracked: tracked, withEvidence: withEv, gaps: gaps, formal: formal,
      formalActs: formalActs, formalRead: formalRead
    };
  }
  window._pdxStanceRecordStats = _pdxStanceRecordStats;

  // js-id escaper (duplicated internal) — makes a raw politician id safe to embed
  // inside a single-quoted inline handler string.
  function _pdxEvJsId(pid) {
    return String(pid == null ? '' : pid).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  }

  // HTML escaper for the mandate chip (duplicated internal, renamed from the
  // inline script's local `esc` to avoid a generic module-scope name).
  function _pdxMandateEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }

  // The "📜 People's Mandate" chip shown on a stance/evidence surface whose
  // issueKey is part of the Mandate. Rendered as a role=link span so it is
  // valid inside the <button> rows that Stance at a Glance and the Locker use,
  // and it never triggers the row it sits on. Returns '' when the issue isn't
  // tied to any reform, so callers can drop it in unconditionally.
  window._pdxMandateChip = function (issueKey, opts) {
    opts = opts || {};
    var items = window._pdxMandateForIssue(issueKey);
    if (!items.length) return '';
    var primary = items[0];
    var more = items.length - 1;
    var jsKey = String(issueKey).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    var label = primary.name + (more > 0 ? ' +' + more + ' more' : '');
    var tip = 'Part of The People’s Mandate — citizens are voting on this reform. Tap to see it.';
    var cls = 'pdx-mandate-chip' + (opts.compact ? ' is-compact' : '') + (opts.cls ? ' ' + opts.cls : '');
    var open = "event.stopPropagation();event.preventDefault();window._pdxMandateFocus&&window._pdxMandateFocus('" + jsKey + "');";
    return '<span class="' + cls + '" role="link" tabindex="0" title="' + _pdxMandateEsc(tip) + '" aria-label="People’s Mandate reform: ' + _pdxMandateEsc(label) +
      '" onclick="' + open + '" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){' + open + '}">' +
      '<span class="pdx-mandate-chip-ico" aria-hidden="true">📜</span>' +
      '<span class="pdx-mandate-chip-txt">People’s Mandate: ' + _pdxMandateEsc(label) + '</span></span>';
  };

  // ── "Connect the dots" cross-links for a stance ────────────────────────────
  // A documented Key Issue Stance is keyed by an issueKey — the same shared
  // vocabulary the topic view, the Issue Spotlights and the People's Mandate all
  // speak. This row surfaces those connections right on the stance card so the
  // stated position is never a dead end: from one card a visitor can jump to
  // where every politician stands on the issue, read the sourced Spotlight, and
  // see the citizen-backed reform tied to it. Each link is offered only when it
  // genuinely exists, so the row stays empty (returns '') rather than promising
  // a destination that isn't there.

  // Drop the leading emoji from a Core National Issue label ("🔫 Gun Rights &
  // Gun Control" → "Gun Rights & Gun Control") for inline use inside a chip.
  function _pdxConnectLabel(label) {
    label = String(label || '').trim();
    var sp = label.indexOf(' ');
    if (sp > 0 && /[^\x00-\x7F]/.test(label.slice(0, sp))) return label.slice(sp + 1).trim();
    return label;
  }
  function _pdxConnectTrim(s, n) {
    s = String(s == null ? '' : s).trim();
    return s.length > n ? s.slice(0, n - 1).replace(/\s+$/, '') + '…' : s;
  }
  // The single most relevant Issue Spotlight for a stance: one tied to this
  // issueKey, preferring a Spotlight that also features THIS politician so the
  // link lands on a page where their name actually appears. Null when none.
  function _pdxSpotlightForStance(id, issueKey) {
    try {
      if (!issueKey || !window.PDXSpotlight || typeof window.PDXSpotlight.forIssueKey !== 'function') return null;
      var byIssue = window.PDXSpotlight.forIssueKey(issueKey) || [];
      if (!byIssue.length) return null;
      var mine = Object.create(null);
      try {
        if (typeof window.PDXSpotlight.forPolitician === 'function') {
          (window.PDXSpotlight.forPolitician(id) || []).forEach(function (sp) { if (sp && sp.slug) mine[sp.slug] = 1; });
        }
      } catch (e) {}
      var featured = byIssue.filter(function (sp) { return sp && sp.slug && mine[sp.slug]; });
      return featured[0] || byIssue[0] || null;
    } catch (e) { return null; }
  }

  window._pdxStanceConnectRow = function (id, p, s) {
    try {
      if (!s || !s.issueKey) return '';
      var key = s.issueKey;
      var jsKey = String(key).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      var chips = [];

      // 1) TOPIC → THE RECORD ON THIS KEY, ON THE DESK.
      //    WHAT WAS WRONG. This chip read the key's CORE, printed the core's
      //    label — "Where all stand: Climate, Energy & Land" — and then handed
      //    PDXIssueView the LEAF key. So it promised a family, opened a ranked
      //    league table of people, and named a third thing: the overlay titles
      //    itself with whichever of the two it was given. A chip on a person that
      //    opens a characterisation of every other person answers a question
      //    nobody asked, which is the same finding that already moved
      //    bill-detail.js's and profile-spine.js's topic chips off this overlay.
      //
      //    It now opens the key it holds, on the desk that reads that key's
      //    formal record — window.pdxDoor1Issue, the one issue entry point, with
      //    the key's own file at /i/<key> as the fallback for a page where the
      //    desk has not booted. The core is still asked for, because a key no
      //    bundle claims is a key this file will not send anywhere; what changed
      //    is that the core's label no longer stands in for the key's.
      var core = (typeof window.coreIssueForKey === 'function') ? window.coreIssueForKey(key) : null;
      if (core) {
        //    THE KEY'S OWN LABEL, from the register that owns it: ISSUE_MAP
        //    first, then the app's shared labeller, then the key itself. Never a
        //    parent's label standing in for a child's — that substitution is
        //    what let this chip say "Climate, Energy & Land" over a control that
        //    opened one key inside it.
        var keyLab = '';
        try {
          var IM = window.ISSUE_MAP || {};
          if (IM[key] && IM[key].label) keyLab = IM[key].label;
        } catch (e) { keyLab = ''; }
        if (!keyLab) {
          try {
            if (typeof window._issueLabel === 'function') keyLab = window._issueLabel(key) || '';
          } catch (e) { keyLab = ''; }
        }
        var keyTxt = _pdxConnectLabel(keyLab || key);
        //    THE FALLBACK ADDRESS IS ASKED FOR, NOT SPELLED. This chip used to
        //    paste '/i/' + encodeURIComponent(key) inline, which made it the one
        //    door on a person file that knew the shape of an issue-file address
        //    — a rename would have shipped half-done, and it could not pick up
        //    the return address the other five doors now carry. It asks
        //    PDXIssueFamily for the whole string instead, and hands it `id`, the
        //    pid whose stance row this chip is on, so a reader who lands on the
        //    issue file gets "← Person file" back to them rather than the
        //    homepage. A page served without that module keeps the desk attempt
        //    and loses only the fallback — no link to a guess.
        var fileHref = '';
        try {
          var FAM = window.PDXIssueFamily;
          if (FAM && typeof FAM.profileUrl === 'function') fileHref = FAM.profileUrl(key, id) || '';
        } catch (e) { fileHref = ''; }
        var jsHref = String(fileHref).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        var openKey = "event.stopPropagation();event.preventDefault();" +
          "if(window.pdxDoor1Issue&&window.pdxDoor1Issue('" + jsKey + "')){}" +
          (fileHref ? "else{window.location.href='" + jsHref + "';}" : "");
        chips.push('<span class="pdx-connect-chip is-topic" role="link" tabindex="0" ' +
          'title="' + _pdxMandateEsc('Open the formal record on ' + keyTxt +
            ' — who advanced it, who cut against it, who ran both ways') + '" ' +
          'aria-label="' + _pdxMandateEsc('The record on ' + keyTxt) + '" ' +
          'onclick="' + openKey + '" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){' + openKey + '}">' +
          '<span class="pdx-connect-chip-ico" aria-hidden="true">🏛</span>' +
          '<span class="pdx-connect-chip-txt">The record on: ' + _pdxMandateEsc(_pdxConnectTrim(keyTxt, 30)) + '</span></span>');
      }

      // 2) Issue Spotlight → a neutral, sourced deep-dive on this issue, opened as
      //    the shareable /issue/<slug> page.
      var sp = _pdxSpotlightForStance(id, key);
      if (sp && sp.slug && window.PDXSpotlight && typeof window.PDXSpotlight.open === 'function') {
        var jsSlug = String(sp.slug).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        var openSP = "event.stopPropagation();event.preventDefault();window.PDXSpotlight&&window.PDXSpotlight.open('" + jsSlug + "');";
        chips.push('<span class="pdx-connect-chip is-spotlight" role="link" tabindex="0" ' +
          'title="' + _pdxMandateEsc('Open the Issue Spotlight: ' + (sp.title || '')) + '" ' +
          'aria-label="' + _pdxMandateEsc('Issue Spotlight: ' + (sp.title || '')) + '" ' +
          'onclick="' + openSP + '" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){' + openSP + '}">' +
          '<span class="pdx-connect-chip-ico" aria-hidden="true">📌</span>' +
          '<span class="pdx-connect-chip-txt">Spotlight: ' + _pdxMandateEsc(_pdxConnectTrim(sp.title || 'Issue Spotlight', 34)) + '</span></span>');
      }

      // 3) People's Mandate → the citizen-backed reform(s) tied to this issue.
      //    Reuses the existing chip, which already returns '' when nothing maps.
      var mandate = (typeof window._pdxMandateChip === 'function') ? window._pdxMandateChip(key, { compact: true }) : '';
      if (mandate) chips.push(mandate);

      if (!chips.length) return '';
      return '<div class="pdx-stance-connect">' + chips.join('') + '</div>';
    } catch (e) { return ''; }
  };

  // ── PDXYourReps — the visitor's own representatives, for list ordering ─────
  // A read-only answer to "is this person one of the visitor's own reps?", used
  // by the /i/<topic> ledger bands (door1-workspace.js) and the /stances
  // Supported / Opposed / Mixed groups (stance-library.js) to float those reps
  // to the top of each list with a small "Your Rep" badge.
  //
  // It lives here because stance-helpers.js is already loaded, before both of
  // those modules, on /i/* and /stances — no new script tag on either shell.
  //
  // SOURCES, all the visitor's own saved records, read and never written:
  //   • politidex_home_base.slots   the saved Home Team ({ raceKey: pid })
  //   • politidex_my_team           the saved ballot map ({ raceKey: pid })
  //   • politidex_voter_location    the saved location, ONLY when the visitor
  //       chose it (the same rule voter-hub-location.js applies): its
  //       resolved memo (house / statesenate / statehouse pids, valid only
  //       while its sig matches the location) plus state / district matching
  //       against CMP_DATA for the seats the memo does not name.
  // Person ids are compared through the alias tables (a built-in copy of
  // ACCT_ALIAS, PDX_PROFILE_ALIAS and the retired-id map, plus those tables
  // themselves when the page loads them) so one person saved under one id
  // is recognised under another.
  (function () {
    var ALIASES = {
      "susan_collins": "collins", "kennedy_rfk": "rfkjr", "cullimore_s19": "kcullimore", "calbrecht": "carl_albrecht",
      "derek_brown": "derek_brown_ut", "mccay_s11": "dmccay", "harper_s16": "wharper", "teuscher_h44": "jteuscher",
      "eliason_h45": "seliason", "ivory_h39": "kivory", "lisonbee_h14": "klisonbee", "tclancy": "tyler_clancy",
      "dhawkins": "jon_hawkins", "mmckell": "mckell_s25", "csnider": "snider_h5", "trevor_lee": "tlee",
      "escamilla": "lescamilla", "romero": "aromero", "stephanie_gricius": "gricius_h50", "jake_fitisemanu": "fitisemanu_h30",
      "vickers": "evickers", "schultz": "mschultz", "weiler": "tweiler", "mccay": "mccay_s11",
      "cullimore": "kcullimore", "stevenson": "jstevenson", "millner": "amillner", "sandall_s": "ssandall",
      "blouin": "blouin_s13", "grover": "kgrover", "mckell": "mckell_s25", "val_peterson": "valpeterson_h56",
      "eliason": "eliason_h45", "teuscher": "teuscher_h44", "hollins": "hollins_h24", "ray_ward": "rward",
      "raymond_ward": "rward", "cal_roberts": "calvin_roberts", "clint_okerlund": "clinton_okerlund", "jen_dailey_provost": "jennifer_dailey_provost",
      "jen_plumb": "jennifer_plumb", "jim_dunnigan": "james_dunnigan", "norm_thurston": "nthurston", "francisco_aguilar": "cisco_aguilar",
      "gil_cisneros": "gilbert_cisneros", "herb_conaway": "herbert_conaway", "lou_correa": "j_correa", "nelida_pou": "nellie_pou",
      "suzanne_lee": "susie_lee", "snider": "snider_h5", "lisonbee": "lisonbee_h14", "ken_ivory": "ivory_h39",
      "brady_brammer": "brammer_s21", "katy_hall": "hall_h11", "rosie_rivera_slco": "rosie_rivera", "mike_smith_utco": "mike_smith_sheriff",
      "mhogan": "michelle_kaufusi", "dwatts": "monica_zoltanski_sandy", "rwood": "troy_walker_draper", "evan_vickers": "evickers",
      "mike_mckell": "mckell_s25", "mike_schultz": "mschultz", "steve_eliason": "eliason_h45", "karen_kwan": "kwan_s12",
      "daniel_mccay": "mccay_s11", "ariel_defay": "defay_h15", "celeste_maloy": "maloy", "wayne_harper": "harper_s16",
      "keith_grover": "kgrover", "kirk_cullimore": "kcullimore", "mike_kohler": "kohler_h59", "rosie_rivera": "rosie_rivera_slco",
      "sandra_hollins": "hollins_h24", "angela_romero": "aromero", "karianne_lisonbee": "lisonbee_h14", "jordan_teuscher": "teuscher_h44",
      "ann_millner": "amillner", "kivory": "ivory_h39", "wharper": "harper_s16", "seliason": "eliason_h45",
      "klisonbee": "lisonbee_h14", "dmccay": "mccay_s11", "jteuscher": "teuscher_h44", "bridger_bolinder": "bolinder_h68",
      "casey_snider": "snider_h5", "cory_maloy": "cory_maloy_h52", "curt_bramble": "cbramble", "don_ipson": "dipson",
      "jerry_stevenson": "jstevenson", "jill_koford": "koford_h10", "luz_escamilla": "lescamilla", "matthew_gwynn": "gwynn_h6",
      "nate_blouin": "blouin_s13", "phil_lyman": "lyman", "scott_chew": "chew_h68", "scott_sandall": "ssandall",
      "stephen_l_whyte": "whyte_h63", "stuart_adams": "sadams", "tiara_auxier": "auxier_h4", "todd_weiler": "tweiler",
      "troy_shelley": "shelley_h66", "chris_todd": "todd_tn", "dave_mccormick": "mccormick", "david_cannon": "cannon_id",
      "doug_smith": "smith_ny", "frank_burns": "burns_pa", "jason_barrett": "barrett_ms", "mark_johnson": "mark_johnson_mn",
      "mike_lee": "lee", "mike_smith": "mike_smith_sheriff", "chase_blasi": "chase_blasi_ks", "dinah_sykes": "dinah_sykes_ks",
    };
    var STATES = {
      AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado',
      CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia', FL: 'Florida', GA: 'Georgia',
      HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas',
      KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts',
      MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana',
      NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico',
      NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma',
      OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina',
      SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont',
      VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming'
    };
    var STATE_NAMES = Object.keys(STATES).map(function (k) { return STATES[k]; })
      .sort(function (a, b) { return b.length - a.length; });

    function readJson(key) {
      try {
        var st = window.PDXStore;
        if (st && typeof st.read === 'function') {
          var v = st.read(key, null);
          if (v != null) return typeof v === 'string' ? JSON.parse(v) : v;
        }
      } catch (e) {}
      try {
        var s = window.localStorage && window.localStorage.getItem(key);
        return s ? JSON.parse(s) : null;
      } catch (e2) { return null; }
    }
    function digits(v) { return String(v == null ? '' : v).replace(/[^0-9]/g, ''); }
    function num(v) { var d = digits(v); return d ? String(parseInt(d, 10)) : ''; }

    // Alias groups: every id that names the same person shares one root.
    var _aliasSig = '';
    var _aliasRoot = null;
    function aliasRoot() {
      var maps = [ALIASES, window.ACCT_ALIAS, window.PDX_PROFILE_ALIAS];
      var sig = maps.map(function (m) { return m && typeof m === 'object' ? Object.keys(m).length : 0; }).join(',');
      if (_aliasRoot && sig === _aliasSig) return _aliasRoot;
      var parent = {};
      function find(x) { while (parent[x] && parent[x] !== x) x = parent[x]; return x; }
      maps.forEach(function (m) {
        if (!m || typeof m !== 'object') return;
        Object.keys(m).forEach(function (a) {
          var b = m[a];
          if (typeof b !== 'string' || !a || !b) return;
          if (!parent[a]) parent[a] = a;
          if (!parent[b]) parent[b] = b;
          var ra = find(a), rb = find(b);
          if (ra !== rb) parent[ra] = rb;
        });
      });
      var root = {};
      Object.keys(parent).forEach(function (k) { root[k] = find(k); });
      _aliasRoot = root; _aliasSig = sig;
      return root;
    }
    function canon(pid) {
      pid = String(pid == null ? '' : pid);
      var r = aliasRoot();
      return r[pid] || pid;
    }

    function stateName(raw) {
      var s = String(raw || '').trim();
      if (!s) return '';
      if (STATES[s.toUpperCase()]) return STATES[s.toUpperCase()];
      var low = s.toLowerCase();
      for (var i = 0; i < STATE_NAMES.length; i++) {
        if (low === STATE_NAMES[i].toLowerCase()) return STATE_NAMES[i];
      }
      return '';
    }
    // The state a CMP_DATA record belongs to, from its state (and district) text.
    function recState(d) {
      var txt = ' ' + String(d.state || '') + ' ' + String(d.district || '') + ' ';
      var m = txt.match(/^\s*([A-Z]{2})\b/);
      if (m && STATES[m[1]]) return STATES[m[1]];
      for (var i = 0; i < STATE_NAMES.length; i++) {
        var re = new RegExp('(^|[^A-Za-z])' + STATE_NAMES[i] + '(?=$|[^A-Za-z])', 'i');
        if (re.test(txt)) return STATE_NAMES[i];
      }
      m = txt.match(/\b([A-Z]{2})-(?:\d|AL\b)/);
      if (m && STATES[m[1]]) return STATES[m[1]];
      return '';
    }
    // 'AL' for an at-large seat, a district token like '2' or '13A', or ''.
    function recDistrict(d) {
      var fields = [String(d.district || ''), String(d.state || '')];
      for (var i = 0; i < fields.length; i++) {
        if (/-AL\b|at[- ]large/i.test(fields[i])) return 'AL';
      }
      for (var j = 0; j < fields.length; j++) {
        var f = fields[j];
        if (!f) continue;
        var m = f.match(/\b(?:HD|SD|AD|LD)\s*0*(\d+\s*[A-Za-z]?)\b/i) ||
                f.match(/\bdistrict\s*0*(\d+\s*[A-Za-z]?)\b/i) ||
                f.match(/\b[A-Z]{2}-0*(\d+)\b/) ||
                f.match(/\b0*(\d+)(?:st|nd|rd|th)\b/i) ||
                f.match(/^\s*0*(\d+\s*[A-Za-z]?)\s*$/) ||
                f.match(/-0*(\d+)\b/);
        if (m) {
          var t = m[1].replace(/\s+/g, '').toUpperCase();
          var mm = t.match(/^(\d+)([A-Z]?)$/);
          return mm ? String(parseInt(mm[1], 10)) + mm[2] : t;
        }
      }
      return '';
    }
    function wantToken(v) {
      var t = String(v == null ? '' : v).trim().toUpperCase().replace(/[^0-9A-Z]/g, '');
      var m = t.match(/^0*(\d+)([A-Z]?)$/);
      return m ? String(parseInt(m[1], 10)) + m[2] : '';
    }

    function locChosen(p) {
      if (!p || typeof p !== 'object') return false;
      if (p.src === 'set') return true;
      if (p.src) return false;
      var city = String(p.city || '').trim(), county = String(p.county || '').trim();
      return !!(String(p.district || '').trim() || String(p.stateHouseDistrict || '').trim() ||
        String(p.stateSenateDistrict || '').trim() || p.mapSelected ||
        (city && city.toLowerCase() !== county.toLowerCase()));
    }

    function addPid(set, v) {
      if (v == null) return;
      if (typeof v === 'object') v = v.pid || v.id || '';
      v = String(v || '').trim();
      if (v) set[canon(v)] = 1;
    }
    function addSlots(set, obj) {
      if (!obj || typeof obj !== 'object') return;
      Object.keys(obj).forEach(function (k) { addPid(set, obj[k]); });
    }

    // The current answer, recomputed on every call from storage (cheap: a few
    // JSON parses), so a location saved in another tab is never stale here.
    function resolve() {
      var ids = {};
      var hb = readJson('politidex_home_base');
      if (hb && typeof hb === 'object') addSlots(ids, hb.slots);
      var team = readJson('politidex_my_team');
      if (team && typeof team === 'object' && !Array.isArray(team)) addSlots(ids, team);
      else if (Array.isArray(team)) team.forEach(function (p) { addPid(ids, p); });

      var loc = null;
      var saved = readJson('politidex_voter_location');
      if (saved && typeof saved === 'object' && String(saved.state || '').trim() && locChosen(saved)) loc = saved;

      var seat = { state: '', house: '', statesenate: '', statehouse: '' };
      if (loc) {
        seat.state = stateName(loc.state);
        seat.house = wantToken(loc.district);
        seat.statehouse = wantToken(loc.stateHouseDistrict);
        seat.statesenate = wantToken(loc.stateSenateDistrict);
        var r = loc.resolved;
        if (r && typeof r === 'object') {
          var sig = [String(seat.state || loc.state || ''), String(loc.city || ''), String(loc.county || ''),
                     String(loc.district || '')].join('|').toLowerCase();
          // voter-hub signs with the location's own state string.
          var sigRaw = [String(loc.state || ''), String(loc.city || ''), String(loc.county || ''),
                        String(loc.district || '')].join('|').toLowerCase();
          if (String(r.sig || '') === sigRaw || String(r.sig || '') === sig) {
            ['house', 'statesenate', 'statehouse'].forEach(function (k) {
              var e = r[k];
              if (!e || typeof e !== 'object') return;
              if (e.pid) addPid(ids, e.pid);
              var dt = wantToken(e.d);
              if (dt && !seat[k]) seat[k] = dt;
            });
          }
        }
      }
      var any = Object.keys(ids).length > 0 || !!seat.state;
      return { ids: ids, seat: seat, any: any };
    }

    function record(pid) {
      var C = window.CMP_DATA;
      if (C && C[pid]) return C[pid];
      var P = window.PROFILES;
      if (P && P[pid]) return P[pid];
      // Try alias siblings.
      var root = aliasRoot();
      var want = root[pid];
      if (want) {
        var keys = Object.keys(root);
        for (var i = 0; i < keys.length; i++) {
          if (root[keys[i]] !== want) continue;
          if (C && C[keys[i]]) return C[keys[i]];
          if (P && P[keys[i]]) return P[keys[i]];
        }
      }
      return null;
    }

    function seatKind(office) {
      // Some documents decorate the office with a leading emoji ("🦅 Governor",
      // "🏛 U.S. Senator"), so drop anything before the first letter first.
      var o = String(office || '').toLowerCase().replace(/^[^a-z]+/, '');
      if (!o) return '';
      if (/\bcandidate\b|\bformer\b|\bnominee\b|\bretired\b/.test(o)) return '';
      if (/u\.?s\.? senator|united states senator/.test(o) || (/senator/.test(o) && !/state/.test(o) && /u\.?s\.?\b/.test(o))) return 'ussenate';
      if (/^governor\b/.test(o.trim())) return 'governor';
      if (/state senator|state senate/.test(o)) return 'statesenate';
      if (/state representative|state assembly|state house|house delegate|assembly member|state delegate|general assembly/.test(o)) return 'statehouse';
      if (/u\.?s\.? representative|u\.?s\.? house|congressman|congresswoman/.test(o)) return 'house';
      return '';
    }

    function isRep(pid, R) {
      if (!pid) return false;
      R = R || resolve();
      if (!R.any) return false;
      if (R.ids[canon(pid)]) return true;
      var seat = R.seat;
      if (!seat.state) return false;
      var d = record(String(pid));
      if (!d) return false;
      var kind = seatKind(d.office);
      if (!kind) return false;
      if (recState(d) !== seat.state) return false;
      if (kind === 'ussenate' || kind === 'governor') return true;
      var want = seat[kind];
      if (!want) return false;
      var got = recDistrict(d);
      if (got === 'AL') return kind === 'house';
      return !!got && got === want;
    }

    function prioritize(list, idOf) {
      if (!Array.isArray(list) || list.length < 2) return list;
      var R = resolve();
      if (!R.any) return list;
      idOf = idOf || function (x) { return x && (x.pid || x.id); };
      var mine = [], rest = [];
      list.forEach(function (x) { (isRep(idOf(x), R) ? mine : rest).push(x); });
      if (!mine.length || !rest.length) return list;
      return mine.concat(rest);
    }

    var BADGE = '<span class="pdx-your-rep" data-pdx-your-rep="1" title="One of your own representatives">Your Rep</span>';
    function badge(pid) { return isRep(pid) ? BADGE : ''; }

    window.PDXYourReps = {
      isRep: function (pid) { return isRep(pid); },
      prioritize: prioritize,
      badge: badge,
      hasAny: function () { return resolve().any; },
      _resolve: resolve,
      BADGE: BADGE
    };
  })();

  // ── PDXCompactOffice — one clean subtitle for a compact list row ──────────
  // The roster spells the same seat several ways, and the subtitle joins
  // office · district · state, so a seat can repeat its state or district and
  // carry a long area description:
  //   "U.S. Representative · Colorado's 4th Congressional District (CO-04) · Colorado · CO-04 (Eastern Plains)"
  //   "U.S. Representative — Pennsylvania (PA-10) · PA-10 · Pennsylvania"
  // A compact row prints the seat once: role · ST-NN · State for the U.S. House,
  // role · State for U.S. senators and governors, and role · District N · State
  // for state legislators. Leadership titles (House Majority Leader, House
  // Freedom Caucus Chair) are the role and are kept. Local offices and anything
  // unrecognized are returned as written. Display only: filters keep reading
  // the raw string.
  (function () {
    var ABBR = {
      Alabama:'AL', Alaska:'AK', Arizona:'AZ', Arkansas:'AR', California:'CA', Colorado:'CO', Connecticut:'CT',
      Delaware:'DE', 'District of Columbia':'DC', Florida:'FL', Georgia:'GA', Hawaii:'HI', Idaho:'ID', Illinois:'IL',
      Indiana:'IN', Iowa:'IA', Kansas:'KS', Kentucky:'KY', Louisiana:'LA', Maine:'ME', Maryland:'MD',
      Massachusetts:'MA', Michigan:'MI', Minnesota:'MN', Mississippi:'MS', Missouri:'MO', Montana:'MT', Nebraska:'NE',
      Nevada:'NV', 'New Hampshire':'NH', 'New Jersey':'NJ', 'New Mexico':'NM', 'New York':'NY', 'North Carolina':'NC',
      'North Dakota':'ND', Ohio:'OH', Oklahoma:'OK', Oregon:'OR', Pennsylvania:'PA', 'Rhode Island':'RI',
      'South Carolina':'SC', 'South Dakota':'SD', Tennessee:'TN', Texas:'TX', Utah:'UT', Vermont:'VT', Virginia:'VA',
      Washington:'WA', 'West Virginia':'WV', Wisconsin:'WI', Wyoming:'WY'
    };
    var CODES = { UT:'Utah', US:'U.S.' };
    var NAMES = Object.keys(ABBR).sort(function (a, b) { return b.length - a.length; });
    var BY_ABBR = {};
    NAMES.forEach(function (n) { BY_ABBR[ABBR[n]] = n; });

    function clean(s) {
      return String(s == null ? '' : s).replace(/^[^A-Za-z0-9]+/, '').replace(/\s+/g, ' ').trim();
    }
    function wholeState(p) {
      var t = String(p || '').trim();
      for (var i = 0; i < NAMES.length; i++) if (t.toLowerCase() === NAMES[i].toLowerCase()) return NAMES[i];
      return '';
    }
    function stateWordIn(text) {
      var t = ' ' + String(text).replace(/[’']/g, "'").replace(/[^A-Za-z' ]+/g, ' ') + ' ';
      for (var i = 0; i < NAMES.length; i++) {
        if (new RegExp(' ' + NAMES[i] + "(?='s | |$)", 'i').test(t)) return NAMES[i];
      }
      return '';
    }
    function pad(n) { n = String(parseInt(n, 10)); return n.length < 2 ? '0' + n : n; }
    function splitParts(s) {
      return s.split(/\s*·\s*|\s+[—–]\s+|\s+-\s+/).map(function (p) { return p.trim(); }).filter(Boolean);
    }

    // Candidate and nominee spellings that repeat the seat or the state:
    //   "U.S. Senate — 2026 Republican Nominee (Georgia) · Georgia — U.S. Senate · Georgia"
    //   "Utah State Senate — 2026 Candidate (Senate District 4) · Senate District 4 · Utah"
    //   "Candidate, Utah House District 12 (2026) · 12 · Utah"
    // Each becomes the race once, plus the district when there is one, plus the state once.
    function candidateCompact(orig) {
      var s = clean(orig);
      if (!/\b(candidates?|nominee)\b/i.test(s)) return null;
      // Only when being a candidate or nominee is what the row says the person is.
      // "Davis County Commissioner (candidate, Utah House District 16)" is a commissioner.
      var headPart = s.split(/\s*·\s*|\s*;\s*|\s+\(/)[0];
      if (!/\b(candidates?|nominee)\b/i.test(headPart)) return null;
      var former = /^former\b/i.test(s);
      if (/;/.test(s)) return null;
      var year = (s.match(/\b(20\d\d)\b/) || [])[1] || '';
      var withdrawn = /\bwithdrawn\b/i.test(s);
      var state = '';
      var parts = s.split(/\s*·\s*/);
      for (var i = parts.length - 1; i >= 0 && !state; i--) state = wholeState(parts[i]);
      if (!state) {
        for (var n = 0; n < NAMES.length && !state; n++) {
          if (new RegExp('\\b' + NAMES[n] + '\\b').test(s.replace(/County/g, ''))) state = NAMES[n];
        }
      }
      var yr = (former ? 'Former ' : '') + (year ? year + ' ' : '');
      var wd = withdrawn ? ' (withdrawn)' : '';
      if (/\bU\.?S\.?\s+Senate\b/i.test(s) && !/\bstate\b/i.test(s)) {
        var kind = /\bnominee\b/i.test(s) ? 'Nominee' : 'Candidate';
        return yr + 'U.S. Senate ' + kind + wd + (state ? ' · ' + state : '');
      }
      if ((/\bU\.?S\.?\s+House\b/i.test(s) || /\bcongressional\s+candidate\b/i.test(s)) && !/\bstate\b/i.test(s)) {
        var kindH = /\bnominee\b/i.test(s) ? 'Nominee' : 'Candidate';
        var code = s.match(/\b([A-Z]{2})-(\d{1,2}|AL)\b/);
        var num = '';
        if (code) num = /^al$/i.test(code[2]) ? 'AL' : pad(code[2]);
        else {
          var m = s.match(/\b(\d{1,2})(?:st|nd|rd|th)\s+(?:congressional\s+)?district\b/i) || s.match(/\bdistrict\s+(\d{1,2})\b/i);
          if (m) num = pad(m[1]);
          else if (/\bat[-\s]?large\b/i.test(s)) num = 'AL';
        }
        if (!state && code && BY_ABBR[code[1]]) state = BY_ABBR[code[1]];
        var out = [yr + 'U.S. House ' + kindH + wd];
        if (state && num) out.push(ABBR[state] + '-' + num);
        if (state) out.push(state);
        return out.join(' · ');
      }
      var leg = s.match(/\b(?:(Utah|UT|[A-Z][a-z]+)\s+)?(?:State\s+)?(House(?:\s+of\s+Representatives)?|Senate)\b/i);
      var isStateLegCand = /\b(utah|state)\b/i.test(s) && /\b(house|senate)\b/i.test(s) && !/\bU\.?S\.?\b/.test(s);
      if (isStateLegCand && leg) {
        var chamber = /senate/i.test(leg[2]) ? 'State Senate' : 'State House';
        var stName = state || 'Utah';
        var dm = s.match(/\b(?:house\s+|senate\s+)?district\s+(\d{1,3}[A-Za-z]?)\b/i) || s.match(/\bdist\.\s*(\d{1,3})\b/i);
        var dn = dm ? dm[1] : '';
        if (!dn) {
          var named = s.match(/\bdistrict\s+([A-Za-z][A-Za-z0-9\- ]*?)\s*(?:\(|\)|·|$)/i);
          if (named && !/^(district)$/i.test(named[1].trim())) dn = named[1].trim();
        }
        if (!dn) {
          var letter = parts.slice(1).map(function (p) { return p.trim(); }).find(function (p) { return /^[A-Z]$/.test(p); });
          if (letter) dn = letter;
        }
        if (!dn) {
          var tailNum = parts.slice(1).map(function (p) { return p.trim(); }).find(function (p) { return /^\d{1,3}[A-Za-z]?$/.test(p); });
          if (tailNum) dn = tailNum;
        }
        var kindS = /\bnominee\b/i.test(s) ? 'Nominee' : 'Candidate';
        var o = [yr + stName + ' ' + chamber + ' ' + kindS + wd];
        if (dn) o.push('District ' + dn);
        o.push(stName);
        return o.join(' · ');
      }
      // Local candidate / nominee rows the branches above leave alone: drop a
      // trailing state the row already names, and a repeated office phrase.
      var lp = orig.split(/\s*·\s*/).map(function (p) { return p.trim(); }).filter(Boolean);
      if (lp.length > 1) {
        var last = wholeState(lp[lp.length - 1]);
        var earlier = lp.slice(0, -1).join(' · ');
        if (last && new RegExp(',\\s*' + last + '\\b').test(earlier)) lp = lp.slice(0, -1);
        var office = clean(lp[0]).replace(/^candidate\s*[—–-]\s*/i, '').trim().toLowerCase();
        if (office && lp.length > 1 && lp[1].toLowerCase().indexOf(office) === 0 && /^[^A-Za-z]*candidate\b/i.test(lp[0])) {
          lp = ['Candidate for ' + clean(lp[0]).replace(/^candidate\s*[—–-]\s*/i, '')].concat(lp.slice(1));
        }
        var joined = lp.join(' · ');
        if (joined !== orig.trim()) return joined;
      }
      return null;
    }

    function compact(raw) {
      var orig = String(raw == null ? '' : raw);
      var s = clean(orig);
      if (!s) return orig;
      var cand = candidateCompact(orig);
      if (cand) return cand;
      var lead = orig.slice(0, orig.indexOf(s.charAt(0)) >= 0 ? orig.indexOf(s.charAt(0)) : 0);
      // Parentheticals: a district code or district name is kept as its own part,
      // a party note stays, an area description is dropped.
      var party = '';
      s = s.replace(/\s*\(([^()]*)\)/g, function (_, inner) {
        inner = inner.trim();
        if (/^(independent|republican|democrat|democratic|libertarian|gop)$/i.test(inner)) { party = inner; return ''; }
        if (/^[A-Za-z]{2}-(\d{1,2}|AL)$/i.test(inner) || /^district\b/i.test(inner) ||
            /^\d{1,2}(st|nd|rd|th)\s+(congressional\s+)?district$/i.test(inner) || /^at[-\s]?large$/i.test(inner)) {
          return ' · ' + inner.replace(/^district\s+/i, function (m) { return m; }) + ' · ';
        }
        return ' ';
      }).replace(/\s+/g, ' ').replace(/( · )+/g, ' · ').replace(/^ · | · $/g, '').trim();
      var parts = splitParts(s);
      if (!parts.length) return orig;
      var role = parts[0];
      var tail = parts.slice(1);

      var stateLeg = /\b(state|assembly)\b/i.test(role) && /\b(representative|senator|delegate|assembly\s*member|assemblymember)\b/i.test(role) ||
        /^(former\s+)?UT\s+State\s+(Representative|Senator)$/i.test(role) ||
        /\bstate\s+(house|senate)\b.*\bcandidate\b/i.test(role) || /\bassembly\s+candidate\b/i.test(role);
      var usHouseCand = /\bU\.?S\.?\s+House\s+Candidate\b/i.test(role);
      var usHouse = !stateLeg && !usHouseCand && !/\bcandidate\b/i.test(role) && (
        /\bU\.?S\.?\s+Representative\b/i.test(role) || /\bCongress(man|woman|member)\b/i.test(role) ||
        /^(former\s+)?(house|speaker of the (u\.?s\.?\s+)?house)\b/i.test(role) || /\bU\.?S\.?\s+House\b/i.test(role));
      var usSen = /\bU\.?S\.?\s+Senator\b/i.test(role) || /\bU\.?S\.?\s+Senate\s+Candidate\b/i.test(role);
      var gov = /^(former\s+)?governor$/i.test(role);

      // State: a part that is exactly a state name wins; otherwise read the text.
      var state = '';
      for (var i = tail.length - 1; i >= 0 && !state; i--) {
        // Only the final part can be the bare state; an earlier part that happens
        // to be a state name ("Vermont State Senator · Washington · Vermont") is a district.
        if (stateLeg && i !== tail.length - 1) continue;
        var w = wholeState(tail[i].split(/\s*·\s*/)[0]);
        if (w) state = w;
        else {
          var head = tail[i].split(/\s+/)[0];
          if (wholeState(tail[i].replace(/\s+(·.*)?$/, ''))) state = wholeState(tail[i]);
        }
      }
      if (!state) {
        for (var j = 0; j < tail.length && !state; j++) {
          var m0 = tail[j].match(/^([A-Za-z .]+?)\s*·/);
          if (wholeState(tail[j])) state = wholeState(tail[j]);
        }
      }
      var all = s;
      var codeM = all.match(/\b([A-Z]{2})-(\d{1,2}|AL)\b/);
      if (!state && codeM && BY_ABBR[codeM[1]]) state = BY_ABBR[codeM[1]];
      if (!state && (usHouse || usSen || gov)) state = stateWordIn(tail.join(' · '));
      if (!state && stateLeg) {
        var rm = role.match(/^(?:Former\s+)?([A-Za-z ]+?)\s+State\b/) || role.match(/^(?:Former\s+)?([A-Za-z ]+?)\s+Assembly/);
        if (rm && wholeState(rm[1])) state = wholeState(rm[1]);
        if (!state && /^(Former\s+)?UT\s+State/i.test(role)) state = 'Utah';
      }

      if (usHouse || usHouseCand) {
        var num = '';
        if (codeM) num = /^al$/i.test(codeM[2]) ? 'AL' : pad(codeM[2]);
        if (!num) {
          var m = all.match(/\b(\d{1,2})(?:st|nd|rd|th)\s+(?:congressional\s+)?district\b/i) ||
                  all.match(/\bdistrict\s+(\d{1,2})\b/i);
          if (m) num = pad(m[1]);
          else if (/\bat[-\s]?large\b/i.test(all)) num = 'AL';
          else {
            for (var k = 0; k < tail.length && !num; k++) if (/^\d{1,2}$/.test(tail[k])) num = pad(tail[k]);
          }
        }
        var ab = state ? ABBR[state] : '';
        var out = [role];
        if (ab && num) out.push(ab + '-' + num);
        else if (num) out.push(num === 'AL' ? 'At-Large' : 'District ' + parseInt(num, 10));
        if (state) out.push(state);
        return out.join(' · ');
      }
      if (usSen || gov) {
        var o1 = role + (party ? ' (' + party + ')' : '');
        return (state ? o1 + ' · ' + state : o1);
      }
      if (stateLeg) {
        var o2 = [role], seen = [];
        tail.forEach(function (p) {
          if (wholeState(p) && (p === tail[tail.length - 1] || wholeState(p) === state)) return;
        var q = p.replace(/^UT\s+(?=District\b)/i, '');
          // "District 12, Position B" → keep; bare "12" repeats "(District 12)".
          if (/^\d{1,3}[A-Za-z]?$/.test(q)) {
            if (seen.some(function (e) { return /district/i.test(e); })) return;
            q = 'District ' + q;
          }
          var key = q.toLowerCase();
          if (seen.indexOf(key) >= 0) return;
          if (seen.some(function (e) { return e.replace(/^district\s+/, '') === key || key.replace(/^district\s+/, '') === e; })) return;
          seen.push(q.replace(/^district\s+/i, 'District '));
          seen[seen.length - 1] = key;
          o2.push(q);
        });
        if (state) o2.push(state);
        return o2.join(' · ');
      }
      return orig;
    }
    (typeof window !== 'undefined' ? window : globalThis).PDXCompactOffice = compact;
  })();

})();
