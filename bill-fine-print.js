/* bill-fine-print.js — which provisions of a bill are permanent and which expire.
   Source of truth: db/bill-fine-print.json (scripts/gen-bill-fine-print.mjs
   publishes /bill-fine-print.json from it). Display only: no score changes. */
(function (root) {
  'use strict';
  if (root.PDXBillFinePrint) return;
  var SRC = '/bill-fine-print.json';
  var ID = 'fine-print';
  var MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  var data = null, pending = null, index = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];
    });
  }
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function normalize(ref) {
    if (!ref) return '';
    if (typeof ref === 'object') return String(ref.congress || '') + '|' + normNum(ref.number);
    var s = String(ref).trim();
    var m = /^us-(\d{1,3})-([a-z]+)-(\d+)$/i.exec(s);
    if (m) return m[1] + '|' + normNum(m[2] + ' ' + m[3]);
    m = /^(\d{1,3})[|/](.+)$/.exec(s);
    if (m) return m[1] + '|' + normNum(m[2]);
    return '';
  }
  function normNum(n) {
    var s = String(n || '').trim();
    try { s = decodeURIComponent(s); } catch (e) {}
    var m = /^([A-Za-z.]+)\s*(\d+)$/.exec(s);
    if (!m) return s;
    var t = m[1].replace(/\./g, '').toUpperCase();
    var types = {HR:'H.R.', S:'S.', HJRES:'H.J.Res.', SJRES:'S.J.Res.'};
    return (types[t] || m[1]) + ' ' + m[2];
  }
  function fromPath(p) {
    var m = /^\/b\/(\d{1,3})\/(.+?)\/?$/.exec(String(p || ''));
    return m ? normalize(m[1] + '/' + m[2]) : '';
  }
  function setData(d) {
    data = d && d.bills && typeof d.bills === 'object' ? d : {bills:{}};
    index = Object.create(null);
    Object.keys(data.bills).forEach(function (id) {
      var b = data.bills[id];
      (b.provisions || []).forEach(function (p) {
        if (p.duration !== 'temporary') return;
        (p.chipKeys || p.issueKeys || []).forEach(function (k) {
          if (b.billIssueKeys && b.billIssueKeys.indexOf(k) < 0) return;
          (index[k] || (index[k] = [])).push({bill:b, provision:p});
        });
      });
    });
    return data;
  }
  function load() {
    if (data) return Promise.resolve(data);
    if (pending) return pending;
    if (typeof fetch !== 'function') return Promise.resolve({bills:{}});
    pending = fetch(SRC, {credentials:'same-origin'}).then(function (r) {
      if (!r.ok) throw new Error('fine print unavailable');
      return r.json();
    }).then(function (d) { pending = null; return setData(d); })
      .catch(function () { pending = null; return {bills:{}}; });
    return pending;
  }
  function get(ref, d) {
    d = d || data;
    var k = normalize(ref);
    return d && d.bills && own(d.bills, k) ? d.bills[k] : null;
  }
  function billUrl(b, provision) {
    return '/b/' + encodeURIComponent(b.congress) + '/' + encodeURIComponent(b.number) +
      '#' + (provision ? 'fine-print-' + encodeURIComponent(provision.id) : ID);
  }
  function dateText(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    return m ? MONTHS[+m[2]-1] + ' ' + (+m[3]) + ', ' + m[1] : String(iso || '');
  }
  function startText(p) {
    if (!p.starts) return '';
    if (/^\d{4}$/.test(p.starts)) return 'Starts with tax year ' + p.starts;
    if (/^\d{4}-\d{2}-\d{2}$/.test(p.starts)) return 'Starts ' + dateText(p.starts);
    return /^[A-Z][a-z]+ /.test(p.starts) && !/^(January|February|March|April|May|June|July|August|September|October|November|December|Fiscal)/.test(p.starts)
      ? p.starts : 'Starts ' + p.starts;
  }
  function citation(p) {
    return (p.sections.length > 1 ? 'Secs. ' : 'Sec. ') + p.sections.join(', ');
  }
  function itemHtml(b, p) {
    var st = startText(p);
    var timing = p.duration === 'permanent' ? 'Permanent' : p.endLabel;
    var src = b.source && /^https:\/\//.test(b.source.url || '') ? b.source.url : '';
    var cite = src ? '<a href="' + esc(src) + '" target="_blank" rel="noopener noreferrer">' + esc(citation(p)) + '</a>' : esc(citation(p));
    return '<li class="pdxfp-item" id="fine-print-' + esc(p.id) + '" data-pdxfp-provision="' + esc(p.id) + '">' +
      '<div class="pdxfp-item-top"><h4>' + esc(p.title) + '</h4>' +
      '<span class="pdxfp-time pdxfp-time-' + esc(p.duration) + '">' + esc(timing) + '</span></div>' +
      '<p>' + esc(p.summary) + '</p>' +
      '<p class="pdxfp-who"><strong>' + (/^(Applies to|Federal government|States generally|Nursing homes)/.test(p.affects) ? 'Who it affects:' : 'Who it mainly helps:') + '</strong> ' + esc(p.affects.replace(/^Applies to /, '')) + '</p>' +
      '<p class="pdxfp-meta">' + (st ? esc(st) + ' · ' : '') +
      (p.duration === 'temporary' ? 'Last date: ' + esc(dateText(p.ends)) + ' · ' : '') + cite + '</p></li>';
  }
  function sectionHtml(b) {
    if (!b || !b.provisions || !b.provisions.length) return '';
    var per = b.provisions.filter(function (p) { return p.duration === 'permanent'; });
    var tmp = b.provisions.filter(function (p) { return p.duration === 'temporary'; });
    function col(kind, title, note, list) {
      return '<div class="pdxfp-col" data-pdxfp-col="' + kind + '"><h3>' + title +
        ' <span class="pdxfp-n">' + list.length + '</span></h3><p class="pdxfp-note">' + note + '</p>' +
        (list.length ? '<ul>' + list.map(function (p) { return itemHtml(b, p); }).join('') + '</ul>' : '<p>None listed.</p>') + '</div>';
    }
    var src = b.source && /^https:\/\//.test(b.source.url || '')
      ? ' <a href="' + esc(b.source.url) + '" target="_blank" rel="noopener noreferrer">' + esc(b.source.label) + ' ↗</a>' : '';
    return '<h2 id="fine-print-h">Fine print</h2><p class="pdxfp-intro">Selected provisions of this ' +
      (b.enacted ? 'law' : 'bill') + ', showing which have no end date and which expire.' + 
      (src ? ' Source:' + src : '') + '</p><div class="pdxfp-cols">' +
      col('permanent','Permanent','No end date written in this text.',per) +
      col('temporary','Temporary','These end or change on the date shown unless a later law changes them.',tmp) +
      '</div>';
  }
  function chipsForIssue(key) {
    return index && own(index, key) ? index[key] : [];
  }
  function chipsHtml(key) {
    var list = chipsForIssue(key);
    if (!list.length) return '';
    var MAX = 2;
    var out = list.slice(0, list.length > MAX ? MAX : list.length).map(function (x) {
      var b = x.bill, p = x.provision;
      var dedicated = p.issueKeys.length && p.issueKeys[0] === key && list.length === 1;
      var label = p.chip || p.endLabel;
      var named = label.indexOf('Credit ') === 0 ? label.slice(7) : label;
      var text = dedicated ? label : (p.shortTitle || p.title) + ': ' + named.charAt(0).toLowerCase() + named.slice(1);
      var tip = (b.shortName || b.number) + ', ' + citation(p) + '. ' + p.title + '. ' + p.endLabel + '.';
      return '<a class="pdxfp-chip" data-pdxfp-chip="' + esc(p.id) + '" href="' + esc(billUrl(b,p)) + '" title="' + esc(tip) +
        '" aria-label="' + esc('Fine print: ' + tip) + '"><span class="pdxfp-chip-k">Fine print</span> ' + esc(text) + '</a>';
    });
    if (list.length > MAX) {
      var rest = list.slice(MAX);
      var tip = rest.map(function (x) { return (x.bill.shortName || x.bill.number) + ', ' + citation(x.provision) + ': ' + x.provision.title + ' — ' + x.provision.endLabel; }).join('; ');
      out.push('<a class="pdxfp-chip" data-pdxfp-more="1" href="' + esc(billUrl(rest[0].bill, rest[0].provision)) + '" title="' + esc(tip) + '">+' + rest.length + ' more temporary ' + (rest.length === 1 ? 'provision' : 'provisions') + '</a>');
    }
    return out.join('');
  }

  var CSS = '' +
  '#fine-print,#pdx-bill-doc #fine-print{margin:1.6rem 0;scroll-margin-top:84px;min-width:0}' +
  '.pdxfp-cols{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1rem;align-items:start}' +
  '.pdxfp-col{min-width:0}.pdxfp-col h3{margin:0 0 .25rem;font-size:1.25rem}' +
  '.pdxfp-col ul{list-style:none;margin:0;padding:0;display:grid;gap:.7rem}' +
  '.pdxfp-item{border:1px solid rgba(159,180,212,.3);border-radius:10px;padding:.8rem .9rem;background:rgba(159,180,212,.06);scroll-margin-top:84px;overflow-wrap:anywhere;min-width:0}' +
  '.pdxfp-item:target{outline:2px solid #f5c842;outline-offset:2px}' +
  '.pdxfp-item-top{display:flex;flex-wrap:wrap;gap:.35rem .6rem;align-items:baseline;justify-content:space-between}' +
  '.pdxfp-item h4{margin:0;font-size:1.02rem;line-height:1.3;flex:1 1 12rem}' +
  '.pdxfp-item p{margin:.4rem 0 0;font-size:.92rem;line-height:1.45}' +
  '.pdxfp-time{display:inline-block;border-radius:999px;padding:.12rem .55rem;font-size:.78rem;font-weight:700;line-height:1.35;border:1px solid rgba(159,180,212,.5)}' +
  '.pdxfp-time-temporary{border-color:rgba(245,200,66,.65);background:rgba(245,200,66,.12)}' +
  '#fine-print .pdxfp-meta,#fine-print .pdxfp-note,#fine-print .pdxfp-intro{font-size:.84rem;opacity:.88}' +
  '.pdxfp-n{font-size:.8rem;opacity:.75;font-weight:400}' +
  '.pdxfp-col .pdxfp-note{margin:.1rem 0 .65rem}' +
  '.pdxfp-chips{display:flex;flex-wrap:wrap;gap:.3rem;align-items:center;margin:.4rem 0;flex:1 1 100%;grid-column:1/-1;min-width:0;max-width:100%}' +
  'a.pdxfp-chip{display:inline-block;max-width:100%;box-sizing:border-box;border:1px solid rgba(245,200,66,.6);background:rgba(245,200,66,.12);color:inherit;border-radius:10px;padding:.15rem .55rem;font:500 .76rem/1.35 Barlow,system-ui,sans-serif;text-decoration:none;white-space:normal;overflow-wrap:anywhere;text-align:left;letter-spacing:0;text-transform:none}' +
  'a.pdxfp-chip:hover,a.pdxfp-chip:focus-visible{text-decoration:underline;outline:2px solid #f5c842;outline-offset:1px}' +
  '.pdxfp-chip-k{font-weight:700}.pdxfp-chip-k:after{content:" ·"}' +
  '@media (max-width:760px){.pdxfp-cols{grid-template-columns:minmax(0,1fr)}.pdxfp-item{padding:.7rem}}';

  function style() {
    if (document.getElementById('pdxfp-style')) return;
    var s = document.createElement('style');
    s.id = 'pdxfp-style'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  function attrsKey(el) {
    if (!el) return '';
    var n = el.querySelector('[data-pdxwa-jump-votes],[data-pdxst-dos],[data-pdxtree-dos],[data-pdxwa-dos],[data-pdxwa-file],[data-pdx-locker-said],[data-pdxwa-issue]');
    if (!n) return '';
    var names = ['data-pdxwa-jump-votes','data-pdxst-dos','data-pdxtree-dos','data-pdxwa-dos','data-pdxwa-file','data-pdx-locker-said','data-pdxwa-issue'];
    for (var i=0;i<names.length;i++) { var v=n.getAttribute(names[i]); if(v) return v; }
    return '';
  }
  function ownChip(host) {
    for (var i=0;i<host.children.length;i++) if (host.children[i].classList.contains('pdxfp-chips')) return host.children[i];
    return null;
  }
  function add(host, key, kind) {
    if (!host || !key) return;
    var old = ownChip(host);
    if (old && old.getAttribute('data-pdxfp-key') === key) return;
    if (old) old.parentNode.removeChild(old);
    var html = chipsHtml(key);
    if (!html) return;
    var box = document.createElement('div');
    box.className = 'pdxfp-chips';
    box.setAttribute('data-pdxfp-key', key);
    box.setAttribute('data-pdxfp-kind', kind);
    box.innerHTML = html;
    box.addEventListener('click', function (e) { e.stopPropagation(); });
    host.appendChild(box);
  }
  function each(sel, fn) {
    var list = document.querySelectorAll(sel);
    for (var i=0;i<list.length;i++) fn(list[i]);
  }
  function decorate() {
    if (!data) return;
    each('.pdxtree-leaf[data-pdxtree-issue]', function (leaf) {
      var k = leaf.getAttribute('data-pdxtree-issue');
      add(leaf, k, 'topic');
      var stance = leaf.querySelector('.pdxv3-card .pdxv3-col.l');
      if (stance) add(stance, k, 'stance');
    });
    each('.pdxfpi-row[data-pdxfpi-issue]', function (el) { add(el, el.getAttribute('data-pdxfpi-issue'), 'topic'); });
    each('.pdxwa-shape-row', function (el) {
      add(el, el.getAttribute('data-pdx-locker-said') || attrsKey(el), el.classList.contains('pdxwa-said-row') ? 'stance' : 'topic');
    });
    each('.pdxwa-oc-li[data-pdxwa-issue]', function (el) { add(el, el.getAttribute('data-pdxwa-issue'), 'topic'); });
    each('.sag-item', function (el) {
      var n = el.querySelector('[data-sag-issue],[data-sag-votes]');
      if (n) add(el, n.getAttribute('data-sag-issue') || n.getAttribute('data-sag-votes'), 'stance');
    });
    each('[data-pdxwa-locker-pledge]', function (el) { add(el, el.getAttribute('data-pdxwa-locker-pledge'), 'stance'); });
    each('[data-pdxfp-stance]', function (el) { add(el, el.getAttribute('data-pdxfp-stance'), 'stance'); });
  }
  var hashDone = false;
  function renderBill() {
    if (!data) return;
    var b = get(fromPath(location.pathname));
    if (!b) return;
    var doc = document.getElementById('pdx-bill-doc');
    if (!doc || doc.hasAttribute('data-pdx-bill-pending') || doc.hasAttribute('data-pdx-bill-empty')) return;
    if (doc.getAttribute('data-pdx-fine-skip')) return;
    each('#pdx-bill-doc [data-pdx-bill-issue-key]', function (el) {
      // The bill page section below already lists every provision; topic cards
      // here get the same short chip for the provisions behind their key.
      add(el, el.getAttribute('data-pdx-bill-issue-key'), 'bill-topic');
    });
    if (document.getElementById(ID)) return;
    var sec = document.createElement('section');
    sec.id = ID;
    sec.className = 'pdxfp-section';
    sec.setAttribute('aria-labelledby','fine-print-h');
    sec.innerHTML = sectionHtml(b);
    var topics = doc.querySelector('[data-pdx-bill-issues]');
    if (topics && topics.parentNode) topics.parentNode.insertBefore(sec, topics);
    else doc.appendChild(sec);
    if (!hashDone) {
      hashDone = true;
      var h = location.hash || '';
      if (h.indexOf('#fine-print') === 0) {
        try {
          var t = document.getElementById(decodeURIComponent(h.slice(1)));
          if (t) setTimeout(function () { t.scrollIntoView({block:'start'}); }, 60);
        } catch (e) {}
      }
    }
  }
  var queued = false;
  function run() {
    queued = false;
    if (!data) return;
    if (/^\/b\//.test(location.pathname)) renderBill();
    else decorate();
  }
  function schedule() {
    if (queued) return;
    queued = true;
    setTimeout(run, 180);
  }
  function start() {
    var path = location.pathname;
    if (!/^\/(b|p)\//.test(path) && path !== '/' && !/^\/(bill|person)(\.html)?$/.test(path)) return;
    load().then(function (d) {
      if (!d || !d.bills || !Object.keys(d.bills).length) return;
      style();
      run();
      if (typeof MutationObserver === 'function') {
        new MutationObserver(function (muts) {
          for (var i=0;i<muts.length;i++) {
            var t = muts[i].target;
            if (t && t.closest && t.closest('.pdxfp-chips,#fine-print')) continue;
            if (muts[i].addedNodes.length) { schedule(); return; }
          }
        }).observe(document.body || document.documentElement, {childList:true, subtree:true});
      }
      window.addEventListener('popstate', schedule);
    });
  }
  var api = {load:load,setData:setData,get:get,normalize:normalize,fromPath:fromPath,sectionHtml:sectionHtml,chipsHtml:chipsHtml,chipsForIssue:chipsForIssue,decorate:decorate,renderBill:renderBill};
  root.PDXBillFinePrint = api;
  if (typeof module !== 'undefined' && module && module.exports) module.exports = api;
  if (typeof document !== 'undefined' && typeof location !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})(typeof window !== 'undefined' ? window : globalThis);
