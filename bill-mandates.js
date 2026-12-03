/* ═══════════════════════════════════════════════════════════════════════════
   bill-mandates.js — "Reforms this touches" on a /b/ bill page
   ────────────────────────────────────────────────────────────────────────────
   The reverse of the "Bills shaping this" lists on /mandate. For a federal bill
   at /b/<congress>/<number>, every People's Mandate reform card the bill is tied
   to: the card (a link to /mandate#reform-<card>), how the bill relates to it
   ("Directly related" or "Closely affects") with the one-line reason, and under
   it "Other bills on this reform" — the siblings listed for that same card, laws
   and bills that have passed first, then the most recent action.

   ONE SOURCE. /mandate-bills.json, the file the Mandate cards read (written by
   scripts/gen-mandate-bills.mjs from the hand-reviewed
   db/mandate-bills-source.json). This script reads it and adds nothing: a bill is
   on a page here only if that file lists it, so any /b/ page for a listed bill
   gets the section and a bill the file does not list gets nothing at all.

   LAZY. Nothing is fetched until the bottom of the document is within a screen
   of the viewport, and the file is fetched once. A reform shows its first three
   sibling bills; "Show all" opens the rest.

   A LINK, NOT A RATING. Which reforms a bill touches says nothing about any
   member's record. Mandate votes are momentum, not a record, and feed no score;
   this section shows no vote count, no score and no direction.

   Nothing the edge wrote into the page is read, moved or changed: the section is
   added after the Sponsors block as its own <section>.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXBillMandates) return;

  var SRC = '/mandate-bills.json';
  var ID = 'pdx-bill-mandates';
  var SHOW = 3;
  var PATH = /^\/b\/(\d{1,3})\/(.+?)\/?$/;
  var STATUS = {
    law: 'Became law', passed_both: 'Passed House & Senate', passed_house: 'Passed House',
    passed_senate: 'Passed Senate', calendar: 'On the floor calendar', reported: 'Approved by committee',
    committee: 'In committee', introduced: 'Introduced', failed: 'Failed a floor vote'
  };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // ISO yyyy-mm-dd read as a calendar date — never through Date(), which would
  // shift it a day west of UTC.
  function day(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
    return m ? MONTHS[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1] : '';
  }
  function norm(n) { return String(n || '').replace(/\s+/g, ' ').trim(); }

  // The congress and number this address names, or null (a state sitting such as
  // 2025GS, or a path that is not a bill).
  function fromPath(pathname) {
    var m = PATH.exec(String(pathname || ''));
    if (!m) return null;
    var number;
    try { number = decodeURIComponent(m[2]); } catch (e) { return null; }
    number = norm(number);
    return /^[A-Za-z.]{1,12} \d{1,6}$/.test(number) ? { congress: +m[1], number: number } : null;
  }

  // The card's own anchor on /mandate: agenda-termlimits → reform-termlimits.
  function anchor(key) { return 'reform-' + String(key).replace(/^agenda-/, ''); }

  // 0 law, 1 passed a chamber or both, 2 in the works, 3 failed a floor vote.
  function group(status) {
    if (status === 'law') return 0;
    if (status === 'passed_both' || status === 'passed_house' || status === 'passed_senate') return 1;
    if (status === 'failed') return 3;
    return 2;
  }
  var GROUP_WORD = ['Law', 'Passed', 'In the works', 'Failed vote'];

  // Laws first, then bills that passed a chamber, then the rest; inside each, the
  // most recent action first, then the number so the order is stable.
  function order(a, b) {
    var ga = group(a.status), gb = group(b.status);
    if (ga !== gb) return ga - gb;
    var da = a.latestDate || '', db = b.latestDate || '';
    if (da !== db) return da < db ? 1 : -1;
    return a.cit < b.cit ? -1 : a.cit > b.cit ? 1 : 0;
  }

  // Every reform this bill is tied to: [{ key, title, mine, others[] }], the
  // mandates in the file's order. [] for a bill the file does not list.
  function reformsFor(data, ref) {
    var out = [];
    var all = (data && data.mandates) || {};
    Object.keys(all).forEach(function (key) {
      var m = all[key] || {};
      var list = m.bills || [];
      var mine = null;
      var others = [];
      list.forEach(function (b) {
        if (+b.congress === ref.congress && norm(b.cit) === ref.number) { if (!mine) mine = b; }
        else others.push(b);
      });
      if (mine) out.push({ key: key, title: m.title || key, mine: mine, others: others.sort(order), none: m.none || '' });
    });
    return out;
  }

  function short(t) {
    t = norm(t);
    if (t.length <= 120) return t;
    var cut = t.slice(0, 118);
    var sp = cut.lastIndexOf(' ');
    return (sp > 60 ? cut.slice(0, sp) : cut).replace(/[\s,;:.-]+$/, '') + '…';
  }

  function siblingHtml(b, i) {
    var href = b.page || b.url || '';
    var ext = !b.page;
    var st = STATUS[b.status] || 'Introduced';
    if (b.status === 'law' && b.law) st += ' · P.L. ' + b.law;
    var g = group(b.status);
    return '<li class="pbm-item"' + (i >= SHOW ? ' hidden data-pbm-more' : '') + ' data-pdx-bill-mandate-sibling>' +
      '<div class="pbm-top">' +
        '<a class="pbm-cit" href="' + esc(href) + '"' + (ext ? ' target="_blank" rel="noopener"' : '') +
          ' title="' + (ext ? 'Open on Congress.gov' : 'Open the PolitiDex bill page') + '">' + esc(b.cit) + (ext ? ' <span aria-hidden="true">↗</span>' : '') + '</a>' +
        '<span class="pbm-grp pbm-grp--' + g + '">' + GROUP_WORD[g] + '</span>' +
      '</div>' +
      '<div class="pbm-title">' + esc(short(b.title)) + '</div>' +
      '<div class="pbm-meta"><span class="pbm-st">' + esc(st) + '</span>' +
        (b.latestDate ? '<span>Latest action ' + esc(day(b.latestDate)) + '</span>' : '') + '</div>' +
    '</li>';
  }

  function reformHtml(r) {
    var rel = r.mine.relation === 'direct' ? 'Directly related' : 'Closely affects';
    var h = '<div class="pbm-reform" data-pdx-bill-mandate="' + esc(r.key) + '">' +
      '<div class="pbm-head">' +
        '<a class="pbm-name" href="/mandate#' + esc(anchor(r.key)) + '">' + esc(r.title) + '</a>' +
        '<span class="pbm-rel pbm-rel--' + (r.mine.relation === 'direct' ? 'direct' : 'affects') + '">' + rel + '</span>' +
      '</div>' +
      (r.mine.why ? '<p class="pbm-why">' + esc(r.mine.why) + '</p>' : '') +
      '<h3 class="pbm-sub">Other bills on this reform</h3>';
    if (!r.others.length) {
      h += '<p class="pbm-none">No other bill is tied to this reform yet.</p>';
    } else {
      if (r.none) h += '<p class="pbm-none">' + esc(r.none) + '</p>';
      h += '<ul class="pbm-list">' + r.others.map(siblingHtml).join('') + '</ul>';
      if (r.others.length > SHOW) {
        h += '<button type="button" class="pbm-toggle" aria-expanded="false">Show all ' + r.others.length + ' bills</button>';
      }
    }
    return h + '</div>';
  }

  function html(data, ref) {
    var rs = reformsFor(data, ref);
    if (!rs.length) return '';
    return '<h2>Reforms this touches</h2>' +
      '<p class="pbm-lede">' + (rs.length === 1 ? 'The People\u2019s Mandate reform' : rs.length + ' People\u2019s Mandate reforms') +
      ' this bill is tied to, and the other bills on ' + (rs.length === 1 ? 'it' : 'each') +
      '. Mandate votes are momentum, not a record, and feed no score.</p>' +
      rs.map(reformHtml).join('') +
      '<p class="pbm-asof">Status as of ' + esc(day(data.asOf)) + ' \u00b7 Congress.gov records</p>';
  }

  function onToggle(e) {
    var btn = e.target && e.target.closest && e.target.closest('.pbm-toggle');
    if (!btn) return;
    var box = btn.closest('.pbm-reform');
    var open = btn.getAttribute('aria-expanded') !== 'true';
    var more = box.querySelectorAll('[data-pbm-more]');
    for (var i = 0; i < more.length; i++) more[i].hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.textContent = open ? 'Show fewer' : 'Show all ' + box.querySelectorAll('.pbm-item').length + ' bills';
  }

  var data = null, loading = null;
  function load() {
    if (data) return Promise.resolve(data);
    if (loading) return loading;
    loading = fetch(SRC, { credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (j) { data = j; return j; })
      .catch(function (e) { loading = null; return null; });
    return loading;
  }

  // Where it goes: right after the Sponsors block the edge wrote; at the end of
  // the document when there is none.
  function place(sec) {
    var after = document.querySelector('[data-pdx-bill-sponsors]');
    if (after && after.parentNode) after.parentNode.insertBefore(sec, after.nextSibling);
    else (document.querySelector('main') || document.body).appendChild(sec);
  }

  function fill(sec, ref) {
    load().then(function (d) {
      if (!d || !sec.parentNode) return;
      var body = html(d, ref);
      if (!body) { sec.parentNode.removeChild(sec); return; }
      sec.innerHTML = body;
      sec.removeAttribute('data-pending');
      sec.addEventListener('click', onToggle);
    });
  }

  function run() {
    var ref = fromPath(location.pathname);
    if (!ref || typeof fetch !== 'function' || document.getElementById(ID)) return;
    var seam = document.getElementById('pdx-bill-doc');
    // The seam is still the pending text (the edge did not write the bill): the
    // page paints it in a moment, and that replaces the seam. Wait for it.
    if (!seam || seam.hasAttribute('data-pdx-bill-pending') || seam.hasAttribute('data-pdx-bill-empty')) {
      if (seam && !seam.hasAttribute('data-pdx-bill-empty') && 'MutationObserver' in window && seam.parentNode) {
        var mo = new MutationObserver(function () {
          var cur = document.getElementById('pdx-bill-doc');
          if (cur && cur !== seam && !cur.hasAttribute('data-pdx-bill-pending') && !cur.hasAttribute('data-pdx-bill-empty')) {
            mo.disconnect();
            run();
          }
        });
        mo.observe(seam.parentNode, { childList: true });
        setTimeout(function () { mo.disconnect(); }, 15000);
      }
      return;
    }
    var sec = document.createElement('section');
    sec.id = ID;
    sec.className = 'pdx-bill-sponsors pdx-bill-mandates';
    sec.setAttribute('data-pdx-bill-mandates', '');
    sec.setAttribute('data-pending', '1');
    place(sec);
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        if (entries.some(function (en) { return en.isIntersecting; })) { io.disconnect(); fill(sec, ref); }
      }, { rootMargin: '600px 0px' });
      io.observe(sec);
    } else {
      setTimeout(function () { fill(sec, ref); }, 1500);
    }
  }

  window.PDXBillMandates = { fromPath: fromPath, reformsFor: reformsFor, html: html, anchor: anchor, order: order, run: run, STATUS: STATUS };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();
})();
