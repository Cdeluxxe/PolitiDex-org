/* ─────────────────────────────────────────────────────────────────────────────
   issue-subtopic-tree.js — 🌳 Issue Subtopic Tree Navigation
   ─────────────────────────────────────────────────────────────────────────────
   Lets a reader see each core topic as a ROOT branching out into the issues and
   subtopics filed under it, and jump between them at /i/<key>.

   THREE PLACEMENTS, ONE BUILDER
     · /stances (Browse issues)  — the full tree: all fourteen cores, each a
       folded <details> that opens onto its issues, with subtopics nested under
       the issue they belong to.
     · /i/<core> (a family landing) — the same tree with that core open, added
       under the family's existing chip shelf.
     · /i/<key> (an Issue File)  — a compact strip inside the file: the path
       from the core down to this issue, its parent, its sibling branches and
       its own subtopics.

   WHERE THE TREE COMES FROM. The deep-root issue tree (issue_nodes), shipped as
   the snapshot in issue-subtopic-tree-data.js and refreshed from the public
   read-only GET /api/issue-tree when that answers. Nothing here invents a key,
   renames one, re-parents one or counts anything about a person. It is
   navigation only: no score, no percentage.

   LOADED ON DEMAND. issue.html is held to a script-tag budget, so this file and
   its data are fetched by the surfaces that need them (issue-file.js and
   pdx-issue-profile.js) rather than added as tags to that document.
   ───────────────────────────────────────────────────────────────────────────── */
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.PDXIssueSubtopicTree) return;

  var DATA_SRC = '/issue-subtopic-tree-data.js';
  var API_SRC = '/api/issue-tree';
  var HUB_ID = 'pdx-issue-subtopic-hub';
  var STRIP_ID = 'pdx-issue-subtopic-strip';
  var FAMILY_TREE_ID = 'pdx-family-tree';

  function fn(f) { return typeof f === 'function'; }
  function esc(v) {
    return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function norm(k) { return (typeof k === 'string') ? k.trim() : ''; }

  // ── THE INDEX ───────────────────────────────────────────────────────────────
  var _index = null, _sig = '';
  function rowsFromApi(api) {
    var rows = [];
    (function w(list) {
      (list || []).forEach(function (x) {
        if (!x || !x.key) return;
        rows.push([x.key, x.parentKey || '', Number(x.depth || 0), Number(x.sortOrder || 0), x.label || x.key, x.branchKey || '']);
        w(x.children);
      });
    })(api && api.branches);
    var pal = {};
    if (api && api.palette) Object.keys(api.palette).forEach(function (k) { pal[k] = api.palette[k] && api.palette[k].color; });
    return { rows: rows, palette: pal };
  }
  function build(data) {
    var nodes = Object.create(null), order = [];
    (data.rows || []).forEach(function (r, i) {
      var key = norm(r[0]);
      if (!key || nodes[key]) return;
      nodes[key] = { key: key, parent: norm(r[1]), depth: Number(r[2] || 0), sort: Number(r[3] || 0),
        label: String(r[4] || key), branch: norm(r[5]), children: [], seq: i };
    });
    Object.keys(nodes).forEach(function (k) {
      var n = nodes[k];
      if (n.parent && nodes[n.parent] && n.parent !== k) nodes[n.parent].children.push(n);
      else if (!n.parent) order.push(n);
    });
    function bySort(a, b) { return (a.sort - b.sort) || (a.seq - b.seq); }
    Object.keys(nodes).forEach(function (k) { nodes[k].children.sort(bySort); });
    order.sort(bySort);
    return { nodes: nodes, roots: order, palette: data.palette || {} };
  }
  function snapshot() {
    try { return window.PDX_ISSUE_SUBTOPIC_DATA || null; } catch (e) { return null; }
  }
  function index() {
    var d = snapshot();
    if (!d) return _index;
    if (!_index || _sig !== 'snap') { _index = build(d); _sig = 'snap'; }
    return _index;
  }
  function useApi(api) {
    var d = rowsFromApi(api);
    if (!d.rows.length) return false;
    _index = build(d); _sig = 'api';
    return true;
  }
  function node(key) {
    var i = index(); var k = norm(key);
    return (i && k && i.nodes[k]) ? i.nodes[k] : null;
  }
  function rootOf(key) {
    var n = node(key), guard = 0;
    while (n && n.parent && guard++ < 10) n = node(n.parent);
    return n;
  }
  function ancestorsOf(key) {
    var out = [], n = node(key), guard = 0;
    while (n && n.parent && guard++ < 10) { n = node(n.parent); if (n) out.unshift(n); }
    return out;
  }
  function descendants(n) {
    var c = 0;
    (n.children || []).forEach(function (k) { c += 1 + descendants(k); });
    return c;
  }
  function colorOf(key) {
    var i = index(); var r = rootOf(key);
    return (i && r && i.palette[r.key]) || '#93c5fd';
  }

  // The address of a node. A ?pid= the reader arrived with is the way back to a
  // person file, so it is carried along rather than dropped on the hop.
  function hrefFor(key) {
    var u = '/i/' + encodeURIComponent(key);
    try {
      var m = /[?&]pid=([^&#]*)/.exec((window.location && window.location.search) || '');
      var q = m ? decodeURIComponent(m[1]) : '';
      if (q && /^[A-Za-z0-9_-]+$/.test(q)) u += '?pid=' + encodeURIComponent(q);
    } catch (e) {}
    return u;
  }

  // ── STYLES (injected once) ─────────────────────────────────────────────────
  var CSS = [
    '.pdx-ist{--ist-c:#93c5fd;color:#e7eefb;font-family:\'Barlow\',system-ui,-apple-system,\'Segoe UI\',sans-serif;box-sizing:border-box}',
    '.pdx-ist *,.pdx-ist *::before,.pdx-ist *::after{box-sizing:border-box}',
    '.pdx-ist a{color:inherit;text-decoration:none}',
    '.pdx-ist a:focus-visible,.pdx-ist summary:focus-visible{outline:2px solid #f5d77a;outline-offset:2px;border-radius:6px}',
    '.pdx-ist-hub{max-width:80rem;margin:0 auto;padding:1.4rem 1rem .4rem}',
    '.pdx-ist-hub-h{margin:0 0 .25rem;font-family:\'Bebas Neue\',\'Barlow Condensed\',sans-serif;font-weight:400;letter-spacing:.06em;font-size:1.7rem;color:#fff}',
    '.pdx-ist-hub-sub{margin:0 0 .9rem;color:#9fb4d4;font-size:.95rem;line-height:1.5;max-width:48rem}',
    '.pdx-ist-core{border:1px solid rgba(255,255,255,.09);border-left:3px solid var(--ist-c);border-radius:10px;background:rgba(255,255,255,.025);margin:0 0 .5rem}',
    '.pdx-ist-core>summary{list-style:none;cursor:pointer;display:flex;align-items:center;gap:.6rem;min-height:48px;padding:.55rem .8rem;font-weight:600;font-size:1.02rem}',
    '.pdx-ist-core>summary::-webkit-details-marker{display:none}',
    '.pdx-ist-core>summary::before{content:"\\25B8";color:var(--ist-c);font-size:.85rem;transition:transform .15s;flex:0 0 auto}',
    '.pdx-ist-core[open]>summary::before{transform:rotate(90deg)}',
    '.pdx-ist-core-name{flex:1 1 auto;min-width:0}',
    '.pdx-ist-count{flex:0 0 auto;font-family:\'Barlow Condensed\',sans-serif;font-size:.72rem;letter-spacing:.1em;text-transform:uppercase;color:#9fb4d4}',
    '.pdx-ist-core-link{flex:0 0 auto;font-size:.8rem;color:#93c5fd!important;border-bottom:1px solid rgba(147,197,253,.4);padding:.2rem 0}',
    '.pdx-ist-kids{list-style:none;margin:0;padding:.1rem .8rem .7rem 1.1rem}',
    '.pdx-ist-kids .pdx-ist-kids{padding:.1rem 0 .2rem .95rem;margin-left:.35rem;border-left:1px solid color-mix(in srgb,var(--ist-c) 45%,transparent)}',
    '.pdx-ist-kids>li{position:relative;padding:.1rem 0 .1rem .8rem}',
    '.pdx-ist-kids>li.pdx-ist-has-kids{display:flex;flex-wrap:wrap;align-items:center}',
    '.pdx-ist-kids>li.pdx-ist-has-kids>a{order:1}',
    '.pdx-ist-fold{order:0;flex:0 0 auto}',
    '.pdx-ist-fold>summary{list-style:none;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;width:32px;min-height:36px;color:var(--ist-c);font-size:.85rem}',
    '.pdx-ist-fold>summary::-webkit-details-marker{display:none}',
    '.pdx-ist-fold>summary::before{content:"\\25B8"}',
    '.pdx-ist-fold[open]>summary::before{content:"\\25BE"}',
    '.pdx-ist-kids>li.pdx-ist-has-kids>ul{order:2;flex:0 0 100%}',
    '.pdx-ist-fold:not([open]) + a + ul{display:none}',
    '.pdx-ist-kids>li::before{content:"";position:absolute;left:0;top:1.15rem;width:.55rem;border-top:1px solid color-mix(in srgb,var(--ist-c) 45%,transparent)}',
    '.pdx-ist-kids>li>a{display:inline-flex;align-items:center;min-height:36px;padding:.15rem .45rem;border-radius:6px;font-size:.95rem;line-height:1.3}',
    '.pdx-ist-kids .pdx-ist-kids>li>a{font-size:.9rem;color:#c9d6ec}',
    '.pdx-ist-kids>li>a:hover{background:rgba(255,255,255,.06);color:#fff}',
    '.pdx-ist-kids>li>a[aria-current="page"]{background:color-mix(in srgb,var(--ist-c) 18%,transparent);color:#fff;font-weight:600}',
    '@supports not (color:color-mix(in srgb,red 50%,blue)){.pdx-ist-kids .pdx-ist-kids{border-left-color:rgba(255,255,255,.14)}.pdx-ist-kids>li::before{border-top-color:rgba(255,255,255,.14)}}',
    '.pdx-ist-family{margin:0 20px 28px;padding:14px 14px 6px;border:1px solid rgba(255,255,255,.09);border-radius:12px;background:rgba(255,255,255,.02)}',
    '.pdx-ist-family .pdx-ist-hub-h{font-size:1.35rem}',
    '@media (max-width:480px){.pdx-ist-strip{order:2;flex:0 0 auto;min-width:0;margin-top:.9rem}}',
    '.pdx-ist-strip{margin:.2rem 0 .9rem;padding:.7rem .8rem .75rem;border:1px solid rgba(255,255,255,.09);border-left:3px solid var(--ist-c);border-radius:10px;background:rgba(255,255,255,.025)}',
    '.pdx-ist-path{display:flex;flex-wrap:wrap;align-items:center;gap:.25rem .4rem;margin:0 0 .45rem;padding:0;list-style:none;font-size:.86rem;color:#9fb4d4}',
    '.pdx-ist-path li{display:inline-flex;align-items:center;gap:.4rem}',
    '.pdx-ist-path li+li::before{content:"\\203A";color:#6b7f9f}',
    '.pdx-ist-path a{color:#c9d6ec;border-bottom:1px solid rgba(201,214,236,.3)}',
    '.pdx-ist-path a:hover{color:#fff}',
    '.pdx-ist-path [aria-current="page"]{color:#fff;font-weight:600}',
    '.pdx-ist-row{display:block;margin:.35rem 0 0}',
    '.pdx-ist-row--related{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.35rem}',
    '.pdx-ist-row--related>.pdx-ist-lbl{grid-column:1 / -1}',
    '.pdx-ist-row--related>.pdx-ist-chip{display:flex!important;width:auto;margin:0;justify-content:flex-start;text-align:left}',
    '.pdx-ist-corebar{display:block;margin:.15rem 0 .45rem}',
    '.pdx-ist-corebar .pdx-ist-lbl{flex:0 0 100%}',
    '.pdx-ist-chip--parent{border-color:var(--ist-c);background:color-mix(in srgb,var(--ist-c) 18%,transparent);font-weight:600}',
    '.pdx-ist-branches{margin:.55rem 0 0;padding:.35rem .55rem .5rem;border-left:2px solid var(--ist-c);border-radius:0 8px 8px 0;background:color-mix(in srgb,var(--ist-c) 6%,transparent)}',
    '.pdx-ist-branches .pdx-ist-row{margin-top:0}',
    '.pdx-ist-kid{font-family:\'Barlow Condensed\',sans-serif;font-size:.72rem;letter-spacing:.04em;color:var(--ist-c);border-left:1px solid color-mix(in srgb,var(--ist-c) 45%,transparent);padding-left:.35rem}',
    '.pdx-ist-lbl{flex:0 0 100%;display:block;font-family:\'Barlow Condensed\',sans-serif;font-size:.72rem;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#f5a623;margin:0 0 .1rem}',
    '.pdx-ist-chip{display:inline-flex!important;align-items:center;gap:.35rem;width:auto;margin:0 .3rem .3rem 0;vertical-align:top;min-height:32px;padding:.18rem .5rem;border:1px solid color-mix(in srgb,var(--ist-c) 55%,transparent);border-radius:999px;background:color-mix(in srgb,var(--ist-c) 10%,transparent);font-size:.82rem;line-height:1.2;color:#e7eefb!important;max-width:100%}',
    '.pdx-ist-chip:hover{border-color:var(--ist-c);background:rgba(255,255,255,.05)}',
    '.pdx-ist-more{margin:.4rem 0 0}',
    '.pdx-ist-more>summary{cursor:pointer;list-style:none;display:inline-flex;align-items:center;min-height:36px;font-size:.84rem;color:#93c5fd}',
    '.pdx-ist-more>summary::-webkit-details-marker{display:none}',
    '.pdx-ist-more>summary::before{content:"\\25B8 ";margin-right:.25rem}',
    '.pdx-ist-more[open]>summary::before{content:"\\25BE "}',
    '@media (max-width:520px){.pdx-ist-hub{padding:1rem .75rem .2rem}.pdx-ist-core-link{display:none}.pdx-ist-strip{padding:.6rem .65rem}}'
  ].join('\n');
  function ensureCss() {
    try {
      if (document.getElementById('pdx-ist-css')) return;
      var s = document.createElement('style');
      s.id = 'pdx-ist-css';
      s.textContent = CSS;
      (document.head || document.documentElement).appendChild(s);
    } catch (e) {}
  }

  // ── THE FULL TREE ──────────────────────────────────────────────────────────
  function listHtml(kids, current) {
    if (!kids.length) return '';
    return '<ul class="pdx-ist-kids">' + kids.map(function (k) {
      var cur = k.key === current ? ' aria-current="page"' : '';
      var link = '<a href="' + esc(hrefFor(k.key)) + '"' + cur + '>' + esc(k.label) + '</a>';
      if (!k.children.length) return '<li>' + link + '</li>';
      // One level at a time: sub-issues stay folded until this arrow is tapped.
      return '<li class="pdx-ist-has-kids"><details class="pdx-ist-fold"><summary aria-label="' +
        esc('Show sub-issues of ' + k.label) + '"></summary></details>' + link +
        listHtml(k.children, current) + '</li>';
    }).join('') + '</ul>';
  }
  function treeHtml(opts) {
    var i = index();
    if (!i || !i.roots.length) return '';
    opts = opts || {};
    var openCore = norm(opts.openCore);
    var current = norm(opts.current);
    return i.roots.map(function (c) {
      var n = descendants(c);
      var open = (openCore && c.key === openCore) ? ' open' : '';
      return '<details class="pdx-ist-core" style="--ist-c:' + esc(colorOf(c.key)) + '" data-pdx-ist-core="' + esc(c.key) + '"' + open + '>' +
        '<summary><span class="pdx-ist-core-name">' + esc(c.label) + '</span>' +
        '<span class="pdx-ist-count">' + n + ' topic' + (n === 1 ? '' : 's') + '</span>' +
        '<a class="pdx-ist-core-link" onclick="event.stopPropagation()" href="' + esc(hrefFor(c.key)) + '" aria-label="' + esc('Open the ' + c.label + ' family') + '">Family page</a>' +
        '</summary>' + listHtml(c.children, current) + '</details>';
    }).join('');
  }
  function hubHtml(opts) {
    var body = treeHtml(opts);
    if (!body) return '';
    return '<div class="pdx-ist pdx-ist-hubin">' +
      '<h2 class="pdx-ist-hub-h">🌳 Issue tree: core topics and their subtopics</h2>' +
      '<p class="pdx-ist-hub-sub">Open a core topic to see every issue filed under it, and the narrower subtopics that branch off each one. Tap any topic to open its issue file.</p>' +
      body + '</div>';
  }

  // ── THE STRIP ON AN ISSUE FILE ─────────────────────────────────────────────
  var SIB_LIMIT = 8;
  var CORE_ID = 'pdx-issue-subtopic-core';
  function chip(n, cls) {
    return '<a class="pdx-ist-chip' + (cls ? ' ' + cls : '') + '" href="' + esc(hrefFor(n.key)) + '">' + esc(n.label) + '</a>';
  }
  // A sub-issue chip says so when narrower topics branch off it.
  function branchChip(n) {
    var kids = (n.children || []).length;
    return '<a class="pdx-ist-chip pdx-ist-chip--branch" href="' + esc(hrefFor(n.key)) + '">' + esc(n.label) +
      (kids ? '<span class="pdx-ist-kid" title="' + kids + ' sub-issue' + (kids === 1 ? '' : 's') + '">▸ ' + kids + '</span>' : '') +
      '</a>';
  }
  // The CORE TOPIC block, painted above the issue title.
  function coreHtml(key) {
    var n = node(key);
    if (!n || !n.parent) return '';
    var root = rootOf(key);
    if (!root) return '';
    return '<div id="' + CORE_ID + '" class="pdx-ist pdx-ist-corebar" data-pdx-ist-key="' + esc(n.key) + '"' +
      ' style="--ist-c:' + esc(colorOf(n.key)) + '">' +
      '<span class="pdx-ist-lbl">Core topic</span>' +
      '<a class="pdx-ist-chip pdx-ist-chip--parent" href="' + esc(hrefFor(root.key)) + '">' + esc(root.label) + '</a>' +
      '</div>';
  }
  function stripHtml(key) {
    var n = node(key);
    if (!n || !n.parent) return '';
    var parent = node(n.parent);
    var root = rootOf(key);
    var rows = '';
    if (parent && parent.depth !== 0) {
      rows += '<div class="pdx-ist-row pdx-ist-row--parent"><span class="pdx-ist-lbl">Parent issue</span>' +
        chip(parent, 'pdx-ist-chip--parent') + '</div>';
    }
    var sibs = parent ? parent.children.filter(function (s) { return s.key !== n.key; }) : [];
    if (sibs.length) {
      var shown = sibs.slice(0, SIB_LIMIT), rest = sibs.slice(SIB_LIMIT);
      rows += '<div class="pdx-ist-row pdx-ist-row--related"><span class="pdx-ist-lbl">Related issues</span>' +
        shown.map(function (s) { return chip(s); }).join('') + '</div>';
      if (rest.length) {
        rows += '<details class="pdx-ist-more"><summary>+ Show ' + rest.length + ' more</summary><div class="pdx-ist-row pdx-ist-row--related">' +
          rest.map(function (s) { return chip(s); }).join('') + '</div></details>';
      }
    }
    if (n.children.length) {
      rows += '<div class="pdx-ist-branches"><div class="pdx-ist-row pdx-ist-row--related">' +
        '<span class="pdx-ist-lbl">Branches off this issue</span>' +
        n.children.map(function (c) { return branchChip(c); }).join('') + '</div>';
      var grand = [];
      n.children.forEach(function (c) { c.children.forEach(function (g) { grand.push(g); }); });
      if (grand.length) {
        rows += '<details class="pdx-ist-more"><summary>+ Show ' + grand.length + ' more specific</summary><div class="pdx-ist-row pdx-ist-row--related">' +
          grand.map(function (g) { return chip(g); }).join('') + '</div></details>';
      }
      rows += '</div>';
    }
    if (!rows) return '';
    return '<nav id="' + STRIP_ID + '" class="pdx-ist pdx-ist-strip" data-pdx-ist-key="' + esc(n.key) + '"' +
      ' data-pdx-ist-root="' + esc(root ? root.key : '') + '" style="--ist-c:' + esc(colorOf(n.key)) + '"' +
      ' aria-label="Related topics in the issue tree">' + rows + '</nav>';
  }

  // ── MOUNTS ─────────────────────────────────────────────────────────────────
  function mountStrip(key) {
    try {
      var k = norm(key);
      var head = document.getElementById('pdx-issue-file-head');
      if (!head || !head.parentNode || !k) return false;
      [STRIP_ID, CORE_ID].forEach(function (id) {
        var o = document.getElementById(id);
        if (o && o.parentNode) o.parentNode.removeChild(o);
      });
      var html = stripHtml(k);
      var core = coreHtml(k);
      if (!html && !core) return false;
      ensureCss();
      var painted = false;
      if (html) {
        var wrap = document.createElement('div');
        wrap.innerHTML = html;
        var nav = wrap.firstChild;
        if (nav) { head.parentNode.insertBefore(nav, head.nextSibling); painted = true; }
      }
      // CORE TOPIC goes above the issue title, which lives in the file's top bar.
      if (core) {
        var cwrap = document.createElement('div');
        cwrap.innerHTML = core;
        var cnode = cwrap.firstChild;
        var title = document.getElementById('pdx-issue-file-title');
        if (cnode && title && title.parentNode) { title.parentNode.insertBefore(cnode, title); painted = true; }
        else if (cnode) { head.parentNode.insertBefore(cnode, head); painted = true; }
      }
      return painted;
    } catch (e) { return false; }
  }

  function mountHub() {
    try {
      var host = document.getElementById(HUB_ID);
      if (!host) return false;
      var html = hubHtml({});
      if (!html) return false;
      ensureCss();
      host.innerHTML = html;
      host.className = (host.className ? host.className + ' ' : '') + 'pdx-ist';
      return true;
    } catch (e) { return false; }
  }

  function mountFamily(core) {
    try {
      var c = norm(core);
      var shelf = document.getElementById('pdx-family-keys');
      if (!shelf || !shelf.parentNode || !c) return false;
      var n = node(c);
      if (!n || n.parent) return false;
      var old = document.getElementById(FAMILY_TREE_ID);
      if (old && old.parentNode) old.parentNode.removeChild(old);
      var body = treeHtml({ openCore: c });
      if (!body) return false;
      ensureCss();
      var sec = document.createElement('section');
      sec.id = FAMILY_TREE_ID;
      sec.className = 'pdx-ist pdx-ist-family';
      sec.setAttribute('aria-label', 'Issue tree');
      sec.innerHTML = '<h2 class="pdx-ist-hub-h">🌳 Issue tree</h2>' +
        '<p class="pdx-ist-hub-sub">See how ' + esc(n.label) + ' branches into its issues and subtopics, and jump to any other core topic.</p>' + body;
      // Before the shelf: the shelf carries a large bottom padding for the fixed notice.
      shelf.parentNode.insertBefore(sec, shelf);
      return true;
    } catch (e) { return false; }
  }

  // ── REFRESH FROM THE LIVE TREE ─────────────────────────────────────────────
  var _refresh = null;
  function refresh() {
    if (_refresh) return _refresh;
    _refresh = new Promise(function (resolve) {
      try {
        if (typeof fetch !== 'function') { resolve(false); return; }
        fetch(API_SRC, { credentials: 'omit' }).then(function (r) {
          return (r && r.ok) ? r.json() : null;
        }).then(function (api) {
          resolve(api ? useApi(api) : false);
        }).catch(function () { resolve(false); });
      } catch (e) { resolve(false); }
    });
    return _refresh;
  }

  function repaintAll() {
    try {
      var hub = document.getElementById(HUB_ID);
      if (hub && hub.innerHTML) mountHub();
      notifyShelves();
      var strip = document.getElementById(STRIP_ID);
      if (strip) mountStrip(strip.getAttribute('data-pdx-ist-key'));
      var fam = document.getElementById(FAMILY_TREE_ID);
      var shelf = document.getElementById('pdx-family-keys');
      if (fam && shelf) mountFamily(shelf.getAttribute('data-pdx-family'));
    } catch (e) {}
  }

  // The Browse issues desk on /stances draws its core shelves from this tree
  // (stance-library.js). It loads first, so tell it when the tree is ready and
  // again when the live tree replaces the snapshot.
  function notifyShelves() {
    try {
      var L = window.PDXStanceLibrary;
      if (L && typeof L.repaintForTree === 'function') L.repaintForTree();
    } catch (e) {}
  }

  function boot() {
    var painted = false;
    if (document.getElementById(HUB_ID)) painted = mountHub() || painted;
    try {
      var pending = window.__pdxIstPending || [];
      window.__pdxIstPending = [];
      pending.forEach(function (p) {
        if (p && p[0] === 'strip') mountStrip(p[1]);
        if (p && p[0] === 'family') mountFamily(p[1]);
      });
    } catch (e) {}
    notifyShelves();
    refresh().then(function (changed) { if (changed) repaintAll(); });
    return painted;
  }

  window.PDXIssueSubtopicTree = {
    node: node,
    rootOf: function (k) { var r = rootOf(k); return r ? r.key : ''; },
    ancestorsOf: function (k) { return ancestorsOf(k).map(function (a) { return a.key; }); },
    childrenOf: function (k) { var n = node(k); return n ? n.children.map(function (c) { return c.key; }) : []; },
    siblingsOf: function (k) {
      var n = node(k); if (!n || !n.parent) return [];
      var p = node(n.parent); return p ? p.children.filter(function (s) { return s.key !== n.key; }).map(function (s) { return s.key; }) : [];
    },
    roots: function () { var i = index(); return i ? i.roots.map(function (r) { return r.key; }) : []; },
    treeHtml: treeHtml,
    hubHtml: hubHtml,
    stripHtml: stripHtml,
    coreHtml: coreHtml,
    css: function () { return CSS; },
    mountHub: mountHub,
    mountStrip: mountStrip,
    mountFamily: mountFamily,
    useApi: useApi,
    refresh: refresh,
    boot: boot
  };

  // Data may be loaded alongside this file; if it is already here, boot now.
  function ready() {
    if (snapshot()) { boot(); return; }
    try {
      var s = document.createElement('script');
      s.src = DATA_SRC;
      s.onload = function () { boot(); };
      (document.head || document.documentElement).appendChild(s);
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ready);
  else ready();
})();
