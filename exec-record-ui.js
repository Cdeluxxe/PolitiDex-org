// PolitiDex — the Official Record's link into the Full Executive Record.
// The Full Executive Record drawer holds the actions themselves. This keeps the
// #pdxsec-exec-record anchor so older links still land, plus one short link that
// opens that drawer. Data is read from the DOM-free exec-record.js.
(function () {
  'use strict';
  if (window.PDXExecRecordUI) return; // idempotent

  function EX() { return window.PDXExecRecord || null; }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // In-context education, guarded exactly as consistency.js guards it: with
  // pdx-learn.js absent this is plain escaped text and the pill is nothing, so every
  // surface below still renders.
  function LT(key, text) {
    try {
      if (window.PDXLearn && typeof window.PDXLearn.term === 'function') return window.PDXLearn.term(key, text);
    } catch (e) {}
    return esc(text);
  }

  function ensureStyles() {
    try {
      if (typeof document === 'undefined' || document.getElementById('pdx-execrecord-css')) return;
      var st = document.createElement('style');
      st.id = 'pdx-execrecord-css';
      st.textContent =
        '.pdxer-embed-link{margin:.6rem 0 .2rem;}' +
        '.pdxer-full-link{display:flex;align-items:center;justify-content:space-between;gap:.5rem;width:100%;min-height:2.6rem;padding:.55rem .75rem;border:1px solid rgba(147,197,253,.3);border-radius:.65rem;background:rgba(96,165,250,.08);color:#dbeafe;font:inherit;font-size:.8rem;font-weight:600;text-align:left;cursor:pointer;}' +
        '.pdxer-full-link:focus-visible{outline:2px solid #7fb4ff;outline-offset:2px;}';
      (document.head || document.documentElement).appendChild(st);
    } catch (e) { /* styling is not load-bearing; the markup reads without it */ }
  }

  // Published for the issue dossier, which reads the same threshold from here.
  var NARROW_AT = 45;

  function embedHtml(pid) {
    try {
      var ex = EX();
      if (!ex || !pid || typeof ex.eligible !== 'function' || !ex.eligible(pid)) return '';
      var sum = ex.summary(pid, { allTerms: true });
      if (!sum) return '';
      var docs = sum.actions.total + (sum.unstatedStanding || 0);
      if (!docs) return '';
      ensureStyles();
      return '<div class="pdxer pdxer-embed pdxer-embed-link" id="pdxsec-exec-record" data-pdxer-pid="' + esc(pid) + '">' +
        '<button type="button" class="pdxer-full-link" onclick="window._pdxOpenFullRecord&&window._pdxOpenFullRecord()">' +
          '✒️ See all ' + docs + ' ' + LT('execrecord', 'executive actions') + ' in the Full Executive Record <span aria-hidden="true">↓</span>' +
        '</button>' +
      '</div>';
    } catch (e) { return ''; }
  }

  window.PDXExecRecordUI = {
    embedHtml: embedHtml,
    NARROW_AT: NARROW_AT
  };
})();
