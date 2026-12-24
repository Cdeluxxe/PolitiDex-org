/* ═══════════════════════════════════════════════════════════════════════════
   align-page.js — /align, THE ALIGNMENT HUB.  ·  window.PDXAlignPage
   ───────────────────────────────────────────────────────────────────────────
   ONE TOOL, ONE STORE, ONE MATH.

     · Positions are read from and written to My Stances (PDXStances, key
       pdx_my_stances_v1): the same store the profile, /me and /my-stances
       write. A write here projects into the alignment engine at once, because
       alignment-tool.js is on this document — so every number below moves on
       the same tap.
     · Every match number is _calcAlignmentScore(pid) from alignment-tool.js,
       in whichever lane (stated positions / formal record) the reader picks.
       This file computes NO score. It sorts the engine's numbers and filters
       them by the engine's own coverage read (_alignMatchCoverage).
     · No party label, colour or split anywhere on the page.

   SECTIONS, IN ORDER
     1. Your stances at a glance — support / mixed / oppose of N, plus
        Strongest areas and Areas to explore as family-coloured chips, always
        in the fixed CORE_NATIONAL_ISSUES order (never re-sorted by count).
     2. Stances to set next — a NEUTRAL rule: among topics you have not set,
        the ones the most officials have a documented position on (the
        engine's own coverage table), one per family. Never by side.
     3. Closest matches — the highest engine scores among officials with
        enough coverage on your issues.
     4. Least aligned with you — the lowest engine scores under the same
        coverage floor, with the engine's own coverage note on each row.
     5. Signals — your own representatives you match (70%+ is the engine's
        own "strong" line), how many officials have enough coverage to match,
        and how many of your positions carry a high priority.
     6. Stance selector — search, sort and filter every topic by family and
        set Support / Oppose / Mixed and priority, writing My Stances.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXAlignPage) return;

  var STRONG = 70;        // the engine's own "strong match" line (_alignScoreColor / the board's tiers)
  var LIST_N = 3;         // rows in Closest / Least aligned
  var RECO_N = 4;         // topics in "Stances to set next"

  function fn(f) { return typeof f === 'function'; }
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function jsq(s) { return String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'"); }


  // A trailing party-state tag on an office title, e.g. "(D-NY)" or "(I)".
  // Display only: the roster is not rewritten. Narrow on purpose — a lone
  // two-letter state in parens, or "(Appointed 2025)", is left alone.
  function cleanOffice(s) {
    return String(s == null ? '' : s).replace(/\s*\([A-Z](?:-[A-Z]{2})?\)\s*$/, '');
  }
  // ── Pure helpers (exported for the test suite) ───────────────────────────

  // A family's chip order is the fixed order of CORE_NATIONAL_ISSUES. Counts
  // label the chips; they never re-order them.
  function familyAreas(families, stanceKeys) {
    var set = {};
    (stanceKeys || []).forEach(function (k) { set[k] = 1; });
    var strongest = [], explore = [];
    (families || []).forEach(function (f) {
      var n = 0;
      (f.keys || []).forEach(function (k) { if (set[k]) n++; });
      if (n > 0) strongest.push({ key: f.key, label: f.label, n: n });
      else explore.push({ key: f.key, label: f.label, n: 0 });
    });
    return { strongest: strongest, explore: explore };
  }

  // Support / mixed / oppose tallies over My Stances records.
  function tally(records) {
    var t = { support: 0, mixed: 0, oppose: 0, high: 0, n: 0 };
    (records || []).forEach(function (r) {
      if (!r || !r.position) return;
      t.n++;
      if (r.position === 'oppose') t.oppose++;
      else if (r.position === 'mixed') t.mixed++;
      else t.support++;
      if (r.priority === 'high') t.high++;
    });
    return t;
  }

  // NEUTRAL recommendation rule. Among topics the reader has not set, take
  // the one in each family that the most officials have a documented position
  // on (coverage = officials on record), so a new stance sharpens the most
  // matches. Families are visited in fixed order; the top-covered pick of each
  // family competes on coverage, ties broken by key so the list is stable.
  // Nothing here reads a side, a lean or a party.
  function recommend(families, setKeys, coverage, n) {
    var set = {};
    (setKeys || []).forEach(function (k) { set[k] = 1; });
    coverage = coverage || {};
    var picks = [];
    (families || []).forEach(function (f, fi) {
      var best = null;
      (f.keys || []).forEach(function (k) {
        if (set[k]) return;
        var c = coverage[k] || 0;
        if (c <= 0) return;
        if (!best || c > best.c || (c === best.c && k < best.k)) best = { k: k, c: c, family: f.key, fi: fi };
      });
      if (best) picks.push(best);
    });
    picks.sort(function (a, b) { return (b.c - a.c) || (a.fi - b.fi); });
    return picks.slice(0, n || RECO_N);
  }

  // Enough coverage to put a person on a list: the active lane answers at
  // least half of the reader's issues (the engine's own "sparse" line), at
  // least two of them when the reader holds two or more, and the record is
  // not still loading.
  function enoughCoverage(cov) {
    if (!cov || !cov.total) return false;
    if (cov.pending) return false;
    if (cov.covered * 2 < cov.total) return false;
    return cov.covered >= Math.min(2, cov.total);
  }

  // entries: [{ pid, s, cov }] → closest (highest first) and least aligned
  // (lowest first). A person never appears on both lists; with a small field
  // the opposites list is whatever is left after the closest.
  function rankLists(entries, n) {
    n = n || LIST_N;
    var ok = (entries || []).filter(function (e) { return e && e.s != null && isFinite(e.s) && enoughCoverage(e.cov); });
    var hi = ok.slice().sort(function (a, b) { return (b.s - a.s) || (a.pid < b.pid ? -1 : 1); });
    var closest = hi.slice(0, n);
    var taken = {};
    closest.forEach(function (e) { taken[e.pid] = 1; });
    var lo = ok.filter(function (e) { return !taken[e.pid]; })
      .sort(function (a, b) { return (a.s - b.s) || (a.pid < b.pid ? -1 : 1); });
    return { closest: closest, opposites: lo.slice(0, n), eligible: ok.length };
  }

  // Stance selector filter + sort, over plain rows.
  // rows: [{ key, label, chip, family, fi, ki, cov, pos }]
  function selectRows(rows, opts) {
    opts = opts || {};
    var q = String(opts.q || '').trim().toLowerCase();
    var out = (rows || []).filter(function (r) {
      if (opts.family && r.family !== opts.family) return false;
      if (opts.show === 'set' && !r.pos) return false;
      if (opts.show === 'unset' && r.pos) return false;
      if (q) {
        var hay = (r.label + ' ' + (r.chip || '') + ' ' + (r.words || '')).toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
    var sort = opts.sort || 'family';
    out.sort(function (a, b) {
      if (sort === 'az') return a.plain < b.plain ? -1 : a.plain > b.plain ? 1 : 0;
      if (sort === 'coverage') return (b.cov - a.cov) || (a.fi - b.fi) || (a.ki - b.ki);
      if (sort === 'mine') return ((b.pos ? 1 : 0) - (a.pos ? 1 : 0)) || (a.fi - b.fi) || (a.ki - b.ki);
      return (a.fi - b.fi) || (a.ki - b.ki);
    });
    return out;
  }

  // ── Live reads ───────────────────────────────────────────────────────────
  function S() { return window.PDXStances || null; }
  function IM() { return window.ISSUE_MAP || window._alignIssueMap || {}; }
  function stances() { try { var s = S(); return (s && fn(s.all)) ? (s.all() || []) : []; } catch (e) { return []; } }
  function stanceOf(k) { try { var s = S(); return (s && fn(s.get)) ? s.get(k) : null; } catch (e) { return null; } }
  function coverageTable() {
    try { var c = fn(window._alignCoverage) ? window._alignCoverage() : null; return (c && c.byIssue) || {}; } catch (e) { return {}; }
  }
  function colorOf(familyKey) {
    try { if (window.PDXIssueColors && fn(window.PDXIssueColors.getIssueColor)) return window.PDXIssueColors.getIssueColor(familyKey); } catch (e) {}
    return { color: '#64748B', ink: '#cbd5e1', soft: 'rgba(100,116,139,0.14)' };
  }
  function shortLabel(familyKey, fallback) {
    var t = colorOf(familyKey);
    return (t && t.label) || String(fallback || '').replace(/^[^A-Za-z]+/, '');
  }
  // Families in the fixed order, each with its published keys. A key the
  // register knows but no family lists goes to "Other" at the end, so the
  // selector can still reach every ISSUE_MAP key.
  function families() {
    var im = IM(), list = [], seen = {};
    var core = Array.isArray(window.CORE_NATIONAL_ISSUES) ? window.CORE_NATIONAL_ISSUES : [];
    core.forEach(function (c) {
      var keys = (c.keys || []).filter(function (k) { if (!im[k] || seen[k]) return false; seen[k] = 1; return true; });
      if (keys.length) list.push({ key: c.key, label: shortLabel(c.key, c.label), full: c.label, keys: keys });
    });
    var other = Object.keys(im).filter(function (k) { return !seen[k]; }).sort();
    if (other.length) list.push({ key: '', label: 'Other topics', full: 'Other topics', keys: other });
    return list;
  }
  function familyOfKey(fams) {
    var m = {};
    fams.forEach(function (f, fi) { f.keys.forEach(function (k, ki) { m[k] = { f: f, fi: fi, ki: ki }; }); });
    return m;
  }
  function chipStyle(familyKey) {
    var t = colorOf(familyKey);
    return 'style="--ap-c:' + t.color + ';--ap-ink:' + (t.ink || t.color) + ';--ap-soft:' + (t.soft || 'rgba(255,255,255,0.06)') + ';"';
  }
  function cmp(pid) { try { return (window.CMP_DATA && window.CMP_DATA[pid]) || null; } catch (e) { return null; } }
  function score(pid) { try { return fn(window._calcAlignmentScore) ? window._calcAlignmentScore(pid) : null; } catch (e) { return null; } }
  function cov(pid) { try { return fn(window._alignMatchCoverage) ? window._alignMatchCoverage(pid) : null; } catch (e) { return null; } }
  function scoreColor(s) { return fn(window._alignScoreColor) ? window._alignScoreColor(s) : (s >= 70 ? '#4ade80' : s >= 50 ? '#f5c842' : '#f87171'); }
  function engineCount() { try { return fn(window._alignIssueCount) ? window._alignIssueCount() : 0; } catch (e) { return 0; } }

  // Who to rank: the reader's own ballot when their location resolves one,
  // else everyone on file. Same scope reader the Best-Matches board uses.
  var _scope = '';
  function scopePids() {
    var B = window.PDXAlignBoard;
    var sc = _scope;
    if (!sc) sc = (B && fn(B.scopePids) && B.scopePids('ballot').length) ? 'ballot' : 'all';
    _scope = sc;
    if (B && fn(B.scopePids)) return B.scopePids(sc);
    try { return Object.keys(window.CMP_DATA || {}); } catch (e) { return []; }
  }

  // ── Section 1: glance ────────────────────────────────────────────────────
  function paintGlance() {
    var host = el('ap-glance'); if (!host) return;
    var recs = stances(), t = tally(recs), fams = families();
    if (!t.n) {
      host.innerHTML =
        '<div class="ap-empty">' +
          '<div class="ap-empty-ico" aria-hidden="true">🧭</div>' +
          '<h2 class="ap-empty-t">Start with one issue you care about</h2>' +
          '<p class="ap-empty-s">Take a side on a topic and this page shows who lines up with you, who doesn’t, and how much of the record backs it. No party labels, ever.</p>' +
          '<div class="ap-empty-acts">' +
            '<a class="ap-btn ap-btn-primary" href="#ap-selector" onclick="PDXAlignPage.focusSelector(event)">Set my first stance</a>' +
            '<span class="ap-empty-note">Your stances are the same ones on your profile. Sign in to keep them on every device.</span>' +
          '</div>' +
        '</div>';
      return;
    }
    var parts = [];
    if (t.support) parts.push('support <b>' + t.support + '</b>');
    if (t.mixed) parts.push('are mixed on <b>' + t.mixed + '</b>');
    if (t.oppose) parts.push('oppose <b>' + t.oppose + '</b>');
    var sentence = 'You ' + (parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0]) +
      ' of your <b>' + t.n + '</b> position' + (t.n === 1 ? '' : 's') + '.';
    var sw = Math.round(t.support / t.n * 100), mw = Math.round(t.mixed / t.n * 100), ow = Math.max(0, 100 - sw - mw);
    var meter = '<div class="ap-meter" aria-hidden="true">' +
      (sw ? '<span class="ap-meter-s" style="width:' + sw + '%"></span>' : '') +
      (mw ? '<span class="ap-meter-m" style="width:' + mw + '%"></span>' : '') +
      (ow ? '<span class="ap-meter-o" style="width:' + ow + '%"></span>' : '') + '</div>';
    var areas = familyAreas(fams, recs.map(function (r) { return r.issueKey; }));
    function chip(a, todo) {
      return '<button type="button" class="ap-fchip' + (todo ? ' is-todo' : '') + '" data-family="' + esc(a.key) + '" ' + chipStyle(a.key) +
        ' onclick="PDXAlignPage.openFamily(\'' + jsq(a.key) + '\')">' + esc(a.label) + (todo ? '' : ' <b>' + a.n + '</b>') + '</button>';
    }
    host.innerHTML =
      '<div class="ap-glance-head"><h2 class="ap-h2">Your stances at a glance</h2>' +
        '<span class="ap-pill">' + t.n + ' position' + (t.n === 1 ? '' : 's') + '</span></div>' +
      '<p class="ap-sentence">' + sentence + '</p>' + meter +
      '<div class="ap-areas">' +
        '<div class="ap-area"><div class="ap-area-h">💪 Strongest areas</div><div class="ap-fchips" id="ap-strongest">' +
          (areas.strongest.map(function (a) { return chip(a, false); }).join('') || '<span class="ap-muted">None yet</span>') + '</div></div>' +
        '<div class="ap-area"><div class="ap-area-h">🧩 Areas to explore</div><div class="ap-fchips" id="ap-explore">' +
          (areas.explore.map(function (a) { return chip(a, true); }).join('') || '<span class="ap-muted">Every topic family covered.</span>') + '</div></div>' +
      '</div>';
  }

  // ── Section 2: recommendations ───────────────────────────────────────────
  function paintReco() {
    var host = el('ap-reco'); if (!host) return;
    var fams = families(), set = stances().map(function (r) { return r.issueKey; });
    var picks = recommend(fams, set, coverageTable(), RECO_N);
    if (!picks.length) { host.innerHTML = '<p class="ap-muted">You’ve covered the topics with the most officials on record. Use the selector below to go deeper.</p>'; return; }
    var im = IM();
    host.innerHTML = '<div class="ap-reco-list">' + picks.map(function (p) {
      var d = im[p.k] || {};
      return '<div class="ap-reco" ' + chipStyle(p.family) + ' data-reco="' + esc(p.k) + '">' +
        '<div class="ap-reco-main"><div class="ap-reco-t">' + esc(d.label || p.k) + '</div>' +
          (d.chip ? '<div class="ap-reco-s">' + esc(d.chip) + '</div>' : '') +
          '<div class="ap-reco-why">' + p.c + ' official' + (p.c === 1 ? '' : 's') + ' with a documented position</div></div>' +
        posButtons(p.k, null) +
      '</div>';
    }).join('') + '</div>' +
    '<p class="ap-note">Picked by how many officials have a documented position on the topic, so each new stance sharpens the most matches. Never picked by side.</p>';
  }

  function posButtons(k, cur) {
    var b = function (pos, lab) {
      var on = cur === pos;
      return '<button type="button" class="ap-pos ap-pos-' + pos + (on ? ' is-on' : '') + '" aria-pressed="' + (on ? 'true' : 'false') + '"' +
        ' onclick="PDXAlignPage.setPos(\'' + jsq(k) + '\',\'' + pos + '\')">' + lab + '</button>';
    };
    return '<div class="ap-pos-row" data-compass-target="align-stance-buttons" role="group" aria-label="Your position">' + b('support', 'Support') + b('oppose', 'Oppose') + b('mixed', 'Mixed') + '</div>';
  }

  // ── Sections 3–5: matches, least aligned, signals ────────────────────────
  function personRow(e, kind) {
    var d = cmp(e.pid) || {}, c = scoreColor(e.s);
    var photo = fn(window._getPhotoUrl) ? window._getPhotoUrl(e.pid) : '';
    var av = photo ? '<img class="ap-av" loading="lazy" src="' + esc(photo) + '" alt="" onerror="this.style.display=\'none\'">' : '<span class="ap-av ap-av-ico" aria-hidden="true">' + esc(d.icon || '🏛') + '</span>';
    var covLine = e.cov ? 'Matched on ' + e.cov.covered + ' of your ' + e.cov.total + ' issue' + (e.cov.total === 1 ? '' : 's') : '';
    var note = '';
    if (kind === 'opp' && fn(window._alignCoverageNoteHtml)) {
      try { note = window._alignCoverageNoteHtml(e.pid) || ''; } catch (x) { note = ''; }
      if (note) note = '<details class="ap-cov"><summary>How this was matched</summary>' + note + '</details>';
    }
    return '<div class="ap-person" data-pid="' + esc(e.pid) + '">' +
      '<button type="button" class="ap-person-main" onclick="PDXAlignPage.breakdown(\'' + jsq(e.pid) + '\')">' + av +
        '<span class="ap-person-txt"><span class="ap-person-n">' + esc(d.name || e.pid) + '</span>' +
        '<span class="ap-person-o">' + esc(cleanOffice(d.office)) + '</span>' +
        '<span class="ap-person-c">' + covLine + '</span></span>' +
        '<span class="ap-person-pct" style="color:' + c + '">' + e.s + '<i>%</i></span>' +
      '</button>' + note + '</div>';
  }

  function paintMatches() {
    var hostC = el('ap-closest'), hostO = el('ap-opposites'), hostS = el('ap-signals'), hostM = el('align-mode-main');
    if (hostM && fn(window._alignModeToggleHtml)) hostM.innerHTML = window._alignModeToggleHtml({});
    var n = engineCount();
    if (!n) {
      var msg = '<p class="ap-muted">Set a stance and this fills in.</p>';
      if (hostC) hostC.innerHTML = msg;
      if (hostO) hostO.innerHTML = msg;
      if (hostS) hostS.innerHTML = '';
      return;
    }
    var pids = scopePids();
    var entries = [];
    pids.forEach(function (pid) { var s = score(pid); if (s != null) entries.push({ pid: pid, s: s, cov: cov(pid) }); });
    var L = rankLists(entries, LIST_N);
    var scopeName = _scope === 'ballot' ? 'on your ballot' : 'on file';
    var empty = '<p class="ap-muted">No one ' + scopeName + ' has a documented position on enough of your issues yet. Add a few more stances, or switch how we match below.</p>';
    if (hostC) hostC.innerHTML = L.closest.length ? L.closest.map(function (e) { return personRow(e, 'close'); }).join('') : empty;
    if (hostO) hostO.innerHTML = L.opposites.length ? L.opposites.map(function (e) { return personRow(e, 'opp'); }).join('') :
      (L.closest.length ? '<p class="ap-muted">Not enough people with good coverage to show a second list yet.</p>' : empty);
    var scopeBtns = el('ap-scope');
    if (scopeBtns) scopeBtns.innerHTML = ['ballot', 'all'].map(function (k) {
      var on = _scope === k;
      return '<button type="button" class="ap-seg' + (on ? ' is-on' : '') + '" data-compass-action="align_scope:' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '" onclick="PDXAlignPage.setScope(\'' + k + '\')">' + (k === 'ballot' ? '🗳️ My ballot' : '🏛️ Everyone') + '</button>';
    }).join('');
    if (hostS) hostS.innerHTML = signalsHtml(L, entries.length, pids.length);
  }

  function signalsHtml(L, scored, field) {
    var out = [];
    // Your own representatives.
    try {
      var R = fn(window.pdxRepsForMe) ? window.pdxRepsForMe() : null;
      if (R && R.located && Array.isArray(R.levels)) {
        var seen = {}, reps = [];
        R.levels.forEach(function (lv) { if (lv && lv.pid && !seen[lv.pid]) { seen[lv.pid] = 1; reps.push(lv.pid); } });
        var rated = 0, strong = 0;
        reps.forEach(function (pid) { var s = score(pid); if (s != null) { rated++; if (s >= STRONG) strong++; } });
        if (reps.length) out.push('<div class="ap-sig"><b>' + strong + ' of ' + rated + '</b><span>of your own representatives with a match are a strong match (' + STRONG + '%+)' + (rated < reps.length ? ' · ' + (reps.length - rated) + ' have no match on your issues yet' : '') + '</span></div>');
      } else {
        out.push('<div class="ap-sig"><b>📍</b><span><a href="/find">Set your location</a> to see how your own representatives match you.</span></div>');
      }
    } catch (e) {}
    out.push('<div class="ap-sig"><b>' + L.eligible + '</b><span>of ' + field + ' officials ' + (_scope === 'ballot' ? 'on your ballot ' : '') + 'have a position on at least half your issues, enough to list above</span></div>');
    var t = tally(stances());
    if (t.n) out.push('<div class="ap-sig"><b>' + t.high + '</b><span>of your ' + t.n + ' positions are marked high priority, so they count more in every match</span></div>');
    return out.join('');
  }

  // ── Section 6: stance selector ───────────────────────────────────────────
  var _sel = { q: '', family: '', show: 'all', sort: 'family', limit: 40 };
  function allRows() {
    var fams = families(), im = IM(), covT = coverageTable(), rows = [];
    var mine = {};
    stances().forEach(function (r) { mine[r.issueKey] = r; });
    fams.forEach(function (f, fi) {
      f.keys.forEach(function (k, ki) {
        var d = im[k] || {}, r = mine[k];
        rows.push({ key: k, label: d.label || k, plain: String(d.label || k).replace(/^[^A-Za-z0-9]+/, '').toLowerCase(),
          chip: d.chip || '', words: (d.keywords || []).join(' '), family: f.key, familyLabel: f.label,
          fi: fi, ki: ki, cov: covT[k] || 0, pos: r ? r.position : '', pri: r ? (r.priority || 'medium') : '' });
      });
    });
    return rows;
  }
  function paintSelectorControls() {
    var fsel = el('ap-sel-family'); if (!fsel || fsel.getAttribute('data-ready')) return;
    var fams = families();
    if (!fams.length) return;
    fsel.innerHTML = '<option value="">All families</option>' + fams.map(function (f) { return '<option value="' + esc(f.key) + '">' + esc(f.label) + '</option>'; }).join('');
    fsel.setAttribute('data-ready', '1');
  }
  function paintSelector() {
    var host = el('ap-sel-list'); if (!host) return;
    paintSelectorControls();
    var rows = selectRows(allRows(), _sel);
    var cnt = el('ap-sel-count');
    if (cnt) cnt.textContent = rows.length + ' topic' + (rows.length === 1 ? '' : 's');
    if (!rows.length) { host.innerHTML = '<p class="ap-muted">No topics match. Try a broader word like taxes, schools or water.</p>'; return; }
    var shown = rows.slice(0, _sel.limit), lastFam = null, html = '';
    shown.forEach(function (r) {
      if (_sel.sort === 'family' && r.family !== lastFam) {
        lastFam = r.family;
        html += '<div class="ap-sel-fam" ' + chipStyle(r.family) + '>' + esc(r.familyLabel) + '</div>';
      }
      var pri = r.pos ? '<label class="ap-pri"><span>Priority</span><select onchange="PDXAlignPage.setPri(\'' + jsq(r.key) + '\',this.value)">' +
        ['high', 'medium', 'low'].map(function (p) { return '<option value="' + p + '"' + (r.pri === p ? ' selected' : '') + '>' + (p === 'high' ? '⭐ High' : p === 'medium' ? 'Normal' : 'Low') + '</option>'; }).join('') +
        '</select></label>' : '';
      html += '<div class="ap-row' + (r.pos ? ' is-set' : '') + '" ' + chipStyle(r.family) + ' data-key="' + esc(r.key) + '">' +
        '<div class="ap-row-main"><div class="ap-row-t">' + esc(r.label) + '</div>' +
          (r.chip ? '<div class="ap-row-s">' + esc(r.chip) + '</div>' : '') +
          '<div class="ap-row-meta">' + esc(r.familyLabel) + (r.cov ? ' · ' + r.cov + ' official' + (r.cov === 1 ? '' : 's') + ' on record' : '') + '</div></div>' +
        '<div class="ap-row-ctl">' + posButtons(r.key, r.pos) + pri + '</div>' +
      '</div>';
    });
    if (rows.length > shown.length) html += '<button type="button" class="ap-more" onclick="PDXAlignPage.more()">Show ' + Math.min(40, rows.length - shown.length) + ' more of ' + (rows.length - shown.length) + '</button>';
    host.innerHTML = html;
  }

  // ── Paint all ────────────────────────────────────────────────────────────
  var _queued = false;
  function paintAll() {
    _queued = false;
    try { paintGlance(); } catch (e) {}
    try { paintReco(); } catch (e) {}
    try { paintMatches(); } catch (e) {}
    try { paintSelector(); } catch (e) {}
  }
  function queue() {
    if (_queued) return;
    _queued = true;
    (window.requestAnimationFrame || setTimeout)(paintAll);
  }

  // ── Actions ──────────────────────────────────────────────────────────────
  function setPos(k, pos) {
    var s = S(); if (!s) return;
    var cur = stanceOf(k);
    try {
      if (cur && cur.position === pos) s.remove(k);          // tap the lit button again → clear
      else s.set(k, pos, cur ? cur.priority : 'medium');
    } catch (e) {}
    queue();
  }
  function setPri(k, pri) {
    var s = S(); if (!s || !fn(s.setPriority)) return;
    try { s.setPriority(k, pri); } catch (e) {}
    try { if (fn(window._alignRefreshAll)) window._alignRefreshAll(); } catch (e) {}
    queue();
  }

  window.PDXAlignPage = {
    // pure (tests)
    familyAreas: familyAreas, tally: tally, recommend: recommend,
    enoughCoverage: enoughCoverage, rankLists: rankLists, selectRows: selectRows,
    cleanOffice: cleanOffice,
    // live
    families: families, refresh: queue,
    setPos: setPos, setPri: setPri,
    setScope: function (k) { _scope = (k === 'ballot') ? 'ballot' : 'all'; queue(); },
    breakdown: function (pid) {
      if (fn(window.keyRacesAlignQuickView)) { window.keyRacesAlignQuickView(pid); return; }
      try { location.assign('/p/' + encodeURIComponent(pid)); } catch (e) {}
    },
    openFamily: function (k) {
      _sel.family = k || ''; _sel.limit = 40;
      var f = el('ap-sel-family'); if (f) f.value = _sel.family;
      paintSelector();
      var sec = el('ap-selector'); if (sec && fn(sec.scrollIntoView)) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    focusSelector: function (e) {
      if (e && fn(e.preventDefault)) e.preventDefault();
      var sec = el('ap-selector'); if (sec && fn(sec.scrollIntoView)) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      var q = el('ap-sel-q'); if (q) setTimeout(function () { try { q.focus({ preventScroll: true }); } catch (x) {} }, 400);
    },
    onSearch: function (v) { _sel.q = v || ''; _sel.limit = 40; paintSelector(); },
    onFamily: function (v) { _sel.family = v || ''; _sel.limit = 40; paintSelector(); },
    onShow: function (v) { _sel.show = v || 'all'; _sel.limit = 40; paintSelector(); },
    onSort: function (v) { _sel.sort = v || 'family'; paintSelector(); },
    more: function () { _sel.limit += 40; paintSelector(); },
    openBoard: function () { if (fn(window.openAlignBoard)) window.openAlignBoard(_scope || undefined); }
  };

  // ── Boot ─────────────────────────────────────────────────────────────────
  // This document's inline boot holds DOMContentLoaded listeners until the
  // roster lands, so the page does not wait on that event: it paints as soon
  // as the store and the register exist, then repaints on every engine pass,
  // every stance change and a few settle beats while the roster arrives.
  if (!el('align-page')) return;
  try { document.addEventListener('pdx-align-refresh', queue); } catch (e) {}
  try { window.addEventListener('pdx-stances-change', queue); } catch (e) {}
  var tries = 0;
  (function wait() {
    tries++;
    if (S() && Object.keys(IM()).length) {
      try { if (fn(S().syncToAlignment)) S().syncToAlignment(); } catch (e) {}
      paintAll();
      [1500, 4000, 9000, 16000].forEach(function (ms) { setTimeout(queue, ms); });
      return;
    }
    if (tries < 150) setTimeout(wait, 200);
  })();
})();
