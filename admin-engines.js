/* ─────────────────────────────────────────────────────────────────────────────
   admin-engines.js — the Engines dashboard at the top of /admin.
   One card per engine: a green / yellow / red light, a plain-English line on
   how it is doing, what to do when it needs a look, last and next run,
   today's numbers with a small 7-day trend, budget gauges, and the engine's
   switches right next to the light. A banner on top sums it up and jumps to
   the cards that need a look. A "What changed" list shows every flip with a
   one-tap Undo. Built only from data the jobs already record: the System
   summary's four responses plus GET /api/admin/engines (switch states,
   schedules, acknowledgements, change log). Flips, acknowledgements and
   Run now go to POST /api/admin/engines with the curator's Firebase token.
   admin-system-summary.js loads the data and calls pdxEngines.mount(data).
   ───────────────────────────────────────────────────────────────────────────── */
(function (root) {
  var ENGINES_API = '/api/admin/engines';
  var RANK = { none: -1, off: 0, green: 0, yellow: 1, red: 2 };
  var TONE = {
    green: { dot: '#22c55e', text: 'text-green-200', word: 'Running fine' },
    yellow: { dot: '#eab308', text: 'text-gold-300', word: 'Needs a look' },
    red: { dot: '#ef4444', text: 'text-red-300', word: 'Not working' },
    off: { dot: '#64748b', text: 'text-steel-300', word: 'Switched off' },
    none: { dot: '#475569', text: 'text-steel-400', word: 'No status yet' }
  };
  // The switch that turns the whole engine off (others are single steps).
  var MAIN_SWITCH = {
    stances: 'STANCE_PROMOTION_ENABLED', discovery: 'PDX_DISCOVERY_CRON_DISABLED', video: 'PDX_VIDEO_DISCOVERY_DISABLED',
    'exec-fr': 'EXEC_FR_DISABLED', 'vote-actions': 'VOTE_ACTIONS_DISABLED', floor: 'CREC_FLOOR_DISABLED', bills: 'BILL_PROVISIONS_DISABLED',
    'state-votes': 'PDX_STATE_VOTES_ENABLED'
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function n(x) { return x == null || !isFinite(Number(x)) ? '—' : Number(x).toLocaleString('en-US'); }
  function ms(iso) { var t = new Date(iso || '').getTime(); return isNaN(t) ? null : t; }
  function span(m) { m = Math.max(0, Math.round(m / 60000)); return m < 1 ? 'under a minute' : m < 120 ? m + ' min' : m < 2880 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' days'; }
  function agoText(iso, nowMs) { var t = ms(iso); if (t == null) return null; var d = nowMs - t; return d < 60000 ? 'just now' : span(d) + ' ago'; }
  function inText(iso, nowMs) { var t = ms(iso); if (t == null) return null; return t - nowMs < 60000 ? 'any moment' : 'in ' + span(t - nowMs); }
  function staleLine(s, re) { var q = s && s.quality && Array.isArray(s.quality.stale) ? s.quality.stale : []; for (var i = 0; i < q.length; i++) if (re.test(q[i])) return q[i]; return null; }
  function worst(a, b) { return RANK[b] > RANK[a] ? b : a; }
  // The crec-floor API returns camelCase (remarksStored); older fixtures used remarks_stored.
  function storedOf(x) { var v = x && (x.remarksStored != null ? x.remarksStored : x.remarks_stored); return v == null || !isFinite(Number(v)) ? null : Number(v); }

  // ── status mapping (pure; tested) ─────────────────────────────────────────
  function switchMap(eng) { var m = {}; ((eng && eng.switches) || []).forEach(function (s) { m[s.name] = s; }); return m; }
  function engineMeta(eng, key) { var list = (eng && eng.engines) || []; for (var i = 0; i < list.length; i++) if (list[i].key === key) return list[i]; return null; }

  function cards(d, nowMs) {
    d = d || {};
    nowMs = nowMs || Date.now();
    var s = d.summary || null, eng = d.engines || null, sw = switchMap(eng), h = d.vrHealth && d.vrHealth.health, c = d.crec || null, va = d.voteActions || null;
    var out = [];
    var add = function (key, label, x) {
      var meta = engineMeta(eng, key) || {};
      var main = MAIN_SWITCH[key] && sw[MAIN_SWITCH[key]];
      var card = {
        key: key, label: meta.label || label, what: meta.what || '', tone: x.tone, status: x.status, todo: x.todo || '',
        last_run_at: x.last || null, next_run_at: x.next === undefined ? meta.next_run_at || null : x.next, next_note: x.nextNote || '',
        numbers: (x.numbers || []).filter(function (k) { return k && k.value != null && k.value !== '—'; }),
        spark: x.spark && x.spark.values && x.spark.values.length >= 2 ? x.spark : null,
        gauges: (x.gauges || []).filter(Boolean), details: x.details || null,
        switches: (meta.switches || []).map(function (nm) { return sw[nm]; }).filter(Boolean),
        run_now: meta.run_now || { available: false }, ack: meta.ack || null, notes: x.notes || []
      };
      if (x.moneyProblems) card.moneyProblems = x.moneyProblems;
      if (main && main.on === false) { card.tone = 'off'; card.status = 'Switched off' + (main.locked ? ' by a Netlify setting' : ' from this page') + ' — ' + (x.offText || 'it skips its runs until you turn it back on.'); card.todo = ''; }
      var stepsOff = card.switches.filter(function (z) { return z.on === false && z !== main; });
      if (stepsOff.length) card.notes.push(stepsOff.map(function (z) { return z.label; }).join(', ') + ' switched off');
      card.acked = !!(card.ack && (card.tone === 'yellow' || card.tone === 'red'));
      out.push(card);
    };

    // Raw ingest
    var hb = s && s.raw_ingest;
    var maxP = sw.PDX_RAW_INGEST_MAX_POLITICIANS ? sw.PDX_RAW_INGEST_MAX_POLITICIANS.number : null;
    var lower = maxP && maxP > 8 ? 'Drop "Politicians per run" to 8 below; that gives each run more room.' : 'Runs are already at ' + (maxP || 8) + ' politicians. Tell PolitiDex Dev so they can find the slow step.';
    var frozen = staleLine(s, /^raw-ingest: no run has finished/), slow = staleLine(s, /^raw-ingest: .*hard stop or were slow/);
    var recent = hb && Array.isArray(hb.recent) ? hb.recent : [];
    var avg = recent.length ? Math.round(recent.reduce(function (a, r) { return a + (Number(r.duration_ms) || 0); }, 0) / recent.length / 1000) : null;
    var rawNums = [{ label: 'Recent runs kept', value: recent.length ? n(recent.length) : null }, { label: 'Average run', value: avg != null ? avg + ' s' : null },
      { label: 'Per run', value: maxP ? maxP + ' politicians' : null }];
    if (!s) add('raw-ingest', 'Raw ingest', { tone: 'yellow', status: 'Status unavailable — the summary did not load.', todo: 'Tap Refresh at the top of the Engines box.' });
    else if (frozen) add('raw-ingest', 'Raw ingest', { tone: 'red', status: 'Runs are timing out — ' + frozen.replace(/^raw-ingest: /, '').replace(/ \(runs may be timing out\)/, '') + '.', todo: lower, last: hb && hb.last_finish_at, numbers: rawNums, spark: { label: 'Run length (s)', values: recent.map(function (r) { return Math.round((Number(r.duration_ms) || 0) / 1000); }) } });
    else if (slow) add('raw-ingest', 'Raw ingest', { tone: 'yellow', status: 'Runs are finishing but running long (' + slow.replace(/^raw-ingest: /, '') + ').', todo: lower, last: hb && hb.last_finish_at, numbers: rawNums, spark: { label: 'Run length (s)', values: recent.map(function (r) { return Math.round((Number(r.duration_ms) || 0) / 1000); }) } });
    else if (!hb || !hb.last_finish_at) add('raw-ingest', 'Raw ingest', { tone: 'yellow', status: 'No finished run recorded yet.', todo: 'Give it 10 minutes after a deploy. If this stays, tell PolitiDex Dev.', numbers: rawNums });
    else add('raw-ingest', 'Raw ingest', { tone: 'green', status: 'Running fine — last finished ' + agoText(hb.last_finish_at, nowMs) + '.', last: hb.last_finish_at, numbers: rawNums, spark: { label: 'Run length (s)', values: recent.map(function (r) { return Math.round((Number(r.duration_ms) || 0) / 1000); }) } });

    // Stances (scoring + publishing)
    var st = s && s.stances, hist = s && Array.isArray(s.history) ? s.history : [];
    var stNums = st ? [{ label: 'Published in 24 h', value: n(st.promoted_24h) }, { label: 'Live stances', value: n(st.pairs) }, { label: 'Politicians with one', value: n(st.politicians) }] : [];
    var stSpark = { label: 'Politicians with a stance, by day', values: hist.map(function (x) { return x.stance_politicians; }).filter(function (v) { return v != null; }) };
    var noNew = staleLine(s, /^no new active stance rows/);
    if (!st) add('stances', 'Stances', { tone: 'yellow', status: 'Stance counts unavailable.', todo: 'Tap Refresh; if it stays, the database may be unreachable.', next: null, nextNote: 'with every raw-ingest run' });
    else if (noNew) add('stances', 'Stances', { tone: 'yellow', status: 'No new stances published in the last 24 hours.', todo: 'This usually follows raw-ingest or the Locker. Check those cards first; if both are green, tell PolitiDex Dev.', last: st.last_promoted_at, next: null, nextNote: 'with every raw-ingest run', numbers: stNums, spark: stSpark, offText: 'new stances are worked out and logged, but nothing new goes live.' });
    else add('stances', 'Stances', { tone: 'green', status: 'Publishing — ' + n(st.promoted_24h) + ' new or updated in the last 24 hours.', last: st.last_promoted_at, next: null, nextNote: 'with every raw-ingest run', numbers: stNums, spark: stSpark, offText: 'new stances are worked out and logged, but nothing new goes live.' });

    // Evidence Locker
    var lk = s && s.locker, cp = s && s.campaign_pages, fl = s && s.floor_remarks;
    var lkNew = (cp && cp.locker_written_24h != null ? Number(cp.locker_written_24h) : 0) + (fl ? Number(fl.locker_promoted_24h) || 0 : 0);
    var lkNums = lk ? [{ label: 'Items', value: n(lk.total) }, { label: 'Politicians', value: n(lk.politicians) }, { label: 'Added in 24 h (pages + floor)', value: (cp || fl) ? n(lkNew) : null }] : [];
    var lkSpark = { label: 'Politicians with evidence, by day', values: hist.map(function (x) { return x.locker_politicians; }).filter(function (v) { return v != null; }) };
    var lkStale = staleLine(s, /^Locker (counts are|politician count)/);
    if (!lk) add('locker', 'Evidence Locker', { tone: 'yellow', status: 'Locker counts unavailable.', todo: 'They are refreshed by raw-ingest; check that card.' });
    else if (lkStale) add('locker', 'Evidence Locker', { tone: 'yellow', status: lkStale + '.', todo: /dropped/.test(lkStale) ? 'A drop is unusual. Tell PolitiDex Dev.' : 'Counts refresh with raw-ingest. If raw-ingest is green, this clears on its own.', last: lk.counted_at, numbers: lkNums, spark: lkSpark });
    else add('locker', 'Evidence Locker', { tone: 'green', status: 'Growing — ' + n(lk.total) + ' items for ' + n(lk.politicians) + ' politicians.', last: lk.counted_at, numbers: lkNums, spark: lkSpark });

    // Official & campaign pages lane
    var cph = s && s.quality ? s.quality.campaign_pages_health : null, cpr = s && Array.isArray(s.campaign_pages_runs) ? s.campaign_pages_runs : [];
    var cpNums = cp ? [{ label: 'Pages read in 24 h', value: n(cp.pages_pulled_24h) }, { label: 'Locker items in 24 h', value: n(cp.locker_written_24h) }] : [];
    var cpSpark = { label: 'Pages read per run', values: cpr.slice().reverse().map(function (x) { return x.pages_pulled; }) };
    if (cph && TONE[cph.tone]) add('campaign', 'Official & campaign pages', { tone: cph.tone, status: cph.tone === 'green' ? 'Running fine — ' + cph.label + '.' : (cph.reasons && cph.reasons[0]) || cph.label, todo: cph.tone === 'green' ? '' : 'This lane runs inside raw-ingest; fix raw-ingest first if it is not green.', last: cp && cp.last_run_at, numbers: cpNums, spark: cpSpark });
    else add('campaign', 'Official & campaign pages', { tone: s ? 'yellow' : 'yellow', status: s ? 'No lane run recorded yet.' : 'Status unavailable.', todo: 'It runs inside raw-ingest; check that card.', numbers: cpNums });

    // Campaign-site discovery (Tavily)
    var bd = s && s.budgets ? s.budgets.discovery : null;
    var dGauge = bd ? { label: 'Tavily searches this month', used: bd.used, limit: bd.limit, unit: 'searches' } : null;
    var exhausted = staleLine(s, /^discovery search budget is exhausted/), pace = staleLine(s, /^discovery search budget is on pace/);
    var budgetSw = sw.TAVILY_MONTHLY_BUDGET;
    var raise = budgetSw && budgetSw.number < 5000 ? 'Raise the monthly budget below (5,000 if your Tavily plan allows it).' : 'Wait for the 1st, or raise the budget below if your Tavily plan has room.';
    if (exhausted) add('discovery', 'Discovery', { tone: 'red', status: 'Out of searches for this month — discovery is idle until the 1st.', todo: raise, gauges: [dGauge], offText: 'no searches are spent.' });
    else if (pace) add('discovery', 'Discovery', { tone: 'yellow', status: 'Searches are on pace to ' + pace.replace(/^discovery search budget is on pace to /, '').replace(/ \(.*$/, '') + ', before the month ends.', todo: raise, gauges: [dGauge], offText: 'no searches are spent.' });
    else if (bd) add('discovery', 'Discovery', { tone: 'green', status: 'Running fine — ' + n(bd.used) + ' of ' + n(bd.limit) + ' searches used this month.', gauges: [dGauge], offText: 'no searches are spent.' });
    else add('discovery', 'Discovery', { tone: 'none', status: 'Budget not readable right now.', offText: 'no searches are spent.' });

    // Video & YouTube
    var yt = s && s.budgets ? s.budgets.youtube : null;
    var yGauge = yt ? { label: 'YouTube units today (Pacific day)', used: yt.units, limit: yt.guard, unit: 'units' } : null;
    var rawNext = engineMeta(eng, 'raw-ingest');
    if (!yt) add('video', 'Video', { tone: 'none', status: 'YouTube usage not readable right now.', next: rawNext ? rawNext.next_run_at : null, offText: 'no new videos are searched; queued ones still get transcripts.' });
    else if (yt.units >= yt.guard) add('video', 'Video', { tone: 'yellow', status: "Today's YouTube quota is used up — new video searches resume after midnight Pacific." + (yt.units > yt.guard ? ' The count is ' + n(yt.units - yt.guard) + ' over the ' + n(yt.guard) + ' guard' + (yt.pre_ledger >= yt.units - yt.guard ? ' — ' + n(yt.pre_ledger) + ' of today\'s units were counted before the safe counter existed (overlapping runs). It cannot climb past the guard now.' : '.') : ''), todo: 'Nothing to do today. If it happens every day, tell PolitiDex Dev to slow the pacing.', gauges: [yGauge], next: rawNext ? rawNext.next_run_at : null, offText: 'no new videos are searched; queued ones still get transcripts.' });
    else add('video', 'Video', { tone: 'green', status: 'Running fine — ' + n(yt.units) + ' of ' + n(yt.guard) + ' YouTube units used today.', gauges: [yGauge], next: rawNext ? rawNext.next_run_at : null, offText: 'no new videos are searched; queued ones still get transcripts.' });

    // Executive orders + voting record (Engine Health)
    var fails = h && Array.isArray(h.failures) ? h.failures : [];
    var jobTone = function (re) {
      var tone = 'green', why = '';
      fails.filter(function (f) { return f && re.test(String(f.job || '')); }).forEach(function (f) {
        var t = f.kind === 'run_missing' ? (f.since ? 'yellow' : 'red') : f.severity === 'warning' ? 'yellow' : 'red';
        if (RANK[t] > RANK[tone] || !why) why = f.message || f.kind || 'failure';
        tone = worst(tone, t);
      });
      return { tone: tone, why: why };
    };
    var runs = h ? h.lastSuccessfulRuns || {} : {};
    var job = function (key, label, re, runKey, retry) {
      if (!h) return add(key, label, { tone: 'yellow', status: 'Engine health unavailable.', todo: 'Tap Refresh at the top of the Engines box.' });
      var jt = jobTone(re), r = runs[runKey] || {};
      var last = r.lastRunAt || r.lastSuccessAt;
      if (!r.lastSuccessAt && !r.lastRunAt) return add(key, label, { tone: 'red', status: 'No run recorded yet.', todo: retry });
      if (jt.tone !== 'green') return add(key, label, { tone: jt.tone, status: jt.why, todo: retry, last: last });
      // A daily job with no run recorded for more than 26 hours missed a day; say since when.
      var lastMs = ms(last);
      if (lastMs != null && nowMs - lastMs > 26 * 3600000) return add(key, label, { tone: 'yellow', status: 'No run recorded since ' + new Date(lastMs).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' (' + agoText(last, nowMs) + '); it should run once a day.' + ((!r.lastSuccessAt || (r.lastRunAt && r.lastRunAt > r.lastSuccessAt)) ? ' That last run did not succeed.' : ''), todo: retry, last: last });
      if (!r.lastSuccessAt || (r.lastRunAt && r.lastRunAt > r.lastSuccessAt)) return add(key, label, { tone: 'yellow', status: 'The most recent run did not succeed.', todo: retry, last: last });
      add(key, label, { tone: 'green', status: 'Running fine — last good run ' + agoText(r.lastSuccessAt, nowMs) + (r.cursor ? ' (caught up to ' + String(r.cursor).slice(0, 10) + ')' : '') + '.', last: last });
    };
    job('exec-fr', 'Executive orders', /^exec-fr/, 'exec-fr-cron', 'Tap Run now to try again. If it fails twice, tell PolitiDex Dev.');
    job('voting-record', 'Voting record', /^vr-/, 'vr-ingest-cron', 'It runs once a day at 12 AM MT. If it is still failing tomorrow, tell PolitiDex Dev.');

    // Bill & vote actions
    var lr = va && va.lastRun;
    var vaNums = va ? [{ label: 'Bills tracked', value: va.bills ? n(va.bills.bills) : null }, { label: 'Roll calls', value: va.votes ? n(va.votes.roll_calls) : null }, { label: 'Votes added last run', value: lr && lr.votesInserted != null ? n(lr.votesInserted) : null }] : [];
    var lrAt = lr && (lr.at || lr.ranAt || lr.finishedAt);
    // Where the last run's roll calls ended up, so "0 votes added" is explained (done / retrying / parked / no bill / unsupported).
    var vaRunNotes = function (r) {
      if (!r || r.processed == null) return [];
      return ['Last run looked at ' + n(r.processed) + ' roll call(s): ' + n(r.done || 0) + ' done, ' + n(r.incomplete || 0) + ' retrying, ' + n(r.parked || 0) + ' parked, ' + n(r.noMeasure || 0) + ' with no bill attached, ' + n(r.unsupported || 0) + ' with unsupported vote words'];
    };
    // The status read can fail (HTTP error) or come back without the database counts
    // (statusError) or without the slow publish-gate counts (publishPending); say which.
    var vaWhy = d.voteActionsError ? ' The status read failed (' + String(d.voteActionsError).slice(0, 120) + ').' : '';
    var vaExtra = [];
    if (va && Array.isArray(va.notes)) for (const note of va.notes) vaExtra.push(String(note));
    if (va && va.statusError) vaExtra.push('Bill and roll-call counts did not load this time (' + String(va.statusError).slice(0, 160) + '). The run status below is still current.');
    if (va && va.publishPending) vaExtra.push('Publish-gate counts were skipped on this read to keep it fast; they show on a later Refresh.');
    if (!va) add('vote-actions', 'Vote actions', { tone: 'yellow', status: 'Status unavailable.' + vaWhy, todo: 'Tap Refresh at the top of the Engines box. If it stays this way, tell PolitiDex Dev.' });
    else if (!lr) add('vote-actions', 'Vote actions', { tone: 'yellow', status: 'No run recorded yet.', todo: 'It runs every hour at :23. Check back after the next run.', numbers: vaNums, notes: vaExtra });
    else if (Array.isArray(lr.errors) && lr.errors.length) add('vote-actions', 'Vote actions', { tone: 'yellow', status: 'The last run had ' + lr.errors.length + ' error(s) (listed below). This is the hourly bill & vote actions job, not the voting-record ingest in Engine Health.', todo: 'A few errors are usually one bad bill page or roll call and are retried on later runs. If the same ones keep showing up, tell PolitiDex Dev.', last: lrAt, numbers: vaNums, notes: vaExtra.concat(vaRunNotes(lr)), details: { title: 'What the errors say', items: lr.errors.slice(0, 5).map(function (e) { return String(e).slice(0, 240); }), more: Math.max(0, lr.errors.length - 5) } });
    else if (lr.rateLimited) add('vote-actions', 'Vote actions', { tone: 'yellow', status: 'Congress.gov slowed us down (rate limited) last run.', todo: 'Nothing to do; it catches up on later runs.', last: lrAt, numbers: vaNums, notes: vaExtra });
    else if (ms(lrAt) != null && nowMs - ms(lrAt) > 3 * 3600000) add('vote-actions', 'Vote actions', { tone: 'yellow', status: 'Last run was ' + agoText(lrAt, nowMs) + ' (it runs hourly).', todo: 'If the next one does not show up, tell PolitiDex Dev.', last: lrAt, numbers: vaNums, notes: vaExtra });
    else add('vote-actions', 'Vote actions', { tone: 'green', status: 'Running fine — last run ' + (agoText(lrAt, nowMs) || 'recorded') + '.', last: lrAt, numbers: vaNums, notes: vaExtra });

    // Floor remarks (pull + scoring)
    if (!c) add('floor', 'Floor remarks', { tone: 'yellow', status: 'Status unavailable.' + (d.crecError ? ' The status read failed (' + String(d.crecError).slice(0, 120) + ').' : ''), todo: 'Tap Refresh at the top of the Engines box.' });
    else {
      var cr = Array.isArray(c.runs) ? c.runs : [], last = cr[0], sc = c.scoring;
      var errd = function (x) { return x && Array.isArray(x.errors) && x.errors.length > 0; };
      var ft = 'green', fs = '', ftodo = '';
      // Every pull run saves when it last checked govinfo. A clean "nothing new" check
      // newer than the last logged pull (those are not logged) clears an old error and
      // covers quiet days: it says so instead of warning.
      var ck = c.check || null, ckAt = ck ? ms(ck.at) : null, lastAt = last ? ms(last.ranAt) : null;
      var quiet = !!(ck && ck.ok && ck.upToDate && ckAt != null && nowMs - ckAt <= 60 * 60000 && (lastAt == null || ckAt > lastAt));
      if (quiet) { fs = 'Checked ' + agoText(ck.at, nowMs) + ', nothing new' + (ck.packageId ? ' (' + String(ck.packageId).replace(/^CREC-/, '') + ' is fully pulled)' : '') + '.'; }
      else if (!last) { ft = 'red'; fs = 'No pull recorded yet.'; ftodo = 'Tap Run now. If nothing shows up, tell PolitiDex Dev.'; }
      else if (cr.slice(0, 3).length >= 3 && cr.slice(0, 3).every(errd)) { ft = 'red'; fs = 'The last 3 pulls had errors.'; ftodo = 'Tap Run now once; if it errors again, tell PolitiDex Dev.'; }
      else if (errd(last)) { ft = 'yellow'; fs = 'The latest pull had errors (partly stored).'; ftodo = 'Usually clears on the next pull in 20 minutes.'; }
      else if (nowMs - (ms(last.ranAt) || 0) > 60 * 60000) { ft = 'yellow'; fs = 'Last pull was ' + agoText(last.ranAt, nowMs) + ' (it runs every 20 min).'; ftodo = 'Tap Run now.'; }
      if (ft === 'green' && sc && Number(sc.errors) > 0) { ft = 'yellow'; fs = 'The latest scoring pass had ' + sc.errors + ' error(s).'; ftodo = 'Usually one bad read; tell PolitiDex Dev if it repeats.'; }
      if (ft === 'green' && !quiet) fs = 'Running fine — last pull ' + agoText(last.ranAt, nowMs) + '.';
      add('floor', 'Floor remarks', { tone: ft, status: fs, todo: ftodo, last: quiet ? ck.at : last && last.ranAt,
        numbers: [{ label: 'Remarks stored last pull', value: last && storedOf(last) != null ? n(storedOf(last)) : null }, { label: 'Locker items in 24 h', value: fl ? n(fl.locker_promoted_24h) : null }],
        spark: { label: 'Remarks stored per pull', values: cr.slice(0, 12).reverse().map(function (x) { return Number(storedOf(x)) || 0; }) } });
    }

    // Money (FEC, trades, lobbying) and Bill provisions: run status from the summary's
    // engine_jobs (FEC run log, per-person columns, run records written by the jobs).
    var ej = s && s.engine_jobs ? s.engine_jobs : null;
    var PART_SWITCH = { fec: 'FEC_ENGINE_DISABLED', ptr: 'PTR_TRADES_DISABLED', lda: 'LDA_LOBBYING_DISABLED', aipac: 'AIPAC_FEC_DISABLED' };
    var partLine = function (p) { return p.label + ': ' + p.status.replace(/\.$/, ''); };
    if (ej && ej.money && Array.isArray(ej.money.parts)) {
      var live = ej.money.parts.filter(function (p) { return !(sw[PART_SWITCH[p.key]] && sw[PART_SWITCH[p.key]].on === false); });
      var mt = live.reduce(function (t, p) { return TONE[p.tone] && RANK[p.tone] > RANK[t] ? p.tone : t; }, 'green');
      var anyData = live.some(function (p) { return p.tone !== 'none'; });
      var needs = live.filter(function (p) { return p.tone === 'yellow' || p.tone === 'red'; });
      var mLast = live.map(function (p) { return p.last_run_at; }).filter(Boolean).sort().pop() || null;
      if (!live.length) add('money', 'Money', { tone: 'off', status: 'All the money jobs are switched off.', next: null, nextNote: 'FEC every 6 min · trades hourly · lobbying every 15 min · AIPAC filings daily' });
      else if (!anyData) add('money', 'Money', { tone: 'none', status: 'No run recorded yet — trades and lobbying write their first record on their next run.', next: null, nextNote: 'FEC every 6 min · trades hourly · lobbying every 15 min · AIPAC filings daily', notes: live.map(partLine) });
      else add('money', 'Money', { moneyProblems: needs, tone: mt, status: needs.length ? needs.map(partLine).join(' · ') : 'Running fine — FEC, trades, lobbying and AIPAC filings are all on schedule.', todo: needs.length ? 'Open Function logs in Netlify for the job named above; if it stays this way for an hour, tell PolitiDex Dev.' : '', last: mLast, next: null, nextNote: 'FEC every 6 min · trades hourly · lobbying every 15 min · AIPAC filings daily',
        notes: needs.length ? [] : live.filter(function (p) { return p.tone !== 'none'; }).map(function (p) { return p.label + ': ' + (p.last_good_at ? 'last good data ' + agoText(p.last_good_at, nowMs) : 'no good data yet'); }) });
    } else add('money', 'Money', { tone: 'none', status: s ? 'Run status unavailable right now.' : 'Status unavailable.', next: null, nextNote: 'FEC every 6 min · trades hourly · lobbying every 15 min · AIPAC filings daily' });
    var bj = ej && ej.bills;
    if (bj && TONE[bj.tone] && bj.tone !== 'none') add('bills', 'Bill provisions', { tone: bj.tone, status: bj.status, todo: bj.tone === 'green' ? '' : bj.tone === 'red' ? 'It has not worked for a while. Tell PolitiDex Dev.' : 'Usually clears on the next run (every 30 min). If it stays, tell PolitiDex Dev.', last: bj.last_run_at, offText: 'no new provisions are written.' });
    else add('bills', 'Bill provisions', { tone: 'none', status: bj && bj.status ? bj.status : 'No run recorded yet.', offText: 'no new provisions are written.' });
    // State legislature votes (Open States): run record + whether the key is set.
    var sv = ej && ej.state_votes;
    var svOff = sw.PDX_STATE_VOTES_ENABLED && sw.PDX_STATE_VOTES_ENABLED.on === false;
    var svC = (sv && sv.counts) || {};
    var svLimit = sv && sv.budget ? sv.budget.limit : (sw.PDX_STATE_VOTES_DAILY_REQUESTS ? sw.PDX_STATE_VOTES_DAILY_REQUESTS.number : null);
    var svGauge = svLimit ? { label: 'Open States requests today', unit: 'openstates', used: sv && sv.budget ? Number(sv.budget.used) || 0 : 0, limit: Number(svLimit) } : null;
    var svNums = [{ label: 'Legislators found', value: svC.legislators_found != null ? n(svC.legislators_found) : null }, { label: 'States visited', value: svC.states_visited != null ? n(svC.states_visited) + ' of 50' : null }, { label: 'Roll calls last run', value: svC.rolls != null ? n(svC.rolls) : null }];
    var svOffText = 'no state votes are pulled.' + (sv && sv.has_key === false ? ' Add OPENSTATES_API_KEY in Netlify (free key at open.pluralpolicy.com), redeploy, then turn it on here.' : ' Turn it on here when you are ready.');
    if (!sv) add('state-votes', 'State legislature votes', { tone: 'none', status: s ? 'Run status unavailable right now.' : 'Status unavailable.', gauges: [svGauge], offText: svOffText });
    else if (svOff) add('state-votes', 'State legislature votes', { tone: 'off', status: '', gauges: [svGauge], numbers: svNums, offText: svOffText });
    else add('state-votes', 'State legislature votes', { tone: sv.tone, status: sv.status, last: sv.last_run_at, numbers: svNums, gauges: [svGauge], offText: svOffText,
      todo: sv.has_key === false ? 'Add OPENSTATES_API_KEY in Netlify → Environment variables (free key from open.pluralpolicy.com/accounts/profile), then redeploy.' : sv.tone === 'red' ? 'Open Function logs for vote-actions-states-cron in Netlify; if it stays red, tell PolitiDex Dev.' : sv.tone === 'yellow' ? 'Usually clears on the next run (every 10 min). If it repeats, tell PolitiDex Dev.' : '' });
    if (h) add('health', 'Health check', { tone: h.error ? 'yellow' : 'green', status: h.error ? 'The health check could not run: ' + h.error : 'Checked — ' + fails.length + ' current problem(s) found.', todo: h.error ? 'Tap Run now.' : '' });
    else add('health', 'Health check', { tone: 'yellow', status: 'Engine health unavailable.', todo: 'Tap Run now, then Refresh.' });
    return out;
  }

  function banner(list) {
    var need = list.filter(function (c) { return (c.tone === 'yellow' || c.tone === 'red') && !c.acked; });
    var red = need.filter(function (c) { return c.tone === 'red'; }).length;
    var off = list.filter(function (c) { return c.tone === 'off'; });
    var acked = list.filter(function (c) { return c.acked; }).length;
    var tone = red ? 'red' : need.length ? 'yellow' : 'green';
    var label = need.length ? need.length + (need.length === 1 ? ' engine needs a look' : ' engines need a look') : 'All good — every engine is running';
    return { tone: tone, label: label, need: need.map(function (c) { return { key: c.key, label: c.label, tone: c.tone }; }), off: off.map(function (c) { return { key: c.key, label: c.label }; }), acked: acked };
  }

  // ── rendering ─────────────────────────────────────────────────────────────
  function dot(tone, size) { var t = TONE[tone] || TONE.none; size = size || 10; return '<span aria-hidden="true" style="display:inline-block;flex:none;width:' + size + 'px;height:' + size + 'px;border-radius:9999px;background:' + t.dot + ';' + (tone === 'red' || tone === 'yellow' ? 'box-shadow:0 0 8px ' + t.dot + ';' : '') + '"></span>'; }
  function spark(sp) {
    var v = sp.values.map(Number), mn = Math.min.apply(null, v), mx = Math.max.apply(null, v), w = 96, hgt = 22, rng = mx - mn || 1;
    var pts = v.map(function (y, i) { return (i * (w / (v.length - 1))).toFixed(1) + ',' + (hgt - 2 - ((y - mn) / rng) * (hgt - 4)).toFixed(1); }).join(' ');
    return '<div class="flex items-center gap-2 text-[11px] text-steel-400" data-eng-spark><svg width="' + w + '" height="' + hgt + '" viewBox="0 0 ' + w + ' ' + hgt + '" aria-hidden="true"><polyline fill="none" stroke="#d4a72c" stroke-width="1.5" points="' + pts + '"/></svg><span>' + esc(sp.label) + ' · now ' + n(v[v.length - 1]) + '</span></div>';
  }
  function gaugeTone(used, limit) { var p = limit > 0 ? used / limit : 0; return p >= 0.9 ? 'red' : p >= 0.7 ? 'yellow' : 'green'; }
  function gauge(g) {
    var p = g.limit > 0 ? Math.min(100, Math.round((g.used / g.limit) * 100)) : 0, t = TONE[gaugeTone(g.used, g.limit)];
    return '<div class="mt-2" data-eng-gauge="' + esc(g.unit) + '" data-tone="' + gaugeTone(g.used, g.limit) + '"><div class="flex justify-between text-[11px] text-steel-300 mb-1"><span>' + esc(g.label) + '</span><span class="font-condensed font-bold">' + n(g.used) + ' / ' + n(g.limit) + '</span></div>' +
      '<div class="w-full bg-navy-900 rounded-full h-2 overflow-hidden border border-white/5" role="meter" aria-label="' + esc(g.label) + '" aria-valuemin="0" aria-valuemax="' + g.limit + '" aria-valuenow="' + g.used + '"><div class="h-full rounded-full" style="width:' + p + '%;background:' + t.dot + ';"></div></div></div>';
  }
  function switchRow(z) {
    var lock = z.locked ? '<div class="text-[11px] text-gold-300 mt-1">🔒 Locked by a Netlify setting (<code>' + esc(z.name) + '</code>). To control it here, delete that variable in Netlify → Environment variables and redeploy.</div>' : '';
    var help = '<div class="text-[11px] text-steel-400 leading-snug">' + esc(z.help) + '</div>';
    if (z.kind === 'number') {
      var chips = (z.choices || []).map(function (v) {
        var on = Number(z.number) === v;
        return '<button type="button" class="px-3 py-1.5 rounded-full border text-xs font-condensed font-bold ' + (on ? 'border-gold-400 text-gold-300" style="background:rgba(212,167,44,.2)' : 'border-white/15 text-steel-300') + '" data-eng-set="' + esc(z.name) + '" data-value="' + v + '"' + (z.locked || on ? ' disabled' : '') + (on ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' + n(v) + (v === z.default ? ' (default)' : '') + '</button>';
      }).join('');
      var other = '<span class="inline-flex items-center gap-1"><input type="number" inputmode="numeric" min="' + z.min + '" max="' + z.max + '" placeholder="' + z.min + '–' + n(z.max) + '" class="w-24 bg-navy-900 border border-white/15 rounded px-2 py-1 text-xs text-white" data-eng-input="' + esc(z.name) + '"' + (z.locked ? ' disabled' : '') + '><button type="button" class="px-2 py-1.5 rounded border border-white/15 text-xs text-steel-300" data-eng-set-input="' + esc(z.name) + '"' + (z.locked ? ' disabled' : '') + '>Set</button></span>';
      return '<div class="py-2 border-t border-white/5" data-eng-switch="' + esc(z.name) + '" data-source="' + esc(z.source) + '"><div class="flex flex-wrap items-center justify-between gap-2"><span class="text-xs text-white font-semibold">' + esc(z.label) + ': <b data-eng-value>' + n(z.number) + '</b></span><span class="flex flex-wrap gap-1.5">' + chips + other + '</span></div>' + help + lock + '</div>';
    }
    var on = z.on !== false;
    return '<div class="py-2 border-t border-white/5" data-eng-switch="' + esc(z.name) + '" data-source="' + esc(z.source) + '"><div class="flex items-center justify-between gap-3"><span class="text-xs text-white font-semibold">' + esc(z.label) + '</span>' +
      '<button type="button" role="switch" aria-checked="' + on + '" aria-label="' + esc(z.label) + '" data-eng-toggle="' + esc(z.name) + '" class="relative flex-none" style="width:52px;height:30px;border-radius:9999px;border:1px solid rgba(255,255,255,0.15);background:' + (on ? '#16a34a' : '#334155') + ';' + (z.locked ? 'opacity:.5;' : '') + '"' + (z.locked ? ' disabled' : '') + '>' +
      '<span aria-hidden="true" style="position:absolute;top:3px;' + (on ? 'left:25px' : 'left:3px') + ';width:22px;height:22px;border-radius:9999px;background:#fff;transition:left .15s;"></span><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);">' + (on ? 'On' : 'Off') + '</span></button></div>' + help + lock + '</div>';
  }
  function cardHtml(c, nowMs) {
    var t = TONE[c.tone] || TONE.none;
    var last = agoText(c.last_run_at, nowMs), next = inText(c.next_run_at, nowMs) || c.next_note;
    var html = '<article id="engine-' + esc(c.key) + '" class="bg-navy-900/60 border rounded-xl p-3 md:p-4 min-w-0" style="border-color:' + (c.tone === 'red' && !c.acked ? 'rgba(239,68,68,.5)' : c.tone === 'yellow' && !c.acked ? 'rgba(234,179,8,.45)' : 'rgba(255,255,255,.06)') + ';scroll-margin-top:80px;" data-engine-card="' + esc(c.key) + '" data-tone="' + esc(c.tone) + '"' + (c.acked ? ' data-acked="true"' : '') + '>' +
      '<div class="flex items-start gap-2">' + dot(c.tone, 12) + '<div class="min-w-0 flex-1"><div class="flex flex-wrap items-baseline justify-between gap-2"><h5 class="font-condensed text-sm font-bold tracking-wide text-white">' + esc(c.label) + '</h5>' +
      '<span class="font-condensed text-[10px] font-bold tracking-widest uppercase ' + t.text + '" data-eng-word>' + esc(c.acked ? 'Acknowledged' : t.word) + '</span></div>' +
      '<p class="text-xs text-steel-300 leading-snug mt-0.5" data-eng-status>' + esc(c.status) + '</p>' +
      (c.todo && !c.acked ? '<p class="text-xs text-gold-300 leading-snug mt-1" data-eng-todo><b>What to do:</b> ' + esc(c.todo) + '</p>' : '') +
      (c.acked ? '<p class="text-[11px] text-steel-400 mt-1">Hidden from the banner until ' + esc(new Date(c.ack.until).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })) + '.</p>' : '') +
      (c.notes.length ? '<p class="text-[11px] text-steel-400 mt-1">' + c.notes.map(esc).join(' · ') + '</p>' : '') +
      (c.details && c.details.items && c.details.items.length ? '<details class="mt-2" open data-eng-details><summary class="text-[11px] text-gold-300 cursor-pointer">' + esc(c.details.title) + '</summary><ul class="mt-1 space-y-1">' + c.details.items.map(function (t) { return '<li class="text-[11px] text-steel-300 leading-snug break-words">' + esc(t) + '</li>'; }).join('') + '</ul>' + (c.details.more ? '<p class="text-[11px] text-steel-500 mt-1">+ ' + esc(c.details.more) + ' more in the Netlify log for vote-actions-cron.</p>' : '') + '</details>' : '') + '</div></div>';
    html += '<div class="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-steel-400 mt-2" data-eng-times>' + (last ? '<span>Last run: <b class="text-steel-300">' + esc(last) + '</b></span>' : '') + (next ? '<span>Next run: <b class="text-steel-300">' + esc(next) + '</b></span>' : '') + '</div>';
    if (c.numbers.length) html += '<div class="grid grid-cols-3 gap-1.5 mt-2" data-eng-numbers>' + c.numbers.map(function (k) { return '<div class="bg-navy-900 rounded px-2 py-1 min-w-0"><div class="text-[9px] uppercase tracking-wider text-steel-500 leading-tight">' + esc(k.label) + '</div><div class="text-sm text-white font-display leading-tight">' + esc(k.value) + '</div></div>'; }).join('') + '</div>';
    if (c.spark) html += '<div class="mt-2">' + spark(c.spark) + '</div>';
    html += c.gauges.map(gauge).join('');
    if (c.switches.length) html += '<div class="mt-2">' + c.switches.map(switchRow).join('') + '</div>';
    var btns = '';
    if (c.run_now && c.run_now.available) {
      var why = c.run_now.paused ? 'Turn the engine on first' : !c.run_now.ready ? 'Started recently — wait ' + Math.max(1, Math.ceil((c.run_now.wait_ms || 0) / 60000)) + ' min' : '';
      btns += '<button type="button" class="px-3 py-2 rounded-full border border-gold-500/50 text-gold-300 text-xs font-condensed font-bold tracking-widest uppercase" data-eng-run="' + esc(c.key) + '"' + (why ? ' disabled title="' + esc(why) + '"' : '') + '>▶ Run now</button>' + (why ? '<span class="text-[11px] text-steel-500">' + esc(why) + '</span>' : '') +
        (c.run_now.last ? '<span class="text-[11px] text-steel-500">Last manual run ' + esc(agoText(c.run_now.last.at, nowMs)) + (c.run_now.last.result ? ' — ' + esc(c.run_now.last.result) : '') + '</span>' : '');
    }
    if ((c.tone === 'yellow' || c.tone === 'red') && !c.acked) btns += '<button type="button" class="px-3 py-2 rounded-full border border-white/15 text-steel-300 text-xs" data-eng-ack="' + esc(c.key) + '">✓ Got it — hide for 24 h</button>';
    if (c.acked) btns += '<button type="button" class="px-3 py-2 rounded-full border border-white/15 text-steel-300 text-xs" data-eng-unack="' + esc(c.key) + '">Show warning again</button>';
    if (btns) html += '<div class="flex flex-wrap items-center gap-2 mt-3">' + btns + '</div>';
    return html + '</article>';
  }
  function logHtml(eng, nowMs) {
    var log = (eng && eng.log) || [];
    var seen = {};
    var items = log.slice(0, 30).map(function (e) {
      var who = e.by ? esc(String(e.by).split('@')[0]) : 'someone';
      var when = esc(agoText(e.at, nowMs) || e.at);
      if (e.type === 'switch') {
        var latest = !seen[e.name]; seen[e.name] = true;
        var sw = switchMap(eng)[e.name];
        var undo = latest && sw && !sw.locked ? '<button type="button" class="ml-2 px-2 py-1 rounded border border-white/15 text-[11px] text-gold-300" data-eng-undo="' + esc(e.name) + '" data-value="' + esc(e.old == null ? '' : e.old) + '">Undo</button>' : '';
        return '<li class="py-1.5 border-t border-white/5" data-eng-log="switch"><b class="text-white">' + esc(e.label || e.name) + '</b>: ' + esc(e.old_effective) + ' → <b>' + esc(e.new_effective) + '</b> <span class="text-steel-500">· ' + who + ' · ' + when + '</span>' + undo + '</li>';
      }
      var what = e.type === 'run' ? 'Run now: ' : e.type === 'ack' ? 'Warning hidden for 24 h: ' : 'Warning shown again: ';
      return '<li class="py-1.5 border-t border-white/5" data-eng-log="' + esc(e.type) + '">' + what + '<b class="text-white">' + esc(e.engine) + '</b> <span class="text-steel-500">· ' + who + ' · ' + when + '</span></li>';
    });
    return '<details class="bg-navy-900/60 border border-white/5 rounded-lg px-3 py-2" data-eng-changes><summary class="cursor-pointer font-condensed text-xs font-bold tracking-widest uppercase text-steel-300 py-1">What changed (' + log.length + ')</summary>' +
      (items.length ? '<ul class="text-xs text-steel-300 mt-1">' + items.join('') + '</ul>' : '<p class="text-xs text-steel-500 py-1">No switch flips yet.</p>') + '</details>';
  }
  function render(d, nowMs) {
    nowMs = nowMs || Date.now();
    var list = cards(d, nowMs), b = banner(list), t = TONE[b.tone];
    var html = '<div class="rounded-xl px-3 py-3 mb-3 border" style="background:rgba(8,15,35,.7);border-color:' + t.dot + '55;" data-eng-banner data-tone="' + b.tone + '">' +
      '<div class="flex items-center gap-2 font-condensed text-sm font-bold tracking-wide ' + t.text + '">' + dot(b.tone, 12) + '<span data-eng-banner-label>' + esc(b.label) + '</span></div>' +
      (b.need.length ? '<div class="flex flex-wrap gap-1.5 mt-2">' + b.need.map(function (x) { return '<a href="#engine-' + esc(x.key) + '" class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-white/10 text-xs text-white" data-eng-jump="' + esc(x.key) + '">' + dot(x.tone, 7) + esc(x.label) + ' ↓</a>'; }).join('') + '</div>' : '') +
      ((b.off.length || b.acked) ? '<p class="text-[11px] text-steel-400 mt-2">' + (b.off.length ? 'Switched off: ' + b.off.map(function (x) { return esc(x.label); }).join(', ') + '. ' : '') + (b.acked ? b.acked + ' warning(s) hidden for now.' : '') + '</p>' : '') + '</div>';
    if (d && d.enginesError) html += '<p class="text-xs text-gold-300 mb-2">Switches could not be loaded (' + esc(d.enginesError) + ') — lights still show, but flipping is off until Refresh works.</p>';
    html += '<p class="text-xs mb-2" data-eng-msg aria-live="polite"></p>';
    // The change log sits right under the banner (collapsed) so Undo is one tap away.
    html += logHtml(d && d.engines, nowMs);
    html += '<div class="grid grid-cols-1 md:grid-cols-2 gap-2 mt-3">' + list.map(function (c) { return cardHtml(c, nowMs); }).join('') + '</div>';
    return html;
  }

  // ── actions ───────────────────────────────────────────────────────────────
  var current = null;
  var doc = typeof document !== 'undefined' ? document : null;
  function box() { return doc && doc.getElementById ? doc.getElementById('engines-dash') : null; }
  function paint() {
    var b = box();
    if (b && current) {
      b.innerHTML = render(current);
      if (root && root.pdxAdminLayout) root.pdxAdminLayout.report('engines', current);
    }
  }
  function msg(text, bad) { var b = box(); var m = b && b.querySelector ? b.querySelector('[data-eng-msg]') : null; if (m) { m.textContent = text; m.className = 'text-xs mb-2 ' + (bad ? 'text-red-300' : 'text-green-200'); } }
  function post(payload) {
    var user = typeof auth !== 'undefined' && auth ? auth.currentUser : null;
    if (!user) return Promise.resolve(msg('Sign in as the curator first.', true));
    msg('Saving…');
    return Promise.resolve(user.getIdToken()).then(function (token) {
      return fetch(ENGINES_API, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(payload), cache: 'no-store' });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        if (j && j.switches && current) { current.engines = j; current.enginesError = null; }
        paint();
        if (!res.ok && res.status !== 202) msg(j && j.error ? j.error : 'HTTP ' + res.status, true);
        else msg(payload.action === 'run' ? 'Started — it can take a few minutes. Tap Refresh to see the result.' : payload.action === 'ack' ? 'Hidden for 24 hours.' : 'Saved — takes effect on the next run.');
        return j;
      });
    }).catch(function (e) { msg('Could not save — ' + ((e && e.message) || e), true); });
  }
  function confirmOff(name) {
    var z = current && switchMap(current.engines)[name];
    var label = z ? z.label : name;
    var c = typeof confirm === 'function' ? confirm : function () { return true; };
    return c('Turn off "' + label + '"?\n\n' + (z && z.danger ? 'New stances will stop going live until you turn this back on.\n\n' : '') + 'It stops on its next run and stays off until you turn it back on here.');
  }
  function onClick(ev) {
    var el = ev.target && ev.target.closest ? ev.target.closest('button,a') : null;
    if (!el || el.disabled) return;
    var a = function (k) { return el.getAttribute(k); };
    if (a('data-eng-toggle')) {
      var name = a('data-eng-toggle'), z = switchMap(current.engines)[name];
      if (!z) return;
      var turningOff = z.on !== false;
      if (turningOff && !confirmOff(name)) return;
      // A default-off lane: on = "1", off = back to the default.
      if (z.kind === 'enable') return post(turningOff ? { action: 'clear', name: name } : { action: 'set', name: name, value: '1' });
      if (z.kind === 'promo') return post(turningOff ? { action: 'set', name: name, value: 'false' } : { action: 'clear', name: name });
      return post(turningOff ? { action: 'set', name: name, value: '1' } : { action: 'clear', name: name });
    }
    if (a('data-eng-set')) {
      var nm = a('data-eng-set'), zz = switchMap(current.engines)[nm], v = a('data-value');
      return post(zz && Number(v) === zz.default ? { action: 'clear', name: nm } : { action: 'set', name: nm, value: v });
    }
    if (a('data-eng-set-input')) {
      var n2 = a('data-eng-set-input'), inp = box().querySelector('[data-eng-input="' + n2 + '"]');
      if (!inp || !inp.value) return msg('Type a number first.', true);
      return post({ action: 'set', name: n2, value: String(inp.value).trim() });
    }
    if (a('data-eng-undo')) { var uv = a('data-value'); return post(uv ? { action: 'set', name: a('data-eng-undo'), value: uv } : { action: 'clear', name: a('data-eng-undo') }); }
    if (a('data-eng-ack')) return post({ action: 'ack', engine: a('data-eng-ack') });
    if (a('data-eng-unack')) return post({ action: 'unack', engine: a('data-eng-unack') });
    if (a('data-eng-run')) {
      var key = a('data-eng-run');
      var ok = typeof confirm === 'function' ? confirm('Start "' + key + '" now? It runs the same job as its schedule, with the same limits.') : true;
      if (ok) return post({ action: 'run', engine: key });
    }
  }
  function mount(data) {
    current = data;
    var b = box();
    if (!b) return;
    if (!b.__engBound && b.addEventListener) { b.addEventListener('click', onClick); b.__engBound = true; }
    paint();
  }

  // The Refresh button in the Engines header reloads the same data the System
  // summary loads (one load feeds both), so "Tap Refresh" on a card has a button right there.
  function refresh() {
    var ss = root && root.pdxSystemSummary;
    if (ss && typeof ss.load === 'function') return ss.load();
    return null;
  }
  var api = { cards: cards, banner: banner, render: render, mount: mount, post: post, refresh: refresh, ENGINES_API: ENGINES_API, _onClick: onClick, _current: function () { return current; } };
  if (root) root.pdxEngines = api;
  var rb = typeof document !== 'undefined' && document.getElementById ? document.getElementById('engines-refresh') : null;
  if (rb && rb.addEventListener) rb.addEventListener('click', function () { refresh(); });
})(typeof window !== 'undefined' ? window : null);
