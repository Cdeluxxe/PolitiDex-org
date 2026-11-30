/* ─────────────────────────────────────────────────────────────────────────────
   admin-crec-floor.js — "Congressional Record floor remarks · latest pull" card
   inside the Engine Health block on /admin. Mounted only with the admin template
   (curator only). Reads /api/admin/crec-floor with the curator's Firebase ID
   token. Read-only: it displays the latest pull, it never triggers one.
   ───────────────────────────────────────────────────────────────────────────── */
(function () {
  var API = '/api/admin/crec-floor';
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function set(html) { var el = $('crec-latest'); if (el) el.innerHTML = html; }

  function render(d) {
    var runs = Array.isArray(d.runs) ? d.runs : [];
    var day = d.latestDay;
    if (!runs.length && !day) { set('<p class="text-steel-400">No pull recorded yet. The job runs every 20 minutes.</p>' + scoringNote(d.scoring)); return; }
    var html = '';
    if (day) {
      var rows = (day.byChamber || []).map(function (c) {
        return '<li>' + esc(c.chamber === 'house' ? 'House' : 'Senate') + ': ' + esc(c.remarks) + ' remarks · ' +
          esc(c.matched) + ' matched to roster · ' + esc(c.remarks - c.matched) + ' unlinked · ' + esc(c.speakers) + ' speakers</li>';
      }).join('');
      html += '<div class="mb-3"><div class="font-condensed text-xs font-700 tracking-wide text-steel-300 mb-1">Newest stored day: ' + esc(day.recordDate) + '</div><ul>' + rows + '</ul>';
      var un = day.unlinked || [];
      if (un.length) html += '<div class="text-xs text-steel-400 mt-1">Unlinked speakers: ' + un.map(function (u) { return esc(u.speakerLabel) + ' (' + esc(u.remarks) + ')'; }).join(', ') + '</div>';
      html += '</div>';
    }
    if (runs.length) {
      html += '<div class="font-condensed text-xs font-700 tracking-wide text-steel-300 mb-1">Recent runs</div><ul>' + runs.map(function (r) {
        var errs = Array.isArray(r.errors) ? r.errors : [];
        return '<li class="py-1 border-b border-white/5 text-xs"><time class="text-steel-500" datetime="' + esc(r.ranAt) + '">' + esc(new Date(r.ranAt).toLocaleString()) + '</time> — ' +
          esc(r.summary) + (errs.length ? '<div class="text-gold-300">' + esc(errs.slice(0, 3).join(' · ')) + '</div>' : '') + '</li>';
      }).join('') + '</ul>';
    }
    html += scoringNote(d.scoring);
    set(html);
  }

  // Latest log-only scoring pass over these remarks (counts only; candidates are in the function log).
  function scoringNote(sc) {
    if (!sc) return '<p class="mt-3 text-xs text-steel-400">Stance scoring (log only): no pass recorded yet.</p>';
    return '<p class="mt-3 text-xs text-steel-400">Stance scoring (log only) · ' +
      (sc.ranAt ? '<time datetime="' + esc(sc.ranAt) + '">' + esc(new Date(sc.ranAt).toLocaleString()) + '</time> · ' : '') +
      esc(sc.scored) + ' remarks scored · ' + esc(sc.clear) + ' with a clear position' +
      (sc.skippedUnlinked ? ' · ' + esc(sc.skippedUnlinked) + ' unlinked skipped' : '') +
      (sc.errors ? ' · <span class="text-gold-300">' + esc(sc.errors) + ' errors</span>' : '') +
      (sc.more ? ' · more waiting' : '') + '</p>';
  }

  function load() {
    if (!$('crec-latest')) return;
    var user = typeof auth !== 'undefined' && auth ? auth.currentUser : null;
    if (!user || typeof user.getIdToken !== 'function') { set('Sign in as the curator to load the latest pull.'); return; }
    set('Loading…');
    Promise.resolve(user.getIdToken()).then(function (token) {
      return fetch(API, { headers: { authorization: 'Bearer ' + token }, cache: 'no-store' });
    }).then(function (res) {
      if (res.status === 401 || res.status === 403) { set('For the curator account only.'); return null; }
      if (!res.ok) { set('Could not load the latest pull (HTTP ' + res.status + ').'); return null; }
      return res.json();
    }).then(function (data) { if (data && $('crec-latest')) render(data); })
      .catch(function (err) { set('Could not load the latest pull — ' + esc(err && err.message || err)); });
  }

  var btn = $('vrh-refresh');
  if (btn) btn.addEventListener('click', load);
  load();
})();
