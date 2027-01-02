/* ============================================================================
   money-vs-votes.js — Money vs. Votes (separate from Word vs Action)
   ----------------------------------------------------------------------------
   Single client module powered by /money-vs-votes.json across:
     1. Congress profiles (/p/<pid>): standalone chip below Word vs Action,
        money icons on topic rows, and Follow the Money section below topics.
     2. Issue/topic pages (/i/<topic>): lobbying groups, documented positions,
        reported spending, and member vote alignment linking back to profiles.
     3. Bill pages (/b/<congress>/<bill>): unifies with [data-pdx-bill-lobbying].
     4. Compare page: side-by-side Money vs. Votes row with scored-vote counts.
     5. Share card: PNG Money vs. Votes card with "alignment, not proof" line.
     6. Find Your Rep (/find, /reps): Money vs. Votes badge or "Not enough data yet".
   Never enters or changes Word vs Action. Never reuses Word vs Action's
   five-tier verdict labels.
   ============================================================================ */
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.PDXMoneyVotes) return;

  var DATA_URL = '/money-vs-votes.json';
  var dataPromise = null;
  var cachedData = null;
  var activeTopicFilter = '';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    return '$' + Math.round(Number(n) || 0).toLocaleString('en-US');
  }
  function billSlug(congress, number) {
    var m = /^(H\.R\.|S\.|H\.J\.Res\.|S\.J\.Res\.)\s*(\d+)$/i.exec(String(number || '').trim());
    if (!m) return '';
    var type = m[1].toLowerCase().replace(/\./g, '').replace(/\s+/g, '');
    return '/b/' + encodeURIComponent(String(congress)) + '/' + encodeURIComponent(type + '-' + m[2]);
  }
  function issueLabel(key) {
    try {
      if (window.ISSUE_MAP && window.ISSUE_MAP[key]) {
        return window.ISSUE_MAP[key].label || window.ISSUE_MAP[key].name || key;
      }
    } catch (e) {}
    return String(key || '').replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }
  function load() {
    if (cachedData) return Promise.resolve(cachedData);
    if (!dataPromise) {
      dataPromise = fetch(DATA_URL)
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { cachedData = d; return d; })
        .catch(function () { return null; });
    }
    return dataPromise;
  }

  function getMember(pid) {
    if (!cachedData || !cachedData.members || !pid) return null;
    return cachedData.members[pid] || null;
  }
  function getTopic(key) {
    if (!cachedData || !cachedData.topics || !key) return null;
    return cachedData.topics[key] || null;
  }
  function getBill(billKey) {
    if (!cachedData || !cachedData.bills || !billKey) return null;
    return cachedData.bills[billKey] || null;
  }

  function currentPid() {
    var m = /^\/p\/([^\/?#]+)/.exec(location.pathname || '');
    if (m) { try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } }
    var leaf = document.querySelector('[data-pdxtree-pid], [data-pdxst-pid]');
    return leaf ? (leaf.getAttribute('data-pdxtree-pid') || leaf.getAttribute('data-pdxst-pid') || '') : '';
  }
  function currentIssueKey() {
    var m = /^\/i\/([^\/?#]+)/.exec(location.pathname || '');
    if (m) { try { return decodeURIComponent(m[1]); } catch (e) { return m[1]; } }
    return '';
  }
  function currentBillKey() {
    var doc = document.getElementById('pdx-bill-doc');
    if (doc) {
      var num = doc.getAttribute('data-number') || '';
      var sit = doc.getAttribute('data-sitting') || '';
      var cm = /(\d{3})/.exec(sit);
      if (cm && num) return cm[1] + '|' + num;
    }
    var m = /^\/b\/(\d{3})\/([a-z]+)-(\d+)/i.exec(location.pathname || '');
    if (m) {
      var prefMap = { hr: 'H.R.', s: 'S.', hjres: 'H.J.Res.', sjres: 'S.J.Res.' };
      var p = prefMap[m[2].toLowerCase()];
      if (p) return m[1] + '|' + p + ' ' + m[3];
    }
    return '';
  }

  function topicChipHtml(ik, suffix) {
    var attr = '';
    try {
      if (window.PDXIssueColors && typeof window.PDXIssueColors.skin === 'function') {
        attr = window.PDXIssueColors.skin(ik).attr || '';
      }
    } catch (e) {}
    return '<a class="pdxmvv-topic-chip" data-pdxmvv-chip="' + esc(ik) + '"' + attr + ' href="/i/' + encodeURIComponent(ik) + '#pdx-topic-lobbying">' + esc(issueLabel(ik)) + ' ' + (suffix || '→') + '</a>';
  }

  function colorTopicChips() {
    var C = window.PDXIssueColors;
    if (!C || typeof C.skin !== 'function') return;
    var chips = document.querySelectorAll('.pdxmvv-topic-chip[data-pdxmvv-chip]:not([data-ic])');
    for (var i = 0; i < chips.length; i++) {
      try {
        var sk = C.skin(chips[i].getAttribute('data-pdxmvv-chip'));
        if (sk && sk.on) {
          chips[i].setAttribute('style', sk.style);
          chips[i].setAttribute('data-ic', 'on');
        }
      } catch (e) {}
    }
  }

  // ── 1. Standalone Money vs. Votes chip below Word vs Action ─────────────
  function badgeHtml(m) {
    if (!m) return '';
    var scored = m.hasEnoughData && typeof m.matchPct === 'number';
    var min = (cachedData && cachedData.minScoredVotes) || 5;
    var fill = scored ? m.matchPct : Math.min(100, Math.round((m.scoredVotes / min) * 100));
    var cash = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      '<rect x="2" y="6" width="20" height="12" rx="2"></rect><circle cx="12" cy="12" r="3"></circle>' +
      '<path d="M12.9 10.8c-.3-.3-1.7-.4-1.8.5 0 .8 1.8.5 1.8 1.4-.1.8-1.4.8-1.9.4M12 10.3v3.4M5 9.5v5M19 9.5v5"></path></svg>';
    var vote = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      '<path d="M7 12V3h10v9"></path><path d="m9.5 7.5 1.8 1.8 3.4-3.5"></path>' +
      '<path d="M3.5 12h4l1.5 2h6l1.5-2h4V21h-17z"></path></svg>';
    var title = scored ? 'Votes match donor lobbying: ' + m.matchPct + '%' : 'Not enough data yet';
    var remaining = Math.max(0, min - m.scoredVotes);
    var sub = scored
      ? 'Matched ' + m.matchedVotes + ' of ' + m.scoredVotes + ' scored votes'
      : m.scoredVotes + ' of ' + min + ' scored votes collected · ' + remaining + ' more needed';
    return '<a href="#pdxsec-money-votes" class="pdxmvv-hdr-badge' + (scored ? '' : ' is-nodata') + '" data-pdxmvv-badge="' + esc(m.pid) + '">' +
      '<span class="pdxmvv-chip-titlebar">' +
        '<span class="pdxmvv-chip-icon" aria-hidden="true">' + cash + '</span>' +
        '<span class="pdxmvv-hdr-kicker">Money vs. Votes</span>' +
        '<span class="pdxmvv-chip-icon" aria-hidden="true">' + vote + '</span>' +
      '</span>' +
      '<span class="pdxmvv-hdr-val">' + esc(title) + '</span>' +
      '<span class="pdxmvv-hdr-sub">' + esc(sub) + '</span>' +
      '<span class="pdxmvv-hdr-meter" aria-hidden="true"><span style="width:' + Math.max(0, Math.min(100, fill)) + '%"></span></span>' +
      '<span class="pdxmvv-hdr-sub pdxmvv-hdr-more">View Follow the Money <span aria-hidden="true">↓</span></span>' +
      '<span class="pdxmvv-chip-fine">Shows alignment, not proof of influence.</span>' +
    '</a>';
  }

  // ── 2. Compare Page Cell HTML ───────────────────────────────────────────
  function compareCellHtml(pid) {
    var m = getMember(pid);
    if (!m) {
      return '<div class="pdxmvv-cmp-cell" data-pdxmvv-cmp-pid="' + esc(pid) + '">' +
        '<span class="pdxmvv-cmp-sub">Not enough data yet</span></div>';
    }
    if (m.hasEnoughData && typeof m.matchPct === 'number') {
      return '<div class="pdxmvv-cmp-cell" data-pdxmvv-cmp-pid="' + esc(pid) + '">' +
        '<span class="pdxmvv-cmp-pct">' + m.matchPct + '%</span>' +
        '<span class="pdxmvv-cmp-sub">Matched ' + m.matchedVotes + ' of ' + m.scoredVotes + ' scored votes</span>' +
        '<span class="pdxmvv-cmp-sub">Alignment, not proof</span>' +
      '</div>';
    }
    return '<div class="pdxmvv-cmp-cell" data-pdxmvv-cmp-pid="' + esc(pid) + '">' +
      '<span class="pdxmvv-cmp-sub">Not enough data yet (' + m.scoredVotes + ' scored)</span></div>';
  }

  // ── 3. Find Your Rep Badge HTML ─────────────────────────────────────────
  function repBadgeHtml(pid) {
    var m = getMember(pid);
    if (m && m.hasEnoughData && typeof m.matchPct === 'number') {
      return '<a class="pdxmvv-rep-badge" data-pdxmvv-rep="' + esc(pid) + '" href="/p/' + encodeURIComponent(pid) + '#pdxsec-money-votes">' +
        '<span>💰 Votes match donor lobbying: ' + m.matchPct + '% (' + m.matchedVotes + '/' + m.scoredVotes + ')</span></a>';
    }
    return '<a class="pdxmvv-rep-badge is-nodata" data-pdxmvv-rep="' + esc(pid) + '" href="/p/' + encodeURIComponent(pid) + '#pdxsec-money-votes">' +
      '<span>💰 Money vs. Votes: Not enough data yet</span></a>';
  }

  function collapsibleList(items, limit, cls, label) {
    var h = '<ul class="' + cls + '">' + items.slice(0, limit).join('') + '</ul>';
    if (items.length > limit) {
      h += '<details class="pdxmvv-list-more"><summary>' + (items.length - limit) + ' ' + esc(label) + '</summary>' +
        '<ul class="' + cls + '">' + items.slice(limit).join('') + '</ul></details>';
    }
    return h;
  }

  // ── 4. Profile "Follow the Money" Section ───────────────────────────────
  function renderProfileSection(m, topicFilter) {
    if (!m || !cachedData) return '';
    var votes = topicFilter
      ? m.votes.filter(function (v) { return (v.issues || []).indexOf(topicFilter) >= 0; })
      : m.votes;

    var pctDisplay = m.hasEnoughData ? (m.matchPct + '%') : 'Not enough data yet';
    var pctSub = m.hasEnoughData
      ? ('Matched ' + m.matchedVotes + ' of ' + m.scoredVotes + ' scored votes (' + m.oppositeVotes + ' opposite)')
      : (m.scoredVotes + ' scored vote' + (m.scoredVotes === 1 ? '' : 's') + ' on file — minimum ' + cachedData.minScoredVotes + ' required');

    var donorItems = (m.topDonors || []).slice(0, 8).map(function (d) {
      return '<li class="pdxmvv-donor">' +
        '<div class="pdxmvv-donor-n"><a href="' + esc(d.fecUrl) + '" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:none;">' + esc(d.name) + ' ↗</a></div>' +
        '<div class="pdxmvv-donor-m"><span>' + esc(d.industry || 'FEC PAC') + ' (' + esc((d.cycles || []).join('/')) + ')</span>' +
        '<span class="pdxmvv-donor-a">' + money(d.total) + '</span></div>' +
      '</li>';
    });
    var donorsHtml = collapsibleList(donorItems, 3, 'pdxmvv-donors', 'more donors');

    var filterBar = topicFilter
      ? '<div class="pdxmvv-filter-bar">' +
          '<span>Showing donor-linked lobbying votes on <b>' + esc(issueLabel(topicFilter)) + '</b> (' + votes.length + ')</span>' +
          '<a class="pdxmvv-btn" href="/i/' + encodeURIComponent(topicFilter) + '#pdx-topic-lobbying">View topic lobbying page →</a>' +
          '<button type="button" class="pdxmvv-btn" data-pdxmvv-clear-filter="1">Show all ' + m.votes.length + ' votes</button>' +
        '</div>'
      : '';

    var voteItems = votes.map(function (v) {
      var cls = v.voteScored ? (v.voteMatched ? 'is-matched' : 'is-opposite') : 'is-unscored';
      var statusPill = v.voteScored
        ? (v.voteMatched
            ? '<span class="pdxmvv-pill pdxmvv-pill-matched">Matched donor lobbying</span>'
            : '<span class="pdxmvv-pill pdxmvv-pill-opposite">Voted opposite donor lobbying</span>')
        : (v.donorsSplit
            ? '<span class="pdxmvv-pill pdxmvv-pill-unscored">Donors split · Unscored</span>'
            : '<span class="pdxmvv-pill pdxmvv-pill-unscored">Position not stated · Unscored</span>');

      var bHref = billSlug(v.congress, v.number);
      var groupItems = (v.donorGroups || []).map(function (g) {
        var posText = g.position === 'support'
          ? '<b>Supported</b>'
          : g.position === 'oppose'
          ? '<b>Opposed</b>'
          : 'Lobbied, position not stated';
        var posLink = g.positionUrl
          ? ' (<a href="' + esc(g.positionUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(g.positionLabel || 'primary source') + ' ↗</a>)'
          : '';
        var ldaLink = g.ldaFilingUrl
          ? ' · <a href="' + esc(g.ldaFilingUrl) + '" target="_blank" rel="noopener noreferrer">LDA filing (' + g.ldaReports + ') ↗</a>'
          : '';
        return '<li class="pdxmvv-group"><b>' + esc(g.name) + '</b> (<a href="' + esc(g.fecUrl) + '" target="_blank" rel="noopener noreferrer">' + money(g.donated) + ' PAC ↗</a>) — ' + posText + posLink + ldaLink + '</li>';
      });
      var groupsHtml = collapsibleList(groupItems, 2, 'pdxmvv-groups', 'more donor groups');

      var topicChips = (v.issues || []).slice(0, 5).map(function (ik) {
        return topicChipHtml(ik);
      }).join('');

      return '<li class="pdxmvv-vote ' + cls + '">' +
        '<div class="pdxmvv-vote-top">' +
          '<div>' +
            (bHref ? '<a class="pdxmvv-bill-link" href="' + esc(bHref) + '">' + esc(v.number + ' — ' + v.title) + '</a>' : '<span class="pdxmvv-bill-link">' + esc(v.number + ' — ' + v.title) + '</span>') +
            ' <span style="font-size:0.75rem;color:#94a3b8;">(' + esc(v.date) + ')</span>' +
          '</div>' +
          '<div style="display:flex;gap:0.35rem;flex-wrap:wrap;">' +
            '<span class="pdxmvv-pill pdxmvv-pill-vote">Voted ' + esc(String(v.vote || '').toUpperCase()) + '</span>' +
            statusPill +
          '</div>' +
        '</div>' +
        groupsHtml +
        (topicChips ? '<div class="pdxmvv-topics-row">' + topicChips + '</div>' : '') +
      '</li>';
    });
    var votesHtml = collapsibleList(voteItems, topicFilter ? 5 : 3, 'pdxmvv-votes', 'more votes');

    var sourcesHtml = (cachedData.sources || []).map(function (s) {
      return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + ' ↗</a>';
    }).join(' · ');

    return '<div class="pdxmvv-head">' +
        '<div>' +
          '<div class="pdxmvv-eyebrow">Follow the Money · Separate from Word vs Action</div>' +
          '<h2 class="pdxmvv-title">Money vs. Votes — ' + esc(m.name) + '</h2>' +
          '<details class="pdxmvv-about"><summary>How this is measured</summary><p class="pdxmvv-lead">Compares ' + esc(m.name) + '&#39;s roll-call votes against bills lobbied by organizations whose PACs contributed to their campaign. Only votes with a primary-source documented group position are scored.</p></details>' +
        '</div>' +
        '<div class="pdxmvv-actions">' +
          '<button type="button" class="pdxmvv-btn" data-pdxmvv-share="' + esc(m.pid) + '">Share Money vs. Votes card</button>' +
          (m.fecUrl ? '<a class="pdxmvv-btn" href="' + esc(m.fecUrl) + '" target="_blank" rel="noopener noreferrer">FEC candidate filings ↗</a>' : '') +
        '</div>' +
      '</div>' +
      '<div class="pdxmvv-stats">' +
        '<div class="pdxmvv-stat pdxmvv-stat-primary"><div class="pdxmvv-stat-k">Donor Lobbying Match</div><div class="pdxmvv-stat-v">' + esc(pctDisplay) + '</div><div class="pdxmvv-stat-s">' + esc(pctSub) + '</div></div>' +
        '<div class="pdxmvv-stat"><div class="pdxmvv-stat-k">FEC PAC Receipts (2024–26)</div><div class="pdxmvv-stat-v">' + money(m.pacSummary.totalDollars) + '</div><div class="pdxmvv-stat-s">' + m.pacSummary.totalPacs + ' PAC committees (direct 24K)</div></div>' +
        '<div class="pdxmvv-stat"><div class="pdxmvv-stat-k">Unscored Lobbying Votes</div><div class="pdxmvv-stat-v">' + m.unscoredVotes + '</div><div class="pdxmvv-stat-s">' + (m.splitVotes ? (m.splitVotes + ' donor-split; rest position not stated') : 'Lobbied, position not stated') + '</div></div>' +
      '</div>' +
      '<div class="pdxmvv-subh">Top FEC PAC Donors (2024 &amp; 2026 Cycles)</div>' +
      donorsHtml +
      '<div class="pdxmvv-subh">Vote-by-Vote Donor Lobbying Alignment (' + votes.length + ' bills)</div>' +
      filterBar +
      votesHtml +
      '<div class="pdxmvv-fineprint">' +
        '<b>' + esc(cachedData.disclaimer) + '</b> ' + esc(cachedData.ldaSpendCaveat) + '<br>' +
        'Sources: ' + sourcesHtml + ' · Data as of ' + esc(cachedData.asOf) +
      '</div>';
  }

  // ── 5. Issue / Topic Page Lobbying Section (/i/<topic>) ─────────────────
  function renderTopicSection(issueKey) {
    var t = getTopic(issueKey);
    if (!t || !cachedData) return '';

    var groupsHtml = (t.groups || []).slice(0, 12).map(function (g) {
      return '<li class="pdxmvv-donor">' +
        '<div class="pdxmvv-donor-n"><a href="' + esc(g.fecUrl) + '" target="_blank" rel="noopener noreferrer" style="color:inherit;text-decoration:none;">' + esc(g.name) + ' ↗</a></div>' +
        '<div class="pdxmvv-donor-m"><span>' + esc(g.industry || '') + ' · ' + g.ldaReports + ' LDA report' + (g.ldaReports === 1 ? '' : 's') + '</span>' +
        '<span class="pdxmvv-donor-a">' + money(g.totalReportedSpend) + '</span></div>' +
      '</li>';
    }).join('');

    var billsHtml = (t.billKeys || []).slice(0, 10).map(function (bk) {
      var b = getBill(bk);
      if (!b) return '';
      var bHref = billSlug(b.congress, b.number);
      var gList = (b.groups || []).map(function (g) {
        var pos = g.position === 'support' ? '<b>Supported</b>' : g.position === 'oppose' ? '<b>Opposed</b>' : 'Lobbied, position not stated';
        var link = g.positionUrl ? ' (<a href="' + esc(g.positionUrl) + '" target="_blank" rel="noopener noreferrer">source ↗</a>)' : '';
        return '<li class="pdxmvv-group"><b>' + esc(g.name) + '</b> — ' + pos + link + ' · ' + g.ldaReports + ' LDA report' + (g.ldaReports === 1 ? '' : 's') + ' (' + money(g.ldaAmount) + ' reported quarterly)</li>';
      }).join('');
      var mvHtml = (b.memberVotes || []).map(function (mv) {
        var tag = mv.hasDonorLink
          ? (mv.voteScored ? (mv.voteMatched ? ' · matched donor' : ' · opposite donor') : (mv.donorsSplit ? ' · donors split' : ' · donor unstated'))
          : '';
        return '<a class="pdxmvv-member-chip" href="/p/' + encodeURIComponent(mv.pid) + '#pdxsec-money-votes">' +
          '<b>' + esc(mv.name) + '</b> <span>' + esc(String(mv.vote).toUpperCase()) + esc(tag) + ' →</span></a>';
      }).join('');
      return '<li class="pdxmvv-vote">' +
        '<div class="pdxmvv-vote-top">' +
          (bHref ? '<a class="pdxmvv-bill-link" href="' + esc(bHref) + '">' + esc(b.number + ' — ' + b.title) + '</a>' : '<span class="pdxmvv-bill-link">' + esc(b.number + ' — ' + b.title) + '</span>') +
          '<span style="font-size:0.75rem;color:#94a3b8;">' + esc(b.date) + '</span>' +
        '</div>' +
        '<ul class="pdxmvv-groups">' + gList + '</ul>' +
        (mvHtml ? '<div class="pdxmvv-member-grid">' + mvHtml + '</div>' : '') +
      '</li>';
    }).join('');

    return '<div class="pdxmvv-head">' +
        '<div>' +
          '<div class="pdxmvv-eyebrow">Follow the Money · Lobbying &amp; Votes on This Topic</div>' +
          '<h2 class="pdxmvv-title">Lobbying on ' + esc(issueLabel(issueKey)) + '</h2>' +
          '<p class="pdxmvv-lead">Organizations with FEC PACs that filed Senate LDA reports on ' + t.billCount + ' federal bill' + (t.billCount === 1 ? '' : 's') + ' under this topic, their documented positions where stated, and how tracked members voted.</p>' +
        '</div>' +
      '</div>' +
      '<div class="pdxmvv-stats">' +
        '<div class="pdxmvv-stat"><div class="pdxmvv-stat-k">Groups Tracked</div><div class="pdxmvv-stat-v">' + t.groupCount + '</div><div class="pdxmvv-stat-s">FEC PAC + LDA filings</div></div>' +
        '<div class="pdxmvv-stat"><div class="pdxmvv-stat-k">Bills with Lobbying</div><div class="pdxmvv-stat-v">' + t.billCount + '</div><div class="pdxmvv-stat-s">118th &amp; 119th Congress</div></div>' +
        '<div class="pdxmvv-stat"><div class="pdxmvv-stat-k">Reported Quarterly LDA Spend</div><div class="pdxmvv-stat-v">' + money(t.totalReportedLdaSpend) + '</div><div class="pdxmvv-stat-s">Whole-quarter filing totals (not bill-specific)</div></div>' +
      '</div>' +
      '<div class="pdxmvv-subh">Groups That Lobbied on This Topic&#39;s Bills</div>' +
      '<ul class="pdxmvv-donors">' + groupsHtml + '</ul>' +
      '<div class="pdxmvv-subh">Bills, Documented Positions &amp; Member Votes</div>' +
      '<ul class="pdxmvv-votes">' + billsHtml + '</ul>' +
      '<div class="pdxmvv-fineprint"><b>' + esc(cachedData.disclaimer) + '</b> ' + esc(cachedData.ldaSpendCaveat) + ' Click any member to open their full Follow the Money record.</div>';
  }

  // ── 6. Bill Page Unified Enhancement (/b/<congress>/<bill>) ─────────────
  function renderBillEnhancementHtml(b) {
    if (!b || !cachedData) return '';
    var gHtml = (b.groups || []).map(function (g) {
      var pos = g.position === 'support' ? '<b>Supported</b>' : g.position === 'oppose' ? '<b>Opposed</b>' : 'Lobbied, position not stated';
      var src = g.positionUrl ? ' (<a href="' + esc(g.positionUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(g.positionLabel || 'primary source') + ' ↗</a>)' : '';
      var lda = g.ldaFilings && g.ldaFilings[0] ? ' · <a href="' + esc(g.ldaFilings[0].url) + '" target="_blank" rel="noopener noreferrer">LDA report ↗</a>' : '';
      return '<li class="pdxmvv-group"><b>' + esc(g.name) + '</b> (<a href="' + esc(g.fecUrl) + '" target="_blank" rel="noopener noreferrer">FEC PAC ↗</a>) — ' + pos + src + lda + '</li>';
    }).join('');
    var mvHtml = (b.memberVotes || []).map(function (mv) {
      var tag = mv.hasDonorLink
        ? (mv.voteScored ? (mv.voteMatched ? ' · matched donor' : ' · opposite donor') : (mv.donorsSplit ? ' · donors split' : ' · donor unstated'))
        : '';
      return '<a class="pdxmvv-member-chip" href="/p/' + encodeURIComponent(mv.pid) + '#pdxsec-money-votes">' +
        '<b>' + esc(mv.name) + '</b> <span>' + esc(String(mv.vote).toUpperCase()) + esc(tag) + ' →</span></a>';
    }).join('');
    var topicChips = (b.issues || []).slice(0, 6).map(function (ik) {
      return topicChipHtml(ik, 'lobbying →');
    }).join('');

    return '<div class="pdxmvv-bill-unified" data-pdxmvv-bill="' + esc(b.billKey) + '" style="margin-top:0.85rem;padding-top:0.75rem;border-top:1px solid rgba(45,212,191,0.28);">' +
      '<div class="pdxmvv-eyebrow">Money vs. Votes · Documented Positions &amp; Donor-Linked Votes</div>' +
      '<ul class="pdxmvv-groups" style="margin-top:0.45rem;">' + gHtml + '</ul>' +
      (mvHtml ? '<div class="pdxmvv-subh" style="margin-top:0.65rem;">Tracked Member Votes vs. Donor Lobbying</div><div class="pdxmvv-member-grid">' + mvHtml + '</div>' : '') +
      (topicChips ? '<div class="pdxmvv-topics-row">' + topicChips + '</div>' : '') +
      '<div class="pdxmvv-fineprint"><b>' + esc(cachedData.disclaimer) + '</b> ' + esc(cachedData.ldaSpendCaveat) + '</div>' +
    '</div>';
  }

  // ── 7. Share Card Variant (Canvas PNG with "alignment, not proof") ──────
  function shareCard(pid) {
    load().then(function (data) {
      var m = data && data.members && data.members[pid];
      if (!m) return;
      var c = document.createElement('canvas');
      c.width = 1200; c.height = 630;
      var ctx = c.getContext('2d');
      if (!ctx) return;

      // Dark navy/teal editorial card
      var grad = ctx.createLinearGradient(0, 0, 1200, 630);
      grad.addColorStop(0, '#07131e');
      grad.addColorStop(1, '#0c2330');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1200, 630);

      // Teal top bar
      ctx.fillStyle = '#14b8a6';
      ctx.fillRect(0, 0, 1200, 8);

      // Eyebrow
      ctx.fillStyle = '#2dd4bf';
      ctx.font = '700 24px "Barlow Condensed", sans-serif';
      ctx.fillText('POLITIDEX · MONEY VS. VOTES (SEPARATE FROM WORD VS ACTION)', 64, 72);

      // Name
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 56px "Barlow", sans-serif';
      ctx.fillText(m.name + ' (' + m.chamber + ' · ' + m.state + ')', 64, 146);

      // Big metric box
      ctx.fillStyle = 'rgba(20, 184, 166, 0.14)';
      ctx.strokeStyle = 'rgba(45, 212, 191, 0.5)';
      ctx.lineWidth = 2;
      ctx.fillRect(64, 182, 1072, 150);
      ctx.strokeRect(64, 182, 1072, 150);

      if (m.hasEnoughData) {
        ctx.fillStyle = '#2dd4bf';
        ctx.font = '700 68px "Barlow", sans-serif';
        ctx.fillText(m.matchPct + '%', 96, 270);
        ctx.fillStyle = '#f0fdfa';
        ctx.font = '600 32px "Barlow", sans-serif';
        ctx.fillText('Votes match donor lobbying', 270, 248);
        ctx.fillStyle = '#99d5cc';
        ctx.font = '500 24px "Barlow", sans-serif';
        ctx.fillText('Matched ' + m.matchedVotes + ' of ' + m.scoredVotes + ' scored votes (' + m.unscoredVotes + ' unscored) · FEC PACs: ' + money(m.pacSummary.totalDollars), 270, 294);
      } else {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '700 44px "Barlow", sans-serif';
        ctx.fillText('Not enough data yet', 96, 256);
        ctx.fillStyle = '#94a3b8';
        ctx.font = '500 24px "Barlow", sans-serif';
        ctx.fillText(m.scoredVotes + ' of ' + data.minScoredVotes + ' scored votes needed · FEC PACs: ' + money(m.pacSummary.totalDollars), 96, 298);
      }

      // Top donors line
      var topNames = (m.topDonors || []).slice(0, 3).map(function (d) { return d.name + ' (' + money(d.total) + ')'; }).join(' · ');
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '600 20px "Barlow", sans-serif';
      ctx.fillText('Top FEC PAC donors (2024–26):', 64, 386);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '400 21px "Barlow", sans-serif';
      ctx.fillText(topNames.slice(0, 96), 64, 420);

      // Required disclaimer + URL
      ctx.fillStyle = '#2dd4bf';
      ctx.font = '700 24px "Barlow", sans-serif';
      ctx.fillText('Shows alignment, not proof of influence.', 64, 515);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '400 20px "Barlow", sans-serif';
      ctx.fillText('Sources: FEC bulk PAC filings, U.S. Senate LDA disclosures, Congress roll-call votes', 64, 552);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 22px "Barlow", sans-serif';
      ctx.fillText('politidex.fyi/p/' + m.pid + '#pdxsec-money-votes', 64, 592);

      c.toBlob(function (blob) {
        if (!blob) return;
        var file = new File([blob], 'politidex-money-vs-votes-' + m.pid + '.png', { type: 'image/png' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          navigator.share({ files: [file], title: m.name + ' — Money vs. Votes (PolitiDex)', text: 'Shows alignment, not proof of influence.' }).catch(function () {});
          return;
        }
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'politidex-money-vs-votes-' + m.pid + '.png';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1000);
      }, 'image/png');
    });
  }

  // ── Mount orchestrator across all pages ─────────────────────────────────
  function mountProfile(data) {
    var pid = currentPid();
    if (!pid || !data.members || !data.members[pid]) {
      if (/^\/p\//.test(location.pathname || '')) {
        var stale = document.querySelectorAll('.pdxmvv-hdr-wrap');
        for (var si = 0; si < stale.length; si++) if (stale[si].parentNode) stale[si].parentNode.removeChild(stale[si]);
      }
      return;
    }
    var m = data.members[pid];

    // 1) One standalone chip directly below the entire Word vs Action card.
    var wvaBlock = document.querySelector('.pdxv3-hm');
    var existingWrap = null;
    var wraps = document.querySelectorAll('.pdxmvv-hdr-wrap');
    for (var wi = 0; wi < wraps.length; wi++) {
      var w = wraps[wi];
      if (!existingWrap && wvaBlock && w.getAttribute('data-pdxmvv-wrap') === pid) existingWrap = w;
      else if (w.parentNode) w.parentNode.removeChild(w);
    }
    if (wvaBlock && wvaBlock.parentNode) {
      if (!existingWrap) {
        existingWrap = document.createElement('div');
        existingWrap.className = 'pdxmvv-hdr-wrap';
        existingWrap.setAttribute('role', 'region');
        existingWrap.setAttribute('aria-label', 'Money vs. Votes');
        existingWrap.setAttribute('data-pdxmvv-wrap', pid);
        existingWrap.innerHTML = badgeHtml(m);
      }
      if (wvaBlock.nextElementSibling !== existingWrap) wvaBlock.insertAdjacentElement('afterend', existingWrap);
    }

    // 2) Small money icon on topic rows (.pdxtree-leaf[data-pdxtree-issue])
    var topicSet = {};
    for (var i = 0; i < (m.topicsWithLobbying || []).length; i++) topicSet[m.topicsWithLobbying[i]] = 1;
    var leaves = document.querySelectorAll('.pdxtree-leaf[data-pdxtree-issue]');
    for (var j = 0; j < leaves.length; j++) {
      var lf = leaves[j];
      var ik = lf.getAttribute('data-pdxtree-issue') || '';
      if (!topicSet[ik] || lf.querySelector('.pdxmvv-topic-ico')) continue;
      var target = lf.querySelector('.pdxv3-head, .pdxtree-ltitle, button') || lf;
      var btn = document.createElement('a');
      btn.className = 'pdxmvv-topic-ico';
      btn.href = '#pdxsec-money-votes';
      btn.setAttribute('data-pdxmvv-topic-jump', ik);
      btn.title = 'Donor-linked lobbying on ' + issueLabel(ik) + ' — view votes or topic lobbying';
      btn.textContent = '💰 Lobbying';
      target.appendChild(btn);
    }

    // 3) "Follow the Money" section below topics (#pdxsec-stancetree or #pdxsec-stances)
    var sec = document.getElementById('pdxsec-money-votes');
    var anchor = document.getElementById('pdxsec-stancetree') || document.getElementById('pdxsec-stances') || document.getElementById('pdxsec-wordaction');
    if (anchor && !sec) {
      sec = document.createElement('section');
      sec.id = 'pdxsec-money-votes';
      sec.className = 'pdxmvv-sec';
      sec.setAttribute('data-pdxmvv-pid', pid);
      sec.innerHTML = renderProfileSection(m, activeTopicFilter);
      anchor.insertAdjacentElement('afterend', sec);
      if (location.hash === '#pdxsec-money-votes') {
        setTimeout(function () { try { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }, 80);
      }
    }
  }

  function mountIssue(data) {
    var ik = currentIssueKey();
    if (!ik || !data.topics || !data.topics[ik]) return;
    if (document.getElementById('pdx-topic-lobbying')) return;
    var host = document.getElementById('pdx-issue-file-ledger') || document.getElementById('pdx-issue-file') || document.querySelector('main');
    if (!host) return;
    var sec = document.createElement('section');
    sec.id = 'pdx-topic-lobbying';
    sec.className = 'pdxmvv-sec';
    sec.setAttribute('data-pdxmvv-topic', ik);
    sec.innerHTML = renderTopicSection(ik);
    host.appendChild(sec);
    if (location.hash === '#pdx-topic-lobbying') {
      setTimeout(function () { try { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {} }, 80);
    }
  }

  function mountBill(data) {
    var bk = currentBillKey();
    if (!bk || !data.bills || !data.bills[bk]) return;
    if (document.querySelector('[data-pdxmvv-bill="' + bk + '"]')) return;
    var b = data.bills[bk];
    // Unify with existing [data-pdx-bill-lobbying] section when present!
    var existing = document.querySelector('[data-pdx-bill-lobbying]');
    if (existing) {
      var wrap = document.createElement('div');
      wrap.innerHTML = renderBillEnhancementHtml(b);
      existing.appendChild(wrap.firstChild);
      return;
    }
    var doc = document.getElementById('pdx-bill-doc') || document.querySelector('main');
    if (!doc) return;
    var sec = document.createElement('section');
    sec.className = 'pdx-bill-issues pdx-bill-lobby pdxmvv-sec';
    sec.setAttribute('data-pdx-bill-lobbying', '1');
    sec.innerHTML = '<h2 class="pdxmvv-title" style="margin-bottom:0.4rem;">Lobbying &amp; Money vs. Votes on ' + esc(b.number) + '</h2>' + renderBillEnhancementHtml(b);
    doc.appendChild(sec);
  }

  function mountFindReps(data) {
    var cards = document.querySelectorAll('.wrm-repcard');
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (card.querySelector('.pdxmvv-rep-badge')) continue;
      // Only Congress seats (Senate / House)
      var txt = String(card.textContent || '');
      var isCongress = /U\.S\.\s*(Senator|Senate|Representative|House)|United States (Senator|Representative)/i.test(txt);
      var pidEl = card.querySelector('[data-pdx-contact-rep], [data-pid]');
      var pid = pidEl ? (pidEl.getAttribute('data-pdx-contact-rep') || pidEl.getAttribute('data-pid') || '') : '';
      if (!pid) {
        var a = card.querySelector('a[href*="/p/"]');
        var m = a && /\/p\/([^\/?#]+)/.exec(a.getAttribute('href') || '');
        if (m) pid = decodeURIComponent(m[1]);
      }
      if (!pid) continue;
      if (!isCongress && !(data.members && data.members[pid])) continue;
      var wrap = document.createElement('div');
      wrap.innerHTML = repBadgeHtml(pid);
      card.appendChild(wrap.firstChild);
    }
  }

  function hydrateCompare(data) {
    var cells = document.querySelectorAll('[data-pdxmvv-cmp-pid]');
    for (var i = 0; i < cells.length; i++) {
      var el = cells[i];
      if (el.getAttribute('data-pdxmvv-hydrated') === '1') continue;
      var pid = el.getAttribute('data-pdxmvv-cmp-pid');
      var tmp = document.createElement('div');
      tmp.innerHTML = compareCellHtml(pid);
      if (tmp.firstChild) {
        tmp.firstChild.setAttribute('data-pdxmvv-hydrated', '1');
        el.replaceWith(tmp.firstChild);
      }
    }
  }

  function mountAll() {
    load().then(function (data) {
      if (!data) return;
      mountProfile(data);
      mountIssue(data);
      mountBill(data);
      mountFindReps(data);
      hydrateCompare(data);
      colorTopicChips();
    });
  }

  // Click delegation for topic icon filter, clear filter, and Share Card
  document.addEventListener('click', function (ev) {
    var t = ev.target && ev.target.closest ? ev.target : null;
    if (!t) return;
    var chip = t.closest('[data-pdxmvv-badge]');
    if (chip) {
      var moneySection = document.getElementById('pdxsec-money-votes');
      if (moneySection && !ev.ctrlKey && !ev.metaKey && !ev.shiftKey && !ev.altKey) {
        ev.preventDefault();
        try { moneySection.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
        catch (e) { moneySection.scrollIntoView(); }
      }
      return;
    }
    var jump = t.closest('[data-pdxmvv-topic-jump]');
    if (jump) {
      ev.preventDefault();
      ev.stopPropagation();
      activeTopicFilter = jump.getAttribute('data-pdxmvv-topic-jump') || '';
      var pid = currentPid();
      var sec = document.getElementById('pdxsec-money-votes');
      if (sec && cachedData && cachedData.members[pid]) {
        sec.innerHTML = renderProfileSection(cachedData.members[pid], activeTopicFilter);
        try { sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
      }
      return;
    }
    var clr = t.closest('[data-pdxmvv-clear-filter]');
    if (clr) {
      ev.preventDefault();
      activeTopicFilter = '';
      var pid2 = currentPid();
      var sec2 = document.getElementById('pdxsec-money-votes');
      if (sec2 && cachedData && cachedData.members[pid2]) {
        sec2.innerHTML = renderProfileSection(cachedData.members[pid2], '');
      }
      return;
    }
    var shr = t.closest('[data-pdxmvv-share]');
    if (shr) {
      ev.preventDefault();
      shareCard(shr.getAttribute('data-pdxmvv-share'));
    }
  }, false);

  var timer = null;
  function scheduleMount() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(mountAll, 120);
  }

  function boot() {
    mountAll();
    if (window.MutationObserver && document.body) {
      new MutationObserver(scheduleMount).observe(document.body, { childList: true, subtree: true });
    }
    window.addEventListener('popstate', scheduleMount);
    window.addEventListener('hashchange', scheduleMount);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.PDXMoneyVotes = {
    load: load,
    getMember: getMember,
    getTopic: getTopic,
    getBill: getBill,
    badgeHtml: badgeHtml,
    compareCellHtml: compareCellHtml,
    repBadgeHtml: repBadgeHtml,
    renderProfileSection: renderProfileSection,
    renderTopicSection: renderTopicSection,
    renderBillEnhancementHtml: renderBillEnhancementHtml,
    shareCard: shareCard,
    mountAll: mountAll,
  };
})();
