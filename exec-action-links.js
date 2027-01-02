/* ═══════════════════════════════════════════════════════════════════════════
   PolitiDex — executive action page links on profiles (profile → /exec/<slug>)
   ═══════════════════════════════════════════════════════════════════════════
   The bill-page door (.pdxbill-page, "Bill page") takes a cited bill to /b/….
   This is the same door for an executive action: wherever a profile lists or
   cites one — the ✒️ Formal Record cards (.pdxer-card), the Word vs Action and
   Formal Record rows in the issue ledger and dossier, and stance cards whose
   source or evidence names an order, proclamation, memorandum, law or veto —
   an "Action page" link to /exec/<slug> is added beside it. The external
   Federal Register / Congress.gov source link stays where it was, as the
   secondary source link.

   Slugs are computed from window.EXEC_ACTIONS (exec-action-data.js, generated
   from db/exec-action-seed.json) with the same rules as
   netlify/lib/exec-action-slug.mjs; scripts/test-exec-action-page.mjs checks the
   two agree on every seeded action. A citation that matches no seeded action
   gets no link.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXExecActionLinks) return;

  function slugifyText(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[.'’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  function slugOf(a) {
    if (!a) return '';
    var id = String(a.documentId || '').trim(), cls = String(a.actionClass || ''), m;
    if ((m = /^Executive Order\s+(\d+)/i.exec(id)) || a.executiveOrderNumber) {
      if (cls === 'executive_order' || m) return 'eo-' + (m ? m[1] : String(a.executiveOrderNumber));
    }
    if ((m = /^Proclamation\s+(\d+)/i.exec(id))) return 'proc-' + m[1];
    if ((m = /^Presidential Memorandum,?\s*(.+)$/i.exec(id))) return 'memo-' + slugifyText(m[1]);
    if ((m = /^NSPM[-\s]*(\d+)/i.exec(id))) return 'nspm-' + m[1];
    if ((m = /^Presidential Letter,?\s*(.+)$/i.exec(id))) return 'letter-' + slugifyText(m[1]);
    if (cls === 'signed_law' && (m = /^Public Law\s+(\d+)-(\d+)/i.exec(id))) return 'law-' + m[1] + '-' + m[2];
    if (cls === 'vetoed_law') {
      var cong = String(a.congress || ((/\((\d+)(?:th|st|nd|rd) Congress\)/i.exec(id) || [])[1] || ''));
      var num = String(a.measureNumber || id.replace(/\s*\(.*$/, ''));
      return 'veto-' + (cong ? cong + '-' : '') + slugifyText(num);
    }
    if (cls === 'directive') return 'dir-' + slugifyText(id);
    return slugifyText(id);
  }

  var index = null, indexedFrom = null;
  function normUrl(u) { return String(u || '').trim().replace(/[#?].*$/, '').replace(/\/+$/, '').toLowerCase(); }
  function titleSlug(s) { return String(s || '').toLowerCase().replace(/[‘’'"]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
  function normNum(s) { return String(s || '').replace(/[\s.]+/g, '').toLowerCase(); }

  function build() {
    var EA = window.EXEC_ACTIONS;
    if (!EA || typeof EA !== 'object') return null;
    if (index && indexedFrom === EA) return index;
    var ix = { byDoc: {}, byUrl: {}, byTitle: {}, byFr: {}, byEo: {}, byProc: {}, byLaw: {}, byVeto: {}, byMemoFr: {}, all: [] };
    Object.keys(EA).forEach(function (pid) {
      (EA[pid] || []).forEach(function (a) {
        if (!a || !a.documentId) return;
        var slug = slugOf(a);
        if (!slug) return;
        var rec = { slug: slug, pid: pid, a: a, id: String(a.documentId) };
        ix.all.push(rec);
        ix.byDoc[rec.id.trim()] = rec;
        if (a.sourceUrl) ix.byUrl[normUrl(a.sourceUrl)] = rec;
        if (a.title) { var tk = titleSlug(a.title); if (tk) (ix.byTitle[tk] = ix.byTitle[tk] || []).push(rec); }
        if (a.frDocumentNumber) ix.byFr[String(a.frDocumentNumber)] = rec;
        var m;
        if ((m = /^Executive Order\s+(\d+)/i.exec(rec.id))) ix.byEo[m[1]] = rec;
        if ((m = /^Proclamation\s+(\d+)/i.exec(rec.id))) ix.byProc[m[1]] = rec;
        if (a.actionClass === 'signed_law' && (m = /^Public Law\s+(\d+-\d+)/i.exec(rec.id))) ix.byLaw[m[1]] = rec;
        if (a.actionClass === 'vetoed_law' && a.measureNumber) {
          var k = normNum(a.measureNumber) + '|' + String(a.congress || '');
          ix.byVeto[k] = rec;
          (ix.byVeto[normNum(a.measureNumber)] = ix.byVeto[normNum(a.measureNumber)] || []).push(rec);
        }
        if ((m = /^Presidential Memorandum,\s*(\d+)\s*FR\s*(\d+)/i.exec(rec.id))) ix.byMemoFr[m[1] + 'fr' + m[2]] = rec;
      });
    });
    index = ix; indexedFrom = EA;
    return ix;
  }

  // Every seeded action a piece of text (and an optional source URL) cites.
  function findCited(text, url) {
    return findCitedAny(text, url).filter(allowedHere);
  }
  function findCitedAny(text, url) {
    var ix = build();
    if (!ix) return [];
    var out = [], seen = {};
    var push = function (rec) { if (rec && !seen[rec.slug]) { seen[rec.slug] = 1; out.push(rec); } };
    if (url) {
      var u = normUrl(url);
      push(ix.byUrl[u]);
      var fm = /federalregister\.gov\/documents\/\d{4}\/\d{2}\/\d{2}\/(\d{4}-\d+)/.exec(u);
      if (fm) push(ix.byFr[fm[1]]);
      // A stance card often cites the White House posting of an order. Its last
      // path segment is the order's title as a slug; match it to exactly one
      // seeded title, or to none.
      var wm = /whitehouse\.gov\/presidential-actions\/\d{4}\/\d{2}\/([^\/]+)/.exec(u);
      if (wm) {
        var ws = wm[1].replace(/\/+$/, '');
        var hits = ix.byTitle[ws] || [];
        if (!hits.length) {
          Object.keys(ix.byTitle).forEach(function (tk) {
            if (tk.length > 12 && (ws.indexOf(tk) === 0 || tk.indexOf(ws) === 0)) hits = hits.concat(ix.byTitle[tk]);
          });
        }
        if (hits.length === 1) push(hits[0]);
      }
    }
    var t = String(text || ''), m;
    var eo = /(?:Executive Order|E\.O\.)\s*(\d{5})/gi;
    while ((m = eo.exec(t))) push(ix.byEo[m[1]]);
    var pr = /Proclamation\s*(\d{4,5})/gi;
    while ((m = pr.exec(t))) push(ix.byProc[m[1]]);
    var pl = /Public Law\s*(\d+-\d+)/gi;
    while ((m = pl.exec(t))) push(ix.byLaw[m[1]]);
    var fr = /\b(\d{2,3})\s*FR\s*(\d+)\b/gi;
    while ((m = fr.exec(t))) push(ix.byMemoFr[m[1] + 'fr' + m[2]]);
    Object.keys(ix.byDoc).forEach(function (d) { if (d.length > 6 && t.indexOf(d) !== -1) push(ix.byDoc[d]); });
    return out;
  }

  // A row identity such as "Executive Order 14418", "H.R. 185 (119th Congress)"
  // or "H.R. 185". Vetoes are only matched when the row is a veto.
  function findIdent(ident, isVeto) {
    var rec = findIdentAny(ident, isVeto);
    return allowedHere(rec) ? rec : null;
  }
  function findIdentAny(ident, isVeto) {
    var ix = build();
    if (!ix) return null;
    var s = String(ident || '').trim();
    if (!s) return null;
    if (ix.byDoc[s]) return ix.byDoc[s];
    var hit = findCited(s, '');
    if (hit.length === 1) return hit[0];
    if (isVeto) {
      var cm = /\((\d+)(?:th|st|nd|rd) Congress\)/i.exec(s);
      var base = normNum(s.replace(/\s*\(.*$/, ''));
      if (cm && ix.byVeto[base + '|' + cm[1]]) return ix.byVeto[base + '|' + cm[1]];
      var list = ix.byVeto[base];
      if (list && list.length === 1) return list[0];
    }
    return null;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  // The profile being viewed, from /p/<pid>. On a president's own profile, an
  // "Action page" door is only added for that president's own actions, so one
  // president's profile never sends a reader to another president's action.
  // Anywhere else (a legislator's profile citing an order, the homepage) the
  // door goes to whichever president's action is cited.
  var PRESIDENTS = { trump: 1, biden: 1, obama: 1, gwbush: 1, george_w_bush: 1, bill_clinton: 1 };
  function viewedPid() {
    try {
      var m = String(window.location && window.location.pathname || '').match(/^\/p\/([A-Za-z0-9_]+)\/?$/);
      if (m) return m[1];
      var q = /(?:^|[?&])p=([A-Za-z0-9_]+)/.exec(String(window.location && window.location.search || ''));
      return q ? q[1] : '';
    } catch (e) { return ''; }
  }
  function allowedHere(rec) {
    if (!rec) return false;
    var pid = viewedPid();
    if (!pid || !PRESIDENTS[pid]) return true;
    return rec.pid === pid;
  }

  function linkHtml(rec) {
    return '<a class="pdxbill-page pdxexec-page" href="/exec/' + encodeURIComponent(rec.slug) + '"' +
      ' data-pdxexec-page="' + esc(rec.slug) + '"' +
      ' title="' + esc(rec.id + ' on PolitiDex — what it does, every issue it touches, word vs action') + '"' +
      ' aria-label="' + esc('The executive action page for ' + rec.id) + '">PolitiDex page</a>';
  }
  function makeLink(rec) {
    var t = document.createElement('span');
    t.innerHTML = linkHtml(rec);
    return t.firstChild;
  }

  function decorateFormalCards(root) {
    var cards = root.querySelectorAll('.pdxer-card[data-pdxer-doc]');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c.querySelector('[data-pdxexec-page]')) continue;
      var rec = findIdent(c.getAttribute('data-pdxer-doc'), true);
      if (!rec) continue;
      var doc = c.querySelector('.pdxer-doc');
      var a = makeLink(rec);
      if (doc && doc.parentNode) doc.parentNode.insertBefore(a, doc.nextSibling);
      else c.insertBefore(a, c.firstChild);
    }
  }

  // Word vs Action / Formal Record rows: the identity cell or line.
  var ROW_IDS = '.pdxdos-rec-id, .pdxlg-num, .pdxlg-more-door, .pdxdos-rec-ttl';
  // The main title of a row (not the "Open ..." door inside Details).
  var TITLE_IDS = '.pdxdos-rec-id, .pdxlg-num, .pdxdos-rec-ttl';
  function isExternal(a) {
    return !!a && a.tagName === 'A' && (/^https?:\/\//i.test(a.getAttribute('href') || '') || a.getAttribute('data-pdxbill-ext') === '1');
  }
  // MAIN TITLE -> POLITIDEX PAGE. The white title of an executive order used to be
  // the official-source link (federalregister.gov, new tab). When PolitiDex has its
  // own page for that action, the title now opens /exec/<slug> on PolitiDex, and
  // the official receipt moves to a clearly labelled "Official source" link.
  function pointTitleInside(el, rec) {
    if (!el || el.tagName !== 'A' || !el.matches || !el.matches(TITLE_IDS)) return;
    if (!isExternal(el) || el.getAttribute('data-pdxexec-title')) return;
    var href = el.getAttribute('href') || '';
    el.setAttribute('data-pdxexec-official', href);
    el.setAttribute('data-pdxexec-title', rec.slug);
    el.setAttribute('href', '/exec/' + encodeURIComponent(rec.slug));
    el.removeAttribute('target');
    el.removeAttribute('rel');
    el.removeAttribute('data-pdxbill-ext');
    el.classList.remove('pdxdoc-ext');
    el.classList.remove('pdxbill-ext');
    el.classList.add('pdxexec-title');
    el.setAttribute('title', rec.id + ' on PolitiDex');
    el.setAttribute('aria-label', rec.id + ' on PolitiDex');
  }
  function officialLink(href, rec) {
    var a = document.createElement('a');
    a.className = 'pdxbill-page pdxexec-official';
    a.setAttribute('href', href);
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
    a.setAttribute('data-pdxexec-official-link', '1');
    a.setAttribute('title', rec.id + ' on the official source (leaves PolitiDex)');
    a.setAttribute('aria-label', 'Official source for ' + rec.id + ' (leaves PolitiDex, opens in a new tab)');
    a.textContent = 'Official source \u2197';
    return a;
  }
  // DETAILS DOOR: "Open Executive Order 14255 ->" (the official receipt) becomes
  // "Official source"; the internal door beside it reads "PolitiDex page".
  function labelDetailsDoor(el) {
    if (!el || !el.classList || !el.classList.contains('pdxlg-more-door')) return;
    if (!isExternal(el) || el.getAttribute('data-pdxexec-official-door')) return;
    el.setAttribute('data-pdxexec-official-door', '1');
    el.classList.add('pdxexec-official');
    el.innerHTML = 'Official source <span aria-hidden="true">\u2197</span>';
  }
  function decorateRows(root) {
    var els = root.querySelectorAll(ROW_IDS);
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var host = el.parentNode;
      if (!host) continue;
      var txt = (el.textContent || '').replace(/\s*[\u2192\u2197]\s*$/, '').replace(/^Open\s+/, '').replace(/^Official source\s*$/, '').trim();
      var ctx = (host.textContent || '') + ' ' + ((host.parentNode && host.parentNode.textContent) || '');
      var isVeto = /veto/i.test(ctx);
      var rec = txt ? findIdent(txt, isVeto) : null;
      if (!rec && el.tagName === 'A' && el.getAttribute('href')) {
        var byUrl = findCited('', el.getAttribute('data-pdxexec-official') || el.getAttribute('href'));
        if (byUrl.length === 1) rec = byUrl[0];
      }
      if (!rec) continue;
      // Only executive actions (orders, proclamations, memoranda, directives).
      // A bill or signed-law row keeps its own title destination and bill-page door.
      var execOnly = /^(eo|proc|memo|nspm|letter|dir)-/.test(rec.slug || "");
      if (rec.slug && execOnly) {
        try { pointTitleInside(el, rec); } catch (e) {}
        try { labelDetailsDoor(el); } catch (e) {}
      }
      // Signed laws and vetoes already carry a Bill page door; the action page is
      // the presidential act itself, so both can sit side by side.
      var door = host.querySelector('[data-pdxexec-page]');
      if (!door && rec.slug) {
        door = makeLink(rec);
        host.insertBefore(door, el.nextSibling);
      }
      // On a title that now opens PolitiDex, keep the official receipt one tap
      // away, labelled, right after the PolitiDex page link.
      var official = el.getAttribute && el.getAttribute('data-pdxexec-official');
      if (official && door && execOnly && !host.querySelector('[data-pdxexec-official-link]')) {
        host.insertBefore(officialLink(official, rec), door.nextSibling);
      }
    }
  }

  // MAPPED ACTIONS list on the compact Word vs Action card: the order's number
  // opens its PolitiDex page when one exists, with the official receipt kept as a
  // labelled "Official source" link.
  function decorateMappedActions(root) {
    var links = root.querySelectorAll('.pdxv3-vote .no > a[href]');
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      if (a.getAttribute('data-pdxexec-title') || a.hasAttribute('data-pdxexec-official-link') || a.hasAttribute('data-pdxexec-page') || !isExternal(a)) continue;
      var txt = (a.textContent || '').trim();
      var rec = findIdent(txt, /veto/i.test(txt));
      if (!rec) {
        var byUrl = findCited('', a.getAttribute('href'));
        if (byUrl.length === 1 && allowedHere(byUrl[0])) rec = byUrl[0];
      }
      if (!rec) continue;
      if (!/^(eo|proc|memo|nspm|letter|dir)-/.test(rec.slug)) continue;
      var href = a.getAttribute('href') || '';
      a.setAttribute('data-pdxexec-official', href);
      a.setAttribute('data-pdxexec-title', rec.slug);
      a.setAttribute('href', '/exec/' + encodeURIComponent(rec.slug));
      a.removeAttribute('target');
      a.removeAttribute('rel');
      a.classList.add('pdxexec-title');
      a.setAttribute('title', rec.id + ' on PolitiDex');
      var host = a.parentNode;
      if (host && !host.querySelector('[data-pdxexec-official-link]')) host.appendChild(officialLink(href, rec));
    }
  }

  // Stance cards: a card whose source or evidence cites a seeded action.
  function decorateStanceCards(root) {
    var cards = root.querySelectorAll('.sag-item');
    for (var i = 0; i < cards.length; i++) {
      var c = cards[i];
      if (c.querySelector('[data-pdxexec-page]')) continue;
      var src = c.querySelector('a.sag-src[href], a.sag-pop-link[href]');
      var recs = findCited(c.textContent || '', src ? src.getAttribute('href') : '');
      if (!recs.length) continue;
      var at = c.querySelector('.sag-detail-ev') || c.querySelector('.sag-detail') || c;
      recs.slice(0, 3).forEach(function (rec) { at.appendChild(makeLink(rec)); });
    }
  }

  // The stated-position block of the issue dossier / Word vs Action sheet
  // (".pdxlg-said", "They said"): when its source or wording cites a seeded
  // executive action, add the Action page door after the source link.
  function decorateSaid(root) {
    var blocks = root.querySelectorAll('.pdxlg-said, [data-pdxlg-said]');
    for (var i = 0; i < blocks.length; i++) {
      var b = blocks[i];
      if (b.querySelector('[data-pdxexec-page]')) continue;
      var src = b.querySelector('a[href]');
      var recs = findCited(b.textContent || '', src ? src.getAttribute('href') : '');
      if (!recs.length) continue;
      var at = b.querySelector('.pdxlg-said-v') || b;
      recs.slice(0, 3).forEach(function (rec) { at.appendChild(document.createTextNode(' ')); at.appendChild(makeLink(rec)); });
    }
  }

  function decorate(root) {
    root = root || document;
    if (!build() || !root.querySelectorAll) return;
    try { decorateFormalCards(root); } catch (e) {}
    try { decorateRows(root); } catch (e) {}
    try { decorateMappedActions(root); } catch (e) {}
    try { decorateStanceCards(root); } catch (e) {}
    try { decorateSaid(root); } catch (e) {}
  }

  var queued = false;
  function schedule() {
    if (queued) return;
    queued = true;
    setTimeout(function () { queued = false; decorate(document); }, 120);
  }

  function start() {
    decorate(document);
    if (typeof MutationObserver === 'function') {
      // Search results repaint inside #pdx-eye on every keystroke and never hold
      // executive-action rows, so those mutations do not re-decorate the document.
      new MutationObserver(function (list) {
        for (var i = 0; i < list.length; i++) {
          var t = list[i].target;
          if (t && t.nodeType !== 1) t = t.parentElement;
          if (t && t.closest && t.closest('#pdx-eye')) continue;
          schedule();
          return;
        }
      }).observe(document.body || document.documentElement, { childList: true, subtree: true });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.PDXExecActionLinks = { slugOf: slugOf, findCited: findCited, findIdent: findIdent, decorate: decorate, linkHtml: linkHtml, viewedPid: viewedPid, allowedHere: allowedHere };
})();
