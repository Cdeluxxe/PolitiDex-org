/* ═══════════════════════════════════════════════════════════════════════════
   person-bills.js — the bills a person sponsored or co-sponsored, on their file
   ────────────────────────────────────────────────────────────────────────────
   Every bill page (/b/<sitting>/<number>) names its sponsors and co-sponsors,
   each a link to that person's file. This is the other direction: on the file,
   the same bills, each a link back to the bill page.

   ONE TABLE, BOTH WAYS. The rows come from person-bills.json, which
   scripts/gen-bill-docs.mjs writes from the SAME sponsor resolution it writes
   the bill pages' sponsor blocks from. A bill is listed here exactly when its
   page links to this person, with the role the page gives them and the status
   label the page prints. Nothing is computed here.

   WHAT IT SHOWS. Four groups, in this order, each only if it has a row:
   Enacted, Passed (one or both chambers, an adopted resolution or amendment, a
   confirmed nomination), Failed (died, failed on the floor, vetoed), and
   Pending (still before the 119th Congress). A failed bill is in Failed and
   nowhere else, and its row carries the page's own "Failed — …" label.

   WHERE IT GOES. In the file's Official record stage — the
   .pdxsp-stage-record block profile-spine.js assembles — under the voting
   highlights and ahead of the 🕳 gaps list at the stage's foot, as its own
   #pdx-sponsored section, put there by this module after the file renders, so
   no line of the profile template (shared with the homepage) changes. A file
   with no Official record stage gets the section ahead of the first later
   stage instead.

   WHAT IT DOES NOT. No count of anything as a score, no rate, no ranking, no
   Direction Match. A person with no sponsored bill on file gets no section at
   all — not an empty one, and no "none".

   THE JUMP. One control on the letterhead row (.profile-meta, after the money
   pills and before the party), labelled "Bills Sponsored & Co-Sponsored" and,
   once the table has answered, carrying the tally of the list it opens —
   "12 sponsored + 13 co-sponsored" (sponsor and floor sponsor count as
   sponsored) — that scrolls to
   #pdx-sponsored through the profile's own _pdxNavJump, so a section inside a
   closed stage is opened before the scroll is measured. It is on every file.
   Where person-bills.json lists no bill for the person it stays, disabled, and
   says "none on file" — no list is made for it and the section stays absent.
   Until the table has answered it is disabled and says nothing about the
   person. It is not a money pill: no 💰, none of the money lane's colours.
   It leads with a quill (an inline SVG drawn in currentColor, so it takes the
   control's own neutral ink in both states, never a colour emoji).

   THE TALLY, AND ITS TABS. Under the section heading, one line of tabs that
   count the rows already in the list by outcome and filter it: "All 14 · Failed 9
   · Passed 5 · Enacted 3 · Pending 0". Passed counts the Enacted and Passed
   groups; Enacted shows only when one is on file (it is the part of Passed that
   became law). Pressing a tab shows just that outcome's groups, in place — the
   page is not scrolled, and the sponsor / co-sponsor label stays on every row. A
   tab with no bill is dimmed and cannot be pressed. They count the list and
   nothing else, so they cannot name a bill the list does not show, and a person
   with no list has none.

   SCANNING A LONG LIST. Each row leads with one line — the number, then two
   small labels: the sitting ("2026 General Session"; a congress with its two
   years, "119th Congress · 2025–26", the years read off the congress number)
   and the role — and the short title and the status below it. The heading and
   the tally travel together in one sticky header, held just under the
   profile's own sticky nav, so a reader deep in a long list still sees what
   the list is and what it counts. Nothing about which rows appear moves.

   ISSUE TAGS. Each row also carries the issues its bill page lists, as small
   tags that open /i/<key>: the keys person-bills.json carries for the row (the
   same ones the bill page's snapshot lists), with the LIVE mapping table laid
   over them (GET /api/voting-record/measures?view=bill-issue-keys — curated and
   reviewed mappings only, never a proposal awaiting review or a rejected one).
   So a mapping a reviewer promotes shows here without regenerating the table.
   The merge only adds: a snapshot key is never taken away, and if the live table
   does not answer in time the row prints the snapshot's tags exactly. A key with
   no label in ISSUE_MAP is not printed. See netlify/lib/bill-live-issues.ts.

   COMPANION. It also loads person-directional-keys.js and
   person-recorded-votes.js and person-coverage.js once (loadCompanion); each
   places its own section,
   and nothing in the bills list depends on either.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXPersonBills) return;

  var SRC = '/person-bills.json';
  var LIVE_SRC = '/api/voting-record/measures?view=bill-issue-keys';
  var LIVE_WAIT_MS = 2500;
  var GROUPS = [
    { key: 'enacted', title: 'Enacted' },
    { key: 'passed', title: 'Passed' },
    { key: 'failed', title: 'Failed' },
    { key: 'pending', title: 'Pending' }
  ];
  var ROLE = { s: 'Sponsor', f: 'Floor sponsor', c: 'Co-sponsor', m: 'Moved to pass' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function sittingText(s) {
    s = String(s || '');
    return /^\d+$/.test(s) ? s + 'th Congress' : (/^\d{4}GS$/i.test(s) ? s.slice(0, 4) + ' General Session' : s);
  }
  // The row's sitting label: a Utah session as itself, a congress with the two
  // calendar years it sat (the 1st Congress convened in 1789; each runs two).
  function sittingLabel(s) {
    s = String(s || '');
    if (/^\d+$/.test(s)) {
      var y = 1789 + 2 * (Number(s) - 1);
      return sittingText(s) + ' \u00b7 ' + y + '\u2013' + String(y + 1).slice(2);
    }
    return sittingText(s);
  }
  // The bill page's address: the form share-links.js and the sitemap write.
  function billHref(s, n) { return '/b/' + encodeURIComponent(s) + '/' + encodeURIComponent(n); }

  var _data = null;
  function getJson(u) {
    return fetch(u, { headers: { accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  // The live table, given LIVE_WAIT_MS to answer; a miss is null, never an error.
  function loadLive() {
    return new Promise(function (resolve) {
      var done = false;
      var t = typeof setTimeout === 'function'
        ? setTimeout(function () { if (!done) { done = true; resolve(null); } }, LIVE_WAIT_MS)
        : null;
      getJson(LIVE_SRC).then(function (j) {
        if (done) return;
        done = true;
        if (t !== null && typeof clearTimeout === 'function') clearTimeout(t);
        resolve(j && j.bills && typeof j.bills === 'object' ? j : null);
      });
    });
  }
  function load() {
    if (!_data) {
      _data = Promise.all([getJson(SRC), loadLive()]).then(function (r) {
        var data = r[0];
        if (data && r[1]) data._live = r[1];
        return data;
      });
    }
    return _data;
  }

  // The row's issue keys: the snapshot's, then any the live table adds.
  var KEY_RE = /^[A-Za-z0-9_]+$/;
  function liveKeys(live, s, n) {
    if (!live || !live.bills) return null;
    var k = String(s || '').trim() + '|' + String(n || '').replace(/\s+/g, ' ').trim();
    return live.bills[k] || live.bills[String(s || '').trim().toUpperCase() + '|' + String(n || '').replace(/\s+/g, ' ').trim()] || null;
  }
  function mergeKeys(snap, live) {
    var out = [];
    var seen = {};
    var all = (snap || []).concat(live || []);
    for (var i = 0; i < all.length; i++) {
      var k = all[i];
      if (typeof k !== 'string' || !KEY_RE.test(k) || seen[k]) continue;
      seen[k] = 1;
      out.push(k);
    }
    return out;
  }
  function issueLabel(k) {
    var M = window.ISSUE_MAP;
    var e = M && Object.prototype.hasOwnProperty.call(M, k) ? M[k] : null;
    var l = e && typeof e.label === 'string' ? e.label : '';
    return l.replace(/^[^\p{L}\p{N}]+/u, '').trim();
  }
  // Labelled keys only, in label order — the bill page's own order.
  function issueTags(keys) {
    var out = [];
    for (var i = 0; i < (keys || []).length; i++) {
      var l = issueLabel(keys[i]);
      if (l) out.push({ k: keys[i], l: l });
    }
    // The topic tree's order (issue-colors.js), then the label inside one topic.
    out.sort(function (a, b) { return a.l.localeCompare(b.l); });
    try {
      var IC = window.PDXIssueColors;
      if (IC && typeof IC.sortByTopic === 'function') out = IC.sortByTopic(out, function (t) { return t.k; });
    } catch (e) {}
    return out;
  }

  function rowsFor(data, pid) {
    if (!data || !data.people || !data.bills) return [];
    var refs = data.people[pid];
    if (!refs && typeof window.PDXProfilePid === 'function') {
      try { refs = data.people[window.PDXProfilePid(pid)]; } catch (e) { refs = null; }
    }
    var out = [];
    for (var i = 0; refs && i < refs.length; i++) {
      var b = data.bills[refs[i][0]];
      if (!b) continue;
      out.push({ s: b[0], n: b[1], t: b[2], st: b[3], g: b[4], sl: b[5], r: refs[i][1], a: refs[i][2] || null,
        k: mergeKeys(Array.isArray(b[6]) ? b[6] : [], liveKeys(data._live, b[0], b[1])) });
    }
    return out;
  }

  // The outcome line, counted off the rows the groups below print, and the
  // filter for them: All, Failed, Passed (Enacted and Passed together, as the
  // line has always counted it), Enacted (only when one is on file; it is the
  // part of Passed that became law) and Pending. A tab with no bill is dimmed
  // and cannot be pressed. Counts are the rows' own; nothing is made up.
  var TABS = [
    { k: 'all', l: 'All' },
    { k: 'failed', l: 'Failed' },
    { k: 'passed', l: 'Passed' },
    { k: 'enacted', l: 'Enacted' },
    { k: 'pending', l: 'Pending' }
  ];
  // Which outcome groups each tab shows.
  var TAB_GROUPS = {
    all: ['enacted', 'passed', 'failed', 'pending'],
    failed: ['failed'],
    passed: ['enacted', 'passed'],
    enacted: ['enacted'],
    pending: ['pending']
  };
  function tabCounts(rows) {
    var n = { all: 0, failed: 0, passed: 0, enacted: 0, pending: 0 };
    for (var i = 0; rows && i < rows.length; i++) {
      var g = rows[i].g;
      if (g === 'failed') n.failed++;
      else if (g === 'enacted') { n.enacted++; n.passed++; }
      else if (g === 'passed') n.passed++;
      else if (g === 'pending') n.pending++;
      else continue;
      n.all++;
    }
    return n;
  }
  function tallyHtml(rows) {
    if (!rows || !rows.length) return '';
    var n = tabCounts(rows);
    return '<div class="pdx-spb-tally" role="group" aria-label="Show bills by outcome" data-pdx-sponsored-tally data-failed="' + n.failed +
      '" data-passed="' + n.passed + '" data-pending="' + n.pending + '" data-enacted="' + n.enacted + '" data-filter="all">' +
      TABS.filter(function (t) { return t.k !== 'enacted' || n.enacted; }).map(function (t) {
        var off = !n[t.k];
        return '<button type="button" class="pdx-spb-tab" data-pdx-spb-tab="' + t.k + '" aria-pressed="' + (t.k === 'all' ? 'true' : 'false') + '"' +
          (off ? ' disabled' : '') + '>' + t.l + ' <span class="pdx-spb-tabn">' + n[t.k] + '</span></button>';
      }).join('') + '</div>';
  }
  // A tab press shows only that outcome's groups, in place: the page is not
  // scrolled, nothing is fetched and no row is dropped or reordered. The first
  // press also opens the short list ("Show N more bills"), so a filter always
  // shows every bill it names.
  function filter(btn) {
    try {
      var sec = btn && btn.closest ? btn.closest('#pdx-sponsored') : document.getElementById('pdx-sponsored');
      var key = btn && btn.getAttribute ? btn.getAttribute('data-pdx-spb-tab') : '';
      if (!sec || !TAB_GROUPS[key] || btn.disabled) return;
      var more = sec.querySelector('[data-pdx-spb-more]');
      if (key !== 'all' && more) window.PDXPersonBills.more(more);
      var show = TAB_GROUPS[key];
      var groups = sec.querySelectorAll('[data-pdx-sponsored-group]');
      for (var i = 0; i < groups.length; i++) {
        if (show.indexOf(groups[i].getAttribute('data-pdx-sponsored-group')) < 0) groups[i].setAttribute('data-pdx-spb-off', '');
        else groups[i].removeAttribute('data-pdx-spb-off');
      }
      var tabs = sec.querySelectorAll('[data-pdx-spb-tab]');
      for (var j = 0; j < tabs.length; j++) tabs[j].setAttribute('aria-pressed', tabs[j] === btn ? 'true' : 'false');
      var tally = sec.querySelector('[data-pdx-sponsored-tally]');
      if (tally) tally.setAttribute('data-filter', key);
      // A reader deep in a long list, past where the shorter list now ends, would
      // be left on whatever follows it. Bring them back to the heading; a reader
      // already inside the list stays exactly where they are.
      var body = document.getElementById('modal-body');
      if (body && body.getBoundingClientRect) {
        var head = sec.querySelector('[data-pdx-sponsored-head]');
        var hb = body.getBoundingClientRect();
        var floor = hb.top + (head ? head.offsetHeight : 0);
        if (sec.getBoundingClientRect().bottom < floor + 40) {
          stickTop(sec);
          body.scrollTop = Math.max(0, body.scrollTop + sec.getBoundingClientRect().top - hb.top - 12);
        }
      }
    } catch (e) {}
  }
  if (typeof document.addEventListener === 'function') document.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('[data-pdx-spb-tab]') : null;
    if (!t || !t.closest('#pdx-sponsored')) return;
    e.preventDefault();
    filter(t);
  });

  function tagsHtml(keys) {
    var tags = issueTags(keys);
    if (!tags.length) return '';
    return '<div class="pdx-spb-iss" data-pdx-sponsored-issues>' + tags.map(function (t) {
      var tint = '';
      try { tint = (window.PDXIssueColors && window.PDXIssueColors.tintAttr) ? window.PDXIssueColors.tintAttr(t.k) : ''; } catch (e) { tint = ''; }
      return '<a href="/i/' + encodeURIComponent(t.k) + '" data-pdx-sponsored-issue="' + esc(t.k) + '"' + tint + '>' + esc(t.l) + '</a>';
    }).join('') + '</div>';
  }

  // The person's own act on the bill, where the table carries one: the line, then its official source as a
  // link. A fact from the record about what this person did; no score, and nothing about how anyone voted.
  function noteHtml(a) {
    if (!a || !a.x || !/^https:\/\/www\.(?:congress|govinfo)\.gov\//.test(a.u || '')) return '';
    return '<div class="pdx-spb-note" data-pdx-sponsored-note>' + esc(a.x) +
      ' <a href="' + esc(a.u) + '" rel="noopener" target="_blank" data-pdx-sponsored-source>' + esc(a.n || 'Official record') + '</a></div>';
  }

  // THE LIST STARTS SHORT. The first SHOW_FIRST bill cards show (in the same
  // group order); the rest are in the markup but hidden until "Show N more bills"
  // is tapped. Nothing is dropped and the tally still counts every row.
  var SHOW_FIRST = 5;
  function more(btn) {
    try {
      var sec = btn && btn.closest ? btn.closest('#pdx-sponsored') : document.getElementById('pdx-sponsored');
      if (!sec) return;
      var hid = sec.querySelectorAll('[data-pdx-spb-extra]');
      for (var i = 0; i < hid.length; i++) { hid[i].hidden = false; hid[i].removeAttribute('data-pdx-spb-extra'); }
      if (btn && btn.parentNode) btn.parentNode.removeChild(btn);
    } catch (e) {}
  }
  function html(rows) {
    var parts = [];
    var shown = 0, extra = 0;
    for (var g = 0; g < GROUPS.length; g++) {
      var grp = GROUPS[g];
      var list = rows.filter(function (x) { return x.g === grp.key; });
      if (!list.length) continue;
      var grpHidden = shown >= SHOW_FIRST;
      parts.push(
        '<div class="pdx-spb-group" data-pdx-sponsored-group="' + grp.key + '"' + (grpHidden ? ' hidden data-pdx-spb-extra' : '') + '>' +
        '<div class="pdx-spb-gh">' + esc(grp.title) + ' <span>' + list.length + '</span></div>' +
        '<ul>' + list.map(function (x) {
          var hide = shown >= SHOW_FIRST;
          if (hide) extra++; else shown++;
          return '<li data-pdx-sponsored-row data-status="' + esc(x.st) + '"' + (hide && !grpHidden ? ' hidden data-pdx-spb-extra' : '') + '>' +
            '<div class="pdx-spb-line">' +
            '<a href="' + esc(billHref(x.s, x.n)) + '" data-pdx-sponsored-bill="' + esc(x.s + '|' + x.n) + '">' + esc(x.n) + '</a>' +
            ' <span class="pdx-spb-sit" data-pdx-sponsored-sitting="' + esc(x.s) + '">' + esc(sittingLabel(x.s)) + '</span>' +
            ' <span class="pdx-spb-role" data-pdx-sponsored-role="' + esc(x.r) + '">' + esc(ROLE[x.r] || '') + '</span>' +
            '</div>' +
            (x.t ? '<div class="pdx-spb-t">' + esc(x.t) + '</div>' : '') +
            '<div class="pdx-spb-st" data-group="' + esc(x.g) + '">' + esc(x.sl) + '</div>' +
            noteHtml(x.a) +
            tagsHtml(x.k) +
          '</li>';
        }).join('') + '</ul></div>'
      );
    }
    return '<div class="pdx-spb-head" data-pdx-sponsored-head>' +
      '<div class="modal-section-title">\u{1F4DC} Bills sponsored and co-sponsored</div>' +
      tallyHtml(rows) +
      '</div>' +
      '<p class="modal-section-sub">The bills on file that name this person as a sponsor or co-sponsor on the official record, by what happened to them. Each opens the bill’s page, which links back here. <a class="pdx-spb-lib" href="/library" data-pdx-library-link="1">Browse all bills in the Dynamic Bills Library →</a></p>' +
      parts.join('') +
      (extra ? '<button type="button" class="pdx-spb-more" data-pdx-spb-more onclick="window.PDXPersonBills&&window.PDXPersonBills.more(this)">Show ' + extra + ' more bill' + (extra === 1 ? '' : 's') + '</button>' : '');
  }

  var STYLE_ID = 'pdx-spb-style';
  function style() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent =
      '#pdx-sponsored .pdx-spb-group{margin:0 0 0.8rem;}' +
      '#pdx-sponsored [hidden]{display:none !important;}' +
      '#pdx-sponsored .pdx-spb-more{display:block;width:100%;margin:0.2rem 0 0.4rem;padding:0.7rem 1rem;border:1px dashed rgba(159,180,212,0.3);border-radius:0.7rem;background:rgba(10,15,30,0.35);color:#9fb4d4;font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:0.74rem;letter-spacing:0.1em;text-transform:uppercase;cursor:pointer;}' +
      '#pdx-sponsored .pdx-spb-more:hover{background:rgba(96,165,250,0.08);}' +
      '#pdx-sponsored .pdx-spb-gh{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:0.74rem;letter-spacing:0.12em;text-transform:uppercase;color:#9fb4d4;margin:0 0 0.35rem;}' +
      '#pdx-sponsored .pdx-spb-gh span{color:#7596c0;margin-left:0.25rem;}' +
      '#pdx-sponsored ul{margin:0;padding:0;list-style:none;}' +
      '#pdx-sponsored li{margin:0 0 0.4rem;padding:0.5rem 0.65rem;border:1px solid rgba(159,180,212,0.16);border-radius:0.6rem;background:rgba(10,15,30,0.45);}' +
      '#pdx-sponsored li a{color:#9fdbff;font-weight:700;text-decoration:none;}' +
      '#pdx-sponsored .pdx-spb-note{margin:0.3rem 0 0;font-size:0.8rem;line-height:1.4;color:#c4d3ea;}' +
      '#pdx-sponsored .pdx-spb-note a{font-weight:600;text-decoration:underline;}' +
      '#pdx-sponsored .pdx-spb-lib{display:inline-block;margin-left:0.25rem;color:#f5c842;font-weight:700;text-decoration:none;}' +
      '#pdx-sponsored .pdx-spb-lib:hover{text-decoration:underline;color:#fef08a;}' +
      '#pdx-sponsored li a:hover,#pdx-sponsored li a:focus-visible{text-decoration:underline;}' +
      // The row's first line, and its two labels: small capsules a reader can
      // pick out down the column without reading the row.
      '#pdx-sponsored .pdx-spb-line{display:flex;flex-wrap:wrap;align-items:center;gap:0.3rem 0.4rem;}' +
      '#pdx-sponsored .pdx-spb-sit,#pdx-sponsored .pdx-spb-role{display:inline-flex;align-items:center;font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:0.62rem;letter-spacing:0.08em;text-transform:uppercase;line-height:1.15;border-radius:999px;padding:0.14rem 0.5rem;white-space:nowrap;}' +
      '#pdx-sponsored .pdx-spb-sit{color:#c9d8f2;background:rgba(96,165,250,0.1);border:1px solid rgba(159,180,212,0.28);}' +
      '#pdx-sponsored .pdx-spb-role{color:#9fb4d4;background:transparent;border:1px solid rgba(159,180,212,0.2);}' +
      // The heading and the tally, held in view under the profile's sticky nav.
      '#pdx-sponsored .pdx-spb-head{position:sticky;top:var(--pdx-spb-top,0px);z-index:5;margin:0 -0.25rem 0.35rem;padding:0.4rem 0.25rem 0.3rem;background:rgba(10,15,30,0.94);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);border-bottom:1px solid rgba(159,180,212,0.12);}' +
      '#pdx-sponsored .pdx-spb-head .modal-section-title{margin-bottom:0.2rem;}' +
      '#pdx-sponsored .pdx-spb-head .pdx-spb-tally{margin:0;}' +
      // The outcome tabs: small pills on the heading's own line, the pressed one
      // filled. A tab with no bill is dimmed. Touch targets are at least 2rem tall.
      '#pdx-sponsored .pdx-spb-tally{display:flex;flex-wrap:wrap;gap:0.3rem;}' +
      '#pdx-sponsored .pdx-spb-tab{display:inline-flex;align-items:center;gap:0.3rem;min-height:2rem;padding:0.2rem 0.65rem;border:1px solid rgba(159,180,212,0.3);border-radius:999px;background:transparent;color:#9fb4d4;font:inherit;letter-spacing:inherit;text-transform:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;}' +
      '#pdx-sponsored .pdx-spb-tabn{font-weight:600;opacity:0.85;}' +
      '#pdx-sponsored .pdx-spb-tab[aria-pressed="true"]{background:rgba(96,165,250,0.22);border-color:rgba(147,197,253,0.75);color:#eaf2ff;}' +
      '#pdx-sponsored .pdx-spb-tab:focus-visible{outline:2px solid rgba(96,165,250,0.8);outline-offset:2px;}' +
      '#pdx-sponsored .pdx-spb-tab[disabled]{opacity:0.38;cursor:default;border-style:dashed;}' +
      '#pdx-sponsored [data-pdx-spb-off]{display:none !important;}' +
      '#pdx-sponsored .pdx-spb-t{color:#dbe6f7;font-size:0.84rem;line-height:1.4;margin-top:0.15rem;}' +
      '#pdx-sponsored .pdx-spb-st{font-size:0.78rem;margin-top:0.2rem;color:#c9d8f2;}' +
      '#pdx-sponsored .pdx-spb-st[data-group="failed"]{color:#fca5a5;}' +
      '#pdx-sponsored .pdx-spb-st[data-group="enacted"]{color:#86efac;}' +
      // The issue tags: the sitting capsule's shape, in a quieter ink.
      '#pdx-sponsored .pdx-spb-iss{display:flex;flex-wrap:wrap;gap:0.25rem 0.3rem;margin-top:0.3rem;}' +
      '#pdx-sponsored .pdx-spb-iss a[data-ic="on"]{background:var(--pdx-ic-wash);border-color:color-mix(in srgb,var(--pdx-ic) 52%,transparent);color:var(--pdx-ic-ink);}' +
      '#pdx-sponsored .pdx-spb-iss a{display:inline-flex;align-items:center;font-size:0.68rem;font-weight:600;line-height:1.2;color:#c9d8f2;border:1px solid rgba(159,180,212,0.22);border-radius:999px;padding:0.1rem 0.5rem;background:rgba(96,165,250,0.06);}' +
      // The letterhead jump: the money chip's metrics (size, case, padding,
      // radius) so it sits at the same weight in the row, in the neutral ink.
      '.pdx-spj{display:inline-flex;align-items:center;gap:0.3rem;max-width:100%;font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:0.6rem;letter-spacing:0.08em;text-transform:uppercase;border-radius:999px;padding:0.16rem 0.55rem;background:rgba(96,165,250,0.08);border:1px solid rgba(159,180,212,0.28);color:#c9d8f2;line-height:1.15;white-space:normal;flex-wrap:wrap;text-align:left;cursor:pointer;}' +
      '.pdx-spj:hover{background:rgba(96,165,250,0.16);border-color:rgba(159,180,212,0.45);}' +
      '.pdx-spj:focus-visible{outline:2px solid rgba(96,165,250,0.8);outline-offset:2px;}' +
      '.pdx-spj[disabled]{cursor:default;color:#8aa0c4;background:transparent;}' +
      '.pdx-spj-none{opacity:0.8;}' +
      '.pdx-spj-n{font-weight:600;opacity:0.9;white-space:nowrap;}' +
      '.pdx-spj-ico{flex:none;width:0.7rem;height:0.7rem;color:currentColor;}' +
      '#pdx-sponsored .pdx-spb-tally{font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:0.78rem;letter-spacing:0.06em;text-transform:uppercase;color:#9fb4d4;margin:0 0 0.6rem;}' +
      '@media (hover: none), (pointer: coarse){.pdx-spj{min-height:1.9rem;padding:0.22rem 0.6rem;}}';
    (document.head || document.documentElement).appendChild(st);
  }

  // ── the letterhead jump ────────────────────────────────────────────────────
  // state: "wait" (the table has not answered), "on" (bills on file — enabled),
  // "none" (the table answered and lists none — disabled, says so).
  var TARGET = 'pdx-sponsored';
  // A quill, stroked in currentColor at the money chip's glyph size.
  var QUILL = '<svg class="pdx-spj-ico" data-pdx-spj-quill viewBox="0 0 16 16" width="11" height="11" aria-hidden="true" focusable="false">' +
    '<path d="M14.5 1.5C9 2 4.6 5.8 3.2 11.4L2 14.5l3-1.4C10.4 11.6 14 7.2 14.5 1.5z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>' +
    '<path d="M2.6 13.4 9.5 6.5" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>';
  // THE TALLY ON THE CHIP. Counted off the same rows the section lists, by the
  // role each row carries: a sponsor or a floor sponsor counts as sponsored, a
  // co-sponsor as co-sponsored. "12 sponsored + 13 co-sponsored". A count of the
  // list, never a score; it is printed only once the table has answered.
  var LABEL = 'Bills Sponsored & Co-Sponsored';
  function roleCounts(rows) {
    var n = { sponsored: 0, cosponsored: 0 };
    for (var i = 0; rows && i < rows.length; i++) {
      if (rows[i].r === 'c') n.cosponsored++;
      else if (rows[i].r !== 'm') n.sponsored++; // "moved to pass" is neither
    }
    return n;
  }
  function tallyText(t) {
    if (!t) return '';
    return t.sponsored + ' sponsored + ' + t.cosponsored + ' co-sponsored';
  }
  function jumpHtml(pid, state, tally) {
    var tl = state === 'on' ? tallyText(tally) : '';
    return '<button type="button" class="pdx-spj" data-pdx-sponsored-jump="' + esc(TARGET) + '"' +
      ' data-pdx-sponsored-jump-pid="' + esc(pid) + '" data-state="' + state + '"' +
      (tl ? ' data-pdx-spj-sponsored="' + tally.sponsored + '" data-pdx-spj-cosponsored="' + tally.cosponsored + '"' : '') +
      (state === 'on' ? '' : ' disabled aria-disabled="true"') +
      ' aria-label="' + (state === 'none' ? LABEL + ': no sponsored bills on file'
        : LABEL + ': ' + (tl ? tl + ' — ' : '') + 'jump to the bills this person sponsored or co-sponsored') + '">' +
      QUILL + LABEL +
      (tl ? ' <span class="pdx-spj-n" data-pdx-spj-tally>· ' + esc(tl) + '</span>' : '') +
      (state === 'none' ? ' <span class="pdx-spj-none">· none on file</span>' : '') +
      '</button>';
  }
  function jumpState(pid) {
    if (!_settled || _settled.pid !== pid) return 'wait';
    return _settled.n ? 'on' : 'none';
  }
  function settle(pid, rows) {
    _settled = { pid: pid, n: rows.length, t: roleCounts(rows) };
  }
  var _settled = null;
  function placeJump(pid) {
    var body = document.getElementById('modal-body') || document;
    var meta = body.querySelector('.profile-meta');
    if (!meta) return;
    var state = jumpState(pid);
    if (state === 'wait') {
      load().then(function (data) {
        if (!data || String(window._pdxCurrentProfileId || '') !== pid) return;
        settle(pid, rowsFor(data, pid));
        placeJump(pid);
      });
    }
    var cur = meta.querySelector('[data-pdx-sponsored-jump]');
    if (cur && cur.getAttribute('data-pdx-sponsored-jump-pid') === pid && cur.getAttribute('data-state') === state) return;
    style();
    var wrap = document.createElement('span');
    wrap.innerHTML = jumpHtml(pid, state, (_settled && _settled.pid === pid) ? _settled.t : null);
    var btn = wrap.firstChild;
    if (cur) { cur.parentNode.replaceChild(btn, cur); return; }
    var party = meta.querySelector('.profile-party');
    if (party && party.parentNode === meta) meta.insertBefore(btn, party);
    else meta.appendChild(btn);
  }
  function jump() {
    if (typeof window._pdxNavJump === 'function') window._pdxNavJump(TARGET);
    var el = document.getElementById(TARGET);
    if (!el) return;
    stickTop(el);
    if (typeof window._pdxNavJump !== 'function' && el.scrollIntoView) {
      try { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { el.scrollIntoView(); }
    }
    try { el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true }); } catch (e) {}
  }
  if (typeof document.addEventListener === 'function') document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-pdx-sponsored-jump]') : null;
    if (!b || b.disabled) return;
    e.preventDefault();
    e.stopPropagation();
    jump();
  });

  function fill(host) {
    var pid = host.getAttribute('data-pdx-sponsored-pid') || '';
    if (!pid || host.getAttribute('data-pdx-sponsored-for') === pid) return;
    host.setAttribute('data-pdx-sponsored-for', pid);
    load().then(function (data) {
      // The file may have moved on to another person while this loaded.
      if (host.getAttribute('data-pdx-sponsored-pid') !== pid) return;
      var rows = rowsFor(data, pid);
      // A table that did not load says nothing about the person: the jump waits.
      if (data) { settle(pid, rows); placeJump(pid); }
      if (!rows.length) { host.hidden = true; host.innerHTML = ''; return; }
      style();
      host.innerHTML = html(rows);
      host.hidden = false;
      stickTop(host);
    });
  }

  // The sticky header sits just under the profile's own sticky nav: its offset is
  // the nav's height, read when the list is painted and again on a jump.
  function stickTop(host) {
    try {
      var nav = document.getElementById('pdx-profile-nav');
      var h = (typeof window._pdxNavStickyH === 'function') ? window._pdxNavStickyH(nav)
        : (nav && nav.offsetHeight ? nav.offsetHeight : 0);
      if (host && host.style && host.style.setProperty) host.style.setProperty('--pdx-spb-top', h + 'px');
    } catch (e) {}
  }

  // The stages after `record` in the spine (receipts now sits ABOVE record).
  var LATER = ['money', 'tension', 'behind', 'signature', 'you', 'drawers'];
  // The 🕳 gaps section's own child of the record stage, or null.
  function gapsBlock(stage) {
    var g = stage.querySelector ? stage.querySelector('#pdxsec-gaps') : null;
    while (g && g.parentNode && g.parentNode !== stage) g = g.parentNode;
    return (g && g.parentNode === stage) ? g : null;
  }
  function mount(pid) {
    var body = document.getElementById('modal-body') || document;
    var host = body.querySelector('#pdx-sponsored');
    if (host && host.getAttribute('data-pdx-sponsored-pid') === pid && host.isConnected) return host;
    if (host) host.parentNode.removeChild(host);
    host = document.createElement('div');
    host.className = 'modal-section';
    host.id = 'pdx-sponsored';
    host.hidden = true;
    host.setAttribute('data-pdx-sponsored-pid', pid);
    // Executive Branch files (Dec 26 2026): their Evidence and formal-action
    // blocks run long, which pushed Bills far below where it sits on Senator and
    // House files. Put Bills straight after Word vs Action on those files. An
    // executive with no sponsored bills on file keeps the host hidden, so no
    // empty Bills block appears.
    var isExec = false;
    try {
      var rw = typeof window.PDXRecordWording === 'function' ? window.PDXRecordWording(pid) : '';
      var prof = (window.PROFILES && window.PROFILES[pid]) || (window.CMP_DATA && window.CMP_DATA[pid]) || {};
      var off = String(prof.office || '');
      var execOffice = /president|secretary|administrator|director|attorney general|ambassador|envoy|counsel/i.test(off) && !/state senate|state house|school|board/i.test(off) && !/^secretary of state$/i.test(off.trim()) && !/^attorney general$/i.test(off.trim());
      isExec = rw === 'exec' || rw === 'both' || execOffice;
    } catch (e) { isExec = false; }
    var verdictStage = isExec ? body.querySelector('.pdxsp-stage-verdict') : null;
    if (verdictStage && verdictStage.parentNode) {
      verdictStage.parentNode.insertBefore(host, verdictStage.nextSibling);
      return host;
    }
    var stage = body.querySelector('.pdxsp-stage-record');
    if (stage) {
      // Directly under the voting highlights: the bills come before the gaps
      // list, which rides at the foot of the same stage. Everything placed after
      // this section (recorded votes, attendance, co-sponsorships) follows it.
      var gaps = gapsBlock(stage);
      if (gaps) stage.insertBefore(host, gaps); else stage.appendChild(host);
      return host;
    }
    for (var i = 0; i < LATER.length; i++) {
      var next = body.querySelector('.pdxsp-stage-' + LATER[i]);
      if (next && next.parentNode) { next.parentNode.insertBefore(host, next); return host; }
    }
    return null;
  }

  function scan() {
    var pid = String(window._pdxCurrentProfileId || '');
    if (!/^[a-z0-9_]{1,80}$/.test(pid)) return;
    var host = mount(pid);
    if (host) fill(host);
    placeJump(pid);
  }

  window.PDXPersonBills = { more: more, filter: filter, tabCounts: tabCounts, SHOW_FIRST: SHOW_FIRST, scan: scan, rowsFor: rowsFor, html: html, load: load, jumpHtml: jumpHtml, roleCounts: roleCounts, LABEL: LABEL, jump: jump, mergeKeys: mergeKeys, issueTags: issueTags };

  // ── companion: directional-key bill matches and scorer reads (v554) ────────
  // person-directional-keys.js mounts its own #pdx-dirkeys section (see that
  // file). It is loaded from here, once, so the person shell and its precache
  // list stay as they are; it is fetched at runtime like its data table.
  function loadScript(src, flag, present) {
    try {
      if (present || !document.createElement || !document.head) return;
      if (document.querySelector && document.querySelector('script[' + flag + ']')) return;
      var sc = document.createElement('script');
      sc.src = src;
      sc.defer = true;
      sc.setAttribute(flag, '');
      document.head.appendChild(sc);
    } catch (e) { /* the bills list does not depend on it */ }
  }
  function loadCompanion() {
    loadScript('/person-directional-keys.js', 'data-pdx-dirkeys-loader', !!window.PDXPersonDirectionalKeys);
    // The raw "Recorded votes" section, which places itself after this one.
    loadScript('/person-recorded-votes.js', 'data-pdx-recorded-votes-loader', !!window.PDXRecordedVotes);
    // Attendance, committees, bills co-sponsored and committee money (FEC):
    // their own sections (person-coverage.js). Nothing in this list reads them.
    loadScript('/person-coverage.js', 'data-pdx-coverage-loader', !!window.PDXPersonCoverage);
  }

  function boot() {
    loadCompanion();
    scan();
    if (typeof MutationObserver === 'function' && document.body) {
      var queued = false;
      new MutationObserver(function () {
        if (queued) return;
        queued = true;
        (window.requestAnimationFrame || setTimeout)(function () { queued = false; scan(); });
      }).observe(document.body, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
