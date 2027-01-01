/* admin-layout.js — collapsible sections and alert strip on /admin.
   Loaded only when the curator gate mounts the admin template. */
(function (root) {
  'use strict';
  if (root.pdxAdminLayout) return;
  var doc = root.document;
  var KEY = 'pdx-admin-sections-v1';
  var data = {};
  var observer = null;
  var timer = null;

  function $(id) { return doc.getElementById(id); }
  function text(id) { var e = $(id); return e ? String(e.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function num(x) { return Number(x || 0).toLocaleString('en-US'); }
  function plural(x, one, many) { return num(x) + ' ' + (Number(x) === 1 ? one : (many || one + 's')); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  function readState() {
    try {
      var v = JSON.parse(root.localStorage.getItem(KEY) || '{}');
      return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    } catch (e) { return {}; }
  }
  function save(el) {
    var key = el.getAttribute('data-admin-persist') || el.getAttribute('data-admin-fold');
    if (!key) return;
    write(key, !!el.open);
  }
  function write(key, open) {
    try {
      var state = readState();
      state[key] = open;
      root.localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) { /* Storage may be disabled; the section still opens and closes. */ }
  }
  function restore(scope) {
    if (!scope || !scope.querySelectorAll) return;
    var state = readState();
    var list = scope.querySelectorAll('[data-admin-fold],[data-admin-persist]');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      var key = el.getAttribute('data-admin-persist') || el.getAttribute('data-admin-fold');
      el.open = state[key] === true;
    }
  }

  function renderSummaries() {
    var out = {};
    var eng = data.engines;
    if (eng && root.pdxEngines) {
      var list = root.pdxEngines.cards(eng);
      var bad = list.filter(function (c) { return c.tone === 'yellow' || c.tone === 'red'; }).length;
      var off = list.filter(function (c) { return c.tone === 'off'; }).length;
      var green = list.filter(function (c) { return c.tone === 'green'; }).length;
      out.engines = bad ? plural(bad, 'engine') + (bad === 1 ? ' needs' : ' need') + ' a look · ' + num(green) + ' running fine'
        : num(green) + ' of ' + plural(list.length, 'engine') + ' running fine';
      if (off) out.engines += ' · ' + num(off) + ' switched off';
    } else if (data.summaryError) out.engines = 'Engine status could not be loaded';

    if (eng && eng.summary) {
      var s = eng.summary;
      out.summary = num(s.roster && s.roster.total) + ' politicians · ' +
        (s.stances ? num(s.stances.pairs) + ' stances' : 'stances unavailable') + ' · ' +
        (s.locker ? num(s.locker.total) + ' evidence items' : 'evidence unavailable');
    } else if (data.summaryError) out.summary = 'System summary could not be loaded';

    var h = data.health || (eng && eng.vrHealth && eng.vrHealth.health);
    if (data.healthError) out.health = data.healthError;
    else if (h) {
      if (h.error) out.health = 'Health check unavailable';
      else {
        var fs = (h.failures || []).filter(function (f) { return f && !f.resolved; });
        var p = h.parity;
        out.health = plural(fs.length, 'current failure') + ' · ' +
          (p && p.kind === 'parity' ? num(p.mismatched) + ' mismatched of ' + num(p.checked) + ' checked' : 'no comparison sample yet');
      }
    }

    var filters = $('sg-filters');
    if (filters && !filters.hidden) {
      var all = filters.querySelector('[data-filter=""]'), fail = filters.querySelector('[data-filter="fail"]');
      var count = function (b) { var m = b && b.textContent.match(/·\s*(\d+)/); return m ? Number(m[1]) : 0; };
      out.suggestions = plural(count(all), 'suggestion') + ' · ' + num(count(fail)) + ' failing' ;
    } else out.suggestions = text('sg-note') || 'Loading…';

    var gaps = $('cg-summary');
    var stats = gaps ? gaps.querySelectorAll('.cg-stat-num') : [];
    if (stats.length >= 2) out.compass = num(stats[0].textContent) + ' gaps · ' + num(stats[1].textContent) + ' visitor asks';
    else out.compass = text('cg-status') || 'Visitor questions PolitiDex cannot answer yet';

    var total = text('pm-count-total');
    if (total && total !== '0') out.politicians = total + ' politicians on the roster · ' + (text('pm-count-shown') || '0') + ' shown';
    else out.politicians = 'Search, add and edit politician records';

    Object.keys(out).forEach(function (key) {
      var el = doc.querySelector('#admin-room [data-admin-summary="' + key + '"]');
      if (!el) return;
      if (el.textContent !== out[key]) el.textContent = out[key];
      if (el.getAttribute('title') !== out[key]) el.setAttribute('title', out[key]);
    });
  }

  function update() {
    if (!$('pipeline-two')) return;
    renderSummaries();
  }
  function schedule() {
    if (timer) return;
    timer = root.setTimeout(function () { timer = null; update(); }, 30);
  }
  function report(key, value) {
    data[key] = value;
    if (key === 'health') data.healthError = null;
    schedule();
  }

  function jump(id) {
    var target = $(id);
    if (!target) return false;
    var parents = [];
    if (target.tagName === 'DETAILS') parents.push(target);
    for (var p = target.parentElement; p; p = p.parentElement) if (p.tagName === 'DETAILS') parents.push(p);
    var destination = target;
    if (target.tagName !== 'DETAILS') {
      // Section anchors open their own collapsible content.
      var own = target.querySelector(':scope > .adm-fold');
      if (own) { parents.push(own); }
    }
    parents.forEach(function (d) { if (!d.open) { d.open = true; save(d); } });
    destination.scrollIntoView({ behavior: root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    if (destination.tagName === 'DETAILS') destination = destination.querySelector('summary') || destination;
    if (!destination.hasAttribute('tabindex')) destination.setAttribute('tabindex', '-1');
    destination.focus({ preventScroll: true });
    target.classList.add('adm-highlight');
    root.setTimeout(function () { target.classList.remove('adm-highlight'); }, 2200);
    return true;
  }

  doc.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var link = t.closest('a[href^="#"]');
    if (link && link.closest('#admin-room')) {
      var id = link.getAttribute('href').slice(1);
      if (id && $(id) && jump(id)) { ev.preventDefault(); return; }
    }
    var summary = t.closest('summary');
    var d = summary && summary.parentElement;
    if (d && d.tagName === 'DETAILS' && (d.hasAttribute('data-admin-fold') || d.hasAttribute('data-admin-persist'))) {
      var key = d.getAttribute('data-admin-persist') || d.getAttribute('data-admin-fold');
      write(key, !d.open);
    }
  });

  function hashTarget() {
    try { return decodeURIComponent(String(root.location.hash || '').replace(/^#/, '')); }
    catch (e) { return ''; }
  }
  root.addEventListener('hashchange', function () {
    var id = hashTarget();
    if (id && $('pipeline-two')) jump(id);
  });

  function init() {
    var folds = doc.querySelectorAll('#admin-room [data-admin-fold]');
    var state = readState();
    for (var i = 0; i < folds.length; i++) folds[i].open = state[folds[i].getAttribute('data-admin-fold')] === true;
    if (observer) observer.disconnect();
    var main = $('admin-room');
    if (main && root.MutationObserver) {
      observer = new root.MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var t = mutations[i].target;
          var el = t.nodeType === 1 ? t : t.parentElement;
          if (!el || !el.closest) continue;
          if (el.closest('#admin-alerts') || el.closest('.adm-fold-summary') || el.closest('#pipeline-two')) continue;
          // Only the suggestion and demand panels read their summaries from the page.
          if (el.closest('#sg-filters') || el.closest('#sg-note') || el.closest('#cg-summary') || el.closest('#cg-status') ||
              el.closest('#pm-count-total') || el.closest('#pm-count-shown')) { schedule(); return; }
        }
      });
      observer.observe(main, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
    }
    update();
    var id = hashTarget();
    if (id) jump(id);
  }
  function reset() {
    if (observer) observer.disconnect();
    observer = null;
    data = {};
  }

  root.pdxAdminLayout = { report: report, init: init, reset: reset, restore: restore, jump: jump };
})(window);
