/* ═══════════════════════════════════════════════════════════════════════════
   PolitiDex — Bill detail panel (Phase 2)  ·  window.PDXBillDetail
   ────────────────────────────────────────────────────────────────────────────
   A rich, additive modal over one measure. Opens from a Legislation-tab bill card
   (PDXBills.open delegates here) and reads exactly the shape the Voting Record
   Function already returns from GET /api/voting-record/measure/:id — no new API.

   Sections (each degrades gracefully when its data is absent):
     • Header — number, title, status, chamber/congress, source, omnibus marker.
     • Every topic this act touches — EVERY component issue mapping, enumerated,
       whether a Yea advances or cuts against it (support_meaning), and the
       rationale. The core "what's bundled", and the whole of it: no truncation,
       no primary-first sort, no rank badge. An optional view filter can slice the
       same rows, and its default is and stays All topics.
     • Roll calls — each vote event with totals, and a per-member vote table. Each
       member row can expand to what their vote did on EVERY topic this act maps
       to, computed from the shared _measureComponentBreakdown engine (one vote →
       many per-issue effects), with the say-vs-do verdict added on the topics
       where a stated stance exists.
     • From the official record — origin, sponsors linked to their files and the
       key actions in the record's own words, the same three blocks the bill's
       own page prints, read from bill-official.json (scripts/gen-bill-docs.mjs).
       Printed on every bill that has a record, roll calls or not.
     • Sponsors / cosponsors — from vr_positions.
     • Key actions — a lightweight timeline synthesized from introducedAt + the
       roll calls + status (a real vr_measure_actions table is a Phase-3 add).
     • Related — Issue Spotlights (via PDXSpotlight.forIssueKey) and profile links.

   Reuses: _measureComponentBreakdown, _polPositionMap, _issueLabel, showProfile,
   _getPhotoUrl, PDXSpotlight, CMP_DATA/PROFILES. Nothing here mutates app state.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXBillDetail) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function escAttr(s) { return esc(s); }
  function G(n) { try { return window[n]; } catch (e) { return null; } }

  var _current = null; // the bill currently shown (for follow + share)
  var _detail = null;  // its full record when the panel has it (the image share builds a card from the provisions)

  // The app's own label first; then the shipped issue map behind the ⓘ control,
  // which is the same table the issue faces read; and only then a key prettified
  // into words. A chip that says "Lgbtq Rights" is a key wearing a label's clothes.
  function issueLabel(k) {
    try { if (typeof window._issueLabel === 'function') { var l = window._issueLabel(k); if (l) return l; } } catch (e) {}
    try {
      var S = window.PDXIssueScope;
      var r = (S && typeof S.read === 'function') ? S.read(k) : null;
      if (r && r.label) return r.label;
    } catch (e2) {}
    return String(k || '').replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }
  function prof(id) {
    var d = G('CMP_DATA') || {}; if (d[id]) return d[id];
    var p = G('PROFILES') || {}; return p[id] || null;
  }
  function nameFor(id) { var d = prof(id); return (d && d.name) ? d.name : String(id); }
  function photoFor(id) { try { if (typeof window._getPhotoUrl === 'function') return window._getPhotoUrl(id) || ''; } catch (e) {} return ''; }
  function isLocal(id) { try { return !!(typeof window._pdxIsLocalToUser === 'function' && window._pdxIsLocalToUser(id)); } catch (e) { return false; } }

  var STATUS = {
    introduced: 'Introduced', passed_house: 'Passed House', passed_senate: 'Passed Senate',
    enacted: 'Enacted', failed: 'Failed', vetoed: 'Passed Congress, vetoed', pending: 'Pending',
    passed_both: 'Passed both chambers', adopted: 'Adopted', agreed_to: 'Adopted', confirmed: 'Confirmed'
  };
  function plainStatus(st, m) {
    st = String(st || ''); m = m || {};
    var num = String(m.number || m.n || ''), type = String(m.measureType || m.type || ''), ch = String(m.chamber || m.c || '').toLowerCase();
    var sit = String(m.sit || m.sitting || m.congress || m.s || '');
    if (st === 'vetoed') return (ch && !/^(house|senate|joint|executive)$/.test(ch)) || (sit && !/^\d+$/.test(sit)) ? 'Passed the Legislature, vetoed' : 'Passed Congress, vetoed';
    if ((st === 'enacted' || st === 'issued') && (ch === 'executive' || /^(executive_order|proclamation|memorandum|directive|executive_action)$/.test(type))) return 'Issued';
    if (/^[HS]\.?\s*Con\.?\s*Res/i.test(num)) {
      if (/^(adopted|agreed_to|passed_both|enacted)$/.test(st)) return "Adopted (doesn't go to the president)";
      if (st === 'passed_house') return 'Passed House';
      if (st === 'passed_senate') return 'Passed Senate';
    }
    if (st === 'agreed_to' || st === 'adopted') return 'Adopted';
    return '';
  }
  function statusLabel(s, m) { return (m && plainStatus(s, m)) || STATUS[s] || (s ? String(s).replace(/_/g, ' ') : ''); }
  // Exact match, and a state chamber is in the table. The chain this replaced
  // fell through to `(c || '')` for anything it did not name, so a Utah measure
  // printed the bare stored value — 'utah house', lowercase, mid-sentence. The
  // stored value is deliberately the jurisdiction (see the vr_* ingest), so every
  // surface that prints it owes the reader the display form.
  var CHAMBERS = {
    house: 'House', senate: 'Senate', joint: 'Joint', court: 'Court',
    executive: 'Executive', 'utah house': 'Utah House', 'utah senate': 'Utah Senate'
  };
  function chamberLabel(c) {
    if (!c) return '';
    var k = String(c).toLowerCase().trim();
    return CHAMBERS[k] ||
      String(c).replace(/\b\w/g, function (m) { return m.toUpperCase(); });
  }
  function dateContext(record) {
    var m = (typeof _detail !== 'undefined' && _detail && _detail.measure) || {};
    if (!record) return m;
    return {
      jurisdiction: record.jurisdiction || m.jurisdiction,
      state: record.state || m.state,
      chamber: record.chamber || m.chamber,
      chamberLabel: record.chamberLabel || '',
      source: record.source || null,
      sourceUrl: record.sourceUrl || record.url || '',
      item: m
    };
  }
  function fmtDate(iso, record) {
    if (!iso) return '';
    try { return window.PDXOfficialDate.format(iso, dateContext(record), { year: 'numeric', month: 'short', day: 'numeric' }, undefined); }
    catch (e) { return String(iso).slice(0, 10); }
  }
  // The same day without the year. A vote chip and the identity line both print a
  // floor date beside a full introduction date that has already established the
  // year, and "Jun 23, 2026" in that company is three characters of chrome on a
  // line whose whole job is to be short. The full date is still on the roll call
  // itself, in the roll-call section, where the vote is the subject rather than a
  // waypoint.
  function shortDate(iso, record) {
    if (!iso) return '';
    try { return window.PDXOfficialDate.format(iso, dateContext(record), { month: 'short', day: 'numeric' }, undefined); }
    catch (e) { return String(iso).slice(0, 10); }
  }
  // ONE ORDER FOR THE ROLLS, EVERYWHERE. The chips, the identity dates and the
  // roll-call section are three views of one list, and a reader who reads "House
  // then Senate" on the chips and meets them the other way round below has been
  // given a reason to wonder whether they are even the same votes. Chamber order,
  // not arrival order and not date order: a measure that came back from the Senate
  // amended has a House vote after the Senate's, and sorting by date would print
  // the second chamber first on exactly the bills where the journey matters most.
  var CHAMBER_RANK = { house: 1, senate: 2 };
  function rollOrder(rollcalls) {
    return (rollcalls || []).map(function (rc, i) { return { rc: rc, i: i }; }).sort(function (a, b) {
      var ra = CHAMBER_RANK[String((a.rc && a.rc.chamber) || '').toLowerCase()] || 3;
      var rb = CHAMBER_RANK[String((b.rc && b.rc.chamber) || '').toLowerCase()] || 3;
      if (ra !== rb) return ra - rb;
      var da = String((a.rc && a.rc.voteDate) || ''), db = String((b.rc && b.rc.voteDate) || '');
      if (da !== db) return da < db ? -1 : 1;
      return a.i - b.i;
    }).map(function (x) { return x.rc; });
  }
  // The last floor date this measure got in each chamber, in chamber order, as
  // "House Jun 23" / "Senate Mar 12".
  function chamberDates(rollcalls) {
    var seen = {}, out = [];
    rollOrder(rollcalls).forEach(function (rc) {
      var lb = chamberLabel(rc && rc.chamber), d = shortDate(rc && rc.voteDate, rc);
      if (!lb || !d) return;
      if (seen[lb] != null) { out[seen[lb]] = lb + ' ' + d; return; }  // a later roll in the same chamber wins
      seen[lb] = out.length;
      out.push(lb + ' ' + d);
    });
    return out;
  }

  // ── THE LETTERHEAD'S IDENTITY FACTS ─────────────────────────────────────────
  // A bill profile opens the way a person file opens: a short census a reader can
  // scan before deciding to read anything. Three of its identity slots were not on
  // this face at all, and each is the difference between naming A measure and
  // naming THIS one.
  //
  //   · THE SITTING. "H.B. 208" names a different bill in every Utah general
  //     session, so a number without its sitting is not an identity. A federal row
  //     carries `congress`; a state row carries none — the column is NULL by
  //     design — and its session code lives in external_ids.utahSession, which is
  //     the field the ingest's own uniqueness index keys on.
  //   · THE DATE. Introduced when, and where there is one, decided when. Both come
  //     off rows already in the payload. Nothing here dates a measure we hold no
  //     date for.
  //   · THE TEXT THAT WAS READ. A mapping rationale is a claim about a document,
  //     and external_ids.mappingTextUrl records WHICH document the curator read —
  //     an enrolled bill, a first substitute. Where it exists that is the honest
  //     link to put under the identity; where it does not, the measure's own source
  //     is; and where neither exists the letterhead says so rather than printing a
  //     label that goes nowhere.
  function extIds(m) {
    var x = m && m.externalIds;
    return (x && typeof x === 'object') ? x : {};
  }
  var UTAH_SITTING = {
    GS: 'General Session', VS: 'Veto Override Session',
    S1: '1st Special Session', S2: '2nd Special Session',
    S3: '3rd Special Session', S4: '4th Special Session', S5: '5th Special Session'
  };
  function sittingLabel(m) {
    var us = String(extIds(m).utahSession || '');
    if (us) {
      var p = us.match(/^(\d{4})([A-Za-z0-9]+)$/);
      return p ? (p[1] + ' ' + (UTAH_SITTING[p[2].toUpperCase()] || p[2])) : us;
    }
    return (m && m.congress) ? (m.congress + 'th Congress') : '';
  }
  // The sitting as an ADDRESS SEGMENT rather than as prose: "119", "2024GS", or ''.
  // One function so the hash, the share link and the resolver cannot disagree about
  // what identifies a bill.
  function sittingKey(m) {
    var us = String(extIds(m).utahSession || '').trim();
    if (us) return us;
    return (m && m.congress) ? String(m.congress) : '';
  }
  function sittingKeyOfCard(c) {
    if (!c) return '';
    var x = c.externalIds;
    var us = (x && typeof x === 'object' && x.utahSession) ? String(x.utahSession).trim() : '';
    if (us) return us;
    return (c.congress != null && c.congress !== '') ? String(c.congress) : '';
  }
  function sittingMatch(card, want) {
    if (!want) return true;
    return String(sittingKeyOfCard(card)).toUpperCase() === String(want).toUpperCase();
  }

  // The document a mapping was read from, named in the ingest's own vocabulary. An
  // unrecognised value is printed as itself rather than guessed at.
  var TEXT_KIND = {
    enrolled: 'Enrolled text', introduced: 'Introduced text', engrossed: 'Engrossed text',
    substitute_1: 'First substitute text', substitute_2: 'Second substitute text',
    substitute_3: 'Third substitute text', substitute_4: 'Fourth substitute text'
  };
  // Read through the same five-key vocabulary the API's measureIdent() whitelists,
  // in the order of how close each link sits to the document the mapping was made
  // against: the recorded mapping text first, then the bill's own page, then the
  // measure's source of record. Never the whole provenance bag.
  function officialText(m) {
    var x = extIds(m);
    var u = x.mappingTextUrl ? String(x.mappingTextUrl) : '';
    if (u) {
      var k = String(x.mappingReadFrom || '').toLowerCase();
      return { url: u, label: TEXT_KIND[k] || (k ? k.replace(/_/g, ' ') : 'Bill text') };
    }
    var bp = x.congressGovUrl || x.billStatusUrl;
    if (bp) return { url: String(bp), label: 'Official bill page' };
    if (m && m.source && m.source.url) return { url: m.source.url, label: m.source.label || 'Official record' };
    return null;
  }
  function officialTitleOf(m) {
    var t = extIds(m).officialTitle;
    return (typeof t === 'string' && t.trim()) ? t.trim() : '';
  }
  // The day this measure was last decided on the floor, from the roll calls we hold.
  function decidedDate(rollcalls) {
    var best = '';
    (rollcalls || []).forEach(function (rc) {
      var d = rc && rc.voteDate ? String(rc.voteDate) : '';
      if (d && (!best || d > best)) best = d;
    });
    return best;
  }
  // THE KEY GLOSSARY IS A GUEST, NOT A DEPENDENCY. issue-scope.js publishes the
  // shipped scope prose for an issue key; if it is not on the page a chip loses its
  // ⓘ and keeps its door. And the control is mounted as a SIBLING of the chip, never
  // inside it — this panel's delegate resolves closest('[data-issue]'), so a ⓘ
  // nested in the chip would be swallowed by the chip's destination and the scope
  // card would never open. Two destinations, two controls, no interception.
  function scopeControlHtml(key) {
    try {
      var S = window.PDXIssueScope;
      if (!S || typeof S.controlHtml !== 'function') return '';
      return S.controlHtml(key) || '';
    } catch (e) { return ''; }
  }

  // ── ONE PALETTE FOR THE WHOLE SITE ──────────────────────────────────────────
  // A topic chip on the act face has to be the SAME COLOUR as that topic in the
  // tree, on a stance chip and in compare, or the colour stops being information
  // and becomes decoration. issue-colors.js is the only place that decides; this
  // function does nothing but ask it and hand back the inline custom properties.
  //   It fails open. No issue-colors.js on the page (offline lite boot, a stripped
  // test sandbox) and every chip renders in the neutral house style instead of
  // throwing — a colourless chip is still a working door.
  //   IT ALSO MUST NOT BECOME A RANK. The tint is keyed on the ISSUE, never on
  // whether the mapping was this bill's subject or rode inside; provenance stays a
  // written label on the chip. Two chips of the same colour and different lanes is
  // the correct rendering of "one instrument, two ways in".
  function issueTint(key) {
    try {
      var C = window.PDXIssueColors;
      if (!C || typeof C.styleFor !== 'function') return '';
      var st = C.styleFor(key);
      if (!st) return '';
      return ' data-ic="on" style="' + escAttr(st) + '"';
    } catch (e) { return ''; }
  }

  // ── BIG PICTURE ORDER: THE WHOLE MENU, UNRANKED ─────────────────────────────
  // THE CITIZEN BIG PICTURE HAS NO WEIGHT OR MAIN-TOPIC RANK. A mapping's curated
  // weight and primary flag decide nothing on this face: not whether a topic
  // appears, not where it appears, not how loudly. Every topic a bill is mapped to
  // counts the same, and no topic is badged as the bill's main category or as a
  // rider (owner's call, Dec 13-14, 2026). Nothing in this file may reintroduce
  // weight, axis or primary as a rank.
  //   WHAT ORDERS THE LIST INSTEAD, in order of preference:
  //     1. the reader's own picked issues (window._alignIssues). The one legitimate
  //        reason to move a row up the page is that this reader asked for it.
  //     2. the shipped category order (_pdxIssueCatOf → _pdxIssueCategories), so the
  //        same act reads the same way down the page every time and related topics
  //        sit together instead of scattering.
  //     3. the display label alphabetically, then the raw key. Both are arbitrary,
  //        and arbitrary is the point: no reader mistakes alphabetical order for a
  //        judgement about which topic this act was really about.
  //   Every step fails open — an unknown category sorts last, it never hides a row.
  function alignSet() {
    try {
      var s = window._alignIssues;
      return (s && typeof s.has === 'function' && s.size) ? s : null;
    } catch (e) { return null; }
  }
  var _CAT_RANK = null;
  function catRank(key) {
    if (!_CAT_RANK) {
      var built = {}, n = 0;
      try {
        var cats = (typeof window._pdxIssueCategories === 'function') ? window._pdxIssueCategories() : [];
        for (var i = 0; i < cats.length; i++) { if (cats[i] && cats[i].key) { built[cats[i].key] = i; n++; } }
      } catch (e) {}
      if (!n) return 999; // taxonomy not loaded yet — don't cache an empty table
      _CAT_RANK = built;
    }
    var cat = '';
    try { if (typeof window._pdxIssueCatOf === 'function') cat = window._pdxIssueCatOf(key) || ''; } catch (e) {}
    var r = _CAT_RANK[cat];
    return (typeof r === 'number') ? r : 999;
  }
  //   THIS ORDER IS NOW SHARED. It was written here first, and it is the same
  // question the record card, the profile highlight and the library card were each
  // answering with the score sort. window._pdxBigPictureOrder in stance-helpers.js
  // is the one copy; this delegates to it and keeps the local sort as the fallback
  // for the case where that file has not loaded, so the page can lose the helper
  // without silently regaining a primary-first list.
  function bigPictureOrder(list) {
    var mine = alignSet();
    try {
      if (typeof window._pdxBigPictureOrder === 'function') {
        return window._pdxBigPictureOrder(list, { labelFn: issueLabel, firstKeys: mine });
      }
    } catch (e) {}
    return (list || []).slice().sort(function (a, b) {
      var ka = (a && a.issueKey) || '', kb = (b && b.issueKey) || '';
      var ma = (mine && mine.has(ka)) ? 0 : 1, mb = (mine && mine.has(kb)) ? 0 : 1;
      if (ma !== mb) return ma - mb;
      var ca = catRank(ka), cb = catRank(kb);
      if (ca !== cb) return ca - cb;
      var cmp = String(issueLabel(ka)).localeCompare(String(issueLabel(kb)));
      if (cmp) return cmp;
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
  }

  // The same order for a bare list of issue KEYS. The light index and the lite
  // fallback below hold keys rather than mappings, and a chip row built from keys
  // must read in the same sequence as the ledger built from mappings.
  function bigPictureKeys(keys) {
    var seen = {}, objs = [];
    (keys || []).forEach(function (k) { if (k && !seen[k]) { seen[k] = 1; objs.push({ issueKey: k }); } });
    return bigPictureOrder(objs).map(function (o) { return o.issueKey; });
  }

  // ── one member's vote, topic by topic ───────────────────────────────────────
  // A Yea is a Yea on every topic the act maps to, so every mapped topic is listed
  // here as a real effect of this member's vote. The say-vs-do verdict is an EXTRA
  // that lands on the rows where a stated stance exists — its ABSENCE no longer
  // deletes the topic from the member's row, which is how a fourteen-topic act used
  // to shrink to the two topics we happened to hold a stance on. Disclosure, not
  // deletion: the caption says "On this act" rather than stamping a pattern badge
  // on what may be the member's only item on any of these keys.
  var VERDICT = {
    consistent: { cls: 'bd-v-consistent', label: '✓ matches stance' },
    contradicts: { cls: 'bd-v-contradicts', label: '⚠ against stance' },
    mixed: { cls: 'bd-v-mixed', label: 'mixed' },
    no_position: { cls: 'bd-v-neutral', label: 'no position' }
  };
  function memberOnAct(pid, position, issues) {
    if (typeof window._measureComponentBreakdown !== 'function') return null;
    var pm = {};
    try { if (typeof window._polPositionMap === 'function') pm = window._polPositionMap(pid, prof(pid)) || {}; } catch (e) {}
    var brk = window._measureComponentBreakdown({ position: position, issues: issues }, pm, { labelFn: issueLabel });
    var comps = bigPictureOrder(brk.components);
    if (!comps.length) return null;
    var con = 0, against = 0;
    comps.forEach(function (c) {
      if (!c.hasStance) return;
      if (c.verdict === 'consistent') con++; else if (c.verdict === 'contradicts') against++;
    });
    var rows = comps.map(function (c) {
      var eff = c.effect === 'advances'
        ? '<span class="bd-eff bd-eff-adv">their vote advances this</span>'
        : c.effect === 'opposes'
          ? '<span class="bd-eff bd-eff-opp">their vote cuts against this</span>' : '';
      var v = (c.hasStance && VERDICT[c.verdict])
        ? '<span class="bd-v ' + VERDICT[c.verdict].cls + '">' + esc(VERDICT[c.verdict].label) + '</span>' : '';
      return '<div class="bd-svd-row"><span class="bd-svd-issue">' + esc(c.label) + '</span>' + eff + v + '</div>';
    }).join('');
    var summary = '<span class="bd-svd-count">' + comps.length + ' topic' + (comps.length !== 1 ? 's' : '') + '</span>' +
      (con ? '<span class="bd-v bd-v-consistent">✓ ' + con + '</span>' : '') +
      (against ? '<span class="bd-v bd-v-contradicts">⚠ ' + against + '</span>' : '');
    return {
      summary: summary,
      rows: '<div class="bd-svd-cap">On this act — every topic it maps to, and what this vote did to each:</div>' + rows,
      hasContradiction: against > 0
    };
  }

  // ── section builders ────────────────────────────────────────────────────────
  // THE LEDGER IS THE ACT. Every issue this instrument is mapped to, enumerated —
  // no truncation, no rank badge, no primary-first sort. Each row gets the same
  // structure and the same access to mechanism, because a citizen opening an act
  // is owed the whole menu it enacted, topic by topic, before anyone tells them
  // which parts mattered. Copy that would minimise a row — "secondary",
  // "supporting only", "narrow" as a STATUS — does not belong here; where
  // narrowness is a fact about a mapping it belongs in that row's explanation
  // sentence, which is the one place it can be read rather than ranked.
  // How a topic got into the act, in words, on the row. Both values are drawn the
  // same size and in the same place: one line of provenance, not a rank.
  // No topic is badged as inside or outside the bill's main category (owner's
  // call, Dec 14, 2026): every topic on a bill is listed and counted the same.

  // ── READER COPY ONLY ────────────────────────────────────────────────────────
  // `vr_measure_issues.rationale` is a working field. It carries the sentence this
  // row exists to print — what the section did — and, in a couple of dozen places,
  // notes the curators wrote to each other: how heavily a key was weighted, which
  // key holds the primary flag, which row it was ranked below, which taxonomy split
  // it was re-keyed in, which migration filed it. Inside a curator tool that is
  // provenance sitting next to the thing it qualifies. On a voter's face it is a
  // stranger's filing system printed as if it were a finding, and "Weighted 80"
  // invites a reader to believe their representative's vote counted 80 percent on
  // this topic. It did not. It counted in full.
  //   The scrubbing lives in ONE place — receipt-cards.js, which already owns the
  // question "may a reader see this sentence" for share cards — and is reached here
  // through the same window handle the shared ordering helper uses. A second
  // implementation on this face is how one of the two falls behind the other.
  //   When the helper is not loaded (a stripped boot, an offline lite page) the row
  // prints NO scope sentence rather than an unscrubbed one. That is the failure
  // direction to choose: the letterhead already has honest words for a topic this
  // profile cannot describe, and no reader is worse off for a missing sentence than
  // for a note between curators dressed as a finding.
  function scopeSentence(it) {
    var raw = (it && it.rationale) ? String(it.rationale) : '';
    if (!raw) return '';
    var fn = window._pdxReaderRationale;
    if (typeof fn !== 'function') return '';
    try { return fn(raw) || ''; } catch (e) { return ''; }
  }

  // ── THE ISSUE'S OWN COLOUR ──────────────────────────────────────────────────
  // The same treatment a person-file drawer gives the same key: the `pdxc-ic`
  // class and PDXIssueColors.styleFor()'s inline properties (the string
  // issueTint() above also prints), and nothing at all for a key that does not
  // resolve to a core issue — it stays the plain chip it always was. No colour
  // is decided here; issue-colors.js owns every hex.
  function icSkin(key) {
    var IC = window.PDXIssueColors;
    if (!IC || typeof IC.styleFor !== 'function' || !key) return { style: '', cls: '', on: false };
    var on = false;
    try {
      on = (typeof IC.isCore === 'function') ? IC.isCore(key) : !!IC.getIssueColor(key).mapped;
    } catch (e) { on = false; }
    var style = '';
    if (on) { try { style = IC.styleFor(key) || ''; } catch (e2) { style = ''; } }
    return style ? { style: style, cls: ' pdxc-ic', on: true } : { style: '', cls: '', on: false };
  }
  function icAttr(sk) { return sk && sk.style ? ' data-ic="on" style="' + escAttr(sk.style) + '"' : ''; }

  // ── THE SHORT LINE, AND THE LONGER TEXT BEHIND "More" ───────────────────────
  // Under each topic the row shows the effect line the bill's own page prints
  // for that pair (one sentence, 140 characters or fewer, the act as subject),
  // read from bill-official.json's `effects` — the same `l` the page is written
  // from. A pair with no line shows nothing by default. The scrubbed rationale,
  // when one is stored and says something the line does not, sits behind a
  // closed "More" control; it is never open on arrival.
  function billKeyOf(cur) {
    return cur && cur.number ? String(cur.sitting || cur.congress || '') + '|' + cur.number : '';
  }
  function bdSectionDeepLink(sourceUrl, rationale) {
    var raw = String(sourceUrl || '').trim();
    if (!/^https:\/\//i.test(raw)) return null;
    var base = raw.split('#')[0].split('?')[0];
    var isText = /^https:\/\/www\.govinfo\.gov\/content\/pkg\/[^/]+\/html\/[^/]+\.html?$/i.test(base) ||
      /^https:\/\/www\.congress\.gov\/bill\/[^#?]+\/text(?:\/[^#?]*)?$/i.test(base) ||
      /^https:\/\/le\.utah\.gov\/~[^#?]+\/bills\/[^#?]+\.html?$/i.test(base) ||
      /^https:\/\/le\.utah\.gov\/(?:~\d{4}(?:S\d+)?\/bills\/xmlEnrolled|Session\/\d{4}(?:S\d+)?\/bills\/enrolled)\/[HS][A-Z]*\d+\.xml$/i.test(base);
    var s = String(rationale || '').replace(/\s+/g, ' ').trim();
    var pref = /\b(?:amends?|amendment\s+to|under|pursuant\s+to|of|in|see|as\s+with|same\s+text(?:\s+and\s+side)?\s+as|matching|H\.R\.|S\.|H\.J\.Res\.|S\.J\.Res\.|P\.L\.|Pub\.?\s*L\.?|U\.S\.C\.|C\.F\.R\.)\s*$/i;
    var cite = null, m;
    var secRe = /\b(Secs?\.?|Section)\s+(\d+[A-Za-z0-9]*(?:\([a-z0-9]+\))?)(?:\s*[-\u2013\u2014]\s*(\d+[A-Za-z0-9]*))?/gi;
    while ((m = secRe.exec(s))) {
      if (pref.test(s.slice(Math.max(0, m.index - 32), m.index))) continue;
      var num = m[2], endNum = m[3] || '', baseNum = num.replace(/\([a-z0-9]+\)$/i, '');
      cite = { label: endNum ? 'Secs. ' + num + '\u2013' + endNum : 'Sec. ' + num, frag: 'SEC. ' + baseNum + '.' };
      break;
    }
    if (!cite) {
      var titleRe = /\bTitle\s+([IVXLC]+|\d+)\b/gi;
      while ((m = titleRe.exec(s))) {
        if (pref.test(s.slice(Math.max(0, m.index - 28), m.index))) continue;
        var tn = m[1].toUpperCase();
        cite = { label: 'Title ' + tn, frag: 'TITLE ' + tn };
        break;
      }
    }
    // Single-clause joint resolutions, in step with netlify/lib/bill-section-link.mjs.
    if (base === 'https://www.govinfo.gov/content/pkg/PLAW-119publ78/html/PLAW-119publ78.htm') cite = { label: 'Resolving clause', frag: 'That the Congress disapproves' };
    var url = isText && cite && raw.indexOf('#') === -1 ? raw + '#:~:text=' + encodeURIComponent(cite.frag) : raw;
    var label = isText ? (cite ? 'Read ' + cite.label + ' in bill text' : 'Read in bill text')
      : (cite ? 'View official source (' + cite.label + ')' : 'View official source');
    return { url: url, label: label };
  }

  function effectLineFor(bill, issueKey) {
    var fx = _officialEffects;
    if (!fx || !bill || !issueKey) return '';
    var e = fx[bill];
    var l = e && e[issueKey];
    return typeof l === 'string' ? l : '';
  }
  // Fill every empty effect slot on the panel now on screen, once the table has
  // landed. Safe to call more than once.
  function fillEffects() {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    var bill = billKeyOf(_current);
    if (!bill || !_officialEffects) return;
    var slots = document.querySelectorAll('#pdx-bd-scroll [data-bd-eff-for]');
    for (var i = 0; i < slots.length; i++) {
      if (slots[i].textContent) continue;
      var l = effectLineFor(bill, slots[i].getAttribute('data-bd-eff-for'));
      if (l) slots[i].textContent = l;
    }
  }

  // ── AN EXECUTIVE MEASURE IS NOT VOTED ON ────────────────────────────────────
  // WHAT WAS WRONG. The topic chips on an executive order said "A Yea advances
  // this". There is no Yea. Nobody voted on it, the sheet's own letterhead says
  // exactly that an inch above, and the strip that would hold the roll call is
  // withheld for the same reason. The DIRECTION is real — the act does advance or
  // cut against the topic — so only the actor changes: the issuance did it, not a
  // vote that never happened. The class either way is the same
  // bd-eff-adv/bd-eff-opp the colour and every row count already read, so this is
  // the sentence and nothing else.
  function effectChip(m, opposes) {
    var txt = isExecutiveAct(m)
      ? (opposes ? 'As issued, cuts against this' : 'As issued, advances this')
      : (opposes ? 'A Yea cuts against this' : 'A Yea advances this');
    return '<span class="bd-eff ' + (opposes ? 'bd-eff-opp' : 'bd-eff-adv') + '">' + txt + '</span>';
  }

  function omnibusSection(m, issues) {
    if (!issues || !issues.length) return '';
    var ordered = bigPictureOrder(issues);
    // ONE SHORT ROW PER KEY, AND NOTHING ABOVE THEM. This section used to open with
    // a paragraph restating that a single vote decides every row, plus a lane
    // disclaimer, plus a direction tally — all three of which the letterhead
    // directly above already says, in fewer words, before the reader scrolls. What
    // is left is the thing only this section can give: for each topic, what the act
    // did on it and which way it cuts — as a Yea on a measure that was voted on,
    // as the issuance itself on one that was not.
    var rows = ordered.map(function (it) {
      var opposes = it.supportMeaning === 'yea_opposes';
      // The scope sentence is the curators' own words about what the act did here,
      // with their notes to each other taken out. Never rewritten, never
      // summarised, and never composed — a row with nothing publishable left says
      // nothing, and the letterhead's tally counts it as unexplained.
      var why = scopeSentence(it);
      var line = effectLineFor(billKeyOf(_current), it.issueKey);
      var secLink = bdSectionDeepLink(it.sourceUrl || (m && m.sourceUrl) || '', it.rationale || '');
      var sk = icSkin(it.issueKey);
      // THE ROW TAKES ITS CORE FAMILY'S COLOUR, from the same table the chips and
      // the issue tree read (icSkin → PDXIssueColors). A key the table does not hold
      // keeps the plain row. Which way the act cuts is the chip's job, not the spine's.
      return '<div class="bd-omni-row' + (opposes ? ' bd-omni-opp' : '') + '"' +
          ' id="bd-topic-' + escAttr(it.issueKey) + '"' + icAttr(sk) + '>' +
        '<div class="bd-omni-head">' +
          '<button type="button" class="bd-omni-issue bd-omni-link' + sk.cls + '"' + icAttr(sk) + ' data-issue="' + escAttr(it.issueKey) + '" title="See the ' + escAttr(issueLabel(it.issueKey)) + ' spotlight">' + esc(issueLabel(it.issueKey)) + '</button>' +
          effectChip(m, opposes) +
        '</div>' +
        '<div class="bd-omni-eff" data-bd-eff-for="' + escAttr(it.issueKey) + '">' + esc(line) + '</div>' +
        (why && why !== line
          ? '<details class="bd-omni-more" data-bd-more><summary class="bd-omni-more-sum">More</summary><div class="bd-omni-why">' + esc(why) + '</div></details>'
          : '') +
        (secLink ? '<div class="bd-omni-src"><a class="bd-omni-src-link" href="' + escAttr(secLink.url) + '" target="_blank" rel="noopener noreferrer">' + esc(secLink.label) + ' ↗</a></div>' : '') +
        // ONE door per topic. "Quick look" is the same delegate the issue name uses
        // (data-issue → openIssue). The issue page and the sheet are one surface.
        '<div class="bd-omni-acts">' +
          '<button type="button" class="bd-omni-act" data-issue="' + escAttr(it.issueKey) + '" aria-label="Quick look at ' + escAttr(issueLabel(it.issueKey)) + ' on this page">Quick look</button>' +
        '</div>' +
      '</div>';
    }).join('');
    return '<section class="bd-sec"><h3 class="bd-h">📦 Every topic this act touches</h3>' +
      '<div class="bd-omni-view">' +
        '<div class="bd-omni-list">' + rows + '</div>' +
      '</div></section>';
  }

  // The four positions a roll call records, in the order the tally prints them.
  // `present` and `not_voting` are kept apart because they are different acts:
  // one is a member in the chamber declining to take a side, the other is a member
  // who was not counted at all. Collapsing them would be a small lie about both.
  var POS_SLOTS = [
    ['yea', 'Yea'], ['nay', 'Nay'], ['present', 'Present'], ['not_voting', 'Did not vote']
  ];
  function posKey(pos) {
    var p = String(pos || '');
    return p ? ' data-bd-pos="' + escAttr(p) + '"' : '';
  }
  // What the closed drawer promises before it is opened: how many names are inside,
  // and whether the reader's own representatives are among them. Both are facts
  // about the list, so a reader can decide whether opening it is worth the tap.
  function rollPromise(votes) {
    var mine = 0;
    votes.forEach(function (v) { if (isLocal(v.politicianId)) mine++; });
    return votes.length + ' name' + (votes.length !== 1 ? 's' : '') + ' on this roll call' +
      (mine ? ' · your ' + mine + ' rep' + (mine !== 1 ? 's' : '') + ' first' : '');
  }
  // The reader's own controls over a list of several hundred names: which position
  // to show, and a name to look for. Neither is a summary and neither changes a
  // count anywhere on this face — every row stays in the markup and the filter is
  // one CSS rule keyed to the reader's own choice, exactly as the topic ledger's
  // view control already works.
  //   A slot with nobody in it gets no button. An empty filter that silently shows
  // nothing reads as a bug; an absent one reads as the record.
  function rollFilter(votes) {
    var n = {};
    votes.forEach(function (v) { var k = String(v.position || ''); n[k] = (n[k] || 0) + 1; });
    var slots = [];
    POS_SLOTS.forEach(function (sl) { if (n[sl[0]]) slots.push([sl[0], sl[1], n[sl[0]]]); });
    // A filter with one slice in it is a control that cannot do anything: if every
    // member on this roll call voted the same way, the pills would only ever say
    // "all" twice. The count is already on the tally above, so the pills go and the
    // search stays.
    var btns = slots.length > 1 ? [['all', 'All', votes.length]].concat(slots) : [];
    var pills = btns.length
      ? '<div class="bd-rf-pills">' + btns.map(function (b, i) {
          return '<button type="button" class="bd-rf-btn" data-bd-roll-set="' + escAttr(b[0]) + '"' +
            ' aria-pressed="' + (i === 0 ? 'true' : 'false') + '">' +
            esc(b[1]) + ' <b>' + b[2] + '</b></button>';
        }).join('') + '</div>'
      : '';
    return '<div class="bd-rf" role="group" aria-label="Show part of this roll call">' +
      pills +
      '<label class="bd-rf-find">' +
        '<span class="bd-rf-find-l">Find a name</span>' +
        '<input type="search" class="bd-rf-in" data-bd-roll-find' +
          ' placeholder="Type part of a name" autocomplete="off" spellcheck="false">' +
      '</label>' +
      '<p class="bd-rf-none" role="status" aria-live="polite"></p>' +
    '</div>';
  }

  // One roll call's block: question, result, tally, the names behind a closed door,
  // and the clerk's link. Printed by the roll-call section, or inside the history
  // timeline on the day it happened (timelineSection); the markup is the same.
  function rollBlockHtml(rc, issues) {
    var t = rc.totals || {};
    var tally = ['yea', 'nay', 'present', 'notVoting'].map(function (k) {
      if (t[k] == null) return '';
      var lb = k === 'notVoting' ? 'Not voting' : k.charAt(0).toUpperCase() + k.slice(1);
      return '<span class="bd-tally bd-tally-' + k + '">' + lb + ' ' + t[k] + '</span>';
    }).filter(Boolean).join('');
    var head = '<div class="bd-rc-head">' +
      '<span class="bd-rc-q">' + esc(rc.question || 'Vote') + '</span>' +
      '<span class="bd-rc-meta">' + [chamberLabel(rc.chamber), fmtDate(rc.voteDate, rc), rc.result ? statusLabelResult(rc.result) : ''].filter(Boolean).join(' · ') + '</span>' +
      '</div>' + (tally ? '<div class="bd-tallies">' + tally + '</div>' : '');

    var votes = (rc.votes || []).slice();
    var rows = '';
    if (votes.length) {
      // Viewer's own reps first, then Yea, Nay, Present; alpha within each.
      var rank = { yea: 1, nay: 2, present: 3, not_voting: 4 };
      votes.sort(function (a, b) {
        var la = isLocal(a.politicianId), lb = isLocal(b.politicianId);
        if (la !== lb) return la ? -1 : 1;
        var ra = rank[a.position] || 5, rb = rank[b.position] || 5;
        if (ra !== rb) return ra - rb;
        return nameFor(a.politicianId).localeCompare(nameFor(b.politicianId));
      });
      var heavy = votes.length > 60; // keep the DOM light on very large roll calls
      rows = votes.map(function (v) {
        var pos = v.position;
        var pcls = pos === 'yea' ? 'bd-pos-yea' : pos === 'nay' ? 'bd-pos-nay' : 'bd-pos-neutral';
        var plabel = pos === 'yea' ? 'Yea' : pos === 'nay' ? 'Nay' : pos === 'present' ? 'Present' : pos === 'not_voting' ? 'Not voting' : pos;
        var relTag = isLocal(v.politicianId) ? '<span class="bd-rel">Your rep</span>' : '';
        var svd = heavy ? null : memberOnAct(v.politicianId, pos, issues);
        var nameBtn = '<button type="button" class="bd-vote-name" data-pid="' + escAttr(v.politicianId) + '">' + esc(nameFor(v.politicianId)) + '</button>';
        if (svd) {
          return '<details class="bd-vote-row bd-vote-exp' + (svd.hasContradiction ? ' bd-vote-contra' : '') + '"' + posKey(pos) + '>' +
            '<summary class="bd-vote-sum">' + nameBtn + relTag +
              '<span class="bd-pos ' + pcls + '">' + plabel + '</span>' +
              '<span class="bd-svd-mini">' + svd.summary + '</span>' +
            '</summary>' +
            '<div class="bd-svd-body">' + svd.rows + '</div>' +
          '</details>';
        }
        return '<div class="bd-vote-row"' + posKey(pos) + '>' + nameBtn + relTag + '<span class="bd-pos ' + pcls + '">' + plabel + '</span></div>';
      }).join('');
      if (heavy) rows = '<p class="bd-note">The per-member topic breakdown is available on smaller roll calls; the full topic list for this act is above, and a profile carries the same breakdown per member.</p>' + rows;
    } else {
      rows = '<p class="bd-empty">Individual member votes for this roll call are not in the record yet.</p>';
    }
    var src = rc.source && rc.source.url
      ? '<a class="bd-src" href="' + escAttr(rc.source.url) + '" target="_blank" rel="noopener">🔗 ' + esc(rc.source.label || 'Official roll call') + '</a>' : '';
    // THE TALLY IS THE FACE; THE NAMES ARE BEHIND A DOOR. On a full House roll
    // call the list below is 430 rows, and printed open it buried the tallies,
    // the topic ledger and everything else on this face under a wall of names.
    // Closed, the reader meets the numbers first and opens the names when the
    // names are what they came for — which is exactly what the letterhead's
    // "See who voted" strip has always promised.
    //   The rows are STILL IN THE DOM, all of them, unsummarised and untruncated.
    // A closed <details> is not a filter and not a cap: find-in-page reaches them
    // once open, the browser paints none of them until then, and no count on this
    // page is computed from what happens to be visible.
    var list = votes.length
      ? '<details class="bd-rolldrop">' +
          '<summary class="bd-roll-sum">' +
            '<span class="bd-roll-sum-t">👥 See who voted</span>' +
            '<span class="bd-roll-sum-n">' + esc(rollPromise(votes)) + '</span>' +
          '</summary>' +
          '<div class="bd-rollbody">' + rollFilter(votes) +
            '<div class="bd-votes" data-compass-target="bill-votes" data-bd-roll-view="all">' + rows + '</div>' +
          '</div>' +
        '</details>'
      : '<div class="bd-votes" data-compass-target="bill-votes">' + rows + '</div>';
    return '<div class="bd-rc"' + (rc.id != null ? ' data-bd-rc="' + escAttr(String(rc.id)) + '"' : '') + '>' +
      head + list + src + '</div>';
  }

  function rollcallsSection(m, issues, rollcalls) {
    if (!rollcalls || !rollcalls.length) {
      // AN EXECUTIVE ACT IS NOT A MEASURE WITH A MISSING TALLY. Same position on the
      // page, because a reader still comes here looking for votes; a different
      // sentence, because what they find is a process fact and not a hole. The
      // heading changes with it — "Roll-call votes" over a paragraph explaining
      // that there are none by design is a promise the section cannot keep.
      if (isExecutiveAct(m)) {
        return '<section class="bd-sec bd-execact" data-bd-anchor="rolls">' +
          '<h3 class="bd-h">✒️ Why there is no roll call</h3>' +
          '<p class="bd-execact-say">' + esc(EXEC_ACT_SAY) + '</p>' +
          '<p class="bd-execact-cra">' + esc(EXEC_ACT_CRA) + '</p>' +
          '<p class="bd-execact-st">' + esc(EXEC_ACT_STANDING) + '</p>' +
        '</section>';
      }
      return '<section class="bd-sec" data-bd-anchor="rolls"><h3 class="bd-h">🗳️ Roll-call votes</h3><p class="bd-empty">No recorded roll-call votes for this measure yet.</p></section>';
    }
    var blocks = rollcalls.map(function (rc) { return rollBlockHtml(rc, issues); }).join('');
    return '<section class="bd-sec" data-bd-anchor="rolls"><h3 class="bd-h">🗳️ Roll-call votes</h3>' + blocks + '</section>';
  }
  function statusLabelResult(r) { return String(r || '').replace(/_/g, ' ').replace(/\b\w/, function (c) { return c.toUpperCase(); }); }

  // ── FROM THE OFFICIAL RECORD ──────────────────────────────────────────────
  // The bill page (/b/<sitting>/<number>) prints three blocks from the official
  // record: origin, sponsors and a dated history. This panel opens over that
  // page and over every other surface, and on a bill with no roll calls it used
  // to carry the number, the chamber, a summary and the status and nothing else.
  // bill-official.json is the same entries the page is written from (generated in
  // the same run as db/bill-docs.json), so the panel prints what the page prints:
  // the roster's own name for each linked sponsor, a count for anyone else the
  // record lists, the record's own action text. Nothing here is derived, and a
  // bill with no entry prints no block at all — nothing is filled in for it.
  var OFFICIAL_SRC = '/bill-official.json';
  var _official = null, _officialDocs = null, _officialEffects = null, _officialSame = null;
  function loadOfficial() {
    if (!_official) {
      _official = (typeof fetch === 'function'
        ? fetch(OFFICIAL_SRC, { headers: { accept: 'application/json' } })
            .then(function (r) { return r.ok ? r.json() : null; })
        : Promise.resolve(null))
        .then(function (d) { _officialDocs = (d && d.docs) || {}; _officialEffects = (d && d.effects) || {}; _officialSame = (d && d.same) || null; _officialPlains = (d && d.plains) || {}; fillEffects(); fillTopicLines(); return _officialDocs; })
        .catch(function () { _official = null; return null; });
    }
    return _official;
  }
  var OFF_MONTHS = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
  function offDay(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    return m ? OFF_MONTHS[Number(m[2]) - 1] + ' ' + Number(m[3]) + ', ' + m[1] : '';
  }
  function offSitting(s) {
    s = String(s || '');
    var g = /^(\d{4})GS$/i.exec(s);
    return /^\d+$/.test(s) ? s + 'th Congress' : g ? g[1] + ' General Session' : s;
  }
  var OFF_ROLE = { s: ['Sponsor', 'Sponsors', 'sponsor'], f: ['Floor sponsor', 'Floor sponsors', 'floor_sponsor'], c: ['Co-sponsor', 'Co-sponsors', 'cosponsor'] };
  // ── THE SAME TEXT, AND WHAT TOUCHES THE SAME SUBJECT ────────────────────────
  // bill-official.json's `same` (scripts/gen-same-text.mjs, from
  // db/vr-text-families.json): when this measure's text was voted on more than
  // once, History lists every vote on it — this one marked — with its outcome
  // and a door to its page, and Related names the other measures on file that
  // share at least two of its topics. A measure in no family prints neither.
  var ST_WHAT = {
    'discharge rejected': 'Senate refused to discharge it', discharged: 'Senate voted to discharge it',
    'motion to proceed rejected': 'Senate refused to take it up', 'failed of passage': 'failed', passed: 'passed'
  };
  function sameTextHtml(key) {
    var st = _officialSame, fid = st && st.byMeasure && st.byMeasure[key], fm = fid && st.families[fid];
    if (!fm) return '';
    var hist = fm.members.map(function (m) {
      var v = m.votes[0] || null;
      var what = m.votes.map(function (x) { return (ST_WHAT[x.what] || x.what) + ' ' + x.tally; }).join('; ');
      var self = m.key === key;
      return '<li data-bd-same-m="' + escAttr(m.key) + '"' + (self ? ' data-self="1"' : '') + '>' +
        (self ? '<b>' + esc(m.number) + '</b> (this measure)' : '<a href="' + escAttr(m.href) + '">' + esc(m.number) + '</a>') +
        ' (' + esc(m.status) + ')' + (v ? ' \u00b7 ' + esc(offDay(v.date)) : '') + (what ? ' \u00b7 ' + esc(what) : '') + '</li>';
    }).join('');
    var rel = fm.related.map(function (r) {
      return '<li data-bd-same-r="' + escAttr(r.key) + '"><a href="' + escAttr(r.href) + '">' + esc(r.number) + '</a> (' +
        esc(r.status) + ')' + (r.title ? ' \u00b7 ' + esc(r.title) : '') + '</li>';
    }).join('');
    // Both lists fold shut. They are complete when opened — every vote, every
    // related measure — and take one line each until a reader asks for them.
    return '<section class="bd-sec bd-same" data-bd-same="' + escAttr(fid) + '">' +
      '<details class="bd-same-fold" data-bd-same-fold="history"><summary class="bd-same-sum">' +
        '<span class="bd-same-t">History \u00b7 the same text</span><span class="bd-same-n">' + fm.members.length + ' votes</span></summary>' +
        '<p class="bd-off-none">The same text was voted on ' + fm.members.length + ' times. A position counts once, however many times it was cast.</p>' +
        '<ol class="bd-same-list" data-bd-same-history>' + hist + '</ol></details>' +
      (rel ? '<details class="bd-same-fold" data-bd-same-fold="related" data-bd-same-related><summary class="bd-same-sum">' +
        '<span class="bd-same-t">Related \u00b7 not the same text</span><span class="bd-same-n">' + fm.related.length + ' measures</span></summary>' +
        '<ul class="bd-same-list">' + rel + '</ul></details>' : '') +
      '</section>';
  }
  // ── NO RECORDED VOTE ────────────────────────────────────────────────────────
  // When the record shows a chamber passed the measure by unanimous consent or voice
  // vote, a neutral note says so: no names are recorded, so nothing is credited to
  // any member and no grade moves. Display only. A copy of
  // netlify/lib/bill-no-recorded-vote.ts; scripts/test-no-recorded-vote-note.mjs
  // runs both over every history row on file and fails if they disagree.
  // <no-recorded-vote>
  var NO_RECORDED_VOTE_LINE = {
    unanimous_consent: 'Passed by unanimous consent \u2014 no recorded vote',
    voice_vote: 'Passed by voice vote \u2014 no recorded vote'
  };
  var NO_RECORDED_VOTE_WHY =
    'No names are recorded when a chamber passes a measure this way, so it is not counted for or against any member and does not change any grade.';
  function noRecordedVoteKind(stage, text) {
    var m = /^Passed the (House|Senate)$/.exec(String(stage || '').trim());
    if (!m) return null;
    var t = String(text || '');
    if (/yea-nay|yeas and nays|recorded vote|record vote|roll no/i.test(t)) return null;
    var kind = /\bby unanimous consent\b/i.test(t) ? 'unanimous_consent' : /\bby voice vote\b/i.test(t) ? 'voice_vote' : '';
    return kind ? { chamber: m[1] === 'House' ? 'house' : 'senate', kind: kind } : null;
  }
  // </no-recorded-vote>
  function noRecordedVoteHtml(h) {
    var seen = {}, rows = '';
    (h || []).forEach(function (x) {
      var n = x && noRecordedVoteKind(x[1], x[2]);
      if (!n || seen[n.chamber + n.kind]) return;
      seen[n.chamber + n.kind] = 1;
      rows += '<p class="bd-off-role" data-bd-norec-row data-chamber="' + n.chamber + '" data-kind="' + n.kind + '"><span class="bd-off-k">' +
        (n.chamber === 'house' ? 'House' : 'Senate') + '</span> ' + esc(NO_RECORDED_VOTE_LINE[n.kind]) + '</p>';
    });
    return rows ? '<div class="bd-norec" data-bd-norec>' + rows + '<p class="bd-off-none">' + esc(NO_RECORDED_VOTE_WHY) + '</p></div>' : '';
  }
  function officialHtml(e, sitting, number) {
    if (!e) return '';
    var state = /GS$/i.test(String(sitting || ''));
    var out = '';
    // ORIGIN. The chamber, the sitting, the date introduced — and where the
    // record carries no date, no date: the line is shorter, never guessed.
    var o = e.o || ['', ''];
    var ch = o[0] === 'house' ? (state ? 'Utah House' : 'House') : o[0] === 'senate' ? (state ? 'Utah Senate' : 'Senate') : '';
    var when = offDay(o[1]);
    var verb = /\u2014|^PN/.test(number) ? 'Received' : /Amdt\./.test(number) ? 'Submitted' : 'Introduced';
    var parts = [ch, offSitting(sitting), when ? verb + ' ' + when : ''].filter(Boolean);
    if (e.o && parts.length) {
      out += '<p class="bd-off-origin" data-bd-official-origin><span class="bd-off-k">Origin</span> ' + parts.map(esc).join(' \u00b7 ') + '</p>';
    }
    // SPONSORS. Only people already on file, each a door to that file; anyone
    // else the record names is counted, never named.
    var sp = e.sp || [], su = e.su || {};
    if (!sp.length && !su.s && !su.f && !su.c) {
      out += '<section class="bd-sec bd-off-sponsors" data-bd-official-sponsors data-none="1"><h3 class="bd-h">Sponsors</h3><p class="bd-off-none">' +
        (/\u2014|^PN/.test(number) ? 'A nomination has no congressional sponsor: the President submits it to the Senate.' : 'The official record names no sponsor for this measure.') +
        '</p></section>';
    } else {
      var rows = '';
      ['s', 'f', 'c'].forEach(function (r) {
        var who = sp.filter(function (x) { return x && x[0] === r && x[1] && x[2]; });
        var more = su[r] || 0;
        if (!who.length && !more) return;
        var links = who.map(function (x) {
          return '<a class="bd-off-person" href="/p/' + escAttr(encodeURIComponent(x[1])) + '" data-pid="' + escAttr(x[1]) + '" data-bd-official-sponsor="' + escAttr(x[1]) + '" data-role="' + OFF_ROLE[r][2] + '">' + esc(x[2]) + '</a>';
        }).join(', ');
        var note = !more ? '' : '<span class="bd-off-more">' + (who.length
          ? 'and ' + more + ' more on the official record, not on file in PolitiDex'
          : more === 1 ? 'named on the official record; not on file in PolitiDex'
          : more + ' named on the official record; none on file in PolitiDex') + '</span>';
        var label = OFF_ROLE[r][who.length + more === 1 ? 0 : 1];
        var body = who.length > 24
          ? '<details><summary>' + who.length + ' on file in PolitiDex</summary>' + links + '</details>' + (note ? ' ' + note : '')
          : [links, note].filter(Boolean).join(' ');
        rows += '<p class="bd-off-role" data-bd-official-role="' + OFF_ROLE[r][2] + '"><span class="bd-off-k">' + esc(label) + '</span> ' + body + '</p>';
      });
      out += '<section class="bd-sec bd-off-sponsors" data-bd-official-sponsors><h3 class="bd-h">Sponsors</h3>' + rows + '</section>';
    }
    // HISTORY. The key actions with their dates: the stage label and, beside it,
    // the action entry exactly as the record prints it. An undated row prints no date.
    var h = (e.h || []).filter(function (x) { return x && x[1]; });
    if (h.length) {
      var host = '';
      try { host = e.rs ? new URL(e.rs).hostname.replace(/^www\./, '') : ''; } catch (err) { host = ''; }
      out += '<section class="bd-sec bd-off-history" data-bd-official-history><h3 class="bd-h">History \u00b7 from the official record</h3>' + noRecordedVoteHtml(h) + '<ol class="bd-off-steps">' +
        h.map(function (x) {
          var d = offDay(x[0]);
          return '<li data-bd-official-step>' +
            (d ? '<time datetime="' + escAttr(x[0]) + '">' + esc(d) + '</time> ' : '') +
            '<b>' + esc(x[1]) + '</b>' +
            (x[2] ? ' <span class="bd-off-x">' + esc(x[2]) + '</span>' : '') +
            // Versioned bill text: a history row tied to one official text version
            // (e.g. the introduced text) links that version here. x[3] url, x[4] label.
            (x[3] && /^https:\/\//.test(x[3]) ? ' <a class="bd-src bd-off-text" href="' + escAttr(x[3]) + '" target="_blank" rel="noopener" data-bd-official-step-text>' + esc(x[4] || 'Read this version’s text') + ' ↗</a>' : '') +
            '</li>';
        }).join('') + '</ol>' +
        (e.rs && /^https:\/\/(www\.congress\.gov|le\.utah\.gov)\//.test(e.rs)
          ? '<p class="bd-off-src">Record: <a class="bd-src" href="' + escAttr(e.rs) + '" target="_blank" rel="noopener" data-bd-official-record>' + esc(host) + '</a></p>' : '') +
        // Versioned bill text: the current official text from the static bill data
        // (bill-official.json ct [version, label, url]), no database field needed.
        (e.ct && e.ct[2] && /^https:\/\//.test(e.ct[2])
          ? '<p class="bd-off-src" data-bd-official-current-text>Current official text: <a class="bd-src" href="' + escAttr(e.ct[2]) + '" target="_blank" rel="noopener">' + esc(e.ct[1] || 'Official text') + ' ↗</a></p>' : '') +
        '</section>';
    }
    out += sameTextHtml(String(sitting) + '|' + number);
    return out ? '<div class="bd-official" data-bd-official-for="' + escAttr(sitting + '|' + number) + '">' + out + '</div>' : '';
  }
  // ── #history: A LINK THAT ASKS FOR THE SAME-TEXT HISTORY ────────────────
  // The ballot's measure entries link to /b/<sitting>/<number>#history. On the
  // bill document that address opens the panel (an explicit ask, unlike a bare
  // arrival, which still leaves the document as the page) and, once the
  // official block lands, opens the History fold and brings it into view.
  // Asked once: a later open of the same panel is the reader's own.
  var _wantHistory = false;
  function openHistoryIfAsked(seam) {
    if (!_wantHistory) return;
    _wantHistory = false;
    try {
      var f = seam.querySelector('[data-bd-same-fold="history"]');
      if (!f) return;
      f.open = true;
      if (typeof f.scrollIntoView === 'function') f.scrollIntoView({ block: 'start' });
    } catch (e) {}
  }
  // Fill the panel's seam for the bill now on screen. The table may still be on
  // its way; when it lands the seam is filled only if the same bill is still open.
  // Sponsors the record block already links are not repeated in the
  // vr_positions chips below it; any chip the record does not carry stays.
  function fillOfficial() {
    var cur = _current;
    if (!cur || !cur.number) return;
    var key = String(cur.sitting || cur.congress || '') + '|' + cur.number;
    var put = function (docs) {
      if (_current !== cur || !docs) return;
      fillEffects();
      fillTopicLines();
      if (typeof document.querySelector !== 'function') return;
      var shortEl = document.querySelector('#pdx-bd-scroll [data-bd-short]');
      if (shortEl && docs[key] && docs[key].n) { shortEl.textContent = docs[key].n; shortEl.hidden = false; }
      var seam = document.querySelector('#pdx-bd-scroll [data-bd-official-seam]');
      if (!seam || seam.childNodes.length) return;
      var html = officialHtml(docs[key], String(cur.sitting || cur.congress || ''), cur.number);
      if (!html) return;
      seam.innerHTML = html;
      openHistoryIfAsked(seam);
      var linked = {};
      var as = seam.querySelectorAll('[data-bd-official-sponsor]');
      for (var i = 0; i < as.length; i++) linked[as[i].getAttribute('data-bd-official-sponsor')] = 1;
      var sec = document.querySelector('#pdx-bd-scroll [data-bd-sponsors]');
      if (sec) {
        var chips = sec.querySelectorAll('[data-pid]');
        var left = chips.length;
        for (var j = 0; j < chips.length; j++) {
          if (linked[chips[j].getAttribute('data-pid')]) { chips[j].parentNode.removeChild(chips[j]); left--; }
        }
        if (!left) sec.parentNode.removeChild(sec);
      }
    };
    if (_officialDocs) put(_officialDocs);
    else loadOfficial().then(put);
  }
  var OFFICIAL_SEAM = '<div class="bd-official-seam" data-bd-official-seam></div>';

  function sponsorsSection(m, positions) {
    var sponsors = [];
    var seen = {};
    if (m.sponsorId) { sponsors.push({ pid: m.sponsorId, role: 'Sponsor' }); seen[m.sponsorId] = 1; }
    (positions || []).forEach(function (p) {
      var role = p.actionType === 'sponsor' ? 'Sponsor' : p.actionType === 'cosponsor' ? 'Cosponsor' : null;
      if (!role || seen[p.politicianId]) return;
      seen[p.politicianId] = 1;
      sponsors.push({ pid: p.politicianId, role: role, source: p.source });
    });
    if (!sponsors.length) return '';
    var chips = sponsors.map(function (s) {
      return '<button type="button" class="bd-person" data-pid="' + escAttr(s.pid) + '">' +
        '<span class="bd-person-name">' + esc(nameFor(s.pid)) + '</span>' +
        '<span class="bd-person-role">' + esc(s.role) + '</span></button>';
    }).join('');
    return '<section class="bd-sec" data-bd-sponsors><h3 class="bd-h">✍️ Sponsors &amp; cosponsors</h3><div class="bd-people">' + chips + '</div></section>';
  }

  // Key member actions that aren't roll-call votes or sponsorships: on-record
  // statements, committee votes, amicus briefs, litigation. Surfaces vr_positions the
  // sponsors section doesn't (e.g., the bipartisan authors of an amendment), each with
  // its note and source. Degrades to nothing when there are none.
  var ACTION_LABEL = {
    statement: 'On record', committee_vote: 'Committee vote', amicus: 'Amicus brief',
    plaintiff: 'Plaintiff', cosponsor: 'Cosponsor', sponsor: 'Sponsor',
    // ✒️ Executive Enactment Record action types. vr_positions records the ACT of
    // signing or issuing; there is no roll call behind either, and neither is ever
    // rendered as one.
    signed: 'Signed into law', issued: 'Issued', vetoed: 'Vetoed'
  };
  // Actions that belong to the executive lane rather than the member lane.
  var EXEC_ACTION_TYPES = { signed: 1, issued: 1, vetoed: 1 };
  function isExecAction(p) { return !!(p && EXEC_ACTION_TYPES[p.actionType]); }

  // ── A SOLO INSTRUMENT DID NOT NEED A VOTE ─────────────────────────────
  // EXEC_ACTION_TYPES above is a test on a POSITION row — what somebody did. This
  // pair is a test on the MEASURE — what kind of instrument it is. A memorandum,
  // a proclamation and an executive order are issued by one official and never
  // reach a chamber floor, so the absence of a roll call on one of them is not a
  // gap in this archive's record: it is the instrument working as designed.
  //   Saying "No recorded roll-call votes for this measure yet" on such an act
  // reads as Congress having forgotten to vote, and the "yet" promises a tally
  // that will never arrive. Both are false. The three sentences below say what is
  // actually true instead, and they are declared once here so the letterhead, the
  // vote section and the fallback card cannot drift apart.
  //   The type list is db/exec-action-types.json's `measureTypes` and `chambers`,
  // mirrored rather than read at runtime because bill-detail loads without any
  // guarantee that exec-record.js is present; scripts/test-exec-vocab.mjs holds
  // the two copies to each other so a widened vocabulary cannot land in the data
  // file alone.
  var EXEC_MEASURE_TYPES = { executive_order: 1, proclamation: 1, memorandum: 1 };
  var EXEC_CHAMBERS = { executive: 1 };
  function isExecutiveAct(m) {
    if (!m) return false;
    return !!(EXEC_MEASURE_TYPES[String(m.measureType || '')] ||
              EXEC_CHAMBERS[String(m.chamber || '')]);
  }
  var EXEC_ACT_SAY = 'This is an executive act. One official issued it; it does not go to a ' +
    'House or Senate roll call. The formal record here is the issuance (and any later ' +
    'revoke/supersede), not a yea/nay.';
  // A CRA or disapproval resolution IS voted on — and it is a different measure with
  // its own number, its own sheet and its own tally. Borrowing that tally to fill
  // this instrument's empty vote strip would attribute a floor result to a document
  // that never had one.
  var EXEC_ACT_CRA = 'A later vote on a related disapproval resolution belongs to that ' +
    'measure and is counted there; it is not a floor tally for this instrument.';
  var EXEC_ACT_STANDING = 'Standing describes the instrument, not its effect.';

  // ── Axis B · standing ───────────────────────────────────────────────────────
  // What happened to a formal executive action AFTER it was signed or issued, from
  // the append-only vr_exec_action_status log the measure API now serves. The labels
  // come from the shipped PDXExecRecord.STANDING table so this panel and the profile
  // lane cannot drift; with that global absent the raw token is humanized, which says
  // the same thing in plainer type rather than guessing at a nicer one.
  //
  // LANE DISCIPLINE: no percentage, no ratio, and no vote language on any of this —
  // an order that was signed was not voted on, and a court that blocked it did not
  // hold a roll call.
  function standingMeta(token) {
    var t = String(token || '');
    try {
      var tbl = window.PDXExecRecord && window.PDXExecRecord.STANDING;
      if (tbl && tbl[t]) return tbl[t];
    } catch (e) {}
    if (!t) return null;
    return {
      key: t, ico: '•', contested: false, cls: 'exec-unknown',
      label: t.replace(/_/g, ' ').replace(/\b\w/, function (c) { return c.toUpperCase(); })
    };
  }
  function standingChip(token) {
    var meta = standingMeta(token);
    if (!meta) return '';
    return '<span class="bd-stand bd-stand-' + (meta.contested ? 'contested' : 'clear') + '">' +
      esc(meta.ico) + ' ' + esc(meta.label) + '</span>';
  }
  function standingEntryHtml(s) {
    var when = s.effectiveAt ? '<span class="bd-stand-when">' + esc(fmtDate(s.effectiveAt, s)) + '</span>' : '';
    var who = s.authority ? '<span class="bd-stand-who">' + esc(s.authority) + '</span>' : '';
    var src = (s.source && s.source.url)
      ? '<a class="bd-src" href="' + escAttr(s.source.url) + '" target="_blank" rel="noopener">🔗 ' +
        esc(s.source.label || 'Primary source') + '</a>' : '';
    return '<div class="bd-stand-entry">' +
      '<div class="bd-stand-head">' + standingChip(s.status) + when + who + '</div>' +
      (s.note ? '<div class="bd-omni-why">' + esc(s.note) + '</div>' : '') +
      (src ? '<div class="bd-stand-src">' + src + '</div>' : '') +
    '</div>';
  }
  // The whole log, newest first, with the earlier entries collapsed. Every entry is a
  // separate sourced change: an order that was in force, then partly blocked, is two
  // facts, and showing only the latest throws away the one that explains it.
  function standingHtml(p) {
    var log = (p && p.standing) || [];
    if (!log.length) {
      // FAIL CLOSED. Nothing citable on file is not "in force" — it is unknown, and
      // it says so rather than leaving the reader to assume the action is operative.
      return '<div class="bd-stand-entry bd-stand-none">' +
        '<span class="bd-stand bd-stand-none-chip">◌ No standing on file</span>' +
        '<div class="bd-omni-why">Nothing on file records what happened to this action afterwards. ' +
        'That is a gap in the record here, not a finding that it stands unchallenged.</div></div>';
    }
    var newest = log.slice().reverse();
    var head = standingEntryHtml(newest[0]);
    var rest = newest.slice(1);
    if (!rest.length) return head;
    return head + '<details class="bd-stand-more"><summary>' + rest.length +
      ' earlier recorded change' + (rest.length !== 1 ? 's' : '') + '</summary>' +
      rest.map(standingEntryHtml).join('') + '</details>';
  }

  // ✒️ The executive lane's own section: who signed or issued this measure, and where
  // it stands now. Kept out of "Key member actions" because a president signing a law
  // is not a member action, and the two lanes are never blended.
  function execActionsSection(m, positions) {
    var rows = (positions || []).filter(isExecAction);
    if (!rows.length) return '';
    var html = rows.map(function (p) {
      var when = p.actedAt ? '<span class="bd-stand-when">' + esc(fmtDate(p.actedAt, p)) + '</span>' : '';
      var src = (p.source && p.source.url)
        ? '<a class="bd-src" href="' + escAttr(p.source.url) + '" target="_blank" rel="noopener">🔗 ' +
          esc((p.source && p.source.label) || 'Official record') + '</a>' : '';
      return '<div class="bd-omni-row">' +
        '<div class="bd-omni-head">' +
          '<button type="button" class="bd-vote-name" data-pid="' + escAttr(p.politicianId) + '">' + esc(nameFor(p.politicianId)) + '</button>' +
          '<span class="bd-prov-tag">' + esc(ACTION_LABEL[p.actionType] || p.actionType) + '</span>' + when +
        '</div>' +
        (p.note ? '<div class="bd-omni-why">' + esc(p.note) + '</div>' : '') +
        (src ? '<div class="bd-stand-src">' + src + '</div>' : '') +
        '<div class="bd-stand-log">' + standingHtml(p) + '</div>' +
      '</div>';
    }).join('');
    return '<section class="bd-sec"><h3 class="bd-h">✒️ Executive action &amp; where it stands</h3>' +
      '<p class="bd-lead">The formal act of signing or issuing this measure, and what has happened to it since. ' +
      'Each change is its own dated entry with its own primary source.</p>' + html + '</section>';
  }

  function memberActionsSection(m, positions) {
    var rows = (positions || []).filter(function (p) {
      return p.actionType && p.actionType !== 'sponsor' && p.actionType !== 'cosponsor' && !isExecAction(p);
    });
    if (!rows.length) return '';
    var html = rows.map(function (p) {
      var eff = (p.supports === true)
        ? '<span class="bd-eff bd-eff-adv">Supported</span>'
        : (p.supports === false ? '<span class="bd-eff bd-eff-opp">Opposed</span>' : '');
      var src = (p.source && p.source.url)
        ? '<a class="bd-src" href="' + escAttr(p.source.url) + '" target="_blank" rel="noopener">🔗 source</a>' : '';
      return '<div class="bd-omni-row">' +
        '<div class="bd-omni-head">' +
          '<button type="button" class="bd-vote-name" data-pid="' + escAttr(p.politicianId) + '">' + esc(nameFor(p.politicianId)) + '</button>' +
          '<span class="bd-prov-tag">' + esc(ACTION_LABEL[p.actionType] || p.actionType) + '</span>' + eff +
        '</div>' +
        (p.note ? '<div class="bd-omni-why">' + esc(p.note) + ' ' + src + '</div>' : (src ? '<div class="bd-omni-why">' + src + '</div>' : '')) +
      '</div>';
    }).join('');
    return '<section class="bd-sec"><h3 class="bd-h">🧭 Key member actions</h3>' +
      '<p class="bd-lead">On-record actions by members on this measure beyond a floor roll call.</p>' + html + '</section>';
  }

  var STAGE_LABEL = {
    introduced: 'Introduced', referred_committee: 'Referred to committee',
    reported_committee: 'Reported from committee', passed_house: 'Passed House',
    passed_senate: 'Passed Senate', resolving_differences: 'Resolving differences',
    to_president: 'To the President', enacted: 'Enacted', vetoed: 'Vetoed',
    veto_overridden: 'Veto overridden', failed: 'Failed', other: 'Action'
  };

  // ── THE HISTORY: THE RECORD'S ACTIONS AND THE ROLL CALLS, ONE TIMELINE ──────
  // The real legislative timeline from vr_measure_actions when present; otherwise a
  // lightweight timeline synthesized from introduction + status (so a bill with no
  // actions rows still reads sensibly). Roll calls are rows of THIS timeline, on the
  // day they happened (the same rule the /b/ page runs: mergeHistory, copied from
  // bill-roll-calls.js and pinned byte for byte by scripts/test-bill-history-rolls.mjs):
  //   · a roll call an action names ("record vote 267") sits under that action;
  //   · a passage or final vote (or an amendment agreed to) is a milestone;
  //   · every other roll call folds under the milestone before it, with the
  //     in-between actions.
  // The default shows the three most recent milestones; the rest, and every fold,
  // is behind "Show full timeline". Display only: no row is dropped or re-worded
  // and no vote data is touched. The roll call's block is the one the roll-call
  // section prints (rollBlockHtml), so the "See who voted" door, the tally and the
  // clerk's link are all still there.
  // <merge-history> — this block is copied byte for byte into bill-detail.js (the panel's
  // timeline runs the same rule); scripts/test-bill-history-rolls.mjs fails on any drift.
  // ── THE TIMELINE MERGE (pure) ───────────────────────────────────────────────
  // A group is a milestone row (head) plus the in-between rows folded under it.
  // Items are { date: 'YYYY-MM-DD', stage, text, ref } for the record's own rows and
  // { isRoll: true, date, roll } for a roll call that is a row of its own. A record
  // row that names a roll call carries it in .votes. `ref` is whatever the caller
  // needs to find the row again (the DOM node); this function never reads it.
  var COMPACT_MILESTONES = 3;
  var NOT_A_PASSAGE = /\bcloture\b|\bmotions? (?:to|for) (?:proceed|waive|table|recommit|reconsider|commit|adjourn|instruct|discharge)\b|\bon the motion\b|\bon (?:ordering )?the previous question\b|\bquorum\b/i;
  var PASSAGE = /\bon passage\b|\bfinal passage\b|\band pass\b|\bpass the (?:bill|measure|resolution)\b|\bon the (?:bill|joint resolution|concurrent resolution|resolution)\b|\bon agreeing to the (?:conference report|resolution|joint resolution|concurrent resolution)\b|\bconference report\b|\bveto\b|\bon the nomination\b|\bconcur\b/i;
  // A passage or final vote, or an amendment adopted, is a milestone. A cloture
  // vote, a motion to proceed or any procedural vote is not.
  function isMilestoneRoll(r) {
    if (!r || r.procedural === true) return false;
    var q = String(r.question || ''), res = String(r.result || '');
    if (/\band pass\b/i.test(q)) return true;                       // "motion to suspend the rules and pass"
    if (NOT_A_PASSAGE.test(q)) return false;
    if (/\bamendment\b/i.test(q) && /\b(?:agreed to|adopted)\b/i.test(res)) return true;
    return PASSAGE.test(q);
  }
  var NAMES_ROLL = /\b(?:record vote|roll(?:\s*call)?(?:\s*(?:no|number|#)\.?)?)\s*(\d+)/gi;
  function rollNumbersIn(text) {
    var out = [], m;
    NAMES_ROLL.lastIndex = 0;
    while ((m = NAMES_ROLL.exec(String(text || '')))) out.push(String(parseInt(m[1], 10)));
    return out;
  }
  var PASS_STAGE = /\b(?:passed|failed)\b/i;
  function chamberOfStage(stage) {
    var m = /\b(house|senate)\b/i.exec(String(stage || ''));
    return m ? m[1].toLowerCase() : '';
  }
  function dayOf(d) { return String(d || '').slice(0, 10); }
  // Whole days between two YYYY-MM-DD dates (0 when either is missing, so a row
  // with no date is never ruled out by distance alone).
  function daysApart(a, b) {
    var x = Date.parse(dayOf(a) + 'T00:00:00Z'), y = Date.parse(dayOf(b) + 'T00:00:00Z');
    return (x === x && y === y) ? Math.abs(x - y) / 86400000 : 0;
  }
  // Insert `item` into list `rest` by date, after every row of the same or an
  // earlier day (a stable position: record order is kept, a roll call follows the
  // rows of its own day).
  function insertByDate(rest, item) {
    var i = rest.length;
    while (i > 0 && dayOf(rest[i - 1].date) > dayOf(item.date)) i--;
    rest.splice(i, 0, item);
  }
  // groups: [{ head, rest }] in record order. rolls: [{date, chamber, roll, …}].
  // Returns a NEW array of groups; the input rows are the same objects (a row that
  // gains a roll call gets .votes).
  function mergeHistory(groups, rolls) {
    var out = groups.map(function (g) { return { head: g.head, rest: g.rest.slice() }; });
    var sorted = (rolls || []).slice().sort(function (a, b) {
      return dayOf(a.date) < dayOf(b.date) ? -1 : dayOf(a.date) > dayOf(b.date) ? 1 : (parseInt(a.roll, 10) || 0) - (parseInt(b.roll, 10) || 0);
    });
    function allRows() {
      var rows = [];
      out.forEach(function (g) { rows.push(g.head); g.rest.forEach(function (r) { rows.push(r); }); });
      return rows;
    }
    function attach(row, r) { (row.votes = row.votes || []).push(r); }
    sorted.forEach(function (r) {
      var day = dayOf(r.date), num = String(parseInt(r.roll, 10));
      // 1 · the history's own row names this roll call.
      var named = allRows().filter(function (row) {
        if (row.isRoll) return false;
        var ch = chamberOfStage(row.stage);
        if (ch && r.chamber && ch !== r.chamber) return false;
        if (daysApart(row.date, day) > 3) return false;
        return rollNumbersIn(row.text).indexOf(num) !== -1 || rollNumbersIn(row.stage).indexOf(num) !== -1;
      })[0];
      if (named) { attach(named, r); return; }
      var milestone = isMilestoneRoll(r);
      // 2 · a passage vote on the day of a "Passed …" / "Failed …" row IS that row.
      if (milestone) {
        var same = out.map(function (g) { return g.head; }).filter(function (h) {
          var ch = chamberOfStage(h.stage);
          return !h.isRoll && dayOf(h.date) === day && PASS_STAGE.test(String(h.stage || '')) && (!ch || !r.chamber || ch === r.chamber);
        })[0];
        if (same) { attach(same, r); return; }
      }
      // 3 · the group this day belongs to: the last milestone on or before it.
      var gi = -1;
      out.forEach(function (g, i) { if (dayOf(g.head.date) <= day) gi = i; });
      var item = { isRoll: true, date: day, roll: r };
      if (milestone) {
        var at = gi + 1, ng = { head: item, rest: [] };
        if (gi >= 0) {
          var keep = [], move = [];
          out[gi].rest.forEach(function (x) { (dayOf(x.date) > day ? move : keep).push(x); });
          out[gi].rest = keep; ng.rest = move;
        }
        out.splice(at, 0, ng);
      } else if (gi >= 0) {
        insertByDate(out[gi].rest, item);
      } else if (out.length) {
        insertByDate(out[0].rest, item);
      } else {
        out.push({ head: item, rest: [] });
      }
    });
    return out;
  }
  function compactFrom(n) { return n > COMPACT_MILESTONES ? n - COMPACT_MILESTONES : 0; }
  // </merge-history>

  // A milestone among the record's own actions: a stage the record names (introduced,
  // referred, reported, passed, signed, …), or an action whose own words say so. A
  // vehicle prefix ("H.R. 2347 (floor vehicle) — ") is not part of what was done.
  var TL_MILESTONE_STAGE = {
    introduced: 1, referred_committee: 1, reported_committee: 1, passed_house: 1, passed_senate: 1,
    resolving_differences: 1, to_president: 1, enacted: 1, vetoed: 1, veto_overridden: 1, failed: 1
  };
  var TL_MILESTONE_TEXT = /^\s*(?:introduced\b|referred to\b|read twice and referred\b|reported\b|ordered to be reported\b|passed\b|failed\b|became (?:public )?law\b|signed by\b|vetoed\b|presented to\b|veto overridden\b|on motion to suspend the rules and pass\b|on passage\b|amendment\b[^.]*\bagreed to\b)/i;
  function actionIsMilestone(a) {
    if (TL_MILESTONE_STAGE[a.stage]) return true;
    var t = String(a.text || '').replace(/^[^\u2014]{0,60}\u2014\s*/, '');
    return TL_MILESTONE_TEXT.test(t);
  }
  function tlRollOf(rc) {
    return {
      date: dayOf(rc.voteDate), chamber: String(rc.chamber || '').toLowerCase(), roll: rc.rollNumber,
      question: rc.question, result: rc.result, procedural: rc.actionType === 'procedural', rc: rc
    };
  }
  // ── STANCE-DIRECTION COLOURS ON THE TIMELINE ────────────────────────────────
  // Same rule as netlify/lib/bill-timeline-stance.mjs (the /b/ page): a step that
  // moved the measure forward, one that blocked it, or neither; read through the
  // mapped topics' curated sides (supportMeaning). Green = in line with the
  // mapped topic, red = runs against it, gray = no stance either way (including
  // topics that point different ways, a topic mapped to both sides, and bills
  // with no sided topic). Display only: nothing here scores.
  var TL_BLOCKS = [/^vetoed\b/i, /\bfailed\b/i, /\bdied\b/i, /^not passed out of\b/i, /^enacting clause struck\b/i,
    /\breturned by (?:house|senate) committee without\b/i, /^filed without passage\b/i, /\bprocedural vote against\b/i];
  var TL_ADVANCES = [/^veto override passed\b/i, /^veto overridden\b/i, /^passed\b/i, /^both chambers agreed\b/i, /^(?:house|senate) agreed with changes\b/i, /^signed by\b/i,
    /^became law\b/i, /^became public law\b/i, /^confirmed\b/i, /^adopted\b/i, /^agreed to\b/i, /^amendment agreed to\b/i];
  var TL_STAGE_MOTION = { passed_house: 1, passed_senate: 1, passed_both: 1, enacted: 1, signed: 1, confirmed: 1, adopted: 1,
    veto_overridden: 1, failed: -1, vetoed: -1 };
  function tlStepMotion(label, stage) {
    var s = String(label || '').replace(/^.+? — (?=[A-Z])/, '').trim();
    var i;
    if (/^veto override\b/i.test(s) && /\bfailed\b/i.test(s)) return -1;
    for (i = 0; i < TL_BLOCKS.length; i++) if (TL_BLOCKS[i].test(s)) return -1;
    for (i = 0; i < TL_ADVANCES.length; i++) if (TL_ADVANCES[i].test(s)) return 1;
    if (!s && stage && TL_STAGE_MOTION[stage] != null) return TL_STAGE_MOTION[stage];
    if (stage && TL_STAGE_MOTION[stage] != null && !/^(?:introduced|referred|reported)/i.test(s)) return TL_STAGE_MOTION[stage];
    return 0;
  }
  var TL_NO_POLE = {};
  function tlNoSide(k) {
    k = String(k || '');
    // The no-pole list stance-helpers.js publishes; bill.html does not load that
    // file, so the same keys are listed here (kept equal by the stance test).
    var NP = window._PDX_RD_NO_POLE || TL_NO_POLE;
    return (/_balance$/.test(k) && k !== 'gov_balance') || !!NP[k];
  }
  // issues: the panel's mapping rows ({ issueKey, supportMeaning }).
  function tlConsensus(issues) {
    var byKey = {}, s = false, o = false;
    (issues || []).forEach(function (m) {
      if (!m || !m.issueKey || tlNoSide(m.issueKey)) return;
      var d = m.supportMeaning === 'yea_opposes' ? 'o' : m.supportMeaning === 'yea_supports' ? 's' : '';
      if (!d) return;
      (byKey[m.issueKey] || (byKey[m.issueKey] = {}))[d] = true;
    });
    for (var k in byKey) {
      if (byKey[k].s && byKey[k].o) return '';
      if (byKey[k].s) s = true;
      if (byKey[k].o) o = true;
    }
    return s && !o ? 's' : o && !s ? 'o' : '';
  }
  function tlStance(motion, dir) {
    if (!motion) return 'neutral';
    if (dir === undefined || dir === 'bill') return motion > 0 ? 'support' : 'oppose';
    if (dir !== 's' && dir !== 'o') return 'neutral';
    return (dir === 's' ? motion > 0 : motion < 0) ? 'support' : 'oppose';
  }
  var TL_MOTION_WORD = { support: 'Bill moved forward', oppose: 'Bill blocked or failed' };
  function tlStanceAttrs(motion) {
    var st = tlStance(motion, 'bill');
    return { attr: ' data-bd-motion="' + motion + '" data-bd-stance="' + st + '"',
      word: TL_MOTION_WORD[st] ? '<span class="bd-sr">' + TL_MOTION_WORD[st] + '</span>' : '' };
  }
  function tlRollMotion(rc) {
    if (!rc || rc.procedural === true) return 0;
    var q = String(rc.question || ''), res = String(rc.result || '');
    var passed = /\b(?:agreed to|passed|adopted|confirmed|overrid\w*|sustained)\b/i.test(res) && !/\bnot\b/i.test(res);
    var failed = /\b(?:failed|rejected|not agreed to|not passed)\b/i.test(res);
    if (!passed && !failed) return 0;
    if (/\b(?:recommit|table|postpone indefinitely)\b/i.test(q)) return passed ? -1 : 1;
    if (!(/\bveto\b/i.test(q) || /\boverrid/i.test(q) || /\b(?:on passage|pass(?:age)?\b|suspend the rules and pass|agreeing to the (?:resolution|conference report)|concurr?\w* in the (?:senate|house) amendment)\b/i.test(q))) return 0;
    return passed ? 1 : -1;
  }

  function tlRowHtml(it, issues) {
    var rolls = (it.votes || []).map(function (r) { return rollBlockHtml(r.rc, issues); }).join('');
    if (it.isRoll) {
      var rs = tlStanceAttrs(tlRollMotion(it.roll.rc), issues);
      return '<li class="bd-tl-item bd-tl-roll"' + rs.attr + '><span class="bd-tl-dot" aria-hidden="true"></span>' + rs.word +
        '<div class="bd-tl-body"><span class="bd-tl-date">' + esc(fmtDate(it.roll.rc.voteDate, it.roll.rc)) + '</span>' +
        rollBlockHtml(it.roll.rc, issues) + '</div></li>';
    }
    var e = it.ref;
    var ss = tlStanceAttrs(tlStepMotion(e.label, e.stage), issues);
    return '<li class="bd-tl-item" data-bd-tl-step' + ss.attr + '><span class="bd-tl-dot" aria-hidden="true"></span>' + ss.word +
      '<div class="bd-tl-body"><span class="bd-tl-date">' + (e.date ? esc(fmtDate(e.date, e)) : '') + '</span>' +
      '<span class="bd-tl-label">' + (e.url ? '<a href="' + escAttr(e.url) + '" target="_blank" rel="noopener">' + esc(e.label) + '</a>' : esc(e.label)) + '</span>' +
      (e.sub ? '<span class="bd-tl-sub">' + esc(e.sub) + '</span>' : '') + rolls + '</div></li>';
  }
  function tlLabel(steps, votes) {
    return 'Show full timeline (' + steps + ' action' + (steps === 1 ? '' : 's') +
      (votes ? ' \u00b7 ' + votes + ' roll call' + (votes === 1 ? '' : 's') : '') + ')';
  }
  // `out.embedded` is set when the roll calls are rows of this timeline, so the caller
  // leaves the separate roll-call section out (this section answers to its anchor).
  function timelineSection(m, rollcalls, actions, issues, out) {
    var events = [];
    if (actions && actions.length) {
      events = actions.map(function (a) {
        return {
          date: a.actionDate,
          label: (STAGE_LABEL[a.stage] || a.stage) + (a.chamber && a.stage !== 'introduced' && a.stage.indexOf('passed_') !== 0 ? '' : ''),
          sub: a.text || '',
          url: a.source && a.source.url,
          stage: a.stage, text: a.text || '', chamber: a.chamber
        };
      });
    } else {
      if (m.introducedAt) events.push({ date: m.introducedAt, label: 'Introduced', sub: chamberLabel(m.chamber), stage: 'introduced', text: '' });
      if (m.status && ['enacted', 'vetoed', 'failed'].indexOf(m.status) !== -1) {
        events.push({ date: null, label: statusLabel(m.status), sub: 'Final status', stage: m.status, text: '' });
      }
      events.sort(function (a, b) { return (a.date ? new Date(a.date).getTime() : Infinity) - (b.date ? new Date(b.date).getTime() : Infinity); });
    }
    var rcs = (rollcalls || []).filter(function (rc) { return rc && rc.voteDate; });
    // Every roll call must be placeable on a day; if any is undated the votes stay in
    // their own section and this is only the record's actions.
    var embed = rcs.length > 0 && rcs.length === (rollcalls || []).length;
    if (events.length + (embed ? rcs.length : 0) < 2) return '';
    var items = events.map(function (e) { return { date: e.date ? dayOf(e.date) : '9999-12-31', stage: e.label, text: e.text, ref: e }; });
    var base = [];
    items.forEach(function (it, i) {
      if (i === 0 || actionIsMilestone(it.ref) || !base.length) base.push({ head: it, rest: [] });
      else base[base.length - 1].rest.push(it);
    });
    var groups = embed ? mergeHistory(base, rcs.map(tlRollOf)) : base;
    var from = compactFrom(groups.length);
    var folded = 0;
    groups.forEach(function (g) { folded += g.rest.length; });
    var more = from > 0 || folded > 0;
    function groupHtml(g) {
      var h = tlRowHtml(g.head, issues);
      if (!g.rest.length) return h;
      return h + '<li class="bd-tl-foldli"><details class="bd-tl-fold" data-bd-tl-fold><summary>' +
        g.rest.length + ' more action' + (g.rest.length === 1 ? '' : 's') + '</summary>' +
        '<ul class="bd-tl-foldlist">' + g.rest.map(function (r) { return tlRowHtml(r, issues); }).join('') + '</ul></details></li>';
    }
    var early = groups.slice(0, from).map(groupHtml).join('');
    var main = groups.slice(from).map(groupHtml).join('');
    if (out && embed) out.embedded = true;
    return '<section class="bd-sec" data-bd-tl' + (embed ? ' data-bd-anchor="rolls"' : '') + '><h3 class="bd-h">\ud83d\udd52 How it moved</h3>' +
      (early ? '<ul class="bd-tl" data-bd-tl-early>' + early + '</ul>' : '') +
      '<ul class="bd-tl" data-compass-target="bill-timeline">' + main + '</ul>' +
      (more ? '<details class="bd-tl-all" data-bd-tl-all><summary>' + esc(tlLabel(events.length, embed ? rcs.length : 0)) + '</summary></details>' : '') +
      '</section>';
  }
  // "Show full timeline" opens every fold under it and retitles itself, the same way
  // the /b/ page's control does. The toggle event does not bubble, so: capture.
  if (typeof document !== 'undefined' && document.addEventListener && !window.__pdxBdTlToggle) {
    window.__pdxBdTlToggle = true;
    document.addEventListener('click', function (e) {
      var t = e.target && e.target.closest && e.target.closest('details.bd-lh-sum, details.pdx-bill-iss-s');
      if (!t || t.hasAttribute('data-expandable')) return;
      if (e.target.closest && e.target.closest('summary')) e.preventDefault();
    }, true);
    document.addEventListener('toggle', function (e) {
      var d = e.target;
      if (!d || !d.hasAttribute || !d.hasAttribute('data-bd-tl-all')) return;
      var sec = d.closest ? d.closest('[data-bd-tl]') : null;
      if (!sec) return;
      var open = !!d.open;
      var folds = sec.querySelectorAll('[data-bd-tl-fold]');
      for (var i = 0; i < folds.length; i++) { if (open) folds[i].setAttribute('open', ''); else folds[i].removeAttribute('open'); }
      var sum = d.querySelector('summary');
      if (sum) sum.textContent = open ? 'Show milestones only'
        : tlLabel(sec.querySelectorAll('[data-bd-tl-step]').length, sec.querySelectorAll('[data-bd-rc]').length);
    }, true);
  }

  // NO WEIGHTS ON PROVISIONS (Dec 13, 2026). Every Supports or Opposes side on a
  // bill counts the same, so a provision row shows no weight, level or "minor /
  // major" label. It only says when a row is not scored: struck before passage,
  // or a tag with no side.
  function provisionWeightLine(p) {
    if (!p) return '';
    if (p.removed) {
      return '<div class="bd-prov-weight" data-bd-prov-weight="removed">Removed before passage · not scored</div>';
    }
    if (p.tagOnly === true || p.weightLevel === 0) {
      return '<div class="bd-prov-weight" data-bd-prov-weight="tag">Tag only · no side, not scored</div>';
    }
    return '';
  }

  // Named omnibus provisions (vr_measure_provisions) — one level finer than the
  // component issues, each with which way the act cuts and a source.
  function provisionsSection(m, provisions) {
    if (!provisions || !provisions.length) return '';
    var rows = provisions.map(function (p) {
      var opposes = p.supportMeaning === 'yea_opposes';
      // A removed provision was struck before passage: no side, never scored.
      var eff = p.removed ? '' : effectChip(m, opposes);
      var tag = p.issueKey ? '<span class="bd-prov-tag">' + esc(issueLabel(p.issueKey)) + '</span>' : '';
      var src = (p.source && p.source.url) ? '<a class="bd-src" href="' + escAttr(p.source.url) + '" target="_blank" rel="noopener">🔗 source</a>' : '';
      return '<div class="bd-omni-row">' +
        '<div class="bd-omni-head"><span class="bd-omni-issue">' + esc(p.label) + '</span>' + tag + eff + '</div>' +
        (p.description ? '<div class="bd-omni-why">' + esc(p.description) + ' ' + src + '</div>' : (src ? '<div class="bd-omni-why">' + src + '</div>' : '')) +
        provisionWeightLine(p) +
      '</div>';
    }).join('');
    return '<section class="bd-sec"><h3 class="bd-h">🧩 Key provisions</h3>' +
      '<p class="bd-lead">' + esc(isExecutiveAct(m)
        ? 'The named pieces bundled into this measure, and which way it cuts on each as issued.'
        : 'The named pieces bundled into this measure, and which way a Yea cuts on each.') + '</p>' + rows + '</section>';
  }

  // Distributional Impact Ledger ("Who It Affects"). Fully delegated to the standalone
  // PDXImpactLedger module so the neutral cohort bar / reasons / evidence badges live in
  // one place and can be reused elsewhere. Degrades to nothing when the module or the
  // sourced data is absent — this panel never fabricates an impact.
  function impactLedgerSection(data) {
    try {
      var il = G('PDXImpactLedger');
      if (il && typeof il.renderHTML === 'function') return il.renderHTML(data) || '';
    } catch (e) {}
    return '';
  }

  function relatedSection(m, issues) {
    var parts = [];
    // Link back into the central discovery hub: searching the bill number in the
    // All-Seeing Eye surfaces this bill alongside every related politician, issue and
    // Spotlight in one place. Always available (a bill always has a number).
    if (m && m.number) {
      parts.push('<div class="bd-rel-group"><div class="bd-rel-lab">Find everything connected</div>' +
        '<button type="button" class="bd-btn bd-eye" data-eye="' + escAttr(m.number) + '">🔍 Search this in the All-Seeing Eye</button></div>');
    }
    // Explore-these-issues jump chips + a link back into the Legislation library.
    // EVERY MAPPED TOPIC GETS A CHIP. This list used to be cut at eight, which on a
    // reconciliation vehicle silently deleted the tail of the act from the one place
    // a reader could jump into those topics — and, because the list arrived
    // primary-first, the eight that survived were the eight the curation had already
    // called the important ones. It is enumerated in the same Big Picture order the
    // ledger above uses, and the library button follows the first row of THAT order
    // rather than reaching past it for a primary flag.
    if (issues && issues.length) {
      var ordered = bigPictureOrder(issues);
      var leadKey = (ordered[0] || {}).issueKey || '';
      var chips = ordered.map(function (it) {
        var sk = icSkin(it.issueKey);
        return '<button type="button" class="bd-person bd-issuejump' + sk.cls + '"' + icAttr(sk) + ' data-issue="' + escAttr(it.issueKey) + '">' +
          '<span class="bd-person-name">🔎 ' + esc(issueLabel(it.issueKey)) + '</span>' +
          '<span class="bd-person-role">Issue spotlight</span></button>';
      }).join('');
      parts.push('<div class="bd-rel-group"><div class="bd-rel-lab">Explore these issues</div><div class="bd-people">' + chips + '</div>' +
        (leadKey ? '<button type="button" class="bd-btn bd-legis" data-legis="' + escAttr(leadKey) + '">🏛️ Browse related bills in the Legislation library</button>' : '') +
      '</div>');
    }
    // Issue Spotlights tied to any of this bill's component issues (when available).
    try {
      var sp = G('PDXSpotlight');
      if (sp && typeof sp.forIssueKey === 'function') {
        var seen = {}, spots = [];
        (issues || []).forEach(function (it) {
          (sp.forIssueKey(it.issueKey) || []).forEach(function (s) {
            if (s && s.slug && !seen[s.slug]) { seen[s.slug] = 1; spots.push(s); }
          });
        });
        if (spots.length) {
          parts.push('<div class="bd-rel-group"><div class="bd-rel-lab">Issue Spotlights</div><div class="bd-people">' +
            spots.slice(0, 6).map(function (s) {
              return '<button type="button" class="bd-person bd-spot" data-slug="' + escAttr(s.slug) + '">' +
                '<span class="bd-person-name">📌 ' + esc(s.title || s.slug) + '</span>' +
                (s.place ? '<span class="bd-person-role">' + esc(s.place) + '</span>' : '') + '</button>';
            }).join('') + '</div></div>');
        }
      }
    } catch (e) {}
    // Sunlight Governance cross-link, only when this act is mapped to Corporate
    // Accountability, Lower Prescription Drug Prices or Drug & Vaccine Liability.
    // A plain anchor to /sunlight (the canonical address), so it navigates normally.
    try {
      var SUNLIGHT_KEYS = { econ_corp_account: 1, health_drug_prices: 1, pharma_liability: 1 };
      var sunHit = (issues || []).some(function (it) { return it && SUNLIGHT_KEYS[it.issueKey]; });
      if (sunHit) {
        parts.push('<div class="bd-rel-group" data-pdx-sunlight-crosslink="1"><div class="bd-rel-lab">Follow the money in the open</div>' +
          '<a class="bd-btn bd-sunlight" href="/sunlight" data-pdx-sunlight-link style="display:inline-flex;align-items:center;gap:.35rem;text-decoration:none;border-color:rgba(245,200,66,.45);color:#f5d77a;">☀️ Sunlight Governance →</a>' +
          '<p class="bd-empty" style="margin:.35rem 0 0;">Public ledgers of costs, profits and contracts for companies people cannot opt out of.</p></div>');
      }
    } catch (e) {}
    if (!parts.length) return '';
    return '<section class="bd-sec"><h3 class="bd-h">🔗 Related &amp; explore</h3>' + parts.join('') + '</section>';
  }

  // The reader's slice of one roll call. Same shape as the other list filters: the state
  // lives on the list as an attribute, the stylesheet does the hiding, and no row is
  // removed from the DOM — so clearing the filter is free and nothing on this face
  // is ever counted from what is currently on screen.
  function setRollView(btn) {
    var drop = btn.closest ? btn.closest('.bd-rollbody') : null;
    if (!drop) return;
    var view = btn.getAttribute('data-bd-roll-set') || 'all';
    var list = drop.querySelector('.bd-votes');
    if (list) list.setAttribute('data-bd-roll-view', view);
    var btns = drop.querySelectorAll('[data-bd-roll-set]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', String(btns[i].getAttribute('data-bd-roll-set') === view));
    }
  }

  // Find a name in a roll call. A plain case-insensitive substring match against
  // the name we print, marking the rows that do not match — never deleting them,
  // and never claiming a count. An empty box means no search, so every row comes
  // back; a search that matches nothing says so rather than showing a blank list.
  function findInRoll(box) {
    var body = box.closest ? box.closest('.bd-rollbody') : null;
    if (!body) return;
    var q = String(box.value || '').trim().toLowerCase();
    var rows = body.querySelectorAll('.bd-vote-row');
    var hit = 0;
    for (var i = 0; i < rows.length; i++) {
      var nm = rows[i].querySelector('.bd-vote-name');
      var txt = (nm && (nm.textContent || '')).toLowerCase();
      var show = !q || txt.indexOf(q) !== -1;
      rows[i].classList.toggle('bd-vhide', !show);
      if (show) hit++;
    }
    var note = body.querySelector('.bd-rf-none');
    if (note) note.textContent = (q && !hit) ? 'No name on this roll call contains “' + box.value + '”.' : '';
  }

  // Open the Issue View / Spotlight for an issue key (with graceful fallbacks).
  // A VOTE CHIP IS A DESTINATION, NOT A DISCLOSURE. Tapping a chip moves the reader
  // to that roll call in the roll-call section: an in-panel scroll rather than a new
  // view, because the roll call is already on this face — there is nothing to load
  // and nothing to close. If the anchor is not on screen (a payload with no roll
  // calls, a body the panel has not filled yet) nothing happens, which is the honest
  // outcome.
  //   THE NAMES STAY SHUT. The strip this replaced was labelled "See who voted", so
  // its jump also sprang the drawer, and a reader who tapped a tally got two hundred
  // rows unfolding under them. The chip is labelled with a tally and delivers a
  // tally; opening the names is a second, deliberate tap on a door that says so.
  // That is why openRollDrop is gone rather than merely uncalled — a helper whose
  // only purpose was to open a drawer nobody asked to open is not a fallback.
  function gotoSection(name, btn) {
    try {
      var host = document.getElementById('pdx-bd-scroll');
      var t = host && host.querySelector ? host.querySelector('[data-bd-anchor="' + name + '"]') : null;
      if (!t) return;
      // Scoped to the chip's OWN roll call when it names one, so a measure with a
      // House and a Senate vote lands on the one the reader tapped rather than at
      // the top of a section holding both.
      var rcid = btn && btn.getAttribute ? btn.getAttribute('data-bd-roll') : null;
      var scope = null;
      if (rcid && t.querySelector) scope = t.querySelector('[data-bd-rc="' + rcid + '"]');
      var target = scope || t;
      // A roll call inside the history may sit in a closed fold, or in the earlier part
      // of a timeline that shows three milestones: open what it is inside first.
      if (scope) {
        var n = scope.parentNode;
        while (n && n !== t && n !== host) {
          if (n.tagName === 'DETAILS') n.setAttribute('open', '');
          n = n.parentNode;
        }
        var all = t.querySelector ? t.querySelector('[data-bd-tl-all]') : null;
        if (all && scope.closest && scope.closest('[data-bd-tl-early],[data-bd-tl-fold]')) all.setAttribute('open', '');
      }
      if (target.scrollIntoView) target.scrollIntoView({ block: 'start', behavior: 'smooth' });
      var h = target.querySelector ? (target.querySelector('.bd-rc-q') || target.querySelector('.bd-h')) : null;
      if (!h && t.querySelector) h = t.querySelector('.bd-h');
      if (h && h.focus) { h.setAttribute('tabindex', '-1'); h.focus(); }
    } catch (e) {}
  }

  // THE TOPIC CHIP'S DESTINATION IS THE ISSUE, NOT A MEMBER.
  // This used to hand the key straight to PDXIssueView, the league table of
  // PEOPLE - so a reader who tapped a topic on an ACT was answered with a sorted
  // list of politicians, and, when the key had no curated core of its own, with
  // whichever unrelated core that overlay widened it into. /issue/<key>
  // (PDXIssuePage) is the page that answers the question the chip asks: which
  // acts in the archive actually moved this issue. The old overlay stays as the
  // fallback for a boot without the page module, and the library after it.
  function openIssue(key) {
    if (!key) return;
    // THE PANEL STAYS UNDER THE ISSUE PAGE. The issue page sits above this
    // overlay and pushes /issue/<key>; closing it (X, backdrop, Back) gives
    // the bar back to this bill's /b/ address. Closing the panel here used to
    // leave that /b/ address over the bare homepage, so any close of the issue
    // page dropped the reader on the front page with a stale search box open
    // instead of back on the bill they came from.
    try {
      var IP = window.PDXIssuePage;
      if (IP && typeof IP.has === 'function' && IP.has(key) && IP.open(key)) return;
    } catch (e0) {}
    try { if (window.PDXIssueView && window.PDXIssueView.open) { close(); window.PDXIssueView.open(key); return; } } catch (e) {}
    try { if (window.PDXDigitalLibrary && window.PDXDigitalLibrary.focus) { close(); window.PDXDigitalLibrary.focus({ mode: 'library', issue: key }); return; } } catch (e) {}
    // No in-page issue surface (the /b/ document): the Issue File is the door.
    try { location.href = '/i/' + encodeURIComponent(key); } catch (e) {}
  }
  // Jump into the Legislation library filtered by an issue.
  function browseLegislation(key) {
    try { if (window.PDXDigitalLibrary && window.PDXDigitalLibrary.focus) { close(); window.PDXDigitalLibrary.focus({ mode: 'legislation', issue: key || '' }); return; } } catch (e) {}
  }

  // ── render ──────────────────────────────────────────────────────────────────
  // A compact "at a glance" strip of stat chips under the header — the shape of the
  // bill in one scannable row (how many issues it bundles, how much of a record it
  // has, where it stands). Purely presentational; everything is data already loaded.
  // ── THE LETTERHEAD ──────────────────────────────────────────────────────────
  // ONE ARCHIVE, THREE FACES. A person file opens with a brief: identity, one
  // teaching line, then doors. An issue face opens the same way. This is that same
  // opening for the third face — the measure — built from the payload this panel
  // already fetches. No second mapping engine, no new ingest, no LLM chapter: every
  // fact below is a row we hold, and every door leads to a face that already exists.
  //
  // The census, in the order a reader needs it:
  //   1. WHAT IT DID TO THE ARCHIVE — the teaching line. A measure gets one
  //      recorded vote, and that single Yea or Nay lands in full on every topic the
  //      act was mapped to. That is the whole doctrine of this panel in a sentence,
  //      so it is printed at the top rather than left to be inferred from a ledger
  //      further down.
  //   2. THE TOPIC TALLY — how many topics, how many were the bill's subject, how
  //      many rode inside. Subject and rode-inside are a LABEL on the bill so
  //      stowaways stay visible. They are not weights: the counts sit on one line
  //      and neither is drawn as the bigger number.
  //   3. THE CHIPS — one per mapped key, every one of them a door. A chip that
  //      cannot be tapped is a dead label, and a dead label is how a rider quietly
  //      stops counting. Each chip is paired with the shipped ⓘ scope control so a
  //      reader can ask what the key covers without leaving the page.
  //   4. THE VOTE CHIPS — one line per roll call: chamber, day, outcome, margin,
  //      how many were not on the roll. No party column, no party breakdown, no
  //      percentage anywhere on this face. Each chip taps through to that roll call
  //      in the roll-call section, which is the only place the motion title, the
  //      clerk's link and the names belong.
  //      The four-slot Yea / Nay / Present / Did not vote strip that used to sit
  //      here is gone: it was the roll-call section's tally, printed a screen early
  //      and a second time, and the section still prints all four.
  // Where the record is thin the letterhead says which fact is missing. It never
  // fills a gap with a guess and never hides the gap to look complete.

  // ── ONE SUMMARY FIELD, TWO PLACES, NEVER BOTH ───────────────────────────────
  // THE HOLE THIS CLOSES. A sheet used to open on a title and a link and nothing
  // else: "Delivering Emergency Price Relief for American Families and Defeating
  // the Cost-of-Living Crisis" is what a memorandum is CALLED, and a reader who
  // takes it as a description has been handed a slogan as a finding. The archive
  // already holds a description for a measure — vr_measures.summary, filled by the
  // BILLSTATUS/CRS text through db/vr-measure-identity.json for floor bills and by
  // a curator who read the official text for an executive instrument. It was being
  // rendered only as a footnote in a closed fold below the census, which is where
  // a reader looks last. It now leads the identity block, above the topic chips,
  // where the question "what does this text do" is actually asked.
  //   THERE IS STILL ONE FIELD. This is not a second census: the fold and the
  // identity row read the same column, and exactly one of them prints it. Where
  // the description is short enough to read as a list of levers it goes up; where
  // it is the ingested section-by-section wall of an omnibus it stays folded,
  // verbatim, because promoting 2,600 characters into the identity block would
  // bury the five facts the block exists to state. identSummary() is the one place
  // that decides, and foldSection() asks it rather than deciding again.
  //   AND NOTHING IS GENERATED. No summary is ever derived from the title: a
  // measure whose only description is a restatement of its own name is treated as
  // having none, so the locked empty line prints instead of a title wearing a
  // summary's label. What the archive does not hold, this face does not say.
  // The gate is about SHAPE, not about taste: a lever list for a real instrument
  // runs to a paragraph (the two seeded here are 1,004 and 1,191 characters), and
  // the ingested description of an omnibus runs to two or three thousand. 1,400 is
  // above the first and below the second, so the block keeps what reads as a
  // summary and the fold keeps what reads as a chapter.
  var IDENT_SUMMARY_MAX = 1400;
  function flatText(t) { return String(t == null ? '' : t).replace(/\s+/g, ' ').trim().toLowerCase(); }
  // WHAT THE ARCHIVE HOLDS AS A DESCRIPTION, or '' if it holds none. A field whose
  // whole content is the measure's own name is none: somewhere upstream a title was
  // copied into a description column, and printing it under the heading "Summary"
  // would make this face assert that the name explains the text. Read as empty, so
  // the locked gap line prints and neither surface repeats the title.
  function descriptionOf(m) {
    var s = (m && m.summary != null) ? String(m.summary).trim() : '';
    if (!s) return '';
    var f = flatText(s);
    if (f === flatText(m && m.title) || f === flatText(officialTitleOf(m)) || f === flatText(m && m.shortTitle)) return '';
    return s;
  }
  // The description as it will read in the identity block, or '' when the block is
  // not its place — the ingested section-by-section text of an omnibus is longer
  // than any identity row should be and stays in the fold below.
  function identSummary(m) {
    var s = descriptionOf(m);
    return (s && s.length <= IDENT_SUMMARY_MAX) ? s : '';
  }

  // Official CRS summaries for People's Mandate bills, when the archive's own
  // summary field is empty. This is not a rewrite of the title: it is the CRS
  // text already published on Congress.gov, HTML stripped, trimmed only for
  // display (a short blurb, with "Read more" for the rest). A bill with no CRS
  // summary keeps the locked gap line.
  var _crsFile = null;
  var _crsLoading = null;
  function crsBag() {
    if (_crsFile && _crsFile.bills) return _crsFile.bills;
    var w = G('PDX_CRS_SUMMARIES');
    if (w && w.bills) return w.bills;
    if (w && typeof w === 'object') return w;
    return null;
  }
  function crsKeyOf(m) {
    var sit = '';
    if (m) {
      if (m.congress != null && String(m.congress).trim() !== '') sit = String(m.congress).trim();
      else if (m.sitting != null) sit = String(m.sitting).trim();
    }
    var num = String((m && m.number) || '').replace(/\s+/g, ' ').trim();
    if (!/^\d{2,3}$/.test(sit) || !num) return '';
    return sit + '|' + num;
  }
  function crsRecord(m) {
    var bag = crsBag();
    var k = crsKeyOf(m);
    return (bag && k && bag[k]) || null;
  }
  function crsDay(iso) {
    var x = /^(\d{4})-(\d{2})-(\d{2})/.exec((iso && window.PDXOfficialDate.day(iso, {})) || iso || '');
    if (!x) return '';
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months[+x[2] - 1] + ' ' + (+x[3]) + ', ' + x[1];
  }
  function crsSourceLabel(rec) {
    var bits = ['CRS summary'];
    if (rec && rec.actionDesc) bits.push(String(rec.actionDesc));
    var d = rec ? crsDay(rec.actionDate) : '';
    if (d) bits.push(d);
    return bits.join(' \u00b7 ');
  }
  function crsCite(rec) {
    var label = crsSourceLabel(rec);
    var href = rec && rec.url;
    return href
      ? '<a class="bd-ident-text" href="' + escAttr(href) + '" target="_blank" rel="noopener">' + esc(label) + ' \u2197</a>'
      : esc(label);
  }
  function crsBodyHtml(rec) {
    var blurb = String((rec && rec.blurb) || '').trim();
    if (!blurb) return '';
    var more = String((rec && rec.more) || '').trim();
    return '<span class="bd-ident-sum">' + esc(blurb) + '</span>' +
      (more ? '<details class="bd-crs-more"><summary>Read more</summary><p class="bd-crs-more-body">' + esc(more) + '</p></details>' : '') +
      '<span class="bd-ident-cite">Read from ' + crsCite(rec) + '</span>';
  }
  function crsIdentRow(rec) {
    return '<div class="bd-ident-fact bd-ident-sumfact" data-bd-crs-row><dt class="bd-ident-k">Summary</dt>' +
      '<dd class="bd-ident-v">' + crsBodyHtml(rec) + '</dd></div>';
  }
  function loadCrs() {
    if (crsBag()) return Promise.resolve(crsBag());
    if (_crsLoading) return _crsLoading;
    if (typeof fetch !== 'function') return Promise.resolve(null);
    _crsLoading = fetch('/crs-bill-summaries.json').then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (j) {
      if (j && j.bills) _crsFile = j;
      _crsLoading = null;
      return crsBag();
    }).catch(function () { _crsLoading = null; return null; });
    return _crsLoading;
  }
  function fillCrsSlots() {
    var rec = crsRecord(_current);
    if (!rec || !rec.blurb) return;
    var root = document.getElementById('pdx-bd-overlay') || document;
    if (!root.querySelector) return;
    var slot = root.querySelector('[data-bd-crs-slot]');
    if (slot) slot.outerHTML = crsIdentRow(rec);
    var lite = root.querySelector('[data-bd-crs-lite-slot]');
    if (lite) lite.outerHTML = '<div class="bd-summary" data-bd-crs-row>' + crsBodyHtml(rec) + '</div>';
  }

  // ── IDENTITY SITS WITH THE TITLE ────────────────────────────────────────────
  // Which act is this? Number, official title, chamber and sitting, the dates we
  // hold, and the document the mapping was read from. Those five facts answer one
  // question, and a reader asks it before any other — so they are printed with the
  // title row and nowhere else on the face.
  //   They used to be spread across three places: a chamber-and-sitting line under
  // the title, a text link under the buttons, an identity table under the vote
  // strips, and the official title inside a fold. A reader who wanted to know what
  // they were looking at had to assemble it from four positions, and the page said
  // "House · 119th Congress" twice on the way. One block now, at the top.
  //   The official title is a sentence of legislative prose and is printed as one,
  // not squeezed into a cell — but it is identity, so it is here rather than folded
  // away, and it is only printed when it differs from the title we already show.
  function identityFacts(m, data) {
    var rows = [];
    rows.push(['Number', m.number || 'Not numbered in the record']);
    var official = officialTitleOf(m);
    if (official && official !== (m.title || '')) rows.push(['Official title', official]);
    var sit = sittingLabel(m);
    var where = [chamberLabel(m.chamber), sit].filter(Boolean).join(' \u00b7 ');
    if (where) rows.push([sit && chamberLabel(m.chamber) ? 'Chamber &amp; session' : 'Chamber', where]);
    var when = [];
    if (m.introducedAt) when.push('Introduced ' + fmtDate(m.introducedAt, m));
    // A BILL THAT PASSED TWO CHAMBERS HAS TWO FLOOR DATES. This line used to print
    // one: "Voted Mar 12, 2026", the latest roll call we hold. On a measure the
    // House passed in June and the Senate in March that is not a summary, it is a
    // deletion — the reader is told a date the bill was "voted" and cannot tell
    // from it that the other chamber ever voted at all, or which of the two the
    // date belongs to. Both dates now, labelled by chamber, in chamber order:
    // "Introduced Dec 10, 2025 · House Jun 23 · Senate Mar 12".
    //   A single-chamber measure prints its one chamber the same way. Only when we
    // hold a roll call whose chamber or date we cannot name does the line fall back
    // to the undated-by-chamber form, because "Voted" with no chamber is still true.
    var floor = chamberDates(data && data.rollcalls);
    if (floor.length) when = when.concat(floor);
    else {
      var dd = decidedDate(data && data.rollcalls);
      if (dd) when.push('Voted ' + fmtDate(dd, (data.rollcalls || []).find(function (rc) { return rc && String(rc.voteDate || "") === dd; }) || m));
    }
    rows.push(['Date', when.length ? when.join(' \u00b7 ') : 'No date is on file for this measure yet.']);
    var out = rows.map(function (r) {
      return '<div class="bd-ident-fact"><dt class="bd-ident-k">' + r[0] + '</dt>' +
        '<dd class="bd-ident-v">' + esc(r[1]) + '</dd></div>';
    }).join('');
    var txt = officialText(m);
    out += '<div class="bd-ident-fact"><dt class="bd-ident-k">Text</dt><dd class="bd-ident-v">' +
      (txt
        ? '<a class="bd-ident-text" href="' + escAttr(txt.url) + '" target="_blank" rel="noopener">\ud83d\udd17 ' + esc(txt.label) + ' \u2197</a>'
        : '<span class="bd-ident-gap">No link to the official text is on file for this measure yet.</span>') +
      '</dd></div>';
    // ── WHAT THE TEXT DOES, AND WHERE THAT READING CAME FROM ────────────────
    // The description prints here, immediately under the link it was read from and
    // above the topic chips, because a chip is a mapping and a mapping only means
    // something once a reader knows what was mapped. It is printed VERBATIM: this
    // face never trims, re-orders or re-words a description, so what a reader sees
    // is what a curator wrote and what a citation can be checked against.
    //   THE CITATION TRAVELS WITH THE PROSE. A plain-language summary is a reading
    // of a document, and a reading with no document beside it is just an assertion
    // in a nicer font — so the official URL is repeated in this row rather than
    // left three rows up. Where we hold no link the prose still prints and no
    // citation is faked; the Text row above has already named that absence.
    //   AND WHERE THE PLAIN-LANGUAGE SUMMARY ISN'T. With nothing on file the reader
    // is looking at a title and a link and has no way to know which of the two the
    // archive thinks is the description, so the gap is named in its place. Nothing
    // is generated to fill it. A title is what an act is called, not what its text
    // does, and rewriting one into the other would put words in the record's mouth.
    // The line stays until a curator writes a real summary.
    var isum = identSummary(m);
    if (isum) {
      out += '<div class="bd-ident-fact bd-ident-sumfact"><dt class="bd-ident-k">Summary</dt>' +
        '<dd class="bd-ident-v"><span class="bd-ident-sum">' + esc(isum) + '</span>' +
        (txt
          // The citation names the RECORD, not the stage of the text: "Read from
          // Federal Register" is a place a reader can go, where the Text row's own
          // "as issued" is a description of which printing was read and reads as a
          // fragment when a verb is put in front of it.
          ? '<span class="bd-ident-cite">Read from ' +
            '<a class="bd-ident-text" href="' + escAttr(txt.url) + '" target="_blank" rel="noopener">' +
            esc((m && m.source && m.source.label) || txt.label) + ' \u2197</a></span>'
          : '') +
        '</dd></div>';
    } else if (!descriptionOf(m)) {
      // Prefer the official CRS blurb when the archive field is empty. This is
      // still not generated from the title. A bill CRS has not written up keeps
      // the gap line (and may be filled in once /crs-bill-summaries.json loads).
      var crs = crsRecord(m);
      if (crs && crs.blurb) out += crsIdentRow(crs);
      else out += '<div class="bd-ident-fact" data-bd-crs-slot><dt class="bd-ident-k">Summary</dt>' +
        '<dd class="bd-ident-v"><span class="bd-ident-gap">No plain-language summary on file yet</span></dd></div>';
    }
    return '<dl class="bd-ident">' + out + '</dl>';
  }

  // ── ONE PLAIN LINE UNDER EACH TOPIC ─────────────────────────────────────────
  // Under each topic in the "N topics mapped" list: what this bill does on it, as
  // one line. Taken word for word from the ledger's provisions[].plain (shipped
  // on bill-official.json as `plains`, keyed by issue), in the ledger's order.
  // The mapped row's rationale is a fallback only, and only when it does not
  // judge ("cut against", "undermine", "helps", "hurts"). A topic with no usable
  // sentence gets NO line. Nothing is composed, scored, mapped or ranked.
  // netlify/lib/bill-topic-line.ts runs the same rules for the /b/ page;
  // scripts/test-bill-history-rolls.mjs runs both over every ledger provision
  // and rationale and fails on any difference.
  // <topic-line>
  var TOPIC_LINE_MAX = 150;
  var TL_ABBREV_TAIL = /(?:^|[\s(\[]|\.)(?:[A-Za-z]|Sec|Secs|No|Nos|Art|Res|Amdt|Amdts|Div|Doc|Ch|Pt|Cl|Stat|Pub|Cong|Rep|Reps|Sen|Sens|Fed|Reg|Regs|Cir|Ed|Dept|Govt|Comm|Subpt|vol|pp|al|etc|approx|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|Mr|Mrs|Ms|Dr|St)$/;
  function topicSentences(txt) {
    var out = [], start = 0;
    txt = String(txt || '');
    for (var i = 0; i < txt.length; i++) {
      var c = txt.charAt(i);
      if (c !== '.' && c !== '!' && c !== '?') continue;
      var j = i;
      while (j + 1 < txt.length && '"\')]”’'.indexOf(txt.charAt(j + 1)) !== -1) j++;
      if (!/^\s+[A-Z(“"`]/.test(txt.slice(j + 1))) continue;
      if (c === '.' && TL_ABBREV_TAIL.test(txt.slice(start, i))) continue;
      out.push(txt.slice(start, j + 1));
      start = j + 1;
    }
    if (start < txt.length) out.push(txt.slice(start));
    return out.map(function (t) { return t.trim(); }).filter(Boolean);
  }
  var TOPIC_SKIP_START = /^\s*(?:chip|scope|precedent|split row|contested|read as|note|secondary|primary|internal|advanced\s*=|supporters|the key'?s)\b/i;
  var TOPIC_SKIP_ANY = /\bsee claims?\b|\byea_\w+|\b[a-z]{3,}_[a-z][a-z_]*\b|\b(?:this|the|that) (?:row|key|chip|axis)\b|\brows? (?:above|below)\b|\bscope\b|\bweight/i;
  var TOPIC_XREF = /\s*\((?:see|cf\.?)\s[^)]*\)/gi;
  var TOPIC_SECTION_PAREN = /\s*\(\s*(?:secs?\.?\s*)?\d{2,5}(?:\s*[-–—]\s*\d{2,5})?(?:\s*(?:,|;|\/|and|or|&)\s*(?:secs?\.?\s*)?\d{2,5}(?:\s*[-–—]\s*\d{2,5})?)*(?:,?\s*(?:and\s+)?(?:secs?\.?\s*)?\d{2,5})*(?:,?\s*(?:in the substitute|substitute only))?\.?\s*\)/gi;
  var TOPIC_JUDGING = /\b(?:cut against|cuts against|cutting against|undermine[sd]?|undermining|helps|helping|hurts?|hurting|harms?|harming|weakens?|weakening|threatens?|threatening|rolls back|runs against|runs with)\b/i;
  var TOPICISH_OPEN = /^(?:who\b|whether\b|what (?:a|the)\b|how (?:long|much)\b|a middle-ground\b|making lower\b|preparing for\b|public investment in\b|government-to-government\b|keep public lands\b|(?:states|declares|finds|provides|clarifies|confirms|reaffirms) that\b)/i;
  var TOPIC_LEAD_IN = /^(?:the bill |this (?:act|measure|section) |sec(?:tion)?\.?\s*[\d.]+\s+|in the substitute,?\s+)/i;
  var ACTION_VERB = /^(?:shorten(?:s|ed)?|require(?:s|d)?|bars?|barred|fund(?:s|ed)?|repeal(?:s|ed)?|sets?|set\b|extend(?:s|ed)?|exempt(?:s|ed)?|lets?|let\b|create(?:s|d)?|authorize(?:s|d)?|authorise(?:s|d)?|limit(?:s|ed)?|cuts?|cut\b|replace(?:s|d)?|treat(?:s|ed)?|redefine(?:s|d)?|narrow(?:s|ed)?|direct(?:s|ed)?|prohibit(?:s|ed)?|amend(?:s|ed)?|adds?|added|remove(?:s|d)?|waive(?:s|d)?|assign(?:s|ed)?|grant(?:s|ed)?|appropriate(?:s|d)?|establish(?:es|ed)?|impose(?:s|d)?|caps?|capped|raise(?:s|d)?|lower(?:s|ed)?|increase(?:s|d)?|reduce(?:s|d)?|transfer(?:s|ed)?|terminate(?:s|d)?|sunsets?|strike(?:s|d)?|insert(?:s|ed)?|revise(?:s|d)?|expand(?:s|ed)?|widen(?:s|ed)?|tighten(?:s|ed)?|accelerate(?:s|d)?|delay(?:s|ed)?|block(?:s|ed)?|bans?|banned|forbid(?:s|den)?|allow(?:s|ed)?|makes?|made|keep(?:s)?|kept|drop(?:s|ped)?|open(?:s|ed)?|close(?:s|d)?|move(?:s|d)?|build(?:s|ed)?|ends?|ended|stop(?:s|ped)?|rename(?:s|d)?|consolidate(?:s|d)?|merge(?:s|d)?|shift(?:s|ed)?|gives?|gave|takes?|took|withhold(?:s)?|withheld|den(?:y|ies|ied)|enable(?:s|d)?|eased|loosened|eliminated|phased|reauthorized|funded|created|has|have|had|changes?|changed|excludes?|excluded)\b/i;
  function tidyTopicLine(raw, max) {
    max = max == null ? 0 : max;
    var t = String(raw == null ? '' : raw).replace(/\s+/g, ' ').replace(TOPIC_XREF, '').replace(TOPIC_SECTION_PAREN, '').replace(/\s+/g, ' ').replace(/\s+([.,;:])/g, '$1').trim();
    if (!t) return '';
    if (!max || t.length <= max) return t;
    var cut = t.slice(0, max).replace(/\s+\S*$/, '').replace(/[\s,;:(\-–—]+$/, '');
    return cut ? cut + '…' : '';
  }
  function foldTopic(s) {
    return String(s || '').toLowerCase().replace(/[\u2018\u2019\u201c\u201d]/g, "'").replace(/[^a-z0-9\s]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function topicWords(s) { return foldTopic(s).split(' ').filter(function (w) { return w.length >= 4; }); }
  function overlapsIssueCopy(line, copy) {
    var a = foldTopic(String(line == null ? '' : line)), b = foldTopic(String(copy == null ? '' : copy));
    if (!a || !b) return false;
    if (a === b) return true;
    if (a.length >= 40 && b.length >= 40 && (a.indexOf(b) !== -1 || b.indexOf(a) !== -1)) return true;
    var wa = topicWords(a), wb = topicWords(b);
    if (wa.length < 5 || wb.length < 5) return false;
    var sb = {}, i, inter = 0;
    for (i = 0; i < wb.length; i++) sb[wb[i]] = 1;
    for (i = 0; i < wa.length; i++) if (sb[wa[i]]) inter++;
    var union = {};
    for (i = 0; i < wa.length; i++) union[wa[i]] = 1;
    for (i = 0; i < wb.length; i++) union[wb[i]] = 1;
    var u = 0; for (var k in union) if (union.hasOwnProperty(k)) u++;
    return u > 0 && inter / Math.min(wa.length, wb.length) >= 0.7 && inter / u >= 0.5;
  }
  function isConcreteChange(raw) {
    var t = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
    if (!t) return false;
    var lead = t.replace(TOPIC_LEAD_IN, '').replace(/^(?:permanently|temporarily|also|then)\s+/i, '');
    if (TOPICISH_OPEN.test(lead)) return false;
    if (ACTION_VERB.test(lead)) return true;
    var may = lead.replace(/^.+?\b(?:may not|shall not|must not)\s+/i, '');
    return may !== lead && ACTION_VERB.test(may);
  }
  function isTopicish(raw, forbidden) {
    var t = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim();
    if (!t) return true;
    if (TOPIC_SKIP_START.test(t) || TOPIC_SKIP_ANY.test(t)) return true;
    if (TOPICISH_OPEN.test(t.replace(TOPIC_LEAD_IN, ''))) return true;
    var list = forbidden || [];
    for (var i = 0; i < list.length; i++) if (overlapsIssueCopy(t, list[i])) return true;
    return false;
  }
  function usableTopicSentence(raw, allowJudging) {
    var t = String(raw == null ? '' : raw).replace(/\s+/g, ' ').replace(TOPIC_XREF, '').trim();
    if (!t) return '';
    var sentence = topicSentences(t).filter(function (x) {
      return !TOPIC_SKIP_START.test(x) && !TOPIC_SKIP_ANY.test(x) && (allowJudging || !TOPIC_JUDGING.test(x));
    })[0];
    if (!sentence) return '';
    return tidyTopicLine(sentence);
  }
  function acceptTopicLine(raw, allowJudging, forbidden) {
    var line = usableTopicSentence(raw, allowJudging);
    if (!line) return '';
    if (!isConcreteChange(line) || isTopicish(line, forbidden || [])) return '';
    return line;
  }
  function topicLine(raw) {
    return acceptTopicLine(raw, true, []) || tidyTopicLine(raw);
  }
  function topicLinesFrom(plains, rationale, maxOrOpts) {
    var opts = (typeof maxOrOpts === 'number') ? { max: maxOrOpts } : (maxOrOpts || {});
    var forbidden = opts.forbidden || [];
    var max = opts.max || 0;
    var list = Array.isArray(plains) ? plains : (plains == null || plains === '' ? [] : [plains]);
    var titles = Array.isArray(opts.titles) ? opts.titles : [];
    var out = [], seen = {};
    var push = function (line) {
      var t = max ? tidyTopicLine(line, max) : line;
      var f = foldTopic(t);
      if (!t || !f || seen[f]) return;
      seen[f] = 1;
      out.push(t);
    };
    for (var i = 0; i < list.length; i++) {
      var x = list[i];
      var plain = (x && typeof x === 'object') ? String(x.plain || x.p || '') : x;
      var title = (x && typeof x === 'object') ? String(x.title || x.t || x.label || '') : (titles[i] == null ? '' : titles[i]);
      var fromPlain = acceptTopicLine(plain, true, forbidden);
      if (fromPlain) { push(fromPlain); continue; }
      var fromTitle = acceptTopicLine(title, true, forbidden);
      if (fromTitle) push(fromTitle);
    }
    if (!out.length) {
      var fb = acceptTopicLine(rationale, false, forbidden);
      if (fb) push(fb);
    }
    return out;
  }
  function topicLineFrom(plains, rationale, maxOrOpts) {
    return topicLinesFrom(plains, rationale, maxOrOpts)[0] || '';
  }
  function uniqueTopicItems(list) {
    var seen = {}, out = [];
    (list || []).forEach(function (it) {
      var k = String((it && (it.issueKey || it.key)) || '');
      if (!k || seen[k]) return;
      seen[k] = 1;
      out.push(it);
    });
    return out;
  }
  // </topic-line>
  var _officialPlains = null;
  function topicPlainsFor(issueKey) {
    var map = _officialPlains && _officialPlains[billKeyOf(_current)];
    return (map && map[issueKey]) || [];
  }
  function issueCopyFor(key) {
    var out = [];
    try {
      var S = window.PDXIssueScope;
      var r = (S && typeof S.read === 'function') ? S.read(key) : null;
      if (r) {
        if (r.def) out.push(r.def);
        if (r.inn) out.push(r.inn);
        if (r.chip) out.push(r.chip);
        if (r.label) out.push(r.label);
      } else if (S) {
        if (S.DEFS && S.DEFS[key]) out.push(S.DEFS[key]);
        if (S.SCOPE && S.SCOPE[key] && S.SCOPE[key].inn) out.push(S.SCOPE[key].inn);
      }
    } catch (e) {}
    var lab = issueLabel(key);
    if (lab) out.push(lab);
    return out;
  }
  function topicLinesFor(it, provisions) {
    var plains = topicPlainsFor(it.issueKey).slice();
    var titles = [];
    if (!plains.length && provisions && provisions.length) {
      provisions.forEach(function (p) {
        if (p && !p.removed && (p.issueKey === it.issueKey || (p.issueKeys && p.issueKeys.indexOf(it.issueKey) !== -1))) {
          if (p.plain) plains.push({ plain: p.plain, title: p.label || p.title || '' });
          else if (p.label || p.title) titles.push(p.label || p.title);
        }
      });
    }
    return topicLinesFrom(plains, scopeSentence(it), { titles: titles, forbidden: issueCopyFor(it.issueKey) });
  }
  function topicSumHtml(key, lines) {
    if (!lines || !lines.length) return '';
    var body = lines.length === 1
      ? '<p>' + esc(lines[0]) + '</p>'
      : '<ul>' + lines.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>';
    return '<details class="bd-lh-sum" data-bd-topic-line data-bd-topic-for="' + escAttr(key) + '">' +
      '<summary><span class="bd-lh-sum-body">' + body + '</span>' +
      '<span class="bd-lh-sum-more"></span></summary></details>';
  }
  function markTopicExpandable(root) {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    var run = function () {
      var scope = (root && root.querySelectorAll) ? root : document;
      var els = scope.querySelectorAll('details.bd-lh-sum, details.pdx-bill-iss-s');
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        var body = el.querySelector('.bd-lh-sum-body, .pdx-bill-iss-body');
        if (!body) continue;
        var was = el.open;
        el.open = false;
        var overflow = body.scrollHeight > body.clientHeight
          || body.querySelectorAll('li').length > 2
          || ((body.textContent || '').replace(/\s+/g, ' ').trim().length > 160);
        if (overflow) el.setAttribute('data-expandable', '');
        else el.removeAttribute('data-expandable');
        el.open = was;
      }
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(function () { requestAnimationFrame(run); });
    else run();
  }
  function fillTopicLines() {
    if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
    if (!billKeyOf(_current) || !_officialPlains) return;
    var slots = document.querySelectorAll('#pdx-bd-scroll [data-bd-topic-for]');
    var any = false;
    for (var i = 0; i < slots.length; i++) {
      var key = slots[i].getAttribute('data-bd-topic-for');
      var lines = topicLinesFrom(topicPlainsFor(key), '', { forbidden: issueCopyFor(key) });
      var wrap = slots[i].closest ? slots[i].closest('.bd-lh-topic') : slots[i].parentNode;
      var html = topicSumHtml(key, lines);
      if (html) {
        any = true;
        if (wrap && wrap.setAttribute) wrap.setAttribute('data-has-line', '');
        if (slots[i].outerHTML != null) slots[i].outerHTML = html;
      } else {
        if (wrap && wrap.removeAttribute) wrap.removeAttribute('data-has-line');
        slots[i].innerHTML = '';
      }
    }
    var chips = document.querySelector('#pdx-bd-scroll .bd-lh-chips');
    if (chips) { if (any) chips.setAttribute('data-bd-sum', ''); else chips.removeAttribute('data-bd-sum'); }
    markTopicExpandable(document.querySelector('#pdx-bd-scroll'));
  }

  function letterheadTopics(issues, provisions) {
    var ordered = uniqueTopicItems(bigPictureOrder(issues || []));
    if (!ordered.length) {
      return '<p class="bd-lh-gap">No topics are mapped to this measure yet, so a vote on it is not counted on any issue.</p>';
    }
    var tally = ordered.length + ' topic' + (ordered.length !== 1 ? 's' : '') + ' mapped';
    var anyLine = false;
    var chips = ordered.map(function (it) {
      // The chip is the door; the ⓘ is its sibling, never its child.
      var chip = '<span class="bd-lh-chipw">' +
        '<button type="button" class="bd-lh-chip" data-issue="' + escAttr(it.issueKey) + '"' +
          issueTint(it.issueKey) +
          ' title="' + escAttr('Open the ' + issueLabel(it.issueKey) + ' face') + '">' +
          '<span class="bd-lh-chip-l">' + esc(issueLabel(it.issueKey)) + '</span>' +
        '</button>' + scopeControlHtml(it.issueKey) +
      '</span>';
      var lines = topicLinesFor(it, provisions);
      if (lines.length) anyLine = true;
      return '<div class="bd-lh-topic"' + (lines.length ? ' data-has-line' : '') + '>' + chip +
        topicSumHtml(it.issueKey, lines) + '</div>';
    }).join('');
    // Counted on the SCRUBBED sentence, not the raw field. A rationale that is
    // nothing but curator notes leaves the row below with nothing to print, and a
    // tally that called it explained would be promising a sentence the reader will
    // never find.
    var unreasoned = ordered.filter(function (it) { return !scopeSentence(it); }).length;
    var gap = unreasoned
      ? '<p class="bd-lh-gap">' + (unreasoned === ordered.length
            ? 'No mapping rationale is on file yet'
            : unreasoned + ' of these topics ' + (unreasoned === 1 ? 'carries' : 'carry') + ' no mapping rationale yet') +
        ', so this profile cannot yet say in words what the act did on ' +
        (unreasoned === 1 ? 'it' : 'them') + '. The vote still counts in full.</p>'
      : '';
    return '<p class="bd-lh-tally">' + esc(tally) + '</p>' +
      '<div class="bd-lh-chips"' + (anyLine ? ' data-bd-sum' : '') + '>' + chips + '</div>' + gap;
  }

  // ── THE ROLL IS A CHIP HERE AND A ROLL CALL DOWN THERE ──────────────────────
  // H.R. 6644 painted two fat cards under the topic chips — motion title, chamber,
  // date, result, four tally pills, "See who voted →" — and then painted the same
  // two roll calls again, in full, in the roll-call section below. Every fact on
  // the card was a fact the section already carried, so the page spent a third of
  // its opening screen restating what a reader would reach by scrolling, and the
  // letterhead stopped being a letterhead.
  //   A card that duplicates a section is not a summary of it; it is a second copy
  // competing with the first for which one the reader is supposed to believe. So
  // the letterhead keeps only what a reader needs to decide whether to scroll, on
  // ONE line each:
  //
  //     House · Jun 23 · Passed · 358–32 · 41 DNV
  //     Senate · Mar 12 · Passed · 89–10 · 1 DNV
  //
  // Chamber, day, outcome, margin, and how many members were not on the roll. That
  // is the whole of what a vote chip claims.
  //   WHAT THE CHIP NO LONGER SAYS, and where it went: the motion title ("On
  // Motion to Concur") is the roll call's own heading in the roll-call section; the
  // clerk's link sits under that heading; the names sit behind the closed drawer
  // under it. Each of those is printed exactly once on this face now, and the place
  // it is printed is the place a reader is already looking for it.
  //   AND THE CHIP DOES NOT OPEN THE NAMES. Its predecessor was labelled "See who
  // voted", so tapping it scrolled to the roll list AND sprang the drawer — 200
  // rows unfolding under a reader who had asked to see a vote. The chip is labelled
  // with a tally and promises a tally: it scrolls to that roll call and leaves the
  // drawer shut, where the reader can open it deliberately if names are what they
  // came for.
  function rollChipSegs(rc) {
    var t = rc.totals || {};
    var segs = [];
    var ch = chamberLabel(rc.chamber);
    if (ch) segs.push(['ch', ch]);
    var d = shortDate(rc.voteDate, rc);
    if (d) segs.push(['date', d]);
    if (rc.result) segs.push(['res', statusLabelResult(rc.result)]);
    // The margin, as the record states it. No percentage and no party split: this
    // face has never printed either and a chip is not the place to start.
    if (t.yea != null && t.nay != null) segs.push(['tally', String(t.yea) + '\u2013' + String(t.nay)]);
    else segs.push(['gap', 'tally not in the record']);
    // Not voting and Present are different acts, so they stay different counts, and
    // neither is printed as a zero — "0 DNV" is a fact about nobody.
    if (t.notVoting) segs.push(['dnv', t.notVoting + ' DNV']);
    if (t.present) segs.push(['dnv', t.present + ' present']);
    return segs;
  }
  function letterheadVotes(rollcalls) {
    var rcs = rollOrder(rollcalls);
    if (!rcs.length) {
      // ZERO ROLLS MEANS ZERO CHIPS. Not an empty chip, not a chip that says "no
      // vote": one sentence, and it is the roll-call section's sentence to say.
      return '';
    }
    return rcs.map(function (rc) {
      var segs = rollChipSegs(rc).map(function (sg, i) {
        return (i ? '<span class="bd-lh-vsep" aria-hidden="true">\u00b7</span>' : '') +
          '<span class="bd-lh-v' + sg[0] + '">' + esc(sg[1]) + '</span>';
      }).join('');
      return '<button type="button" class="bd-lh-vchip" data-bd-goto="rolls"' +
          (rc.id != null ? ' data-bd-roll="' + escAttr(String(rc.id)) + '"' : '') +
          ' title="' + escAttr('Go to this roll call in the roll-call votes below') + '">' +
        segs +
      '</button>';
    }).join('');
  }

  // ── ONE TEACHING LINE, TWO FACTS ────────────────────────────────────────────
  // The doctrine of this archive is two sentences long: one recorded vote counts
  // in full on every topic it was mapped to, and the topics moved as one
  // instrument so nobody got to vote on them singly. Those two facts used to be
  // printed a screen apart \u2014 the first here, the second in a panel of its own
  // below the ledger \u2014 which read as the page explaining itself twice. They are
  // one line now, in the position the first one already held. The packaging half
  // only prints where there is packaging to describe: a measure mapped to one
  // topic is not a bag, and saying so about a bag of one is noise.
  function letterheadTeach(m, issues, rollcalls) {
    var rcs = (rollcalls || []).length;
    // THE LEAD SENTENCE ON AN EXECUTIVE ACT IS NOT AN ABSENCE. This line is the
    // first prose a reader meets on the sheet, and on a memorandum or an order the
    // no-vote wording made the page open on a failure of the record. It opens on
    // the process instead; the mapping caveat that made the old sentence useful is
    // kept, because the topics still are a mapping and still are not a vote.
    var solo = isExecutiveAct(m);
    var votes = rcs === 1
      ? 'One recorded vote. It counts on every topic below.'
      : rcs > 1
        ? rcs + ' recorded votes. Each one counts in full on every topic below.'
        : solo
          ? EXEC_ACT_SAY + ' The topics below are what this act was mapped to.'
          : 'No recorded vote on file. The topics below are what this act was mapped to, not how anyone voted on it.';
    if (!issues || issues.length < 2) return votes;
    var carried = rcs === 1
      ? 'One roll call decided every one of them: a member could take the whole bill or refuse the whole bill, and there was no separate vote on any single topic in it.'
      : rcs > 1
        ? 'Each of those roll calls decided every one of them at once. None of them was a vote on one topic.'
        : solo
          ? 'One official issued them together in one instrument, so no one was ever asked about any of them singly.'
          : (m && m.status === 'enacted')
            ? 'They were signed into law as one instrument, so they arrived together or not at all.'
            : 'They ride on one measure, so they move together for as long as it does.';
    return votes + ' ' + carried;
  }

  function letterheadHtml(m, issues, data) {
    var rcs = (data && data.rollcalls) || [];
    var vchips = letterheadVotes(rcs);
    // ONE TOPIC SURFACE. The teaching line, the tally, the chips and the vote
    // strips. Identity has gone up to the title row, where a reader looks for it
    // first; nothing else has been added in its place, because the point of the
    // move was a shorter panel and not a differently-filled one.
    return '<section class="bd-sec bd-lh" aria-label="Bill profile">' +
      '<p class="bd-lh-teach">' + esc(letterheadTeach(m, issues, rcs)) + '</p>' +
      letterheadTopics(issues, data && data.provisions) +
      // No roll calls, no chip rail. The teaching line above has already said
      // there is no recorded vote, and the roll-call section below says it again in
      // the place a reader goes looking for votes — an empty rail here would be a
      // third statement of the same absence.
      (vchips ? '<div class="bd-lh-votes">' + vchips + '</div>' : '') +
    '</section>';
  }

  // ── THE PROSE IS A FOOTNOTE, NOT THE GATEWAY ────────────────────────────────
  // The ingested summary of a big act runs to thousands of characters of
  // section-by-section legislative description. That text is worth keeping — it is
  // the only place a reader can find out what Title VII actually said — but it is
  // not what a cold reader needs in the first screen, and while it sat above the
  // letterhead it pushed the chips and the vote strips off the fold entirely.
  //   So it folds. A native <details>, closed by default, under the census:
  //     · NOTHING IS SUMMARISED, REWRITTEN OR TRIMMED. The whole shipped summary
  //       goes in verbatim. No model touches this text; if we have 2,500 characters
  //       of it, all 2,500 are in the DOM behind one tap.
  //     · The OFFICIAL TITLE leads the panel, because "To increase the supply of
  //       housing in America, and for other purposes." is prose of exactly this
  //       kind and reads as the summary's first line rather than a table row.
  //     · <details> and not a CSS-hidden div, so the fold works with no JS, the
  //       text stays findable by the browser's own find-in-page once opened, and
  //       assistive tech gets a real disclosure widget instead of a mystery box.
  //   When we hold neither an official title nor a summary the fold does not
  // render at all. An empty disclosure that promises contents and delivers none is
  // worse than an honest absence.
  function foldSection(m) {
    // The official title no longer leads this panel: it is one of the five facts
    // that say which act this is, so it went up to the identity block beside the
    // title where a reader looks for it. What is left behind the fold is the one
    // thing that genuinely is a footnote — the ingested section-by-section
    // description, whole and verbatim. With no description on file there is nothing
    // to disclose and no fold is drawn.
    //   AND IT IS NOT PRINTED TWICE. A description short enough to read as a list
    // of levers is up in the identity block now, above the chips; only what is too
    // long for that block is left down here to fold. One field, one printing.
    var summary = descriptionOf(m);
    if (!summary || identSummary(m)) return '';
    var label = 'What’s in this act';
    var hint = 'the full description on file';
    var body = '<p class="bd-fold-body">' + esc(summary) + '</p>';
    return '<section class="bd-sec bd-foldsec">' +
      '<details class="bd-fold">' +
        '<summary class="bd-fold-sum">' +
          '<span class="bd-fold-t">📄 ' + esc(label) + '</span>' +
          '<span class="bd-fold-h">' + esc(hint) + '</span>' +
        '</summary>' +
        '<div class="bd-fold-in">' + body + '</div>' +
      '</details>' +
    '</section>';
  }

  // THE BILL FILE'S HEADER CARD, the same card the /b/ page leads with: a framed
  // card with the docket line, the short name when the file has one (filled in once
  // the official record loads), the number, the status and the official title. The
  // sitting is left to the identity rows below (printed once, not twice).
  function fileCard(number, status, omni, title, sitting, chamber) {
    var kick = ['Bill file', sitting, chamber].filter(Boolean).map(esc).join(' \u00b7 ');
    return '<div class="bd-card">' +
        '<p class="bd-card-kick"><span class="bd-card-mark" aria-hidden="true"></span>' + kick + '</p>' +
        '<p class="bd-card-short" data-bd-short hidden></p>' +
        '<div class="bd-head-top"><span class="bd-num">' + esc(number || 'Measure') + '</span>' + status + omni + '</div>' +
        '<h2 class="bd-title">' + esc((function () {
          try {
            var T = window.PDXBillTitle;
            if (T && typeof T.title === 'function') return T.title(number, title) || title || '';
          } catch (e) {}
          return title || '';
        }())) + '</h2>' +
      '</div>';
  }

  function glanceStrip(m, issues, data) {
    var chips = [];
    if (issues && issues.length >= 2) chips.push('<span class="bd-glance bd-glance-omni">📦 ' + issues.length + ' issues bundled</span>');
    var rcs = (data.rollcalls || []);
    if (rcs.length) chips.push('<span class="bd-glance">🗳️ ' + rcs.length + ' roll call' + (rcs.length !== 1 ? 's' : '') + '</span>');
    var votes = 0; rcs.forEach(function (r) { votes += (r.votes || []).length; });
    if (votes) chips.push('<span class="bd-glance">👥 ' + votes + ' recorded votes</span>');
    var prov = (data.provisions || []).length;
    if (prov) chips.push('<span class="bd-glance">🧩 ' + prov + ' key provision' + (prov !== 1 ? 's' : '') + '</span>');
    var allPos = (data.positions || []);
    var execPos = allPos.filter(isExecAction);
    var pos = allPos.length - execPos.length;
    if (pos) chips.push('<span class="bd-glance">👤 ' + pos + ' member action' + (pos !== 1 ? 's' : '') + '</span>');
    // Counted apart from member actions on purpose: signing or issuing is a formal
    // executive act, not a member action, and the two units are never summed.
    if (execPos.length) chips.push('<span class="bd-glance">✒️ ' + execPos.length + ' executive action' + (execPos.length !== 1 ? 's' : '') + '</span>');
    // Axis B, at a glance: if anything on this measure is contested, say so here
    // rather than only deep in the executive section. A reader who scans the strip
    // and sees nothing takes the measure as settled.
    var contested = 0;
    (data.positions || []).forEach(function (p) {
      var cur = p && p.standingCurrent;
      var meta = cur ? standingMeta(cur.status) : null;
      if (meta && meta.contested) contested++;
    });
    if (contested) chips.push('<span class="bd-glance bd-glance-contested">⚖ ' + contested + ' contested in court</span>');
    if (m.status) chips.push('<span class="bd-glance">🚦 ' + esc(statusLabel(m.status, m)) + '</span>');
    return chips.length ? '<div class="bd-glance-row">' + chips.join('') + '</div>' : '';
  }

  function bodyHtml(data) {
    var m = data.measure || {};
    var issues = data.issues || [];
    _detail = data;
    _current = {
      id: (m.id != null) ? m.id : null, number: m.number || '', congress: m.congress || '',
      // The sitting a shared address needs: a congress for a federal row, the
      // recorded session code for a state one whose congress column is NULL.
      sitting: sittingKey(m),
      title: m.shortTitle || m.title || m.number || 'Bill', status: m.status || '', chamber: m.chamber || '',
      source: m.source || null
    };
    var status = m.status ? '<span class="bd-status bd-s-' + esc(m.status) + '">' + esc(statusLabel(m.status, m)) + '</span>' : '';
    var omni = issues.length >= 2 ? '<span class="bd-omnibadge">📦 Omnibus · ' + issues.length + ' issues</span>' : '';
    // The chamber-and-sitting line and the link to the official record used to be
    // built here as well. Both are identity, both are now rows of the identity
    // block below the title, and printing them twice is what made the header read
    // as a page clearing its throat.
    // The roll calls ride inside the history timeline when it can place every one of
    // them on a day; the separate roll-call section is then left out.
    var tlState = {};
    var tlHtml = timelineSection(m, data.rollcalls, data.actions, issues, tlState);
    var tlEmbedded = !!tlState.embedded;
    var following = false;
    try { following = !!(G('PDXBills') && G('PDXBills').isFollowed && G('PDXBills').isFollowed(_current)); } catch (e) {}
    var actionsBar =
      '<div class="bd-actions">' +
        '<button type="button" class="bd-btn bd-follow' + (following ? ' is-on' : '') + '" data-bd-follow aria-pressed="' + following + '">' +
          (following ? '★ Following' : '☆ Follow this bill') + '</button>' +
        '<button type="button" class="bd-btn bd-share" data-bd-share>🔗 Share</button>' +
        '<button type="button" class="bd-btn bd-share-card" data-bd-share-card>🖼 Share image</button>' +
      '</div>';
    return '<div class="bd-head">' +
        fileCard(m.number, status, omni, m.title, '', chamberLabel(m.chamber)) +
        identityFacts(m, data) +
        actionsBar +
      '</div>' +
      OFFICIAL_SEAM +
      letterheadHtml(m, issues, data) +
      foldSection(m) +
      glanceStrip(m, issues, data) +
      omnibusSection(m, issues) +
      provisionsSection(m, data.provisions) +
      impactLedgerSection(data) +
      (tlEmbedded ? tlHtml : rollcallsSection(m, issues, data.rollcalls)) +
      sponsorsSection(m, data.positions) +
      execActionsSection(m, data.positions) +
      memberActionsSection(m, data.positions) +
      (tlEmbedded ? '' : tlHtml) +
      relatedSection(m, issues);
  }

  function ensureOverlay() {
    var ov = document.getElementById('pdx-bd-overlay');
    if (ov) return ov;
    injectCss();
    ov = document.createElement('div');
    ov.id = 'pdx-bd-overlay';
    ov.className = 'bd-overlay';
    ov.hidden = true;
    ov.innerHTML =
      '<div class="bd-backdrop" data-bd-close></div>' +
      '<div class="bd-panel" role="dialog" aria-modal="true" aria-label="Bill detail">' +
        '<button type="button" class="bd-close" data-bd-close aria-label="Close">×</button>' +
        '<div class="bd-scroll" id="pdx-bd-scroll"></div>' +
      '</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', function (e) { if (e.target && e.target.hasAttribute('data-bd-close')) close(); });
    // Delegated actions: open a profile or a spotlight from inside the panel.
    ov.addEventListener('click', function (e) {
      var pb = e.target.closest ? e.target.closest('[data-pid]') : null;
      if (pb) { var pid = pb.getAttribute('data-pid'); if (pid && typeof window.showProfile === 'function') { if (pb.tagName === 'A' && !(e.metaKey || e.ctrlKey || e.shiftKey)) e.preventDefault(); else if (pb.tagName === 'A') return; close(); window.showProfile(pid); } return; }
      var sb = e.target.closest ? e.target.closest('[data-slug]') : null;
      if (sb) { var slug = sb.getAttribute('data-slug'); if (slug && window.PDXSpotlight && window.PDXSpotlight.open) { close(); window.PDXSpotlight.open(slug); } return; }
      var ib;
      var rf = e.target.closest ? e.target.closest('[data-bd-roll-set]') : null;
      if (rf) { setRollView(rf); return; }
      var gb = e.target.closest ? e.target.closest('[data-bd-goto]') : null;
      if (gb) { gotoSection(gb.getAttribute('data-bd-goto'), gb); return; }
      ib = e.target.closest ? e.target.closest('[data-issue]') : null;
      if (ib) { openIssue(ib.getAttribute('data-issue')); return; }
      var lb = e.target.closest ? e.target.closest('[data-legis]') : null;
      if (lb) { browseLegislation(lb.getAttribute('data-legis')); return; }
      var eb = e.target.closest ? e.target.closest('[data-eye]') : null;
      if (eb) {
        var num = eb.getAttribute('data-eye');
        close();
        if (window.PDXEye && typeof window.PDXEye.search === 'function') window.PDXEye.search(num);
        else if (window.PDXEye && typeof window.PDXEye.focus === 'function') window.PDXEye.focus();
        return;
      }
      var fb = e.target.closest ? e.target.closest('[data-bd-follow]') : null;
      if (fb) { toggleFollow(fb); return; }
      var shb = e.target.closest ? e.target.closest('[data-bd-share]') : null;
      if (shb) { share(shb); return; }
      var scb = e.target.closest ? e.target.closest('[data-bd-share-card]') : null;
      if (scb) { shareCard(scb); return; }
    });
    // Typing in a roll call's find box. Delegated like every other control on this
    // panel, so it survives the body being re-rendered under it.
    ov.addEventListener('input', function (e) {
      var box = e.target && e.target.hasAttribute && e.target.hasAttribute('data-bd-roll-find') ? e.target : null;
      if (box) findInRoll(box);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape' || ov.hidden) return;
      // The issue page can sit above this panel; its own Escape closes it first.
      try { if (window.PDXIssuePage && window.PDXIssuePage.isOpen && window.PDXIssuePage.isOpen()) return; } catch (e2) {}
      close();
    });
    return ov;
  }

  // Toggle follow for the bill on screen and reflect it on the button.
  function toggleFollow(btn) {
    var bills = G('PDXBills');
    if (!bills || !bills.toggleFollow || !_current) return;
    var on = bills.toggleFollow(_current);
    btn.classList.toggle('is-on', on);
    btn.setAttribute('aria-pressed', String(on));
    btn.innerHTML = on ? '★ Following' : '☆ Follow this bill';
  }

  // A stable, shareable deep link to this bill: /b/<sitting>/<number>, the bill's
  // own document. share-links.js is the one builder of that address; the fallback
  // below spells the same form for a page that does not load it.
  function shareUrl() {
    if (!_current) return location.href;
    var links = G('PDXShareLinks');
    if (links && links.bill) return links.bill(_current.sitting || _current.congress, _current.number);
    return location.origin + billPathOf(String(_current.sitting || _current.congress || ''), _current.number || '');
  }

  // ── THE ADDRESS IN THE BAR IS THE BILL'S DOCUMENT ────────────────────────────
  // This panel used to write #bill/<sitting>/<number> on top of whatever the bar
  // already said — "/#bill/119/H.J.Res.%20131", or worse "/issue/<key>#bill/…" — an
  // address no server can see, so a reader who copied it out handed on the
  // homepage. /b/<sitting>/<number> is a document of its own now (bill.html, with
  // the measure written into its body at the edge), so the bar says THAT, and
  // nothing is ever appended after it.
  //
  //   · Opened by a tap on any page: the bar is pushed to /b/… and the address it
  //     held is kept, so closing puts it back — the reader is still on the page
  //     they were reading, and Back closes the panel instead of leaving the site.
  //   · Opened on arrival (a legacy #bill/ link, a ?bill= query, the /b/ document's
  //     own control): the bar is REPLACED, not pushed — there is no earlier page of
  //     ours to go back to, and a legacy #bill/ hash is dropped on the way.
  //   · On a /vote/ address the bar keeps the roll call — its own card, its own
  //     citation — and only a #bill/ hash, if one arrived, is stripped.
  //
  // No hashchange is fired by any of this (replaceState and pushState do not fire
  // it), so the router below never re-enters itself.
  var BILL_PATH_RE = /^\/b\/(?:([A-Za-z0-9]{1,12})\/)?(.+?)\/?$/;
  function billPathOf(sit, num) {
    return '/b/' + (sit ? encodeURIComponent(sit) + '/' : '') + encodeURIComponent(num);
  }
  function pathBill() {
    try {
      var m = BILL_PATH_RE.exec(location.pathname || '');
      if (!m) return null;
      var n = decodeURIComponent(m[2] || '');
      return n ? { sitting: decodeURIComponent(m[1] || ''), number: n } : null;
    } catch (e) { return null; }
  }
  var _prevUrl = '';   // the address this panel took the bar from; '' = not ours to give back
  var _nav = null;     // how the open in flight was asked for: { arrival } / { fromPop }
  function stripBillHash() {
    try {
      if (/^#bill\//.test(location.hash || '')) history.replaceState(history.state, '', location.pathname + location.search);
    } catch (e) {}
  }
  function syncPath() {
    if (!_current || !_current.number) return;
    try {
      if (!history || !history.replaceState) return;
      var nav = _nav || {};
      var sit = String(_current.sitting || _current.congress || '');
      var want = billPathOf(sit, _current.number);
      var here = location.pathname || '';
      if (nav.fromPop || /^\/vote\//.test(here)) { stripBillHash(); return; }
      var cur = pathBill();
      if (cur && cur.number === _current.number && cur.sitting === sit) { stripBillHash(); return; }
      var keep = /^#bill\//.test(location.hash || '') ? '' : (location.hash || '');
      if (nav.arrival) {
        if (!cur && !_prevUrl) _prevUrl = here + location.search + keep;
        history.replaceState(history.state, '', want);
        return;
      }
      if (!_prevUrl) _prevUrl = here + location.search + keep;
      if (history.pushState) history.pushState({ pdxBill: want }, '', want);
      else history.replaceState(history.state, '', want);
    } catch (e) {}
  }
  // Give the bar back. On the /b/ document itself there is nothing to give back —
  // the address IS the page — so _prevUrl is '' and the bar stays where it is.
  function restorePath() {
    stripBillHash();
    try { if (_prevUrl && pathBill()) history.replaceState({}, '', _prevUrl); } catch (e) {}
    _prevUrl = '';
  }

  // Share the bill: use the native share sheet on touch devices, and fall back to
  // copying the deep link to the clipboard (with a prompt of last resort).
  function share(btn) {
    if (!_current) return;
    var url = shareUrl();
    var title = (function () {
      try {
        var T = window.PDXBillTitle;
        if (T && typeof T.line === 'function') return T.line(_current.number, _current.title) || _current.title || 'Bill';
      } catch (e) {}
      return _current.number ? (_current.number + ' — ' + _current.title) : (_current.title || 'Bill');
    }());
    var coarse = false;
    try { coarse = window.matchMedia && window.matchMedia('(pointer:coarse)').matches; } catch (e) {}
    var copy = function () {
      var done = function () { var t = btn.innerHTML; btn.innerHTML = '✓ Link copied'; setTimeout(function () { btn.innerHTML = t; }, 1600); };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(done, function () { window.prompt('Copy this link', url); }); return; }
      } catch (e) {}
      window.prompt('Copy this link', url);
    };
    // A refused share used to be indistinguishable from a completed one, because
    // the rejection was swallowed and the copy fallback was already unreachable
    // behind the early return. Now the outcome decides.
    var L = null;
    try { L = window.PDXShareLinks; } catch (e) { L = null; }
    if (coarse && L && typeof L.native === 'function') {
      L.native({ title: title, text: title, url: url }).then(function (res) {
        if (res.ok || res.outcome === 'cancelled') return;
        copy();
      });
      return;
    }
    if (navigator.share && coarse) {
      try { navigator.share({ title: title, text: title, url: url }).catch(copy); return; }
      catch (e) {}
    }
    copy();
  }

  // 🖼 Share image: the picker (whole bill + one card per lens) from share-links.js. The panel hands
  // over the record it already loaded; a card is drawn only from sourced rows, else the link is offered.
  function shareCard(btn) {
    if (!_current) return;
    var L = null;
    try { L = window.PDXShareLinks; } catch (e) { L = null; }
    if (!L || typeof L.openBillCardPicker !== 'function') return;
    L.openBillCardPicker({ sitting: _current.sitting || '', number: _current.number, title: _current.title, id: _current.id }, _detail, btn);
  }

  function show(html) {
    var ov = ensureOverlay();
    var scroll = document.getElementById('pdx-bd-scroll');
    if (scroll) { scroll.innerHTML = html; scroll.scrollTop = 0; }
    ov.hidden = false;
    document.documentElement.classList.add('bd-lock');
    if (scroll && typeof scroll.querySelector === 'function' && scroll.querySelector('[data-bd-official-seam]')) fillOfficial();
    markTopicExpandable(scroll);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { markTopicExpandable(scroll); });
    setTimeout(function () { markTopicExpandable(scroll); }, 400);
  }
  function close(opts) {
    var ov = document.getElementById('pdx-bd-overlay');
    if (ov) ov.hidden = true;
    document.documentElement.classList.remove('bd-lock');
    // On a popstate the browser has already moved the bar; it is not ours to write.
    if (opts && opts.fromPop) { _prevUrl = ''; return; }
    restorePath();
  }

  function renderLoading() { show('<div class="bd-loading"><span class="bd-spin"></span> Loading bill…</div>'); }
  function renderError(card) {
    var src = card && card.source && card.source.url;
    show('<div class="bd-loading">Could not load this bill right now.' +
      (src ? ' <a class="bd-src" href="' + escAttr(src) + '" target="_blank" rel="noopener">Open the official record →</a>' : '') + '</div>');
  }

  // Minimal _current from a card, so follow / share / deep-link keep working in the
  // lite fallback below.
  function liteCurrent(card) {
    return {
      id: (card && card.id != null) ? card.id : null, number: (card && card.number) || '',
      congress: (card && card.congress) || '', sitting: card ? (sittingKeyOfCard(card) || '') : '', title: (card && (card.shortTitle || card.title || card.number)) || 'Bill',
      status: (card && card.status) || '', chamber: (card && card.chamber) || '', source: (card && card.source) || null
    };
  }
  // Fallback detail rendered entirely from the card we already have — used whenever
  // the live measure (roll calls, sponsors, timeline) can't be fetched: the Voting
  // Record API is momentarily unavailable, or the card came from the inline light
  // index (which carries no DB id to resolve). A click then always opens something
  // useful and fully sourced — the header, summary, the issue breakdown (each issue
  // links to its Spotlight) and the official record — instead of a dead end.
  function liteBodyHtml(card) {
    var status = card.status ? '<span class="bd-status bd-s-' + esc(card.status) + '">' + esc(statusLabel(card.status, card)) + '</span>' : '';
    // THE FALLBACK IS NOT A LESSER LEDGER. This body renders when the live measure
    // cannot be fetched, and it used to put `primaryIssue` at the head of the chip
    // row — the same crowning the live path stopped doing, surviving in the path a
    // reader only ever meets when something is already broken. The flag still
    // decides MEMBERSHIP (the light index sometimes names a primary the issueKeys
    // array omits, and dropping it would lose a topic), but not position.
    var keys = (card.issueKeys || []).filter(Boolean);
    if (card.primaryIssue && keys.indexOf(card.primaryIssue) < 0) keys = keys.concat([card.primaryIssue]);
    var ordered = bigPictureKeys(keys);
    var omni = ordered.length >= 2 ? '<span class="bd-omnibadge">📦 ' + ordered.length + ' issues</span>' : '';
    var meta = [chamberLabel(card.chamber), card.congress ? (card.congress + 'th Congress') : ''].filter(Boolean).join(' · ');
    var src = (card.source && card.source.url)
      ? '<a class="bd-src bd-src-top" href="' + escAttr(card.source.url) + '" target="_blank" rel="noopener">🔗 ' + esc((card.source && card.source.label) || 'Official record') + '</a>' : '';
    var chips = ordered.map(function (k) {
      var sk = icSkin(k);
      return '<button type="button" class="bd-omni-issue bd-omni-link' + sk.cls + '"' + icAttr(sk) + ' data-issue="' + escAttr(k) + '" title="See the ' + escAttr(issueLabel(k)) + ' spotlight">' + esc(issueLabel(k)) + '</button>';
    }).join('');
    var breakdown = ordered.length
      ? '<section class="bd-sec"><h3 class="bd-h">📦 What’s inside this vote</h3>' +
          '<p class="bd-lead">' + (ordered.length >= 2
            ? 'This bill bundles <strong>' + ordered.length + ' issues</strong> into one vote — open any Spotlight to see where people stand.'
            : 'Open the Spotlight to see where people stand.') + '</p>' +
          '<div class="bd-lite-chips">' + chips + '</div></section>'
      : '';
    return '<div class="bd-head">' +
        fileCard(card.number, status, omni, card.title || card.shortTitle, '', chamberLabel(card.chamber)) +
        (descriptionOf(card)
          // One rule for what counts as a description, on both paths: a field that
          // is only the measure's name again is read as none here too.
          ? '<p class="bd-summary">' + esc(descriptionOf(card)) + '</p>'
          : ((crsRecord(card) && crsRecord(card).blurb)
            ? '<div class="bd-summary" data-bd-crs-row>' + crsBodyHtml(crsRecord(card)) + '</div>'
            : '<p class="bd-summary bd-summary-gap" data-bd-crs-lite-slot>No plain-language summary on file yet</p>')) +
        src +
      '</div>' +
      OFFICIAL_SEAM +
      breakdown +
      // A CARD FOR A SOLO INSTRUMENT IS NOT WAITING ON ANYTHING. "Live roll-call
      // votes and sponsors aren't available right now" is true of a bill whose
      // fetch failed and false of a memorandum, which has neither and never will.
      (isExecutiveAct(card)
        ? '<section class="bd-sec bd-execact"><h3 class="bd-h">✒️ Why there is no roll call</h3>' +
            '<p class="bd-execact-say">' + esc(EXEC_ACT_SAY) + '</p>' +
            '<p class="bd-execact-cra">' + esc(EXEC_ACT_CRA) + '</p>' +
            '<p class="bd-execact-st">' + esc(EXEC_ACT_STANDING) + '</p>' +
          '</section>'
        : '<section class="bd-sec"><p class="bd-empty">Live roll-call votes and sponsors aren’t available right now. ' +
            (card.source && card.source.url ? 'Open the official record above for the full text.' : 'Please try again in a moment.') + '</p></section>');
  }
  // Show the lite panel for a card (sets _current + hash). Returns true when it could.
  function showLite(card) {
    if (!card) return false;
    _current = liteCurrent(card);
    _detail = null;
    show(liteBodyHtml(card));
    loadCrs().then(fillCrsSlots);
    syncPath();
    return true;
  }

  // Resolve a card ref (numeric id, or a bill number like "H.R. 1") to a measure id,
  // then fetch + render. Falls back to a card-only lite panel whenever the live detail
  // can't be loaded, so a click never dead-ends.
  function open(ref, sitting, opts) {
    _nav = opts || null;
    loadOfficial(); // on its way while the measure loads
    loadCrs().then(fillCrsSlots);
    var bills = G('PDXBills');
    var inlineCard = (bills && bills.listSync) ? findByNumber(bills.listSync().items, ref) : null;
    if (!bills || typeof bills.get !== 'function') { // no client module → best-effort
      if (showLite(inlineCard)) return true;
      if (inlineCard && inlineCard.source && inlineCard.source.url) window.open(inlineCard.source.url, '_blank', 'noopener');
      return false;
    }
    renderLoading();
    resolveId(ref, bills, sitting).then(function (id) {
      var card = inlineCard || findByNumber((bills.listSync ? bills.listSync().items : []), ref);
      if (id == null) { if (!showLite(card) && !openDocument(ref, sitting)) renderError(card); return; }
      bills.get(id).then(function (data) {
        if (data && data.measure) { show(bodyHtml(data)); fillCrsSlots(); syncPath(); }
        else if (!showLite(card)) renderError(null);
      }).catch(function () { if (!showLite(card)) renderError(card); });
    }).catch(function () { if (!showLite(inlineCard)) renderError(inlineCard); });
    return true;
  }

  // A BILL WITH A FILE BUT NO MEASURE ROW. The eye also searches the bill-page
  // index (PDX_BILL_SEARCH), which holds files the Voting Record has no row for —
  // a file published from a ground-truth ledger (S. 5653) is exactly that. The
  // live lookup resolves nothing and the light index has no card, so this panel
  // used to print "Could not load this bill right now." The bill's own document
  // at /b/<sitting>/<number> holds its whole record, so the reader goes there.
  // Never to the address already in the bar: that would only reload this page.
  function openDocument(ref, sitting) {
    if (/^\d+$/.test(String(ref || ''))) return false;
    var rows = G('PDX_BILL_SEARCH');
    if (!Array.isArray(rows)) return false;
    var want = String(ref || ''), sit = String(sitting || ''), row = null;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (r && r[1] === want && (!sit || String(r[0] || '').toUpperCase() === sit.toUpperCase())) { row = r; break; }
    }
    if (!row) return false;
    var to = billPathOf(String(row[0] || ''), want);
    if (to === String(location.pathname || '')) return false;
    location.assign(to);
    return true;
  }

  function findByNumber(items, ref) {
    if (!items) return null;
    for (var i = 0; i < items.length; i++) { if (items[i] && (String(items[i].id) === String(ref) || items[i].number === ref)) return items[i]; }
    return null;
  }
  // ONE PANEL, ANY REF. A ref reaches this panel from five places — an index card,
  // the HR1 showcase, the library, a person file's measure row and a shared address
  // — and it arrives as either a measure id or a printed number. The number path
  // used to look only at the first page of /measures, which quietly meant: bills
  // ranked past the hundredth, and every state bill in a chamber the default page
  // does not lead with, had a number that resolved to nothing. So the list is asked
  // properly — `q` is the API's own number/title search — and the page-one lookup
  // stays as the offline-friendly first guess.
  function resolveId(ref, bills, sitting) {
    if (/^\d+$/.test(String(ref))) return Promise.resolve(parseInt(ref, 10));
    var want = String(ref || '');
    var pick = function (items) {
      var hits = (items || []).filter(function (it) { return it && it.number === want; });
      var sited = hits.filter(function (it) { return sittingMatch(it, sitting); });
      var c = (sited[0] || (sitting ? null : hits[0]));
      return c && c.id != null ? c.id : null;
    };
    return bills.list({ pageSize: 100 }).then(function (d) {
      var id = pick(d && d.items);
      if (id != null) return id;
      return bills.list({ q: want, pageSize: 50 }).then(function (d2) {
        return pick(d2 && d2.items);
      }).catch(function () { return null; });
    }).catch(function () { return null; });
  }

  function injectCss() {
    if (document.getElementById('bd-css')) return;
    var css =
      'html.bd-lock{overflow:hidden;}' +
      '.bd-overlay{position:fixed;inset:0;z-index:9000;display:flex;align-items:flex-start;justify-content:center;}' +
      '.bd-overlay[hidden]{display:none;}' +
      '.bd-backdrop{position:absolute;inset:0;background:rgba(3,6,15,.72);backdrop-filter:blur(3px);}' +
      '.bd-panel{position:relative;z-index:1;width:min(56rem,94vw);max-height:92vh;margin:4vh auto;display:flex;flex-direction:column;' +
        'background:linear-gradient(180deg,#0d1526,#0a0f1e);border:1px solid rgba(159,180,212,.2);border-radius:1rem;box-shadow:0 30px 80px rgba(0,0,0,.6);}' +
      '.bd-close{position:absolute;top:.5rem;right:.6rem;z-index:2;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);' +
        'color:#cbd9ec;font-size:1.3rem;line-height:1;cursor:pointer;border-radius:.5rem;width:2rem;height:2rem;}' +
      '.bd-close:hover{background:rgba(255,255,255,.14);color:#fff;}' +
      '.bd-scroll{overflow-y:auto;padding:1.4rem 1.5rem 2rem;}' +
      '.bd-loading{padding:3rem 1rem;text-align:center;color:#9fb4d4;font:500 .95rem/1.5 "Barlow",sans-serif;}' +
      '.bd-spin{display:inline-block;width:1rem;height:1rem;border:2px solid rgba(159,180,212,.3);border-top-color:#7fb4ff;border-radius:50%;animation:bd-spin .7s linear infinite;vertical-align:-2px;}' +
      '@keyframes bd-spin{to{transform:rotate(360deg);}}' +
      '.bd-head{border-bottom:1px solid rgba(159,180,212,.14);padding-bottom:1rem;margin-bottom:.3rem;}' +
      '.bd-head-top{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;margin-bottom:.4rem;}' +
      '.bd-num{font:800 .78rem/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#9ff0bd;background:rgba(74,222,128,.12);border:1px solid rgba(74,222,128,.35);border-radius:.4rem;padding:.28rem .55rem;}' +
      '.bd-status{font:800 .62rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;border-radius:.4rem;padding:.26rem .5rem;color:#9ff0bd;background:rgba(74,222,128,.1);border:1px solid rgba(74,222,128,.3);}' +
      '.bd-s-failed,.bd-s-vetoed{color:#fca5a5;background:rgba(248,113,113,.12);border-color:rgba(248,113,113,.35);}' +
      '.bd-s-introduced,.bd-s-pending{color:#cbd9ec;background:rgba(159,180,212,.1);border-color:rgba(159,180,212,.28);}' +
      '.bd-omnibadge{font:700 .62rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#f6d873;background:rgba(245,200,66,.12);border:1px solid rgba(245,200,66,.35);border-radius:999px;padding:.24rem .5rem;}' +
      '.bd-title{font:800 clamp(1.3rem,3.4vw,1.9rem)/1.12 "Bebas Neue","Barlow Condensed",sans-serif;letter-spacing:.02em;color:#fff;margin:.15rem 0 .35rem;}' +
      // The header card: the /b/ page's framed file header, in the panel.
      '.bd-card{position:relative;margin:.2rem 0 .9rem;padding:.85rem .9rem .9rem;border:4px double rgba(245,200,66,.5);border-radius:6px;background:linear-gradient(180deg,#131c34 0%,#0d1427 100%);box-shadow:0 10px 28px rgba(0,0,0,.35);min-width:0;}' +
      '.bd-card-kick{display:flex;align-items:center;gap:.5rem;flex-wrap:wrap;margin:0 2.4rem .45rem 0;padding-bottom:.5rem;border-bottom:1px solid rgba(245,200,66,.28);font:700 .72rem/1.3 "Barlow Condensed",sans-serif;letter-spacing:.14em;text-transform:uppercase;color:#9fb4d4;}' +
      '.bd-card-mark{flex:none;width:1.35rem;height:1.35rem;border-radius:.35rem;background:url(/assets/pdx-mark-192.png) center/cover no-repeat;box-shadow:0 0 0 1px rgba(255,255,255,.12);}' +
      '.bd-card-short{margin:.2rem 0 0;font:400 clamp(3rem,17vw,4.6rem)/.95 "Bebas Neue","Barlow Condensed",sans-serif;letter-spacing:.04em;color:#f5c842;overflow-wrap:anywhere;}' +
      '.bd-card-short[hidden]{display:none;}' +
      '.bd-card .bd-head-top{margin:.25rem 0 .55rem;align-items:center;}' +
      '.bd-card .bd-num{font:700 clamp(1.7rem,8.5vw,2.4rem)/1.05 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:none;color:#c9d8f2;background:none;border:0;padding:0;border-radius:0;overflow-wrap:anywhere;}' +
      '.bd-card .bd-title{margin:0;padding-top:.6rem;border-top:1px solid rgba(245,200,66,.28);font:600 clamp(1.05rem,4.3vw,1.35rem)/1.35 Georgia,"Iowan Old Style","Palatino Linotype","Times New Roman",serif;letter-spacing:0;color:#f3ecd8;overflow-wrap:anywhere;}' +
      '.bd-meta{font:600 .72rem/1.2 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#8aa0c4;}' +
      '.bd-summary{font:500 .92rem/1.55 "Barlow",sans-serif;color:#b9c8e0;margin:.6rem 0 .5rem;}' +
      '.bd-src{display:inline-block;font:600 .78rem/1.3 "Barlow",sans-serif;color:#7fb4ff;text-decoration:none;}' +
      '.bd-src:hover{text-decoration:underline;}' +
      '.bd-src-top{margin-top:.3rem;}' +
      // From the official record: the bill page's three blocks, in the panel's ink.
      '.bd-off-origin{font:500 .86rem/1.5 "Barlow",sans-serif;color:#dce6f7;margin:.9rem 0 0;}' +
      '.bd-off-k{font:700 .62rem/1.5 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8aa0c4;margin-right:.4rem;}' +
      '.bd-off-role,.bd-off-none{font:500 .86rem/1.55 "Barlow",sans-serif;color:#dce6f7;margin:.2rem 0;}' +
      '.bd-off-none,.bd-off-more{color:#9fb4d4;font-style:italic;}' +
      '.bd-off-person{color:#7fb4ff;text-decoration:none;}' +
      '.bd-off-person:hover{text-decoration:underline;}' +
      '.bd-norec{margin:.3rem 0 .5rem;padding:.4rem .7rem;border:1px solid rgba(158,200,255,.2);border-radius:8px;background:rgba(158,200,255,.05);}' +
      '.bd-norec .bd-off-none{font-style:normal;margin:.2rem 0 0;font-size:.8rem;}' +
      '.bd-off-steps{margin:.3rem 0 0;padding-left:1.1rem;font:500 .84rem/1.5 "Barlow",sans-serif;color:#dce6f7;}' +
      '.bd-off-steps li{margin:.18rem 0;}' +
      '.bd-same-fold{border-top:1px solid rgba(158,200,255,.14);}' +
      '.bd-same-fold+.bd-same-fold{margin-top:0;}' +
      '.bd-same-sum{display:flex;align-items:center;justify-content:space-between;gap:.6rem;min-height:44px;cursor:pointer;list-style:none;}' +
      '.bd-same-sum::-webkit-details-marker{display:none;}' +
      '.bd-same-sum::after{content:"\\25B8";color:#9ec8ff;font-size:.8rem;transition:transform .15s;}' +
      '.bd-same-fold[open]>.bd-same-sum::after{transform:rotate(90deg);}' +
      '.bd-same-sum:focus-visible{outline:2px solid #9ec8ff;outline-offset:2px;border-radius:4px;}' +
      '.bd-same-t{font:700 .78rem/1.2 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#dce6f7;}' +
      '.bd-same-n{margin-left:auto;font:600 .72rem/1.2 "Barlow",sans-serif;color:#9ec8ff;}' +
      '.bd-same-list{list-style:none;margin:.1rem 0 .6rem;padding:0;font:500 .84rem/1.5 "Barlow",sans-serif;color:#dce6f7;}' +
      '.bd-same-list li{padding:.45rem 0;border-top:1px solid rgba(158,200,255,.1);}' +
      '.bd-same-list li:first-child{border-top:0;}' +
      '.bd-same-list a{color:#9ec8ff;}' +
      '.bd-off-steps time{color:#8aa0c4;margin-right:.25rem;}' +
      '.bd-off-x{color:#9fb4d4;}' +
      '.bd-off-src{font:500 .78rem/1.4 "Barlow",sans-serif;color:#8aa0c4;margin:.4rem 0 0;}' +
      '.bd-sec{margin-top:1.5rem;}' +
      // ── the letterhead ────────────────────────────────────────────────────
      // Flat, quiet, and above the fold: a census reads better as a list of facts
      // than as a card. Nothing here is a percentage and nothing here is a bar,
      // because a measure's topics are a set and not a distribution.
      '.bd-lh{margin-top:1rem;padding:.85rem .9rem;border:1px solid rgba(159,180,212,.16);border-radius:.7rem;background:rgba(255,255,255,.02);}' +
      // Identity, in the header, under the title. A two-column grid so the labels
      // form a readable spine and the whole block stays about as tall as the three
      // separate lines it replaced — the point of the move was to stop the page
      // repeating itself, not to spend the space saved on the same facts.
      '.bd-ident{display:grid;grid-template-columns:auto 1fr;gap:.24rem .7rem;margin:.45rem 0 .1rem;}' +
      '.bd-ident-fact{display:contents;}' +
      '.bd-ident-k{font:700 .62rem/1.5 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#8aa0c4;margin:0;}' +
      '.bd-ident-v{font:500 .84rem/1.45 "Barlow",sans-serif;color:#dce6f7;margin:0;}' +
      '.bd-ident-text{color:#7fb4ff;text-decoration:none;}' +
      '.bd-ident-text:hover{text-decoration:underline;}' +
      '.bd-ident-gap{color:#9fb4d4;font-style:italic;}' +
      '.bd-ident-sum{display:block;font:500 .84rem/1.5 "Barlow",sans-serif;color:#dce6f7;white-space:pre-line;}' +
      '.bd-ident-cite{display:block;margin-top:.2rem;font:600 .66rem/1.4 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#8aa0c4;}' +
      '.bd-crs-more{margin-top:.2rem;}' +
      '.bd-crs-more>summary{cursor:pointer;display:inline-flex;align-items:center;min-height:32px;padding:.1rem 0;font:700 .66rem/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#7fb4ff;}' +
      '.bd-crs-more>summary:focus-visible{outline:2px solid #9fdbff;outline-offset:2px;}' +
      '.bd-crs-more-body{margin:.2rem 0 0;font:500 .84rem/1.5 "Barlow",sans-serif;color:#dce6f7;}' +
      // The executive-act explainer. Reads as a process note, not an error state:
      // the lead sentence in full ink, the two qualifiers quieter beneath it.
      '.bd-execact-say{font:600 .95rem/1.6 "Barlow",sans-serif;color:#e6edf8;margin:0 0 .5rem;}' +
      '.bd-execact-cra,.bd-execact-st{font:500 .86rem/1.55 "Barlow",sans-serif;color:#9fb4d4;margin:0 0 .35rem;}' +
      '.bd-execact-st{color:#8ea6c6;font-style:italic;margin-bottom:0;}' +
      '.bd-summary-gap{color:#9fb4d4;font-style:italic;}' +
      '.bd-lh-gap{font:500 .8rem/1.45 "Barlow",sans-serif;color:#8aa0c4;font-style:italic;}' +
      '.bd-lh-teach{font:700 .9rem/1.4 "Barlow",sans-serif;color:#f3d774;margin:.2rem 0 .6rem;}' +
      '.bd-lh-tally{font:700 .68rem/1.4 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#bcd0f0;margin:0 0 .45rem;}' +
      '.bd-lh-chips{display:flex;flex-wrap:wrap;gap:.4rem;margin-bottom:.7rem;}' +
      '.bd-lh-chipw{display:inline-flex;align-items:center;gap:.18rem;}' +
      // One plain line under a topic: the chips stack, each with what the bill does on it.
      '.bd-lh-chips[data-bd-sum]{flex-direction:column;flex-wrap:nowrap;align-items:stretch;gap:.55rem;}' +
      '.bd-lh-topic{display:inline-flex;flex-direction:column;align-items:flex-start;gap:.2rem;}' +
      '.bd-lh-topic[data-has-line],.bd-lh-chips[data-bd-sum] .bd-lh-topic:has(.bd-lh-sum){flex:1 1 100%;display:flex;}' +
      '.bd-lh-sum{margin:0;padding:0 .15rem;font:500 .8rem/1.4 "Barlow",sans-serif;color:#c9d8f2;width:100%;}' +
      '.bd-lh-sum:empty{display:none;}' +
      '.bd-lh-sum>summary{list-style:none;display:block;cursor:default;}' +
      '.bd-lh-sum>summary::-webkit-details-marker,.bd-lh-sum>summary::marker{display:none;content:"";}' +
      '.bd-lh-sum:not([open]) .bd-lh-sum-body{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;}' +
      '.bd-lh-sum-body,.bd-lh-sum-body p,.bd-lh-sum-body ul{margin:0;padding:0;}' +
      '.bd-lh-sum-body ul{list-style:disc;padding-left:1.1rem;}' +
      '.bd-lh-sum-body li{margin:0 0 .2rem;}' +
      '.bd-lh-sum-more{display:none;margin-top:.15rem;font:700 .72rem/1.3 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#9fdbff;}' +
      '.bd-lh-sum-more::before{content:"Show full";}' +
      '.bd-lh-sum[open] .bd-lh-sum-more::before{content:"Show less";}' +
      '.bd-lh-sum[data-expandable]>summary{cursor:pointer;}' +
      '.bd-lh-sum[data-expandable] .bd-lh-sum-more{display:inline-block;min-height:1.4rem;}' +
      '.bd-lh-chip{display:inline-flex;flex-direction:column;align-items:flex-start;gap:.08rem;cursor:pointer;text-align:left;background:rgba(96,165,250,.1);border:1px solid rgba(126,180,255,.32);border-radius:.5rem;padding:.3rem .55rem;}' +
      '.bd-lh-chip:hover{background:rgba(96,165,250,.2);border-color:#9ec8ff;}' +
      '.bd-lh-chip-l{font:700 .8rem/1.15 "Barlow Condensed",sans-serif;color:#e6eefc;}' +
      // THE SAME COLOUR THIS TOPIC HAS EVERYWHERE ELSE. issue-colors.js hands the
      // chip its four tokens inline (see issueTint) and these rules spend them the
      // way the stance tree and the compare surfaces already do: `soft` for the
      // fill, the full colour for the edge and the focus ring, `ink` for the label.
      // A chip with no tokens — no issue-colors.js on the page — keeps the house
      // blue above, because the fallbacks in every var() below are the old values.
      //   The LANE LABEL IS NOT TINTED. Provenance is a word, not a hue: two chips
      // of one colour and different lanes is the correct rendering of a rider.
      '.bd-lh-chip[data-ic]{background:var(--pdx-ic-soft,rgba(96,165,250,.1));border-color:var(--pdx-ic,rgba(126,180,255,.32));}' +
      '.bd-lh-chip[data-ic] .bd-lh-chip-l{color:var(--pdx-ic-ink,#e6eefc);}' +
      '.bd-lh-chip[data-ic]:hover{background:var(--pdx-ic-wash,rgba(96,165,250,.2));border-color:var(--pdx-ic,#9ec8ff);}' +
      '.bd-lh-chip[data-ic]:focus-visible{outline:2px solid var(--pdx-ic,#7fb4ff);outline-offset:2px;}' +
      // THE VOTE CHIPS. One line each, and the line is the whole chip: a rail of
      // chips rather than a stack of cards, so two roll calls cost two lines of the
      // opening screen instead of two thirds of it. The margin is the one segment
      // drawn heavier, because it is the fact the chip exists to carry; nothing
      // here is coloured by outcome, since a Yea-heavy margin is not a good result
      // and this face does not grade votes.
      '.bd-lh-votes{display:flex;flex-direction:column;gap:.35rem;align-items:flex-start;}' +
      '.bd-lh-vchip{display:inline-flex;align-items:center;gap:.34rem;max-width:100%;cursor:pointer;text-align:left;background:rgba(159,180,212,.06);border:1px solid rgba(159,180,212,.2);border-radius:999px;padding:.3rem .68rem;font:600 .74rem/1.25 "Barlow",sans-serif;color:#cbd9ec;}' +
      '.bd-lh-vchip:hover{background:rgba(159,180,212,.13);border-color:rgba(126,180,255,.5);}' +
      '.bd-lh-vchip:focus-visible{outline:2px solid #7fb4ff;outline-offset:2px;}' +
      '.bd-lh-vch{font:700 .72rem/1.25 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#e6eefc;}' +
      '.bd-lh-vdate,.bd-lh-vres{color:#9fb4d4;}' +
      '.bd-lh-vtally{font:700 .82rem/1.2 "Barlow Condensed",sans-serif;color:#fff;font-variant-numeric:tabular-nums;}' +
      '.bd-lh-vdnv{font:600 .68rem/1.2 "Barlow Condensed",sans-serif;letter-spacing:.03em;color:#8aa0c4;}' +
      '.bd-lh-vgap{color:#8aa0c4;font-style:italic;}' +
      '.bd-lh-vsep{color:rgba(159,180,212,.45);}' +
      '.bd-h{font:700 1rem/1.1 "Barlow Condensed",sans-serif;letter-spacing:.03em;text-transform:uppercase;color:#fff;margin:0 0 .6rem;}' +
      '.bd-lead{font:500 .86rem/1.5 "Barlow",sans-serif;color:#9fb4d4;margin:0 0 .8rem;}' +
      '.bd-empty,.bd-note{font:500 .82rem/1.5 "Barlow",sans-serif;color:#8aa0c4;}' +
      '.bd-omni-row{border:1px solid rgba(159,180,212,.12);border-left:3px solid rgba(96,165,250,.5);border-radius:.6rem;padding:.6rem .7rem;margin-bottom:.5rem;background:rgba(255,255,255,.02);}' +
      // Family colour on the row: spine, soft border, and a wash that fades out before
      // the text. Wins over the plain/opposes spine; only a row that resolved to a core
      // family carries [data-ic]. Same custom properties as the chips (issue-colors.js).
      '.bd-omni-row[data-ic="on"],.bd-omni-row[data-ic="on"].bd-omni-opp{border-color:var(--pdx-ic-soft,rgba(159,180,212,.12));border-left:3px solid var(--pdx-ic);background:linear-gradient(90deg,var(--pdx-ic-wash,rgba(255,255,255,.02)) 0%,rgba(255,255,255,.02) 70%);}' +
      '.bd-omni-row[data-ic="on"] .bd-omni-issue.pdxc-ic{border-left:0;padding-left:0;}' +
      '.bd-omni-src{margin-top:6px}.bd-omni-src-link{font-size:.82rem;font-weight:600;color:#9fdbff;text-decoration:none}.bd-omni-src-link:hover,.bd-omni-src-link:focus-visible{text-decoration:underline}.bd-omni-acts{border-top:1px solid rgba(159,180,212,.22);padding-top:8px;margin-top:8px;display:flex;gap:.5rem;margin-top:.45rem;}' +
      '.bd-omni-act{flex:1 1 0;min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;padding:0 .6rem;border-radius:.6rem;border:1px solid var(--pdx-ic,rgba(159,180,212,.4));background:var(--pdx-ic-soft,transparent);color:var(--pdx-ic-ink,#dbe6f7);font:700 .72rem/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;text-decoration:none;cursor:pointer;}' +
      '.bd-omni-act:focus-visible{outline:2px solid #7fb4ff;outline-offset:2px;}' +
      '.bd-omni-opp{border-left-color:rgba(251,146,60,.55);}' +
      '.bd-omni-head{display:flex;flex-wrap:wrap;align-items:center;gap:.5rem;}' +
      '.bd-omni-issue{font:700 .9rem/1.2 "Barlow Condensed",sans-serif;color:#e6eefc;}' +
      '.bd-omni-link{background:none;border:0;padding:0;cursor:pointer;text-align:left;text-decoration:underline;text-decoration-color:rgba(126,180,255,.35);text-underline-offset:2px;}' +
      '.bd-omni-link:hover{color:#9ec8ff;text-decoration-color:#9ec8ff;}' +
      '.bd-lite-chips{display:flex;flex-wrap:wrap;gap:.55rem;margin-top:.3rem;}' +
      '.bd-glance-row{display:flex;flex-wrap:wrap;gap:.4rem;margin:.1rem 0 1.1rem;}' +
      '.bd-glance{display:inline-flex;align-items:center;gap:.3rem;font:700 .64rem/1 "Barlow Condensed",sans-serif;letter-spacing:.03em;color:#bcd0f0;background:rgba(159,180,212,.08);border:1px solid rgba(159,180,212,.2);border-radius:999px;padding:.32rem .62rem;}' +
      '.bd-glance-omni{color:#f6d873;background:rgba(245,200,66,.12);border-color:rgba(245,200,66,.38);}' +
      '.bd-issuejump .bd-person-name{color:#9ec8ff;}' +
      '.bd-legis{margin-top:.6rem;display:inline-block;}' +
      '.bd-eye{margin-top:.2rem;display:inline-block;}' +
      // The whole filter, in two rules. "all" matches neither, which is why the
      // default state shows every row and why a missing/unknown value does too.
      '.bd-svd-cap{font:700 .6rem/1.3 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#8aa0c4;margin:.1rem 0 .3rem;}' +
      '.bd-svd-count{font:700 .6rem/1 "Barlow Condensed",sans-serif;letter-spacing:.03em;color:#bcd0f0;background:rgba(159,180,212,.1);border:1px solid rgba(159,180,212,.22);border-radius:999px;padding:.16rem .45rem;}' +
      '.bd-eff{font:700 .6rem/1 "Barlow Condensed",sans-serif;letter-spacing:.03em;border-radius:999px;padding:.16rem .45rem;white-space:nowrap;}' +
      '.bd-eff-adv{color:#93c5fd;background:rgba(96,165,250,.14);border:1px solid rgba(96,165,250,.3);}' +
      '.bd-eff-opp{color:#fdba74;background:rgba(251,146,60,.14);border:1px solid rgba(251,146,60,.32);}' +
      '.bd-omni-why{font:500 .78rem/1.45 "Barlow",sans-serif;color:#9fb4d4;margin-top:.35rem;}' +
      '.bd-prov-weight{font:600 .72rem/1.4 "Barlow",sans-serif;color:#c9d6ea;margin-top:.3rem;}' +
      // The short line is the row's default text; an empty one takes no space.
      '.bd-omni-eff{font:500 .8rem/1.45 "Barlow",sans-serif;color:#c9d6ec;margin-top:.35rem;}' +
      '.bd-omni-eff:empty{display:none;}' +
      // "More" is the same native disclosure the prose fold and the roll drawers
      // use, with a 44px target; it opens only the longer text, never the row.
      '.bd-omni-more{margin-top:.1rem;}' +
      '.bd-omni-more-sum{display:inline-flex;align-items:center;min-height:44px;cursor:pointer;list-style:none;font:700 .66rem/1.2 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#9ec8ff;}' +
      '.bd-omni-more-sum::-webkit-details-marker{display:none;}' +
      '.bd-omni-more-sum::before{content:"\\25B8";margin-right:.3rem;}' +
      '.bd-omni-more[open] .bd-omni-more-sum::before{content:"\\25BE";}' +
      '.bd-omni-more-sum:focus-visible{outline:2px solid #7fb4ff;outline-offset:2px;}' +
      '.bd-omni-more .bd-omni-why{margin-top:0;}' +
      // The issue's own colour, from issue-colors.js through --pdx-ic*, on the
      // same pdxc-ic class a person-file drawer uses.
      '.bd-omni-issue.pdxc-ic{color:var(--pdx-ic-ink,#e6eefc);text-decoration-color:var(--pdx-ic,rgba(126,180,255,.35));border-left:3px solid var(--pdx-ic);padding-left:.4rem;}' +
      '.bd-lite-chips .bd-omni-issue.pdxc-ic{background:var(--pdx-ic-soft,transparent);border:1px solid var(--pdx-ic);border-radius:999px;padding:.25rem .6rem;}' +
      '.bd-issuejump.pdxc-ic{border-color:var(--pdx-ic);background:var(--pdx-ic-soft,transparent);}' +
      '.bd-issuejump.pdxc-ic .bd-person-name{color:var(--pdx-ic-ink,#9ec8ff);}' +
      '.bd-rc{border:1px solid rgba(159,180,212,.12);border-radius:.7rem;padding:.7rem .8rem;margin-bottom:.7rem;background:rgba(10,15,30,.4);}' +
      '.bd-rc-head{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.4rem;align-items:baseline;}' +
      '.bd-rc-q{font:700 .9rem/1.25 "Barlow Condensed",sans-serif;color:#fff;}' +
      '.bd-rc-meta{font:600 .68rem/1.2 "Barlow Condensed",sans-serif;letter-spacing:.03em;color:#8aa0c4;}' +
      '.bd-tallies{display:flex;flex-wrap:wrap;gap:.35rem;margin:.45rem 0;}' +
      '.bd-tally{font:700 .62rem/1 "Barlow Condensed",sans-serif;letter-spacing:.03em;border-radius:.35rem;padding:.2rem .45rem;color:#cbd9ec;background:rgba(159,180,212,.1);border:1px solid rgba(159,180,212,.2);}' +
      '.bd-tally-yea{color:#9ff0bd;background:rgba(74,222,128,.12);border-color:rgba(74,222,128,.3);}' +
      '.bd-tally-nay{color:#fca5a5;background:rgba(248,113,113,.12);border-color:rgba(248,113,113,.3);}' +
      // ── the folded prose ──────────────────────────────────────────────────
      // A closed disclosure has to look like something a reader is CHOOSING not
      // to open, so it is a full-width bar with its own hint text rather than a
      // bare caret. Open, it is body copy at reading width and nothing else.
      '.bd-foldsec{margin-top:1rem;}' +
      '.bd-fold{border:1px solid rgba(159,180,212,.16);border-radius:.6rem;background:rgba(10,15,30,.34);}' +
      '.bd-fold-sum{display:flex;flex-wrap:wrap;align-items:center;gap:.2rem .6rem;cursor:pointer;list-style:none;padding:.6rem .75rem;}' +
      '.bd-fold-sum::-webkit-details-marker{display:none;}' +
      '.bd-fold-sum:hover{background:rgba(255,255,255,.03);}' +
      '.bd-fold-sum:focus-visible{outline:2px solid #7fb4ff;outline-offset:-2px;}' +
      '.bd-fold-t{font:700 .84rem/1.2 "Barlow Condensed",sans-serif;letter-spacing:.03em;color:#e6eefc;}' +
      '.bd-fold-h{font:600 .66rem/1.3 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#8aa0c4;}' +
      '.bd-fold[open] .bd-fold-sum{border-bottom:1px solid rgba(159,180,212,.14);}' +
      '.bd-fold-in{padding:.7rem .75rem .85rem;}' +
      '.bd-fold-body{font:500 .88rem/1.6 "Barlow",sans-serif;color:#b9c8e0;margin:0;white-space:pre-line;}' +
      // ── the roll-call drawer ──────────────────────────────────────────────
      // Closed by default (see rollcallsSection). The summary is the door the
      // letterhead's vote strip promises, so it is styled as a control and not as
      // a caption, and it says how many names are behind it before it is opened.
      '.bd-rolldrop{margin-top:.5rem;border-top:1px solid rgba(159,180,212,.12);}' +
      '.bd-roll-sum{display:flex;flex-wrap:wrap;align-items:center;gap:.2rem .6rem;cursor:pointer;list-style:none;padding:.55rem .1rem;}' +
      '.bd-roll-sum::-webkit-details-marker{display:none;}' +
      '.bd-roll-sum:hover .bd-roll-sum-t{color:#9ec8ff;text-decoration:underline;}' +
      '.bd-roll-sum:focus-visible{outline:2px solid #7fb4ff;outline-offset:2px;}' +
      '.bd-roll-sum-t{font:700 .8rem/1.2 "Barlow Condensed",sans-serif;letter-spacing:.03em;color:#7fb4ff;}' +
      '.bd-roll-sum-n{font:600 .64rem/1.3 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#8aa0c4;}' +
      '.bd-rollbody{padding-bottom:.2rem;}' +
      '.bd-rf{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem .7rem;margin:.1rem 0 .35rem;}' +
      '.bd-rf-pills{display:flex;flex-wrap:wrap;gap:.3rem;}' +
      '.bd-rf-btn{font:700 .62rem/1 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#cbd9ec;background:rgba(159,180,212,.08);border:1px solid rgba(159,180,212,.22);border-radius:999px;padding:.3rem .6rem;cursor:pointer;}' +
      '.bd-rf-btn b{color:#e6eefc;font-weight:800;}' +
      '.bd-rf-btn[aria-pressed="true"]{color:#9ff0bd;background:rgba(74,222,128,.12);border-color:rgba(74,222,128,.35);}' +
      '.bd-rf-btn:focus-visible{outline:2px solid #7fb4ff;outline-offset:2px;}' +
      '.bd-rf-find{display:inline-flex;align-items:center;gap:.35rem;}' +
      '.bd-rf-find-l{font:700 .58rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#8aa0c4;}' +
      '.bd-rf-in{font:500 .78rem/1.3 "Barlow",sans-serif;color:#e6eefc;background:rgba(10,15,30,.6);border:1px solid rgba(159,180,212,.22);border-radius:.4rem;padding:.3rem .5rem;min-width:9rem;}' +
      '.bd-rf-in:focus-visible{outline:2px solid #7fb4ff;outline-offset:1px;}' +
      '.bd-rf-none{flex-basis:100%;font:500 .74rem/1.4 "Barlow",sans-serif;color:#fdba74;margin:0;}' +
      '.bd-rf-none:empty{display:none;}' +
      // The reader's own two filters over a list of several hundred names. Both
      // leave every row in the DOM: the position pills are one attribute on the
      // list, and the name search marks the misses. Nothing on this face is
      // counted from what is on screen, so neither can change a tally.
      '.bd-votes[data-bd-roll-view="yea"] .bd-vote-row:not([data-bd-pos="yea"]){display:none;}' +
      '.bd-votes[data-bd-roll-view="nay"] .bd-vote-row:not([data-bd-pos="nay"]){display:none;}' +
      '.bd-votes[data-bd-roll-view="present"] .bd-vote-row:not([data-bd-pos="present"]){display:none;}' +
      '.bd-votes[data-bd-roll-view="not_voting"] .bd-vote-row:not([data-bd-pos="not_voting"]){display:none;}' +
      '.bd-vote-row.bd-vhide{display:none;}' +
      '.bd-votes{margin-top:.4rem;display:flex;flex-direction:column;gap:.2rem;}' +
      '.bd-vote-row{display:flex;align-items:center;gap:.5rem;padding:.28rem .1rem;border-bottom:1px solid rgba(255,255,255,.04);}' +
      '.bd-vote-sum{display:flex;align-items:center;gap:.5rem;cursor:pointer;list-style:none;padding:.28rem .1rem;}' +
      '.bd-vote-sum::-webkit-details-marker{display:none;}' +
      '.bd-vote-exp>summary:hover{background:rgba(255,255,255,.03);}' +
      '.bd-vote-name{background:none;border:0;color:#cbd9ec;font:600 .84rem/1.2 "Barlow",sans-serif;cursor:pointer;padding:0;text-align:left;}' +
      '.bd-vote-name:hover{color:#9ec8ff;text-decoration:underline;}' +
      '.bd-rel{font:700 .54rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#7dd3fc;background:rgba(125,211,252,.12);border:1px solid rgba(125,211,252,.3);border-radius:999px;padding:.12rem .38rem;}' +
      '.bd-pos{margin-left:auto;font:700 .62rem/1 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;border-radius:.35rem;padding:.2rem .5rem;white-space:nowrap;}' +
      '.bd-pos-yea{color:#9ff0bd;background:rgba(74,222,128,.14);border:1px solid rgba(74,222,128,.32);}' +
      '.bd-pos-nay{color:#fca5a5;background:rgba(248,113,113,.14);border:1px solid rgba(248,113,113,.32);}' +
      '.bd-pos-neutral{color:#cbd9ec;background:rgba(159,180,212,.12);border:1px solid rgba(159,180,212,.28);}' +
      '.bd-svd-mini{display:inline-flex;gap:.25rem;margin-left:.2rem;}' +
      '.bd-svd-body{padding:.35rem 0 .5rem 1rem;display:flex;flex-direction:column;gap:.2rem;}' +
      '.bd-svd-row{display:flex;align-items:center;flex-wrap:wrap;gap:.4rem;}' +
      '.bd-svd-issue{font:500 .78rem/1.3 "Barlow",sans-serif;color:#b9c8e0;margin-right:auto;}' +
      '.bd-v{font:700 .58rem/1 "Barlow Condensed",sans-serif;letter-spacing:.03em;text-transform:uppercase;border-radius:999px;padding:.14rem .4rem;white-space:nowrap;}' +
      '.bd-v-consistent{color:#6ee7a0;background:rgba(74,222,128,.16);border:1px solid rgba(74,222,128,.35);}' +
      '.bd-v-contradicts{color:#fca5a5;background:rgba(248,113,113,.18);border:1px solid rgba(248,113,113,.4);}' +
      '.bd-v-mixed{color:#93c5fd;background:rgba(96,165,250,.16);border:1px solid rgba(96,165,250,.35);}' +
      '.bd-v-neutral{color:#9fb4d4;background:rgba(159,180,212,.12);border:1px solid rgba(159,180,212,.28);}' +
      '.bd-people{display:flex;flex-wrap:wrap;gap:.45rem;}' +
      '.bd-person{display:inline-flex;flex-direction:column;align-items:flex-start;gap:.05rem;cursor:pointer;text-align:left;' +
        'background:rgba(255,255,255,.04);border:1px solid rgba(159,180,212,.16);border-radius:.6rem;padding:.4rem .6rem;}' +
      '.bd-person:hover{border-color:rgba(96,165,250,.45);background:rgba(96,165,250,.08);}' +
      '.bd-person-name{font:700 .82rem/1.2 "Barlow Condensed",sans-serif;color:#e6eefc;}' +
      '.bd-person-role{font:600 .6rem/1 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#8aa0c4;}' +
      '.bd-rel-group{margin-bottom:.6rem;}' +
      '.bd-rel-lab{font:700 .64rem/1 "Barlow Condensed",sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#7d97bd;margin-bottom:.35rem;}' +
      '.bd-tl{list-style:none;margin:0;padding:0 0 0 .3rem;}' +
      '.bd-tl-item{display:flex;gap:.6rem;padding:.1rem 0 .6rem;border-left:2px solid rgba(159,180,212,.18);margin-left:.3rem;padding-left:.8rem;position:relative;}' +
      '.bd-tl-dot{position:absolute;left:-5px;top:.3rem;width:8px;height:8px;border-radius:50%;background:#7fb4ff;}' +
      // Stance-direction colours: green in line with the mapped topic, red against it, gray neither.
      '.bd-tl-item[data-bd-stance="support"] .bd-tl-dot{background:#4ade80;box-shadow:0 0 0 2px rgba(74,222,128,.25);}' +
      '.bd-tl-item[data-bd-stance="oppose"] .bd-tl-dot{background:#f87171;box-shadow:0 0 0 2px rgba(248,113,113,.25);}' +
      '.bd-tl-item[data-bd-stance="neutral"] .bd-tl-dot{background:#7f93b3;}' +
      '.bd-tl-item[data-bd-stance="support"]{border-left-color:rgba(74,222,128,.45);}' +
      '.bd-tl-item[data-bd-stance="oppose"]{border-left-color:rgba(248,113,113,.45);}' +
      '.bd-tl-item[data-bd-stance="support"] .bd-tl-label{color:#bbf7d0;}' +
      '.bd-tl-item[data-bd-stance="oppose"] .bd-tl-label{color:#fecaca;}' +
      '.bd-sr{position:absolute!important;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0;}' +
      '.bd-tl-body{display:flex;flex-direction:column;gap:.05rem;}' +
      '.bd-tl-date{font:700 .6rem/1 "Barlow Condensed",sans-serif;letter-spacing:.05em;text-transform:uppercase;color:#8aa0c4;}' +
      '.bd-tl-label{font:600 .86rem/1.3 "Barlow",sans-serif;color:#e6eefc;}' +
      '.bd-tl-label a{color:#9ec8ff;text-decoration:none;}.bd-tl-label a:hover{text-decoration:underline;}' +
      '.bd-tl-sub{font:500 .72rem/1.3 "Barlow Condensed",sans-serif;letter-spacing:.03em;color:#8aa0c4;}' +
      // The history shows the three latest milestones; the rest is behind one control.
      '.bd-tl-body{flex:1 1 auto;min-width:0;}' +
      '.bd-tl-body .bd-rc{margin:.35rem 0 0;}' +
      '.bd-tl-roll .bd-tl-dot{background:#9fdbd0;}' +
      '.bd-tl-foldli{list-style:none;margin-left:.3rem;padding:0 0 .6rem .8rem;border-left:2px solid rgba(159,180,212,.18);}' +
      '.bd-tl-fold>summary{cursor:pointer;min-height:32px;display:flex;align-items:center;font:700 .72rem/1 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#9ec8ff;}' +
      '.bd-tl-foldlist{list-style:none;margin:.3rem 0 0;padding:0;}' +
      '.bd-tl-foldlist .bd-tl-item{margin-left:0;}' +
      '.bd-sec[data-bd-tl]:not(:has(> [data-bd-tl-all][open])) [data-bd-tl-early]{display:none;}' +
      '.bd-tl-all{margin:.2rem 0 0;}' +
      '.bd-tl-all>summary{cursor:pointer;display:inline-flex;align-items:center;min-height:40px;padding:0 .9rem;border-radius:999px;border:1px solid rgba(245,200,66,.4);background:rgba(245,200,66,.08);color:#f6d873;font:700 .74rem/1 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;list-style:none;}' +
      '.bd-tl-all>summary::-webkit-details-marker{display:none;}' +
      '@media (max-width:640px){.bd-panel{width:100vw;max-height:100vh;margin:0;border-radius:0;}.bd-scroll{padding:1.1rem 1rem 2rem;}' +
        '.bd-actions{gap:.4rem;}.bd-actions .bd-btn{flex:1 1 auto;text-align:center;}' +
        '.bd-rc{padding:.6rem .6rem;}.bd-rc-head{flex-direction:column;align-items:flex-start;gap:.15rem;}' +
        '.bd-vote-row,.bd-vote-sum{flex-wrap:wrap;}.bd-pos{margin-left:auto;}' +
        '.bd-svd-mini{margin-left:0;flex-basis:100%;}.bd-title{font-size:1.35rem;}}' +
      // Phase 3: follow/share actions + provision tag.
      '.bd-actions{display:flex;flex-wrap:wrap;gap:.5rem;margin:.7rem 0 .2rem;}' +
      '.bd-btn{cursor:pointer;font:700 .74rem/1 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;' +
        'color:#cbd9ec;background:rgba(159,180,212,.08);border:1px solid rgba(159,180,212,.22);border-radius:999px;padding:.5rem .9rem;transition:background .15s,border-color .15s,color .15s;}' +
      '.bd-btn:hover{background:rgba(159,180,212,.16);color:#fff;}' +
      '.bd-follow.is-on{color:#f6d873;background:rgba(245,200,66,.14);border-color:rgba(245,200,66,.45);}' +
      '.bd-prov-tag{font:600 .58rem/1 "Barlow Condensed",sans-serif;letter-spacing:.04em;text-transform:uppercase;color:#8aa0c4;' +
        'background:rgba(159,180,212,.08);border:1px solid rgba(159,180,212,.16);border-radius:999px;padding:.16rem .45rem;}' +
      // ✒️ Axis B — standing. Contested reads amber (the same warning colour the
      // profile lane uses for a contested record); settled reads teal; an unknown
      // standing reads grey so it can never be mistaken for "in force".
      '.bd-stand{display:inline-flex;align-items:center;gap:.28rem;font:700 .62rem/1 "Barlow Condensed",sans-serif;' +
        'letter-spacing:.04em;text-transform:uppercase;border-radius:999px;padding:.2rem .5rem;white-space:nowrap;}' +
      '.bd-stand-clear{color:#9fdbd0;background:rgba(159,219,208,.12);border:1px solid rgba(159,219,208,.3);}' +
      '.bd-stand-contested{color:#f5c842;background:rgba(245,200,66,.13);border:1px solid rgba(245,200,66,.36);}' +
      '.bd-stand-none-chip{color:#93a4bd;background:rgba(147,164,189,.1);border:1px dashed rgba(147,164,189,.34);}' +
      '.bd-stand-log{margin-top:.55rem;border-left:2px solid rgba(159,180,212,.18);padding-left:.6rem;}' +
      '.bd-stand-entry{margin:.4rem 0;}' +
      '.bd-stand-head{display:flex;flex-wrap:wrap;align-items:center;gap:.4rem;}' +
      '.bd-stand-when{font:600 .68rem/1 "Barlow Condensed",sans-serif;color:#8aa0c4;letter-spacing:.03em;}' +
      '.bd-stand-who{font:500 .72rem/1.3 "Barlow",sans-serif;color:#9fb4d4;}' +
      '.bd-stand-src{margin-top:.3rem;}' +
      '.bd-stand-more{margin-top:.4rem;}' +
      '.bd-stand-more>summary{cursor:pointer;font:600 .68rem/1 "Barlow Condensed",sans-serif;letter-spacing:.04em;' +
        'text-transform:uppercase;color:#8aa0c4;}' +
      '.bd-stand-more[open]>summary{color:#cbd9ec;}' +
      '.bd-glance-contested{color:#f5c842;border-color:rgba(245,200,66,.36);}' +
      '@media(max-width:520px){.bd-stand{white-space:normal;text-align:left;}.bd-stand-head{gap:.3rem;}}' +

      // ══ THE PHONE ══════════════════════════════════════════════════════════
      // Last in the sheet on purpose: every rule here is an equal-specificity
      // override of something declared above, and "last one wins" is the only
      // thing making it win.
      //
      // Nothing in this block hides, folds or truncates anything. The ledger
      // still lists every mapped topic, the filter still opens on all of them,
      // and the bag panel still leads with the sentence about one instrument.
      // What changes is the size of the things a thumb has to hit and the space
      // reserved at the bottom of the sheet for the hardware.
      //
      // EVERY POINTER ON THIS FACE, AT 44px. The act face was built with a mouse
      // in mind and it showed: the filter pills were about 22px tall, the bag
      // chips 34, the close button 32, and the topic name in each ledger row —
      // the door into the dossier, the single most-tapped thing on the page —
      // was bare text with no padding at all. A door you have to aim at is a
      // door most people do not open. These are the same controls doing the same
      // things; they are just now the size of a fingertip.
      '@media (max-width:640px){' +
        // 100dvh, not 100vh: on a phone browser the visual viewport shrinks and
        // grows as the URL bar hides, and 100vh is the TALL one — so the bottom
        // of a 100vh panel sits behind the bar the moment it comes back. The
        // 100vh above stays as the fallback for anything that cannot parse dvh.
        '.bd-panel{max-height:100dvh;}' +
        // The last bag chip, the last provision, the last source link: none of
        // them should end underneath the home indicator. env() is 0 everywhere
        // that has no inset, so this is the same declaration on every device.
        '.bd-scroll{padding-bottom:calc(2rem + env(safe-area-inset-bottom,0px));}' +
        '.bd-close{width:44px;height:44px;top:.35rem;right:.4rem;}' +
        '.bd-rf-btn{min-height:44px;display:inline-flex;align-items:center;}' +
        '.bd-rf-in{min-height:44px;}' +
        '.bd-omni-link{min-height:44px;display:inline-flex;align-items:center;}' +
        // The letterhead's own doors: a topic chip and a vote chip are both taps,
        // and a 30px tap is a miss on a phone.
        '.bd-lh-chip{min-height:44px;justify-content:center;}' +
        '.bd-lh-vchip{min-height:44px;}' +
        '.bd-btn{min-height:44px;display:inline-flex;align-items:center;justify-content:center;}' +
        '.bd-person{min-height:44px;justify-content:center;}' +
        '.bd-vote-row,.bd-vote-sum{min-height:44px;}' +
        '.bd-vote-name{min-height:44px;display:inline-flex;align-items:center;}' +
        '.bd-stand-more>summary{min-height:44px;display:flex;align-items:center;}' +
        // The two new doors: the prose fold and the roll-call drawer.
        '.bd-fold-sum{min-height:44px;}' +
        '.bd-roll-sum{min-height:44px;}' +
      '}';
    var st = document.createElement('style');
    st.id = 'bd-css';
    st.textContent = css;
    document.head.appendChild(st);
  }

  // `sittingOf` is exported for the surfaces that hold an INDEX CARD rather than a
  // voting-record item: consistency.js owns the record-item reader (window.pdxBillSit
  // — measureIdent.session, else the congress) and this owns the card one, because
  // the two shapes spell the same fact differently and a caller guessing which is
  // which is how a door ends up addressing the wrong session.
  // The full record of a bill by printed number (what the panel loads), for a surface that has only a row.
  function detailFor(ref, sitting) {
    var bills = G('PDXBills');
    if (!bills || typeof bills.get !== 'function' || !bills.list) return Promise.resolve(null);
    return resolveId(ref, bills, sitting).then(function (id) { return id == null ? null : bills.get(id); }).then(function (d) { return d && d.measure ? d : null; }).catch(function () { return null; });
  }
  window.PDXBillDetail = { open: open, close: close, detailFor: detailFor, sittingOf: sittingKeyOfCard, crsRecord: crsRecord, crsBodyHtml: crsBodyHtml, loadCrs: loadCrs };

  // ── Deep-link routing ───────────────────────────────────────────────────────
  // The bill's address is /b/<sitting>/<number>. On that document the path does
  // NOT open the panel (see onOwnDocument below). Anywhere else the path is read
  // too — a device whose service worker still answers /b/ with an older homepage
  // shell lands here — and a legacy #bill/<sitting>/<number> link still opens, with the hash dropped
  // from the bar as it does. Nothing here writes #bill/.
  //
  // The /b/ document's empty — an address the archive does not hold — opens
  // nothing: the body already says so, and a panel would only say "could not load".
  //
  // THE DOCUMENT LEADS. On bill.html (window.__PDX_BILL_DOC) the bill's own
  // address does not open the panel by itself: the seam — number, sitting, title,
  // the issue list — IS the page, and the panel opens only from the document's one
  // control. A homepage shell that answers /b/ (an old service worker) carries no
  // seam, so it still opens from the path, as it always has.
  var DOC_PATH = '';
  try { if (window.__PDX_BILL_DOC) DOC_PATH = String(location.pathname || ''); } catch (e) { DOC_PATH = ''; }
  function onOwnDocument() { return !!DOC_PATH && String(location.pathname || '') === DOC_PATH; }
  function sameBill(b) {
    var ov = document.getElementById('pdx-bd-overlay');
    return !!(ov && !ov.hidden && _current && b && _current.number === b.number &&
      String(_current.sitting || _current.congress || '') === String(b.sitting || ''));
  }
  function routeHash() {
    var h = String(location.hash || '');
    var m = h.match(/^#bill\/([^/]*)\/(.+)$/);
    if (!m) return false;
    var b = null;
    try { b = { sitting: decodeURIComponent(m[1] || ''), number: decodeURIComponent(m[2] || '') }; } catch (e) { return false; }
    // Already showing this bill — just take the hash back out of the bar.
    if (sameBill(b)) { stripBillHash(); return true; }
    var bills = G('PDXBills');
    if (!bills || !bills.list) return false;
    // The first segment is a SITTING: "119" for a congress, "2024GS" for a state
    // session. It is not sent as ?congress= any more, because a state row has no
    // congress and that filter would exclude the very bill being asked for.
    open(b.number, b.sitting, { arrival: true });
    return true;
  }
  function routePath(opts) {
    var b = pathBill();
    if (!b) return false;
    if (onOwnDocument()) return false;
    try { if (document.querySelector('[data-pdx-bill-empty]')) return false; } catch (e) {}
    if (sameBill(b)) return true;
    var bills = G('PDXBills');
    if (!bills || !bills.list) return false;
    open(b.number, b.sitting, opts || { arrival: true });
    return true;
  }
  function routeHistory() {
    if (!onOwnDocument() || String(location.hash || '') !== '#history') return false;
    var b = pathBill();
    if (!b) return false;
    try { if (document.querySelector('[data-pdx-bill-empty]')) return false; } catch (e) {}
    _wantHistory = true;
    open(b.number, b.sitting, { arrival: true });
    return true;
  }
  function route() { if (!routeHash() && !routeHistory()) routePath(); }
  window.addEventListener('hashchange', routeHash);
  // Back and Forward. A /b/ entry this panel pushed reopens its bill; stepping
  // off one closes the panel without writing to the bar the browser just moved.
  window.addEventListener('popstate', function () {
    if (routePath({ fromPop: true })) return;
    var ov = document.getElementById('pdx-bd-overlay');
    if (ov && !ov.hidden && (!pathBill() || onOwnDocument())) close({ fromPop: true });
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', route);
  else route();
})();
