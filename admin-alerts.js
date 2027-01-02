/* admin-alerts.js — the Needs Attention alerts, shared by /admin and
   GET /api/admin/attention-report. Pure computation; no writes. */
(function (root) {
  function num(x) { return Number(x || 0).toLocaleString('en-US'); }
  function plural(x, one, many) { return num(x) + ' ' + (Number(x) === 1 ? one : (many || one + 's')); }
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

  function collectAlerts(data) {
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
  root.pdxAdminAlerts = { collect: collectAlerts };
  if (root.pdxAdminLayout && root.pdxAdminLayout.refresh) root.pdxAdminLayout.refresh();
})(typeof window !== 'undefined' ? window : globalThis);
