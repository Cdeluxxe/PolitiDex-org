/* ═══════════════════════════════════════════════════════════════════════════
   PolitiDex — Distributional Impact Ledger  ·  window.PDXImpactLedger
   ────────────────────────────────────────────────────────────────────────────
   "Who It Affects": a neutral, sourced, per-cohort read of how a measure's costs
   and benefits fall across income and economic groups. It is the class/economic
   sibling of the Evidence Locker's _strength() and Follow-the-Money's
   PDXFinanceLane.compose() — a SOURCED composition of the filing, never
   a verdict on whether a policy is good or bad.

   INPUT: the exact object GET /api/voting-record/measure/:id already returns. It
   reads `data.impacts` (each: { cohort, provisionId, direction, magnitudeValue,
   magnitudeUnit, magnitudeLabel, metric, methodology, evidenceStrength, asOf,
   source:{url,label} }) and `data.provisions` (for provision labels). Renders an
   HTML string that drops straight into the Bill-detail panel as another section.

   NEUTRALITY (see DISTRIBUTIONAL_IMPACT.md):
     • Every figure names its scorekeeper and links to the source. A row with no
       source is dropped, never shown.
     • Direction (benefit / cost) is descriptive, not a value judgement; both are
       shown side by side. Colour is backed by an arrow + text label so meaning
       never depends on colour alone (colour-blind safe), and the palette is
       deliberately non-partisan (teal / amber, never red / blue).
     • A standing disclaimer states this describes distribution and access, not
       corruption, motive, or merit.

   Fully additive: pure render helper, mutates no app state, no network calls.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXImpactLedger) return; // idempotent — never redefine

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function escAttr(s) { return esc(s); }

  // Cohort presentation. Order here is the render order. Definitions are anchored to
  // how official scorekeepers slice the data — never a rhetorical label.
  var COHORTS = [
    { key: 'working_middle',        icon: '🧑‍🏭', name: 'Working & middle-income households', def: 'Lower- and middle-income quintiles (Census / CBO / JCT income brackets).' },
    { key: 'small_biz_contractors', icon: '🧰',         name: 'Small businesses & contractors',      def: 'Pass-through, Schedule-C and 1099 filers (JCT / SBA / Treasury).' },
    { key: 'high_income_wealth',    icon: '💼',         name: 'High-income & high-wealth',           def: 'Top income and wealth brackets (roughly top 5% / 1%).' },
    { key: 'large_corporations',    icon: '🏢',         name: 'Large corporations',                  def: 'C-corporations and large business filers.' },
    { key: 'government_insiders',   icon: '🏛️',         name: 'Government & insiders',               def: 'Agencies, incumbents, and concentrated federal contractors.' }
  ];
  var COHORT_BY_KEY = {};
  COHORTS.forEach(function (c) { COHORT_BY_KEY[c.key] = c; });

  var STRENGTH = {
    strong:   { cls: 'pdx-il-str-strong',   label: 'Strong evidence',   note: 'Official CBO/JCT distributional table.' },
    moderate: { cls: 'pdx-il-str-moderate', label: 'Moderate evidence', note: 'Single named independent model.' },
    limited:  { cls: 'pdx-il-str-limited',  label: 'Limited evidence',  note: 'Directional; per-cohort magnitude not published.' }
  };

  var DIR = {
    benefit: { cls: 'pdx-il-dir-benefit', arrow: '▲', label: 'benefit' },
    cost:    { cls: 'pdx-il-dir-cost',    arrow: '▼', label: 'cost' },
    mixed:   { cls: 'pdx-il-dir-mixed',   arrow: '◆', label: 'mixed' },
    neutral: { cls: 'pdx-il-dir-neutral', arrow: '●', label: 'neutral' }
  };

  // Ensure the stylesheet is present even when this renders inside a modal shell.
  function injectCss() {
    try {
      if (document.getElementById('pdx-il-css-link')) return;
      // Already linked from index.html? Then nothing to do.
      if (document.querySelector('link[href="/impact-ledger.css"], link[href="impact-ledger.css"]')) return;
      var l = document.createElement('link');
      l.id = 'pdx-il-css-link';
      l.rel = 'stylesheet';
      l.href = '/impact-ledger.css';
      document.head.appendChild(l);
    } catch (e) {}
  }

  function fmtDate(iso) {
    if (!iso) return '';
    try { return new Date(iso).toLocaleDateString(undefined, Object.assign({ year: 'numeric', month: 'short' }, (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}(?:[T ]00:00(?::00(?:\.0+)?)?(?:Z|[+-]00(?::?00)?))?$/.test(iso.trim())) ? { timeZone: 'UTC' } : {})); }
    catch (e) { return String(iso).slice(0, 7); }
  }

  // Build the magnitude string. A signed % of income reads on its own; otherwise the
  // author-written qualitative label carries it. Both may combine.
  function magnitudeText(im) {
    var parts = [];
    if (im.magnitudeValue != null && im.magnitudeUnit === 'pct_income') {
      var v = Number(im.magnitudeValue);
      var sign = v > 0 ? '+' : (v < 0 ? '−' : '');
      parts.push(sign + Math.abs(v) + '% of income');
    }
    if (im.magnitudeLabel) parts.push(im.magnitudeLabel);
    return parts.join(' · ');
  }

  // Is this impact quantified on the comparable (pct_income) scale?
  function quantPct(im) {
    return im.magnitudeValue != null && im.magnitudeUnit === 'pct_income';
  }

  // Net direction of a cohort's impacts: benefit / cost / mixed (neutral ignored).
  function netDirection(list) {
    var b = 0, c = 0;
    list.forEach(function (im) {
      if (im.direction === 'benefit') b++;
      else if (im.direction === 'cost') c++;
    });
    if (b && c) return 'mixed';
    if (b) return 'benefit';
    if (c) return 'cost';
    return 'neutral';
  }

  function impactRow(im, provLabel, maxAbs) {
    var d = DIR[im.direction] || DIR.mixed;
    var st = STRENGTH[im.evidenceStrength] || STRENGTH.moderate;
    var isPct = quantPct(im);
    // Bar width: scaled for the comparable %-of-income rows; a fixed, dashed marker
    // for qualitative rows so they read as "direction known, not to scale".
    var widthPct = isPct ? Math.max(8, Math.min(100, Math.round(Math.abs(Number(im.magnitudeValue)) / (maxAbs || 1) * 100))) : 38;
    var barCls = 'pdx-il-bar ' + d.cls + (isPct ? '' : ' pdx-il-bar-qual');
    // The track has a centre axis; a benefit bar grows right, a cost bar grows left.
    var side = im.direction === 'benefit' ? 'pdx-il-right' : (im.direction === 'cost' ? 'pdx-il-left' : 'pdx-il-center');
    var mag = magnitudeText(im);
    var ariaMag = mag ? (', ' + mag) : '';
    var track =
      '<div class="pdx-il-track" role="img" aria-label="' + escAttr((COHORT_BY_KEY[im.cohort] ? COHORT_BY_KEY[im.cohort].name : im.cohort) + ': ' + d.label + ariaMag) + '">' +
        '<span class="pdx-il-axis0" aria-hidden="true"></span>' +
        '<span class="' + barCls + ' ' + side + '" style="width:' + widthPct + '%" aria-hidden="true"></span>' +
      '</div>';

    var src = (im.source && im.source.url)
      ? '<a class="pdx-il-src" href="' + escAttr(im.source.url) + '" target="_blank" rel="noopener">🔗 Verify at ' + esc(im.source.label || 'source') + '</a>'
      : '';
    var asOf = im.asOf ? '<span class="pdx-il-asof">As of ' + esc(fmtDate(im.asOf)) + '</span>' : '';
    var prov = provLabel ? '<span class="pdx-il-prov">part of: ' + esc(provLabel) + '</span>' : '';

    return '<li class="pdx-il-impact">' +
        '<div class="pdx-il-imeta">' +
          '<span class="pdx-il-dir ' + d.cls + '">' + d.arrow + ' ' + d.label + '</span>' +
          (mag ? '<span class="pdx-il-mag">' + esc(mag) + '</span>' : '') +
          '<span class="pdx-il-strength ' + st.cls + '" title="' + escAttr(st.note) + '">' + esc(st.label) + '</span>' +
        '</div>' +
        track +
        '<div class="pdx-il-metric">' + esc(im.metric || '') + (prov ? ' ' + prov : '') + '</div>' +
        '<details class="pdx-il-more">' +
          '<summary>Why this reading</summary>' +
          (im.methodology ? '<p class="pdx-il-method">' + esc(im.methodology) + '</p>' : '') +
          '<p class="pdx-il-strnote">' + esc(st.label) + ' — ' + esc(st.note) + '</p>' +
          '<div class="pdx-il-srcline">' + src + ' ' + asOf + '</div>' +
        '</details>' +
      '</li>';
  }

  function cohortCard(cohortKey, list, provById, maxAbs) {
    var meta = COHORT_BY_KEY[cohortKey] || { icon: '•', name: cohortKey, def: '' };
    var net = netDirection(list);
    var nd = DIR[net] || DIR.mixed;
    var netLabel = net === 'benefit' ? 'net benefit' : net === 'cost' ? 'bears net cost' : net === 'mixed' ? 'mixed effects' : 'neutral';
    var rows = list.map(function (im) {
      return impactRow(im, im.provisionId != null ? provById[im.provisionId] : '', maxAbs);
    }).join('');
    return '<div class="pdx-il-cohort">' +
        '<div class="pdx-il-chead">' +
          '<span class="pdx-il-cicon" aria-hidden="true">' + meta.icon + '</span>' +
          '<span class="pdx-il-cname">' + esc(meta.name) + '</span>' +
          '<span class="pdx-il-cnet ' + nd.cls + '">' + nd.arrow + ' ' + esc(netLabel) + '</span>' +
        '</div>' +
        (meta.def ? '<div class="pdx-il-cdef">' + esc(meta.def) + '</div>' : '') +
        '<ul class="pdx-il-impacts">' + rows + '</ul>' +
      '</div>';
  }

  var DISCLAIMER =
    'This shows <strong>who</strong> a measure’s estimated costs and benefits fall on, by economic group, using ' +
    'nonpartisan scorekeepers. It describes <strong>distribution and access</strong> — not corruption, motive, or ' +
    'whether the policy is good or bad. Where scorekeepers differ, each estimate is shown with its own source.';

  // Public: render the ledger for a measure-detail payload → HTML string ('' if none).
  function renderHTML(data) {
    injectCss();
    if (!data || !data.impacts || !data.impacts.length) return '';
    var impacts = data.impacts;

    var provById = {};
    (data.provisions || []).forEach(function (p) { if (p && p.id != null) provById[p.id] = p.label; });

    // Shared scale across every comparable (%-of-income) row so bar lengths mean the
    // same thing in every cohort.
    var maxAbs = 0;
    impacts.forEach(function (im) { if (quantPct(im)) maxAbs = Math.max(maxAbs, Math.abs(Number(im.magnitudeValue))); });
    if (!maxAbs) maxAbs = 1;

    var grouped = {};
    impacts.forEach(function (im) { (grouped[im.cohort] || (grouped[im.cohort] = [])).push(im); });

    var cards = COHORTS
      .filter(function (c) { return grouped[c.key] && grouped[c.key].length; })
      .map(function (c) { return cohortCard(c.key, grouped[c.key], provById, maxAbs); })
      .join('');
    if (!cards) return '';

    // Count distinct named sources so the header can advertise the sourcing at a glance.
    var srcSet = {};
    impacts.forEach(function (im) { if (im.source && im.source.label) srcSet[im.source.label] = 1; });
    var nSrc = Object.keys(srcSet).length;

    return '<section class="bd-sec pdx-il">' +
        '<h3 class="bd-h">⚖️ Who It Affects</h3>' +
        '<p class="bd-lead">How nonpartisan scorekeepers estimate this measure’s costs and benefits fall across income and economic groups' +
          (nSrc ? ' · ' + nSrc + ' source' + (nSrc !== 1 ? 's' : '') : '') + '. Sourced and directional — not a verdict.</p>' +
        '<p class="pdx-il-disclaimer">' + DISCLAIMER + '</p>' +
        '<div class="pdx-il-axislabels" aria-hidden="true"><span>◀ bears cost</span><span>benefit ▶</span></div>' +
        '<div class="pdx-il-grid">' + cards + '</div>' +
      '</section>';
  }

  // Public: render straight into a container element.
  function mountInto(el, data) {
    if (!el) return false;
    var html = renderHTML(data);
    if (!html) return false;
    el.innerHTML = html;
    return true;
  }

  /* ════════════════════════════════════════════════════════════════════════
     Promise Tracker integration — "Say vs. Do" for a claimed beneficiary.
     ────────────────────────────────────────────────────────────────────────
     A promise may carry an optional `claimedBeneficiary` (a cohort key — who the
     promise SAYS it helps) and an optional `impactMeasureId` (the measure whose
     distributional ledger is the receipt). Where both exist, the Promise Tracker
     shows the stated beneficiary beside what nonpartisan scorekeepers estimate for
     that same group on the linked measure — the two facts side by side, no verdict.
     ════════════════════════════════════════════════════════════════════════ */

  // Most representative impact for a cohort: strongest evidence first, then a
  // quantified (%-of-income) figure, then whatever remains.
  function pickTopImpact(list) {
    var order = { strong: 0, moderate: 1, limited: 2 };
    return list.slice().sort(function (a, b) {
      var s = (order[a.evidenceStrength] == null ? 1 : order[a.evidenceStrength]) -
              (order[b.evidenceStrength] == null ? 1 : order[b.evidenceStrength]);
      if (s) return s;
      return (quantPct(a) ? 0 : 1) - (quantPct(b) ? 0 : 1);
    })[0];
  }

  // The compact "Do" line for one cohort, given a measure's full impacts array.
  function renderPromiseSummaryHTML(cohortKey, impacts) {
    var list = (impacts || []).filter(function (im) { return im.cohort === cohortKey; });
    if (!list.length) {
      return '<span class="pdx-ilp-none">No scored effect for this group in the linked measure.</span>';
    }
    var net = netDirection(list);
    var nd = DIR[net] || DIR.mixed;
    var netLabel = net === 'benefit' ? 'net benefit' : net === 'cost' ? 'net cost' : net === 'mixed' ? 'mixed' : 'neutral';
    var top = pickTopImpact(list);
    var st = STRENGTH[top.evidenceStrength] || STRENGTH.moderate;
    var mag = magnitudeText(top);
    var src = (top.source && top.source.url)
      ? '<a class="pdx-ilp-src" href="' + escAttr(top.source.url) + '" target="_blank" rel="noopener">🔗 Verify at ' + esc(top.source.label || 'source') + '</a>'
      : '';
    return '<span class="pdx-ilp-dolab">Independent estimate for this group</span> ' +
      '<span class="pdx-ilp-dir ' + nd.cls + '">' + nd.arrow + ' ' + esc(netLabel) + '</span>' +
      (mag ? ' <span class="pdx-ilp-mag">' + esc(mag) + '</span>' : '') +
      ' <span class="pdx-ilp-strength ' + st.cls + '">' + esc(st.label) + '</span>' +
      (src ? ' ' + src : '');
  }

  // The optional per-promise helper the Promise Tracker calls (as
  // window._pdxPromiseImpactHTML). Returns '' unless the promise names a valid
  // claimedBeneficiary. When it also links a measure, a placeholder is emitted and
  // filled asynchronously by the hydrator below.
  function promiseImpactHTML(polId, profile, promise) {
    var r = promise || {};
    var cohortKey = r.claimedBeneficiary;
    if (!cohortKey || !COHORT_BY_KEY[cohortKey]) return '';
    injectCss();
    var meta = COHORT_BY_KEY[cohortKey];
    var mid = r.impactMeasureId;
    var hasMeasure = mid != null && mid !== '' && !isNaN(parseInt(mid, 10));
    var doBlock = hasMeasure
      ? '<div class="pdx-ilp-do" data-il-promise-measure="' + escAttr(String(parseInt(mid, 10))) +
          '" data-il-promise-cohort="' + escAttr(cohortKey) + '"><span class="pdx-ilp-loading">Loading independent estimate…</span></div>'
      : '';
    return '<div class="pdx-ilp">' +
        '<div class="pdx-ilp-say"><span class="pdx-ilp-lab">🗣️ Says this helps</span> ' +
          '<span class="pdx-ilp-cohort">' + meta.icon + ' ' + esc(meta.name) + '</span></div>' +
        doBlock +
        (hasMeasure ? '<div class="pdx-ilp-note">Stated beneficiary vs. nonpartisan scorekeeper estimates — distribution, not motive or a verdict.</div>' : '') +
      '</div>';
  }

  // ── async hydration ─────────────────────────────────────────────────────────
  // Reuse PDXBills.get (already cached, returns the measure payload incl. impacts);
  // fall back to a direct fetch when that module isn't present.
  var _measureCache = {};
  function fetchMeasure(id) {
    if (_measureCache[id]) return _measureCache[id];
    var pb = window.PDXBills;
    var p;
    if (pb && typeof pb.get === 'function') {
      p = Promise.resolve(pb.get(id)).catch(function () { return null; });
    } else {
      p = fetch('/api/voting-record/measure/' + encodeURIComponent(id), { headers: { accept: 'application/json' } })
        .then(function (res) { return res.ok ? res.json() : null; })
        .catch(function () { return null; });
    }
    _measureCache[id] = p;
    return p;
  }

  function hydratePromiseSummaries(root) {
    root = root || document;
    var nodes;
    try { nodes = root.querySelectorAll('[data-il-promise-measure]:not([data-il-done])'); } catch (e) { return; }
    if (!nodes || !nodes.length) return;
    var byMeasure = {};
    Array.prototype.forEach.call(nodes, function (el) {
      el.setAttribute('data-il-done', '1'); // claim immediately — avoids re-entrancy
      var mid = el.getAttribute('data-il-promise-measure');
      (byMeasure[mid] || (byMeasure[mid] = [])).push(el);
    });
    Object.keys(byMeasure).forEach(function (mid) {
      fetchMeasure(mid).then(function (data) {
        var impacts = (data && data.impacts) ? data.impacts : [];
        byMeasure[mid].forEach(function (el) {
          var cohort = el.getAttribute('data-il-promise-cohort');
          try { el.innerHTML = renderPromiseSummaryHTML(cohort, impacts); } catch (e) { el.innerHTML = ''; }
        });
      });
    });
  }

  /* ════════════════════════════════════════════════════════════════════════
     Follow the Money — side by side (profile).
     ────────────────────────────────────────────────────────────────────────
     Pairs the money lane's composition read (who funds them) with a
     distributional summary of the measures they have a recorded vote/position on
     (who their key votes affect). The "Do" side is filled asynchronously from the
     read-only /api/voting-record/member/:id/impacts route.
     ════════════════════════════════════════════════════════════════════════ */

  var SXS_DISCLAIMER =
    'Pairs <strong>who funds</strong> this official with <strong>who their record’s costs and benefits fall on</strong> — ' +
    'both are matters of public record. It shows financial access and distributional effect, ' +
    'not corruption, motive, or causation.';

  var _memberImpactsCache = {};
  function fetchMemberImpacts(id) {
    if (_memberImpactsCache[id]) return _memberImpactsCache[id];
    var p = fetch('/api/voting-record/member/' + encodeURIComponent(id) + '/impacts', { headers: { accept: 'application/json' } })
      .then(function (res) { return res.ok ? res.json() : null; })
      .catch(function () { return null; });
    _memberImpactsCache[id] = p;
    return p;
  }

  // Compact, faithful recap of the money lane for the left column. It recomputes
  // nothing — it restates the composition finance-lane.js already produced.
  //
  // WHAT CAME OUT OF IT. This used to print the retired 0-100 Constituents-First
  // score in a bordered tile with its graded label, over a green "Small-dollar"
  // bar and an amber "Large indiv + PAC" bar. The score is gone from the read, so
  // the tile is gone with it; the palette is gone too, because green-for-grassroots
  // beside amber-for-PAC delivered the verdict the words had stopped delivering.
  // What is left is the largest reported source, in dollars, and one bar per bucket
  // in the money lane's one pair: gold for that bucket's dollars, slate for the
  // rest of the filing. The lane's five categorical hues went the same way as this
  // column's own green-and-amber ramp, and for the same reason — one of them was
  // an amber attached to a donor-mix category. `r.color` still arrives on every row
  // from PDXFinanceLane.compose(); it is now the money gold on all of them, and the
  // fallback below matches, so a row that somehow arrives without one is not the
  // odd colour out.
  function financeRecapHTML(sig) {
    if (!sig) return '';
    var rows = (sig.rows || []).slice(0, 3);
    var lead = sig.largest
      ? '<div class="pdx-ilx-fscore" style="border-color:rgba(201,153,47,0.55);">' +
          '<span class="pdx-ilx-flead">' + esc(sig.largest.amountFmt || '') + '</span>' +
          '<span class="pdx-ilx-flabel">' + esc(sig.largest.label || '') + '</span>' +
        '</div>'
      : '';
    var bars = rows.map(function (r) {
      return '<div class="pdx-ilx-fbar"><span class="pdx-ilx-fbar-lab">' + esc(r.short || '') + '</span>' +
        '<span class="pdx-ilx-fbar-track"><span class="pdx-ilx-fbar-fill" style="width:' +
          Math.max(2, r.share || 0) + '%;background:' + esc(r.color || '#c9992f') + ';"></span></span>' +
        '<span class="pdx-ilx-fbar-pct">' + esc(r.amountFmt || '') + '</span></div>';
    }).join('');
    return '<div class="pdx-ilx-col">' +
        '<div class="pdx-ilx-lab">Who funds them</div>' +
        lead + bars +
        '<div class="pdx-ilx-fnote">Itemized public filings' +
          (sig.cycle ? ' · ' + esc(String(sig.cycle)) : '') +
          ' · composition as filed, not a score</div>' +
        // /money, not #follow-the-money: this column is printed on person files and
        // issue files as well as the front page, and the fragment only ever
        // resolved on one of them.
        '<a class="pdx-ilx-morelink" href="/money">Full finance breakdown →</a>' +
      '</div>';
  }

  // The "Do" column — the member's measures that carry ledger data.
  function renderMemberImpactsHTML(data) {
    var measures = (data && data.measures) ? data.measures : [];
    if (!measures.length) {
      return '<p class="pdx-ilx-empty">No scored distributional analysis is tied to this official’s recorded votes yet.</p>';
    }
    return measures.map(function (m) {
      var byCohort = {};
      (m.impacts || []).forEach(function (im) { (byCohort[im.cohort] || (byCohort[im.cohort] = [])).push(im); });
      var chips = COHORTS.filter(function (c) { return byCohort[c.key] && byCohort[c.key].length; }).map(function (c) {
        var net = netDirection(byCohort[c.key]);
        var nd = DIR[net] || DIR.mixed;
        var netLabel = net === 'benefit' ? 'net benefit' : net === 'cost' ? 'net cost' : net === 'mixed' ? 'mixed' : 'neutral';
        return '<span class="pdx-ilx-chip ' + nd.cls + '" title="' + escAttr(c.name + ': ' + netLabel) + '">' +
          c.icon + ' ' + esc(c.name) + ' <b>' + nd.arrow + '</b></span>';
      }).join('');
      var act = m.memberAction ? '<span class="pdx-ilx-act">' + esc(m.memberAction) + '</span>' : '';
      var src = (m.source && m.source.url)
        ? '<a class="pdx-ilx-verify" href="' + escAttr(m.source.url) + '" target="_blank" rel="noopener">🔗 Verify</a>' : '';
      return '<div class="pdx-ilx-measure">' +
          '<div class="pdx-ilx-mhead">' +
            (m.number ? '<span class="pdx-ilx-mnum">' + esc(m.number) + '</span>' : '') +
            '<span class="pdx-ilx-mtitle">' + esc(m.title || 'Measure') + '</span>' + act +
          '</div>' +
          '<div class="pdx-ilx-chips">' + chips + '</div>' +
          (src ? '<div class="pdx-ilx-mfoot">' + src + '</div>' : '') +
        '</div>';
    }).join('');
  }

  // Public: build the whole side-by-side section for a profile. `sig` is the finance
  // signal object (window._pdxFinanceSignal(id)); returns '' when there's no signal to
  // pair against. The distributional column fills asynchronously; the section hides
  // itself if the official has no ledger-scored votes, so it never adds empty noise.
  function memberSideBySideHTML(id, sig) {
    if (!id || !sig) return '';
    injectCss();
    return '<div class="modal-section pdx-ilx" data-il-sxs="' + escAttr(String(id)) + '" style="display:none;">' +
        '<div class="modal-section-title pdx-money-h">' +
          '<span class="pdx-money-h-ico">💰</span> Follow the Money — Side by Side</div>' +
        '<p class="pdx-ilx-disclaimer">' + SXS_DISCLAIMER + '</p>' +
        '<div class="pdx-ilx-grid">' +
          financeRecapHTML(sig) +
          '<div class="pdx-ilx-col">' +
            '<div class="pdx-ilx-lab">Who their key votes affect</div>' +
            '<div class="pdx-ilx-do" data-il-member-impacts="' + escAttr(String(id)) + '">' +
              '<span class="pdx-ilp-loading">Loading their key votes…</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function hydrateMemberImpacts(root) {
    root = root || document;
    var nodes;
    try { nodes = root.querySelectorAll('[data-il-member-impacts]:not([data-il-done])'); } catch (e) { return; }
    if (!nodes || !nodes.length) return;
    Array.prototype.forEach.call(nodes, function (el) {
      el.setAttribute('data-il-done', '1');
      var id = el.getAttribute('data-il-member-impacts');
      fetchMemberImpacts(id).then(function (data) {
        var measures = (data && data.measures) ? data.measures : [];
        var section = el.closest ? el.closest('[data-il-sxs]') : null;
        // Nothing scored for this official → don't show an empty pairing.
        if (!measures.length) { if (section) section.style.display = 'none'; return; }
        try { el.innerHTML = renderMemberImpactsHTML(data); } catch (e) { el.innerHTML = ''; }
        if (section) section.style.display = '';
      });
    });
  }

  /* ── Top-level "Who It Affects" overview card (profile) ─────────────────────
     A compact headline card near the top of a profile: the net per-cohort read
     across the measures on the official's record that carry ledger data. Reuses the
     SAME cached member-impacts fetch as the side-by-side (its cohortSummary), so it
     adds no request. It describes the measures on their record — not a claim about
     their vote — and links down to the vote-by-vote breakdown. */

  function netFromCounts(s) {
    if (!s) return 'neutral';
    if (s.benefit && s.cost) return 'mixed';
    if (s.benefit) return 'benefit';
    if (s.cost) return 'cost';
    return s.mixed ? 'mixed' : 'neutral';
  }

  function renderMemberOverviewHTML(data) {
    var summary = (data && data.cohortSummary) ? data.cohortSummary : {};
    var measures = (data && data.measures) ? data.measures : [];
    var present = COHORTS.filter(function (c) {
      var s = summary[c.key];
      return s && (s.benefit || s.cost || s.mixed || s.neutral);
    });
    if (!present.length || !measures.length) return '';
    var chips = present.map(function (c) {
      var s = summary[c.key];
      var net = netFromCounts(s);
      var nd = DIR[net] || DIR.mixed;
      var netLabel = net === 'benefit' ? 'net benefit' : net === 'cost' ? 'net cost' : net === 'mixed' ? 'mixed' : 'neutral';
      var n = (s.benefit || 0) + (s.cost || 0) + (s.mixed || 0) + (s.neutral || 0);
      return '<span class="pdx-ilo-chip ' + nd.cls + '" title="' + escAttr(c.name + ': ' + netLabel + ' across ' + n + ' scored effect' + (n !== 1 ? 's' : '')) + '">' +
        c.icon + ' ' + esc(c.name) + ' <b>' + nd.arrow + '</b></span>';
    }).join('');
    var n = measures.length;
    return '<div class="pdx-ilo-inner">' +
        '<div class="pdx-ilo-head">⚖️ Who It Affects</div>' +
        '<p class="pdx-ilo-lead">Across ' + n + ' measure' + (n !== 1 ? 's' : '') + ' on this official’s record with nonpartisan distributional analysis, who the measures’ costs and benefits fall on — by economic group.</p>' +
        '<div class="pdx-ilo-chips">' + chips + '</div>' +
        '<button type="button" class="pdx-ilo-link" onclick="var s=document.querySelector(\'[data-il-sxs]\');if(s){s.scrollIntoView({behavior:\'smooth\',block:\'start\'});}">See the vote-by-vote breakdown ↓</button>' +
        '<div class="pdx-ilo-note">Describes the scored effects of the measures on their record — distribution and access, not motive, causation, or a claim about how they voted. Vote-by-vote detail is in the breakdown.</div>' +
      '</div>';
  }

  // Placeholder for the top-level card. Hidden until data lands; hides itself when
  // the official has no ledger-scored measures.
  function memberOverviewPlaceholder(id) {
    if (!id) return '';
    injectCss();
    return '<div class="modal-block pdx-ilo" data-il-member-overview="' + escAttr(String(id)) + '" style="display:none;"></div>';
  }

  function hydrateMemberOverview(root) {
    root = root || document;
    var nodes;
    try { nodes = root.querySelectorAll('[data-il-member-overview]:not([data-il-done])'); } catch (e) { return; }
    if (!nodes || !nodes.length) return;
    Array.prototype.forEach.call(nodes, function (el) {
      el.setAttribute('data-il-done', '1');
      var id = el.getAttribute('data-il-member-overview');
      fetchMemberImpacts(id).then(function (data) {
        var html = data ? renderMemberOverviewHTML(data) : '';
        if (!html) { el.style.display = 'none'; return; }
        el.innerHTML = html;
        el.style.display = '';
      });
    });
  }

  /* ════════════════════════════════════════════════════════════════════════
     Issue-level distributional summary (Stance Library + Issue Spotlights).
     ────────────────────────────────────────────────────────────────────────
     Net cohort read for an ISSUE as a whole, from the read-only
     /api/voting-record/issue/:key/impacts route. Any surface can drop a
     placeholder (window._pdxIssueImpactsPlaceholder(issueKey)) and the self-wiring
     hydrator fills it — or hides it when the issue has no scored measures.
     ════════════════════════════════════════════════════════════════════════ */

  var _issueImpactsCache = {};
  function fetchIssueImpacts(key) {
    if (_issueImpactsCache[key]) return _issueImpactsCache[key];
    var p = fetch('/api/voting-record/issue/' + encodeURIComponent(key) + '/impacts', { headers: { accept: 'application/json' } })
      .then(function (res) { return res.ok ? res.json() : null; })
      .catch(function () { return null; });
    _issueImpactsCache[key] = p;
    return p;
  }

  function renderIssueImpactsHTML(data) {
    var cohorts = (data && data.cohorts) ? data.cohorts : [];
    if (!cohorts.length) return '';
    var order = {}; COHORTS.forEach(function (c, i) { order[c.key] = i; });
    cohorts = cohorts.slice().sort(function (a, b) {
      return (order[a.cohort] == null ? 99 : order[a.cohort]) - (order[b.cohort] == null ? 99 : order[b.cohort]);
    });
    var chips = cohorts.map(function (c) {
      var meta = COHORT_BY_KEY[c.cohort] || { icon: '•', name: c.cohort };
      var nd = DIR[c.net] || DIR.mixed;
      var netLabel = c.net === 'benefit' ? 'net benefit' : c.net === 'cost' ? 'net cost' : c.net === 'mixed' ? 'mixed' : 'neutral';
      var n = (c.benefit || 0) + (c.cost || 0) + (c.mixed || 0) + (c.neutral || 0);
      return '<span class="pdx-ili-chip ' + nd.cls + '" title="' + escAttr(meta.name + ': ' + netLabel + ' across ' + n + ' scored effect' + (n !== 1 ? 's' : '')) + '">' +
        meta.icon + ' ' + esc(meta.name) + ' <b>' + nd.arrow + '</b></span>';
    }).join('');
    var measures = (data && data.measures) ? data.measures : [];
    var mlist = measures.map(function (m) { return m.number || m.title; }).filter(Boolean);
    var nSrc = data && data.sources ? data.sources : 0;
    return '<div class="pdx-ili-inner">' +
        '<div class="pdx-ili-head">⚖️ Who this issue’s measures affect</div>' +
        '<p class="pdx-ili-lead">Net distributional read across ' + measures.length + ' scored measure' + (measures.length !== 1 ? 's' : '') +
          ' tagged to this issue, by economic group. Sourced and directional — not a verdict.</p>' +
        '<div class="pdx-ili-chips">' + chips + '</div>' +
        (mlist.length ? '<div class="pdx-ili-foot">Based on: ' + esc(mlist.join(' · ')) + (nSrc ? ' · ' + nSrc + ' source' + (nSrc !== 1 ? 's' : '') : '') + '</div>' : '') +
        '<div class="pdx-ili-note">Distribution and access — not motive or causation. Open a bill for the full “Who It Affects” breakdown.</div>' +
      '</div>';
  }

  // Placeholder a surface drops where it wants the summary. `issueKey` may be a
  // single ISSUE_MAP key or a comma-joined list (a core issue's component keys),
  // which the hydrator merges into one card. Hidden until data lands, so an issue
  // with no scored measures shows nothing (no empty flash).
  function issueImpactsPlaceholder(issueKey) {
    if (!issueKey) return '';
    injectCss();
    return '<div class="pdx-ili" data-il-issue="' + escAttr(issueKey) + '" style="display:none;"></div>';
  }

  // Merge several issue payloads into one (for a core issue spanning many keys):
  // sum cohort counts, recompute net, and union the contributing measures.
  function mergeIssueData(list) {
    var cohortSummary = {}, measures = {}, ok = false;
    list.forEach(function (d) {
      if (!d || !d.cohorts) return;
      ok = true;
      d.cohorts.forEach(function (c) {
        var s = (cohortSummary[c.cohort] || (cohortSummary[c.cohort] = { benefit: 0, cost: 0, mixed: 0, neutral: 0 }));
        s.benefit += c.benefit || 0; s.cost += c.cost || 0; s.mixed += c.mixed || 0; s.neutral += c.neutral || 0;
      });
      (d.measures || []).forEach(function (m) { if (m && m.measureId != null) measures[m.measureId] = m; });
    });
    if (!ok) return null;
    var cohorts = Object.keys(cohortSummary).map(function (k) {
      var s = cohortSummary[k];
      var net = (s.benefit && s.cost) ? 'mixed' : s.benefit ? 'benefit' : s.cost ? 'cost' : s.mixed ? 'mixed' : 'neutral';
      return { cohort: k, net: net, benefit: s.benefit, cost: s.cost, mixed: s.mixed, neutral: s.neutral };
    });
    return { cohorts: cohorts, measures: Object.keys(measures).map(function (id) { return measures[id]; }), sources: 0 };
  }

  function hydrateIssueImpacts(root) {
    root = root || document;
    var nodes;
    try { nodes = root.querySelectorAll('[data-il-issue]:not([data-il-done])'); } catch (e) { return; }
    if (!nodes || !nodes.length) return;
    Array.prototype.forEach.call(nodes, function (el) {
      el.setAttribute('data-il-done', '1');
      var raw = el.getAttribute('data-il-issue') || '';
      var keys = raw.split(',').map(function (k) { return k.trim(); }).filter(Boolean);
      if (!keys.length) { el.style.display = 'none'; return; }
      Promise.all(keys.map(fetchIssueImpacts)).then(function (results) {
        var data = keys.length === 1 ? results[0] : mergeIssueData(results);
        var html = data ? renderIssueImpactsHTML(data) : '';
        if (!html) { el.style.display = 'none'; return; }
        el.innerHTML = html;
        el.style.display = '';
      });
    });
  }

  function hydrateAll(root) {
    hydratePromiseSummaries(root);
    hydrateMemberImpacts(root);
    hydrateMemberOverview(root);
    hydrateIssueImpacts(root);
  }

  var _hydrateScheduled = false;
  function scheduleHydrate() {
    if (_hydrateScheduled) return;
    _hydrateScheduled = true;
    setTimeout(function () { _hydrateScheduled = false; hydrateAll(document); }, 60);
  }
  function bootHydrate() {
    hydrateAll(document);
    try {
      var SEL = '[data-il-promise-measure]:not([data-il-done]), [data-il-member-impacts]:not([data-il-done]), [data-il-member-overview]:not([data-il-done]), [data-il-issue]:not([data-il-done])';
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          var added = muts[i].addedNodes; if (!added) continue;
          for (var j = 0; j < added.length; j++) {
            var n = added[j]; if (!n || n.nodeType !== 1) continue;
            if ((n.matches && n.matches(SEL)) || (n.querySelector && n.querySelector(SEL))) {
              scheduleHydrate(); return;
            }
          }
        }
      });
      mo.observe(document.documentElement || document.body, { childList: true, subtree: true });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootHydrate);
  else bootHydrate();

  // The app calls these optional globals (same pattern as window._pdxPromiseVideo /
  // _pdxFinanceSignalHTML): one from the Promise Tracker row, one from the profile.
  window._pdxPromiseImpactHTML = promiseImpactHTML;
  window._pdxMemberImpactsSideBySide = memberSideBySideHTML;
  window._pdxMemberImpactsOverview = memberOverviewPlaceholder;
  window._pdxIssueImpactsPlaceholder = issueImpactsPlaceholder;

  window.PDXImpactLedger = {
    renderHTML: renderHTML,
    mountInto: mountInto,
    renderPromiseSummaryHTML: renderPromiseSummaryHTML,
    promiseImpactHTML: promiseImpactHTML,
    renderMemberImpactsHTML: renderMemberImpactsHTML,
    memberSideBySideHTML: memberSideBySideHTML,
    renderMemberOverviewHTML: renderMemberOverviewHTML,
    memberOverviewPlaceholder: memberOverviewPlaceholder,
    renderIssueImpactsHTML: renderIssueImpactsHTML,
    issueImpactsPlaceholder: issueImpactsPlaceholder,
    hydratePromiseSummaries: hydratePromiseSummaries,
    hydrateMemberImpacts: hydrateMemberImpacts,
    hydrateMemberOverview: hydrateMemberOverview,
    hydrateIssueImpacts: hydrateIssueImpacts,
    COHORTS: COHORTS
  };
})();
