// ─────────────────────────────────────────────────────────────────────────────
// Full politician profiles (PROFILES population)
// ─────────────────────────────────────────────────────────────────────────────
// Extracted verbatim from index.html (it began at line 22346 of the pre-split
// document) as part of the first-paint pass. Not a rewrite: the code below is
// byte-for-byte what was inline, and the <script src> that replaced it sits at
// the same position in the document, so execution order and global scope are
// unchanged. It moved out so the HTML stops carrying it on every single visit —
// external scripts are cached and V8-code-cached across loads; inline script in
// a revalidated document is re-downloaded and re-compiled every time.
// ─────────────────────────────────────────────────────────────────────────────
  // ════════════════════════════════════════════════════════════
  // FULL POLITICIAN PROFILES
    // ════════════════════════════════════════════════════════════
  // FULL POLITICIAN PROFILES (Dynamically loaded)
  // ════════════════════════════════════════════════════════════
  // PROFILES is now defined at the top of the file as an empty object
  // and dynamically populated from Firestore.

  // ── THE OFFICE THEY ARE RUNNING FOR, WHEN IT IS NOT THE ONE THEY HOLD ─────
  // Ken Paxton's file opened on "State Attorney General" and said nothing about
  // the U.S. Senate race he is the nominee in. window.CMP_CANDIDACIES
  // (cmp-data.js) is the one record of that, keyed by the person's own id; this
  // prints one line from it under the office line, and nothing for anyone the
  // table does not name. The office held stays the file's label; this says
  // running, never holding.
  window._pdxCandidacyLine = function (id) {
    var C = window.CMP_CANDIDACIES;
    var c = (C && id && Object.prototype.hasOwnProperty.call(C, id)) ? C[id] : null;
    if (!c || c.candidacyStatus !== 'active' || !/ Candidate(?: \([A-Z]{2}-(?:AL|\d+)\))?$/.test(String(c.office || ''))) return '';
    var race = String(c.office).replace(/ Candidate(?= \(|$)/, '');
    var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); };
    return '<div class="profile-running" data-pdx-candidacy="' + esc(id) + '">' +
      '<span class="profile-running-ico" aria-hidden="true">\u{1F5F3}</span>' +
      'Running for ' + esc(race) + (c.state ? ' · ' + esc(c.state) : '') +
      (c.nextElection === '2026-11-03' ? ' · Nov 3, 2026' : '') + '</div>';
  };

  // ════════════════════════════════════════════════════════════
  // ONE ACCESSOR FOR A RECORD'S SIGNATURE ISSUES
  // ────────────────────────────────────────────────────────────
  // A roster record stores this list under `issues`; Firestore-backed and
  // admin-authored records store it under `keyIssues`. Both spellings are real
  // and both are in use, so every read has to accept either. Reading only one
  // of them is why the profile's 🎯 Key Issues section rendered blank for the
  // entire static roster: all 756 CMP_DATA records carry `issues`, none carry
  // `keyIssues`, and the section gated on `p.keyIssues && p.keyIssues.length`.
  //
  // `issues` wins when both are present, matching the precedence the page shell
  // already uses (`p.issues || p.keyIssues`). Always returns an array so callers
  // can `.length` / `.map` / `.slice` without their own guard.
  // ════════════════════════════════════════════════════════════
  window._pdxKeyIssues = function (p) {
    if (!p) return [];
    if (Array.isArray(p.issues) && p.issues.length) return p.issues;
    if (Array.isArray(p.keyIssues) && p.keyIssues.length) return p.keyIssues;
    return [];
  };

  // ════════════════════════════════════════════════════════════
  // POPULATE DIR_DATA FROM PROFILES (dynamic — picks up all entries)
  // ════════════════════════════════════════════════════════════
  window._populateDirData = function() {
    // Build the public directory from the de-duplicated, stub-free view so
    // the same person never appears twice and empty placeholders are hidden.
    // (Admin tools still read raw PROFILES — see window._cleanProfiles.)
    var _dirProfiles = (typeof window._cleanProfiles === 'function')
      ? window._cleanProfiles().profiles : PROFILES;
    DIR_DATA = Object.keys(_dirProfiles).map(function(id, index) {
      var p = _dirProfiles[id];
      var officeRaw = (p.office || '').replace(/^[^A-Za-z0-9]+/, '');
      var officeKey = 'candidate';
      if (/U\.S\.\s*Senator|^Senator/i.test(officeRaw)) officeKey = 'senate';
      else if (/U\.S\.\s*Representative/i.test(officeRaw)) officeKey = 'house';
      else if (/Governor/i.test(officeRaw)) officeKey = 'governor';
      else if (/President|Secretary|Director/i.test(officeRaw)) officeKey = 'executive';
      else if (/State\s*(Senator|Rep)|Speaker|Senate\s*President/i.test(officeRaw)) officeKey = 'state';
      else if (/Mayor/i.test(officeRaw)) officeKey = 'local';
      else if (/Candidate/i.test(officeRaw)) officeKey = 'candidate';

      var typeKey = 'principle';
      if (officeKey === 'executive' || officeKey === 'governor' || officeKey === 'local') typeKey = 'executive';

      var rank = typeof p.rank === 'number' ? p.rank : parseInt(String(p.rank).replace('#', ''), 10);
      if (isNaN(rank)) rank = 900 + index;

      return {
        id: id,
        name: p.name,
        office: officeRaw,
        officeKey: officeKey,
        typeKey: typeKey,
        state: p.state,
        party: p.party,
        score: p.score != null ? p.score : null,
        rank: rank,
        tier: p.tier || 'gray',
        icon: p.icon || '🏛',
        issues: window._pdxKeyIssues(p),
        bio: p.bio || '',
        photo: p.photo || ''
      };
    });

    var countEl = document.getElementById('profile-count');
    if (countEl) countEl.textContent = DIR_DATA.length;
    if (typeof filterDirectory === 'function') filterDirectory();
  };

  // ════════════════════════════════════════════════════════════
  // DEEP-PROFILE DATA & RENDERERS
  // ────────────────────────────────────────────────────────────
  // These power the richer "Full Profile" view: a politician's stated
  // positions on the same issues used by the Alignment Tool, a People's
  // Mandate scorecard built from the signals PolitiDex already tracks, and
  // scannable voting highlights. Everything is data-driven and degrades
  // gracefully, so profiles can be filled in gradually over time — add an
  // entry to ISSUE_STANCE_DATA (or MANDATE_OVERRIDES) for a politician and
  // the new sections light up automatically. Politicians with no curated
  // data still render a useful, honest "still being documented" view.
  // ════════════════════════════════════════════════════════════

  // ── Curated issue-stance schema ──────────────────────────────────────
  // Each politician id maps to a list of positions. Every position is one
  // object with a small, stable set of fields — add or omit any optional field
  // freely and the card still renders, so coverage can grow over time without
  // ever breaking the structure. To document a new official, add their id with a
  // list of positions in exactly this shape; nothing else needs to change.
  //
  //   REQUIRED
  //     topic   : the issue name, human-readable (mirrors the Alignment Tool).
  //     pos     : 'support' | 'oppose' | 'mixed' | 'tracking' — the badge shown
  //               on the card (how they come down on THIS topic, as framed).
  //     text    : one clear, specific sentence stating their position.
  //
  //   OPTIONAL (each independently safe to leave off)
  //     icon     : emoji for the card; falls back to 🎯.
  //     detail   : a second sentence of context — the "why", the nuance, or the
  //                scope of the position. Shown under `text` in a quieter style.
  //     evidence : the concrete record behind the stance — a named vote, signed
  //                bill, or sponsored measure. Rendered with a "Record:" label.
  //     source   : { label, url } — a citation link (official site, Congress.gov,
  //                le.utah.gov, etc.) surfaced as a chip.
  //     issueKey + issueStance : the LINKAGE to the Personalized Alignment Tool.
  //                issueKey points at the exact ISSUE_MAP position; issueStance
  //                ('support' | 'oppose' | 'mixed') is whether they back THAT
  //                position. This powers the per-issue "You vs. them" comparison
  //                and is kept separate from `pos` because a card topic may be
  //                framed differently from the Alignment position (e.g. "opposes
  //                foreign aid" == supports the "America First" position). Add
  //                these two to make a stance comparable; omit them and the card
  //                still renders, it just isn't matched against a user's picks.
  //
  // Quality over quantity: a documented official should have a handful of
  // specific, sourced positions rather than many vague ones. Utah officials in
  // 2026 races are the current priority and the most fully populated below.
  // ISSUE_STANCE_DATA ships in politician-stances-core.js + politician-stances-ext.js
  // (split from the former politician-stances.js; both load via deferred <script>
  // before alignment-tool.js, so the full object is present by DOMContentLoaded)

  // Optional curated overrides for the People's Mandate scorecard (0–100).
  // Leave a principle out to let it derive automatically from tracked data.
  var MANDATE_OVERRIDES = {};

  // ── THE FUNDING-INTEGRITY SEED IS DELETED, AND THAT IS THE POINT ──────────
  // A `FINANCE_INTEGRITY` map lived here: thirteen hand-set 0-100 numbers, one
  // per flagship profile, documented as "higher = more small-donor, less
  // special-interest funded", seeding the Transparency and
  // Constituents-over-special-interests principles of the People's Mandate
  // scorecard for anyone with no filing on file.
  //   It was already unread — the display path that consumed it went when the
  // 0-100 "Constituents-First signal" was retired, and the comment here said so.
  // Unread was not good enough. It was a per-person finance GRADE, in the exact
  // shape this codebase has now deleted twice (the Accountability composite's
  // CURATED override map, then the Constituents-First ramp), sitting in the
  // shipped bundle one call site away from being a Mandate input again — and
  // FINANCE_INTEGRITY.md's own rule is that a dormant grade with a live accessor
  // is how a retired grade comes back. Thirteen numbers against a roster of 1,120
  // could not have been anything but a verdict drawn from data the site does not
  // have.
  //   What replaced it is the money lane: composition and counts from the
  // itemized filing (finance-lane.js), the letterhead's 💰 chip as the door to
  // it, and an explicit coverage line wherever there is no filing. Finance now
  // reaches Mandate, alignment, Direction Match, the formal tiers, ballot order
  // and Door 2 picks through nothing at all — asserted by the NEVER_FEEDS wall
  // and the twin-boot fence in scripts/test-finance-lane.mjs, which also holds
  // the filings index to a single owner so no module but the lane can even see a
  // filing. See FINANCE_INTEGRITY.md.

  // Best-effort emoji for a free-text key issue, pulled from the Alignment
  // Tool's ISSUE_MAP so derived stances share the same visual vocabulary.
  function _deepProfileTopicIcon(text) {
    try {
      if (typeof ISSUE_MAP === 'undefined' || !text) return '🎯';
      var low = String(text).toLowerCase();
      for (var key in ISSUE_MAP) {
        var def = ISSUE_MAP[key];
        if (!def || !def.keywords) continue;
        for (var i = 0; i < def.keywords.length; i++) {
          if (low.indexOf(def.keywords[i].toLowerCase()) !== -1) {
            return (def.label || '🎯').split(' ')[0];
          }
        }
      }
    } catch (e) {}
    return '🎯';
  }

  // Stance helpers (STANCE_ALIASES, _resolveStanceList, _polPositionMap) extracted to stance-helpers.js

  <!-- Connected-evidence + related stance helpers moved to stance-helpers.js -->

  <!-- _pdxSeatIssueBoard + "How You Compare" family moved to stance-helpers.js -->

  // ── Stance at a Glance ───────────────────────────────────────────────
  // A compact, collapsible index of every documented position a politician
  // holds — built from the SAME ISSUE_STANCE_DATA the detailed Key Issue
  // Stances cards use, so the two can never disagree. Each row pairs the issue
  // with a one-line summary of the stance and a single evidence dot answering
  // "do we have receipts on this?": green when the politician's own promises
  // and on-record items back the stance, red when they cut against it, blue
  // when mixed, amber when in progress, hollow when nothing is connected yet.
  // Tapping a row opens a small popover listing the connected Promises and
  // Spotlight items for that one issue, drawn straight from
  // window._issueEvidenceMap (no new data work). Collapsed by default so it
  // orients a visitor without crowding the profile.
  //
  // CONTENT_STYLE: every line is the individual's own stated position and
  // their own record — no party framing is introduced here.
  window._sagCtx = null;
  window._renderStanceGlance = function(id, p) {
    try {
      p = p || {};
      var stances = (typeof window._resolveStanceList === 'function') ? (window._resolveStanceList(id, p) || []) : [];
      var documented = stances.filter(function(s){ return s && s.topic; });
      // Nothing documented → step aside rather than render an empty box. The
      // Key Issue Stances section immediately below already carries the honest
      // "positions being documented / limited record" message, so stacking a
      // second empty state here would just be noise.
      if (!documented.length) return '';

      // Stash the render context so a row's tap (which only carries its index)
      // can re-resolve the politician and rebuild the evidence map on click.
      window._sagCtx = { id: id, p: p };

      function esc(s) {
        if (s == null) return '';
        if (typeof window._slEsc === 'function') return window._slEsc(s);
        return String(s).replace(/[&<>"]/g, function(c){
          return ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' })[c];
        });
      }

      var evMap = (typeof window._issueEvidenceMap === 'function') ? (window._issueEvidenceMap(id, p) || {}) : {};

      var POS_META = {
        support:  { cls:'sag-support',  ico:'✓', label:'Supports' },
        oppose:   { cls:'sag-oppose',   ico:'✗', label:'Opposes' },
        mixed:    { cls:'sag-mixed',    ico:'~', label:'Mixed' },
        tracking: { cls:'sag-tracking', ico:'…', label:'Tracking' },
        priority: { cls:'sag-tracking', ico:'★', label:'Priority' }
      };

      // The at-a-glance evidence read for one issue: does the politician's own
      // record (kept/broken promises + positive/negative on-record items) back
      // the stance, cut against it, or just exist? Hollow when nothing is tied.
      function evRead(e) {
        if (!e) return { cls:'ev-none', label:'No evidence yet', media:'' };
        var c = e.counts || {};
        var supports  = (c.promisesKept   || 0) + (c.spotlightPositive || 0);
        var against   = (c.promisesBroken || 0) + (c.spotlightNegative || 0);
        var connected = (e.promises ? e.promises.length : 0) + (e.spotlight ? e.spotlight.length : 0);
        if (!connected) return { cls:'ev-none', label:'No evidence yet', media:'' };
        var media = (e.spotlight || []).filter(function(s){ return s.media && s.media.url; }).length;
        var mediaIco = media ? '<span class="sag-ev-media" title="' + media + ' video clip' + (media === 1 ? '' : 's') + ' on record — tap to watch">▶' + (media > 1 ? ' ' + media : '') + '</span>' : '';
        var n = connected + ' linked';
        if (supports && against)  return { cls:'ev-mixed',    label:n, media:mediaIco };
        if (supports && !against) return { cls:'ev-backs',    label:n, media:mediaIco };
        if (against && !supports) return { cls:'ev-cuts',     label:n, media:mediaIco };
        return { cls:'ev-progress', label:n, media:mediaIco };
      }

      var firstNm = (p.name ? String(p.name).split(' ')[0] : 'this official');
      var domId = 'sag-' + String(id || '').replace(/[^a-z0-9_-]/gi, '');

      // Say vs. Do — the explicit verdict pill. Reads the same backs/cuts/mixed
      // signal as the old evidence dot, but states it as a verdict comparing what the
      // official SAYS (this stance) to what their own record shows. A 'mixed' stance
      // can't contradict itself, so it always reads "Mixed record". Hollow evidence →
      // no verdict pill (honest: nothing to compare yet). _sagHydrateRecord upgrades
      // this in place to the roll-call-based verdict where the voting DB has votes.
      function sagVerdict(read, pos) {
        if (!read || read.cls === 'ev-none') return null;
        if (pos === 'mixed')            return { cls:'sag-v-mixed',       ico:'~', label:'Mixed record', line:'shows a mixed record on' };
        if (read.cls === 'ev-backs')    return { cls:'sag-v-consistent',  ico:'✓', label:'Backed up',  line:'backs up' };
        if (read.cls === 'ev-cuts')     return { cls:'sag-v-contradicts', ico:'✗', label:'Says one thing, does another',  line:'cuts against' };
        if (read.cls === 'ev-mixed')    return { cls:'sag-v-mixed',       ico:'~', label:'Mixed record', line:'shows a mixed record on' };
        if (read.cls === 'ev-progress') return { cls:'sag-v-progress',    ico:'⏳', label:'In progress',  line:'is still delivering on' };
        return null;
      }

      var withEv = 0;
      var rows = documented.map(function(s, i) {
        var m = POS_META[s.pos] || POS_META.tracking;
        var e = (s.issueKey && evMap[s.issueKey]) ? evMap[s.issueKey] : null;
        var read = evRead(e);
        if (read.cls !== 'ev-none') withEv++;
        var evTitle = (read.cls === 'ev-none')
          ? 'No promises or recorded statements are tied to this position yet'
          : 'Tap to see the promises and on-record items tied to this position';
        // All-Seeing Eye — direct jump to the attached video. Rendered as a
        // prominent gold "Watch Video" pill (span, since the row is a <button>);
        // tapping it opens the clip inline and stops the row's evidence-popover.
        var _sagVid = (typeof window._pdxIssueVideo === 'function') ? window._pdxIssueVideo(id, p, s.issueKey) : null;
        var sagWatch = (_sagVid && typeof window._pdxWatchPill === 'function')
          ? window._pdxWatchPill(_sagVid, { cls: 'sag-watch' }) : '';
        // People's Mandate tie — when this position is on an issue citizens are
        // actively voting on, surface a chip that jumps to the reform. This is
        // the stance → reform leg of the thread the request asks for.
        var sagMandate = (s.issueKey && typeof window._pdxMandateChip === 'function')
          ? window._pdxMandateChip(s.issueKey, { compact: true }) : '';
        var m2 = sagVerdict(read, s.pos);
        var vdBadge = m2
          ? '<span class="sag-verdict ' + m2.cls + '" data-sag-issue="' + esc(s.issueKey || '') + '" title="Say vs. Do — whether ' + esc(firstNm) + '’s own record lines up with this stated position">' + m2.ico + ' ' + m2.label + '</span>'
          : '';
        var rowDomId = domId + '-d' + i;
        var evText = esc(s.evidence || s.detail || '');
        var srcHtml = (s.source && s.source.url)
          ? '<a class="sag-src" href="' + esc(s.source.url) + '" target="_blank" rel="noopener" onclick="event.stopPropagation();">' + esc(s.source.label || 'Source') + ' ↗</a>'
          : (s.source && s.source.label ? '<span class="sag-src">' + esc(s.source.label) + '</span>' : '');
        var c = (e && e.counts) || {};
        var tallyParts = [];
        if (c.promisesKept)    tallyParts.push('<span class="t-kept">✓ ' + c.promisesKept + ' kept</span>');
        if (c.promisesBroken)  tallyParts.push('<span class="t-broken">✗ ' + c.promisesBroken + ' broken</span>');
        if (c.promisesPending) tallyParts.push('<span class="t-pending">⏳ ' + c.promisesPending + ' pending</span>');
        if (c.spotlight)       tallyParts.push('<span>📋 ' + c.spotlight + ' on record</span>');
        var tallyHtml = tallyParts.length ? '<div class="sag-tally">' + tallyParts.join('') + '</div>' : '';
        var vdLineTxt = m2
          ? '<strong>' + esc(firstNm) + '’s own record ' + m2.line + ' this position.</strong> Weighed from their promises, on-record statements and — where available — roll-call votes.'
          : 'No promises, statements or recorded votes are tied to this position yet.';
        var evLine = (evText || srcHtml)
          ? '<div class="sag-detail-ev">' + evText + (evText && srcHtml ? ' · ' : '') + srcHtml + '</div>'
          : '';
        var detailInner =
          '<div class="sag-verdict-line ' + (m2 ? m2.cls : 'sag-v-none') + '">' + vdLineTxt + '</div>' +
          evLine +
          tallyHtml +
          '<div class="sag-votes" data-sag-votes="' + esc(s.issueKey || '') + '" data-loaded="0"></div>' +
          '<button type="button" class="sag-detail-cta" onclick="event.stopPropagation(); window._pdxOpenStanceEvidence(' + i + ')">See all evidence &amp; votes →</button>';
        return '<div class="sag-item ' + m.cls + '">' +
            '<button type="button" class="sag-row ' + m.cls + '" aria-expanded="false" onclick="window._sagToggleRow(this,' + i + ')" ' +
              'aria-label="Expand ' + esc(s.topic) + '">' +
              '<span class="sag-ico" aria-hidden="true">' + (s.icon || '🎯') + '</span>' +
              '<span class="sag-main">' +
                '<span class="sag-topic">' + esc(s.topic) + '</span>' +
                '<span class="sag-text">' + esc(s.text || '') + '</span>' +
                (sagMandate ? '<span class="sag-mandate" style="display:inline-flex;margin-top:0.3rem;">' + sagMandate + '</span>' : '') +
              '</span>' +
              '<span class="sag-meta">' +
                sagWatch +
                '<span class="sag-badge ' + m.cls + '">' + m.ico + ' ' + m.label + '</span>' +
                vdBadge +
              '</span>' +
              '<span class="sag-chev" aria-hidden="true">›</span>' +
            '</button>' +
            '<div class="sag-detail" id="' + rowDomId + '"><div class="sag-detail-inner">' + detailInner + '</div></div>' +
          '</div>';
      }).join('');

      var first = (p.name ? String(p.name).split(' ')[0] : 'this official');
      var n = documented.length;
      var domId = 'sag-' + String(id || '').replace(/[^a-z0-9_-]/gi, '');
      var countPill = n + ' position' + (n === 1 ? '' : 's') +
        (withEv ? ' · ' + withEv + ' with evidence' : '');

      // People's Mandate tie-in — the count badge sits in the header so the
      // connection is visible at a glance even while the section is collapsed,
      // and the collapsible cue inside the body lists exactly which reforms this
      // official has a position or evidence on. Both no-op to '' when nothing
      // connects, so a profile with no Mandate overlap looks exactly as before.
      var mandateBadge = (typeof window._pdxMandateCountBadge === 'function')
        ? window._pdxMandateCountBadge(id, p) : '';
      var mandateCue = (typeof window._pdxMandateProfileCue === 'function')
        ? window._pdxMandateProfileCue(id, p, { scope: 'sag' }) : '';

      // Honest caption when the record is thin — shown instead of letting a
      // one- or two-item list read as the whole story.
      var limited = (n < 3)
        ? '<div class="sag-limited"><span class="sag-limited-ico" aria-hidden="true">📋</span>' +
            '<span class="sag-limited-text">Limited position data available — showing the ' + n +
            ' position' + (n === 1 ? '' : 's') + ' documented for ' + esc(first) +
            ' so far. More are added as statements and votes are verified.</span></div>'
        : '';

      // Progressive enhancement: once this section is in the DOM, upgrade each
      // verdict pill to the authoritative roll-call verdict for members whose votes
      // are in the voting-record database. No-ops for everyone else. Runs after the
      // synchronous innerHTML insertion completes (macrotask), and is fully guarded.
      try { setTimeout(function(){ try { if (typeof window._sagHydrateRecord === 'function') window._sagHydrateRecord(id, p); } catch (e) {} }, 60); } catch (e) {}

      return '<div class="modal-section">' +
          '<button class="dd-toggle-btn" onclick="toggleDD(\'' + domId + '\')" id="btn-' + domId + '">' +
            '<div style="display:flex;align-items:center;gap:0.5rem;min-width:0;">' +
              '<span style="font-family:\'Bebas Neue\',sans-serif;font-size:1.05rem;letter-spacing:0.08em;color:#dbe6f6;">🧭 Stance at a Glance</span>' +
              '<span style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.6rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;background:rgba(159,180,212,0.12);border:1px solid rgba(159,180,212,0.2);color:#7596c0;padding:0.1rem 0.45rem;border-radius:999px;white-space:nowrap;">' + countPill + '</span>' + mandateBadge +
            '</div>' +
            '<svg class="dd-chevron w-4 h-4" fill="none" stroke="#7596c0" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>' +
          '</button>' +
          '<div class="dd-body" id="' + domId + '">' +
            '<div class="dd-inner" style="padding:0.875rem;">' +
              // Says what this section IS, in one line, before the list. It is a
              // summary index over the same stance system the full record and the
              // "Every documented position" drawer render at depth — three levels of
              // one thing, not three widgets. On a phone that framing has to be
              // explicit: the deeper levels are off-screen, so without it the list
              // reads as a standalone box that happens to mention issues.
              '<p class="sag-summary-of">The summary layer of ' + esc(first) + '’s stance record — one line per position here, the whole position at depth one tap in.</p>' +
              '<p class="sag-lead">Where ' + esc(first) + ' stands on the issues — each with a <em>Say vs. Do</em> verdict showing whether ' + esc(first) + '’s own record backs the position up. Tap any issue to expand its evidence and recorded votes.</p>' +
              mandateCue +
              limited +
              '<div class="sag-list">' + rows + '</div>' +
              '<p class="sag-foot">Say vs. Do verdict: <b style="color:#6ee7a0;">✓ Backed up</b> · <b style="color:#bef5d0;">✓ Mostly backs it up</b> · <b style="color:#f5c842;">◑ Mixed record</b> · <b style="color:#fb923c;">⚠ Mostly contradicts</b> · <b style="color:#f87171;">⚠ Says one thing, does another</b> · <b style="color:#9fb4d4;">⏳ In progress</b>. Weighed from ' + esc(first) + '’s own promises, on-record statements and — where available — roll-call votes.</p>' +
              // The way OUT of the summary and into the full record, at the bottom of
              // the summary rather than only inside an expanded row. Without it the
              // section is a dead end on a phone, which is the other half of reading
              // as a broken separate widget.
            '</div>' +
          '</div>' +
        '</div>';
    } catch (err) {
      if (window.console && console.warn) console.warn('stance glance failed', err);
      return '';
    }
  };

  // Expand/collapse one stance row's inline detail (Say vs. Do breakdown + the
  // issue's recorded votes + a link to the full evidence locker). Lazily fills the
  // recorded-votes list the first time a row is opened.
  window._sagToggleRow = function(btn, i) {
    try {
      if (!btn) return;
      var item = btn.parentNode;
      var detail = btn.nextElementSibling;
      if (!detail || String(detail.className || '').indexOf('sag-detail') === -1) {
        detail = item ? item.querySelector('.sag-detail') : null;
      }
      if (!detail) return;
      var open = btn.classList.contains('is-open');
      btn.classList.toggle('is-open', !open);
      detail.classList.toggle('is-open', !open);
      btn.setAttribute('aria-expanded', open ? 'false' : 'true');
      if (!open) {
        var votes = detail.querySelector('.sag-votes');
        if (votes && votes.getAttribute('data-loaded') === '0' && typeof window._sagFillVotes === 'function') {
          var ctx = window._sagCtx || {};
          window._sagFillVotes(votes, ctx.id, ctx.p);
        }
      }
    } catch (e) {}
  };

  // Render up to three recorded votes tagged to one issueKey into a row's detail.
  window._sagRenderVotes = function(votesEl, items, issue) {
    try {
      if (!votesEl) return;
      var esc = window._slEsc || function(s){ return String(s == null ? '' : s).replace(/[&<>"]/g, function(c){ return ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' })[c]; }); };
      var hits = (items || []).filter(function(it){
        return it && (it.issues || []).some(function(x){ return x && x.issueKey === issue; });
      });
      if (!hits.length) {
        votesEl.innerHTML = '<span class="sag-votes-empty">No recorded roll-call votes are tied to this issue yet — the receipts above come from promises and on-record statements.</span>';
        return;
      }
      hits.sort(function(a, b){ return String(b.date || '').localeCompare(String(a.date || '')); });
      var rows = hits.slice(0, 3).map(function(it){
        var pos = String(it.position || '').toLowerCase();
        var pcls = pos === 'yea' ? 'v-yea' : (pos === 'nay' ? 'v-nay' : 'v-other');
        var plabel = (it.position || (it.kind === 'position' ? 'action' : '—'));
        var yr = it.date ? (' · ' + String(it.date).slice(0, 4)) : '';
        var num = it.number ? (esc(it.number) + ' — ') : '';
        return '<div class="sag-vote"><span class="sag-vote-pos ' + pcls + '">' + esc(plabel) + '</span><span>' + num + esc(it.title || '') + yr + '</span></div>';
      }).join('');
      votesEl.innerHTML = '<div class="sag-votes-head">Recorded votes on this issue</div>' + rows;
    } catch (e) { try { votesEl.innerHTML = ''; } catch (e2) {} }
  };

  // Fill a row's recorded-votes container. Uses the in-memory cache when warm,
  // otherwise fetches the member's record once. Fully no-ops when the voting-record
  // layer or this member's votes aren't available (most local officials).
  window._sagFillVotes = function(votesEl, id, p) {
    try {
      if (!votesEl) return;
      votesEl.setAttribute('data-loaded', '1');
      var issue = votesEl.getAttribute('data-sag-votes') || '';
      var api = window.PDXVotingRecord;
      if (!issue || !api || typeof api.memberRecords !== 'function') return;
      var recs = api.memberRecords(id);
      if (recs == null && typeof api.fetchMember === 'function') {
        votesEl.innerHTML = '<span class="sag-votes-loading">Checking recorded votes…</span>';
        api.fetchMember(id, { pageSize: 100 }).then(function(data){
          try {
            if (data && data.items && typeof api.noteMember === 'function') api.noteMember(id, data.items);
            window._sagRenderVotes(votesEl, (data && data.items) || [], issue);
            if (typeof window._sagHydrateRecord === 'function') window._sagHydrateRecord(id, p);
          } catch (e) { try { votesEl.innerHTML = ''; } catch (e2) {} }
        }, function(){ try { votesEl.innerHTML = ''; } catch (e) {} });
        return;
      }
      window._sagRenderVotes(votesEl, recs || [], issue);
    } catch (e) {}
  };

  // Progressive enhancement: upgrade each row's Say-vs-Do verdict pill (and its
  // detail line) from the evidence-based reading to the authoritative roll-call
  // verdict, for members whose votes are in the voting-record database. Reuses the
  // shared say-vs-do engine (_polPositionMap + _polRecordMap). No-ops otherwise.
  window._sagHydrateRecord = function(id, p) {
    try {
      var ctx = window._sagCtx || {};
      id = id || ctx.id; p = p || ctx.p || {};
      if (!id) return;
      var domId = 'sag-' + String(id).replace(/[^a-z0-9_-]/gi, '');
      var body = document.getElementById(domId);
      if (!body) return;
      var pills = body.querySelectorAll('.sag-verdict[data-sag-issue]');
      if (!pills.length) return;
      var api = window.PDXVotingRecord;
      if (!api || typeof api.memberRecords !== 'function') return;
      var recs = api.memberRecords(id);
      if (recs == null) {
        if (!window._sagFetchedFor) window._sagFetchedFor = {};
        if (!window._sagFetchedFor[id] && typeof api.fetchMember === 'function') {
          window._sagFetchedFor[id] = 1;
          api.fetchMember(id, { pageSize: 100 }).then(function(data){
            try { if (data && data.items && typeof api.noteMember === 'function') api.noteMember(id, data.items); window._sagHydrateRecord(id, p); } catch (e) {}
          });
        }
        return;
      }
      if (!recs.length) return;
      var posMap = (typeof window._polPositionMap === 'function') ? window._polPositionMap(id, p) : null;
      var recMap = (typeof window._polRecordMap === 'function') ? window._polRecordMap(recs, posMap) : null;
      if (!recMap) return;
      var esc = window._slEsc || function(s){ return String(s == null ? '' : s); };
      var firstNm = (p && p.name) ? String(p.name).split(' ')[0] : 'This official';
      var VMAP = {
        consistent:  { cls:'sag-v-consistent',  ico:'✓', label:'Backed up',  line:'back up' },
        contradicts: { cls:'sag-v-contradicts', ico:'✗', label:'Says one thing, does another',  line:'cut against' },
        mixed:       { cls:'sag-v-mixed',       ico:'~', label:'Mixed record', line:'show a mixed record on' }
      };
      for (var k = 0; k < pills.length; k++) {
        var pill = pills[k];
        var issue = pill.getAttribute('data-sag-issue');
        var sum = issue ? recMap[issue] : null;
        if (!sum || !sum.total) continue;
        var v = VMAP[sum.netVerdict];
        if (!v) continue;
        // Five-tier word and colour from this issue's own match percentage
        // (shared ladder window._pdxHeadlineVerdict), when the summary has scores.
        var sagDen = (sum.consistentScore || 0) + (sum.contradictScore || 0);
        if (sagDen > 0 && typeof window._pdxHeadlineVerdict === 'function' && /^(consistent|contradicts|mixed)$/.test(sum.netVerdict)) {
          var sagH = window._pdxHeadlineVerdict(100 * (sum.consistentScore || 0) / sagDen);
          if (sagH) v = { cls: v.cls, ico: sagH.ico, label: sagH.label, line: v.line, color: sagH.color };
        }
        var nv = sum.total;
        pill.className = 'sag-verdict ' + v.cls;
        pill.innerHTML = v.ico + ' ' + v.label;
        if (v.color) pill.style.color = v.color;
        pill.setAttribute('title', 'Say vs. Do — measured against ' + nv + ' recorded vote' + (nv === 1 ? '' : 's') + ' on this issue');
        pill.setAttribute('data-sag-src', 'votes');
        var item = (pill.closest) ? pill.closest('.sag-item') : null;
        var line = item ? item.querySelector('.sag-verdict-line') : null;
        if (line) {
          line.className = 'sag-verdict-line ' + v.cls;
          line.innerHTML = '<strong>' + esc(firstNm) + '’s recorded votes ' + v.line + ' this position.</strong> Measured against ' + nv + ' roll-call vote' + (nv === 1 ? '' : 's') + ' tagged to this issue — expand the full locker for each one.';
        }
      }
    } catch (e) {}
  };

  // Open the per-issue evidence popover for the glance row at index `i`. Re-uses
  // the stashed render context (politician + profile) so the row markup only has
  // to carry its index, then rebuilds the connected-evidence map for that issue.
  window._pdxOpenStanceEvidence = function(i) {
    try {
      var ctx = window._sagCtx || {};
      var id = ctx.id || window._pdxCurrentProfileId;
      var p = ctx.p || (window.PROFILES && window.PROFILES[id]) || {};
      var stances = (typeof window._resolveStanceList === 'function') ? (window._resolveStanceList(id, p) || []) : [];
      var documented = stances.filter(function(s){ return s && s.topic; });
      var s = documented[i];
      if (!s) return;

      function esc(v) {
        if (v == null) return '';
        if (typeof window._slEsc === 'function') return window._slEsc(v);
        return String(v).replace(/[&<>"]/g, function(c){
          return ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' })[c];
        });
      }

      var evMap = (typeof window._issueEvidenceMap === 'function') ? (window._issueEvidenceMap(id, p) || {}) : {};
      var e = (s.issueKey && evMap[s.issueKey]) ? evMap[s.issueKey] : null;
      var first = (p.name ? String(p.name).split(' ')[0] : 'this official');

      var STANCE_META = {
        support: { cls:'sag-support', ico:'✓', label:'Supports' },
        oppose:  { cls:'sag-oppose',  ico:'✗', label:'Opposes' },
        mixed:   { cls:'sag-mixed',   ico:'~', label:'Mixed' },
        tracking:{ cls:'sag-tracking',ico:'…', label:'Tracking' },
        priority:{ cls:'sag-tracking',ico:'★', label:'Top Priority' }
      };
      var sm = STANCE_META[s.pos] || STANCE_META.tracking;

      var VERDICT = {
        kept:       { cls:'kept',       label:'Kept' },
        broken:     { cls:'broken',     label:'Broken' },
        compromise: { cls:'compromise', label:'Compromise' },
        pending:    { cls:'pending',    label:'Pending' }
      };

      function promRow(pr) {
        var v = String(pr.verdict || 'pending').toLowerCase();
        var vm = VERDICT[v] || VERDICT.pending;
        return '<div class="sag-pop-prom">' +
            '<span class="sag-pop-prom-dot ' + vm.cls + '" aria-hidden="true"></span>' +
            '<span class="sag-pop-prom-body">' + esc(pr.title) +
              '<span class="sag-pop-prom-verdict ' + vm.cls + '">· ' + vm.label + '</span>' +
            '</span>' +
          '</div>';
      }

      function spotLinks(it) {
        var links = [];
        var m = it.media || null;
        if (m && m.url) {
          var isVideo = m.type === 'video';
          var glyph, txt;
          if (isVideo) { var vk = (typeof window._slVideoKindWord === 'function') ? window._slVideoKindWord(m) : ''; glyph = '▶'; txt = 'Watch ' + (vk || '') + 'video' + (m.timestamp ? ' · ' + esc(m.timestamp) : ''); }
          else if (m.type === 'x_post')   { glyph = '𝕏'; txt = 'View post'; }
          else if (m.type === 'facebook') { glyph = '📘'; txt = 'Facebook'; }
          else if (m.type === 'audio')    { glyph = '🎧'; txt = 'Listen'; }
          else if (m.type === 'text')     { glyph = '📄'; txt = 'Read'; }
          else { glyph = '🔗'; txt = 'Open'; }
          links.push('<a href="' + esc(m.url) + '" target="_blank" rel="noopener" class="sag-pop-link' + (isVideo ? ' is-video' : '') + '">' + glyph + ' ' + txt + '</a>');
        }
        if (it.source && it.source.url && (!m || !m.url || it.source.url !== m.url)) {
          links.push('<a href="' + esc(it.source.url) + '" target="_blank" rel="noopener" class="sag-pop-link">🔗 ' + esc(it.source.label || 'Source') + '</a>');
        }
        return links.length ? '<div class="sag-pop-spot-links">' + links.join('') + '</div>' : '';
      }

      function spotRow(it) {
        var imp = it.impact === 'positive' ? { c:'positive', g:'▲' }
                : it.impact === 'negative' ? { c:'negative', g:'▼' }
                : { c:'neutral', g:'•' };
        var dateBit = it.date ? ' <span class="sag-pop-spot-date">· ' + esc(it.date) + '</span>' : '';
        return '<div class="sag-pop-spot">' +
            '<div class="sag-pop-spot-head">' +
              '<span class="sag-pop-spot-impact ' + imp.c + '" aria-hidden="true">' + imp.g + '</span>' +
              '<span class="sag-pop-spot-headline">' + esc(it.headline) + dateBit + '</span>' +
            '</div>' + spotLinks(it) +
          '</div>';
      }

      var promises = (e && e.promises) ? e.promises : [];
      var spotlight = (e && e.spotlight) ? e.spotlight : [];

      var body = '';
      body += '<div class="sag-pop-stance">' +
          '<span class="sag-badge ' + sm.cls + '">' + sm.ico + ' ' + sm.label + '</span>' +
        '</div>';
      if (s.text)   body += '<p class="sag-pop-text">' + esc(s.text) + '</p>';
      if (s.detail) body += '<p class="sag-pop-detail">' + esc(s.detail) + '</p>';
      if (s.evidence) body += '<p class="sag-pop-record"><span class="sag-pop-rlabel">Record</span>' + esc(s.evidence) + '</p>';
      if (s.source && s.source.url) {
        body += '<a href="' + esc(s.source.url) + '" target="_blank" rel="noopener" class="sag-pop-link" style="margin-bottom:0.2rem;">🔗 ' + esc(s.source.label || 'Source') + '</a>';
      }

      if (promises.length) {
        body += '<div class="sag-pop-grouph">🤝 Tracked Promises<span class="sag-pop-groupn">' + promises.length + '</span></div>';
        body += promises.map(promRow).join('');
      }
      if (spotlight.length) {
        body += '<div class="sag-pop-grouph">🔦 On Record<span class="sag-pop-groupn">' + spotlight.length + '</span></div>';
        body += spotlight.map(spotRow).join('');
      }
      if (!promises.length && !spotlight.length) {
        body += '<div class="sag-pop-empty"><span aria-hidden="true">🔍</span><span>No tracked promise or recorded statement is tied to this position yet. The stance above reflects ' + esc(first) + '’s stated position; connected evidence is added as promises and on-record items are verified and tagged to this issue.</span></div>';
      }

      // For sitting Utah legislators the full Connected Evidence section is on
      // the page — offer a one-tap jump to this issue's card there, plus a deep
      // link into the Evidence Locker pre-filtered to this official AND issue.
      // Action row at the end of the thread: stance → evidence → (promises and
      // on-record items shown above) → The People's Mandate. The Mandate jump
      // renders for ANY official whose issue is part of a reform, so the
      // stance → reform leg is one tap from the evidence itself; the in-profile +
      // Evidence Locker deep links stay scoped to sitting Utah legislators, whose
      // Connected Evidence lives on the page.
      var actions = [];
      var _mItems = (s.issueKey && typeof window._pdxMandateForIssue === 'function')
        ? window._pdxMandateForIssue(s.issueKey) : [];
      if (_mItems && _mItems.length) {
        var jsMk = String(s.issueKey == null ? '' : s.issueKey).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
        actions.push('<button type="button" class="sag-pop-jump is-mandate" ' +
          'onclick="window._pdxCloseStanceEvidence();window._pdxMandateFocus&&window._pdxMandateFocus(\'' + jsMk + '\');" ' +
          'title="' + esc('See the People’s Mandate reform' + (_mItems.length > 1 ? 's' : '') + ' this position connects to') +
          '">📜 See on The People’s Mandate ↗</button>');
      }
      if ((promises.length || spotlight.length) && s.issueKey &&
          typeof window._pdxEvAnchor === 'function') {
        var anchor = window._pdxEvAnchor(id, s.issueKey);
        actions.push('<button type="button" class="sag-pop-jump" onclick="window._pdxCloseStanceEvidence();window._pdxJumpEvidence&&window._pdxJumpEvidence(\'' + anchor + '\');">🧩 See in profile ↓</button>');
        if (spotlight.length) {
          var jsId = String(id == null ? '' : id).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          var jsIk = String(s.issueKey == null ? '' : s.issueKey).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          actions.push('<button type="button" class="sag-pop-jump is-locker" onclick="window._pdxCloseStanceEvidence();window._pdxOpenEvidenceLocker&&window._pdxOpenEvidenceLocker({pol:\'' + jsId + '\',issue:\'' + jsIk + '\'});">📚 View in the Digital Library ↗</button>');
        }
      }
      var jump = actions.length ? '<div class="sag-pop-actions">' + actions.join('') + '</div>' : '';

      body += jump;
      body += '<p class="sag-pop-foot">Built only from ' + esc(first) + '’s own documented position, tracked promises and Spotlight items on this issue — never their party’s record.</p>';

      var sheet = '<div class="sag-pop" role="dialog" aria-modal="true" aria-label="Evidence for ' + esc(s.topic) + '">' +
          '<div class="sag-pop-head">' +
            '<span class="sag-pop-ico" aria-hidden="true">' + (s.icon || '🎯') + '</span>' +
            '<div class="sag-pop-titlewrap">' +
              '<div class="sag-pop-eyebrow">' + esc(first) + '’s position</div>' +
              '<div class="sag-pop-title">' + esc(s.topic) + '</div>' +
              ((s.issueKey && typeof window._pdxMandateChip === 'function')
                ? (function(){ var mc = window._pdxMandateChip(s.issueKey, {}); return mc ? '<div style="margin-top:0.35rem;">' + mc + '</div>' : ''; })()
                : '') +
            '</div>' +
            '<button class="sag-pop-x" onclick="window._pdxCloseStanceEvidence()" aria-label="Close">✕</button>' +
          '</div>' + body +
        '</div>';

      var overlay = document.getElementById('sag-pop-overlay');
      if (!overlay) return;
      overlay.innerHTML = sheet;
      overlay.style.display = 'flex';
    } catch (err) {
      if (window.console && console.warn) console.warn('stance evidence popover failed', err);
    }
  };

  window._pdxCloseStanceEvidence = function() {
    var overlay = document.getElementById('sag-pop-overlay');
    if (!overlay) return;
    overlay.style.display = 'none';
    overlay.innerHTML = '';
  };

  // Key Issue Stances — clear, scannable positions on specific issues.
  window._renderIssueStances = function(id, p) {
    p = p || {};
    var stances = _resolveStanceList(id, p);
    var derived = false;
    // A 2026 candidate (or any not-yet-seated challenger) has no voting record to
    // build documented stances from. When we fall back to their key issues we
    // reframe the section as the priorities they are campaigning on — an honest,
    // intentional read — rather than positions that are merely "being researched."
    var _is2026Cand = (typeof window._pdx2026Candidate === 'function') && window._pdx2026Candidate(p);
    var _isCandidate = _is2026Cand ||
      ((typeof window._pdxOfficeStatus === 'function') && window._pdxOfficeStatus(p) === 'candidate') ||
      /candidat|challenger|nominee|running/i.test(((p.office || '') + ' ' + (p.state || '')));
    var _firstName = (p.name ? String(p.name).split(' ')[0] : 'this candidate');
    // ── THE FORMAL FILE, READ ONCE ──────────────────────────────────────────
    // Three strings below used to describe a member with no sourced quote as a
    // person we were "still documenting". On a candidate that is true. On a
    // sitting member with twenty issues of roll call already printed further
    // down the same page it is not: the thing being documented is our stance
    // research, and saying otherwise hands the reader an emptiness that the
    // record beneath it contradicts. So the derived branch asks the formal
    // index how deep the file is before it picks its words.
    //
    // DEPTH AND CHARACTERISATION ONLY, AND ONLY AT SECTION LEVEL. The curated
    // key-issue list is free text — "2020 Election Denial", not an ISSUE_MAP
    // key — so there is no honest way to bind THIS card to THAT pattern, and a
    // fuzzy match would print one issue's votes under another issue's heading.
    // The record therefore speaks about the file as a whole and the per-card
    // line says what it can: we have no quote, and a vote is not a quote.
    var _fpiShapeES = null;
    try {
      var _FPIES = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
      if (_FPIES && typeof _FPIES.shape === 'function') _fpiShapeES = _FPIES.shape(id);
    } catch (e) { _fpiShapeES = null; }
    var _formalES = (_fpiShapeES && _fpiShapeES.issues) ? _fpiShapeES.issues : 0;
    var _formalNounES = (_formalES === 1) ? 'issue' : 'issues';
    if (!stances || !stances.length) {
      // Fall back to the politician's tracked key issues so the section is
      // still informative. For a sitting official the position is flagged as
      // not-yet-documented; for a candidate it is presented as a stated priority.
      var ki = window._pdxKeyIssues(p).slice(0, 6);
      if (!ki.length) {
        // No documented stances AND no tagged issues. For a complete
        // officeholder record we still deliberately omit the section to avoid
        // noise. But for a 2026 candidate, or any thin / early-record profile,
        // we render a clean, intentional empty state instead of vanishing — so
        // the profile reads as honestly in-progress rather than broken, the
        // thin-record notice's "positions below" hint always has something to
        // land on, and the visitor is still pointed to the Alignment Tool as a
        // way to judge them on values right now.
        var _depthES = (typeof window._pdxRecordDepth === 'function') ? window._pdxRecordDepth(p) : 'full';
        if (!_isCandidate && _depthES === 'full') return '';
        // A candidacy that has CONCLUDED (eliminated at convention, withdrew,
        // or lost) with no published platform is a closed book, not a work in
        // progress. Saying positions are "being added" would imply more is
        // coming when nothing is — so we tell that story honestly instead.
        var _candStatusES = String(p.candidacyStatus || p.status || '').toLowerCase();
        var _lostPrimaryES = (_candStatusES === 'eliminated_primary' || _candStatusES === 'lost_primary');
        var _inactiveES = (_lostPrimaryES || _candStatusES === 'eliminated' || _candStatusES === 'withdrew' ||
          _candStatusES === 'withdrawn' || _candStatusES === 'lost' || _candStatusES === 'defeated' ||
          _candStatusES === 'suspended' || _candStatusES === 'conceded');
        var _esTitle, _esIco, _esHead, _esSub;
        if (_isCandidate && _inactiveES) {
          var _esVerb = _lostPrimaryES
            ? 'lost the primary and is not advancing to the general election'
            : (_candStatusES === 'withdrew' || _candStatusES === 'withdrawn' || _candStatusES === 'suspended')
              ? 'withdrew before the ballot was set' : 'did not advance past the nominating stage';
          _esTitle = '🎯 Key Issue Stances';
          _esIco   = '📋';
          _esHead  = 'Limited record — no published platform';
          _esSub   = _firstName + ' ' + _esVerb + ' and published no policy platform, so positions are intentionally left out here rather than invented. This profile is kept honest and thin on purpose — you can still compare your own values to the broader field with the Alignment Tool.';
        } else if (_isCandidate) {
          _esTitle = '🎯 Top Priorities';
          _esIco   = '🗳️';
          _esHead  = 'Campaign priorities being added';
          _esSub   = 'As a ' + (_is2026Cand ? '2026 candidate' : 'candidate') + ', ' + _firstName + ' does not yet have a voting record. We are gathering their stated priorities from public campaign materials and will add detailed positions and sources as they are published — until then, you can still compare ' + _firstName + ' to your own values with the Alignment Tool.';
        } else if (_formalES) {
          // Not an empty profile — a profile with a record and no quote. Lead
          // with the file, then name the gap as ours, then keep the lane wall:
          // a pattern of votes is not a stated position and is not scored.
          _esTitle = '🎯 Key Issue Stances';
          _esIco   = '🏛';
          _esHead  = _formalES + ' ' + _formalNounES + ' of formal record on file';
          _esSub   = _firstName + '’s votes and formal actions are set out in full further down this profile' +
            ((_fpiShapeES && _fpiShapeES.characterised)
              ? ', and the record reads clearly enough to characterize on ' + _fpiShapeES.characterised + ' of them'
              : '') +
            '. What we do not yet hold is a position stated in their own words, so there is nothing here for that record to be tested against — a pattern of votes is not a stated position, and it does not enter Direction Match. The gap is in our stance research, not in their record.';
        } else {
          _esTitle = '🎯 Key Issue Stances';
          _esIco   = '🧭';
          _esHead  = 'Stated positions being documented';
          _esSub   = 'Detailed positions for ' + _firstName + ' are still being documented and will be added as public statements and votes are verified. In the meantime, you can compare ' + _firstName + ' to your own values with the Alignment Tool.';
        }
        return '<div class="modal-section">' +
          '<div class="modal-section-title" style="justify-content:space-between;">' +
            '<span style="display:inline-flex;align-items:center;gap:0.45rem;min-width:0;">' + _esTitle + '</span>' +
          '</div>' +
          '<div class="pdx-empty-state">' +
            '<div class="pdx-empty-ico">' + _esIco + '</div>' +
            '<div class="pdx-empty-title">' + _esHead + '</div>' +
            '<div class="pdx-empty-sub">' + _esSub + '</div>' +
            // Quiet on-ramp: a profile with no documented record yet is exactly
            // where the community can help. Skipped for concluded candidacies
            // (a closed book, where suggesting more would be misleading).
            ((!_inactiveES && typeof window._pdxSuggestCueHtml === 'function')
              ? ('<div style="margin-top:0.85rem;">' + window._pdxSuggestCueHtml(p.name, { label: _formalES
                    ? 'Know somewhere they stated a position in their own words? Help us source it'
                    : 'Several issues still have no record. Help build it' }) + '</div>')
              : '') +
          '</div>' +
        '</div>';
      }
      derived = true;
      stances = ki.map(function(issue) {
        return { topic: issue, icon: _deepProfileTopicIcon(issue),
          pos: _isCandidate ? 'priority' : 'tracking',
          text: _isCandidate
            ? ('A core priority of ' + _firstName + '\'s campaign. Detailed positions are added as the campaign publishes statements and, once in office, a voting record begins.')
            : (_formalES
              ? ('No position from ' + _firstName + ' on this in their own words yet — their formal record is on file below. A pattern of votes is not a stated position, and is not in Direction Match.')
              : 'A detailed position is being researched and will be added as statements and votes are verified.') };
      });
    }
    var _derivedCand = derived && _isCandidate;
    // NOTE (Phase 1 consolidation): the old local `posMeta` stance→badge map
    // (support/oppose/mixed/tracking/priority → cls/sc/ico/label) has been
    // retired. Key Issue Stances now speaks the canonical four-state language
    // from the shared window.PDXStance helper (the same one Who Stands Where
    // uses), so the per-row pill, colours, and labels live in one place. The
    // only card-local mapping left is canonical-key → left-border tint (`_sc`
    // in renderCard), which reuses the existing sc-* CSS — no new colours.
    // "Researching"/tracking folds into "No Clear Position"; "Top Priority" is
    // kept as a separate emphasis marker (a star), never a stance colour.

    // Category metadata mirrors the Alignment Tool's groupings so stances slot
    // under the same human-readable headers a visitor already knows.
    var CAT_META = {
      gov:{icon:'💰',label:'Taxes & Government'}, econ:{icon:'📈',label:'Economy & Jobs'},
      housing:{icon:'🏠',label:'Housing & Cost of Living'}, infra:{icon:'🚧',label:'Infrastructure & Transportation'},
      land:{icon:'🏔',label:'Public Lands & Energy'},
      enviro:{icon:'💧',label:'Water & Environment'}, dc:{icon:'🖥',label:'Data Centers & Growth'}, immig:{icon:'🛡',label:'Immigration'},
      guns:{icon:'🔫',label:'Gun Policy'}, justice:{icon:'👮',label:'Criminal Justice & Safety'},
      foreign:{icon:'🦅',label:'Foreign Policy & Defense'}, health:{icon:'🏥',label:'Healthcare'},
      edu:{icon:'🎓',label:'Education'}, family:{icon:'🧸',label:'Family, Children & Work'},
      repro:{icon:'🕊',label:'Abortion & Reproductive Rights'},
      rights:{icon:'🏳️‍🌈',label:'Civil Rights & LGBTQ+'}, tech:{icon:'🚀',label:'Technology & Privacy'},
      democracy:{icon:'🗳',label:'Elections & Democracy'}, reform:{icon:'⏳',label:'Government Reform'},
      other:{icon:'🎯',label:'Other Issues'}
    };
    var CAT_ORDER = ['gov','econ','housing','infra','land','enviro','dc','immig','guns','justice','foreign','health','edu','family','repro','rights','tech','democracy','reform','other'];
    function _stanceCat(s) {
      if (s.cat && CAT_META[s.cat]) return s.cat;
      if (s.issueKey && typeof ISSUE_MAP !== 'undefined' && ISSUE_MAP[s.issueKey] && ISSUE_MAP[s.issueKey].cat) return ISSUE_MAP[s.issueKey].cat;
      return 'other';
    }

    function renderCard(s) {
      // ── Canonical stance pill (single source of truth) ───────────────────
      // Lead the row with the exact calm pill Who Stands Where uses, via the
      // shared window.PDXStance helper. The underlying data (issueStance / pos)
      // is untouched — we only resolve it to one of the four canonical states.
      //   • "priority" is a candidate placeholder, not a real position: strip
      //     the fake pos so it folds into "No Clear Position" (its underlying
      //     issueStance still wins if one is on record).
      //   • "tracking"/"Researching" already aliases to "No Clear Position".
      // Top Priority survives as a separate emphasis star (below), never a
      // stance colour.
      var _placeholderPriority = (s.pos === 'priority');
      var _isPriority = _placeholderPriority || window.PDXStance.isTopPriority(s);
      var _stanceKey = window.PDXStance.resolveStance(_placeholderPriority ? { issueStance: s.issueStance } : s);
      var _stancePill = window.PDXStance.stancePill(_stanceKey);
      // On a DERIVED row for a sitting member with a formal file, "No Clear
      // Position" is the wrong sentence in the wrong direction: nothing about
      // their position is unclear to them, we simply have not sourced a quote.
      // Same canonical state, same colour, same markup — one word swapped, and
      // only here. The four-state vocabulary is untouched for every surface
      // that reads a real stance, which is why this is built from stanceState()
      // rather than by adding a fifth state to PDXStance.
      if (derived && !_isCandidate && _formalES) {
        var _noneState = window.PDXStance.stanceState('none');
        _stancePill = '<span class="pdxis-stance pdxis-stance-' + _noneState.cls + '"' +
          ' title="We have not sourced a position from this official on this issue in their own words">' +
          '<span class="pdxis-stance-dot" aria-hidden="true"></span>' +
          '<span class="pdxis-stance-k">Stance</span>No stance on file</span>';
      }
      // Canonical key → the card's existing left-border tint, so the card edge
      // stays in the pill's colour family. Reuses sc-* CSS — no new colours.
      var _sc = ({ supported:'sc-support', opposed:'sc-oppose', mixed:'sc-mixed', none:'sc-tracking' })[_stanceKey] || 'sc-tracking';
      // ── Evidence Locker bridge ────────────────────────────────────────────
      // Tie this documented position to the actual receipts. The count is drawn
      // straight from the loaded Locker index (the same "N items" the Locker's
      // own stance rows show), and the whole card becomes a one-tap drill-in,
      // filtered to this politician + issue. Offered only for genuinely
      // documented stances that carry an issueKey AND have real evidence on
      // record, so a card never points a visitor at an empty file.
      var _evAttrs = '', _evCue = '', _evCls = '', _depthPill = '';
      if (!derived && s.issueKey) {
        var _eAttr = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); };
        var _ec = (typeof window._pdxEvidenceIssueCountsForPerson === 'function') ? window._pdxEvidenceIssueCountsForPerson(id) : null;
        var _en = _ec ? (_ec[s.issueKey] || 0) : null;
        var _lockable = (_en !== null) ? (_en > 0)
          : !!(typeof window._pdxHasLocker === 'function' && window._pdxHasLocker(id));
        if (_lockable) {
          _evCls = ' is-evclick';
          _evAttrs = ' role="button" tabindex="0"' +
            ' data-ev-pol="' + _eAttr(id) + '" data-ev-issue="' + _eAttr(s.issueKey) + '"' +
            ' onclick="window._pdxStanceCardOpen(this,event)"' +
            ' onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();window._pdxStanceCardOpen(this,event);}"' +
            ' title="Open the Evidence Locker — ' + _eAttr((p && p.name) ? p.name : 'this official') + ' on ' + _eAttr(s.topic || s.issueKey) + '"';
          _evCue = '<div class="stance-ev-cue"><span class="stance-ev-cue-ico" aria-hidden="true">📂</span>' +
            (_en !== null && _en > 0
              ? ('See the <strong>' + _en + '</strong> evidence item' + (_en === 1 ? '' : 's'))
              : 'See the evidence') +
            '<span class="stance-ev-cue-go">in the Locker ↗</span></div>';
          // Compact Evidence-depth pill — count + strength tier for THIS position,
          // pulled from the same loaded library index. Sits high on the card so the
          // depth of the curated record behind the stance is scannable at a glance.
          _depthPill = (typeof window._pdxEvidenceDepthPill === 'function')
            ? window._pdxEvidenceDepthPill(id, s.issueKey, { format: 'receipts' }) : '';
        }
      }
      // Shared vote + comment row, keyed by a stable issue target id, so each
      // documented stance carries the community's discussion natively. Only
      // shown for genuinely documented positions — not the derived "researching"
      // placeholders, which carry no stance worth voting on yet.
      var voteRow = '';
      if (!derived && typeof window._pdxSpotlightEngageHTML === 'function') {
        var _vtIssue = window._pdxVoteTargetId('issue', id, (s.issueKey || s.topic || ''));
        voteRow = window._pdxSpotlightEngageHTML(_vtIssue, 'this position');
      } else if (!derived && typeof window._pdxVoteControlHTML === 'function') {
        var _vtIssue2 = window._pdxVoteTargetId('issue', id, (s.issueKey || s.topic || ''));
        voteRow = window._pdxVoteControlHTML(_vtIssue2, 'this position');
      }
      // Optional second line of context — the "why" or scope behind the stance.
      var det = s.detail ? '<p style="font-size:0.74rem;color:#7e98bc;line-height:1.6;margin:0.35rem 0 0;">' + s.detail + '</p>' : '';
      var ev = s.evidence ? '<div style="font-size:0.7rem;color:#7596c0;line-height:1.5;margin-top:0.4rem;"><span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.55rem;letter-spacing:0.08em;text-transform:uppercase;color:#4e72a0;">Record:</span> ' + s.evidence + '</div>' : '';
      var src = s.source && s.source.url ? '<a href="' + s.source.url + '" target="_blank" rel="noopener" class="dd-source-chip" onclick="event.stopPropagation();">🔗 ' + s.source.label + '</a>' : '';
      var evTypePill = (typeof window._pdxEvidenceTypePill === 'function') ? window._pdxEvidenceTypePill(s) : '';
      // "Share image": this stated position as a picture (share-links.js; renderer loads on tap).
      var _shareBtn = (!derived && s.text && window.PDXShareLinks && typeof window.PDXShareLinks.recordImageButtonHtml === 'function')
        ? window.PDXShareLinks.recordImageButtonHtml('stance', {
            topic: s.topic, issueKey: s.issueKey, issueStance: s.issueStance || s.pos, text: s.text, evidence: s.evidence,
            source: s.source ? { label: s.source.label, url: s.source.url } : null,
            evidenceType: (typeof window._pdxEvidenceType === 'function' ? window._pdxEvidenceType(s) : null) || undefined,
            date: s.date || undefined,
            sources: Array.isArray(s.sources) ? s.sources.slice(0, 3).map(function (x) { return { label: x.label, date: x.date, link: x.link, excerpt: x.excerpt }; }) : undefined,
            whatItDoes: (s.whatItDoes || s.whatItDoesParts) ? { text: s.whatItDoes && s.whatItDoes.text, line: s.whatItDoes && s.whatItDoes.line, parts: (s.whatItDoes && s.whatItDoes.parts) || s.whatItDoesParts, source: s.whatItDoes && s.whatItDoes.source ? { label: s.whatItDoes.source.label, url: s.whatItDoes.source.url, date: s.whatItDoes.source.date, cite: s.whatItDoes.source.cite } : undefined } : undefined
          }, id, { name: p && p.name, office: p && p.office }) : '';
      // If the visitor selected the matching Alignment Tool position, tag the card
      // with their own view + a colored match indicator — the at-a-glance linkage.
      var youPill = '';
      if (s.issueKey && typeof _alignIssues !== 'undefined' && _alignIssues && _alignIssues.has(s.issueKey)) {
        var intensity = (typeof _alignIntensity !== 'undefined' && _alignIntensity[s.issueKey]) || 'support';
        var verdict = (typeof _issueVerdict === 'function') ? _issueVerdict(intensity, s.issueStance || s.pos || 'mixed') : 'partial';
        var vm = _CMP_VERDICT_META[verdict] || _CMP_VERDICT_META.partial;
        var youIM = (typeof _userIntensityMeta === 'function') ? _userIntensityMeta(intensity) : { label: _userStanceLabel(intensity), sub: _userStanceLabel(intensity) };
        youPill = '<span class="stance-you ' + vm.cls + '">' + vm.ico + ' ' + vm.full + ' · ' + (youIM.sub || ('You: ' + youIM.label)) + '</span>';
      }
      var _famTok = (s.issueKey && window.PDXIssueColors && typeof window.PDXIssueColors.getIssueColor === 'function') ? window.PDXIssueColors.getIssueColor(s.issueKey) : null;
      var _topicInk = (_famTok && _famTok.color) || 'white';
      var _famName = '';
      try {
        var _im = window.ISSUE_MAP && s.issueKey && window.ISSUE_MAP[s.issueKey];
        if (_im && _im.label) _famName = String(_im.label).replace(/[\u200d\ufe0f\u2600-\u27bf]|[\ud83c-\ud83e][\udc00-\udfff]/g, '').replace(/\s+/g, ' ').trim();
      } catch (e) { _famName = ''; }
      var _famHtml = (_famName && s.topic && _famName.toLowerCase() !== String(s.topic).toLowerCase())
        ? '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:600;font-size:0.68rem;color:#8ea4c6;letter-spacing:0.04em;margin-left:0.45rem;">' + _famName + '</span>'
        : '';
      var _widHtml = '';
      if (s.whatItDoes && s.whatItDoes.text) {
        var _widSrc = s.whatItDoes.source || {};
        var _widCite = _widSrc.cite || '';
        _widHtml = '<div class="stance-what" style="margin-top:0.55rem;padding-top:0.45rem;border-top:1px solid rgba(255,255,255,0.08);">' +
          '<div style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.55rem;letter-spacing:0.12em;color:#7d90ae;text-transform:uppercase;">What it does</div>' +
          '<p style="font-size:0.74rem;color:#b9cae3;line-height:1.55;margin:0.25rem 0 0;">' + s.whatItDoes.text + '</p>' +
          (_widCite ? '<div style="font-size:0.68rem;color:#8ea4c6;margin-top:0.25rem;">Source: ' + _widCite + '</div>' : '') +
          '</div>';
      }
      return '<div class="stance-card ' + _sc + _evCls + '"' + _evAttrs + '>' +
        // Row leads with the canonical stance pill, then the topic — mirroring
        // Who Stands Where's "stance first" reading order.
        '<div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.4rem;flex-wrap:wrap;">' +
          _stancePill +
          '<span style="font-size:1rem;line-height:1;flex-shrink:0;">' + (s.icon || '🎯') + '</span>' +
          '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.85rem;color:' + _topicInk + ';letter-spacing:0.01em;">' + s.topic + '</span>' + _famHtml +
          ((typeof window._pdxVideoEye === 'function' && typeof window._pdxIssueVideo === 'function')
            ? window._pdxVideoEye(window._pdxIssueVideo(id, p, s.issueKey), {}) : '') +
          // Top Priority — a quiet emphasis star, kept strictly separate from
          // the stance colour (per Phase 1: priority is emphasis, not a stance).
          (_isPriority ? '<span title="Top priority" aria-label="Top priority" style="margin-left:0.05rem;color:#e6c35c;font-size:0.9rem;line-height:1;flex-shrink:0;">★</span>' : '') +
        '</div>' +
        // Secondary evidence line — receipts/strength demoted below the stance,
        // prefixed with a quiet "Evidence" caption, exactly mirroring the
        // Stance › Evidence hierarchy from Who Stands Where.
        (_depthPill ? '<div class="pdxis-p-meta" style="margin:0.15rem 0 0.45rem;"><span class="pdxis-meta-k">Evidence</span>' + _depthPill + '</div>' : '') +
        '<p style="font-size:0.78rem;color:#9fb4d4;line-height:1.6;margin:0;">' + s.text + '</p>' + _widHtml +
        det +
        ev +
        ((src || evTypePill || _shareBtn) ? '<div class="stance-ev-src">' + evTypePill + src + _shareBtn + '</div>' : '') +
        ((typeof window._pdxStanceEvidenceLink === 'function') ? window._pdxStanceEvidenceLink(id, p, s) : '') +
        // Connect the dots: link this stated position out to the topic's ranked
        // view, its sourced Issue Spotlight, and any citizen-backed reform tied
        // to the same issueKey. Documented stances only — a derived placeholder
        // has no position worth connecting yet.
        ((!derived && typeof window._pdxStanceConnectRow === 'function') ? window._pdxStanceConnectRow(id, p, s) : '') +
        youPill +
        voteRow +
        _evCue +
      '</div>';
    }

    // Distribution summary chips — show at a glance how the official's documented
    // positions break down (and how many line up with the visitor's picks).
    var nSup = 0, nOpp = 0, nMix = 0, nYouMatch = 0, nYouTotal = 0;
    stances.forEach(function(s) {
      if (s.pos === 'support') nSup++;
      else if (s.pos === 'oppose') nOpp++;
      else if (s.pos === 'mixed') nMix++;
      if (!derived && s.issueKey && typeof _alignIssues !== 'undefined' && _alignIssues && _alignIssues.has(s.issueKey)) {
        nYouTotal++;
        var iv = (typeof _alignIntensity !== 'undefined' && _alignIntensity[s.issueKey]) || 'support';
        if ((typeof _issueVerdict === 'function' ? _issueVerdict(iv, s.issueStance || s.pos || 'mixed') : '') === 'match') nYouMatch++;
      }
    });
    var sumChips = '';
    if (!derived) {
      if (nSup) sumChips += '<span class="stance-sum-chip stance-support">✓ ' + nSup + ' Support</span>';
      if (nOpp) sumChips += '<span class="stance-sum-chip stance-oppose">✗ ' + nOpp + ' Oppose</span>';
      if (nMix) sumChips += '<span class="stance-sum-chip stance-mixed">~ ' + nMix + ' Mixed</span>';
      if (nYouTotal) sumChips += '<span class="stance-sum-chip stance-you-sum">🤝 You agree on ' + nYouMatch + '/' + nYouTotal + '</span>';
    }

    // Body: group documented stances under category headers; render the derived
    // "researching" fallback as a simple flat list (no real categories to group).
    var body;
    // TENSION FIRST, FAMILIES, RECORD ONLY — the same arrangement the Related
    // issues section and the issue drawer use (PDXRelatedIssues.triage). Cards
    // whose formal record runs against the stated position (Contradicted) or is
    // Mixed lead; the rest sit under their related-issues family; a card with
    // formal acts and no stated position waits in a closed "Record only"
    // disclosure. The cards themselves are renderCard's, byte for byte.
    var _RIK = window.PDXRelatedIssues;
    var _triK = (!derived && _RIK && typeof _RIK.triage === 'function' && typeof _RIK.tensionOf === 'function') ? _RIK : null;
    if (derived) {
      body = stances.map(renderCard).join('');
    } else if (_triK) {
      var _kisDirOf = { supported: 'support', opposed: 'oppose' };
      var _kisTokens;
      try { _kisTokens = (typeof _triK.wvaTokens === 'function') ? _triK.wvaTokens(id) : undefined; } catch (e) { _kisTokens = undefined; }
      var _kisEntries = stances.map(function(s) {
        var k = s.issueKey || '';
        var st = window.PDXStance.resolveStance((s.pos === 'priority') ? { issueStance: s.issueStance } : s);
        var stated = (st !== 'none');
        var item = null;
        try { item = k && typeof _triK.itemFor === 'function' ? _triK.itemFor(id, p, k) : null; } catch (e) { item = null; }
        var tense = null;
        if (stated && k) {
          try { tense = _triK.tensionOf(id, k, { stated: true, dir: _kisDirOf[st] || null, item: item, tokens: _kisTokens }); } catch (e) { tense = null; }
        }
        var acts = false;
        if (!stated && k) { try { acts = !!(item && (item.votes || item.rec)) || !!(typeof _triK.hasVotes === 'function' && _triK.hasVotes(id, k)); } catch (e) { acts = false; } }
        return { key: k, stated: stated, tension: tense, recordOnly: acts, value: s };
      });
      var _kisT = _triK.triage(_kisEntries);
      var _kisCards = function(es) { return es.map(function(e) { return renderCard(e.value); }).join(''); };
      body =
        (_kisT.tension.length
          ? '<div class="stance-cat stance-tension" data-kis-block="tension">' +
              '<div class="stance-cat-head stance-tension-head"><span class="stance-cat-ico">⚠️</span>' + _triK.TENSION_HD +
                '<span class="stance-cat-n">' + _kisT.tension.length + '</span></div>' +
              _kisCards(_kisT.tension) +
            '</div>'
          : '') +
        _kisT.families.map(function(f) {
          return '<div class="stance-cat" data-kis-family="' + f.family.id + '">' +
            '<div class="stance-cat-head"><span class="stance-cat-ico">' + f.family.icon + '</span>' + f.family.label +
              '<span class="stance-cat-n">' + f.entries.length + '</span></div>' +
            _kisCards(f.entries) +
          '</div>';
        }).join('') +
        (_kisT.recordOnly.length
          ? '<details class="stance-cat stance-ro" data-kis-collapsed="record-only">' +
              '<summary class="stance-cat-head stance-ro-head"><span class="stance-cat-ico">🏛</span>' + _triK.RECORD_ONLY_HD +
                '<span class="stance-cat-n">' + _kisT.recordOnly.length + '</span></summary>' +
              _kisCards(_kisT.recordOnly) +
            '</details>'
          : '');
    } else {
      var groups = {};
      stances.forEach(function(s) { var c = _stanceCat(s); (groups[c] = groups[c] || []).push(s); });
      body = CAT_ORDER.filter(function(c) { return groups[c]; }).map(function(c) {
        var meta = CAT_META[c] || CAT_META.other;
        var list = groups[c];
        return '<div class="stance-cat">' +
          '<div class="stance-cat-head"><span class="stance-cat-ico">' + meta.icon + '</span>' + meta.label +
            '<span class="stance-cat-n">' + list.length + '</span></div>' +
          list.map(renderCard).join('') +
        '</div>';
      }).join('');
    }

    // The one lane noun this section uses. A president does not have a "voting
    // record" — they sign, veto, issue and direct — so the sentence that names
    // what a stance is checked against has to know which office it is describing.
    var _isExecOffice = false;
    try {
      _isExecOffice = !!(window.PDXExecRecord && typeof window.PDXExecRecord.eligible === 'function'
        && window.PDXExecRecord.eligible(id));
    } catch (e) { _isExecOffice = false; }
    var _recordNoun = _isExecOffice ? 'formal actions on the record' : 'voting records';

    var note = _derivedCand
      ? ('As a ' + (_is2026Cand ? '2026 candidate' : 'candidate') + ', ' + _firstName + ' does not yet have a record to score. The priorities above are drawn from their public campaign — PolitiDex logs kept-and-broken promises once they take office.')
      : (derived
        ? (_formalES
          ? ('The formal record here runs to ' + _formalES + ' ' + _formalNounES + ' of votes and formal actions, listed in full further down. The issues above are the ones tracked on ' + _firstName + '’s profile; what is still missing is a position in their own words for that record to be tested against, and that is our documentation rather than their record.')
          : 'Detailed stances for this official are still being documented. The issues above are tracked from their profile and the Alignment Tool — positions are added as statements and formal actions are verified.')
        : 'Stances summarize public statements and ' + _recordNoun + ' on the same issues used by the Alignment Tool. Sources are linked where available, and this section expands as more positions are verified.');
    var _countWord = _derivedCand
      ? (stances.length === 1 ? ' priority' : ' priorities')
      : (' issue' + (stances.length === 1 ? '' : 's'));
    // ── "Limited Record" context for sitting officials with thin promise data ──
    // When a real officeholder has documented positions but only a sparse tracked
    // promise record, lead with an honest expectation-setting note so users know
    // why the promise score is thin — and that these sourced positions are the
    // most reliable read on where the official stands right now. Only shown for
    // genuine, non-derived stances on a sitting (non-candidate) official.
    var _depthKIS = (typeof window._pdxRecordDepth === 'function') ? window._pdxRecordDepth(p) : 'full';
    var _limitedBanner = '';
    if (!derived && !_isCandidate && _depthKIS === 'limited') {
      // A sitting official with a thin promise record but real documented positions
      // is the profile that most easily reads as "broken" — a sparse score with no
      // obvious anchor. Rather than a one-line apology, this panel makes the limited
      // record feel like one intentional system: it names the connected lenses that
      // DO work without a full promise score — the sourced positions here, the
      // visitor's Alignment match, and the Spotlight — with honest counts, then says
      // plainly what is still being built. It mirrors the limited-record card's
      // framing for officials that don't qualify for that (score-less) card, and
      // references it only when it is actually shown.
      var _lrSnap = (window._pdxSnapshotShownId === id);
      var _lrChips = [];
      _lrChips.push('<span class="lr-chip"><span class="lr-chip-ico" aria-hidden="true">📌</span>' + stances.length + ' sourced position' + (stances.length === 1 ? '' : 's') + '</span>');
      var _lrHasPicks = (typeof _alignIssues !== 'undefined' && _alignIssues && _alignIssues.size > 0);
      var _lrMatch = (_lrHasPicks && typeof _calcAlignmentScore === 'function') ? _calcAlignmentScore(id) : null;
      _lrChips.push('<span class="lr-chip lr-chip-align"><span class="lr-chip-ico" aria-hidden="true">🤝</span>' +
        (_lrMatch !== null ? (_lrMatch + '% your match') : 'Compare on your values') + '</span>');
      var _lrSpot = (typeof window._krBuildSpotlight === 'function') ? window._krBuildSpotlight(id) : null;
      if (_lrSpot) {
        var _lrSpotV = (_lrSpot.kind === 'newcomer' || _lrSpot.kind === 'monitoring')
          ? 'Monitoring'
          : ((_lrSpot.total > 1) ? (_lrSpot.total + ' updates') : 'Latest update');
        _lrChips.push('<span class="lr-chip lr-chip-spot"><span class="lr-chip-ico" aria-hidden="true">🔦</span>' + _lrSpotV + '</span>');
      }
      // Honest pointer — to the browse gateway when the limited-record card is on
      // this profile (the card now sits directly under the tree, at the foot of the
      // verdict stage), otherwise to the sections that ARE here, so the
      // cross-reference is always real. It named "the Candidate Snapshot at the
      // top" until that card was renamed and moved below ⚖️ Word vs Action, and
      // then named ⚖️ Word vs Action's own issue index — which is gated on a
      // two-issue floor and does not draw at all on the profiles this panel
      // describes. It names the one surface that is always there instead.
      var _lrRef = _lrSnap
        ? ' <strong style="color:#d8b4fe;">🌳 All Issues by Topic</strong> above groups them by topic, and the card under it explains why the record is still thin.'
        : (' Your <strong style="color:#a78bfa;">How You Compare</strong> match' +
            (_lrSpot ? ' and the <strong style="color:#f5c842;">Spotlight</strong> are' : ' is') + ' on this profile too.');
      _limitedBanner =
        '<div class="stance-limited-note">' +
          '<div class="lr-head">' +
            '<span class="stance-limited-pill">📋 Limited Record</span>' +
            '<span class="stance-limited-text">PolitiDex tracks only a few promises for ' + _firstName + ' so far, so the pledge tier of ⚖️ Word vs Action is thin. These <strong style="color:#cbd9ec;">' + stances.length + ' sourced position' + (stances.length === 1 ? '' : 's') + '</strong> are the clearest read on where ' + _firstName + ' stands today.' + _lrRef + '</span>' +
          '</div>' +
          '<div class="lr-row"><span class="lr-row-label">On record now</span><div class="lr-chips">' + _lrChips.join('') + '</div></div>' +
          '<div class="lr-row lr-row-building"><span class="lr-row-label">Still being built</span><span class="lr-building-text"><span aria-hidden="true">⏳</span> More of ' + _firstName + '\'s ' + (_isExecOffice ? 'formal actions' : 'voting record') + ', and kept-and-broken promises as commitments play out — added only as each is verified, never invented.</span></div>' +
        '</div>';
    }
    // ── Additional activity — inferred from evidence ──────────────────────────
    // Beyond the documented positions above, a politician often has Locker
    // evidence on issues that carry NO curated ISSUE_STANCE_DATA stance. Rather
    // than stay silent, surface those issues here with the SAME conservative
    // headline-inferred read the Evidence Locker uses — marked with "~" and the
    // established tooltip — kept in a clearly labelled secondary block below the
    // documented list so the two never blur. Each is a one-tap drill-in to the
    // Locker, filtered to this politician + issue, exactly like the documented
    // cards. Only issues with real directional evidence appear (the helper omits
    // the rest), so an empty inferred row can never render.
    var _inferredSection = '';
    try {
      var _infMap = (typeof window._pdxEvidenceInferredStancesForPerson === 'function')
        ? window._pdxEvidenceInferredStancesForPerson(id) : null;
      if (_infMap) {
        var _docKeys = Object.create(null);
        stances.forEach(function (s) { if (s.issueKey) _docKeys[s.issueKey] = 1; });
        var _infMeta = {
          support: { cls:'stance-support', sc:'sc-support', ico:'✓', label:'Supports' },
          oppose:  { cls:'stance-oppose',  sc:'sc-oppose',  ico:'✗', label:'Opposes' },
          mixed:   { cls:'stance-mixed',   sc:'sc-mixed',   ico:'~', label:'Mixed' }
        };
        var _eAttrI = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); };
        var _infRows = Object.keys(_infMap)
          .filter(function (k) { return !_docKeys[k]; })   // documented stances win — never duplicate
          .map(function (k) { var o = _infMap[k]; o.key = k; return o; })
          .sort(function (a, b) { return b.count - a.count; });
        if (_infRows.length) {
          var _polNameI = (p && p.name) ? p.name : 'this official';
          var _infTip = 'Inferred from the headline — not yet a documented position';
          var _infCards = _infRows.map(function (o) {
            var m = _infMeta[o.dir];
            if (!m) return '';
            var _infDepth = (typeof window._pdxEvidenceDepthPill === 'function')
              ? window._pdxEvidenceDepthPill(id, o.key, { format: 'receipts' }) : '';
            return '<div class="stance-card stance-inferred ' + m.sc + ' is-evclick"' +
              ' role="button" tabindex="0"' +
              ' data-ev-pol="' + _eAttrI(id) + '" data-ev-issue="' + _eAttrI(o.key) + '"' +
              ' onclick="window._pdxStanceCardOpen(this,event)"' +
              ' onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();window._pdxStanceCardOpen(this,event);}"' +
              ' title="' + _eAttrI('Open the Evidence Locker — ' + _polNameI + ' on ' + o.label) + '">' +
              '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.6rem;margin-bottom:0.35rem;">' +
                '<div style="display:flex;align-items:center;gap:0.45rem;min-width:0;">' +
                  '<span style="font-size:1rem;line-height:1;flex-shrink:0;">' + (o.icon || '🎯') + '</span>' +
                  '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.85rem;color:white;letter-spacing:0.01em;">' + _eAttrI(o.label) + '</span>' +
                '</div>' +
                '<span class="stance-badge ' + m.cls + '" title="' + _eAttrI(_infTip) + '">' + m.ico + ' ' + m.label +
                  ((o.dir !== 'mixed') ? ' <span class="stance-inf-mark" aria-hidden="true">~</span>' : '') +
                '</span>' +
              '</div>' +
              (_infDepth ? '<div class="stance-depth-row" style="margin:0 0 0.4rem;">' + _infDepth + '</div>' : '') +
              '<p style="font-size:0.78rem;color:#9fb4d4;line-height:1.6;margin:0;">Inferred from ' + _eAttrI(_firstName) + '\'s evidence on this issue — not yet a documented position.</p>' +
              '<div class="stance-ev-cue"><span class="stance-ev-cue-ico" aria-hidden="true">📂</span>See the <strong>' + o.count + '</strong> evidence item' + (o.count === 1 ? '' : 's') +
                '<span class="stance-ev-cue-go">in the Locker ↗</span></div>' +
            '</div>';
          }).join('');
          _inferredSection = '<div class="stance-inferred-wrap">' +
            '<div class="stance-cat-head stance-inferred-head"><span class="stance-cat-ico">🔎</span>Additional activity — inferred from evidence' +
              '<span class="stance-cat-n">' + _infRows.length + '</span></div>' +
            '<p class="stance-inferred-note">Issues ' + _eAttrI(_firstName) + ' has evidence on in the Locker but no documented position yet. These reads are inferred from the headlines (marked <span class="stance-inf-mark">~</span>) — not curated stances. Open any to weigh the evidence yourself.</p>' +
            _infCards +
          '</div>';
        }
      }
    } catch (e) { _inferredSection = ''; }
    // Thin / early profile: when the section is built from stated key issues
    // (no documented stances yet), offer the same quiet on-ramp to help build the
    // record. Skipped for concluded candidacies and for full officeholder records.
    var _thinSuggest = '';
    try {
      var _csTS = String(p.candidacyStatus || p.status || '').toLowerCase();
      var _closedTS = /eliminated|lost|withdrew|withdrawn|defeated|suspended|conceded/.test(_csTS);
      if (derived && !_closedTS && typeof window._pdxSuggestCueHtml === 'function') {
        _thinSuggest = '<div style="margin-top:0.5rem;">' + window._pdxSuggestCueHtml(p.name, { label: (_formalES && !_isCandidate)
          ? 'Know somewhere they stated a position in their own words? Help us source it'
          : 'Several issues still have no record. Help build it' }) + '</div>';
      }
    } catch (e) { _thinSuggest = ''; }
    return '<div class="modal-section">' +
      '<div class="modal-section-title" style="justify-content:space-between;">' +
        '<span style="display:inline-flex;align-items:center;gap:0.45rem;">' + (_derivedCand ? '🎯 Top Priorities' : '🎯 Key Issue Stances') + '</span>' +
        '<span style="display:inline-flex;align-items:center;gap:0.4rem;flex-shrink:0;">' +
          '<span style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.6rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;background:rgba(159,180,212,0.12);border:1px solid rgba(159,180,212,0.2);color:#7596c0;padding:0.12rem 0.5rem;border-radius:999px;">' + stances.length + _countWord + '</span>' +
        '</span>' +
      '</div>' +
      '<p class="modal-section-sub">' + (_derivedCand
        ? ('The core priorities of ' + _firstName + '\'s campaign — drawn from public campaign materials, with detailed positions and sources added as they are published.')
        : (derived && _formalES)
          ? ('The issues tracked on ' + _firstName + '’s profile. No position in their own words is on file for these yet — what is on file is ' +
             _formalES + ' ' + _formalNounES + ' of votes and formal actions, set out in full further down.')
        : ('Where ' + (p.name ? String(p.name).split(' ')[0] : 'they') + ' stand' + (p.name ? 's' : '') + ' on the issues — grouped by topic, with the record and sources shown where available.')) + '</p>' +
      _limitedBanner +
      (sumChips ? '<div class="stance-summary">' + sumChips + '</div>' : '') +
      body +
      _thinSuggest +
      _inferredSection +
      '<p class="src-note">' + note + '</p>' +
    '</div>';
  };


  // ── Connected Evidence view ──────────────────────────────────────────────
  // The visible surface for the connected-evidence work: for each issue, it
  // shows the official's OWN stance beside the promises and recorded
  // statements/actions tagged to that SAME issue, so a reader sees in one place
  // what they claim, what they promised, and what they've said or done on
  // record — and whether the record backs, complicates, or cuts against the
  // stance. Reads straight from window._issueEvidenceMap (no new data work).
  //
  // Scoped to CURRENT SITTING UTAH STATE LEGISLATORS for this first pass — the
  // cohort whose promises and Spotlight items carry the shared issueKey. Returns
  // '' for everyone else (federal officials, 2026 candidates, statewide execs)
  // so the section simply doesn't appear there yet.
  //
  // CONTENT_STYLE: every line is about THIS person's own record. No party
  // framing is introduced here — the view only re-presents already-authored,
  // individually-sourced positions/promises/Spotlight content.

  // True only for a seated Utah State House/Senate member (not a candidate for
  // one, not a federal office). Drives the first-pass scope.
  window._pdxIsUtahStateLegislator = function(p) {
    if (!p) return false;
    var state = String(p.state || '');
    if (!/utah/i.test(state) && !/\bUT\b/.test(state)) return false;
    var office = String(p.office || '');
    // Must be a STATE legislative seat …
    if (!/state\s+(senator|rep|representative|house|senate)/i.test(office)) return false;
    // … actually held, not merely sought, and not a federal seat.
    if (/candidate|running for|nominee|challenger|u\.?s\.?\b|federal|congress/i.test(office)) return false;
    if ((typeof window._pdx2026Candidate === 'function') && window._pdx2026Candidate(p)) return false;
    if ((typeof window._pdxOfficeStatus === 'function') && window._pdxOfficeStatus(p) === 'candidate') return false;
    return true;
  };

  // ── Profile "Evidence" summary strip ──────────────────────────────────────
  // A compact, clickable lead-in that tells a visitor, at a glance, how much
  // supporting evidence PolitiDex holds on this official — "12 pieces of
  // evidence across 7 issues" with a video/post breakdown — and opens the
  // Evidence Locker pre-filtered to them in one tap. Reads straight from the
  // shared window._issueEvidenceMap (no new data work) and, like the Connected
  // Evidence section, is scoped to current sitting Utah State Legislators and
  // only shown when real on-record evidence exists, so it never reads as empty.
  // Does this official have anything actually FILED on an issue — a recorded
  // Spotlight item or a tracked promise? This is the honest gate for the whole
  // evidence family. It replaces _pdxIsUtahStateLegislator(), which was a SCOPE
  // gate from the first pass and wrong in both directions: it hid 132 profiles
  // that hold a documented position plus real sourced evidence, and it offered
  // the Locker CTA to 46 legislators with nothing on file. A documented position
  // ALONE deliberately does not qualify — a panel whose every row reads "no
  // connected record yet" is empty scaffolding, and the point of these sections
  // is the connection, not the heading.
  window._pdxHasIssueEvidence = function (id, p) {
    try {
      if (typeof window._issueEvidenceMap !== 'function') return false;
      if (!p) {
        p = (window.PROFILES && window.PROFILES[id]) ? window.PROFILES[id]
           : ((typeof CMP_DATA !== 'undefined') ? CMP_DATA[id] : null);
      }
      var map = window._issueEvidenceMap(id, p) || {};
      for (var k in map) {
        if (!Object.prototype.hasOwnProperty.call(map, k)) continue;
        var e = map[k] || {};
        if ((e.spotlight && e.spotlight.length) || (e.promises && e.promises.length)) return true;
      }
      return false;
    } catch (e) { return false; }
  };

  window._renderEvidenceSummary = function(id, p) {
    try {
      p = p || {};
      if (typeof window._issueEvidenceMap !== 'function') return '';
      if (typeof window._pdxHasIssueEvidence === 'function' &&
          !window._pdxHasIssueEvidence(id, p)) return '';
      var map = window._issueEvidenceMap(id, p) || {};
      var keys = Object.keys(map);
      if (!keys.length) return '';

      function esc(s) {
        if (s == null) return '';
        if (typeof window._slEsc === 'function') return window._slEsc(s);
        return String(s).replace(/[&<>"]/g, function(c){
          return ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' })[c];
        });
      }

      // Tally the on-record evidence the Locker holds for this official: total
      // items, how many distinct issues they touch, and the video / post mix.
      var totItems = 0, totVideo = 0, totPost = 0, totProm = 0, issuesWithEv = 0;
      keys.forEach(function(k) {
        var e = map[k] || {};
        var spot = Array.isArray(e.spotlight) ? e.spotlight : [];
        var prom = Array.isArray(e.promises) ? e.promises : [];
        if (spot.length) issuesWithEv++;
        totItems += spot.length;
        totProm += prom.length;
        spot.forEach(function(s) {
          var m = s && s.media;
          if (m && m.type === 'video') totVideo++;
          else if (m && (m.type === 'x_post' || m.type === 'facebook')) totPost++;
        });
      });
      // Nothing in the Locker for this person → don't render an empty entry point.
      if (!totItems) return '';

      var first = (p.name ? String(p.name).split(' ')[0] : 'this official');
      // Raw politician id, JS-string-escaped for the inline open call (the Locker
      // filters on the unsanitized id, so it must be passed through verbatim).
      var jsId = String(id == null ? '' : id).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      var open = "window._pdxOpenEvidenceLocker&&window._pdxOpenEvidenceLocker({pol:'" + jsId + "'});";

      // Headline count + scannable breakdown chips (only the ones that apply).
      var headline = totItems + ' piece' + (totItems === 1 ? '' : 's') + ' of evidence across ' +
        issuesWithEv + ' issue' + (issuesWithEv === 1 ? '' : 's');
      var chips = '';
      function chip(ico, label) {
        return '<span style="display:inline-flex;align-items:center;gap:0.25rem;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.58rem;letter-spacing:0.06em;text-transform:uppercase;color:#9fb4d4;background:rgba(159,180,212,0.1);border:1px solid rgba(159,180,212,0.22);padding:0.1rem 0.45rem;border-radius:999px;white-space:nowrap;">' + ico + ' ' + label + '</span>';
      }
      if (totVideo) chips += chip('<span style="color:#f5c842;">▶</span>', totVideo + ' video' + (totVideo === 1 ? '' : 's'));
      if (totPost)  chips += chip('𝕏', totPost + ' post' + (totPost === 1 ? '' : 's'));
      if (totProm)  chips += chip('🤝', totProm + ' promise' + (totProm === 1 ? '' : 's'));
      var chipRow = chips ? '<div style="display:flex;flex-wrap:wrap;gap:0.35rem;margin-top:0.4rem;">' + chips + '</div>' : '';

      // One clickable banner. Flex layout wraps the CTA below the text on narrow
      // screens, so it reads cleanly on mobile as well as desktop.
      return '<div class="modal-section">' +
          '<button type="button" onclick="' + open + '" ' +
            'aria-label="Open the Evidence Locker filtered to ' + esc(p.name || first) + '" ' +
            'style="width:100%;text-align:left;cursor:pointer;display:flex;align-items:center;gap:0.85rem;flex-wrap:wrap;' +
            'background:linear-gradient(135deg,rgba(245,200,66,0.1) 0%,rgba(19,33,63,0.55) 60%);' +
            'border:1px solid rgba(245,200,66,0.32);border-radius:0.85rem;padding:0.85rem 1rem;transition:border-color 0.15s ease,box-shadow 0.15s ease;" ' +
            'onmouseover="this.style.borderColor=\'rgba(245,200,66,0.6)\';this.style.boxShadow=\'0 0 16px rgba(245,200,66,0.18)\';" ' +
            'onmouseout="this.style.borderColor=\'rgba(245,200,66,0.32)\';this.style.boxShadow=\'none\';">' +
            '<span aria-hidden="true" style="width:40px;height:40px;flex-shrink:0;border-radius:0.6rem;background:rgba(245,200,66,0.14);border:1px solid rgba(245,200,66,0.3);display:flex;align-items:center;justify-content:center;font-size:1.3rem;">📂</span>' +
            '<span style="flex:1;min-width:160px;">' +
              '<span style="display:block;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.58rem;letter-spacing:0.12em;text-transform:uppercase;color:#f5c842;">Evidence Locker</span>' +
              '<span style="display:block;font-family:\'Bebas Neue\',sans-serif;font-size:1.25rem;letter-spacing:0.02em;color:#fff;line-height:1.15;">' + headline + '</span>' +
              '<span style="display:block;font-size:0.72rem;color:#9fb4d4;line-height:1.45;margin-top:0.1rem;">Every recorded statement, formal action and clip PolitiDex has gathered on ' + esc(first) + ' — open the full, filterable file.</span>' +
              chipRow +
            '</span>' +
            '<span style="flex-shrink:0;white-space:nowrap;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.7rem;letter-spacing:0.06em;text-transform:uppercase;color:#0a0f1e;background:#f5c842;border-radius:0.6rem;padding:0.5rem 0.9rem;">Open ↗</span>' +
          '</button>' +
        '</div>';
    } catch (e) {
      if (window.console && console.warn) console.warn('evidence summary failed', e);
      return '';
    }
  };

  window._renderEvidenceConnections = function(id, p) {
    try {
      p = p || {};
      if (typeof window._issueEvidenceMap !== 'function') return '';
      if (typeof window._pdxHasIssueEvidence === 'function' &&
          !window._pdxHasIssueEvidence(id, p)) return '';
      var map = window._issueEvidenceMap(id, p) || {};
      var keys = Object.keys(map);
      if (!keys.length) return '';

      var first = (p.name ? String(p.name).split(' ')[0] : 'this official');
      function esc(s) {
        if (s == null) return '';
        if (typeof window._slEsc === 'function') return window._slEsc(s);
        return String(s).replace(/[&<>"]/g, function(c){
          return ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' })[c];
        });
      }
      function issueLabel(k) {
        var l = (typeof window._issueLabel === 'function') ? window._issueLabel(k) : '';
        l = l || (map[k].position && map[k].position.topic) || k;
        // ISSUE_MAP labels lead with an emoji; the card already shows that icon
        // separately, so drop the leading emoji token to avoid doubling it.
        var parts = String(l).trim().split(/\s+/);
        if (parts.length > 1 && /[^\x00-\x7F]/.test(parts[0])) parts.shift();
        return parts.join(' ');
      }
      function issueIco(k) {
        if (map[k].position && map[k].position.icon) return map[k].position.icon;
        // ISSUE_MAP labels lead with an emoji (e.g. "🏔 Protect Public Lands") —
        // reuse it so the panel matches the icon the Alignment Tool shows for the
        // same issue. Fall back to a neutral target when the lead token is plain.
        var lbl = (typeof window._issueLabel === 'function') ? window._issueLabel(k) : '';
        var head = String(lbl || '').trim().split(/\s+/)[0] || '';
        return (head && /[^\x00-\x7F]/.test(head)) ? head : '🎯';
      }

      // Each issue's overall "read": does the official's own record back the
      // stance, cut against it, or complicate it? Built only from kept/broken
      // promises and positive/negative recorded items on THIS issue.
      // What this card HOLDS, not how it grades. This used to publish a per-issue
      // verdict — "✓ Record backs the stance" / "✗ Record cuts against it" /
      // "~ Record is mixed" / "… Action in progress" — computed from kept/broken
      // promises and Spotlight impact markers. That was a THIRD verdict vocabulary
      // on the profile, over a different evidence pool from the one ⚖️ Word vs
      // Action and the 🏛️/✒️ Official Record judge, free to disagree with both on
      // the same issue in the same scroll. Connected Evidence is the supporting
      // layer; it documents, it does not rate. The two honest coverage states
      // survive, because "nothing is written here yet" is a fact about the file
      // rather than a judgement about the politician.
      function readFor(e) {
        var connected = e.promises.length + e.spotlight.length;
        if (!e.position) {
          // Evidence exists but no curated stance — an honest gap to surface.
          return { cls: 'evd-gap', label: '◆ Stance not yet written', kind: 'gap' };
        }
        if (!connected) return { cls: 'evd-thin', label: '○ No connected record yet', kind: 'thin' };
        return { cls: 'evd-has', label: '🧾 ' + connected + ' item' + (connected === 1 ? '' : 's') + ' on file', kind: 'has' };
      }

      var STANCE_META = {
        support: { cls: 'stance-support', ico: '✓', label: 'Supports' },
        oppose:  { cls: 'stance-oppose',  ico: '✗', label: 'Opposes' },
        mixed:   { cls: 'stance-mixed',   ico: '~', label: 'Mixed' }
      };
      var VERDICT_META = {
        kept:    { cls: 'kept',    label: 'Kept' },
        broken:  { cls: 'broken',  label: 'Broken' },
        pending: { cls: 'pending', label: 'Pending' }
      };

      // One recorded Spotlight item → headline + impact marker + media/source
      // links (video & X with timestamps where available).
      function renderSpot(s) {
        var imp = s.impact === 'positive' ? { c:'positive', g:'▲' }
                : s.impact === 'negative' ? { c:'negative', g:'▼' }
                : { c:'neutral', g:'•' };
        var links = [];
        var m = s.media || null;
        var mediaUrl = m && m.url ? m.url : null;
        if (mediaUrl) {
          var isX = m.type === 'x_post';
          var glyph, txt;
          if (m.type === 'video') { var _vk = (typeof window._slVideoKindWord === 'function') ? window._slVideoKindWord(m) : ''; glyph = '▶'; txt = 'Watch ' + _vk + 'video' + (m.timestamp ? ' · ' + esc(m.timestamp) : ''); }
          else if (isX)           { glyph = '𝕏'; txt = 'View post'; }
          else if (m.type === 'facebook') { glyph = '📘'; txt = 'View Facebook post'; }
          else if (m.type === 'audio') { glyph = '🎧'; txt = 'Listen'; }
          else if (m.type === 'text')  { glyph = '📄'; txt = 'Read'; }
          else { glyph = '🔗'; txt = 'Open'; }
          var ttl = m.label ? ' title="' + esc(m.label) + '"' : '';
          links.push('<a href="' + esc(mediaUrl) + '" target="_blank" rel="noopener" class="evd-media-link' +
            (isX ? ' is-x' : '') + '"' + ttl + '>' + glyph + ' ' + txt + '</a>');
        }
        // All-Seeing Eye cue when this on-record item is backed by video.
        if (typeof window._pdxItemVideo === 'function' && typeof window._pdxVideoEye === 'function') {
          var _spotVid = window._pdxItemVideo(s);
          if (_spotVid) links.unshift(window._pdxVideoEye(_spotVid, { stop: false }));
        }
        // Show the citation when it adds a distinct destination beyond the media.
        if (s.source && s.source.url && (!mediaUrl || s.source.url !== mediaUrl)) {
          links.push('<a href="' + esc(s.source.url) + '" target="_blank" rel="noopener" class="evd-src-link" title="' +
            esc(s.source.label || 'Source') + '">🔗 ' + esc(s.source.label || 'Source') + '</a>');
        }
        var dateBit = s.date ? ' <span style="color:#5f7da6;font-weight:400;">· ' + esc(s.date) + '</span>' : '';
        return '<div class="evd-spot">' +
            '<div class="evd-spot-head">' +
              '<span class="evd-spot-impact ' + imp.c + '" aria-hidden="true">' + imp.g + '</span>' +
              '<span class="evd-spot-headline">' + esc(s.headline) + dateBit +
              '</span>' +
            '</div>' +
            (links.length ? '<div class="evd-spot-links">' + links.join('') + '</div>' : '') +
          '</div>';
      }

      function renderProm(pr) {
        var v = String(pr.verdict || 'pending').toLowerCase();
        var vm = VERDICT_META[v] || VERDICT_META.pending;
        return '<div class="evd-prom">' +
            '<span class="evd-prom-dot ' + vm.cls + '" aria-hidden="true"></span>' +
            '<span>' + esc(pr.title) +
              '<span class="evd-prom-verdict ' + vm.cls + '">· ' + vm.label + '</span>' +
            '</span>' +
          '</div>';
      }

      function renderCard(e) {
        var read = readFor(e);
        var pos = e.position;
        // Stance lane
        var stanceLane;
        if (pos) {
          var sm = STANCE_META[pos.stance] || STANCE_META.mixed;
          stanceLane =
            '<div class="evd-stance-badge ' + sm.cls + '">' + sm.ico + ' ' + sm.label + '</div>' +
            '<p class="evd-stance-text">' + esc(pos.text || pos.topic || '') + '</p>';
        } else {
          stanceLane = '<p class="evd-empty-line">No curated stance written yet — surfaced here so the gap is visible, not hidden.</p>';
        }
        // Promises lane
        var promLane = e.promises.length
          ? e.promises.map(renderProm).join('')
          : '<p class="evd-empty-line">No promises tagged to this issue yet.</p>';
        // Recorded lane
        var spotLane = e.spotlight.length
          ? e.spotlight.map(renderSpot).join('')
          : '<p class="evd-empty-line">No recorded statements or actions tagged yet.</p>';

        // On-record items live in the Evidence Locker — when this issue has any,
        // offer a direct, pre-filtered jump straight to them.
        var lockerLink = '';
        if (e.spotlight.length) {
          var jsId = String(id == null ? '' : id).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          var jsIk = String(e.issueKey == null ? '' : e.issueKey).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          lockerLink = '<button type="button" class="evd-locker-link" ' +
            'onclick="window._pdxOpenEvidenceLocker&&window._pdxOpenEvidenceLocker({pol:\'' + jsId + '\',issue:\'' + jsIk + '\'});">' +
            '📚 View ' + e.spotlight.length + ' in the Digital Library ↗</button>';
        }

        // THE CARD WEARS ITS ISSUE. Same colour token every other surface on the
        // page paints this issue with (PDXIssueColors), so a "See proof" jump from
        // a stated-position row lands on a card of the same colour as the row.
        var tint = '';
        try {
          var IC = window.PDXIssueColors;
          if (IC && typeof IC.styleFor === 'function' &&
              (typeof IC.isCore !== 'function' || IC.isCore(e.issueKey))) {
            tint = ' data-ic="on" style="' + esc(IC.styleFor(e.issueKey)) + '"';
          }
        } catch (er) { tint = ''; }
        return '<div id="' + window._pdxEvAnchor(id, e.issueKey) + '" class="evd-card ' + read.cls + '"' +
            ' data-pdx-ev-issue="' + esc(e.issueKey) + '"' + tint + '>' +
            '<div class="evd-head">' +
              '<span class="evd-head-ico" aria-hidden="true">' + issueIco(e.issueKey) + '</span>' +
              '<span class="evd-head-label">' + esc(issueLabel(e.issueKey)) + '</span>' +
              '<span class="evd-read ' + read.cls + '">' + read.label + '</span>' +
            '</div>' +
            '<div class="evd-lanes">' +
              '<div class="evd-lane"><div class="evd-lane-h">📌 Stated stance</div>' + stanceLane + '</div>' +
              '<div class="evd-lane"><div class="evd-lane-h">🤝 Promises<span class="evd-lane-n">' + e.promises.length + '</span></div>' + promLane + '</div>' +
              '<div class="evd-lane"><div class="evd-lane-h">🔦 On record<span class="evd-lane-n">' + e.spotlight.length + '</span></div>' + spotLane + '</div>' +
            '</div>' +
            lockerLink +
          '</div>';
      }

      // Rank issues by how much CONNECTED evidence they carry, so the richest,
      // most useful issues lead and stance-only / thin ones fall to the bottom.
      var entries = keys.map(function(k){ return map[k]; });
      function richness(e) {
        return (e.promises.length + e.spotlight.length) * 10 +
               (e.position ? 1 : 0) +
               e.spotlight.reduce(function(n,s){ return n + (s.media && s.media.url ? 1 : 0); }, 0);
      }
      // ORGANISED BY THE SAME ISSUES. Issues with a ✒️ stated position on file
      // come first, in the stated list's own order (the order the rows above the
      // tree print in), so the evidence reads as the proof of those rows, one
      // group per row; every other issue follows, richest first as before.
      // THE STATED LIST'S OWN ORDER IS THE TOPIC TREE'S (word-action.js statedKeys),
      // so the groups read in the tree's order too. Every other issue follows in the
      // shared topic order (issue-colors.js), richest first inside one topic.
      var statedAt = {};
      try {
        var _WAx = window.PDXWordAction;
        var _sk = (_WAx && typeof _WAx.statedKeys === 'function') ? (_WAx.statedKeys(id) || []) : null;
        if (_sk && _sk.length) {
          _sk.forEach(function(k, i){ if (k && !(k in statedAt)) statedAt[k] = i; });
        } else {
          var _CSx = window.PDXConsistency;
          var _sl = (_CSx && typeof _CSx.statedStances === 'function') ? (_CSx.statedStances(id) || []) : [];
          _sl.forEach(function(se, i){ if (se && se.key && !(se.key in statedAt)) statedAt[se.key] = i; });
        }
      } catch (er) { statedAt = {}; }
      var _ICx = window.PDXIssueColors;
      var _tr = function(k){ try { return (_ICx && typeof _ICx.topicRank === 'function') ? _ICx.topicRank(k) : 0; } catch (er) { return 0; } };
      entries.sort(function(a,b){
        var sa = (a.issueKey in statedAt) ? statedAt[a.issueKey] : Infinity;
        var sb = (b.issueKey in statedAt) ? statedAt[b.issueKey] : Infinity;
        if (sa !== sb) return sa < sb ? -1 : 1;
        var ta = _tr(a.issueKey), tb = _tr(b.issueKey);
        if (ta !== tb) return ta - tb;
        return richness(b) - richness(a);
      });

      // Totals for the scannable summary line.
      var totStance = 0, totProm = 0, totSpot = 0, totMedia = 0, totConnected = 0;
      entries.forEach(function(e){
        if (e.position) totStance++;
        totProm += e.promises.length;
        totSpot += e.spotlight.length;
        totMedia += e.spotlight.filter(function(s){ return s.media && s.media.url; }).length;
        if (e.promises.length || e.spotlight.length) totConnected++;
      });

      // Nothing connected anywhere — the Key Issue Stances section already
      // carries the bare positions, so don't add an empty duplicate here.
      if (!totProm && !totSpot) return '';

      var sumChips = '';
      sumChips += '<span class="evd-sum-chip"><span class="evd-sum-ico">🧩</span>' + totConnected + ' connected issue' + (totConnected === 1 ? '' : 's') + '</span>';
      if (totStance) sumChips += '<span class="evd-sum-chip"><span class="evd-sum-ico">📌</span>' + totStance + ' stance' + (totStance === 1 ? '' : 's') + '</span>';
      if (totProm) sumChips += '<span class="evd-sum-chip"><span class="evd-sum-ico">🤝</span>' + totProm + ' promise' + (totProm === 1 ? '' : 's') + '</span>';
      if (totSpot) sumChips += '<span class="evd-sum-chip"><span class="evd-sum-ico">🔦</span>' + totSpot + ' on record</span>';
      if (totMedia) sumChips += '<span class="evd-sum-chip"><span class="evd-sum-ico">▶</span>' + totMedia + ' with video / post</span>';

      // Cards are ranked by how much connected evidence they carry, so the first few
      // are the ones worth reading. Those stay open; the rest of the connected cards
      // fold, and the stance-only tail folds separately with its own honest label.
      // Each card is a three-lane grid — stance, promises, on-record — so an official
      // with a dozen documented issues used to put a dozen of them on screen before
      // the next section started. Nothing is dropped and no count is rounded down:
      // the summary chips above still tally every card behind both lids, and a chip
      // anywhere on the profile still jumps straight into one (see _pdxJumpEvidence).
      var lead = entries.filter(function(e){ return e.promises.length || e.spotlight.length; });
      var tail = entries.filter(function(e){ return !(e.promises.length || e.spotlight.length); });
      // Two open, not three. This section is now explicitly the supporting layer
      // under the Official Record, so it opens with a sample and keeps the rest
      // one tap away rather than printing a third of the file inline.
      var EV_OPEN = 2;
      var leadHtml = lead.slice(0, EV_OPEN).map(renderCard).join('');
      var restLead = lead.slice(EV_OPEN);
      if (restLead.length) {
        leadHtml += '<!--PDXSP:lid id="ev-rest" label="Show ' + restLead.length +
          ' more connected issue' + (restLead.length === 1 ? '' : 's') + '" defer-->' +
          restLead.map(renderCard).join('') + '<!--PDXSP:/lid-->';
      }
      var tailBlock = tail.length
        ? '<!--PDXSP:lid id="ev-thin" label="Show ' + tail.length + ' stance' +
            (tail.length === 1 ? '' : 's') + ' with no connected record yet" defer-->' +
            tail.map(renderCard).join('') + '<!--PDXSP:/lid-->'
        : '';

      return '<div class="modal-section">' +
          '<div class="modal-section-title" style="justify-content:space-between;">' +
            '<span style="display:inline-flex;align-items:center;gap:0.45rem;">🧩 Connected Evidence</span>' +
            '<span style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.6rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;background:rgba(159,180,212,0.12);border:1px solid rgba(159,180,212,0.2);color:#7596c0;padding:0.12rem 0.5rem;border-radius:999px;">' + entries.length + ' issue' + (entries.length === 1 ? '' : 's') + '</span>' +
          '</div>' +
          '<p class="modal-section-sub">What ' + esc(first) + ' said, promised and put on record, issue by issue — the documents behind the verdict above, not a second read of it.</p>' +
          (sumChips ? '<div class="evd-summary">' + sumChips + '</div>' : '') +
          leadHtml +
          tailBlock +
          '<p class="evd-foot-note">Built only from ' + esc(first) + '\'s own documented positions, tracked promises and recorded items — never their party\'s record. “On record” links open the original source.</p>' +
        '</div>';
    } catch (e) {
      if (window.console && console.warn) console.warn('evidence view failed', e);
      return '';
    }
  };


  // ── Connected-evidence quick-access (Promises ↔ Issue Positions ↔ Evidence) ──
  // The Connected Evidence section above groups everything by issue; these helpers
  // let an individual Promise or Issue Position card link STRAIGHT to its matching
  // issue card there — surfacing the floor video / on-record proof right where the
  // user is reading the claim. Scoped, like the section itself, to sitting Utah
  // State Legislators, and only shown when real connected evidence exists.

  // Stable DOM id for one issue's card inside the Connected Evidence section, so a
  // promise/stance chip and that card agree on the same anchor.
  window._pdxEvAnchor = function(id, issueKey) {
    return 'evd-issue-' + String(id || '').replace(/[^a-z0-9_-]/gi, '') +
      '-' + String(issueKey || '').replace(/[^a-z0-9_-]/gi, '');
  };

  // The anchor of an issue's Connected Evidence card when that card carries
  // something to show (a promise or an on-record item), else ''. The same test
  // the section uses to put a card in its lead, so a "See proof → Evidence"
  // control is only drawn where the jump lands on real material.
  window._pdxEvHas = function(id, issueKey) {
    try {
      if (!id || !issueKey || typeof window._issueEvidenceMap !== 'function') return '';
      var p = (window.CMP_DATA || window.PROFILES || {})[id] || {};
      var e = (window._issueEvidenceMap(id, p) || {})[issueKey];
      if (!e) return '';
      var n = (Array.isArray(e.spotlight) ? e.spotlight.length : 0) + (Array.isArray(e.promises) ? e.promises.length : 0);
      return n ? window._pdxEvAnchor(id, issueKey) : '';
    } catch (e2) { return ''; }
  };

  // Smooth-scroll to an issue's Connected Evidence card and pulse it briefly so the
  // jump is obvious. No-ops cleanly when the anchor isn't on the page.
  window._pdxJumpEvidence = function(anchorId) {
    try {
      // The card being aimed at may sit under a lid, and on a rich profile it may not
      // be in the document at all yet. Mount it, then open whatever is shut above it,
      // before asking where it is — otherwise a promise chip that has a perfectly good
      // receipt behind it does nothing when tapped.
      if (typeof window._pdxRevealTarget === 'function') window._pdxRevealTarget(anchorId);
      var el = document.getElementById(anchorId);
      if (!el) return;
      _pdxOpenClosedChain(el);
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      var prev = el.style.boxShadow;
      el.style.transition = 'box-shadow 0.45s ease';
      el.style.boxShadow = '0 0 0 2px rgba(245,200,66,0.6)';
      setTimeout(function() { el.style.boxShadow = prev || ''; }, 1500);
    } catch (e) {}
  };

  // Per-issue evidence tallies from the shared map (kept identical to the counts
  // the Connected Evidence cards show).
  function _pdxEvCounts(e) {
    var spot = (e && Array.isArray(e.spotlight)) ? e.spotlight : [];
    var prom = (e && Array.isArray(e.promises)) ? e.promises : [];
    return {
      spotN:  spot.length,
      promN:  prom.length,
      videoN: spot.filter(function(s) { return s.media && s.media.type === 'video'; }).length,
      postN:  spot.filter(function(s) { return s.media && s.media.type === 'x_post'; }).length,
      fbN:    spot.filter(function(s) { return s.media && s.media.type === 'facebook'; }).length
    };
  }

  // Pick the single STRONGEST piece of attached proof across the items on one
  // issue, resolved to a directly-openable link. Official video wins, then a
  // social post (X, then Facebook), then audio/text. The watchable URL lives on
  // `media.url` for posts and committee clips, but floor-video records keep it on
  // `source.url` with only the medium + timestamp on `media` — so this recovers it
  // either way (the same rule _slEvidenceRow uses). Supporting (positive-impact)
  // items break ties so the link a promise leads with is the one that actually
  // backs it. Returns null when no item carries an openable media link, so callers
  // can stay honest about thin evidence and show only the lighter "see related" jump.
  function _pdxIssueBestMedia(e) {
    var spot = (e && Array.isArray(e.spotlight)) ? e.spotlight : [];
    var rank = { video: 5, x_post: 3, facebook: 2, audio: 1, text: 0 };
    var best = null, bestScore = -1;
    spot.forEach(function(s) {
      if (!s) return;
      var m = s.media || null;
      var st = String(s.sourceType || '');
      var type = (m && m.type) ? m.type
               : (/x_post|tweet/.test(st) ? 'x_post'
               : /facebook|fb_post/.test(st) ? 'facebook'
               : /video/.test(st) ? 'video'
               : /audio/.test(st) ? 'audio' : '');
      if (!type || rank[type] == null) return;
      var url = (m && m.url) ? m.url : (s.source && s.source.url ? s.source.url : '');
      if (!url) return;
      var score = rank[type] * 2 + (s.impact === 'positive' ? 1 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = { type: type, url: url, timestamp: (m && m.timestamp) || '',
          label: (m && m.label) || '', headline: s.headline || '' };
      }
    });
    return best;
  }

  // A direct, one-tap link to a single piece of attached evidence — the proof
  // itself, opening immediately in a new tab rather than scrolling the reader to
  // a panel to hunt for it. Mirrors the glyphs, colors and "▶ Watch · 24:42"
  // wording of the Spotlight evidence row so video/post links read the same
  // everywhere. Returns '' when there's nothing openable.
  function _pdxDirectMediaLink(m, stop) {
    if (!m || !m.url) return '';
    var esc = (typeof window._slEsc === 'function') ? window._slEsc : function(s){ return String(s == null ? '' : s); };
    var MAP = {
      video:  { g: '▶',  col: '245,200,66',  txt: 'Watch official video' },
      x_post: { g: '𝕏', col: '139,160,190', txt: 'View the post' },
      facebook: { g: '📘', col: '146,166,232', txt: 'View Facebook post' },
      audio:  { g: '🎧', col: '167,139,250', txt: 'Listen' },
      text:   { g: '📄', col: '120,180,140', txt: 'Read the source' }
    };
    var md = MAP[m.type] || { g: '🔗', col: '117,150,192', txt: 'Open source' };
    var label;
    if (m.type === 'video') {
      var vk = (typeof window._slVideoKindWord === 'function') ? window._slVideoKindWord(m) : '';
      label = 'Watch ' + (vk || 'official ') + 'video' + (m.timestamp ? ' · ' + esc(m.timestamp) : '');
    } else {
      label = md.txt;
    }
    var ttl = m.label ? esc(m.label) : (m.headline ? esc(m.headline) : md.txt);
    return '<a href="' + esc(m.url) + '" target="_blank" rel="noopener" onclick="' + stop + '" title="' + ttl + '" ' +
      'style="cursor:pointer;display:inline-flex;align-items:center;gap:0.3rem;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.56rem;letter-spacing:0.06em;text-transform:uppercase;color:rgb(' + md.col + ');background:rgba(' + md.col + ',0.14);border:1px solid rgba(' + md.col + ',0.45);padding:0.14rem 0.55rem;border-radius:999px;line-height:1.3;">' + md.g + ' ' + label + ' ↗</a>';
  }

  // The subtle quick-access cue itself. When the issue carries openable proof it
  // LEADS with a direct media link (official video / X post, one tap to the
  // receipt), then offers a lighter "see all connected" jump to the Connected
  // Evidence card. With on-record items but no openable link, it shows just the
  // jump — honest about thinner evidence. `context` tunes the wording and jump
  // direction for a promise vs a stance.
  function _pdxEvChip(id, e, context) {
    if (!e || !e.issueKey) return '';
    var c = _pdxEvCounts(e);
    var anchor = window._pdxEvAnchor(id, e.issueKey);
    var jump = "event.stopPropagation();window._pdxJumpEvidence&&window._pdxJumpEvidence('" + anchor + "');";
    var stop = "event.stopPropagation();";
    // Strongest openable proof on this issue — the link the cue leads with.
    var directLink = _pdxDirectMediaLink(_pdxIssueBestMedia(e), stop);
    var col, text, title, arrow;
    if (context === 'promise') {
      // A promise links to the recorded statements/actions that back or test it.
      // The Connected Evidence section sits ABOVE the Promise Tracker, so point up.
      if (!c.spotN) return '';
      arrow = ' ↑';
      if (c.videoN) { col = '245,200,66'; text = 'See ' + c.spotN + ' on record';
        title = 'Jump to the official video and on-record items tied to this promise’s issue.'; }
      else if (c.postN) { col = '139,160,190'; text = 'See ' + c.spotN + ' on record';
        title = 'Jump to the posts and on-record items tied to this promise’s issue.'; }
      else if (c.fbN) { col = '146,166,232'; text = 'See ' + c.spotN + ' on record';
        title = 'Jump to the Facebook posts and on-record items tied to this promise’s issue.'; }
      else { col = '167,139,250'; text = '🔦 See ' + c.spotN + ' on record';
        title = 'Jump to the recorded statements and actions tied to this promise’s issue.'; }
    } else {
      // A stance links to all the promises + on-record items on the same issue.
      // The Connected Evidence section sits just BELOW the stances, so point down.
      var total = c.promN + c.spotN;
      if (!total) return '';
      arrow = ' ↓';
      text = '🧩 See ' + total + ' connected' + (c.videoN && !directLink ? ' · ▶ video' : '');
      col = '117,150,192';
      title = 'See the promises and on-record items — video and posts where available — connected to this position.';
    }
    var chip = '<button type="button" onclick="' + jump + '" title="' + title + '" ' +
      'style="cursor:pointer;display:inline-flex;align-items:center;gap:0.3rem;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.56rem;letter-spacing:0.06em;text-transform:uppercase;color:rgb(' + col + ');background:rgba(' + col + ',0.1);border:1px solid rgba(' + col + ',0.34);padding:0.14rem 0.55rem;border-radius:999px;line-height:1.3;">' + text + arrow + '</button>';
    // Wrap so the direct link (primary) and the jump (secondary) sit inline and
    // wrap cleanly on narrow / mobile screens.
    return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.4rem;margin-top:0.45rem;">' + directLink + chip + '</div>';
  }
  // Exposed for _pdxStanceEvidenceLink, which now lives in stance-helpers.js.
  window._pdxEvChip = _pdxEvChip;

  // Resolve the issue bucket a promise belongs to (by its own issueKey, falling
  // back to a title match the way _issueEvidenceMap does), then render the chip.
  window._pdxPromiseEvidenceLink = function(id, p, pr) {
    try {
      if (!pr) return '';
      if (typeof window._issueEvidenceMap !== 'function') return '';
      var map = window._issueEvidenceMap(id, p) || {};
      var ik = pr.issueKey;
      if (!ik || !map[ik]) {
        var t = String(pr.title || '').trim().toLowerCase();
        for (var k in map) {
          if ((map[k].promises || []).some(function(x) { return String(x.title || '').trim().toLowerCase() === t; })) { ik = k; break; }
        }
      }
      if (!ik || !map[ik]) return '';
      return _pdxEvChip(id, map[ik], 'promise');
    } catch (e) { return ''; }
  };

  <!-- Stance-at-a-Glance rendering helpers moved to stance-helpers.js -->


  // ── Camera-eye · video-evidence indicator ─────────────────────────────────
  // A small video-camera icon with an eye in the lens used to flag that VERIFIED
  // VIDEO proof — floor or committee footage — is attached to a specific item.
  // It reads as a plain "tap to watch" action, not a mystical symbol. It is
  // deliberately reserved for video: text-only citations and social posts never
  // get one, so the cue stays meaningful. The three helpers below resolve the
  // watchable link for each surface, then `_pdxVideoEye` renders the icon as a
  // one-tap link (jumping to the timestamp when one exists) with a "Watch video
  // evidence" tooltip. All return '' / null when there is no real video, so
  // callers can drop them in unconditionally.

  // Inline SVG: a video camera outline with an eye looking out of the lens —
  // reads instantly as "video evidence available, tap to watch" rather than a
  // mystical symbol. Camera body + viewfinder hump + record dot frame an almond
  // eye and pupil sitting inside the lens ring. Uses currentColor so the gold
  // theme + glow come entirely from the .pdx-eye CSS.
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

  <!-- _pdxItemVideo + _pdxIssueVideo moved to stance-helpers.js -->

  // Same as _pdxIssueVideo, but recovers a promise's issueKey by title the way
  // _pdxPromiseEvidenceLink does, so a live record whose promise lost its key
  // still lights up.
  window._pdxPromiseVideo = function(id, p, pr) {
    try {
      if (!pr || typeof window._issueEvidenceMap !== 'function') return null;
      var map = window._issueEvidenceMap(id, p) || {};
      var ik = pr.issueKey;
      if (!ik || !map[ik]) {
        var t = String(pr.title || '').trim().toLowerCase();
        for (var k in map) {
          if ((map[k].promises || []).some(function(x){ return String(x.title || '').trim().toLowerCase() === t; })) { ik = k; break; }
        }
      }
      return (ik && map[ik]) ? window._pdxIssueVideo(id, p, ik) : null;
    } catch (e) { return null; }
  };

  <!-- _pdxVideoEye moved to stance-helpers.js -->

  // A bigger, unmissable gold "Watch Video" pill (eye + label + timestamp) for
  // use inside contexts that are themselves buttons/rows — Stance at a Glance and
  // the Home Team views — where a plain anchor would be invalid or get lost. It
  // is a span that opens the in-app player on tap/Enter and never triggers the
  // row it sits on. Returns '' when there's no watchable clip.
  window._pdxWatchPill = function (video, opts) {
    if (!video || !video.url) return '';
    opts = opts || {};
    var jsUrl = String(video.url).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    var jsTs = String(video.timestamp || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
    var open = 'event.stopPropagation();event.preventDefault();window._pdxOpenVideo(\'' + jsUrl + '\',{timestamp:\'' + jsTs + '\'});';
    var tip = 'Watch video evidence' + (video.timestamp ? ' — jumps to ' + _pdxEyeEsc(video.timestamp) : '');
    var ts = video.timestamp ? '<span class="pdx-watch-pill-ts">' + _pdxEyeEsc(video.timestamp) + '</span>' : '';
    var label = opts.label || 'Watch Video';
    return '<span class="pdx-watch-pill ' + (opts.cls || '') + '" role="link" tabindex="0" title="' + tip +
      '" aria-label="' + tip + '" onclick="' + open + '" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){' + open + '}">' +
      '<span class="pdx-eye pdx-watch-pill-eye" aria-hidden="true">' + _PDX_EYE_SVG + '</span>' +
      '<span class="pdx-watch-pill-txt">' + label + '</span>' + ts + '</span>';
  };

  // ── In-app HLS video player ────────────────────────────────────────────
  // Plays a le.utah.gov floor/committee citation inline instead of bouncing the
  // visitor to the heavy desktop archive page (which on phones frequently failed
  // to start the clip). It resolves the underlying HLS stream + start offset via
  // the /api/leg-video function, then plays it with native HLS on iOS/Safari and
  // hls.js everywhere else, seeked to the exact moment. If anything fails, the
  // official archive is offered as a one-tap fallback so evidence is never lost.
  window._pdxIsLegVideoUrl = function (u) {
    return /le\.utah\.gov\/av\/(floor|committee)Archive\.jsp/i.test(String(u || ''));
  };

  // Deep-link a YouTube URL to a cited moment. A pinpoint timestamp is one of the
  // things the Evidence Strength score rewards, but for a YouTube clip it was only
  // ever shown as a label — the link still opened the video at 0:00. This appends
  // YouTube's own `t=<seconds>s` start parameter so a cited "24:42" actually jumps
  // there. Accepts "mm:ss" / "h:mm:ss" (or bare seconds); returns the URL unchanged
  // for a non-YouTube link, a missing timestamp, or a URL that already has a start.
  window._pdxYtDeepLink = function (url, ts) {
    var u = String(url || '');
    if (!u || !ts || !/youtu\.?be|youtube\.com/i.test(u) || /[?&#]t=/.test(u)) return u;
    var parts = String(ts).trim().split(':');
    var secs = 0;
    for (var i = 0; i < parts.length; i++) {
      var n = parseInt(parts[i], 10);
      if (isNaN(n)) return u;
      secs = secs * 60 + n;
    }
    if (!secs) return u;
    return u + (u.indexOf('?') === -1 ? '?' : '&') + 't=' + secs + 's';
  };

  (function () {
    var modal, videoEl, hls, lastFocus;
    var HLS_LIB = 'https://cdn.jsdelivr.net/npm/hls.js@1.5.20/dist/hls.min.js';
    var libState = 0, libCbs = []; // 0 idle · 1 loading · 2 ready · 3 failed

    function fmt(sec) {
      sec = Math.max(0, Math.floor(sec || 0));
      var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
      var mm = (h && m < 10) ? '0' + m : '' + m;
      var ss = s < 10 ? '0' + s : '' + s;
      return (h ? h + ':' + mm : mm) + ':' + ss;
    }

    function ensureLib(cb) {
      if (window.Hls) { cb(true); return; }
      libCbs.push(cb);
      if (libState === 1) return;
      libState = 1;
      var s = document.createElement('script');
      s.src = HLS_LIB; s.async = true;
      s.onload = function () { libState = 2; libCbs.splice(0).forEach(function (f) { f(!!window.Hls); }); };
      s.onerror = function () { libState = 3; libCbs.splice(0).forEach(function (f) { f(false); }); };
      document.head.appendChild(s);
    }

    function ensureModal() {
      if (modal) return;
      modal = document.createElement('div');
      modal.className = 'pdx-vid-modal';
      modal.id = 'pdx-vid-modal';
      modal.setAttribute('hidden', '');
      var eye = (typeof _PDX_EYE_SVG === 'string') ? _PDX_EYE_SVG : '';
      modal.innerHTML =
        '<div class="pdx-vid-backdrop" data-pdx-vid-dismiss></div>' +
        '<div class="pdx-vid-box" role="dialog" aria-modal="true" aria-label="Video evidence player">' +
          '<div class="pdx-vid-head">' +
            '<span class="pdx-eye" aria-hidden="true">' + eye + '</span>' +
            '<div class="pdx-vid-htext">' +
              '<div class="pdx-vid-kicker">▶ Video evidence</div>' +
              '<div class="pdx-vid-title"></div>' +
            '</div>' +
            '<button type="button" class="pdx-vid-close" aria-label="Close video" data-pdx-vid-dismiss>&times;</button>' +
          '</div>' +
          '<div class="pdx-vid-stage">' +
            '<video class="pdx-vid-el" playsinline controls preload="metadata"></video>' +
            '<div class="pdx-vid-state">' +
              '<div class="pdx-vid-spinner"></div>' +
              '<div class="pdx-vid-state-msg">Loading official video…</div>' +
            '</div>' +
          '</div>' +
          '<div class="pdx-vid-foot">' +
            '<span class="pdx-vid-ts"></span>' +
            '<a class="pdx-vid-srclink" target="_blank" rel="noopener">Open on le.utah.gov ↗</a>' +
          '</div>' +
        '</div>';
      document.body.appendChild(modal);
      videoEl = modal.querySelector('.pdx-vid-el');
      modal.addEventListener('click', function (e) {
        if (e.target.closest('[data-pdx-vid-dismiss]')) close();
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && modal && !modal.hasAttribute('hidden')) close();
      });
    }

    function setState(visible, msg, fallbackUrl) {
      var st = modal.querySelector('.pdx-vid-state');
      if (!visible) { st.setAttribute('hidden', ''); return; }
      st.removeAttribute('hidden');
      var html = fallbackUrl
        ? '<div class="pdx-vid-state-msg">' + _pdxEyeEsc(msg) + '</div>' +
          '<a class="pdx-vid-open-official" target="_blank" rel="noopener" href="' +
          _pdxEyeEsc(fallbackUrl) + '"><span aria-hidden="true">▶</span> Watch on le.utah.gov</a>'
        : '<div class="pdx-vid-spinner"></div><div class="pdx-vid-state-msg">' + _pdxEyeEsc(msg) + '</div>';
      st.innerHTML = html;
    }

    function teardown() {
      try { if (hls) { hls.destroy(); hls = null; } } catch (e) {}
      if (videoEl) {
        try { videoEl.pause(); } catch (e) {}
        try { videoEl.removeAttribute('src'); videoEl.load(); } catch (e) {}
      }
    }

    function close() {
      if (!modal) return;
      teardown();
      modal.setAttribute('hidden', '');
      document.body.classList.remove('pdx-vid-open');
      try { if (lastFocus && lastFocus.focus) lastFocus.focus(); } catch (e) {}
    }

    function seekAndPlay(offset) {
      var done = false;
      function go() {
        if (done) return; done = true;
        if (offset > 0) { try { videoEl.currentTime = offset; } catch (e) {} }
        var pr = videoEl.play();
        if (pr && pr.catch) pr.catch(function () {}); // muted-autoplay rules; controls remain
      }
      videoEl.addEventListener('loadedmetadata', go, { once: true });
      setTimeout(go, 2000); // safety if metadata already cached
    }

    function play(src, offset, archiveUrl) {
      offset = offset || 0;
      // Native HLS (iOS Safari, macOS Safari) — no library needed.
      if (videoEl.canPlayType('application/vnd.apple.mpegurl')) {
        videoEl.src = src;
        setState(false);
        seekAndPlay(offset);
        return;
      }
      ensureLib(function (ok) {
        if (ok && window.Hls && window.Hls.isSupported()) {
          hls = new window.Hls({ startPosition: offset > 0 ? offset : -1 });
          hls.loadSource(src);
          hls.attachMedia(videoEl);
          hls.on(window.Hls.Events.MANIFEST_PARSED, function () { setState(false); seekAndPlay(offset); });
          hls.on(window.Hls.Events.ERROR, function (evt, data) {
            if (data && data.fatal) {
              teardown();
              setState(true, 'This video could not stream in the app. It will play on the official archive.', archiveUrl);
            }
          });
        } else {
          // Last resort: hand the element the stream directly.
          videoEl.src = src;
          setState(false);
          seekAndPlay(offset);
        }
      });
    }

    window._pdxOpenVideo = function (url, opts) {
      opts = opts || {};
      if (!url) return;
      if (!window._pdxIsLegVideoUrl(url)) { window.open(window._pdxYtDeepLink(url, opts.timestamp), '_blank', 'noopener'); return; }
      ensureModal();
      lastFocus = document.activeElement;
      teardown();
      modal.removeAttribute('hidden');
      document.body.classList.add('pdx-vid-open');
      modal.querySelector('.pdx-vid-title').textContent = opts.title || 'Official floor / committee video';
      var srcLink = modal.querySelector('.pdx-vid-srclink');
      srcLink.href = url;
      var tsEl = modal.querySelector('.pdx-vid-ts');
      tsEl.textContent = opts.timestamp ? 'Jumps to ' + opts.timestamp : '';
      setState(true, 'Loading official video…');

      fetch('/api/leg-video?url=' + encodeURIComponent(url))
        .then(function (r) { return r.ok ? r.json() : r.json().then(function (d) { throw new Error(d && d.error || 'unavailable'); }); })
        .then(function (data) {
          if (!data || !data.hls) throw new Error('No stream');
          if (data.title) modal.querySelector('.pdx-vid-title').textContent = data.title;
          if (!opts.timestamp && data.offset) tsEl.textContent = 'Jumps to ' + fmt(data.offset);
          play(data.hls, data.offset || 0, url);
        })
        .catch(function () {
          setState(true, 'Watch this clip on the official Utah Legislature archive.', url);
        });
    };
  })();

  // Catch every other floor/committee video link on the page — the "Watch video"
  // buttons in evidence rows, banners, Spotlight, Stance at a Glance and the Home
  // Team views are plain <a href> to the archive — and route them through the same
  // in-app player. Capture phase runs before each link's own onclick (some call
  // stopPropagation), and modifier-click / middle-click still open a normal tab.
  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a || !window._pdxIsLegVideoUrl(a.getAttribute('href') || a.href)) return;
    e.preventDefault();
    e.stopPropagation();
    var ts = a.getAttribute('data-pdx-vts') || '';
    window._pdxOpenVideo(a.href, { timestamp: ts });
  }, true);



  // ── Shared evidence surfacing ─────────────────────────────────────────
  // One set of helpers that put the gold All-Seeing Eye, a direct "Watch" jump
  // to the strongest clip, and a one-tap "See Evidence" jump into the
  // pre-filtered Evidence Locker on every card and modal — so a voter never has
  // to hunt for video proof or the on-record file. The Evidence Locker only
  // indexes current sitting Utah State Legislators, so the locker CTA is gated
  // to them (_pdxHasLocker); the direct video eye shows wherever a real clip
  // exists. Both stay silent when there's nothing on record.

  // Decorative gold All-Seeing Eye (non-link) for labelling an evidence CTA.
  window._pdxEyeGlyph = function (cls) {
    return '<span class="pdx-eye ' + (cls || '') + '" aria-hidden="true">' + _PDX_EYE_SVG + '</span>';
  };

  // Per-politician evidence tally: total on-record items, video clips (+ the
  // best watchable one), social posts, tied promises, issues touched. Memoised
  // per id and keyed on whether the full profile has loaded, so re-renders
  // across the many card surfaces don't recompute the map, while a lite→full
  // upgrade still refreshes the count.
  var _pdxEvSumCache = {};
  window._pdxEvidenceSummary = function (pid) {
    var loaded = !!(window._pdxFullIds && window._pdxFullIds.has && window._pdxFullIds.has(pid));
    var c = _pdxEvSumCache[pid];
    if (c && c.loaded === loaded) return c.val;
    var d = (typeof CMP_DATA !== 'undefined') ? CMP_DATA[pid] : null;
    var r = { items: 0, videos: 0, posts: 0, promises: 0, issues: 0, best: null, bestIssueKey: null };
    if (d && typeof window._issueEvidenceMap === 'function') {
      try {
        var p = (window.PROFILES && window.PROFILES[pid]) ? window.PROFILES[pid] : d;
        var map = window._issueEvidenceMap(pid, p) || {};
        for (var k in map) {
          var e = map[k];
          var spot = e.spotlight || [];
          if (spot.length) r.issues++;
          r.items += spot.length;
          r.promises += (e.promises || []).length;
          spot.forEach(function (s) {
            var v = (typeof window._pdxItemVideo === 'function') ? window._pdxItemVideo(s) : null;
            if (v) { r.videos++; if (!r.best || (v.timestamp && !r.best.timestamp)) { r.best = v; r.bestIssueKey = k; } }
            else { var m = s.media; if (m && (m.type === 'x_post' || m.type === 'facebook')) r.posts++; }
          });
        }
      } catch (err) {}
    }
    _pdxEvSumCache[pid] = { loaded: loaded, val: r };
    return r;
  };

  // Is the Evidence Locker populated for this politician? (It indexes current
  // sitting Utah State Legislators.) Gates whether the locker "See Evidence" CTA
  // is offered, so the jump never opens an empty file.
  window._pdxHasLocker = function (pid) {
    var d = (typeof CMP_DATA !== 'undefined') ? CMP_DATA[pid] : null;
    var p = (window.PROFILES && window.PROFILES[pid]) ? window.PROFILES[pid] : d;
    if (!p) return false;
    // Offered when the Locker actually holds something for this person. The old
    // office test was the one call site in this family that did NOT check data, so
    // it promised a file to legislators with none and hid a real one from everyone
    // else — the Locker index itself was never Utah-scoped.
    return !!(typeof window._pdxHasIssueEvidence === 'function' && window._pdxHasIssueEvidence(pid, p));
  };

  // Authoritative count of items filed in the Evidence Locker for this politician,
  // summed from the loaded library index (_pdxEvidenceIssueCountsForPerson). This
  // is the true number a voter sees once they open the Locker, so the card count
  // and the filtered library agree. Returns null while the library is still
  // loading (the underlying count fn returns null until then) so callers can fall
  // back to their own spotlight tally and never guess a number.
  window._pdxLockerItemCount = function (pid) {
    if (!pid || typeof window._pdxEvidenceIssueCountsForPerson !== 'function') return null;
    var counts = window._pdxEvidenceIssueCountsForPerson(pid);
    if (!counts) return null;
    var n = 0;
    for (var k in counts) n += counts[k];
    return n;
  };

  // JS-string-escape a raw politician id for an inline onclick (the Locker
  // filters on the unsanitized id, so it must pass through verbatim).
  function _pdxEvJsId(pid) {
    return String(pid == null ? '' : pid).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  }

  // Compact evidence row for any politician card (small/medium, Relevant to Me,
  // favourites, compare). Gold All-Seeing Eye + video count jumping straight to
  // the strongest clip, plus a one-tap "See Evidence" into the pre-filtered
  // Locker. Returns '' when there is neither a watchable clip nor a lockable file.
  window._pdxEvidenceRow = function (pid, opts) {
    opts = opts || {};
    var t = window._pdxEvidenceSummary(pid);
    var hasLocker = window._pdxHasLocker(pid);
    // Prefer the real Evidence Locker tally over the spotlight-derived count, so
    // the "See Evidence" jump appears for every sitting legislator who actually
    // has filed records — even when none have been pulled into a Spotlight yet —
    // and the number shown matches what the filtered Locker opens to. Falls back
    // to the spotlight count while the library loads; the honesty gate still
    // holds (a legislator with zero filed items shows no locker CTA).
    var lockerN = (hasLocker && typeof window._pdxLockerItemCount === 'function') ? window._pdxLockerItemCount(pid) : null;
    var itemN = (lockerN !== null) ? lockerN : t.items;
    var showLocker = !!(hasLocker && itemN);
    var hasWatch = !!(t.videos && t.best && t.best.url);
    if (!hasWatch && !showLocker) return '';
    var jsId = _pdxEvJsId(pid);
    var html = '';
    if (hasWatch && typeof window._pdxVideoEye === 'function') {
      var eye = window._pdxVideoEye(t.best, { stop: true, cls: 'pdx-evrow-eye' });
      var ts = t.best.timestamp ? '<span class="pdx-evrow-ts">@ ' + _pdxEyeEsc(t.best.timestamp) + '</span>' : '';
      html += '<a href="' + _pdxEyeEsc(t.best.url) + '" target="_blank" rel="noopener" class="pdx-evrow-watch" ' +
        'onclick="event.stopPropagation();" title="Watch the strongest video evidence on record" ' +
        'aria-label="Watch video evidence">' + eye +
        '<span class="pdx-evrow-watch-txt">Watch ' + (t.videos > 1 ? '<strong>' + t.videos + '</strong> Videos' : 'Video') + '</span>' + ts + '</a>';
    }
    if (showLocker) {
      html += '<button type="button" class="pdx-evrow-see' + (hasWatch ? '' : ' is-solo') + '" ' +
        'onclick="event.stopPropagation();window._pdxOpenEvidenceLocker&&window._pdxOpenEvidenceLocker({pol:\'' + jsId + '\'});" ' +
        'aria-label="See the evidence on record — opens the Evidence Locker filtered to this official">' +
        window._pdxEyeGlyph('pdx-evrow-see-eye') + 'See Evidence <span class="pdx-evrow-see-n">' + itemN + '</span> ↗</button>';
    }
    return '<div class="pdx-evrow">' + html + '</div>';
  };

  // Prominent evidence banner for the medium + full profile modals: the same gold
  // All-Seeing Eye and direct-Watch / See-Evidence actions as the card row, but
  // weightier, so evidence is impossible to miss the moment a profile opens.
  window._pdxEvidenceBanner = function (pid, opts) {
    opts = opts || {};
    var t = window._pdxEvidenceSummary(pid);
    var hasLocker = window._pdxHasLocker(pid);
    // Same authoritative-count preference as the card row: when the Locker library
    // has loaded, use its true item count for both the gate and the headline so the
    // banner agrees with the filtered Locker; fall back to the spotlight tally until
    // then.
    var lockerN = (hasLocker && typeof window._pdxLockerItemCount === 'function') ? window._pdxLockerItemCount(pid) : null;
    var itemN = (lockerN !== null) ? lockerN : t.items;
    var showLocker = !!(hasLocker && itemN);
    var hasWatch = !!(t.videos && t.best && t.best.url);
    if (!hasWatch && !showLocker) return '';
    var jsId = _pdxEvJsId(pid);
    var _d = (typeof CMP_DATA !== 'undefined') ? CMP_DATA[pid] : null;
    var _p = (window.PROFILES && window.PROFILES[pid]) ? window.PROFILES[pid] : _d;
    var first = (_p && _p.name) ? String(_p.name).split(' ')[0] : 'this official';
    var fullName = (_p && _p.name) ? _p.name : first;
    var openLocker = "window._pdxOpenEvidenceLocker&&window._pdxOpenEvidenceLocker({pol:'" + jsId + "'});";
    var counts = [];
    if (t.videos) counts.push('<span class="pdx-evb-chip is-video">' + window._pdxEyeGlyph('pdx-evb-chip-eye') + '<strong>' + t.videos + '</strong> video' + (t.videos === 1 ? '' : 's') + '</span>');
    if (t.posts) counts.push('<span class="pdx-evb-chip">𝕏 ' + t.posts + ' post' + (t.posts === 1 ? '' : 's') + '</span>');
    if (t.promises) counts.push('<span class="pdx-evb-chip">🤝 ' + t.promises + ' promise' + (t.promises === 1 ? '' : 's') + '</span>');

    // Featured-video context — the issue the strongest clip ties to (from cached
    // evidence metadata), or a neutral "Latest floor video" when it carries no tag.
    var vctx = '';
    if (hasWatch) {
      var vlabel = (t.bestIssueKey && typeof window._issueLabel === 'function') ? (window._issueLabel(t.bestIssueKey) || '') : '';
      var kindWord = (t.best.kind ? (t.best.kind.charAt(0).toUpperCase() + t.best.kind.slice(1) + ' ') : 'Latest floor ');
      var vtext = vlabel ? ('Video on ' + vlabel) : (kindWord + 'video');
      vctx = '<div class="pdx-evb-vctx"><span class="pdx-evb-vctx-ico" aria-hidden="true">▶</span>' + _pdxEyeEsc(vtext) +
        (t.best.timestamp ? ' <span class="pdx-evb-vctx-ts">@ ' + _pdxEyeEsc(t.best.timestamp) + '</span>' : '') + '</div>';
    }

    var watchBtn = '';
    if (hasWatch) {
      var ts = t.best.timestamp ? ' <span class="pdx-evb-ts">@ ' + _pdxEyeEsc(t.best.timestamp) + '</span>' : '';
      watchBtn = '<a href="' + _pdxEyeEsc(t.best.url) + '" target="_blank" rel="noopener" class="pdx-evb-watch" ' +
        'onclick="event.stopPropagation();" aria-label="Watch the strongest video evidence">' +
        '<span class="pdx-evb-watch-ico" aria-hidden="true">▶</span> Watch Video' + ts + '</a>';
    }
    var seeBtn = '';
    if (showLocker) {
      seeBtn = '<button type="button" class="pdx-evb-see' + (hasWatch ? '' : ' is-primary') + '" ' +
        'onclick="event.stopPropagation();' + openLocker + '" ' +
        'aria-label="Open the Evidence Locker filtered to this official">📂 See Evidence · ' + itemN + ' ↗</button>';
    }

    // The headline count is itself a jump into the filtered Locker (only where the
    // Locker actually holds a file; a watch-only banner keeps it as plain text).
    //
    // `opts.archive` reframes the same banner as the END of the evidence path
    // rather than the top of the profile. Read at the top, "142 pieces of evidence
    // on record" is a headline tally — a second big number competing with the one
    // score, and one that says nothing about whether the person kept their word.
    // Read in the receipts stage, after the stances and feeds that cite this
    // material item by item, the honest framing is "here is the raw file those
    // citations came out of". Same gate, same counts, same actions; only the two
    // lines of framing copy change, and only where the caller asks for it.
    var archive = !!opts.archive;
    var label = itemN
      ? (archive
          ? ('The full file · ' + itemN + ' item' + (itemN === 1 ? '' : 's'))
          : (itemN + ' piece' + (itemN === 1 ? '' : 's') + ' of evidence on record'))
      : (archive ? 'The full video file' : 'Video evidence on record');
    var kicker = archive
      ? '📂 Everything cited above, in one place'
      : '📹 Video &amp; evidence on record';
    var headline = showLocker
      ? '<button type="button" class="pdx-evb-headline-btn" onclick="event.stopPropagation();' + openLocker + '" ' +
          'title="Open the Evidence Locker filtered to this official" ' +
          'aria-label="Open the Evidence Locker filtered to ' + _pdxEyeEsc(fullName) + '">' +
          '<span class="pdx-evb-headline">' + label + '</span>' +
          '<span class="pdx-evb-headline-cue" aria-hidden="true">open file ↗</span></button>'
      : '<div class="pdx-evb-headline">' + label + '</div>';

    var browse = showLocker
      ? '<button type="button" class="pdx-evb-browse" onclick="event.stopPropagation();' + openLocker + '" ' +
          'aria-label="Browse all evidence for ' + _pdxEyeEsc(fullName) + ' in the Evidence Locker">' +
          'Browse all evidence for ' + _pdxEyeEsc(first) + ' <span aria-hidden="true">→</span></button>'
      : '';

    return '<div class="pdx-evb">' +
        '<div class="pdx-evb-icon" aria-hidden="true">' + window._pdxEyeGlyph('pdx-evb-icon-eye') + '</div>' +
        '<div class="pdx-evb-main">' +
          '<div class="pdx-evb-kicker">' + kicker + '</div>' +
          headline +
          (counts.length ? '<div class="pdx-evb-counts">' + counts.join('') + '</div>' : '') +
          vctx +
        '</div>' +
        '<div class="pdx-evb-actions">' + watchBtn + seeBtn + '</div>' +
        browse +
      '</div>';
  };

  // ── View Full Stance Record ──────────────────────────────────────────
  // One prominent, impossible-to-miss jump to the complete per-issue record —
  // every documented position, its curated-evidence depth, connected promises /
  // on-record items, and an honest "No record yet" for the gaps. It is the escape
  // hatch that lets "Stance at a Glance" and "Key Issue Stances" stay the clean
  // summarized views. The CTA and its destination read ONLY from already-cached
  // sources (the resolved stance list, window._issueEvidenceMap, and the loaded
  // Evidence Locker depth index), so there is no new network cost.

  <!-- _pdxStanceRecordStats moved to stance-helpers.js -->

  // The Full Stance Record button and its overlay were retired. What remains in
  // this slot is the whole-person share control that used to sit beside it — it
  // arrives hidden and pending, and receipt-cards.js reveals or removes it.
  window._pdxStanceRecordCta = function (id, p) {
    try {
      var slot = window._pdxWordRecordShareSlot(id);
      return slot ? '<div class="modal-section pdx-fsr-wrap">' + slot + '</div>' : '';
    } catch (e) { return ''; }
  };

  // One place the slot is written, used by both surfaces below — so what the
  // profile offers and what the Full Stance Record offers can never be two
  // different things. Returns '' when the share module is not loaded, which is
  // the honest answer: no module, no card, no button.
  window._pdxWordRecordShareSlot = function (id) {
    try {
      var RC = window.PDXReceiptCards;
      if (!RC || typeof RC.buttonHtml !== 'function') return '';
      var html = RC.buttonHtml({ pid: id, whole: true, block: true, stopKeys: true });
      if (!html) return '';
      // The sweep runs on content that was still a string when the last one went
      // past. Deferred to the next task rather than called inline for the same
      // reason every other host surface defers it: this markup is not in the DOM
      // yet.
      try {
        setTimeout(function () {
          try { if (RC.hydrate) RC.hydrate(document); } catch (e) {}
        }, 0);
      } catch (e) {}
      return '<div class="pdx-fsr-share">' + html + '</div>';
    } catch (e) { return ''; }
  };

  <!-- _pdxStanceRecordMiniLink moved to stance-helpers.js -->


  // ── "Suggest a receipt / Track this issue" bridge ─────────────────────
  // A single, low-friction on-ramp that turns a visible gap (a "No record yet"
  // row, a thin profile, a sparse Evidence Locker issue group) into a suggestion
  // flow. It reuses the EXISTING Community Exchange deep-link verbatim
  // (PDXCommunity.openForIssue) — no new submission flow and no network request:
  // the Exchange opens pre-filtered to the issue, with the politician carried as
  // light context so the user lands in the right place. `issueKey` may be empty
  // (thin-profile case) — the Exchange then opens scoped to just the politician.
  window._pdxSuggestReceipt = function (issueKey, label, polName) {
    try { if (typeof window._pdxCloseStanceRecord === 'function') window._pdxCloseStanceRecord(); } catch (e) {}
    try { if (typeof window._pdxElCloseModal === 'function') window._pdxElCloseModal(); } catch (e) {}
    try {
      if (window.PDXCommunity && typeof window.PDXCommunity.openForIssue === 'function') {
        window.PDXCommunity.openForIssue(issueKey || '', label || '', polName || '');
        return;
      }
    } catch (e) {}
    // Last-resort fallback if the Exchange module hasn't initialised yet.
    try { location.hash = '#community-exchange'; } catch (e) {}
  };

  // Build a quiet, reusable "suggest a receipt" cue button (Evidence-blue) for the
  // thin-profile and Evidence-Locker surfaces. `opts.issue`/`opts.issueLabel`
  // pre-filter the Exchange; `name` is carried as politician context. Returns a
  // self-contained button that calls _pdxSuggestReceipt on click.
  window._pdxSuggestCueHtml = function (name, opts) {
    opts = opts || {};
    function esc(s) {
      if (typeof window._slEsc === 'function') return window._slEsc(s);
      return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' })[c]; });
    }
    function jsA(s) { return esc(String(s == null ? '' : s).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\r?\n/g, ' ')); }
    var label = opts.label || 'Several issues still have no record. Help build it';
    var cls = opts.cls ? ('pdx-suggest-cue ' + opts.cls) : 'pdx-suggest-cue';
    var who = name ? (' for ' + esc(String(name).split(' ')[0])) : '';
    return '<button type="button" class="' + cls + '" ' +
      'onclick="window._pdxSuggestReceipt&&window._pdxSuggestReceipt(\'' + jsA(opts.issue || '') + '\',\'' + jsA(opts.issueLabel || '') + '\',\'' + jsA(name || '') + '\');" ' +
      'title="Open the Community Exchange to suggest a receipt' + who + '">' +
      (opts.ico || '🔎') + ' ' + esc(label) + ' <span aria-hidden="true">→</span></button>';
  };

  // ── Issue-tie chip ───────────────────────────────────────────────────
  // Renders a small chip naming the Alignment Tool issue a Spotlight item is
  // tied to, given an ISSUE_MAP key. This is what makes a Spotlight headline
  // read as connected to the issue positions shown in the Candidate Snapshot:
  // the chip uses the SAME label the Snapshot and Alignment Tool use, so a
  // visitor sees "this news is about the same issue I just read their stance on."
  // Returns '' when the key is missing or unknown, so callers can drop it in
  // unconditionally. `prefix` overrides the lead-in wording.
  window._issueTagHtml = function(issueKey, prefix) {
    try {
      if (!issueKey || typeof ISSUE_MAP === 'undefined' || !ISSUE_MAP || !ISSUE_MAP[issueKey]) return '';
      var lbl = ISSUE_MAP[issueKey].label || 'this issue';
      var lead = prefix || 'On the issue:';
      // The chip wears the issue's own colour (issue-colors.js), so the tie reads
      // as the same issue the reader just saw in the Stance Library or on a Word
      // vs Action row rather than as a generic "related" badge.
      var ic = (window.PDXIssueColors && typeof window.PDXIssueColors.styleFor === 'function')
        ? ' style="' + window.PDXIssueColors.styleFor(issueKey) + '"' : '';
      return '<span class="pdx-issue-tie"' + ic + ' title="This Spotlight item connects to the &quot;' + lbl +
        '&quot; position — compare it in the Alignment Tool.">🔗 ' + lead + ' ' + lbl + '</span>';
    } catch (e) { return ''; }
  };

  // Resolve just the human label for an ISSUE_MAP key (e.g. '💧 Save the Great
  // Salt Lake'). Returns '' for an unknown/missing key so callers can drop it in
  // unconditionally. Used by the full Spotlight modal to label an item's issue
  // bridge with the SAME wording the Snapshot and Alignment Tool show, so a
  // Spotlight headline reads as connected to a position the voter just compared.
  window._issueLabel = function(issueKey) {
    try {
      if (!issueKey || typeof ISSUE_MAP === 'undefined' || !ISSUE_MAP || !ISSUE_MAP[issueKey]) return '';
      return ISSUE_MAP[issueKey].label || '';
    } catch (e) { return ''; }
  };


  // ── The limited-record card (formerly "Candidate Snapshot") ──────────
  // WHAT THIS IS NOW. A member or candidate with no scorable record still needs
  // one thing the shared shell cannot derive: WHY the record is thin. ⚖️ Word vs
  // Action can say "11 documented statements on file and no formal action to
  // test any of them against yet" — it cannot know that the reason is a
  // challenger who has never held the seat, an official three months into a
  // first term, or someone who lost a primary in June. That is what this card
  // explains, plus the two paths that still work without a record (compare on
  // values, follow the Spotlight) and an honest list of what is being gathered.
  //
  // WHAT IT USED TO BE, AND WHY THAT CHANGED. It was "Candidate Snapshot": a
  // full structured overview mounted ABOVE the verdict, opening with a jump
  // index ("One read on <name>, three ways"), a distribution strip of ✓/✗/~
  // chips, and every documented position as its own row with a direction badge,
  // a 🗳 Recorded / 💬 Stated basis tag and an inline match verdict. On a thin
  // member that meant a reader met a summary, a shape, an issue list and a
  // per-issue vocabulary — and then met ⚖️ Word vs Action's summary, shape strip,
  // issue index and four-bucket vocabulary one section later, computed from a
  // different pool and free to disagree. Executive profiles never had the first
  // set, which is precisely why the two lanes did not read as one product.
  //
  // Those four halves are retired here rather than restyled: the shared shell
  // renders them for members exactly as it does for executives. What survives is
  // the half the shell has no way to produce.
  //
  // THE CARD IS DEMOTED TWICE. First under ⚖️ Word vs Action; now under 🌳 All
  // Issues by Topic as well, at the foot of the verdict stage. The first demotion
  // stopped it from answering the score's question before the score did. The
  // second stopped it from standing between a reader and the browse gateway —
  // and this card fires ONLY on the profiles where that gateway is the whole of
  // the substance, so it was delaying the tree on exactly the profiles that had
  // nothing else to offer. The reading order on a thin member is now the reading
  // order on Trump: identity, Direction Match, the issues by topic, and then —
  // where there is a gap to explain — the context for the gap.
  //
  // WHAT IT CARRIES IS ONLY WHAT NOTHING ELSE CAN. Four blocks, not eight: why
  // the record is thin, where the positions are browsed, what the alignment match
  // actually rests on, and what is being gathered. The at-a-glance facts row, the
  // Spotlight sub-card, the duplicate action pair and the foot hint were all
  // restatements of the letterhead, the banners, the rail or the Spotlight, and
  // each one is tombstoned at its old position below.
  //
  // Returns '' for a full record (or on any error) so it never shows there and
  // the caller can cleanly fall back to the plain thin notice.
  window._renderCandidateSnapshot = function(id, p, opts) {
    p = p || {}; opts = opts || {};
    if (!opts.isThin) return '';
    try {
      var name = (p.name || 'This candidate');
      var first = String(name).split(' ')[0] || 'They';
      var is2026 = (typeof window._pdx2026Candidate === 'function') && window._pdx2026Candidate(p);
      var statusMode = (typeof window._pdxOfficeStatus === 'function') ? window._pdxOfficeStatus(p) : 'office';
      var isChallenger = statusMode === 'candidate' ||
        /candidat|challenger|nominee|running/i.test(((p.office || '') + ' ' + (p.state || '')));

      // Stated positions — documented stances are keyed by the same ISSUE_MAP
      // keys the Alignment Tool uses, so each one is an issue the candidate can
      // be compared on by values. Fall back to their key issues as the stated
      // priorities they are campaigning on.
      var stanceList = (typeof window._resolveStanceList === 'function') ? (window._resolveStanceList(id, p) || []) : [];
      var keyed = stanceList.filter(function(s) { return s && s.issueKey; });
      var keyIssues = window._pdxKeyIssues(p);
      var trackedIssueCount = keyed.length || keyIssues.length;

      // ── Honest "Limited Record" lede ─────────────────────────────────
      // Only promise "the issues below" when there is actually something there
      // (documented positions or campaign priorities); on a bio-only profile
      // that clause would dangle, so it is dropped.
      var _hasStands = (stanceList.length || keyIssues.length) > 0;
      var _standsClause = _hasStands ? 'starting with where they stand on the issues below, ' : '';
      // A 2026 candidate who lost at convention or withdrew is no longer on the
      // ballot — describing them as actively "running" would be inaccurate. When
      // the record says so (candidacyStatus), the lede tells that story honestly
      // instead and frames any positions below as what they campaigned on.
      var _candStatus = String(p.candidacyStatus || p.status || '').toLowerCase();
      var _lostPrimaryCand = (_candStatus === 'eliminated_primary' || _candStatus === 'lost_primary');
      var _inactiveCand = (_lostPrimaryCand || _candStatus === 'eliminated' || _candStatus === 'withdrew' ||
        _candStatus === 'withdrawn' || _candStatus === 'lost' || _candStatus === 'defeated' ||
        _candStatus === 'suspended' || _candStatus === 'conceded');
      var lede;
      if (isChallenger && _inactiveCand) {
        var _verb = _lostPrimaryCand
          ? 'lost the ' + (is2026 ? '2026 ' : '') + 'primary and is not advancing to the general election'
          : (_candStatus === 'withdrew' || _candStatus === 'withdrawn' || _candStatus === 'suspended')
            ? 'withdrew from the ' + (is2026 ? '2026 ' : '') + 'race before the ballot was set'
            : 'ran in ' + (is2026 ? '2026' : 'this race') + ' but did not advance past the nominating stage';
        lede = first + ' ' + _verb + ', so there is <strong>no governing record to test their word against</strong>. ' +
          (_hasStands
            ? 'What is on this profile is what ' + first + ' campaigned on — their stated positions and priorities, kept here for the record.'
            : 'This profile reflects only what is verifiable from public records, so positions are intentionally left out rather than invented.');
      } else if (isChallenger) {
        lede = first + ' is running' + (is2026 ? ' in 2026' : '') + ' and does not yet hold this office, so <strong>there is no formal record yet to test their word against</strong> — and that\'s expected this early. We\'re building a clear picture of ' + first + '\'s values and positions over time, ' + _standsClause + 'adding votes and sources as the race develops.';
      } else {
        // NOT EVERY OFFICEHOLDER WITHOUT A RECORD IS EARLY IN THEIR TERM. This
        // branch said "early in their term … having little on file to test this
        // early is normal" to every non-challenger who reached the card, which
        // over a legislator seated a decade ago tells the reader the one thing
        // that would make an empty file forgivable, and it is not true. Read
        // the tenure the roster already carries and say which of the three it
        // actually is; prefer the reviewed sentence from
        // db/vr-utah-empty-file-notes.json when a human has written one for
        // this file.
        var _t = (typeof window._pdxTenure === 'function') ? window._pdxTenure(p) : null;
        var _tYears = (_t && isFinite(_t.years)) ? Number(_t.years) : null;
        var _wasHolder = !!(_t && _t.current === false);
        var _early = !_wasHolder && (_tYears === null || _tYears < 2);
        var _why = '';
        try {
          var _FX = window.PDXFormalIndex;
          var _n = (_FX && typeof _FX.emptyNote === 'function') ? _FX.emptyNote(id) : null;
          _why = (_n && _n.note) ? String(_n.note) : '';
        } catch (e) { _why = ''; }
        if (_wasHolder) {
          lede = (_why || 'This is an archived record of an office ' + first + ' no longer holds, and PolitiDex holds no formal act for it.') +
            ' <strong>Nothing here has been tested against a vote</strong>, so there is nothing to score. ' +
            (_hasStands ? 'What is below is what we hold: stated positions, kept for the record.' : 'This profile reflects only what is verifiable from public records, so positions are left out rather than invented.');
        } else if (_early) {
          lede = first + ' is early in their term, so <strong>little of their word has been tested by a formal action yet</strong> — having little on file to test this early is normal. We\'re building a clear picture of ' + first + '\'s values and positions over time, ' + _standsClause + 'adding more of their voting record as it develops.';
        } else {
          var _since = (_t && _t.start && _t.start.year) ? String(_t.start.year) : '';
          lede = (_why || 'PolitiDex holds no formal act for this file, so <strong>none of ' + first + '\'s word has been tested against a vote yet</strong>.') +
            (_since ? ' ' + first + ' has held this office since ' + _since + ', so this is a gap in our documentation rather than a record that has not had time to form.' : ' This is a gap in our documentation rather than a record that has not had time to form.') +
            ' We\'re building the picture from sources we can cite, ' + _standsClause + 'adding formal actions as they are confirmed.';
        }
      }

      // ── THE AT-A-GLANCE FACTS ROW IS RETIRED ──────────────────────────
      // It printed Seat, Party, the next-election date and — for a candidate off
      // the ballot — a Race status chip. Every one of the four is already on the
      // screen above this card, in a surface that owns it:
      //
      //   • Seat      → the letterhead's office eyebrow and district·state line.
      //   • Party     → the letterhead's party chip. Identity, in one place.
      //   • Next election → the election-status banner in the identity stage,
      //     which prints the same label, the same date and a countdown besides.
      //   • Race status  → the candidacy status banner in the identity stage,
      //     which is the loudest thing on the profile when someone is out of the
      //     race, AND this card's own lede, which already says they lost the
      //     primary or left the ballot in a whole sentence.
      //
      // This card had earlier lost its coverage and pledge tallies for the same
      // reason: a count restated in a second vocabulary is a second answer. The
      // facts row was the same mistake in identity data. What is left here is the
      // one thing nothing else on the profile can derive — WHY the record is thin.

      // ── What they stand for ───────────────────────────────────────────
      // THE PER-ISSUE LIST THAT USED TO LIVE HERE IS RETIRED. It rendered every
      // documented position as its own row with a direction badge (✓ Supports /
      // ✗ Opposes / ~ Mixed), a basis tag (🗳 Recorded / 💬 Stated) and, when the
      // visitor had Alignment picks, an inline match verdict (✓ You match / ~
      // Partial / ✗ You differ) — a complete second issue index, with a second
      // per-issue vocabulary, sitting above the one ⚖️ Word vs Action publishes.
      //
      // Two of those words actively collided with the shared bucket language.
      // "Mixed" here meant a stance that points both ways; "Mixed" in the shape
      // strip means the RECORD went both ways on a stance. Same word, same
      // scroll, two different claims. And "Recorded" here meant "this position
      // cites a vote or bill", which is not what "the record backed it up"
      // means anywhere else on the profile.
      //
      // Nothing is lost: the positions themselves render in full in 🧭 Key Issue
      // Stances (with their sources and evidence depth), and the shared issue
      // index below the shape strip is where a reader browses them by outcome.
      // This card now points at both instead of restating either.
      var alignHasUser = (typeof _alignIssues !== 'undefined' && _alignIssues && _alignIssues.size > 0);


      // ── Issue positions (the centerpiece) ─────────────────────────────
      // The heart of a thin profile USED to be a full per-issue list here. It is
      // now a pointer — and the pointer has to name a door that is actually open
      // on THIS profile, which is why it changed.
      //
      // It used to send the reader two places, and on a thin profile neither one
      // was there. "The issue index under ⚖️ Word vs Action" is gated on the
      // two-issue floor, so on the profiles this card renders for it does not
      // draw at all. "Key Issue Stances" stopped being a heading a reader can see
      // when the positions list moved into a deferred drawer whose lid reads
      // "📋 Every documented position" — the named section was gone, sealed and
      // renamed, at the very bottom of the spine.
      //
      // It now names 🌳 All Issues by Topic, which sits directly ABOVE this card,
      // renders on exactly the profiles this card renders on, and opens each
      // issue into the same dossier. One door, and it is open.
      var standsHead, standsBody, posCountPill = '';
      if (stanceList.length) {
        standsHead = '📌 Where ' + first + ' stands';
        posCountPill = '<span class="cs-count-pill">' + stanceList.length + ' position' + (stanceList.length === 1 ? '' : 's') + '</span>';
        standsBody = '<p class="cs-stance-text">' + first + ' has <strong>' + stanceList.length + ' documented position' + (stanceList.length === 1 ? '' : 's') + '</strong> on file. ' +
          'They are grouped by topic in <strong style="color:#d8b4fe;">🌳 All Issues by Topic</strong> just above — including the ones nothing on the formal record can test yet — and each one opens its full record, with sources' +
          (alignHasUser ? ', and is matched issue-by-issue to your picks in <strong style="color:#d8b4fe;">How You Compare</strong> below.' : '.') + '</p>';
      } else if (keyIssues.length) {
        standsHead = '🎯 ' + first + '\'s campaign priorities';
        posCountPill = '<span class="cs-count-pill">' + keyIssues.length + ' issue' + (keyIssues.length === 1 ? '' : 's') + '</span>';
        standsBody = '<div class="cs-pills">' + keyIssues.slice(0, 8).map(function(i) {
          return '<span class="cs-pill-issue">🎯 ' + i + '</span>';
        }).join('') + '</div>' +
        '<p class="cs-stance-text" style="margin-top:0.5rem;">These are the priorities ' + first + ' is campaigning on. Detailed positions and sources are added as they are published.</p>';
      } else {
        // No documented positions AND no campaign priorities — the thinnest case.
        // What we say here depends on WHY the record is thin, so a blank reads as
        // an honest, intentional state rather than a half-built or broken profile.
        standsHead = '🧭 Where ' + first + ' stands';
        if (_inactiveCand) {
          // Off the ballot and nothing surfaced in the public record — say so
          // plainly and make clear the blank is deliberate, not missing data.
          standsBody = '<p class="cs-stance-text">' + first + ' ' +
            ((_candStatus === 'withdrew' || _candStatus === 'suspended') ? 'left the race' : 'did not advance past the nominating stage') +
            ', and no issue positions could be verified from the public record. Rather than invent positions, this profile is <strong>intentionally left blank here</strong> — it will only be updated if sourced statements or votes come to light.</p>';
        } else if (isChallenger) {
          // Active candidate, simply early — honest that positions are coming and
          // will be sourced, never invented, with a path to compare meanwhile.
          standsBody = '<p class="cs-stance-text">' + first + ' is early in the ' + (is2026 ? '2026 ' : '') + 'race and has not yet published detailed issue positions. We add them here only as campaign statements, questionnaires and votes are verified — never invented. In the meantime, you can still compare ' + first + ' to your own values with the Alignment Tool.</p>';
        } else {
          standsBody = '<p class="cs-stance-text">We are gathering ' + first + '\'s stated positions from public statements and the voting record as they are verified. In the meantime, you can still compare ' + first + ' to your own values with the Alignment Tool.</p>';
        }
      }
      var standsBlock = '<div class="cs-block cs-positions" id="cs-block-positions"><div class="cs-block-h">' + standsHead + posCountPill + '</div>' + standsBody + '</div>';

      // ── Alignment Tool connector ──────────────────────────────────────
      // Ties the positions above to the Personalized Alignment Tool. When the
      // visitor has saved picks it shows their match score and points to the
      // full issue-by-issue "How You Compare" breakdown lower in this same
      // profile; otherwise it invites them to set their positions so they can
      // judge the candidate by their own values, not party.
      var userMatch = (alignHasUser && typeof _calcAlignmentScore === 'function') ? _calcAlignmentScore(id) : null;
      var matchChip = '';
      if (userMatch !== null) {
        var mc = userMatch >= 70 ? '#4ade80' : userMatch >= 50 ? '#f5c842' : '#f87171';
        matchChip = '<span class="cs-align-match" style="color:' + mc + ';border-color:' + mc + '55;">🎯 ' + userMatch + '% your match</span>';
      }
      var alignText = alignHasUser
        ? ('Your saved Alignment picks are matched against ' + first + '\'s positions, issue by issue — see the full <strong>How You Compare</strong> breakdown below.')
        : (trackedIssueCount > 0
            ? (first + ' has positions on <strong>' + trackedIssueCount + ' issue' + (trackedIssueCount === 1 ? '' : 's') + '</strong> the Alignment Tool tracks. Pick the issues you care about to see, point by point, where you and ' + first + ' line up — by values, not party.')
            : ('Compare ' + first + ' to the issues you care about with the Alignment Tool — and judge them by your values, not their party. Their positions appear here as we document them.'));

      // ── What data powers the match ────────────────────────────────────
      // The honesty layer: when the visitor has picks, pull the same per-issue
      // breakdown the score uses and say plainly whether the number rests on a
      // documented record or an early read from stated priorities. This is what
      // makes the Alignment Tool legible on thin and 2026 candidates — it never
      // claims more certainty than the data behind it supports.
      var alignBd = (alignHasUser && typeof _calcAlignmentBreakdown === 'function') ? _calcAlignmentBreakdown(id) : null;
      var basisHtml = '';
      if (alignBd && alignBd.issues && alignBd.issues.length) {
        var nEv = alignBd.issues.filter(function(it) { return it.hasEvidence; }).length;
        var nTot = alignBd.issues.length;
        var basisText, basisIco;
        if (nEv === 0) {
          basisIco = '🌱';
          basisText = 'This match is an <strong>early read</strong> from ' + first + '\'s stated priorities — there\'s no voting record yet, so it sharpens as positions are verified.';
        } else if (nEv < nTot) {
          basisIco = '📊';
          basisText = '<strong>' + nEv + ' of ' + nTot + '</strong> of your issues are backed by ' + first + '\'s documented positions; the rest are an early read from their stated priorities.';
        } else {
          basisIco = '✅';
          basisText = 'Backed by ' + first + '\'s <strong>documented positions</strong> on all ' + nTot + ' of your selected issue' + (nTot === 1 ? '' : 's') + '.';
        }
        basisHtml = '<p class="cs-align-basis"><span class="cs-align-basis-ico" aria-hidden="true">' + basisIco + '</span><span>' + basisText + '</span></p>';
      } else if (!alignHasUser && trackedIssueCount > 0) {
        basisHtml = '<p class="cs-align-basis"><span class="cs-align-basis-ico" aria-hidden="true">📊</span><span>The comparison is built from ' + first + '\'s <strong>' + trackedIssueCount + ' stated position' + (trackedIssueCount === 1 ? '' : 's') + '</strong> on the issues — an honest values read even before a full voting record exists.</span></p>';
      }

      // ── In-context path to the match ──────────────────────────────────
      // One tap from the Snapshot to the live Alignment result. With picks, it
      // opens the instant issue-by-issue quick view; without, it opens the
      // picker so a first-time visitor can set positions and compare on the spot.
      var alignCtaHtml;
      if (alignHasUser) {
        alignCtaHtml = '<button type="button" class="cs-align-cta" onclick="event.stopPropagation();if(window.keyRacesAlignQuickView){window.keyRacesAlignQuickView(\'' + id + '\');}else{var el=document.getElementById(\'cs-howcompare-anchor\');if(el)el.scrollIntoView({behavior:\'smooth\',block:\'start\'});}">🤝 See your issue-by-issue match <span aria-hidden="true">→</span></button>';
      } else {
        alignCtaHtml = '<button type="button" class="cs-align-cta" onclick="event.stopPropagation();closeModal();setTimeout(function(){if(window.alignTogglePanel)window.alignTogglePanel(true);var el=document.getElementById(\'alignment-panel\')||document.getElementById(\'alignment\');if(el)el.scrollIntoView({behavior:\'smooth\',block:\'start\'});},320);">🎯 Pick your issues to compare <span aria-hidden="true">→</span></button>';
      }

      // THE "NEW TO A CANDIDATE?" TIP IS RETIRED. It explained that officials this
      // early rarely have a long voting record, so the Alignment Tool compares them
      // on stated positions instead. That is the card's own lede, one paragraph up,
      // said again in a tip box — and on a card trimmed to the gap it explains, the
      // repetition was the loudest thing left in it. The basis line below carries
      // the honest part (what the match actually rests on) and keeps it.
      var alignBlock = '<div class="cs-align" id="cs-block-align">' +
        '<div class="cs-align-top"><span class="cs-align-h">🤝 Compare on your values</span>' + matchChip + '</div>' +
        '<p class="cs-align-text">' + alignText + '</p>' +
        basisHtml +
        alignCtaHtml +
      '</div>';

      // ── THE SPOTLIGHT SUB-CARD IS RETIRED ─────────────────────────────
      // It rendered the lead Spotlight item inside this card — a badge, a teaser,
      // an issue tag, and a bridge note pointing out when a recent update touched
      // an issue the candidate holds a position on — plus a "Monitoring"
      // placeholder when there was no story to show at all.
      //
      // The Spotlight is its own surface on this profile and it is a better one:
      // it carries every story, not the top one, with dates and sources. Repeating
      // its lead here bought a duplicate at the cost of two more screens between a
      // thin-record explanation and the end of it — and the placeholder variant
      // spent a whole sub-card saying that nothing had happened yet, on the one
      // card whose entire subject is that nothing has happened yet.
      //
      // Nothing moved and nothing was deleted: window._krBuildSpotlight and the
      // Spotlight surface it feeds are untouched.

      // ── "We're actively gathering" transparency ───────────────────────
      var gatherItems = [];
      gatherItems.push(isChallenger
        ? ('A voting record — it begins once ' + first + ' takes office')
        : ('More of ' + first + '\'s voting record'));
      gatherItems.push(stanceList.length
        ? 'More sourced positions across additional issues'
        : 'Detailed, sourced positions on their key issues');
      // NO "kept-and-broken promises" LINE. Pledges are a weighted tier INSIDE
      // ⚖️ Word vs Action, not a scoreboard of their own — promising a future
      // kept/broken tally here is the retired promise product announcing its
      // return. What is genuinely missing is formal action to test the word
      // against, and the line above already says that.
      var gatherBlock = '<div class="cs-gather"><div class="cs-gather-h">⏳ We\'re actively gathering</div>' +
        '<ul class="cs-gather-list">' + gatherItems.map(function(g) { return '<li>' + g + '</li>'; }).join('') + '</ul></div>';

      // ── THE ACTION BUTTON PAIR AND THE FOOT HINT ARE RETIRED ──────────
      // The pair was 🎯 Compare on the issues / ★ Add to my team, and it was the
      // profile's THIRD offer of the same two actions: the sticky rail carries a
      // 🤝 Match pill to the same breakdown, the 🤝 Compare on your values block
      // directly above this carries its own single control into the live match,
      // and the roster card that opened this modal carries the team star. Three
      // buttons for two jobs, stacked inside one card, on the profiles with the
      // least to say.
      //
      // The ↓ foot hint ("The full positions, the record and your alignment are
      // below") went with them, and it had to: this card now mounts UNDER 🌳 All
      // Issues by Topic, so the positions it promised below the reader are above
      // them. A pointer that is wrong about its own direction is worse than none,
      // and the spine's numbered rail already says what follows.

      // ── THE "ONE READ, THREE WAYS" INDEX IS RETIRED ───────────────────
      // It rendered a row of jump chips — 📌 Positions · 🤝 Your match · 🔦
      // Spotlight — under the heading "One read on <name>, three ways — tap to
      // jump". That was a second navigation model for the profile: a reader
      // arriving on a thin member met it, then the sticky jump rail above it,
      // then the shape strip's bucket gateway one section down, three different
      // maps of the same page competing for the same tap.
      //
      // The shape strip is the browsing control now — on a member exactly as on
      // an executive — and the sticky rail is the page-level map. This card is a
      // stop on that path, not a rival index of it, so it no longer offers to
      // navigate. The blocks it pointed at are still here, in order, one scroll
      // apart, and they keep their ids so any existing deep link still lands.

      // Limited-record pill label — mirror the exact wording the card-level depth
      // badge uses (🌱 "Early in Term" for a sitting official with nothing tracked
      // yet, "Limited Record" otherwise), so a visitor sees the SAME label in the
      // modal that drew them in from the card. Challengers keep "Limited Record"
      // since their card already carries the "2026 Candidate" status badge.
      // Tenure gates the sprout label here for the same reason it gates the
      // card badge in _pdxDepthBadge: _pdxRecordDepth reads pledge columns and
      // never a date, so 'none' says nothing about how long the seat has been
      // held. _early is the tenure read taken for the lede above; it is only
      // defined on the non-challenger path, which is the only path that can
      // reach 'Early in Term' anyway.
      var csPillLabel = (!isChallenger && _early === true &&
        typeof window._pdxRecordDepth === 'function' && window._pdxRecordDepth(p) === 'none')
        ? 'Early in Term' : 'Limited Record';

      // THE TITLE IS SHARED VOCABULARY NOW. "Candidate Snapshot" named a product
      // — a structured overview that led the profile and answered the same
      // question ⚖️ Word vs Action answers, in different words, against a
      // different pool. The card kept its honest content and lost its claim to
      // be the summary: it is titled by what it actually explains, which is why
      // the record is thin and what is being gathered.
      return '<div class="cand-snapshot">' +
        '<div class="cs-head">' +
          '<div class="cs-head-ico">' + (isChallenger ? '🗳️' : '🌱') + '</div>' +
          '<div class="cs-head-main">' +
            '<div class="cs-title">Why this record is thin<span class="cs-pill" title="Not a knock on the candidate — it means there is not yet enough formal action on file to test their word against. The positions themselves are in 🌳 All Issues by Topic above; this explains the gap.">' + csPillLabel + '</span></div>' +
            '<p class="cs-lede">' + lede + '</p>' +
          '</div>' +
        '</div>' +
        standsBlock +
        alignBlock +
        gatherBlock +
      '</div>';
    } catch (e) {
      return '';
    }
  };


  // ── Follow the Money — the campaign-finance funding lens ──────────────────
  // Historically "The People's Mandate Alignment": a four-tile scorecard of
  // good-government principles (Keeps Promises / Accountability / Transparency /
  // Constituents Over Special Interests), each printed as an N/100 with a filled
  // bar, plus an averaged `overall` across the rated tiles.
  //
  // Two of those tiles were the retired Accountability of Truth composite — one
  // read `accountability.overallScore` straight, the other pulled a category
  // score out of the same analysis object — and the average on top of them was a
  // second overall percentage about a person, built from a grade PolitiDex no
  // longer publishes. An earlier pass stopped the scorecard rendering but left
  // the whole computation in place, unused, "to keep the diff minimal". A dormant
  // grade with a live accessor is how a retired score comes back, so this pass
  // deletes the computation as well as the markup: the principle list, the
  // per-category lookup into the composite, the 0-100 colour ramp, the rows and
  // the averaged overall are all gone.
  //
  // What renders is the money lane — the composition of the itemized filing, from
  // finance-lane.js. It is not a grade and it no longer looks like one: the 0-100
  // "Constituents-First signal" that used to headline this block, its three graded
  // levels and its green/amber/red ramp are retired (see finance-lane.js for the
  // reasoning and index.html for the deleted arithmetic).
  //
  // AND IT RENDERS IN BOTH STATES NOW. This used to return '' for everyone without
  // a filing, which is 744 of the 757 people the site carries — so the overwhelming
  // majority of profiles said nothing at all about money, and a reader could not
  // tell "checked, nothing concentrated" from "never checked". The lane's entry row
  // renders either way: on file it names the largest reported source and opens the
  // door to the full breakdown, off file it says plainly that no filing is on file
  // and that this is missing data rather than a finding.
  // MANDATE_OVERRIDES remains as data and no display path reads it. The curated
  // FINANCE_INTEGRITY seed that used to sit beside it is now deleted outright —
  // see the block where it was declared for why "unread" was not enough for a
  // per-person 0-100 finance number.
  // See scripts/test-acct-not-ranked.mjs and scripts/test-finance-lane.mjs.
  window._renderMandateAlignment = function(id, p) {
    p = p || {};
    var L = window.PDXFinanceLane;
    var finSig = (typeof window._pdxFinanceSignal === 'function') ? window._pdxFinanceSignal(id) : null;
    // `p` is handed through so the entry row's empty state can name the archive
    // the missing filing would have come from — the lane derives that from the
    // office/state fields, and this is the surface that already holds them.
    var entry = (L && typeof L.entryHtml === 'function') ? L.entryHtml(id, p) : '';
    if (!finSig) {
      // No filing. One calm row, no chart of zeroes, and no section chrome that
      // implies a finding is being withheld.
      if (!entry) return '';
      return '<div class="modal-section" id="alignment-modal-section">' +
        '<div class="modal-section-title">💰 Follow the Money</div>' + entry +
        '<p class="src-note">Campaign-finance disclosure lane (FEC + Utah state disclosures). ' +
        'Separate from Your Match and from the ⚖️ Word vs Action record entirely, and never ' +
        'an input to either.</p>' +
      '</div>';
    }
    return '<div class="modal-section" id="alignment-modal-section">' +
      '<div class="modal-section-title">💰 Follow the Money</div>' +
      '<div style="background:rgba(10,15,30,0.4);border:1px solid rgba(159,180,212,0.18);border-radius:0.9rem;padding:0.9rem 1rem;">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.6rem;">' +
          '<div style="font-family:\'Bebas Neue\',sans-serif;font-size:1rem;letter-spacing:0.05em;color:#dbe6f6;">🏛️ Where the money came from</div>' +
          '<a href="/money" style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.6rem;letter-spacing:0.08em;text-transform:uppercase;color:#7cc4ff;text-decoration:none;white-space:nowrap;">Follow the Money →</a>' +
        '</div>' +
        '<p style="font-size:0.7rem;color:#9fb4d4;line-height:1.55;margin:0 0 0.65rem;">A separate <strong style="color:#c8d8ea;">disclosure lane</strong> — <strong style="color:#c8d8ea;">not a score</strong> and not one of the record reads. It reports the composition of their itemized public filing in dollars: how much came from small-dollar donors, from large individual contributions, from PACs, from self-funding and from party transfers. It infers no motive, and nothing in it is read by Direction Match, by the formal pattern tiers, or by any ranking.</p>' +
        window._pdxFinanceSignalHTML(finSig) +
        ((L && typeof L.coverageHtml === 'function') ? L.coverageHtml() : '') +
      '</div>' +
      '<p class="src-note">Campaign-finance composition as filed (FEC + Utah state disclosures). A disclosure lane, kept separate from Your Match and from the ⚖️ Word vs Action record entirely.</p>' +
    '</div>';
  };

  // ════════════════════════════════════════════════════════════
  // PROMISE RECEIPTS — the kept / broken / pending pledge ledger.
  //
  // RETIRED AS A SCORE. This used to be "Promise Follow-Through", a rated
  // track with its own published percentage (Kept ÷ (Kept + Broken), pending
  // excluded) shown as a headline beside ⚖️ Word vs Action. Two percentages
  // rating two different things is exactly the confusion PolitiDex is supposed
  // to remove, so the percentage is no longer published ANYWHERE: not in the
  // hero, not in this block, not in a disclosure, not as a bar (a 77/23 bar is
  // the same percentage drawn instead of written).
  //
  // What survives is everything that was ever evidence: the individual pledges,
  // their kept / broken / pending verdicts, and the counts. Those are receipts,
  // and receipts belong on the page. They feed the one read — the pledge tier of
  // ⚖️ Word vs Action — instead of being scored on their own.
  //
  // _ftMeta STILL COMPUTES the arithmetic. It is kept intact deliberately: the
  // honesty guards, the counts-only detection (`itemized === false`) and the
  // pending-excluded convention are all load-bearing, and several harnesses
  // probe them behaviourally. Treat `rate` / `raw` / `col` / `verdict` as DATA
  // ONLY — nothing may print them as a percentage or as a rate-derived rating.
  // The `published` argument is likewise still accepted so callers need not
  // change, but it now only affects whether `rate` is populated for internal
  // callers; no display path reads it.
  // ════════════════════════════════════════════════════════════
  window._ftMeta = function(kept, broken, pending, published, itemized){
    kept = +kept || 0; broken = +broken || 0; pending = +pending || 0;
    var resolved = kept + broken;
    // `itemized === false` is the caller stating positively that this record has
    // summary counts with no inspectable pledge list. In that shape NO rate is
    // computed — not the published one, and not the raw ratio either, because
    // kept/resolved is the same unauditable percentage arrived at by division
    // instead of by lookup. Left undefined (the browse-card strip, older callers)
    // the behaviour is exactly as before.
    var noRate = (itemized === false);
    var raw = (resolved && !noRate) ? Math.round(kept / resolved * 100) : null;
    // A published figure only counts when there is something to publish about;
    // with nothing resolved the honesty guard has already returned null.
    var pub = (noRate || published === null || published === undefined || published === '' || isNaN(+published))
      ? null : Math.round(+published);
    var rate = (resolved && pub !== null) ? pub : raw;
    var col = rate === null ? '#9fb4d4' : rate >= 70 ? '#4ade80' : rate >= 50 ? '#f5c842' : '#f87171';
    // The counts-only state gets its own verdict line rather than borrowing
    // 'Tracking', which would misdescribe a record where 35 pledges have already
    // closed. It names what is known and stops there.
    var verdict = noRate && resolved ? 'Pledge Record on File'
                : rate === null ? 'Tracking'
                : rate >= 70 ? 'Keeps Their Promises'
                : rate >= 50 ? 'Mixed Promise Record' : 'Breaks Promises';
    var sub = noRate && resolved ? 'Kept and broken counts are on file. The individual pledges are not itemized yet, so no follow-through rate is published for them.'
            : rate === null ? 'No promises have resolved yet — monitoring in progress.'
            : rate >= 70 ? 'Mostly follows through on the promises they make.'
            : rate >= 50 ? 'Follows through on about half of their promises.'
            : 'Frequently fails to follow through on the promises they make.';
    var ico = noRate && resolved ? '📋'
            : rate === null ? '🔍'
            : rate >= 70 ? '🤝' : rate >= 50 ? '⚖️' : '⚠️';
    return { kept:kept, broken:broken, pending:pending, resolved:resolved, rate:rate, raw:raw,
             itemized:!noRate, countsOnly:(noRate && resolved > 0),
             weighted:(rate !== null && raw !== null && rate !== raw), col:col, verdict:verdict, sub:sub, ico:ico };
  };

  // The PLEDGE TIER of Word vs Action — receipts, not a score.
  //
  // WHAT CHANGED. This block used to be the profile's second scoreboard: a
  // published percentage, a kept/broken split bar drawing that same percentage,
  // a rate-derived verdict ("Keeps Their Promises" / "Breaks Promises") and a
  // raw-vs-weighted reconciliation. All of that rated the same politician on a
  // different axis, in a different colour, a few hundred pixels below the one
  // read the site actually stands behind. It is gone.
  //
  // WHAT SURVIVES. Every receipt: the pledges themselves, their kept / broken /
  // pending verdicts, the counts, the three filter chips that jump into the
  // ledger, and the ⓘ explainer. A count is a fact about a countable list. A
  // rate is a rating — and this site publishes exactly one.
  //
  // `published` is still accepted so no caller has to change shape, and so
  // _ftMeta can still apply its counts-only guard, but nothing here reads it.
  //
  // `itemized` remains the honesty guard, and it now controls one thing only:
  // whether the counts are clickable. With no inspectable pledge list there is
  // nothing below to filter TO, so the chips render as plain text instead of
  // dead buttons, and the note says why.
  window._renderFollowThrough = function(kept, broken, pending, pid, published, itemized){
    var m = window._ftMeta(kept, broken, pending, published, itemized);
    if (m.resolved === 0 && m.pending === 0) return '';
    // ── NO FORMAL RECORD → THIS BLOCK STOPS CLAIMING TO BE EVIDENCE ──────────
    // Every sentence below used to say the counts were "the receipts behind the
    // pledge tier of their ⚖️ Word vs Action read", and the block closed with a
    // button offering to jump to that read. On a file with no formal act there
    // is no such read published, and the pledge counts were the only numbers on
    // the page — so a reader met "10 kept · 5 broken" presented as the evidence
    // behind a verdict that does not exist, standing where the record should
    // be. That is the leftover outranking the file.
    //
    // The counts themselves are not removed: they are on file and they are
    // real. What is removed is the claim that they feed something, the offer to
    // go read it, and the eyebrow that borrowed Word vs Action's authority. A
    // ledger that IS separately sourced — itemized, with per-pledge verdicts
    // and sources — keeps its own label and says so; a bare set of summary
    // counts says that too, and the noRate paragraph below already spells out
    // that there is nothing itemized to check them against.
    // Demoting takes POSITIVE knowledge that the file is empty. "I could not
    // find out" is not "there is nothing" — in a runtime where the generated
    // index never loaded, treating absence as emptiness would quietly demote
    // this block on every profile in the product, including the ones whose
    // Word vs Action read is right there above it. So the default is: leave it
    // exactly as it was.
    var standsAlone = (function () {
      try {
        var FX = window.PDXFormalIndex;
        if (!FX || typeof FX.has !== 'function') return false;   // cannot tell
        if (FX.has(pid)) return false;                            // has a record
        var VR = window.PDXVotingRecord;
        var recs = (VR && typeof VR.memberRecords === 'function') ? VR.memberRecords(pid) : null;
        return !(recs && recs.length);                            // live rows beat the count
      } catch (e) { return false; }
    })();
    // With no itemized ledger there is nothing below to filter TO, so the counts
    // stay as plain, readable counts rather than dead buttons.
    var interactive = m.itemized;
    // Opens the pledge-lane explainer used by the cards.
    var ftClick = ' onclick="event.stopPropagation();window._pdxPromiseInfo(event,' + (pid ? '\'' + pid + '\'' : 'null') + ')"' +
      ' onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();window._pdxPromiseInfo(event,' + (pid ? '\'' + pid + '\'' : 'null') + ');}"' +
      ' title="How the pledge ledger works"';
    function countChip(kind, ico, n, label) {
      if (!interactive) {
        return '<span class="vbadge vbadge-' + kind + '">' + ico + ' ' + n + ' ' + label + '</span>';
      }
      return '<span class="vbadge vbadge-' + kind + ' vbadge-click" role="button" tabindex="0" aria-pressed="false" data-jump="' + kind + '"' +
        ' onclick="window._pdxBadgeClick(\'' + kind + '\')" onkeydown="window._pdxBadgeKey(event,\'' + kind + '\')"' +
        ' title="Show the ' + kind + ' promises">' + ico + ' ' + n + ' ' + label + '</span>';
    }
    // The headline is now a COUNT SENTENCE, not a verdict. It states what is on
    // file and stops — no adjective grading the politician, because the grading
    // happens once, above, in ⚖️ Word vs Action. The panel is a flat neutral
    // slate rather than the old green/amber/red frame, since a colour keyed to a
    // rate is that rate published as paint.
    var ACC = '#9fb4d4';
    var head = m.resolved
      ? m.resolved + ' pledge' + (m.resolved === 1 ? '' : 's') + ' settled' + (m.pending ? ' · ' + m.pending + ' still open' : '')
      : m.pending + ' pledge' + (m.pending === 1 ? '' : 's') + ' being tracked';
    var line = m.resolved
      ? 'On file: <strong style="color:#4ade80;">' + m.kept + ' kept</strong> and <strong style="color:#f87171;">' + m.broken + ' broken</strong>' +
        (m.pending ? ', with <strong style="color:#cbd9ec;">' + m.pending + '</strong> not yet resolved' : '') + '. ' +
        (standsAlone
          ? 'PolitiDex holds no formal act for this file, so none of this has been tested against a vote — these are pledge records only, and not a read on the person.'
          : 'These are the receipts behind the pledge tier of their ⚖️ Word vs Action read — not a separate grade.')
      : 'Nothing has resolved yet, so there is nothing to judge here — only pledges to watch.';
    return '' +
      '<div class="pdx-ft-block" style="margin-bottom:1.25rem;background:rgba(16,26,46,0.55);border:1px solid rgba(159,180,212,0.2);border-left:3px solid rgba(159,180,212,0.55);border-radius:0.8rem;padding:0.85rem 0.95rem;">' +
        '<div style="margin-bottom:0.6rem;">' +
          '<div class="pdx-ft-eyebrow" style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.58rem;letter-spacing:0.11em;text-transform:uppercase;color:#9fb4d4;margin-bottom:0.2rem;">' +
            (standsAlone
              ? (m.itemized ? '🤝 Pledge ledger · sourced pledges, on their own' : '🤝 Pledge ledger · summary counts only')
              : '🤝 Pledge ledger · evidence for the pledge tier of Word vs Action') +
          '</div>' +
          '<div class="pdx-ft-verdict" style="display:inline-flex;align-items:center;gap:0.4rem;font-family:\'Bebas Neue\',sans-serif;font-size:1.1rem;letter-spacing:0.04em;color:' + ACC + ';line-height:1.1;">🤝 ' + head + '</div>' +
          '<p class="pdx-ft-sub" style="font-size:0.7rem;color:#9fb4d4;line-height:1.45;margin:0.3rem 0 0;">' + line + '</p>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:0.45rem;">' +
          countChip('kept', '✓', m.kept, 'Kept') +
          countChip('broken', '✗', m.broken, 'Broken') +
          countChip('pending', '⏳', m.pending, 'Pending') +
        '</div>' +
        (interactive
          ? '<div style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.58rem;letter-spacing:0.06em;text-transform:uppercase;color:#7596c0;margin-top:0.55rem;">👆 Tap a count to filter the promises below · tap again or “All” to reset</div>'
          : '') +
        // ONE explanation, on every record. The old code branched here: a
        // disclosure holding the percentage when the ledger was itemized, and a
        // "no rate is published" note when it wasn't. Now no record gets a rate,
        // so both branches collapse into the honest one — which also means a
        // counts-only record no longer looks like a degraded version of a scored
        // one. It reads the same, because it now IS the same.
        '<div class="pdx-ft-noRate">' +
          '<p class="pdx-ft-noRate-p">' +
            'No follow-through percentage is published for this lane, on any profile. ' +
            (m.itemized
              ? 'Each pledge below is listed with its own verdict and sources, so you can read the record instead of a number derived from it. '
              : 'The counts above are on file, but the individual pledges behind them are not itemized yet, so there is nothing here to check a number against. ') +
            (standsAlone
              ? 'PolitiDex publishes one integrity read — ⚖️ <b style="color:#9fb4d4;">Word vs Action</b> — and it is not published for this file, because there is no formal action on file to test anything against. This block is not standing in for it.'
              : 'PolitiDex publishes one integrity read — ⚖️ <b style="color:#9fb4d4;">Word vs Action</b> — and kept and broken pledges are part of what feeds it.') +
          '</p>' +
          '<button type="button" class="pdx-ft-rate-how pdx-ft-rate-click"' + ftClick + '>ⓘ How does this lane work?</button>' +
        '</div>' +
        // Says out loud where these receipts sit. Without it the block just looks
        // quieter for no stated reason, and a reader who remembers a percentage
        // here has no way to tell whether it was retired or broke. The link closes
        // the loop the other way too: the primary section lists this block as an
        // input, so this block has to be one tap from the read it feeds.
        // Both of these point at a read that is only above when a formal
        // record exists. With none on file the paragraph would describe a
        // weighing that never happened and the button would scroll to a section
        // that is not on the page, so the block ends on what it actually holds.
        (standsAlone
          ? '<p style="font-size:0.66rem;color:#7596c0;line-height:1.5;margin:0.5rem 0 0;border-top:1px solid rgba(159,180,212,0.14);padding-top:0.5rem;">' +
              'This covers explicit pledges only, and it is the whole of what is on file here — there is no voting record above for it to be weighed against. Read it as a pledge record, not as a record of what they did in office.' +
            '</p>'
          : '<p style="font-size:0.66rem;color:#7596c0;line-height:1.5;margin:0.5rem 0 0;border-top:1px solid rgba(159,180,212,0.14);padding-top:0.5rem;">' +
              'This covers explicit pledges only. The ⚖️ <b style="color:#9fb4d4;">Word vs Action</b> read above weighs these alongside their stated positions and the issues they campaign on — because they should be held to all of it, not just the part phrased as a promise.' +
            '</p>' +
            '<button type="button" class="pdx-ft-primary" ' +
              'onclick="event.stopPropagation();if(window._pdxNavJump){window._pdxNavJump(\'pdxsec-wordaction\');}' +
              'else{var e=document.getElementById(\'pdxsec-wordaction\');if(e&&e.scrollIntoView)e.scrollIntoView({behavior:\'smooth\',block:\'start\'});}">' +
              '⚖️ See the Word vs Action read this feeds <span aria-hidden="true">→</span>' +
            '</button>') +
      '</div>';
  };

  // ════════════════════════════════════════════════════════════
  // PROMISE FILTER — makes the kept / broken / pending counts (and the
  // Promise Tracker filter tabs) interactive. Clicking a status scrolls
  // the open profile modal to the Promise Tracker and shows only the
  // promises with that verdict; "All" restores the full list. Works for
  // every profile because it operates on whatever the open modal rendered.
  // ════════════════════════════════════════════════════════════
  window.pdxFilterPromises = function(verdict, doScroll){
    verdict = verdict || 'all';
    // The promise ledger lives inside a deferred drawer, so on a profile whose
    // drawer has never been opened none of the ids below exist yet. Mount it
    // first — the old `if (!list) return` would otherwise swallow the filter AND
    // the scroll, making every hero count chip a dead button until the reader
    // happened to open the drawer by hand.
    if (typeof window._pdxRevealTarget === 'function') window._pdxRevealTarget('pdx-promise-list');
    var list = document.getElementById('pdx-promise-list');
    if (!list) return;
    var labels = { all:'statements', kept:'kept statements', broken:'broken statements', pending:'pending statements', partial:'partial statements' };

    // Toggle visibility of each verdict group.
    var anyShown = false;
    var groups = list.querySelectorAll('[data-verdict]');
    for (var i = 0; i < groups.length; i++) {
      var gv = groups[i].getAttribute('data-verdict');
      var show = (verdict === 'all' || gv === verdict);
      groups[i].style.display = show ? '' : 'none';
      if (show) anyShown = true;
    }

    // Empty-state message for a status with no tracked promises.
    var empty = document.getElementById('pdx-promise-empty');
    if (empty) {
      empty.textContent = 'No ' + (labels[verdict] || 'statements') + ' checked yet.';
      empty.style.display = anyShown ? 'none' : '';
    }

    // Reflect the active state on both the tabs and the hero badges.
    var tabs = document.querySelectorAll('#pdx-promise-filter .pdx-pfilter-btn');
    for (var t = 0; t < tabs.length; t++) {
      var tabActive = tabs[t].getAttribute('data-f') === verdict;
      tabs[t].classList.toggle('active', tabActive);
      tabs[t].setAttribute('aria-pressed', tabActive ? 'true' : 'false');
    }
    var badges = document.querySelectorAll('[data-jump]');
    for (var b = 0; b < badges.length; b++) {
      var badgeActive = badges[b].getAttribute('data-jump') === verdict;
      badges[b].classList.toggle('vbadge-active', badgeActive);
      badges[b].setAttribute('aria-pressed', badgeActive ? 'true' : 'false');
    }

    // Remember the active filter so the hero badges can toggle back to "All".
    window._pdxActiveFilter = verdict;

    // Active-filter status line: spell out what's showing and offer a one-tap
    // reset whenever a single status is selected; hidden when viewing all.
    var status = document.getElementById('pdx-promise-status');
    if (status) {
      var statusLabel = document.getElementById('pdx-promise-status-label');
      if (statusLabel) statusLabel.textContent = labels[verdict] || 'all statements';
      status.style.display = (verdict === 'all') ? 'none' : '';
    }

    if (doScroll) {
      // Via _pdxNavJump rather than scrollIntoView: the statements list lives
      // inside a closed fold in Word vs Action, and _pdxNavJump opens any fold
      // between the target and the modal body before it measures. A bare
      // scrollIntoView would land the reader on a shut lid.
      if (typeof window._pdxNavJump === 'function') {
        window._pdxNavJump('pdx-promise-filter');
      } else {
        var sec = document.getElementById('pdx-promise-filter');
        if (sec && sec.scrollIntoView) sec.scrollIntoView({ behavior:'smooth', block:'start' });
      }
    }
  };

  // Hero badge click — tapping a status filters to it and scrolls down;
  // tapping the SAME status again clears the filter back to "All". This gives
  // the counts an obvious built-in reset in addition to the "All" tab.
  window._pdxBadgeClick = function(verdict){
    var next = (window._pdxActiveFilter === verdict) ? 'all' : verdict;
    window.pdxFilterPromises(next, true);
  };

  // Keyboard activation (Enter / Space) for the clickable hero badges.
  window._pdxBadgeKey = function(ev, verdict){
    if (ev && (ev.key === 'Enter' || ev.key === ' ' || ev.key === 'Spacebar')) {
      ev.preventDefault();
      window._pdxBadgeClick(verdict);
    }
  };

  // Filter-tab click — same toggle semantics as the hero counts: tapping the
  // already-active tab clears back to "All", so every clickable pill (hero
  // counts and tracker tabs alike) can also undo its own filter.
  window.pdxToggleFilter = function(f){
    var next = (window._pdxActiveFilter === f) ? 'all' : f;
    window.pdxFilterPromises(next);
  };

  // RETIRED — the compact card strip that printed "N% Follow-Through".
  //
  // It had no call sites, and what it existed to print no longer exists: the
  // pledge lane publishes counts, not a rate. Kept as a stub rather than deleted
  // so that anything still calling it (a cached bundle, a half-migrated card)
  // gets nothing instead of an old percentage. If you want kept/broken pills on
  // a card, use window._pdxStatPills(kept, broken, pending, { record: p }) —
  // that renders the receipts without inventing a rating for them.
  window._ftStrip = function(kept, broken, pending){
    return '';
  };

  // ════════════════════════════════════════════════════════════
  // MODAL RENDERER
  // ════════════════════════════════════════════════════════════
    // showProfile — public entry-point for all "View Profile" buttons
  function showProfile(id, ev) {
    console.log('🔥 showProfile called with id:', id);
    if (ev && ev.stopPropagation) ev.stopPropagation();
    // If the Compare My Team overlay is open it sits above the profile modal —
    // dismiss it so the profile the voter tapped is actually visible.
    if (typeof window.homeCompareClose === 'function') { try { window.homeCompareClose(); } catch (e) {} }
    // Record this stop on the guided spine (Move 3) so the trail always reflects
    // where the voter is.
    try {
      if (window.PDXJourney && typeof window.PDXJourney.record === 'function') {
        var _jp = (typeof CMP_DATA !== 'undefined' && CMP_DATA[id]) || (window.PROFILES && window.PROFILES[id]) || {};
        var _jn = (_jp && _jp.name) || (typeof window._pdxPoliticianName === 'function' ? window._pdxPoliticianName(id) : id);
        window.PDXJourney.record('profile', { label: _jn, icon: '👤', nav: { type: 'profile', pid: id } });
      }
    } catch (e) {}
    // One funnel. PDXPerson.open resolves the record and then GOES to /p/<id>,
    // which since the person split is its own document rather than a modal over
    // this one — so a person opened from search, from a ballot seat, from a share
    // link or from a Direction Match card is the same act, at the same address,
    // reached the same way, and Back returns to the list that was left behind.
    // The renderer below is the fallback for a page without person-file.js.
    if (window.PDXPerson && typeof window.PDXPerson.open === 'function') {
      if (window.PDXPerson.open(id)) return;
    }
    openModal(id);
  }

  // Loading shell for the full-profile modal while its full document is fetched.
  // Reveals the same overlay openModal uses and drops a placeholder into
  // #modal-content (which openModal overwrites once the data arrives), so a cold
  // open / deep link gives immediate feedback instead of a frozen tap.
  //
  // IT SHOWS NO PROFILE CONTENT. It used to repeat the edge's arrival header
  // (name, office, formal rows) with a "Loading the latest roster…" line under
  // it, as a provisional first paint. Since the person split the real file
  // arrives quickly, and that provisional paint was what readers saw flash
  // before the correct file settled. So the wait is a spinner and nothing else:
  // no name, no photo, no rows — the file paints once, when its data is in.
  window._pdxOpenFullModalShell = function (id) {
    // ON THE PERSON PAGE THE ARRIVAL HEADER IS THE WAIT. /p/<pid> paints the
    // edge's header first, and the file retires it the moment it mounts. Raising
    // the overlay over it in between flashed a small dimmed spinner dialog for
    // the length of the document read, on every cold open — the "while loading"
    // pop-up. So while that header is still on screen, it stays the only thing
    // there; the overlay is revealed once, by the real file. A person page with
    // no header (or the homepage modal) still gets the spinner.
    try {
      if (window.PDXPerson && typeof window.PDXPerson.isPersonDoc === 'function' && window.PDXPerson.isPersonDoc()) {
        var crawl = document.getElementById('pdx-crawl-person');
        if (crawl && !crawl.hidden && crawl.style.display !== 'none') return;
      }
    } catch (e) {}
    // The same PDX mark person.html boots with covers the modal, the menu and
    // the page behind it while the full profile is fetched, instead of a small
    // spinner over the page. Never stacked (cover() leaves a live one alone),
    // capped at ~3.5s, and let go by the first header paint (PDXBoot.ready below).
    try { if (window.PDXBoot && typeof window.PDXBoot.cover === 'function') window.PDXBoot.cover(); } catch (e) {}
    var host = document.getElementById('modal-content');
    if (host) {
      host.innerHTML = '<div class="pdx-modal-loading" role="status" aria-label="Loading profile">' +
          '<span class="pdx-roster-spin" aria-hidden="true"></span>' +
        '</div>';
    }
    var overlay = document.getElementById('modal-overlay');
    if (overlay) {
      overlay.style.setProperty('display', 'flex', 'important');
      overlay.style.setProperty('opacity', '1', 'important');
      overlay.style.setProperty('visibility', 'visible', 'important');
    }
    document.body.style.overflow = 'hidden';
  };

  // Friendly fallback for when a profile genuinely can't be resolved from either
  // the live roster (PROFILES) or the bundled static roster (CMP_DATA). Instead of
  // the tap silently doing nothing, reveal the modal with a clear message and an
  // obvious way out, so a missing record is communicated rather than felt as a bug.
  window._pdxShowModalError = function (id) {
    // An honest error must never sit under the boot mark.
    try { if (window.PDXBoot && typeof window.PDXBoot.ready === 'function') window.PDXBoot.ready(); } catch (e) {}
    var host = document.getElementById('modal-content');
    if (host) {
      host.innerHTML = '<div class="pdx-modal-loading" role="alert" style="text-align:center;">' +
          '<div style="font-size:2rem;line-height:1;margin-bottom:0.5rem;">⚠️</div>' +
          '<p style="font-weight:700;color:#fff;margin-bottom:0.35rem;">This profile couldn’t be loaded</p>' +
          '<p style="font-size:0.82rem;color:#9fb4d4;max-width:22rem;line-height:1.5;margin:0 auto;">We couldn’t find a record for this official right now. Please close this and try again in a moment.</p>' +
          '<button type="button" onclick="if(typeof closeModal===\'function\')closeModal()" class="kr-action-btn" style="margin-top:1.1rem;">Close</button>' +
        '</div>';
    }
    var overlay = document.getElementById('modal-overlay');
    if (overlay) {
      overlay.style.setProperty('display', 'flex', 'important');
      overlay.style.setProperty('opacity', '1', 'important');
      overlay.style.setProperty('visibility', 'visible', 'important');
    }
    document.body.style.overflow = 'hidden';
  };

  // ── Profile quick-jump nav: relative time, smooth scroll, scroll-spy ─────
  // Powers the sticky pill rail rendered under the profile hero. Everything
  // operates on the #modal-body scroll container and is re-armed on each open.

  // Compact "2d ago"-style formatter for the Activity pill / footer. Accepts an
  // ISO string, epoch ms, or a Firestore-style {seconds} object; returns '' for
  // anything it can't parse so the caller can cleanly omit the value.
  window._pdxRelTime = function (ts) {
    try {
      var d;
      if (ts && typeof ts === 'object' && typeof ts.seconds === 'number') d = new Date(ts.seconds * 1000);
      else if (typeof ts === 'number') d = new Date(ts);
      else d = new Date(String(ts));
      if (!d || isNaN(d.getTime())) return '';
      var s = Math.max(0, (Date.now() - d.getTime()) / 1000);
      if (s < 60) return 'just now';
      var m = Math.floor(s / 60); if (m < 60) return m + 'm ago';
      var h = Math.floor(m / 60); if (h < 24) return h + 'h ago';
      var dd = Math.floor(h / 24); if (dd < 7) return dd + 'd ago';
      // Something from THIS calendar month is never "months ago": on the 31st a
      // receipt from the 1st is 30 days old, and "1mo ago" would read as last month.
      var now = new Date();
      var sameMonth = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
      if (dd < 30 || sameMonth) return Math.floor(dd / 7) + 'w ago';
      if (dd < 365) return Math.floor(dd / 30) + 'mo ago';
      return Math.floor(dd / 365) + 'y ago';
    } catch (e) { return ''; }
  };

  // Open every closed drawer or lid between an element and the modal body, innermost
  // first. Opening an outer one does not change whether an inner one is still shut,
  // and toggleDD only flips the id it is handed. Shared by the jump-rail and by the
  // evidence anchors, because both can now aim at content sitting under a lid.
  function _pdxOpenClosedChain(el) {
    try {
      var body = document.getElementById('modal-body');
      if (!body || !el) return;
      // The target itself may BE a disclosure — the flat formal list is one closed
      // <details> under the tree — and scrolling to a shut control lands the reader
      // on a summary line with nothing under it. Opening it is the same promise the
      // drawer chain keeps: reveal, then measure.
      var chain = [], node = el;
      while (node && node !== body) {
        if (node.tagName === 'DETAILS' && !node.open) node.open = true;
        if (node !== el && node.classList && node.classList.contains('dd-body') &&
            !node.classList.contains('dd-open') && node.id) chain.push(node.id);
        node = node.parentElement;
      }
      if (typeof window.toggleDD === 'function') {
        for (var i = 0; i < chain.length; i++) window.toggleDD(chain[i]);
      }
    } catch (e) {}
  }

  // ── HOW MUCH OF THE TOP THE CHIP ROW COVERS ───────────────────────────────
  // The chip row used to be sticky at the top of the scroller, so every jump and
  // spy subtracted its height. It now sits in the letterhead under the seat line
  // and scrolls away with it, so it covers nothing once a reader is past the top.
  // One answer for every caller: the row's height only while it is actually
  // pinned (sticky / fixed), and 0 when it is in the flow. Where styles cannot be
  // read, the old answer (its height) stands.
  window._pdxNavStickyH = function (nav) {
    nav = nav || document.getElementById('pdx-profile-nav');
    if (!nav) return 0;
    try {
      if (typeof window.getComputedStyle === 'function') {
        var pos = String((window.getComputedStyle(nav) || {}).position || '');
        if (pos) return (pos === 'sticky' || pos === 'fixed') ? (nav.offsetHeight || 0) : 0;
      }
    } catch (e) {}
    return nav.offsetHeight || 0;
  };

  // ── THE SEAT LINE, SAID ONCE ────────────────────────────────────────────────
  // A district label often already names the state and the code ("Kentucky's 4th
  // Congressional District (KY-04)"), so printing district · state · code repeated
  // both. Split on "·", trim, and drop any piece an earlier piece already contains.
  // Display only; p.district and p.state are untouched.
  window._pdxSeatParts = function (district, state) {
    var out = [];
    [district, state].forEach(function (v) {
      String(v == null ? '' : v).split('·').forEach(function (piece) {
        var t = piece.trim();
        if (!t) return;
        var low = t.toLowerCase();
        for (var i = 0; i < out.length; i++) { if (out[i].toLowerCase().indexOf(low) !== -1) return; }
        out.push(t);
      });
    });
    return out;
  };

  // The sticky top bar is only office + a short seat tag. When the district
  // already names the state ("Kentucky's 4th Congressional District (KY-04)"),
  // printing "Kentucky · KY-04" under the name says the state twice. Keep the
  // office and any compact code (KY-04); drop a part the district already
  // contains, unless it is a short seat code. Display only.
  window._pdxOfficeBar = function (office, district, state) {
    var bits = [];
    var o = String(office == null ? '' : office).trim();
    if (o) bits.push(o);
    var dist = String(district == null ? '' : district).trim();
    var distLow = dist.toLowerCase();
    var raw = String(state == null ? '' : state).split('·').map(function (p) { return p.trim(); }).filter(Boolean);
    var codeRe = /^[A-Z]{2}(?:-\d{1,2}|-AL)?$/;
    var hasCode = raw.some(function (t) { return codeRe.test(t); });
    raw.forEach(function (t) {
      for (var i = 0; i < bits.length; i++) { if (bits[i].toLowerCase() === t.toLowerCase()) return; }
      if (codeRe.test(t)) { bits.push(t); return; }
      // Only drop a spelled-out state when a compact seat code is also on the
      // line and the district already names that state. A senator or judge
      // with just "Kentucky" or "Utah" keeps the state.
      if (hasCode && distLow && distLow.indexOf(t.toLowerCase()) !== -1) return;
      bits.push(t);
    });
    return bits.join(' · ');
  };



  // ── ON THIS PAGE — ONE RECAP AND GATEWAY ─────────────────────────────────────
  // The header used to carry two navigation strips: the jump-chip stack (Activity,
  // Word vs Action, Positions, By topic, Evidence, Record, Flashpoints, Votes, the
  // 💰 money chips, Bills) and, under it, an "On this page" list of plain-word
  // links. They did one job twice. This panel is both: one tile per chip, each with
  // its icon and name, the chip's own live value in the chip's own colour, and a few
  // plain words — plus a tile for a section that never had a chip (Spotlight).
  //
  // IT MIRRORS, IT DOES NOT RECOMPUTE. Every value is read back off the chip that
  // already computed it (the warm repaints keep writing to those nodes, which stay
  // in the DOM, hidden), and a tap on a tile clicks that chip, so it does exactly
  // what the chip did — jump, open Money at a glance, open the AIPAC Tracker page.
  // A tile whose chip has no value yet shows only its plain words. No figure is
  // built here. Fails open: if anything throws, the chips stay as they were.
  var _PDX_GUIDE = [
    { to: 'pdxsec-activity',        ico: '🕑', name: 'Activity',       what: 'what is on file and when' },
    { to: 'pdxsec-wordaction',      ico: '⚖️', name: 'Word vs Action', what: 'do their votes match their words?' },
    { to: 'pdxsec-stated',          ico: '🎯', name: 'Positions',      what: 'what they say they stand for' },
    { to: 'pdxsec-stancetree',      ico: '🌳', name: 'By topic',       what: 'stated positions plus votes and actions, by topic' },
    { to: 'pdxsec-evidence',        ico: '🧩', name: 'Evidence',       what: 'the sources behind it' },
    { to: 'pdxsec-official-record', ico: '🏛️', name: 'Record',         what: 'what they actually did' },
    { to: 'pdxsec-voting',          ico: '🗳️', name: 'All votes',      what: 'every vote on file' },
    { to: 'pdx-sponsored',          ico: '📜', name: 'Bills',          what: 'bills they sponsored or co-sponsored', chip: 'bills' },
    { to: 'pdxsec-funding',         ico: '💰', name: 'Money',          what: 'who funds them' },
    { to: '',                       ico: '💰', name: 'Raised',         what: 'federal campaign filings', chip: 'fec' },
    { to: '',                       ico: '💰', name: 'AIPAC Tracker',  what: 'an outside tracker’s figure', chip: 'aipac' },
    { to: 'pdxsec-controversies',   ico: '🔥', name: 'Flashpoints',    what: 'what drew attention' },
    { to: 'spotlight-modal-section', ico: '🔦', name: 'Spotlight',     what: 'statements in the news' }
  ];
  function _pdxHyText(el) { return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function _pdxHyEsc(v) {
    return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c];
    });
  }
  // The promise tally, off the same list the ledger prints. '' when there is none.
  window._pdxPromiseTally = function (promises) {
    if (!Array.isArray(promises) || !promises.length) return '';
    var n = { kept: 0, broken: 0, partial: 0, pending: 0 };
    promises.forEach(function (r) { var v = (r && r.verdict) || 'pending'; if (n.hasOwnProperty(v)) n[v]++; });
    var out = [];
    if (n.kept) out.push(n.kept + ' kept');
    if (n.broken) out.push(n.broken + ' broken');
    if (n.partial) out.push(n.partial + ' partial');
    if (n.pending) out.push(n.pending + ' pending');
    return out.join(' · ');
  };
  // Pure: the guide specs that make it onto this profile, with their values.
  //   find(spec) → { val, color, src } | null  (a chip for this spec, if any)
  //   has(id)    → is that section on the page?
  window._pdxGuideItems = function (has, find, promises) {
    var out = [];
    _PDX_GUIDE.forEach(function (g) {
      var hit = null;
      try { hit = find ? find(g) : null; } catch (e) { hit = null; }
      var on = false;
      try { on = !!(hit || (g.to && has(g.to))); } catch (e) { on = false; }
      if (!on) return;
      var val = hit && hit.val ? String(hit.val) : '';
      var gName = g.name, gWhat = (hit && hit.what) || g.what, gIco = g.ico;
      if (g.to === 'pdxsec-voting' && (function (id, p) { try { return typeof window.PDXRecordWording === 'function' ? window.PDXRecordWording(id, null, p) : 'vote'; } catch (e) { return 'vote'; } })(window._pdxCurrentProfileId) === 'exec') {
        gName = 'All executive actions'; gWhat = 'every formal action on file'; gIco = '✒️';
      }
      out.push({ to: g.to, ico: gIco, name: gName, what: gWhat, val: val,
        color: (hit && hit.color) || '', src: (hit && hit.src) || null, pending: !!(hit && hit.pending) });
    });
    return out;
  };
  window._pdxGuideHtml = function (items, status) {
    if (!items || items.length < 2) return '';
    var head = '<nav class="pdx-onpage pdx-hybrid" aria-label="On this page">' +
      '<div class="pdx-onpage-h">On this page</div>' +
      (status && status.length
        ? '<div class="pdx-onpage-status">' + status.map(function (t) {
            return '<span class="pdx-onpage-fact">' + _pdxHyEsc(t) + '</span>';
          }).join('') + '</div>'
        : '');
    // The game-style board (below) when its helpers are loaded; else plain tiles.
    if (typeof window._pdxGmLayout === 'function') {
      try { return head + window._pdxGmLayout(items) + '</nav>'; } catch (e) {}
    }
    return head +
      '<div class="pdx-onpage-row">' + items.map(function (g, i) {
        return '<button type="button" class="pdx-onpage-a" data-pdx-guide="' + _pdxHyEsc(g.to || g.name) + '" data-pdx-guide-i="' + i + '"' +
          ' aria-label="' + _pdxHyEsc(g.name + (g.val ? ': ' + g.val : '') + ' — ' + g.what) + '">' +
          '<span class="pdx-onpage-k"><span aria-hidden="true">' + g.ico + '</span> ' + _pdxHyEsc(g.name) + '</span>' +
          '<span class="pdx-onpage-v"' + (g.color ? ' style="color:' + _pdxHyEsc(g.color) + ';"' : '') + '>' + _pdxHyEsc(g.val) + '</span>' +
          '<span class="pdx-onpage-w">' + _pdxHyEsc(g.what) + '</span></button>';
      }).join('') + '</div></nav>';
  };
  // Live read of the chips this profile rendered. Each answer names its source node,
  // so a tap can click it.
  function _pdxHyFinder(mc) {
    var nav = mc.querySelector('#pdx-profile-nav');
    var pills = nav ? Array.prototype.slice.call(nav.querySelectorAll('.pdx-pnav-pill[data-target]')) : [];
    var byTo = {};
    pills.forEach(function (b) { var t = b.getAttribute('data-target'); if (t && !byTo[t]) byTo[t] = b; });
    // The Record pill and the Votes pill both exist; Votes is the full voting record.
    var votesPill = null;
    pills.forEach(function (b) { if (/^\s*Votes\b/i.test(_hyLbl(b)) && !votesPill) votesPill = b; });
    function _hyLbl(b) { return _pdxHyText(b.querySelector('.pdx-pnav-label')); }
    function fromPill(b) {
      if (!b) return null;
      var v = b.querySelector('.pdx-pnav-val');
      var val = _pdxHyText(v);
      var pend = !!b.getAttribute('data-pdxnav-pending');
      if (b.getAttribute('data-pdxnav-pending')) val = '';
      return { val: val, color: v && v.style ? v.style.color : '', src: b, pending: pend };
    }
    return function (g) {
      if (g.chip === 'bills') {
        var bj = mc.querySelector('.pdx-spj');
        if (!bj) return null;
        var t = _pdxHyText(bj).replace(/^Bills Sponsored\s*&\s*Co-Sponsored\s*·?\s*/i, '');
        return { val: bj.disabled ? '' : t, src: bj.disabled ? null : bj };
      }
      if (g.chip === 'fec') {
        var fc = mc.querySelector('.profile-meta button.pdx-mchip');
        if (fc) {
          var hi = _pdxHyText(fc.querySelector('.pdx-mchip-hi'));
          return { val: _pdxHyText(fc.querySelector('.pdx-mchip-fig')), what: 'federal campaign filings' + (hi ? ' (' + hi + ')' : ''), src: fc };
        }
        return null;
      }
      if (g.chip === 'aipac') {
        var ac = mc.querySelector('.profile-meta a.pdx-mchip');
        if (!ac) return null;
        var his = Array.prototype.map.call(ac.querySelectorAll('.pdx-mchip-hi'), _pdxHyText).filter(Boolean);
        return { val: _pdxHyText(ac.querySelector('.pdx-mchip-fig')), what: his.join(' · ') || g.what, src: ac };
      }
      if (g.to === 'pdxsec-voting') {
        if (!(votesPill && votesPill !== byTo['pdxsec-official-record'])) return null;
        var vh = fromPill(votesPill);
        // The pill reads "N Records". Say what those records are: roll-call
        // votes, or, on an executive file, formal actions. Read from the same
        // warm records the pill counts. Display only; the figure is unchanged.
        var vm = vh && /^(\d[\d,]*) Records?$/.exec(vh.val || '');
        if (vm) {
          var vpid = nav ? (nav.getAttribute('data-pdxnav-pid') || '') : '';
          var vrecs = null;
          try { vrecs = (vpid && window.PDXVotingRecord && window.PDXVotingRecord.memberRecords) ? window.PDXVotingRecord.memberRecords(vpid) : null; } catch (e) { vrecs = null; }
          var vVotes = 0, vActs = 0;
          (vrecs || []).forEach(function (it) { if (!it) return; if (it.kind === 'position') vActs++; else vVotes++; });
          var one = vm[1] === '1';
          if (vrecs && vrecs.length && !vVotes) {
            vh.val = vm[1] + (one ? ' action' : ' actions');
            vh.what = 'every formal action on file';
          } else if (vrecs && vrecs.length && vActs) {
            vh.val = vm[1] + (one ? ' record' : ' records');
            vh.what = 'every vote and action on file';
          } else {
            vh.val = vm[1] + (one ? ' vote' : ' votes');
            vh.what = one ? 'the roll-call vote on file' : 'every roll-call vote on file';
          }
        }
        return vh;
      }
      var pill = byTo[g.to];
      if (pill && pill === votesPill && g.to !== 'pdxsec-voting') pill = null;
      var hit = fromPill(pill);
      // By topic: the description line is the chip's own note (the stated /
      // record-only split), read back off the pill so the board mirrors it.
      if (g.to === 'pdxsec-stancetree' && pill && hit) {
        var tn = pill.getAttribute('data-pdxnav-note');
        if (tn) hit.what = tn;
      }
      // Record: the description line is the chip's own note ("have a formal
      // record on file", plus the tested suffix), read back off the pill.
      if (g.to === 'pdxsec-official-record' && pill && hit && hit.val) {
        var rn = pill.getAttribute('data-pdxnav-note');
        if (rn) hit.what = rn;
      }
      if (g.to === 'pdxsec-wordaction') {
        var cb = mc.querySelector('.profile-meta .pdxwa-cbadge');
        var cbt = _pdxHyText(cb);
        var mid = cbt.split('·').map(function (x) { return x.trim(); }).filter(function (x) { return /tested/i.test(x); })[0];
        if (hit && mid) hit.what = mid;
        if (!hit && cb) hit = { val: '', src: cb, what: mid || g.what };
      }
      return hit;
    };
  }
  function _pdxHyStatus(mc) {
    var nav = mc.querySelector('#pdx-profile-nav');
    var facts = nav ? Array.prototype.map.call(nav.querySelectorAll('.pdx-pnav-fact'), _pdxHyText) : [];
    return facts.filter(Boolean);
  }
  // ── GAME-STYLE RECAP v2 (display only) ──────────────────────────────────────
  // The panel above, dressed as a circuit board. Every figure is the text the
  // tile already carries (nothing is counted or computed here):
  //   · Positions moves up beside the portrait as one line ("PolitiDex has 45
  //     stated positions"), only when the chip reads "N Stated".
  //   · Word vs Action gets its own stage at the top with two crossed swords
  //     between WORD and ACTION, apart from the board.
  //   · The board: each section is its own kind of part (crystal, IC, capacitor,
  //     transistor, memory stick, power module, lamp, LED bar) wired part to part.
  //     Wires live ONLY in the gaps between parts (CSS boxes placed in the gutters,
  //     no measured overlay), so they can never cross a part's text.
  //   · Money + Raised + AIPAC Tracker (green Funding), Record + All votes, and
  //     Flashpoints + Spotlight are each one bigger part with a tap target per row.
  //   · Bills moves up beside the portrait as a line too; Activity is left off
  //     (it only repeats Evidence and the issue counts).
  // One-time power-on per session, a press + lit wires on tap, a hex portrait.
  // Reduced motion keeps the look and drops every animation. Fails open to the
  // plain tiles.
  //
  // Status light: steady in the tile's colour once its value is in, blinking
  // amber while its chip is still loading, dim when the tile carries no figure.
  window._pdxGmLed = function (g) {
    if (!g) return 'off';
    // A chip still saying "Checking the FEC file…" is loading, not loaded.
    if (g.val) return /(\.\.\.|…)\s*$/.test(String(g.val)) ? 'wait' : 'on';
    return g.pending ? 'wait' : 'off';
  };
  // A count ("11 tracked", "39 on file") gets its number set as a level badge.
  // The visible text is unchanged; anything else is printed as it is.
  window._pdxGmVal = function (val) {
    var v = String(val == null ? '' : val);
    var m = /^(\d[\d,]*)(\s+)([A-Za-z][A-Za-z -]*)$/.exec(v);
    if (!m) return _pdxHyEsc(v);
    return '<span class="pdx-gm-lv">' + _pdxHyEsc(m[1]) + '</span>' + m[2] + _pdxHyEsc(m[3]);
  };
  // Meters read straight off the tile's value: Word vs Action fills to the
  // percentage the tile prints.
  window._pdxGmMeter = function (g) {
    if (!g || !g.val) return '';
    var v = String(g.val);
    if (g.to === 'pdxsec-wordaction') {
      var m = /(\d{1,3}(?:\.\d+)?)%/.exec(v);
      if (!m) return '';
      var pct = Math.max(0, Math.min(100, parseFloat(m[1])));
      return '<span class="pdx-gm-xp" aria-hidden="true"><i style="width:' + pct + '%;"></i></span>';
    }
    return '';
  };
  // Power-on runs once per visit (this tab's session), never with reduced motion.
  var _PDX_GM_BOOT_KEY = 'pdx_gm_boot_v1';
  window._pdxGmBootOnce = function (store, reduced) {
    if (reduced) return false;
    try {
      if (!store || store.getItem(_PDX_GM_BOOT_KEY)) return false;
      store.setItem(_PDX_GM_BOOT_KEY, '1');
      return true;
    } catch (e) { return false; }
  };
  function _pdxGmReduced() {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }
  // Positions, said once beside the portrait. Only a chip that reads "N Stated"
  // makes the line; otherwise Positions stays a part on the board.
  window._pdxGmPosCount = function (items) {
    for (var i = 0; i < (items || []).length; i++) {
      var g = items[i];
      if (g && g.to === 'pdxsec-stated') {
        var m = /^(\d[\d,]*)\s+Stated\b/i.exec(String(g.val || ''));
        return m && m[1] !== '0' ? { i: i, n: m[1] } : null;
      }
    }
    return null;
  };
  window._pdxGmPosLine = function (items) {
    var pc = window._pdxGmPosCount(items);
    if (!pc) return '';
    return '<button type="button" class="pdx-gm-posline" data-pdx-guide="pdxsec-stated" data-pdx-guide-i="' + pc.i + '"' +
      ' aria-label="Positions: ' + _pdxHyEsc(pc.n) + ' stated — what they say they stand for">' +
      '<span class="pdx-gm-posdot" aria-hidden="true"></span>' +
      '<span class="pdx-gm-postxt">PolitiDex has <b>' + _pdxHyEsc(pc.n) + '</b> stated position' + (pc.n === '1' ? '' : 's') + '</span>' +
      '<span class="pdx-gm-poschev" aria-hidden="true">›</span></button>';
  };
  // Bills, said once beside the portrait too: the chip's own wording, tappable.
  // No figure yet → no line, and Bills stays a part on the board.
  window._pdxGmBillsIdx = function (items) {
    for (var i = 0; i < (items || []).length; i++) {
      var g = items[i];
      if (g && g.to === 'pdx-sponsored') return g.val ? i : -1;
    }
    return -1;
  };
  window._pdxGmBillsLine = function (items) {
    var i = window._pdxGmBillsIdx(items);
    if (i < 0) return '';
    var g = items[i];
    return '<button type="button" class="pdx-gm-posline pdx-gm-billsline" data-pdx-guide="pdx-sponsored" data-pdx-guide-i="' + i + '"' +
      ' aria-label="' + _pdxHyEsc('Bills: ' + g.val + ' — ' + g.what) + '">' +
      '<span class="pdx-gm-posdot" aria-hidden="true"></span>' +
      '<span class="pdx-gm-postxt"><b>Bills</b> · ' + _pdxHyEsc(g.val) + '</span>' +
      '<span class="pdx-gm-poschev" aria-hidden="true">›</span></button>';
  };
  // Activity (the tracking counts) only repeats Evidence and the issue
  // counts, so it is left off the board. Its section is still on the page.
  var _PDX_GM_SKIP = { 'pdxsec-activity': 1 };
  // Each section's part. Anything unlisted is an IC.
  var _PDX_GM_KIND = { 'pdxsec-activity': 'xtal', 'pdxsec-stancetree': 'dip', 'pdxsec-evidence': 'cap',
    'pdx-sponsored': 'qfp', 'pdxsec-stated': 'dip', aipac: 'tr' };
  function _pdxGmKey(g) { return g.to || (g.name === 'Raised' ? 'fec' : g.name === 'AIPAC Tracker' ? 'aipac' : g.name); }
  var _PDX_GM_GROUPS = [
    { kind: 'ram',  title: 'Voting record', c: '#9fdbd0', members: ['pdxsec-official-record', 'pdxsec-voting'] },
    { kind: 'psu',  title: 'Funding',       c: '#4ade80', members: ['pdxsec-funding', 'fec', 'aipac'] },
    { kind: 'lamp', title: 'In the news',   c: '#f87171', members: ['pdxsec-controversies', 'spotlight-modal-section'] }
  ];
  var _PDX_GM_ICO = {
    ram: '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><rect x="5" y="8" width="22" height="16" rx="2" fill="#0a1022" stroke="currentColor" stroke-width="1.6"/><rect x="10" y="12" width="12" height="8" rx="1" fill="currentColor" opacity=".35"/><path d="M8 8V4M12 8V4M16 8V4M20 8V4M24 8V4M8 24v4M12 24v4M16 24v4M20 24v4M24 24v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    psu: '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><circle cx="16" cy="16" r="12.5" fill="#0a1022" stroke="currentColor" stroke-width="1.8"/><circle cx="16" cy="16" r="9" fill="none" stroke="currentColor" stroke-width="1" opacity=".5"/><text x="16" y="21.2" text-anchor="middle" font-size="14" font-weight="700" font-family="Barlow Condensed, sans-serif" fill="currentColor">$</text></svg>',
    lamp: '<svg viewBox="0 0 48 40" width="46" height="38" aria-hidden="true"><path d="M27 17C28 10 32 8 34 2c1.5 5 6 7.5 5 13.5-.8 5-6.5 6.8-10.5 4z" fill="#f87171"/><path d="M29.5 17.5c.8-3.6 2.8-4.8 3.6-7.6.9 2.8 3 4.4 2.4 7.3-.5 2.3-3.6 3.2-6 .3z" fill="#f5c842"/><path d="M7 24l15-10 6 8.5-15 10z" fill="#0a1022" stroke="#e6eefb" stroke-width="1.8" stroke-linejoin="round"/><path d="M22 14l6 8.5" stroke="#f5c842" stroke-width="3" stroke-linecap="round"/><path d="M17 28l-5 10M17 28l5 10M17 28v10M9 38h17" stroke="#9fb4d4" stroke-width="1.6" stroke-linecap="round"/></svg>'
  };
  // A level scale for WORD and ACTION: one pan each, both the same steel, both labels
  // the same grey-blue, so neither side reads as a team. (Weighing words against
  // actions is what the card does; the small crossed swords sit beside the title.)
  var _PDX_GM_WEIGH = '<svg class="pdx-gm-scale-svg" viewBox="0 0 120 80" aria-hidden="true">' +
    '<g stroke-linecap="round" stroke-linejoin="round" fill="none">' +
      '<path d="M60 14V64M44 66H76" stroke="#e6eefb" stroke-width="3.4"/>' +
      '<path d="M22 18H98" stroke="#e6eefb" stroke-width="3.4"/>' +
      '<path d="M22 18L8 48M22 18L36 48M98 18L84 48M98 18L112 48" stroke="#9fb4d4" stroke-width="1.4"/>' +
      '<path d="M6 48H38Q36 60 22 60Q8 60 6 48ZM82 48H114Q112 60 98 60Q84 60 82 48Z" stroke="#cbd9ec" stroke-width="2.4" fill="#0b1328"/>' +
    '</g>' +
    '<circle cx="60" cy="14" r="4" fill="#cbd9ec"/>' +
    '<text x="22" y="76" text-anchor="middle" font-size="11" font-weight="700" letter-spacing="1" font-family="Barlow Condensed, sans-serif" fill="#cbd9ec">WORD</text>' +
    '<text x="98" y="76" text-anchor="middle" font-size="11" font-weight="700" letter-spacing="1" font-family="Barlow Condensed, sans-serif" fill="#cbd9ec">ACTION</text></svg>';
  // One tap target, the same inner markup as the plain tile.
  function _pdxGmBtn(g, i, cls) {
    return '<button type="button" class="pdx-onpage-a ' + cls + '" data-pdx-guide="' + _pdxHyEsc(g.to || g.name) + '" data-pdx-guide-i="' + i + '"' +
      ' data-gm-led="' + window._pdxGmLed(g) + '"' + (g.color ? ' style="--gm-c:' + _pdxHyEsc(g.color) + ';"' : '') +
      ' aria-label="' + _pdxHyEsc(g.name + (g.val ? ': ' + g.val : '') + ' — ' + g.what) + '">' +
      '<span class="pdx-gm-led" aria-hidden="true"></span>' +
      '<span class="pdx-onpage-k"><span aria-hidden="true">' + g.ico + '</span> ' + _pdxHyEsc(g.name) + '</span>' +
      '<span class="pdx-onpage-v"' + (g.color ? ' style="color:' + _pdxHyEsc(g.color) + ';"' : '') + '>' + window._pdxGmVal(g.val) + '</span>' +
      window._pdxGmMeter(g) +
      '<span class="pdx-onpage-w">' + _pdxHyEsc(g.what) + '</span></button>';
  }
  function _pdxGmStage(g, i) {
    return '<button type="button" class="pdx-onpage-a pdx-gm-stage" data-pdx-guide="' + _pdxHyEsc(g.to || g.name) + '" data-pdx-guide-i="' + i + '"' +
      ' data-gm-led="' + window._pdxGmLed(g) + '"' + (g.color ? ' style="--gm-c:' + _pdxHyEsc(g.color) + ';"' : '') +
      ' aria-label="' + _pdxHyEsc(g.name + (g.val ? ': ' + g.val : '') + ' — ' + g.what) + '">' +
      '<span class="pdx-gm-led" aria-hidden="true"></span>' +
      '<span class="pdx-gm-scale" aria-hidden="true">' + _PDX_GM_WEIGH + '</span>' +
      '<span class="pdx-gm-stage-txt">' +
        '<span class="pdx-onpage-k"><span aria-hidden="true">' + '\u2694\uFE0F' + '</span> ' + _pdxHyEsc(g.name) + '</span>' +
        '<span class="pdx-onpage-v"' + (g.color ? ' style="color:' + _pdxHyEsc(g.color) + ';"' : '') + '>' + _pdxHyEsc(g.val) + '</span>' +
        window._pdxGmMeter(g) +
        '<span class="pdx-onpage-w">' + _pdxHyEsc(g.what) + '</span></span></button>';
  }
  // The same card, mounted by the letterhead itself (phones): under the portrait, in the
  // space beside the Positions and Bills lines. Same markup as the panel's own stage, so a
  // tap, the meter and the label can never disagree. '' when there is no Word vs Action tile.
  window._pdxGmStageHero = function (items) {
    var wi = -1;
    (items || []).forEach(function (g, i) { if (wi < 0 && _pdxGmKey(g) === 'pdxsec-wordaction') wi = i; });
    return wi < 0 ? '' : '<div class="pdx-gm-stagebox pdx-gm-stagebox--hero">' + _pdxGmStage(items[wi], wi) + '</div>';
  };
  // Pure: items → the stage and the board. Rows alternate a pair of small parts
  // with one wide part; a lone small part takes the full row. Wires: a pair is
  // joined across its column gap, and every row is joined to the next across the
  // row gap. All of it sits in the gaps.
  window._pdxGmLayout = function (items) {
    var idx = {}, used = {};
    items.forEach(function (g, i) { var k = _pdxGmKey(g); if (idx[k] == null) idx[k] = i; });
    var stage = '';
    var wi = idx['pdxsec-wordaction'];
    if (wi != null) { stage = '<div class="pdx-gm-stagebox">' + _pdxGmStage(items[wi], wi) + '</div>'; used[wi] = 1; }
    var pc = window._pdxGmPosCount(items);
    if (pc) used[pc.i] = 1;
    var bl = window._pdxGmBillsIdx(items);
    if (bl >= 0) used[bl] = 1;
    items.forEach(function (g, i) { if (_PDX_GM_SKIP[_pdxGmKey(g)]) used[i] = 1; });
    var bigs = [];
    _PDX_GM_GROUPS.forEach(function (G) {
      var mem = G.members.map(function (k) { return idx[k]; }).filter(function (i) { return i != null && !used[i]; });
      if (mem.length < 2) return;
      mem.forEach(function (i) { used[i] = 1; });
      if (G.title === 'Voting record' && (function (id, p) { try { return typeof window.PDXRecordWording === 'function' ? window.PDXRecordWording(id, null, p) : 'vote'; } catch (e) { return 'vote'; } })(window._pdxCurrentProfileId) === 'exec') {
        G = Object.assign({}, G, { title: 'Executive actions' });
      }
      bigs.push({ G: G, mem: mem, at: mem[0] });
    });
    bigs.sort(function (a, b) { return a.at - b.at; });
    var smalls = [];
    items.forEach(function (g, i) { if (!used[i]) smalls.push(i); });
    var rows = [], si = 0, bi = 0;
    while (si < smalls.length || bi < bigs.length) {
      if (si < smalls.length) { rows.push({ pair: smalls.slice(si, si + 2) }); si += 2; }
      if (bi < bigs.length) { rows.push({ big: bigs[bi] }); bi++; }
    }
    var n = 0, out = [];
    rows.forEach(function (row, r) {
      var down = r < rows.length - 1;
      if (row.pair) {
        row.pair.forEach(function (i, c) {
          var g = items[i], solo = row.pair.length === 1;
          out.push('<div class="pdx-gm-mod pdx-gm-k-' + (_PDX_GM_KIND[_pdxGmKey(g)] || 'dip') + (solo ? ' is-solo' : '') + '"' +
            ' style="--gm-i:' + (n++) + ';' + (g.color ? '--gm-c:' + _pdxHyEsc(g.color) + ';' : '') + '">' +
            '<span class="pdx-gm-pins" aria-hidden="true"></span><span class="pdx-gm-pins is-b" aria-hidden="true"></span>' +
            (!solo && c === 0 ? '<span class="pdx-gm-th" aria-hidden="true"></span>' : '') +
            (down ? '<span class="pdx-gm-tv ' + (solo ? 'is-a' : c === 0 ? 'is-l' : 'is-r') + '" aria-hidden="true"></span>' : '') +
            _pdxGmBtn(g, i, 'pdx-gm-tile') + '</div>');
        });
        return;
      }
      var B = row.big;
      var tv = down ? '<span class="pdx-gm-tv is-a" aria-hidden="true"></span><span class="pdx-gm-tv is-b" aria-hidden="true"></span>' : '';
      out.push('<div class="pdx-gm-mod pdx-gm-big pdx-gm-k-' + B.G.kind + '" role="group" aria-label="' + _pdxHyEsc(B.G.title) + '" style="--gm-i:' + (n++) + ';--gm-c:' + B.G.c + ';">' +
        '<span class="pdx-gm-pins" aria-hidden="true"></span><span class="pdx-gm-pins is-b" aria-hidden="true"></span>' + tv +
        '<div class="pdx-gm-mh"><span class="pdx-gm-ico">' + _PDX_GM_ICO[B.G.kind] + '</span><span class="pdx-gm-mt">' + _pdxHyEsc(B.G.title) + '</span></div>' +
        '<div class="pdx-gm-subs">' + B.mem.map(function (i) { return _pdxGmBtn(items[i], i, 'pdx-gm-sub'); }).join('') + '</div></div>');
    });
    return stage + '<div class="pdx-onpage-row pdx-gm-board">' + out.join('') + '</div>';
  };
  window._pdxGuideMount = function (mc, p) {
    try {
      if (!mc) return;
      var heroEl = mc.querySelector('.profile-hero');
      var meta = mc.querySelector('.profile-hero .profile-meta');
      var anchor = meta || heroEl;
      if (!anchor || !anchor.parentNode) return;
      var SP = window.PDXProfileSpine;
      var has = function (tid) {
        if (document.getElementById(tid)) return true;
        return !!(SP && typeof SP.hasTarget === 'function' && SP.hasTarget(tid));
      };
      var promises = (p && p.promises) || [];
      var panel = mc.querySelector('.pdx-onpage');
      var posEl = null;
      var stEl = null, lastStage = null, stMq = null;
      var items = [];
      var bootT0 = 0;
      var lastInner = '', lastPos = null;
      // A tap on a tile, a part's row or the Positions line.
      var onTap = function (ev) {
        var b = ev.target && ev.target.closest ? ev.target.closest('[data-pdx-guide-i]') : null;
        if (!b) return;
        var g = items[+b.getAttribute('data-pdx-guide-i')];
        if (!g) return;
        var go = function () {
          if (g.src && g.src.isConnected && typeof g.src.click === 'function') { g.src.click(); return; }
          if (g.to && window._pdxNavJump) window._pdxNavJump(g.to);
        };
        // Tap feedback: the part presses in and its wires light, then the jump.
        var mod = (b.closest && b.closest('.pdx-gm-mod')) || b;
        b.classList.add('is-press'); mod.classList.add('is-press');
        setTimeout(function () { b.classList.remove('is-press'); mod.classList.remove('is-press'); }, 650);
        if (_pdxGmReduced()) { go(); return; }
        setTimeout(go, 170);
      };
      var paintPos = function () {
        if (typeof window._pdxGmPosLine !== 'function' || !heroEl) return;
        var phoneMq = null;
        try { phoneMq = window.matchMedia ? window.matchMedia('(max-width: 480px)') : null; } catch (e) { phoneMq = null; }
        if (phoneMq && !stMq) {
          stMq = phoneMq;
          try { phoneMq.addEventListener('change', function () { lastStage = null; try { paintPos(); } catch (e) {} }); } catch (e) {}
        }
        var sh = (phoneMq && phoneMq.matches && typeof window._pdxGmStageHero === 'function') ? window._pdxGmStageHero(items) : '';
        if (sh !== lastStage) {
          lastStage = sh;
          if (!sh) { if (stEl && stEl.parentNode) stEl.parentNode.removeChild(stEl); stEl = null; }
          else {
            if (!stEl) {
              var seat0 = heroEl.querySelector('.profile-hero-id > .profile-office') || heroEl.querySelector('.profile-hero-id > .profile-name');
              if (seat0) {
                stEl = document.createElement('div');
                stEl.className = 'pdx-gm-stagehost pdx-gm';
                stEl.addEventListener('click', onTap);
                seat0.insertAdjacentElement('afterend', stEl);
              }
            }
            if (stEl) stEl.innerHTML = sh;
          }
        }
        var ph = window._pdxGmPosLine(items) + (typeof window._pdxGmBillsLine === 'function' ? window._pdxGmBillsLine(items) : '');
        if (ph === lastPos) return;
        lastPos = ph;
        if (!ph) { if (posEl && posEl.parentNode) posEl.parentNode.removeChild(posEl); posEl = null; return; }
        if (!posEl) {
          var seat = heroEl.querySelector('.profile-hero-id > .profile-office') || heroEl.querySelector('.profile-hero-id > .profile-name');
          if (!seat) return;
          posEl = document.createElement('div');
          posEl.className = 'pdx-gm-posbox';
          posEl.addEventListener('click', onTap);
          seat.insertAdjacentElement('afterend', posEl);
        }
        posEl.innerHTML = ph;
      };
      var paint = function () {
        var find = _pdxHyFinder(mc);
        items = window._pdxGuideItems(has, find, promises);
        var html = window._pdxGuideHtml(items, _pdxHyStatus(mc));
        if (!html) return;
        var wrap = document.createElement('div');
        wrap.innerHTML = html;
        var fresh = wrap.firstChild;
        if (panel && panel.parentNode) {
          // Same node, new contents: no remount, no jump in the scroll. Nothing
          // new to say → leave the parts alone (no restarted pulse or flicker).
          if (fresh.innerHTML !== lastInner) {
            panel.innerHTML = fresh.innerHTML;
            // A repaint mid power-on keeps each tile's place in the sequence.
            if (bootT0) panel.style.setProperty('--gm-el', -(Date.now() - bootT0) + 'ms');
          }
        } else {
          anchor.insertAdjacentElement('afterend', fresh);
          panel = fresh;
          panel.classList.add('pdx-gm');
          if (heroEl) heroEl.classList.add('pdx-gm-hero');
          // Power-on, once per visit; starts as the boot mark fades.
          var ss = null; try { ss = window.sessionStorage; } catch (e) {}
          if (window._pdxGmBootOnce(ss, _pdxGmReduced())) {
            bootT0 = Date.now();
            panel.classList.add('pdx-gm-boot');
            setTimeout(function () { bootT0 = 0; panel.classList.remove('pdx-gm-boot'); panel.style.removeProperty('--gm-el'); }, 2600);
          }
          panel.addEventListener('click', onTap);
          if (heroEl) heroEl.classList.add('pdx-hybrid-on');
          // Pause the wire pulse while the panel is off screen.
          if (typeof IntersectionObserver === 'function') {
            try {
              new IntersectionObserver(function (es) {
                es.forEach(function (e) { panel.classList.toggle('pdx-gm-idle', !e.isIntersecting); });
              }).observe(panel);
            } catch (e) {}
          }
        }
        lastInner = fresh.innerHTML;
        try { paintPos(); } catch (e) {}
      };
      paint();
      if (!panel) return;
      // Keep the tiles in step with the chips as their values arrive.
      if (typeof MutationObserver === 'function' && heroEl) {
        var t = 0;
        var mo = new MutationObserver(function (list) {
          if (!panel.isConnected) { mo.disconnect(); return; }
          for (var i = 0; i < list.length; i++) {
            var tg = list[i].target;
            if (!panel.contains(tg) && !(posEl && posEl.contains(tg)) && !(stEl && stEl.contains(tg))) {
              clearTimeout(t); t = setTimeout(function () { try { paint(); } catch (e) {} }, 60);
              return;
            }
          }
        });
        mo.observe(heroEl, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-pdxnav-pending', 'data-pdxnav-note', 'disabled', 'style'] });
        // Sections mounted after first paint (Bills, Money) can add tiles too.
        setTimeout(function () { try { if (panel.isConnected) paint(); } catch (e) {} }, 2500);
        setTimeout(function () { try { if (panel.isConnected) paint(); } catch (e) {} }, 9000);
      }
    } catch (e) {}
  };

  window._pdxNavJump = function (targetId, btn) {
    // Smooth-scroll the modal body so the target section clears the sticky rail.
    //
    // Deep-record sections now live inside closed drawers and lids, and scrolling to
    // a node inside a collapsed (max-height:0) box lands the reader on a shut control
    // with nothing to read. So the chain above the target is opened first, and the
    // scroll offset is measured after that so it reflects the expanded layout.
    var body = document.getElementById('modal-body');
    // Old links to the retired Promises section land on Word vs Action, where
    // its items now live as "Statements checked against the record".
    if (targetId === 'pdxsec-score') targetId = 'pdx-promise-filter';
    if (targetId === 'pdx-promise-section' || targetId === 'pdxsec-promise-tracker' || targetId === 'promises' || targetId === 'pdxsec-promises') targetId = 'pdxsec-wordaction';
    // The deepest sections now live inside drawers whose inner markup is held
    // back as a string until first open, so the target may not exist yet. Mount
    // its drawer first: without this the function bails on `!el` and the pill
    // reads as broken, which is exactly the failure deferral must not introduce.
    if (typeof window._pdxRevealTarget === 'function') window._pdxRevealTarget(targetId);
    var el = document.getElementById(targetId);
    if (!body || !el) return;
    _pdxOpenClosedChain(el);
    var navH = window._pdxNavStickyH();
    var top = body.scrollTop + el.getBoundingClientRect().top - body.getBoundingClientRect().top - navH - 12;
    // A far jump lands in one step. A smooth scroll across thousands of pixels
    // runs for seconds while the lazily-sized sections it passes settle to their
    // real heights, so the target slides away under it and the page ends up past
    // the header (the Bills jump on a long file). Near jumps still glide.
    var far = Math.abs(top - body.scrollTop) > (body.clientHeight || 700) * 1.5;
    try { body.scrollTo({ top: Math.max(0, top), behavior: far ? 'auto' : 'smooth' }); }
    catch (e) { body.scrollTop = Math.max(0, top); }
    if (btn && btn.parentElement) {
      Array.prototype.forEach.call(btn.parentElement.children, function (c) { c.classList.remove('is-active'); });
      btn.classList.add('is-active');
      try { btn.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {}
    }
    // Suppress the spy briefly so it does not fight the animated jump, then force
    // one repaint when the suppression lifts. Without that repaint the rail can be
    // left showing the pill this function lit rather than the section the scroll
    // actually settled on — the observer only speaks when something CHANGES, and
    // during the animation everything it had to say was thrown away.
    window._pdxNavUserJumping = true;
    clearTimeout(window._pdxNavJumpTimer);
    window._pdxNavJumpTimer = setTimeout(function () {
      window._pdxNavUserJumping = false;
      try { if (typeof window._pdxNavRepaint === 'function') window._pdxNavRepaint(true); } catch (e) {}
    }, 650);
    _pdxNavSettle(body, el);
  };

  // ── THE JUMP LANDS WHERE IT WAS AIMED, EVEN IF THE PAGE GREW UNDER IT ──────
  // The offset above is measured once, at the tap. On a fresh file the sections
  // ABOVE a target are often still growing while the smooth scroll runs — the
  // topic tree hydrates, Related Issues injects its stylesheet, a drawer lid
  // measures itself — so the scroll stops where the target USED to be. The
  // visible symptom: the ⚖️ Word vs Action chip at the top of the file landed in
  // Related Issues, the block that sits directly above the Word vs Action stage.
  // So the target is re-measured after the scroll settles and, if it has drifted,
  // nudged into place. A reader who scrolls, wheels, taps or presses a key in the
  // meantime has taken the scroll back, and the correction stands down.
  var _pdxSettleTimers = [];
  function _pdxNavSettle(body, el) {
    _pdxSettleTimers.forEach(clearTimeout);
    _pdxSettleTimers = [];
    if (!body || !el) return;
    var cancelled = false;
    function stop() { cancelled = true; }
    // Only a real scroll takes it back: a wheel, a finger that MOVES, a key. A
    // plain tap (touchstart, or the mouse press a tap sends) is not a scroll, and
    // standing down for it left the page stranded where the jump had overshot.
    var evs = ['wheel', 'touchmove', 'keydown'];
    evs.forEach(function (n) { try { body.addEventListener(n, stop, { passive: true, once: true }); } catch (e) {} });
    var stopMouse = function (ev) { if (ev && ev.pointerType === 'mouse') stop(); };
    try { body.addEventListener('pointerdown', stopMouse, { passive: true, once: true }); } catch (e) {}
    function fix(last, instant) {
      if (cancelled || !el.isConnected) return;
      var navH = window._pdxNavStickyH();
      var off = el.getBoundingClientRect().top - body.getBoundingClientRect().top - navH - 12;
      if (Math.abs(off) > 24) {
        var top = Math.max(0, body.scrollTop + off);
        try { body.scrollTo({ top: top, behavior: (last || instant) ? 'auto' : 'smooth' }); }
        catch (e) { body.scrollTop = top; }
      }
      if (last) {
        evs.forEach(function (n) { try { body.removeEventListener(n, stop); } catch (e) {} });
        try { body.removeEventListener('pointerdown', stopMouse); } catch (e) {}
      }
    }
    // A long jump through lazily-sized sections keeps growing the page for a couple of
    // seconds (placeholders become real heights as the scroll passes them), so the
    // landing is re-checked a few more times instead of once at 1.4s.
    // Every correction is a single step, never a second glide down the page.
    _pdxSettleTimers.push(setTimeout(function () { fix(false, true); }, 250));
    _pdxSettleTimers.push(setTimeout(function () { fix(false, true); }, 700));
    _pdxSettleTimers.push(setTimeout(function () { fix(false, true); }, 1400));
    _pdxSettleTimers.push(setTimeout(function () { fix(false, true); }, 2200));
    _pdxSettleTimers.push(setTimeout(function () { fix(true); }, 3200));
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // THE QUICK CHIPS ARE LIVE, AND THEY ARE ONE DERIVATION
  // ═══════════════════════════════════════════════════════════════════════════
  // The rail's pills each carry a figure: ⚖️ a percentage, 🎯 a count of tagged
  // issues, 🏛/✒️ how much of the formal record has been tested, 🔗 how many
  // receipts are on file. Those figures used to be BUILT ONCE, into a string, at
  // modal-render time — before the roll-call fetch that half of them depend on had
  // come back. The rail then sat there for the life of the profile stating what was
  // true a second before the record arrived: "0 of 11 tested" over a section
  // reading eleven tested issues, an ⚖️ pill frozen mid-warm.
  //
  // Two rules fix that, and both are load-bearing:
  //
  //   ONE DERIVATION, TWO CALLERS. _pdxNavChips is the only place a pill's value
  //   and colour are decided. The build-time string calls it; the warm repaint
  //   calls it again and writes the answer into the pill that is already on screen.
  //   A frozen string cannot drift from a live section because there is no second
  //   place for the two to disagree.
  //
  //   PENDING, NEVER A WRONG INTEGER. Every count here comes off an engine that can
  //   still be warming. While it is, the pill says so in the same word the hero and
  //   the rows use ("Checking…") rather than printing the zero it would have to take
  //   back one event later.
  //
  // The counts themselves are NOT computed here: PDXConsistency.profileCounts(pid)
  // is the one counts object, and each chip's accessible name states WHICH M its
  // figure is out of, in that object's own wording. Nothing in this block scores,
  // ranks or thresholds anything.
  var _NAV_PEND = 'Checking…';
  // Receipts on file, in one place because two callers need the same number: the
  // 🔗 pill and the 🕑 Activity fallback value.
  window._pdxNavEvidenceCount = function (id, p) {
    var n = 0;
    try {
      ((p && p.promises) || []).forEach(function (pr) {
        if (pr && Array.isArray(pr.sources)) n += pr.sources.length;
      });
      ((p && p.sections) || []).forEach(function (s) {
        if (s && typeof s.sources_count === 'number') n += s.sources_count;
      });
      var ev = (typeof window._issueEvidenceMap === 'function') ? (window._issueEvidenceMap(id, p) || {}) : {};
      Object.keys(ev).forEach(function (k) {
        n += ((ev[k] && ev[k].spotlight) ? ev[k].spotlight.length : 0);
      });
    } catch (e) { return 0; }
    return n;
  };
  // The newest evidence item or pipeline mention on file for a person, as epoch
  // ms (0 when nothing on file carries a usable date). Reads every receipt the
  // evidence count reads — pledge sources, the evidence map (which already holds
  // the Locker's strong items) — plus the Locker's weak signals and topic
  // mentions, which never reach the evidence map but are still the freshest sign
  // the pipeline has looked at this person. A date is read at the precision it
  // was written at: a day is that day, a month is its 1st, a bare year is 1 Jan.
  // Anything in the future (a typo, a scheduled date) is ignored.
  window._pdxNewestEvidenceTs = function (id, p) {
    var best = 0;
    var limit = Date.now() + 36e5 * 24;
    function take(v) {
      if (v == null || v === '') return;
      var t = 0;
      if (typeof v === 'number') t = v;
      else if (typeof v === 'object' && typeof v.seconds === 'number') t = v.seconds * 1000;
      else {
        var s = String(v).trim();
        if (!s || /present|ongoing/i.test(s)) return;
        var r = s.match(/^\d{4}\s*[–-]\s*(\d{4})$/);
        if (r) s = r[1];
        var m = s.match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/);
        if (m) t = new Date(+m[1], m[2] ? +m[2] - 1 : 0, m[3] ? +m[3] : 1).getTime();
        else t = Date.parse(s);
      }
      if (!isFinite(t) || t <= 0 || t > limit) return;
      if (new Date(t).getFullYear() < 1900) return;
      if (t > best) best = t;
    }
    try {
      ((p && p.promises) || []).forEach(function (pr) {
        (pr && Array.isArray(pr.sources) ? pr.sources : []).forEach(function (s) { if (s) take(s.date); });
      });
      var ev = (typeof window._issueEvidenceMap === 'function') ? (window._issueEvidenceMap(id, p) || {}) : {};
      Object.keys(ev).forEach(function (k) {
        ((ev[k] && ev[k].spotlight) || []).forEach(function (it) {
          if (!it) return;
          take((it.pipeline && it.pipeline.captured) || it.date);
        });
      });
      // The Locker's own hook (profile-locker.js): the capture dates of every
      // item it holds for this person, weak signals and mentions included.
      if (typeof window._pdxLockerItemDates === 'function') {
        (window._pdxLockerItemDates(id) || []).forEach(take);
      }
    } catch (e) {}
    // THE FORMAL RECORD IS DATA TOO. The roll calls and formal actions (executive
    // orders, signings, vetoes) that arrive through the voting-record feed are
    // usually the freshest thing on a file — a member who voted last week was
    // reading "Updated 1y ago" because only receipts and pledges were asked. Once
    // the record is warm its newest dated item competes like any other; the live
    // repaint (window._pdxNavLive) carries the fresher stamp onto the chip.
    try {
      var VR = window.PDXVotingRecord;
      var recs = (VR && typeof VR.memberRecords === 'function') ? VR.memberRecords(id) : null;
      (recs || []).forEach(function (it) { if (it) take(it.date); });
    } catch (e) {}
    // …and the profile document's own edit stamp, which is a real update to the
    // file. It used to be only a fallback for a person with no dated receipt, so
    // one year-old receipt could outvote an edit made this week.
    try { if (p) { take(p.updatedAt); take(p.lastUpdated); } } catch (e) {}
    return best;
  };
  window._pdxNavChips = function (id, p) {
    p = p || (window.PROFILES && window.PROFILES[id]) ||
        ((typeof CMP_DATA !== 'undefined' && CMP_DATA[id]) ? CMP_DATA[id] : null) || {};
    var out = {};
    var counts = null;
    try {
      if (window.PDXConsistency && typeof window.PDXConsistency.profileCounts === 'function') {
        counts = window.PDXConsistency.profileCounts(id, p);
      }
    } catch (e) { counts = null; }
    var of = (counts && counts.of) || {};
    // ⚖️ Word vs Action — the one percentage on the rail, and the engine's own
    // fail-closed states where it has no percentage to give.
    try {
      if (window.PDXWordAction && typeof window.PDXWordAction.read === 'function') {
        var wa = window.PDXWordAction.read(id, p);
        if (wa && wa.coverage && wa.coverage.word) {
          var waWarm = !!wa.coverage.warming;
          // The bucket word rides with the figure, on the same cutoffs the issue
          // rows use (≥95% Backed up · 65% to <95% Mixed · <65% Contradicted).
          // Five-tier headline ladder off the printed figure (≥85 Backed up ·
          // 70–84 Mostly backs it up · 50–69 Mixed · 30–49 Mostly contradicts ·
          // <30 Contradicted); the three-way token word is only the fallback.
          var waHv = (typeof wa.pct === 'number' && typeof window._pdxHeadlineVerdict === 'function') ? window._pdxHeadlineVerdict(wa.pct) : null;
          var waWord = waHv ? (waHv.label || '')
            : ({ consistent: 'Backed up', mixed: 'Mixed record', contradicts: 'Says one thing, does another' }[wa.token] || '');
          out.wordaction = {
            value: (wa.pct !== null) ? (wa.pct + '%' + (waWord ? ' · ' + waWord : ''))
              : (waWarm ? _NAV_PEND : (wa.coverage.tested ? 'Not enough on file' : 'Untested')),
            color: (wa.verdict && wa.verdict.color) || '#9fb4d4',
            pending: waWarm,
            note: 'Direction Match, tested on ' + (wa.coverage.tested || 0) + ' of ' +
              (wa.coverage.scorable || 0) + ' ' + (of.scorable || 'issues it counts')
          };
        }
      }
    } catch (e) {}
    // 🏛 The record — the compact formal summary at the head of the page: how many
    // issues the formal ledger could be read on, and how many acts sit behind them.
    // Both figures are the strip's own (PDXConsistency.recordStandout), so the pill
    // and the block it jumps to cannot state different totals. Counts only — this
    // lane publishes tiers and never a ratio.
    try {
      var SO = window.PDXConsistency && window.PDXConsistency.recordStandout;
      // The same two questions the mount asks, in the same order: is there a
      // standout to show, and has the shape hero already shown it? On a deep
      // profile the hero IS the compact formal summary and it sits above the rail,
      // so the strip stands down and #pdxsec-standout is never emitted — a pill
      // aimed at it there would be a pill aimed at nothing.
      var WAS = window.PDXWordAction;
      var shaped = !!(WAS && typeof WAS.shapeApplies === 'function' && WAS.shapeApplies(id));
      // The executive lane first, in the same order the mount checks: on a
      // president the block in this slot is PDXConsistency.execRecordSummary, and
      // the pill's figures are that block's own — how much is on file and what it
      // is made of. Counts, never a ratio, and never the second percentage this
      // rail is not allowed to carry.
      var XSC = window.PDXConsistency && window.PDXConsistency.execRecordSummary;
      var xsc = null;
      try { xsc = (XSC && typeof XSC.pick === 'function') ? XSC.pick(id) : null; } catch (e) { xsc = null; }
      // A president's brief names the patterns now, and where it does the strip
      // below does not emit #pdxsec-standout — so this pill has to ask the same
      // question the mount asks, in the same words, or the rail carries an entry
      // that scrolls nowhere. `shaped` covers the member lane above the gate;
      // heroNamesPatterns covers both lanes at every depth.
      var named = !!(WAS && typeof WAS.heroNamesPatterns === 'function' && WAS.heroNamesPatterns(id));
      if (!named && xsc && xsc.on) {
        out.standout = { value: xsc.acts + ' on file', pending: false,
          color: xsc.contested ? '#f5c842' : '#9fdbd0',
          note: xsc.inventory.length
            ? xsc.inventory.join(' · ') + ' — across ' + xsc.issues +
              ' issue' + (xsc.issues === 1 ? '' : 's')
            : 'formal actions on file' };
      } else if (!named && !shaped && SO && typeof SO.pick === 'function') {
        var so = SO.pick(id);
        if (so && so.any) {
          // THE DEPTH FIGURE, FROM THE COUNTS OBJECT. The strip's own pick counts
          // only the issues it could read, so this pill said "5 issues read" beside
          // a depth line saying "25 formal acts across 7 issues". Both halves
          // come from profileCounts (acts and onRecord), the same pair the depth
          // line and the brief print.
          var dActs = counts ? counts.acts : so.judged;
          var dIss = counts ? counts.onRecord : so.issues;
          out.standout = { value: dActs + ' formal act' + (dActs === 1 ? '' : 's'),
            color: '#9fdbd0', pending: false,
            note: 'across ' + dIss + ' issue' + (dIss === 1 ? '' : 's') + ' with a formal record on file' };
        }
      }
    } catch (e) {}
    /* The By topic note, in plain words: how the tree's issues split between
       issues with a stated position on file and issues that are on the tree only
       because of the formal record (votes or actions). Read off the tree's own
       leaves (PDXStanceTree.leaves). The split is used only when it adds up
       to the chip's figure and its stated half equals the "N Stated" figure the
       Positions chip prints; otherwise the note says what the number is without
       numbers of its own, so no two figures on the page can disagree. */
    function _pdxTopicsNote(id, trN) {
      var rwEx = false;
      try { rwEx = typeof window.PDXRecordWording === 'function' && window.PDXRecordWording(id) === 'exec'; } catch (eR) { rwEx = false; }
      var rwOnly = rwEx ? 'known only from executive actions' : 'known only from votes and actions';
      var plain = 'stated positions plus issues ' + rwOnly + ', grouped by topic';
      try {
        var TR2 = window.PDXStanceTree;
        if (!TR2 || typeof TR2.leaves !== 'function') return plain;
        var ls = TR2.leaves(id) || [], statedN = 0;
        ls.forEach(function (lf) { if (lf && lf.said && lf.said.stated) statedN++; });
        var sp = { total: ls.length, stated: statedN, recordOnly: ls.length - statedN };
        if (!sp || sp.total !== trN || sp.stated + sp.recordOnly !== sp.total) return plain;
        if (counts && typeof counts.stated === 'number' && counts.stated !== sp.stated) return plain;
        if (sp.stated > 0 && sp.recordOnly > 0) {
          return sp.stated + ' stated + ' + sp.recordOnly + ' ' + rwOnly;
        }
        if (sp.stated > 0) return 'all ' + sp.stated + ' with a stated position';
        if (sp.recordOnly > 0) return 'all ' + sp.recordOnly + ' ' + rwOnly + ', none stated';
      } catch (e) {}
      return plain;
    }
    // 🌳 By topic — the browse gateway, and the widest door on the profile. The
    // figure is the number of issues the tree actually lists for this person, taken
    // from the tree's own leaf count rather than counted a second time here.
    try {
      var TR = window.PDXStanceTree;
      if (TR && typeof TR.count === 'function') {
        var trN = TR.count(id) || 0;
        if (trN > 0) {
          out.topics = { value: trN + ' issue' + (trN === 1 ? '' : 's'), color: '#8fe0a8',
            pending: false, note: _pdxTopicsNote(id, trN) };
        }
      }
    } catch (e) {}
    // 🎯 Positions — the tagged key issues, which is exactly what the section this
    // pill jumps to prints one pill per. Not an engine figure; see counts.signature.
    var sig = counts ? counts.signature : 0;
    if (!counts) { try { sig = (window._pdxKeyIssues(p) || []).length; } catch (e2) { sig = 0; } }
    // The figure is every stated position on file — curated and pipeline-sourced
    // — read from the same rows Word vs Action's "Stated positions on file" list
    // prints (PDXWordAction.statedCount), so the chip and the list agree. The
    // tagged key-issue count only gates the pill on a shell without that list.
    // counts.stated IS that list's count (profileCounts reads statedCount), so
    // the chip, the tree tally and the counts line print one figure.
    var stN = -1;
    if (counts) stN = counts.stated || 0;
    else {
      try {
        if (window.PDXWordAction && typeof window.PDXWordAction.statedCount === 'function') {
          stN = window.PDXWordAction.statedCount(id) || 0;
        }
      } catch (e3) { stN = -1; }
    }
    if (stN >= 0 && (stN || sig)) {
      out.positions = { value: stN + ' Stated', stated: stN > 0, color: '#c4b5fd', pending: false,
        note: 'stated position' + (stN === 1 ? '' : 's') + ' on file, curated and pipeline-sourced' };
    } else if (sig) {
      out.positions = { value: sig + ' Issue' + (sig === 1 ? '' : 's'), color: '#c4b5fd',
        pending: false, note: of.signature || 'issues tagged on this profile' };
    }
    // 🏛️ / ✒️ Record — how much formal record is on file. It used to read
    // "<scored> of <onRecord> tested", a second "tested" figure beside Direction
    // Match's own ("7 of 7 tested" next to "1 of 12 tested" on one file). The pill
    // now states the on-file count, and its note carries the one tested figure the
    // rest of the profile prints. Both are the counts object's.
    if (counts && (counts.onRecord || counts.scorable || counts.tested)) {
      out.record = counts.warming
        ? { value: _NAV_PEND, color: '#9fdbd0', pending: true,
            note: 'still reading the formal record' }
        : { value: counts.onRecord + ' issue' + (counts.onRecord === 1 ? '' : 's'), color: '#9fdbd0',
            pending: false,
            // Plain words for the board: the figure counts ISSUES that have a
            // formal record, not records, so it cannot be read as the same
            // thing as the All votes tile's count of votes.
            note: (counts.onRecord === 1 ? 'has' : 'have') + ' a formal record on file' +
              (counts.scorable ? ' · ' + counts.tested + ' of ' + counts.scorable + ' tested by Direction Match' : '') };
    }
    // 🕑 Activity carries no "Updated <n> ago" figure any more — see the note
    // over _navActivityVal in openModal. Its build-time value is final.
    // 🔗 Evidence — receipts, not issues, and it says so.
    var ev = window._pdxNavEvidenceCount(id, p);
    if (ev > 0) {
      out.evidence = { value: ev + ' Evidence', color: '#f5c842', pending: false,
        note: 'sourced receipts gathered on this profile' };
    }
    return out;
  };
  // The accessible name is built in ONE place too — a pill whose visible figure
  // repaints and whose spoken name does not is a pill that lies to exactly the
  // readers least able to check it.
  window._pdxNavChipAria = function (label, value, note) {
    return String(label) + ': ' + String(value == null ? '' : value).replace(/"/g, '') +
      (note ? ' — ' + String(note).replace(/"/g, '') : '');
  };
  // ── THE REPORT-CARD LINE ────────────────────────────────────────────────────
  // NOT MOUNTED ON THE PERSON FILE ANY MORE. The quick-jump chip row is back under
  // the seat line and carries these figures as chips; window._pdxReportTerm below
  // is what its 🗓️ Term chip reads. The line builders stay exported, unused.
  // One plain line under the seat: "12 stances · 0 actions · No formal term yet ·
  // 11 evidence · Updated Nov 15". It replaced the quick-jump chip row as the
  // place a reader sees the file's size at a glance, so it reads the SAME figures
  // that row read — no count here is derived a second way:
  //   stances  — PDXStanceTree.count(id), the 🌳 By topic chip's figure
  //   actions  — roll-call records on file (_pdxRecordMappedCounts().total, the
  //              🗳️ Votes chip's figure) + bills sponsored/co-sponsored
  //              (PDXPersonBills rows, the bills list's own rows); on an executive
  //              file, the formal acts PDXConsistency.execRecordSummary counts
  //   term     — window._pdxTenure (termStart/termEnd), the tenure pill's data
  //   evidence — window._pdxNavEvidenceCount, the 🔗 Evidence chip's figure
  //   updated  — the newest dated item among those same evidence receipts
  // Status (Candidate / Incumbent / Former) is NOT repeated: the badge beside the
  // name already says it.
  var _RL_MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  // Years in one term, from the office text. Only offices whose term length is
  // fixed get a term count; anything else prints its years and no count.
  function _rlTermLen(office) {
    var o = String(office || '');
    if (/candidate/i.test(o)) return 0;
    if (/U\.?S\.?\s*Senat/i.test(o) || /^Senator\b/i.test(o)) return 6;
    if (/U\.?S\.?\s*(Rep|House)|Congress(wo)?man|Delegate to Congress/i.test(o)) return 2;
    if (/State\s*Senat/i.test(o)) return 4;
    if (/State\s*(Rep|House)|Assembly|House of Delegates/i.test(o)) return 2;
    if (/President|Governor|Attorney General|Secretary of State|Mayor/i.test(o)) return 4;
    return 0;
  }
  // ── Office tenure fallback + federal congressional term-start map ─────────
  // /p/<pid> standalone person pages do not load voter-hub-location.js, so
  // profiles-full.js carries its own compact _pdxTenure implementation plus a
  // federal congressional term map (congress-legislators via db/vr-member-map.json).
  // Precedence: roster d.termStart first; federal map ONLY when the person's
  // current office is congressional (skips cabinet/VP/governor/executive such
  // as Rubio, Vance, Zeldin, Waltz so prior congressional dates never appear).
  var _PDX_FED_TERMS = {"aaron_bean":{"c":"rep","s":"2023-01"},"abraham_hamadeh":{"c":"rep","s":"2025-01"},"adam_gray":{"c":"rep","s":"2025-01"},"adam_smith":{"c":"rep","s":"1997-01"},"addison_mcdowell":{"c":"rep","s":"2025-01"},"adelita_grijalva":{"c":"rep","s":"2025-11"},"adrian_smith":{"c":"rep","s":"2007-01"},"adriano_espaillat":{"c":"rep","s":"2017-01"},"aguilar":{"c":"rep","s":"2015-01"},"aisha_wahab":{"c":"rep","s":"2026-09"},"al_gore":{"c":"sen","e":"1993-01","s":"1985-01"},"al_green":{"c":"rep","s":"2005-01"},"alan_armstrong":{"c":"sen","e":"2026-11","s":"2026-03"},"alma_adams":{"c":"rep","s":"2014-11"},"alsobrooks":{"c":"sen","s":"2025-01"},"ami_bera":{"c":"rep","s":"2013-01"},"analilia_mejia":{"c":"rep","s":"2026-04"},"andre_carson":{"c":"rep","s":"2008-03"},"andrea_salinas":{"c":"rep","s":"2023-01"},"andrew_clyde":{"c":"rep","s":"2021-01"},"andrew_ogles":{"c":"rep","s":"2023-01"},"andy_barr":{"c":"rep","s":"2013-01"},"andy_biggs":{"c":"rep","s":"2017-01"},"andy_harris":{"c":"rep","s":"2011-01"},"andy_kim":{"c":"sen","s":"2024-12"},"angie_craig":{"c":"rep","s":"2019-01"},"angus_king":{"c":"sen","s":"2013-01"},"ann_wagner":{"c":"rep","s":"2013-01"},"aoc":{"c":"rep","s":"2019-01"},"april_mcclain_delaney":{"c":"rep","s":"2025-01"},"arrington":{"c":"rep","s":"2017-01"},"ashley_hinson":{"c":"rep","s":"2021-01"},"ashley_moody":{"c":"sen","s":"2025-01"},"austin_scott":{"c":"rep","s":"2011-01"},"ayanna_pressley":{"c":"rep","s":"2019-01"},"banks":{"c":"sen","s":"2025-01"},"barrasso":{"c":"sen","s":"2007-06"},"barry_loudermilk":{"c":"rep","s":"2015-01"},"barry_moore":{"c":"rep","s":"2021-01"},"becca_balint":{"c":"rep","s":"2023-01"},"ben_cline":{"c":"rep","s":"2019-01"},"bennet":{"c":"sen","s":"2009-01"},"bennie_thompson":{"c":"rep","s":"1993-04"},"beth_van_duyne":{"c":"rep","s":"2021-01"},"beto_orourke":{"c":"rep","e":"2019-01","s":"2013-01"},"betty_mccollum":{"c":"rep","s":"2001-01"},"bill_foster":{"c":"rep","s":"2013-01"},"bill_huizenga":{"c":"rep","s":"2011-01"},"blackburn":{"c":"sen","s":"2019-01"},"blumenthal":{"c":"sen","s":"2011-01"},"blunt_rochester":{"c":"sen","s":"2025-01"},"bmoore":{"c":"rep","s":"2021-01"},"bobby_scott":{"c":"rep","s":"1993-01"},"boebert":{"c":"rep","e":"2026-12","s":"2021-01"},"bonnie_watson_coleman":{"c":"rep","s":"2015-01"},"booker":{"c":"sen","s":"2013-10"},"boozman":{"c":"sen","s":"2011-01"},"brad_finstad":{"c":"rep","s":"2022-08"},"brad_knott":{"c":"rep","s":"2025-01"},"brad_schneider":{"c":"rep","s":"2017-01"},"brad_sherman":{"c":"rep","s":"1997-01"},"brandon_gill":{"c":"rep","s":"2025-01"},"brendan_boyle":{"c":"rep","s":"2015-01"},"brian_babin":{"c":"rep","s":"2015-01"},"brian_jack":{"c":"rep","s":"2025-01"},"brian_mast":{"c":"rep","s":"2017-01"},"britt":{"c":"sen","s":"2023-01"},"brittany_pettersen":{"c":"rep","s":"2023-01"},"bruce_westerman":{"c":"rep","s":"2015-01"},"bryan_steil":{"c":"rep","s":"2019-01"},"buddy_carter":{"c":"rep","s":"2015-01"},"c_franklin":{"c":"rep","s":"2021-01"},"cantwell":{"c":"sen","s":"2001-01"},"capito":{"c":"sen","s":"2015-01"},"carlos_gimenez":{"c":"rep","s":"2021-01"},"carol_miller":{"c":"rep","s":"2019-01"},"casar":{"c":"rep","s":"2023-01"},"cassidy":{"c":"sen","s":"2015-01"},"charles_chuck_edwards":{"c":"rep","s":"2023-01"},"chellie_pingree":{"c":"rep","s":"2009-01"},"chip_roy":{"c":"rep","s":"2019-01"},"chris_deluzio":{"c":"rep","s":"2023-01"},"chris_murphy":{"c":"sen","s":"2013-01"},"chris_pappas":{"c":"rep","s":"2019-01"},"chris_smith":{"c":"rep","s":"1981-01"},"chrissy_houlahan":{"c":"rep","s":"2019-01"},"christian_menefee":{"c":"rep","s":"2026-02"},"chuck_fleischmann":{"c":"rep","s":"2011-01"},"chuy_garcia":{"c":"rep","s":"2019-01"},"claudia_tenney":{"c":"rep","s":"2021-02"},"clay_fuller":{"c":"rep","s":"2026-04"},"clay_higgins":{"c":"rep","s":"2017-01"},"cleo_fields":{"c":"rep","s":"2025-01"},"cliff_bentz":{"c":"rep","s":"2021-01"},"clyburn":{"c":"rep","s":"1993-01"},"collins":{"c":"sen","s":"1997-01"},"comer":{"c":"rep","s":"2016-11"},"coons":{"c":"sen","s":"2010-11"},"cortez_masto":{"c":"sen","s":"2017-01"},"cory_mills":{"c":"rep","s":"2023-01"},"cotton":{"c":"sen","s":"2015-01"},"craig_goldman":{"c":"rep","s":"2025-01"},"crapo":{"c":"sen","s":"1999-01"},"crockett":{"c":"rep","s":"2023-01"},"cruz":{"c":"sen","s":"2013-01"},"cstewart":{"c":"rep","e":"2023-09","s":"2013-01"},"curtis":{"c":"sen","s":"2025-01"},"daines":{"c":"sen","s":"2015-01"},"dale_strong":{"c":"rep","s":"2023-01"},"dan_crenshaw":{"c":"rep","s":"2019-01"},"dan_goldman":{"c":"rep","s":"2023-01"},"dan_newhouse":{"c":"rep","s":"2015-01"},"dan_sullivan":{"c":"sen","s":"2015-01"},"daniel_meuser":{"c":"rep","s":"2019-01"},"daniel_webster":{"c":"rep","s":"2011-01"},"danny_davis":{"c":"rep","s":"1997-01"},"darin_lahood":{"c":"rep","s":"2015-09"},"darline_graham":{"c":"sen","s":"2026-07"},"darrell_issa":{"c":"rep","s":"2021-01"},"darren_soto":{"c":"rep","s":"2017-01"},"dave_min":{"c":"rep","s":"2025-01"},"david_joyce":{"c":"rep","s":"2013-01"},"david_kustoff":{"c":"rep","s":"2017-01"},"david_rouzer":{"c":"rep","s":"2015-01"},"david_schweikert":{"c":"rep","s":"2011-01"},"david_taylor":{"c":"rep","s":"2025-01"},"david_valadao":{"c":"rep","s":"2021-01"},"deb_fischer":{"c":"sen","s":"2013-01"},"debbie_dingell":{"c":"rep","s":"2015-01"},"debbie_wasserman_schultz":{"c":"rep","s":"2005-01"},"deborah_ross":{"c":"rep","s":"2021-01"},"delauro":{"c":"rep","s":"1991-01"},"delbene":{"c":"rep","s":"2012-11"},"delia_ramirez":{"c":"rep","s":"2023-01"},"derek_schmidt":{"c":"rep","s":"2025-01"},"derek_tran":{"c":"rep","s":"2025-01"},"derrick_van_orden":{"c":"rep","s":"2023-01"},"diana_degette":{"c":"rep","s":"1997-01"},"diana_harshbarger":{"c":"rep","s":"2021-01"},"dina_titus":{"c":"rep","s":"2013-01"},"don_bacon":{"c":"rep","s":"2017-01"},"don_davis":{"c":"rep","s":"2023-01"},"donald_beyer":{"c":"rep","s":"2015-01"},"donald_norcross":{"c":"rep","s":"2014-11"},"donalds":{"c":"rep","s":"2021-01"},"doris_matsui":{"c":"rep","s":"2005-03"},"duckworth":{"c":"sen","s":"2017-01"},"durbin":{"c":"sen","s":"1997-01"},"dusty_johnson":{"c":"rep","s":"2019-01"},"dwight_evans":{"c":"rep","s":"2016-11"},"ed_case":{"c":"rep","s":"2019-01"},"eli_crane":{"c":"rep","s":"2023-01"},"emanuel_cleaver":{"c":"rep","s":"2005-01"},"emilia_sykes":{"c":"rep","s":"2023-01"},"emily_randall":{"c":"rep","s":"2025-01"},"emmer":{"c":"rep","s":"2015-01"},"eric_burlison":{"c":"rep","s":"2023-01"},"eric_sorensen":{"c":"rep","s":"2023-01"},"erin_houchin":{"c":"rep","s":"2023-01"},"ernst":{"c":"sen","s":"2015-01"},"eugene_vindman":{"c":"rep","s":"2025-01"},"fetterman":{"c":"sen","s":"2023-01"},"fitzpatrick":{"c":"rep","s":"2017-01"},"foxx":{"c":"rep","s":"2005-01"},"frank_lucas":{"c":"rep","s":"1994-05"},"frank_mrvan":{"c":"rep","s":"2021-01"},"frederica_wilson":{"c":"rep","s":"2011-01"},"french_hill":{"c":"rep","s":"2015-01"},"gabe_amo":{"c":"rep","s":"2023-11"},"gabe_evans":{"c":"rep","s":"2025-01"},"gabe_vasquez":{"c":"rep","s":"2023-01"},"gaetz":{"c":"rep","e":"2024-11","s":"2017-01"},"gallego":{"c":"sen","s":"2025-01"},"garbarino":{"c":"rep","s":"2021-01"},"gary_palmer":{"c":"rep","s":"2015-01"},"george_latimer":{"c":"rep","s":"2025-01"},"george_whitesides":{"c":"rep","s":"2025-01"},"gilbert_cisneros":{"c":"rep","s":"2025-01"},"gillibrand":{"c":"sen","s":"2009-01"},"glenn_grothman":{"c":"rep","s":"2015-01"},"glenn_ivey":{"c":"rep","s":"2023-01"},"glenn_thompson":{"c":"rep","s":"2009-01"},"grace_meng":{"c":"rep","s":"2013-01"},"graham":{"c":"sen","e":"2026-07","s":"2003-01"},"grassley":{"c":"sen","s":"1981-01"},"greg_landsman":{"c":"rep","s":"2023-01"},"greg_stanton":{"c":"rep","s":"2019-01"},"gregory_murphy":{"c":"rep","s":"2019-09"},"gus_bilirakis":{"c":"rep","s":"2007-01"},"guthrie":{"c":"rep","s":"2009-01"},"guy_reschenthaler":{"c":"rep","s":"2019-01"},"gwen_moore":{"c":"rep","s":"2005-01"},"h_griffith":{"c":"rep","s":"2011-01"},"hagerty":{"c":"sen","s":"2021-01"},"hal_rogers":{"c":"rep","s":"1981-01"},"haley_stevens":{"c":"rep","s":"2019-01"},"hank_johnson":{"c":"rep","s":"2007-01"},"harriet_hageman":{"c":"rep","s":"2023-01"},"hawley":{"c":"sen","s":"2019-01"},"heinrich":{"c":"sen","s":"2013-01"},"henry_cuellar":{"c":"rep","s":"2005-01"},"herbert_conaway":{"c":"rep","s":"2025-01"},"hickenlooper":{"c":"sen","s":"2021-01"},"hillary_clinton":{"c":"sen","e":"2009-01","s":"2001-01"},"hillary_scholten":{"c":"rep","s":"2023-01"},"hirono":{"c":"sen","s":"2013-01"},"hoeven":{"c":"sen","s":"2011-01"},"hudson":{"c":"rep","s":"2013-01"},"hyde_smith":{"c":"sen","s":"2018-04"},"j_correa":{"c":"rep","s":"2017-01"},"jack_bergman":{"c":"rep","s":"2017-01"},"jahana_hayes":{"c":"rep","s":"2019-01"},"jake_auchincloss":{"c":"rep","s":"2021-01"},"jake_ellzey":{"c":"rep","s":"2021-07"},"james_baird":{"c":"rep","s":"2019-01"},"james_gallagher":{"c":"rep","s":"2026-06"},"james_walkinshaw":{"c":"rep","s":"2025-09"},"jan_schakowsky":{"c":"rep","s":"1999-01"},"janelle_bynum":{"c":"rep","s":"2025-01"},"jared_golden":{"c":"rep","s":"2019-01"},"jared_huffman":{"c":"rep","s":"2013-01"},"jared_moskowitz":{"c":"rep","s":"2023-01"},"jason_crow":{"c":"rep","s":"2019-01"},"jason_smith":{"c":"rep","s":"2013-06"},"jay_obernolte":{"c":"rep","s":"2021-01"},"jayapal":{"c":"rep","s":"2017-01"},"jeff_crank":{"c":"rep","s":"2025-01"},"jeff_hurd":{"c":"rep","s":"2025-01"},"jefferson_shreve":{"c":"rep","s":"2025-01"},"jefferson_van_drew":{"c":"rep","s":"2019-01"},"jeffries":{"c":"rep","s":"2013-01"},"jennifer_kiggans":{"c":"rep","s":"2023-01"},"jennifer_mcclellan":{"c":"rep","s":"2023-03"},"jerry_moran":{"c":"sen","s":"2011-01"},"jill_tokuda":{"c":"rep","s":"2023-01"},"jim_costa":{"c":"rep","s":"2005-01"},"jim_himes":{"c":"rep","s":"2009-01"},"jim_jordan":{"c":"rep","s":"2007-01"},"jim_justice":{"c":"sen","s":"2025-01"},"jim_mcgovern":{"c":"rep","s":"1997-01"},"jimmy_gomez":{"c":"rep","e":"2026-12","s":"2017-07"},"jimmy_panetta":{"c":"rep","s":"2017-01"},"jimmy_patronis":{"c":"rep","s":"2025-04"},"joaquin_castro":{"c":"rep","s":"2013-01"},"joe_courtney":{"c":"rep","s":"2007-01"},"joe_wilson":{"c":"rep","s":"2001-12"},"john_carter":{"c":"rep","s":"2003-01"},"john_cornyn":{"c":"sen","s":"2002-11"},"john_garamendi":{"c":"rep","s":"2009-11"},"john_james":{"c":"rep","s":"2023-01"},"john_joyce":{"c":"rep","s":"2019-01"},"john_larson":{"c":"rep","s":"1999-01"},"john_mannion":{"c":"rep","s":"2025-01"},"john_mcguire":{"c":"rep","s":"2025-01"},"john_moolenaar":{"c":"rep","s":"2015-01"},"john_rose":{"c":"rep","s":"2019-01"},"john_rutherford":{"c":"rep","s":"2017-01"},"johnny_olszewski":{"c":"rep","s":"2025-01"},"jon_husted":{"c":"sen","e":"2026-12","s":"2025-01"},"jon_ossoff":{"c":"sen","s":"2021-01"},"jonathan_jackson":{"c":"rep","s":"2023-01"},"joseph_morelle":{"c":"rep","s":"2018-11"},"josh_brecheen":{"c":"rep","s":"2023-01"},"josh_gottheimer":{"c":"rep","s":"2017-01"},"josh_harder":{"c":"rep","s":"2019-01"},"josh_riley":{"c":"rep","s":"2025-01"},"joyce_beatty":{"c":"rep","s":"2013-01"},"juan_ciscomani":{"c":"rep","s":"2023-01"},"juan_vargas":{"c":"rep","s":"2013-01"},"judy_chu":{"c":"rep","s":"2009-07"},"julia_brownley":{"c":"rep","s":"2013-01"},"julia_letlow":{"c":"rep","s":"2021-04"},"julie_fedorchak":{"c":"rep","s":"2025-01"},"julie_johnson":{"c":"rep","s":"2025-01"},"kaine":{"c":"sen","s":"2013-01"},"kamala_harris":{"c":"sen","e":"2021-01","s":"2017-01"},"kat_cammack":{"c":"rep","s":"2021-01"},"kathy_castor":{"c":"rep","s":"2007-01"},"kclark":{"c":"rep","s":"2013-12"},"keith_self":{"c":"rep","s":"2023-01"},"kelly_morrison":{"c":"rep","s":"2025-01"},"ken_calvert":{"c":"rep","s":"1993-01"},"kennedy":{"c":"rep","s":"2025-01"},"kennedy_john":{"c":"sen","s":"2017-01"},"kevin_cramer":{"c":"sen","s":"2019-01"},"kevin_hern":{"c":"sen","s":"2026-11"},"kevin_kiley":{"c":"rep","s":"2023-01"},"kevin_mullin":{"c":"rep","s":"2023-01"},"khanna":{"c":"rep","s":"2017-01"},"kim_schrier":{"c":"rep","s":"2019-01"},"klobuchar":{"c":"sen","s":"2007-01"},"kristen_mcdonald_rivet":{"c":"rep","s":"2025-01"},"kweisi_mfume":{"c":"rep","s":"2020-05"},"lamonica_mciver":{"c":"rep","s":"2024-09"},"lance_gooden":{"c":"rep","s":"2019-01"},"lankford":{"c":"sen","s":"2015-01"},"lateefah_simon":{"c":"rep","s":"2025-01"},"laura_friedman":{"c":"rep","s":"2025-01"},"laura_gillen":{"c":"rep","s":"2025-01"},"laurel_lee":{"c":"rep","s":"2023-01"},"lauren_underwood":{"c":"rep","s":"2019-01"},"lee":{"c":"sen","s":"2011-01"},"linda_sanchez":{"c":"rep","s":"2003-01"},"lizzie_fletcher":{"c":"rep","s":"2019-01"},"lloyd_doggett":{"c":"rep","s":"1995-01"},"lloyd_smucker":{"c":"rep","s":"2017-01"},"lois_frankel":{"c":"rep","s":"2013-01"},"lori_trahan":{"c":"rep","s":"2019-01"},"lucy_mcbath":{"c":"rep","s":"2019-01"},"lujan":{"c":"sen","s":"2021-01"},"lummis":{"c":"sen","s":"2021-01"},"luna":{"c":"rep","s":"2023-01"},"luz_rivas":{"c":"rep","s":"2025-01"},"madeleine_dean":{"c":"rep","s":"2019-01"},"maggie_goodlander":{"c":"rep","s":"2025-01"},"maggie_hassan":{"c":"sen","s":"2017-01"},"maloy":{"c":"rep","s":"2023-11"},"marc_veasey":{"c":"rep","s":"2013-01"},"marcy_kaptur":{"c":"rep","s":"1983-01"},"maria_salazar":{"c":"rep","s":"2021-01"},"mariannette_miller_meeks":{"c":"rep","s":"2021-01"},"marie_gluesenkamp_perez":{"c":"rep","s":"2023-01"},"marilyn_strickland":{"c":"rep","s":"2021-01"},"mario_diaz_balart":{"c":"rep","s":"2003-01"},"mark_alford":{"c":"rep","s":"2023-01"},"mark_amodei":{"c":"rep","s":"2011-09"},"mark_desaulnier":{"c":"rep","s":"2015-01"},"mark_harris":{"c":"rep","s":"2025-01"},"mark_kelly":{"c":"sen","s":"2020-12"},"mark_messmer":{"c":"rep","s":"2025-01"},"mark_pocan":{"c":"rep","s":"2013-01"},"mark_tedford":{"c":"rep","s":"2026-11"},"markey":{"c":"sen","s":"2013-07"},"marlin_stutzman":{"c":"rep","s":"2025-01"},"mary_miller":{"c":"rep","s":"2021-01"},"mary_scanlon":{"c":"rep","s":"2018-11"},"massie":{"c":"rep","s":"2012-11"},"matt_van_epps":{"c":"rep","s":"2025-12"},"max_miller":{"c":"rep","s":"2023-01"},"maxine_dexter":{"c":"rep","s":"2025-01"},"maxine_waters":{"c":"rep","s":"1991-01"},"maxwell_frost":{"c":"rep","s":"2023-01"},"mcclain":{"c":"rep","s":"2021-01"},"mcconnell":{"c":"sen","s":"1985-01"},"mccormick":{"c":"sen","s":"2025-01"},"meeks":{"c":"rep","s":"1998-02"},"melanie_stansbury":{"c":"rep","s":"2021-06"},"merkley":{"c":"sen","s":"2009-01"},"michael_baumgartner":{"c":"rep","s":"2025-01"},"michael_cloud":{"c":"rep","s":"2018-07"},"michael_guest":{"c":"rep","s":"2019-01"},"michael_mccaul":{"c":"rep","s":"2005-01"},"michael_rulli":{"c":"rep","s":"2024-06"},"michael_turner":{"c":"rep","s":"2003-01"},"michelle_fischbach":{"c":"rep","s":"2021-01"},"mike_bost":{"c":"rep","s":"2015-01"},"mike_carey":{"c":"rep","s":"2021-11"},"mike_collins":{"c":"rep","s":"2023-01"},"mike_ezell":{"c":"rep","s":"2023-01"},"mike_flood":{"c":"rep","s":"2022-07"},"mike_haridopolos":{"c":"rep","s":"2025-01"},"mike_johnson":{"c":"rep","s":"2017-01"},"mike_kelly":{"c":"rep","s":"2011-01"},"mike_lawler":{"c":"rep","s":"2023-01"},"mike_levin":{"c":"rep","s":"2019-01"},"mike_pence":{"c":"rep","e":"2013-01","s":"2001-01"},"mike_quigley":{"c":"rep","s":"2009-04"},"mike_rogers_al":{"c":"rep","s":"2003-01"},"mike_rounds":{"c":"sen","s":"2015-01"},"mike_simpson":{"c":"rep","s":"1999-01"},"mike_thompson":{"c":"rep","s":"1999-01"},"mike_waltz":{"c":"rep","e":"2025-01","s":"2019-01"},"mitt_romney":{"c":"sen","e":"2025-01","s":"2019-01"},"monica_de_la_cruz":{"c":"rep","s":"2023-01"},"moreno":{"c":"sen","s":"2025-01"},"morgan_luttrell":{"c":"rep","s":"2023-01"},"morgan_mcgarvey":{"c":"rep","s":"2023-01"},"mtg":{"c":"rep","e":"2026-01","s":"2021-01"},"mullin":{"c":"sen","e":"2026-03","s":"2023-01"},"murkowski":{"c":"sen","s":"2003-01"},"murray":{"c":"sen","s":"1993-01"},"nadler":{"c":"rep","s":"1992-11"},"nancy_mace":{"c":"rep","s":"2021-01"},"nancy_pelosi":{"c":"rep","s":"1987-01"},"nanette_barragan":{"c":"rep","s":"2017-01"},"nathaniel_moran":{"c":"rep","s":"2023-01"},"neal":{"c":"rep","s":"1989-01"},"neal_dunn":{"c":"rep","s":"2017-01"},"neguse":{"c":"rep","s":"2019-01"},"nellie_pou":{"c":"rep","s":"2025-01"},"nicholas_begich":{"c":"rep","s":"2025-01"},"nicholas_langworthy":{"c":"rep","s":"2023-01"},"nicolas_lalota":{"c":"rep","s":"2023-01"},"nicole_malliotakis":{"c":"rep","s":"2021-01"},"nicole_nikki_budzinski":{"c":"rep","s":"2023-01"},"nikema_williams":{"c":"rep","s":"2021-01"},"norma_torres":{"c":"rep","s":"2015-01"},"nydia_velazquez":{"c":"rep","s":"1993-01"},"omar":{"c":"rep","s":"2019-01"},"owens":{"c":"rep","s":"2021-01"},"padilla":{"c":"sen","s":"2021-01"},"pallone":{"c":"rep","s":"1987-01"},"pat_fallon":{"c":"rep","s":"2021-01"},"pat_harrigan":{"c":"rep","s":"2025-01"},"patrick_ryan":{"c":"rep","s":"2022-09"},"paul_gosar":{"c":"rep","s":"2011-01"},"paul_tonko":{"c":"rep","s":"2009-01"},"pete_sessions":{"c":"rep","s":"2021-01"},"pete_stauber":{"c":"rep","s":"2019-01"},"peters":{"c":"sen","s":"2015-01"},"pfluger":{"c":"rep","s":"2021-01"},"raja_krishnamoorthi":{"c":"rep","s":"2017-01"},"ralph_norman":{"c":"rep","s":"2017-06"},"rand_paul":{"c":"sen","s":"2011-01"},"randy_feenstra":{"c":"rep","s":"2021-01"},"randy_weber":{"c":"rep","s":"2013-01"},"raskin":{"c":"rep","s":"2017-01"},"raul_ruiz":{"c":"rep","s":"2013-01"},"reed":{"c":"sen","s":"1997-01"},"rfine":{"c":"rep","s":"2025-04"},"rich_mccormick":{"c":"rep","s":"2023-01"},"rick_allen":{"c":"rep","s":"2015-01"},"rick_crawford":{"c":"rep","s":"2011-01"},"rick_larsen":{"c":"rep","s":"2001-01"},"rick_scott":{"c":"sen","s":"2019-01"},"ricketts":{"c":"sen","s":"2023-01"},"riley_moore":{"c":"rep","s":"2025-01"},"risch":{"c":"sen","s":"2009-01"},"rob_bresnahan":{"c":"rep","s":"2025-01"},"robert_aderholt":{"c":"rep","s":"1997-01"},"robert_garcia":{"c":"rep","s":"2023-01"},"robert_latta":{"c":"rep","s":"2007-12"},"robert_menendez":{"c":"rep","s":"2023-01"},"robert_onder":{"c":"rep","s":"2025-01"},"robert_wittman":{"c":"rep","s":"2007-12"},"robin_kelly":{"c":"rep","s":"2013-04"},"roger_marshall":{"c":"sen","s":"2021-01"},"roger_williams":{"c":"rep","s":"2013-01"},"ron_estes":{"c":"rep","s":"2017-04"},"ron_johnson":{"c":"sen","s":"2011-01"},"ronny_jackson":{"c":"rep","s":"2021-01"},"rosen":{"c":"sen","s":"2019-01"},"rubio":{"c":"sen","e":"2025-01","s":"2011-01"},"rudy_yakym":{"c":"rep","s":"2022-11"},"russ_fulcher":{"c":"rep","s":"2019-01"},"russell_fry":{"c":"rep","s":"2023-01"},"ryan_mackenzie":{"c":"rep","s":"2025-01"},"ryan_zinke":{"c":"rep","s":"2023-01"},"salud_carbajal":{"c":"rep","s":"2017-01"},"sam_graves":{"c":"rep","s":"2001-01"},"sam_liccardo":{"c":"rep","s":"2025-01"},"sanders":{"c":"sen","s":"2007-01"},"sanford_bishop":{"c":"rep","s":"1993-01"},"sara_jacobs":{"c":"rep","s":"2021-01"},"sarah_elfreth":{"c":"rep","s":"2025-01"},"sarah_mcbride":{"c":"rep","s":"2025-01"},"scalise":{"c":"rep","s":"2008-05"},"schatz":{"c":"sen","s":"2012-12"},"schiff":{"c":"sen","s":"2024-12"},"schmitt":{"c":"sen","s":"2023-01"},"schumer":{"c":"sen","s":"1999-01"},"scott_desjarlais":{"c":"rep","s":"2011-01"},"scott_fitzgerald":{"c":"rep","s":"2021-01"},"scott_perry":{"c":"rep","s":"2013-01"},"scott_peters":{"c":"rep","s":"2013-01"},"sean_casten":{"c":"rep","s":"2019-01"},"seth_magaziner":{"c":"rep","s":"2023-01"},"seth_moulton":{"c":"rep","s":"2015-01"},"shaheen":{"c":"sen","s":"2009-01"},"sharice_davids":{"c":"rep","s":"2019-01"},"sheehy":{"c":"sen","s":"2025-01"},"sheri_biggs":{"c":"rep","s":"2025-01"},"sherrod_brown":{"c":"sen","s":"2026-12"},"shomari_figures":{"c":"rep","s":"2025-01"},"shontel_brown":{"c":"rep","s":"2021-11"},"shri_thanedar":{"c":"rep","s":"2023-01"},"slotkin":{"c":"sen","s":"2025-01"},"stefanik":{"c":"rep","s":"2015-01"},"steny_hoyer":{"c":"rep","s":"1981-01"},"stephanie_bice":{"c":"rep","s":"2021-01"},"stephen_lynch":{"c":"rep","s":"2001-10"},"steve_cohen":{"c":"rep","s":"2007-01"},"steve_womack":{"c":"rep","s":"2011-01"},"steven_horsford":{"c":"rep","s":"2019-01"},"suhas_subramanyam":{"c":"rep","s":"2025-01"},"summer_lee":{"c":"rep","s":"2023-01"},"susie_lee":{"c":"rep","s":"2019-01"},"suzanne_bonamici":{"c":"rep","s":"2012-02"},"sydney_kamlager_dove":{"c":"rep","s":"2023-01"},"sylvia_garcia":{"c":"rep","s":"2019-01"},"takano":{"c":"rep","s":"2013-01"},"tammy_baldwin":{"c":"sen","s":"2013-01"},"ted_budd":{"c":"sen","s":"2023-01"},"ted_lieu":{"c":"rep","s":"2015-01"},"teresa_leger_fernandez":{"c":"rep","s":"2021-01"},"terri_sewell":{"c":"rep","s":"2011-01"},"tgabbard":{"c":"rep","e":"2021-01","s":"2013-01"},"thomas_kean":{"c":"rep","s":"2023-01"},"thomas_tiffany":{"c":"rep","s":"2020-05"},"thune":{"c":"sen","s":"2005-01"},"tillis":{"c":"sen","s":"2015-01"},"tim_burchett":{"c":"rep","s":"2019-01"},"tim_moore":{"c":"rep","s":"2025-01"},"tim_scott":{"c":"sen","s":"2013-01"},"timothy_kennedy":{"c":"rep","s":"2024-05"},"tina_smith":{"c":"sen","s":"2018-01"},"tlaib":{"c":"rep","s":"2019-01"},"todd_young":{"c":"sen","s":"2017-01"},"tom_barrett":{"c":"rep","s":"2025-01"},"tom_cole":{"c":"rep","s":"2003-01"},"tom_mcclintock":{"c":"rep","s":"2009-01"},"tom_suozzi":{"c":"rep","s":"2024-02"},"tommy_tuberville":{"c":"sen","s":"2021-01"},"tony_wied":{"c":"rep","s":"2024-11"},"torres":{"c":"rep","s":"2021-01"},"tracey_mann":{"c":"rep","s":"2021-01"},"trent_kelly":{"c":"rep","s":"2015-06"},"troy_balderson":{"c":"rep","s":"2018-09"},"troy_carter":{"c":"rep","s":"2021-05"},"troy_downing":{"c":"rep","s":"2025-01"},"troy_nehls":{"c":"rep","s":"2021-01"},"valerie_foushee":{"c":"rep","s":"2023-01"},"valerie_hoyle":{"c":"rep","s":"2023-01"},"van_hollen":{"c":"sen","s":"2017-01"},"vance":{"c":"sen","e":"2025-01","s":"2023-01"},"vern_buchanan":{"c":"rep","s":"2007-01"},"veronica_escobar":{"c":"rep","s":"2019-01"},"vicente_gonzalez":{"c":"rep","s":"2017-01"},"victoria_spartz":{"c":"rep","s":"2021-01"},"vince_fong":{"c":"rep","s":"2024-06"},"w_steube":{"c":"rep","s":"2019-01"},"walberg":{"c":"rep","s":"2011-01"},"warner":{"c":"sen","s":"2009-01"},"warnock":{"c":"sen","s":"2021-01"},"warren":{"c":"sen","s":"2013-01"},"warren_davidson":{"c":"rep","s":"2016-06"},"welch":{"c":"sen","s":"2023-01"},"wesley_bell":{"c":"rep","s":"2025-01"},"wesley_hunt":{"c":"rep","s":"2023-01"},"whitehouse":{"c":"sen","s":"2007-01"},"wicker":{"c":"sen","s":"2007-12"},"william_keating":{"c":"rep","s":"2011-01"},"william_timmons":{"c":"rep","s":"2019-01"},"wyden":{"c":"sen","s":"1996-02"},"yassamin_ansari":{"c":"rep","s":"2025-01"},"young_kim":{"c":"rep","s":"2021-01"},"yvette_clarke":{"c":"rep","s":"2007-01"},"zach_nunn":{"c":"rep","s":"2023-01"},"zeldin":{"c":"rep","e":"2023-01","s":"2015-01"},"zoe_lofgren":{"c":"rep","s":"1995-01"}};
  var _PDX_TENURE_MO = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  function _pdxParseTerm(v) {
    if (v === null || v === undefined || v === '') return null;
    var m = String(v).trim().match(/^(\d{4})(?:-(\d{1,2}))?/);
    if (!m) return null;
    var year = parseInt(m[1], 10);
    if (!year || year < 1776 || year > 2100) return null;
    var month = m[2] ? parseInt(m[2], 10) : null;
    if (month !== null && (month < 1 || month > 12)) month = null;
    return { year: year, month: month };
  }
  function _pdxFmtTerm(t) {
    if (!t) return '';
    return t.month ? (_PDX_TENURE_MO[t.month - 1] + ' ' + t.year) : String(t.year);
  }
  function _pdxIsCongressionalOffice(d) {
    if (!d) return false;
    var off = String(d.office || '').trim().toLowerCase();
    if (!off) return false;
    if (/\b(secretary|vice\s+president|president|governor|attorney\s+general|administrator|director|ambassador|advis[eo]r|cabinet|mayor|justice|judge|treasurer|auditor|sheriff|state\s+sen|state\s+rep|state\s+house|assembly|nominee|candidate)\b/.test(off)) return false;
    return /\b(u\.?s\.?\s*(senat|rep|house|congress|delegate|resident\s+commissioner)|united\s+states\s+(senat|rep)|member\s+of\s+congress|congressman|congresswoman|senator|representative)\b/.test(off);
  }
  function _pdxBuildTenure(startVal, endVal) {
    var start = _pdxParseTerm(startVal);
    if (!start) return null;
    var end = _pdxParseTerm(endVal);
    var current = !end;
    var nowY = 2026, nowM = 6;
    try { var nd = new Date(); nowY = nd.getFullYear(); nowM = nd.getMonth() + 1; } catch (e) {}
    var endY = end ? end.year : nowY;
    var endM = end ? (end.month || 12) : nowM;
    var years = endY - start.year;
    if (endM < (start.month || 1)) years -= 1;
    if (years < 0) years = 0;
    var yrTxt = years >= 1 ? ' (' + years + ' year' + (years === 1 ? '' : 's') + ')' : '';
    var startTxt = _pdxFmtTerm(start);
    var text = current
      ? ('In office since ' + startTxt + yrTxt)
      : ('Served ' + startTxt + ' – ' + _pdxFmtTerm(end) + yrTxt);
    return { current: current, years: years, text: text, start: start, end: end };
  }
  var _prevPdxTenure = (typeof window._pdxTenure === 'function') ? window._pdxTenure : null;
  window._pdxTenure = function (d) {
    if (!d) return null;
    if (_prevPdxTenure) {
      var fromRoster = _prevPdxTenure(d);
      if (fromRoster && fromRoster.start) return fromRoster;
    } else if (d.termStart) {
      var direct = _pdxBuildTenure(d.termStart, d.termEnd);
      if (direct) return direct;
    }
    if (!_pdxIsCongressionalOffice(d)) return null;
    var key = String(d.id || d.pid || window._pdxCurrentProfileId || '').trim();
    if (!key) return null;
    var rec = _PDX_FED_TERMS[key];
    if (!rec || !rec.s) return null;
    return _pdxBuildTenure(rec.s, rec.e || null);
  };

  // ── Non-consecutive service (e.g. Trump, 45th & 47th President) ──────────
  // A roster row may carry priorTerms: [{ start, end }, ...] for earlier,
  // separate stretches in the SAME office. Years served then add every prior
  // stretch to the current one, so Trump reads 2017–2021 plus 2025–present
  // (5 years by Dec 2026) instead of "In office since 2025 · 1 year".
  // priorTerms is read off the row, then off the bundled cmp-data.js row for
  // the same id (a live Firestore row may not carry it).
  function _pdxPriorTermsFor(d) {
    if (!d) return [];
    var list = Array.isArray(d.priorTerms) ? d.priorTerms : null;
    if (!list) {
      var key = String(d.id || d.pid || '').trim();
      try {
        var row = key && window.CMP_DATA && window.CMP_DATA[key];
        if (row && Array.isArray(row.priorTerms)) list = row.priorTerms;
      } catch (e) {}
    }
    if (!list && /45th\s*&\s*47th\s+President/i.test(String(d.office || ''))) {
      list = [{ start: '2017-01', end: '2021-01' }];
    }
    return list || [];
  }
  function _pdxApplyPriorTerms(d, t, parseFn) {
    if (!t || !t.start) return t;
    var prior = _pdxPriorTermsFor(d);
    if (!prior.length) return t;
    var spans = [], extra = 0;
    for (var i = 0; i < prior.length; i++) {
      var ps = parseFn(prior[i] && (prior[i].start || prior[i].termStart));
      var pe = parseFn(prior[i] && (prior[i].end || prior[i].termEnd));
      if (!ps || !pe) continue;
      var y = pe.year - ps.year;
      if ((pe.month || 12) < (ps.month || 1)) y -= 1;
      if (y < 0) y = 0;
      extra += y;
      spans.push(ps.year + '\u2013' + pe.year);
    }
    if (!spans.length) return t;
    var total = (t.years || 0) + extra;
    var yrTxt = total >= 1 ? ' \u00b7 ' + total + ' year' + (total === 1 ? '' : 's') : '';
    var line = t.current
      ? ('Served ' + spans.join(', ') + ' \u00b7 in office since ' + t.start.year + yrTxt)
      : ('Served ' + spans.join(', ') + ', ' + t.start.year + '\u2013' + (t.end && t.end.year ? t.end.year : '') + yrTxt);
    t.priorSpans = spans;
    t.years = total;
    t.serviceLine = line;
    t.text = line;
    return t;
  }
  var _pdxTenureBeforePrior = window._pdxTenure;
  if (typeof _pdxTenureBeforePrior === 'function' && !_pdxTenureBeforePrior._pdxPriorWrapped) {
    var _pdxTenureWithPrior = function (d) {
      var t = _pdxTenureBeforePrior(d);
      try {
        if (t && !t.serviceLine) {
          if (d && !(d.id || d.pid) && window._pdxCurrentProfileId) d = Object.assign({ id: window._pdxCurrentProfileId }, d);
          t = _pdxApplyPriorTerms(d, t, _pdxParseTerm);
        }
      } catch (e) {}
      return t;
    };
    _pdxTenureWithPrior._pdxPriorWrapped = true;
    window._pdxTenure = _pdxTenureWithPrior;
  }
  window._pdxReportTerm = function (p) {
    var t = (typeof window._pdxTenure === 'function') ? window._pdxTenure(p) : null;
    if (!t || !t.start) {
      // No term on file. A candidate with no service says so plainly; a sitting
      // official whose dates are simply not recorded gets no term segment rather
      // than a claim that they have never served.
      var st = (typeof window._pdxOfficeStatus === 'function') ? window._pdxOfficeStatus(p) : 'office';
      return st === 'office' ? null : { text: 'No formal term yet', title: '' };
    }
    var span = t.start.year + '–' + (t.end ? t.end.year : 'present');
    var len = _rlTermLen(p && p.office);
    var txt = span;
    if (len) {
      var nowY = new Date().getFullYear();
      var yrs = (t.end ? t.end.year : nowY) - t.start.year;
      var n = Math.max(1, Math.ceil(yrs / len));
      txt = n + ' term' + (n === 1 ? '' : 's') + ' · ' + span;
    }
    return { text: txt, title: t.text || '' };
  };
  // The newest dated receipt among the ones the evidence count counts. Most
  // receipts carry a year only ("2024"), some a range ("2019–2023") and a few a
  // full date, so the date is printed at the precision it was recorded at —
  // "Updated 2024", "Updated Mar 2025", "Updated Nov 15" — never padded out to a
  // day nobody wrote down. An open range ("2019–present") is not a dated item.
  window._pdxReportUpdated = function (id, p) {
    var best = null;
    var nowY = new Date().getFullYear();
    function take(v) {
      if (v == null || v === '') return;
      var s = String(v).trim();
      if (/present|ongoing/i.test(s)) return;
      var r = s.match(/^\d{4}\s*[–-]\s*(\d{4})$/);
      if (r) s = r[1];
      var y, mo = 0, d = 0, prec;
      var m = s.match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/);
      if (m) { y = +m[1]; mo = m[2] ? +m[2] : 0; d = m[3] ? +m[3] : 0; }
      else {
        var t = Date.parse(s);
        if (!isFinite(t)) return;
        var dt = new Date(t); y = dt.getFullYear(); mo = dt.getMonth() + 1; d = dt.getDate();
      }
      if (!y || y < 1900 || y > nowY || mo > 12 || d > 31) return;
      prec = d ? 3 : (mo ? 2 : 1);
      var key = y * 10000 + mo * 100 + d;
      if (!best || key > best.key || (key === best.key && prec > best.prec)) best = { key: key, y: y, mo: mo, d: d, prec: prec };
    }
    try {
      ((p && p.promises) || []).forEach(function (pr) {
        (pr && Array.isArray(pr.sources) ? pr.sources : []).forEach(function (s) { if (s) take(s.date); });
      });
      var ev = (typeof window._issueEvidenceMap === 'function') ? (window._issueEvidenceMap(id, p) || {}) : {};
      Object.keys(ev).forEach(function (k) {
        ((ev[k] && ev[k].spotlight) || []).forEach(function (it) { if (it) take(it.date); });
      });
    } catch (e) {}
    if (!best) return '';
    if (best.prec === 1) return String(best.y);
    if (best.prec === 2) return _RL_MON[best.mo - 1] + ' ' + best.y;
    return _RL_MON[best.mo - 1] + ' ' + best.d + (best.y !== nowY ? ', ' + best.y : '');
  };
  // Bills sponsored/co-sponsored: null until the table answers, then a count.
  var _rlBills = {};
  function _rlBillCount(id) {
    if (Object.prototype.hasOwnProperty.call(_rlBills, id)) return _rlBills[id];
    var B = window.PDXPersonBills;
    if (!B || typeof B.load !== 'function') return 0;
    _rlBills[id] = null;
    try {
      B.load().then(function (data) {
        _rlBills[id] = data ? (B.rowsFor(data, id) || []).length : 0;
        window._pdxReportLineLive(id);
      }, function () { _rlBills[id] = 0; window._pdxReportLineLive(id); });
    } catch (e) { _rlBills[id] = 0; }
    return _rlBills[id];
  }
  var _rlDeadline = {};
  window._pdxReportFields = function (id, p) {
    p = p || (window.PROFILES && window.PROFILES[id]) ||
        ((typeof CMP_DATA !== 'undefined' && CMP_DATA[id]) ? CMP_DATA[id] : null) || {};
    var f = {};
    var TR = window.PDXStanceTree;
    try { f.stances = (TR && typeof TR.count === 'function') ? (TR.count(id) || 0) : 0; } catch (e) { f.stances = 0; }
    // Actions. Pending only while a source can still answer; past the deadline,
    // what has answered is what is printed.
    var pending = false, acts = 0;
    var isExec = false;
    try { isExec = !!(window.PDXExecRecord && window.PDXExecRecord.eligible && window.PDXExecRecord.eligible(id)); } catch (e) {}
    if (isExec) {
      try {
        var XSC = window.PDXConsistency && window.PDXConsistency.execRecordSummary;
        var xsc = (XSC && typeof XSC.pick === 'function') ? XSC.pick(id) : null;
        acts += (xsc && xsc.on) ? (xsc.acts || 0) : 0;
      } catch (e) {}
    } else {
      var recs = null;
      try { recs = window.PDXVotingRecord && window.PDXVotingRecord.memberRecords ? window.PDXVotingRecord.memberRecords(id) : null; } catch (e) {}
      if (recs) {
        var mc = null;
        try { mc = (typeof window._pdxRecordMappedCounts === 'function') ? window._pdxRecordMappedCounts(id) : null; } catch (e) {}
        acts += (mc && typeof mc.total === 'number') ? mc.total : recs.length;
      } else if (window.PDXVotingRecord) pending = true;
    }
    var bills = _rlBillCount(id);
    if (bills === null) pending = true; else acts += bills;
    if (pending && _rlDeadline[id] && Date.now() > _rlDeadline[id]) pending = false;
    f.actions = acts;
    f.actionsPending = pending;
    f.term = window._pdxReportTerm(p);
    f.evidence = window._pdxNavEvidenceCount(id, p);
    f.updated = window._pdxReportUpdated(id, p);
    return f;
  };
  function _rlEsc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  window._pdxReportLineInner = function (id, p) {
    var f = window._pdxReportFields(id, p);
    var seg = [];
    seg.push('<span class="pr-seg" data-pr="stances">' + f.stances + ' stance' + (f.stances === 1 ? '' : 's') + '</span>');
    seg.push('<span class="pr-seg" data-pr="actions"' + (f.actionsPending ? ' data-pr-pending="1"' : '') + '>' +
      (f.actionsPending ? 'Checking actions…' : (f.actions + ' action' + (f.actions === 1 ? '' : 's'))) + '</span>');
    if (f.term) seg.push('<span class="pr-seg" data-pr="term"' + (f.term.title ? ' title="' + _rlEsc(f.term.title) + '"' : '') + '>' + _rlEsc(f.term.text) + '</span>');
    seg.push('<span class="pr-seg" data-pr="evidence">' + f.evidence + ' evidence</span>');
    if (f.updated) seg.push('<span class="pr-seg" data-pr="updated">Updated ' + _rlEsc(f.updated) + '</span>');
    return seg.join('<span class="pr-dot" aria-hidden="true"> · </span>');
  };
  window._pdxReportLine = function (id, p) {
    if (!_rlDeadline[id]) _rlDeadline[id] = Date.now() + 8000;
    _rlBind();
    // Late sources (stance tables, the roll-call fetch, the bills table) repaint
    // the line in place; the timers cover sources that land without an event.
    try {
      [1500, 4000, 8200].forEach(function (ms) { setTimeout(function () { window._pdxReportLineLive(id); }, ms); });
    } catch (e) {}
    return '<div class="profile-report" data-pdx-report="' + _rlEsc(id) + '">' +
      window._pdxReportLineInner(id, p) + '</div>';
  };
  window._pdxReportLineLive = function (pid) {
    if (typeof document === 'undefined' || !document.querySelector) return;
    var host = document.querySelector('.profile-report[data-pdx-report]');
    if (!host) return;
    var id = host.getAttribute('data-pdx-report') || '';
    if (!id) return;
    if (pid && String(pid) !== id) {
      var canon = '';
      try { canon = (typeof window.PDXProfilePid === 'function') ? String(window.PDXProfilePid(pid) || '') : ''; } catch (e) {}
      if (canon !== id) return;
    }
    var html;
    try { html = window._pdxReportLineInner(id, null); } catch (e) { return; }
    if (host.innerHTML !== html) host.innerHTML = html;
  };
  var _rlBound = false;
  function _rlBind() {
    if (_rlBound || typeof window.addEventListener !== 'function') return;
    _rlBound = true;
    ['pdx-consistency-warm', 'pdx-voting-warm', 'pdx-record-noted'].forEach(function (n) {
      window.addEventListener(n, function () {
        // Any arrival may concern the open file under an alias id, so the line
        // simply re-reads; it is a handful of lookups.
        try { window._pdxReportLineLive(''); } catch (e) {}
      });
    });
  }

  // THE REPAINT. Same event the hero ring, the header tally and the topic tree
  // rebuild on. It writes text and colour into pills that already exist and never
  // adds, removes or reorders one: a rail that grew a pill mid-read would move the
  // thing under the reader's thumb, and self-gating already happens at build time
  // off figures that cannot arrive late.
  window._pdxNavLive = function (pid) {
    var nav = document.getElementById('pdx-profile-nav');
    if (!nav) return;
    var id = nav.getAttribute('data-pdxnav-pid') || '';
    if (!id) return;
    if (pid && !_pdxNavSamePid(pid, id)) return;
    var chips;
    try { chips = window._pdxNavChips(id, null) || {}; } catch (e) { return; }
    var live = nav.querySelectorAll('[data-pdxnav-live]');
    for (var i = 0; i < live.length; i++) {
      var btn = live[i];
      var c = chips[btn.getAttribute('data-pdxnav-live')];
      if (!c) continue;
      var val = btn.querySelector('.pdx-pnav-val');
      // The reserved Word vs Action slot (see _navWvaSlot in openModal) ships
      // with no figure. The first time _pdxNavChips has one, the figure is
      // written in and the slot is shown — in its own line, so nothing beside it
      // moves.
      if (!val && btn.getAttribute('data-pdxnav-slot')) {
        var txt = btn.querySelector('.pdx-pnav-txt');
        if (!txt || !document.createElement) continue;
        val = document.createElement('span');
        val.className = 'pdx-pnav-val';
        txt.appendChild(val);
      }
      if (!val) continue;
      if (btn.hasAttribute && btn.hasAttribute('hidden')) btn.removeAttribute('hidden');
      if (val.textContent !== c.value) val.textContent = c.value;
      try { val.style.color = c.color; } catch (e2) {}
      btn.setAttribute('aria-label',
        window._pdxNavChipAria(btn.getAttribute('data-pdxnav-label') || '', c.value, c.note));
      if ((btn.getAttribute('data-pdxnav-live') === 'topics' || btn.getAttribute('data-pdxnav-live') === 'record') && c.note) btn.setAttribute('data-pdxnav-note', c.note);
      if (c.pending) btn.setAttribute('data-pdxnav-pending', '1');
      else btn.removeAttribute('data-pdxnav-pending');
    }
  };
  // Does an event's pid name the file the rail is for? The record cache is keyed
  // by the canonical id and listeners by whatever id their surface resolved
  // (/p/scott_chew is filed as chew_h68), so both sides are resolved first.
  function _pdxNavSamePid(a, b) {
    var x = String(a == null ? '' : a).trim().toLowerCase();
    var y = String(b == null ? '' : b).trim().toLowerCase();
    if (!x || !y) return false;
    if (x === y) return true;
    var canon = function (v) {
      var out = v;
      try { if (typeof window.PDXProfilePid === 'function') out = String(window.PDXProfilePid(out) || out); } catch (e) {}
      try { if (typeof window.PDXCanonicalPid === 'function') out = String(window.PDXCanonicalPid(out) || out); } catch (e) {}
      return out.trim().toLowerCase();
    };
    return canon(x) === canon(y);
  }
  var _navLiveBound = false;
  var _navLiveQueued = false;
  function _pdxNavLiveSoon(ev) {
    var d = (ev && ev.detail) || {};
    var nav = document.getElementById && document.getElementById('pdx-profile-nav');
    if (!nav) return;
    var id = nav.getAttribute('data-pdxnav-pid') || '';
    // An event that names somebody else is not about this rail. One that names
    // nobody may be (a data-changed sweep), and the repaint is a re-read.
    if ((d.pid || d.canon) && !_pdxNavSamePid(d.pid, id) && !_pdxNavSamePid(d.canon, id)) return;
    // Coalesced: a record arrival fires two or three of these back to back.
    if (_navLiveQueued) return;
    _navLiveQueued = true;
    setTimeout(function () {
      _navLiveQueued = false;
      try { window._pdxNavLive(''); } catch (e) {}
    }, 0);
  }
  function _pdxNavLiveBind() {
    if (_navLiveBound || !window.addEventListener) return;
    _navLiveBound = true;
    // Bound once, for the life of the page, and cheap: it does nothing at all
    // unless a rail is mounted and the event names the profile that rail is for.
    //
    // ALL THREE ARRIVALS, NOT ONE. 'pdx-consistency-warm' only fires for a member
    // the consistency queue fetched. On a cold /p/<pid> the roll-call record
    // arrives through person-file.js's warm (or the head prefetch it adopts),
    // which announces 'pdx-record-noted' and 'pdx-voting-warm' and never the
    // consistency event — so the ⚖️ pill sat on "Checking…" for the life of the
    // page over a record that was already in memory and scored (Massie: 6 issues
    // tested, a published figure). Listening for the record's own arrival is what
    // lets the existing read reach the letterhead; nothing about the read changes.
    ['pdx-consistency-warm', 'pdx-record-noted', 'pdx-voting-warm'].forEach(function (n) {
      window.addEventListener(n, function (ev) {
        try { _pdxNavLiveSoon(ev); } catch (e) {}
      });
    });
  }

  // Re-arm the rail after the DOM under it changed — a deferred drawer mounted, a
  // pill was injected late. Coalesced into one animation frame so a burst of
  // reveals costs one re-arm instead of one per reveal, and so the re-arm reads
  // layout AFTER the browser has finished reacting to the mutation rather than in
  // the middle of it.
  window._pdxNavRearmSoon = function () {
    if (window._pdxNavRearmPending) return;
    window._pdxNavRearmPending = true;
    var run = function () {
      window._pdxNavRearmPending = false;
      try { if (typeof window._pdxInitProfileNav === 'function') window._pdxInitProfileNav(); } catch (e) {}
    };
    try { requestAnimationFrame(run); } catch (e) { setTimeout(run, 16); }
  };

  // Highlight the pill for whichever section is currently under the rail, and make
  // the rail read in page order while doing it.
  //
  // ── Why this is an observer and not a scroll handler ──
  // It used to be a rAF-throttled scroll listener that, on every frame of every
  // scroll, called getBoundingClientRect() on the modal body, read nav.offsetHeight,
  // then called getBoundingClientRect() on EVERY tracked anchor — a dozen forced
  // layout flushes per frame across the largest subtree in the app, on the exact
  // gesture where a phone has the least headroom. It also only recomputed on
  // scroll, so opening a drawer moved every anchor beneath it and the rail went on
  // pointing at the wrong section until the reader scrolled again.
  //
  // An IntersectionObserver inverts that. The root is clipped to start at the rail
  // line, so each anchor produces a callback exactly when it crosses that line, and
  // the callback arrives carrying boundingClientRect and rootBounds already
  // measured by the compositor. Comparing those two is the same predicate the old
  // spy computed by hand — is this anchor above the line — with no layout read in
  // our code at all, on crossings rather than on frames. Because the observer
  // recomputes on any layout change, opening a drawer or a lid now updates the rail
  // by itself.
  //
  // ── Order comes from the document, not from the rail ──
  // Two things can put the pills out of page order: a build-time list that drifts,
  // and a pill appended after the fact (voting-record.js adds Votes once it knows
  // there is a record). The spine sorts the build-time list, and this function
  // sorts what it finds by real document position, then moves the pill nodes to
  // match if — and only if — they disagree. So the rail is correct by measurement,
  // not by assertion, and the active index can only ever move forwards as the
  // reader scrolls down.
  window._pdxInitProfileNav = function () {
    var body = document.getElementById('modal-body');
    var nav = document.getElementById('pdx-profile-nav');
    // The rail exists, so the live-chip listener should too. Guarded to one bind.
    try { _pdxNavLiveBind(); if (nav) window._pdxNavLive(nav.getAttribute('data-pdxnav-pid') || ''); } catch (e) {}
    // …and a few timed re-reads per mounted rail, for the states that settle
    // without an event of their own (the record lane's wait deadline turning
    // "Checking…" into an answer). Scheduled once per rail element, not per re-arm.
    try {
      if (nav && nav !== window._pdxNavTimedFor) {
        window._pdxNavTimedFor = nav;
        [2000, 6500, 10000].forEach(function (ms) {
          setTimeout(function () {
            try { if (document.getElementById('pdx-profile-nav') === nav) window._pdxNavLive(''); } catch (e) {}
          }, ms);
        });
      }
    } catch (e) {}
    // Re-arming is how this function is used — on open, after a drawer mounts,
    // after a late pill is added — so tearing the previous observer down is the
    // first thing it does. Nothing here can stack.
    _pdxNavTeardown();
    if (!body || !nav) return;
    var track = nav.querySelector('.pdx-pnav-track') || nav;
    var pills = Array.prototype.slice.call(nav.querySelectorAll('.pdx-pnav-pill'));
    if (!pills.length) return;

    // Section pills that have a live destination. A pill aimed inside a drawer
    // whose inner is still a string has no element yet: it stays clickable (the
    // jump reveals it first) but there is nothing to spy on until it mounts, and
    // the re-arm after that reveal picks it up.
    var targets = [];
    pills.forEach(function (b) {
      var t = b.getAttribute('data-target');
      if (!t) return;
      var el = document.getElementById(t);
      if (el) targets.push({ btn: b, el: el, target: t });
    });
    if (!targets.length) return;

    // Document order is the authority. compareDocumentPosition is a tree walk, not
    // a geometry read, so this costs nothing in layout.
    targets.sort(function (a, b) {
      if (a.el === b.el) return 0;
      // 4 is DOCUMENT_POSITION_FOLLOWING: b comes after a, so a sorts first.
      return (a.el.compareDocumentPosition(b.el) & 4) ? -1 : 1;
    });
    // Only the track's own pills are re-sorted: the lead row's three are pinned in
    // their own container and must not be swept back into the disclosure.
    _pdxNavSyncOrder(track, pills.filter(function (b) { return b.parentNode === track; }), targets);

    // One layout read, once, at arm time — where the old code took one per frame.
    // The rail is sticky at the top of the scroller, so its height is the offset
    // between the top of the visible area and the first line a reader can read.
    var line = window._pdxNavStickyH(nav) + 16;
    var above = [];
    var atEnd = false;
    var active = -1;

    function paint(force) {
      var idx = 0;
      for (var i = 0; i < targets.length; i++) if (above[i]) idx = i;
      // At the very bottom, force the last section active so the final pill is
      // reachable even when the page cannot scroll far enough to push its anchor
      // above the rail line.
      if (atEnd) idx = targets.length - 1;
      if (idx === active && !force) return;
      active = idx;
      for (var j = 0; j < targets.length; j++) {
        targets[j].btn.classList.toggle('is-active', j === idx);
      }
    }
    // Exposed so the jump can resync the rail once its animation is done, and so a
    // forced repaint is possible after the class list was changed from outside.
    window._pdxNavRepaint = paint;

    if (typeof window.IntersectionObserver !== 'function') {
      // No observer: light the first pill and leave it. Every pill still scrolls,
      // which is the part that matters; a stale highlight is a cosmetic loss.
      paint(true);
      return;
    }

    var obs = new IntersectionObserver(function (entries) {
      for (var i = 0; i < entries.length; i++) {
        var e = entries[i];
        var k = -1;
        for (var j = 0; j < targets.length; j++) if (targets[j].el === e.target) { k = j; break; }
        if (k === -1) continue;
        // rootBounds.top IS the rail line, because the root was clipped by exactly
        // that much. Both rects arrive with the entry, already measured.
        var ref = e.rootBounds ? e.rootBounds.top : null;
        if (ref === null) { above[k] = !e.isIntersecting; continue; }
        above[k] = e.boundingClientRect.top <= ref;
      }
      if (!window._pdxNavUserJumping) paint(false);
    }, { root: body, rootMargin: (-line) + 'px 0px 0px 0px', threshold: 0 });
    targets.forEach(function (t) { obs.observe(t.el); });
    window._pdxNavObserver = obs;

    // Bottom-of-scroll detection, without reading scrollHeight on every frame. A
    // one-pixel marker parked at the end of the content is observed against the
    // unclipped root, so it reports intersecting exactly when the reader has
    // reached the last few pixels — the same condition the old spy computed with a
    // scrollTop + clientHeight >= scrollHeight comparison, which forces a layout
    // flush every time it is asked.
    try {
      var end = document.getElementById('pdxsp-nav-end');
      if (!end) {
        end = document.createElement('span');
        end.id = 'pdxsp-nav-end';
        end.setAttribute('aria-hidden', 'true');
        end.style.cssText = 'display:block;height:1px;';
      }
      if (end.parentNode !== body || body.lastChild !== end) body.appendChild(end);
      var endObs = new IntersectionObserver(function (entries) {
        atEnd = !!(entries.length && entries[entries.length - 1].isIntersecting);
        if (!window._pdxNavUserJumping) paint(false);
      }, { root: body, rootMargin: '0px 0px -4px 0px', threshold: 0 });
      endObs.observe(end);
      window._pdxNavEndObserver = endObs;
    } catch (e) {}
  };

  // Move the pill nodes so the rail reads in the order the sections appear, but
  // only when they are actually out of order — re-appending children that are
  // already in place still moves them in the DOM, and the track is a horizontally
  // scrolled flex row whose scroll offset would jump for no reason.
  //
  // Action pills carry no destination of their own (Full Report opens an overlay),
  // so each one travels with the section pill it follows. That is the same rule the
  // spine applies at build time, applied here to whatever is in the DOM.
  function _pdxNavSyncOrder(track, pills, targets) {
    try {
      var rank = {}, i;
      for (i = 0; i < targets.length; i++) rank[targets[i].target] = i;
      // Group: each entry is a lead pill plus the action pills trailing it.
      var groups = [], cur = null;
      pills.forEach(function (b) {
        var t = b.getAttribute('data-target');
        if (t && rank[t] !== undefined) { cur = { r: rank[t], pills: [b] }; groups.push(cur); return; }
        // A pill with a dead or not-yet-mounted destination keeps its place rather
        // than being sorted on a rank it does not have.
        if (!cur) { cur = { r: -1, pills: [b] }; groups.push(cur); return; }
        cur.pills.push(b);
      });
      var sorted = groups.slice().sort(function (a, b) { return a.r - b.r; });
      var want = [], k;
      for (i = 0; i < sorted.length; i++) {
        for (k = 0; k < sorted[i].pills.length; k++) want.push(sorted[i].pills[k]);
      }
      var same = want.length === pills.length;
      if (same) for (i = 0; i < want.length; i++) if (want[i] !== pills[i]) { same = false; break; }
      if (same) return;
      for (i = 0; i < want.length; i++) track.appendChild(want[i]);
    } catch (e) {}
  }

  // Drop every observer and the repaint hook. Called on re-arm and on close, so a
  // closed profile leaves nothing observing a detached subtree.
  function _pdxNavTeardown() {
    try { if (window._pdxNavObserver) window._pdxNavObserver.disconnect(); } catch (e) {}
    try { if (window._pdxNavEndObserver) window._pdxNavEndObserver.disconnect(); } catch (e) {}
    window._pdxNavObserver = null;
    window._pdxNavEndObserver = null;
    window._pdxNavRepaint = null;
  }
  window._pdxNavTeardown = _pdxNavTeardown;

  // ═══════════════════════════════════════════════════════════════════════════
  // Voting Record Highlights → the REAL roll-call record
  // ═══════════════════════════════════════════════════════════════════════════
  // WHY THIS EXISTS
  // The highlights block is built synchronously from the `votingRecords` map in the
  // profile template — a curated, hand-annotated selection of three to six votes.
  // That selection earns its place: every row carries a "why this matters" line
  // tying the vote to a promise and to who paid for the campaign, which no database
  // writes by itself. What it cannot do is stand in for the record. Printed alone,
  // five rows and a three-chip tally read as "this is what they have voted on",
  // while the profile is at that same moment fetching /api/voting-record — hundreds
  // of real roll calls per member, mapped to tracked issues, already feeding the
  // Word vs Action score and the Official Record section.
  //
  // So the section carries two layers. This fills the live one from the real
  // record: how much of it there is, how much of it is mapped to issues, and the
  // most recent votes by name, with a jump into the full filterable section. The
  // curated selection stays exactly as it was underneath, labelled as a selection.
  //
  // READS ONLY WHAT IS ALREADY WARM
  // Nothing here fetches. It reads PDXVotingRecord's synchronous cache — the same
  // one the comparison boards and the Alignment Tool read — which is warmed by
  // consistency.js's queue and by the voting-record section's own load. No record
  // warm (or no record at all: challengers, state officials, appointees) → the slot
  // stays empty and the block is byte-for-byte what it was before.
  //
  // NO SECOND SCORE
  // Counts, dates, positions and per-vote stance verdicts only — the same verdict
  // vocabulary the full record uses, from the same shared engine. Deliberately no
  // percentage and no aggregate kept/broken tally over the live set: Word vs Action
  // is the one primary score, and this is a pointer into the evidence beneath it.
  var _VRHI_POS = {
    yea:        { cls: 'vr-vote-yea',       label: 'Voted Yea' },
    nay:        { cls: 'vr-vote-nay',       label: 'Voted Nay' },
    present:    { cls: 'vr-vote-notvoting', label: 'Present' },
    not_voting: { cls: 'vr-vote-notvoting', label: 'Did Not Vote' }
  };
  function _vrhiTitleCase(s) {
    return String(s == null ? '' : s).replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }
  function _vrhiDate(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso).slice(0, 10);
    try { return d.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }); }
    catch (e) { return String(iso).slice(0, 10); }
  }
  // Newest first; undated records sort last rather than being dropped.
  function _vrhiByDateDesc(a, b) {
    var ad = (a && a.date) || '', bd = (b && b.date) || '';
    if (ad === bd) return 0;
    if (!ad) return 1;
    if (!bd) return -1;
    return ad < bd ? 1 : -1;
  }
  var _VRHI_VERDICT = {
    consistent:  { cls: 'vr-v-consistent',  label: '✓ Matches stance' },
    contradicts: { cls: 'vr-v-contradicts', label: '⚠ Against stance' },
    mixed:       { cls: 'vr-v-mixed',       label: 'Mixed stance' }
  };
  function _vrhiCard(it, posMap) {
    var num = it.number ? '<span class="pdx-vrhi-num">' + _pdxEyeEsc(it.number) + '</span>' : '';
    var when = it.date ? '<span class="pdx-vrhi-date">' + _pdxEyeEsc(_vrhiDate(it.date)) + '</span>' : '';
    var pos = String(it.position || '').toLowerCase();
    var pill = '';
    if (it.kind === 'position') {
      // ── THE ACT IS NAMED BY THE ACT LAYER, NOT TITLE-CASED HERE ────────────
      // This printed _vrhiTitleCase(it.position), which turns the wire slug into
      // "Committee Vote" / "Cosponsor" — column values, not things a person does,
      // sitting two inches from "Voted Yea" in the same list. voting-record.js's
      // positionPill() and consistency.js's act-label branch both already defer to
      // stance-helpers' _pdxActLabel for exactly this reason, and both carry a
      // comment saying no fourth copy of those words may exist. This was the fourth
      // copy. Same fallback as the other two: an act the layer cannot name still
      // appears, title-cased, it just gets no agreed noun.
      var actLb = '';
      try {
        if (typeof window._pdxActLabel === 'function') actLb = window._pdxActLabel(it) || '';
      } catch (e) { actLb = ''; }
      if (!actLb) actLb = _vrhiTitleCase(it.position);
      pill = '<span class="vr-vote-pill vr-vote-execorder">' + _pdxEyeEsc(actLb) + '</span>';
    } else if (_VRHI_POS[pos]) {
      pill = '<span class="vr-vote-pill ' + _VRHI_POS[pos].cls + '">' + _VRHI_POS[pos].label + '</span>';
    } else if (pos) {
      pill = '<span class="vr-vote-pill vr-vote-notvoting">' + _pdxEyeEsc(_vrhiTitleCase(pos)) + '</span>';
    }
    // EVERY TOPIC THE VOTE DECIDED, AS A ROW OF EQUALS. This printed the flagged
    // issue as a full label and then folded the rest into "+4 more" — a grey,
    // unreadable count standing in for four real policies the same vote settled,
    // with the flag choosing which one got a name. The fold is gone: each mapped
    // topic gets its own chip, all the same chip, in the shared Big Picture order
    // (taxonomy category, then label). The meta row already wraps, so a five-topic
    // omnibus costs a line of height and buys back four named policies.
    var _lbl = function (k) {
      return (typeof window._issueLabel === 'function') ? (window._issueLabel(k) || k) : k;
    };
    var topics = (it.issues || []).filter(function (is) { return is && is.issueKey; });
    // THE TOPIC TREE'S ORDER (issue-colors.js sortByTopic), each chip in its topic
    // colour. Within one topic the shared Big Picture order (label, then key) stands.
    if (typeof window._pdxBigPictureOrder === 'function') {
      topics = window._pdxBigPictureOrder(topics, { labelFn: _lbl });
    }
    try {
      var _ICv = window.PDXIssueColors;
      if (_ICv && typeof _ICv.sortByTopic === 'function') topics = _ICv.sortByTopic(topics, function (is) { return is.issueKey; });
    } catch (e) {}
    var issue = topics.map(function (is) {
      var _tv = '';
      try { _tv = (window.PDXIssueColors && window.PDXIssueColors.tintAttr) ? window.PDXIssueColors.tintAttr(is.issueKey) : ''; } catch (e) { _tv = ''; }
      return '<span class="pdx-vrhi-issue"' + _tv + '>' + _pdxEyeEsc(_lbl(is.issueKey)) + '</span>';
    }).join('');
    // Per-vote stance verdict, from the SAME shared engine the full record card
    // uses — so a highlight never disagrees with the row it links to. Absent when
    // the member has no stated stance on the issue, which is the honest answer.
    //   One badge can only hold one stance comparison, and the topic it is built
    // from is the measure's flagged one — the permitted example-pick use of the
    // flag. Because this compact card has no room for the per-topic split the full
    // record card carries, the badge names its own scope in a tooltip instead of
    // floating unqualified above a row of chips it does not speak for.
    //   AND THE SCOPE IS ON THE FACE, NOT ONLY IN THE TOOLTIP. A tooltip is dead on
    // touch, and the thing it was carrying is the one thing that stops "✓ Matches
    // stance" reading as a verdict on the member's whole record on that topic. So
    // the scope is a printed line: it names the instrument first, names the topic
    // the comparison is against, and says plainly that one vote is one vote.
    var scoped = (it.issues && it.issues[0]) || null;
    var verdict = '', vScope = '';
    try {
      if (scoped && posMap[scoped.issueKey] && window._voteEffectiveSupport && window._stanceVoteVerdict) {
        var eff = window._voteEffectiveSupport(it, scoped.supportMeaning);
        var v = _VRHI_VERDICT[window._stanceVoteVerdict(posMap[scoped.issueKey].stance, eff)];
        if (v) {
          var vTip = 'On this act: compares the stated stance on ' + _lbl(scoped.issueKey) +
            ' with this one vote. It is not their record on ' + _lbl(scoped.issueKey) + '.' +
            (topics.length > 1 ? ' This vote also decided ' + (topics.length - 1) + ' other topic' +
              (topics.length > 2 ? 's' : '') + ', listed below and judged in the full record.' : '');
          verdict = '<span class="vr-verdict ' + v.cls + '" title="' + _pdxEyeEsc(vTip) + '">' + v.label + '</span>';
          vScope = '<div class="pdx-vrhi-scope">On this vote — stated stance on ' +
            _pdxEyeEsc(_lbl(scoped.issueKey)) + ' vs this one roll call' +
            (topics.length > 1 ? ', one of ' + topics.length + ' topics it decided' : '') + '</div>';
        }
      }
    } catch (e) {}
    return '<div class="pdx-vrhi-card">' +
        '<div class="pdx-vrhi-card-top">' +
          '<span class="pdx-vrhi-card-ref">' + num + when + '</span>' + verdict +
        '</div>' +
        (it.title ? '<div class="pdx-vrhi-card-title">' + _pdxEyeEsc(it.title) + '</div>' : '') +
        vScope +
        '<div class="pdx-vrhi-card-meta">' + pill + issue + '</div>' +
      '</div>';
  }
  // Exposed for scripts/test-big-picture-surfaces.mjs, matching the convention in
  // voting-record.js (window._vrCardHtml): a pure item → HTML function a node
  // harness can render without a DOM, so the highlight card's topic list is
  // testable and cannot quietly go back to naming one topic and counting the rest.
  window._pdxVoteHighlightCard = _vrhiCard;

  // Retires the cold-open "loading" line. Called when the live panel paints, and
  // when a load has landed and yielded nothing — either way the line has stopped
  // being true, and a permanent "loading…" is its own small lie.
  function _vrhiHideWait(host) {
    try {
      var w = host && host.querySelector('.pdx-vrhi-wait');
      if (w) w.hidden = true;
    } catch (e) {}
  }
  // opts.settled marks a call made because a voting-record load actually landed, as
  // opposed to a speculative re-check. Only a settled call is allowed to conclude
  // "there is no record here" and drop the placeholder.
  window._pdxHydrateVoteHighlights = function (opts) {
    try {
      // #pdx-vrhi is the one and only element that carries this attribute (it is
      // written a few hundred lines below, in the profile modal's markup), so ask
      // the id index rather than scanning. The attribute selector had no index
      // behind it: every warm event walked the whole document, and on the homepage
      // — 2 MB of DOM, no profile open, this handler bound globally to
      // pdx-consistency-warm / pdx-voting-warm — every one of those walks ran to
      // the end and returned null. That was the single largest remaining block on
      // homepage load. The attribute is still read, so a stray #pdx-vrhi without
      // it is still correctly ignored.
      var host = document.getElementById('pdx-vrhi');
      if (host && !host.hasAttribute('data-pdx-vrhi-pid')) host = null;
      if (!host) return;
      var slot = host.querySelector('.pdx-vrhi-live');
      var pid = host.getAttribute('data-pdx-vrhi-pid') || '';
      if (!slot || !pid) return;
      var VR = window.PDXVotingRecord;
      // No record module at all: nothing is coming, so stop saying it is.
      if (!VR || typeof VR.memberRecords !== 'function') { _vrhiHideWait(host); return; }
      var recs = VR.memberRecords(pid);
      if (!recs || !recs.length) {
        if (opts && opts.settled) _vrhiHideWait(host);
        return;
      }
      // Idempotent, and re-renders when the record GROWS (a later page loaded).
      if (slot.getAttribute('data-vrhi-n') === String(recs.length)) return;

      var counts = (typeof window._pdxRecordMappedCounts === 'function')
        ? window._pdxRecordMappedCounts(pid) : null;
      var total = (counts && counts.total) || recs.length;
      var pdoc = (window.PROFILES && window.PROFILES[pid]) ||
                 (window.CMP_DATA && window.CMP_DATA[pid]) || null;
      var first = (pdoc && pdoc.name) ? String(pdoc.name).split(' ')[0] : 'they';
      var posMap = {};
      try {
        if (typeof window._polPositionMap === 'function') posMap = window._polPositionMap(pid, pdoc) || {};
      } catch (e) {}

      // Prefer records that are mapped to a tracked issue — those are the ones a
      // stated position can be checked against, which is what this profile is for.
      // Nothing mapped yet → show the most recent records anyway rather than an
      // empty slot, since "here is the file" is still true and still useful.
      // "Is this record mapped to anything?" — asked of the whole mapping list, not
      // of issues[0]. A record whose first mapping happened to be malformed while
      // four others were fine used to count as unmapped.
      var mapped = recs.filter(function (it) {
        return !!(it && it.issues && it.issues.some(function (is) { return is && is.issueKey; }));
      });
      var pick = (mapped.length ? mapped : recs.slice()).sort(_vrhiByDateDesc).slice(0, 3);

      var line = counts && counts.votes
        ? (counts.votes + ' of them ' + (counts.votes === 1 ? 'is' : 'are') + ' mapped to ' +
           counts.issues + ' tracked issue' + (counts.issues === 1 ? '' : 's') +
           ' and checked against what ' + _pdxEyeEsc(first === 'they' ? 'they' : first) +
           ' said. Most recent first:')
        : 'Most recent first:';

      slot.innerHTML =
        '<div class="pdx-vrhi-live-hd">' +
          '<span class="pdx-vrhi-live-k">🗳️ From the roll-call record</span>' +
          '<span class="pdx-vrhi-live-n">' + total + ' record' + (total === 1 ? '' : 's') + ' on file</span>' +
        '</div>' +
        '<p class="pdx-vrhi-live-sub">' + line + '</p>' +
        '<div class="pdx-vrhi-cards">' + pick.map(function (it) { return _vrhiCard(it, posMap); }).join('') + '</div>' +
        '<button type="button" class="pdx-vrhi-open" ' +
          'onclick="if(window._pdxNavJump){window._pdxNavJump(\'pdxsec-voting\');}">' +
          'Open the full voting record · ' + total + ' record' + (total === 1 ? '' : 's') + ' <span aria-hidden="true">→</span>' +
        '</button>';
      slot.hidden = false;
      slot.setAttribute('data-vrhi-n', String(recs.length));
      host.classList.add('pdx-vrhi-haslive');
      _vrhiHideWait(host);
    } catch (e) { /* the curated selection below is the fallback; never break it */ }
  };
  // Re-run whenever the sync record cache warms: consistency.js fires
  // 'pdx-consistency-warm' when its own queue lands, and voting-record.js fires
  // 'pdx-voting-warm' when the section's load does. Either is the moment this can
  // stop guessing. The handler ignores the event's pid and re-reads the host's own,
  // so a warm for some other member can never paint the wrong record here.
  if (!window.__pdxVrhiBound) {
    window.__pdxVrhiBound = true;
    var _vrhiWarm = function () { window._pdxHydrateVoteHighlights(); };
    // Only the voting warm means a record load actually landed, so only it may
    // settle the placeholder. Consistency can warm first on a member whose roll
    // call is still in flight, and hiding the line there would be premature.
    var _vrhiSettled = function () { window._pdxHydrateVoteHighlights({ settled: true }); };
    window.addEventListener('pdx-consistency-warm', _vrhiWarm);
    window.addEventListener('pdx-voting-warm', _vrhiSettled);
    // AND THE ARRIVAL ITSELF SETTLES IT TOO. 'pdx-record-noted' is dispatched by
    // PDXVotingRecord.noteMember — the one line every path to rows in memory goes
    // through, including the head prefetch the record client adopts, which on a
    // cold /p/<pid> can land before either lane above has warmed anything. It
    // means the same thing 'pdx-voting-warm' means here (a record load landed),
    // so it gets the same handler; the handler still ignores the event's pid and
    // re-reads the host's own, so a warm for another member cannot paint here.
    window.addEventListener('pdx-record-noted', _vrhiSettled);
  }

  // ── The paint hold, for the file that covers every surface it repaints ──
  // _alignRefreshAll is sixteen document-wide passes (alignment-tool.js) and an
  // open person file covers all sixteen of them: the relevant-to-me grid, the
  // ballot grid, the directory, the compare table, the race sheet. The one that
  // actually fires here is the consistency warm queue — opening a file queues the
  // record fetch, and when the batch lands it repaints the whole homepage behind
  // the overlay, on the main thread, between the reader's taps. Held, that pass
  // is remembered and flushed exactly once on close, which is the contract
  // your-file.js already proved with eight picks.
  //
  // NOTHING GOES STALE UNDER IT. The file renders no align chip and no alignment
  // surface of its own (#align-profile-summary and #align-fab are homepage
  // elements), so the reader cannot change a stance while it is up — there is no
  // half-applied state for the hold to hide.
  //
  // The boolean is what makes it safe rather than the caller being careful:
  // openModal is RE-ENTRANT (the loading-shell path fetches, then calls itself),
  // and closeModal is called defensively from several wrappers. alignRefreshHold
  // counts holders, so an unpaired take would suppress every later refresh for
  // the life of the page. Taking a hold we already hold, or releasing one we do
  // not, is a no-op here.
  var _pdxAlignHeld = false;
  // See the guard at the top of openModal: "is this the person document, and if
  // not, go there instead of painting". Declared out here because the guard has
  // to survive openModal's own re-entrant call into itself.
  var _pdxOpenModalNavTried = false;
  // One-shot pass from the loading shell's fetch to openModal's re-entry; see
  // the shell branch in openModal.
  var _pdxShellSettled = {};
  function _pdxHoldAlign(on) {
    try {
      if (on) { if (_pdxAlignHeld) return; _pdxAlignHeld = true; }
      else { if (!_pdxAlignHeld) return; _pdxAlignHeld = false; }
      if (typeof window.alignRefreshHold === 'function') window.alignRefreshHold(!!on);
    } catch (e) {}
  }

  function openModal(id) {
    // ══════════════════════════════════════════════════════════════════════════
    // A PERSON FILE IS A DOCUMENT, AND THIS FUNCTION IS NOT THE PLACE TO GET
    // THERE FROM SOMEWHERE ELSE
    // ──────────────────────────────────────────────────────────────────────────
    // openModal is the RENDERER: it paints a person's file into #modal-content.
    // Every well-behaved caller reaches it through showProfile → PDXPerson.open,
    // which since the person-file split decides between painting and NAVIGATING — and
    // on any document that is not person.html, navigating is the only honest
    // answer. But openModal is also called directly, from a dozen surfaces that
    // predate the split (`window.openModal(id)` out of a search result, a card,
    // the Eye, the Word-Record modal, a saved-team row), and every one of those
    // calls was still painting a person over the homepage: 2.3 MB of front page
    // loaded underneath, an address bar that said '/' while a senator's record
    // filled the screen, and a Back button with nothing to go back to.
    //
    // THE GUARD IS HERE RATHER THAN AT THE CALL SITES because there is exactly
    // one renderer and there are a dozen callers, and the last attempt at this —
    // fixing the callers one at a time — is why they disagreed in the first
    // place. Anything that asks to paint a person on a document that is not the
    // person file gets a navigation to that person's document instead.
    //
    // WHY IT CANNOT BREAK THE PERSON FILE ITSELF. On person.html
    // __PDX_PERSON_DOC is true, so PDXPerson.isPersonDoc() is true and this
    // whole block is skipped: the arrival path, the lazy full-profile refetch
    // (which re-enters openModal), the hop from one file to another — all render
    // exactly as before.
    //
    // AND WHY IT FALLS THROUGH ON FAILURE. If person-file.js is not on the
    // document, or the id names nobody we can build an address for, or
    // location.assign throws, the old behaviour is strictly better than nothing
    // on screen. A modal over the wrong document is a bad experience; a tap that
    // does nothing at all is a broken app.
    // ══════════════════════════════════════════════════════════════════════════
    //
    // THE ONE-SHOT LATCH. PDXPerson.open falls back to calling window.openModal
    // when it could not navigate — which is this function, which would ask
    // PDXPerson.open again. That is an infinite mutual recursion, not a
    // fallback. The latch makes the guard ask exactly once per outermost open:
    // the re-entrant call sees it set, skips straight to the paint, and the
    // fallback is a fallback.
    try {
      var P = window.PDXPerson;
      if (id && !_pdxOpenModalNavTried && P &&
          typeof P.isPersonDoc === 'function' && !P.isPersonDoc() &&
          typeof P.open === 'function') {
        _pdxOpenModalNavTried = true;
        try {
          // P.open resolves the alias, builds /p/<canonical-pid> and assigns it.
          // It returns true only when the navigation was actually started.
          if (P.open(id) === true) return;
        } finally { _pdxOpenModalNavTried = false; }
      }
    } catch (e) {}
    _pdxHoldAlign(true);
    // A card, saved My-Team pick or deep link (?p=<id>) may name an id that is
    // not the one the roster record lives under — a browse pid (`ray_ward` →
    // `rward`) or a curated theme key (`kivory` → `ivory_h39`). PDXProfilePid()
    // is the single resolution step for that, and it is the ONLY place profile
    // loading asks the question, so every entry point below (including the cold
    // deep-link path and the lazy full-profile refetch) inherits the fix. It
    // guarantees the result has a real record or is the id unchanged, so the
    // _pdxShowModalError branch further down still fires honestly for a genuinely
    // unknown id. See PDX_PROFILE_ALIAS for why this is not ACCT_ALIAS.
    if (id && typeof window.PDXProfilePid === 'function') id = window.PDXProfilePid(id);
    // Personal Impact Tracker (opt-in, private): opening a full profile is the
    // canonical "researched a candidate" signal. Deduped by id in PDXImpact, so
    // openModal's own re-entrant call (loading shell → refetch → re-run) counts once.
    try { if (id && window.PDXImpact) window.PDXImpact.record('researched', id); } catch (e) {}
    // The full profile needs the COMPLETE document (promises, voting record,
    // sections, etc.). When only the lightweight index stub is loaded for this
    // id, open the modal on a loading shell, lazy-fetch the full doc, then re-run
    // (which now finds the cached full data and renders normally). This also
    // covers cold deep-links (?p=<id>) where no modal was opened first.
    //
    // ONE PAINT, OF THE RIGHT PERSON. This used to have an exception for a cold
    // /p/<pid> arrival: the file mounted early from a seed (the bundled roster row
    // merged with the lightweight stub) and the Firestore document repainted it
    // when it landed. That provisional paint is what readers saw flash — a stale
    // or placeholder photo and a half-built header, then the real file swapping
    // in. Since the person split the document read is quick enough that the
    // early paint buys nothing, so every open now waits on the shell (a plain
    // spinner, no profile content) and paints the file exactly once.
    //
    // The re-entry after the fetch renders whatever is on hand even when the read
    // failed (a failed read leaves the id out of _pdxFullIds), so a dead network
    // shows the file from the roster row instead of looping on the spinner.
    if (id && _pdxShellSettled[id]) {
      delete _pdxShellSettled[id];
    } else if (id && window._pdxFullIds && typeof window._pdxEnsureFullProfile === 'function' && !window._pdxFullIds.has(id)) {
      if (typeof window._pdxOpenFullModalShell === 'function') window._pdxOpenFullModalShell(id);
      window._pdxEnsureFullProfile(id).then(function () {
        // Firestore may not have a document for this id — some current officeholders
        // (e.g. recently appointed state legislators) live only in the bundled static
        // roster (CMP_DATA). Seed PROFILES from that fallback so the full profile still
        // opens instead of dead-ending on a spinner.
        if (!PROFILES[id] && typeof CMP_DATA !== 'undefined' && CMP_DATA[id]) {
          PROFILES[id] = CMP_DATA[id];
        }
        _pdxShellSettled[id] = 1;
        openModal(id);
      });
      return;
    }
    let p = PROFILES[id];
    // The full-profile modal is normally PROFILES-backed (the live Firestore mirror).
    // When an officeholder exists only in the bundled static roster, fall back to it so
    // the PROFILE button reliably opens their profile; if neither source has the record,
    // surface a clear message rather than silently doing nothing.
    if (!p && typeof CMP_DATA !== 'undefined' && CMP_DATA[id]) {
      p = PROFILES[id] = CMP_DATA[id];
    }
    if (!p) {
      if (typeof window._pdxShowModalError === 'function') window._pdxShowModalError(id);
      return;
    }

    // Each profile opens with the promise list unfiltered ("All").
    window._pdxActiveFilter = 'all';

    // The pledge ledger, as DATA. `_pdxDisplayScore` is still the guarded
    // accessor for the stored promise figure, and it is still what decides
    // whether a record counts as "resolved" vs "tracking" vs "nothing on file" —
    // but the figure itself is no longer printed anywhere on this profile.
    //
    // RETIRED AS A SCORE. There is ONE integrity read on a PolitiDex profile:
    // ⚖️ Word vs Action, "does what they say match what they do?". Everything
    // below is evidence feeding it, labelled for what it covers rather than
    // competing to rate the person:
    //   ⚖️ Word vs Action        — the primary read                 (word-action.js)
    //   🏛️ Official Record      — the test: votes / formal actions (consistency.js)
    //   🧾 Say-vs-Do            — supporting receipts              (consistency.js)
    //   🤝 Promise Receipts     — kept / broken / pending pledges   (counts only)
    // `scoreNum` therefore survives as a STATE FLAG (null vs a number) and must
    // not be interpolated into markup. There is no scoreText and no scoreColor
    // any more: colour keyed to a percentage is that percentage published as
    // paint, which is how the old second scoreboard kept leaking back in.
    const scoreNum = window._pdxDisplayScore(p);
    const pendingCount = typeof p.pending === 'number' ? p.pending : (p.promises ? p.promises.filter(r=>r.verdict==='pending').length : 0);
    // The unresolved side of the ledger. `promiseState` separates a profile that
    // is genuinely tracking promises (none resolved yet) from one with nothing on
    // file — two cases the hero used to render identically. The pledge lane's own
    // denominator and pending note now live in its block rather than under the
    // hero ring, which reports the primary read's denominator instead.
    const promiseState = (typeof window._pdxPromiseState === 'function') ? window._pdxPromiseState(p) : (scoreNum === null ? 'empty' : 'resolved');
    const trackingNote = (typeof window._pdxTrackingNote === 'function') ? window._pdxTrackingNote(p) : '';
    const trackedLabel = (typeof window._pdxTrackedCountLabel === 'function') ? window._pdxTrackedCountLabel(p) : '';
    // Does this record carry an inspectable pledge list, or only summary counts?
    // No rate is published either way now — this decides whether the pledge
    // counts are CLICKABLE (there is a ledger below to filter) and whether the
    // block says "not itemized yet". Resolved once here and passed down so the
    // hero chip, the header and the receipts block cannot reach different
    // conclusions about the same record.
    const pledgeItemized = (typeof window._pdxHasItemizedPledges === 'function')
      ? window._pdxHasItemizedPledges(p) : true;
    const countsNote = (typeof window._pdxCountsNote === 'function') ? window._pdxCountsNote(p) : '';
    // THE HEADER'S PLEDGE LEDGER IS GONE. It was built here purely to feed a chip
    // under the score ring; the chip is retired, so the counts are not assembled for
    // the header at all any more. The same figures are still computed where they are
    // actually used — the ledger inside the drawers, and the pledge tier of the one
    // score — and nothing above the fold restates them.

    // Top bar. The #modal-icon slot is the site wordmark, not the politician's
    // office emoji: overwriting it with p.icon / p.iconBg made every profile
    // look like a boxed Capitol building. Name and office still fill here.
    document.getElementById('modal-name-small').textContent = p.name;
    document.getElementById('modal-office-small').textContent = (typeof window._pdxOfficeBar === 'function') ? window._pdxOfficeBar(p.office, p.district, p.state) : ([p.office, p.state].filter(Boolean).join(' · '));

    // Score ring SVG — the PRIMARY read (⚖️ Word vs Action).
    // ONE headline percentage per profile. This ring used to print the pledge-only
    // rate captioned "Promises", which meant a profile could open with 73% while
    // the Word vs Action section a screen below said 82% and the Official Record
    // said something else again — three numbers competing to answer one question.
    // The pledge rate is now the top TIER inside the primary read rather than a
    // rival to it, so the hero and the section call the same read() and cannot
    // diverge. `scoreNum` survives below for the pledge lane's own block, its
    // formula and the roster card — none of which are headline scores any more.
    //
    // Fail-closed states are the engine's, not this file's: below the tested-item
    // and weight floors the ring shows "—" or "⏳" with the reason underneath, and
    // when no word at all is on file it falls back to the promise tracker's honest
    // "tracking" / "monitoring" treatment. It never substitutes a narrower number.
    //
    // The pledge ledger is NO LONGER handed to the hero. It used to render as a
    // quiet chip under the ring — "🤝 6 kept · 6 broken · 2 pending" — which put
    // promise counts above the fold as the second thing a reader met. Three numbers
    // under one number still read as two findings. The pledge lane is the top tier
    // INSIDE the ring's percentage; it is named in the score's own feeds list and
    // its ledger lives in the drawers, which is where an input belongs.
    const scoreRing = (window.PDXWordAction && typeof window.PDXWordAction.heroMount === 'function')
      ? window.PDXWordAction.heroMount(id, p, { trackingLabel: (promiseState === 'tracking' ? trackedLabel : ''), trackingNote: trackingNote })
      : (promiseState === 'tracking' ? `
      <div class="profile-score-stack">
        <div class="flex-shrink-0 w-20 h-20 rounded-2xl flex flex-col items-center justify-center profile-score-tracking">
          <div style="font-size:1.5rem;line-height:1;">⏳</div>
          <div style="font-family:'Barlow Condensed',sans-serif;font-size:0.5rem;font-weight:700;letter-spacing:0.09em;text-transform:uppercase;color:#f5c842;margin-top:0.22rem;text-align:center;">${trackedLabel}</div>
        </div>
        <div class="profile-score-track-note">${trackingNote}</div>
      </div>` : `<div class="flex-shrink-0 w-20 h-20 rounded-2xl flex flex-col items-center justify-center" style="background:rgba(100,116,139,0.15);border:1px solid rgba(100,116,139,0.3);">
        <div style="font-family:'Bebas Neue',sans-serif;font-size:1.6rem;color:#9fb4d4;line-height:1;">—</div>
        <div style="font-family:'Barlow Condensed',sans-serif;font-size:0.5rem;letter-spacing:0.1em;text-transform:uppercase;color:#7596c0;">Monitoring</div>
      </div>`);

    // Key issues pills
    const _keyIssues = window._pdxKeyIssues(p);
    const issuePills = _keyIssues.map(i => `<span class="issue-pill">${i}</span>`).join('');

    // Promise table rows
    const verdictMap = {
      kept:    { badge: '<span class="vbadge vbadge-kept">✓ Kept</span>',       row: '' },
      broken:  { badge: '<span class="vbadge vbadge-broken">✗ Broken</span>',   row: 'rgba(248,113,113,0.03)' },
      pending: { badge: '<span class="vbadge vbadge-pending">⏳ Pending</span>', row: 'rgba(245,200,66,0.03)' },
      partial: { badge: '<span class="vbadge vbadge-partial">~ Partial</span>',  row: 'rgba(96,165,250,0.03)' },
    };
    // Group promises by verdict so kept / broken / pending read at a glance
    // instead of being mixed together — each group gets a colored header,
    // a count, and a colored left rail for fast scanning.
    const _pGroups = [
      { v:'kept',    label:'Kept',    color:'#4ade80', icon:'✓' },
      { v:'broken',  label:'Broken',  color:'#f87171', icon:'✗' },
      { v:'partial', label:'Partial', color:'#60a5fa', icon:'~' },
      { v:'pending', label:'Pending', color:'#f5c842', icon:'⏳' },
    ];
    const promiseRows = (p.promises && p.promises.length) ? _pGroups.map(g => {
      const rows = (p.promises || []).filter(r => (r.verdict || 'pending') === g.v);
      if (!rows.length) return '';
      return `<div data-verdict="${g.v}" class="pdx-pl-group" style="--pl:${g.color};">
        <div class="pdx-pl-gh">
          <span>${g.icon} ${g.label}</span>
          <span class="pdx-pl-n">${rows.length}</span>
        </div>` + rows.map(r => {
          // Source chips — promises may carry a `sources` array of {url,label}
          // objects (or bare URL strings). Surfacing them here lets the receipts
          // show right next to each promise instead of only inside the deep-dive.
          const _srcs = Array.isArray(r.sources) ? r.sources : [];
          const _srcHtml = _srcs.length ? '<div style="display:flex;flex-wrap:wrap;gap:0.3rem;margin-top:0.4rem;">' + _srcs.map(s => {
            const _u = (s && typeof s === 'object') ? s.url : s;
            if (!_u) return '';
            let _lbl = (s && typeof s === 'object' && s.label) ? s.label : '';
            if (!_lbl) { try { _lbl = new URL(_u).hostname.replace(/^www\./, ''); } catch (e) { _lbl = 'Source'; } }
            return `<a href="${_u}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation();" class="dd-source-chip">🔗 ${_lbl}</a>`;
          }).join('') + '</div>' : '';
          // Camera-eye + a prominent, direct "Watch Video" pill whenever a
          // verified floor/committee video is tied to this promise's issue. The
          // small icon sits by the title; the gold pill below the detail is the
          // unmissable, ungated one-tap jump to the clip (at its timestamp) — so
          // video proof on a Promise no longer hides behind the Evidence Locker.
          const _pVid = (typeof window._pdxPromiseVideo === 'function')
            ? window._pdxPromiseVideo(id, p, r) : null;
          const _pEye = (_pVid && typeof window._pdxVideoEye === 'function')
            ? window._pdxVideoEye(_pVid, {}) : '';
          const _pWatch = (_pVid && typeof window._pdxWatchPill === 'function')
            ? '<div style="margin-top:0.45rem;">' + window._pdxWatchPill(_pVid, { label: 'Watch Video' }) + '</div>' : '';
          // A statement filed under a tracked issue wears that issue's topic colour.
          let _pTint = '';
          try { _pTint = (r.issueKey && window.PDXIssueColors && window.PDXIssueColors.tintAttr) ? window.PDXIssueColors.tintAttr(r.issueKey) : ''; } catch (e) { _pTint = ''; }
          return `<div class="promise-row pdx-pl-row"${_pTint}>
          <div class="pdx-pl-top"><span class="pdx-pl-title">${r.title}</span>${_pEye}<span class="pdx-pl-v">${(verdictMap[g.v] || {}).badge || ''}</span></div>
          <div class="pdx-pl-detail">${r.detail}</div>
          ${_pWatch}
          ${_srcHtml}
          ${(typeof window._pdxPromiseImpactHTML === 'function') ? window._pdxPromiseImpactHTML(id, p, r) : ''}
          ${(typeof window._pdxPromiseEvidenceLink === 'function') ? window._pdxPromiseEvidenceLink(id, p, r) : ''}
          ${(typeof window._pdxSpotlightEngageHTML === 'function') ? window._pdxSpotlightEngageHTML(window._pdxVoteTargetId('promise', id, r.title), 'this promise') : ((typeof window._pdxVoteControlHTML === 'function') ? window._pdxVoteControlHTML(window._pdxVoteTargetId('promise', id, r.title), 'this promise') : '')}
        </div>`;
        }).join('') + `</div>`;
    }).join('') : '';

    // Filter tabs for the Promise Tracker — "All" plus one tab per verdict
    // that actually has promises, so the list can be narrowed to a single
    // status. Mirrors the clickable kept/broken/pending counts in the hero.
    const promiseFilterBar = (p.promises && p.promises.length) ? (function(){
      const counts = { all: p.promises.length };
      _pGroups.forEach(g => { counts[g.v] = (p.promises || []).filter(r => (r.verdict || 'pending') === g.v).length; });
      const tab = (f, label) => `<button type="button" class="pdx-pfilter-btn${f==='all'?' active':''}" data-f="${f}" aria-pressed="${f==='all'?'true':'false'}" onclick="window.pdxToggleFilter('${f}')">${label} <span class="pdx-pfilter-n">${counts[f]}</span></button>`;
      let btns = tab('all', 'All');
      _pGroups.forEach(g => { if (counts[g.v]) btns += tab(g.v, `${g.icon} ${g.label}`); });
      return `<div id="pdx-promise-filter" class="pdx-pfilter">${btns}</div>`;
    })() : '';

    // STATEMENTS CHECKED AGAINST THE RECORD
    // The hand-entered kept / broken / pending items, shown inside Word vs Action
    // (word-action.js appends this block under the stated-positions list) instead
    // of as their own Promises section. Same rows, same sources, same verdicts, and
    // the same data feeding the same number: this only moves where they are read.
    // One closed fold, so a phone sees one line until it is tapped. The anchors
    // #pdxsec-score and #pdxsec-record stay here so every old jump still lands.
    const statementsHtml = (p.promises && p.promises.length) ? (function(){
      const _n = {};
      _pGroups.forEach(g => { _n[g.v] = (p.promises || []).filter(r => (r.verdict || 'pending') === g.v).length; });
      const _tally = _pGroups.filter(g => _n[g.v]).map(g => _n[g.v] + ' ' + g.label.toLowerCase()).join(' \u00b7 ');
      return `<div class="modal-section pdxwa-stmts" id="pdxsec-statements">
        <span id="pdxsec-score" class="pdx-nav-anchor" aria-hidden="true"></span>
        <span id="pdxsec-record" class="pdx-nav-anchor" aria-hidden="true"></span>
        <!--PDXSP:lid id="wa-stmts" label="Statements checked against the record \u00b7 ${_tally}" defer-->
        <p class="modal-section-sub">Each statement was checked against the official record and marked kept, broken or still pending, with its source. Kept and broken ones can feed the Word vs Action number above. Pending ones are not counted.</p>
        ${promiseFilterBar}
        <div id="pdx-promise-status" class="pdx-pfilter-status" style="display:none;">
          <span>Showing <b id="pdx-promise-status-label">all statements</b></span>
          <button type="button" class="pdx-pfilter-reset" onclick="window.pdxFilterPromises('all')">\u21ba Show all statements</button>
        </div>
        <div class="pdx-pl-box">
          <div id="pdx-promise-list">${promiseRows}</div>
          <div id="pdx-promise-empty" style="display:none;padding:1.1rem;color:#7596c0;font-size:0.8rem;text-align:center;">No statements checked yet.</div>
        </div>
        <!--PDXSP:/lid-->
      </div>`;
    })() : '';
    // Word vs Action reads this when it builds its section (and again on a repaint).
    window._pdxStatements = { pid: id, html: statementsHtml };

    // Stats summary bar
    const keptCount  = (p.promises||[]).filter(r=>r.verdict==='kept').length;
    const brokenCount = (p.promises||[]).filter(r=>r.verdict==='broken').length;
    const pendingAct = (p.promises||[]).filter(r=>r.verdict==='pending').length;

    // Thin / early-stage profile detection — when a politician has no published
    // score, no resolved promises, and no detailed promise list, the profile
    // would otherwise render as a stack of empty placeholders that reads as
    // broken. We instead surface a single honest notice up top and let the
    // stated-positions sections below carry the rest.
    const _pbThin = p.promiseBreakdown || {};
    const _pbThinTotal = (_pbThin.kept||0) + (_pbThin.compromise||0) + (_pbThin.broken||0) + (_pbThin.pending||0);
    const _resolvedCount = (keptCount || p.kept || 0) + (brokenCount || p.broken || 0);
    // Thin when there is no scorable record yet (no published score and nothing
    // resolved). A score-less profile that carries only a few pending pledges still
    // counts — the notice explains the gap while the pending items list below it.
    //
    // THE FORMAL RECORD IS PART OF "IS THIS THIN", and leaving it out was a lie
    // with a large audience. All three counters above read pledge columns and
    // the Word-vs-Action score, and both of those are empty on a Utah
    // legislator whose file holds ninety sourced roll calls and committee
    // votes: chew_h68 arrived here with scoreNum null, nothing resolved and no
    // breakdown, so this profile printed "Early in term — limited record" over
    // the deepest formal record in the product. A file with a sourced formal
    // act on it is not thin, whatever the pledge columns say about it.
    //
    // Two readers, cheapest first: the generated index (PDXFormalIndex — the
    // same count the publication floor's third door asks, readable at render
    // time with no fetch), then the live record for the case where
    // /api/voting-record has already landed and holds rows the index has not
    // been regenerated for. Either one is proof; neither is a number that
    // reaches the page.
    const _formalOnFile = (function () {
      try {
        const FX = window.PDXFormalIndex;
        if (FX && typeof FX.has === 'function' && FX.has(id)) return true;
        const VR = window.PDXVotingRecord;
        const recs = (VR && typeof VR.memberRecords === 'function') ? VR.memberRecords(id) : null;
        return !!(recs && recs.length);
      } catch (e) { return false; }
    })();
    const _isThinProfile = scoreNum === null && _resolvedCount === 0 && _pbThinTotal === 0 && !_formalOnFile;
    // _formalOnFile answers "may this profile print a thin-record story", where a
    // missing index costs nothing more than the behaviour we already shipped.
    // Saying "no formal record on file" out loud is the opposite: it is a claim,
    // and a claim needs the index to actually be there to have made it. Absent
    // index → we do not know → we do not say.
    const _formalKnownEmpty = (function () {
      try {
        const FX = window.PDXFormalIndex;
        if (!FX || typeof FX.has !== 'function') return false;
        return !_formalOnFile;
      } catch (e) { return false; }
    })();
    const _statusMode = (typeof window._pdxOfficeStatus === 'function') ? window._pdxOfficeStatus(p) : 'office';
    const _is2026 = (typeof window._pdx2026Candidate === 'function') && window._pdx2026Candidate(p);
    const _isChallenger = _statusMode === 'candidate' || /candidat|challenger|nominee|running/i.test(((p.office||'') + ' ' + (p.state||'')));
    // TENURE, so the notice cannot invent a first term. This branch used to run
    // "Early in term — limited record" over anyone who was not a challenger,
    // which on a legislator seated in 2015 is not a gentler claim than a wrong
    // number — it is a wrong claim, and it is precisely the one a reader uses
    // to excuse an empty record ("give them time"). Three honest shapes
    // instead: a former officeholder's record is archived, not early; a genuine
    // first-termer keeps the sentence that was written for them; and everyone
    // else is untested, which is a statement about our documentation and says
    // so.
    const _tenure = (typeof window._pdxTenure === 'function') ? window._pdxTenure(p) : null;
    const _tenureYears = (_tenure && isFinite(_tenure.years)) ? Number(_tenure.years) : null;
    const _formerHolder = !!(_tenure && _tenure.current === false);
    // No tenure data at all falls to the early-in-term wording, because that is
    // where an unknown start date has always landed and this pass is not the
    // place to start guessing at seats we have no dates for.
    const _reallyEarly = !_formerHolder && (_tenureYears === null || _tenureYears < 2);
    const _sinceTxt = (_tenure && _tenure.start && _tenure.start.year) ? String(_tenure.start.year) : '';
    // The reviewed one-line reason, where a human has actually looked at the
    // file (db/vr-utah-empty-file-notes.json, via the generated index).
    // Preferred over anything composed here: it is sourced and it is specific.
    const _emptyWhyLine = (function () {
      try {
        const FX = window.PDXFormalIndex;
        const n = (FX && typeof FX.emptyNote === 'function') ? FX.emptyNote(id) : null;
        return (n && n.note) ? String(n.note) : '';
      } catch (e) { return ''; }
    })();
    const _thinTitle = _isChallenger
      ? (_is2026 ? '2026 Candidate — no voting record yet' : 'Candidate — no voting record yet')
      : _formerHolder
        ? 'Former officeholder — no record on file'
        : _reallyEarly
          ? 'Early in term — limited record'
          : 'Limited record — nothing tested against a vote yet';
    const _onTeamAlready = (typeof _myPoliticians !== 'undefined' && _myPoliticians && _myPoliticians.has(id));
    // THE FALLBACK'S BUTTON PAIR IS RETIRED. It offered 🎯 Compare on the issues
    // and ★ Add to my team, the same two actions the sticky rail and the roster
    // card already carry, and the same pair the limited-record card carried until
    // this pass took it out of there for the same reason. This notice only renders
    // when the card itself fails, so the two had to move together or the fallback
    // would have been the louder of the two. What is left is the sentence that
    // says what a reader can still do without a record — no button row, no third
    // offer of a control that is two taps away in the chrome.
    const _thinNext =
      '<div class="ptn-next">' +
        '<p class="ptn-text" style="margin-top:0;font-size:0.74rem;">No tracked promises yet — but you can still ' +
          '<strong style="color:#c4b5fd;">compare ' + (p.name ? p.name.split(' ')[0] : 'them') + ' on the issues you care about</strong> with the Alignment Tool, or ' +
          '<strong style="color:#fbbf24;">' + (_onTeamAlready ? 'keep them on your team' : 'add them to your team and check back later') + '</strong> as the record fills in.</p>' +
      '</div>';
    const thinNotice = _isThinProfile ? (
      '<div class="profile-thin-notice">' +
        '<div class="ptn-icon">' + (_isChallenger ? '🗳️' : '🌱') + '</div>' +
        '<div class="ptn-body">' +
          '<div class="ptn-title">' + _thinTitle + '<span class="ptn-pill">◷ Monitoring</span></div>' +
          '<p class="ptn-text">' + (_isChallenger
            ? ('This politician is running as a ' + (_is2026 ? '2026 challenger' : 'challenger') + ' and does not yet have a legislative voting record in this office, so there is nothing to score yet. We are tracking their stated positions now and will log kept-and-broken promises as the race develops.')
            : _formerHolder
              ? ((_emptyWhyLine || 'This is an archived record, and PolitiDex holds no formal act for it.') + ' Nothing on this page has been tested against a vote, so there is nothing to score — a note about what we hold, not a finding about them.')
              : _reallyEarly
                ? 'Early in their first term, this official does not yet have enough of a record to score fairly. We are tracking their stated positions now and will log kept-and-broken promises as their record develops.'
                : ((_emptyWhyLine || 'PolitiDex holds no formal act for this file, so none of their word has been tested against a vote yet.') + (_sinceTxt ? (' They have held this office since ' + _sinceTxt + ', so this is a gap in our documentation') : ' This is a gap in our documentation') + ' — not a new officeholder with nothing behind them, and not a finding about them.')) + '</p>' +
          // ↑ NOT ↓. This notice mounts at the FOOT of the verdict stage now, under
          // 🌳 All Issues by Topic — the positions it used to promise "below" are
          // above the reader by the time they get here.
          '<div class="ptn-hint">↑ ' + (window._pdxKeyIssues(p).length ? 'Their issues are grouped by topic in 🌳 All Issues by Topic above' : 'Their stated positions are grouped by topic in 🌳 All Issues by Topic above') + '</div>' +
          _thinNext +
        '</div>' +
      '</div>'
    ) : '';

    // The limited-record card — supersedes the bare thin notice on low-data
    // profiles with the four things nothing else on the page can derive: why the
    // record is thin, where the positions are browsed, what an alignment match
    // rests on without a voting record behind it, and what is being gathered.
    // Returns '' for a full record (or on error), so the template cleanly falls
    // back to thinNotice. Both mount at the foot of the verdict stage.
    const candidateSnapshot = (typeof window._renderCandidateSnapshot === 'function')
      ? window._renderCandidateSnapshot(id, p, { isThin: _isThinProfile })
      : '';
    // Record whether the cohesive Candidate Snapshot actually rendered on THIS
    // profile, so downstream sections (e.g. the Key Issue Stances "Limited Record"
    // panel) only cross-reference it when it is really there — never pointing a
    // visitor at a section that isn't present on a limited-but-scored officeholder.
    window._pdxSnapshotShownId = candidateSnapshot ? id : null;

    // Extra sections
    let extraSections = '';
    for (const sec of (p.sections || [])) {
      if (sec.type === 'alert') {
        const rows = (sec.content || []).map(c => `
          <div style="margin-bottom:1rem;">
            <div style="font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:0.7rem;letter-spacing:0.1em;text-transform:uppercase;color:#fb923c;margin-bottom:0.3rem;">${c.heading}</div>
            <p style="font-size:0.82rem;color:rgba(254,215,170,0.85);line-height:1.6;">${c.text}</p>
          </div>`).join('');
        extraSections += `
          <div class="modal-section">
            <div class="modal-section-title" style="color:#fb923c;">${sec.label || sec.title}</div>
            <div style="background:rgba(249,115,22,0.08);border:1px solid rgba(249,115,22,0.3);border-radius:0.875rem;overflow:hidden;">
              <div style="background:rgba(249,115,22,0.14);border-bottom:1px solid rgba(249,115,22,0.2);padding:0.6rem 1rem;">
                <span style="font-family:'Bebas Neue',sans-serif;font-size:0.95rem;letter-spacing:0.1em;color:#fb923c;">${sec.title}</span>
              </div>
              <div style="padding:1rem 1rem 0.5rem;">${rows}</div>
            </div>
          </div>`;
      } else if (sec.type === 'deepdive') {
        const ddId = 'dd-' + Math.random().toString(36).slice(2,8);
        const keptRows = (sec.promises || []).filter(r => r.verdict === 'kept');
        const brokenRows = (sec.promises || []).filter(r => r.verdict === 'broken');
        const pendingRows = (sec.promises || []).filter(r => r.verdict === 'pending');
        const renderDDRows = (rows, color, icon) => rows.map(r => `
          <div class="dd-promise-row">
            <div style="display:flex;align-items:flex-start;gap:0.6rem;">
              <div style="flex-shrink:0;margin-top:0.1rem;">
                <span style="display:inline-flex;align-items:center;gap:0.2rem;background:${color}22;border:1px solid ${color}44;color:${color};font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:0.55rem;letter-spacing:0.1em;text-transform:uppercase;padding:0.15rem 0.4rem;border-radius:999px;">${icon}</span>
              </div>
              <div style="flex:1;min-width:0;">
                <div style="font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:0.8rem;color:white;margin-bottom:0.15rem;">${r.title}</div>
                <div style="font-size:0.75rem;color:#9fb4d4;line-height:1.5;margin-bottom:${r.sources && r.sources.length ? '0.4rem' : '0'};">${r.detail}</div>
                ${r.sources && r.sources.length ? '<div style="display:flex;flex-wrap:wrap;gap:0.3rem;">' + r.sources.map(s => `<a href="${s.url}" target="_blank" rel="noopener" class="dd-source-chip">🔗 ${s.label}</a>`).join('') + '</div>' : ''}
                ${(typeof window._pdxSpotlightEngageHTML === 'function') ? window._pdxSpotlightEngageHTML(window._pdxVoteTargetId('promise', id, r.title), 'this promise') : ((typeof window._pdxVoteControlHTML === 'function') ? window._pdxVoteControlHTML(window._pdxVoteTargetId('promise', id, r.title), 'this promise') : '')}
              </div>
            </div>
          </div>`).join('');
        let ddContent = '';
        if (keptRows.length) ddContent += `<div style="padding:0.4rem 0.875rem 0.1rem;"><div style="font-family:'Barlow Condensed',sans-serif;font-size:0.6rem;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#4ade80;padding:0.4rem 0 0.3rem;">✓ Kept (${keptRows.length})</div></div>` + renderDDRows(keptRows, '#4ade80', '✓ Kept');
        if (brokenRows.length) ddContent += `<div style="padding:0.4rem 0.875rem 0.1rem;"><div style="font-family:'Barlow Condensed',sans-serif;font-size:0.6rem;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#f87171;padding:0.4rem 0 0.3rem;">✗ Broken (${brokenRows.length})</div></div>` + renderDDRows(brokenRows, '#f87171', '✗ Broken');
        if (pendingRows.length) ddContent += `<div style="padding:0.4rem 0.875rem 0.1rem;"><div style="font-family:'Barlow Condensed',sans-serif;font-size:0.6rem;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#f5c842;padding:0.4rem 0 0.3rem;">⏳ Pending (${pendingRows.length})</div></div>` + renderDDRows(pendingRows, '#f5c842', '⏳ Pending');
        extraSections += `
          <div class="modal-section">
            <button class="dd-toggle-btn" onclick="toggleDD('${ddId}')" id="btn-${ddId}">
              <div style="display:flex;align-items:center;gap:0.5rem;">
                <span style="font-family:'Bebas Neue',sans-serif;font-size:1rem;letter-spacing:0.1em;color:#9fb4d4;">📂 ${sec.title || 'Deep Dive — Evidence & Sources'}</span>
                <span style="font-family:'Barlow Condensed',sans-serif;font-size:0.6rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;background:rgba(159,180,212,0.12);border:1px solid rgba(159,180,212,0.2);color:#7596c0;padding:0.1rem 0.4rem;border-radius:999px;">${(sec.promises||[]).length} entries · ${(sec.sources_count||0)} sources</span>
              </div>
              <svg class="dd-chevron w-4 h-4 text-steel-400" fill="none" stroke="#7596c0" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>
            </button>
            <div class="dd-body" id="${ddId}">
              <div class="dd-inner">${ddContent}</div>
            </div>
          </div>`;
      } else if (sec.type === 'info') {
        const borderColor = sec.color === 'gold' ? 'rgba(245,200,66,0.3)' : 'rgba(159,180,212,0.2)';
        const bgColor = sec.color === 'gold' ? 'rgba(245,200,66,0.07)' : 'rgba(30,53,96,0.4)';
        const textColor = sec.color === 'gold' ? '#f5c842' : '#9fb4d4';
        extraSections += `
          <div class="modal-section">
            <div style="background:${bgColor};border:1px solid ${borderColor};border-radius:0.75rem;padding:1rem;">
              <div style="font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:0.7rem;letter-spacing:0.1em;text-transform:uppercase;color:${textColor};margin-bottom:0.4rem;">${sec.title}</div>
              <p style="font-size:0.82rem;color:#9fb4d4;line-height:1.6;">${sec.text}</p>
            </div>
          </div>`;
      }
    }

    // ── Quick-jump nav data ─────────────────────────────────────────────
    // A glanceable "map" of the profile: one pill per major section, each
    // carrying a live summary and smooth-scrolling to its section. Built here
    // from the same figures the sections render, so a pill never disagrees
    // with the content below, and self-gating — a section with nothing to show
    // contributes no pill (the whole rail hides if fewer than two survive).
    // One receipt count for the 🔗 pill and the 🕑 Activity fallback, from the same
    // helper the live repaint reads — see window._pdxNavEvidenceCount.
    const _navEvidenceCount = window._pdxNavEvidenceCount(id, p);

    // NO "UPDATED <n> AGO". The Activity pill and footer used to print a relative
    // time off the newest DATED item on file — the day a vote was cast or a
    // source was published — which is not when this file last changed, so a
    // file maintained this week read "Updated 4mo ago". There is no honest
    // last-change stamp to print in its place, so the claim is gone and the pill
    // states what is tracked instead.
    const _navActivityHas = !!((p.promises && p.promises.length) || _navEvidenceCount || window._pdxKeyIssues(p).length);
    const _navActivityVal = (p.promises && p.promises.length) ? (p.promises.length + ' tracked')
      : (_navEvidenceCount ? (_navEvidenceCount + ' receipts') : 'View');

    const _navItems = [];
    // The pushes below are written in reading order, but that is a courtesy to the
    // reviewer, not the source of truth any more. PDXProfileSpine.railOrder() sorts
    // this list by the stage each destination lives in, and _pdxInitProfileNav then
    // sorts what it finds by real document position — so the rail cannot disagree
    // with the page even if a push is added in the wrong place, and the active pill
    // can only move forwards as the reader scrolls down.
    //
    // Deriving it also settled an argument the hand-maintained order was getting
    // wrong: pills go where they SEND you, not where they were typed. That is why
    // the Record pill now aims at pdxsec-official-record — the one formal-record
    // lane — instead of at a pledge drawer at the foot of the page.
    //
    // ⚖️ Word vs Action — the primary read, so it leads the rail, and now leads the
    // page too. Value is the weighted percentage when the record clears the
    // fail-closed floors, and the honest state ("Checking…" / "Thin record") when it
    // does not — never a bare number standing in for one. Self-gating: no pill when
    // no word is on file.
    // EVERY FIGURE BELOW COMES FROM window._pdxNavChips, and it is the same call the
    // warm repaint makes — so a pill's build-time value and its repainted value are
    // the same derivation, not two copies of it. `live` is the key the repaint writes
    // back into; a pill without one is a static destination (no figure to keep up).
    const _navChips = window._pdxNavChips(id, p);
    // 🏛 The record — the compact formal summary, and the first destination on the
    // page, so it is the first pill. Pushed ahead of ⚖️ because the standout stage
    // is ahead of the verdict stage; railOrder would put it there anyway, and the
    // push order is written to agree with the derivation rather than to test it.
    // Self-gating through the chip: no chip, no pill, and the chip is absent
    // exactly when the strip does not mount.
    if (_navChips.standout) {
      _navItems.push({ target: 'pdxsec-standout', icon: '🏛', label: 'The record',
        live: 'standout', value: _navChips.standout.value,
        color: _navChips.standout.color, note: _navChips.standout.note,
        pending: _navChips.standout.pending });
    }
    // 🌳 By topic — the browse gateway, and the reason this pass exists. It is the
    // one surface a reader explores the record issue by issue from, so it gets a
    // rail entry of its own rather than being something you find by scrolling past
    // the score. Second, because the explore stage is second.
    if (_navChips.topics) {
      _navItems.push({ target: 'pdxsec-stancetree', icon: '🌳', label: 'By topic',
        live: 'topics', value: _navChips.topics.value,
        color: _navChips.topics.color, note: _navChips.topics.note,
        pending: _navChips.topics.pending });
    }
    if (_navChips.wordaction) {
      _navItems.push({ target: 'pdxsec-wordaction', icon: '⚖️', label: 'Word vs Action',
        live: 'wordaction', value: _navChips.wordaction.value,
        color: _navChips.wordaction.color, note: _navChips.wordaction.note,
        pending: _navChips.wordaction.pending });
    }
    // 🎯 Positions — number of tracked key issues, and the doorway to 🧭 Stances &
    // Connections, which now opens that stage. Pushed SECOND, because the signature
    // stage sits second on the page under the locked reading order: the verdict,
    // then what they stand for, then the record that tests it. The push order here
    // IS the rail order.
    if (_navChips.positions) {
      _navItems.push({ target: (_navChips.positions.stated ? 'pdxsec-stated' : 'pdxsec-positions'), icon: '🎯', label: 'Positions',
        live: 'positions', value: _navChips.positions.value, color: _navChips.positions.color,
        note: _navChips.positions.note, pending: _navChips.positions.pending });
    }
    // 🏛️ / ✒️ Official Record — the one formal-record lane, and until this pass the
    // one section on the profile with no pill at all. The rail carried "Promises",
    // "Record" and "Enactments" instead: two pledge counts and an executive count,
    // three entries for what is now a single spine. Office-aware label, count only —
    // the rail carries exactly one percentage (the ⚖️ pill leading it).
    try {
      const _isExecPid = !!(window.PDXExecRecord && typeof window.PDXExecRecord.eligible === 'function' && window.PDXExecRecord.eligible(id));
      if (_navChips.record) {
        _navItems.push({
          target: 'pdxsec-official-record', icon: _isExecPid ? '✒️' : '🏛️',
          label: 'Record', live: 'record',
          value: _navChips.record.value, color: _navChips.record.color,
          note: _navChips.record.note, pending: _navChips.record.pending
        });
      }
    } catch (e) {}
    // 🔥 Flashpoints — the heat-only block, shown only when at least one sourced
    // contradiction / broken promise / flagged event is on record. Fourth in the
    // rail because the tension stage is fourth on the page, behind the record it is
    // contesting.
    try {
      if (typeof window._pdxControversyCount === 'function') {
        const _navCtv = window._pdxControversyCount(id, p);
        if (_navCtv > 0) {
          _navItems.push({ target: 'pdxsec-controversies', icon: '🔥', label: 'Flashpoints', value: _navCtv + ' Flashpoint' + (_navCtv === 1 ? '' : 's'), color: '#f87171' });
        }
      }
    } catch (e) {}
    // 🤝 PROMISES PILL RETIRED. The rail carried "Promises · 6K · 6B · 2P" here —
    // a second scoreboard in the header strip, sitting one pill away from the ⚖️
    // percentage and reading as a rival tally of the same politician. It had
    // already been cut from two pills to one; this pass cuts it to none. The
    // pledge ledger is reachable from the ⚖️ Word vs Action feeds list, which is
    // the honest doorway to it: an input to the score, opened from the score.
    // Evidence — total receipts/sources/clips gathered. The shared proof layer.
    if (_navChips.evidence) {
      _navItems.push({ target: 'pdxsec-evidence', icon: '🔗', label: 'Evidence',
        live: 'evidence', value: _navChips.evidence.value, color: _navChips.evidence.color,
        note: _navChips.evidence.note, pending: _navChips.evidence.pending });
    }
    // Funding — who bankrolls them, shown only when a filing record is on file.
    // Pushed before Match: money is its own lens and sits above the alignment tail
    // in the locked reading order, so the rail says the same thing the page does.
    try {
      if (typeof window._pdxFunding === 'function') {
        const _navFund = window._pdxFunding(id);
        if (_navFund) {
          // The rail's funding dot is the money gold in every case. It used to
          // switch on `character.kind` — mint for grassroots, red for big-money,
          // amber for mixed — which put a three-colour verdict on donor mix into
          // the one component that shows every section of the page at once, right
          // beside dots that really are graded reads. The rail's job here is
          // wayfinding: gold says "the money section is down there". What the
          // filing says stays in the section, in words and figures.
          const _fc = '#c9992f';
          const _fi = (_navFund.character && _navFund.character.icon) || '💰';
          _navItems.push({ target: 'pdxsec-funding', icon: _fi, label: 'Funding', value: _navFund.raisedFmt, color: _fc });
        }
      }
    } catch (e) {}
    // Match — the visitor's personal alignment %, when they've set it up.
    try {
      const _navHasIssues = (typeof _alignIssues !== 'undefined' && _alignIssues && _alignIssues.size > 0);
      if (_navHasIssues && typeof _calcAlignmentScore === 'function') {
        const _navMatch = _calcAlignmentScore(id);
        if (_navMatch !== null && _navMatch !== undefined) {
          const _mc = _navMatch >= 70 ? '#4ade80' : _navMatch >= 50 ? '#f5c842' : '#f87171';
          _navItems.push({ target: 'pdxsec-match', icon: '🤝', label: 'Match', value: _navMatch + '% Match', color: _mc });
        }
      }
    } catch (e) {}
    // Activity — freshness / how much is tracked.
    if (_navActivityHas) {
      _navItems.push({ target: 'pdxsec-activity', icon: '🕑', label: 'Activity', value: _navActivityVal, color: '#9fb4d4' });
    }

    // The rail order is the spine order. Sorting here rather than trusting the push
    // sequence means the one place the profile records its top-to-bottom shape —
    // STAGES, plus the anchor registry beside it — is also the place that decides
    // the rail. A missing spine is not a reason to lose the rail, so an unsorted
    // list is the fallback.
    const _navOrdered = (window.PDXProfileSpine && typeof window.PDXProfileSpine.railOrder === 'function')
      ? window.PDXProfileSpine.railOrder(_navItems)
      : _navItems;

    // A single pill isn't a "map" — the jump chips need at least two of their own.
    // ── TERM AND STATUS, AS CHIPS AT THE FRONT OF THE ROW ─────────────────────
    // Two facts about the person rather than sections of the file, so they lead
    // the row and jump nowhere: no data-target, so the scroll-spy never lights
    // them and the order sync keeps them in front. Same skin as the jump chips.
    //   Term   — window._pdxReportTerm: "No formal term yet" for a candidate with
    //            no service, "1 term · 2025–present" for anyone who has served;
    //            the hover is the full tenure sentence from window._pdxTenure.
    //   Status — the badge beside the name's own wording (PDXStatus.label), so
    //            the two can never disagree.
    const _navFacts = [];
    const _navAttr = function (v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); };
    try {
      const _tm = (typeof window._pdxReportTerm === 'function') ? window._pdxReportTerm(p) : null;
      if (_tm && _tm.text) {
        _navFacts.push({ key: 'term', icon: '🗓️', label: 'Term', value: _tm.text, color: '#cbd9ec',
          title: _tm.title || 'No term in office on file — this person has not yet served in the seat.' });
      }
    } catch (e) {}
    try {
      const PS = window.PDXStatus;
      if (PS && typeof PS.label === 'function') {
        const _st = PS.state(PS.resolve(p)) || {};
        const _sl = PS.label(p);
        if (_sl) _navFacts.push({ key: 'status', icon: _st.ico || '•', label: 'Status', value: _sl,
          color: _st.fg || '#cbd9ec', title: 'Status: ' + _sl });
      }
    } catch (e) {}
    const _navFactsHtml = _navFacts.map(function (f) {
      return '<span class="pdx-pnav-pill pdx-pnav-fact" data-pdxnav-fact="' + f.key + '" ' +
        'title="' + _navAttr(f.title) + '">' +
        '<span class="pdx-pnav-ico" aria-hidden="true">' + f.icon + '</span>' +
        '<span class="pdx-pnav-txt">' +
          '<span class="pdx-pnav-label">' + f.label + '</span>' +
          '<span class="pdx-pnav-val" style="color:' + f.color + ';">' + _navAttr(f.value) + '</span>' +
        '</span>' +
      '</span>';
    }).join('');

    // The chip row, at the top of the file directly under the seat line. It
    // renders whenever it has the jump chips (two or more — one is not a map) or
    // the Term / Status facts, which every person file carries.
    // ── THE LEAD ROW, AND EVERYTHING ELSE BEHIND ONE TAP ─────────────────────
    // Thirteen-odd 44px pills wrapped to three or four rows and pushed the formal
    // record and the biography below the fold. The letterhead now leads with the
    // three glance figures — 💰 Funding, 🕑 Activity, ⚖️ Word vs Action — on one
    // compact row, and every other jump (Term, Status, By topic, Positions, Record,
    // Evidence, Votes, …) follows as always-visible chips in the same skin — no
    // collapse control. All of them
    // stay inside #pdx-profile-nav, so the live repaint and the scroll-spy reach
    // them exactly as before; only the track's own pills are re-sorted.
    const _NAV_LEAD_ORDER = ['pdxsec-funding', 'pdxsec-activity', 'pdxsec-wordaction'];
    const _navLead = _NAV_LEAD_ORDER.map(function (t) {
      return _navOrdered.filter(function (n) { return n.target === t; })[0];
    }).filter(Boolean);
    const _navRest = _navOrdered.filter(function (n) { return _NAV_LEAD_ORDER.indexOf(n.target) === -1; });
    // ── TWO LINES, NOT ONE WRAPPING ROW ──────────────────────────────────────
    // 💰 Funding and 🕑 Activity are short figures and sit side by side right of
    // the photo; ⚖️ Word vs Action carries a percentage AND a verdict word, so it
    // gets the next line to itself at the letterhead's full width (.pdx-pnav-wva,
    // laid out in app.css). Same pills, same order, same #pdx-profile-nav.
    const _navLeadPair = _navLead.filter(function (n) { return n.target !== 'pdxsec-wordaction'; });
    const _navLeadWva = _navLead.filter(function (n) { return n.target === 'pdxsec-wordaction'; })[0] || null;
    // THE SLOT IS RESERVED EVEN WHEN THE FIRST READ HAD NOTHING TO SAY. The
    // letterhead is built once, often before the stance tables or the engine have
    // anything for this person, and the live repaint below never adds a pill. So
    // a file whose Word vs Action read only becomes available a moment later
    // (the roll-call record landing is the usual case) used to keep no pill at
    // all. A hidden, empty slot costs nothing and lets window._pdxNavLive show
    // the pill the moment _pdxNavChips has a figure for it. No figure ever
    // arrives → the slot stays hidden and the file omits the pill, as before.
    const _navWvaSlot = (!_navLeadWva && window.PDXWordAction && typeof window.PDXWordAction.read === 'function')
      ? '<button type="button" class="pdx-pnav-pill" data-target="pdxsec-wordaction" hidden ' +
          'data-pdxnav-live="wordaction" data-pdxnav-label="Word vs Action" data-pdxnav-slot="1" ' +
          'aria-label="Word vs Action" ' +
          'onclick="window._pdxNavJump && window._pdxNavJump(\'pdxsec-wordaction\', this)">' +
          '<span class="pdx-pnav-ico" aria-hidden="true">⚖️</span>' +
          '<span class="pdx-pnav-txt"><span class="pdx-pnav-label">Word vs Action</span></span>' +
        '</button>'
      : '';
    const _navPillHtml = function (n) {
              // `data-pdxnav-live` is the handle the warm repaint writes through, and
              // `data-pdxnav-label` is what it rebuilds the accessible name from. A
              // pending pill is marked as data so the skin can say it is still
              // reading rather than looking like a settled figure.
              return '<button type="button" class="pdx-pnav-pill" data-target="' + n.target + '" ' +
                (n.live ? 'data-pdxnav-live="' + n.live + '" data-pdxnav-label="' + n.label + '" ' : '') +
                ((n.live === 'topics' || n.live === 'record') && n.note ? 'data-pdxnav-note="' + _pdxHyEsc(n.note) + '" ' : '') +
                (n.pending ? 'data-pdxnav-pending="1" ' : '') +
                'aria-label="' + window._pdxNavChipAria(n.label, n.value, n.note) + '" ' +
                'onclick="window._pdxNavJump && window._pdxNavJump(\'' + n.target + '\', this)">' +
                '<span class="pdx-pnav-ico" aria-hidden="true">' + n.icon + '</span>' +
                '<span class="pdx-pnav-txt">' +
                  '<span class="pdx-pnav-label">' + n.label + '</span>' +
                  '<span class="pdx-pnav-val" style="color:' + n.color + ';">' + n.value + '</span>' +
                '</span>' +
              '</button>';
    };
    const _navBar = (_navOrdered.length >= 2 || _navFacts.length)
      ? '<nav id="pdx-profile-nav" class="pdx-pnav" data-pdxnav-pid="' + id +
          '" aria-label="Jump to a section of this profile">' +
          (_navLeadPair.length ? '<div class="pdx-pnav-lead">' + _navLeadPair.map(_navPillHtml).join('') + '</div>' : '') +
          ((_navLeadWva || _navWvaSlot)
            ? '<div class="pdx-pnav-wva">' + (_navLeadWva ? _navPillHtml(_navLeadWva) : _navWvaSlot) + '</div>' : '') +
          ((_navFacts.length || _navRest.length)
            ? '<div class="pdx-pnav-track">' + _navFactsHtml + _navRest.map(_navPillHtml).join('') + '</div>' : '') +
        '</nav>'
      : '';

    // ── THE IDENTITY STRIP MAY NOT CALL A LOADING FILE EMPTY ──────────────────
    // Two of the chips in .profile-meta are claims about how much record is on
    // file, and neither of them was reading the record. The depth badge
    // (📋 Limited Record / 🌱 Early in Term) is computed by _pdxRecordDepth from
    // the pledge columns and a score, never a vote; the monitoring chip's
    // "◷ No voting record yet" comes off the pledge state the same way. So on a
    // cold /p/chew_h68 the letterhead printed BOTH of them two lines under the
    // name — and then the brief directly below painted 44 issues, 83 acts, 8
    // characterised. A member whose ledger happens to be empty and whose roll call
    // is one of the deepest we hold was introduced as a person with nothing on
    // file, above the record that disproved it.
    //
    // A PACK IN FLIGHT IS NOT AN EMPTY FILE, AND A DEEP FILE IS NEVER ONE. Three
    // states, in the order they can be answered, every one of them from logic that
    // already exists on the page:
    //
    //   'deep'    — PDXWordAction.formalKnown() === 'deep' (formal-index.js counts
    //               sourced acts for this pid), or a live record has landed with
    //               rows on it. The index is a static file parsed before any fetch
    //               starts, so on chew_h68 this is answerable at FIRST PAINT: the
    //               absence wording never renders at all, rather than rendering and
    //               being retracted. Both record claims stand down for good.
    //   'waiting' — the index cannot speak for this pid (federal members, anyone
    //               the generator never reviewed) and the lane's request is still
    //               outstanding, per PDXConsistency.recordSettled. One chip, and it
    //               says the lane is arriving. No verdict, no depth badge — a
    //               "Limited Record" pill during flight is the same wrong claim in
    //               a smaller font.
    //   'settled' — asked and answered (with rows, empty, or failed), or a
    //               hand-reviewed empty note, or there is no fetcher to wait on.
    //               The shipped wording prints exactly as it always has, which is
    //               what keeps a Knotts-class file saying no record.
    //
    // NO SECOND LOADING FLAG. formalKnown() is the brief's own three-valued read,
    // now exported rather than re-derived; recordSettled() is the same "is the wait
    // over" predicate the pending row model and the hero showcase already gate on,
    // and it is bounded by the warm queue's 9s deadline so this cannot spin. The
    // only thing composed here is which of the existing chips is allowed to speak.
    const _recChipState = function () {
      var known = '';
      try {
        var WA = window.PDXWordAction;
        if (WA && typeof WA.formalKnown === 'function') known = WA.formalKnown(id) || '';
      } catch (e) { known = ''; }
      if (known === 'deep') return 'deep';
      // A landed record is proof of the same thing the index asserts, and it is the
      // only proof available for the lanes the index does not cover. Read before
      // the reviewed-empty note deliberately: material in hand outranks a note
      // about material we did not have.
      try {
        var VR = window.PDXVotingRecord;
        var recs = (VR && typeof VR.memberRecords === 'function') ? VR.memberRecords(id) : null;
        if (recs && recs.length) return 'deep';
      } catch (e) {}
      // A reviewed empty file has nothing outstanding to wait for — a human has
      // already looked. Making it wait would put "Record loading" over the one kind
      // of file we can honestly call empty. Same precedence briefAbsenceCopy() uses.
      if (known === 'empty') return 'settled';
      var settled = true;
      try {
        var CS = window.PDXConsistency;
        if (CS && typeof CS.recordSettled === 'function') settled = !!CS.recordSettled(id);
      } catch (e) { settled = true; }
      return settled ? 'settled' : 'waiting';
    };
    const _recChipsHtml = function () {
      var st = _recChipState();
      // THE LOADING CHIP IS A SUBSTITUTE, NOT AN ADDITION. It stands in for a claim
      // this strip would otherwise have made about how much record is on file, and
      // only for that — so a profile that says nothing about its record when warm
      // says nothing about it while cold either, and /p/lee does not grow a chip it
      // never had just because a fetch is open. Declared here, beside the state read
      // it belongs to, and emitted at the bottom once both claims are known.
      var loading = '<span class="profile-status-monitoring pdx-rec-loading">◷ Record loading</span>';
      // The depth badge is a claim about the size of the file. On a file we know
      // holds a formal record it is simply false, whatever the pledge columns say,
      // so it does not render there. Everywhere else it is untouched — the badge
      // itself is shared with the browse cards, the ballot rows and the compare
      // table, and it keeps its behaviour on all of them.
      var depth = (st !== 'deep' && typeof window._pdxDepthBadge === 'function')
        ? (window._pdxDepthBadge(p) || '') : '';
      var mon = '', monAbsence = false;
      if (scoreNum === null && !_isThinProfile) {
        // AND THE COUNTS CHIP DOES NOT GET TO BE THE RECORD.
        //
        // This chip sits in the identity block, two lines under the name, where a
        // reader takes whatever it says as the summary of the file. On a profile
        // with a formal record under it that is fine: the pledge counts are one
        // tier of a larger read, and the read is right there. On a file where
        // PolitiDex holds no formal act at all, "10 kept · 5 broken of 15 resolved"
        // was the loudest thing on the page and it was standing exactly where the
        // record should have been — a ledger from another source, printed as though
        // we had tested this person against a vote. jknotts shipped that way.
        //
        // So when the formal record is knowably empty, the chip says the true thing
        // instead, and the counts keep their place further down inside the pledge
        // ledger, under their own label, where they are not pretending to be a
        // voting record.
        if (_formalKnownEmpty && (promiseState === 'counts' || promiseState === 'tracking')) {
          mon = '⊘ No formal record on file'; monAbsence = true;
        }
        // 'counts' is a record with a real, closed pledge ledger that simply is not
        // itemized. It must NOT wear "No voting record yet" — that chip was written
        // for a profile with nothing on file, and on a member with 27 kept and 8
        // broken it is plainly false. Say what is actually known.
        else if (promiseState === 'counts') mon = '🤝 ' + countsNote;
        else if (promiseState === 'tracking') mon = '⏳ ' + trackingNote;
        else { mon = '◷ No voting record yet'; monAbsence = true; }
        // Two of those four are statements about the formal record and two are
        // statements about the pledge ledger. Only the first pair has to stand down
        // on a deep file; the ledger is what it is either way.
        if (monAbsence && st === 'deep') mon = '';
      }
      var monSpan = mon ? ('<span class="profile-status-monitoring">' + mon + '</span>') : '';
      // The pledge-ledger chip is not a record claim and is not waiting on anything,
      // so while the lane is in flight it keeps its place beside the loading state
      // rather than being swallowed by it. Only the two absence claims are replaced.
      if (st === 'waiting') return ((depth || monAbsence) ? loading : '') + (monAbsence ? '' : monSpan);
      return depth + monSpan;
    };
    // Same host discipline as the word-action chip beside it, and for the same
    // reason: the letterhead is assembled while the roll-call request is still in
    // flight, so the loading state has to have somewhere to be replaced. The
    // events ARE word-action.js's HERO_REPAINT set, all four of them, so the
    // chips and the brief under them change on the same passes and cannot
    // disagree about whether the wait is over.
    //
    // 'pdx-record-noted' IS THE ONE THAT WAS MISSING, and its absence is the
    // reported defect stated as a subscription: the chip a screen up counts rows
    // out of PDXVotingRecord._records, _records is written by exactly one
    // function (noteMember), and noteMember is what dispatches this event. So the
    // only moment the strip's own claim can change is a moment it was not
    // listening for. On a cold /p/<pid> where nothing warms a lane —
    // identity-only members, a head prefetch adopted inside fetchMember — the
    // rows landed, the pill repainted to "68 Records", and this strip kept
    // "◷ No voting record yet" beside a letterhead that had already moved on.
    // Chip and letterhead disagreeing about one person in one frame is the bug;
    // one shared event set is the fix.
    //
    // AND BOTH IDS ON THE EVENT ARE ACCEPTED. 'pdx-record-noted' carries the id
    // the caller asked for AND the canonical id the rows are filed under, and
    // they differ for every aliased pid — the members whose record was hardest to
    // find. A strict detail.pid test dropped the repaint on exactly those. Same
    // two-sided match _bindAtlasLate makes, for the same reason.
    //
    // The listener removes itself once the host is gone — but only after the host
    // has been seen, because this arms from a setTimeout beside markup the caller
    // is still assembling, and unbinding on "not yet" is permanent deafness. One
    // reconciling call at the end covers the arrival that beat the subscription.
    const _bindRecChips = function (uid) {
      if (!window.addEventListener) return;
      var evs = ['pdx-consistency-warm', 'pdx-voting-warm', 'pdx-brief-timeout',
        'pdx-record-noted'];
      var seen = false;
      var h = function (ev) {
        var host = document.querySelector('[data-pdx-recchips="' + uid + '"]');
        if (!host) { if (seen) evs.forEach(function (n) { window.removeEventListener(n, h); }); return; }
        seen = true;
        if (ev && ev.detail && ev.detail.pid && ev.detail.canon &&
            String(ev.detail.pid) !== String(id) && String(ev.detail.canon) !== String(id)) return;
        if (ev && ev.detail && ev.detail.pid && !ev.detail.canon &&
            String(ev.detail.pid) !== String(id)) return;
        try { host.innerHTML = _recChipsHtml(); } catch (e) {}
      };
      evs.forEach(function (n) { window.addEventListener(n, h); });
      try { setTimeout(function () { h(null); }, 0); } catch (e) {}
    };
    const _recChipsMount = function () {
      var uid = ('recchips-' + String(id) + '-' + Date.now()).replace(/[^A-Za-z0-9_-]/g, '');
      var html = _recChipsHtml();
      // If this chip is going to say the lane is arriving, the lane has to actually
      // have been asked, or "Record loading" is a promise nobody is keeping.
      // PDXConsistency.warm is the shared queue every pending row already uses —
      // one attempt per member, four in flight, and a 9s deadline that converts no
      // answer into an answer — which is what bounds the wait this chip announces.
      // Asked here rather than off the state, so we warm exactly when we printed the
      // promise and never for a strip that is saying nothing.
      try {
        var CS = window.PDXConsistency;
        if (CS && typeof CS.warm === 'function' && html.indexOf('pdx-rec-loading') !== -1) CS.warm(id);
      } catch (e) {}
      try { setTimeout(function () { _bindRecChips(uid); }, 0); } catch (e) {}
      return '<span class="profile-rec-chips" data-pdx-recchips="' + uid + '">' + html + '</span>';
    };

    // ── 🏛 THE FLAT FORMAL LIST'S LATE HOST ───────────────────────────────────
    // Its gate (FPI.count(id) >= 8) is a question about a read that has usually
    // not happened at first paint. `_atlasLateHost` is what the gate returns
    // INSTEAD of '' when the file demonstrably has a record — memberRecords rows
    // in memory, or acts on the shipped static index — so the block has somewhere
    // to appear once the read lands. Neither test is a stance ledger: the
    // identity-only members this pass is about carry no stated positions at all,
    // and coverage.scorable is asked nowhere here.
    const _atlasExpected = function () {
      try {
        var VR = window.PDXVotingRecord;
        var rows = (VR && typeof VR.memberRecords === 'function') ? VR.memberRecords(id) : null;
        if (rows && rows.length) return true;
      } catch (e) {}
      try {
        var FX = window.PDXFormalIndex;
        if (FX && typeof FX.has === 'function' && FX.has(id)) return true;
      } catch (e) {}
      return false;
    };
    // Re-render THE SAME BLOCK, gate included, into the host. The renderer is
    // passed in by the block itself so there is one copy of that markup and one
    // copy of that gate; a second implementation here is how two surfaces come to
    // disagree about how many rows are on file.
    const _bindAtlasLate = function (uid, render) {
      if (!window.addEventListener) return;
      var evs = ['pdx-consistency-warm', 'pdx-voting-warm', 'pdx-record-noted'];
      var seen = false;
      var h = function (ev) {
        var host = document.querySelector('[data-pdx-atlas-late="' + uid + '"]');
        // Not in the document yet is not the same as gone: this arms from a
        // setTimeout beside markup the caller is still assembling.
        if (!host) { if (seen) evs.forEach(function (n) { window.removeEventListener(n, h); }); return; }
        seen = true;
        if (ev && ev.detail && ev.detail.pid && ev.detail.canon &&
            String(ev.detail.pid) !== String(id) && String(ev.detail.canon) !== String(id)) return;
        if (ev && ev.detail && ev.detail.pid && !ev.detail.canon &&
            String(ev.detail.pid) !== String(id)) return;
        var html = '';
        try { html = render(false) || ''; } catch (e) { html = ''; }
        // Only ever fill; never blank a block that is already on screen, and stop
        // listening once it is, because the gate cannot un-pass.
        if (html) {
          try { host.outerHTML = html; } catch (e) { return; }
          evs.forEach(function (n) { window.removeEventListener(n, h); });
        }
      };
      evs.forEach(function (n) { window.addEventListener(n, h); });
      try { setTimeout(function () { h(null); }, 0); } catch (e) {}
    };
    let _atlasRender = function (/* mayHost */) { return ''; };
    const _atlasLateHost = function (countedNow) {
      if (countedNow > 0 || !_atlasExpected()) return '';
      var uid = ('atlaslate-' + String(id) + '-' + Date.now()).replace(/[^A-Za-z0-9_-]/g, '');
      try { setTimeout(function () { _bindAtlasLate(uid, _atlasRender); }, 0); } catch (e) {}
      return '<div data-pdx-atlas-late="' + uid + '" hidden></div>';
    };

    // Assemble full modal content.
    //
    // The body below is written in the order these sections were BUILT; it is
    // rendered in the order a reader needs them. Each block carries a one-line
    // <!--PDXSP:stage--> sentinel naming the stage of the profile spine it belongs
    // to (identity → brief → verdict → tension → signature issues → official
    // record → receipts → you → money → full-record drawers), and PDXProfileSpine
    // reorders and wraps them on the way to the DOM. Annotating in place rather
    // than physically moving hundred-line renderers keeps the diff reviewable and
    // makes the sequence a declaration instead of an accident of line numbers.
    //
    // That sequence is a path, not a table of contents: the verdict, then what
    // contradicts it, then what the person is known for, then the apparatus that
    // produced the verdict. See the STAGES block in profile-spine.js for why each
    // stage sits where it does — it is the one place that decision is recorded.
    //
    // Blocks tagged dw:<name> are deep-record content: they are preserved in full
    // and collected behind one labelled, closed-by-default drawer per name.
    // The Evidence Locker lines that ride at the foot of the Word vs Action section are held
    // here and printed in the explore stage, under All Issues by Topic (see _waLockerHold below).
    let _waLockerHold = '';
    // ── Option D gold letterhead band + profile share-card button ─────────────
    // Follow-up to the approved v2 politician profile share card (PR #1749):
    // the live letterhead opens with the same 70% gold band the share image
    // draws (gold-pillar PDX emblem over the Congress/chamber line), and the
    // profile offers a "Share profile image" button that opens that card.
    // The band wording mirrors profileGoldBandOf() in share-record-image.js,
    // which is lazy-loaded only when a card is shared, so the letterhead
    // cannot wait on it.
    // The gold-pillar emblem is inlined (the same bytes as /assets/pdx-mark-header.png, 12 KB).
    // As a separate request it was sometimes cancelled (net::ERR_ABORTED) while the
    // letterhead settled, which left a broken-image icon in the band; inline it always paints.
    const _PDX_GOLD_EMBLEM_B64 = 'iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAAufklEQVR42u19ebhlVXXnb+19zrnv3jfUq6IGkLEYNGUEohLBGBCMVktIEyecWmNaEwXbREKaIA1KNMG0CjgknwPpzyGNsZvYGgNoYwyJs9IagloMpYJQSI1UvfEO55y9V/+xx3Puve+9Kl5p+/Vd33ffu/ecs8e19pr3PsAIRjCCEYxgBCMYwQhGMIIRjGAEIxjBCEYwghGMYAQjGMEIRjCCEYxgBCMYwQhGMIIRjGAEIxjBCH7hgfwXIkgpo1sc3/7Zd4qWfeL/IeAB/TPXmOtXfv6glALbjiVCELRmnPmUo/jyVz4RC+0uEilspwkgAhGBYIiEBIEIAASICILYP2P+h3vmkr1uy0PY+lwZd51Me+FedJ2EqUMAFNdtagUJ9xzZPiPqN/mypjT8sx4zYDADzGwmxn6H+64ZDHOPARAzNLvfXLkPHeph1oYA4mfdb9h6mQH7HIMBzeG775M2z9s+GdzZdn1f4fsHaLA2c+DKg4GiVJhsZbjh5h/jG9/bSUIQEkcVzQbh+A3AwiIhSYRFhiUDO5lCGMIQIiCu8hERwSzxARFYEKRDoSDwoGcF+fYdIQiKkG0RTAIAMYS9xjCEJhDX6whMekIlYr+AtUUQLDK1ZpCf8DoCYZFrCAERIUA74kBl8t3zAYlkEajDtYgoXHuICVNXr2utA2HGxAuCVjrwJiYwA0VJmGwRmlngoJ4AipLR7jHyElBsJocs4yICSACCNEAEixe30CofFrYskUVYuGfxArbIKiwChS2HyrNske2QJQCUECRtPYE4DFey/SUGfPuho4ETMWIOw2RWpLYTTXY1ataWAFCZYL/6uP9juIUrD4t8bZHgCEMD2nSzgkA9pF4EDgI9uF2urH5zTWtHDG4MgFJAOwd6BfoJwFG2+8Fu4uxlYjarCY4Nmpuug14ss+ersM37n8QAE8BsLrDFD4eCvi9EDIYI0p4ZEFzrS9xf9v2tVmRWBJgrugVHT/oxOK5vv7sucbV3FeT4e44zxPXV++dGSrCcploB19qKke9kdrjHUZ/iMUciIcKrKw+NSklPAFlKmGxJgAUSKRDLYsP2RZWNo19OOxZcl/N+laJ6ja3sFiSqLLxSHpYMXB0StgmAhNELIl0iiA3DnhgUxAaqfUHEAVg71iw8m6VIF/Cs3iHefdeW1WqnK2jD1j27pj4OoZlBOmqrttKdaPF1D1z9VCWM6DczGe7CRpF3RK00MD4mkCWxCLDEsNBR2PZQD4uLOaSM5bVdLySCUiXsZFaIwCLPIc2XtfqDu2cnXjj5AVgWHhQ4TywirPLAwqkqAgRCOQTkOs4TiAMVwjBlRG1Vh5UblDiOVncVWQFhEeeAriLGigSOysfl/OqvlIdXMonh+8W+viCKgJgoUSHWMA7zbFkqtJoG144z1eypQzWvfn4m46HDIAYaG2v17wcz3pXMx0rn7HDMbRj7ymq2i1kQVbrjFIzwDFXKDDN8nTRzK9erEDTwwQFlhiGqv03fX6JBV4F4DPFdGlJ3rRhFv6uzGpXlYb3lwXM2tGtsH6OhpAkAWg/RDwbgZHl3SzQYZozgFxgcUTMfLAcA0MgSnHriWhbkLASqVkA1wo9WnFuBlZVIFdoPnUOVk0SPhztUqbnytdKfeNX79oJp4+7bEQWlKVb/LeFXFk9ki0eXonKuHvh6mdm2Fy0kruny9oZ2An0YJ2Bfc9RNOwYIfO9H+6lXlH0LnqiKfCCyAoYBWRa9drKJ97zxNLSyEtpq4nWvnRCi6qSpfUTkFKhYFdbBFJ4Vvm1BAIQACaNIkogVVIFI17TWROiLUwrRV65qzQAc2eSwGreuat+xN1AztPPesbZWREC0chq8V8q0NzO1q8cpc7rm8NEaGgC0Ns/A2M6xVVC3ENjWK4nRziVecc23setA2S/BBrDwZQnAF9YanW4B1gWYBYRzrYowqYKqLmCyCAIZrxwJ57UTxmyMkYLgKhbeukDNLBQ1cxJVRAoGCVl1EnnrBL4/5L87R5E2CHXI0Azo4Eb1RAGrYUcEEruQK25bra2pV3fYBCvBeQyNs0gEs1LHzzrEWecO+utxJp4gRrunofQQ/WgALE8A7DgBQ0izypj6ERDs6ypnMFwh+AqcnW6QH1Y2A940FI5dC8ctqMIdaACXgX3eEZbjIMGz6HwU7GMbQZKRQbiwHjoCIGCRRHAeY82ABMCiZsN7MxDhOgmAtCdszca1HJdzThkmgLTpsyYB9uWERbSx5YVwUiLWFC3jFwxBXNV1VwDLE4AnIhM0UlbD9O5g97GOk0AYQf6ZG9ZNzGQnxASSSBO0RbRTHbQTGSxMGUTuYQTO4JDqVjzYuKvZYjK4fYO4YM0VAnUyztnOpCM/v9bWkYPIEaP9agxew7CiKw4bKwYY7pl4VWvjLrbOIzgpYcsFx5AK3CGq1xNeJJaYXJ9Xuv4PQgQIQVgzkWEsLcEcVjDi1U7CT7SX10IYdcg5eITwSPO6gRcVwjiZ/CoXvh7LTkK5KEgknPdPVMWOI0ThghlU9WaSCNOjtQvcxF5B51Mni2AFRAisePs0h+ieRVDpFDNtvIMUOXiMHqGMW7xSF1fqYqS+fXa6CnM1aOSVTEaaBg64KhzA6Q1ziwU+8OmfQAoVWa8UsdOghocVG4Vn3T2HvKhMrK17mV2pI6rLkTZiNh4aCFW5FW5dyVFboe5gU3uPX6SQOe9bmIsgg/3/+Bmu1sPRPWYNGwIw7TtlMJ5kXzR4Er1VEj2jgxlRiSMQgEIRFjqFu7ua8Ivm6fv/GaiyqJaCFYsAsqw2ttFjj1YiE7u6grdqKRj2XCXW7YIyg54Z1IYJUxwSqYY4Z72fUQRuiSUV95NsP5YDxw36x2akt+uTq5etb0DYO/0eTgNKWX+C/TxuWCk1rTZIKZEkyYra/1n0UBJBRtbPakDVGVat82cx76vSgpQSb37zm3n9+vUoiuKQO14UBR599FHce++92LZtG83OzvqJEEJAKTW0rCCzoi5cN8HPaAjkWkUcIphNdc3Y34ncfQqEBQb2aY0ducaPe4p2FiVUxAIkUeU3YFa9BrB13SRvHScslAqsCQWAhGDMQJh+NpIEnzrQoXs6uS+3EmQxgKOzFG/Y0GJio5AXDCg7BAFAgDGZCvxLB/j8Y/NUH/OqE0CWZdi+fTsff/zx0Fr71LGDBaf4EBH27t2Lr3zlK7jppptw2223UVEUECKyoWsgyWQyffS4af6PU4xeqSHJsdB6MCZSsKKQaHDdEtjmOvZIYL8m/KgEvr6o8I/zBd25mKOwSh1FyHOIfEqrga+eMs7TvS5yJGBi4z+wY9QAxiThlrbEbz84SxWX7hLgxvj+49byH65RUFpD2P7mDJTMgBYYg0Kn0cB5D7Tpu4tdHHYCSNMU27Zt41NOOQW9Xm8gB3C+8Pr/gQOV0hMREWHbtm244oorcNttt9EwInCT81fHTPFrJxn7S4asR9fqfSK4DLKAgFp4QcA4fxoCyAjoQOA7ucSH9xf43EybcrZIsB/HGd6wcZJvOIJwoFRInCXDllisOTCdSly8R+ETjy3SII4SgyOucyebfPMxY1BlD5KEtXBM2yUz8gKYFAmumFX4633ztBx3ObSlOgRpAJAkyZKfNE0r/wd9AJO6XBQFiqLAk5/8ZNx66634yEc+wkmSgJmHchkBRgKCJCAhQiII0n4SQf5aIgRSmN9SmOfNf4KEKetiF4oIi0w4oExm7VlJgY8fmeCWzdN8zmSL3QQbvBok3rh3kW7vplgrjcqWkOuTISghjJi6fH0DG9IUqj85owIaQEMIXLNpDE0uwCRBtk4JICVGKgnrEuBrpcTH9i+SKxdDfdGtGgGsRO4zr8wydTI/SRJIKVGWJfI8x+tf/3rccsst3Gw2obWutFlJwUN1Mp17OtwPf6NGKx7MUM7JVbO6SQi0QVhQJZ6V9vC54xq49pg13BDCMxtJBGaNt+9epBlOkEJb30PsvQQ6LHCyKPBHG5p15jMQSW/eOM6/1tBY0IbjuVXv9IoEChhL8O79bZTaiMDlcLAqBDAozFhv0Dt4VkAEfezdWgO9Xg9bt27FJz7xCXZ1DuiM8czZGWUnBqJcPhds6WvXkYXtJ/vM2up9AeNdXGCBvMhx5bTGp09ew+uTBNq2IQHc3e7iw7MKE1L4AI2Xx2wU1/lS4/fXCJw10YQegBDHwk9rNvBH6xIsFMq6voO3UjGj1MCaROKjc8DX5jskCEuKlFUlgKHIiK4zM8qyhNYaSin/Kcuy8llK00/TFHme46KLLsKll17KWmsvelzzIRLvcuTq2LX2sZ24+KO1+ZjfRrNWPsjD9Wogba7k7p7G+UmOvzl+kiekJQL7zF/tbdM9OkVLMGJRYR3IUCTQ5BJv39jglEQfy3Zk89ZNTZ7mErlFmtdbSKCAQIOA7+Up/uzRBcP6GUjHJiGSxpL4eVwEcDDmnhACWZZ5+e8+WZb5j7vmAjGDwCH8bW97G4477jgopaqu5FqCBcUKIzMSAFOJrH0STKYJJpPE/hZYmwqsk4Qp0pDQUHZSA1IM1REzEhLYUwDnpQXee/QkAwaREsABVeLte3uQaQpEY3KhaEnAvAbOayi8YX2LYcu5/wzgxWubfH6LMasYSZSI48fNjFKmuGpPD/uK0rP+1jNfxaI5Xe1zDVbsCVwp1LV7pRTSNMWXvvQl3HDDDZiamupDmiOQY489FhdccAHOOeecgXW5icvzHGvXrsUll1zCV155JUkpwUoNHqaP9gFjBPywEHjnngKwegIBYBsfcH8IwBpJOCWTeGozwWkZsI4Yba2RMyqy1fEFKQRmFeOVLYUfbJzk9++ZJScuPrt/kT41Nc2vbgrMKIYkCiudze6HRaVx6boMn5tNsSMvvFWzNklw5cYGlMpB0XoVNjZcMmNKCNy0yLj1QJuEEFBaIz3517n45X8H/Y1PLomvQyKAuixfSq67ew8++CC+8IUvkJRySTZ/3XXX4TnPeQ5//OMfx7HHHjuUWADgoosuwjve8Q50Oh0kgoaSuYvHJwD2MeEzM53hD9fLQuDksRQvXpPx70+nOEoUWNCRKWuJzFgmhI5SeOv6DN9qj+HbC10k1kF1zc42PXPzBB9NPeTWcHQELgB0mXA0lbhqU4sv3jFHAgwF4PJN4/zLQmFGEZJ4Gqx8GyfGo5TgnXsWCDaSKGUGedYrUBRdEKslx3fQImA5tr+UbQ+gz/yTUvqPu3bHHXfQ1q1bsW/fPkgp+zVXIVCWJU466SScccYZHBOFQRpCuLhy1VC8IAQzkZyJFn/gzSuGxg+7PfzX3fN07oOL9I+9BNPS2uxk9jqw/U5glCSwhnK89cgxBgiKTTuP9HK8a2+ORCY+ayjunyTCnNJ4xSRh65omFwycN9XkS6YF5pUaoNEbfWU8SfC+xwo83M0hhQQDyJ7+Is43ngLqzFcilatCAIOcMFVzLN6XF8DJ9EFKX10hbDQauO++++jaa6+tlI3bcNfOOuss24fBQ+nPgDXiQLHRkkv7qSqE8Eqgm6SECDvyHC/9yRx9si0xnQiT5QMX4rauWAIO5MDzWhrPWzPm9VAC8Df72/T5jsQEBX8BRTKdSUCqEm9Zn2FSprhqYwNjuoCOt8jZMSgGpgXhjp7AjfsWCURQWiE9YjPU018IXZaASJcNyh0UAawoKEPVLUuVfL8V1l0UJp79mc98hhYWFrxiOOjZLVu2+EkxE+myi+p2/gD7f4XBFw1jb0si9Fjj4ofn6H93E6wRA8xaZigioNB42ZrMtmi2vTFrvHNPmxZkAxkis9SCJKDNwGmJwuc3T/BTU4W2JiTCD8E1AckasyLB1bs7VLKGtP4L+azXcJFNWWpMgNUkgPpgw7605XWAYb8HXXffH374YTzwwANLltu0aVO1L7U6vb4SVPcV97UOKiKCyx5doEc5QQrAJWGFDCfComL8ekY4Kkt92FcScNdiF/9tTmEykWYLeq0NIkOpv5KU8C7GyPpwSSVjMsH7Z9noGSKB0ozGqRdw+cRzwb12SKRZBlbND7DSSVwpuNU4Pz/v6x3EBZrNZq1d7iOmfi/gofdVMSMh4IFujo/OarSk7HMqEYACwNGS8cxWw3v5nBn5rl0LtE0nmBThGsUfArqxM6HSZ2CcgP+jEtyw27h7S10iaa4FnvEylHkPZFd+dXyDx7rqBDCMjR7MZMcbKaanp5esO8/z6vCGNsMVJ87jAZtvgc/MdGg/E7IBTTMIkjTOGpdhTDBcYLYscc3uHjhJ/XUXeHIjFBRqNPmwbmOphkpT/PneLhZVCWmV3+RXL+Le5EZQ3gEG6kMH6Qj6eSWBxG2feOKJOOmkk0xHa8EfR1C7du2yExaycdxKih5efsAHAa62+7oFvp8zmtFKdu0RCJo1Ts1Mbxw3VzZm/7kDbfrkHGM6MSw/5D1W23AZywyjlE4nAjcvAF+aaZMggtIa2RNOhT71N8F5B7B6CWnUVMeD5ABLhWsPN6RpCgB42ctexmNjY8jzvK8vjgDuv/9+e6Vq8jmfvgvAuGzV1UqUNMEYxt099nkHdVmgmHBCAhzhz1yqjAB/sadNj3CKDIwSxjKoc35HOJoIY2Ds4AR/sWuR3BxIkpBnvZJzkYK08VuQzVKobjw7BFfwcmx7pRo+EFbwsBCw8wNIKZHnOU4//XT+kz/5EzPZldPL7MDttTvvvNNPqLkX5wzWB7TqmbLY3lNQRHHSrjc3SzAmBTAtq9OsYczKn/RyvPdAiYk0MXEIVGMNbq8EA4BmjKcJ3vNYgQd71p8AIDv1Ai6OPg3odQAhARCIFVzOMYWqBuNlledjKNE471/dDxD7A9z/Cy+8kG+//XasWbNmoCeQmZEkCR566CF861vfIlO/Ht6XKCq0ajzNVn2gZOg4Hd05hcg4gTIATbdTKZ4P27cP7Vmgf+oAE5IqYkRb1m/WMmFCAl9sEz6yt01EhFKVyKaOAp/xIpRFD8La/GxXPsArEACHIRZQB4e8k08+GS984Qt5cnJyYKBHSokTTjgB559/Ps4880wfNXQZQDG48jfffDMWFxcRYgEYyOaDh4BXjQOQjTHwgOvOM+i2RLh9Gq5MDE1BaJm8LtNDDodj+cQ1BkoG1gujM+wvbdZvbx6iPQuMbwS08mFvlzPMXrkYDoedAJwr99xzz8V55523pG7h7pVl6ZNCBiE/yzLs27cPf/mXf0nuWhwP9CiPYxYOCRU/EPWZlgdrGk5Ik4VkKwg9sEGeAoyepfe4ZmGDPZcfOcHPbGg8Vji9gqpJonZOOho4o6Fx6cYJftujsySFQNlbgLzz75C88O0oe23PznWsCcfh8AFwyCJgmFI2DLTWKIoCZVn6VK+iKJDneeV3WZZ+6/igOt3qv+qqq7Bjxw5PYKE/1XCw35hk5T+vULFdqQK8ORN+EikqSzD5Am0Q5mscT1rxcPp4A69dQ5jNa77+2neCSVebKxmvnyI8bbxpEkKJkD/wNUq3fxU0NgnWpd1Yqu3G2uX7f8jBoGHxgL4duwgrOw78xAGg+PuwXD9mRp7nyLIMN954I2688UZyqeJ93jRXxm8nG5YVOtxLuRRBExGUVfdOa8hoO3ZYdBomsLRbE/ar4KUkIpcghrceOc7ruIQiUXEL65pocd8VEaZQ4h1HNjmxySMMoPzKX1M2txNMAqTLaFy1DNfVIIBBE7NSd++hgtMHxsbGcNNNN+Hiiy8m6rOZawSJ4DxZPReQq9uklB2bJfiVMUJX2907lRRzhhTAtgLoamUOw2S2adzAazdM8AVjGosqnLzqU9H62gu6xLwiPL+p8MaN4wxmSCFRzP4U9K2/hUwTG6K2JTiSAastAiodrK32lcJyMQRnFUgpkWUZrr32Wrz61a8mx2E0M7IsjaYJfuOpOIQ2Vzxe+/95Uw1+gmTkGGxmaUrw7Xbp+yVgtP/NjQxv25AhL8p+PcSVjerxHkIbbWwXBa5YL3HyWANKGw6Yf//zlO34HpCN2yQYsRIJ8PgIIA4G1aN/deVKa10x+5y8H5YTKKX0KWJ33XUXzj33XFx99dUkpYQUpr7nnnk8bz1zs80HCOlRdq4G5gNUJuUQHF1klbcxIfA70wnyMiRccJTbnzBjvxb4xkLhnTYO3npki49Gjq4lCmH77a0HZjRh0tnqPZQAciYcxSX+y6aW9XcJaFbQ3/zvlDGDKbFzEIu/n1EsoE4I7ppbxS4PsNFooNFoDMwJBEwk8FOf+hQuuOACPOMZz6Avf/nLJvVLaxSlwjlPPYave9OpyGRhERshvtaXoTg/KG5guI60tf+njRN8VqbR0SYDWDBDuPMAGGhKwr/lwD3t3JY2q/r5a1r80gnCTME+tbuSG2CJ4Ac680eC1PUBIsL+gvHbTcZz17RYs4Yggd7OeyDv/xeI5hTAekVK4KqbgXUOoLVGkiS48847cfPNN6PVag1N+Gy323jkkUewfft2bN++nTqdjq/TpZIlMsHvXfhEft1vPQGCO+gVNf3D/6n1aVBk7SDGJS0PLhm4aO04v2WdxHxR9GXqCBBK1mgkCf5hXwFAQ8L48ZtC4oqNDXBZhLOO2Zx77E4QmSTgmyrFix5aoP95/DifIzUWOSJcOxRFhDFd4Mr1DXx9oYeO5ZzF1z9B2fFncHdiA2hYnuThJAC3aycmAAC46667cP311y+bExhDliZQWhsvnw2Ov/S5m/nylx+PR3bPoSGbPgg0CKtuy5ZZYY4w/TwuCcGUNlq7snW8YcMEv3NDAipzKLK5fYhi9QDGBXBvKfDpGeOzd21dvGGcn5EoLCjYXEEXCbREoDV6SYZ37ephtsjxF3tSnHF0A6R6YAhPLOb8Y6CngbNShT/YMM7v3jVHQgiUi3uRfvMmJOdfAS570YTEToHqHK06DGK9QlRzAtM0QZYmyLIUmb3mzEHHRZyS1Bpr+DrHG0C7a7Ljzalw/X6/2PcRGXYVdsrLfFzaWMnmoKhTWw187Pg1fMNGARQ5iniPvq/TRAAbSYLr9hWYLUskBJQAtjQb+INpiW6pwhYyfxqKUQQnpcBH5xlfnF2khIAvzy3SR+e131jiRURExW2lcNm6BGdMmN1SAkDvB7dSuv3LQDpmPIRLUPxh9wQ60LoaC1gKWmMpTj5mmk8/ZRrnP+sJ+NTtO3DLVx+wHNO9uIKHyPDg8OWahs0AMgGsTxOQWVMhQEQB+RLApCCc0Ej41DGJZ41LnN0kTLLCfM7+FLN4Jw9ZBXBSCPyPRYlP7JsjgssdIPzZkeO8CTnmyXKmyGsIBsbAeBgZ3rN73ng3bbev371AF05O8ROohy5Tn35TEuEInePaI8f4N3/UI2VPly6/8TFqPu8yXhApgOE7hCsEcCiuUFdu+WfMf6etX/jsE/kFZx+J2fkuJloNfPizD+C79+0mAHjxeZv5La8+EZ1OB5OtDP9LRjqD07JQ1ev9yqbAiqmWB9Blwhap8fXN48wwiltczjh1zSqaILM3ICWNUim0S8YczIbReI4cEShmjIOxjcdw+aNzBBglr2TgdzdM8IXjGjM9hiTh++i0fmaNVirxvr0FduWF1RkIEozdRYn37Mtx46YE7V5pDuKKtrxnAOYU4zljCr+3scUf2bNAkgjF3h+jdfffQ6QZdH6YgkH1BNCVEIOz1o7bmOHsp4xj34zA9FQLN38p88+MJUCZ59g/V0CKaii4uldvQFscEO594xGSJYCNKCKkx7QV1oliYLEIK1VAQMQtxkmszBiHxoGkiUseWqRdeQ4Jg/yj0hRv2ZCiXfRgZZZ3UcMSzpQE/rEn8df7Zkxk0/ZD2/8f29em35qa5q2pwrxmr9vEVsNirnDp2hT/cCDFzqIAAZi/959D6GPIwl6VWEDd5FvawWP+54XGQkdhsWP+l4pr9QskYsCRZxTaGXC5z+rlSp1GY8hBKCBQkkBh99YVIOT2Xg5hUrFJRIQUzEz/kgkApWZMEmMxG8NrftrBdxc7fksXAPznTS0+EYVh3xQnr5qIX8KMGcpw9a4uKespJJlg4pjTwGQynTRrXLWzTbuQInF7CmACWxrmFNQuCMdohT/eMO5yYcyxdrrsw9GqEMByvvLhN90zRhwIQZX8t4A284ntelM8qHaVzZ8DSteza+I9CwRjtwtbZyUps6IOVsdlukpmz4DWWJsI3IcG/v1P2vTPs22SUdu/NtHEK8YFZguNpO7xs3sQJlKJD81o/OtiB9L697Pjz2Bx0bs42/gkaDbbzu5pd/HBAxpjLvhl++m4EhEwrxmvmiCcO9Vif6rpkNjNQAJYKlS7FFJXJgLqK5Yq3+uZu7xkORdw0tX4bkRg7lm3givKEx9adIAZRhtnhSkBcJrhffMCz/vxPH1noevtfXeYw9uObPIkCh/sca+uc6OaIODfygQf2GvMRcUaMm1Bnv06zGXTkGe/jgXIO4o+vG+R7ipTTNhBebexzQNgAWSqh3dubGAqSeyhE0un9on+QQ6elpUqh/3PLUUQSwWrYxKIiYO925Q5TsYkOxkEbTdfarA/Ko0rvMOseQWjuZtnyH7C8WoKgYsIAGPQOCIhZFkDt+YpfmtHl97yyAzNlAUEGa7gJvQPN07wOZnGvDataTYHOrtcHWYGZIo/29PDbBmyextPfRH3NjwRmN2NYvOvonHq+cw26LOoSly3rwfZSEGkoGH0j9L2Hwy0AZw5VuCyTVYUWOLws1QjhsPmCQy/h1JKnPy29Bl8XOcHYVdNvf6MjEk1TnYfoC+j4U8tZXNAc9VryBVfSXwyCAuBORa4pyR8dV7j0zMd+vaCcbIIq4dpK040gKe3GrhqvQQVPUyJEJRR1vTUzJhMCH+7yLhtZpHIZvema4+FOu0C6O48SEqUnQ7Sp12E9MffRtF+DESEz80s0mePmOZXtCRmc0YmghNKCKMQFkrhj9dK3HJgDN9td6M56F+gj4sADiry1xeWrMaqB8RtBv3w7hcBRtZoYLGrKvX/sBT4Zi7QttpyvSYXlmWXKRwFj4xiZsLHXSbMKMZDhca9PYXv9Xr0w06JjvVnOLlbSQcnAEy4cMME/ygv0VYpNKy+wMbc00SQDJCWuHbPPMVFkzNfyd2xaVDRBScpqOgin3oCsqc8n4s7P+moF3/6aIemj5lkUZYe+Q0BNBPDK4sSED1g67oJ/m67R0slwh3ESaErP97FuYLjMkttVOoTGmxj2ZZnx8Rh6mdMTI7jA3+3A3d85xECgFKbmbhu1yxdP3AAgXziHoWUMbv8PZ0OHqt0Kx79lpVmc2b/n+84QG/X7I/Br4SpIiuAoQF7JHzjlGdzcdKvA4Xd2KGUOcqGBHhiY2Wetnd6+M0f5pbZku0X+VPRmIGcNVKxfB7kyl8YscLVfii5ATQogmMnKTpaGgDQzCRYNHHlh7+PL935sI3zCGuauRU8APsev2TjCrXnokROAyIcTW8VMYbbMVwLZjluAnf8jLkWnnLIj8u5BaKRtNZDnP169LQ5Ih8kAnUJCZB0zCVIqlp8q4Q5J8i3R0Chl5//w+IKHpw11I+TMNkDInoA3Lt9Y1Q9eoBxybvvxtfvfoSkMLl1sO/nXaJHlfvD3KLVTtozfVZCw8Ps0YGjqvaBAKTPeg131x0LmtsPROcjsotiWsJxZbjSV67kPB4s/MxiAUO7x4M8cqGEM9sAkxj52X/5IZnTSB3yGen6k4DxDQx3GoYzG4LFZZmxZCo7lO/cBtROziDZQHr0acwkAK3ic+cDzyZi5AtU7LoXXja59ic3McrCn+ts+uCylQVICi533keqNwsXrxBJC40tz+Nyy3OB9jxIxC6kaIpY95FPduQvgbNxkEjZcwhVADon++pwEDSKXfdBq/zwE8DBbiOLdUEeSL0E947hJAnqnDuKVtuVMbZlK/N5fwAlM3sIE4X4TkUaMTjJkM08zHTTxRT2EZgOiMYU5AVXI0/HQapgd91TEGvmtIl05z2sbv5D0tY4JCgkp1/I5dNeAl6cYRbS6RYccgQJaZZB/t1lUD+927B1XUKs34zyN96EstOucAQXInbzQ5WjKE2r8rw3cb7xSaCyNPUxA1qBWDFYg0WCrDeL8pOXEFSOeDyrRgCxkresvK/7ar3/jQfWqzWQJoAWGXYdCKuVhLRv9gbGfvXlXJ75OyiVBuye+EENE8G/tUPleZ3TO9JC2etAsc2sjeS6Y/HmBI8iiCQ7p6q3iLK7CFT8/XFxBlCCdJXrsFbgbtvrHyHOxfFDIaQbjUmVCqosQHk3BJf8UBhIJURZDii7DAHQMq7DYYSwLAxx2A1qplQajQxQnTFc/lfb8OV/3UFCSLPpSSvIZAyNZ7+Re1u2QnXbCG8TrcpKoyQbjkjOotC1LJnY9rdiwWQTE4IaZwld1wJf8NzBZgrb2GDk3/Je7kgBdKKdAPPqF6X7iNc4vLSxBvqUTuuhsK+2cc4esrapDzWzWjbzpY8ADiUcPOhAhr5sV5+0Gf5RWEiVfo63Muyak7j43d+h7Q89Zo+CNxOSrjkW8jcu5c7GJwKLc+YtZnBEGJioVwKIg5WhlEVSnQztlCtlzS+/JxeeU2kFklzxPHs8axg7VGlAKIS4YhgsqSGqp9YgVQIk/YQEolGgsugjHlcOWgOqhLNyDCOxc680WA3o7HIEsFrQlxzqVftBT1Ml6ved7Qu49Rt30oM/PQApBRQbBDSOfirE1iu425gGtWfsCyfdJHN10imYXV5rJm3f5DZEVGjtCSBY8NYMZQ3WhkD6UMkBIbH2Cdsfo8eG189VOIRNdyNGhQuQ5XbmEwjDIJmNmFLacDQSpn4yB1eCNZCUYb+gm44BRHDYrYBhDMWvV6o6VaQU+ObdD5n0DCmgNABWGDv5POZnvwldpKD2HEAmQ5gi+VexJqIMXbOi7Js4dRQjjGUnGw5Amg0iSaCa7ccWycpnEIWyOnrhYxRxiLar0aBEWNZgVRgRRcYpRPaAd/bepvrArCezLIGyNKtcOK2fPOFzqWxfnUgfjIefWyzAIUYpIJVA6jT9aHesVmZFNU5/MaunvQJFrwRxDywSQDtfGnuZGioPOPNrh9kG0DX827frJqjS4EKBWNvrNW5CjoBMnZH+aEWAVyaMQ8o5pqzr2WvzsQNYAygVmCRACkwqcDKlgWinl/dhEps4v+UCYGnvOi+RNi/CdAcdLwGHhQMMtg76RUGpNCYmJHbOAPfvmA+iDwKsFUTSQnbW67jcfDZUuwP3almoIhz6MSCoaN9D6lw5JijM2qzwAecI+MKFMjKcNSCcD9qtRCvfHQFwRHiaQUoHZY6U5xA+WKAE+uQwE0gBwr6oMrwWzz6o2XKk6hwyG2IVpfamb0UUMkNLqqWFDyaEFRHAsDjAsGv1OIC5XmUFWmmsmcrwte+XuPrDd9Ije+bg3igKVkjGN0Gecynn658EdA4Y1kjCxAkQVnawLutHwGsfsPGv5SQVyQTU2LiZVKjSaP/sUkUcEVm2qrgyVo8RDVNWhLPdwn4ENuX7FgWDLI4ElO2/tv0yOgOriLPESLSEQVpZEYJK/QS9BLEfJAE8Xsugr/MApiZa+KfvtnHpe79NnV5uUp+sspVu2ALxa2/iorUBWJyJEG/ZuLXtnX1Hdoc++cmut6at4y56LWutV875Ilw7VpY7ciPWIIotBATq0RpUWjvfUZM36t2bTNUADmCdN9oqgl7oB7uIlAqio+I906acedV4EA9szVins/R19hAIYDXBbaW+9Rs76ad/fx888i31Zyc8m/G01yCnBKI9H9iwDw06p0nYNsUIB0T43bXxeF0OAJSR1R7rkbcGsKvKKE9BtsRKlLPLXbVWD7DKIZSxNMzS9fYaYAlLBWEe/mtjPrI7mNYTnrVwlK4h0hbUACuGUFbRixxIbk58BsoScNiVQN/lGke4/yd7jLgkYTx7IGRPuYjVL70AqugZZY9k8BM7xUrH5l6YZC9B2TniCdWDkhhMytrNA12B1na25hO5VRdp1ojlccxyjX4BbRRF57B1dZvMpCg7IRbZZQnm0nXcIj/KLFRqAAFYz6bS0Mr4HQzBBQc1k3UwDWhz1QkgzgQelldYP/jBhXHBGiIZR/q03+XymGdCdxb8m7CAAhyddudUO9OW9bp5Vlu3wJ0yGCWU8SDXaGQuKMshtAaJapaS3woyKMTKGlQqcFnYUzphE87cfADMqk8jZ2bjBNJlWPFwHM1aHlKhGka2/VHGtKSS4Q6GIrslXJMlinish9MMjE8EqecDuH2A7kTP0B+D/GT8KIinv4GL6VOAzoI/oj1ECpw8tQyXnIwzrs6Y07oDMofwIFNnxRNc0wKVtt4+w2L78hTIstU6aCfLbVlLeOwjXQxKxECLjFRpEGnig1HwhwFWxtZ3HMArlcJwQmX1B0/k2kpM9krictrbYXtjiEN+s9nE7bffjmuuuYYAc5wb2SyYdN2TQKe/lsvmBlB3FiSE9XrpEPf2rl1jArK140PgJCCYfYAvthQCa3WJpBWkR9YJa2XYZlCr/cST9QPQICyyYbek2bxwMuZSTk+p6A5OqhnvolZmezd7Qrccw3omOTI9/cC1Ezs209DqKO5diCyVMXtdW4fDEzjoBZDuMAhmRpZleO9734vLLrvMxmWE95wlRz+L+cmvRAEJ6iyARWBZVBdYDk82DcawO5jJZsclag6oKDAPwKwIaR05w5aFtkqXIwCwN1+NOVhWEOl5jZXHxg/gZLIhAE8wpCMMBKFmPHZsT/bSIIhA/tqYcqSrc2HaVECpjA5AgaxcUMq89SzKSTqcIiBW8JRScC93fOMb34gPfehD5mAHELQysi455YWsT3g+dNkDcWE674Il5JmnJeUqx46DSdVZocovS41+E4X3A9S3psdGhg3mMIeATvAa6qBZh+qtjuriCBoshM1IcLI51N1vGNucB+0sHMBtDDPcw+gjcYTBcTUuy0jxDJsEDJOwCqByTqLhsOoiIMsyHDhwAC9/+cvxxS9+kdI0RakYrEuIpAW55VVcbjoD3Fs0qyPwQzurwZSpYMjx7lgjjEO5cO5bHxbz1TkCYGgfWHGlqnF0Zc0u/+bByJK0oonDzmYf8NKwrxjRIF0GAo4X7iAebD2BrBiE0hBEHG7UCpCDORYpDZRWQbTuY3hnkB1/Le6xrBVwqLuDAfgt3z/4wQ/wkpe8BPfff79BfmlCsLK5EWLLq7icOhFoz9Z0disvnSc0+lt5C2jEDer+f+tzgVeIdF9WBqBtskdcLvrGZQ5GGQWUY186AygBVfhSvvfOn1+WvmNcGYx1YdffAAGz+o25Fp0UTEG0oBzszzd5BNZVTIU3OH1kUAojmgZYEEMJYLn9fsPua60xMTGBO+64Ay94wQtofn4eSZKgKIx9mxxxKvCk/8BFugYouoDIQvjTx2nYJjPUxuuUnprPxqPAW0/hqBVigEVgKp5tUmoObBl0ZAwD4ARA6nUKgquEwazAkIA9gMk6MWy/UjCl5nAmx47J2OY+ddt7pyqzCqbU5pCwt278YwIgmfk2K10WGShpAgWZwyE9yzH9ZpEBlKKyAJYjgKVgKeJotVq4/vrr8cEPfpC63a5936+xt9IjtoA2P5/L3gHI9h6A4u3e/T5ulwoeWJazieF1ggrEKQHehRqJDAR/AAsJ2XsM2mXYVMLHJURnJ1DMG7veRpsYNtNGK7BMIXqPQfk9QNYc7e2DXPgJuOzAiylPHKYeQRpa96rDVW3IhQetkhf1iQMPQtGC6D1WmScGm74KYY+BsXND4Vh6FglEMQeFpTnAqsKgt4WRiKhwGYVkybofR2mqfZZ/trobwV1bSbl6e/H9lY5tpeVWY25WDYYd8TqCEYxgBCMYwQhGMIIRjGAEIxjBCEYwghGMYAQjGMEIRjCCEYxgBCMYwQhGMIIRjGAEIxjBCEYwgsMP/xd0XMtTqdaTrgAAAABJRU5ErkJggg==';
    const _pdxGoldEsc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const _pdxProfileGoldBand = (pp) => {
      pp = pp || {};
      const off = String(pp.office || '').replace(/\s+/g, ' ').trim();
      const low = off.toLowerCase();
      const st = String(pp.state || '').replace(/\s+/g, ' ').trim();
      const cong = (pp.congress && /^\d{2,3}$/.test(String(pp.congress))) ? String(pp.congress) + 'TH CONGRESS' : '119TH CONGRESS';
      const isState = /\bstate\b/.test(low) || /assembly|general assembly|house of delegates|state senate|state house/.test(low);
      if (!isState && /u\.?s\.?\s*rep|representative|congressman|congresswoman|u\.?s\.?\s*house|delegate to|resident commissioner/.test(low)) return { left: cong, right: 'U.S. HOUSE OF REPRESENTATIVES' };
      if (!isState && /u\.?s\.?\s*senat|united states senat/.test(low)) return { left: cong, right: 'U.S. SENATE' };
      if (isState && /senat/.test(low)) return { left: st ? st.toUpperCase() + ' LEGISLATURE' : 'STATE LEGISLATURE', right: 'STATE SENATE' };
      if (isState && /rep|house|assembly|delegate/.test(low)) return { left: st ? st.toUpperCase() + ' LEGISLATURE' : 'STATE LEGISLATURE', right: 'STATE HOUSE' };
      if (/governor|attorney general|secretary of state|treasurer|auditor|lieutenant governor/.test(low) && !/u\.?s\.?\s*attorney|secretary of (state|defense|treasury|homeland|health|energy|commerce|labor|education|agriculture|transportation|interior|veterans|housing)/.test(low)) return { left: st ? 'STATE OF ' + st.toUpperCase() : 'STATE EXECUTIVE', right: (off || 'PUBLIC OFFICIAL').toUpperCase() };
      if (/president|vice president|secretary of|attorney general|director|administrator|ambassador|cabinet/.test(low)) return { left: 'UNITED STATES GOVERNMENT', right: (off || 'EXECUTIVE BRANCH').toUpperCase() };
      if (/supreme court|justice|judge|circuit|district court/.test(low)) return { left: 'FEDERAL JUDICIARY', right: (off || 'U.S. COURTS').toUpperCase() };
      return { left: st ? st.toUpperCase() : 'POLITIDEX FILE', right: (off || 'PUBLIC OFFICIAL').toUpperCase() };
    };
    const _pdxGoldBandHtml = (pp) => {
      const b = _pdxProfileGoldBand(pp);
      const sep = (b.left && b.right) ? '<span class="profile-hero-gold-sep" aria-hidden="true">·</span>' : '';
      return '<div class="profile-hero-gold">' +
        '<img class="profile-hero-gold-emblem" src="data:image/png;base64,' + _PDX_GOLD_EMBLEM_B64 + '" alt="PolitiDex" width="24" height="24" decoding="sync">' +
        '<div class="profile-hero-gold-line">' +
          (b.left ? '<span class="profile-hero-gold-t">' + _pdxGoldEsc(b.left) + '</span>' : '') + sep +
          (b.right ? '<span class="profile-hero-gold-t">' + _pdxGoldEsc(b.right) + '</span>' : '') +
        '</div></div>';
    };
    const _pdxProfileCardBtnHtml = (pid) => {
      const SL = window.PDXShareLinks;
      if (SL && typeof SL.profileCardButtonHtml === 'function') {
        const h = SL.profileCardButtonHtml(pid);
        return h ? '<div class="pdx-share-pcard">' + h + '</div>' : '';
      }
      // share-links.js not evaluated yet: same markup it would print; its
      // document-level [data-pdx-pcard] tap handler still catches the click.
      const safe = String(pid || '').trim();
      if (!/^[a-z0-9_-]{1,80}$/i.test(safe)) return '';
      return '<div class="pdx-share-pcard"><button type="button" class="pdx-shr-btn pdx-pcard-btn" data-pdx-pcard="' + _pdxGoldEsc(safe) + '"' +
        ' aria-label="Share this politician profile as an image" title="Share this politician profile as an image">' +
        '<span aria-hidden="true">⤴</span> Share profile image</button></div>';
    };

    const _profileBody = `

      <!-- Hero header — clean letterhead: photo, identity, status, score.
           THE PHOTO IS THE ROSTER FIELD, read through window.pdxPortrait
           (roster-portrait.js) — the same field band 1 and the record card read.
           _getPhotoUrl answers only for an id with no roster row; no portrait at
           all paints the record's own icon, as before. -->
      <!-- A face taken from the person's own campaign site prints one line under
           it, window.pdxPortraitDisclosure(id); an official portrait prints none. -->
      ${_pdxGoldBandHtml(p)}
      <!-- The big gold "Share profile image" body button is gone (Dec 25 2026): the
           share icon in the profile's top bar (#modal-share-btn) opens the share
           sheet, which still offers the approved v2 Option D image card. -->
      <div class="profile-hero">
        <!-- The PolitiDex mark, in the letterhead's top-left corner: the same
             compact tile the shell bar, the bill page and the issue drawer
             carry, so a screenshot of the letterhead still says whose file it
             is. It sits above the portrait, never on it. -->
        <span class="pdx-hdr-mark profile-hero-mark"><img src="/assets/pdx-mark-192.png" alt="PolitiDex" width="26" height="26" decoding="async"></span>
        <div class="profile-hero-face">
        <div class="profile-hero-photo">
          ${(function(){ var _hp = ((typeof window.pdxPortrait === 'function') ? window.pdxPortrait(id) : '') || ((typeof window._getPhotoUrl === 'function') ? window._getPhotoUrl(id) : '') || (p.photo || ''); if (!_hp) return `<div class="ph-fallback">${p.icon}</div>`;
            // Same-origin first: remote portraits load through the Netlify Image
            // CDN (/.netlify/images), as profile-card.js and hero-showcase.js do,
            // so a mobile browser that blocks or drops the third-party host
            // (DuckDuckGo) still gets the face. If the proxy fails, retry the
            // original direct URL; only if that fails too paint the icon.
            var _esc = function (u) { return String(u).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); };
            var _raw = String(_hp).trim();
            if (/^\/\//.test(_raw)) _raw = 'https:' + _raw;
            var _src = _raw, _orig = '';
            if (/^https?:/i.test(_raw) && _raw.indexOf('/.netlify/images') === -1) {
              _src = '/.netlify/images?url=' + encodeURIComponent(_raw);
              _orig = _raw;
            }
            var _icon = String(p.icon || '').replace(/['"<>&\\]/g, '');
            var _fb = "this.parentElement.innerHTML='<div class=&quot;ph-fallback&quot;>" + _icon + "</div>'";
            var _err = _orig
              ? "if(!this.getAttribute('data-pdx-retried')){this.setAttribute('data-pdx-retried','1');this.src=this.getAttribute('data-pdx-orig');}else{" + _fb + "}"
              : _fb;
            return `<img loading="eager" decoding="async" src="${_esc(_src)}"${_orig ? ` data-pdx-orig="${_esc(_orig)}"` : ''} alt="${_esc(p.name)}" onerror="${_err}">`; })()}
        </div>
          ${(function(){ var _hn = (typeof window.pdxPortraitDisclosure === 'function') ? window.pdxPortraitDisclosure(id) : ''; return _hn ? '<p class="profile-hero-photo-note">' + _hn + '</p>' : ''; })()}
        </div>
        <div class="profile-hero-id">
          <div class="profile-eyebrow">${p.office || 'Public Official'}</div>
          <h2 class="profile-name">${p.name}</h2>
          ${(function(){ var parts=(typeof window._pdxSeatParts === 'function') ? window._pdxSeatParts(p.district, p.state) : [p.district,p.state].filter(Boolean); if (!parts.length) return ''; var _svc = ''; try { var _tn = (typeof window._pdxTenure === 'function') ? window._pdxTenure((p && p.id) ? p : Object.assign({ id: id }, p || {})) : null; if (_tn && _tn.start && _tn.start.year) { _svc = _tn.serviceLine ? _tn.serviceLine : _tn.current ? 'In office since ' + _tn.start.year + (_tn.years >= 1 ? ' · ' + _tn.years + ' year' + (_tn.years === 1 ? '' : 's') : '') : 'Served ' + _tn.start.year + '–' + (_tn.end && _tn.end.year ? _tn.end.year : ''); } } catch (e) { _svc = ''; } return '<div class="profile-office">' + parts.join('<span class="po-sep">·</span>') + (_svc ? '<span class="profile-service">' + _svc + '</span>' : '') + '</div>'; })()}
          <!-- THE QUICK-JUMP CHIP ROW, directly under the seat. The same
               #pdx-profile-nav element that used to sit under the letterhead —
               the same jump chips, counts and repaint — led by two fact chips,
               🗓️ Term and the Status badge's wording. It is in the flow here, not
               sticky; window._pdxNavStickyH tells the jump and spy helpers so. -->
          ${_navBar}
          ${(typeof window._pdxCandidacyLine === 'function') ? window._pdxCandidacyLine(id) : ''}
          <div class="profile-meta">
            ${(typeof window._pdxStatusBadge === 'function') ? window._pdxStatusBadge(p) : ''}
            <!-- The two record-depth chips — 📋 Limited Record / 🌱 Early in Term and
                 the ◷ monitoring pill — are mounted together, gated, and repainted
                 as one. See _recChipState above for the three states and why a
                 request in flight is never allowed to print as an empty file.
                 One host rather than two because in flight they collapse to a
                 single "Record loading" chip, and that has to be one node with one
                 repaint. The cost is that the word-action chip below now sits after
                 the monitoring pill instead of between the two: on a cold letterhead
                 that chip is an empty host and nothing moves, and on the files where
                 both do render they are two same-sized pills in the same row. -->
            ${_recChipsMount()}
            <!-- The one-line form of ⚖️ Word vs Action, sized like the pills it sits
                 among: the figure, the verdict word, and a tap that scrolls to the
                 section further down that shows the working. It is here, in the
                 identity block, because this is where a reader is already looking,
                 and it is small here because the ring beside it is the headline
                 read and there must not be two of those. It is what replaced the
                 two full-width strips that used to hang under the letterhead
                 saying the same thing at length.

                 It builds no number of its own: compactBadgeHtml() in
                 word-action.js runs the same read() the ring and the section run,
                 so the three cannot disagree, and below the tested floor that read
                 has no figure and the chip does not render.

                 Mounted rather than interpolated, for the reason the two strips
                 were: on a member profile the letterhead is built while the
                 roll-call record is still in flight, so the first read has no
                 percentage and the chip has to have somewhere to arrive. The host
                 is worth zero pixels until it holds something. -->
            ${(window.PDXWordAction && typeof window.PDXWordAction.compactBadgeMount === 'function') ? window.PDXWordAction.compactBadgeMount(id, p) : ''}
            <!-- 💰 THE MONEY CHIPS. The letterhead keeps two doors in this row:
                 the FEC raised total (PDXMoneyGlance) and, when AIPAC Tracker
                 itself has a finding for this person, a matching chip that quotes
                 that outside tracker's figure or "Has not accepted funds". The
                 chip is hidden when the tracker has no page or figure — never a
                 guessed amount. It opens the person's AIPAC Tracker page, and
                 the accessible name says the figure is theirs, not ours. The
                 AIPAC relationship pill and the in-office disclosure pill stay
                 in "Money at a glance"; they are not remounted here. -->
            ${(window.PDXMoneyGlance && typeof window.PDXMoneyGlance.chipMount === 'function') ? window.PDXMoneyGlance.chipMount(id) : ''}
            ${(window.PDXAipac && typeof window.PDXAipac.trackerChipMount === 'function') ? window.PDXAipac.trackerChipMount(id) : ''}
            <!-- No party label on a person page (site rule). p.party stays in the data. -->
          </div>
        </div>
        <!-- The primary read, mounted inside the letterhead. On wide screens it is
             the right-hand column beside the identity block; on a phone the hero
             grid drops it to a full-width third row directly under the name, office
             and party, where it is the first judgement a visitor sees (see
             .profile-hero @480px in app.css and the .pdxwa-hero phone grid in
             word-action.css). The caption below is phone-only: sideways, the ring's
             own inner caption is too small to carry the name of the score. -->
        <div class="profile-hero-score">
          <!-- THE EYEBROW NAMES THE RING, AND ONLY THE RING. It used to read
               "⚖️ Word vs Action — the one score", printed above whatever the hero
               mounted: on a deep file that put the words "the one score" over a
               block whose subject is the formal record, and on every other file it
               taught a reader that a percentage about our word ledger is what a
               profile grades. Direction Match is one read of one thing and it does
               not grade the person, so the trailing clause is gone and the label is
               the metric's locked name and nothing else.

               It is also phone-only, and it stands down entirely under either
               letterhead — the shape hero or the record brief — because both title
               themselves "🏛 The formal record" and carry Word vs Action one rung
               down inside. See .profile-hero-score:has(.pdxwa-brief) in app.css. -->
          <div class="profile-hero-score-lbl">⚖️ Word vs Action</div>
          ${scoreRing}
        </div>
      </div>


      <!-- WHAT USED TO BE HERE. Two full-width strips hung off the letterhead: the
           four-count ⚖️ Word vs Action tally ("the shape behind it — contradicted,
           mixed, backed up, thin"), and under it the record-depth and term-span
           lines. Both were summaries of the section they sat above, printed before
           a reader had been given the thing they summarise, and together they put
           three renderings of one score between the top of a profile and the first
           thing a reader comes here to browse — 🌳 All Issues by Topic.

           The figure is not lost: it is in the ring, and now also in the chip in
           the identity block above, which says the percentage and the verdict in
           one line and scrolls to ⚖️ Word vs Action on a tap. The shape, the depth
           and the span are all still printed, in full, inside that section — which
           is unchanged and in its original place in the spine.

           headerTallyMount/headerStackMount and their builders remain exported from
           word-action.js, and their skins remain in word-action.css and in the phone
           block in app.css; nothing on the profile calls them. -->

      <!-- ONE SMALL LINE, NOT A STRIP: how much record the read above rests on
           ("Based on 42 recorded votes across 9 topics and 6 stated positions.").
           Counts only: no score, no tier, no percentage, and nothing above it
           moves. profile-coverage-note.js reads the roll-call record the page
           already holds; the host is empty (and takes no room) until that record
           lands, and stays empty on executive files, which print their own
           volume line. -->
      ${(window.PDXCoverageNote && typeof window.PDXCoverageNote.mount === 'function') ? window.PDXCoverageNote.mount(id, p) : ''}

      <!-- The quick-jump chip row used to be here. It now sits at the top of the
           letterhead, directly under the seat line (see .profile-hero-id above). -->

      <!-- Candidacy status banner — the clearest, top-of-profile read on whether
           this person is still running for 2026 or is out of the race (lost
           primary / withdrew). Driven only by the structured candidacyStatus
           flag, so it's never inferred from prose. -->
      ${(typeof window._pdxStatusBanner === 'function') ? window._pdxStatusBanner(p, { emphasis: 'high', showActive: true }) : ''}

      <!-- The evidence banner USED TO BE HERE, directly under the letterhead. It
           was the loudest thing on the first screen of a phone: a gold eye and a
           headline tally ("142 pieces of evidence on record") sitting above the
           verdict, which made the profile open on the size of the archive rather
           than on what the archive shows. Volume of material is not a finding.
           It now renders at the end of the receipts stage, after the Say-vs-Do
           feed, where it reads as the raw file behind the citations a reader has
           just been through. The banner itself is
           unchanged apart from that framing; the per-stance, per-issue and
           per-spotlight evidence links, which are the paths that actually carry
           evidence in support of a claim, are untouched and still fire first. -->

      <!-- Election Status Banner -->
      ${(function(){
        if (!p.nextElection) return '';
        const now = new Date();
        const elDate = new Date(p.nextElection + 'T00:00:00');
        const diffMs = elDate - now;
        const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
        if (diffDays < 0) return '';
        const label = p.electionLabel || 'Next election';
        let timeStr, urgencyColor, urgencyBg, urgencyBorder, urgencyGlow, urgencyIcon;
        if (diffDays <= 90) {
          urgencyColor = '#f87171'; urgencyBg = 'rgba(248,113,113,0.1)'; urgencyBorder = 'rgba(248,113,113,0.35)'; urgencyGlow = 'rgba(248,113,113,0.15)'; urgencyIcon = '🔴';
        } else if (diffDays <= 365) {
          urgencyColor = '#f5c842'; urgencyBg = 'rgba(245,200,66,0.08)'; urgencyBorder = 'rgba(245,200,66,0.3)'; urgencyGlow = 'rgba(245,200,66,0.1)'; urgencyIcon = '🟡';
        } else {
          urgencyColor = '#4ade80'; urgencyBg = 'rgba(74,222,128,0.08)'; urgencyBorder = 'rgba(74,222,128,0.25)'; urgencyGlow = 'rgba(74,222,128,0.08)'; urgencyIcon = '🟢';
        }
        if (diffDays === 0) { timeStr = 'Today'; }
        else if (diffDays === 1) { timeStr = 'Tomorrow'; }
        else if (diffDays < 365) { timeStr = diffDays + ' days'; }
        else { const yrs = (diffDays / 365.25); timeStr = yrs < 1.9 ? Math.round(diffDays / 30.44) + ' months' : yrs.toFixed(1) + ' years'; }
        const dateFormatted = elDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
        return '<div style="display:flex;align-items:center;gap:0.6rem;background:' + urgencyBg + ';border:1px solid ' + urgencyBorder + ';border-radius:0.75rem;padding:0.55rem 0.85rem;margin-bottom:1.25rem;box-shadow:0 0 12px ' + urgencyGlow + ';">' +
          '<div style="font-size:1rem;line-height:1;">' + urgencyIcon + '</div>' +
          '<div style="flex:1;min-width:0;">' +
            '<div style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.75rem;letter-spacing:0.06em;color:' + urgencyColor + ';line-height:1.2;">' + label + ' in <span style="font-family:\'Bebas Neue\',sans-serif;font-size:1.05rem;letter-spacing:0.04em;">' + timeStr + '</span></div>' +
            '<div style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.6rem;letter-spacing:0.08em;text-transform:uppercase;color:#7596c0;margin-top:0.1rem;">' + dateFormatted + '</div>' +
          '</div>' +
          '<div style="flex-shrink:0;font-family:\'Bebas Neue\',sans-serif;font-size:0.65rem;letter-spacing:0.1em;text-transform:uppercase;background:' + urgencyBg + ';border:1px solid ' + urgencyBorder + ';color:' + urgencyColor + ';padding:0.2rem 0.5rem;border-radius:999px;">' + (diffDays <= 90 ? 'IMMINENT' : diffDays <= 365 ? 'APPROACHING' : 'DISTANT') + '</div>' +
        '</div>';
      })()}

      <!-- THE LIMITED-RECORD CARD NO LONGER MOUNTS HERE. It stood at this spot,
           above the verdict, as "Candidate Snapshot" — and on a thin member that
           made the first thing a reader met a summary, a distribution strip and a
           per-issue list that ⚖️ Word vs Action was about to render again, one
           section down, in the shared four-bucket vocabulary. An executive
           profile has never had anything at this position, which is most of why
           the two lanes did not read as the same product.

           It now mounts UNDER the section, still in the verdict stage — see
           below. Nothing about when it renders changed: it is still gated on
           _isThinProfile and still falls back to the plain thin notice. -->

      <!-- 🧭 THE TWO JOBS — the frame, mounted in the identity zone, above every
           surface that makes a claim.

           A profile publishes two different things and readers were collapsing
           them into one. The formal record below is an inventory with a
           direction — every issue where votes or formal actions are on file, and
           which way those acts pointed. ⚖️ Word vs Action is a test, and a test
           needs a stated position on file before it can run at all, so it speaks
           about a fraction of the issues the record covers. Read as one thing,
           the percentage in the letterhead becomes "the score for this person"
           and every issue the test could not reach reads as something withheld.

           It is a PDXLearn note: dismissible, remembered per visitor through
           PDXStore, and gone for good on the next visit once the × is tapped —
           so it never becomes permanent chrome for a returning reader. It scores
           nothing and characterises nobody; the two counts it prints are read
           back off the accessors the two surfaces publish. Built by
           profile-spine.js — see twoJobsMount(). -->
      ${(window.PDXProfileSpine && typeof window.PDXProfileSpine.twoJobsMount === 'function')
        ? (function(){ try { return window.PDXProfileSpine.twoJobsMount(id, p); } catch(e){ return ''; } })()
        : ''}

      <!--PDXSP:standout-->
      <!-- 🏛 WHAT THE RECORD POINTS TO — the standout strip, and the first
           substantive surface on the profile.

           WHY IT IS HERE AND NOT UNDER THE SCORE. Everything below this used to
           open with ⚖️ Word vs Action, which needs a documented position of theirs
           on file before it can say anything at all. On the many profiles where the
           roll-call ledger is deep and the stance ledger is thin, the first thing a
           reader met was "Not scored yet" — a fact about OUR coverage, printed
           above a formal record that runs to dozens of issues. The record was
           always there. It was three sections down.

           So the record leads — as a SUMMARY. Inventory counts, then up to two
           issues where the formal acts on file ran one way and up to two where they
           ran both ways, each chip a door into that issue's dossier. Then 🌳 All
           Issues by Topic, which is how a reader explores the rest of it, and then
           Word vs Action with its ring and its percentage.

           IT IS NOT THE LIST ANY MORE. The full issue-by-issue formal atlas used to
           mount directly under this strip, open, and on a member with a deep ledger
           that was fifty-odd rows standing between the summary and every other
           surface on the page — an inventory of exactly the issues the tree below
           was about to index a second time. The atlas moved down into the explore
           stage, under the tree, behind one closed control. This block is counts and
           a handful of chips, and it stays that way: the cap is in the engine
           (_SO_CAP) and growing it back into a roster is what this pass undid.

           IT ADDS NO ARITHMETIC. PDXConsistency.recordStandout selects from the
           same _fpiRows() the flat list renders, using the pattern engine's own
           depth floor, and prints the tier and counts those rows already carry.
           No percentage, no ranking against anybody else, no party framing, and
           no path from any of it into Direction Match.

           FAIL CLOSED. A profile with no issue deep enough to characterise gets no
           strip — not a placeholder and not a filler issue.

           ONE STANDOUT BLOCK PER PROFILE, NEVER TWO. A profile deep enough for the
           shape hero (12+ issues on the formal record, 4+ of them readable) already
           opens with that block, in the hero itself, listing the same rows from the
           same engine at its own caps of 4 and 3 — so the strip stands down there
           rather than printing a second, shorter copy of a list already on screen.
           The two surfaces are one finding at two depths, and which one a reader
           gets is decided by how much record there is, not by how much word.
           PDXWordAction.heroNamesPatterns() is that question, asked rather than
           re-derived, so the two can never both mount.

           IT IS ASKED ONE RUNG WIDER NOW. The hero no longer falls back to a bare
           ring below the depth gate: it mounts the RECORD BRIEF, the same block in
           fewer lines, at whatever depth is on file. Where that brief named this
           person's strongest patterns, the strip below would be a second copy of
           them, so heroNamesPatterns() — not shapeApplies() — is the gate. Where
           the brief only counted, or said the record is empty, it made no claim
           the strip duplicates and the strip is free to mount under it. -->
      ${(function () {
        try {
          // ONE RECORD BLOCK IN THIS SLOT, AND THE LANE DECIDES WHICH. The strip
          // below is built out of roll-call patterns, and consistency.js's
          // _stDirRaw() returns null for the exec lane by design — so on a
          // president it selected nothing and this slot rendered empty, which is
          // how an executive profile came to open on a missing record summary and
          // a jump-bar pill with nowhere to land. The exec lane gets its own
          // compact summary, in its own vocabulary, in the same place. Checked
          // first and returned from, so the two can never both emit
          // #pdxsec-standout.
          //   THE EXEC STRIP ANSWERS TO THE SAME GATE AS THE MEMBER ONE NOW.
          // The brief at the top of an executive file used to be a pointer down
          // into this strip, so the strip was the only place a president's
          // patterns were named and it always mounted. The brief lists them
          // itself now, and heroNamesPatterns() is true when it did — so the
          // strip stands down for the same reason it stands down on a deep
          // member: a second copy of the same rows is not a second finding. It
          // still mounts where the brief only counted (a thin exec record, or a
          // stale engine that publishes no shape), which is exactly when the
          // pointer's destination has to exist.
          var WA = window.PDXWordAction;
          var _named = !!(WA && typeof WA.heroNamesPatterns === 'function' && WA.heroNamesPatterns(id));
          var XS = window.PDXConsistency && window.PDXConsistency.execRecordSummary;
          if (!_named && XS && typeof XS.html === 'function') {
            var xh = XS.html(id) || '';
            if (xh) return '<div class="modal-section pdxso-face">' + xh + '</div>';
          }
          var SO = window.PDXConsistency && window.PDXConsistency.recordStandout;
          if (!SO || typeof SO.html !== 'function') return '';
          if (_named) return '';
          if (WA && typeof WA.heroNamesPatterns !== 'function' &&
              typeof WA.shapeApplies === 'function' && WA.shapeApplies(id)) return '';
          var html = SO.html(id) || '';
          return html ? '<div class="modal-section pdxso-face">' + html + '</div>' : '';
        } catch (e) { return ''; }
      })()}

      <!--PDXSP:verdict-->
      <!-- ⚖️ WORD VS ACTION — the primary accountability read, and the whole of the
           verdict stage. One question ("do they stand by what they said?") over
           one pool of documented word in three weighted tiers: explicit pledges,
           stated positions, and the issues they campaign on. Tested only against the
           Official Record. See word-action.js for the model, its five rules and the
           fail-closed floors.

           It used to open the record stage, which made the site's primary finding
           read as the header of one system among several. It now has a stage of its
           own, directly under the brief, and it is the only score there. The
           supporting lanes did not move relative to each other: the Promise
           Receipts block is still the pledge tier's evidence, and the
           Official Record and Say-vs-Do sections are still the two scoped feeds
           underneath. Renders '' when no word is on file at all — an empty frame
           would imply the record should be here.

           IT IS THE SAME SECTION ON BOTH LANES. Nothing in it is office-aware
           except the vocabulary of the formal lane itself (🏛️ roll-call votes for
           a member, ✒️ formal actions for an executive) and the term-scope strip,
           which is exec-only because a member's roll-call record is not
           term-scoped anywhere in this engine. The Direction Match framing, the
           shape strip, the one-bucket-at-a-time issue index (closed by default —
           🌳 All Issues by Topic is the browse-all surface), the formal + public
           lanes on each row and the dossier entry from those rows are one
           renderer for both. -->
      ${(function(){
        // The statements fold rides inside this section (word-action.js adds it). If
        // the section has nothing to print, the fold still shows on its own.
        var _wa = (window.PDXWordAction && typeof window.PDXWordAction.sectionHtml === 'function') ? window.PDXWordAction.sectionHtml(id, p) : '';
        // profile-locker.js appends its "From the Evidence Locker" block to this section's
        // markup. Split it off so the tree can sit directly under the score and the Locker
        // lines follow the tree. Nothing is dropped: no marker, no split.
        _waLockerHold = '';
        var _lk = String(_wa || '').lastIndexOf('<div class="modal-section pdxwa-locker"');
        if (_lk > 0) { _waLockerHold = _wa.slice(_lk); _wa = _wa.slice(0, _lk); }
        return _wa || statementsHtml;
      })()}

      <!-- 🔗 RELATED ISSUES and ↩️ AGAINST THEIR OWN STATED POSITION used to mount
           here, directly under the stated-positions list. They now mount in the
           explore stage directly under 🌳 All Issues by Topic, so the page reads
           stated positions → the tree → where those positions meet their
           neighbours. Same pairs, same wording, same rules; only the place moved. -->

      <!-- THE LIMITED-RECORD CARD USED TO MOUNT HERE, between ⚖️ Word vs Action
           and the tree. It is gated on _isThinProfile, which means it fires only
           on the profiles where 🌳 All Issues by Topic is the entire substance of
           the page — so at this position it spent several screens explaining a
           gap in front of the one surface that had something to show. It now
           mounts at the FOOT of the verdict stage, under the tree and under the
           multi-issue block. Nothing about when it renders changed: same gate,
           same fallback. -->

      <!--PDXSP:explore-->
      <!-- 🌳 ALL ISSUES BY TOPIC — the browse-all-stances surface, and the reason
           Stance at a Glance below is unmounted. The glance was a FLAT WALL: every
           documented position in one alphabetised column, no grouping, no colour,
           and no record beside any of it, so a reader who wanted "where do they
           stand on energy" met thirty rows and did the filing themselves.
           This is the same population arranged as a tree — broad core national
           issue → optional mid → the issue we actually track — with what they SAID
           and what their formal RECORD did in adjacent slots on one line, and an
           alignment cue only where both slots are filled.

           IT IS THE PRIMARY EXPLORE GATEWAY, AND IT SITS ABOVE THE SCORE. It used
           to mount directly UNDER ⚖️ Word vs Action, as the surface a reader browsed
           to check that section's finding. That was the wrong way round on most
           profiles: Direction Match can only speak where a stated position is on
           file, so on a member with a deep ledger and a thin stance shelf the
           browse-everything surface was the third thing they met, behind a score
           and behind a fifty-row flat list of the same issues. The order is now
           summary → tree → score. This is the one place a reader expands a topic and
           opens an issue, and every other door on the profile — a standout chip, a
           shape row, a "see all" control — lands here or in the dossier it opens,
           never in a second index.

           It publishes no percentage of its own, and a broad node publishes no
           verdict — a topic is not something a person can be scored on. See the five
           walls at the top of stance-tree.js. Renders '' when neither a stated
           position nor a readable formal pattern exists anywhere on the profile. -->
      ${(window.PDXStanceTree && typeof window.PDXStanceTree.sectionHtml === 'function')
        ? (function(){ try { return window.PDXStanceTree.sectionHtml(id); } catch(e){ return ''; } })()
        : ''}

      <!-- 🔗 RELATED ISSUES — same pairs, same wording, same rules, moved again.
           It sat directly under ⚖️ Word vs Action's ✒️ stated-positions list; it
           now sits directly under 🌳 All Issues by Topic, which in turn sits
           directly under that list (verdict is ahead of explore in the spine). The
           reader meets the stated positions, then every issue by topic, then the
           pairs where those positions meet their neighbours. Rendered by
           related-issues.js. -->

      <!-- ↩️ AGAINST THEIR OWN STATED POSITION — the section above's own contradiction
           verdicts, gathered into a dated list with the receipt on each row. It mounts
           directly under 🔗 related issues — which follow 🌳 All Issues by Topic,
           which follows ⚖️ Word vs Action's stated positions — so it is still that
           section's rows re-read, one block below the tree rather than above it.
           Renders '' unless there is at least one issue where a real stated position
           was tested against a citable formal act and lost — an empty frame under that
           heading is an accusation with the evidence pending. It publishes no score, no
           count of anyone else's items, and never compares this person with another.
           See the walls at the top of self-defection.js. -->
      ${(window.PDXSelfDefection && typeof window.PDXSelfDefection.personHtml === 'function')
        ? (function(){ try { return window.PDXSelfDefection.personHtml(id, p); } catch(e){ return ''; } })()
        : ''}


      <!-- 🧩 TWO AXES — one declared pair, read side by side.
           IT SITS DIRECTLY UNDER THE TREE ON PURPOSE, and it travelled with the tree
           into the explore stage rather than being left behind under the score. The tree is where a reader
           browses issue by issue; this is where the two halves of one pair are
           held against each other. STATUS FIRST: this person's reading on the
           pair (same direction / split / mixed on one side / one side on record /
           not enough yet), then two compact columns whose only control is the door
           into the issue's existing dossier — the same PDXConsistency.openGap
           sheet a tree leaf opens — then one footer line pointing at that
           dossier's list of every issue a measure counted for. The splitting rule
           itself is taught where a reader meets it (multi-issue row notes, the
           dossier, the glossary), not as an essay at the top of this card.
           No stance prose, no second report surface, no percentage
           except the per-issue one Direction Match already resolved.
           Rendered by ballot-axes.js. Visible only where BOTH halves of a pair are
           on this profile's browse set; the host stays hidden and empty otherwise
           so the post-paint record lane can fill it. -->
      <!-- The two-axis elections card (ballot-axes.js profileHtml) is no longer mounted on the profile page (owner's call, Dec 2026). The module and its data are unchanged. -->

      <!-- 🏛 THE FLAT FORMAL LIST — every issue on the formal record, one row each,
           BEHIND ONE CLOSED CONTROL AND BELOW THE TREE.

           WHAT IT IS. PDXConsistency.formalPatternIndex: one row per issue this
           person's formal record actually touched, each carrying the same 🏛 Record
           pattern chip the row faces carry, the same counts, and the same door into
           the same issue dossier. Nothing here is new information and nothing here
           is new arithmetic — it is the shared row model, filtered to the formal
           lane, sorted by how much the record said.

           WHY IT IS COLLAPSED, AND WHY IT IS HERE. It shipped open, directly under
           the standout strip, ahead of everything else on the page. That was right
           when it was the only complete index of the formal record and the tree
           still waited on stated positions. It is not right now: 🌳 All Issues by
           Topic above carries a RECORD pattern chip on every leaf and opens the same
           dossier, so the flat list had become a SECOND full inventory of the same
           issues, printed first — fifty-odd rows a phone reader scrolled past before
           reaching the surface built to be scrolled. Two complete catalogues of one
           person's record is not twice the depth; it is one catalogue and one wall.

           So the tree is the index and this is its alternate view: same stage,
           directly beneath it, closed on arrival, one line of chrome that says how
           many rows are inside. Nothing was deleted and nothing moved behind a
           different product — #pdxsec-formalatlas still resolves, every deep link
           into it still lands, the overlay still holds the expanded copy, and
           _pdxNavJump opens the control before it scrolls.

           IT DOES NOT COMPETE WITH THE SCORE. No percentage — the engine publishes
           tiers and counts and refuses to return a ratio (see _recordDirectionIndex
           in stance-helpers.js), so there is no second formal number on this page and
           scripts/test-no-second-score.mjs still holds. A pattern read here is never
           a stated position and never enters Direction Match; the list prints that
           wall at its own foot. -->
      ${(_atlasRender = function (mayHost) {
        try {
          var FPI = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
          if (!FPI || typeof FPI.html !== 'function') return '';
          // A SIMPLE DEPTH GATE, AND IT COUNTS ISSUES RATHER THAN ITEMS. The point
          // of this surface is breadth — that the formal record reaches further
          // than the written-up positions do — and a member with a handful of
          // issues on file has no breadth to show that the tree above is not
          // already showing.
          var FACE_MIN = 8;
          var n = (typeof FPI.count === 'function') ? (FPI.count(id) || 0) : 0;
          // …AND THE GATE IS READ ONCE, WHILE THE RECORD IS STILL ARRIVING.
          // count() reads the roll-call index, which on a cold /p/<pid> holds
          // nothing yet — so a member with ninety acts on file counts ZERO here,
          // fails the depth gate, and the block returns '' into a template string
          // that is rendered exactly once. The record lands a second later with
          // nothing to land into. That is the mount bug, not a thin file.
          //
          // So a failed gate leaves a HOST behind whenever the file has a record
          // that this surface has simply not read yet: rows already in memory, or
          // acts counted by the shipped static index. The host fills itself on the
          // same repaint set the letterhead and the chips use, re-running this
          // exact gate against the read that has since arrived — so nothing prints
          // below FACE_MIN, and a deep file stops depending on the order two
          // asynchronous things happened in.
          if (n < FACE_MIN) return mayHost ? _atlasLateHost(n) : '';
          // `mount` names this instance. The overlay renders the same index for the
          // same person, and both can be in the DOM at once — the key is what keeps
          // their row ids distinct and stops a filter tap in one from re-filtering
          // the other. Strongest-first here always: the face has no Sort control of
          // its own, and the overlay owns that state.
          var html = FPI.html(id, { sort: 'strength', mount: 'face', rollup: false }) || '';
          if (!html) return '';
          // 🚂 THE PROFILE ROLL-UP RIDES ABOVE THE FOLD, NOT INSIDE IT. The index
          // below is closed by default, and a note about how much of this record
          // travelled inside larger packages is worth exactly nothing to a reader
          // who never opens it. So it is lifted out here and the index is told not
          // to print its own copy (`rollup: false`), which keeps one sentence in
          // one place in this block.
          //   IT IS ALLOWED TO BE ABSENT AND USUALLY IS. vehicleRollupHtml()
          // returns '' unless the file is deep enough to divide into and more than
          // one issue is actually marked — see the three silences over
          // vehicleRollup(). Nothing here forces a line where there is none.
          // The package roll-up line that rode above this fold is no longer printed
          // (owner's call, Dec 2026). The read stays in PDXConsistency.vehicle.rollup.
          // THE SUMMARY LINE IS THE WHOLE COST OF THIS BLOCK WHEN CLOSED. It states
          // what is inside and how much of it there is, in the same breath, so a
          // reader deciding whether to open it never has to open it to find out.
          // <details> because it is a native, keyboard-operable disclosure that a
          // screen reader announces as one — no JS, no state, nothing to re-arm.
          return '<details id="pdxsec-formalatlas" class="modal-section pdxfpi-flat">' +
              '<summary class="pdxfpi-flat-s">' +
                '<span class="pdxfpi-flat-t"><span aria-hidden="true">🏛</span> View the flat formal list</span>' +
                '<span class="pdxfpi-flat-n">Every issue on the formal record · ' + n + '</span>' +
              '</summary>' +
              '<div class="pdxfpi-flat-b pdxfpi-face">' + html + '</div>' +
            '</details>';
        } catch (e) { return ''; }
      }, _atlasRender(true))}

      <!-- The Word vs Action section's Evidence Locker lines, now under the tree. -->
      ${_waLockerHold}

      <!--PDXSP:explore-->
      <!-- (Tagged explore since verdict moved ahead of explore in the spine: this
           card's place — under the tree and the multi-issue block — is unchanged.) -->
      <!-- 🌱 WHY THIS RECORD IS THIN — the last thing in the verdict stage, and
           only when there is a gap to explain. It answers the one question the
           three surfaces above it cannot derive: WHY the record is thin (a
           challenger who has never held the seat, an official early in a first
           term, a candidate who left the ballot), what the alignment match rests
           on when there is no voting record behind it, and an honest list of what
           is being gathered.

           IT SITS LAST ON PURPOSE. ⚖️ Word vs Action has already said, in its own
           thin copy, that there is documented word on file and no formal action to
           test it against — and that a gap in the record is not a mark against the
           person. Every leaf of the tree above already reads as pending, or as
           nothing at all, in its record slot. A reader arriving here has therefore met the state
           twice before meeting the reason for it, which is the right order: the
           browse gateway first, the explanation of its emptiness after.

           It carries no score, no shape, no per-issue list and no navigation index
           of its own — those come from the sections above, identically on both
           lanes. Falls back to the plain thin notice if the card can't render. -->
      ${candidateSnapshot || thinNotice}

      <!-- CONNECTING THE DOTS IS UNMOUNTED. It rendered a full-width card here —
           the eyebrow "Connecting the Dots", the title "Where <name>'s word met
           their record", a four-line summary paragraph ("Every row below follows
           one issue through the same five links — what <name> said, what they
           formally did, the receipts that document it, where it lands in the
           issues and Spotlights, and what it means for their ⚖️ Word vs Action
           score…"), up to three joined issue rows, a legend, a "Follow the same
           five links through the profile" nav chain of five buttons, and an
           "Also on this profile" chip row. ~13,000 characters of markup on
           Trump, directly under the score.

           Every part of it now exists somewhere better. The joined rows are the
           same PDXDossier chain that ⚖️ Word vs Action prints as its "Where this
           number comes from — sharpest first" rows, one section up. The five-link
           chain is a second navigation strip under the jump rail that already
           sits at the top of the modal. The chip row is a third. A synthesis that
           restates the thing above it and re-navigates the page below it is not a
           synthesis; it is the profile explaining itself twice.

           window._pdxConnectDots is left defined and untouched in
           profile-connect.js — nothing on the profile calls it. -->

      <!--PDXSP:record-->
      <!-- PROMISE RECEIPTS NO LONGER MOUNTS HERE. The block that stood at this
           spot — "🤝 Promise Receipts · evidence for the pledge tier of Word vs
           Action", its count sentence, its three filter chips, its "How does this
           lane work?" disclosure and its "⚖️ See the Word vs Action read this feeds →"
           button — was a whole section, high on the page, arguing about pledges
           immediately under the section that already weighs pledges. Two lanes,
           one subject, stacked. Even reworded as evidence it read as a peer
           product, because position on a page is an argument of its own.
           Pledges still feed ⚖️ Word vs Action as its top tier, and the ledger
           itself still exists in full — it moved down into the collapsed
           "Every tracked promise" drawer with the rest of the raw tables, where
           #pdxsec-score now lives. Nothing was deleted; it stopped being a
           section. -->

      <!-- The inline Accountability Score card stood here (#acct-inline-card, rendered by
           window._renderAccountabilityCard). The composite 0–100 model is retired
           outright — engine, curated overrides, rating bands, badges and overlay — so
           there is no renderer left to call and no empty container to keep a target for.
           The evidence it drew on is unaffected: it is the integrity-highlights list in
           the Spotlight section below, which shows sourced items rather than a grade. -->

      <!-- SCORING CLEANUP: the "🤝 Promise Follow-Through · In-office record" bar that
           used to sit here rendered the same window._pdxDisplayScore() percentage as the
           hero ring and the pledge block — one number printed three times, reading as
           three separate findings. It was removed then; the percentage itself has since
           been retired outright, so there is nothing left for it to have shown. -->

      <!--PDXSP:identity-->
      <!-- Biography & signature quote — who they are, read early so the
           profile opens like an honest dossier: identity → record → person.

           IT OPENS CLAMPED. A bio runs six to twelve lines, and on a phone that
           is most of the first screen spent on prose the reader did not come for
           — the record is what is below it. It now shows three lines and a
           "Read the full biography" control, and the full text is one tap away.

           The clamp is a <details> whose entire content lives in the <summary>,
           which is the one arrangement that gets a native, keyboard-operable
           disclosure without printing the bio twice: <summary> renders in both
           states, so the same single copy of the text is clamped when closed and
           released when open (see .pdxbio in app.css). Nothing is hidden from a
           reader who does not open it in the sense that matters — the text is in
           the DOM, selectable, findable and read in full by a screen reader. -->
      ${(p.bio || p.quote) ? `<div class="modal-section">
        <div class="modal-section-title">📋 Biography</div>
        ${p.bio ? `<details class="pdxbio"${p.quote ? ' data-pdxbio-q="1"' : ''}>
          <summary class="pdxbio-s">
            <span class="pdxbio-t">${p.bio}</span>
            <span class="pdxbio-cue" aria-hidden="true"><span class="pdxbio-cue-a">Read the full biography</span><span class="pdxbio-cue-b">Show less</span></span>
          </summary>
        </details>` : ''}
        ${p.quote ? `<blockquote class="profile-quote"><p>${p.quote}</p>${p.quoteSource ? `<cite class="profile-quote-cite">${p.quoteSource}</cite>` : ''}</blockquote>` : ''}
      </div>` : ''}

      <!--PDXSP:signature-->
      <!-- Key Issues — a quick, at-a-glance read of what this official is most
           defined by, placed right after the biography so it frames the detailed
           record below. Only rendered when there are issues, so a profile without
           tagged issues never shows an empty section. -->
      <span id="pdxsec-positions" class="pdx-nav-anchor" aria-hidden="true"></span>
      ${_keyIssues.length ? `<div class="modal-section">
        <div class="modal-section-title">🎯 Key Issues</div>
        <p class="modal-section-sub">The issues this official is most defined by — the lens for the record below.</p>
        <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">${issuePills}</div>
      </div>` : ''}

      <!--PDXSP:tension-->
      <!-- 🔥 Flashpoints — the HIGH-HEAT section, and only that: the biggest
           contradictions, red flags and public disputes already on this official's
           record, capped at 3 cards. It is not a second scoring system and it is not
           the home for all the evidence — each card is sourced and links out to the
           surfaces that do carry a verdict or the proof: the ⚖️ Word vs Action row,
           the 🏛️ Official Record, the Evidence drawer, and the related Issue
           Spotlight. Rendered by controversies.js entirely from data the app already
           ships; self-gates to '' when nothing checkable is on record. -->
      ${(typeof window._renderControversies === 'function') ? window._renderControversies(id, p) : ''}

      <!--PDXSP:money-->
      <!-- Money & Funding — who bankrolls this official, surfaced right in the
           core profile (not only inside the Compare tool). Same window._pdxFunding
           lookup and 🌱/⚖️/🏦 language as Compare, with a calm "Not on file"
           state and one-tap paths to the filings and into a side-by-side. -->
      <!--PDXSP:moneyglance-->
      <!-- Money at a glance rides right after the verdict (its own stage); the full
           Money & Funding section below keeps its Full breakdown. One node, one id. -->
      ${(window.PDXMoneyGlance && typeof window.PDXMoneyGlance.blockMount === 'function')
        ? (function(){ try { return window.PDXMoneyGlance.blockMount(id, p) || ''; } catch(e){ return ''; } })()
        : ''}
      <!-- AIPAC PAC and United Democracy Project filings (FEC), sourced and
           hidden when the record holds nothing for this person. Sits with the
           money stage, under the AIPAC Tracker chip's row; that chip is unchanged. -->
      ${(window.PDXAipac && typeof window.PDXAipac.fecBlockMount === 'function')
        ? (function(){ try { return window.PDXAipac.fecBlockMount(id) || ''; } catch(e){ return ''; } })()
        : ''}
      <!--PDXSP:money-->
      ${(typeof window._pdxFundingSection === 'function') ? window._pdxFundingSection(id, p, { glance: false }) : ''}

      <!--PDXSP:you-->
      <!-- Personalized Alignment Score — a first-class "Your Match" read on every
           profile. When the visitor has set up alignment it shows their match vs.
           THIS politician (values, not party); when they haven't, a compact CTA
           invites them to set it up so the feature is discoverable on every profile. -->
      <span id="pdxsec-match" class="pdx-nav-anchor" aria-hidden="true"></span>
      ${(() => {
        const hasIssues = (typeof _alignIssues !== 'undefined' && _alignIssues && _alignIssues.size > 0);
        const firstName = ((p && p.name) ? String(p.name).split(' ')[0] : 'them');
        if (hasIssues && typeof _calcAlignmentScore === 'function') {
          const alignScore = _calcAlignmentScore(id);
          if (alignScore === null) return '';
          const aCol = alignScore >= 70 ? '#4ade80' : alignScore >= 50 ? '#f5c842' : '#f87171';
          const verdict = alignScore >= 70 ? 'Strong match' : alignScore >= 50 ? 'Partial match' : 'Weak match';
          return `<div id="modal-personalized-alignment" class="modal-block" role="button" tabindex="0" onclick="if(window.keyRacesAlignQuickView)window.keyRacesAlignQuickView('${id}');" style="cursor:pointer;margin-bottom:1.25rem;background:linear-gradient(135deg, rgba(139,92,246,0.14) 0%, rgba(10,15,30,0.4) 100%);border:1px solid rgba(139,92,246,0.42);border-radius:0.85rem;padding:0.85rem 1rem;box-shadow:inset 0 1px 0 rgba(255,255,255,0.04), 0 0 20px rgba(139,92,246,0.1);">
            <div style="display:flex;align-items:center;gap:0.85rem;">
              <div style="flex-shrink:0;text-align:center;min-width:62px;">
                <div style="font-family:'Bebas Neue',sans-serif;font-weight:900;line-height:1;font-size:2.4rem;color:${aCol};text-shadow:0 0 14px ${aCol}55;">${alignScore}<span style="font-size:1.1rem;">%</span></div>
                <div style="font-family:'Barlow Condensed',sans-serif;font-size:0.55rem;letter-spacing:0.08em;text-transform:uppercase;color:#a78bfa;margin-top:0.1rem;">🎯 ${typeof window.pdxMatchLabel === 'function' ? window.pdxMatchLabel() : 'Your Match'}</div>
              </div>
              <div style="flex:1;min-width:0;">
                <div style="display:flex;justify-content:space-between;align-items:baseline;gap:0.5rem;font-family:'Barlow Condensed',sans-serif;font-size:0.7rem;letter-spacing:0.06em;text-transform:uppercase;color:#a78bfa;margin-bottom:0.35rem;">
                  <span>Your values vs. ${firstName}</span><span style="color:${aCol};font-weight:700;">${verdict}</span>
                </div>
                <div style="height:7px;background:rgba(10,15,30,0.8);border-radius:999px;overflow:hidden;margin-bottom:0.45rem;">
                  <div style="height:100%;width:${alignScore}%;background:linear-gradient(90deg, ${aCol}88, ${aCol});border-radius:999px;transition:width 1.2s cubic-bezier(0.4,0,0.2,1);"></div>
                </div>
                <p style="font-size:0.68rem;color:#9fb4d4;line-height:1.4;margin:0;">How ${firstName}'s record fits <strong style="color:#c4b5fd;">your</strong> positions — regardless of party. <span style="color:#a78bfa;">Tap for the issue-by-issue breakdown ▾</span></p>
              </div>
            </div>
          </div>`;
        }
        // Not set up yet → invite the visitor to unlock their match on this person.
        //
        // ── THE CONTROL IS AN ADDRESS, AND IT USED TO BE A DEAD BUTTON ───────
        // What stood here was
        //   <button onclick="closeModal();setTimeout(function(){
        //      if(window._krAlignGuideToPicker){window._krAlignGuideToPicker();}
        //      else{var el=document.getElementById('alignment-panel');
        //           if(el)el.scrollIntoView(...);}},320)">
        // and on a person DOCUMENT every branch of it was a no-op. /p/<pid>
        // deliberately does not carry alignment-tool.js — see the denylist note
        // at the top of person.html; only its issue register is split out, into
        // issue-map.js — so `_krAlignGuideToPicker` is undefined there and
        // #alignment-panel is not in that DOM. What DID run was closeModal(),
        // which on the person document closes the file the reader came to read.
        // So the one control on the page offering to set up a match took the
        // record away and delivered nothing. It was the homepage's overlay
        // gesture surviving on a document that is not the homepage.
        //
        // It is an <a href> to /my-stances now — the document that teaches
        // positions and holds them, in the one store (pdx_my_stances_v1). Same
        // move, same reasoning and the same destination as the unranked line on
        // the ballot desk: see rulerHtml() in ballot-workspace.js. `?add=1` opens
        // that document straight onto the issue picker rather than on an empty
        // library, because a reader who taps THIS invitation has already said
        // they want to add something.
        //
        // An anchor rather than a scripted navigation on purpose: it works
        // without JS, it survives a middle-click, it shows its destination in the
        // status bar, and it cannot be a dead control — there is no branch in it
        // to fall through. Nothing here reads a stance store, computes a match or
        // prints a figure: the zero-positions state says so in words and hands
        // over the address where positions are set.
        return `<div id="modal-personalized-alignment-setup" class="modal-block" style="margin-bottom:1.25rem;display:flex;align-items:center;gap:0.8rem;flex-wrap:wrap;background:linear-gradient(135deg, rgba(88,28,135,0.28) 0%, rgba(139,92,246,0.05) 100%);border:1px dashed rgba(139,92,246,0.5);border-radius:0.85rem;padding:0.85rem 1rem;">
            <div style="width:38px;height:38px;border-radius:0.65rem;background:linear-gradient(135deg,#8b5cf6,#6d28d9);display:flex;align-items:center;justify-content:center;font-size:1.25rem;flex-shrink:0;box-shadow:0 0 14px rgba(139,92,246,0.4);">🎯</div>
            <div style="flex:1;min-width:170px;">
              <div style="font-family:'Barlow Condensed',sans-serif;font-weight:700;letter-spacing:0.03em;color:#d8b4fe;font-size:0.9rem;text-transform:uppercase;">See your match with ${firstName}</div>
              <div style="font-family:'Barlow Condensed',sans-serif;color:#b9a8e6;font-size:0.76rem;line-height:1.4;margin-top:0.1rem;">Set the issues you care about and judge ${firstName} by your values — not their party.</div>
            </div>
            <a href="/my-stances?add=1" data-pdx-match-cta="set" style="display:inline-block;text-decoration:none;white-space:nowrap;font-family:'Barlow Condensed',sans-serif;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;font-size:0.76rem;color:#fff;background:linear-gradient(135deg,#7c3aed,#6d28d9);border:1px solid rgba(167,139,250,0.5);border-radius:0.7rem;padding:0.55rem 1rem;cursor:pointer;box-shadow:0 4px 14px rgba(139,92,246,0.3);">🎯 Set Up Match</a>
          </div>`;
      })()}

      <!--PDXSP:brief-->
      <!-- WHY THIS FILE IS EMPTY — one line, and only on a file that holds no
           formal act AND has a reviewed reason on file (formal-index.js, from
           db/vr-utah-empty-file-notes.json). It leads the brief stage because on
           such a file the pledge leftovers in the drawers below are the only
           numbers on the page, and meeting them first tells the reader the
           opposite of the truth by ordering alone. Documentation status, not a
           verdict; no chip, no count, no colour. Self-gates to '' everywhere
           else, which is almost everywhere. -->
      ${(window.PDXProfileSpine && typeof window.PDXProfileSpine.emptyFileNoteHtml === 'function')
        ? (function(){ try { return window.PDXProfileSpine.emptyFileNoteHtml(id, p); } catch(e){ return ''; } })()
        : ''}

      <!-- The brief — the first screen. Answers "what defines them", "where is the
           tension" and "what should I share or inspect next" from the same
           accessors the full sections below use, so it can never claim something
           the record does not support. Rendered by profile-spine.js; self-gates to
           '' when there is neither a documented position nor a contested point. -->
      ${(window.PDXProfileSpine && typeof window.PDXProfileSpine.briefHtml === 'function')
        ? (function(){ try { return window.PDXProfileSpine.briefHtml(id, p); } catch(e){ return ''; } })()
        : ''}

      <!-- Connecting the Dots used to render here, on the first screen. It moved
           up into the record stage, directly beneath the ⚖️ Word vs Action score
           it synthesizes — see the call site there. Nothing replaced it: the brief
           above already answers "what should I look at first", and stacking a
           second synthesis under it was one of the surfaces competing for the same
           job. -->

      <!--PDXSP:signature-->
      <!-- View Full Stance Record — the prominent, impossible-to-miss jump to the
           complete per-issue record (evidence depth + honest "No record yet"
           rows). Sits right under the alignment row and above every summarized
           view so the full truth record is reachable within seconds of landing,
           on every profile. Cached sources only — no new network cost. -->
      ${(typeof window._pdxStanceRecordCta === 'function') ? window._pdxStanceRecordCta(id, p) : ''}

      <!--PDXSP:money-->
      <!-- Top-level "Who It Affects" overview — a compact net read of who the
           measures on this official's record affect, by economic group. Reuses the
           cached member-impacts data (its cohortSummary); self-hydrating placeholder,
           hidden until data lands and hidden entirely when no votes are scored, so it
           adds nothing where there's no data. Links down to the vote-by-vote breakdown. -->
      <span id="pdxsec-impact" class="pdx-nav-anchor" aria-hidden="true"></span>
      ${(typeof window._pdxMemberImpactsOverview === 'function') ? window._pdxMemberImpactsOverview(id) : ''}

      <!-- Follow the Money — the campaign-finance DISCLOSURE lane: composition of
           the itemized filing, in dollars, and the coverage disclosure that travels
           with it. Renders in both states (on file / no filing on file), which is
           the point: a blank used to be indistinguishable from a clean bill of
           health. (The four-tile People's Mandate scorecard this renderer used to
           emit is retired, as is the 0-100 Constituents-First signal that headlined
           it: both re-presented a grade about a person as a separate finding.) -->
      ${(typeof window._renderMandateAlignment === 'function') ? window._renderMandateAlignment(id, p) : ''}

      <!-- Follow the Money — Side by Side. Pairs the money lane's composition read
           (who funds them) with a distributional summary of who their key
           votes affect. Renders only when a filing is on file; the distributional
           column fills async and the whole section hides itself when the official has
           no ledger-scored votes, so it never adds empty noise. -->
      ${(function(){
        try {
          var _sig = (typeof window._pdxFinanceSignal === 'function') ? window._pdxFinanceSignal(id) : null;
          if (_sig && typeof window._pdxMemberImpactsSideBySide === 'function') {
            return window._pdxMemberImpactsSideBySide(id, _sig);
          }
        } catch (e) {}
        return '';
      })()}

      <!--PDXSP:you-->
      <!-- Related Proposals — community reforms from The People's Mandate that are
           linked to THIS politician. The container is filled asynchronously after
           render from /api/mandate-proposals?politician=<id>; it stays empty (and
           invisible) when nothing is linked, so it never adds noise to a profile. -->
      <div id="pdx-related-proposals" data-pid="${id}"></div>
      ${(function(){ if (typeof window._pdxLoadRelatedProposals === 'function') { setTimeout(function(){ try { window._pdxLoadRelatedProposals(id); } catch(e){} }, 0); } return ''; })()}

      <!-- How You Compare: per-issue linkage to the visitor's Alignment Tool picks -->
      ${(typeof window._renderIssueComparison === 'function') ? window._renderIssueComparison(id, p) : ''}

      <!--PDXSP:signature-->
      <!-- 🧭 STANCES & CONNECTIONS IS UNMOUNTED. ONE BROWSE PATH.
           It listed the same person×issue set 🌳 All Issues by Topic lists — said,
           record result, often a percentage, and a door into the same dossier —
           ranked sharpest-first instead of grouped by topic. On a full profile that
           was well over a hundred thousand characters of second issue browser
           sitting below the gateway, re-teaching rows the reader had just met in a
           different sort; on a thin profile it restated a tree that already carries
           untested positions. The overlap matrix marked the tree primary, so this
           is the peer section that had no job.
           WHERE ITS PARTS WENT. The global tension ranking is now a VIEW OF THE
           TREE — the Order control (Topic | Tension) in stance-tree.js reorders the
           same leaves with the same comparator, no second section. "⚖️ Where this
           lands in the score" was already level 1 of the issue dossier. "🔍 Everyone
           on this issue" is now a step in the dossier's "Where to next" row, which
           is the only place it lived outside these rows. Everything else on a row —
           the stance text, the composition split, the public-lane tally, the lane
           disagreement, the evidence depth — is in the dossier at full length rather
           than truncated to 190 characters.
           The renderer is left defined and exported, the same way Stance at a Glance
           and Connecting the Dots were; only the mount is gone, and the
           #pdxsec-stances nav anchor now rides on the tree so every existing jump
           still lands on the surface that holds these positions. -->

      <!-- STANCE AT A GLANCE IS UNMOUNTED. It was a collapsible flat index of
           documented positions with a per-issue evidence dot — one alphabetised
           column, no topic grouping, no issue colour, and nothing about the formal
           record next to any row. 🌳 All Issues by Topic (stance-tree.js, mounted
           in the verdict stage above) is that same browse-all surface arranged as
           a tree, in the core issue colours, with the record pattern beside each
           stated position. Two flat-versus-grouped indexes of the same positions
           in one scroll is the wall this pass exists to remove.
           The renderer itself is left defined and exported for the archive, the
           same way Connecting the Dots was; only the mount is gone, and the
           #pdxsec-glance nav anchor now rides on the tree so every existing jump
           into "their stated positions" still lands on the surface holding them. -->

      <!--PDXSP:dw:positions-->
      <!-- Key Issue Stances — every documented position with its own evidence. The
           complete set, preserved in full but moved behind the "Every documented
           position" drawer: Stance at a Glance above is the scannable index into
           exactly this material, and printing both at full depth in sequence is
           what made the profile read as repetitive. -->
      ${(typeof window._renderIssueStances === 'function') ? window._renderIssueStances(id, p) : ''}

      <!--PDXSP:receipts-->
      <!-- Connected Evidence — stance + promises + recorded words/actions per
           issue (current sitting Utah State Legislators; '' for everyone else) -->
      <span id="pdxsec-evidence" class="pdx-nav-anchor" aria-hidden="true"></span>
      <!-- 🧩 Connected Evidence leads the stage: one card per issue, each tinted
           with its issue colour and ordered like the ✒️ stated positions above, so
           a "See proof → Evidence" jump lands on the matching group. The full
           Evidence Locker card — the complete set — sits under it, at the foot of
           the evidence (it used to open the stage). -->
      ${(typeof window._renderEvidenceConnections === 'function') ? window._renderEvidenceConnections(id, p) : ''}
      ${(typeof window._renderEvidenceSummary === 'function') ? window._renderEvidenceSummary(id, p) : ''}

      <!--PDXSP:record-->
      <!-- ONE record lane. Two things used to sit here and both have been folded in.
           (1) The "📋 Promise Tracker" gateway: a titled two-card product whose cards
               were doorways to the 🏛️ Official Record and 🧾 Say-vs-Do sections that
               follow it on this same page. A named product, its own chrome, and a
               second promise-shaped framing on a profile whose one score is ⚖️ Word
               vs Action. Pledge outcomes are an INPUT to that score now — they feed it
               through word-action.js and appear as Promise Receipts evidence — so the
               gateway had nothing left to be except a rival heading. Its click
               handlers live in consistency.js's delegated bindGateway(), which
               officialRecordSectionHtml() still calls, so every deep link out of a
               row still works.
           (2) The standalone "✒️ Executive Enactment Record". It is now rendered
               INSIDE the Official Record section below, under the issue rows it is
               the evidence for — one lane, office-aware, keeping the #pdxsec-exec-record
               anchor so existing links land. See PDXExecRecordUI.embedHtml. -->

      <!-- Official Record — the one office-aware formal-record lane. Congress: the
           roll-call record, grouped by issue. President / executive: signed laws,
           vetoes, orders and directives, with the document ledger underneath. Issue
           rows are ranked by PDXConsistency.rankIssueRows, so the section opens on the
           best-evidenced real tension rather than on a coverage gap.
           Rendered by consistency.js from officialRecord() only (no Say-vs-Do
           content); the raw Voting Record list below stays available to offices that
           have one. -->
      <span id="pdxsec-official-record" class="pdx-nav-anchor" aria-hidden="true"></span>
      ${(window.PDXConsistency && typeof window.PDXConsistency.officialRecordSectionHtml === 'function') ? ('<div class="modal-block" style="margin-bottom:1.25rem;">' + window.PDXConsistency.officialRecordSectionHtml(id) + '</div>') : ''}

      <!-- State legislature votes — a state legislator's recorded floor votes (Open States),
           display only: no issue mapping, no score, never a federal page. Renders
           hidden and only for a state legislature seat; reveals itself when at least
           one vote is on file. See voting-record.js (_renderStateVotes). -->
      ${(typeof window._renderStateVotes === 'function') ? window._renderStateVotes(id, p) : ''}

      <!-- Board actions — Wyoming State Board of Land Commissioners members only. Display
           only, from /land-board-actions.json: no issue mapping, no score, no stance, no
           Locker. See voting-record.js (_renderBoardActions). -->
      ${(typeof window._renderBoardActions === 'function') ? window._renderBoardActions(id) : ''}

      <!--PDXSP:tension-->
      <!-- RECORD VS. PUBLIC PICTURE NO LONGER MOUNTS HERE, AND SAY-VS-DO NO LONGER
           MOUNTS BELOW IT. The two sections that used to sit at this point were:

           "⚖️ Record vs. Public Picture — Do their 🏛️ Official Record (votes) and
            their 🧾 Say-vs-Do (public record) tell the same story? … Across 7 issues
            on both records: 3 aligned · 2 mixed · 2 diverging."

           "🧾 Say-vs-Do — “Does the full public picture match what they claim?”
            Receipts, not a rating: each stance below shows what the public record —
            statements, coverage, filings, events — does and does not back up, with a
            per-stance percentage where there are 2+ checkable items."

           Say-vs-Do graded the same issues the Official Record had already graded, in
           its own vocabulary, with its own coverage line and its own per-stance
           percentages. Record vs. Public Picture existed only to referee the two when
           they disagreed — a whole section whose subject was the seam between two
           other sections. That is three per-issue verdict systems in one scroll.

           There is one now. PDXConsistency.issueRow resolves a single verdict per
           issue: the formal action decides wherever a formal action can, and the
           public record decides only where none could — never both, so nothing is
           left to arbitrate. The receipts Say-vs-Do used to print are on the row
           (row.public, row.evidence.total) and in the Evidence drawer, and the
           outcome list it used to headline is now the "Issue by issue — did the record
           back the word?" block inside ⚖️ Word vs Action.

           saydoSectionHtml() and divergenceSectionHtml() are still exported by
           consistency.js — the gap sheet and the share card read their data — but
           nothing mounts them on a profile. #pdxsec-saydo and #pdxsec-divergence are
           deliberately NOT re-declared: every jump to them is guarded by a
           getElementById check or an "||" fallback chain that now lands on the
           Official Record instead. -->

      <!--PDXSP:receipts-->
      <!-- Evidence banner — the gold All-Seeing Eye, a direct "Watch" jump to the
           strongest clip, and a one-tap "See Evidence" into the pre-filtered
           Evidence Locker. Relocated here from the top of the profile: it is the
           archive endpoint of the receipts stage, not its headline. Every surface
           above this point that rests on a piece of evidence links to that piece
           directly — a stance row names the clip, an issue row names the bill, a
           Spotlight names its source — so by the time a reader reaches a bare
           count of the whole file, the count is an offer to browse rather than a
           claim. The archive:true option swaps the two lines of framing copy
           accordingly.
           Self-gating: shows only when there's a watchable clip or a lockable
           file. -->
      ${(typeof window._pdxEvidenceBanner === 'function') ? window._pdxEvidenceBanner(id, { archive: true }) : ''}

      <!--PDXSP:dw:votes-->
      <!-- Voting Record — "what they actually did": roll-call votes + official
           actions from /api/voting-record, keyed to ISSUE_MAP and checked against
           their stated stances. Renders hidden and self-reveals only when a record
           exists (see voting-record.js / _pdxInitVotingRecord). -->
      <span id="pdxsec-voting" class="pdx-nav-anchor" aria-hidden="true"></span>
      ${(typeof window._renderVotingRecord === 'function') ? window._renderVotingRecord(id, p) : ''}

      <!--PDXSP:money-->
      <!-- Major Contracts in Their State/District — major federal contracts tied
           to this official's state (geographic context, not an implication of
           involvement). Rendered synchronously by gov-contracts.js from the
           client-side Federal Spending Tracker dataset; self-gates to '' when the
           state has no tracked contracts. Cross-links into the tracker and the
           "Government Contracting, Influence & Waste" Spotlight. -->
      <span id="pdxsec-contracts" class="pdx-nav-anchor" aria-hidden="true"></span>
      ${(typeof window._renderMajorContracts === 'function') ? window._renderMajorContracts(id, p) : ''}

      <!--PDXSP:you-->
      <!-- Your Stance vs Their Record — relocated to the end of the accountability
           chain so the profile closes on how the record maps to the visitor's own
           positions (the final "dot" the overview points to). Rendered by My Stances
           (neutral, notes-free); empty until there are overlapping positions, so it
           never shows when there is nothing to compare. -->
      <span id="pdxsec-compare" class="pdx-nav-anchor" aria-hidden="true"></span>
      ${(window.PDXStances && typeof window.PDXStances.vsRecordHtml === 'function') ? (function(){ try { var _vs = window.PDXStances.vsRecordHtml(id, { max: 8 }); return _vs ? ('<div class="modal-block pdx-vsrecord-block" style="margin-bottom:1.25rem;">' + _vs + '</div>') : ''; } catch(e){ return ''; } })() : ''}

      <!-- THE PROMISE LEDGER IS NOT A SECTION OR A DRAWER ANY MORE. Its kept, broken
           and pending items now read as "Statements checked against the record",
           inside Word vs Action (see statementsHtml above and PDXWordAction.sectionHtml).
           The receipts panel, the four-way deep dive and the standalone Promises card
           were dropped with it; nothing about how a verdict counts changed. -->

      <!--PDXSP:record-->
      <!-- Verify Full Profile with AI — lifted OUT of the promise ledger and onto
           the spine. It used to be the last element of the Promise Tracker card,
           which meant restaging that ledger into a closed drawer would have made
           the app's only entry point to the multi-AI verification report
           unreachable without two taps. It is an action on the whole profile, not
           on the promise table, so it now stands on its own in the official-record
           stage. -->
      <!-- ⓘ HOW THIS PROFILE WAS CHECKED
           ────────────────────────────────────────────────────────────────────
           This slot used to hold "🛡️ Verify Full Profile with AI", a gradient CTA
           promising a "comprehensive multi-AI report (Claude, Gemini, Grok & GPT)
           verifying credentials, positions, controversy & trust score". It was
           retired here rather than wired, for two reasons:

             1. It was not connected to anything. openFullProfileVerify() opened an
                overlay, waited a hardcoded 1500ms "to simulate multi-AI processing
                delay for premium feel", and then rendered hand-written prose from a
                client-side table keyed by politician id. No request left the
                browser. On any profile without a hand-written branch it produced
                generic filler. There was no verification to wire up — there was a
                mock of one.
             2. What it printed was a "Trust Score" with a High/Medium/Low rating,
                computed as a weighted average of four invented provider scores.
                That is a second primary score, on the same profile as Word vs
                Action, derived from nothing checkable. Wiring it would have meant
                shipping a rival headline number sourced from a fabrication.

           The honest control for "how do I know any of this is real?" already
           exists and is now what this slot offers: the scoring methodology (what is
           counted, what is weighted, what is deliberately excluded) and the profile's
           own sourced record. Both open surfaces that are populated from real data
           and cite it. The overlay's code is left in place and simply unreferenced
           from the profile, so nothing else that may hold a link to it breaks. -->
      <!--PDXSP:dw:behind-->
      <div class="modal-section" id="pdxsec-verify">
        <button type="button" class="pdx-howchecked"
          onclick="if(window.PDXConsistency&&window.PDXConsistency.openMethodology){window.PDXConsistency.openMethodology(null,'${String(id || '').replace(/[^a-zA-Z0-9_-]/g, '')}');}else{var _m=document.getElementById('methodology');if(_m){if(typeof closeModal==='function')closeModal();_m.scrollIntoView({behavior:'smooth',block:'start'});}}">
          <span aria-hidden="true">ⓘ</span> How this profile was checked
        </button>
        <!-- Office-aware, for the same reason every other record line on this page is:
             a president casts no roll-call votes, so promising that "every figure traces
             to a roll-call vote" is a claim this profile cannot keep. The methodology
             sheet the button opens is handed the pid so it leads with the right lane. -->
        <p class="pdx-howchecked-sub">Every figure here traces to ${(function(){
            try {
              return (window.PDXExecRecord && typeof window.PDXExecRecord.eligible === 'function'
                && window.PDXExecRecord.eligible(id))
                ? 'a signed law, an executive order, an official filing or a dated public statement'
                : 'a roll-call vote, an official filing or a dated public statement';
            } catch (e) { return 'a formal action, an official filing or a dated public statement'; }
          })()} — each one linked in the section it appears in. This opens the scoring methodology: what is counted, how the tiers are weighted, and what is deliberately left out.</p>
      </div>

      <!--PDXSP:record-->
      <!-- ══ WEALTH OVER TIME IS GONE, AND SO IS THE TABLE IT DREW FROM ══════
           WHAT STOOD HERE. A 📈 "Wealth Over Time (Public Disclosures)" panel
           with a Chart.js line for ten hand-picked people: series like
           trump [4.5, 3.7, 3.1, 2.5, 2.6, 5.8, 6.5] in billions, lee
           [0.8 … 1.8] in millions, written into this file by hand and labelled
           as coming from public disclosures.

           WHY IT COULD NOT STAY. Not one of those points was transcribed from a
           form. No filing was cited, no year was linked, and no source could be
           opened — a reader following the caption to "public financial
           disclosures, FEC, and OpenSecrets" would have found nothing to check
           the line against, because the line was authored here. A chart is the
           most confident shape a number can take, and these numbers had no
           right to it.

           WHAT ANSWERS THE SAME QUESTION NOW. The Disclosures while serving
           block in the Money section, which prints exactly one figure — the
           range or amount a person told a clerk they own, as filed, with the
           form's own year — and prints "No in-office wealth file on hand" for
           everybody the site has no form for, which today is everybody. One
           filed figure and an honest blank replace a decade of invented points.
           No chart, no axis, no before-and-after, no percentage.
           ═════════════════════════════════════════════════════════════════ -->

      <!--PDXSP:record-->
      <!-- Key Voting Record -->
      ${(function(){
        const votingRecords = {
          curtis: [
            { bill:'Fiscal Responsibility Act of 2023', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Honored deficit reduction pledge while energy donors benefited from expedited pipeline permitting provisions in the bill.' },
            { bill:'FISA Section 702 Reauthorization', vote:'Yea', voteClass:'yea', alignment:'broken', matter:'Voted for warrantless surveillance renewal despite stated privacy concerns — tech industry donors benefit from broad data-collection frameworks.' },
            { bill:'Colorado River Drought Contingency Act', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Backed Western water compact as promised — real estate donors depend on Utah water supply stability for new developments.' },
            { bill:'Bipartisan Infrastructure Law', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Delivered on rural broadband promise — $120M for Utah. Tech industry donors ($310K) positioned to win connectivity contracts.' },
            { bill:'National Defense Authorization Act FY2025', vote:'Yea', voteClass:'yea', alignment:'partial', matter:'Supported defense spending but bill included earmark provisions he had previously pledged to oppose.' },
          ],
          massie: [
            { bill:'FISA Reauthorization Act (H.R. 7888)', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed warrantless surveillance as promised — one of 19 House Republicans to vote no despite leadership support for the bill. Consistent with anti-surveillance donors.' },
            { bill:'FY2024 Omnibus Spending Bill', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Refused to vote for 1,000+ page bill he hadn\'t fully read — honoring his signature pledge to Kentucky voters.' },
            { bill:'Farm Bill 2023 (H.R. 8467)', vote:'Yea', voteClass:'yea', alignment:'broken', matter:'Voted for bill retaining crop subsidies despite pledge to eliminate them — Farm Bureau donors ($180K) and KY-04 agriculture pressure prevailed.' },
            { bill:'National Defense Authorization Act FY2025', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed military spending increases and called for Pentagon audit instead — consistent with libertarian fiscal stance.' },
            { bill:'Bipartisan Safer Communities Act', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed all gun control measures as promised — Gun Rights Groups ($320K) are among his top PAC donors.' },
            { bill:'Federal Reserve Transparency Act', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Co-sponsored Audit the Fed again — every Congress since 2012. Liberty PAC network ($160K) strongly supports this effort.' },
          ],
          lee: [
            { bill:'FY2024 Omnibus Appropriations', vote:'Yea', voteClass:'yea', alignment:'broken', matter:'Voted for ~$1.7T in deficit spending despite foundational "never support deficit spending" pledge — Club for Growth donors publicly criticized the vote.' },
            { bill:'FISA Section 702 Reauthorization', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed warrantless surveillance consistent with civil liberties stance and constitutional originalism platform.' },
            { bill:'Respect for Marriage Act', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed on religious liberty grounds as promised — consistent with his base and Senate Conservatives Fund donors ($580K).' },
            { bill:'Debt Ceiling Suspension (2023)', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed clean debt ceiling raise — consistent with fiscal conservatism pledge. Club for Growth ($1.2M top donor) expected this vote.' },
            { bill:'CHIPS and Science Act', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed government industrial policy on principle — though Utah tech donors stood to benefit from semiconductor investment.' },
            { bill:'Balanced Budget Amendment Reintroduction', vote:'Not Voting', voteClass:'notvoting', alignment:'broken', matter:'Championed balanced budget amendment in 2011-2012 but has not reintroduced or pushed it since 2015 despite continued campaign rhetoric.' },
          ],
          cox: [
            { bill:'Utah H.B. 261 (Transgender Youth Sports)', vote:'Signed', voteClass:'signed', alignment:'partial', matter:'Initially vetoed similar bill in 2022, then signed revised version under political pressure — shift from moderate brand disappointed some supporters.' },
            { bill:'Utah S.B. 127 (Tax Reform Package)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Delivered promised tax reform — real estate industry donors ($1.85M) benefited from property tax restructuring provisions.' },
            { bill:'Utah H.B. 311 (Social Media Age Verification)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Led national movement on youth social media regulation — fulfilled tech governance promise with bipartisan support.' },
            { bill:'Utah Executive Order on AI in Government', vote:'Exec Order', voteClass:'execorder', alignment:'kept', matter:'Fulfilled tech innovation pledge — tech industry donors aligned with digital government modernization spending.' },
            { bill:'Utah H.B. 469 (Great Salt Lake Preservation)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Environmental conservation action consistent with moderate approach — insurance and real estate donors depend on lake stability.' },
          ],
          trump: [
            { bill:'Tax Cuts and Jobs Act (2017)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Delivered promised tax cuts — real estate pass-through deduction directly benefited Trump Org and mega-donors like Timothy Mellon ($150M).' },
            { bill:'Executive Order: Withdraw from Paris Agreement', vote:'Exec Order', voteClass:'execorder', alignment:'kept', matter:'Fulfilled climate skeptic pledge — energy sector donors and Elon Musk / America PAC ($97M) aligned with deregulation agenda.' },
            { bill:'CARES Act ($2.2T COVID Relief)', vote:'Signed', voteClass:'signed', alignment:'broken', matter:'Emergency spending contradicted fiscal conservative rhetoric — $500B corporate fund disproportionately benefited Wall Street and securities donors ($22.4M).' },
            { bill:'First Step Act (Criminal Justice Reform)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Bipartisan criminal justice reform fulfilled despite some law enforcement donor opposition — rare cross-aisle achievement.' },
            { bill:'Government Shutdown (Border Wall Funding)', vote:'Signed', voteClass:'signed', alignment:'partial', matter:'35-day shutdown demanded $5.7B for wall but settled for $1.375B — far less than the "big, beautiful wall" promise to base.' },
            { bill:'Executive Order: Schedule F (Federal Workforce)', vote:'Exec Order', voteClass:'execorder', alignment:'kept', matter:'Restructured federal bureaucracy as pledged — fulfilled "drain the swamp" rhetoric aligned with anti-establishment donor base.' },
          ],
          owens: [
            { bill:'Secure the Border Act (H.R. 2)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Backed strict border security as promised — defense/aerospace donors ($260K) aligned with enforcement infrastructure spending.' },
            { bill:'Parents Bill of Rights Act', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Supported parental rights in education as pledged — consistent with campaign platform on family values and school choice.' },
            { bill:'National Defense Authorization Act FY2025', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Supported military spending — defense sector donors ($260K) directly benefit from NDAA procurement provisions.' },
            { bill:'Inflation Reduction Act', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed Democratic spending bill as promised — pharma donors ($290K) opposed the drug pricing negotiation provisions.' },
            { bill:'FISA Reauthorization', vote:'Yea', voteClass:'yea', alignment:'partial', matter:'Voted for surveillance renewal — intelligence community ties from military background, but some constituents raised civil liberty concerns.' },
          ],
          maloy: [
            { bill:'H.R. 1 (Lower Energy Costs Act)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Backed energy production expansion as promised — oil & gas ($210K) and mining ($180K) donors are top contributors.' },
            { bill:'Secure the Border Act (H.R. 2)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Supported border security consistent with campaign pledge — key issue for rural District 2 district.' },
            { bill:'National Defense Authorization Act FY2025', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Backed defense spending for Hill AFB and Utah defense contractors — aligned with district employment and donor base.' },
            { bill:'Federal Lands Management Reform Act', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Supported increased state input on federal land decisions — ranching/agriculture donors ($150K) depend on grazing access.' },
            { bill:'Continuing Resolution (Gov\'t Funding)', vote:'Yea', voteClass:'yea', alignment:'partial', matter:'Voted for short-term spending to avoid shutdown despite pledging fiscal restraint — pragmatism over principle.' },
          ],
          bilzerian: [
            { bill:'No Federal Voting Record', vote:'Not Voting', voteClass:'notvoting', alignment:'partial', matter:'As a first-time candidate, Bilzerian has no congressional voting record. His self-funded campaign ($1.2M) limits outside donor influence but raises questions about personal wealth driving political access.' },
          ],
          gallrein: [
            { bill:'No Federal Voting Record Yet', vote:'Not Voting', voteClass:'notvoting', alignment:'partial', matter:'As Republican nominee for KY-04, Gallrein has no federal voting record. His agriculture/restaurant donor base ($320K + $140K) suggests priorities in farm and small business policy.' },
          ],
          kennedy: [
            { bill:'No Federal Voting Record — State Record Only', vote:'Not Voting', voteClass:'notvoting', alignment:'partial', matter:'Kennedy served in Utah House 2013-2020 but has no federal record. Health sector donors ($580K Pharma) suggest healthcare policy focus if elected to Congress.' },
          ],
          boebert: [
            { bill:'Bipartisan Safer Communities Act', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed all gun control as promised — consistent with Second Amendment absolutist platform and firearms industry support.' },
            { bill:'Debt Ceiling Suspension (Fiscal Responsibility Act)', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed spending compromise — pledged to reject any deal that didn\'t include deep spending cuts.' },
            { bill:'Continuing Resolution (Gov\'t Funding)', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Voted against stopgap funding — consistent with opposition to business-as-usual spending and government bloat.' },
            { bill:'Impeachment of DHS Secretary Mayorkas', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Supported impeachment over border security failures — fulfilled pledge to hold Biden administration accountable.' },
            { bill:'Ukraine Supplemental Aid Package', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed foreign military spending as promised — "America First" position resonates with small-dollar donor base.' },
          ],
          gaetz: [
            { bill:'Motion to Vacate Speaker McCarthy', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Led historic ouster effort — fulfilled anti-establishment pledge to challenge GOP leadership regardless of political cost.' },
            { bill:'Ukraine Supplemental Aid Package', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed foreign military spending — consistent with non-interventionist "America First" platform.' },
            { bill:'FISA Reauthorization', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed warrantless surveillance — civil liberties champion stance consistent with libertarian-leaning donor base.' },
            { bill:'Continuing Resolution (Gov\'t Funding)', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed stopgap spending — pledged to force real budget negotiations rather than continuing resolutions.' },
            { bill:'National Defense Authorization Act FY2024', vote:'Nay', voteClass:'nay', alignment:'partial', matter:'Opposed NDAA despite supporting military — objected to spending levels and "woke" provisions in the final bill.' },
          ],
          mtg: [
            { bill:'Ukraine Supplemental Aid Package', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed foreign aid as pledged — "not one more penny to Ukraine" was a core campaign promise aligned with populist base.' },
            { bill:'Debt Ceiling Deal (Fiscal Responsibility Act)', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Rejected spending compromise — demanded deeper cuts consistent with fiscal hawk positioning.' },
            { bill:'Motion to Vacate Speaker McCarthy', vote:'Not Voting', voteClass:'notvoting', alignment:'partial', matter:'Did not vote despite anti-establishment brand — complex loyalty dynamics after McCarthy gave her committee seats back.' },
            { bill:'FISA Reauthorization', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed surveillance state consistent with anti-establishment and civil liberties position.' },
            { bill:'Bipartisan Infrastructure Law', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed bipartisan spending deal — labeled it "Communist infrastructure bill" in line with hard-right fiscal stance.' },
          ],
          tgabbard: [
            { bill:'Confirming role as Director of National Intelligence', vote:'Exec Order', voteClass:'execorder', alignment:'kept', matter:'Appointed by Trump as DNI — fulfills her pivot from Democratic congresswoman to national security hawk in the MAGA orbit.' },
            { bill:'Stop Arming Terrorists Act (former House bill)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Her signature legislation opposed CIA weapons programs for Syrian rebels — consistent with non-interventionist brand.' },
            { bill:'Impeachment of President Trump (2019)', vote:'Not Voting', voteClass:'notvoting', alignment:'partial', matter:'Voted "present" rather than Yes or No — angered both parties. Demonstrated independence but was criticized as fence-sitting.' },
            { bill:'Tulsi Aloha PAC spending controversy', vote:'Not Voting', voteClass:'notvoting', alignment:'broken', matter:'Campaign finance reports showed PAC spent heavily on travel and personal security — raised questions about donor fund usage.' },
          ],
          hegseth: [
            { bill:'No Legislative Voting Record', vote:'Not Voting', voteClass:'notvoting', alignment:'partial', matter:'As Defense Secretary nominee (not a legislator), Hegseth has no voting record. His Fox News advocacy positions serve as his policy track record.' },
            { bill:'Pentagon DEI Program Elimination (Policy Directive)', vote:'Exec Order', voteClass:'execorder', alignment:'kept', matter:'Directed elimination of military DEI programs — fulfilled core campaign advocacy position from Fox News era.' },
            { bill:'Military Readiness & Lethality Review', vote:'Exec Order', voteClass:'execorder', alignment:'kept', matter:'Ordered comprehensive review of military readiness — aligned with "warrior culture" restoration pledge.' },
          ],
          lyman: [
            { bill:'Utah H.B. 148 (Transfer of Public Lands Act)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Voted for the landmark bill demanding federal transfer of public lands to Utah — the foundation of his entire political career and gubernatorial platform.' },
            { bill:'Recapture Canyon ATV Protest Ride (2014)', vote:'Not Voting', voteClass:'notvoting', alignment:'broken', matter:'Led an illegal ATV ride through protected federal land, resulting in a federal misdemeanor conviction. Actions contradicted stated respect for rule of law.' },
            { bill:'Utah H.B. 357 (Constitutional Carry Expansion)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Voted to expand Utah constitutional carry provisions — consistent with strong Second Amendment stance and rural conservative base in San Juan County.' },
            { bill:'Utah H.B. 469 (Great Salt Lake Preservation)', vote:'Nay', voteClass:'nay', alignment:'partial', matter:'Opposed environmental spending measure — consistent with anti-regulation stance but contradicted broader Utah conservation consensus.' },
            { bill:'Utah S.B. 127 (Tax Reform Package)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Supported tax restructuring — aligned with fiscal conservatism platform and goal to eventually abolish state income tax.' },
          ],
          cstewart: [
            { bill:'FISA Section 702 Reauthorization', vote:'Yea', voteClass:'yea', alignment:'partial', matter:'Supported surveillance reauthorization as Intel Committee member — national security priority over civil liberties concerns he acknowledged but deprioritized.' },
            { bill:'FY2023 Omnibus Appropriations', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed $1.7T spending bill consistent with fiscal conservatism pledge — one of the reliable No votes on omnibus packages throughout his tenure.' },
            { bill:'National Defense Authorization Act FY2023', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Backed defense spending as former B-1 bomber pilot — defense/aerospace donors ($340K) aligned with military readiness priorities.' },
            { bill:'Colorado River Drought Contingency Act', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Supported Western water compact protecting Utah\'s allocation — consistent with District 2 district priorities and real estate donors dependent on water stability.' },
            { bill:'Bipartisan Infrastructure Law (H.R. 3684)', vote:'Nay', voteClass:'nay', alignment:'partial', matter:'Opposed the $1.2T infrastructure package despite Utah receiving billions — fiscal concerns outweighed infrastructure benefits for his district.' },
          ],
          rfine: [
            { bill:'FL H.B. 1 (Universal School Choice)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Championed Florida\'s universal ESA expansion — consistent with school choice platform. Education reform PAC donors ($180K) aligned with this priority.' },
            { bill:'FL Anti-BDS Resolution (H.R. 545)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Authored anti-BDS resolution in Florida House — signature pro-Israel issue and centerpiece of his planned federal legislative agenda.' },
            { bill:'FL H.B. 1421 (Gender Transition Procedures Ban for Minors)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Voted for ban on gender transition procedures for minors — consistent with social conservative platform and base in Brevard County.' },
            { bill:'FL S.B. 252 (Anti-Vaccine Mandate Bill)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Co-sponsored anti-vaccine mandate legislation — fulfilled campaign promise to block employer and government vaccination requirements.' },
            { bill:'FL State Budget FY2024 ($117B)', vote:'Yea', voteClass:'yea', alignment:'partial', matter:'Voted for Florida\'s record $117B budget despite claiming fiscal conservatism — pragmatism over stated spending restraint principles.' },
          ],
          bmoore: [
            { bill:'National Defense Authorization Act FY2025', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Backed defense spending protecting Hill Air Force Base funding and F-35 expansion — defense/aerospace donors ($280K) directly benefit from NDAA procurement.' },
            { bill:'Bipartisan Infrastructure Law (H.R. 3684)', vote:'Nay', voteClass:'nay', alignment:'broken', matter:'Voted against the infrastructure bill despite campaigning on infrastructure priorities — $3.4B for Utah roads, water, and broadband were in the package.' },
            { bill:'Inflation Reduction Act', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed Democratic spending bill as Ways & Means member — consistent with anti-tax-increase platform and opposition to new government spending.' },
            { bill:'Great Salt Lake Recovery Act (H.R. 4890)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Co-introduced legislation to fund Great Salt Lake recovery — fulfilled environmental conservation pledge for northern Utah.' },
            { bill:'Tax Cuts and Jobs Act Extension Provisions', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Supported extending 2017 tax cuts through Ways & Means Committee — consistent with anti-tax-increase platform and small business donor base ($320K).' },
            { bill:'Continuing Resolution (Gov\'t Funding)', vote:'Yea', voteClass:'yea', alignment:'partial', matter:'Voted for short-term funding to avoid shutdown despite pledging fiscal restraint — chose pragmatism over principle to protect Hill AFB operations.' },
          ],
          jpetro: [
            { bill:'Layton FY2025 Budget ($128M)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Approved city budget with increased public safety and road maintenance funding — consistent with campaign infrastructure and safety pledges.' },
            { bill:'Layton Crossing Development Approval', vote:'Signed', voteClass:'signed', alignment:'partial', matter:'Approved major commercial development with conditions — delivered growth but some residents felt public input process was insufficient despite campaign pledge.' },
            { bill:'Police Department Staffing Expansion (Phase 1)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Authorized hiring of 6 additional Layton PD officers — Phase 1 of promised 12-officer expansion. Public safety donors and community groups aligned.' },
            { bill:'East Layton Residential Zoning Amendment', vote:'Signed', voteClass:'signed', alignment:'broken', matter:'Approved rezoning of agricultural buffer land for residential development — contradicted campaign pledge to protect farmland buffer zones on Layton\'s eastern edge.' },
            { bill:'Hill AFB Noise Impact Coordination MOU', vote:'Not Voting', voteClass:'notvoting', alignment:'partial', matter:'Formal memorandum of understanding with Hill AFB on F-35 noise impacts still in draft — meetings ongoing but no binding agreement reached despite campaign commitment.' },
          ],
          jstevenson: [
            { bill:'Utah S.B. 110 (Water Conservation Amendments)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Voted for water district metering and tiered pricing reforms — consistent with water conservation platform and Davis County infrastructure priorities.' },
            { bill:'Utah FY2024 State Budget ($28.8B)', vote:'Yea', voteClass:'yea', alignment:'broken', matter:'Approved state budget growing 8.4% while CPI was ~2.2% — contradicted stated position that growth should not exceed inflation.' },
            { bill:'Utah S.B. 211 (Davis County Tech Development Zone)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Authored bill creating technology development zone in Davis County — economic development donors ($220K) positioned to benefit from zone incentives.' },
            { bill:'I-15 Layton/Clearfield Interchange Funding', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Secured UDOT appropriations for critical I-15 interchange improvements — directly benefits Davis County commuters and transportation donors ($140K).' },
            { bill:'UTA FrontRunner Extension Study', vote:'Not Voting', voteClass:'notvoting', alignment:'broken', matter:'Promised feasibility study for FrontRunner extension to West City at 2022 GOP meeting — no study commissioned or funded as of 2025.' },
          ],
          tlee: [
            { bill:'Utah H.B. 215 (Utah Fits All Scholarship Act)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Voted for universal $8,000 ESA school choice program — consistent with education choice platform. Passed House 44-28.' },
            { bill:'Utah H.B. 54 (Income Tax Reduction)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Supported reducing Utah income tax from 4.65% to 4.55% — consistent with tax-cut priorities for District 16 families and businesses.' },
            { bill:'Utah H.B. 312 (Occupational Licensing Expansion)', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed expanding licensing requirements for new professions — consistent with free-market, anti-regulation platform and small business donor base.' },
            { bill:'District 16 Road Funding Bill', vote:'Not Voting', voteClass:'notvoting', alignment:'broken', matter:'Promised targeted road funding bill for Layton (District 16) during 2022 campaign — no such bill introduced in 2023 or 2024 legislative sessions.' },
            { bill:'Utah H.B. 182 (Small Business Permitting Reform)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Introduced bill streamlining license renewal for businesses under 10 employees — passed Commerce Committee 8-2. Pending full House vote.' },
          ],
          sadams: [
            { bill:'Utah H.B. 215 (Utah Fits All Scholarship Act)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Used Senate President authority to ensure floor consideration and passage 20-9 — instrumental in creating universal school choice for all Utah families.' },
            { bill:'Utah FY2024 State Budget ($28.8B)', vote:'Yea', voteClass:'yea', alignment:'broken', matter:'Approved budget growing 8.4% vs ~2.2% CPI under his Senate leadership — contradicted stated fiscal restraint principles.' },
            { bill:'I-15 Davis/Weber County Corridor Funding ($280M)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Secured $280M for I-15 corridor improvements in Davis and Weber counties — directly benefits his Layton-area constituents and transportation donors.' },
            { bill:'Utah Water Conservation Package (SB 110 + companion bills)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Led passage of comprehensive water conservation legislation — critical for Great Salt Lake and Davis County water sustainability.' },
            { bill:'Legislative Term Limits Floor Vote', vote:'Not Voting', voteClass:'notvoting', alignment:'broken', matter:'Publicly expressed openness to term limits but no bill received a Senate floor vote under his presidency (2019-2025) — reform stalled in committee.' },
            { bill:'Great Salt Lake Water Compact Legislation', vote:'Not Voting', voteClass:'notvoting', alignment:'partial', matter:'Expressed support for comprehensive Great Salt Lake water legislation in March 2025 but no formal bill sponsored or introduced as of mid-2025.' },
          ],
          emendenhall: [
            { bill:'SLC Affordable Housing Master Plan ($70M)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Signed and funded 5-year affordable housing plan — $70M committed to new units and tenant protections. Housing advocacy donors aligned.' },
            { bill:'Climate Positive 2040 Executive Order', vote:'Exec Order', voteClass:'execorder', alignment:'kept', matter:'Committed SLC to carbon neutrality by 2040 and 100% renewable electricity for city operations by 2030 — environmental groups ($180K) strongly supported.' },
            { bill:'Winter Shelter Capacity Pledge (2022-23)', vote:'Signed', voteClass:'signed', alignment:'broken', matter:'Pledged zero unsheltered nights during winter — over 200 individuals remained unsheltered on peak January nights per city shelter survey.' },
            { bill:'Police Reform Implementation Plan', vote:'Signed', voteClass:'signed', alignment:'broken', matter:'Promised comprehensive police reform report by Q2 2022 — released 18 months late in December 2023. Reform advocates and civil rights donors criticized the delay.' },
            { bill:'$100M Affordable Housing Bond (Nov 2025 Ballot)', vote:'Exec Order', voteClass:'execorder', alignment:'partial', matter:'Proposed $100M general obligation bond for affordable housing — pending voter approval. Ambitious but outcome depends on ballot measure passage.' },
          ],
          jwilson: [
            { bill:'SL County Homeless Action Plan (Shelter +430 beds)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Expanded shelter capacity by 430 beds through 2023 — fulfilled Homeless Action Plan pledge with county-funded expansions and service provider contracts.' },
            { bill:'Pretrial Services Reform Program', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Launched pretrial services reducing unnecessary detention for low-risk defendants — 34% reduction confirmed. Cost-effective at $28/day vs $65/day for jail.' },
            { bill:'ARPA Public Health Deployment ($180M)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Secured and deployed $180M in federal ARPA funds for county public health, behavioral health, and housing — delivered on post-COVID infrastructure pledge.' },
            { bill:'Affordable Housing Trust Fund (FY2023)', vote:'Signed', voteClass:'signed', alignment:'broken', matter:'Pledged $20M annual trust fund contribution — actual FY2023 contribution was $8.4M (42% of goal). Administration cited competing budget priorities.' },
            { bill:'County Jail Modernization Plan', vote:'Not Voting', voteClass:'notvoting', alignment:'broken', matter:'Promised facility plan by 2022 — released in late 2024, two years late with significant cost overruns in assessments.' },
          ],
          bwilson: [
            { bill:'Utah H.B. 215 (Utah Fits All Scholarship Act)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'As House Speaker, directed procedural framework ensuring passage 44-28 — decisive leadership on creating universal $8,000 ESA school choice program.' },
            { bill:'Utah H.B. 54 & predecessors (Income Tax Reductions)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Led sequential income tax reductions from 4.95% to 4.55% across multiple sessions — fulfilled core tax reform promise to Utah taxpayers.' },
            { bill:'Utah FY2023 State Budget ($24.9B)', vote:'Yea', voteClass:'yea', alignment:'broken', matter:'State budget grew 42% under his speakership (FY2019-FY2023) from $17.5B to $24.9B — far exceeding inflation and contradicting fiscal restraint principles.' },
            { bill:'Utah S.B. 110 (Water Conservation Amendments)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Supported comprehensive water conservation legislation including metering requirements — critical for Great Salt Lake and Utah\'s long-term water security.' },
            { bill:'House Committee Vote Transparency Reform', vote:'Not Voting', voteClass:'notvoting', alignment:'broken', matter:'Pledged full committee vote transparency — only partially implemented. Many standing committee votes remain unrecorded as of 2024.' },
          ],
          biden: [
            { bill:'Infrastructure Investment and Jobs Act (2021)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Delivered the "Build Back Better" infrastructure promise — roughly $1.2T for roads, bridges, broadband, and water, with bipartisan support and projects still breaking ground in 2026.' },
            { bill:'Inflation Reduction Act (2022)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Fulfilled core climate and drug-pricing pledges — ~$370B in clean-energy investment plus Medicare\'s first power to negotiate prescription prices and a $35 insulin cap.' },
            { bill:'Bipartisan Safer Communities Act (2022)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Signed the first major federal gun-safety law in nearly 30 years — honored a long-standing pledge after years of stalled efforts.' },
            { bill:'Student Loan Forgiveness Plan', vote:'Exec Order', voteClass:'execorder', alignment:'broken', matter:'Promised broad student-debt cancellation, but the Supreme Court struck down the main plan in 2023, leaving the central version of the pledge unfulfilled.' },
            { bill:'June 2024 Border Asylum Restriction', vote:'Exec Order', voteClass:'execorder', alignment:'partial', matter:'After a bipartisan border deal collapsed, he reversed course and tightened asylum by executive action — a partial pivot from his day-one reform promise under political pressure.' },
          ],
          obama: [
            { bill:'Affordable Care Act (2010)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Delivered his signature healthcare promise, covering ~20M people — though his "keep your plan" pledge was rated false after some plans were cancelled.' },
            { bill:'American Recovery and Reinvestment Act (2009)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Fulfilled the pledge to confront the financial crisis with stimulus — $787B plus the auto bailout, credited with stabilizing the economy at the cost of higher deficits.' },
            { bill:'Dodd-Frank Wall Street Reform (2010)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Honored the promise to re-regulate Wall Street after 2008, creating the Consumer Financial Protection Bureau.' },
            { bill:'Paris Climate Agreement (2016)', vote:'Exec Order', voteClass:'execorder', alignment:'kept', matter:'Met his climate-leadership pledge by joining Paris — though entering by executive action left it vulnerable to a successor\'s withdrawal.' },
            { bill:'Executive Order to Close Guantanamo Bay', vote:'Exec Order', voteClass:'execorder', alignment:'broken', matter:'Signed a day-two order to close the prison within a year; congressional resistance and his own caution left it open at the end of both terms.' },
          ],
          gwbush: [
            { bill:'Bush Tax Cuts (2001 & 2003)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Delivered the promised tax cuts — but they helped turn a budget surplus into deficits, a tension with his fiscal-conservative brand.' },
            { bill:'No Child Left Behind Act (2002)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Fulfilled his "compassionate conservative" education pledge with testing-based accountability — later judged too rigid and rolled back.' },
            { bill:'Medicare Part D (2003)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Created prescription-drug coverage for seniors — the largest Medicare expansion in its history, though it added to long-term costs.' },
            { bill:'Iraq War Authorization (2002)', vote:'Signed', voteClass:'signed', alignment:'broken', matter:'Justified by WMD claims that proved false; the war\'s cost and length became the defining controversy of his presidency.' },
            { bill:'Comprehensive Immigration Reform (2007)', vote:'Not Voting', voteClass:'notvoting', alignment:'broken', matter:'Pushed hard for a path to legal status, but the bill was blocked in the Senate — a promise he could not deliver.' },
          ],
          sanders: [
            { bill:'Iraq War Authorization (2002)', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Voted against the Iraq War as a House member — a defining early stand consistent with his lifelong anti-war record.' },
            { bill:'USA PATRIOT Act', vote:'Nay', voteClass:'nay', alignment:'kept', matter:'Opposed the surveillance expansion on civil-liberties grounds — consistent with his privacy and constitutional positions.' },
            { bill:'Yemen War Powers Resolution (2019)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Led the bipartisan effort to end U.S. support for the Saudi-led war — fulfilling his pledge to reclaim congressional war powers.' },
            { bill:'$15 Minimum Wage Amendment (2021)', vote:'Yea', voteClass:'yea', alignment:'kept', matter:'Forced a Senate vote on his signature wage hike — it failed, but he kept the promise to put colleagues on record.' },
            { bill:'Inflation Reduction Act (2022)', vote:'Yea', voteClass:'yea', alignment:'partial', matter:'Backed the climate and drug-pricing law while publicly arguing it fell short of the Medicare for All and Green New Deal scale he campaigns on.' },
          ],
          nhaley: [
            { bill:'SC Confederate Flag Removal (2015)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'As governor, led the removal of the Confederate flag from the SC State House grounds after the Charleston church massacre — her defining act of leadership.' },
            { bill:'SC 20-Week Abortion Ban (2016)', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Signed one of the nation\'s stricter abortion limits as governor — consistent with the pro-life identity she carried into national politics.' },
            { bill:'SC Voter ID Law', vote:'Signed', voteClass:'signed', alignment:'kept', matter:'Backed and defended voter-ID requirements — aligned with her conservative platform, though critics raised access concerns.' },
            { bill:'No Federal Legislative Record', vote:'Not Voting', voteClass:'notvoting', alignment:'partial', matter:'Haley has never served in Congress; her record is as SC governor and UN Ambassador, so federal promise-tracking rests on executive and diplomatic actions rather than floor votes.' },
          ],
          rfkjr: [
            { bill:'HHS Vaccine Advisory Overhaul (2025)', vote:'Exec Action', voteClass:'execorder', alignment:'partial', matter:'Reshuffled federal vaccine advisory panels as promised — fulfilling his "transparency" pledge to supporters while alarming public-health experts who cite established vaccine science.' },
            { bill:'Food Additive & Dye Phase-Out Directive (2025)', vote:'Exec Action', voteClass:'execorder', alignment:'partial', matter:'Began pressing to remove synthetic dyes and certain additives under the MAHA agenda — an early step toward a signature promise still being implemented.' },
            { bill:'No Congressional Voting Record', vote:'Not Voting', voteClass:'notvoting', alignment:'partial', matter:'As an environmental lawyer turned HHS Secretary, Kennedy has no legislative voting record; his promises will be judged by regulatory action across FDA, CDC, and NIH.' },
          ],
          dballard: [
            { bill:'No Federal Voting Record — Challenger', vote:'Not Voting', voteClass:'notvoting', alignment:'partial', matter:'As a Democratic challenger in heavily Republican UT-1, Ballard has no congressional record; his small-dollar, no-corporate-PAC pledge and veterans-and-rural-health focus are the test of his platform.' },
          ],
          jjohnson: [
            { bill:'No Federal Voting Record — Challenger', vote:'Not Voting', voteClass:'notvoting', alignment:'partial', matter:'As a Democratic challenger in UT-4, Johnson has no congressional record; her platform centers on public-school funding, ACA protection, and Wasatch Front air quality.' },
          ],
        };
        const vr = votingRecords[id];
        if (!vr || !vr.length) return '';
        // ── WHICH LANE IS THIS SELECTION ACTUALLY ABOUT? ────────────────────────
        // Read from the rows, not from a list of names: an entry whose position is
        // "Signed" or "Exec Order" is not a roll call, and everything this block used
        // to print around such a row — "🗳️ Voting Record Highlights", "5 votes
        // tracked", "LEGISLATIVE ACTIONS", a Congress.gov roll-call source note — was
        // vote vocabulary on someone who casts no votes. Presidents, governors and
        // mayors all landed here. The lane decides the wording once, and the rows
        // themselves are untouched.
        const _vrActionLane = vr.some(function(v){ return /^(signed|exec)/i.test(String(v.vote || '')); });
        const alignLabel = _vrActionLane
          // Record vocabulary, matching the Official Record's row chips — never the
          // promise-grade "Kept / Broken" pair, which is the other product this pass
          // retired.
          ? { kept:'✓ Backed up', broken:'⚠ Says one thing, does another', partial:'◑ Mixed record' }
          : { kept:'✓ Kept', broken:'✗ Broken', partial:'~ Partial' };
        // The badge counts the formal actions actually on file (window.EXEC_ACTIONS,
        // the same pool behind the Word vs Action lens tabs), not the short curated
        // annotated selection below, so "Full Record of Formal Actions" agrees with
        // the action count up top. Curated length remains the fallback.
        var _vrOnFileN = vr.length;
        if (_vrActionLane) {
          try {
            var _vrEA = window.EXEC_ACTIONS && window.EXEC_ACTIONS[id];
            if (_vrEA && _vrEA.length) _vrOnFileN = _vrEA.length;
          } catch (e) {}
        }
        const vrRows = vr.map(function(v) {
          return '<div class="vr-row">' +
            '<div style="display:flex;align-items:flex-start;gap:0.6rem;margin-bottom:0.35rem;">' +
              '<div style="flex:1;min-width:0;">' +
                '<div style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.82rem;color:white;letter-spacing:0.01em;margin-bottom:0.3rem;">' + v.bill + '</div>' +
                '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:0.35rem;">' +
                  '<span class="vr-vote-pill vr-vote-' + v.voteClass + '">' + v.vote + '</span>' +
                  '<span class="vr-align-pill vr-align-' + v.alignment + '">' + (alignLabel[v.alignment]||v.alignment) + '</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div style="font-size:0.75rem;color:#7596c0;line-height:1.55;margin-top:0.25rem;padding-left:0;">' +
              '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.6rem;letter-spacing:0.08em;text-transform:uppercase;color:#4e72a0;">Why This Matters:</span> ' + v.matter +
            '</div>' +
          '</div>';
        }).join('');
        // Voting Record Highlights — a scannable lead-in surfacing the few most
        // significant votes, above the full record.
        const _vrHiCards = vr.slice(0, 3).map(function(v){
          return '<div style="background:rgba(10,15,30,0.55);border:1px solid rgba(255,255,255,0.06);border-radius:0.65rem;padding:0.6rem 0.7rem;margin-bottom:0.45rem;">' +
            '<div style="display:flex;align-items:flex-start;justify-content:space-between;gap:0.5rem;">' +
              '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.78rem;color:white;line-height:1.35;min-width:0;">' + v.bill + '</span>' +
              '<span class="vr-align-pill vr-align-' + v.alignment + '" style="flex-shrink:0;">' + (alignLabel[v.alignment]||v.alignment) + '</span>' +
            '</div>' +
            '<div style="margin-top:0.4rem;"><span class="vr-vote-pill vr-vote-' + v.voteClass + '">' + v.vote + '</span></div>' +
          '</div>';
        }).join('');
        // Two layers, one section. The live slot is filled by
        // _pdxHydrateVoteHighlights from the actual roll-call record the profile
        // fetches (see that function's note); it renders as nothing until — and
        // unless — that record is warm. The curated selection below it is the
        // annotated sample it always was, and says so: the label and the source note
        // both name it a selection.
        //   The kept / partial / broken tally that used to sit here is GONE. Three
        // chips reading "Kept Word" and "Broke Word" over five hand-picked rows was a
        // second integrity product on a page that is supposed to have exactly one, and
        // scoping it to the sample only ever made it a smaller rival, not a smaller
        // claim. What each row shows about a stated position is still on the row, in
        // the record's own vocabulary; nothing counts it up into a rate here.
        //   The whole section is congressional-only. Its live layer is roll-call
        // highlights, which never warm for a president, and its curated layer led with
        // "🗳️ Voting Record Highlights" over a list of signed orders. On the ✒️ lane
        // the Official Record now carries the enactment ledger instead, so this block
        // renders nothing rather than a second, vote-worded record.
        const _vrHighlightsSection = (vr.length >= 2 && !_vrActionLane)
          ? '<div class="modal-section" id="pdx-vrhi" data-pdx-vrhi-pid="' + id + '">' +
              '<div class="modal-section-title">\u{1F5F3}️ Voting Record Highlights</div>' +
              '<div class="pdx-vrhi-live" hidden></div>' +
              // Cold-open placeholder. The roll-call record is fetched async, so on a
              // first open this section would otherwise open on the curated sample
              // alone with no hint that the real record is on its way. One quiet line,
              // no count and no score — there is nothing true to put a number on yet.
              // _pdxHydrateVoteHighlights drops it the moment the record paints, and
              // also when a load has landed and produced nothing, so it can never sit
              // there claiming to be loading something that already finished. The
              // wording matches the hero's warming sub-line in word-action.js — same
              // fetch, and on a cold open both can be on screen at once.
              '<div class="pdx-vrhi-wait">Loading the record…</div>' +
              '<div class="pdx-vrhi-curated">' +
                '<div class="pdx-vrhi-cur-hd">\u{1F4CE} Annotated selection · ' + vr.length + ' vote' + (vr.length === 1 ? '' : 's') + ' with a why-this-matters note</div>' +
                _vrHiCards +
              '</div>' +
              '<p class="src-note">These are ' + vr.length + ' annotated vote' + (vr.length === 1 ? '' : 's') + ' — each picked for what it shows about a stated position — not everything on the roll call, and not a tally of anything. The full, filterable record is below.</p>' +
            '</div>'
          : '';
        // One renderer, two stages. The highlights above are official-record
        // headlines and belong on the spine; the full table below is deep record and
        // belongs in the votes drawer. Emitting the spine sentinel between them lets
        // PDXProfileSpine split this block where it should be split, without moving
        // a line of the markup that builds either half.
        return _vrHighlightsSection +
          '<!--PDXSP:dw:votes-->' +
          '<div class="modal-section">' +
          '<div class="modal-section-title">' + (_vrActionLane
            ? '\u{270D}\u{FE0F} Full Record of Formal Actions'
            : '\u{1F5F3}\u{FE0F} Full Voting Record') + '</div>' +
          '<div style="background:rgba(10,15,30,0.5);border:1px solid rgba(255,255,255,0.06);border-radius:0.875rem;overflow:hidden;">' +
            '<div style="display:flex;align-items:center;gap:0.5rem;padding:0.6rem 0.875rem;background:rgba(96,165,250,0.06);border-bottom:1px solid rgba(255,255,255,0.06);">' +
              '<span style="font-family:\'Bebas Neue\',sans-serif;font-size:0.85rem;letter-spacing:0.1em;color:#60a5fa;">' +
                (_vrActionLane ? 'EXECUTIVE ACTIONS' : 'LEGISLATIVE ACTIONS') + '</span>' +
              '<span style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.55rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;background:rgba(96,165,250,0.12);border:1px solid rgba(96,165,250,0.25);color:#60a5fa;padding:0.1rem 0.4rem;border-radius:999px;">' +
                _vrOnFileN + (_vrActionLane
                  ? ' action' + (_vrOnFileN === 1 ? '' : 's') + ' on file'
                  : ' vote' + (vr.length === 1 ? '' : 's') + ' tracked') + '</span>' +
            '</div>' +
            vrRows +
          '</div>' +
          '<p style="font-size:0.6rem;color:#4e72a0;line-height:1.5;margin:0.5rem 0 0;text-align:center;">' + (_vrActionLane
            ? 'Executive actions from the Federal Register, GPO, White House and state executive records.'
            : 'Voting data from Congress.gov, Clerk.house.gov, Senate.gov roll calls, and state legislative records.') + '</p>' +
        '</div>';
      })()}

      <!--PDXSP:record-->
      <!-- 🕳 WHAT THE RECORD CAN'T TEST YET — our own homework on this file, at a
           durable address (/p/<pid>#gaps, mapped by person-file.js). Every gaps.js
           gap, in two groups: what we are still looking for, and what is on file
           and deliberately held out of the number by the circularity rule, the
           one-scored-item-per-issue rule and the publication floor.

           IT MOUNTS AT THE FOOT OF THE RECORD STAGE, NOT BESIDE THE SCORE. (It
           sat in the receipts stage; it moved under the voting highlights so the
           Evidence section ends on the evidence and the voting highlights and
           bills come straight after it. The sponsored-bills section is placed
           ahead of it by person-bills.js.) The Direction
           Match card already carries the interactive version of this list inside
           its apparatus fold — with the discussion thread and the lead cards on
           each row — and two lead-taking surfaces a screen apart is one too many.
           This one is the complete, citable statement: plain rows, no thread
           mounts (a gap:pid:slug thread target can only be addressed once per
           page), no cap on the tail. Documentation status only: nothing in it is a
           grade, a percentage, or a claim about the person. Renders '' when there
           is nothing honest to name. -->
      <!--PDXSP:dw:behind-->
      ${(window.PDXGaps && typeof window.PDXGaps.sectionHtml === 'function')
        ? (function(){ try { return window.PDXGaps.sectionHtml(id, p); } catch(e){ return ''; } })()
        : ''}

      <!--PDXSP:tension-->
      <!-- Extra sections (alerts, info boxes) -->
      ${extraSections}

      <!--PDXSP:tension-->
      <!-- In the Spotlight — Current Events & Controversies (rides next to Flashpoints) -->
      ${(function(){
        const spotlightData = (window.SPOTLIGHT_DATA = window.SPOTLIGHT_DATA || {});
        // ── In the Spotlight — politician-specific, accountability-linked ──────
        // Surfaces THIS official's own record and ties it to the accountability
        // analysis. The same kept/broken promises the analysis draws on are shown
        // here as its *drivers* — each
        // tagged ▲/▼ and tappable to open the full accountability analysis. An
        // optional per-document `spotlight` array lets curators attach specific
        // issues/events and flag whether each helps or hurts the score (impact:
        // 'positive' | 'negative', plus optional `category` matching an
        // accountability category key). Curated news from the SPOTLIGHT_DATA map
        // and on-document entries without an impact are shown as context. Falls
        // back to a clean, honest empty state when there is nothing to show.
        // The parenthetical naming the OTHER lane has to be office-aware. A
        // president is never told their Official Record is made of votes — that is
        // the same claim the merged record section stopped making, and a sub-line is
        // exactly where it survives unnoticed.
        var _slExecLane = false;
        try {
          _slExecLane = !!(window.PDXExecRecord && typeof window.PDXExecRecord.eligible === 'function'
            && window.PDXExecRecord.eligible(id));
        } catch (e) {}
        // One plain line; the longer explainer and its repeat are retired.
        var _slFirst = (p && p.name) ? String(p.name).trim().split(/\s+/).pop() : 'this official';
        var slTitle = '<div class="modal-section-title">\u{1F526} In the Spotlight · Accountability</div>' +
          '<p class="modal-section-sub pdx-sl-what"><b>What this is:</b> the moments when ' + _slFirst +
          '’s public statements or conduct drew the most attention, each with its source. Kept apart from the ' +
          (_slExecLane
            ? '\u{270D}\u{FE0F} Official Record (laws signed, vetoes and orders)'
            : '\u{1F3DB}\u{FE0F} Official Record (votes and formal actions)') + '.</p>';
        var safeSlId = String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
        var _slLast = (p && p.name) ? String(p.name).trim().split(/\s+/).pop() : 'this official';

        function _slHumanize(s) {
          return String(s).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ')
            .replace(/\s+/g, ' ').trim().replace(/\b\w/g, function(c) { return c.toUpperCase(); });
        }

        // Classify a REAL curated item by the kind of thing it is — a
        // controversy, a piece of legislation, a public statement, or a key
        // campaign/office event — using keyword heuristics over its own headline
        // and facts. This only re-labels existing, sourced text (it never invents
        // content) so each card announces what it is at a glance and controversies
        // read distinctly from routine news. Order matters: the most consequential
        // signal a card can carry wins.
        function _slClassifyNews(headline, facts) {
          var t = String(headline || '') + ' ' + String(facts || '').replace(/<[^>]*>/g, ' ');
          if (/scrutiny|controvers|under fire|allegation|criticism|rebuke|ethics|conviction|questions? raised|misdemeanor|\bprobe\b|investigat|fire over|backlash|lawsuit|sued|unconstitutional|draws? .*question/i.test(t))
            return { badge: '🚩 Controversy', accent: '248,113,113' };
          if (/\bh\.?\s?b\.?\s?\d|\bs\.?\s?b\.?\s?\d|\bbill\b|signed|sponsor|co-spons|introduced|\bpassed\b|enacted|\blaw\b|amendment|resolution|reauthor|filibuster|\bveto|legislation|advances?\b/i.test(t))
            return { badge: '📋 Key Legislation', accent: '96,165,250' };
          if (/secured \$|\bfunding\b|\$\d|grant\b|approved|appointed|wins?\b|elected|polling|leads? in|re-?emerges|launch|mounts?|runs? in|campaign/i.test(t))
            return { badge: '🏛️ Key Event', accent: '120,180,140' };
          if (/announce|testif|argued|defend|called for|champions?|push(?:es|ed|ing)?\b|\bvows?\b|warned|statement|\bsaid\b|centers?\b|backs?\b|opposes?\b|supports?\b/i.test(t))
            return { badge: '🗣️ Public Statement', accent: '245,200,66' };
          return { badge: '📰 In the News', accent: '96,165,250' };
        }

        // Detect the issue area a REAL item touches from its own text and return a
        // short, alignment-flavored label. The label echoes the People's Mandate
        // issue vocabulary so a Spotlight card visibly connects to the positions a
        // voter is comparing on — the tag itself taps up to the alignment scorecard
        // (see _slCard). Returns '' when no clear issue is present rather than
        // forcing a guess.
        function _slIssueTag(headline, facts) {
          var t = (String(headline || '') + ' ' + String(facts || '').replace(/<[^>]*>/g, ' ')).toLowerCase();
          var map = [
            [/great salt lake|water|drought|virgin river|conservation|air quality|emission|climate|inversion|environment/, '💧 Water & Environment'],
            [/housing|home price|affordable|zoning|\brent\b|starter-home/, '🏠 Housing'],
            [/health|medicaid|medicare|\baca\b|affordable care|drug|pharma|vaccine|insulin|nursing|clinic/, '🏥 Healthcare'],
            [/ethics|\bpac\b|\bfec\b|campaign finance|\bdisclos|conflict of interest|luxury travel|self-funded|personal loans/, '🔎 Ethics & Money'],
            [/tax|budget|spending|deficit|income-tax|fiscal|tariff|subsid/, '💰 Taxes & Spending'],
            [/school|education|voucher|scholarship|universit|curriculum|\bstudent/, '🎓 Education'],
            [/energy|nuclear|reactor|gigawatt|\boil\b|\bgas\b|renewable|solar|data center|\bgrid\b/, '⚡ Energy'],
            [/social media|app store|privacy|\bdata\b|surveillance|\bai\b|age verification|tech industry|broadband|\bapp\b/, '🖥️ Tech & Privacy'],
            [/\bborder\b|immigration|immigrant/, '🛡️ Border & Immigration'],
            [/federal land|public land|bears ears|monument|grazing|mineral|lands transfer/, '🏔️ Public Lands'],
            [/defense|military|pentagon|f-35|air force|\bndaa\b|veteran|armed/, '🎖️ Defense & Veterans'],
            [/abortion|reproductive/, '⚖️ Abortion'],
            [/\bgun\b|firearm|second amendment/, '🔫 Gun Rights'],
            [/foreign|\bchina\b|russia|\biran\b|israel|\bbds\b|\bwho\b|intelligence|assad|syria/, '🌐 Foreign Policy'],
            [/\bjail\b|police|\bcrime\b|homeless|sentencing|rape-?kit|justice/, '🚔 Public Safety']
          ];
          for (var i = 0; i < map.length; i++) { if (map[i][0].test(t)) return map[i][1]; }
          return '';
        }

        // Shared card renderer. When `impact` is 'positive'/'negative' the card
        // becomes a tappable link into the full Accountability analysis, gets a
        // green/red left border, and shows an impact pill + tap hint — making the
        // connection between a Spotlight item and the score explicit. `accent` is
        // an "r,g,b" tint used for the type badge and (when not score-linked) the
        // left border, keeping every card in the dark, gold-accented house style.
        function _slCard(o) {
          var accent = o.accent || '96,165,250';
          var linked = (o.impact === 'positive' || o.impact === 'negative');
          var neutral = (o.impact === 'neutral');
          var impactCol = o.impact === 'positive' ? '74,222,128' : '248,113,113';
          var impactLabel = o.impact === 'positive' ? '▲ Strengthens score' : '▼ Weighs on score';
          var catLabel = (o.category && typeof window._slCatLabel === 'function') ? window._slCatLabel(o.category) : '';
          // Simple human-readable tags (1–2 per item) rendered as small chips so
          // each highlight carries an at-a-glance categorization the voter can
          // skim and filter on, alongside the structured score `category`.
          var tagChips = '';
          if (Array.isArray(o.tags) && o.tags.length) {
            tagChips = o.tags.slice(0, 2).map(function(t){
              return '<span style="color:#9fc6e8;background:rgba(96,165,250,0.12);border:1px solid rgba(96,165,250,0.32);padding:0.06rem 0.4rem;border-radius:999px;">' + window._slEsc(t) + '</span>';
            }).join('');
          }
          var edge = linked ? impactCol : (neutral ? '120,140,170' : accent);
          var idAttr = o.anchorId ? (' id="' + o.anchorId + '"') : '';

          // ── Issue bridge ───────────────────────────────────────────────
          // The connective tissue to the Candidate Snapshot. When a curated item
          // carries an `issueKey`, this row names the SAME Alignment-tracked issue
          // the Snapshot shows a position on — and, when the official actually
          // holds a documented stance on that issue (`heldPosition`), it says so
          // outright: "Expands on <Name>'s position · Supports <issue>." Tapping
          // jumps up to the alignment scorecard in the same modal, so a news
          // headline reads as evidence on a value the voter is already comparing,
          // not a loose feed item. Falls back silently to '' for unknown keys.
          var bridge = '';
          var ilabel = (o.issueKey && typeof window._issueLabel === 'function') ? window._issueLabel(o.issueKey) : '';
          if (ilabel) {
            // Jumps to whichever position surface is mounted. The People's Mandate
            // scorecard this used to target is retired, and its section now renders
            // only when a finance signal exists, so Stance at a Glance is the honest
            // first choice for "see this position in their record".
            var jumpAlign = "event.stopPropagation();var el=document.getElementById('pdxsec-glance')||document.getElementById('pdxsec-positions')||document.getElementById('alignment-modal-section');if(el)el.scrollIntoView({behavior:'smooth',block:'start'});";
            var hp = o.heldPosition;
            if (hp && (hp.stance === 'support' || hp.stance === 'oppose' || hp.stance === 'mixed')) {
              var _sm = { support:{ t:'✓ Supports', c:'74,222,128' }, oppose:{ t:'✗ Opposes', c:'248,113,113' }, mixed:{ t:'~ Mixed record', c:'245,200,66' } }[hp.stance];
              bridge = '<button type="button" onclick="' + jumpAlign + '"' +
                ' title="' + _slLast + ' holds a tracked position on this issue — tap to see it in their stance record."' +
                ' style="cursor:pointer;width:100%;text-align:left;display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;margin-top:0.5rem;background:linear-gradient(90deg,rgba(245,200,66,0.08),rgba(167,139,250,0.1));border:1px solid rgba(167,139,250,0.34);border-left:3px solid rgba(245,200,66,0.6);border-radius:0.55rem;padding:0.4rem 0.55rem;">' +
                '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.56rem;letter-spacing:0.06em;text-transform:uppercase;color:#e3c97a;">🔗 Expands on ' + _slLast + '’s position</span>' +
                '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.54rem;letter-spacing:0.05em;text-transform:uppercase;color:rgb(' + _sm.c + ');background:rgba(' + _sm.c + ',0.12);border:1px solid rgba(' + _sm.c + ',0.4);padding:0.05rem 0.4rem;border-radius:999px;">' + _sm.t + '</span>' +
                '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.58rem;letter-spacing:0.04em;color:#c4b5fd;">' + ilabel + '</span>' +
                '<span style="margin-left:auto;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.54rem;letter-spacing:0.06em;text-transform:uppercase;color:#a78bfa;">Compare ↗</span>' +
              '</button>';
            } else {
              bridge = '<button type="button" onclick="' + jumpAlign + '"' +
                ' title="This item connects to the ' + ilabel + ' position the Alignment Tool tracks — tap to compare it."' +
                ' style="cursor:pointer;margin-top:0.5rem;display:inline-flex;align-items:center;gap:0.28rem;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.58rem;letter-spacing:0.05em;text-transform:uppercase;color:#c4b5fd;background:rgba(167,139,250,0.12);border:1px solid rgba(167,139,250,0.32);border-radius:999px;padding:0.14rem 0.55rem;line-height:1.3;">🔗 On the issue: ' + ilabel + ' ↗</button>';
            }
          }

          // `linked` used to make the row tappable: it jumped to the inline
          // Accountability Score card and pulsed the contribution row that this item
          // fed. That card is retired along with the rest of the composite, so the
          // destination no longer exists and the row is plain text again. The item's
          // own sourcing below is what it was always the evidence for.
          var open = '<div' + idAttr + ' style="';
          // Clear, tappable sourcing for the claim — a structured {label,url}
          // source renders as a small linked chip; legacy items keep any source
          // links embedded inline in the body text. When the item carries
          // attached media (official floor/committee video with a timestamp, an X
          // post, audio), the shared evidence row leads with a "▶ Watch · 24:42" /
          // "𝕏 View post" link so the proof behind the claim is one tap away.
          var srcRow = '';
          if (typeof window._slEvidenceRow === 'function') {
            srcRow = window._slEvidenceRow(o, { stop: true });
          } else if (o.source && o.source.url) {
            srcRow = '<div style="margin-top:0.5rem;"><a href="' + window._slEsc(o.source.url) + '" target="_blank" rel="noopener" onclick="event.stopPropagation();" ' +
              'style="display:inline-flex;align-items:center;gap:0.3rem;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.56rem;letter-spacing:0.06em;text-transform:uppercase;color:#86b8e0;background:rgba(96,165,250,0.1);border:1px solid rgba(96,165,250,0.3);padding:0.14rem 0.5rem;border-radius:999px;">🔗 Source: ' + window._slEsc(o.source.label || 'Link') + ' ↗</a></div>';
          }
          return open + 'background:rgba(10,15,30,0.5);border:1px solid rgba(255,255,255,0.06);border-left:3px solid rgba(' + edge + ',0.65);border-radius:0.75rem;padding:0.8rem 0.9rem;margin-bottom:0.6rem;transition:box-shadow 0.2s,border-color 0.2s;">' +
            '<div style="display:flex;align-items:center;gap:0.5rem;margin-bottom:0.4rem;flex-wrap:wrap;">' +
              '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.55rem;letter-spacing:0.1em;text-transform:uppercase;color:rgb(' + accent + ');background:rgba(' + accent + ',0.12);border:1px solid rgba(' + accent + ',0.32);padding:0.1rem 0.45rem;border-radius:999px;">' + o.badge + '</span>' +
              (o.date ? '<span style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.62rem;font-weight:600;letter-spacing:0.04em;color:#9a8a55;">' + o.date + '</span>' : '') +
              (o.topic ? '<button type="button" onclick="event.stopPropagation();var el=document.getElementById(\'alignment-modal-section\');if(el)el.scrollIntoView({behavior:\'smooth\',block:\'start\'});" title="See how this issue shapes ' + _slLast + '’s alignment" style="cursor:pointer;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.52rem;letter-spacing:0.07em;text-transform:uppercase;color:#86b8e0;background:rgba(96,165,250,0.1);border:1px solid rgba(96,165,250,0.32);padding:0.08rem 0.42rem;border-radius:999px;">' + o.topic + ' ↗</button>' : '') +
              (linked ? '<span style="margin-left:auto;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.52rem;letter-spacing:0.07em;text-transform:uppercase;color:rgb(' + impactCol + ');background:rgba(' + impactCol + ',0.12);border:1px solid rgba(' + impactCol + ',0.4);padding:0.1rem 0.4rem;border-radius:999px;">' + impactLabel + '</span>'
                : (neutral ? '<span style="margin-left:auto;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.52rem;letter-spacing:0.07em;text-transform:uppercase;color:#9fb4d4;background:rgba(120,140,170,0.12);border:1px solid rgba(120,140,170,0.4);padding:0.1rem 0.4rem;border-radius:999px;">● Noted · no score impact</span>' : '')) +
            '</div>' +
            '<h4 style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.95rem;line-height:1.25;color:white;margin:0 0 ' + (o.body ? '0.35rem' : '0') + ';">' + o.headline + '</h4>' +
            (o.body ? '<p style="font-size:0.68rem;color:#c7d4e8;line-height:1.55;margin:0 0 ' + (o.why ? '0.45rem' : '0') + ';">' + o.body + '</p>' : '') +
            (o.why ? '<div style="display:flex;gap:0.4rem;font-size:0.66rem;line-height:1.5;color:#e3c97a;background:rgba(245,200,66,0.06);border-radius:0.5rem;padding:0.45rem 0.55rem;">' +
              '<span style="flex-shrink:0;">⚡</span><span><strong style="color:#f5c842;">Why it matters:</strong> ' + o.why + '</span></div>' : '') +
            srcRow +
            bridge +
            (linked ? '<div style="margin-top:0.5rem;display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;font-family:\'Barlow Condensed\',sans-serif;font-size:0.58rem;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">' +
              (catLabel ? '<span style="color:#c4b5fd;background:rgba(139,92,246,0.14);border:1px solid rgba(139,92,246,0.4);padding:0.06rem 0.4rem;border-radius:999px;">' + catLabel + '</span>' : '') +
              tagChips +
              '<span style="color:#a78bfa;">🛡️ Tap to see this in the Accountability breakdown ↑</span>' +
            '</div>'
            : (tagChips ? '<div style="margin-top:0.5rem;display:flex;align-items:center;gap:0.4rem;flex-wrap:wrap;font-family:\'Barlow Condensed\',sans-serif;font-size:0.58rem;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">' + tagChips + '</div>' : '')) +
            // Community engagement (like / dislike + comments) — a scoped test of
            // on-item interaction, attached to every Spotlight card by a stable id
            // derived from this official + the item's headline.
            ((typeof window._pdxSpotlightEngageHTML === 'function' && typeof window._pdxVoteTargetId === 'function')
              ? window._pdxSpotlightEngageHTML(window._pdxVoteTargetId('spotlight', id, o.headline), 'this Spotlight item')
              : '') +
          '</div>';
        }

        var _slDoc     = (p && Array.isArray(p.spotlight)) ? p.spotlight : [];
        var _slPromos  = (p && Array.isArray(p.promises)) ? p.promises : [];
        var _slPending = _slPromos.filter(function(r) { return r && r.verdict === 'pending'; });

        // 1) Score DRIVERS — the SAME ordered list the Accountability card reads
        //    from (window._slComputeDrivers), so the two sections map one-to-one
        //    by index: curator-flagged spotlight entries (impact ▲/▼) followed by
        //    the official's own kept/broken promise ledger. Each card is anchored
        //    (id = sl-driver-<id>-<i>) and taps through to the matching row in the
        //    Accountability breakdown, making cause→effect explicit.
        var slDriverItems = (typeof window._slComputeDrivers === 'function') ? window._slComputeDrivers(p, id) : [];
        // The medium modal shows the TOP 2–4 highlights only — a tight, skimmable
        // synthesis. The complete set lives in the full Accountability analysis.
        var slDriverMeta = [];
        var slDrivers = slDriverItems.slice(0, 4).map(function(it, i) {
          slDriverMeta.push({
            headline: it.headline, date: it.date, impact: it.impact,
            issueKey: it.issueKey, badge: it.badge,
            anchor: 'sl-driver-' + safeSlId + '-' + i
          });
          return _slCard({
            badge: it.badge,
            accent: it.kind === 'spotlight' ? '167,139,250' : '96,165,250',
            date: it.date, headline: it.headline, body: it.body, why: it.why,
            impact: it.impact, category: it.category, tags: it.tags, source: it.source,
            media: it.media, sourceType: it.sourceType, issueKey: it.issueKey,
            anchorId: 'sl-driver-' + safeSlId + '-' + i, contribIndex: i
          });
        });

        // 2) Recent NEWS / events — curated context plus any on-document entries
        //    not flagged as ▲/▼ drivers. Entries explicitly tagged impact:'neutral'
        //    are honored with a "no score impact" pill so a curator's intent reads
        //    clearly; untagged entries simply appear as news.
        //    Each card is now anchored too (id = sl-news-<id>-<i>), because the
        //    compact digest above the fold has to be able to jump to any item's
        //    full write-up — that is what makes compressing this block cost the
        //    reader no depth at all.
        var slNews = [], slNewsMeta = [];
        // The official's own documented positions, keyed by ISSUE_MAP key, so a
        // curated Spotlight item tagged with an `issueKey` can be matched against
        // a stance they actually hold — turning a news card into "expands on
        // their position on X" (the Snapshot↔Spotlight bridge built in _slCard).
        var _slPosMap = (typeof window._polPositionMap === 'function') ? (window._polPositionMap(id, p) || {}) : {};
        function _slTieReady(ik) { return !!(ik && typeof window._issueLabel === 'function' && window._issueLabel(ik)); }
        function _slNewsAnchor() { return 'sl-news-' + safeSlId + '-' + slNewsMeta.length; }
        (spotlightData[id] || []).forEach(function(it) {
          var cls = _slClassifyNews(it.headline, it.facts);
          var ik = it.issueKey;
          var anc = _slNewsAnchor();
          slNewsMeta.push({ headline: it.headline, date: it.date, impact: null, issueKey: ik, badge: cls.badge, anchor: anc });
          slNews.push(_slCard({ badge: cls.badge, accent: cls.accent, date: it.date, headline: it.headline, body: it.facts, why: it.why, source: it.source,
            media: it.media, sourceType: it.sourceType, anchorId: anc,
            issueKey: ik, heldPosition: (ik && _slPosMap[ik]) ? _slPosMap[ik] : null,
            topic: _slTieReady(ik) ? '' : _slIssueTag(it.headline, it.facts) }));
        });
        _slDoc.forEach(function(it) {
          if (!it || it.impact === 'positive' || it.impact === 'negative') return;
          var _h = it.headline || it.title, _b = it.facts || it.detail;
          var _neutral = it.impact === 'neutral';
          var cls = _slClassifyNews(_h, _b);
          var ik2 = it.issueKey;
          var anc2 = _slNewsAnchor();
          slNewsMeta.push({ headline: _h, date: it.date, impact: null, issueKey: ik2, badge: it.badge || (_neutral ? 'Context' : cls.badge), anchor: anc2 });
          slNews.push(_slCard({ badge: it.badge || (_neutral ? 'Context' : cls.badge), accent: _neutral ? '120,140,170' : cls.accent, date: it.date,
            headline: _h, body: _b, why: it.why, source: it.source,
            media: it.media, sourceType: it.sourceType, anchorId: anc2,
            impact: (_neutral ? 'neutral' : undefined), category: it.category,
            issueKey: ik2, heldPosition: (ik2 && _slPosMap[ik2]) ? _slPosMap[ik2] : null,
            topic: _slTieReady(ik2) ? '' : _slIssueTag(_h, _b) }));
        });

        // Connective lead-in shown above any populated Spotlight. Frames the
        // section as THIS official's real record and names its lane, in ONE
        // sentence plus a legend. The long version this replaced ran four clauses
        // and repeated what the section title, the theme banner and the pattern
        // bar already say — three explanations of the same thing stacked above the
        // content is a large part of why this block dominated the profile.
        function _slIntro() {
          return '';
          // eslint-disable-next-line no-unreachable
          return '<p style="font-size:0.7rem;color:#9fb4d4;line-height:1.55;margin:0 0 0.7rem;">' +
            'The <em style="color:#c4b5fd;font-style:normal;">consistency &amp; character</em> lane of ' + _slLast +
            '’s record — public statements and conduct, kept separate from the 🏛️ Official Record and the ⚖️ Word vs Action score. ' +
            '<span style="color:#4ade80;font-weight:700;">▲</span>/<span style="color:#f87171;font-weight:700;">▼</span> items feed the accountability read; ' +
            '<span style="color:#c4b5fd;font-weight:700;">🔗</span> ties an item to a position ' + _slLast + ' holds.' +
          '</p>';
        }

        // Closing tie-in: a one-tap jump back up to whichever record surface this
        // modal actually mounted. The People's Mandate scorecard it used to point at
        // is retired, and the two fallbacks ahead of it — the Say-vs-Do feed, then
        // the Promise Tracker gateway — are unmounted too. Landing on the Official
        // Record first is not just tidier: a live getElementById('pdxsec-saydo')
        // check is a standing invitation for that section to come back as this
        // button's preferred destination the moment anyone re-mounts it.
        // A button that scrolls nowhere is worse than no button, so the alignment
        // modal's own section stays as the last resort.
        function _slAlignFooter() {
          return '<div style="margin-top:0.85rem;display:flex;justify-content:center;">' +
            '<button type="button" onclick="var el=document.getElementById(\'pdxsec-official-record\')||document.getElementById(\'pdxsec-wordaction\')||document.getElementById(\'alignment-modal-section\');if(el)el.scrollIntoView({behavior:\'smooth\',block:\'start\'});" style="cursor:pointer;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.58rem;letter-spacing:0.06em;text-transform:uppercase;color:#f3b0bd;background:rgba(192,21,42,0.12);border:1px solid rgba(192,21,42,0.42);padding:0.32rem 0.75rem;border-radius:999px;white-space:nowrap;">🧾 How these fit ' + _slLast + '’s record ↑</button>' +
          '</div>';
        }

        // Sub-header for the sourced integrity highlights below.
        // SCORING CLEANUP: this used to carry a "View Score Analysis →" button into the
        // Accountability Score deep-analysis overlay, which printed a composite N/100 —
        // a second headline competing with the formal record. The button went first, and
        // the whole model has since been deleted from the publish set: engine, overlay,
        // rating bands and badges. The highlights themselves are evidence and stay.
        function _slDriverHeader() {
          return '<div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin:0.2rem 0 0.6rem;">' +
              '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.62rem;letter-spacing:0.1em;text-transform:uppercase;color:#a78bfa;">🛡️ Integrity &amp; consistency highlights</span>' +
            '</div>';
        }
        function _slNewsHeader() {
          return '<div style="display:flex;align-items:center;gap:0.5rem;flex-wrap:wrap;margin:' + (slDrivers.length ? '1rem' : '0.2rem') + ' 0 0.6rem;">' +
              '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.62rem;letter-spacing:0.1em;text-transform:uppercase;color:#7596c0;">📰 News, Statements &amp; Key Events</span>' +
              '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.52rem;letter-spacing:0.08em;text-transform:uppercase;color:#7596c0;background:rgba(96,165,250,0.1);border:1px solid rgba(96,165,250,0.25);padding:0.06rem 0.4rem;border-radius:999px;">' + slNews.length + '</span>' +
            '</div>';
        }

        if (slDrivers.length || slNews.length) {
          var slThemeHtml = (typeof window._slThemeBanner === 'function') ? window._slThemeBanner(p, id) : '';
          var slPatternHtml = (typeof window._slPatternBar === 'function') ? window._slPatternBar(slDriverItems, 'full') : '';

          // ── SPOTLIGHT REAL ESTATE ──────────────────────────────────────────
          // This block used to render up to four full driver cards followed by
          // EVERY news card, in the page flow, above the money and you-and-them
          // stages. Each card carries a badge, a headline, a body paragraph, a
          // "why it matters" box, a source row, an issue bridge, chips and a
          // like/comment widget — roughly 300px apiece. On a well-documented
          // official that is several screens of Spotlight sitting on top of the
          // accountability spine, which is exactly backwards: a Spotlight item is
          // a receipt, and receipts belong under the claim they support.
          //
          // Nothing is deleted. The visible layer is now a compact digest — one
          // ~44px row per item carrying its impact glyph, headline, date, issue
          // and the same receipt chips the Connecting the Dots chain uses — and
          // every row jumps to that item's own full card, which now lives one tap
          // away in a closed drawer. Anchors, engagement widgets, sources, the
          // Accountability cross-link and the index-for-index mapping to the
          // score breakdown are all byte-identical to before; they moved, they
          // did not change. Progressive disclosure, not truncation.
          var slDigest = '';
          try {
            slDigest = (window.PDXDossier && typeof window.PDXDossier.digestHtml === 'function')
              ? (window.PDXDossier.digestHtml(id, slDriverMeta.concat(slNewsMeta), { p: p }) || '')
              : '';
          } catch (e) { slDigest = ''; }

          var slFull = '';
          if (slDrivers.length) slFull += _slDriverHeader() + slDrivers.join('');
          if (slNews.length) slFull += _slNewsHeader() + slNews.join('');

          var slTotal = slDrivers.length + slNews.length;
          var slDdId = 'sl-full-' + safeSlId;
          var slBody = slThemeHtml + slPatternHtml;
          if (slDigest) {
            // Digest present: the compact ledger leads, the full write-ups sit in
            // a labelled drawer beneath it.
            slBody += '<div style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.62rem;letter-spacing:0.1em;text-transform:uppercase;color:#a78bfa;margin:0.2rem 0 0;">🛡️ The record, most consequential first</div>' +
              slDigest +
              '<button class="dd-toggle-btn" onclick="toggleDD(\'' + slDdId + '\')" id="btn-' + slDdId + '" type="button" aria-controls="' + slDdId + '" aria-expanded="false" style="margin-top:0.6rem;">' +
                '<span style="display:flex;align-items:center;gap:0.5rem;min-width:0;">' +
                  '<span aria-hidden="true">🔦</span>' +
                  '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.72rem;letter-spacing:0.06em;text-transform:uppercase;color:#dbe6f5;">Read all ' + slTotal + ' item' + (slTotal === 1 ? '' : 's') + ' in full</span>' +
                '</span>' +
                '<svg class="dd-chevron w-4 h-4" fill="none" stroke="#7596c0" viewBox="0 0 24 24" aria-hidden="true">' +
                  '<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>' +
              '</button>' +
              '<div class="dd-body dd-free" id="' + slDdId + '"><div class="dd-inner">' + slFull + '</div></div>';
          } else {
            // No digest renderer available (profile-dossier.js absent): fall back
            // to the full cards inline rather than losing the content.
            slBody += slFull;
          }

          return '<div class="modal-section" id="spotlight-modal-section">' + slTitle + _slIntro() + slBody +
            '<p style="font-size:0.6rem;color:#4e72a0;line-height:1.5;margin:0.5rem 0 0;text-align:center;">Issues and events tied to this official’s record. Items marked ▲/▼ feed the accountability read — tap one to open it in full, or open the full analysis. Sources linked inline.</p>' +
            _slAlignFooter() +
          '</div>';
        }

        // 3) No curated drivers or news yet — build a specific, honest read from
        //    the official's OWN record: their signature public statement, a
        //    promise in progress, documented positions, and tracked priorities.
        //    Everything here is real, politician-specific data already on the
        //    profile — no generic filler.
        var derived = [];
        function _slPush(c) { if (derived.length < 4) derived.push(_slCard(c)); }
        // Lead with the official's signature quote — a genuine public statement,
        // rendered as a pull-quote so it reads as their voice, not boilerplate.
        if (p && p.quote && String(p.quote).trim()) {
          _slPush({ badge:'🗣️ In Their Own Words', accent:'245,200,66',
            headline:'“' + String(p.quote).trim() + '”' });
        }
        if (_slPending.length) {
          _slPush({ badge:'⏳ In Progress', accent:'96,165,250', headline:_slPending[0].title, body:_slPending[0].detail,
            topic:_slIssueTag(_slPending[0].title, _slPending[0].detail) });
        }
        // Documented positions — prefer the resolved, ISSUE_MAP-keyed stance list
        // so each card carries a 🔗 issue link straight to the same position shown
        // in the Candidate Snapshot and Alignment Tool. Falls back to the raw
        // stances object (keyword-tagged) when no keyed positions are curated.
        var _slResolved = (typeof window._resolveStanceList === 'function') ? (window._resolveStanceList(id, p) || []) : [];
        var _slKeyed = _slResolved.filter(function(s) { return s && s.issueKey && (s.text || s.topic); });
        if (_slKeyed.length) {
          _slKeyed.slice(0, 2).forEach(function(s) {
            _slPush({ badge:'📌 Where They Stand', accent:'167,139,250',
              headline:(s.topic || _slHumanize(s.issueKey)), body:(s.text || ''),
              issueKey:s.issueKey });
          });
        } else if (p && p.stances && typeof p.stances === 'object') {
          Object.keys(p.stances).slice(0, 2).forEach(function(k) {
            var txt = p.stances[k];
            if (txt) _slPush({ badge:'📌 Where They Stand', accent:'167,139,250', headline:_slHumanize(k), body:txt,
              topic:_slIssueTag(k, txt) });
          });
        }
        if (derived.length < 3 && p && window._pdxKeyIssues(p).length) {
          _slPush({ badge:'🎯 Top Priorities', accent:'96,165,250',
            headline:'What ' + _slLast + ' is focused on',
            body: window._pdxKeyIssues(p).slice(0, 6).join('&nbsp;·&nbsp;') });
        }

        if (derived.length) {
          return '<div class="modal-section" id="spotlight-modal-section">' + slTitle + _slIntro() +
            (typeof window._slThemeBanner === 'function' ? window._slThemeBanner(p, id) : '') + derived.join('') +
            '<p style="font-size:0.6rem;color:#4e72a0;line-height:1.5;margin:0.5rem 0 0;text-align:center;">Drawn from ' + _slLast + '’s own statements and tracked positions. Bills, votes and news will appear here as score drivers once verified.</p>' +
            _slAlignFooter() +
          '</div>';
        }

        // 4) Genuinely nothing to highlight — clean, honest placeholder that
        //    still points the visitor to judge the official by their values now.
        //    The one-line Accountability theme still shows when one is authored.
        return '<div class="modal-section" id="spotlight-modal-section">' + slTitle +
          (typeof window._slThemeBanner === 'function' ? window._slThemeBanner(p, id) : '') +
          '<div style="background:rgba(10,15,30,0.5);border:1px solid rgba(255,255,255,0.06);border-radius:0.875rem;padding:1.4rem 1rem;text-align:center;">' +
            '<div style="font-size:1.6rem;opacity:0.45;margin-bottom:0.35rem;">\u{1F526}</div>' +
            '<div style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.85rem;letter-spacing:0.05em;text-transform:uppercase;color:#9fb4d4;">No Spotlight items yet for ' + _slLast + '</div>' +
            '<p style="font-size:0.62rem;color:#4e72a0;line-height:1.5;margin:0.4rem 0 0.85rem;">As this official’s record develops, notable bills, votes, and news will appear here — and any that bear on their accountability read will be tagged and linked to it. In the meantime, you can still judge ' + _slLast + ' by your own values.</p>' +
            '<button type="button" onclick="var el=document.getElementById(\'alignment-modal-section\');if(el)el.scrollIntoView({behavior:\'smooth\',block:\'start\'});" style="cursor:pointer;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.58rem;letter-spacing:0.06em;text-transform:uppercase;color:#f3b0bd;background:rgba(192,21,42,0.12);border:1px solid rgba(192,21,42,0.42);padding:0.32rem 0.75rem;border-radius:999px;white-space:nowrap;">💰 See the funding lens ↑</button>' +
          '</div>' +
        '</div>';
      })()}

      <!-- ══ THE FINANCIAL TRANSPARENCY REPORT IS GONE ════════════════════════
           WHAT STOOD HERE. A 💰 "Follow the Money — Campaign Finance & Net
           Worth" card, headed FINANCIAL TRANSPARENCY REPORT, carrying: a 0-100
           integrity number with a HIGH / MODERATE / LOW badge and a shield,
           warning or flag glyph; three net-worth tiles (before office, current,
           gain) with a percent-change caption coloured red above +50%; a
           net-worth bar chart; a top-donor list with dollar amounts; and a
           Corp/PAC-versus-small-donor percentage breakdown. All of it came from
           one hand-written table in this file, keyed by ten politician ids.

           WHY ALL FIVE HAD TO GO, not just the score. The 0-100 with a tier
           label IS the retired Constituents-First grade wearing the word
           "integrity" — a per-person funding score is the one thing the money
           lane exists to refuse, and finance-lane.js publishes scored:false
           and a NEVER_FEEDS wall saying so. The net-worth tiles and the percent
           change were a causal claim about office and wealth built out of
           figures nobody filed. The donor rows were not lines on any filing
           this site holds: they were sector names and round numbers. And the
           heading duplicated the Money section's own, so a reader met the same
           question twice and got the invented answer second.

           WHAT ANSWERS THE SAME QUESTIONS NOW. Campaign filings — receipts as
           filed, composition as reported, coverage counted — and Disclosures
           while serving, in the Money section above, each reached by its own
           💰 pill on the letterhead. Two blocks, two archives, no third number
           over the pair, and no verdict on either.

           THE FOLLOW BUTTON WENT WITH THE CARD. 💰 Follow This Money Trail was
           a control on this panel, not a reading of a filing; it wrote to a
           followMoney doc that no surface on the site reads back. The Money
           section holds the two filed blocks and nothing else, so the button
           has no home here and window.toggleFollowMoney went with its caller.
           ═════════════════════════════════════════════════════════════════ -->

      <!--PDXSP:dw:activity-->
      <!-- Activity — a compact, honest "last touched / how much is tracked"
           footer so the profile closes with a sense of freshness rather than
           trailing off. Also the scroll target for the Activity quick-jump pill. -->
      ${(function(){
        function chip(lbl, val, attr){ return '<div class="pdx-activity-chip"><span class="lbl">' + lbl + '</span><span class="val"' + (attr || '') + '>' + val + '</span></div>'; }
        let chips = '';
        if (p.promises && p.promises.length) chips += chip('Promises tracked', p.promises.length);
        if (_navEvidenceCount) chips += chip('Evidence', _navEvidenceCount);
        if (window._pdxKeyIssues(p).length) chips += chip('Key issues', window._pdxKeyIssues(p).length);
        if (!chips) return '';
        return '<div class="modal-section" id="pdxsec-activity">' +
            '<div class="modal-section-title">🕑 Activity</div>' +
            '<div class="pdx-activity-row">' + chips + '</div>' +
          '</div>';
      })()}

      <!--PDXSP:you-->
      <!-- My Notes — private, per-visitor, and therefore part of the "you and them"
           stage rather than the record. Hidden until a signed-in visitor is
           detected (see the my-notes-section reveal below). -->
      <div class="modal-section" id="my-notes-section" style="display:none;">
        <div class="modal-section-title">📝 My Notes <span style="font-size:0.55rem;font-weight:400;color:#4e72a0;letter-spacing:0.06em;">(Private — saved to your account)</span></div>
        <textarea id="modal-my-notes" class="my-notes-area" placeholder="Write your private notes about this politician... These are saved to your account and visible only to you."></textarea>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:0.4rem;">
          <span id="my-notes-status" class="my-notes-save-indicator" style="color:#4ade80;opacity:0;">Saved</span>
          <span style="font-family:'Barlow Condensed',sans-serif;font-size:0.55rem;letter-spacing:0.08em;text-transform:uppercase;color:#4e72a0;">🔒 Private · Synced across devices</span>
        </div>
      </div>

    `;

    // Order the body, then mount it.
    //
    // assembleTagged() splits _profileBody on its <!--PDXSP:*--> sentinels and emits
    // the chunks in spine order, wrapping every dw:<id> chunk in one labelled,
    // closed-by-default drawer. Nothing is dropped: an unknown stage and a drawer
    // tag with no spec both fall through to the deep end. If profile-spine.js has
    // not loaded, the raw body renders exactly as it did before — the spine is an
    // ordering layer, never a prerequisite for the content.
    //
    // `defer: true` holds a drawer's inner markup back as a string and mounts it on
    // first open (PDXProfileSpine.materialize, called from toggleDD). Collapsing
    // alone never reduced mount cost: a closed .dd-body is still parsed, still
    // becomes elements, still gets styled, and on the deepest profiles the drawers
    // are most of the document — so the tap that opens a profile was paying for
    // every record nobody had asked to see. The lid, its title and its count are
    // identical either way; only the timing of the DOM changes.
    const _mc = document.getElementById('modal-content');
    const _spine = window.PDXProfileSpine;
    // A new body is about to replace the old one, so any chart still waiting on a
    // drawer from the previous profile is dead. Cleared here rather than inferred
    // from a missing canvas, which now legitimately means "not mounted yet".
    _pdxResetChartQueue();
    _mc.innerHTML = (_spine && typeof _spine.assembleTagged === 'function')
      ? _spine.assembleTagged(_profileBody, {
          // Drawer order = how deep you are going, shallowest first. Every meta
          // string is a count of what is actually inside, so a drawer never
          // promises more than it holds.
          drawers: [
            // BEHIND THE FILE — how the profile was checked, what the record can't
            // test yet, and what is on file but held out of the number. Our own
            // homework on the file rather than the person's record, so it rides at
            // the foot of the page behind one closed control. Not deferred: the
            // gaps list and its #pdxsec-gaps anchor stay in the DOM, and
            // _pdxNavJump opens this drawer before scrolling to either id.
            { id: 'behind', stage: 'behind', ico: '🗂️', title: 'Behind the file',
              meta: 'How this was checked · what the record can’t test yet · what is held out of the number',
              sub: 'Our own notes on this file — how it was checked and where our documentation stops. Nothing here counts for or against the person.' },
            { id: 'positions', stage: 'drawers', ico: '📋', title: 'Every documented position',
              // Deferred: _renderIssueStances emits the largest single block on a
              // deeply-documented profile — every position with its own evidence
              // and sources — and it registers nothing post-render, holds no
              // canvas and publishes no id, so nothing outside it can reach in
              // before a reader asks for it.
              defer: true,
              meta: (function(){ try { var n = (typeof window._resolveStanceList === 'function') ? (window._resolveStanceList(id, p) || []).length : 0; return n ? n + ' on file' : ''; } catch (e) { return ''; } })(),
              sub: 'Each position with its own evidence and sources. Stance at a Glance above is the index into exactly this material.' },
            { id: 'votes', stage: 'drawers', ico: (function (id, p) { try { return typeof window.PDXRecordWording === 'function' ? window.PDXRecordWording(id, null, p) : 'vote'; } catch (e) { return 'vote'; } })(id, p) === 'exec' ? '✒️' : '🗳️',
              title: (function (id, p) { try { return typeof window.PDXRecordWording === 'function' ? window.PDXRecordWording(id, null, p) : 'vote'; } catch (e) { return 'vote'; } })(id, p) === 'exec' ? 'Full executive record'
                : (function (id, p) { try { return typeof window.PDXRecordWording === 'function' ? window.PDXRecordWording(id, null, p) : 'vote'; } catch (e) { return 'vote'; } })(id, p) === 'both' ? 'Full voting record & executive actions' : 'Full voting record',
              // Deferred, and this one required a change in voting-record.js to be
              // safe: _pdxInitVotingRecord used to demand #pdx-voting-record in
              // the DOM before it would even fetch, which would have silently
              // disabled the live record for every member. It now resolves the
              // section after the fetch resolves, so a member with no record never
              // mounts this drawer at all and a member with one mounts it off the
              // opening frame instead of on it.
              defer: true,
              sub: (function (id, p) { try { return typeof window.PDXRecordWording === 'function' ? window.PDXRecordWording(id, null, p) : 'vote'; } catch (e) { return 'vote'; } })(id, p) === 'exec'
                ? 'Every tracked executive action — bills signed or vetoed, executive orders and directives — with why it matters.'
                : 'Every tracked vote and formal action, with why it matters. The highlights above are drawn from this list.' },
            // NO MONEY DRAWER. It held exactly two chunks — the wealth-over-time
            // chart and the financial transparency report — and both were
            // deleted, so the lid would advertise a full financial record and
            // open on nothing. Its own subtitle was the last copy on the site
            // promising "net worth over time … and donor breakdown", which is
            // the promise the deletions retired. The filed material lives in
            // the Money section, above the drawers, reached by the two 💰
            // letterhead pills; assembleTagged emits no lid for a spec with no
            // chunks, so removing the spec changes nothing a reader can see and
            // removes a description nothing can keep.
            { id: 'activity', stage: 'drawers', ico: '🕑', title: 'Tracking activity',
              // NOT deferred, on purpose. It is a short freshness block — a few
              // counts and a timestamp — so there is nothing to win, and it holds
              // the pdxsec-activity anchor that the jump rail's Activity pill spies
              // on. Deferring it would trade a real feature for no measurable gain.
              sub: 'How much is on file for this profile, and when it was last updated.' }
          ]
        }) + '<div style="height:0.5rem;"></div>'
      : _profileBody;

    // Same task as the innerHTML write, before paint. hydrate() removes any jump
    // chip whose target stage did not render; doing that after paint would be a
    // visible layout shift instead of an invisible one.
    if (_spine && typeof _spine.hydrate === 'function') {
      try { _spine.hydrate(_mc); } catch (e) {}
    }
    // On this page guide, same task as the write (no visible shift). Hold the
    // boot mark until the modal overlay is shown, the crawl preview is retired,
    // and compact-wva-v3 has promoted the hero so no unguarded layout flashes.
    try { window._pdxGuideMount(_mc, (typeof p !== 'undefined') ? p : null); } catch (e) {}

    // Related Issue Spotlight callout — a calm, light cross-link surfaced near the
    // top of the profile when this official is featured in an Issue Spotlight.
    if (typeof window._pdxRelatedSpotlight === 'function') {
      try { window._pdxRelatedSpotlight(id); } catch (e) {}
    }

    // ── NO CHART IS QUEUED FROM A PROFILE RENDER ANY MORE ──────────────────
    // Two Chart.js jobs used to be registered here — a wealth-over-time line and
    // a net-worth bar — both drawing hand-written series out of this file, and
    // both drawn inside the money drawer. The panels they painted are gone
    // (see the two deletion notes in the body above), so the jobs are gone with
    // them; nothing else on a profile holds a canvas.
    //   THE QUEUE ITSELF STAYS. _pdxDrawerChart / _pdxDrainCharts /
    // _pdxResetChartQueue are the only correct way to draw into a deferred
    // drawer — a canvas in a closed .dd-body measures zero and Chart.js will not
    // reliably redraw on reveal — so the machinery keeps standing for the next
    // surface that needs it, and the reset above still runs on every render.
    //   AND THE FOLLOW-MONEY READ IS GONE. It fetched a followMoney doc to paint
    // one button's state. The button left with the card it sat on, and no other
    // surface reads that flag, so the profile no longer opens a Firestore read
    // on every render for a control that does not exist.

    console.log('✅ openModal built content for', id);

    // FORCE modal to show — multiple methods
    const overlay = document.getElementById('modal-overlay');
    if (overlay) {
      overlay.style.display = 'flex';
      overlay.style.opacity = '1';
      overlay.style.visibility = 'visible';
      overlay.style.setProperty('display', 'flex', 'important');
      overlay.style.setProperty('opacity', '1', 'important');
      overlay.style.setProperty('visibility', 'visible', 'important');
    } else {
      console.error('❌ modal-overlay NOT found!');
    }

    document.getElementById('modal-body').scrollTop = 0;
    document.body.style.overflow = 'hidden';
    // Track which profile is open (used by the top-bar Share button) and reflect
    // it in the address bar so the link can be copied or shared directly.
    window._pdxCurrentProfileId = id;
    // The file is now IN the DOM, which is the one moment the first-byte crawl
    // header can be retired and the one moment the stage clock can honestly say a
    // reader is looking at this person's file. Both live in person-file.js because
    // both are about the address, not about the render; idempotent, so openModal's
    // own re-entrant second run costs nothing.
    try {
      if (window.PDXPerson && typeof window.PDXPerson.mounted === 'function') {
        window.PDXPerson.mounted(id);
      }
    } catch (e) {}
    // The canonical address for a person is the path form /p/<id>, owned by
    // person-file.js so that every entry point — this one, a share link, a
    // back-button pop — puts the same string in the bar. The ?p=<id> fallback
    // below is what shipped before it and is kept for the case where that file
    // has not loaded: a stale address is survivable, a missing one is not.
    if (window.PDXPerson && typeof window.PDXPerson.stamp === 'function') {
      window.PDXPerson.stamp(id);
      if (typeof window.PDXPerson.kicker === 'function') window.PDXPerson.kicker(id);
    } else {
      try { history.replaceState(null, '', location.pathname + '?p=' + encodeURIComponent(id) + location.hash); } catch (e) {}
    }
    // Arm the quick-jump nav (smooth-scroll + scroll-spy) now that the content
    // is in the DOM and the body has been scrolled back to the top.
    if (typeof window._pdxInitProfileNav === 'function') window._pdxInitProfileNav();
    // The file outline — the section NAMES, derived from which spine stages
    // actually mounted. After the rail, because it rides the rail's re-arm
    // signal when a deferred drawer appears later.
    if (window.PDXPersonOutline) { try { window.PDXPersonOutline.mount(id); } catch (e) {} }
    // Voting Record — lazily fetch /api/voting-record and reveal the section if
    // this member has any record (self-gating; no-ops quietly otherwise).
    if (typeof window._pdxInitVotingRecord === 'function') window._pdxInitVotingRecord();
    if (typeof window._pdxInitStateVotes === 'function') window._pdxInitStateVotes();
    if (typeof window._pdxInitBoardActions === 'function') window._pdxInitBoardActions();
    // Voting Record Highlights — fill the live slot from the real roll-call record
    // if it is ALREADY warm (a member opened earlier this session, or the offline
    // pack is cached). Otherwise this no-ops and the 'pdx-voting-warm' /
    // 'pdx-consistency-warm' listeners pick it up the moment the fetch above lands.
    if (typeof window._pdxHydrateVoteHighlights === 'function') window._pdxHydrateVoteHighlights();
    // Run compact-wva-v3 promotion synchronously before releasing the boot hold
    // so the Word vs Action hero and Campaign Finance module are already settled
    // on the first revealed frame (prevents the brief pre-promotion flash).
    try {
      if (window.PDXCompactWva && typeof window.PDXCompactWva.refresh === 'function') {
        window.PDXCompactWva.refresh();
      }
    } catch (e) {}
    try {
      if (window.PDXBoot && typeof window.PDXBoot.ready === 'function') {
        var _releaseBoot = function () {
          try { if (window.PDXBoot && typeof window.PDXBoot.ready === 'function') window.PDXBoot.ready(); } catch (e) {}
        };
        if (typeof window.requestAnimationFrame === 'function') {
          window.requestAnimationFrame(function () {
            window.requestAnimationFrame(_releaseBoot);
          });
        } else {
          _releaseBoot();
        }
      }
    } catch (e) {}
    // Like button setup — use live data from Firestore
    const _likeBtn = document.getElementById('modal-like-btn');
    if (_likeBtn) {
      const base = _likeCounts[id] || 0;
      _likeBtn.dataset.count = base;
      _likeBtn.dataset.pid = 'modal-' + id;
      _likeBtn.querySelector('.like-count').textContent = base;
      if (_likedPids.has(id)) _likeBtn.classList.add('liked');
      else _likeBtn.classList.remove('liked');
    }
    var _modalDisBtn = document.getElementById('modal-dislike-btn');
    if (_modalDisBtn) {
      _modalDisBtn.dataset.count = _dislikeCounts[id] || 0;
      _modalDisBtn.dataset.pid = 'modal-' + id;
      _modalDisBtn.querySelector('.dislike-count').textContent = _dislikeCounts[id] || 0;
      if (_dislikedPids.has(id)) _modalDisBtn.classList.add('disliked');
      else _modalDisBtn.classList.remove('disliked');
    }

    // Favorite (heart) — point it at this politician and reflect saved state so
    // the slim footer's save control opens correctly for whoever is on screen.
    var _modalFavBtn = document.getElementById('modal-favorite-btn');
    if (_modalFavBtn) {
      _modalFavBtn.dataset.pid = 'modal-' + id;
      var _isFav = (typeof _favoritePids !== 'undefined') && _favoritePids.has(id);
      _modalFavBtn.classList.toggle('favorited', !!_isFav);
      _modalFavBtn.innerHTML = _isFav ? '❤️' : '🤍';
      _modalFavBtn.title = _isFav ? 'Remove from Favorites' : 'Save to Favorites';
    }

    // Reflect whether this politician is already on the voter's team so the
    // footer call-to-action opens in the right state with a fitting next step.
    if (typeof window.pdxSyncModalTeamBtn === 'function') window.pdxSyncModalTeamBtn(id);

    // My Notes — show for logged-in (non-anonymous) users
    var _notesSection = document.getElementById('my-notes-section');
    var _notesArea = document.getElementById('modal-my-notes');
    var _notesStatus = document.getElementById('my-notes-status');
    var _currentUser = auth.currentUser;
    if (_notesSection && _notesArea && _currentUser && !_currentUser.isAnonymous) {
      _notesSection.style.display = '';
      _notesArea.value = '';
      if (_notesStatus) { _notesStatus.style.opacity = '0'; _notesStatus.textContent = 'Saved'; }
      db.collection('userNotes').doc(_currentUser.uid).collection('politicians').doc(id).get()
        .then(function(doc) {
          if (doc.exists && doc.data().notes) {
            _notesArea.value = doc.data().notes;
          }
        }).catch(function(e) { console.warn('Notes load failed:', e); });

      if (window._myNotesDebounce) clearTimeout(window._myNotesDebounce);
      _notesArea.oninput = function() {
        if (_notesStatus) { _notesStatus.style.opacity = '1'; _notesStatus.textContent = 'Saving...'; _notesStatus.style.color = '#f5c842'; }
        if (window._myNotesDebounce) clearTimeout(window._myNotesDebounce);
        window._myNotesDebounce = setTimeout(function() {
          var u = auth.currentUser;
          if (!u || u.isAnonymous) return;
          db.collection('userNotes').doc(u.uid).collection('politicians').doc(id).set({
            notes: _notesArea.value,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          }, { merge: true }).then(function() {
            if (_notesStatus) { _notesStatus.textContent = 'Saved'; _notesStatus.style.color = '#4ade80'; _notesStatus.style.opacity = '1'; }
            setTimeout(function() { if (_notesStatus) _notesStatus.style.opacity = '0'; }, 2000);
          }).catch(function(e) {
            console.warn('Notes save failed:', e);
            if (_notesStatus) { _notesStatus.textContent = 'Save failed'; _notesStatus.style.color = '#f87171'; _notesStatus.style.opacity = '1'; }
          });
        }, 800);
      };
    } else if (_notesSection) {
      _notesSection.style.display = 'none';
    }
  }

  function closeModal() {
    // No chart instance is held any more: the two money charts that used to be
    // destroyed here were deleted with the panels they drew, and a destroy of a
    // chart nobody creates is a comment pretending to be code. The queue is
    // still emptied below, because a parked JOB can outlive a profile even when
    // no chart was ever constructed.
    // Drop chart jobs still waiting on a drawer nobody opened. _pdxDrainCharts no
    // longer treats a missing canvas as a dead job — it cannot tell "deferred" from
    // "gone" — so the queue is emptied here, where the answer is unambiguous.
    _pdxResetChartQueue();
    // Close any open stance-evidence popover so it never lingers over the page.
    if (typeof window._pdxCloseStanceEvidence === 'function') window._pdxCloseStanceEvidence();
    window._sagCtx = null;
    // Stop the jump rail observing a subtree that is about to be thrown away.
    // There is no scroll listener to remove any more — the rail is driven by
    // IntersectionObservers, and disconnecting them is the whole teardown.
    try { _pdxNavTeardown(); } catch (e) {}
    window._pdxNavUserJumping = false;
    window._pdxNavRearmPending = false;
    const overlay = document.getElementById('modal-overlay');
    if (overlay) {
      overlay.style.removeProperty('display');
      overlay.style.setProperty('display', 'none', 'important');
      overlay.style.overscrollBehavior = 'contain';
    }
    document.body.style.overflow = '';
    // THE CLOSED FILE LEAVES THE DOCUMENT. Hiding the overlay used to be the
    // whole of it, so every person file ever opened stayed in the tree — a few
    // thousand nodes each, hidden, and counted by every document-wide
    // querySelectorAll after it. That is why closing the second profile hitched
    // worse than the first: the chip refreshes below, the delegated click
    // handlers' closest() walks and the next file's own render were all paying
    // for files nobody could see. The clear is deliberately HERE and not earlier:
    // the charts are destroyed, the rail's observers are disconnected and the
    // overlay is already hidden, so nothing is mid-teardown and no frame shows
    // the emptying. #modal-content is the renderer's own host — openModal
    // overwrites it outright on the next open — so there is nothing to preserve.
    // The rail lives in #modal-body and is taken down by its own close wrapper.
    try {
      const _mcClose = document.getElementById('modal-content');
      if (_mcClose) _mcClose.innerHTML = '';
    } catch (e) {}
    // Put back the address the reader was on before the file opened. This is
    // person-file.js's job because it is the thing that changed the address in
    // the first place, and because /p/<id> — unlike the old ?p= param — is a
    // PATH, so "just drop the query string" would leave the closed person's
    // address in the bar.
    window._pdxCurrentProfileId = null;
    if (window.PDXPerson && typeof window.PDXPerson.restore === 'function') {
      window.PDXPerson.restore();
      if (typeof window.PDXPerson.kicker === 'function') window.PDXPerson.kicker(null);
    } else {
      try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {}
    }
    // Refresh the comment + vote counts on listing cards so anything added inside
    // the profile shows live the moment the modal closes.
    if (typeof window._pdxRefreshCommentChips === 'function') window._pdxRefreshCommentChips();
    if (typeof window._pdxRefreshVoteChips === 'function') window._pdxRefreshVoteChips();
    // Last, so the one flushed pass repaints surfaces the reader can now see,
    // against a document the closed file has already left.
    _pdxHoldAlign(false);
  }


  // Charts whose canvas is inside a closed drawer. A canvas in a max-height:0
  // container measures zero, and a chart drawn into a zero-height box comes out
  // blank — Chart.js does not reliably redraw when the box is later revealed. So
  // any chart whose canvas is not laid out yet is parked here and drawn the first
  // time its drawer opens, which is also the first time anyone can see it.
  //
  // With deferred drawer inners there is a third case: the canvas does not exist
  // AT ALL yet, because the drawer holding it is still a string. That used to be
  // indistinguishable from "the profile closed", and both were dropped — so
  // deferring the money drawer would have silently thrown away the net-worth and
  // campaign-finance charts instead of drawing them late. A missing element is now
  // a reason to WAIT, and the queue is emptied explicitly at the two moments a
  // pending job really is dead: a new profile rendering, and the modal closing.
  //
  // The cost of that is a job for a canvas this profile never renders at all
  // sitting parked until close, retried with one getElementById each time a drawer
  // opens. That is deliberately preferred to asking the spine whether the id
  // exists somewhere in the deferred markup, which would mean regex-scanning every
  // stashed drawer body at mount — paying back the exact cost deferral just saved.
  var _pdxPendingCharts = [];
  function _pdxResetChartQueue() { _pdxPendingCharts = []; }
  function _pdxDrawerChart(canvasId, fn) {
    var el = document.getElementById(canvasId);
    if (el && el.offsetWidth > 0 && el.offsetHeight > 0) { try { fn(); } catch (e) {} return; }
    _pdxPendingCharts.push({ id: canvasId, fn: fn });
  }
  function _pdxDrainCharts() {
    if (!_pdxPendingCharts.length) return;
    var keep = [];
    _pdxPendingCharts.forEach(function (job) {
      var el = document.getElementById(job.id);
      // Not mounted yet (deferred drawer) or mounted but not laid out (closed
      // drawer) — either way it is not drawable now and must not be discarded.
      if (!el || !el.offsetWidth || !el.offsetHeight) { keep.push(job); return; }
      try { job.fn(); } catch (e) {}
    });
    _pdxPendingCharts = keep;
  }

  // Called by PDXProfileSpine.materialize() immediately after the markup of a
  // deferred drawer is injected, in the same task, before the drawer is opened.
  // Everything that needs freshly mounted nodes belongs here, and nothing here may
  // assume the drawer is visible yet — the charts deliberately re-queue themselves
  // if it is not, and get drained again by toggleDD once it is.
  window._pdxAfterDrawerReveal = function (drawerId, host) {
    // Charts parked because their canvas did not exist can now find it.
    try { _pdxDrainCharts(); } catch (e) {}
    // The Follow Money Trail button's stored state used to be re-applied here,
    // because the fetch settled while the button was still a string inside a
    // deferred drawer. Button, fetch and flag are all gone, so there is nothing
    // to re-apply — and nothing in a money drawer to re-apply it to.
    // The rail spies on the ids that existed when it was armed, so a pill aimed
    // inside this drawer was skipped and the anchors below it have all just moved.
    // Re-arm — coalesced, so opening three drawers in a row costs one re-arm, and
    // it runs on the next frame when the mutation has settled into layout.
    try {
      if (typeof window._pdxNavRearmSoon === 'function') window._pdxNavRearmSoon();
    } catch (e) {}
    // Receipt-card and share controls are emitted in a pending state and switched on
    // by a document-wide sweep that already ran while this content was still a
    // string. Both sweeps only touch nodes that still carry their pending attribute,
    // so running them again costs nothing and is the whole difference between a live
    // share control and a dead one inside anything mounted late.
    try {
      var RC = window.PDXReceiptCards;
      if (RC && typeof RC.hydrate === 'function') RC.hydrate(host || document);
    } catch (e) {}
    try {
      var SA = window.PDXShareAnywhere;
      if (SA && typeof SA.hydrateSoon === 'function') SA.hydrateSoon(host || document);
    } catch (e) {}
  };

  // One entry point for "make sure the element with this id is mounted". Safe to
  // call when the spine is absent or the id is already live — both are no-ops.
  window._pdxRevealTarget = function (elId) {
    try {
      var SP = window.PDXProfileSpine;
      if (SP && typeof SP.revealFor === 'function') return SP.revealFor(elId);
    } catch (e) {}
    return false;
  };

  // ── Per-profile memory of which folds the reader opened ─────────────────────
  // The coverage-gaps panel has kept this for its own toggle since it shipped, and
  // for a good reason: Word vs Action repaints itself in place when the voting
  // record warms, and a repaint that forgets is a repaint that closes the section
  // under the reader's hands mid-sentence. Every lid on the profile has exactly
  // that problem, so the memory moves down here, to the one toggle they all share.
  //
  // Keyed by profile, not just by element id — the ids are stable across people
  // ('pdxsp-lid-wa-basis' is the same string on every profile), so a global map
  // would open Massie's basis because you once opened Trump's.
  var _ddOpen = Object.create(null);
  function _ddKey(id) {
    return String(window._pdxCurrentProfileId || '') + ' ' + String(id);
  }

  // Re-open, inside `root`, every fold this reader had open on this profile.
  // Called after an in-place repaint. It only ever OPENS: a fold the reader closed
  // is already closed in the fresh markup, and re-closing it would fight a section
  // that legitimately renders something open by default.
  window._pdxRestoreDD = function (root) {
    var reopened = 0;
    try {
      var nodes = (root || document).querySelectorAll('.dd-body[id]');
      for (var i = 0; i < nodes.length; i++) {
        var el = nodes[i];
        if (el.classList.contains('dd-open')) continue;
        if (!_ddOpen[_ddKey(el.id)]) continue;
        toggleDD(el.id);
        reopened++;
      }
    } catch (e) {}
    return reopened;
  };

  function toggleDD(id) {
    const body = document.getElementById(id);
    const btn  = document.getElementById('btn-' + id);
    if (!body || !btn) return;
    // Where the control sits on screen right now. Everything below happens in one
    // synchronous block — materialising a deferred inner can insert real DOM above
    // this button, and a reader who taps a fold and finds the button they aimed at
    // somewhere else has lost their place in a page whose whole point is scanning.
    // Measured before materialize(), corrected after the class flip.
    const scroller = document.getElementById('modal-body');
    const beforeTop = (scroller && typeof btn.getBoundingClientRect === 'function')
      ? btn.getBoundingClientRect().top : null;

    // Mount a deferred inner BEFORE the open class goes on, so the reveal and the
    // content land in the same frame — the reader never sees an open, empty drawer
    // — and so _pdxDrainCharts below runs against a subtree that exists.
    try {
      var SP = window.PDXProfileSpine;
      if (SP && typeof SP.materialize === 'function') SP.materialize(id);
    } catch (e) {}
    const isOpen = body.classList.contains('dd-open');
    body.classList.toggle('dd-open', !isOpen);
    btn.classList.toggle('dd-active', !isOpen);
    // Keep the button's state readable to assistive tech, and draw anything that
    // was waiting for this box to have a size.
    try { btn.setAttribute('aria-expanded', isOpen ? 'false' : 'true'); } catch (e) {}
    _ddOpen[_ddKey(id)] = !isOpen;
    if (beforeTop !== null) {
      try {
        var drift = btn.getBoundingClientRect().top - beforeTop;
        // Sub-pixel drift is layout rounding, not movement worth chasing.
        if (drift > 1 || drift < -1) scroller.scrollTop += drift;
      } catch (e) {}
    }
    if (!isOpen) _pdxDrainCharts();
  }

  // Close on Escape key
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      // Close the stance evidence popover first, then the share sheet,
      // otherwise close the profile modal.
      var _sag = document.getElementById('sag-pop-overlay');
      if (_sag && _sag.style.display !== 'none') { window._pdxCloseStanceEvidence(); return; }
      var _sh = document.getElementById('pdx-share-overlay');
      if (_sh && _sh.style.display !== 'none') { window._pdxCloseShareSheet(); return; }
      closeModal();
    }
  });

  // ════════════════════════════════════════════════════════════
  // SHARE — direct links to a specific politician profile
  // ════════════════════════════════════════════════════════════
  // A shared link looks like  https://<site>/p/<id>  and re-opens that
  // politician's profile modal automatically on load (PDXPerson.bootAdopt).
  // The older  ?p=<id>  form still arrives and still works — _pdxOpenFromUrl
  // has not moved — it is simply no longer the form we hand out, because the
  // path form is what canonicalPath() and the sitemap use for the same person.
  //
  // …unless the reader was looking at ONE ISSUE, in which case the sheet emits
  // https://<site>/?record=<id>~<issueKey> instead, which lands on the Official
  // Record for that issue rather than the profile shell. Both forms are built by
  // share-links.js, which is also the module that converts them back into the
  // app's own hashes on arrival.
  window._pdxShareData = null;

  // ── The sentinel wall ──────────────────────────────────────────────────────
  // encodeURIComponent(null) === 'null'. person-file.js owns the predicate and
  // the reason behind it (/p/null was the app's second most visited path); this
  // asks that file when it is loaded, and keeps the same three words locally for
  // the case where it is not. A pid this rejects gets NO address at all — never
  // '/p/' plus the word a missing value turned into.
  var PID_SENTINEL = /^(?:null|undefined|nan)$/i;
  function _pdxRealPid(pid) {
    try {
      var P = window.PDXPerson;
      if (P && typeof P.realPid === 'function') return !!P.realPid(pid);
    } catch (e) {}
    if (pid == null) return false;
    var s = String(pid).trim();
    return !!s && !PID_SENTINEL.test(s);
  }

  function _pdxLinks() {
    try { return window.PDXShareLinks || null; } catch (e) { return null; }
  }

  // The link for a profile. Root-anchored through PDXShareLinks, because
  // location.pathname is not always '/' — the app also answers on /vote/… , and a
  // link built there carried the roll-call path along with it.
  window.pdxShareUrl = function(id) {
    // No pid, no address. '' is the caller's cue to print nothing rather than a
    // link to /p/null — see person-file.js's sentinel note.
    if (!_pdxRealPid(id)) return '';
    var L = _pdxLinks();
    if (L && typeof L.profile === 'function') {
      var u = L.profile(id);
      if (u) return u;
    }
    return location.origin + '/p/' + encodeURIComponent(id);
  };

  // The link for whatever the reader actually had open. `issueKey` is optional and
  // is what every issue-scoped share control now passes down.
  window.pdxShareTargetUrl = function(id, issueKey) {
    var L = _pdxLinks();
    if (L && typeof L.forTarget === 'function') {
      var u = L.forTarget({ pid: id, issueKey: issueKey || '' });
      if (u) return u;
    }
    return window.pdxShareUrl(id);
  };

  window.pdxSharePolitician = function(id, ev, opts) {
    if (ev && ev.stopPropagation) ev.stopPropagation();
    if (!id) return;
    opts = opts || {};
    var issueKey = String(opts.issueKey || '');
    var p = (typeof PROFILES !== 'undefined' && PROFILES) ? PROFILES[id] : null;
    var name = (p && p.name) ? p.name : 'this politician';
    var office = (p && p.office) ? p.office : '';
    var issueLabel = '';
    try {
      if (issueKey && typeof ISSUE_MAP !== 'undefined' && ISSUE_MAP && ISSUE_MAP[issueKey]) {
        issueLabel = ISSUE_MAP[issueKey].label || '';
      }
    } catch (e) { issueLabel = ''; }
    var url = window.pdxShareTargetUrl(id, issueKey);
    var text = name + (office ? ' (' + office + ')' : '') +
      (issueLabel ? ' on ' + issueLabel + ' — the Official Record on PolitiDex. 🇺🇸'
                  : ' on PolitiDex — track their promises and record. 🇺🇸');
    window._pdxShareData = { id: id, issueKey: issueKey, name: name, url: url, text: text,
                             issueLabel: issueLabel };

    var overlay  = document.getElementById('pdx-share-overlay');
    var nameEl   = document.getElementById('pdx-share-name');
    var linkEl   = document.getElementById('pdx-share-link');
    var copyBtn  = document.getElementById('pdx-share-copy');
    var nativeBtn = document.getElementById('pdx-share-native');
    if (nameEl)  nameEl.textContent = name + (office ? ' · ' + office : '') +
                                      (issueLabel ? ' — ' + issueLabel : '');
    if (linkEl)  {
      linkEl.value = url;
      // The sheet says which surface the link opens, so nobody has to paste it to
      // find out. Two destinations, two accessible names.
      linkEl.setAttribute('aria-label', issueKey
        ? 'Direct link to the Official Record for ' + name + ' on ' + (issueLabel || 'this issue')
        : 'Direct link to profile');
    }
    if (copyBtn) { copyBtn.classList.remove('copied'); copyBtn.textContent = 'Copy'; }
    // The share ARTIFACT — the image, not the link. Every compact card, browse
    // row, comparison card and the profile modal header funnel into this one
    // sheet, so this is the single place that makes the Official Record card /
    // Say-vs-Do receipt reachable from all of them. PDXShareAnywhere resolves
    // which pipeline can serve this person and prints an honest hint when neither
    // can; the row is painted before the overlay is shown and its hint box has a
    // reserved height, so the sheet does not resize when the record settles.
    var artEl = document.getElementById('pdx-share-artifact');
    if (artEl) {
      var SA = window.PDXShareAnywhere;
      if (SA && typeof SA.buttonHtml === 'function') {
        artEl.innerHTML = SA.buttonHtml({ pid: id, issueKey: issueKey, block: true, hint: true,
                                          fallback: 'copy', text: 'Share the card' });
        try { SA.hydrateSoon(artEl); } catch (e) {}
      } else {
        artEl.innerHTML = '';
      }
      // The politician profile share card (approved v2 Option D image), beside
      // the Official Record / receipt control the row already offers.
      try {
        var _pcSL = window.PDXShareLinks;
        var _pcHtml = (_pcSL && typeof _pcSL.profileCardButtonHtml === 'function') ? _pcSL.profileCardButtonHtml(id) : '';
        if (_pcHtml) artEl.insertAdjacentHTML('beforeend', '<div class="pdx-share-pcard">' + _pcHtml + '</div>');
      } catch (e) {}
    }
    // The native Web Share API ("More Options") is only offered where supported —
    // mostly mobile and some desktop browsers.
    if (nativeBtn) nativeBtn.style.display = (navigator.share) ? '' : 'none';
    if (overlay) overlay.style.display = 'flex';
  };

  window._pdxCloseShareSheet = function() {
    var overlay = document.getElementById('pdx-share-overlay');
    if (overlay) overlay.style.display = 'none';
  };

  function _pdxLegacyCopy(text) {
    try {
      var inp = document.getElementById('pdx-share-link');
      if (inp) { inp.focus(); inp.select(); document.execCommand('copy'); }
    } catch (e) { console.warn('Legacy copy failed:', e); }
  }

  window._pdxCopyShareLink = function() {
    var d = window._pdxShareData; if (!d) return;
    var copyBtn = document.getElementById('pdx-share-copy');
    var done = function() {
      if (copyBtn) {
        copyBtn.textContent = 'Copied!';
        copyBtn.classList.add('copied');
        setTimeout(function() { copyBtn.textContent = 'Copy'; copyBtn.classList.remove('copied'); }, 1800);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(d.url).then(done).catch(function() { _pdxLegacyCopy(d.url); done(); });
    } else {
      _pdxLegacyCopy(d.url); done();
    }
  };

  window._pdxShareTo = function(platform) {
    var d = window._pdxShareData; if (!d) return;
    var u = encodeURIComponent(d.url);
    var t = encodeURIComponent(d.text);
    if (platform === 'native') {
      // Routed through PDXShareLinks.native so a refusal is not a silent no-op.
      // navigator.share resolves on hand-off and rejects on both "the reader
      // dismissed it" and "the platform would not open it" — and only the first of
      // those deserves silence. The second gets the link on the clipboard, which
      // is the thing the reader was trying to obtain.
      var L = _pdxLinks();
      if (L && typeof L.native === 'function') {
        L.native({ title: 'PolitiDex — ' + d.name, text: d.text, url: d.url })
          .then(function (res) {
            if (res.ok || res.outcome === 'cancelled') return;
            window._pdxCopyShareLink();
            try {
              if (typeof window._showToast === 'function') {
                window._showToast(res.outcome === 'unsupported'
                  ? 'Sharing isn’t available in this browser — link copied instead'
                  : 'Couldn’t open the share sheet — link copied instead');
              }
            } catch (e) {}
          });
        return;
      }
      if (navigator.share) {
        navigator.share({ title: 'PolitiDex — ' + d.name, text: d.text, url: d.url })
          .catch(function() { window._pdxCopyShareLink(); });
      } else {
        window._pdxCopyShareLink();
      }
      return;
    }
    var link = '';
    if (platform === 'x') link = 'https://twitter.com/intent/tweet?text=' + t + '&url=' + u;
    else if (platform === 'facebook') link = 'https://www.facebook.com/sharer/sharer.php?u=' + u;
    if (link) window.open(link, '_blank', 'noopener,noreferrer,width=600,height=540');
  };

  // Deep-link: open the profile named in the URL (?p=<id>) once profiles
  // have loaded. Called from _checkAndTrigger after the directory is built.
  //
  // A pid the roster does not carry — renamed, retired, mistyped, or a link
  // pasted from a much older build — used to return here in silence, leaving the
  // reader on the homepage having followed what looked like a citation. That is
  // the same silent lie the /vote/ safety net exists to remove, so it gets the
  // same answer: we could not open it, said out loud.
  window._pdxOpenFromUrl = function() {
    try {
      var pid = new URLSearchParams(location.search).get('p');
      if (!pid) return;
      if (typeof PROFILES === 'undefined' || !PROFILES || !PROFILES[pid]) {
        try {
          var L = window.PDXShareLinks;
          if (L && typeof L.notice === 'function') {
            L.notice('pdx-profile-unresolved', 'Shared profile',
              'We couldn’t open the profile that link named. Rather than quietly show ' +
              'you the front page, here’s the plain answer: “' + pid + '” isn’t someone ' +
              'we currently carry a record for.');
          }
        } catch (e2) {}
        return;
      }
      if (typeof showProfile === 'function') showProfile(pid);
    } catch (e) { console.warn('Deep-link open failed:', e); }
  };

  // ════════════════════════════════════════════════════════════
  // SCROLL ANIMATIONS
  // ════════════════════════════════════════════════════════════
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        // Each element only needs to animate in once. Stop watching it so the
        // observer isn't re-firing for hundreds of already-shown elements on
        // every scroll.
        observer.unobserve(e.target);
      }
    });
  }, { threshold: 0.04, rootMargin: '0px 0px -20px 0px' });
  document.querySelectorAll('.animate-on-scroll').forEach(el => observer.observe(el));
  // Immediately show elements already in viewport
  document.querySelectorAll('.animate-on-scroll').forEach(el => {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) el.classList.add('visible');
  });
  // Fallback: ensure all animate-on-scroll elements become visible after 1.2s
  setTimeout(() => {
    document.querySelectorAll('.animate-on-scroll').forEach(el => el.classList.add('visible'));
  }, 1200);

  const barObserver = new IntersectionObserver((entries) => {
    entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.querySelectorAll('.progress-fill').forEach(bar => {
          const target = bar.style.width;
          bar.style.width = '0%';
          setTimeout(() => { bar.style.width = target; }, 200);
        });
        // The fill animation runs once per card; release it afterward.
        barObserver.unobserve(e.target);
      }
    });
  }, { threshold: 0.25 });
  document.querySelectorAll('.card-holo').forEach(el => barObserver.observe(el));
  

// ── MOBILE: KEEP THE PROFILE CLEAR OF THE FLOATING COMPASS STRIP ──────────
// On a phone the standalone Compass strip (#pdx-compass-standalone-strip) is
// painted above the person file and reaches down to about 129px, while the
// profile's scroll area (#modal-body) starts at the bottom of the modal's top
// bar (about 90px). The top of the hero — the portrait and the name — can sit
// under the strip. On mobile, while that strip is visible, pad the scroll area
// so its content starts at or below the strip's bottom edge. The pad is the
// measured overlap, so it is zero when nothing overlaps and goes away when the
// strip is hidden or the viewport is wider than a phone.
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  var raf = 0;
  function visible(el) {
    if (!el || el.hidden) return false;
    var cs = window.getComputedStyle ? window.getComputedStyle(el) : null;
    if (cs && (cs.display === 'none' || cs.visibility === 'hidden')) return false;
    var r = el.getBoundingClientRect();
    return r.height > 0 && r.width > 0;
  }
  function clear() {
    raf = 0;
    try {
      var body = document.getElementById('modal-body');
      if (!body) return;
      var mobile = window.matchMedia ? window.matchMedia('(max-width: 768px)').matches : (window.innerWidth <= 768);
      var strip = document.getElementById('pdx-compass-standalone-strip');
      var applied = parseFloat(body.getAttribute('data-pdx-compass-pad') || '0') || 0;
      var want = 0;
      if (mobile && visible(strip)) {
        var content = document.getElementById('modal-content') || body;
        var first = content.firstElementChild || content;
        // Natural top = current top with any pad we already applied removed,
        // and independent of how far the reader has scrolled the body.
        var natural = first.getBoundingClientRect().top + (body.scrollTop || 0) - applied;
        var overlap = strip.getBoundingClientRect().bottom - natural;
        if (overlap > 0) want = Math.ceil(overlap);
      }
      if (want === applied) return;
      var base = (parseFloat(body.style.paddingTop) || 0) - applied;
      if (want > 0) {
        body.style.paddingTop = (base + want) + 'px';
        body.setAttribute('data-pdx-compass-pad', String(want));
      } else {
        if (base > 0) body.style.paddingTop = base + 'px'; else body.style.removeProperty('padding-top');
        body.removeAttribute('data-pdx-compass-pad');
      }
    } catch (e) {}
  }
  function schedule() {
    if (raf) return;
    raf = (window.requestAnimationFrame || function (f) { return setTimeout(f, 16); })(clear);
  }
  window._pdxClearCompassStrip = clear;
  function boot() {
    schedule();
    try { new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'style', 'class'] }); } catch (e) {}
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.addEventListener('load', schedule);
    // The strip and the profile both arrive asynchronously; re-check for a while.
    var n = 0, iv = setInterval(function () { schedule(); if (++n > 30) clearInterval(iv); }, 500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
