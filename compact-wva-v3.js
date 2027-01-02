(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__pdxV3Compact) return;
  window.__pdxV3Compact = true;

  /* compact-wva-v3.js — v3 Compact Word vs Action Header Math + Compact
     Side-by-Side Stance Cards. Display only: nothing here scores or changes a
     mapping. Every figure is read from engines already on the page:
       · the Word vs Action figure/verdict off the letterhead stage tile (the
         same text the header prints), PDXWordAction.read as fallback;
       · tracked / stated / tested counts off PDXConsistency.profileCounts;
       · each issue's stated side, record read and verdict off PDXStanceTree.leaf;
       · mapped votes off PDXConsistency.dossierItems (the drawer's own list);
       · stance sources off the stance cards (ISSUE_STANCE_DATA) plus the
         Evidence Locker lines the leaf already carries.
     The original leaf face button, the scope control, the issue-file link and
     the Locker lines stay in the DOM (moved, never dropped), so existing taps,
     filters, search and share hooks keep working. */

  var OPEN = {};
  var EXPANDED = {};

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pidFromPath() {
    var m = /^\/p\/([^\/?#]+)/.exec(location.pathname || '');
    if (m) { try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } }
    return '';
  }
  function profilePid() {
    var leaf = document.querySelector('[data-pdxtree-pid], [data-pdxst-pid]');
    if (leaf) return leaf.getAttribute('data-pdxtree-pid') || leaf.getAttribute('data-pdxst-pid') || '';
    return pidFromPath();
  }
  // Executive-only profiles (a president or governor whose formal record holds no
  // roll calls) speak in actions, never votes. PDXRecordWording lives in
  // voting-record.js; without it the legislative wording stays exactly as it was.
  function execOnly(pid) {
    try {
      return typeof window.PDXRecordWording === 'function' && window.PDXRecordWording(pid) === 'exec';
    } catch (e) { return false; }
  }
  function executiveLenses(pid) {
    try {
      var VR = window.PDXVotingRecord;
      if (VR && typeof VR.usesExecutiveLenses === 'function') return VR.usesExecutiveLenses(pid);
    } catch (e) {}
    return execOnly(pid);
  }
  function governorLenses(pid) {
    try {
      var VR = window.PDXVotingRecord;
      return !!(VR && typeof VR.usesGovernorLenses === 'function' && VR.usesGovernorLenses(pid));
    } catch (e) { return false; }
  }
  function boardApprovalFactor() {
    if (typeof window.BOARD_APPROVAL_WEIGHT === 'number') return window.BOARD_APPROVAL_WEIGHT;
    try {
      if (window.PDXVotingRecord && typeof window.PDXVotingRecord.BOARD_APPROVAL_WEIGHT === 'number') {
        return window.PDXVotingRecord.BOARD_APPROVAL_WEIGHT;
      }
    } catch (e) {}
    return 0.5;
  }
  function governorInfoHtml() {
    var bw = boardApprovalFactor();
    var text = 'Governors put policy into motion three ways: bills they signed or vetoed from the legislature, orders they issued themselves (executive orders, emergency declarations, proclamations), and approvals by state boards where official records show the governor appointed a majority of sitting members, or only the votes of that governor\u2019s own appointees on boards where the governor appointed a minority (each counted at ' + bw + '× a signed bill). Toggle any slice on its own or stack them together.';
    return '<span class="pdxv3-execinfo" data-pdxv3-execinfo="1">' +
      '<button type="button" class="pdxv3-execinfo-btn" data-pdxv3-execinfo-btn="1" aria-expanded="false"' +
        ' aria-controls="pdxv3-execinfo-pop" aria-describedby="pdxv3-execinfo-pop" aria-label="How these three governor lenses work">' +
        '<span aria-hidden="true">ⓘ</span></button>' +
      '<span class="pdxv3-execinfo-pop" id="pdxv3-execinfo-pop" role="tooltip" data-pdxv3-execinfo-pop="1">' + esc(text) + '</span>' +
    '</span>';
  }
  function governorShowingSummary(flags) {
    var parts = [], desc = [];
    var bw = boardApprovalFactor();
    if (flags.signed) { parts.push('Signed'); desc.push('bills signed or vetoed'); }
    if (flags.ordered) { parts.push('Ordered'); desc.push('executive orders, emergency declarations, and proclamations'); }
    if (flags.board) { parts.push('Board-approved'); desc.push('board approvals attributable to the governor (each counted at ' + bw + '× a signed bill)'); }
    return {
      title: parts.length === 3 ? 'All 3 stacked (Signed + Ordered + Board-approved)' : parts.join(' + '),
      body: 'Scoring ' + desc.join(', plus ') + '. Tap any toggle to view it alone or stack it with the others.'
    };
  }
  function executiveBody(pid) {
    var office = '';
    try { var p = (window.CMP_DATA && window.CMP_DATA[pid]) || {}; office = String(p.office || p.title || ''); } catch (e) {}
    return /governor/i.test(office) ? 'the state legislature' : 'Congress';
  }
  function executiveExplainer(pid, lens) {
    if (lens !== 'bundled') return 'Everything this official did: executive orders, proclamations, memoranda, signed bills, and vetoes.';
    return 'Only the bills ' + executiveBody(pid) + ' sent to this official, which they signed or vetoed.';
  }
  // The ⓘ beside the executive toggles: why the two scores can differ.
  function executiveInfoHtml(pid) {
    var text = 'Executive orders and other actions are this official\'s own choices, so they tend to match what the official wants. ' +
      'Bills signed or vetoed are measures ' + executiveBody(pid) + ' sent to them, which is why the two views can score differently.';
    return '<span class="pdxv3-execinfo" data-pdxv3-execinfo="1">' +
      '<button type="button" class="pdxv3-execinfo-btn" data-pdxv3-execinfo-btn="1" aria-expanded="false"' +
        ' aria-controls="pdxv3-execinfo-pop" aria-describedby="pdxv3-execinfo-pop" aria-label="Why these two scores can differ">' +
        '<span aria-hidden="true">ⓘ</span></button>' +
      '<span class="pdxv3-execinfo-pop" id="pdxv3-execinfo-pop" role="tooltip" data-pdxv3-execinfo-pop="1">' + esc(text) + '</span>' +
    '</span>';
  }
  function jump(target) {
    try {
      if (target === 'pdxsec-voting' && typeof window._pdxVotingRecordShowLens === 'function') {
        window._pdxVotingRecordShowLens();
      }
      if (window._pdxNavJump) { window._pdxNavJump(target); return; }
      var e = document.getElementById(target);
      if (e && e.scrollIntoView) e.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (x) {}
  }

  // ── 1. COMPACT HEADER MATH ───────────────────────────────────────────────
  function activeLens() {
    try {
      var VR = window.PDXVotingRecord;
      return VR && typeof VR.billFocusLens === 'function' ? VR.billFocusLens() : 'all';
    } catch (e) { return 'all'; }
  }
  function lensCounts(pid) {
    try {
      var VR = window.PDXVotingRecord;
      return VR && typeof VR.billFocusCounts === 'function' ? VR.billFocusCounts(pid) : null;
    } catch (e) { return null; }
  }
  // ── PROFILE DEFAULT LENS: Focused (1–3) ──────────────────────────────────
  // The engine (PDXVotingRecord) keeps 'all' as its own default, so /compare,
  // the homepage and every non-profile reader of memberRecords() stay
  // unfiltered. Only the profile's compact Word vs Action header opts in to
  // 'focused' as the landing lens, once per member, and only while the visitor
  // has not tapped a pill themselves. A member with mapped votes but 0 Focused
  // (1–3) votes lands on 'all' so no profile opens on an empty view.
  // Dec 22, 2026: profiles now land on 'all' (All Actions / All Votes combined).
  // Dec 26, 2026: lawmakers land on 'focused' (Focused bills, non-omnibus) with
  // the deck one tap away from All Votes.
  // Dec 29, 2026: every profile lands on the shared bills lane. Executives land
  // on 'bundled' (Bills Signed or Vetoed) with All Actions one tap away.
  var PROFILE_DEFAULT_LENS = 'focused';
  var EXECUTIVE_DEFAULT_LENS = 'bundled';
  var lensChosenByUser = false;
  var defaultAppliedFor = null;
  function executiveBillsScored(pid) {
    try {
      var BF = window.PDXBranchFair;
      if (!BF || typeof BF.lensScores !== 'function') return true;
      var e = BF.lensScores(pid)[EXECUTIVE_DEFAULT_LENS];
      return !!e && typeof e.pct === 'number';
    } catch (e2) { return false; }
  }
  function applyProfileDefaultLens(pid) {
    if (lensChosenByUser || !pid || defaultAppliedFor === pid) return;
    var lc = lensCounts(pid);
    if (!lc) return; // records not loaded yet; retried on the next mount
    var want;
    if (executiveLenses(pid)) {
      // Wait until the scores settle, so a profile never opens on an empty view.
      if (lc.bundled > 0 && scoreStillSettling(pid)) return;
      want = lc.bundled > 0 && executiveBillsScored(pid) ? EXECUTIVE_DEFAULT_LENS : 'all';
    } else want = (!execOnly(pid) && lc.focused > 0) ? PROFILE_DEFAULT_LENS : 'all';
    defaultAppliedFor = pid;
    if (activeLens() !== want) {
      try { window.PDXVotingRecord.setBillFocusLens(want); } catch (e) {}
    }
  }
  function ensureValidLens(pid) {
    var lens = activeLens();
    if (lens === 'all') return 'all';
    if (lens === 'focused' && executiveLenses(pid)) {
      try { window.PDXVotingRecord.setBillFocusLens('all'); } catch (e) {}
      return 'all';
    }
    var lc = lensCounts(pid);
    if (governorLenses(pid) && lc) {
      var VR = window.PDXVotingRecord;
      var gf = VR && typeof VR.governorLensFlags === 'function' ? VR.governorLensFlags(lens) : { signed: true, ordered: true, board: true };
      var activeCount = (gf.signed ? (lc.signed || 0) : 0) + (gf.ordered ? (lc.ordered || 0) : 0) + (gf.board ? (lc.board || 0) : 0);
      if (activeCount === 0 && lc.all > 0) {
        var fb = lc.signed > 0 ? 'bundled' : 'all';
        try { window.PDXVotingRecord.setBillFocusLens(fb); } catch (e) {}
        return fb;
      }
      return lens;
    }
    if (lc && ((lens === 'focused' && !lc.focused) || (lens === 'bundled' && !lc.bundled))) {
      try { window.PDXVotingRecord.setBillFocusLens('all'); } catch (e) {}
      return 'all';
    }
    return lens;
  }
  // Deck rotation state: slots each card held before a rotation, so the new
  // cards can animate horizontally from where they were.
  var deckSlots = {};
  var deckFromSlots = null;
  var deckPrevLens = null;
  function noteDeckRotation(lens) {
    if (deckPrevLens !== null && deckPrevLens !== lens && deckSlots && Object.keys(deckSlots).length) {
      deckFromSlots = {};
      for (var k in deckSlots) deckFromSlots[k] = deckSlots[k];
    }
    deckPrevLens = lens;
  }
  function deckTipHtml(ex) {
    if (isFirstTipSeen()) return '';
    if (ex) {
      return '<div class="pdxv3-first-tip pdxv3-deck-tip" data-pdxv3-first-tip="1" role="note">' +
        '<b>Why are these numbers different?</b> Each card scores a different set of executive actions — narrow 1–3 topic actions versus broad 4+ topic executive orders and multi-topic bills signed or vetoed. ' +
        'Tap a card to switch the score.' +
      '</div>';
    }
    return '<div class="pdxv3-first-tip pdxv3-deck-tip" data-pdxv3-first-tip="1" role="note">' +
      '<b>Why are these numbers different?</b> Each card scores a different set of bills — Congress often packs unrelated riders into omnibus bills. ' +
      'Tap a bill type to switch the score.' +
    '</div>';
  }
  var lensExplainOpen = false;
  var omnibusCalloutOpen = false;
  // SCORED STANCE CHECKS PER LENS (Dec 28, 2026). The raw action count makes the
  // smaller lens look far less substantial than it is (674 vs 18). Under each
  // action count, print how many stated stances that lens actually tests — the
  // same `tested` figure the balance scale prints as "N WORD", read through the
  // same lens-scoped headerLensRead.
  function lensChecksHtml(pid, id, empty, noEarly) {
    if (empty) return '';
    var n = null;
    try {
      var lr = headerLensRead(pid, id);
      if (lr && lr.counts && lr.counts.tested != null) n = +lr.counts.tested || 0;
    } catch (e) { n = null; }
    if (n === null) return '';
    var early = (!noEarly && n > 0 && n < 20) ? '<span class="pdx-early-note pdxv3-early-note">Early record: only ' + n + ' scored check' + (n === 1 ? '' : 's') + ' so far</span>' : '';
    return '<span class="ct pdxv3-lens-checks" data-pdxv3-lens-checks="' + n + '">' + n + ' scored stance ' + (n === 1 ? 'check' : 'checks') + '</span>' + early;
  }
  // Legislator profiles: the same early-record note under the active lens card.
  function lensEarlyHtml(pid, id, active, empty) {
    if (!active || empty) return '';
    var n = null;
    try {
      var lr = headerLensRead(pid, id);
      if (lr && lr.counts && lr.counts.tested != null) n = +lr.counts.tested || 0;
    } catch (e) { n = null; }
    if (n === null || !(n > 0) || n >= 20) return '';
    return '<span class="pdx-early-note pdxv3-early-note">Early record: only ' + n + ' scored check' + (n === 1 ? '' : 's') + ' so far</span>';
  }
  // Path from the selected lens's counts down into the score. The stem starts
  // under the active detail column (data-lens-cols / data-lens-slot) and runs to
  // the score built below, so "28 → 89 → score" can be followed by eye.
  function lensFlowHtml() {
    return '<div class="pdxv3-lens-flow" aria-hidden="true"><span class="pdxv3-lens-flow-stem"></span><span class="pdxv3-lens-flow-cap">feeds the score below ↓</span></div>';
  }
  function lensControlsHtml(pid, lens) {
    var lc = lensCounts(pid);
    noteDeckRotation(lens);
    if (!lc || !lc.all) return '';
    if (governorLenses(pid)) {
      var VRg = window.PDXVotingRecord;
      var govSnap = null;
      try { govSnap = window.PDXBranchFair.lensScores(pid); } catch (e) {}
      var flags = VRg && typeof VRg.governorLensFlags === 'function'
        ? VRg.governorLensFlags(lens)
        : { signed: true, ordered: false, board: false };
      var bw = boardApprovalFactor();
      var slices = [
        { key: 'signed',  lensId: 'bundled',     label: 'Signed',         n: lc.signed || 0,
          tip: 'Bills the state legislature sent to this governor, which they signed or vetoed.' },
        { key: 'ordered', lensId: 'gov_ordered', label: 'Ordered',        n: lc.ordered || 0,
          tip: 'Actions the governor ordered themselves: executive orders, emergency declarations, and proclamations.' },
        { key: 'board',   lensId: 'gov_board',   label: 'Board-approved', n: lc.board || 0,
          subFactor: bw + '×',
          tip: 'Approvals by state boards where the governor appointed a majority of sitting members, or the votes of the governor\'s own appointees where the governor appointed a minority (each counted at ' + bw + '× a signed bill).' }
      ];
      var govDetails = [];
      var govActiveIdx = [];
      slices.forEach(function (sl, ix) { if (sl.n && flags[sl.key]) govActiveIdx.push(ix); });
      var govSlot = govActiveIdx.length === 1 ? ['left', 'center', 'right'][govActiveIdx[0]] : 'center';
      var govButtons = slices.map(function (sl) {
        var entry = govSnap && govSnap[sl.lensId];
        var empty = !sl.n;
        var pct = !empty && entry && typeof entry.pct === 'number' ? (Math.round(entry.pct * 10) / 10) + '%' : '—';
        var active = !empty && !!flags[sl.key];
        govDetails.push('<div class="pdxv3-deck-detail' + (active ? ' is-active' : '') + '" data-pdxv3-detail="' + sl.lensId + '">' +
          '<span class="ct">' + sl.n + ' ' + (sl.n === 1 ? 'action' : 'actions') + (sl.subFactor ? ' · ' + esc(sl.subFactor) : '') + '</span>' +
          lensChecksHtml(pid, sl.lensId, empty, true) + '</div>');
        return '<button type="button" class="pdxv3-lens-btn' + (active ? ' is-active' : '') + (empty ? ' is-empty' : '') + '"' +
          ' data-pdxv3-lens="' + sl.lensId + '" data-pdxv3-gov-toggle="' + sl.key + '" data-pdxv3-exec-toggle="1" data-deck-score="' + esc(pct) + '"' +
          ' aria-pressed="' + (active ? 'true' : 'false') + '" title="' + esc(sl.tip) + '"' +
          (empty ? ' disabled aria-disabled="true"' : '') + '>' +
          '<span class="lb">' + esc(sl.label) + '</span>' +
          '<span class="pdxv3-deck-pct">' + esc(pct) + '</span>' +
          '</button>';
      }).join('');
      var shown = governorShowingSummary(flags);
      var activeKey = VRg && typeof VRg.governorLensFromFlags === 'function' ? VRg.governorLensFromFlags(flags) : lens;
      return '<div class="pdxv3-lens-wrap" data-pdxv3-exec-lenses="1" data-pdxv3-gov-lenses="1">' +
        '<div class="pdxv3-lens-top"><span class="pdxv3-lens-k">Filter by action type — view alone or stack</span>' + governorInfoHtml() + '</div>' +
        '<div class="pdxv3-exec-row"><div class="pdxv3-exec-toggles pdxv3-gov-toggles" role="group" aria-label="Filter governor Word vs Action by action type (stackable)">' + govButtons + '</div></div>' +
        '<div class="pdxv3-deck-details pdxv3-exec-details" data-lens-slot="' + govSlot + '">' + govDetails.join('') + '</div>' + lensFlowHtml() +
        '<p class="pdxv3-lens-note"><span class="showing">Showing:</span> <b>' + esc(shown.title) + ':</b> ' + esc(shown.body) +
        lensEarlyHtml(pid, activeKey, true, false) + '</p></div>';
    }
    if (executiveLenses(pid)) {
      var exSnap = null;
      try { exSnap = window.PDXBranchFair.lensScores(pid); } catch (e) {}
      var selected = lens === 'bundled' ? 'bundled' : 'all';
      var exDetails = [];
      var exButtons = ['all', 'bundled'].map(function (id) {
        var entry = exSnap && exSnap[id];
        var n = id === 'all' ? lc.all : lc.bundled;
        var empty = id !== 'all' && !n;
        var label = id === 'all' ? 'All Actions' : 'Bills Signed or Vetoed';
        var pct = !empty && entry && typeof entry.pct === 'number' ? (Math.round(entry.pct * 10) / 10) + '%' : '—';
        var active = id === selected;
        exDetails.push('<div class="pdxv3-deck-detail' + (active ? ' is-active' : '') + '" data-pdxv3-detail="' + id + '">' +
          '<span class="ct">' + n + ' ' + (n === 1 ? 'action' : 'actions') + '</span>' +
          lensChecksHtml(pid, id, empty, true) + '</div>');
        return '<button type="button" class="pdxv3-lens-btn' + (active ? ' is-active' : '') + (empty ? ' is-empty' : '') + '"' +
          ' data-pdxv3-lens="' + id + '" data-pdxv3-exec-toggle="1" data-deck-score="' + esc(pct) + '"' +
          ' aria-pressed="' + (active ? 'true' : 'false') + '" title="' + esc(executiveExplainer(pid, id)) + '"' +
          (empty ? ' disabled aria-disabled="true"' : '') + '>' +
          '<span class="lb">' + esc(label) + '</span>' +
          '<span class="pdxv3-deck-pct">' + esc(pct) + '</span>' +
          '</button>';
      }).join('');
      // Compact toggles (Dec 29, 2026): the description lives only in the one
      // "Showing:" line below, which follows the selected toggle.
      return '<div class="pdxv3-lens-wrap" data-pdxv3-exec-lenses="1">' +
        '<div class="pdxv3-lens-top"><span class="pdxv3-lens-k">Filter by action type</span>' + executiveInfoHtml(pid) + '</div>' +
        '<div class="pdxv3-exec-row"><div class="pdxv3-exec-toggles" role="group" aria-label="Filter Word vs Action by action type">' + exButtons + '</div></div>' +
        '<div class="pdxv3-deck-details pdxv3-exec-details pdxv3-exec-details-two" data-lens-slot="' + (selected === 'bundled' ? 'right' : 'left') + '">' + exDetails.join('') + '</div>' + lensFlowHtml() +
        '<p class="pdxv3-lens-note"><span class="showing">Showing:</span> <b>' +
        (selected === 'bundled' ? 'Bills Signed or Vetoed' : 'All Actions') + ':</b> ' + esc(executiveExplainer(pid, selected)) +
        lensEarlyHtml(pid, selected, true, selected === 'bundled' && !lc.bundled) + '</p></div>';
    }
    var ex = execOnly(pid);
    var pills = [
      { id: 'all',     label: ex ? 'All Actions' : 'All Votes', sub: 'combined', n: lc.all },
      { id: 'focused', label: 'Focused',       sub: ex ? '1\u20133 topics' : 'non-omnibus', n: lc.focused },
      { id: 'bundled', label: ex ? 'Multi-Topic' : 'Omnibus Bills', sub: '4+ topics', n: lc.bundled }
    ];
    var btns = '';
    var details = '';
    var selectedEarly = '';
    // 3-card rotating deck. Ring order All Votes -> Focused -> Omnibus Bills:
    // the active view is the front-center card; the previous ring entry peeks
    // out on the left behind it and the next ring entry peeks out on the right.
    // Default Focused front: All Votes left, Omnibus Bills right.
    var ring = ['all', 'focused', 'bundled'];
    var ai = ring.indexOf(lens); if (ai < 0) ai = 1;
    var leftId = ring[(ai + 2) % 3], rightId = ring[(ai + 1) % 3];
    var snap = null;
    try {
      var BF = window.PDXBranchFair;
      if (BF && typeof BF.lensScores === 'function') snap = BF.lensScores(pid);
    } catch (e) { snap = null; }
    var fromSlots = deckFromSlots;
    for (var i = 0; i < pills.length; i++) {
      var p = pills[i];
      var isAct = lens === p.id;
      var empty = p.id !== 'all' && !p.n;
      var sub = p.n + ' ' + (ex ? (p.n === 1 ? 'action' : 'actions') : (p.n === 1 ? 'vote' : 'votes'));
      var slot = isAct ? 'front' : (p.id === leftId ? 'left' : 'right');
      var sc = snap && snap[p.id] ? snap[p.id] : null;
      var pctStr = (!empty && sc && typeof sc.pct === 'number') ? (Math.round(sc.pct * 10) / 10) + '%' : '\u2014';
      var fromSlot = fromSlots && fromSlots[p.id] && fromSlots[p.id] !== slot ? fromSlots[p.id] : '';
      btns += '<button type="button" class="pdxv3-lens-btn' + (isAct ? ' is-active' : '') + (empty ? ' is-empty' : '') + '"' +
        ' data-pdxv3-lens="' + p.id + '" data-pdxv3-deck-card="1" data-deck-slot="' + slot + '"' + (fromSlot ? ' data-deck-from="' + fromSlot + '"' : '') +
        ' data-deck-score="' + esc(pctStr) + '"' +
        ' aria-pressed="' + (isAct ? 'true' : 'false') + '"' +
        (isAct ? '' : ' tabindex="0"') +
        ' aria-label="' + esc(p.label + ', ' + pctStr + ', ' + p.sub + ', ' + sub) + '"' +
        (empty ? ' disabled aria-disabled="true" title="No ' + esc(p.label) + ' mapped for this member"' : '') + '>' +
        '<span class="lb">' + esc(p.label) + '</span>' +
        '<span class="pdxv3-deck-pct">' + esc(pctStr) + '</span>' +
      '</button>';
      details += '<div class="pdxv3-deck-detail' + (isAct ? ' is-active' : '') + '" data-pdxv3-detail="' + p.id + '">' +
        '<span class="sb">' + esc(p.sub) + '</span>' +
        '<span class="ct">' + esc(sub) + '</span>' +
      '</div>';
      if (isAct) selectedEarly = lensEarlyHtml(pid, p.id, true, empty);
      deckSlots[p.id] = slot;
    }
    deckFromSlots = null;
    var note = lens === 'focused'
      ? (ex ? '<b>Focused:</b> Narrow 1–3 topic executive actions that show this executive&#39;s true position without broad multi-topic packages.'
            : '<b>Focused:</b> Non-omnibus bills — narrow 1–3 topic votes that show this politician&#39;s true position without bundled add-ons.')
      : lens === 'bundled'
      ? (ex ? '<b>Multi-Topic:</b> Broad 4+ topic executive orders and multi-topic bills signed or vetoed as a whole.'
            : '<b>Omnibus Bills:</b> 4+ topic packages bundled into a single yes-or-no vote.')
      : (ex ? '<b>All Actions:</b> The combined average of every mapped action — narrow 1–3 topic actions and broad 4+ topic actions together.'
            : '<b>All Votes:</b> The combined average of every mapped vote — narrow bills and omnibus packages together.');
    var open = !!lensExplainOpen;
    return '<div class="pdxv3-lens-wrap">' +
      '<div class="pdxv3-lens-top">' +
        '<span class="pdxv3-lens-k">' + (ex ? 'Filter by action scope' : 'Filter by bill type') + '</span>' +
        '<button type="button" class="pdxv3-lens-info' + (open ? ' is-open' : '') + '" data-pdxv3-lens-info' +
          ' aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="pdxv3-lens-explain">' +
          '<span aria-hidden="true">ⓘ</span> What&#39;s the difference?</button>' +
      '</div>' +
      '<div class="pdxv3-lens-bar pdxv3-deck"' + (ex ? ' data-pdxv3-deck-exec="1"' : '') + ' role="group" aria-label="Filter Word vs Action by ' + (ex ? 'action scope' : 'bill type') + ' — use left and right arrow keys to rotate">' + btns + '</div>' +
      '<div class="pdxv3-deck-details" data-lens-slot="' + (['all','focused','bundled'].indexOf(lens) === 0 ? 'left' : (['all','focused','bundled'].indexOf(lens) === 2 ? 'right' : 'center')) + '">' + details + '</div>' + lensFlowHtml() +
      (deckTipHtml(ex)) +
      (open
        ? '<div class="pdxv3-lens-explain" id="pdxv3-lens-explain" role="note">' +
            (ex
            ? '<p><b>Why three views?</b> A president or governor acts through narrow 1–3 topic executive actions, and also through broad 4+ topic executive orders and multi-topic bills they sign or veto as a whole. ' +
              '<b>All Actions</b> is the combined average of every mapped action. <b>Focused</b> shows only narrow 1–3 topic executive actions, and <b>Multi-Topic</b> shows only broad 4+ topic executive orders and multi-topic bills signed or vetoed. ' +
              'Compare them to see if the score changes when broad multi-topic actions are separated out. Every action still counts equally.</p>'
            : '<p><b>Why three views?</b> Big bills in Congress often bundle many unrelated issues into one yes-or-no vote. ' +
              '<b>All Votes</b> is the combined average of every mapped vote. <b>Focused</b> shows only non-omnibus bills (narrow 1–3 topic votes), and <b>Omnibus Bills</b> shows only 4+ topic packages bundled into one yes-or-no vote. ' +
              'Compare them to see if a rep&#39;s score changes when omnibus bills are separated out. Every vote still counts equally.</p>') +
          '</div>'
        : '') +
      '<p class="pdxv3-lens-note"><span class="showing">Showing:</span> ' + note + selectedEarly + '</p>' +
    '</div>';
  }

  // Same hold as the profile hero: no headline figure until the promoted
  // pipeline stance cards and the live voting record have both settled, so the
  // panel never paints a partial score that jumps seconds later.
  function scoreStillSettling(pid) {
    try {
      var WA = window.PDXWordAction;
      if (WA && typeof WA.scoreHold === 'function') return !!WA.scoreHold(pid);
    } catch (e) {}
    return false;
  }
  function headerFigure(pid, lens) {
    var out = { pct: null, word: '' };
    if (scoreStillSettling(pid)) { out.word = 'Loading'; return out; }
    var key = lens || 'all';
    // Every lens (All Actions / Focused / Multi-Topic) reads its own score from
    // the same lens snapshot the deck cards use, so switching tabs never leaves
    // the headline stuck on another lens's score.
    try {
      var BF = window.PDXBranchFair;
      if (BF && typeof BF.lensScores === 'function') {
        var ls = BF.lensScores(pid);
        var e = ls && ls[key];
        if (e && typeof e.pct === 'number') {
          out.pct = e.pct;
          out.word = e.word || '';
        }
      }
    } catch (e2) {}
    if (out.pct === null) {
      try {
        var WA = window.PDXWordAction;
        var r = WA && typeof WA.read === 'function' ? WA.read(pid) : null;
        if (r && typeof r.pct === 'number') {
          out.pct = r.pct;
          if (!out.word && r.verdict) out.word = r.verdict.label || '';
        } else if (r && lens && lens !== 'all') {
          var tn = r.tested ? r.tested.length : 0;
          out.word = tn > 0 ? 'Too few tested' : 'No tested issues';
        }
      } catch (e) {}
    }
    return out;
  }
  function verdictTone(pct, word) {
    var w = String(word || '').toLowerCase();
    // Five-tier headline ladder: the two middle tiers get their own tones.
    if (/mostly contradict/.test(w)) return 'badsoft';
    if (/mostly back/.test(w)) return 'goodsoft';
    if (/contradict|says one thing/.test(w)) return 'bad';
    if (/mixed/.test(w)) return 'mid';
    if (/back|stands by|consistent|kept/.test(w)) return 'good';
    if (/limited|too few|no tested|loading|building/.test(w)) return 'none';
    if (pct === null) return 'none';
    // No verdict word: band the figure on the same five-tier headline ladder.
    var r = Math.round(pct);
    if (r >= 85) return 'good';
    if (r >= 70) return 'goodsoft';
    if (r >= 50) return 'mid';
    if (r >= 30) return 'badsoft';
    return 'bad';
  }
  var TONE = {
    bad:  { c: '#f87171', c2: '#fca5a5', bg: 'rgba(248,113,113,.22)', b: 'rgba(248,113,113,.85)' },
    mid:  { c: '#f5c842', c2: '#fcd66b', bg: 'rgba(245,200,66,.20)', b: 'rgba(245,200,66,.85)' },
    good: { c: '#4ade80', c2: '#86efac', bg: 'rgba(74,222,128,.20)', b: 'rgba(74,222,128,.85)' },
    none: { c: '#9fb4d4', c2: '#c9d6ec', bg: 'rgba(150,175,215,.14)', b: 'rgba(150,175,215,.7)' },
    // Middle tiers of the five-tier headline ladder: a lighter green than Backed
    // up, and an orange-red between Mixed gold and the full contradicted red.
    goodsoft: { c: '#86efac', c2: '#bbf7d0', bg: 'rgba(134,239,172,.16)', b: 'rgba(134,239,172,.75)' },
    badsoft:  { c: '#fb923c', c2: '#fdba74', bg: 'rgba(251,146,60,.20)', b: 'rgba(251,146,60,.85)' }
  };

  function scaleSvg(pct, wordN, actionN) {
    // The beam tilts with how far the read sits from an even split (level at
    // 50%), capped so the pans stay inside the frame. A higher read lifts the
    // ACTION pan side; the pans themselves stay upright.
    var tilt = pct === null ? 0 : Math.max(-1, Math.min(1, (pct - 50) / 50)) * 8;
    var back = (-tilt).toFixed(2);
    return '<svg class="pdxv3-scale" viewBox="0 0 350 180" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<g stroke-linecap="round" stroke-linejoin="round" fill="none">' +
        '<path d="M175 78 V160 M140 163 H210" stroke="#e6eefb" stroke-width="5"/>' +
        '<g transform="rotate(' + tilt.toFixed(2) + ' 175 86)">' +
          '<path d="M56 86 H294" stroke="#e6eefb" stroke-width="5"/>' +
          '<g class="pdxv3-scale-pan" data-pdxv3-locker="1" data-pdxv3-kind="word" transform="rotate(' + back + ' 64 86)">' +
            '<path d="M64 86 L26 128 M64 86 L102 128" stroke="#9fb4d4" stroke-width="2"/>' +
            '<path d="M18 128 H110 Q106 162 64 162 Q22 162 18 128 Z" stroke="#c4b5fd" stroke-width="3.2" fill="#140f2e" pointer-events="all"/>' +
            (typeof wordN === 'number'
              ? '<text class="pdxv3-scale-n" x="64" y="146" text-anchor="middle" font-size="22" font-weight="700" font-family="Barlow Condensed, sans-serif" fill="#efe9ff" stroke="none">' + wordN + '</text>' +
                '<text x="64" y="158" text-anchor="middle" font-size="11" font-weight="700" letter-spacing="1.5" font-family="Barlow Condensed, sans-serif" fill="#d8ccff" stroke="none">WORD</text>'
              : '<text x="64" y="149" text-anchor="middle" font-size="19" font-weight="700" letter-spacing="1.5" font-family="Barlow Condensed, sans-serif" fill="#d8ccff" stroke="none">WORD</text>') +
            '<circle cx="64" cy="86" r="4.5" fill="#cbd9ec" stroke="none"/>' +
          '</g>' +
          '<g class="pdxv3-scale-pan" data-pdxv3-locker="1" data-pdxv3-kind="action" transform="rotate(' + back + ' 286 86)">' +
            '<path d="M286 86 L248 128 M286 86 L324 128" stroke="#9fb4d4" stroke-width="2"/>' +
            '<path d="M240 128 H332 Q328 162 286 162 Q244 162 240 128 Z" stroke="#93c5fd" stroke-width="3.2" fill="#0a1530" pointer-events="all"/>' +
            (typeof actionN === 'number'
              ? '<text class="pdxv3-scale-n" x="286" y="146" text-anchor="middle" font-size="22" font-weight="700" font-family="Barlow Condensed, sans-serif" fill="#eaf3ff" stroke="none">' + actionN + '</text>' +
                '<text x="286" y="158" text-anchor="middle" font-size="11" font-weight="700" letter-spacing="1.5" font-family="Barlow Condensed, sans-serif" fill="#cfe3ff" stroke="none">ACTION</text>'
              : '<text x="286" y="149" text-anchor="middle" font-size="19" font-weight="700" letter-spacing="1.5" font-family="Barlow Condensed, sans-serif" fill="#cfe3ff" stroke="none">ACTION</text>') +
            '<circle cx="286" cy="86" r="4.5" fill="#cbd9ec" stroke="none"/>' +
          '</g>' +
        '</g>' +
        '<path d="M175 64 V86" stroke="#e6eefb" stroke-width="5"/>' +
      '</g>' +
      '<circle cx="175" cy="86" r="6.5" fill="#0b1226" stroke="#e6eefb" stroke-width="3"/>' +
    '</svg>';
  }


  // ── 1b. BRANCH-FAIR INTERACTIVE HEADER HELPERS ───────────────────────────
  // First-visit tooltip persistence ("Why are these numbers different?") —
  // vanishes permanently after the visitor's first toggle click.
  var FIRST_TIP_STORAGE_KEY = 'pdx_wva_lens_seen';
  var firstTipDismissedMem = false;
  var activeDropHighlight = null; // { pid, lens, bills, dropTopics }

  function isFirstTipSeen() {
    if (firstTipDismissedMem) return true;
    try {
      return typeof window.localStorage !== 'undefined' &&
        window.localStorage &&
        window.localStorage.getItem(FIRST_TIP_STORAGE_KEY) === '1';
    } catch (e) { return false; }
  }
  function markFirstTipSeen() {
    firstTipDismissedMem = true;
    try {
      if (typeof window.localStorage !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(FIRST_TIP_STORAGE_KEY, '1');
      }
    } catch (e) {}
  }

  function readLensSnapshot(pid) {
    try {
      var BF = window.PDXBranchFair;
      if (BF && typeof BF.lensScores === 'function') return BF.lensScores(pid);
    } catch (e) {}
    return null;
  }

  // ── COMPARE SCORES: LOCKED TO THE TAB COLUMNS ────────────────────────────
  // Always three cells in the tabs' own left-to-right order — All Votes |
  // Focused | Omnibus — in the same 3-column grid as the tab bar, so each
  // score sits directly under its own tab and never jumps sides when the
  // active tab changes. The active view's cell is the current score (not
  // tappable); the other two are the dimmed tappable compare pills.
  function ghostScoresHtml(pid, lens, snap) {
    var lc = lensCounts(pid);
    if (!lc || !lc.all) return '';
    var exG = execOnly(pid);
    if (executiveLenses(pid)) return ''; // Both executive scores and their explanations are on the two toggles.
    var cols = [
      { id: 'all',     label: exG ? 'All Actions' : 'All Votes', n: lc.all },
      { id: 'focused', label: 'Focused',   n: lc.focused },
      { id: 'bundled', label: 'Omnibus',   n: lc.bundled }
    ];
    var items = '';
    var comparable = 0;
    for (var i = 0; i < cols.length; i++) {
      var c = cols[i];
      var isAct = lens === c.id;
      var empty = c.id !== 'all' && !c.n;
      var s = snap && snap[c.id] ? snap[c.id] : null;
      var pctStr = (!empty && s && typeof s.pct === 'number') ? (Math.round(s.pct * 10) / 10) + '%' : '—';
      var body = '<span class="gl">' + esc(c.label) + '</span><span class="gp">' + esc(pctStr) + '</span>';
      if (isAct) {
        items += '<span class="pdxv3-ghost-cell is-current" data-pdxv3-score-col="' + c.id + '" aria-current="true"' +
          ' aria-label="' + esc('Current view: ' + c.label + ' ' + pctStr) + '">' + body +
          '<span class="cur" aria-hidden="true">current</span></span>';
      } else if (empty) {
        items += '<span class="pdxv3-ghost-cell pdxv3-ghost-btn is-empty" data-pdxv3-score-col="' + c.id + '" aria-disabled="true"' +
          ' title="' + esc('No ' + c.label + (exG ? ' actions' : ' votes') + ' mapped for this member') + '">' + body + '</span>';
      } else {
        var hint = (c.id === 'all' || c.id === 'bundled')
          ? 'Switch to ' + c.label + ' (' + pctStr + ') and highlight bills causing the score drop'
          : 'Switch to ' + c.label + ' (' + pctStr + ')';
        items += '<button type="button" class="pdxv3-ghost-cell pdxv3-ghost-btn" data-pdxv3-score-col="' + c.id + '"' +
          ' data-pdxv3-ghost-lens="' + c.id + '"' +
          ' aria-label="' + esc(hint) + '" title="' + esc(hint) + '">' + body + '</button>';
        comparable++;
      }
    }
    var showTip = comparable > 0 && !isFirstTipSeen();
    var tipHtml = showTip
      ? '<div class="pdxv3-first-tip" data-pdxv3-first-tip="1" role="tooltip">' +
          '<span class="pdxv3-tip-arrow" aria-hidden="true"></span>' +
          '<div class="pdxv3-tip-body">' +
            '<b>Why are these numbers different?</b> ' +
            'Congress often packs unrelated riders into omnibus bills. Tap a dimmed score to switch views and highlight the bundled bills causing the drop.' +
          '</div>' +
          '<button type="button" class="pdxv3-tip-close" data-pdxv3-tip-dismiss="1" aria-label="Dismiss tip">✕</button>' +
        '</div>'
      : '';
    return '<div class="pdxv3-ghost-wrap">' +
      '<div class="pdxv3-ghost-row" role="group" aria-label="Word vs Action score for each bill type, aligned under its tab">' + items + '</div>' +
      tipHtml +
    '</div>';
  }

  function branchBenchmarkHtml(pid, lens, pct) {
    if (pct === null) return '';
    var bm = null;
    try {
      var BF = window.PDXBranchFair;
      if (BF && typeof BF.branchBenchmark === 'function') {
        bm = BF.branchBenchmark(pid, { lens: lens, score: pct });
      }
    } catch (e) { bm = null; }
    if (!bm || !bm.branch) return '';
    var sign = bm.delta > 0 ? '+' : '';
    var deltaCls = bm.tier === 'above' ? 'up' : (bm.tier === 'below' ? 'dn' : 'eq');
    var pctRank = bm.percentile !== null ? (' · ' + bm.percentile + 'th pct') : '';
    return '<div class="pdxv3-bench" data-pdxv3-branch="' + esc(bm.branch.key) + '">' +
      '<span class="pdxv3-bench-tag">Topic-Equal · 1 topic = 1 slot</span>' +
      '<span class="pdxv3-bench-peer">' + esc(bm.branch.label) + ' Avg <b>' + esc(bm.peerAvg) + '%</b>' +
        ' <span class="pdxv3-bench-delta ' + deltaCls + '">' + esc(sign + bm.delta) + ' vs ' + esc(bm.branch.shortLabel) + '</span>' +
        esc(pctRank) +
        (bm.source === 'live' && typeof bm.peerCount === 'number'
          ? '<span class="pdxv3-bench-n"> · ' + esc(bm.peerCount) + (bm.peerCount === 1 ? ' peer' : ' peers') + '</span>'
          : '') +
        (bm.source === 'live' && bm.fallbackPeers > 0
          ? '<span class="pdxv3-bench-n" title="Executive peers without a published Focused score use their All Votes score"> · ' + esc(bm.fallbackPeers) + ' at All Votes</span>'
          : '') +
      '</span>' +
    '</div>';
  }

  function omnibusCalloutHtml(pid, lens, snap) {
    // Executive toggles carry their own explanations; no topic-size callout applies.
    if (executiveLenses(pid)) return '';
    if (lens !== 'bundled' && !(lens === 'all' && activeDropHighlight && activeDropHighlight.pid === pid)) return '';
    var drop = null;
    try {
      var BF = window.PDXBranchFair;
      if (BF && typeof BF.bundledDropBills === 'function') drop = BF.bundledDropBills(pid);
    } catch (e) { drop = null; }
    var dropDelta = snap && typeof snap.dropDelta === 'number' && snap.dropDelta > 0 ? snap.dropDelta : null;
    var ex = execOnly(pid);
    var lead = dropDelta
      ? (ex
        ? ('Broad multi-topic actions account for a <b>' + dropDelta + '-point</b> shift from Focused actions. ')
        : ('Omnibus packaging accounts for a <b>' + dropDelta + '-point</b> shift from Focused bills. '))
      : '';
    var billsHtml = '';
    if (drop && drop.bills && drop.bills.length) {
      var top = drop.bills.slice(0, 4);
      var chips = '';
      for (var i = 0; i < top.length; i++) {
        var b = top[i];
        var lbl = b.number ? (b.number + (b.title ? ' — ' + b.title : '')) : b.title;
        if (lbl.length > 64) lbl = lbl.slice(0, 61) + '…';
        chips += '<span class="pdxv3-drop-bill-chip" data-pdxv3-drop-bill="' + esc(b.measureKey || b.number) + '">' +
          '<span class="bdg">' + (ex ? 'Score-drop multi-topic' : 'Score-drop omnibus') + '</span> ' + esc(lbl) + ' <small>(' + b.topicCount + ' topics)</small>' +
        '</span>';
      }
      billsHtml = '<div class="pdxv3-drop-bills" data-pdxv3-drop-bills="1">' + chips + '</div>';
    }
    var nItems = (drop && drop.bills && drop.bills.length) ? drop.bills.length : 0;
    var ocTitle = (ex ? 'Multi-Topic Action Callout' : 'Omnibus Packaging Callout');
    var ocCount = nItems ? (' · ' + nItems + (ex ? (nItems === 1 ? ' action' : ' actions') : (nItems === 1 ? ' bill' : ' bills'))) : '';
    var ocOpen = !!omnibusCalloutOpen;
    return '<div class="pdxv3-omnibus-callout' + (ocOpen ? ' is-open' : ' is-collapsed') + '" data-pdxv3-omnibus-callout="1" role="note">' +
      '<button type="button" class="pdxv3-oc-h pdxv3-oc-toggle" data-pdxv3-omnibus-toggle="1" aria-expanded="' + (ocOpen ? 'true' : 'false') + '">' +
        '<span>' + ocTitle + esc(ocCount) + '</span><span class="pdxv3-oc-caret" aria-hidden="true">' + (ocOpen ? '▾' : '▸') + '</span>' +
      '</button>' +
      (ocOpen ? '<div class="pdxv3-oc-body">' : '<div class="pdxv3-oc-body" hidden>') +
      (ex
        ? '<p>' + lead + 'Broad executive orders can cover several unrelated issues at once, and multi-topic bills reach a president or governor as one package to sign or veto as a whole. ' +
          'PolitiDex separates Focused 1–3 topic actions from Multi-Topic actions so voters can see each clearly.</p>'
        : '<p>' + lead + 'Congress regularly bundles unrelated riders into sprawling multi-topic bills, forcing a single yes-or-no vote across competing issues. ' +
          'PolitiDex separates Focused bills from Omnibus packages so voters can see the practice clearly.</p>') +
      billsHtml +
      '</div>' +
    '</div>';
  }

  function clearDropHighlights() {
    try {
      var prev = document.querySelectorAll('.pdxv3-drop-highlight');
      for (var i = 0; i < prev.length; i++) {
        if (prev[i].classList) prev[i].classList.remove('pdxv3-drop-highlight');
      }
      var badges = document.querySelectorAll('.pdxv3-drop-badge-injected');
      for (var j = 0; j < badges.length; j++) {
        if (badges[j].parentNode) badges[j].parentNode.removeChild(badges[j]);
      }
    } catch (e) {}
  }

  function highlightDropBills(pid, targetLens) {
    clearDropHighlights();
    var drop = null;
    try {
      var BF = window.PDXBranchFair;
      if (BF && typeof BF.bundledDropBills === 'function') drop = BF.bundledDropBills(pid);
    } catch (e) { drop = null; }
    activeDropHighlight = {
      pid: pid,
      lens: targetLens,
      bills: (drop && drop.bills) || [],
      dropTopics: (drop && drop.dropTopics) || []
    };

    var firstTarget = null;
    try {
      // 1. Highlight affected topic leaves in the stance tree
      var dropTopics = activeDropHighlight.dropTopics;
      var leaves = document.querySelectorAll('.pdxtree-leaf[data-pdxtree-issue]');
      for (var i = 0; i < leaves.length; i++) {
        var lf = leaves[i];
        var ik = lf.getAttribute('data-pdxtree-issue');
        if (dropTopics.indexOf(ik) >= 0) {
          if (lf.classList) lf.classList.add('pdxv3-drop-highlight');
          if (!lf.querySelector('.pdxv3-drop-badge-injected') && document.createElement) {
            var bdg = document.createElement('span');
            bdg.className = 'pdxv3-drop-badge pdxv3-drop-badge-injected';
            bdg.textContent = execOnly(pid) ? 'Multi-topic score drop' : 'Omnibus score drop';
            lf.appendChild(bdg);
          }
          if (!firstTarget) firstTarget = lf;
        }
      }

      // 2. Highlight matching bundled bill cards in #pdxsec-voting (if mounted)
      var billNums = {};
      for (var k = 0; k < activeDropHighlight.bills.length; k++) {
        var bn = String(activeDropHighlight.bills[k].number || '').toLowerCase();
        if (bn) billNums[bn] = 1;
      }
      var vrCards = document.querySelectorAll('.vr-card');
      for (var v = 0; v < vrCards.length; v++) {
        var card = vrCards[v];
        var txt = String(card.textContent || '').toLowerCase();
        var matched = false;
        for (var numKey in billNums) {
          if (txt.indexOf(numKey) >= 0) { matched = true; break; }
        }
        if (matched) {
          if (card.classList) card.classList.add('pdxv3-drop-highlight');
          if (!firstTarget) firstTarget = card;
        }
      }

      if (!firstTarget) {
        firstTarget = document.querySelector('[data-pdxv3-omnibus-callout="1"]');
      }
      if (firstTarget && typeof firstTarget.scrollIntoView === 'function') {
        firstTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } catch (e) {}
  }

  // Read the header's topic counts (and the Backed up / Mixed / Contradicted
  // chips) INSIDE the lens the header is showing, so the WORD / Tested / ACTION
  // boxes always describe the same lens as the tab and the headline score,
  // whatever the engine's global lens happens to be at paint time.
  function headerLensRead(pid, lens) {
    var out = { counts: null, chips: null };
    var run = function () {
      var CS = window.PDXConsistency;
      try { out.counts = CS && typeof CS.profileCounts === 'function' ? CS.profileCounts(pid) : null; } catch (e) { out.counts = null; }
      try {
        var r = window.PDXWordAction && window.PDXWordAction.read ? window.PDXWordAction.read(pid) : null;
        out.chips = r && r.counts ? r.counts : null;
        out.tierChips = r && r.tierCounts ? r.tierCounts : null;
      } catch (e2) { out.chips = null; }
    };
    var VR = window.PDXVotingRecord;
    if (lens && VR && typeof VR.withBillFocusLens === 'function') {
      try { VR.withBillFocusLens(lens, run); } catch (e3) { run(); }
    } else {
      run();
    }
    return out;
  }

  // Sitewide canonical issue count: the live ISSUE_MAP register (issue-map.js on
  // /p/ pages, alignment-tool.js on the homepage), never a hardcoded number.
  // Falls back to the profile's own tracked count only if the register is absent.
  function sitewideIssueCount(fallback) {
    try {
      var m = window.ISSUE_MAP;
      if (m && typeof m === 'object') {
        var n = Object.keys(m).length;
        if (n > 0) return n;
      }
    } catch (e) {}
    return fallback;
  }

  // ── "HOW THIS IS SCORED" POPOVER (Dec 26, 2026) ─────────────────────────
  // A compact floating panel: hover on desktop, tap on touch, dismissed by
  // leaving, tapping again, tapping outside or Escape. It is absolutely
  // positioned inside its own wrapper, so it never adds a scrolling block.
  var scorePopPinned = false;
  function fmtPct(n) { return (Math.round(n * 10) / 10) + '%'; }
  function scorePopoverHtml(pid, snap) {
    var ex = execOnly(pid);
    var cmp = '';
    if (!ex && snap && snap.focused && snap.all &&
        typeof snap.focused.pct === 'number' && typeof snap.all.pct === 'number') {
      cmp = '<p class="pdxv3-scorepop-cmp" data-pdxv3-scorepop-cmp="1"><b>' + esc(fmtPct(snap.focused.pct)) + '</b> on focused bills' +
        ' <span aria-hidden="true">&middot;</span> <b>' + esc(fmtPct(snap.all.pct)) + '</b> with omnibus packages</p>' +
        '<p class="pdxv3-scorepop-note">Focused counts narrow non-omnibus bills. The all-bills view adds omnibus packages, where one yes-or-no vote covers many issues.</p>';
    }
    return '<span class="pdxv3-scorepop-wrap" data-pdxv3-scorepop-wrap="1">' +
      '<button type="button" class="pdxv3-scorepop-btn" data-pdxv3-scorepop-btn="1" aria-expanded="false" aria-controls="pdxv3-scorepop">' +
        '<span aria-hidden="true">&#9432;</span> How this is scored</button>' +
      '<span class="pdxv3-scorepop" id="pdxv3-scorepop" role="tooltip" data-pdxv3-scorepop="1">' +
        '<b class="pdxv3-scorepop-h">How this is scored</b>' +
        '<span class="pdxv3-scorepop-sub">Each tested topic counts by how many ' + (ex ? 'actions' : 'votes') + ' sit behind it:</span>' +
        '<span class="pdxv3-scorepop-ramp">' +
          '<span>1 ' + (ex ? 'action' : 'vote') + '</span><b>&frac14;</b>' +
          '<span>2 ' + (ex ? 'actions' : 'votes') + '</span><b>&frac12;</b>' +
          '<span>3 ' + (ex ? 'actions' : 'votes') + '</span><b>&frac34;</b>' +
          '<span>4+ ' + (ex ? 'actions' : 'votes') + '</span><b>Full</b>' +
        '</span>' +
        cmp +
      '</span>' +
    '</span>';
  }

  // ── QUIET PER-TOPIC WEIGHT TAG ───────────────────────────────────────────
  function rampTagText(ramp) {
    if (ramp === 0.25) return '\u00bc';
    if (ramp === 0.5) return '\u00bd';
    if (ramp === 0.75) return '\u00be';
    if (ramp === 1) return 'Full';
    return '';
  }
  var rampCache = { pid: null, lens: null, at: 0, map: null };
  function rampMapFor(pid) {
    var lens = activeLens();
    var now = Date.now();
    if (rampCache.map && rampCache.pid === pid && rampCache.lens === lens && now - rampCache.at < 1500) return rampCache.map;
    var map = null;
    try {
      var BF = window.PDXBranchFair;
      if (BF && typeof BF.topicRamps === 'function') map = BF.topicRamps(pid, lens);
    } catch (e) { map = null; }
    rampCache = { pid: pid, lens: lens, at: now, map: map };
    return map;
  }
  function syncWeightTag(leaf) {
    if (!leaf) return;
    var pid = leaf.getAttribute('data-pdxv3-pid') || profilePid();
    var key = leaf.getAttribute('data-pdxtree-issue') || '';
    var map = pid ? rampMapFor(pid) : null;
    var info = (map && key && Object.prototype.hasOwnProperty.call(map, key)) ? map[key] : null;
    var txt = info ? rampTagText(info.ramp) : '';
    var tag = leaf.querySelector('[data-pdxv3-weight]');
    if (!txt) { if (tag) tag.parentNode.removeChild(tag); return; }
    var face = leaf.querySelector('.pdxtree-face');
    var host = face || leaf;
    if (!tag) {
      tag = document.createElement('span');
      tag.className = 'pdxv3-weight';
      tag.setAttribute('data-pdxv3-weight', '1');
    }
    var n = info.actionCount;
    var ex = execOnly(pid);
    var noun = ex ? (n === 1 ? 'action' : 'actions') : (n === 1 ? 'vote' : 'votes');
    var label = (typeof n === 'number' && n > 0)
      ? ('Counts as ' + txt + ' of a topic: ' + n + ' ' + noun + ' behind it')
      : ('Counts as ' + txt + ' of a topic');
    if (tag.textContent !== txt) tag.textContent = txt;
    if (tag.getAttribute('title') !== label) { tag.setAttribute('title', label); tag.setAttribute('aria-label', label); }
    tag.setAttribute('data-ramp', String(info.ramp));
    var name = host.querySelector ? host.querySelector(':scope > .pdxtree-name') : null;
    if (name) {
      if (name.nextElementSibling !== tag) name.insertAdjacentElement('afterend', tag);
    } else if (tag.parentNode !== host) {
      host.appendChild(tag);
    }
  }

  function headerHtml(pid) {
    var lens = ensureValidLens(pid);
    var lr = headerLensRead(pid, lens);
    var c = lr.counts;
    if (!c) return '';
    var fig = headerFigure(pid, lens);
    var tracked = +c.shown || +c.total || 0;
    var stated = +c.stated || 0;
    var tested = +c.tested || 0;
    var scorable = +c.scorable || 0;
    if (!tracked) return '';
    var statedOnly = Math.max(0, stated - tested);
    var voteOnly = Math.max(0, tracked - stated);
    var actionTotal = tested + voteOnly;
    // ACTION tile headline = the actual action / vote count for the active lens,
    // the same number the lens tab up top prints (All / Focused / Multi-Topic).
    // actionTotal stays the count of topics those actions touch ("across N topics").
    var lensActionN = null;
    try {
      var lcA = lensCounts(pid);
      if (lcA) {
        var lkA = (lens === 'focused' || lens === 'bundled') ? lens : 'all';
        if (governorLenses(pid)) { var gA = window.PDXVotingRecord.governorLensCounts(pid); var gF = window.PDXVotingRecord.governorLensFlags(lens); if (gA && gF) { lcA = Object.assign({}, lcA, { govSelected: (gF.signed ? gA.signed : 0) + (gF.ordered ? gA.ordered : 0) + (gF.board ? gA.board : 0) }); lkA = 'govSelected'; } }
        if (typeof lcA[lkA] === 'number') lensActionN = lcA[lkA];
      }
    } catch (e) { lensActionN = null; }
    if (lensActionN === null) {
      try {
        var eaA = window.EXEC_ACTIONS && window.EXEC_ACTIONS[pid];
        if (execOnly(pid) && (!lens || lens === 'all') && eaA && eaA.length) lensActionN = eaA.length;
      } catch (e) {}
    }
    if (lensActionN === null) lensActionN = actionTotal;
    var topicWordA = actionTotal === 1 ? ' topic' : ' topics';
    var counts = lr.chips;
    var tierCounts = lr.tierChips;
    var tone = TONE[verdictTone(fig.pct, fig.word)];
    var chips = '';
    if (tierCounts && typeof window._pdxHeadlineVerdict === 'function') {
      // Five-tier chips, one per tier, each in that tier's own colour.
      var tierChip = function (pct, key) {
        var h = window._pdxHeadlineVerdict(pct);
        return '<span class="pdxv3-tier pdxv3-tier-' + h.tier + '" style="color:' + h.color + '">' + (+tierCounts[key] || 0) + ' ' + esc(h.label) + '</span>';
      };
      chips = '<div class="pdxv3-chips pdxv3-tier-chips">' +
        tierChip(100, 'backed_up') + tierChip(75, 'mostly_backed') + tierChip(60, 'mixed') +
        tierChip(40, 'mostly_contradicts') + tierChip(10, 'contradicted') +
      '</div>';
    } else if (counts) {
      chips = '<div class="pdxv3-chips">' +
        '<span class="g">' + (+counts.consistent || 0) + ' Backed up</span>' +
        '<span class="y">' + (+counts.mixed || 0) + ' Mixed record</span>' +
        '<span class="r">' + (+counts.contradicts || 0) + ' Says one thing, does another</span>' +
      '</div>';
    }
    var pctTxt = fig.pct === null ? '—' : (Math.round(fig.pct * 10) / 10) + '%';
    var word = fig.word || (fig.pct === null ? 'Building' : '');
    if (typeof fig.pct === 'number' && typeof window._pdxHeadlineVerdict === 'function' &&
        /^(Backed up|Mostly backs it up|Mixed record|Mostly contradicts|Says one thing, does another|Backs it up|Backed it up|Contradicted|Mixed|Cuts both ways)$/.test(word)) {
      var figTier = window._pdxHeadlineVerdict(fig.pct);
      if (figTier) word = figTier.label;
    }
    var exM = execOnly(pid);
    // Math line speaks in topics: tested stated stances + stated stances with no
    // action yet + topics with an action but no stated stance = tracked topics.
    var math = tracked + ' tracked topics = ' + tested + ' stated ' + (tested === 1 ? 'stance' : 'stances') + ' tested + ' +
      statedOnly + ' stated with no ' + (exM ? 'action' : 'vote') + ' yet + ' + voteOnly + (exM ? ' with action but no stance. ' : ' with vote but no stance. ') +
      actionTotal + (exM ? ' topics with actions = ' : ' topics with votes = ') + tested + ' tested + ' + voteOnly + ' without stance.';
    var snap = readLensSnapshot(pid);
    var siteN = sitewideIssueCount(tracked);
    var exH = execOnly(pid);
    var activeLensLabel = governorLenses(pid) && /^gov_/.test(lens || '') ? governorShowingSummary(window.PDXVotingRecord.governorLensFlags(lens)).title + ' Score' : executiveLenses(pid) ? (lens === 'bundled' ? 'Bills Signed or Vetoed Score' : 'All Actions Score') : lens === 'focused' ? 'Focused Score' : (lens === 'bundled' ? (exH ? 'Multi-Topic Score' : 'Omnibus Score') : (exH ? 'All Actions Score' : 'All Votes Score'));
    return '' +
      '<div class="pdxv3-hm-h"><span class="pdxv3-hm-k">Word vs Action · how the score is built</span>' + scorePopoverHtml(pid, snap) + '<span class="pdxv3-hm-by">by topic</span></div>' +
      lensControlsHtml(pid, lens) +
      '<div class="pdxv3-hm-top">' +
        '<div class="pdxv3-hm-site"><span class="ico" aria-hidden="true">🌳</span>PolitiDex tracks <b>' + siteN + '</b> issues</div>' +
        '<button type="button" class="pdxv3-hm-tot" data-pdxv3-jump="pdxsec-stancetree" aria-label="PolitiDex tracks ' + siteN + ' issues; ' + stated + ' stated ' + (stated === 1 ? 'stance' : 'stances') + ', ' + tested + ' weighed, ' + tracked + ' on file for this profile — open All Issues by Topic">' +
        '<b>' + stated + '</b><span class="t">Stated ' + (stated === 1 ? 'Stance' : 'Stances') + '<br>' + tested + ' weighed</span></button>' +
      '</div>' +
      '<svg class="pdxv3-down" viewBox="0 0 350 16" aria-hidden="true"><path d="M175 0 V10"/><path d="M170 6 L175 12 L180 6"/></svg>' +
      '<div class="pdxv3-stage" style="--v3-vc:' + tone.c + ';--v3-vc2:' + tone.c2 + ';--v3-vbg:' + tone.bg + ';">' +
        scaleSvg(fig.pct, tested, lensActionN) +
        '<button type="button" class="pdxv3-pivot pdxv3-pivot-hero" data-pdxv3-jump="pdxsec-wordaction" style="border-color:' + tone.b + ';" aria-label="Word vs Action: ' + esc(pctTxt + (word ? ' · ' + word : '')) + ' — open the Word vs Action section">' +
          '<span class="k">Word vs Action · ' + esc(activeLensLabel) + '</span>' +
          '<span class="v"><span class="p">' + esc(pctTxt) + '</span>' + (word ? '<span class="c">· ' + esc(word) + '</span>' : '') + '</span>' +
          '<span class="cue">See breakdown <span aria-hidden="true">↓</span></span>' +
        '</button>' +
      '</div>' +
      ((window.PDXStanceTimeline && window.PDXStanceTimeline.counterHtml(pid)) ? '<div class="pdxtl-counter-line">' + window.PDXStanceTimeline.counterHtml(pid) + '</div>' : '') +
      '<svg class="pdxv3-branch" viewBox="0 0 350 32" aria-hidden="true">' +
        '<path class="w" d="M62 1 V24"/><path class="w" d="M56 18 L62 26 L68 18"/>' +
        '<path class="a" d="M288 1 V24"/><path class="a" d="M282 18 L288 26 L294 18"/>' +
        '<path class="mid" d="M175 7 V25"/><path class="mid" d="M170 12 L175 6 L180 12"/><path class="mid" d="M170 20 L175 26 L180 20"/>' +
      '</svg>' +
      '<div class="pdxv3-bottom">' +
        '<button type="button" class="pdxv3-tile pdxv3-word" data-pdxv3-locker="' + esc(pid) + '" data-pdxv3-kind="word" aria-label="Word: ' + tested + ' stated ' + (tested === 1 ? 'stance' : 'stances') + ' tested — open these stated words in the Evidence Locker">' +
          '<span class="hd"><span class="ci" aria-hidden="true">✒️</span>Word</span>' +
          '<span class="big">' + tested + '</span>' +
          '<span class="sm">of ' + stated + ' stated ' + (stated === 1 ? 'stance' : 'stances') + '</span>' +
          '<span class="sm">tested</span>' +
          '<span class="btn">🧩 Evidence &amp; Sources</span>' +
        '</button>' +
        '<button type="button" class="pdxv3-mid" data-pdxv3-jump="pdxsec-wordaction" aria-label="Word vs Action — open the Word vs Action section">' +
          '<span class="l">Word vs Action</span>' +
          chips +
        '</button>' +
        (exH
        ? '<button type="button" class="pdxv3-tile pdxv3-action" data-pdxv3-locker="' + esc(pid) + '" data-pdxv3-kind="action" aria-label="Action: ' + lensActionN + ' executive actions across ' + actionTotal + topicWordA + ' — open these actions in the Evidence Locker">' +
          '<span class="hd"><span class="ci" aria-hidden="true">✒️</span>Action</span>' +
          '<span class="big">' + lensActionN + '</span>' +
          '<span class="sm">' + (lensActionN === 1 ? 'Action' : 'Actions') + '</span>' +
          '<span class="sm">across ' + actionTotal + topicWordA + '</span>' +
          '<span class="btn">✒️ All Actions</span>' +
        '</button>'
        : '<button type="button" class="pdxv3-tile pdxv3-action" data-pdxv3-locker="' + esc(pid) + '" data-pdxv3-kind="action" aria-label="Action: ' + lensActionN + ' votes across ' + actionTotal + topicWordA + ' — open these votes in the Evidence Locker">' +
          '<span class="hd"><span class="ci" aria-hidden="true">🗳️</span>Action</span>' +
          '<span class="big">' + lensActionN + '</span>' +
          '<span class="sm">' + (lensActionN === 1 ? 'Vote' : 'Votes') + '</span>' +
          '<span class="sm">across ' + actionTotal + topicWordA + '</span>' +
          '<span class="btn">🏛 All Votes</span>' +
        '</button>') +
      // On a phone the WORD and ACTION boxes sit side by side with the score
      // summary under them; these two arrows carry the eye down from each box
      // into that score. Hidden on wider screens, where the score sits between them.
      '<svg class="pdxv3-flow" viewBox="0 0 350 26" aria-hidden="true" focusable="false">' +
        '<path class="w" d="M88 1 V19"/><path class="w" d="M82 13 L88 21 L94 13"/>' +
        '<path class="a" d="M262 1 V19"/><path class="a" d="M256 13 L262 21 L268 13"/>' +
      '</svg>' +
      '</div>' +
      '<p class="pdxv3-math"><b>Math:</b> ' + esc(math) + '</p>' +
      // The Omnibus / Multi-Topic callout sits BELOW the scoreboard so switching
      // lenses never pushes the scale and the Word / Action boxes down.
      omnibusCalloutHtml(pid, lens, snap);
  }


  // ── HOLD THE COUNTS UNTIL THE LIVE STANCES HAVE LANDED ────────────────────
  // The header's "N Stated Stances / N weighed" pill and the WORD tile count
  // curated cards plus the Evidence Locker's promoted stances plus the promoted
  // pipeline cards (/api/stated-positions). On a slow phone the curated cards
  // alone paint first (Banks: 8 stated / 5 weighed), the Locker then lifts
  // stated to 61, and the pipeline cards lift weighed to 48 — the counts flip
  // two or three times while the page loads. Hold the counts behind a clean
  // loading state until both live reads have finished, one way or the other
  // (cards, empty, error). A read that never finishes is released by
  // COUNTS_HOLD_MAX_MS so the header never stays on the loading state.
  var COUNTS_HOLD_MAX_MS = 30000;
  var _countsHoldStart = 0, _countsHoldGaveUp = false, _countsHoldTimer = null;
  var _lockerDone = {}, _lockerAsked = {};
  function lockerSettled(pid) {
    var L = window.PDXProfileLocker;
    // profile-locker.js is injected by stance-tree.js; until it is here the
    // Locker's promoted stances cannot be on file yet.
    if (!L || typeof L.loadFor !== 'function') {
      // Only the person document injects profile-locker.js. When a profile is
      // painted as a modal fallback on another document, the Locker never
      // arrives, so there is nothing of its to wait for.
      try { if (window.__PDX_PERSON_DOC !== true && !window.__pdxLockerLoad) return true; } catch (e) {}
      return false;
    }
    var k = String(pid);
    if (_lockerDone[k]) return true;
    if (!_lockerAsked[k]) {
      _lockerAsked[k] = true;
      var done = function () { _lockerDone[k] = true; try { schedule(); } catch (e) {} };
      try { Promise.resolve(L.loadFor(pid)).then(done, done); } catch (e) { _lockerDone[k] = true; }
    }
    return !!_lockerDone[k];
  }
  function pipelineStancesSettled() {
    var P = window.PDXPipelineStances;
    if (!P || typeof P.settled !== 'function') return false;
    if (!P.settled() && typeof P.load === 'function') { try { P.load(); } catch (e) {} }
    return !!P.settled();
  }
  function countsStillLoading(pid) {
    try {
      if (_countsHoldGaveUp) return false;
      if (typeof fetch !== 'function') return false;
      var l = lockerSettled(pid);
      var p = pipelineStancesSettled();
      if (l && p) return false;
      if (!_countsHoldStart) _countsHoldStart = Date.now();
      if (Date.now() - _countsHoldStart >= COUNTS_HOLD_MAX_MS) { _countsHoldGaveUp = true; return false; }
      if (!_countsHoldTimer) {
        _countsHoldTimer = setTimeout(function () {
          _countsHoldTimer = null;
          _countsHoldGaveUp = true;
          try { schedule(); } catch (e) {}
        }, Math.max(0, COUNTS_HOLD_MAX_MS - (Date.now() - _countsHoldStart)));
      }
      return true;
    } catch (e) { return false; }
  }
  function loadingHeaderHtml() {
    return '' +
      '<div class="pdxv3-hm-h"><span class="pdxv3-hm-k">Word vs Action · how the score is built</span><span class="pdxv3-hm-by">by topic</span></div>' +
      '<div class="pdxv3-hm-loading" role="status" aria-live="polite">' +
        '<span class="pdxv3-hm-loading-dot" aria-hidden="true"></span>Loading stated stances and voting record…' +
      '</div>';
  }

  function mountHeader() {
    var hero = document.querySelector('.profile-hero');
    if (!hero || !hero.parentNode) return;
    var pid = profilePid();
    if (!pid) return;
    try { applyProfileDefaultLens(pid); } catch (e) {}
    var html = '';
    try { html = countsStillLoading(pid) ? loadingHeaderHtml() : headerHtml(pid); } catch (e) { html = ''; }
    // The header box lives inside the letterhead grid (row 8: under the photo,
    // name, seat and the Sponsored bills quick-glance bar, above "On this page").
    var box = hero.querySelector('.pdxv3-hm') || hero.parentNode.querySelector(':scope > .pdxv3-hm');
    if (!html) {
      if (hero.classList) hero.classList.remove('pdxv3-wva-promoted');
      if (box) box.parentNode.removeChild(box);
      return;
    }
    if (!box) {
      box = document.createElement('section');
      box.className = 'pdxv3-hm';
      box.setAttribute('aria-label', 'Word vs Action — how the score is built');
    }
    if (box.parentNode !== hero) hero.appendChild(box);
    if (hero.classList) hero.classList.add('pdxv3-wva-promoted');
    box.setAttribute('data-pdxv3-lens', activeLens());
    if (box.getAttribute('data-pdxv3-sig') !== html) {
      // Keep the moved Money / Spotlight chips alive across a re-render.
      var keepStrip = box.querySelector(':scope > .pdxv3-topchips');
      if (keepStrip) box.removeChild(keepStrip);
      box.innerHTML = html;
      if (keepStrip) box.appendChild(keepStrip);
      box.setAttribute('data-pdxv3-sig', html);
    }
    if (scorePopPinned) { try { setScorePop(box.querySelector('[data-pdxv3-scorepop-wrap]'), true); } catch (e) {} }
    if (execInfoPinned) { try { setExecInfo(box.querySelector('[data-pdxv3-execinfo]'), true); } catch (e) {} }
    try { placeTopChips(hero, box); } catch (e) {}
  }

  // Money chips (FEC raised + AIPAC Tracker) live in their own self-contained
  // CAMPAIGN FINANCE console module directly below the Word vs Action card.
  // The chips are the letterhead's own nodes (moved, not copied, so live
  // repaints keep working). The Spotlight tile stays in the "On this page"
  // panel below Campaign Finance (see below).
  // Placement below the card is done by grid-row in wva-lens.css: the hero is a
  // grid, and an auto-placed full-width item drops into the first free row
  // (row 6, between the Bills pill and the card) whatever the DOM order.
  function placeTopChips(hero, box) {
    var fin = hero.querySelector(':scope > .pdxv3-finance-mod');
    if (!fin) {
      fin = document.createElement('section');
      fin.className = 'pdxv3-finance-mod';
      fin.setAttribute('aria-label', 'Campaign Finance');
      fin.innerHTML =
        '<span class="pdxv3-finance-brk" aria-hidden="true"></span>' +
        '<div class="pdxv3-finance-hd">' +
          '<span class="pdxv3-finance-eyebrow">Campaign Finance</span>' +
          '<span class="pdxv3-finance-rule" aria-hidden="true"></span>' +
        '</div>' +
        '<div class="pdxv3-finance-chips" role="group" aria-label="Campaign finance figures"></div>' +
        '<div class="pdxv3-finance-meter" hidden>' +
          '<div class="pdxv3-finance-meter-lbl"><span>Accepted share of raised</span><span class="pdxv3-finance-meter-pct"></span></div>' +
          '<div class="pdxv3-finance-meter-track" aria-hidden="true"><span class="pdxv3-finance-meter-fill"></span></div>' +
        '</div>';
    }
    var finAnchor = box;
    if (box.nextElementSibling && box.nextElementSibling.classList && box.nextElementSibling.classList.contains('pdxmvv-hdr-wrap')) {
      finAnchor = box.nextElementSibling;
    }
    if (fin.parentNode !== hero || finAnchor.nextElementSibling !== fin) {
      hero.insertBefore(fin, finAnchor.nextSibling);
    }
    var finChips = fin.querySelector('.pdxv3-finance-chips');
    var money = hero.querySelectorAll('.profile-meta .pdx-mchip-host, .pdxv3-topchips .pdx-mchip-host');
    // Only move a chip that is not already in the finance module: re-appending a
    // chip that is already there is still a DOM mutation, and that mutation woke
    // the page observer, which mounted the header again, forever.
    for (var i = 0; i < money.length; i++) if (money[i].parentNode !== finChips) finChips.appendChild(money[i]);
    fin.hidden = !finChips.children.length;
    try { paintFinanceMeter(fin, finChips); } catch (e) {}

    // Spotlight: the "In the news" Spotlight tile stays in the "On this page"
    // panel, which sits directly below the Campaign Finance module. It is not
    // moved out: the panel's own tap handler lives on the panel, and the panel
    // repaints rebuild its contents, so a tile moved into the Word vs Action
    // card lost its tap and left a stale copy behind on every repaint (the
    // duplicate "Spotlight" chips). wva-lens.css shows it there as the chip.
    var strips = hero.querySelectorAll('.pdxv3-topchips');
    for (var s = 0; s < strips.length; s++) {
      var stale = strips[s].querySelectorAll('[data-pdx-guide="spotlight-modal-section"]');
      for (var k = 0; k < stale.length; k++) stale[k].parentNode.removeChild(stale[k]);
      if (!strips[s].children.length) strips[s].parentNode.removeChild(strips[s]);
    }
  }


  // "$2.68M raised" / "$354,151 accepted" / "$1.2B" -> dollars, or null.
  function financeAmount(txt) {
    var m = /\$\s*([0-9][0-9,]*(?:\.[0-9]+)?)\s*([KMB])?/i.exec(String(txt || ''));
    if (!m) return null;
    var n = parseFloat(m[1].replace(/,/g, ''));
    if (!isFinite(n)) return null;
    var u = (m[2] || '').toUpperCase();
    return n * (u === 'B' ? 1e9 : u === 'M' ? 1e6 : u === 'K' ? 1e3 : 1);
  }
  // Proportion bar: accepted (AIPAC / PAC tracker) as a share of FEC raised.
  // Only drawn when both figures parse and raised is above zero.
  function paintFinanceMeter(fin, chips) {
    var meter = fin.querySelector('.pdxv3-finance-meter');
    if (!meter) return;
    var raisedEl = chips.querySelector('[data-pdx-fec-chip] .pdx-mchip-fig');
    var accEl = chips.querySelector('[data-pdx-atk-host] .pdx-mchip-fig, [data-pdx-atk-chip] .pdx-mchip-fig');
    var raised = raisedEl ? financeAmount(raisedEl.textContent) : null;
    var acc = accEl ? financeAmount(accEl.textContent) : null;
    if (!(raised > 0) || acc === null || !(acc >= 0)) {
      meter.hidden = true;
      fin.classList.remove('has-meter');
      return;
    }
    var share = acc / raised;
    var pct = Math.min(100, share * 100);
    var label = share > 1 ? '>100%' : (pct < 1 && pct > 0 ? '<1%' : Math.round(pct) + '%');
    var fill = meter.querySelector('.pdxv3-finance-meter-fill');
    var pctEl = meter.querySelector('.pdxv3-finance-meter-pct');
    if (fill) fill.style.width = Math.max(pct, pct > 0 ? 1.5 : 0).toFixed(2) + '%';
    if (pctEl) pctEl.textContent = label;
    meter.hidden = false;
    meter.setAttribute('role', 'img');
    meter.setAttribute('aria-label', 'Accepted amount is ' + label + ' of the amount raised');
    fin.classList.add('has-meter');
  }

  // ── 2. COMPACT SIDE-BY-SIDE STANCE CARDS ─────────────────────────────────
  function stanceCards(pid, key) {
    var out = [];
    try {
      var S = window.ISSUE_STANCE_DATA || {};
      var arr = S[pid] || [];
      for (var i = 0; i < arr.length; i++) if (arr[i] && arr[i].issueKey === key) out.push(arr[i]);
    } catch (e) {}
    return out;
  }
  function stanceSources(pid, key) {
    var seen = {}, out = [];
    stanceCards(pid, key).forEach(function (c) {
      var list = [];
      if (c.source && (c.source.url || c.source.label)) list.push({ label: c.source.label, url: c.source.url, excerpt: c.text });
      (c.sources || []).forEach(function (s) { if (s) list.push({ label: s.label, url: s.link || s.url, excerpt: s.excerpt }); });
      list.forEach(function (s) {
        var k = String(s.url || s.label || '');
        if (!k || seen[k]) return;
        seen[k] = 1;
        out.push(s);
      });
    });
    return out;
  }
  function sideCls(k) {
    k = String(k || '').toLowerCase();
    if (k === 'support' || k === 'supports') return 'g';
    if (k === 'oppose' || k === 'opposes') return 'r';
    if (k === 'mixed' || k === 'split') return 'y';
    return 'n';
  }
  function recordSide(rec) {
    if (!rec || !rec.onRecord) return { label: 'No record yet', cls: 'n' };
    var tone = rec.tone;
    if (rec.state === 'scored' || rec.state === 'direction') {
      if (tone === 'support') return { label: 'Supports', cls: 'g' };
      if (tone === 'oppose') return { label: 'Opposes', cls: 'r' };
      if (tone === 'split' || tone === 'mixed') return { label: 'Split', cls: 'y' };
    }
    return { label: rec.label || 'On file', cls: 'n' };
  }
  function verdictOf(lf) {
    var rec = lf && lf.record;
    if (rec && rec.state === 'scored') {
      var lab = rec.label || '';
      // Five-tier topic words: "Mostly backs it up" is green, "Mixed record" gold,
      // "Mostly contradicts" and "Says one thing, does another" red.
      var cls = /backed/i.test(lab) ? 'g' : (/contradict/i.test(lab) || /says one thing/i.test(lab)) ? 'r' : /mixed/i.test(lab) ? 'y' : 'n';
      var ico = cls === 'g' ? '✓ ' : cls === 'r' ? '✕ ' : cls === 'y' ? '~ ' : '';
      return { text: ico + lab, pct: typeof rec.pct === 'number' ? rec.pct : null, cls: cls,
        leg: cls === 'g' ? '#6fdc9a' : cls === 'r' ? '#f08a7a' : cls === 'y' ? '#f5c842' : '#9fb4d4' };
    }
    var txt = lf && lf.patternOnly ? 'Pattern only'
      : (rec && rec.onRecord ? (rec.label || 'On file')
      : (lf && lf.said && lf.said.stated ? 'Not tested yet' : 'On file'));
    return { text: txt, pct: null, cls: 'n', leg: '#9fb4d4' };
  }
  function depthText(rec) {
    if (!rec || !rec.onRecord) return '';
    var d = rec.depth || '';
    if (rec.docs && !rec.single) {
      var noun = /vote/i.test(d) ? (rec.docs === 1 ? 'bill' : 'bills') : (rec.docs === 1 ? 'bill/order' : 'bills & orders');
      d += ' on ' + rec.docs + ' ' + noun;
    } else if (rec.single) {
      d += ' · 1 bill/order';
    }
    return d;
  }

  function sourcesHtml(leaf, pid, key) {
    var lockers = leaf.querySelectorAll(':scope > .pdxtree-locker');
    var srcs = stanceSources(pid, key);
    var n = lockers.length + srcs.length;
    var html = '<div class="pdxv3-gh">Stance sources' + (n ? ' · ' + n : '') + '</div>';
    if (!n) {
      html += '<div class="pdxv3-empty">' + (leaf.getAttribute('data-pdxtree-said') !== 'none' ? 'Stated position on file.' : 'No stated position on file.') + '</div>';
    }
    srcs.forEach(function (s) {
      var url = /^https?:\/\//.test(String(s.url || '')) ? s.url : '';
      var ex = String(s.excerpt || '').trim();
      if (ex.length > 180) ex = ex.slice(0, 177).replace(/\s+\S*$/, '') + '…';
      html += '<div class="pdxv3-src-item">' +
        (ex ? '<span class="qt">' + esc(ex) + '</span>' : '') +
        (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label || 'Source') + ' ↗</a>'
             : '<span class="sl">' + esc(s.label || '') + '</span>') +
      '</div>';
    });
    return { html: html, lockers: lockers };
  }

  // ADVANCED / AGAINST / NEUTRAL on each mapped action or vote, read from the
  // same per-act direction the ledger's Advances / Cuts against chip counts.
  function dirBadge(CS, d) {
    var dir = '';
    try { dir = (CS && typeof CS.dossierActDir === 'function') ? (CS.dossierActDir(d) || '') : ''; } catch (e) { dir = ''; }
    if (d && d.held) dir = '';
    var word = dir === 'advances' ? 'Advanced' : dir === 'opposes' ? 'Against' : 'Neutral';
    var cls = dir === 'advances' ? 'adv' : dir === 'opposes' ? 'agn' : 'neu';
    var ico = dir === 'advances' ? '\u25b2 ' : dir === 'opposes' ? '\u25bc ' : '';
    return '<span class="pdxv3-dir ' + cls + '" data-pdxv3-dir="' + (dir || 'neutral') + '">' + ico + word + '</span>';
  }

  function votesHtml(pid, key) {
    var CS = window.PDXConsistency;
    var items = [];
    try { items = (CS && typeof CS.dossierItems === 'function' ? CS.dossierItems(pid, key) : []) || []; } catch (e) { items = []; }
    var exV = execOnly(pid);
    var html = '<div class="pdxv3-gh">' + (exV ? 'Mapped actions' : 'Mapped votes') + (items.length ? ' · ' + items.length : '') + '</div>';
    if (!items.length) return html + '<div class="pdxv3-empty">' + (activeLens() !== 'all' ? (exV ? 'No mapped actions in this lens.' : 'No mapped votes in this lens.') : (exV ? 'No mapped executive actions on file yet.' : 'No mapped votes or formal actions on file yet.')) + '</div>';
    items.forEach(function (d) {
      var v = { word: '', cls: 'o' };
      try { v = CS.dossierActVote(d) || v; } catch (e) {}
      var no = d.billNum || d.ident || '';
      var url = /^https?:\/\//.test(String(d.url || d.sourceUrl || '')) ? (d.url || d.sourceUrl) : '';
      html += '<div class="pdxv3-vote">' +
        '<span class="no">' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(no) + '</a>' : esc(no)) + '</span>' +
        '<span class="bt">' + esc(String(d.title || '').trim()) + (d.held ? ' <span class="held">(not scored)</span>' : '') + '</span>' +
        '<span class="vt ' + esc(v.cls || 'o') + '">' + esc(v.word || '') + '</span>' +
        dirBadge(CS, d) +
        (function () {
          var VRb = window.PDXVotingRecord;
          var exb = VRb && typeof VRb.boardEntryExplanation === 'function' ? VRb.boardEntryExplanation(d.item || d) : '';
          return exb ? '<span class="pdx-board-explanation" data-pdx-board-explanation="1">' + esc(exb) + '</span>' : '';
        })() +
      '</div>';
    });
    return html;
  }

  function toggleLabel(open, tail) {
    return '<span class="cv" aria-hidden="true">' + (open ? '▾' : '▸') + '</span> ' +
      (open ? 'Hide sources &amp; ' + (execOnly(profilePid()) ? 'actions' : 'votes') : 'Sources &amp; ' + (execOnly(profilePid()) ? 'actions' : 'votes')) + (tail ? ' · ' + esc(tail) : '');
  }

  function cardHtml(leaf, pid, key, lf) {
    var exC = execOnly(pid);
    var said = lf.said || {};
    var stated = !!said.stated;
    var saidLabel = lf.baseline ? (lf.baseline.word || 'From the record') : (stated ? (said.label || '') : 'Nothing stated');
    var saidCls = lf.baseline ? 'n' : (stated ? sideCls(said.key) : 'n');
    var rs = recordSide(lf.record);
    var vd = verdictOf(lf);
    var depth = depthText(lf.record);
    var srcN = stanceSources(pid, key).length + leaf.querySelectorAll(':scope > .pdxtree-locker').length;
    var rec = lf.record;
    var tail = depth || (rec && rec.onRecord ? 'record on file' : 'sources & record');
    var open = !!OPEN[pid + '|' + key];
    var expanded = !!EXPANDED[pid + '|' + key] || open;
    var ex = open ? 'true' : 'false';
    var expAttr = expanded ? 'true' : 'false';
    var sumSaidLabel = (!lf.baseline && stated && saidLabel && !/^stated\b/i.test(saidLabel))
      ? ('Stated ' + saidLabel.charAt(0).toLowerCase() + saidLabel.slice(1))
      : saidLabel;
    var sumVoteInfo = '';
    if (rec && rec.onRecord) {
      var mDepth = /\b(\d+)\s+(vote|action|bill)/i.exec(String(rec.depth || ''));
      var nActs = mDepth ? parseInt(mDepth[1], 10) : 0;
      var actNoun = mDepth ? mDepth[2].toLowerCase() : (exC ? 'action' : 'vote');
      if (vd.pct !== null && nActs > 0) {
        var nAligned = Math.round((vd.pct / 100) * nActs);
        sumVoteInfo = nAligned + '/' + nActs + ' ' + actNoun + (nActs === 1 ? '' : 's');
      } else if (nActs > 0) {
        sumVoteInfo = nActs + ' ' + actNoun + (nActs === 1 ? '' : 's');
      }
    }
    var sumShortVerdict = rec && rec.label ? String(rec.label).replace(/^[✓✕~]\s*/, '') : '';
    var sumPctHtml = vd.pct !== null
      ? '<span class="pdxv3-sum-pct ' + vd.cls + '">' +
          esc((sumShortVerdict ? sumShortVerdict + ' · ' : '') + vd.pct + '%' + (sumVoteInfo ? ' (' + sumVoteInfo + ')' : '')) +
        '</span>'
      : '<span class="pdxv3-sum-pct ' + vd.cls + '">' +
          esc(vd.text + (sumVoteInfo ? ' · ' + sumVoteInfo : '')) +
        '</span>';
    return { open: open, expanded: expanded, tail: tail, html:
      '<button type="button" class="pdxv3-summary" data-pdxv3-expand="1" aria-expanded="' + expAttr + '">' +
        '<span class="pdxv3-sum-pills">' +
          '<span class="pdxv3-sp ' + saidCls + '">' + esc(sumSaidLabel) + '</span>' +
          sumPctHtml +
        '</span>' +
        '<span class="pdxv3-sum-chev" aria-hidden="true">' + (expanded ? '▾' : '▸') + '</span>' +
      '</button>' +
      '<div class="pdxv3-body">' +
      '<div class="pdxv3-split">' +
        '<div class="pdxv3-col l">' +
          '<div class="pdxv3-lab">✒️ What they say</div>' +
          '<div><span class="pdxv3-sp ' + saidCls + '">' + esc(saidLabel) + '</span></div>' +
          '<div class="pdxv3-q">' + esc(lf.baseline ? 'Baseline from the record' : stated ? (lf.promoted ? 'Stated in the Evidence Locker.' : 'Stated position on file.') : 'No stated position on file.') + '</div>' +
          '<button type="button" class="pdxv3-proof" data-compass-target="profile-evidence" data-pdxv3-toggle="sources" aria-expanded="' + ex + '">See proof' +
            (srcN ? '<span class="src">' + srcN + ' source' + (srcN === 1 ? '' : 's') + '</span>' : '') + '</button>' +
          '<div class="pdxv3-srcs" data-pdxv3-srcs="1"></div>' +
        '</div>' +
        '<div class="pdxv3-col r">' +
          '<div class="pdxv3-lab">' + (exC ? '✒️ What the actions did' : '🗳️ What the votes did') + '</div>' +
          '<div><span class="pdxv3-sp ' + rs.cls + '">' + esc(rs.label) + '</span></div>' +
          (depth ? '<div class="pdxv3-vs"><b>' + esc(depth) + '</b></div>' : '<div class="pdxv3-vs">' + esc(rec && rec.onRecord ? 'On file' : 'No formal record yet') + '</div>') +
          '<button type="button" class="pdxv3-proof pdxv3-votesbtn" data-pdxv3-toggle="votes" aria-expanded="' + ex + '"' +
            ' aria-label="' + (exC ? 'See actions: ' : 'See votes: ') + esc((rec && rec.counts) || depth || (exC ? 'mapped actions' : 'mapped votes')) + '">' +
            '<span class="vl">' + (exC ? 'See actions' : 'See votes') + '</span>' +
                        ((rec && rec.counts) ? '<span class="src">' + esc(rec.counts) + '</span>' : (depth ? '<span class="src">' + esc(depth) + '</span>' : '')) +
          '</button>' +
          '<div class="pdxv3-votes" data-pdxv3-votes="1"></div>' +
        '</div>' +
      '</div>' +
      '<svg class="pdxv3-legs" viewBox="0 0 345 24" preserveAspectRatio="none" aria-hidden="true" style="--v3-leg:' + vd.leg + '">' +
        '<path class="ln" d="M86 0 C86 13, 172 9, 172 17"/><path class="ln" d="M259 0 C259 13, 172 9, 172 17"/>' +
        '<path class="ar" d="M172 24 L166 16.5 L178 16.5 Z"/></svg>' +
      '<div class="pdxv3-vw"><button type="button" class="pdxv3-verdict ' + vd.cls + '" data-pdxv3-toggle="both" aria-expanded="' + ex + '">' +
        '<span class="k">Word vs Action</span><span aria-hidden="true">·</span><span>' + esc(vd.text) + '</span>' +
        (vd.pct !== null ? '<span class="pc">' + esc(vd.pct) + '%</span>' : '') + '</button></div>' +
      '</div>' };
  }

  function fillDetails(leaf, pid, key) {
    var srcBox = leaf.querySelector('[data-pdxv3-srcs]');
    if (srcBox && !srcBox.getAttribute('data-pdxv3-filled')) {
      var s = sourcesHtml(leaf, pid, key);
      srcBox.innerHTML = s.html;
      Array.prototype.forEach.call(s.lockers, function (l) { srcBox.appendChild(l); });
      srcBox.setAttribute('data-pdxv3-filled', '1');
    } else if (srcBox) {
      var late = leaf.querySelectorAll(':scope > .pdxtree-locker');
      Array.prototype.forEach.call(late, function (l) { srcBox.appendChild(l); });
    }
    var vBox = leaf.querySelector('[data-pdxv3-votes]');
    if (vBox && !vBox.getAttribute('data-pdxv3-filled')) {
      vBox.innerHTML = votesHtml(pid, key);
      vBox.setAttribute('data-pdxv3-filled', '1');
    }
  }

  function decorateLeaf(leaf) {
    if (!leaf) return;
    if (leaf.getAttribute('data-pdxv3') === '1') {
      arrangeHeader(leaf);
      try { syncWeightTag(leaf); } catch (e) {}
      fillDetails(leaf, leaf.getAttribute('data-pdxv3-pid') || '', leaf.getAttribute('data-pdxtree-issue') || '');
      return;
    }
    var key = leaf.getAttribute('data-pdxtree-issue');
    var face = leaf.querySelector(':scope > .pdxtree-face');
    var pid = (face && face.getAttribute('data-pdxtree-pid')) || profilePid();
    if (!key || !pid || !face || !window.PDXStanceTree || typeof window.PDXStanceTree.leaf !== 'function') return;
    var lf = null;
    try { lf = window.PDXStanceTree.leaf(pid, key); } catch (e) { lf = null; }
    if (!lf) return;
    var built;
    try { built = cardHtml(leaf, pid, key, lf); } catch (e) { return; }
    var card = document.createElement('div');
    card.className = 'pdxv3-card';
    card.innerHTML = built.html;
    face.insertAdjacentElement('afterend', card);
    leaf.classList.add('pdxv3-leaf');
    leaf.setAttribute('data-pdxv3', '1');
    leaf.setAttribute('data-pdxv3-pid', pid);
    arrangeHeader(leaf);
    try { syncWeightTag(leaf); } catch (e) {}
    if (built.expanded) leaf.classList.add('is-expanded');
    if (built.open) leaf.classList.add('is-open');
    fillDetails(leaf, pid, key);
  }

  function decorateAll() {
    var leaves = document.querySelectorAll('.pdxtree-leaf');
    for (var i = 0; i < leaves.length; i++) {
      try { decorateLeaf(leaves[i]); } catch (e) {}
    }
  }

  function setExpanded(leaf, expanded) {
    var pid = leaf.getAttribute('data-pdxv3-pid') || '';
    var key = leaf.getAttribute('data-pdxtree-issue') || '';
    EXPANDED[pid + '|' + key] = !!expanded;
    leaf.classList.toggle('is-expanded', !!expanded);
    var btn = leaf.querySelector('[data-pdxv3-expand]');
    if (btn) {
      btn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      var chev = btn.querySelector('.pdxv3-sum-chev');
      if (chev) chev.textContent = expanded ? '▾' : '▸';
    }
  }

  function setOpen(leaf, open, focus) {
    var pid = leaf.getAttribute('data-pdxv3-pid') || '';
    var key = leaf.getAttribute('data-pdxtree-issue') || '';
    if (open) setExpanded(leaf, true);
    OPEN[pid + '|' + key] = open;
    leaf.classList.toggle('is-open', open);
    if (open) fillDetails(leaf, pid, key);
    Array.prototype.forEach.call(leaf.querySelectorAll('[data-pdxv3-toggle]'), function (b) {
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    if (open && focus) {
      var box = leaf.querySelector(focus === 'votes' ? '[data-pdxv3-votes]' : '[data-pdxv3-srcs]');
      try { if (box && box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
    }
  }

  // 4. Header row: the issue title (dossier door), the ⓘ "what this issue covers"
  //    control and the 🏛 Issue file link share one line at the top of the card.
  function arrangeHeader(leaf) {
    var face = leaf.querySelector(':scope > .pdxtree-face');
    if (!face) return;
    var info = leaf.querySelector(':scope > .pdxis-key');
    var file = leaf.querySelector(':scope > .pdxtree-file');
    if (!info && !file) return;
    var row = leaf.querySelector(':scope > .pdxv3-head');
    if (!row) {
      row = document.createElement('div');
      row.className = 'pdxv3-head';
      face.insertAdjacentElement('beforebegin', row);
      row.appendChild(face);
    }
    if (info && info.parentNode !== row) row.appendChild(info);
    if (file && file.parentNode !== row) row.appendChild(file);
  }

  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var lk = t.closest('[data-pdxv3-locker]');
    if (lk) {
      // WORD and ACTION, on the scale and in the bottom boxes, open the Evidence
      // Locker for this profile, scoped to the active lens and to word or action.
      var rawPid = lk.getAttribute('data-pdxv3-locker') || '';
      var lpid = (rawPid && rawPid !== '1') ? rawPid : profilePid();
      var kind = lk.getAttribute('data-pdxv3-kind') || 'word';
      var lens = 'all';
      try { lens = activeLens() || 'all'; } catch (eL) { lens = 'all'; }
      if (lpid) {
        ev.preventDefault();
        try {
          var words = [];
          var actions = [];
          var VR = window.PDXVotingRecord;
          var readWords = function () {
            try {
              var rr = window.PDXWordAction && window.PDXWordAction.read ? window.PDXWordAction.read(lpid) : null;
              words = ((rr && rr.tested) || []).map(function (it) {
                return { label: it.label || it.issueKey || '', text: it.text || '', sources: it.sources || [] };
              });
            } catch (eW) { words = []; }
            try {
              var recs = VR && VR.memberRecords ? (VR.memberRecords(lpid) || []) : [];
              var exec = false;
              try { exec = typeof VR.usesExecutiveLenses === 'function' && VR.usesExecutiveLenses(lpid); } catch (eE) { exec = false; }
              if (exec && (!lens || lens === 'all' || lens === 'focused')) {
                recs = recs.filter(function (r) {
                  var n = 0;
                  try { n = VR._distinctIssueCount(r) || 0; } catch (eN) { n = 0; }
                  return n >= 1 || ((r.issues || []).length > 0);
                });
              }
              actions = recs.map(function (it) {
                return { title: it.title || '', number: it.number || '', action: it.action || it.position || '', date: it.date || '' };
              });
            } catch (eA) { actions = []; }
          };
          if (VR && typeof VR.withBillFocusLens === 'function') VR.withBillFocusLens(lens, readWords);
          else readWords();
          sessionStorage.setItem('pdx_locker_lens', JSON.stringify({ pid: lpid, lens: lens, words: words, actions: actions, ts: Date.now() }));
        } catch (eS) {}
        location.assign('/evidence?pol=' + encodeURIComponent(lpid) + '&lens=' + encodeURIComponent(lens) + '&kind=' + encodeURIComponent(kind));
        return;
      }
    }
    var j = t.closest('[data-pdxv3-jump]');
    if (j) { jump(j.getAttribute('data-pdxv3-jump')); return; }
    var expBtn = t.closest('[data-pdxv3-expand]');
    if (expBtn) {
      var expLeaf = expBtn.closest('.pdxtree-leaf');
      if (!expLeaf) return;
      ev.preventDefault();
      setExpanded(expLeaf, !expLeaf.classList.contains('is-expanded'));
      return;
    }
    var tg = t.closest('[data-pdxv3-toggle]');
    if (tg) {
      var leaf = tg.closest('.pdxtree-leaf');
      if (!leaf) return;
      ev.preventDefault();
      var kind = tg.getAttribute('data-pdxv3-toggle') || 'both';
      var isOpen = leaf.classList.contains('is-open');
      // A column trigger on an already-open card keeps it open and moves to that
      // column; tapping the same trigger again (or the verdict) closes it.
      if (isOpen && kind !== 'both' && leaf.getAttribute('data-pdxv3-last') !== kind) {
        leaf.setAttribute('data-pdxv3-last', kind);
        setOpen(leaf, true, kind);
        return;
      }
      leaf.setAttribute('data-pdxv3-last', isOpen ? '' : kind);
      setOpen(leaf, !isOpen, kind === 'both' ? '' : kind);
    }
  }, false);

  function refreshLeavesForLens() {
    var leaves = document.querySelectorAll('.pdxtree-leaf[data-pdxv3="1"]');
    for (var i = 0; i < leaves.length; i++) {
      var leaf = leaves[i];
      var pid = leaf.getAttribute('data-pdxv3-pid') || profilePid();
      var key = leaf.getAttribute('data-pdxtree-issue') || '';
      if (!pid || !key || !window.PDXStanceTree || typeof window.PDXStanceTree.leaf !== 'function') continue;
      var oldCard = leaf.querySelector(':scope > .pdxv3-card');
      if (!oldCard) continue;
      var lockers = oldCard.querySelectorAll('.pdxtree-locker');
      for (var j = 0; j < lockers.length; j++) leaf.appendChild(lockers[j]);
      var lf = null;
      try { lf = window.PDXStanceTree.leaf(pid, key); } catch (e) { lf = null; }
      if (!lf) continue;
      var built = null;
      try { built = cardHtml(leaf, pid, key, lf); } catch (e) { built = null; }
      if (!built) continue;
      oldCard.innerHTML = built.html;
      fillDetails(leaf, pid, key);
      try { arrangeHeader(leaf); syncWeightTag(leaf); } catch (e) {}
    }
  }

  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var ib = t.closest('[data-pdxv3-lens-info]');
    if (ib) {
      ev.preventDefault();
      lensExplainOpen = !lensExplainOpen;
      try { mountHeader(); } catch (e) {}
      try {
        var again = document.querySelector('[data-pdxv3-lens-info]');
        if (again && again.focus) again.focus({ preventScroll: true });
      } catch (e) {}
      return;
    }
    var oc = t.closest('[data-pdxv3-omnibus-toggle]');
    if (oc) {
      ev.preventDefault();
      omnibusCalloutOpen = !omnibusCalloutOpen;
      try { mountHeader(); } catch (e) {}
      try {
        var ocAgain = document.querySelector('[data-pdxv3-omnibus-toggle]');
        if (ocAgain && ocAgain.focus) ocAgain.focus({ preventScroll: true });
      } catch (e) {}
      return;
    }
    var tipClose = t.closest('[data-pdxv3-tip-dismiss]');
    if (tipClose) {
      ev.preventDefault();
      markFirstTipSeen();
      try { mountHeader(); } catch (e) {}
      return;
    }
    var gb = t.closest('[data-pdxv3-ghost-lens]');
    if (gb && !gb.disabled && gb.getAttribute('aria-disabled') !== 'true') {
      var targetLens = gb.getAttribute('data-pdxv3-ghost-lens');
      if (window.PDXVotingRecord && typeof window.PDXVotingRecord.setBillFocusLens === 'function') {
        ev.preventDefault();
        lensChosenByUser = true;
        markFirstTipSeen();
        var gpid = profilePid();
        var changed = window.PDXVotingRecord.setBillFocusLens(targetLens);
        if (!changed) { try { mountHeader(); } catch (e) {} }
        if (targetLens === 'bundled' || targetLens === 'all') {
          setTimeout(function () {
            try { highlightDropBills(gpid, targetLens); } catch (e) {}
            try { mountHeader(); } catch (e) {}
          }, 0);
        } else {
          activeDropHighlight = null;
          clearDropHighlights();
        }
      }
      return;
    }
    var lb = t.closest('[data-pdxv3-lens]');
    // The header box itself carries data-pdxv3-lens for styling; only the pills switch lenses.
    if (lb && lb.classList && lb.classList.contains && lb.classList.contains('pdxv3-hm')) return;
    if (!lb || lb.disabled || lb.getAttribute('aria-disabled') === 'true') return;
    var govSlice = lb.getAttribute('data-pdxv3-gov-toggle');
    if (govSlice && window.PDXVotingRecord && typeof window.PDXVotingRecord.governorLensFlags === 'function' &&
        typeof window.PDXVotingRecord.governorLensFromFlags === 'function' &&
        typeof window.PDXVotingRecord.setBillFocusLens === 'function') {
      ev.preventDefault();
      lensChosenByUser = true;
      markFirstTipSeen();
      var gcur = activeLens();
      var gflags = window.PDXVotingRecord.governorLensFlags(gcur);
      var nextFlags = { signed: !!gflags.signed, ordered: !!gflags.ordered, board: !!gflags.board };
      // Only consider slices that actually have actions so we never land on an empty set.
      var glc = lensCounts(profilePid()) || {};
      if (!(glc.signed > 0)) nextFlags.signed = false;
      if (!(glc.ordered > 0)) nextFlags.ordered = false;
      if (!(glc.board > 0)) nextFlags.board = false;
      nextFlags[govSlice] = !nextFlags[govSlice];
      // Prevent turning off the last remaining active toggle.
      if (!nextFlags.signed && !nextFlags.ordered && !nextFlags.board) {
        nextFlags[govSlice] = true;
      }
      var nextGovLens = window.PDXVotingRecord.governorLensFromFlags(nextFlags);
      var govChanged = window.PDXVotingRecord.setBillFocusLens(nextGovLens);
      if (!govChanged) { try { mountHeader(); } catch (e) {} }
      return;
    }
    var lens = lb.getAttribute('data-pdxv3-lens');
    if (window.PDXVotingRecord && typeof window.PDXVotingRecord.setBillFocusLens === 'function') {
      ev.preventDefault();
      lensChosenByUser = true;
      markFirstTipSeen();
      var deckCard = !!(lb.classList && lb.classList.contains && lb.getAttribute('data-pdxv3-deck-card') === '1');
      if (lens === 'focused') {
        activeDropHighlight = null;
        clearDropHighlights();
      }
      var didChange = window.PDXVotingRecord.setBillFocusLens(lens);
      // A peeking deck card rotated to the front: Omnibus / All Votes highlight
      // the bundled bills that pull the score away from Focused.
      if (deckCard && (lens === 'bundled' || lens === 'all')) {
        var dpid = profilePid();
        setTimeout(function () {
          try { highlightDropBills(dpid, lens); } catch (e) {}
        }, 0);
      }
      if (deckCard) {
        setTimeout(function () {
          try {
            var again = document.querySelector('[data-pdxv3-deck-card][data-pdxv3-lens="' + lens + '"]');
            if (again && again.focus) again.focus({ preventScroll: true });
          } catch (e) {}
        }, 0);
      }
      if (!didChange) { try { mountHeader(); } catch (e) {} }
    }
  }, false);

  // Popover behaviour for "How this is scored".
  function setScorePop(wrap, open) {
    if (!wrap) return;
    wrap.classList.toggle('is-open', !!open);
    var b = wrap.querySelector('[data-pdxv3-scorepop-btn]');
    if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function closeScorePops() {
    scorePopPinned = false;
    Array.prototype.forEach.call(document.querySelectorAll('[data-pdxv3-scorepop-wrap].is-open'), function (w) { setScorePop(w, false); });
  }
  function canHover() {
    try { return !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches); } catch (e) { return false; }
  }
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var btn = t.closest('[data-pdxv3-scorepop-btn]');
    if (btn) {
      ev.preventDefault();
      var wrap = btn.closest('[data-pdxv3-scorepop-wrap]');
      // A tap or click pins the popover open, even when hover or focus already
      // opened it (a mobile tap focuses the button first). A tap while pinned closes it.
      var open = !scorePopPinned;
      scorePopPinned = open;
      setScorePop(wrap, open);
      if (btn.removeAttribute) btn.removeAttribute('data-hover-opened');
      return;
    }
    if (t.closest('[data-pdxv3-scorepop]')) return;
    if (scorePopPinned || document.querySelector('[data-pdxv3-scorepop-wrap].is-open')) closeScorePops();
  }, false);
  document.addEventListener('mouseover', function (ev) {
    var t = ev.target;
    if (!t || !t.closest || !canHover()) return;
    var wrap = t.closest('[data-pdxv3-scorepop-wrap]');
    if (wrap && !wrap.classList.contains('is-open')) {
      setScorePop(wrap, true);
      var b = wrap.querySelector('[data-pdxv3-scorepop-btn]');
      if (b && !scorePopPinned) b.setAttribute('data-hover-opened', '1');
    }
  }, false);
  document.addEventListener('mouseout', function (ev) {
    var t = ev.target;
    if (!t || !t.closest || scorePopPinned) return;
    var wrap = t.closest('[data-pdxv3-scorepop-wrap]');
    if (!wrap) return;
    var to = ev.relatedTarget;
    if (to && wrap.contains && wrap.contains(to)) return;
    setScorePop(wrap, false);
    var b = wrap.querySelector('[data-pdxv3-scorepop-btn]');
    if (b && b.removeAttribute) b.removeAttribute('data-hover-opened');
  }, false);
  document.addEventListener('focusin', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var wrap = t.closest('[data-pdxv3-scorepop-wrap]');
    if (wrap) setScorePop(wrap, true);
  }, false);
  document.addEventListener('focusout', function (ev) {
    var t = ev.target;
    if (!t || !t.closest || scorePopPinned) return;
    var wrap = t.closest('[data-pdxv3-scorepop-wrap]');
    if (wrap && !(ev.relatedTarget && wrap.contains(ev.relatedTarget))) setScorePop(wrap, false);
  }, false);
  document.addEventListener('keydown', function (ev) {
    if (ev && ev.key === 'Escape') closeScorePops();
  }, false);

  // ⓘ beside the executive toggles: tap or click pins it, hover and keyboard
  // focus show it, Escape or a tap elsewhere closes it.
  var execInfoPinned = false;
  function setExecInfo(wrap, open) {
    if (!wrap || !wrap.classList) return;
    wrap.classList.toggle('is-open', !!open);
    var b = wrap.querySelector('[data-pdxv3-execinfo-btn]');
    if (b) b.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function closeExecInfo() {
    execInfoPinned = false;
    try { Array.prototype.forEach.call(document.querySelectorAll('[data-pdxv3-execinfo].is-open'), function (w) { setExecInfo(w, false); }); } catch (e) {}
  }
  function execInfoWrap(ev) {
    var t = ev && ev.target;
    return t && t.closest ? t.closest('[data-pdxv3-execinfo]') : null;
  }
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-pdxv3-execinfo-btn]')) {
      ev.preventDefault();
      execInfoPinned = !execInfoPinned;
      setExecInfo(execInfoWrap(ev), execInfoPinned);
      return;
    }
    if (t.closest('[data-pdxv3-execinfo-pop]')) return;
    closeExecInfo();
  }, false);
  document.addEventListener('mouseover', function (ev) {
    var w = execInfoWrap(ev);
    if (w && canHover()) setExecInfo(w, true);
  }, false);
  document.addEventListener('mouseout', function (ev) {
    var w = execInfoWrap(ev);
    if (!w || execInfoPinned) return;
    if (ev.relatedTarget && w.contains && w.contains(ev.relatedTarget)) return;
    setExecInfo(w, false);
  }, false);
  document.addEventListener('focusin', function (ev) {
    var w = execInfoWrap(ev);
    if (!w) return;
    // Only keyboard focus opens it, so a tap is handled once, by the click.
    var kb = true;
    try { kb = ev.target.matches(':focus-visible'); } catch (e) {}
    if (kb) setExecInfo(w, true);
  }, false);
  document.addEventListener('focusout', function (ev) {
    var w = execInfoWrap(ev);
    if (!w || execInfoPinned) return;
    if (ev.relatedTarget && w.contains && w.contains(ev.relatedTarget)) return;
    setExecInfo(w, false);
  }, false);
  // Capture phase, so Escape closes only the open popover and not the profile
  // behind it. With the popover closed, Escape is left alone.
  (window.addEventListener ? window : document).addEventListener('keydown', function (ev) {
    if (!ev || ev.key !== 'Escape') return;
    var open = null;
    try { open = document.querySelector('[data-pdxv3-execinfo].is-open'); } catch (e) {}
    closeExecInfo();
    if (!open || (open.getClientRects && !open.getClientRects().length)) return;
    if (ev.preventDefault) ev.preventDefault();
    if (ev.stopImmediatePropagation) ev.stopImmediatePropagation();
    else if (ev.stopPropagation) ev.stopPropagation();
  }, true);

  document.addEventListener('keydown', function (ev) {
    if (!ev || (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight')) return;
    var t = ev.target;
    if (!t || !t.closest) return;
    var card = t.closest('[data-pdxv3-deck-card]');
    if (!card) return;
    var deck = card.closest('.pdxv3-deck');
    if (!deck) return;
    var ring = ['all', 'focused', 'bundled'];
    var front = deck.querySelector('[data-pdxv3-deck-card][data-deck-slot="front"]');
    var cur = front ? front.getAttribute('data-pdxv3-lens') : 'focused';
    var ci = ring.indexOf(cur); if (ci < 0) ci = 1;
    for (var step = 1; step <= 2; step++) {
      var idx = ev.key === 'ArrowRight' ? (ci + step) % 3 : (ci + 3 - step) % 3;
      var next = deck.querySelector('[data-pdxv3-deck-card][data-pdxv3-lens="' + ring[idx] + '"]');
      if (next && !next.disabled && next.getAttribute('aria-disabled') !== 'true') {
        if (ev.preventDefault) ev.preventDefault();
        if (typeof next.click === 'function') next.click();
        break;
      }
    }
  }, false);

  try {
    window.addEventListener('pdx-bill-focus-changed', function () {
      try { mountHeader(); } catch (e) {}
      try { refreshLeavesForLens(); } catch (e) {}
    });
  } catch (e) {}

  var pending = 0;
  // Input signature: what the header and the decorated cards are built from.
  // A scheduled pass whose signature equals the last completed pass does nothing,
  // so DOM churn that does not change any input (other modules decorating links,
  // animations, our own writes) no longer rebuilds the Word vs Action header.
  var lastSig = null;
  var runs = 0;
  function inputSig() {
    var parts = [];
    try { parts.push(profilePid() || ''); } catch (e) { parts.push('?'); }
    try { parts.push(activeLens()); } catch (e) { parts.push('?'); }
    // Not PDXDataEpoch: withBillFocusLens bumps it on every lens read, so it
    // changes during our own pass. The record length stands in for record arrival.
    try {
      var pid0 = profilePid();
      var VR = window.PDXVotingRecord;
      var raw = VR && VR._records && pid0 ? VR._records[pid0] : null;
      parts.push('R' + (raw ? raw.length : -1));
    } catch (e) { parts.push('R?'); }
    try { parts.push(pipelineStancesSettled() ? 'p1' : 'p0'); } catch (e) { parts.push(''); }
    try { parts.push(lensChosenByUser ? 'u1' : 'u0', defaultAppliedFor || '', lensExplainOpen ? 'x1' : 'x0', omnibusCalloutOpen ? 'o1' : 'o0', scorePopPinned ? 's1' : 's0'); } catch (e) {}
    try { parts.push(_countsHoldGaveUp ? 'g1' : 'g0'); } catch (e) {}
    try { parts.push(scoreStillSettling(profilePid()) ? 'w1' : 'w0'); } catch (e) {}
    try {
      var leaves = document.querySelectorAll('.pdxtree-leaf');
      var undecorated = 0;
      for (var i = 0; i < leaves.length; i++) if (leaves[i].getAttribute('data-pdxv3') !== '1') undecorated++;
      parts.push('L' + leaves.length + '/' + undecorated);
      parts.push('H' + (document.querySelector('.profile-hero') ? 1 : 0));
      parts.push('B' + (document.querySelector('.pdxv3-hm') ? 1 : 0));
    } catch (e) {}
    return parts.join('|');
  }
  function runPass(force) {
    var sig = null;
    try { sig = inputSig(); } catch (e) { sig = null; }
    if (!force && sig !== null && sig === lastSig) return;
    runs++;
    try { mountHeader(); } catch (e) {}
    try { decorateAll(); } catch (e) {}
    // Re-read after the pass: mounting can apply the default lens or add the box.
    try { lastSig = inputSig(); } catch (e) { lastSig = null; }
  }
  function schedule() {
    if (pending) return;
    pending = setTimeout(function () {
      pending = 0;
      runPass(false);
    }, 60);
  }
  // Mutations made only inside what this module draws (its header box, finance
  // module, cards, weight tags, back-to-top button) or by the executive-action
  // link decorator inside those cards do not need a pass of their own.
  var OWN_SEL = '.pdxv3-hm, .pdxv3-finance-mod, .pdxv3-card, .pdxv3-weight, #pdx-back-top';
  function ownNode(n) {
    try {
      if (!n) return false;
      if (n.nodeType === 3) n = n.parentNode;
      if (!n || n.nodeType !== 1 || !n.closest) return false;
      return !!n.closest(OWN_SEL);
    } catch (e) { return false; }
  }
  function relevantMutations(list) {
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (!ownNode(m.target)) return true;
      for (var j = 0; j < m.addedNodes.length; j++) if (!ownNode(m.addedNodes[j]) && !(m.addedNodes[j].nodeType === 1 && m.addedNodes[j].matches && m.addedNodes[j].matches(OWN_SEL))) return true;
    }
    return false;
  }
  window.PDXCompactWva = {
    // True once the visitor tapped a Word vs Action scope pill on this profile.
    // The profile share card follows that choice; otherwise it defaults to the bills lane.
    lensChosenByUser: function (pid) {
      return !!lensChosenByUser;
    },
    refresh: function () {
      if (pending) { clearTimeout(pending); pending = 0; }
      runPass(true);
    },
    // Scheduled passes that actually rebuilt (tests).
    stats: function () { return { runs: runs, sig: lastSig }; }
  };
  function start() {
    schedule();
    try {
      new MutationObserver(function (list) {
        try { if (!relevantMutations(list)) return; } catch (e) {}
        schedule();
      }).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    try {
      var resched = function () { try { schedule(); } catch (e) {} };
      window.addEventListener('pdx-stated-positions', resched);
      window.addEventListener('pdx-pipeline-timeout', resched);
      document.addEventListener('pdx-locker-items', resched);
      window.addEventListener('pdx-brief-timeout', resched);
      document.addEventListener('pdx-stated-positions', resched);
    } catch (e) {}
    // Safety net for inputs that change without a DOM mutation or event (data
    // landing in memory). It only reads the cheap signature unless an input
    // changed, and stops once the page has settled.
    var n = 0;
    var iv = setInterval(function () {
      try { if (inputSig() !== lastSig) schedule(); } catch (e) { schedule(); }
      if (++n > 40) clearInterval(iv);
    }, 750);
  }
  // ── BACK TO TOP ──────────────────────────────────────────────────────────
  // A small floating "↑ Top" on profile pages once the reader scrolls down
  // (> 400px). Bottom-left so it never covers the Compass dock (bottom-right).
  var BACK_TOP_AT = 400;
  function isProfilePage() {
    try {
      if (/^\/p\//.test(location.pathname)) return true;
      return !!document.querySelector('.profile-hero');
    } catch (e) { return false; }
  }
  function setupBackToTop() {
    try {
      if (!document.body || document.getElementById('pdx-back-top') || !isProfilePage()) return;
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'pdx-back-top';
      btn.className = 'pdx-back-top';
      btn.setAttribute('aria-label', 'Back to top');
      btn.innerHTML = '<span aria-hidden="true">↑</span> Top';
      btn.hidden = true;
      btn.addEventListener('click', function () {
        var reduce = false;
        try { reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
        try { window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); } catch (e) { window.scrollTo(0, 0); }
      });
      document.body.appendChild(btn);
      var ticking = false;
      function sync() {
        ticking = false;
        var y = window.pageYOffset || document.documentElement.scrollTop || 0;
        btn.hidden = y <= BACK_TOP_AT;
      }
      window.addEventListener('scroll', function () {
        if (ticking) return;
        ticking = true;
        (window.requestAnimationFrame || function (f) { setTimeout(f, 50); })(sync);
      }, { passive: true });
      sync();
    } catch (e) {}
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { start(); setupBackToTop(); });
  else { start(); setupBackToTop(); }
})();
