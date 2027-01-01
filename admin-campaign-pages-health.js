/* ─────────────────────────────────────────────────────────────────────────────
   admin-campaign-pages-health.js — "Official & campaign pages lane · raw-ingest" card in
   the Engine Health block on /admin. Mounted only with the admin template
   (curator only). Reads /api/admin/campaign-pages-health with the curator's
   Firebase ID token. Display only: it never triggers a run, a discovery pass, a
   Locker write or a promotion.
   ───────────────────────────────────────────────────────────────────────────── */
(function (root) {
  var API = '/api/admin/campaign-pages-health';
  var TONE = {
    green: { dot: '#22c55e', text: 'text-green-200', border: 'border-green-500/40', bg: 'bg-green-500/15' },
    yellow: { dot: '#eab308', text: 'text-gold-300', border: 'border-gold-500/40', bg: 'bg-gold-500/15' },
    red: { dot: '#ef4444', text: 'text-crimson-200', border: 'border-crimson-500/40', bg: 'bg-crimson-600/25' }
  };
  var RESULT_TONE = { ok: 'green', partial: 'yellow', failed: 'red' };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function when(iso, nowMs) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return esc(iso);
    var m = Math.max(0, Math.round(((nowMs || Date.now()) - d.getTime()) / 60000));
    var ago = m < 1 ? 'just now' : m < 120 ? m + ' min ago' : Math.round(m / 60) + ' h ago';
    return '<time datetime="' + esc(iso) + '" title="' + esc(iso) + '">' + esc(d.toLocaleString()) + '</time> <span class="text-steel-500">(' + ago + ')</span>';
  }
  function listSource(r) {
    if (r.list_source === 'blobs') return 'Discovery Blobs · ' + esc(r.blob_politicians) + ' politician(s) from Blobs';
    if (r.list_source === 'deploy_file') return 'Deploy-time file (fallback)' + (r.fallback_reason ? ' <span class="text-steel-500">— ' + esc(r.fallback_reason) + '</span>' : '');
    return 'No list read';
  }
  function stances(r) {
    if (r.stances_promoted) return esc(r.stances_promoted) + ' promoted';
    return r.recompute_triggered ? '0 promoted · recompute ran' : '—';
  }
  function stat(label, value, attr) {
    return '<div class="bg-navy-900/60 border border-white/5 rounded-lg px-3 py-2"' + (attr ? ' data-cp="' + attr + '"' : '') + '>' +
      '<div class="font-condensed text-[10px] font-700 tracking-widest uppercase text-steel-500">' + esc(label) + '</div>' +
      '<div class="text-sm text-steel-100">' + value + '</div></div>';
  }

  /** The card's HTML for one API response. Pure: no DOM, no network. */
  function render(d, nowMs) {
    d = d || {};
    var h = d.health || { tone: 'red', label: 'No run recorded', reasons: [] };
    var t = TONE[h.tone] || TONE.red;
    var runs = Array.isArray(d.runs) ? d.runs : [];
    var r = runs[0];
    var logs = d.logs_url ? ' <a class="underline text-steel-400 hover:text-steel-200" href="' + esc(d.logs_url) + '" target="_blank" rel="noopener">Function logs ↗</a>' : '';
    var html = '<div class="flex flex-wrap items-center gap-2 mb-3" data-cp="indicator" data-tone="' + esc(h.tone) + '">' +
      '<span aria-hidden="true" style="display:inline-block;width:10px;height:10px;border-radius:9999px;background:' + t.dot + ';box-shadow:0 0 8px ' + t.dot + ';"></span>' +
      '<span class="inline-block border rounded-full px-2 py-0.5 font-condensed text-[10px] font-700 tracking-widest uppercase ' + t.bg + ' ' + t.text + ' ' + t.border + '">' + esc(h.tone) + ' · ' + esc(h.label) + '</span>' +
      '<span class="text-xs">' + logs + '</span></div>';
    if (h.reasons && h.reasons.length) html += '<ul class="text-xs ' + t.text + ' mb-3">' + h.reasons.map(function (x) { return '<li>· ' + esc(x) + '</li>'; }).join('') + '</ul>';
    if (!r) return html + '<p class="text-xs text-steel-400">No raw-ingest run has recorded campaign-pages status yet. It is written after every run (every 5 minutes).</p>';
    var rt = TONE[RESULT_TONE[r.result]] || TONE.red;
    html += '<div class="grid grid-cols-2 sm:grid-cols-3 gap-2">' +
      stat('List source', listSource(r), 'list-source') +
      stat('Last run', when(r.at, nowMs) + ' · <span class="' + rt.text + ' font-700 uppercase text-xs" data-cp="result">' + esc(r.result) + '</span>', 'last-run') +
      stat('Pages pulled', esc(r.pages_pulled) + (r.pages_failed ? ' <span class="text-gold-300">· ' + esc(r.pages_failed) + ' failed</span>' : '') + (r.lane_ran ? '' : ' <span class="text-steel-500">· lane not run</span>'), 'pages-pulled') +
      stat('Locker items written', esc(r.locker_writes) + (r.replay_locker_writes ? ' <span class="text-steel-500">+ ' + esc(r.replay_locker_writes) + ' replay</span>' : ''), 'locker-writes') +
      stat('Stances', stances(r), 'stances') +
      stat('Waiting', esc(r.pending) + ' pair(s)', 'pending') +
      '</div>';
    if (runs.length > 1) {
      html += '<details class="mt-3 text-xs text-steel-300"><summary class="cursor-pointer text-steel-400">Last ' + runs.length + ' runs</summary><ul class="mt-1">' +
        runs.map(function (x) {
          return '<li class="py-1 border-b border-white/5">' + when(x.at, nowMs) + ' · ' + esc(x.result) + ' · ' +
            (x.list_source === 'blobs' ? 'Blobs (' + esc(x.blob_politicians) + ')' : x.list_source === 'deploy_file' ? 'deploy-time file' : 'no list') +
            ' · ' + esc(x.pages_pulled) + ' pulled · ' + esc(x.locker_writes) + ' Locker · ' + esc(x.stances_promoted || 0) + ' promoted</li>';
        }).join('') + '</ul></details>';
    }
    return html;
  }

  var api = { render: render, API: API };
  if (root) root.pdxCampaignPagesHealth = api;

  var doc = typeof document !== 'undefined' ? document : null;
  function box() { return doc && doc.getElementById ? doc.getElementById('cp-health') : null; }
  function set(html) { var el = box(); if (el) el.innerHTML = html; }

  function load() {
    if (!box()) return; // not mounted (signed out)
    var user = typeof auth !== 'undefined' && auth ? auth.currentUser : null;
    if (!user || typeof user.getIdToken !== 'function') { set('Sign in as the curator to load the campaign-pages lane status.'); return; }
    set('Loading…');
    Promise.resolve(user.getIdToken()).then(function (token) {
      return fetch(API, { headers: { authorization: 'Bearer ' + token }, cache: 'no-store' });
    }).then(function (res) {
      if (res.status === 401 || res.status === 403) { set('For the curator account only.'); return null; }
      if (!res.ok) { set('Could not load the campaign-pages lane status (HTTP ' + res.status + ').'); return null; }
      return res.json();
    }).then(function (data) {
      if (data && box()) {
        set(render(data));
        if (root && root.pdxAdminLayout) { root.pdxAdminLayout.report('campaignError', null); root.pdxAdminLayout.report('campaign', data); }
      } else if (!data && box() && root && root.pdxAdminLayout) root.pdxAdminLayout.report('campaignError', true);
    })
      .catch(function (err) {
        set('Could not load the campaign-pages lane status — ' + esc(err && err.message || err));
        if (root && root.pdxAdminLayout) root.pdxAdminLayout.report('campaignError', true);
      });
  }

  // Re-run each time the gate mounts the template; the block's Refresh button reloads it too.
  var btn = doc && doc.getElementById ? doc.getElementById('vrh-refresh') : null;
  if (btn) btn.addEventListener('click', load);
  load();
})(typeof window !== 'undefined' ? window : null);
