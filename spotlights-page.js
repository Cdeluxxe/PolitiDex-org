/* spotlights-page.js — category tabs for the /spotlights hub.
   Shows or hides the four category sections (Issue, Politician, Bill,
   Executive Action). The live sections are painted by spotlights-live.js.
   The Issue shelf itself is painted by spotlight-hub.js, unchanged. */
(function () {
  'use strict';
  var TABS = ['all', 'issues', 'politicians', 'bills', 'exec'];
  var tabs = Array.prototype.slice.call(document.querySelectorAll('[data-sph-tab]'));
  var sections = Array.prototype.slice.call(document.querySelectorAll('[data-sph-cat]'));
  if (!tabs.length) return;

  function select(key, updateHash) {
    if (TABS.indexOf(key) < 0) key = 'all';
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-sph-tab') === key;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
    });
    sections.forEach(function (s) {
      s.hidden = !(key === 'all' || s.getAttribute('data-sph-cat') === key);
    });
    if (updateHash) {
      try { history.replaceState(null, '', key === 'all' ? location.pathname + location.search : '#' + key); } catch (e) {}
    }
  }

  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(t.getAttribute('data-sph-tab'), true); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var n = tabs[(i + d + tabs.length) % tabs.length];
      n.focus();
      select(n.getAttribute('data-sph-tab'), true);
    });
  });

  function fromHash() {
    var h = (location.hash || '').replace(/^#/, '');
    if (h === 'records') h = 'bills'; // old Bill & Record tab address
    select(TABS.indexOf(h) > 0 ? h : 'all', false);
  }
  window.addEventListener('hashchange', fromHash);
  fromHash();

  // Issue count on the tab, read from the same index the shelf renders.
  (function count(tries) {
    var api = window.PDXSpotlight;
    var el = document.getElementById('sph-issue-n');
    if (api && typeof api.list === 'function' && el) {
      var n = (api.list() || []).length;
      if (n) { el.textContent = String(n); return; }
    }
    if (tries > 40) return;
    setTimeout(function () { count(tries + 1); }, 200);
  })(0);
})();
