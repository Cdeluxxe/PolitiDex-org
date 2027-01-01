/* ─────────────────────────────────────────────────────────────────────────────
   admin-system-summary.js — the "System summary" card at the top of the
   curator tools on /admin. Mounted only with the admin template (curator
   only). A compact, live overview of how much data the generators have
   produced and how good it is. Reads, with the curator's Firebase ID token:
     /api/admin/system-summary   roster coverage, Evidence Locker, stances,
                                 campaign-pages lane, floor-remarks scoring
     /api/admin/vote-actions     bills / roll calls and the last ingest run
     /api/admin/vr-health        current generator failures and stale runs
     /api/admin/crec-floor       floor-remarks pulls and the stance-scoring pass
   The last two are optional: if one fails, the rest of the card still shows.
   It also reads /api/admin/engines and hands everything to the Engines
   dashboard (admin-engines.js), which renders above this card.
   Below the 24-hour numbers, a collapsible "Since launch" block gives each
   generator its lifetime totals and one efficiency line, derived from the same
   four responses (no extra request, no new counter).
   Display only: it never triggers a run, a scoring pass or a write.
   ───────────────────────────────────────────────────────────────────────────── */
(function (root) {
  var API = '/api/admin/system-summary';
  var VOTE_API = '/api/admin/vote-actions';
  var HEALTH_API = '/api/admin/vr-health';
  var CREC_API = '/api/admin/crec-floor';
  // Engines dashboard (admin-engines.js): switch states, schedules, change log.
  var ENGINES_API = '/api/admin/engines';
  // Normal windows for the 20-minute floor-remarks jobs: three missed runs.
  var CREC_PULL_WINDOW_MS = 60 * 60000;
  var SCORE_LAG_MS = 60 * 60000;
  var RANK = { green: 0, yellow: 1, red: 2 };
  var TONE = {
    green: { dot: '#22c55e', text: 'text-green-200' },
    yellow: { dot: '#eab308', text: 'text-gold-300' },
    red: { dot: '#ef4444', text: 'text-crimson-200' },
    off: { dot: '#64748b', text: 'text-steel-300' },
    none: { dot: '#475569', text: 'text-steel-400' }
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function n(x) {
    if (x == null || x === '' || !isFinite(Number(x))) return '—';
    return Number(x).toLocaleString('en-US');
  }
  function ago(iso, nowMs) {
    if (!iso) return '—';
    var t = new Date(iso).getTime();
    if (isNaN(t)) return esc(iso);
    var m = Math.max(0, Math.round(((nowMs || Date.now()) - t) / 60000));
    var s = m < 1 ? 'just now' : m < 120 ? m + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago';
    return '<time datetime="' + esc(iso) + '" title="' + esc(new Date(t).toLocaleString()) + '">' + s + '</time>';
  }
  function pctText(p) { return p == null ? '—' : p + '%'; }

  function tile(label, value, sub, key) {
    return '<div class="bg-navy-900/60 border border-white/5 rounded-lg px-3 py-2 min-w-0" data-sys="' + esc(key) + '">' +
      '<div class="font-condensed text-[10px] font-700 tracking-widest uppercase text-steel-500 truncate">' + esc(label) + '</div>' +
      '<div class="font-display text-xl md:text-2xl text-white leading-tight" data-sys-value>' + value + '</div>' +
      (sub ? '<div class="text-[11px] text-steel-400 leading-snug">' + sub + '</div>' : '') + '</div>';
  }
  function group(title, tiles) {
    return '<div class="mb-4"><h5 class="font-condensed text-[11px] font-700 tracking-widest uppercase text-steel-400 mb-2">' + esc(title) + '</h5>' +
      '<div class="grid grid-cols-2 lg:grid-cols-4 gap-2">' + tiles.join('') + '</div></div>';
  }
  function meter(label, p, key, caption) {
    var w = p == null ? 0 : Math.max(0, Math.min(100, p));
    return '<div data-sys="' + esc(key) + '"><div class="flex justify-between text-xs text-steel-200 mb-1"><span>' + esc(label) + '</span>' +
      '<span class="font-condensed font-700" data-sys-value>' + pctText(p) + '</span></div>' +
      '<div class="w-full bg-navy-950 rounded-full h-2 overflow-hidden border border-white/5" role="meter" aria-label="' + esc(label) + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + w + '">' +
      '<div class="h-full rounded-full" style="width:' + w + '%;background:#d4a72c;"></div></div>' +
      (caption ? '<div class="text-[11px] leading-snug mt-1">' + caption + '</div>' : '') + '</div>';
  }
  // Weekly coverage change from quality.weekly_growth (null → a quiet "not enough history yet").
  function growthLine(current, g, key) {
    if (current == null) return '';
    var attr = ' data-sys-growth="' + esc(key) + '"';
    if (!g || !g.label) return '<div class="text-steel-500"' + attr + '>not enough history yet</div>';
    return '<div class="text-steel-400"' + attr + '>' + esc(g.label) + '</div>';
  }
  function unavailable() { return '<span class="text-steel-500 text-sm">unavailable</span>'; }

  // ── Engines status ───────────────────────────────────────────────────────
  // One badge over four generators, from the status the Engine Health block
  // already reads (no new checks):
  //   campaign pages   the lane's own green / yellow / red (campaign-pages health)
  //   voting record    vr-health failures for the ingest job + last successful run
  //   floor remarks    the latest Congressional Record pulls (crec-floor runs)
  //   stance scoring   the latest floor-remarks scoring + promotion pass
  // Green: all four had a recent success. Yellow: something stale, partial or
  // missing a recent success (or its status could not be read), or quality.stale
  // is non-empty (a 'Data freshness' entry is added then). Red: failing
  // or no recorded run.
  function worst(a, b) { return RANK[b] > RANK[a] ? b : a; }
  // /api/admin/crec-floor rows use camelCase (remarksStored); older fixtures used remarks_stored.
  function stored(x) { var v = x && (x.remarksStored != null ? x.remarksStored : x.remarks_stored); return Number(v) || 0; }
  // One source of truth: when the engines dashboard (admin-engines.js) is loaded,
  // the badge's count and list ARE the dashboard banner's (same cards, same
  // acknowledgements), so the two can never disagree. The older four-generator
  // check below is only the fallback when that script is not on the page.
  function engineStatus(d, nowMs) {
    var pe = root && root.pdxEngines;
    if (pe && typeof pe.cards === 'function' && typeof pe.banner === 'function') {
      var list = pe.cards(d || {}, nowMs || Date.now());
      var b = pe.banner(list);
      return {
        tone: b.tone, label: b.label, source: 'engines',
        engines: list.map(function (c) { return { key: c.key, label: c.label, tone: c.acked ? 'green' : c.tone, reason: c.acked ? 'acknowledged — ' + c.status : c.status }; })
      };
    }
    return legacyEngineStatus(d, nowMs);
  }
  function legacyEngineStatus(d, nowMs) {
    d = d || {};
    nowMs = nowMs || Date.now();
    var engines = [];
    var add = function (key, label, tone, reason) { engines.push({ key: key, label: label, tone: tone, reason: reason || '' }); };
    var age = function (iso) { var t = new Date(iso || '').getTime(); return isNaN(t) ? Infinity : nowMs - t; };

    // Official & campaign pages lane
    var cp = d.summary && d.summary.quality ? d.summary.quality.campaign_pages_health : null;
    if (cp && TONE[cp.tone]) add('campaign', 'Official & campaign pages', cp.tone, cp.tone === 'green' ? cp.label : (cp.reasons && cp.reasons[0]) || cp.label);
    else add('campaign', 'Official & campaign pages', d.summary ? 'red' : 'yellow', d.summary ? 'no lane run recorded' : 'status unavailable');

    // Voting-record ingest
    var h = d.vrHealth && d.vrHealth.health;
    if (!h) add('vr', 'Voting record', 'yellow', 'engine health unavailable');
    else {
      var tone = 'green', why = '';
      var fs = (Array.isArray(h.failures) ? h.failures : []).filter(function (f) { return f && /^vr-ingest/.test(String(f.job || '')); });
      fs.forEach(function (f) {
        // run_missing with a `since` is a late run (stale); without one, none was ever recorded.
        var t = f.kind === 'run_missing' ? (f.since ? 'yellow' : 'red') : f.severity === 'warning' ? 'yellow' : 'red';
        if (RANK[t] > RANK[tone] || !why) why = f.message || f.kind || 'failure';
        tone = worst(tone, t);
      });
      var r = (h.lastSuccessfulRuns || {})['vr-ingest-cron'] || {};
      if (!r.lastSuccessAt && !r.lastRunAt) { tone = 'red'; why = why || 'no ingest run recorded'; }
      else if (!r.lastSuccessAt) { tone = worst(tone, 'red'); why = why || 'no successful ingest run recorded'; }
      else if (r.lastRunAt && r.lastRunAt > r.lastSuccessAt) { tone = worst(tone, 'yellow'); why = why || 'most recent run did not succeed'; }
      add('vr', 'Voting record', tone, why || 'last success ' + new Date(r.lastSuccessAt).toLocaleString());
    }

    // Data freshness: yellow lines already listed under Generator problems.
    // A non-empty quality.stale list also turns this badge yellow.
    var stale = d.summary && d.summary.quality && Array.isArray(d.summary.quality.stale) ? d.summary.quality.stale : [];
    if (stale.length) {
      add('freshness', 'Data freshness', 'yellow', stale[0] + (stale.length > 1 ? ' (+' + (stale.length - 1) + ' more)' : ''));
    }

    // Floor remarks pull + stance scoring (both from /api/admin/crec-floor)
    var c = d.crec;
    if (!c) {
      add('floor', 'Floor remarks', 'yellow', 'status unavailable');
      add('scoring', 'Stance scoring', 'yellow', 'status unavailable');
    } else {
      var runs = Array.isArray(c.runs) ? c.runs : [];
      var last = runs[0];
      var errd = function (x) { return x && Array.isArray(x.errors) && x.errors.length > 0; };
      if (!last) add('floor', 'Floor remarks', 'red', 'no pull recorded');
      else if (runs.slice(0, 3).length >= 3 && runs.slice(0, 3).every(errd)) add('floor', 'Floor remarks', 'red', 'last 3 pulls had errors');
      else if (errd(last)) add('floor', 'Floor remarks', 'yellow', 'latest pull had errors (partial)');
      else if (age(last.ranAt) > CREC_PULL_WINDOW_MS) add('floor', 'Floor remarks', 'yellow', 'last pull ' + Math.round(age(last.ranAt) / 60000) + ' min ago (runs every 30 min)');
      else add('floor', 'Floor remarks', 'green', 'pulled ' + Math.round(age(last.ranAt) / 60000) + ' min ago');

      var sc = c.scoring;
      if (!sc) add('scoring', 'Stance scoring', 'red', 'no scoring pass recorded');
      else if (Number(sc.errors) > 0 && !(Number(sc.scored) > 0)) add('scoring', 'Stance scoring', 'red', 'latest pass failed (' + sc.errors + ' error(s), nothing scored)');
      else if (Number(sc.errors) > 0 || Number(sc.promoteErrors) > 0) add('scoring', 'Stance scoring', 'yellow', 'latest pass had ' + (Number(sc.errors) || 0) + ' scorer / ' + (Number(sc.promoteErrors) || 0) + ' promotion error(s)');
      else {
        // The pass records a time only when it had remarks to read, so it is
        // behind only when a pull stored remarks well after it.
        var scT = new Date(sc.ranAt || '').getTime();
        var behind = runs.some(function (x) { return stored(x) > 0 && new Date(x.ranAt).getTime() - (isNaN(scT) ? 0 : scT) > SCORE_LAG_MS; });
        if (behind) add('scoring', 'Stance scoring', 'yellow', 'new floor remarks stored since the last scoring pass');
        else add('scoring', 'Stance scoring', 'green', sc.ranAt ? 'last pass ' + new Date(sc.ranAt).toLocaleString() : 'up to date');
      }
    }

    var tone = engines.reduce(function (t, e) { return worst(t, e.tone); }, 'green');
    var bad = engines.filter(function (e) { return e.tone !== 'green'; }).length;
    var label = tone === 'green' ? 'All engines running' : tone === 'yellow' ? bad + ' engine(s) need a look' : engines.filter(function (e) { return e.tone === 'red'; }).length + ' engine(s) failing';
    return { tone: tone, label: label, engines: engines };
  }

  function engineBadge(es) {
    var t = TONE[es.tone];
    return '<div class="flex flex-wrap items-center gap-2 mb-4 bg-navy-900/60 border border-white/5 rounded-lg px-3 py-2" data-sys="engines" data-tone="' + esc(es.tone) + '">' +
      '<span class="flex items-center gap-2 font-condensed text-xs font-700 tracking-widest uppercase ' + t.text + '">' +
      '<span aria-hidden="true" style="width:10px;height:10px;border-radius:9999px;background:' + t.dot + ';box-shadow:0 0 8px ' + t.dot + ';"></span>' +
      '<span data-sys-value>' + esc(es.label) + '</span></span>' +
      es.engines.map(function (e) {
        var et = TONE[e.tone];
        return '<span class="flex items-center gap-1 text-[11px] text-steel-300" data-engine="' + esc(e.key) + '" data-tone="' + esc(e.tone) + '" title="' + esc(e.reason) + '">' +
          '<span aria-hidden="true" style="width:7px;height:7px;border-radius:9999px;background:' + et.dot + ';"></span>' + esc(e.label) +
          '<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;"> — ' + esc(e.tone) + (e.reason ? ': ' + esc(e.reason) : '') + '</span></span>';
      }).join('') +
      '<a href="#vr-health" class="text-[11px] underline text-gold-300 hover:text-gold-200 ml-auto">Engine Health ↓</a></div>';
  }

  /** Generator problems: failures from vr-health, a red / yellow campaign lane, a failed vote-actions run, stale counts. */
  function problems(d) {
    var out = [];
    var s = d.summary || {};
    var q = s.quality || {};
    var h = d.vrHealth && d.vrHealth.health;
    if (h) {
      var fs = Array.isArray(h.failures) ? h.failures : [];
      if (fs.length) out.push({ tone: 'red', text: fs.length + ' current voting-record / executive-action failure(s)' });
      var runs = h.lastSuccessfulRuns || {};
      Object.keys(runs).forEach(function (job) {
        var r = runs[job] || {};
        if (r.lastRunAt && r.lastSuccessAt && r.lastRunAt > r.lastSuccessAt) out.push({ tone: 'yellow', text: job + ': most recent run did not succeed' });
      });
      if (h.error) out.push({ tone: 'yellow', text: 'Engine health check: ' + h.error });
    } else if (d.vrHealthError) out.push({ tone: 'yellow', text: 'Engine health unavailable (' + d.vrHealthError + ')' });
    var cp = q.campaign_pages_health;
    if (cp && cp.tone && cp.tone !== 'green') out.push({ tone: cp.tone, text: 'Campaign-pages lane: ' + cp.label });
    var lr = d.voteActions && d.voteActions.lastRun;
    if (lr && Array.isArray(lr.errors) && lr.errors.length) out.push({ tone: 'yellow', text: 'Vote-actions ingest (hourly bill & vote actions job, separate from the voting-record ingest): ' + lr.errors.length + ' error(s) in the last run. First: ' + String(lr.errors[0]).slice(0, 160) });
    if (lr && lr.rateLimited) out.push({ tone: 'yellow', text: 'Vote-actions ingest was rate limited in the last run' });
    (Array.isArray(q.stale) ? q.stale : []).forEach(function (x) { out.push({ tone: 'yellow', text: x }); });
    return out;
  }

  // ── Since launch: lifetime totals + one efficiency line per generator ──
  // Everything here is read from fields the four responses already carry:
  //   campaign pages   the lane ledger (every pair it has recorded) + its kept run summaries
  //   voting record    vote-actions table counts + vr-health's recent failure onsets
  //   floor remarks    one aggregate over the stored remarks + the latest pulls (crec-floor runs)
  //   stance scoring   the Locker baseline counts, active stance rows, the latest scoring pass
  var WEEK_MS = 7 * 24 * 3600000;
  var FAILURE_LOG_SHOWN = 10; // vr-health returns the newest 10 failure onsets
  function rate(a, b) { return b > 0 ? Math.round(a / b * 100) + '%' : '—'; }
  function per(a, b) { return b > 0 ? (Math.round(a / b * 10) / 10).toLocaleString('en-US') : '0'; }
  function failuresInWeek(d, re, nowMs) {
    var h = d.vrHealth && d.vrHealth.health;
    if (!h || !Array.isArray(h.recentFailures)) return null;
    var list = h.recentFailures.filter(function (f) {
      if (!f || !re.test(String(f.job || ''))) return false;
      var t = new Date(f.firstDetectedAt || f.detectedAt || f.since || '').getTime();
      return !isNaN(t) && nowMs - t <= WEEK_MS;
    });
    return { n: list.length, capped: h.recentFailures.length >= FAILURE_LOG_SHOWN && list.length === h.recentFailures.length };
  }

  function lifetime(d, nowMs) {
    d = d || {};
    nowMs = nowMs || Date.now();
    var s = d.summary || {};
    var r = s.roster || {}, L = s.locker, st = s.stances, cp = s.campaign_pages, ft = s.floor_remarks_totals;
    var va = d.voteActions || null, c = d.crec || null;
    var rows = [];

    // Official & campaign pages
    var rr = cp && cp.recent_runs;
    rows.push({ key: 'campaign', label: 'Official & campaign pages', totals: [
      ['cp-pages', 'pages pulled', cp ? cp.pages_pulled_total : null],
      ['cp-scored', 'pages scored', cp ? cp.pages_scored_total : null],
      ['cp-locker', 'Locker items written', cp ? cp.locker_written_total : null],
      ['cp-politicians', 'politicians with a page', cp ? cp.ledger_politicians : null]
    ], efficiency: !rr ? 'no run summaries recorded'
      : !rr.runs ? 'no runs recorded'
      : rr.ok + ' of ' + rr.runs + ' recent runs succeeded (' + rate(rr.ok, rr.runs) + ')' +
        (rr.failed ? ' · ' + rr.failed + ' failed' : '') +
        ' · ' + per(rr.pages_pulled, rr.ok + rr.partial) + ' pages and ' + per(rr.locker_writes, rr.ok + rr.partial) + ' Locker writes per successful run' });

    // Voting record & bills
    var vf = failuresInWeek(d, /^vr-ingest/, nowMs);
    var lr = va && va.lastRun;
    rows.push({ key: 'vr', label: 'Voting record & bills', totals: [
      ['vr-politicians', 'politicians with vote data', r.with_formal_record],
      ['vr-bills', 'bills', va && va.bills ? va.bills.bills : null],
      ['vr-rollcalls', 'roll calls', va && va.votes ? va.votes.roll_calls : null],
      ['vr-votes', 'member votes', va && va.votes ? va.votes.votes : null]
    ], efficiency: (vf ? vf.n + (vf.capped ? '+' : '') + ' failure(s) in last 7 days' : 'failure history unavailable') +
      (lr ? ' · last run ' + n(lr.done) + ' roll call(s), ' + n(lr.votesInserted) + ' votes added' + (Array.isArray(lr.errors) && lr.errors.length ? ', ' + lr.errors.length + ' error(s)' : '') : '') });

    // Floor remarks
    var runs = c && Array.isArray(c.runs) ? c.runs : null;
    var floorEff = 'pull history unavailable';
    if (runs) {
      var clean = runs.filter(function (x) { return x && !(Array.isArray(x.errors) && x.errors.length); });
      var storedTotal = clean.reduce(function (a, x) { return a + stored(x); }, 0);
      floorEff = !runs.length ? 'no pulls recorded'
        : clean.length + ' of ' + runs.length + ' recent pulls clean (' + rate(clean.length, runs.length) + ') · ' + per(storedTotal, clean.length) + ' remarks stored per clean pull';
    }
    rows.push({ key: 'floor', label: 'Floor remarks', totals: [
      ['floor-remarks', 'remarks stored', ft ? ft.remarks : null],
      ['floor-matched', 'matched to a politician', ft ? ft.matched : null],
      ['floor-politicians', 'politicians quoted', ft ? ft.politicians : null],
      ['floor-days', 'Record days', ft ? ft.record_days : null]
    ], efficiency: floorEff });

    // Stance scoring & the Locker
    var sc = c && c.scoring;
    rows.push({ key: 'scoring', label: 'Stance scoring & Locker', totals: [
      ['st-locker', 'Locker items', L ? L.total : null],
      ['st-locker-politicians', 'politicians with Locker items', L ? L.politicians : null],
      ['st-pairs', 'scored pairs', st ? st.pairs : null],
      ['st-politicians', 'politicians with a stance', st ? st.politicians : null]
    ], efficiency: !sc ? (c ? 'no scoring pass recorded' : 'scoring status unavailable')
      : 'latest pass: ' + n(sc.clear) + ' of ' + n(sc.scored) + ' reads clear (' + rate(Number(sc.clear) || 0, Number(sc.scored) || 0) + ') · ' +
        n(sc.promoted || 0) + ' promoted · ' + ((Number(sc.errors) || 0) + (Number(sc.promoteErrors) || 0)) + ' error(s)' });
    return rows;
  }

  function lifetimeBlock(rows, open) {
    return '<details id="sys-lifetime" data-sys="lifetime" class="mt-4 bg-navy-900/40 border border-white/5 rounded-lg px-3 py-2"' + (open ? ' open' : '') + '>' +
      '<summary class="cursor-pointer font-condensed text-[11px] font-700 tracking-widest uppercase text-steel-400">Since launch · lifetime totals &amp; efficiency</summary>' +
      '<div class="mt-2 divide-y divide-white/5">' + rows.map(function (row) {
        return '<div class="py-2" data-life-row="' + esc(row.key) + '">' +
          '<div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">' +
          '<span class="font-condensed text-xs font-700 tracking-wider uppercase text-white w-full sm:w-48">' + esc(row.label) + '</span>' +
          row.totals.map(function (t) {
            return '<span class="text-xs text-steel-300"><span class="font-display text-base text-white" data-life="' + esc(t[0]) + '">' + n(t[2]) + '</span> ' + esc(t[1]) + '</span>';
          }).join('') + '</div>' +
          '<div class="text-[11px] text-steel-400 mt-1" data-life-eff="' + esc(row.key) + '">' + esc(row.efficiency) + '</div></div>';
      }).join('') + '</div></details>';
  }

  // Locker writes in the last 24 h from the two lanes that record them per day.
  function written24(cp, fl) {
    var a = cp && cp.locker_written_24h != null ? Number(cp.locker_written_24h) : null;
    var b = fl ? Number(fl.locker_promoted_24h) || 0 : null;
    if (a == null && b == null) return '—';
    return n((a || 0) + (b || 0)) + (fl && fl.locker_promoted_24h_capped ? '+' : '');
  }

  /** The card's HTML for { summary, voteActions?, vrHealth?, crec? }. Pure: no DOM, no network. */
  function render(d, nowMs, opts) {
    d = d || {};
    var s = d.summary;
    if (!s) return '<p class="text-sm text-steel-400">No summary loaded.</p>';
    var r = s.roster || {}, L = s.locker, st = s.stances, cp = s.campaign_pages, fl = s.floor_remarks, q = s.quality || {};
    var va = d.voteActions || null;
    var wg = q.weekly_growth || {};
    var total = r.total;
    var of = function (x) { return x == null ? '' : 'of ' + n(total) + ' · ' + pctText(total ? Math.round(x / total * 1000) / 10 : null); };
    var formalSub = function () {
      var sitting = r.sitting_legislators;
      var have = r.sitting_with_formal_record != null ? r.sitting_with_formal_record : r.with_formal_record;
      if (have == null) return '';
      if (!(sitting > 0)) return of(r.with_formal_record);
      var lines = 'of ' + n(sitting) + ' sitting legislators · ' + pctText(q.pct_with_formal_record);
      if (total != null) lines += '<div>' + n(total) + ' on full roster</div>';
      var fr = r.formal_record || {};
      var c = fr.congress, st = fr.state;
      if (c && st) {
        var cRec = c.with_record == null ? '—' : n(c.with_record);
        var sRec = st.with_record == null ? '—' : n(st.with_record);
        lines += '<div>Congress ' + cRec + ' of ' + n(c.sitting) + ' · state ' + sRec + ' of ' + n(st.sitting) + '</div>';
      }
      if (fr.missing_states && fr.missing_states.length) {
        lines += '<div>Biggest gaps: ' + fr.missing_states.slice(0, 3).map(function (x) { return esc(x.state); }).join(', ') + '</div>';
      }
      return lines;
    };
    var formalValue = r.sitting_legislators > 0 && r.sitting_with_formal_record != null ? r.sitting_with_formal_record : r.with_formal_record;
    var formalMeterCaption = r.sitting_legislators > 0
      ? '<div class="text-steel-400">' + n(r.sitting_with_formal_record) + ' of ' + n(r.sitting_legislators) + ' who hold a voting seat · ' + n(total) + ' on full roster</div>'
      : '';

    var html = engineBadge(engineStatus(d, nowMs));
    html += group('Politicians · roster', [
      tile('On the roster', n(total), 'full raw-ingest roster', 'roster-total'),
      tile('With a stated position', r.with_stance == null ? unavailable() : n(r.with_stance), of(r.with_stance) + growthLine(r.with_stance, wg.stance, 'stance'), 'roster-stance'),
      tile('With formal vote data', formalValue == null ? unavailable() : n(formalValue), formalSub(), 'roster-formal'),
      tile('With Locker items', r.with_locker == null ? unavailable() : n(r.with_locker), of(r.with_locker) + growthLine(r.with_locker, wg.locker, 'locker'), 'roster-locker')
    ]);

    var floor24 = fl ? n(fl.locker_promoted_24h) + (fl.locker_promoted_24h_capped ? '+' : '') : '—';
    html += group('Evidence Locker', L ? [
      tile('Locker items', n(L.total), n(L.strong) + ' strong · ' + n(L.weak) + ' weak' + (L.counted_at ? ' · counted ' + ago(L.counted_at, nowMs) : ''), 'locker-total'),
      tile('Written last 24 h', written24(cp, fl),
        'campaign pages ' + n(cp ? cp.locker_written_24h : null) + ' · floor remarks ' + floor24 + ' (other lanes not tracked per day)', 'locker-24h'),
      tile('Video / official speech', n(L.by_source && L.by_source.video_or_speech), 'items from video or floor/official speech', 'locker-video'),
      tile('Pages & other sources', n(L.by_source && L.by_source.other), 'campaign, official and news pages', 'locker-other')
    ] : [tile('Locker items', unavailable(), 'baseline counts not cached yet', 'locker-total')]);

    html += group('Stances', [
      tile('Scored pairs', st ? n(st.pairs) : unavailable(), st ? 'politician × issue · ' + n(st.strong) + ' strong · ' + n(st.weak) + ' weak' : '', 'stance-pairs'),
      tile('Promoted last 24 h', st ? n(st.promoted_24h) : unavailable(), 'new or re-promoted stances', 'stance-24h'),
      tile('Clear reads', fl && fl.clear != null ? n(fl.clear) : '—', fl && fl.last_pass_at ? 'latest floor-remarks pass · ' + ago(fl.last_pass_at, nowMs) : 'no scoring pass recorded', 'stance-clear'),
      tile('No clear position', fl && fl.no_clear != null ? n(fl.no_clear) : '—', fl && fl.scored != null ? 'of ' + n(fl.scored) + ' scored in that pass' : '', 'stance-noclear')
    ]);

    html += group('Official & campaign pages lane', cp ? [
      tile('Discovered (Blobs)', cp.discovered_politicians == null ? (cp.list_source === 'deploy_file' ? 'fallback' : '—') : n(cp.discovered_politicians), 'politicians on the discovery list' + (cp.ledger_politicians != null ? ' · ' + n(cp.ledger_politicians) + ' with a pulled page' : ''), 'cp-discovered'),
      tile('Pages pulled 24 h', n(cp.pages_pulled_24h), 'stored as raw records', 'cp-pulled'),
      tile('Locker writes 24 h', n(cp.locker_written_24h), n(cp.pages_scored_24h) + ' page(s) scored', 'cp-locker'),
      tile('Last run', cp.last_run_at ? ago(cp.last_run_at, nowMs) : '—', cp.last_run_result ? esc(cp.last_run_result) : '', 'cp-last')
    ] : [tile('Official & campaign pages', unavailable(), 'no lane status recorded', 'cp-discovered')]);

    var lr = va && va.lastRun;
    html += group('Voting record & bills', [
      tile('Politicians with votes', r.with_formal_record == null ? unavailable() : n(r.with_formal_record), 'formal roll-call record', 'vr-politicians'),
      tile('Bills tracked', va && va.bills ? n(va.bills.bills) : '—', va && va.bills ? n(va.bills.tagged) + ' issue-tagged' : (d.voteActionsError ? 'unavailable' : ''), 'vr-bills'),
      tile('Roll calls', va && va.votes ? n(va.votes.roll_calls) : '—', va && va.votes && va.votes.newest_vote ? 'newest ' + esc(String(va.votes.newest_vote).slice(0, 10)) : '', 'vr-rollcalls'),
      tile('Last ingest run', lr ? ago(lr.at, nowMs) : '—', lr ? n(lr.done) + ' roll call(s) done · ' + n(lr.votesInserted) + ' votes added' : '', 'vr-lastrun')
    ]);

    var probs = problems(d);
    html += '<div class="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">' +
      '<div class="space-y-2" data-sys="quality">' +
      '<h5 class="font-condensed text-[11px] font-700 tracking-widest uppercase text-steel-400">Quality signals</h5>' +
      meter('Roster with a stance', q.pct_with_stance, 'pct-stance', growthLine(r.with_stance, wg.stance, 'stance-meter')) +
      meter(r.sitting_legislators > 0 ? 'Sitting legislators with a formal record' : 'Roster with formal record', q.pct_with_formal_record, 'pct-formal', formalMeterCaption) +
      meter('Roster with Locker evidence', q.pct_with_locker, 'pct-locker', growthLine(r.with_locker, wg.locker, 'locker-meter')) + '</div>' +
      '<div data-sys="problems"><h5 class="font-condensed text-[11px] font-700 tracking-widest uppercase text-steel-400 mb-2">Generators</h5>' +
      (probs.length
        ? '<ul class="text-xs space-y-1">' + probs.map(function (p) {
            var t = TONE[p.tone] || TONE.yellow;
            return '<li class="flex gap-2 ' + t.text + '"><span aria-hidden="true" style="flex:none;margin-top:4px;width:8px;height:8px;border-radius:9999px;background:' + t.dot + ';"></span><span>' + esc(p.text) + '</span></li>';
          }).join('') + '</ul>'
        : '<p class="text-xs text-green-200 flex gap-2 items-center"><span aria-hidden="true" style="width:8px;height:8px;border-radius:9999px;background:#22c55e;"></span>No failures or stale runs reported.</p>') +
      '<a href="#vr-health" class="inline-block mt-2 text-xs underline text-gold-300 hover:text-gold-200">Engine Health ↓</a></div></div>';

    html += lifetimeBlock(lifetime(d, nowMs), opts && opts.lifetimeOpen);

    if (Array.isArray(s.notes) && s.notes.length) html += '<p class="mt-3 text-[11px] text-steel-500">' + s.notes.map(esc).join(' · ') + '</p>';
    return html;
  }

  var api = { render: render, problems: problems, engineStatus: engineStatus, lifetime: lifetime, API: API, VOTE_API: VOTE_API, HEALTH_API: HEALTH_API, CREC_API: CREC_API };
  if (root) root.pdxSystemSummary = api;

  var doc = typeof document !== 'undefined' ? document : null;
  function el(id) { return doc && doc.getElementById ? doc.getElementById(id) : null; }
  function set(html) { var b = el('sys-summary'); if (b) b.innerHTML = html; }
  function meta(text) { var m = el('sys-summary-meta'); if (m) m.textContent = text; }

  var seq = 0;
  function load() {
    if (!el('sys-summary')) return Promise.resolve(null); // not mounted (signed out)
    var user = typeof auth !== 'undefined' && auth ? auth.currentUser : null;
    if (!user || typeof user.getIdToken !== 'function') { set('Sign in as the curator to load the system summary.'); return Promise.resolve(null); }
    var mine = ++seq;
    meta('Refreshing…');
    var get = function (url, token) {
      return fetch(url, { headers: { authorization: 'Bearer ' + token }, cache: 'no-store' }).then(function (res) {
        if (res.status === 401 || res.status === 403) throw new Error('for the curator account only');
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      });
    };
    var settle = function (p) { return p.then(function (v) { return { ok: true, v: v }; }, function (e) { return { ok: false, e: (e && e.message) || String(e) }; }); };
    return Promise.resolve(user.getIdToken()).then(function (token) {
      return Promise.all([settle(get(API, token)), settle(get(VOTE_API, token)), settle(get(HEALTH_API, token)), settle(get(CREC_API, token)), settle(get(ENGINES_API, token))]);
    }).then(function (rs) {
      if (mine !== seq) return null; // a newer refresh is in flight
      if (!rs[0].ok) { if (root && root.pdxAdminLayout) root.pdxAdminLayout.report('summaryError', String(rs[0].e)); set('Could not load the system summary — ' + esc(rs[0].e)); meta('Load failed'); return null; }
      var data = { summary: rs[0].v, voteActions: rs[1].ok ? rs[1].v : null, voteActionsError: rs[1].ok ? null : rs[1].e,
        vrHealth: rs[2].ok ? rs[2].v : null, vrHealthError: rs[2].ok ? null : rs[2].e,
        crec: rs[3].ok ? rs[3].v : null, crecError: rs[3].ok ? null : rs[3].e,
        engines: rs[4] && rs[4].ok ? rs[4].v : null, enginesError: rs[4] && !rs[4].ok ? rs[4].e : null };
      // The engines dashboard above the summary reuses the same responses.
      if (root && root.pdxEngines && typeof root.pdxEngines.mount === 'function') { try { root.pdxEngines.mount(data); } catch (e) { /* the summary still renders */ } }
      var life = el('sys-lifetime');
      set(render(data, undefined, { lifetimeOpen: !!(life && life.open) }));
      if (root && root.pdxAdminLayout) root.pdxAdminLayout.report('summaryError', null);
      meta('Updated ' + new Date().toLocaleTimeString());
      return data;
    }).catch(function (err) { if (root && root.pdxAdminLayout) root.pdxAdminLayout.report('summaryError', String((err && err.message) || err)); set('Could not load the system summary — ' + esc(err && err.message || err)); meta('Load failed'); return null; });
  }
  api.load = load;

  var btn = el('sys-summary-refresh');
  if (btn) btn.addEventListener('click', function () { load(); });
  load();
})(typeof window !== 'undefined' ? window : null);
