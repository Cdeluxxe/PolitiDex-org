/* Evidence Locker view for a profile's Word or Action box.
   /evidence?pol=<id>&lens=<lens>&kind=word|action
   Lists the stated words or scored actions that the active Word vs Action lens counts,
   so the Locker count matches the box that opened it. */
(function () {
  'use strict';
  if (window.PDXLockerLens) return;

  function param(name) {
    try { return new URLSearchParams(location.search).get(name) || ''; } catch (e) { return ''; }
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[src="' + src + '"]');
      if (existing) {
        if (existing.dataset.pdxLoaded === '1') { resolve(); return; }
        existing.addEventListener('load', function () { resolve(); });
        existing.addEventListener('error', reject);
        setTimeout(resolve, 8000);
        return;
      }
      var s = document.createElement('script');
      s.src = src;
      s.defer = true;
      s.onload = function () { s.dataset.pdxLoaded = '1'; resolve(); };
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  function lensLabel(pid, lens) {
    var VR = window.PDXVotingRecord;
    var exec = false, gov = false;
    try { exec = !!(VR && VR.usesExecutiveLenses && VR.usesExecutiveLenses(pid)); } catch (e) {}
    try { gov = !!(VR && VR.usesGovernorLenses && VR.usesGovernorLenses(pid)); } catch (e) {}
    if (gov) {
      if (lens === 'gov_signed' || lens === 'bundled') return 'Signed';
      if (lens === 'gov_ordered') return 'Ordered';
      if (lens === 'gov_board') return 'Board-approved';
      return 'All Actions';
    }
    if (exec) return lens === 'bundled' ? 'Bills Signed or Vetoed' : 'All Actions';
    if (lens === 'focused') return 'Focused';
    if (lens === 'bundled') return 'Omnibus Bills';
    return 'All Votes';
  }
  function mapped(VR, r) {
    if (!r) return false;
    var n = 0;
    try { n = VR._distinctIssueCount(r) || 0; } catch (e) { n = 0; }
    return n >= 1 || ((r.issues || []).length > 0);
  }
  function stashed(pid, lens) {
    try {
      var raw = sessionStorage.getItem('pdx_locker_lens');
      if (!raw) return null;
      var v = JSON.parse(raw);
      if (!v || v.pid !== pid || v.lens !== lens) return null;
      if (Date.now() - (v.ts || 0) > 30 * 60 * 1000) return null;
      return v;
    } catch (e) { return null; }
  }
  function actionRows(pid, lens) {
    var bag = stashed(pid, lens);
    if (bag && bag.actions && bag.actions.length) return bag.actions;
    var VR = window.PDXVotingRecord;
    if (!VR || typeof VR.memberRecords !== 'function') return [];
    var recs = [];
    var run = function () { recs = VR.memberRecords(pid) || []; };
    if (typeof VR.withBillFocusLens === 'function') VR.withBillFocusLens(lens, run);
    else run();
    var exec = false;
    try { exec = typeof VR.usesExecutiveLenses === 'function' && VR.usesExecutiveLenses(pid); } catch (e) {}
    if (exec && (!lens || lens === 'all' || lens === 'focused')) {
      recs = recs.filter(function (r) { return mapped(VR, r); });
    }
    return recs;
  }
  function wordRows(pid, lens) {
    var bag = stashed(pid, lens);
    if (bag && bag.words && bag.words.length) return bag.words;
    var VR = window.PDXVotingRecord;
    var rows = [];
    var run = function () {
      try {
        var r = window.PDXWordAction && window.PDXWordAction.read ? window.PDXWordAction.read(pid) : null;
        rows = (r && r.tested) || [];
      } catch (e) { rows = []; }
    };
    if (VR && typeof VR.withBillFocusLens === 'function') VR.withBillFocusLens(lens, run);
    else run();
    return rows;
  }
  function sourceHtml(sources) {
    if (!sources || !sources.length) return '';
    var s = sources[0] || {};
    var label = s.label || 'Source';
    if (s.url && /^https?:/i.test(s.url)) {
      return '<a class="pdx-ll-src" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(label) + '</a>';
    }
    return '<span class="pdx-ll-src">' + esc(label) + '</span>';
  }
  function render(pid, lens, kind) {
    var host = document.getElementById('evidence-locker') || document.body;
    var old = document.getElementById('pdx-locker-lens');
    if (old) old.remove();
    var box = document.createElement('section');
    box.id = 'pdx-locker-lens';
    box.className = 'pdx-ll';
    box.setAttribute('aria-live', 'polite');
    var label = lensLabel(pid, lens);
    var rows = kind === 'action' ? actionRows(pid, lens) : wordRows(pid, lens);
    var noun = kind === 'action' ? (rows.length === 1 ? 'action' : 'actions') : (rows.length === 1 ? 'stated word' : 'stated words');
    var title = kind === 'action' ? 'Actions' : 'Word';
    var html = '<div class="pdx-ll-head"><p class="pdx-ll-kicker">Evidence Locker · ' + esc(label) + '</p>' +
      '<h2>' + esc(title) + ': ' + rows.length + ' ' + esc(noun) + '</h2>' +
      '<p class="pdx-ll-sub">These are the ' + esc(kind === 'action' ? 'actions' : 'stated words') +
      ' counted by the ' + esc(label) + ' lens on this profile.</p>' +
      '<p><a class="pdx-ll-back" href="/p/' + encodeURIComponent(pid) + '">← Back to profile</a></p></div><ol class="pdx-ll-list">';
    rows.forEach(function (it) {
      if (kind === 'action') {
        var when = it.date ? String(it.date).slice(0, 10) : '';
        html += '<li class="pdx-ll-item"><b>' + esc(it.title || it.number || 'Action') + '</b>' +
          '<span class="pdx-ll-meta">' + esc([it.number, it.action || it.position, when].filter(Boolean).join(' · ')) + '</span></li>';
      } else {
        html += '<li class="pdx-ll-item"><b>' + esc(it.label || it.issueKey || 'Stated position') + '</b>' +
          (it.text ? '<blockquote class="pdx-ll-quote">' + esc(it.text) + '</blockquote>' : '') +
          sourceHtml(it.sources) + '</li>';
      }
    });
    html += '</ol>';
    box.innerHTML = html;
    host.insertBefore(box, host.firstChild);
    document.documentElement.classList.add('pdx-locker-lens-on');
  }
  function style() {
    if (document.getElementById('pdx-ll-css')) return;
    var st = document.createElement('style');
    st.id = 'pdx-ll-css';
    st.textContent =
      '.pdx-ll{margin:0 0 1rem;padding:0.9rem 0.85rem 1rem;border:1px solid rgba(147,197,253,.28);border-radius:14px;background:rgba(8,14,30,.72);color:#e6eefb}' +
      '.pdx-ll-kicker{margin:0 0 .25rem;font:700 .72rem/1.2 "Barlow Condensed",sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#9fb4d4}' +
      '.pdx-ll h2{margin:0 0 .3rem;font:800 1.35rem/1.15 "Barlow Condensed",sans-serif;color:#fff}' +
      '.pdx-ll-sub{margin:0 0 .45rem;color:#c5d4ea;font-size:.86rem}' +
      '.pdx-ll-back{color:#bfdbfe}' +
      '.pdx-ll-list{margin:.6rem 0 0;padding:0;list-style:none;display:grid;gap:.55rem}' +
      '.pdx-ll-item{padding:.55rem .65rem;border:1px solid rgba(148,163,184,.22);border-radius:10px;background:rgba(15,23,42,.55)}' +
      '.pdx-ll-item b{display:block;color:#f8fafc}' +
      '.pdx-ll-quote{margin:.35rem 0;color:#e2e8f0;font-size:.9rem;line-height:1.4}' +
      '.pdx-ll-meta,.pdx-ll-src{display:block;margin-top:.2rem;color:#9fb4d4;font-size:.78rem}' +
      'html.pdx-locker-lens-on #evidence-locker .el-shell{display:none!important}';
    document.head.appendChild(st);
  }
  async function boot() {
    var pid = param('pol');
    var lens = param('lens');
    var kind = param('kind');
    if (!pid || !lens || (kind !== 'word' && kind !== 'action')) return;
    style();
    try {
      if (!window.PDXVotingRecord) await loadScript('/voting-record.js');
      if (!window.PDXConsistency) await loadScript('/consistency.js');
      if (!window.PDXWordAction) await loadScript('/word-action.js');
    } catch (e) {}
    var VR = window.PDXVotingRecord;
    if (VR && typeof VR.fetchMember === 'function') {
      try {
        var data = await VR.fetchMember(pid, { pageSize: 1000 });
        if (data && data.items && typeof VR.noteMember === 'function') VR.noteMember(pid, data.items);
      } catch (e) {}
    }
    var tries = 0;
    (function paint() {
      tries++;
      render(pid, lens, kind);
      var n = document.querySelectorAll('#pdx-locker-lens .pdx-ll-item').length;
      if (n === 0 && tries < 12) setTimeout(paint, 500);
    })();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  window.PDXLockerLens = { boot: boot };
})();
