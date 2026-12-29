/* ═══════════════════════════════════════════════════════════
   admin-suggestions.js — the "Generator suggestions" section on /admin.
   ───────────────────────────────────────────────────────────
   This was the standalone /admin/suggestions page; that address now redirects to
   /admin#suggestions. Mounted only with the admin template (curator only): the
   gate in admin.html clones the template for the one allowed account and this
   file is fetched by the <script> inside it. It holds NO allow-list. Every call
   sends the Firebase ID token and the server re-checks it and the email, so
   nothing here guards anything; the template mount is the gate.
   Two read-only views:
     · GET /api/admin/raw-ingest-suggestions — the suggestions log, newest first,
       with the All / New URLs / Scores / New keys / Failing filter and counts.
       Failing sources are grouped one row per host (latest error, page count,
       reason type, "host skipped" echoes folded in); New URLs and Scores group
       by politician; "Show every raw entry" turns the grouping off.
       New keys is a ranked list: one row per SUGGESTED key (the scorer's log-only
       "no good key" check, see ISSUE_KEYS.md), most pages first, with the people
       involved, 3 example links, the suggested family and parent, and a "Draft key"
       checklist. It is a prompt for the curator, never a stance or a score.
       A "New key" entry is marked SHIPPED when the issue register (ISSUE_MAP,
       issue-map.js, fetched here only when there is a key entry to check)
       already carries it.
     · GET /api/admin/raw-ingest-coverage — the stance generator's coverage gaps.
   Display only: no scoring, promotion or write.
   ═══════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';
  var API = '/api/admin/raw-ingest-suggestions';
  var COVERAGE_API = '/api/admin/raw-ingest-coverage';
  var REGISTER_SRC = '/issue-map.js';
  var TYPE_LABEL = { url: 'New URL', score: 'Cross-topic score', key: 'New issue key', fail: 'Keeps failing' };
  var TYPES = ['url', 'score', 'key', 'fail'];
  var LIST_CAP = 100; // rows drawn per coverage list; the API has the full list
  var state = { entries: [], cooldowns: {}, raw: false, filter: '', register: null, registerAsked: false, total: 0, max: 0, updated: null, loaded: false };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function link(u) {
    var s = String(u || '');
    return /^https?:\/\//.test(s) ? '<a href="' + esc(s) + '" target="_blank" rel="noopener noreferrer">' + esc(s) + '</a>' : esc(s);
  }
  function when(ts) {
    var d = new Date(ts);
    if (isNaN(d)) return esc(ts);
    return esc(d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }));
  }

  /** The register entry for a key, or null. `register` is ISSUE_MAP (or null while it has not loaded). */
  function registerEntry(register, key) {
    if (!register || typeof register !== 'object' || !key) return null;
    var e = Object.prototype.hasOwnProperty.call(register, key) ? register[key] : null;
    return e && typeof e === 'object' && e.label ? e : null;
  }
  /** 'yes' | 'no' | 'unknown' (register not loaded). */
  function shipped(register, key) {
    if (!register) return 'unknown';
    return registerEntry(register, key) ? 'yes' : 'no';
  }
  function labelFor(register, key) {
    var e = registerEntry(register, key);
    return e ? String(e.label).replace(/^[^A-Za-z0-9]+/, '') : '';
  }


  // ── new keys: ranked by how often a topic with no key shows up ─────────────
  var ISSUE_KEYS_DOC = 'https://github.com/Cdeluxxe/PolitiDex-org/blob/main/ISSUE_KEYS.md';
  var RECUR_PEOPLE = 3; // the recurrence rule of thumb in ISSUE_KEYS.md: 3+ people
  var FAMILY = {
    economy_cost_of_living: 'Economy, Cost of Living & Infrastructure', immigration_border: 'Immigration & Border Security',
    healthcare: 'Healthcare Costs & Access', spending_debt_waste: 'Government Spending, Debt & Waste',
    abortion_repro: 'Abortion / Reproductive Rights', guns: 'Gun Rights & Gun Control', climate_energy: 'Climate, Energy & Land',
    crime_safety: 'Crime & Public Safety', election_integrity: 'Election Integrity', checks_and_balances: 'Checks, Balances & Government Reform', transparency_ethics: 'Transparency & Ethics',
    education_parental: 'Education & Parental Rights', civil_rights_culture: 'Civil Rights, Culture & DEI', foreign_policy_defense: 'Foreign Policy & National Security'
  };
  function familyName(id) { return id ? (FAMILY[id] || String(id).replace(/_/g, ' ')) : ''; }
  /** A key entry's page count (older entries carry none). */
  function keyCount(e) { return Math.max(0, +((e && e.details) || {}).count || 0); }
  /** New keys view: most pages first, then most people, then newest. Does not change the input. */
  function sortKeys(entries) {
    return (entries || []).map(function (e, i) { return { e: e, i: i }; }).sort(function (a, b) {
      var da = a.e.details || {}, db = b.e.details || {};
      return keyCount(b.e) - keyCount(a.e) || (+db.people_count || 0) - (+da.people_count || 0) || a.i - b.i;
    }).map(function (x) { return x.e; });
  }
  /** The "Draft key" checklist for one suggested key. Plain words; the full rules are in ISSUE_KEYS.md. */
  function draftKey(d, register) {
    var recurs = (+d.people_count || 0) >= RECUR_PEOPLE;
    var fam = familyName(d.family);
    var steps = [
      '<b>Does it keep coming up?</b> ' + esc(keyCount({ details: d })) + ' page' + (keyCount({ details: d }) === 1 ? '' : 's') + ' from ' + esc(+d.people_count || 0) + ' politician' + ((+d.people_count || 0) === 1 ? '' : 's') + '. The rule of thumb is 3 or more people, with a clear direction (support or oppose) and an edge that does not blur into a nearby key.',
      '<b>Parent or new key?</b> ' + (d.parent ? 'It looks like a narrower version of <b>' + esc(d.parent) + '</b>. If it points the same way, add it as a child of that key (<code>parent:</code>) instead of a new top-level key.' : 'No clear parent was found' + (d.nearest_key ? '; the closest key is <b>' + esc(d.nearest_key) + '</b>' : '') + '. Check the nearest keys before adding a new top-level one.'),
      '<b>Family:</b> ' + (fam ? esc(fam) + ' (' + (d.family_basis === 'nearest_key' ? 'from the closest key' : 'from the page topic, a weaker guess') + ')' : 'none suggested') + '. A key sits under exactly one of the 13 families.',
      '<b>Add it:</b> both topic lists (<code>alignment-tool.js</code> and <code>issue-map.js</code>), regenerate the key lists, add its word list, set the family and color, and run the key tests.',
      '<b>Backfill:</b> re-tag already-mapped bills that fit the new key (the catch-up job only tags bills with no topic). Old Evidence Locker items only re-read it after a scorer rules-version bump, which needs the owner’s OK.'
    ];
    return '<details class="sg-more" data-draft-key="' + esc(d.key) + '"><summary>Draft key' + (recurs ? '' : ' (not yet recurring)') + '</summary><ul class="sg-sublist">' +
      steps.map(function (x) { return '<li>' + x + '</li>'; }).join('') +
      '<li><a href="' + esc(ISSUE_KEYS_DOC) + '" target="_blank" rel="noopener noreferrer">ISSUE_KEYS.md: when a key is justified</a></li></ul></details>';
  }
  /** "Likely fits under <family> / maybe same as <key>": the server's fold-in hint
   *  (details.fit), so a new idea can join the family tree instead of a loose key. Hint only. */
  function fitLine(d, s) {
    var f = d && d.fit;
    if (!f || s === 'yes' || (!f.family && !f.maybe_key)) return '';
    return '<div class="sg-sub" data-fit="' + esc(f.basis || '') + '">' +
      (f.family ? 'Likely fits under <b>' + esc(familyName(f.family)) + '</b>' : '') +
      (f.maybe_key ? (f.family ? ' / ' : '') + 'maybe same as <b>' + esc(f.maybe_key) + '</b>' : '') + '</div>';
  }
  /** One suggested-key row (an entry that carries a page count). */
  function renderSuggestedKey(d, register) {
    var s = shipped(register, d.key);
    var badge = s === 'yes' ? '<span class="sg-badge" data-shipped="yes">Shipped</span>'
      : s === 'no' ? '<span class="sg-badge" data-shipped="no">Not in register</span>' : '';
    var n = keyCount({ details: d }), p = +d.people_count || 0;
    var recur = p >= RECUR_PEOPLE ? '<span class="sg-badge" data-recurs="yes">Recurring</span>' : '';
    var fam = familyName(d.family);
    var line = '<div class="sg-line"><b>' + esc(d.key) + '</b>' + badge + recur + '</div>' +
      '<div class="sg-sub"><b>' + n + '</b> page' + (n === 1 ? '' : 's') + ' · <b>' + p + '</b> politician' + (p === 1 ? '' : 's') + (d.first_ts ? ' · since ' + when(d.first_ts) : '') + '</div>' +
      '<div class="sg-sub">Suggested family: ' + (fam ? '<b>' + esc(fam) + '</b>' : 'none') + ' · parent: ' + (d.parent ? '<b>' + esc(d.parent) + '</b>' : 'none') + (d.nearest_key && d.nearest_key !== d.parent ? ' · closest key: ' + esc(d.nearest_key) : '') + '</div>' +
      fitLine(d, s) +
      (d.sample ? '<div class="sg-sub">e.g. “' + esc(d.sample) + '”</div>' : '');
    var people = (d.people || []).length ? '<details class="sg-more"><summary>People (' + (+d.people_count || d.people.length) + ')</summary><div class="sg-sub">' + (d.people || []).map(esc).join(', ') + '</div></details>' : '';
    var urls = (d.urls || []).length ? '<details class="sg-more"><summary>Example pages (' + d.urls.length + ')</summary><ul class="sg-sublist">' + d.urls.map(function (u) { return '<li>' + link(u) + '</li>'; }).join('') + '</ul></details>' : '';
    return line + people + urls + draftKey(d, register);
  }

  // ── failing sources, grouped by host ───────────────────────────────────────
  var REASON = {
    http_403: '403 blocked', http_404: '404 not found', http_429: '429 rate limited', http_4xx: '4xx client error',
    http_5xx: '5xx server error', timeout: 'timeout', dns: 'DNS: host not found', refused: 'connection refused',
    reset: 'connection reset', tls: 'TLS / certificate', network: 'network error', local_fd: 'local file limit',
    empty: 'empty page', other: 'other'
  };
  var SKIP_RE = /^host skipped\s*[—-]\s*(\S+) failed \(([a-z0-9_]+)\)/i;
  function hostOf(u) {
    var m = /^https?:\/\/([^\/?#:]+)/i.exec(String(u || ''));
    return m ? m[1].replace(/^www\./i, '').toLowerCase() : '';
  }
  /** { cls, echo, host } for one failure message. `echo` = a "host skipped" line, not a real error. */
  function failInfo(msg, url) {
    var s = String(msg == null ? '' : msg), sk = SKIP_RE.exec(s);
    if (sk) return { cls: sk[2], echo: true, host: sk[1].replace(/^www\./i, '').toLowerCase() };
    var tag = /\((http_403|http_404|http_429|http_4xx|http_5xx|timeout|dns|refused|reset|tls|network|local_fd|empty|other)[:)]/.exec(s), cls = tag ? tag[1] : '';
    if (!cls) { // older entries carry no class tag
      var h = /^HTTP (\d{3})\b/.exec(s);
      if (h) { var n = +h[1]; cls = n === 403 ? 'http_403' : n === 429 ? 'http_429' : n >= 500 ? 'http_5xx' : (n === 404 || n === 410) ? 'http_404' : 'http_4xx'; }
      else if (/empty body/i.test(s)) cls = 'empty';
      else if (/timeout|timed? ?out/i.test(s)) cls = 'timeout';
      else if (/ENOTFOUND|EAI_AGAIN|getaddrinfo/i.test(s)) cls = 'dns';
      else if (/ECONNREFUSED/i.test(s)) cls = 'refused';
      else if (/ECONNRESET|socket hang up|other side closed/i.test(s)) cls = 'reset';
      else if (/CERT|SSL|TLS/i.test(s)) cls = 'tls';
      else cls = s ? 'network' : 'other';
    }
    return { cls: cls, echo: false, host: hostOf(url) };
  }
  function reasonLabel(cls) { return REASON[cls] || String(cls || 'other'); }

  /** One group of failing entries (same host), newest first → the summary the row shows. */
  function summariseFails(host, items) {
    var real = [], echoes = [], urls = {}, nUrls = 0, maxRun = 0, since = null, classes = [];
    items.forEach(function (e) {
      var d = e.details || {}, f = failInfo(d.last_error, d.url);
      (f.echo ? echoes : real).push({ e: e, f: f });
      if (d.url && !urls[d.url]) { urls[d.url] = 1; nUrls++; }
      if (!f.echo) {
        if ((+d.consecutive_failures || 0) > maxRun) maxRun = +d.consecutive_failures || 0;
        if (f.cls && classes.indexOf(f.cls) < 0) classes.push(f.cls);
      }
      if (d.first_failed_at && (!since || String(d.first_failed_at) < since)) since = String(d.first_failed_at);
    });
    var latest = real.length ? real[0] : echoes[0];
    if (!real.length && echoes.length) classes = [echoes[0].f.cls];
    return { host: host, real: real, echoes: echoes, pages: nUrls, maxRun: maxRun, since: since, classes: classes, latest: latest, ts: items[0].ts };
  }
  function reasonBadges(classes) {
    return classes.map(function (c) { return '<span class="sg-badge" data-reason="' + esc(c) + '">' + esc(reasonLabel(c)) + '</span>'; }).join('');
  }
  /** "cooling down until Dec 7" chip for a host the crawler is resting (from the API's host_cooldowns). */
  function coolChip(host) {
    var c = state.cooldowns && state.cooldowns[String(host || '').replace(/^www\./i, '').toLowerCase()];
    if (!c) return '';
    return '<span class="sg-badge" data-cooldown="1" title="Strike ' + esc(c.strikes) + '. The crawler skips this host until then, then tries once more.">cooling down until ' + when(c.until) + '</span>';
  }
  function renderFailGroup(g) {
    var d = g.latest ? (g.latest.e.details || {}) : {};
    var line = '<div class="sg-line"><b>' + esc(g.host || 'unknown host') + '</b>' + reasonBadges(g.classes) + coolChip(g.host) + '</div>';
    var sub = '<div class="sg-sub">' + g.pages + ' page' + (g.pages === 1 ? '' : 's') + ' failing' +
      (g.maxRun ? ' · up to <b>' + g.maxRun + '</b> failed pulls in a row' : '') + (g.since ? ' · since ' + when(g.since) : '') + '</div>';
    var last = '<div class="sg-sub">Latest: ' + esc(d.last_error || '') + '</div>';
    var fold = g.echoes.length && g.real.length ? '<div class="sg-sub">' + g.echoes.length + ' “host skipped” echo' + (g.echoes.length === 1 ? '' : 'es') + ' folded in: pages passed over because this host had already failed that run.</div>' : '';
    var all = g.real.concat(g.echoes);
    var list = '<details class="sg-more"><summary>Pages (' + all.length + ')</summary><ul class="sg-sublist">' + all.map(function (x) {
      var dd = x.e.details || {};
      return '<li>' + link(dd.url) + '<div class="sg-sub">' + (x.f.echo ? 'skipped with its host' : esc(dd.consecutive_failures) + ' failed pulls · ' + esc(dd.last_error)) + ' · ' + when(x.e.ts) + '</div></li>';
    }).join('') + '</ul></details>';
    return '<li class="sg-item" data-type="fail" data-group="host" data-host="' + esc(g.host) + '"><div class="sg-head"><span class="sg-type">Keeps failing</span><time>' + when(g.ts) + '</time></div>' + line + sub + last + fold + list + '</li>';
  }

  // ── new URLs and scores, grouped by politician ──────────────────────────────
  function renderPoliticianGroup(type, pid, items, register) {
    var rows, line;
    if (type === 'url') {
      var topics = [];
      items.forEach(function (e) { var tp = (e.details || {}).topic; if (tp && topics.indexOf(tp) < 0) topics.push(tp); });
      line = '<div class="sg-line"><b>' + esc(pid) + '</b> · ' + items.length + ' new URLs</div><div class="sg-sub">topics: ' + topics.map(esc).join(', ') + '</div>';
      rows = items.map(function (e) { var d = e.details || {}; return '<li><b>' + esc(d.topic) + '</b> · ' + esc(d.source_type) + '<div>' + link(d.url) + '</div><div class="sg-sub">' + when(e.ts) + '</div></li>'; });
    } else {
      var sup = 0, opp = 0;
      items.forEach(function (e) { if ((e.details || {}).position === 'oppose') opp++; else sup++; });
      line = '<div class="sg-line"><b>' + esc(pid) + '</b> · ' + items.length + ' cross-topic reads · <span class="sg-pos-support">' + sup + ' support</span> · <span class="sg-pos-oppose">' + opp + ' oppose</span></div>';
      rows = items.map(function (e) {
        var d = e.details || {}, pos = d.position === 'oppose' ? 'oppose' : 'support';
        return '<li><b>' + esc(d.topic) + '</b> · <span class="sg-pos-' + pos + '">' + esc(d.position) + '</span> ' + esc(d.confidence) +
          (d.page_topic ? '<div class="sg-sub">from a ' + esc(d.page_topic) + ' page' + (d.previous_position ? ' · was ' + esc(d.previous_position) : '') + '</div>' : '') +
          '<div>' + link(d.url) + '</div><div class="sg-sub">' + when(e.ts) + '</div></li>';
      });
    }
    return '<li class="sg-item" data-type="' + type + '" data-group="politician" data-politician="' + esc(pid) + '"><div class="sg-head"><span class="sg-type">' + esc(TYPE_LABEL[type]) + 's · grouped</span><time>' + when(items[0].ts) + '</time></div>' + line +
      '<details class="sg-more"><summary>Show all ' + items.length + '</summary><ul class="sg-sublist">' + rows.join('') + '</ul></details></li>';
  }

  /**
   * The rows to draw for a list of entries (newest first). Grouped: failing sources
   * one row per host; new URLs and scores one row per politician when there are two
   * or more (a lone entry stays a plain entry). raw=true → every entry, ungrouped.
   * Returns [{ kind: 'entry'|'fail'|'group', ... }] in order of each row's newest entry.
   */
  function buildRows(entries, raw, filter) {
    var out = [];
    if (raw) { (entries || []).forEach(function (e) { out.push({ kind: 'entry', e: e }); }); return out; }
    var idx = {};
    // One digest card per kind: "Sites having trouble" (all failing hosts), one
    // cross-topic score digest per day, and one compact New-key list in the All view.
    // The New keys filter keeps its full ranked rows.
    var cards = {};
    var card = function (id, kind, extra) {
      if (!cards[id]) { cards[id] = { kind: kind, items: [], id: id }; for (var k in extra) cards[id][k] = extra[k]; out.push(cards[id]); }
      return cards[id];
    };
    (entries || []).forEach(function (e) {
      var d = e.details || {}, key = null;
      if (e.type === 'fail') { card('fail', 'failcard').items.push(e); return; }
      if (e.type === 'score') { var day = dayKey(e.ts); card('score|' + day, 'scoreday', { day: day }).items.push(e); return; }
      if (e.type === 'key' && filter !== 'key') { card('keys', 'keycard').items.push(e); return; }
      if (e.type === 'url' && d.politician_id) key = e.type + '|' + d.politician_id;
      if (!key) { out.push({ kind: 'entry', e: e }); return; }
      if (!idx[key]) { idx[key] = { kind: 'group', type: e.type, key: key.slice(key.indexOf('|') + 1), items: [] }; out.push(idx[key]); }
      idx[key].items.push(e);
    });
    return out.map(function (r) {
      if (r.kind === 'failcard') {
        var by = {}, order = [];
        r.items.forEach(function (e) { var d = e.details || {}, h = failInfo(d.last_error, d.url).host || hostOf(d.url); if (!by[h]) { by[h] = []; order.push(h); } by[h].push(e); });
        return { kind: 'failcard', groups: order.map(function (h) { return summariseFails(h, by[h]); }), ts: r.items[0].ts };
      }
      if (r.kind === 'scoreday' || r.kind === 'keycard') return r;
      if (r.kind !== 'group') return r;
      return r.items.length === 1 ? { kind: 'entry', e: r.items[0] } : r;
    });
  }
  function dayKey(ts) {
    var d = new Date(ts);
    return isNaN(d) ? 'unknown' : d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  /** "Sites having trouble": every failing host in one collapsible card (host, error type, pages failing, cooldown). */
  function renderFailCard(r) {
    var pages = 0; r.groups.forEach(function (g) { pages += g.pages; });
    var lines = r.groups.map(function (g) {
      return '<li class="sg-sub" data-host-line="' + esc(g.host) + '"><b>' + esc(g.host || 'unknown host') + '</b> ' + reasonBadges(g.classes) + coolChip(g.host) +
        ' · ' + g.pages + ' page' + (g.pages === 1 ? '' : 's') + ' failing' + (g.maxRun ? ' · ' + g.maxRun + ' in a row' : '') + '</li>';
    }).join('');
    return '<li class="sg-item" data-type="fail" data-group="sites"><div class="sg-head"><span class="sg-type">Sites having trouble</span><time>' + when(r.ts) + '</time></div>' +
      '<div class="sg-line"><b>' + r.groups.length + '</b> site' + (r.groups.length === 1 ? '' : 's') + ' · <b>' + pages + '</b> page' + (pages === 1 ? '' : 's') + ' failing</div>' +
      '<details class="sg-more" data-digest="sites"><summary>Sites (' + r.groups.length + ')</summary><ul class="sg-sublist">' + lines + '</ul></details>' +
      '<details class="sg-more"><summary>Details by site</summary><ul class="sg-sublist">' + r.groups.map(renderFailGroup).join('') + '</ul></details></li>';
  }
  /** One digest per day for cross-topic scores: counts up top, the per-politician lists inside. */
  function renderScoreDay(r, register) {
    var sup = 0, opp = 0, pols = {}, byP = {}, order = [];
    r.items.forEach(function (e) {
      var d = e.details || {}; if (d.position === 'oppose') opp++; else sup++;
      var pid = d.politician_id || 'unknown'; pols[pid] = 1;
      if (!byP[pid]) { byP[pid] = []; order.push(pid); } byP[pid].push(e);
    });
    var np = Object.keys(pols).length;
    var inner = order.map(function (pid) { return byP[pid].length === 1 ? renderEntry(byP[pid][0], register) : renderPoliticianGroup('score', pid, byP[pid], register); }).join('');
    return '<li class="sg-item" data-type="score" data-group="day" data-day="' + esc(r.day) + '"><div class="sg-head"><span class="sg-type">Cross-topic scores · ' + esc(r.day) + '</span><time>' + when(r.items[0].ts) + '</time></div>' +
      '<div class="sg-line"><b>' + r.items.length + '</b> read' + (r.items.length === 1 ? '' : 's') + ' · <b>' + np + '</b> politician' + (np === 1 ? '' : 's') + ' · <span class="sg-pos-support">' + sup + ' support</span> · <span class="sg-pos-oppose">' + opp + ' oppose</span></div>' +
      '<details class="sg-more" data-digest="score"><summary>Show the ' + r.items.length + ' read' + (r.items.length === 1 ? '' : 's') + '</summary><ul class="sg-sublist">' + inner + '</ul></details></li>';
  }
  /** New issue key ideas in the All view: one compact list; the New keys filter has the full ranked rows. */
  function renderKeyCard(r, register) {
    var items = sortKeys(r.items);
    var lines = items.map(function (e) {
      var d = e.details || {}, s = shipped(register, d.key), n = keyCount(e), p = +d.people_count || 0;
      var fit = d.fit && (d.fit.family || d.fit.maybe_key) ? ' · ' + (d.fit.family ? 'fits under ' + esc(familyName(d.fit.family)) : '') + (d.fit.maybe_key ? (d.fit.family ? ' / ' : '') + 'maybe same as ' + esc(d.fit.maybe_key) : '') : '';
      return '<li class="sg-sub" data-key-line="' + esc(d.key) + '"><b>' + esc(d.key) + '</b>' + (s === 'yes' ? '<span class="sg-badge" data-shipped="yes">Shipped</span>' : s === 'no' ? '<span class="sg-badge" data-shipped="no">Not in register</span>' : '') +
        (n ? ' · ' + n + ' page' + (n === 1 ? '' : 's') + ' · ' + p + ' politician' + (p === 1 ? '' : 's') : '') + fit + '</li>';
    }).join('');
    return '<li class="sg-item" data-type="key" data-group="keys"><div class="sg-head"><span class="sg-type">New issue key ideas</span><time>' + when(items[0].ts) + '</time></div>' +
      '<details class="sg-more" data-digest="keys" open><summary>' + items.length + ' idea' + (items.length === 1 ? '' : 's') + ' to review (most pages first; use the New keys filter for the full checklist)</summary><ul class="sg-sublist">' + lines + '</ul></details></li>';
  }
  function renderRow(r, register) {
    if (r.kind === 'entry') return renderEntry(r.e, register);
    if (r.kind === 'failcard') return renderFailCard(r);
    if (r.kind === 'scoreday') return renderScoreDay(r, register);
    if (r.kind === 'keycard') return renderKeyCard(r, register);
    if (r.kind === 'fail') return renderFailGroup(r.group);
    return renderPoliticianGroup(r.type, r.key, r.items, register);
  }
  /** The plain-words note for an empty New keys view. */
  function emptyKeysNote(entries, updatedAt, register) {
    var n = (entries || []).length, oldest = n ? entries[n - 1].ts : null, size = register ? Object.keys(register).length : 0;
    return 'No new keys proposed yet. This list fills when the scorer reads a page where a politician takes a position on something no issue key covers ' +
      '(the log-only “no good key” check). Each row is one suggested key with how many pages and politicians it came from. Nothing found yet' +
      (size ? '; the register has ' + size + ' keys' : '') + (updatedAt ? ' · last run ' + new Date(updatedAt).toLocaleString() : '') +
      (n ? ' · this log holds ' + n + ' entr' + (n === 1 ? 'y' : 'ies') + ', oldest ' + when(oldest) : '') + '. When a key is justified: ' + ISSUE_KEYS_DOC + '.';
  }

  /** One entry → its <li> markup. `register` is optional (the shipped mark for key entries). */
  function renderEntry(e, register) {
    var d = e.details || {};
    var body = '';
    if (e.type === 'url') {
      body = '<div class="sg-line"><b>' + esc(d.politician_id) + '</b> · ' + esc(d.topic) + '</div>' +
        '<div class="sg-sub">' + esc(d.source_type) + '</div><div>' + link(d.url) + '</div>';
    } else if (e.type === 'score') {
      var pos = d.position === 'oppose' ? 'oppose' : 'support';
      body = '<div class="sg-line"><b>' + esc(d.politician_id) + '</b> · ' + esc(d.topic) + ' · <span class="sg-pos-' + pos + '">' + esc(d.position) + '</span> ' + esc(d.confidence) + '</div>' +
        (d.page_topic ? '<div class="sg-sub">from a ' + esc(d.page_topic) + ' page' + (d.previous_position ? ' · was ' + esc(d.previous_position) : '') + '</div>' : '') +
        '<div>' + link(d.url) + '</div>';
    } else if (e.type === 'key' && keyCount(e)) {
      body = renderSuggestedKey(d, register);
    } else if (e.type === 'key') {
      var s = shipped(register, d.key);
      var badge = s === 'yes' ? '<span class="sg-badge" data-shipped="yes">Shipped</span>'
        : s === 'no' ? '<span class="sg-badge" data-shipped="no">Not in register</span>' : '';
      var lbl = s === 'yes' ? '<div class="sg-sub">In the issue register as “' + esc(labelFor(register, d.key)) + '”</div>' : '';
      body = '<div class="sg-line"><b>' + esc(d.key) + '</b>' + badge + '</div><div class="sg-sub">' + esc(d.note) + '</div>' + lbl;
    } else if (e.type === 'fail') {
      var fi = failInfo(d.last_error, d.url);
      body = '<div class="sg-line"><b>' + esc(d.consecutive_failures) + '</b> failed pulls in a row · since ' + when(d.first_failed_at) + reasonBadges([fi.cls]) + '</div>' +
        '<div class="sg-sub">' + esc(d.last_error) + '</div><div>' + link(d.url) + '</div>';
    }
    return '<li class="sg-item" data-type="' + esc(e.type) + '"' + (e.type === 'key' ? ' data-shipped="' + shipped(register, d.key) + '"' : '') + '><div class="sg-head"><span class="sg-type">' + esc(TYPE_LABEL[e.type] || e.type) + '</span><time>' + when(e.ts) + '</time></div>' + body + '</li>';
  }

  /** { all, url, score, key, fail, keyShipped } over a list of entries. */
  function counts(entries, register) {
    var c = { all: 0, url: 0, score: 0, key: 0, fail: 0, keyShipped: 0, failHosts: 0 }, hosts = {};
    (entries || []).forEach(function (e) {
      c.all++;
      if (e.type === 'fail') { var h = failInfo((e.details || {}).last_error, (e.details || {}).url).host || hostOf((e.details || {}).url); if (!hosts[h]) { hosts[h] = 1; c.failHosts++; } }
      if (TYPES.indexOf(e.type) >= 0) c[e.type]++;
      if (e.type === 'key' && shipped(register, (e.details || {}).key) === 'yes') c.keyShipped++;
    });
    return c;
  }
  function filterEntries(entries, type) {
    return type ? (entries || []).filter(function (e) { return e.type === type; }) : (entries || []);
  }
  function metaLine(data, entries) {
    var kept = entries.length;
    return kept + ' of up to ' + (data.max || 250) + ' kept · newest first' + (data.updated_at ? ' · last run ' + new Date(data.updated_at).toLocaleString() : '');
  }

  // ── coverage gaps ──────────────────────────────────────────────────────────
  function stat(k, v) { return '<div class="cg-stat" data-cg="' + esc(k) + '"><div class="k">' + esc(k) + '</div><div class="v">' + esc(v) + '</div></div>'; }
  function more(total) { return total > LIST_CAP ? '<li class="cg-sub">+ ' + (total - LIST_CAP) + ' more — the full list is GET ' + COVERAGE_API + '</li>' : ''; }
  function topicName(register, t) { var l = labelFor(register, t); return '<b>' + esc(t) + '</b>' + (l ? ' <span class="cg-sub">· ' + esc(l) + '</span>' : ''); }

  /** The coverage panel's HTML for one API response. Pure: no DOM, no network. */
  function renderCoverage(d, register) {
    d = d || {};
    var t = d.totals || {}, th = d.thresholds || {};
    var topics = Array.isArray(d.topics_under_politicians) ? d.topics_under_politicians : [];
    var pols = Array.isArray(d.politicians_under_strong) ? d.politicians_under_strong : [];
    var front = Array.isArray(d.frontier_waiting_no_strong) ? d.frontier_waiting_no_strong : [];
    var html = '<div class="cg-grid">' +
      stat('Roster', t.roster) +
      stat('Topics thin', (t.topics_under_politicians == null ? topics.length : t.topics_under_politicians) + ' / ' + (t.topics == null ? '—' : t.topics)) +
      stat('Politicians thin', (t.politicians_under_strong == null ? pols.length : t.politicians_under_strong) + ' / ' + (t.roster == null ? '—' : t.roster)) +
      stat('Pages waiting, no strong item', t.frontier_waiting_no_strong == null ? front.length : t.frontier_waiting_no_strong) +
      '</div>';
    html += '<details open data-cg-list="topics"><summary>Topics with strong items for under ' + esc(th.min_politicians_per_topic) + ' politicians (' + topics.length + ')</summary>' +
      (topics.length ? '<ul class="cg-list">' + topics.slice(0, LIST_CAP).map(function (x) {
        return '<li>' + topicName(register, x.topic) + ' <span class="cg-sub">· ' + esc(x.politicians) + ' politician' + (x.politicians === 1 ? '' : 's') + '</span></li>';
      }).join('') + more(topics.length) + '</ul>' : '<p class="sg-note">None.</p>') + '</details>';
    html += '<details data-cg-list="politicians"><summary>Politicians with under ' + esc(th.min_strong_per_politician) + ' strong items (' + pols.length + ')</summary>' +
      (pols.length ? '<ul class="cg-list">' + pols.slice(0, LIST_CAP).map(function (x) {
        return '<li><b>' + esc(x.name || x.politician_id) + '</b> <span class="cg-sub">· ' + esc(x.politician_id) + (x.tier != null ? ' · tier ' + esc(x.tier) : '') + ' · ' + esc(x.strong) + ' strong' + (x.frontier_waiting ? ' · ' + esc(x.frontier_waiting) + ' page(s) waiting' : '') + '</span></li>';
      }).join('') + more(pols.length) + '</ul>' : '<p class="sg-note">None.</p>') + '</details>';
    html += '<details data-cg-list="frontier"><summary>Pages waiting but no strong item yet (' + front.length + ')</summary>' +
      (front.length ? '<ul class="cg-list">' + front.slice(0, LIST_CAP).map(function (x) {
        return '<li><b>' + esc(x.name || x.politician_id) + '</b> <span class="cg-sub">· ' + esc(x.politician_id) + (x.tier != null ? ' · tier ' + esc(x.tier) : '') + ' · ' + esc(x.frontier_waiting) + ' waiting' + ((x.frontier_topics || []).length ? ' · ' + (x.frontier_topics || []).map(esc).join(', ') : '') + '</span></li>';
      }).join('') + more(front.length) + '</ul>' : '<p class="sg-note">None.</p>') + '</details>';
    if (Array.isArray(d.notes) && d.notes.length) {
      html += '<details data-cg-list="notes"><summary>Notes from the read (' + d.notes.length + ')</summary><ul class="cg-list">' + d.notes.map(function (n) { return '<li class="cg-sub">' + esc(n) + '</li>'; }).join('') + '</ul></details>';
    }
    return html;
  }

  var api = {
    API: API, COVERAGE_API: COVERAGE_API, REGISTER_SRC: REGISTER_SRC,
    renderEntry: renderEntry, renderCoverage: renderCoverage, counts: counts, filterEntries: filterEntries,
    shipped: shipped, metaLine: metaLine, state: state,
    buildRows: buildRows, renderRow: renderRow, failInfo: failInfo, hostOf: hostOf, emptyKeysNote: emptyKeysNote,
    sortKeys: sortKeys, draftKey: draftKey, familyName: familyName, ISSUE_KEYS_DOC: ISSUE_KEYS_DOC
  };
  if (root) root.PDXAdminSuggestions = api;

  var doc = typeof document !== 'undefined' ? document : null;
  function $(id) { return doc && doc.getElementById ? doc.getElementById(id) : null; }
  function mounted() { return !!$('sg-list'); }
  function register() { return state.register || (root && root.ISSUE_MAP) || null; }

  function setNote(msg) {
    var n = $('sg-note'), l = $('sg-list');
    if (n) { n.hidden = false; n.textContent = msg; }
    if (l) l.innerHTML = '';
  }
  function setCoverage(html, meta) {
    var b = $('cg-body'), m = $('cg-meta');
    if (b) b.innerHTML = html;
    if (m && meta != null) m.textContent = meta;
  }

  function paintFilters() {
    var f = $('sg-filters');
    if (!f) return;
    var c = counts(state.entries, register());
    var btns = f.querySelectorAll('button[data-filter]');
    var names = { '': 'All', url: 'New URLs', score: 'Scores', key: 'New keys', fail: 'Failing' };
    for (var i = 0; i < btns.length; i++) {
      var k = btns[i].getAttribute('data-filter') || '';
      var n = k ? c[k] : c.all;
      var extra = k === 'key' && register() && c.key ? ' (' + c.keyShipped + ' shipped)' : '';
      if (k === 'fail' && !state.raw && c.fail) extra = ' · ' + c.failHosts + ' host' + (c.failHosts === 1 ? '' : 's');
      btns[i].textContent = names[k] + ' · ' + n + extra;
      btns[i].setAttribute('aria-pressed', String(k === state.filter));
    }
  }
  function render() {
    var list = filterEntries(state.entries, state.filter);
    if (state.filter === 'key' && !state.raw) list = sortKeys(list);
    var reg = register();
    var ul = $('sg-list'), note = $('sg-note');
    if (ul) ul.innerHTML = buildRows(list, state.raw, state.filter).map(function (r) { return renderRow(r, reg); }).join('');
    if (note) {
      note.textContent = list.length ? '' : (state.filter === 'key' && state.entries.length ? emptyKeysNote(state.entries, state.updated, reg) : state.entries.length ? 'No entries of this type.' : 'No suggestions yet. Entries appear here after the next raw-ingest run finds something new.');
      note.hidden = !!list.length;
    }
    paintFilters();
  }

  /** The issue register lives in issue-map.js, which /admin does not otherwise load. Fetched once, only when a key entry needs checking. */
  function ensureRegister(done) {
    if (register()) { state.register = register(); return done(); }
    if (state.registerAsked || !doc || !doc.createElement) return;
    state.registerAsked = true;
    var el = doc.createElement('script');
    el.src = REGISTER_SRC;
    el.async = true;
    el.onload = function () { state.register = (root && root.ISSUE_MAP) || null; done(); };
    el.onerror = function () { /* shipped marks stay off; the log itself is unaffected */ };
    (doc.head || doc.body).appendChild(el);
  }
  function repaintWithRegister() {
    if (state.loaded) render(); // a failed log load keeps its own message
    if (state.coverage) setCoverage(renderCoverage(state.coverage, register()));
  }

  function authed(url) {
    var user = typeof auth !== 'undefined' && auth ? auth.currentUser : null;
    if (!user || typeof user.getIdToken !== 'function') return Promise.resolve({ noUser: true });
    return Promise.resolve(user.getIdToken()).then(function (token) {
      return fetch(url, { headers: { authorization: 'Bearer ' + token }, cache: 'no-store' });
    });
  }

  function loadLog() {
    return authed(API).then(function (res) {
      if (res.noUser) { setNote('Sign in as the curator to load the suggestions log.'); return null; }
      if (res.status === 401 || res.status === 403) { setNote('This section is for the curator account only.'); return null; }
      if (!res.ok) { setNote('Could not load the suggestions log (HTTP ' + res.status + ').'); return null; }
      return res.json();
    }).then(function (data) {
      if (!data) return;
      state.entries = Array.isArray(data.entries) ? data.entries : [];
      state.cooldowns = {};
      (Array.isArray(data.host_cooldowns) ? data.host_cooldowns : []).forEach(function (c) { if (c && c.host && c.host.indexOf('~feed') < 0) state.cooldowns[c.host] = c; });
      state.loaded = true;
      state.updated = data.updated_at || null;
      var meta = $('sg-meta');
      if (meta) meta.textContent = metaLine(data, state.entries);
      var f = $('sg-filters');
      if (f) f.hidden = false;
      render();
      if (state.entries.some(function (e) { return e.type === 'key'; }) || state.coverage) ensureRegister(repaintWithRegister);
    }).catch(function (err) { setNote('Could not load the suggestions log — ' + (err && err.message || err)); });
  }

  function loadCoverage() {
    setCoverage('Loading…', 'Loading…');
    return authed(COVERAGE_API).then(function (res) {
      if (res.noUser) { setCoverage('Sign in as the curator to load the coverage gaps.', ''); return null; }
      if (res.status === 401 || res.status === 403) { setCoverage('For the curator account only.', ''); return null; }
      if (!res.ok) { setCoverage('Could not load the coverage gaps (HTTP ' + res.status + ').', ''); return null; }
      return res.json();
    }).then(function (data) {
      if (!data) return;
      state.coverage = data;
      setCoverage(renderCoverage(data, register()), data.generated_at ? 'Generated ' + new Date(data.generated_at).toLocaleString() : '');
      ensureRegister(repaintWithRegister);
    }).catch(function (err) { setCoverage('Could not load the coverage gaps — ' + esc(err && err.message || err), ''); });
  }

  function load() {
    if (!mounted()) return Promise.resolve(); // not mounted (signed out)
    var meta = $('sg-meta');
    if (meta) meta.textContent = 'Loading…';
    state.loaded = false;
    return Promise.all([loadLog(), loadCoverage()]);
  }

  function wire() {
    var f = $('sg-filters');
    if (f) {
      var btns = f.querySelectorAll('button[data-filter]');
      for (var i = 0; i < btns.length; i++) {
        btns[i].addEventListener('click', function (ev) {
          state.filter = ev.currentTarget.getAttribute('data-filter') || '';
          render();
        });
      }
    }
    var raw = $('sg-raw');
    if (raw) raw.addEventListener('change', function (ev) { state.raw = !!(ev.currentTarget || raw).checked; render(); });
    var r = $('sg-refresh');
    if (r) r.addEventListener('click', load);
  }

  // Runs each time the gate mounts the template; Refresh reloads both views.
  if (doc && mounted()) { wire(); load(); }
})(typeof window !== 'undefined' ? window : null);
