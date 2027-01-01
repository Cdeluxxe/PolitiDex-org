/* ─────────────────────────────────────────────────────────────────────────────
   admin-vr-health.js — the Engine Health block on /admin.
   Lives inside the admin <template> (admin.html #vr-health), so it is fetched
   and run only when the gate mounts the tools for the curator. Reads
   /api/admin/vr-health with the signed-in curator's Firebase ID token — the
   same login /admin already uses, re-verified server-side. The ingest bearer
   token is never sent to or held by the browser. Read-only: it displays, it
   never triggers a run or a correction.
   ───────────────────────────────────────────────────────────────────────────── */
(function () {
  var API = '/api/admin/vr-health';
  var JOB_LABEL = { 'vr-ingest-cron': 'Voting-record ingest', 'exec-fr-cron': 'Executive actions (Federal Register)', 'vr-ingest-backfill': 'Voting-record backfill' };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function when(iso) {
    if (!iso) return '<span class="text-steel-500">never recorded</span>';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return esc(iso);
    var h = (Date.now() - d.getTime()) / 3600000;
    var ago = h < 1 ? Math.max(1, Math.round(h * 60)) + ' min ago' : h < 48 ? Math.round(h) + ' h ago' : Math.round(h / 24) + ' days ago';
    return '<time datetime="' + esc(iso) + '" title="' + esc(iso) + '">' + esc(d.toLocaleString()) + '</time> <span class="text-steel-500">(' + ago + ')</span>';
  }
  function pill(text, tone) {
    var c = tone === 'error' ? 'bg-crimson-600/25 text-crimson-200 border-crimson-500/40'
      : tone === 'warning' ? 'bg-gold-500/15 text-gold-300 border-gold-500/30'
      : tone === 'ok' ? 'bg-green-500/20 text-green-200 border-green-500/40'
      : 'bg-navy-700/60 text-steel-200 border-white/10';
    return '<span class="inline-block border rounded-full px-2 py-0.5 font-condensed text-[10px] font-700 tracking-widest uppercase ' + c + '">' + esc(text) + '</span>';
  }
  function empty(msg) { return '<p class="text-steel-400">' + esc(msg) + '</p>'; }

  function failureItem(f, showFirst) {
    return '<li class="py-2 border-b border-white/5"' + (f.resolved ? ' data-resolved="1" style="opacity:.65"' : '') + '>' +
      '<div class="flex flex-wrap items-center gap-2 mb-1">' + (f.resolved ? pill('resolved', 'ok') : pill(f.severity || 'error', f.severity)) +
      '<span class="font-condensed text-xs font-700 tracking-wide text-steel-300">' + esc(JOB_LABEL[f.job] || f.job) + (f.scope ? ' · ' + esc(f.scope) : '') + ' · ' + esc(String(f.kind || '').replace(/_/g, ' ')) + '</span></div>' +
      '<div>' + esc(f.message) + '</div>' +
      '<div class="text-xs text-steel-500 mt-1">' + (showFirst ? 'First detected ' + when(f.firstDetectedAt) : 'Detected ' + when(f.firstDetectedAt || f.detectedAt)) + '</div>' +
      (f.resolved ? '<div class="text-xs text-green-200 mt-1">Resolved: a later run succeeded ' + when(f.resolvedAt) + '</div>' : '') +
      '</li>';
  }

  function reportHealth(value, key) {
    if (typeof window !== 'undefined' && window.pdxAdminLayout) window.pdxAdminLayout.report(key || 'health', value);
  }

  function render(h) {
    reportHealth(h);
    $('vrh-meta').textContent = (h.ok === false ? '⚠ Problems found' : h.error ? 'Health check unavailable' : '✓ No errors in the voting-record ingest or executive-action jobs') +
      (h.checkedAt ? ' · checked ' + new Date(h.checkedAt).toLocaleString() : '');

    // Last successful runs
    var runs = h.lastSuccessfulRuns || {};
    $('vrh-runs').innerHTML = '<ul>' + ['vr-ingest-cron', 'exec-fr-cron'].map(function (job) {
      var r = runs[job] || {};
      var stale = r.lastRunAt && r.lastSuccessAt && r.lastRunAt > r.lastSuccessAt;
      return '<li class="py-2 border-b border-white/5"><div class="font-condensed text-xs font-700 tracking-wide text-steel-300 mb-1">' + esc(JOB_LABEL[job]) + '</div>' +
        '<div>Last success: ' + when(r.lastSuccessAt) + '</div>' +
        (stale ? '<div class="text-xs text-gold-300 mt-1">Most recent run (' + when(r.lastRunAt) + ') did not succeed.</div>' : '') +
        (r.cursor ? '<div class="text-xs text-steel-500 mt-1">Register cursor: ' + esc(r.cursor) + '</div>' : '') +
        '</li>';
    }).join('') + '</ul>';

    // Current failures
    if (h.error) $('vrh-failures').innerHTML = empty(h.error);
    else {
      var fs = Array.isArray(h.failures) ? h.failures : [];
      $('vrh-failures').innerHTML = fs.length ? '<ul>' + fs.map(function (f) { return failureItem(f, true); }).join('') + '</ul>'
        : '<p>' + pill('ok', 'ok') + ' <span class="ml-1">No current failures.</span></p>';
    }

    // Recent onsets
    var on = Array.isArray(h.recentFailures) ? h.recentFailures : [];
    $('vrh-onsets').innerHTML = on.length ? '<ul>' + on.map(function (f) { return failureItem(f, false); }).join('') + '</ul>' : empty('No failures have been recorded.');

    // Parity
    var p = h.parity;
    if (!p || p.kind !== 'parity') {
      $('vrh-parity-counts').innerHTML = empty('No parity sample yet. The first runs with the nightly health job.');
      $('vrh-parity').innerHTML = empty('—');
      return;
    }
    // Every checked item lands in exactly one bucket, so the pills add up to "checked":
    // matched + mismatched + missing (nothing usable on one side) + read errors (the live read failed).
    var shown = (Number(p.matched) || 0) + (Number(p.mismatched) || 0) + (Number(p.missing) || 0) + (Number(p.failed) || 0);
    var other = Math.max(0, (Number(p.checked) || 0) - shown);
    $('vrh-parity-counts').innerHTML =
      '<div class="flex flex-wrap gap-2 mb-2">' + pill((p.matched || 0) + ' matched', p.matched ? 'ok' : '') + pill((p.mismatched || 0) + ' mismatched', p.mismatched ? 'error' : '') +
      pill((p.missing || 0) + ' missing', p.missing ? 'warning' : '') + pill((p.failed || 0) + ' read errors', p.failed ? 'warning' : '') +
      (other ? pill(other + ' other', 'warning') : '') + '</div>' +
      '<div class="text-xs text-steel-400">' + esc(p.checked) + ' item(s) checked (' + esc(shown + other) + ' accounted for above) · ' + when(p.ranAt) + '</div>' +
      '<div class="text-xs text-steel-500 mt-1">A sample of House roll calls and executive orders compared with Congress.gov / the Federal Register. “Missing” and “read errors” mean the live source returned nothing usable, so that item could not be compared. This is separate from the hourly Bill &amp; vote actions job (see Engines).</div>' +
      (p.stoppedEarly ? '<div class="text-xs text-gold-300 mt-1">Stopped early: ran out of time before checking every sampled item.</div>' : '') +
      (Array.isArray(p.errors) && p.errors.length ? '<div class="text-xs text-gold-300 mt-1">' + esc(p.errors.join(' · ')) + '</div>' : '');
    var results = Array.isArray(p.results) ? p.results : [];
    $('vrh-parity').innerHTML = results.length ? '<ul>' + results.map(function (r) {
      var tone = r.status === 'match' ? 'ok' : r.status === 'mismatch' ? 'error' : 'warning';
      var hasDiff = Array.isArray(r.mismatches) && r.mismatches.length > 0;
      return '<li class="text-xs text-steel-300"><span class="font-700">' + esc(m.field) + (m.count != null ? ' (' + esc(m.count) + ')' : '') + '</span>: stored ' +
          '<code>' + esc(JSON.stringify(m.stored)) + '</code> · live <code>' + esc(JSON.stringify(m.live)) + '</code></li>';
      }).join('');
      return '<li class="py-2 border-b border-white/5"><div class="flex flex-wrap items-center gap-2">' + pill(String(r.status).replace(/_/g, ' '), tone) +
        '<span class="font-condensed text-xs font-700 tracking-wide text-steel-300">' + (r.kind === 'exec' ? 'Executive order' : 'Roll call') + ' · ' + esc(r.item) + '</span></div>' +
        (r.note ? '<div class="text-xs text-steel-500 mt-1">' + esc(r.note) + '</div>' : '') +
        (hasDiff || r.rawRef ? '<details class="adm-raw"><summary>' + (hasDiff ? 'Show differences and raw data (' + r.mismatches.length + ')' : 'Show raw response reference') + '</summary>' +
          (r.mismatches || []).map(function (m) {
            return '<div class="mt-2">' + esc(m.field) + (m.count != null ? ' (' + esc(m.count) + ')' : '') +
              '<pre>Stored: ' + esc(JSON.stringify(m.stored, null, 2)) + '\nLive: ' + esc(JSON.stringify(m.live, null, 2)) + '</pre></div>';
          }).join('') +
          (r.rawRef ? '<div class="text-xs text-steel-500 mt-1">Raw responses: vr-parity-raw / ' + esc(r.rawRef) + '</div>' : '') +
          '</details>' : '') +
        '</li>';
    }).join('') + '</ul>' : empty('The last sample checked no items.');
  }

  function setMeta(msg) { var m = $('vrh-meta'); if (m) m.textContent = msg; }

  function load() {
    if (!$('vrh-meta')) return; // block not mounted (signed out)
    var user = typeof auth !== 'undefined' && auth ? auth.currentUser : null;
    if (!user || typeof user.getIdToken !== 'function') { setMeta('Sign in as the curator to load engine health.'); reportHealth('Sign in as the curator to load engine health.', 'healthError'); return; }
    setMeta('Loading…');
    Promise.resolve(user.getIdToken()).then(function (token) {
      return fetch(API, { headers: { authorization: 'Bearer ' + token }, cache: 'no-store' });
    }).then(function (res) {
      if (res.status === 401 || res.status === 403) { setMeta('Engine health is for the curator account only.'); reportHealth('Engine health is for the curator account only.', 'healthError'); return null; }
      if (!res.ok) { setMeta('Could not load engine health (HTTP ' + res.status + ').'); reportHealth('Could not load engine health (HTTP ' + res.status + ').', 'healthError'); return null; }
      return res.json();
    }).then(function (data) {
      if (data && data.health && $('vrh-meta')) render(data.health);
    }).catch(function (err) { var m = 'Could not load engine health — ' + (err && err.message || err); setMeta(m); reportHealth(m, 'healthError'); });
  }

  // This script is re-run each time the gate mounts the template, so wire the
  // freshly cloned button every time and load once per mount.
  var btn = $('vrh-refresh');
  if (btn) btn.addEventListener('click', load);
  load();
})();
