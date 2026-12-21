/* ─────────────────────────────────────────────────────────────────────────────
   admin-compass-gaps.js — "Compass Demand Gaps" ranked admin panel on /admin.
   Mounted only inside the admin <template> (curator only). Reads anonymized
   demand counters from /api/admin/compass-gaps using the curator's Firebase
   ID token. Zero PII is ever stored or displayed.
   ───────────────────────────────────────────────────────────────────────────── */
(function (root) {
  var API = '/api/admin/compass-gaps';
  var KIND_META = {
    missing_stance: { label: 'Missing Stance', color: '#60a5fa', bg: 'rgba(96,165,250,0.14)', border: 'rgba(96,165,250,0.4)' },
    missing_wva: { label: 'Missing WvA', color: '#f5d77a', bg: 'rgba(245,215,122,0.14)', border: 'rgba(245,215,122,0.4)' },
    unprofiled_politician: { label: 'Unprofiled Politician', color: '#f472b6', bg: 'rgba(244,114,182,0.14)', border: 'rgba(244,114,182,0.4)' }
  };

  var state = { kind: '', branch: '', data: null };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function fmtWhen(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d.getTime())) return esc(iso);
    var mins = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
    if (mins < 1) return 'just now';
    if (mins < 120) return mins + ' min ago';
    var hrs = Math.round(mins / 60);
    if (hrs < 48) return hrs + ' hr ago';
    return Math.round(hrs / 24) + ' d ago';
  }

  function getIdToken() {
    return new Promise(function (resolve) {
      try {
        if (typeof auth !== 'undefined' && auth && auth.currentUser && auth.currentUser.getIdToken) {
          auth.currentUser.getIdToken().then(resolve, function () { resolve(''); });
          return;
        }
      } catch (e) {}
      resolve('');
    });
  }

  function setStatus(msg) {
    var el = document.getElementById('cg-status');
    if (el) el.textContent = msg;
  }

  function render(data) {
    state.data = data;
    var summaryEl = document.getElementById('cg-summary');
    var branchEl = document.getElementById('cg-branches');
    var bodyEl = document.getElementById('cg-tbody');
    var emptyEl = document.getElementById('cg-empty');
    if (!bodyEl) return;

    var byKind = (data && data.byKind) || {};
    if (summaryEl) {
      summaryEl.innerHTML =
        '<div class="cg-stat"><span class="cg-stat-num">' + esc(data.totalGaps || 0) + '</span><span class="cg-stat-lbl">Unique Gaps</span></div>' +
        '<div class="cg-stat"><span class="cg-stat-num">' + esc(data.totalDemand || 0) + '</span><span class="cg-stat-lbl">Total Asks</span></div>' +
        '<div class="cg-stat"><span class="cg-stat-num" style="color:#60a5fa">' + esc(byKind.missing_stance || 0) + '</span><span class="cg-stat-lbl">Missing Stances</span></div>' +
        '<div class="cg-stat"><span class="cg-stat-num" style="color:#f5d77a">' + esc(byKind.missing_wva || 0) + '</span><span class="cg-stat-lbl">Missing WvA</span></div>' +
        '<div class="cg-stat"><span class="cg-stat-num" style="color:#f472b6">' + esc(byKind.unprofiled_politician || 0) + '</span><span class="cg-stat-lbl">Unprofiled Officials</span></div>';
    }

    if (branchEl) {
      var branches = Array.isArray(data.byBranch) ? data.byBranch : [];
      if (!branches.length) {
        branchEl.innerHTML = '';
      } else {
        branchEl.innerHTML =
          '<button type="button" class="cg-chip" data-cg-branch="" aria-pressed="' + (state.branch === '' ? 'true' : 'false') + '">All Branches</button>' +
          branches.map(function (b) {
            var active = state.branch === b.branch_id;
            return '<button type="button" class="cg-chip" data-cg-branch="' + esc(b.branch_id) + '" aria-pressed="' + (active ? 'true' : 'false') + '" style="border-color:' + esc(b.color || '#334155') + '">' +
              '<span class="cg-dot" style="background:' + esc(b.color || '#94a3b8') + '"></span>' +
              esc(b.label) + ' <strong>(' + esc(b.demand) + ')</strong></button>';
          }).join('');
      }
    }

    var items = Array.isArray(data.items) ? data.items : [];
    if (!items.length) {
      bodyEl.innerHTML = '';
      if (emptyEl) emptyEl.style.display = '';
      return;
    }
    if (emptyEl) emptyEl.style.display = 'none';

    bodyEl.innerHTML = items.map(function (it, idx) {
      var km = KIND_META[it.kind] || { label: it.kind, color: '#cbd5e1', bg: 'rgba(148,163,184,0.14)', border: 'rgba(148,163,184,0.4)' };
      var personHtml = it.politician_id
        ? '<a href="/p/' + esc(it.politician_id) + '" target="_blank" rel="noopener" class="cg-link">' + esc(it.politician_name) + '</a>'
        : '<span>' + esc(it.politician_name) + '</span>';
      var topicHtml = it.topic_label
        ? esc(it.topic_label) + (it.topic_id ? ' <code class="cg-code">' + esc(it.topic_id) + '</code>' : '')
        : '<span class="cg-muted">Overall / General</span>';
      return '<tr>' +
        '<td class="cg-rank">#' + (idx + 1) + '</td>' +
        '<td><span class="cg-count">' + esc(it.count) + '</span></td>' +
        '<td><span class="cg-badge" style="color:' + km.color + ';background:' + km.bg + ';border-color:' + km.border + '">' + esc(km.label) + '</span></td>' +
        '<td>' + personHtml + '</td>' +
        '<td>' + topicHtml + '</td>' +
        '<td class="cg-muted">' + fmtWhen(it.last_seen) + '</td>' +
        '<td><button type="button" class="cg-resolve" data-cg-resolve="' + esc(it.key) + '">Resolve</button></td>' +
        '</tr>';
    }).join('');
  }

  function loadGaps() {
    setStatus('Loading anonymized Compass demand gaps…');
    getIdToken().then(function (tok) {
      if (!tok) { setStatus('Sign in as curator to view Compass demand gaps.'); return; }
      var qs = [];
      if (state.kind) qs.push('kind=' + encodeURIComponent(state.kind));
      if (state.branch) qs.push('branch=' + encodeURIComponent(state.branch));
      var url = API + (qs.length ? '?' + qs.join('&') : '');
      fetch(url, { headers: { Authorization: 'Bearer ' + tok }, cache: 'no-store' })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, body: j }; }); })
        .then(function (res) {
          if (!res.ok) {
            setStatus('Could not load demand gaps (' + res.status + '): ' + (res.body && res.body.error || 'error'));
            return;
          }
          setStatus(res.body.available ? 'Live from Netlify Blobs · zero PII stored.' : 'Netlify Blobs unavailable in this environment.');
          render(res.body);
        })
        .catch(function (err) {
          setStatus('Error loading demand gaps: ' + (err && err.message || err));
        });
    });
  }

  function resolveGap(key) {
    if (!key) return;
    getIdToken().then(function (tok) {
      if (!tok) return;
      fetch(API + '?key=' + encodeURIComponent(key), {
        method: 'DELETE',
        headers: { Authorization: 'Bearer ' + tok },
        cache: 'no-store'
      })
        .then(function (r) { return r.json(); })
        .then(function () {
          if (typeof window._showToast === 'function') window._showToast('Marked demand gap resolved');
          loadGaps();
        })
        .catch(function () {});
    });
  }

  function wire() {
    var rootEl = document.getElementById('compass-gaps');
    if (!rootEl || rootEl.dataset.cgWired) return;
    rootEl.dataset.cgWired = '1';

    rootEl.addEventListener('click', function (ev) {
      var kindBtn = ev.target && ev.target.closest ? ev.target.closest('[data-cg-kind]') : null;
      if (kindBtn) {
        state.kind = kindBtn.getAttribute('data-cg-kind') || '';
        rootEl.querySelectorAll('[data-cg-kind]').forEach(function (b) {
          b.setAttribute('aria-pressed', b === kindBtn ? 'true' : 'false');
        });
        loadGaps();
        return;
      }
      var brBtn = ev.target && ev.target.closest ? ev.target.closest('[data-cg-branch]') : null;
      if (brBtn) {
        state.branch = brBtn.getAttribute('data-cg-branch') || '';
        loadGaps();
        return;
      }
      var resBtn = ev.target && ev.target.closest ? ev.target.closest('[data-cg-resolve]') : null;
      if (resBtn) {
        resolveGap(resBtn.getAttribute('data-cg-resolve'));
        return;
      }
      var refBtn = ev.target && ev.target.closest ? ev.target.closest('#cg-refresh') : null;
      if (refBtn) {
        loadGaps();
      }
    });

    loadGaps();
  }

  root._pdxCompassGapsLoad = loadGaps;
  wire();
})(typeof window !== 'undefined' ? window : globalThis);
