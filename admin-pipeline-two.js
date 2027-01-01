/* admin-pipeline-two.js — Pipeline Two review queue on /admin.
   Lists the cards the Pipeline Two intake routed to review (and, by filter,
   published, rejected and duplicate cards), all labeled pipeline_two.
   Reads GET /api/admin/pipeline-two with the curator's Firebase ID token;
   Approve / Reject post back to the same route. */
(function () {
  'use strict';
  var root = document.getElementById('pipeline-two-body');
  if (!root) return;
  var state = { decision: 'review', lane: '' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  async function token() {
    try {
      var u = window.firebase && window.firebase.auth && window.firebase.auth().currentUser;
      return u ? await u.getIdToken() : null;
    } catch (e) { return null; }
  }
  function conflictHtml(c) {
    if (!c || !Array.isArray(c.existing) || !c.incoming) return '';
    function side(label, x) {
      return '<p class="text-xs text-steel-300 mt-1"><strong>' + esc(label) + ' (' + esc(x.stance) + ')</strong>: “' +
        esc(x.quote || '') + '” <a class="underline" href="' + esc(/^https?:\/\//.test(String(x.sourceUrl || '')) ? x.sourceUrl : '#') +
        '" target="_blank" rel="noopener">' + esc(x.sourceLabel || 'Source') + '</a> · ' + esc(x.date || 'date not recorded') + '</p>';
    }
    return '<div class="mt-2"><p class="text-xs text-amber-300">Recorded direction conflict</p>' +
      c.existing.map(function (x) { return side('Existing card', x); }).join('') + side('New quote', c.incoming) + '</div>';
  }
  function setPending(text) {
    var el = document.getElementById('pipeline-two-count');
    if (el) el.textContent = text;
  }
  async function load() {
    var t = await token();
    if (!t) { setPending('Count unavailable'); root.innerHTML = '<p class="text-steel-300">Sign in as the curator to see the Pipeline Two queue.</p>'; return; }
    var qs = '?decision=' + encodeURIComponent(state.decision) + (state.lane ? '&lane=' + encodeURIComponent(state.lane) : '') + (state.decision === 'review' ? '&review_status=pending' : '');
    var res = await fetch('/api/admin/pipeline-two' + qs, { headers: { authorization: 'Bearer ' + t } });
    if (!res.ok) { setPending('Count unavailable'); root.innerHTML = '<p class="text-steel-300">Pipeline Two queue unavailable (' + res.status + ').</p>'; return; }
    var body = await res.json();
    // The API returns totals for every decision and status, beyond the rows shown and whichever filter is open.
    var pending = 0;
    if (Array.isArray(body.counts)) {
      body.counts.forEach(function (c) {
        if (c && c.decision === 'review' && c.review_status === 'pending' && (!state.lane || c.source_lane === state.lane)) pending += Number(c.n) || 0;
      });
    } else if (state.decision === 'review') {
      pending = (body.rows || []).filter(function (r) { return r.decision === 'review' && r.review_status === 'pending'; }).length;
    }
    setPending(pending.toLocaleString('en-US') + ' pending');
    var counts = (body.counts || []).map(function (c) { return esc(c.decision) + ' / ' + esc(c.source_lane) + ': ' + c.n; }).join(' · ');
    var html = '<p class="text-sm text-steel-300 mb-3">' + (counts || 'No Pipeline Two cards yet.') + '</p>';
    html += '<div class="flex flex-wrap gap-2 mb-4 adm-queue-filters">' + ['review', 'attached', 'published', 'rejected', 'duplicate'].map(function (d) {
      return '<button data-p2-decision="' + d + '" class="px-3 py-1 rounded border border-white/20 text-sm ' + (state.decision === d ? 'bg-white/20 text-white' : 'text-steel-300') + '">' + d + '</button>';
    }).join('') + '<select data-p2-lane class="bg-navy-900 text-sm text-steel-200 border border-white/20 rounded px-2">' + ['', 'govinfo_hearing', 'youtube', 'x', 'speech'].map(function (l) {
      return '<option value="' + l + '"' + (state.lane === l ? ' selected' : '') + '>' + (l || 'all lanes') + '</option>';
    }).join('') + '</select></div>';
    if (!body.rows.length) html += '<p class="text-steel-300">Nothing here.</p>';
    body.rows.forEach(function (r) {
      var reasons = Array.isArray(r.reasons) ? r.reasons : [];
      html += '<div class="border border-white/10 rounded-lg p-4 mb-3" data-p2-card>' +
        '<div class="flex flex-wrap justify-between gap-2"><strong class="text-white">' + esc(r.politician_id) + ' · ' + esc(r.issue_key) + ' · ' + esc(r.stance) + '</strong>' +
        '<span class="text-xs text-steel-300">pipeline_two · ' + esc(r.source_lane) + ' · ' + esc(r.decision) + ' · ' + esc(r.review_status) + ' · confidence ' + esc(r.confidence) + '</span></div>' +
        '<p class="text-steel-100 mt-2">' + esc(r.summary || '') + '</p>' +
        '<p class="text-sm text-steel-300 mt-1">“' + esc(r.quote) + '”</p>' +
        '<p class="text-xs mt-1"><a class="underline text-steel-200" href="' + esc(r.source_url) + '" target="_blank" rel="noopener">' + esc(r.source_label || r.source_url) + '</a></p>' +
        (reasons.length ? '<p class="text-xs text-amber-300 mt-1">' + esc(reasons.join('; ')) + '</p>' : '') +
        conflictHtml(r.conflict) +
        (r.decision === 'review' && r.review_status === 'pending' ? '<div class="mt-2 flex gap-2"><button data-p2-act="approve" data-id="' + r.id + '" class="px-3 py-1 rounded bg-emerald-600 text-white text-sm">Approve</button><button data-p2-act="reject" data-id="' + r.id + '" class="px-3 py-1 rounded bg-crimson-600 text-white text-sm">Reject</button></div>' : '') +
        '</div>';
    });
    root.innerHTML = html;
    // Keep the next card ready to review; the rest open with one tap, so the alerts below stay within reach.
    var list = Array.prototype.slice.call(root.querySelectorAll('[data-p2-card]'));
    if (list.length > 1) {
      var more = document.createElement('details');
      more.className = 'adm-queue-more';
      more.open = moreOpen();
      more.innerHTML = '<summary>More cards (' + (list.length - 1) + ')</summary>';
      root.appendChild(more);
      list.slice(1).forEach(function (card) { more.appendChild(card); });
      more.querySelector('summary').addEventListener('click', function () {
        try { localStorage.setItem('pdx-admin-review-more', more.open ? '0' : '1'); } catch (e) {}
        expanded = !more.open;
      });
    }
  }
  var expanded = false;
  function moreOpen() {
    try {
      var v = localStorage.getItem('pdx-admin-review-more');
      if (v !== null) return v === '1';
    } catch (e) {}
    return expanded;
  }
  root.addEventListener('click', async function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.p2Decision) { state.decision = b.dataset.p2Decision; load(); return; }
    if (b.dataset.p2Act) {
      var t = await token();
      if (!t) return;
      var res = await fetch('/api/admin/pipeline-two', { method: 'POST', headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify({ id: Number(b.dataset.id), action: b.dataset.p2Act }) });
      if (!res.ok) { var e = await res.json().catch(function () { return {}; }); alert(e.error || ('Failed (' + res.status + ')')); }
      load();
    }
  });
  root.addEventListener('change', function (ev) {
    if (ev.target && ev.target.matches('[data-p2-lane]')) { state.lane = ev.target.value; load(); }
  });
  window.PDXPipelineTwoAdminLoad = load;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(load, 1500); });
  else setTimeout(load, 1500);
})();
