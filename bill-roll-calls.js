/* ═══════════════════════════════════════════════════════════════════════════
   bill-roll-calls.js — "Roll calls on the record" on a /b/ bill page
   ────────────────────────────────────────────────────────────────────────────
   For a bill page at /b/<congress>/<number>, the roll calls the vote-actions job
   recorded on that bill, each with how every member with a PolitiDex file voted.

   ONLY WHERE A PUBLISHED ROLL CALL EXISTS. The rows come from
   GET /api/vote-actions/bill?key=<bill key>, which sends only roll calls that
   pass the automatic publish gate (netlify/lib/vote-actions-publish.ts, judged
   per roll call — a held roll call is left out and the bill's other roll calls
   still come). No published roll call → no section, and the page is exactly as
   it was. Nothing the edge wrote into the page is read, moved or changed: the
   section is added after it, as its own <section>.

   THE RAW RECORD. The question put, the result the record states, the totals
   and each listed member's vote, with a link to the official record and to the
   roll call's own page (/vote/<congress>/<chamber>/<session>/<roll>). No verdict
   and no comparison with any stated position. Totals count every recorded vote;
   a member with no PolitiDex file (a delegate, a member the roster does not
   carry) is counted there and not named, and the section says how many.

   IN THE HISTORY, NOT BESIDE IT. When the page has its history (the compact
   timeline the edge writes), each roll call is placed INSIDE it, on the day it
   happened, styled as the same roll-call rows this section prints (question,
   result, tally, "How members voted"), and this separate section is not drawn.
   mergeHistory() below is the whole rule, and it is pure (no DOM), so a test can
   run it:
     · a roll call the history's own row names ("record vote 267", "Roll no. 12")
       sits right under that row;
     · a passage or final vote (or an amendment agreed to) is a MILESTONE: if the
       history already has a "Passed the Senate" / "Failed on the House floor" row
       that day it sits under that row, otherwise it is a milestone of its own;
       it can be one of the three the compact default shows;
     · every other roll call (cloture, motions to proceed, procedural votes) folds
       under the milestone before it, with the in-between actions.
   No row is dropped, re-worded or re-ordered and no roll call's data is changed.
   A page with no history keeps the section below, as before.

   THE BILL KEY. Congress + the citation's letters + its number, the shared key
   the job stores ("us-119-hr-5000"), read the same way as the drawer's
   _xlBillKey in consistency.js. A state sitting (2025GS) has no such key.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXBillRollCalls) return;

  var SRC = '/api/vote-actions/bill?key=';
  var ID = 'pdx-bill-rolls';
  var CODES = { hr: 1, s: 1, hres: 1, sres: 1, hjres: 1, sjres: 1, hconres: 1, sconres: 1, hamdt: 1, samdt: 1, suamdt: 1 };
  var GROUPS = [
    { v: 'yes', t: 'Yea' }, { v: 'no', t: 'Nay' }, { v: 'present', t: 'Present' }, { v: 'not_voting', t: 'Not voting' }
  ];
  var PATH = /^\/b\/([A-Za-z0-9]{1,12})\/(.+?)\/?$/;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function httpUrl(u) { return /^https?:\/\//.test(String(u || '')) ? String(u) : ''; }
  // The roll call's own page, /vote/<congress>/<chamber>/<session>/<roll> — the
  // same address rollPagePath (netlify/lib/vote-actions-publish.ts) gives it and
  // netlify/functions/vote-page.mts serves. Every roll call in this list has
  // passed the publish gate, so every one has a page. '' for a row that does not
  // carry the four parts.
  function rollPage(r) {
    if (!r || !/^(house|senate)$/.test(String(r.chamber)) || !/^\d+$/.test(String(r.congress)) ||
      !/^\d+$/.test(String(r.session)) || !/^\d+$/.test(String(r.roll))) return '';
    return '/vote/' + encodeURIComponent(String(r.congress)) + '/' + encodeURIComponent(String(r.chamber)) + '/' +
      encodeURIComponent(String(r.session)) + '/' + encodeURIComponent(String(r.roll));
  }

  function billKey(sitting, number) {
    var c = parseInt(String(sitting || ''), 10);
    if (!(c >= 1) || !/^\d+$/.test(String(sitting))) return null;
    var m = /^([A-Za-z.\s]+?)\s*([0-9]+)$/.exec(String(number || '').trim());
    if (!m) return null;
    var code = m[1].toLowerCase().replace(/[^a-z]/g, '');
    if (!CODES[code]) return null;
    return 'us-' + c + '-' + code + '-' + m[2].replace(/^0+(?=\d)/, '');
  }
  function keyFromPath(pathname) {
    var m = PATH.exec(pathname || '');
    if (!m) return null;
    try { return billKey(decodeURIComponent(m[1]), decodeURIComponent(m[2])); } catch (e) { return null; }
  }

  function memberHtml(x) {
    var bits = [x.party, x.state].filter(Boolean).join('-');
    var name = esc(x.name || x.pid);
    return '<li><a href="/p/' + encodeURIComponent(x.pid) + '" data-pdx-bill-roll-member="' + esc(x.pid) + '">' + name + '</a>' +
      (bits ? ' <span class="pdx-bill-rolls-pm">' + esc(bits) + '</span>' : '') + '</li>';
  }

  function rollHtml(r) {
    var ch = r.chamber === 'senate' ? 'Senate' : 'House';
    var t = r.totals || {};
    var tally = GROUPS.filter(function (g) { return (t[g.v] || 0) > 0 || g.v === 'yes' || g.v === 'no'; })
      .map(function (g) { return g.t + ' ' + (t[g.v] || 0); }).join(' · ');
    var src = httpUrl(r.sourceUrl);
    var page = rollPage(r);
    var members = r.members || [];
    var groups = GROUPS.map(function (g) {
      var list = members.filter(function (x) { return x.vote === g.v; });
      if (!list.length) return '';
      return '<div class="pdx-bill-rolls-g" data-pdx-bill-roll-group="' + g.v + '"><h3>' + esc(g.t) + ' <span>' + list.length + '</span></h3>' +
        '<ul>' + list.map(memberHtml).join('') + '</ul></div>';
    }).join('');
    return '<li class="pdx-bill-rolls-r" data-pdx-bill-roll="' + esc(r.chamber + '|' + r.congress + '|' + r.session + '|' + r.roll) + '">' +
      '<time>' + esc(String(r.date || '').slice(0, 10)) + ' · ' +
        (page ? '<a href="' + esc(page) + '" data-pdx-bill-roll-page>' + esc(ch) + ' roll ' + esc(r.roll) + '</a>' : esc(ch) + ' roll ' + esc(r.roll)) +
        (r.procedural ? ' · procedural' : '') + '</time>' +
      (r.question ? '<span class="pdx-bill-rolls-q">' + esc(r.question) + '</span>' : '') +
      '<span class="pdx-bill-rolls-t">' + (r.result ? esc(r.result) + ' · ' : '') + esc(tally) + '</span>' +
      (members.length ? '<details><summary>How members voted</summary>' + groups +
        (r.unlisted ? '<p class="pdx-bill-rolls-u">' + esc(r.unlisted) + ' recorded vote' + (r.unlisted === 1 ? '' : 's') +
          ' from members with no PolitiDex file ' + (r.unlisted === 1 ? 'is' : 'are') + ' counted above and not listed.</p>' : '') +
        '</details>' : '') +
      (page || src ? '<span class="pdx-bill-rolls-src">' +
        (page ? '<a href="' + esc(page) + '">Roll-call page</a>' : '') + (page && src ? ' · ' : '') +
        (src ? '<a href="' + esc(src) + '" target="_blank" rel="noopener">Official record</a>' : '') + '</span>' : '') +
      '</li>';
  }

  function html(data) {
    var rolls = (data && data.rolls) || [];
    return '<h2>Roll calls on the record</h2>' +
      '<p class="pdx-bill-rolls-lab" data-pdx-bill-rolls-label>The raw record of each recorded vote on this measure, as the official House or Senate record lists it. ' +
      'No verdict and no comparison with anything a member has said. A roll call appears here only after it passes PolitiDex’s automatic publish checks.</p>' +
      '<ol>' + rolls.map(rollHtml).join('') + '</ol>';
  }

  // <merge-history> — this block is copied byte for byte into bill-detail.js (the panel's
  // timeline runs the same rule); scripts/test-bill-history-rolls.mjs fails on any drift.
  // ── THE TIMELINE MERGE (pure) ───────────────────────────────────────────────
  // A group is a milestone row (head) plus the in-between rows folded under it.
  // Items are { date: 'YYYY-MM-DD', stage, text, ref } for the record's own rows and
  // { isRoll: true, date, roll } for a roll call that is a row of its own. A record
  // row that names a roll call carries it in .votes. `ref` is whatever the caller
  // needs to find the row again (the DOM node); this function never reads it.
  var COMPACT_MILESTONES = 3;
  var NOT_A_PASSAGE = /\bcloture\b|\bmotions? (?:to|for) (?:proceed|waive|table|recommit|reconsider|commit|adjourn|instruct|discharge)\b|\bon the motion\b|\bon (?:ordering )?the previous question\b|\bquorum\b/i;
  var PASSAGE = /\bon passage\b|\bfinal passage\b|\band pass\b|\bpass the (?:bill|measure|resolution)\b|\bon the (?:bill|joint resolution|concurrent resolution|resolution)\b|\bon agreeing to the (?:conference report|resolution|joint resolution|concurrent resolution)\b|\bconference report\b|\bveto\b|\bon the nomination\b|\bconcur\b/i;
  // A passage or final vote, or an amendment adopted, is a milestone. A cloture
  // vote, a motion to proceed or any procedural vote is not.
  function isMilestoneRoll(r) {
    if (!r || r.procedural === true) return false;
    var q = String(r.question || ''), res = String(r.result || '');
    if (/\band pass\b/i.test(q)) return true;                       // "motion to suspend the rules and pass"
    if (NOT_A_PASSAGE.test(q)) return false;
    if (/\bamendment\b/i.test(q) && /\b(?:agreed to|adopted)\b/i.test(res)) return true;
    return PASSAGE.test(q);
  }
  var NAMES_ROLL = /\b(?:record vote|roll(?:\s*call)?(?:\s*(?:no|number|#)\.?)?)\s*(\d+)/gi;
  function rollNumbersIn(text) {
    var out = [], m;
    NAMES_ROLL.lastIndex = 0;
    while ((m = NAMES_ROLL.exec(String(text || '')))) out.push(String(parseInt(m[1], 10)));
    return out;
  }
  var PASS_STAGE = /\b(?:passed|failed)\b/i;
  function chamberOfStage(stage) {
    var m = /\b(house|senate)\b/i.exec(String(stage || ''));
    return m ? m[1].toLowerCase() : '';
  }
  function dayOf(d) { return String(d || '').slice(0, 10); }
  // Whole days between two YYYY-MM-DD dates (0 when either is missing, so a row
  // with no date is never ruled out by distance alone).
  function daysApart(a, b) {
    var x = Date.parse(dayOf(a) + 'T00:00:00Z'), y = Date.parse(dayOf(b) + 'T00:00:00Z');
    return (x === x && y === y) ? Math.abs(x - y) / 86400000 : 0;
  }
  // Insert `item` into list `rest` by date, after every row of the same or an
  // earlier day (a stable position: record order is kept, a roll call follows the
  // rows of its own day).
  function insertByDate(rest, item) {
    var i = rest.length;
    while (i > 0 && dayOf(rest[i - 1].date) > dayOf(item.date)) i--;
    rest.splice(i, 0, item);
  }
  // groups: [{ head, rest }] in record order. rolls: [{date, chamber, roll, …}].
  // Returns a NEW array of groups; the input rows are the same objects (a row that
  // gains a roll call gets .votes).
  function mergeHistory(groups, rolls) {
    var out = groups.map(function (g) { return { head: g.head, rest: g.rest.slice() }; });
    var sorted = (rolls || []).slice().sort(function (a, b) {
      return dayOf(a.date) < dayOf(b.date) ? -1 : dayOf(a.date) > dayOf(b.date) ? 1 : (parseInt(a.roll, 10) || 0) - (parseInt(b.roll, 10) || 0);
    });
    function allRows() {
      var rows = [];
      out.forEach(function (g) { rows.push(g.head); g.rest.forEach(function (r) { rows.push(r); }); });
      return rows;
    }
    function attach(row, r) { (row.votes = row.votes || []).push(r); }
    sorted.forEach(function (r) {
      var day = dayOf(r.date), num = String(parseInt(r.roll, 10));
      // 1 · the history's own row names this roll call.
      var named = allRows().filter(function (row) {
        if (row.isRoll) return false;
        var ch = chamberOfStage(row.stage);
        if (ch && r.chamber && ch !== r.chamber) return false;
        if (daysApart(row.date, day) > 3) return false;
        return rollNumbersIn(row.text).indexOf(num) !== -1 || rollNumbersIn(row.stage).indexOf(num) !== -1;
      })[0];
      if (named) { attach(named, r); return; }
      var milestone = isMilestoneRoll(r);
      // 2 · a passage vote on the day of a "Passed …" / "Failed …" row IS that row.
      if (milestone) {
        var same = out.map(function (g) { return g.head; }).filter(function (h) {
          var ch = chamberOfStage(h.stage);
          return !h.isRoll && dayOf(h.date) === day && PASS_STAGE.test(String(h.stage || '')) && (!ch || !r.chamber || ch === r.chamber);
        })[0];
        if (same) { attach(same, r); return; }
      }
      // 3 · the group this day belongs to: the last milestone on or before it.
      var gi = -1;
      out.forEach(function (g, i) { if (dayOf(g.head.date) <= day) gi = i; });
      var item = { isRoll: true, date: day, roll: r };
      if (milestone) {
        var at = gi + 1, ng = { head: item, rest: [] };
        if (gi >= 0) {
          var keep = [], move = [];
          out[gi].rest.forEach(function (x) { (dayOf(x.date) > day ? move : keep).push(x); });
          out[gi].rest = keep; ng.rest = move;
        }
        out.splice(at, 0, ng);
      } else if (gi >= 0) {
        insertByDate(out[gi].rest, item);
      } else if (out.length) {
        insertByDate(out[0].rest, item);
      } else {
        out.push({ head: item, rest: [] });
      }
    });
    return out;
  }
  function compactFrom(n) { return n > COMPACT_MILESTONES ? n - COMPACT_MILESTONES : 0; }
  // </merge-history>

  // ── THE TIMELINE MERGE (DOM) ────────────────────────────────────────────────
  // Reads the history the edge wrote (an early list, a main list, per-milestone
  // folds), runs mergeHistory over it and writes the same shapes back: the last
  // three milestones in the main list, earlier ones in the early list, in-between
  // rows in their folds, and the "Show full timeline" <details> when anything is
  // off the compact default. Every <li data-pdx-bill-step> is MOVED, never copied.
  function stepItem(li) {
    var t = li.querySelector('time');
    var b = li.querySelector('b');
    var x = li.querySelector('.pdx-bill-step-x');
    return { date: dayOf(t && t.getAttribute('datetime')), stage: b ? b.textContent : '', text: x ? x.textContent : '', ref: li };
  }
  function readGroups(sec) {
    var groups = [];
    var lists = sec.querySelectorAll('ol.pdx-bill-hx-main');
    for (var i = 0; i < lists.length; i++) {
      var kids = lists[i].children;
      for (var j = 0; j < kids.length; j++) {
        var li = kids[j];
        if (li.hasAttribute('data-pdx-bill-step')) groups.push({ head: stepItem(li), rest: [] });
        else if (groups.length) {
          var rows = li.querySelectorAll('ol.pdx-bill-hx-list > li');
          for (var k = 0; k < rows.length; k++) groups[groups.length - 1].rest.push(stepItem(rows[k]));
        }
      }
    }
    return groups;
  }
  function rollLi(r, nested) {
    var tmp = document.createElement('ul');
    tmp.innerHTML = rollHtml(r);
    return tmp.firstChild;
  }
  // Stance-direction colours on roll-call rows (same rule as
  // netlify/lib/bill-timeline-stance.mjs rollMotion): a passage, override or
  // amendment-free final vote that passed moved the measure forward, one that
  // failed blocked it; a motion to recommit, table or postpone flips that;
  // procedural votes are neither. The direction is the history section's own
  // reading (data-pdx-stance-dirs), recoloured for a #pdx-topic-<key> by
  // bill.html's topic script.
  function rollMotion(r) {
    if (!r || r.procedural === true) return 0;
    var q = String(r.question || ''), res = String(r.result || '');
    var passed = /\b(?:agreed to|passed|adopted|confirmed|overrid\w*|sustained)\b/i.test(res) && !/\bnot\b/i.test(res);
    var failed = /\b(?:failed|rejected|not agreed to|not passed)\b/i.test(res);
    if (!passed && !failed) return 0;
    var overriding = /\bveto\b/i.test(q) || /\boverrid/i.test(q);
    var passage = /\b(?:on passage|pass(?:age)?\b|suspend the rules and pass|agreeing to the (?:resolution|conference report)|concurr?\w* in the (?:senate|house) amendment)\b/i.test(q);
    var blocks = /\b(?:recommit|table|postpone indefinitely)\b/i.test(q);
    if (blocks) return passed ? -1 : 1;
    if (!(overriding || passage)) return 0;
    return passed ? 1 : -1;
  }
  function sectionDir(sec) {
    var dirs = sec && sec.getAttribute('data-pdx-stance-dirs');
    if (!dirs) return '';
    var s = false, o = false;
    String(dirs).split(/\s+/).forEach(function (p) {
      var d = p.slice(p.lastIndexOf(':') + 1);
      if (d === 'b') { s = true; o = true; }
      else if (d === 's') s = true; else if (d === 'o') o = true;
    });
    return s && !o ? 's' : o && !s ? 'o' : '';
  }
  function paintRoll(li, motion, dir) {
    if (!li || !li.setAttribute) return;
    li.setAttribute('data-pdx-motion', String(motion));
    var st = !motion ? 'neutral'
      : (dir === 's' || dir === 'o') ? ((dir === 's' ? motion > 0 : motion < 0) ? 'support' : 'oppose')
      : (motion > 0 ? 'support' : 'oppose');
    li.setAttribute('data-pdx-stance', st);
  }
  var rollDir = '';
  function itemNode(it) {
    var li;
    if (it.isRoll) {
      li = rollLi(it.roll);
      li.classList.add('pdx-bill-hx-roll');
      paintRoll(li, rollMotion(it.roll), rollDir);
      return li;
    }
    li = it.ref;
    if (it.votes && it.votes.length && !li.querySelector('.pdx-bill-rolls-in')) {
      var ul = document.createElement('ul');
      ul.className = 'pdx-bill-rolls-in';
      it.votes.forEach(function (r) { var rl = rollLi(r); paintRoll(rl, rollMotion(r), rollDir); ul.appendChild(rl); });
      li.appendChild(ul);
    }
    return li;
  }
  function plural(n, one, many) { return n === 1 ? '1 ' + one : n + ' ' + many; }
  function fullLabel(sec) {
    var steps = sec.querySelectorAll('[data-pdx-bill-step]').length;
    var votes = sec.querySelectorAll('[data-pdx-bill-roll]').length;
    return 'Show full timeline (' + steps + ' actions' + (votes ? ' · ' + plural(votes, 'roll call', 'roll calls') : '') + ')';
  }
  function mergeInto(sec, rolls) {
    if (!sec || sec.hasAttribute('data-pdx-bill-rolls-in')) return !!sec;
    var base = readGroups(sec);
    if (!base.length) return false;
    var groups = mergeHistory(base, rolls);
    rollDir = sectionDir(sec);
    var from = compactFrom(groups.length);
    var olds = sec.querySelectorAll('ol.pdx-bill-hx-main');
    var h2 = sec.querySelector('h2');
    var full = sec.querySelector('[data-pdx-bill-hx-full]');
    var wasOpen = !!(full && full.open);
    function groupNodes(g) {
      var nodes = [itemNode(g.head)];
      if (g.rest.length) {
        var li = document.createElement('li');
        li.className = 'pdx-bill-hx-li';
        var d = document.createElement('details');
        d.className = 'pdx-bill-hx';
        d.setAttribute('data-pdx-bill-hx', '');
        if (wasOpen) d.setAttribute('open', '');
        var sm = document.createElement('summary');
        sm.textContent = plural(g.rest.length, 'more action', 'more actions');
        var ol = document.createElement('ol');
        ol.className = 'pdx-bill-hx-list';
        g.rest.forEach(function (it) { ol.appendChild(itemNode(it)); });
        d.appendChild(sm); d.appendChild(ol); li.appendChild(d);
        nodes.push(li);
      }
      return nodes;
    }
    var early = null, main = document.createElement('ol');
    main.className = 'pdx-bill-hx-main';
    if (from > 0) {
      early = document.createElement('ol');
      early.className = 'pdx-bill-hx-main';
      early.setAttribute('data-pdx-bill-hx-early', '');
    }
    groups.forEach(function (g, i) {
      groupNodes(g).forEach(function (n) { (i < from ? early : main).appendChild(n); });
    });
    for (var i = 0; i < olds.length; i++) if (olds[i].parentNode) olds[i].parentNode.removeChild(olds[i]);
    var afterTop = sec.querySelector('.pdx-bill-norec') || sec.querySelector('[data-pdx-bill-stance-legend]') || h2;
    var ref = afterTop ? afterTop.nextSibling : sec.firstChild;
    if (early) sec.insertBefore(early, ref || null);
    sec.insertBefore(main, ref || null);
    var more = from > 0 || groups.some(function (g) { return g.rest.length > 0; });
    if (!more && full && full.parentNode) { full.parentNode.removeChild(full); full = null; }
    if (more && !full) {
      full = document.createElement('details');
      full.className = 'pdx-bill-hx-all';
      full.setAttribute('data-pdx-bill-hx-full', '');
      full.setAttribute('data-pdx-bill-hx-all', '');
      full.appendChild(document.createElement('summary'));
      sec.insertBefore(full, main.nextSibling);
    }
    if (full) {
      sec.setAttribute('data-pdx-bill-hx-open', wasOpen ? '1' : '0');
      var sum = full.querySelector('summary');
      if (sum) sum.textContent = wasOpen ? 'Show milestones only' : fullLabel(sec);
    } else {
      sec.removeAttribute('data-pdx-bill-hx-open');
    }
    sec.setAttribute('data-pdx-bill-rolls-in', String((rolls || []).length));
    if (typeof window.PDXBillStanceRecolor === 'function') { try { window.PDXBillStanceRecolor(); } catch (e) {} }
    return true;
  }

  var STYLE_ID = 'pdx-bill-rolls-style';
  function style() {
    if (document.getElementById(STYLE_ID)) return;
    var st = document.createElement('style');
    st.id = STYLE_ID;
    st.textContent =
      '.pdx-bill-rolls{max-width:44rem;margin:-1.5rem auto 3rem;padding:0 1.1rem;}' +
      '.pdx-bill-rolls h2{margin:1.4rem 0 0.5rem;font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:0.72rem;letter-spacing:0.12em;text-transform:uppercase;color:#7596c0;}' +
      '.pdx-bill-rolls p{color:#9fb4d4;line-height:1.6;}' +
      '.pdx-bill-rolls ol{margin:0;padding:0;list-style:none;}' +
      '.pdx-bill-rolls-r{margin:0 0 0.6rem;padding:0.6rem 0.75rem;border:1px solid rgba(159,180,212,0.16);border-radius:10px;background:rgba(127,180,255,0.04);color:#dbe6f7;line-height:1.5;}' +
      '.pdx-bill-rolls-r time a{color:inherit;text-decoration:underline;text-decoration-color:rgba(159,219,255,0.5);}' +
      '.pdx-bill-rolls-r time{display:block;font-family:"Barlow Condensed",sans-serif;font-size:0.75rem;letter-spacing:0.06em;text-transform:uppercase;color:#9fb4d4;}' +
      '.pdx-bill-rolls-q{display:block;}' +
      '.pdx-bill-rolls-t{display:block;color:#c9d8f2;font-size:0.88rem;}' +
      '.pdx-bill-rolls-r details summary{cursor:pointer;color:#c9d8f2;margin-top:0.35rem;}' +
      '.pdx-bill-rolls-g h3{margin:0.6rem 0 0.25rem;font-family:"Barlow Condensed",sans-serif;font-weight:700;font-size:0.72rem;letter-spacing:0.08em;text-transform:uppercase;color:#7596c0;}' +
      '.pdx-bill-rolls-g h3 span{color:#9fb4d4;margin-left:0.25rem;}' +
      '.pdx-bill-rolls-g ul{margin:0;padding:0;list-style:none;columns:2 12rem;column-gap:1rem;}' +
      '.pdx-bill-rolls-g li{font-size:0.86rem;break-inside:avoid;}' +
      '.pdx-bill-rolls a,.pdx-bill-history .pdx-bill-rolls-r a{color:#9fdbff;}' +
      // The same rows inside the history timeline: a card under (or in place of) the
      // record's row, with the member lists reset (the history's own <li> rules would
      // otherwise indent them).
      '.pdx-bill-history ul.pdx-bill-rolls-in{margin:0.45rem 0 0.2rem;padding:0;list-style:none;border:0;}' +
      '.pdx-bill-history li.pdx-bill-rolls-r{margin:0.4rem 0 0.6rem;padding:0.55rem 0.75rem;border:1px solid rgba(159,180,212,0.16);border-left:1px solid rgba(159,180,212,0.16);border-radius:10px;font-size:0.95rem;color:#dbe6f7;}' +
      '.pdx-bill-history li.pdx-bill-hx-roll{margin:0 0 0.6rem;}' +
      '.pdx-bill-history .pdx-bill-rolls-g ul{margin:0;padding:0;list-style:none;border:0;}' +
      '.pdx-bill-history .pdx-bill-rolls-g li{margin:0;padding:0;border:0;font-size:0.86rem;color:#dbe6f7;}' +
      '.pdx-bill-rolls-pm{color:#7596c0;font-size:0.78rem;}' +
      '.pdx-bill-rolls-u{font-size:0.84rem;margin:0.4rem 0 0;}' +
      '.pdx-bill-rolls-src{display:block;font-size:0.84rem;margin-top:0.3rem;}';
    (document.head || document.documentElement).appendChild(st);
  }

  function place(data) {
    var doc = document.getElementById('pdx-bill-doc');
    if (!doc || !doc.parentNode) return;
    var cur = document.getElementById(ID);
    if (cur) cur.parentNode.removeChild(cur);
    if (doc.hasAttribute('data-pdx-bill-empty')) return;
    style();
    // The history is the home of the roll calls: merged into it, no section of
    // their own. Only a page with no history (or one the merge cannot read) keeps
    // the section.
    try {
      var hist = doc.querySelector('[data-pdx-bill-history]');
      if (hist && mergeInto(hist, (data && data.rolls) || [])) return;
    } catch (e) { /* fall through to the section */ }
    var sec = document.createElement('section');
    sec.id = ID;
    sec.className = 'pdx-bill-rolls';
    sec.setAttribute('data-pdx-bill-rolls', (data && data.billKey) || '');
    sec.innerHTML = html(data);
    doc.parentNode.insertBefore(sec, doc.nextSibling);
  }

  function boot() {
    var key = keyFromPath(location.pathname);
    if (!key || typeof fetch !== 'function') return;
    fetch(SRC + encodeURIComponent(key), { headers: { accept: 'application/json' } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) {
        if (!d || !d.rolls || !d.rolls.length) return;
        place(d);
        // The page's own guard may replace the document under it once; keep the
        // section after whichever <main> is on screen.
        if (typeof MutationObserver === 'function' && document.body) {
          new MutationObserver(function () {
            var doc = document.getElementById('pdx-bill-doc');
            var sec = document.getElementById(ID);
            var hist = doc && doc.querySelector('[data-pdx-bill-history]');
            if (!doc) return;
            if (hist) { if (!hist.hasAttribute('data-pdx-bill-rolls-in')) place(d); }
            else if (!sec || doc.nextSibling !== sec) place(d);
          }).observe(document.body, { childList: true });
        }
      })
      .catch(function () { /* no section: the page is as it was */ });
  }

  window.PDXBillRollCalls = { billKey: billKey, keyFromPath: keyFromPath, html: html, rollPage: rollPage, mergeHistory: mergeHistory, isMilestoneRoll: isMilestoneRoll, compactFrom: compactFrom };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
