/* ─────────────────────────────────────────────────────────────────────────────
   admin-crec-floor.js — "Congressional Record floor remarks · latest pull" card
   inside the Engine Health block on /admin. Mounted only with the admin template
   (curator only). Reads /api/admin/crec-floor with the curator's Firebase ID
   token. It displays the latest pull, it never triggers one. Its only write is
   a curator "wrong read" flag on a promoted floor-speech item (tracking only).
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
    if (!runs.length && !day) { set('<p class="text-steel-400">No pull recorded yet. The job runs every 30 minutes.</p>' + scoringNote(d.scoring) + wrongReadsBlock(d)); return; }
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
    html += wrongReadsBlock(d);
    set(html);
  }

  function nameOf(pid) {
    return String(pid || '—').split('_').map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(' ');
  }
  function topicOf(t) { return String(t || '').replace(/_/g, ' '); }

  // Scorer error tracking: wrong-read count (7 days), latest flags, and the
  // recently promoted floor-speech items a curator can flag.
  function wrongReadsBlock(d) {
    var w = d.wrongReads;
    var html = '<div class="mt-4 pt-3 border-t border-white/10">' +
      '<div class="font-condensed text-xs font-700 tracking-wide text-steel-300 mb-1">Scorer errors · wrong reads</div>';
    if (!w || w.error) {
      html += '<p class="text-xs text-steel-400">Wrong-read flags unavailable' + (w && w.error ? ' — ' + esc(w.error) : '') + '.</p>';
    } else {
      html += '<p class="text-xs text-steel-200"><span class="' + (w.last7Days ? 'text-gold-300' : '') + '">' + esc(w.last7Days) + '</span> item(s) flagged as wrong reads in the last ' + esc(w.windowDays || 7) + ' days</p>';
      var rec = Array.isArray(w.recent) ? w.recent : [];
      if (rec.length) {
        html += '<ul class="mt-1">' + rec.map(function (f) {
          return '<li class="py-1 border-b border-white/5 text-xs">' + esc(nameOf(f.politicianId)) + ' · ' + esc(topicOf(f.topic)) +
            (f.position ? ' (' + esc(f.position) + ')' : '') + ' · ' + esc(f.recordDate || '') +
            ' <span class="text-steel-500">flagged ' + esc(new Date(f.flaggedAt).toLocaleDateString()) + '</span>' +
            (f.note ? '<div class="text-steel-400">' + esc(f.note) + '</div>' : '') + '</li>';
        }).join('') + '</ul>';
      }
    }
    var items = Array.isArray(d.recentPromoted) ? d.recentPromoted : [];
    html += '<div class="font-condensed text-xs font-700 tracking-wide text-steel-300 mt-3 mb-1">Recently promoted floor-speech items</div>';
    if (!items.length) html += '<p class="text-xs text-steel-400">None promoted yet.</p>';
    else {
      html += '<ul>' + items.map(function (p) {
        var btn = p.flagged
          ? '<button type="button" class="crec-flag text-steel-400 underline" data-clear="1" data-remark="' + esc(p.remark_id) + '" data-topic="' + esc(p.topic) + '">Flagged · undo</button>'
          : '<button type="button" class="crec-flag text-gold-300 underline" data-remark="' + esc(p.remark_id) + '" data-topic="' + esc(p.topic) + '" data-key="' + esc(p.key || '') + '" data-position="' + esc(p.position || '') + '">Wrong read</button>';
        return '<li class="py-1 border-b border-white/5 text-xs flex flex-wrap gap-x-2 items-baseline">' +
          '<span>' + esc(nameOf(p.politician_id)) + ' · ' + esc(topicOf(p.topic)) + ' · ' + esc(p.position) + ' ' + esc(p.confidence) +
          (p.strength ? ' (' + esc(p.strength) + ')' : '') + ' · ' + esc(p.chamber === 'house' ? 'House' : 'Senate') + ' ' + esc(p.record_date) + '</span>' +
          (p.url ? '<a class="text-steel-400 underline" href="' + esc(p.url) + '" target="_blank" rel="noopener">source</a>' : '') + btn + '</li>';
      }).join('') + '</ul>';
    }
    return html + '</div>';
  }

  function flag(el) {
    var user = typeof auth !== 'undefined' && auth ? auth.currentUser : null;
    if (!user || typeof user.getIdToken !== 'function') return;
    var body = { remarkId: Number(el.getAttribute('data-remark')), topic: el.getAttribute('data-topic') };
    if (el.getAttribute('data-clear')) body.clear = true;
    else {
      var note = window.prompt('Wrong read — optional short note (what the scorer got wrong):', '');
      if (note === null) return;
      body.note = String(note).slice(0, 280);
      body.lockerKey = el.getAttribute('data-key') || null;
      body.position = el.getAttribute('data-position') || null;
    }
    el.disabled = true;
    Promise.resolve(user.getIdToken()).then(function (token) {
      return fetch(API, { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    }).then(function (res) {
      if (!res.ok) { el.disabled = false; window.alert('Flag not saved (HTTP ' + res.status + ').'); return; }
      load();
    }).catch(function (err) { el.disabled = false; window.alert('Flag not saved — ' + (err && err.message || err)); });
  }

  // Latest scoring pass over these remarks (counts; candidates are in the function log).
  function scoringNote(sc) {
    if (!sc) return '<p class="mt-3 text-xs text-steel-400">Stance scoring: no pass recorded yet.</p>';
    return '<p class="mt-3 text-xs text-steel-400">Stance scoring' + (sc.promote ? '' : ' (log only)') + ' · ' +
      (sc.ranAt ? '<time datetime="' + esc(sc.ranAt) + '">' + esc(new Date(sc.ranAt).toLocaleString()) + '</time> · ' : '') +
      esc(sc.scored) + ' remarks scored · ' + esc(sc.clear) + ' with a clear position' +
      (sc.skippedUnlinked ? ' · ' + esc(sc.skippedUnlinked) + ' unlinked skipped' : '') +
      (sc.errors ? ' · <span class="text-gold-300">' + esc(sc.errors) + ' errors</span>' : '') +
      (sc.more ? ' · more waiting' : '') +
      (sc.promote ? ' · ' + esc(sc.promoted) + ' promoted to the Evidence Locker' + (sc.promoteSkipped ? ', ' + esc(sc.promoteSkipped) + ' not promoted' : '') +
        (sc.promoteErrors ? ' · <span class="text-gold-300">' + esc(sc.promoteErrors) + ' promotion errors</span>' : '') : '') + '</p>';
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
    }).then(function (data) {
      if (data && $('crec-latest')) {
        render(data);
        if (window.pdxAdminLayout) window.pdxAdminLayout.report('floorError', null);
      } else if (!data && $('crec-latest') && window.pdxAdminLayout) window.pdxAdminLayout.report('floorError', true);
    })
      .catch(function (err) {
        set('Could not load the latest pull — ' + esc(err && err.message || err));
        if (window.pdxAdminLayout) window.pdxAdminLayout.report('floorError', true);
      });
  }

  var box = $('crec-latest');
  if (box) box.addEventListener('click', function (e) {
    var t = e.target && e.target.closest ? e.target.closest('.crec-flag') : null;
    if (t) flag(t);
  });
  var btn = $('vrh-refresh');
  if (btn) btn.addEventListener('click', load);
  load();
})();
