/* issue-guide.js — THE ISSUE GUIDE ON /stances
   Browse Issues is the issues page, so it should also teach the issues: what
   each one means, which way "support" and "oppose" point, and which family it
   belongs to. Definitions come from PDXIssueScope (issue-scope.js, the locked
   scope and polarity sentences); families come from PDXIssueSubtopicTree.
   "Set your stance" writes through PDXStances (pdx_my_stances_v1), the same
   store /align, /my-stances and the profile read, so a pick here counts there.
   "Ask Compass" opens Compass with a question about that exact issue. */
(function () {
  'use strict';
  if (window.PDXIssueGuide) return;

  function G(n) { try { return window[n]; } catch (e) { return null; } }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function loadScript(src) {
    return new Promise(function (res) {
      if (document.querySelector('script[src="' + src + '"]')) { res(true); return; }
      var s = document.createElement('script');
      s.src = src; s.defer = true;
      s.onload = function () { res(true); };
      s.onerror = function () { res(false); };
      document.head.appendChild(s);
    });
  }
  var ready = null;
  function ensureModules() {
    if (ready) return ready;
    var jobs = [];
    if (!G('PDXIssueScope')) jobs.push(loadScript('/issue-scope.js'));
    if (!G('PDXStances')) jobs.push(loadScript('/my-stances.js'));
    ready = Promise.all(jobs);
    return ready;
  }

  function labelOf(k) {
    var T = G('PDXIssueSubtopicTree');
    try { var n = T && T.node(k); if (n && n.label) return n.label; } catch (e) {}
    var M = G('ISSUE_MAP');
    if (M && M[k] && M[k].label) return M[k].label;
    return k;
  }
  function scopeOf(k) {
    var S = G('PDXIssueScope');
    try { return S && typeof S.read === 'function' ? S.read(k) : null; } catch (e) { return null; }
  }
  function familyHtml(k) {
    var T = G('PDXIssueSubtopicTree');
    if (!T || typeof T.node !== 'function') return '';
    var n = null;
    try { n = T.node(k); } catch (e) {}
    if (!n) return '';
    var anc = [];
    try { anc = T.ancestorsOf(k) || []; } catch (e) {}
    var chain = anc.concat([k]);
    var crumbs = chain.map(function (a, i) {
      return '<span class="ig-crumb' + (i === chain.length - 1 ? ' is-here' : '') + '">' + esc(labelOf(a)) + '</span>';
    }).join('<span class="ig-crumb-sep" aria-hidden="true">›</span>');
    var kids = [];
    try { kids = T.childrenOf(k) || []; } catch (e) {}
    var sibs = [];
    try { sibs = T.siblingsOf(k) || []; } catch (e) {}
    var pill = function (x) {
      // Each branch / related chip wears its own issue's topic colour (issue-colors.js).
      var IC = G('PDXIssueColors');
      var ic = '';
      try { ic = (IC && typeof IC.styleFor === 'function') ? (IC.styleFor(x) || '') : ''; } catch (e) { ic = ''; }
      return '<button type="button" class="ig-fam-pill" data-ig-open="' + esc(x) + '"' +
        (ic ? ' style="' + esc(ic) + '"' : '') + '>' + esc(labelOf(x)) + '</button>';
    };
    return '<div class="ig-block ig-family"><div class="ig-h">Where it sits in the issue tree</div>' +
      '<div class="ig-crumbs">' + crumbs + '</div>' +
      (kids.length ? '<div class="ig-fam-row"><span class="ig-fam-lbl">Branches off this issue</span>' + kids.map(pill).join('') + '</div>' : '') +
      (sibs.length ? '<div class="ig-fam-row"><span class="ig-fam-lbl">Related issues</span>' + sibs.slice(0, 8).map(pill).join('') + '</div>' : '') +
      '</div>';
  }

  function stanceCount() {
    var PS = G('PDXStances');
    try { if (PS && typeof PS.count === 'function') return PS.count(); } catch (e) {}
    return null;
  }
  function myPosition(k) {
    var PS = G('PDXStances');
    try { if (PS && typeof PS.get === 'function') { var r = PS.get(k); return r ? r.position : null; } } catch (e) {}
    return null;
  }
  var PICKS = [
    { key: 'support', ic: '👍', label: 'Support' },
    { key: 'oppose', ic: '👎', label: 'Oppose' },
    { key: 'mixed', ic: '⚖️', label: 'Mixed / not sure' }
  ];
  function setStanceHtml(k) {
    var M = G('ISSUE_MAP');
    if (!G('PDXStances') || !M || !M[k]) return '';
    var cur = myPosition(k);
    var n = stanceCount();
    var btns = PICKS.map(function (o) {
      var on = cur === o.key;
      return '<button type="button" class="ig-pick ig-pick--' + o.key + (on ? ' is-on' : '') + '" data-ig-pick="' + o.key +
        '" data-ig-key="' + esc(k) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + o.ic + ' ' + o.label + '</button>';
    }).join('');
    return '<div class="ig-block ig-stance" data-ig-stance="' + esc(k) + '">' +
      '<div class="ig-h">🎯 Set your stance</div>' +
      '<p class="ig-p">Your pick is saved to My Stances, the same positions the Alignment Tool uses to show which politicians line up with you.</p>' +
      '<div class="ig-picks">' + btns + '</div>' +
      '<div class="ig-stance-foot">' +
        '<span class="ig-count">' + (cur ? '✓ Saved. ' : '') + (n == null ? '' : 'You have set <b>' + n + '</b> issue' + (n === 1 ? '' : 's') + '.') + '</span>' +
        '<a class="ig-link" href="/align">See your alignment →</a>' +
      '</div></div>';
  }

  function guideHtml(k) {
    var sc = scopeOf(k);
    var M = G('ISSUE_MAP') || {};
    var label = (sc && sc.label) || (M[k] && M[k].label) || labelOf(k);
    var means = '';
    if (sc && sc.inn) means = sc.inn;
    else if (sc && sc.def) means = sc.def;
    else if (sc && sc.chip) means = sc.chip;
    else if (M[k] && M[k].chip) means = M[k].chip;
    var poled = !sc || sc.poled !== false;
    var pole = sc && sc.pole ? sc.pole : '';
    var sides;
    if (!poled) {
      sides = '<p class="ig-p">' + esc(pole) + '</p>';
    } else {
      sides = '<div class="ig-sides">' +
        '<div class="ig-side ig-side--for"><div class="ig-side-h">👍 Support · advances it</div><p>You back the direction in the title: “' + esc(label) + '”.</p></div>' +
        '<div class="ig-side ig-side--against"><div class="ig-side-h">👎 Oppose · against it</div><p>You push back on that direction.</p></div>' +
        '</div>' + (pole ? '<p class="ig-p ig-pole">' + esc(pole) + '</p>' : '');
    }
    return '<div class="ig-guide" data-ig-guide="' + esc(k) + '">' +
      '<div class="ig-top"><span class="ig-eyebrow">🧭 Issue guide</span><span class="ig-title">' + esc(label) + '</span>' +
        '<span class="ig-key">key: ' + esc(k) + '</span></div>' +
      '<div class="ig-block"><div class="ig-h">What this issue means</div>' +
        '<p class="ig-p">' + esc(means || 'No definition on file yet.') + '</p>' +
        (sc && sc.note ? '<p class="ig-p ig-note">' + esc(sc.note) + '</p>' : '') + '</div>' +
      '<div class="ig-block"><div class="ig-h">The two sides</div>' + sides +
        (sc && sc.out ? '<details class="ig-out"><summary>What this issue does not cover</summary><p class="ig-p">' + esc(sc.out) + '</p></details>' : '') +
      '</div>' +
      familyHtml(k) +
      // The general "Set your stance" block was removed from the issue detail:
      // the "Adopt this stance / Where do you stand?" card above already sets it.
      '<div class="ig-actions">' +
        '<button type="button" class="ig-compass" data-ig-compass="' + esc(k) + '"><img class="ig-compass-emblem" src="/assets/compass-truth-north.png" alt="" aria-hidden="true" width="20" height="20" /> Ask Compass about this issue</button>' +
        '<a class="ig-link" href="/i/' + encodeURIComponent(k) + '">Open the full issue file →</a>' +
      '</div></div>';
  }

  function introHtml() {
    var n = stanceCount();
    return '<details class="ig-intro" id="ig-intro"><summary><span class="ig-intro-ico" aria-hidden="true">🧭</span> How PolitiDex issues work' +
      '<span class="ig-intro-sub">families, keys, directions and your own stances</span></summary>' +
      '<div class="ig-intro-grid">' +
        '<div><b>Families.</b> Every issue belongs to one of 14 core topics, like Economy or Healthcare. Open a core topic below to see its issues, and open an issue’s ▸ arrow to see the narrower issues that branch off it.</div>' +
        '<div><b>Keys.</b> Each issue has one short key, like <code>cost_living</code>. Stances, votes and bills are all tied to that key, so the same issue means the same thing everywhere on PolitiDex.</div>' +
        '<div><b>Directions.</b> An issue’s title is its direction. Supporting it, or a vote that advances it, moves toward the title. Opposing it moves away. A few “balance” issues name a middle ground and have no for-or-against.</div>' +
        '<div><b>Get to know an issue.</b> Tap <b>Guide</b> on any issue, or open it, to read what it means, see both sides, set your own stance, or ask Compass to walk you through it.' +
          (n == null ? '' : ' You have set <b>' + n + '</b> issue' + (n === 1 ? '' : 's') + ' so far.') + '</div>' +
      '</div></details>';
  }

  // ── Drawer for issues opened from the tree (including ones with no card) ──
  function drawer() {
    var d = document.getElementById('ig-drawer');
    if (d) return d;
    d = document.createElement('div');
    d.id = 'ig-drawer';
    d.className = 'ig-drawer';
    d.hidden = true;
    d.innerHTML = '<div class="ig-drawer-back" data-ig-close></div>' +
      '<div class="ig-drawer-panel" role="dialog" aria-modal="true" aria-label="Issue guide">' +
      '<button type="button" class="ig-drawer-x" data-ig-close aria-label="Close the issue guide">✕</button>' +
      '<div class="ig-drawer-body"></div></div>';
    document.body.appendChild(d);
    return d;
  }
  function openDrawer(k) {
    ensureModules().then(function () {
      var d = drawer();
      d.querySelector('.ig-drawer-body').innerHTML = guideHtml(k);
      d.hidden = false;
      document.documentElement.classList.add('ig-drawer-open');
    });
  }
  function closeDrawer() {
    var d = document.getElementById('ig-drawer');
    if (d) d.hidden = true;
    document.documentElement.classList.remove('ig-drawer-open');
  }

  function refreshGuides() {
    document.querySelectorAll('[data-ig-guide]').forEach(function (g) {
      var k = g.getAttribute('data-ig-guide');
      var tmp = document.createElement('div');
      tmp.innerHTML = guideHtml(k);
      if (tmp.firstChild) g.parentNode.replaceChild(tmp.firstChild, g);
    });
    var intro = document.getElementById('ig-intro');
    if (intro) {
      var open = intro.open;
      var tmp2 = document.createElement('div');
      tmp2.innerHTML = introHtml();
      if (tmp2.firstChild) { tmp2.firstChild.open = open; intro.parentNode.replaceChild(tmp2.firstChild, intro); }
    }
  }

  function decorate() {
    var body = document.getElementById('sl-body');
    if (!body) return;
    // Intro strip on the browse view, above the toolbar.
    var toolbar = document.getElementById('sl-toolbar');
    if (toolbar && !document.getElementById('ig-intro')) {
      var wrap = document.createElement('div');
      wrap.innerHTML = introHtml();
      toolbar.parentNode.insertBefore(wrap.firstChild, toolbar);
    }
    // Guide panel at the top of an opened issue.
    var detail = body.querySelector('.sl-detail');
    if (detail && !detail.querySelector('[data-ig-guide]')) {
      var back = detail.querySelector('#sl-back');
      var key = null;
      var adopt = detail.querySelector('[data-sl-adoptwrap]');
      if (adopt) key = adopt.getAttribute('data-sl-adoptwrap');
      if (!key) key = detailKey(detail);
      if (key) {
        var holder = document.createElement('div');
        holder.innerHTML = guideHtml(key);
        var head = detail.querySelector('.sl-dhead');
        var after = head || back;
        if (after && after.nextSibling) detail.insertBefore(holder.firstChild, after.nextSibling);
        else detail.appendChild(holder.firstChild);
      }
    }
    // A Guide button beside every issue card and every plain branch label.
    body.querySelectorAll('.sl-card[data-issue]').forEach(function (card) {
      var line = card.parentNode;
      if (!line || line.classList.contains('ig-cardwrap')) return;
      var wrapEl = document.createElement('div');
      wrapEl.className = 'ig-cardwrap';
      line.insertBefore(wrapEl, card);
      wrapEl.appendChild(card);
      line = wrapEl;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ig-btn';
      b.setAttribute('data-ig-open', card.getAttribute('data-issue'));
      b.setAttribute('aria-label', 'Issue guide: what this issue means');
      b.textContent = '🧭 Guide';
      line.appendChild(b);
    });
    body.querySelectorAll('a.sl-branch-label').forEach(function (a) {
      var line = a.parentNode;
      if (!line || line.querySelector(':scope > .ig-btn')) return;
      var m = (a.getAttribute('href') || '').match(/\/i\/([^?#]+)/);
      if (!m) return;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ig-btn ig-btn--label';
      b.setAttribute('data-ig-open', decodeURIComponent(m[1]));
      b.textContent = '🧭 Guide';
      a.insertAdjacentElement('afterend', b);
    });
  }

  // The detail view does not stamp its key on the root, so read it from the
  // Evidence Library button or fall back to the title match.
  var _lastCardKey = null;
  function detailKey(detail) {
    var ev = detail.querySelector('[data-sl-evidence-all]');
    if (ev) return ev.getAttribute('data-sl-evidence-all');
    return _lastCardKey;
  }

  function askCompass(k) {
    var label = labelOf(k).replace(/^[^\p{L}\p{N}]+/u, '');
    // Name the issue by key only: labels such as "Healthcare Costs & Access" trip
    // Compass's Sunlight cost-of-care shortcut and bury the issue explanation.
    var q = 'Explain the PolitiDex issue with key ' + k + '. What does it mean, what are the two sides, and where does it fit in its issue family?';
    var orb = document.querySelector('.pdx-co-orb');
    var root = document.getElementById('pdx-compass-overlay');
    var mode = root ? root.getAttribute('data-mode') : '';
    // The welcome card's orb click dismisses it, so use its Type button there.
    if (mode === 'welcome') {
      var typeBtn = root.querySelector('[data-co="type"]');
      if (typeBtn) typeBtn.click(); else if (orb) orb.click();
    } else if (orb && mode !== 'chat') orb.click();
    var tries = 0;
    (function send() {
      var input = document.getElementById('pdx-co-input');
      var form = document.querySelector('.pdx-co-form');
      if (input && form && root && root.getAttribute('data-mode') === 'chat') {
        input.value = q;
        try { input.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) {}
        if (typeof form.requestSubmit === 'function') form.requestSubmit();
        else form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        return;
      }
      if (tries++ < 20) setTimeout(send, 150);
    })();
  }

  document.addEventListener('click', function (ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var card = t.closest('.sl-card[data-issue]');
    if (card) _lastCardKey = card.getAttribute('data-issue');
    var open = t.closest('[data-ig-open]');
    if (open) { ev.preventDefault(); ev.stopPropagation(); openDrawer(open.getAttribute('data-ig-open')); return; }
    if (t.closest('[data-ig-close]')) { closeDrawer(); return; }
    var pick = t.closest('[data-ig-pick]');
    if (pick) {
      var k = pick.getAttribute('data-ig-key');
      var pos = pick.getAttribute('data-ig-pick');
      ensureModules().then(function () {
        var PS = G('PDXStances');
        if (!PS) return;
        try {
          if (myPosition(k) === pos && typeof PS.remove === 'function') PS.remove(k);
          else if (typeof PS.set === 'function') PS.set(k, pos, 'medium');
        } catch (e) {}
        refreshGuides();
      });
      return;
    }
    var c = t.closest('[data-ig-compass]');
    if (c) { closeDrawer(); askCompass(c.getAttribute('data-ig-compass')); }
  }, true);
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closeDrawer(); });
  window.addEventListener('pdx-stances-change', function () { refreshGuides(); });

  function boot() {
    var body = document.getElementById('sl-body');
    if (!body) return;
    ensureModules().then(function () {
      decorate();
      refreshGuides();
      var pending = false;
      new MutationObserver(function () {
        if (pending) return;
        pending = true;
        setTimeout(function () { pending = false; decorate(); }, 30);
      }).observe(body, { childList: true, subtree: true });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.PDXIssueGuide = { open: openDrawer, close: closeDrawer, html: guideHtml, askCompass: askCompass };
})();
