/* ════════════════════════════════════════════════════════════════════════════
   PolitiDex — Compass Friendly Arrival Pop-Up (Reusable Site-Wide Component)
   window.PDXCompassPopup
   ────────────────────────────────────────────────────────────────────────────
   Friendly person-silhouette avatar with a warm chat bubble:
     "Hey! I'm Compass — got an issue with someone or want to talk through
      what matters to you?"
   Zero-dependency, dismissible (sessionStorage), keyboard accessible (Esc),
   ready to drop onto any PolitiDex page with <script src="/compass-popup.js" defer>.
   ════════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  var STORAGE_KEY = 'pdx_compass_popup_dismissed_v1';
  var STYLE_ID = 'pdx-compass-popup-style';
  var ROOT_ID = 'pdx-compass-popup';

  var DEFAULT_GREETING =
    "Hey! I'm Compass — got an issue with someone or want to talk through what matters to you?";
  var DEFAULT_SUB =
    'Talk or type in plain English. Nothing is ever saved without your click.';

  var CSS = [
    '#' + ROOT_ID + ' {',
    '  position: fixed; right: 1.15rem; bottom: 1.15rem; z-index: 9500;',
    '  max-width: min(23.5rem, calc(100vw - 2rem));',
    '  display: flex; align-items: flex-end; gap: 0.75rem;',
    '  font-family: "Barlow", system-ui, -apple-system, sans-serif;',
    '  color: #f3f7ff;',
    '  animation: pdxCompassPopIn 280ms cubic-bezier(.2,.8,.2,1) both;',
    '}',
    '#' + ROOT_ID + '[hidden] { display: none !important; }',
    '@keyframes pdxCompassPopIn {',
    '  from { opacity: 0; transform: translateY(14px) scale(0.97); }',
    '  to { opacity: 1; transform: translateY(0) scale(1); }',
    '}',
    '@media (prefers-reduced-motion: reduce) {',
    '  #' + ROOT_ID + ' { animation: none; }',
    '}',
    '.pdx-cp-avatar {',
    '  flex: none; width: 3.75rem; height: 3.75rem; border-radius: 999px;',
    '  background: linear-gradient(155deg, #1b2d52, #0d172d);',
    '  border: 2px solid #f5d77a;',
    '  box-shadow: 0 8px 24px rgba(0,0,0,0.45), 0 0 0 4px rgba(245,215,122,0.14);',
    '  display: grid; place-items: center; color: #fff7d6;',
    '}',
    '.pdx-cp-avatar svg { width: 2.3rem; height: 2.3rem; display: block; }',
    '.pdx-cp-bubble {',
    '  position: relative; flex: 1; min-width: 0;',
    '  background: #0f1a33; border: 1.5px solid rgba(245,215,122,0.55);',
    '  border-radius: 16px 16px 16px 4px; padding: 0.95rem 1.05rem 1rem;',
    '  box-shadow: 0 14px 36px rgba(0,0,0,0.52);',
    '}',
    '.pdx-cp-head {',
    '  display: flex; align-items: center; justify-content: space-between; gap: 0.5rem;',
    '  margin-bottom: 0.35rem;',
    '}',
    '.pdx-cp-badge {',
    '  font: 700 0.78rem/1 "Barlow Condensed", system-ui, sans-serif;',
    '  letter-spacing: 0.14em; text-transform: uppercase; color: #f5d77a;',
    '}',
    '.pdx-cp-badge-emblem { display: inline-block; width: 1.25rem; height: 1.25rem; object-fit: contain; vertical-align: -0.3rem; }',
    '.pdx-cp-close {',
    '  appearance: none; background: transparent; border: 1px solid rgba(255,255,255,0.18);',
    '  color: #c3d1ea; border-radius: 8px; width: 1.9rem; height: 1.9rem;',
    '  font-size: 1.15rem; line-height: 1; cursor: pointer;',
    '  display: grid; place-items: center;',
    '}',
    '.pdx-cp-close:hover, .pdx-cp-close:focus-visible { background: rgba(255,255,255,0.1); color: #fff; outline: 2px solid #f5d77a; outline-offset: 2px; }',
    '.pdx-cp-msg { margin: 0 0 0.4rem; font-size: 1.04rem; line-height: 1.45; font-weight: 600; color: #ffffff; }',
    '.pdx-cp-sub { margin: 0 0 0.8rem; font-size: 0.9rem; line-height: 1.4; color: #c3d1ea; }',
    '.pdx-cp-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }',
    '.pdx-cp-btn {',
    '  appearance: none; border-radius: 10px; padding: 0.62rem 0.95rem;',
    '  font: 700 0.95rem/1.1 "Barlow", system-ui, sans-serif; cursor: pointer;',
    '  min-height: 2.75rem; text-decoration: none; display: inline-flex; align-items: center; justify-content: center;',
    '}',
    '.pdx-cp-btn-primary {',
    '  background: #f5d77a; color: #0a1020; border: 1px solid #f5d77a;',
    '}',
    '.pdx-cp-btn-primary:hover, .pdx-cp-btn-primary:focus-visible { background: #ffe494; outline: 2px solid #fff; outline-offset: 2px; }',
    '.pdx-cp-btn-ghost {',
    '  background: rgba(255,255,255,0.06); color: #dce7fa; border: 1px solid rgba(255,255,255,0.18);',
    '}',
    '.pdx-cp-btn-ghost:hover, .pdx-cp-btn-ghost:focus-visible { background: rgba(255,255,255,0.14); outline: 2px solid #f5d77a; outline-offset: 2px; }'
  ].join('\n');

  var PERSON_SILHOUETTE_SVG =
    '<svg viewBox="0 0 48 48" fill="none" aria-hidden="true">' +
    '<circle cx="24" cy="17" r="8.5" fill="currentColor" opacity="0.95"/>' +
    '<path d="M9.5 40.5c1.2-7.8 6.9-12.5 14.5-12.5s13.3 4.7 14.5 12.5" fill="currentColor" opacity="0.92"/>' +
    '<circle cx="37.5" cy="11.5" r="5" fill="#f5d77a"/>' +
    '<path d="M37.5 8.2l1.2 2.4 2.1.9-2.1.9-1.2 2.4-1.2-2.4-2.1-.9 2.1-.9z" fill="#0a1020"/>' +
    '</svg>';

  function isDismissed() {
    try {
      return !!(root.sessionStorage && root.sessionStorage.getItem(STORAGE_KEY) === '1');
    } catch (e) {
      return false;
    }
  }

  function markDismissed(val) {
    try {
      if (!root.sessionStorage) return;
      if (val) root.sessionStorage.setItem(STORAGE_KEY, '1');
      else root.sessionStorage.removeItem(STORAGE_KEY);
    } catch (e) {}
  }

  function injectStyle(doc) {
    if (!doc || !doc.head || doc.getElementById(STYLE_ID)) return;
    var style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    doc.head.appendChild(style);
  }

  function mount(opts) {
    opts = opts || {};
    var doc = opts.document || root.document;
    if (!doc || !doc.body) return null;

    injectStyle(doc);

    var existing = doc.getElementById(ROOT_ID);
    if (existing) {
      if (opts.forceShow) {
        markDismissed(false);
        existing.hidden = false;
      }
      return existing;
    }

    var wrap = doc.createElement('aside');
    wrap.id = ROOT_ID;
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-label', 'Compass greeting');
    if (!opts.forceShow && isDismissed()) {
      wrap.hidden = true;
    }

    var greeting = opts.greeting || DEFAULT_GREETING;
    var subtext = opts.subtext || DEFAULT_SUB;
    var ctaLabel = opts.ctaLabel || 'Talk with Compass';
    var href = opts.href || '/compass.html';

    wrap.innerHTML =
      '<div class="pdx-cp-avatar" aria-hidden="true">' + PERSON_SILHOUETTE_SVG + '</div>' +
      '<div class="pdx-cp-bubble">' +
        '<div class="pdx-cp-head">' +
          '<span class="pdx-cp-badge"><img class="pdx-cp-badge-emblem" src="/assets/compass-truth-north.png" alt="" aria-hidden="true" width="20" height="20" /> Compass &middot; Moral Compass Guide</span>' +
          '<button type="button" class="pdx-cp-close" aria-label="Dismiss Compass greeting">&times;</button>' +
        '</div>' +
        '<p class="pdx-cp-msg"></p>' +
        '<p class="pdx-cp-sub"></p>' +
        '<div class="pdx-cp-actions">' +
          '<button type="button" class="pdx-cp-btn pdx-cp-btn-primary" data-cp-cta="1"></button>' +
          '<button type="button" class="pdx-cp-btn pdx-cp-btn-ghost" data-cp-dismiss="1">Not right now</button>' +
        '</div>' +
      '</div>';

    wrap.querySelector('.pdx-cp-msg').textContent = greeting;
    wrap.querySelector('.pdx-cp-sub').textContent = subtext;
    wrap.querySelector('[data-cp-cta]').textContent = ctaLabel;

    function dismiss() {
      wrap.hidden = true;
      markDismissed(true);
      if (typeof opts.onDismiss === 'function') opts.onDismiss();
    }

    wrap.querySelector('.pdx-cp-close').addEventListener('click', dismiss);
    wrap.querySelector('[data-cp-dismiss]').addEventListener('click', dismiss);
    wrap.querySelector('[data-cp-cta]').addEventListener('click', function () {
      wrap.hidden = true;
      markDismissed(true);
      if (typeof opts.onStart === 'function') {
        opts.onStart();
      } else if (root.location) {
        root.location.href = href;
      }
    });

    doc.body.appendChild(wrap);
    return wrap;
  }

  function show(opts) {
    markDismissed(false);
    var doc = (opts && opts.document) || root.document;
    var el = doc && doc.getElementById(ROOT_ID);
    if (el) {
      el.hidden = false;
      return el;
    }
    return mount(Object.assign({}, opts, { forceShow: true }));
  }

  function dismiss(doc) {
    var d = doc || root.document;
    var el = d && d.getElementById(ROOT_ID);
    if (el) el.hidden = true;
    markDismissed(true);
  }

  root.PDXCompassPopup = {
    STORAGE_KEY: STORAGE_KEY,
    DEFAULT_GREETING: DEFAULT_GREETING,
    PERSON_SILHOUETTE_SVG: PERSON_SILHOUETTE_SVG,
    mount: mount,
    show: show,
    dismiss: dismiss,
    isDismissed: isDismissed
  };
})(typeof window !== 'undefined' ? window : globalThis);
