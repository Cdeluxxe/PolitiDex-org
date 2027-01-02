/* admin-layout.js — collapsible sections and alert strip on /admin.
   Loaded only when the curator gate mounts the admin template. */
(function (root) {
  'use strict';
  if (root.pdxAdminLayout) return;
  var doc = root.document;
  var KEY = 'pdx-admin-sections-v1';
  var data = {};
  var lastEngines = null;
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
    var key = el.getAttribute('data-admin-fold');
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

  function collectAlerts() {
    return root.pdxAdminAlerts ? root.pdxAdminAlerts.collect(data) : [];
  }

  function renderAlerts() {
    var box = $('admin-alerts-body');
    if (!box || !root.pdxAdminAlerts) return;
    var alerts = collectAlerts();
    var html;
    if (alerts.length) {
      html = '<ul class="adm-alert-list">' + alerts.map(function (a) {
        return '<li><a class="adm-alert" data-tone="' + a.tone + '" data-alert="' + esc(a.key) + '" href="#' + esc(a.target) + '">' +
          '<span class="adm-alert-text"><strong>' + esc(a.title) + '</strong><span>' + esc(a.why) + '</span></span>' +
          '<span class="adm-alert-go" aria-hidden="true">↓</span></a></li>';
      }).join('') + '</ul>';
    } else if (!data.engines || (!data.health && !(data.engines.vrHealth && data.engines.vrHealth.health))) {
      html = '<p class="adm-alert-ok" data-state="loading">Checking engines…</p>';
    } else {
      var acknowledged = root.pdxEngines.cards(data.engines).filter(function (c) { return c.acked; }).length;
      html = acknowledged ?
        '<p class="adm-alert-ok" data-state="acknowledged">No other problems · <a href="#admin-fold-engines">' + plural(acknowledged, 'acknowledged warning') + ' hidden for now</a></p>' :
        '<p class="adm-alert-ok" data-state="healthy">All engines healthy</p>';
    }
    if (box.innerHTML !== html) box.innerHTML = html;
    var head = $('admin-alerts-title');
    if (head) {
      head.hidden = !alerts.length;
      head.textContent = 'Needs attention (' + alerts.length + ')';
    }
  }

  function update() {
    if (!$('pipeline-two')) return;
    renderSummaries();
    renderAlerts();
  }
  function schedule() {
    if (timer) return;
    timer = root.setTimeout(function () { timer = null; update(); }, 30);
  }
  function report(key, value) {
    data[key] = value;
    if (key === 'health') data.healthError = null;
    if (key === 'engines' && value !== lastEngines) {
      lastEngines = value;
      if (value && value.vrHealth && value.vrHealth.health) {
        // Keep the more recent of the two independent health reads.
        var incoming = value.vrHealth.health;
        var before = data.health;
        if (!before || !before.checkedAt || !incoming.checkedAt || incoming.checkedAt >= before.checkedAt) {
          data.health = incoming;
          data.healthError = null;
        }
      }
    }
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

  var copying = false;
  function reportStatus(message) {
    var s = $('admin-report-status');
    if (s) s.textContent = message;
  }
  function showManualCopy(md) {
    var fallback = $('admin-report-fallback');
    if (!fallback) return;
    fallback.hidden = false;
    fallback.value = md;
    fallback.focus();
    fallback.select();
  }
  async function copyText(md) {
    try {
      if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.writeText) {
        await root.navigator.clipboard.writeText(md);
        return true;
      }
    } catch (e) { /* Use the selection fallback, for example on mobile Safari. */ }
    var area = doc.createElement('textarea');
    area.value = md;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    doc.body.appendChild(area);
    var ok = false;
    try {
      area.select();
      ok = !!(doc.execCommand && doc.execCommand('copy'));
    } catch (e) { ok = false; }
    doc.body.removeChild(area);
    return ok;
  }
  async function copyReport() {
    if (copying) return;
    var button = $('admin-copy-report');
    var counts = $('admin-report-counts');
    copying = true;
    if (button) button.disabled = true;
    if (counts) counts.textContent = '';
    reportStatus('Building report…');
    var request = (async function () {
      var fb = root.firebase && root.firebase.auth ? root.firebase.auth().currentUser : null;
      var user = fb || (typeof auth !== 'undefined' && auth ? auth.currentUser : null);
      if (!user || typeof user.getIdToken !== 'function') throw new Error('Sign in as the curator to copy the report.');
      var token = await user.getIdToken();
      var parts = [], offset = 0, alerts = 0, pending = 0, returnedTotal = 0, unavailable = false;
      for (;;) {
        var res = await root.fetch('/api/admin/attention-report?format=md&limit=500&offset=' + offset, {
          headers: { authorization: 'Bearer ' + token }, cache: 'no-store'
        });
        if (res.status === 401 || res.status === 403) throw new Error('For the curator account only.');
        if (res.status === 429) throw new Error('Too many reports. Wait a minute and try again.');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var md = await res.text();
        if (!parts.length) {
          alerts = Number(res.headers.get('x-report-alerts')) || 0;
          pending = Number(res.headers.get('x-report-pending')) || 0;
          unavailable = res.headers.get('x-report-pending') === 'unavailable';
        }
        var returned = Number(res.headers.get('x-report-returned')) || 0;
        returnedTotal += returned;
        parts.push(md);
        var more = res.headers.get('x-report-next-offset');
        if (!more || !returned) break;
        offset = Number(more);
      }
      return { md: parts.join('\n'), alerts: alerts, pending: pending, returned: returnedTotal, unavailable: unavailable };
    })();
    var saved = false;
    try {
      if (root.navigator && root.navigator.clipboard && root.navigator.clipboard.write && root.ClipboardItem) {
        var blob = request.then(function (r) { return new root.Blob([r.md], { type: 'text/plain' }); });
        blob.catch(function () {});
        try {
          await root.navigator.clipboard.write([new root.ClipboardItem({ 'text/plain': blob })]);
          saved = true;
        } catch (e) { saved = false; }
      }
      var result = await request;
      if (!saved) saved = await copyText(result.md);
      var fallback = $('admin-report-fallback');
      if (fallback) fallback.hidden = true;
      var summary = plural(result.alerts, 'alert') + ', ' +
        (result.unavailable ? 'review queue unavailable' : num(result.returned) + ' of ' + plural(result.pending, 'pending review item'));
      if (counts) counts.textContent = summary;
      if (saved) reportStatus('Report copied.');
      else {
        showManualCopy(result.md);
        reportStatus('Select and copy the report below.');
      }
    } catch (e) {
      reportStatus('Could not copy the report: ' + String((e && e.message) || e));
    } finally {
      copying = false;
      if (button) button.disabled = false;
    }
  }

  doc.addEventListener('click', function (ev) {
    if (ev.target && ev.target.closest && ev.target.closest('#admin-copy-report')) { copyReport(); return; }
    var t = ev.target;
    if (!t || !t.closest) return;
    var link = t.closest('a[href^="#"]');
    if (link && link.closest('#admin-room')) {
      var id = link.getAttribute('href').slice(1);
      if (id && $(id) && jump(id)) { ev.preventDefault(); return; }
    }
    var summary = t.closest('summary');
    var d = summary && summary.parentElement;
    if (d && d.tagName === 'DETAILS' && d.hasAttribute('data-admin-fold')) {
      var key = d.getAttribute('data-admin-fold');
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

  var initialized = false;
  function ready() { return initialized && !!$('pipeline-two'); }
  function init() {
    initialized = true;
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
    initialized = false;
    if (observer) observer.disconnect();
    observer = null;
    data = {};
    lastEngines = null;
  }

  root.pdxAdminLayout = { refresh: function () { renderAlerts(); }, report: report, init: init, ready: ready, reset: reset, jump: jump, alerts: collectAlerts };
  // Scripts cloned from the admin template load asynchronously, often after the gate returns.
  if ($("pipeline-two") && doc.documentElement.classList.contains("pdx-admin")) init();
})(window);
