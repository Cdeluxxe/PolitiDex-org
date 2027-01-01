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

  var IMPACT = {
    'raw-ingest': ['Collecting new material', 'New pages and statements may not reach politician profiles.'],
    stances: ['Stance publishing', 'New positions may be missing from profiles.'],
    locker: ['Evidence Locker', 'The evidence behind politician profiles may be incomplete or out of date.'],
    campaign: ['Official and campaign pages', 'New statements from these pages may not reach the site.'],
    discovery: ['Finding new sources', 'New campaign pages may not be discovered.'],
    video: ['Video collection', 'New videos may not be searched for politician statements.'],
    'exec-fr': ['Executive orders', 'New presidential actions may be missing from the site.'],
    'voting-record': ['Voting records', 'Votes shown on politician profiles may be incomplete or out of date.'],
    'vote-actions': ['Bill and vote updates', 'Recent bills and votes may be missing or mapped incorrectly.'],
    floor: ['Congressional floor remarks', 'Statements made on the House and Senate floor may be missing.'],
    money: ['Money data', 'Profiles may be missing recent financial disclosures.'],
    bills: ['Bill details', 'Bill sections may not be linked to the issues they affect.'],
    'state-votes': ['State legislature votes', 'State legislators may be missing recent votes.'],
    health: ['Health check', 'We cannot confirm that voting records and executive actions are up to date.']
  };
  var MONEY = {
    fec: ['Campaign finance data', 'Donations shown on profiles may be out of date.'],
    ptr: ['Stock trades', 'Recently disclosed trades may be missing from politician profiles.'],
    lda: ['Lobbying records', 'Recent lobbying activity may be missing from politician profiles.'],
    aipac: ['AIPAC PAC and UDP filings', 'Recent political spending may be missing from the money pages.']
  };
  function badTone(t) { return t === 'yellow' || t === 'red'; }
  function sentence(s) { s = String(s || '').trim(); return s && !/[.!?]$/.test(s) ? s + '.' : s; }

  function collectAlerts() {
    var out = [];
    var add = function (tone, title, why, target, key) {
      out.push({ tone: tone === 'red' ? 'red' : 'yellow', title: title, why: why, target: target, key: key || target });
    };
    var d = data.engines;
    var h = data.health || (d && d.vrHealth && d.vrHealth.health);
    var failures = h && Array.isArray(h.failures) ? h.failures.filter(function (f) { return f && !f.resolved; }) : [];
    var voteFails = failures.filter(function (f) { return /^vr-/.test(String(f.job || '')); });
    var execFails = failures.filter(function (f) { return /^exec-fr/.test(String(f.job || '')); });
    var otherFails = failures.filter(function (f) { return voteFails.indexOf(f) < 0 && execFails.indexOf(f) < 0; });
    var cards = d && root.pdxEngines ? root.pdxEngines.cards(d) : [];
    var byKey = {};
    cards.forEach(function (c) { byKey[c.key] = c; });
    var acked = function (k) { return !!(byKey[k] && byKey[k].acked); };
    var off = function (k) { return !!(byKey[k] && byKey[k].tone === 'off'); };

    if (data.summaryError) add('red', 'The dashboard could not load engine status', sentence(data.summaryError) + ' Refresh Engines or System Summary; until then, we cannot tell whether data is updating.', 'system-summary', 'summary-load');

    cards.forEach(function (c) {
      if (!badTone(c.tone) || c.acked) return;
      var target = 'engine-' + c.key;
      if (c.key === 'money' && c.moneyProblems && c.moneyProblems.length) {
        c.moneyProblems.forEach(function (p) {
          var info = MONEY[p.key] || [p.label, IMPACT.money[1]];
          var verb = (p.key === 'ptr' || p.key === 'lda' || p.key === 'aipac') ? 'aren’t' : 'isn’t';
          var status = String(p.status || '');
          var m = status.match(/^([\d,]+) of ([\d,]+) (reads|pulls) failed in the last run\./);
          var all = status.match(/^Every pull in the last run failed \(([\d,]+) of ([\d,]+)\)/);
          var title, why = info[1];
          if (m) title = info[0] + ' ' + verb + ' updating (' + m[1] + ' of ' + m[2] + ' ' + m[3] + ' failed)';
          else if (all) title = info[0] + ' ' + verb + ' updating (' + all[1] + ' of ' + all[2] + ' pulls failed)';
          else if (/Running fine/.test(status)) {
            var people = status.match(/([\d,]+) of ([\d,]+) people failed their last read/);
            title = info[0] + ': some politicians’ data did not update' + (people ? ' (' + people[1] + ' of ' + people[2] + ' people failed)' : '');
          } else {
            title = info[0] + ' ' + verb + ' updating normally';
            why = sentence(status) + ' ' + why;
          }
          add(p.tone, title, why, target, 'money-' + p.key);
        });
        return;
      }
      if ((c.key === 'voting-record' && voteFails.length) || (c.key === 'exec-fr' && execFails.length)) return;
      if (c.key === 'health' && h && h.error) return;
      var info = IMPACT[c.key] || [c.label, 'Data on the site may be incomplete or out of date.'];
      var titleMap = {
        'raw-ingest': 'Collecting new material is delayed',
        stances: 'New stances may not be publishing',
        locker: 'The Evidence Locker needs attention',
        campaign: 'Official and campaign pages aren’t updating normally',
        discovery: 'Finding new sources is limited',
        video: 'New videos aren’t being searched today',
        'exec-fr': 'Executive orders aren’t updating normally',
        'voting-record': 'Voting records aren’t updating normally',
        'vote-actions': 'Some bill and vote updates didn’t finish',
        floor: 'Congressional floor remarks aren’t updating normally',
        money: 'Money data isn’t updating normally',
        bills: 'Bill details aren’t updating normally',
        'state-votes': 'State legislature votes aren’t updating normally',
        health: 'Engine health could not be checked'
      };
      var status = String(c.status || '');
      if (/unavailable|could not|not readable/i.test(status)) {
        add(c.tone, info[0] + ': status could not be loaded', sentence(status) + ' We cannot confirm this data is up to date.', target, 'engine-' + c.key);
      } else {
        add(c.tone, titleMap[c.key] || (info[0] + ' needs attention'), sentence(status) + ' ' + info[1], target, 'engine-' + c.key);
      }
    });

    var failureGroup = function (list, engine, title, impact, key) {
      if (!list.length || acked(engine)) return;
      var red = list.some(function (f) { return f.severity !== 'warning'; });
      var first = list[0];
      var what = first.kind === 'run_missing' ? 'A scheduled run is missing.' :
        first.kind === 'cursor_stale' ? 'The job has stopped moving forward through new records.' :
        first.kind === 'run_errors' ? 'The latest run finished with errors.' : 'A job failed to finish.';
      add(red ? 'red' : 'yellow', title + ' (' + plural(list.length, 'current problem') + ')', what + ' ' + impact, 'vrh-failures', key);
    };
    failureGroup(voteFails, 'voting-record', 'Voting records aren’t updating normally', IMPACT['voting-record'][1], 'vote-failures');
    failureGroup(execFails, 'exec-fr', 'Executive orders aren’t updating normally', IMPACT['exec-fr'][1], 'exec-failures');
    failureGroup(otherFails, 'health', 'Some data jobs are failing', 'Data on the site may be incomplete or out of date.', 'other-failures');

    if (h) {
      if (h.error && !acked('health')) add('red', 'Engine health could not be checked', sentence(h.error) + ' ' + IMPACT.health[1], 'vrh-failures', 'health-error');
      var runs = h.lastSuccessfulRuns || {};
      Object.keys(runs).forEach(function (job) {
        var r = runs[job] || {};
        if (!(r.lastRunAt && r.lastSuccessAt && r.lastRunAt > r.lastSuccessAt)) return;
        var k = /^vr-/.test(job) ? 'voting-record' : /^exec-fr/.test(job) ? 'exec-fr' : '';
        var covered = failures.some(function (f) { return f.job === job; }) ||
          (k && byKey[k] && (badTone(byKey[k].tone) || off(k)));
        if (!covered) add('yellow', (k ? IMPACT[k][0] : job) + ': the latest run failed', k ? IMPACT[k][1] : 'Data on the site may be out of date.', 'vrh-runs', 'run-' + job);
      });

      var p = h.parity;
      if (p && p.kind === 'parity') {
        var results = Array.isArray(p.results) ? p.results : [];
        var mismatches = results.filter(function (r) { return r.status === 'mismatch'; });
        var house = mismatches.filter(function (r) { return r.kind !== 'exec' && /^house[: -]/i.test(String(r.item || '')); }).length;
        var senate = mismatches.filter(function (r) { return r.kind !== 'exec' && /^senate[: -]/i.test(String(r.item || '')); }).length;
        var exec = mismatches.filter(function (r) { return r.kind === 'exec'; }).length;
        var other = Math.max(0, (Number(p.mismatched) || 0) - house - senate - exec);
        if (house) add('red', plural(house, 'House roll call') + (house === 1 ? ' doesn’t' : ' don’t') + ' match Congress.gov’s record', 'Some House votes on politician profiles may be missing or wrong.', 'vrh-parity', 'parity-house');
        if (senate) add('red', plural(senate, 'Senate roll call') + (senate === 1 ? ' doesn’t' : ' don’t') + ' match the official record', 'Some Senate votes on politician profiles may be missing or wrong.', 'vrh-parity', 'parity-senate');
        if (exec) add('red', plural(exec, 'executive order') + (exec === 1 ? ' doesn’t' : ' don’t') + ' match the Federal Register', 'Executive actions shown on the site may be wrong.', 'vrh-parity', 'parity-exec');
        if (other) add('red', plural(other, 'record') + (other === 1 ? ' doesn’t' : ' don’t') + ' match the official source', 'Votes or executive actions shown on the site may be wrong.', 'vrh-parity', 'parity-other');
        var unchecked = (Number(p.missing) || 0) + (Number(p.failed) || 0);
        if (unchecked) add('yellow', plural(unchecked, 'record') + ' could not be checked against official sources', 'We could not confirm that these votes or executive actions are correct.', 'vrh-parity-counts', 'parity-unchecked');
        else if (p.stoppedEarly || (Array.isArray(p.errors) && p.errors.length)) add('yellow', 'The check against official records did not finish', 'Some votes or executive actions have not been verified.', 'vrh-parity-counts', 'parity-incomplete');
      }
    }
    if (data.healthError || (d && !h)) {
      var engineHealthMissing = byKey.health && badTone(byKey.health.tone);
      if (!engineHealthMissing || data.healthError)
        add('yellow', 'Engine health could not be loaded', 'We cannot confirm that voting records and executive actions are up to date.', 'vr-health', 'health-load');
    }

    var cp = data.campaign;
    var cpH = cp && (cp.health || null);
    if (cp && !off('campaign') && !acked('campaign')) {
      var campaignCard = byKey.campaign;
      var tone = cpH ? cpH.tone : 'red';
      if (tone !== 'green' && !(campaignCard && badTone(campaignCard.tone)))
        add(tone === 'red' ? 'red' : 'yellow', 'Official and campaign pages aren’t updating normally', sentence(cpH && ((cpH.reasons && cpH.reasons[0]) || cpH.label) || 'No run recorded.') + ' ' + IMPACT.campaign[1], 'cp-health', 'campaign-health');
    }
    if (data.campaignError) add('yellow', 'Campaign page status could not be loaded', IMPACT.campaign[1], 'cp-health', 'campaign-load');
    if (data.floorError) add('yellow', 'Congressional floor remarks could not be loaded', 'The latest floor remarks and their scoring status are missing from this page.', 'crec-latest', 'floor-load');

    if (d && d.enginesError) add('yellow', 'Engine switches could not be loaded', sentence(d.enginesError) + ' You cannot turn engines on or off until they load.', 'engines-dashboard', 'switches');
    if (d && d.summary && d.summary.quality && Array.isArray(d.summary.quality.stale)) {
      d.summary.quality.stale.forEach(function (x, i) {
        x = String(x || '');
        if (!x) return;
        var covered = (/^raw-ingest:/.test(x) && byKey['raw-ingest'] && (badTone(byKey['raw-ingest'].tone) || off('raw-ingest'))) ||
          (/^no new active stance rows/.test(x) && byKey.stances && (badTone(byKey.stances.tone) || off('stances'))) ||
          (/^Locker (counts are|politician count)/.test(x) && byKey.locker && (badTone(byKey.locker.tone) || off('locker'))) ||
          (/^discovery search budget/.test(x) && byKey.discovery && (badTone(byKey.discovery.tone) || off('discovery')));
        if (!covered) add('yellow', 'Some site data may be out of date', sentence(x.charAt(0).toUpperCase() + x.slice(1)) + ' Profiles or dashboard counts may lag behind.', 'sys-summary', 'stale-' + i);
      });
    }
    // Red first, keeping the original order within each severity.
    return out.filter(function (a) { return a.tone === 'red'; }).concat(out.filter(function (a) { return a.tone !== 'red'; }));
  }

  function renderAlerts() {
    var box = $('admin-alerts-body');
    if (!box) return;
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

  root.pdxAdminLayout = { report: report, init: init, ready: ready, reset: reset, jump: jump, alerts: collectAlerts };
  // Scripts cloned from the admin template load asynchronously, often after the gate returns.
  if ($("pipeline-two") && doc.documentElement.classList.contains("pdx-admin")) init();
})(window);
