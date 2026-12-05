/* ═══════════════════════════════════════════════════════════════════════════
   share-record-image.js — "Share as image" for ONE record
   ────────────────────────────────────────────────────────────────────────────
   window.PDXShareRecordImage

   Social sites strip or bury links, so a post that says "here is the vote"
   needs the vote itself in the picture. This draws one record — a roll-call
   vote, a state legislature floor vote, or a stated position — as a 1080×1350
   PNG (portrait; works on X, Instagram and Facebook), then hands it to the
   native share sheet, with a save-the-image fallback.

   THE IMAGE HAS TO STAND ON ITS OWN, because the link may not survive:
     · who: name, portrait when one loads cleanly, office
     · what: bill number + title + the vote cast + the question + the date,
       or the stated position with its topic
     · what kind of evidence: Vote / Own words / Quoted in news (the same labels
       stance cards already show; a stance with no clear type gets no label)
     · where to check it: the source written out in text ("U.S. Senate roll
       call 269 · 119th Congress, 2nd session · Nov 19, 2026 · senate.gov")
     · how to get back: PolitiDex + the plain address politidex.fyi/p/<slug>

   WHAT IT NEVER DRAWS. No score, no verdict, no said-vs-did judgement, no
   pattern. A vote is drawn in neutral slate whether it was Yea or Nay — no
   green/red framing. The only colour accent is the issue's family colour
   (PDXIssueColors), the same chip colour the topic wears everywhere else.

   LOADED ON DEMAND. Nothing references this file from a document. The Share
   button (PDXShareLinks.recordImageButtonHtml, share-links.js) lazy-loads it
   the first time it is tapped, so no page pays for it until someone shares.
   It reads no network except the portrait (through the same-origin image
   proxy, so the canvas is never tainted) and writes nothing anywhere.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.PDXShareRecordImage) return;

  var W = 1080, H = 1350, PAD = 64;
  var SITE = 'politidex.fyi';
  // Every value below is the site's own, read from its CSS (see the PR notes):
  //   page ground #0a0f1e ............ app.css body
  //   portrait frame / hero ........... app.css .profile-hero-photo (gradient 30,53,96 → 10,15,30, 1px white .12, radius .9rem)
  //   eyebrow #7596c0, office #b9cae3 . app.css .profile-eyebrow / .profile-office
  //   card fill / border .............. spotlight-overlay.css .pdxis-ev-card (white .035 / .08)
  //   neutral tag / pill .............. voting-record.js .vr-pos-neutral, .vr-tag; app.css .stance-ev-type
  //   stance pill colours ............. spotlight-overlay.css .pdxis-stance-supported / -opposed / -mixed
  //   topic chips ..................... issue-colors.js (PDXIssueColors: color / soft / ink per core family)
  //   fonts ........................... Bebas Neue (name, bill), Barlow Condensed (labels), Barlow (body)
  //   brand red #E20B13 + gold #f5c842  assets/politidex-wordmark.png, app.css gold accents
  var BG = '#0a0f1e';
  var INK = '#ffffff', INK2 = '#cbd9ec', INK3 = '#8ea4c6', EYEBROW = '#7596c0', OFFICE = '#b9cae3', META_K = '#7d90ae';
  var GOLD = '#f5c842', BRAND_RED = '#E20B13';
  var SLATE = '#94a3b8';
  var CARD = 'rgba(255,255,255,0.035)', CARD_LINE = 'rgba(255,255,255,0.08)';
  var NEUTRAL_BG = 'rgba(159,180,212,0.14)', NEUTRAL_LINE = 'rgba(159,180,212,0.30)', NEUTRAL_INK = '#dbe6f5';
  var STANCE_PILL = {
    SUPPORTS: { c: '#4fd6b3', bg: 'rgba(45,212,164,0.13)', line: 'rgba(45,212,164,0.42)' },
    OPPOSES:  { c: '#ff9d84', bg: 'rgba(248,113,90,0.13)', line: 'rgba(248,113,90,0.42)' },
    MIXED:    { c: '#f3cb5c', bg: 'rgba(245,193,66,0.13)', line: 'rgba(245,193,66,0.42)' }
  };
  var DISPLAY = '"Bebas Neue", "Barlow Condensed", "Arial Narrow", sans-serif';
  var COND = '"Barlow Condensed", "Arial Narrow", "Roboto Condensed", sans-serif';
  var SANS = 'Barlow, Inter, "Helvetica Neue", Arial, sans-serif';
  var EV_LABEL = { vote: 'VOTE', own_words: 'OWN WORDS', quoted_in_news: 'QUOTED IN NEWS' };
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // ── small pure helpers ──────────────────────────────────────────────────────
  function str(v) { return v == null ? '' : String(v); }
  function clean(v) {
    // Stance text is authored HTML in places (entities, the odd <em>). The canvas
    // draws characters, so tags go and the common entities are decoded.
    return str(v).replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, function (m, n) {
        try { return String.fromCodePoint(+n); } catch (e) { return ''; }
      })
      .replace(/\s+/g, ' ').trim();
  }
  // A calendar date. A bare YYYY-MM-DD is printed as written (no timezone shift);
  // a timestamp is printed in the reader's local day, the way the vote card on the
  // page prints it, so the image and the card never disagree about the day.
  function dayText(d) {
    var s = str(d).trim();
    if (!s) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (m) return MONTHS[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1];
    var t = new Date(s);
    if (isNaN(t.getTime())) return '';
    // A timestamp at exactly 00:00:00Z is a date the source gave without a time (the roll-call
    // list stores some that way); read it as that calendar day, not the evening before.
    if (/T00:00:00(\.000)?Z$/.test(s)) return MONTHS[t.getUTCMonth()] + ' ' + t.getUTCDate() + ', ' + t.getUTCFullYear();
    return MONTHS[t.getMonth()] + ' ' + t.getDate() + ', ' + t.getFullYear();
  }
  function hostOf(u) {
    var m = /^https?:\/\/([^\/?#:]+)/i.exec(str(u));
    return m ? m[1].toLowerCase().replace(/^www\./, '') : '';
  }
  function ordinal(n) {
    n = +n;
    var s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }
  function slugUrl(pid) { return SITE + '/p/' + str(pid); }

  // ── who ─────────────────────────────────────────────────────────────────────
  function profileOf(pid) {
    var p = null;
    try { p = (window.PROFILES && window.PROFILES[pid]) || (window.CMP_DATA && window.CMP_DATA[pid]) || null; } catch (e) {}
    return p || {};
  }
  var PARTY = { R: 'Republican', D: 'Democratic', I: 'Independent', L: 'Libertarian', G: 'Green' };
  function personFor(rec) {
    var p = profileOf(rec.pid);
    var name = clean(rec.name || p.name || p.fullName || p.displayName || '');
    var office = clean(rec.office || p.office || p.title || '');
    var place = [];
    if (p.state && office.indexOf(String(p.state)) < 0) place.push(clean(p.state));
    if (p.district && office.indexOf(String(p.district)) < 0) place.push(clean(p.district));
    var party = p.party ? (PARTY[String(p.party)] || (String(p.party).length > 1 ? clean(p.party) : '')) : '';
    return { name: name || 'Unknown official', office: office, place: place.join(' · '), party: party };
  }

  // ── what: one record, normalized from whichever surface it came from ───────
  var VR_WORD = { yea: 'YEA', aye: 'YEA', yes: 'YEA', nay: 'NAY', no: 'NAY', present: 'PRESENT', not_voting: 'DID NOT VOTE' };
  var CHAMBER = { house: 'U.S. House', senate: 'U.S. Senate' };

  // A roll call from the Voting Record / the issue drawer (the /api/voting-record item shape).
  function fromVrItem(it, pid) {
    it = it || {};
    var pos = str(it.position).toLowerCase();
    var ch = str(it.chamber).toLowerCase().trim();
    var chamber = CHAMBER[ch] || clean(it.chamber).replace(/\b\w/g, function (c) { return c.toUpperCase(); });
    var date = dayText(it.date);
    var src = it.source || {};
    var host = hostOf(src.url);
    var cite = [];
    if (it.rollNumber) cite.push(chamber + ' roll call ' + it.rollNumber);
    else cite.push(chamber ? chamber + ' recorded vote' : 'Recorded vote');
    if (it.congress) cite.push(ordinal(it.congress) + ' Congress' + (it.session ? ', ' + ordinal(it.session) + ' session' : ''));
    if (date) cite.push(date);
    if (host) cite.push(host);
    var issueKey = (it.issues && it.issues[0] && it.issues[0].issueKey) || it.issueKey || '';
    return {
      kind: 'vote', pid: str(pid || it.pid), evType: 'vote',
      eyebrow: 'Recorded vote' + (chamber ? ' · ' + chamber : ''),
      ident: clean(it.number), title: clean(it.title),
      vote: VR_WORD[pos] || clean(pos).toUpperCase() || 'VOTE',
      question: clean(it.action), result: clean(it.result), date: date,
      issueKey: issueKey,
      topics: issueKey ? [{ key: issueKey, label: issueLabelOf(issueKey) }] : [],
      tags: ['Recorded vote'].concat(chamber ? [chamber] : []),
      note: it.isProcedural ? 'Procedural vote — check the question to see what a Yea did.' : '',
      citation: cite.join(' · '), sourceUrl: str(src.url)
    };
  }

  // A floor vote from "State legislature votes" (the ?view=state-votes item shape).
  function fromStateVote(it, pid) {
    it = it || {};
    var date = dayText(it.date);
    var host = hostOf(it.sourceUrl);
    var res = clean(it.resultLabel);
    if (res && it.tally && it.tally.yes != null) res += ' ' + it.tally.yes + '–' + it.tally.no;
    var legislature = clean(it.stateName) ? clean(it.stateName) + ' Legislature' : 'State legislature';
    var cite = [legislature + ' floor vote'];
    if (it.bill) cite.push(clean(it.bill));
    if (date) cite.push(date);
    cite.push(host || 'openstates.org');
    if (!it.longTitle && !it.billTitle) cite.push('via Open States');
    var w = str(it.voteWord || it.vote).trim();
    // The motion text carries the outcome and the tally after a colon ("H 3rd Reading:Failed
    // 30-31-1-0-0"); both are printed on the Result line, so the Question keeps only the motion.
    var motion = clean(it.motion).replace(/\s*:\s*(passed|failed|adopted|rejected|pass|fail|do pass|do not pass|concur|not concur)\b.*$/i, '')
      .replace(/\s*:?\s*\d+(?:-\d+){2,}\s*$/, '').trim();
    var tk = str(it.issueKey);
    return {
      kind: 'state_vote', pid: str(pid || it.pid), evType: 'vote',
      eyebrow: 'State legislature vote' + (it.chamberLabel ? ' · ' + clean(it.chamberLabel) : ''),
      ident: clean(it.bill), title: clean(it.title),
      // The official long title ("AN ACT relating to ...") when the vote row carries it. Official text only.
      longTitle: clean(it.longTitle || it.billTitle || ''),
      vote: w ? w.toUpperCase() : 'VOTE',
      question: motion, result: res, date: date, issueKey: tk,
      topics: tk ? [{ key: tk, label: issueLabelOf(tk) }] : [],
      tags: ['State legislature vote'].concat(it.chamberLabel ? [clean(it.chamberLabel)] : []),
      note: 'A state vote, not a vote in Congress.',
      citation: cite.join(' · '), sourceUrl: str(it.sourceUrl)
    };
  }

  // A stated position from a stance card (ISSUE_STANCE_DATA / pipeline card shape).
  var STANCE_WORD = { support: 'SUPPORTS', oppose: 'OPPOSES', mixed: 'MIXED' };
  function evTypeOf(s) {
    try { if (typeof window._pdxEvidenceType === 'function') return window._pdxEvidenceType(s) || null; } catch (e) {}
    var g = s && s.evidenceType;
    return (g === 'vote' || g === 'own_words' || g === 'quoted_in_news') ? g : null;
  }
  // Plain headline subject for a stance: the linked bill when the data links one ("H.R. 1,
  // One Big Beautiful Bill Act"), else the stance's own topic label. Never invented.
  function stripIdent(t) { return clean(t).replace(/^[A-Za-z.\s]*\d+\s*[—–-]\s*/, ''); }
  function billSubject(v) {
    var title = stripIdent(v.title).replace(/\s*\([^)]*\)\s*$/, '').trim();
    var id = clean(v.ident || v.number);
    if (id && title) return id + ', ' + title;
    return id || title;
  }
  // The specific part of a stance topic, when the topic is more precise than the
  // broad issue-map key. "H.R. 1: Extending the 2017 Tax Law" under lower_taxes
  // becomes "Extending the 2017 Tax Law" once the bill ident is already on the card.
  // Never invents a label: if the topic is just the family name, there is no specific part.
  function specificTopicOf(topic, familyLabel, ident) {
    var t = clean(topic);
    if (!t) return '';
    if (familyLabel && t.toLowerCase() === familyLabel.toLowerCase()) return '';
    var id = clean(ident);
    if (id) {
      var esc = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*');
      var stripped = t.replace(new RegExp('^' + esc + '\\s*[:—–-]\\s*', 'i'), '').trim();
      if (stripped && stripped.toLowerCase() !== t.toLowerCase()) return stripped;
    }
    var m = /^(?:[A-Z]{1,4}\.?\s*)+\d+[A-Z]?\s*[:—–-]\s*(.+)$/i.exec(t);
    return m ? clean(m[1]) : t;
  }
  function citeOf(src) {
    src = src || {};
    var label = clean(src.label).replace(/^Source:\s*/i, '');
    var host = hostOf(src.url || src.link);
    var d = dayText(src.date || '');
    var out = [];
    if (label) out.push(label);
    if (d && label.indexOf(d) < 0 && !/\d{4}-\d{2}-\d{2}/.test(label)) out.push(d);
    if (host && label.toLowerCase().indexOf(host) < 0) out.push(host);
    return out.join(' · ');
  }
  // Find the roll call a stance's own source or evidence line names. Exact match only: a
  // Senate LIS url (vote_<congress>_<session>_<roll>), a House clerk url (evs/YEAR/rollN.xml
  // or /Votes/YEARNNN), or "<Chamber> Roll Call Vote N" with a year in the evidence line. Zero or several matches = no linked vote.
  function findLinkedVote(s, items) {
    if (!s || !items || !items.length) return null;
    var url = str(s.source && s.source.url), ev = str(s.evidence) + ' ' + str(s.detail);
    var want = null, m;
    if ((m = /vote_(\d+)_(\d)_0*(\d+)\.htm/i.exec(url))) want = { chamber: 'senate', congress: +m[1], session: +m[2], roll: +m[3] };
    else if ((m = /clerk\.house\.gov\/evs\/(\d{4})\/roll0*(\d+)\.xml/i.exec(url))) want = { chamber: 'house', year: +m[1], roll: +m[2] };
    else if ((m = /clerk\.house\.gov\/Votes\/(\d{4})(\d+)/i.exec(url))) want = { chamber: 'house', year: +m[1], roll: +m[2] };
    else if ((m = /\b(Senate|House)\s+Roll\s*Call(?:\s+Vote)?\s+#?(\d+)/i.exec(ev))) {
      var y = /\b(20\d\d)\b/.exec(ev);
      if (y) want = { chamber: m[1].toLowerCase(), year: +y[1], roll: +m[2] };
    }
    if (!want) return null;
    var hits = items.filter(function (it) {
      if (!it || it.kind !== 'vote' || !/^(yea|nay|present|not_voting)$/.test(str(it.position))) return false;
      if (str(it.chamber).toLowerCase() !== want.chamber || +it.rollNumber !== want.roll) return false;
      if (want.congress) return +it.congress === want.congress && +it.session === want.session;
      var d = new Date(it.date);
      return !isNaN(d.getTime()) && d.getUTCFullYear() === want.year;
    });
    return hits.length === 1 ? hits[0] : null;
  }
  function yearOf(v) {
    var n = +v;
    return (n >= 1900 && n <= 2100) ? n : null;
  }
  // Official "what this part of the bill does," including optional timed parts
  // stored on the stance (label, span, text, start, end). The renderer never
  // invents a split: no parts means the plain paragraph is drawn instead.
  function whatItDoesOf(s) {
    var w = s && s.whatItDoes;
    var raw = (w && Array.isArray(w.parts) && w.parts.length) ? w.parts
      : (s && Array.isArray(s.whatItDoesParts) ? s.whatItDoesParts : null);
    var parts = [];
    if (raw) {
      raw.forEach(function (p) {
        if (!p || !clean(p.text)) return;
        var start = yearOf(p.start);
        var hasEnd = p.end != null && p.end !== '';
        var end = hasEnd ? yearOf(p.end) : null;
        parts.push({
          label: clean(p.label),
          span: clean(p.span),
          text: clean(p.text),
          start: start,
          end: end,
          open: !!start && !hasEnd
        });
      });
    }
    var text = w ? clean(w.text) : '';
    if (!text && !parts.length) return null;
    var src = (w && w.source) || {};
    var cite = clean(src.cite);
    if (!cite) {
      var lab = clean(src.label), d = dayText(src.date || '');
      cite = [lab, d].filter(Boolean).join(', ');
    }
    // `line` is the one plain sentence the person-first stance card prints about the bill.
    return { text: text, line: w ? clean(w.line) : '', cite: cite, host: hostOf(src.url), parts: parts };
  }
  function whatItDoesScale(parts) {
    var starts = [], ends = [], open = false, i;
    for (i = 0; i < (parts || []).length; i++) {
      if (parts[i].start) starts.push(parts[i].start);
      if (parts[i].end) ends.push(parts[i].end);
      else if (parts[i].start) open = true;
    }
    if (!starts.length) return null;
    var from = starts[0], to = starts[0], j;
    for (j = 1; j < starts.length; j++) {
      if (starts[j] < from) from = starts[j];
      if (starts[j] > to) to = starts[j];
    }
    for (j = 0; j < ends.length; j++) if (ends[j] > to) to = ends[j];
    // An open-ended part runs well past the last end year, so an early stop reads as early.
    if (open) to = Math.max(to + 8, from + 11);
    if (to <= from) to = from + 3;
    return { from: from, to: to, open: open };
  }

  // ── Every vote on a stance's own topic key ───────────────────────────────────────────────
  // Read-only. The same primitives the stance engine uses (stance-helpers.js): the mapping is
  // found by EXACT issueKey (a record that maps one key both ways has no direction on it), the
  // direction comes from _voteEffectiveSupport (Yea/Nay x supportMeaning, with the procedural
  // inversion) and the verdict from _stanceVoteVerdict. Those two are read off window when the
  // profile page has them loaded; the copies below are line-for-line the same rules and only
  // run where stance-helpers.js is absent (tests, a bare page). The #1397 parent-only fallback
  // is not repeated here: it only applies to a key that names a parent and has no votes of its
  // own, and this card lists only votes the exact key has. No scoring change, nothing written.
  var BOTH_SIDES = 'both_sides';
  function mappingFor(item, key) {
    if (!item || !item.issues || !item.issues.length) return null;
    var first = null, sup = false, opp = false;
    for (var i = 0; i < item.issues.length; i++) {
      var m = item.issues[i];
      if (!m || m.issueKey !== key) continue;
      if (!first) first = m;
      if (m.supportMeaning === 'yea_opposes') opp = true; else sup = true;
    }
    if (!first) return null;
    if (!(sup && opp)) return first;
    var both = {};
    for (var k in first) if (Object.prototype.hasOwnProperty.call(first, k)) both[k] = first[k];
    both.supportMeaning = BOTH_SIDES;
    return both;
  }
  function effectiveSupport(item, meaning) {
    try { if (typeof window._voteEffectiveSupport === 'function') return window._voteEffectiveSupport(item, meaning); } catch (e) {}
    var p = str(item.position), adv = p === 'yea' ? true : p === 'nay' ? false : null;
    if (adv === null || meaning === BOTH_SIDES) return null;
    if (item.advanceInverted) adv = !adv;
    return meaning === 'yea_opposes' ? !adv : adv;
  }
  function stanceVerdict(stance, eff) {
    try { if (typeof window._stanceVoteVerdict === 'function') return window._stanceVoteVerdict(stance, eff); } catch (e) {}
    if (!stance) return 'no_stance';
    if (eff === null || typeof eff === 'undefined') return 'no_position';
    if (stance === 'mixed') return 'mixed';
    if (stance === 'support') return eff ? 'consistent' : 'contradicts';
    if (stance === 'oppose') return eff ? 'contradicts' : 'consistent';
    return 'mixed';
  }
  // The profile page's own words for the two directions (profiles-full.js VMAP).
  var TOPIC_WORD = { consistent: 'Backs it up', contradicts: 'Contradicts' };
  // Roll-call votes only (a co-sponsorship is not a vote). One entry per bill and direction:
  // a bill has many roll calls (motions, amendments, passage), so each is counted, and the row
  // shows its latest recorded vote on the bill itself, falling back to the latest procedural one.
  function topicVotes(s, items) {
    s = s || {};
    var key = str(s.issueKey), stance = str(s.issueStance || s.pos).toLowerCase();
    if (!key || (stance !== 'support' && stance !== 'oppose') || !items || !items.length) return null;
    var groups = {}, order = [], votes = 0, procedural = 0;
    items.forEach(function (it) {
      if (!it || it.kind !== 'vote' || !/^(yea|nay)$/.test(str(it.position))) return;
      var m = mappingFor(it, key);
      if (!m) return;
      var v = stanceVerdict(stance, effectiveSupport(it, m.supportMeaning));
      if (v !== 'consistent' && v !== 'contradicts') return;
      votes++;
      if (it.isProcedural) procedural++;
      var gk = [it.congress, clean(it.number), v].join('|');
      var g = groups[gk];
      if (!g) { g = groups[gk] = { ident: clean(it.number), title: clean(it.title), congress: it.congress, verdict: v, n: 0, best: null }; order.push(gk); }
      g.n++;
      var rank = function (x) { return (x.isProcedural ? 0 : 1) * 1e15 + new Date(x.date).getTime(); };
      if (!g.best || rank(it) > rank(g.best)) g.best = it;
    });
    if (!order.length) return null;
    var rows = order.map(function (gk) {
      var g = groups[gk], b = g.best, ch = str(b.chamber).toLowerCase().trim();
      return {
        ident: g.ident, congress: g.congress, verdict: g.verdict, votes: g.n,
        title: stripIdent(g.title).replace(/\s*\([^)]*\)\s*$/, '').trim() || clean((b.measureIdent && b.measureIdent.officialTitle) || ''),
        vote: str(b.position).toLowerCase() === 'yea' ? 'Yea' : 'Nay',
        date: dayText(b.date), time: new Date(b.date).getTime() || 0,
        chamber: CHAMBER[ch] || '', roll: b.rollNumber || '',
        label: clean(b.source && b.source.label).replace(/\s*\([^)]*\)\s*/g, ' ').trim()
      };
    });
    return { key: key, votes: votes, procedural: procedural, rows: rows };
  }
  // The block the stance card prints. More than one bill on the topic, or nothing is added.
  // The bill already shown in the VOTE RECORD block is counted but not listed a second time.
  var TOPIC_MAX = 6;
  function topicBlockOf(t, featuredIdent, pid) {
    if (!t || !t.rows || t.rows.length < 2) return null;
    var backs = t.rows.filter(function (r) { return r.verdict === 'consistent'; }).length;
    var cuts = t.rows.length - backs;
    var shown = t.rows.filter(function (r) { return !featuredIdent || r.ident !== featuredIdent; });
    if (!shown.length) return null;
    shown.sort(function (a, b) {
      if (a.verdict !== b.verdict) return a.verdict === 'consistent' ? -1 : 1;
      return b.time - a.time;
    });
    var list = shown.slice(0, TOPIC_MAX), more = shown.length - list.length;
    var groups = {};
    list.forEach(function (r) {
      var k = (r.label || r.chamber) + '|' + r.chamber;
      (groups[k] = groups[k] || { label: r.label || r.chamber, rolls: [] }).rolls.push(r.roll);
    });
    var cites = Object.keys(groups).map(function (k) {
      var g = groups[k], rolls = g.rolls.filter(Boolean);
      return 'Votes listed: ' + g.label + (rolls.length ? ' roll call' + (rolls.length > 1 ? 's ' : ' ') + rolls.join(', ') : '');
    });
    return {
      backs: backs, cuts: cuts, bills: t.rows.length, votes: t.votes, procedural: t.procedural || 0,
      featured: featuredIdent && shown.length < t.rows.length ? featuredIdent : '',
      rows: list, more: more, cites: cites, moreUrl: pid ? slugUrl(pid) : ''
    };
  }

  function fromStance(s, pid, extra) {
    s = s || {};
    extra = extra || {};
    var src = s.source || {};
    var srcs = Array.isArray(s.sources) ? s.sources : [];
    var date = dayText(s.date || s.statedOn || s.publishedAt || (s.pipeline && (s.pipeline.date || s.pipeline.publishedAt)) ||
      (srcs[0] && srcs[0].date) || '');
    var t = evTypeOf(s);
    var linked = extra.vote ? fromVrItem(extra.vote, pid) : null;
    var key = str(s.issueKey);
    var topicLabel = clean(s.topic) || (key ? issueLabelOf(key) : '');
    var familyLabel = key ? issueLabelOf(key) : '';
    var billIdent = linked ? clean(linked.ident) : '';
    var billTitle = linked ? stripIdent(linked.title).replace(/\s*\([^)]*\)\s*$/, '').trim() : '';
    var specificTopic = specificTopicOf(topicLabel, familyLabel, billIdent);
    var connector = (billIdent || billTitle) && familyLabel ? 'One topic in this bill' : '';
    var wid = whatItDoesOf(s);
    // Further evidence lines, each with its own outlet and date, from the stance's own sources list.
    var more = [];
    srcs.forEach(function (x) {
      if (!x || more.length >= 2) return;
      var link = str(x.link || x.url);
      if (link && link === str(src.url) && !x.excerpt) return;
      var ex = clean(x.excerpt);
      if (!ex) return;
      more.push({ text: ex, cite: citeOf({ label: x.label, date: x.date, url: link }) });
    });
    var cites = [];
    var main = citeOf(Object.assign({}, src, { date: srcs[0] && str(srcs[0].link) === str(src.url) ? srcs[0].date : '' }));
    if (main) cites.push('Stated position: ' + main);
    if (linked) cites.push('Vote: ' + linked.citation);
    var topic = topicBlockOf(extra.topic, billIdent, str(pid || s.pid));
    if (topic) topic.cites.forEach(function (c) { cites.push(c); });
    return {
      kind: 'stance', pid: str(pid || s.pid), evType: t,
      eyebrow: 'Stated position' + (specificTopic ? ' · ' + specificTopic : (familyLabel ? ' · ' + familyLabel : (topicLabel ? ' · ' + topicLabel : ''))),
      // The broad issue-map label is the coloured topic chip. The specific part of
      // the stance topic sits under it, not in this list.
      topics: familyLabel ? [{ key: key, label: familyLabel }] : (topicLabel ? [{ key: key, label: topicLabel }] : []),
      familyLabel: familyLabel,
      specificTopic: specificTopic,
      billIdent: billIdent,
      billTitle: billTitle,
      connector: connector,
      tags: [],
      stance: STANCE_WORD[str(s.issueStance || s.pos).toLowerCase()] || '',
      headline: linked ? billSubject(linked) : (specificTopic || topicLabel),
      text: clean(s.text), evidence: clean(s.evidence), moreEvidence: more, date: date,
      whatItDoes: wid,
      voteRec: linked,
      topicVotes: topic,
      issueKey: key,
      name: extra.name || '', office: extra.office || '',
      citation: cites.length ? cites[0] : 'Source on the PolitiDex profile',
      citations: cites.length ? cites : ['Source on the PolitiDex profile'],
      sourceUrl: str(src.url)
    };
  }

  // A bill on its own, with no person: the bill-first share card. Everything printed comes
  // from the payload (the same official `whatItDoes` the stance carries, the bill's own
  // identity, and the roll calls it passed on); nothing is invented here.
  //   { congress, number, title, publicLaw, issueKey, topic, whatItDoes:{ parts, source },
  //     outcomes:[{ label, text, date, cite }], sources:[{ label, url }] }
  function fromBill(b) {
    b = b || {};
    var key = str(b.issueKey);
    var topicLabel = clean(b.topic) || (key ? issueLabelOf(key) : '');
    var familyLabel = key ? issueLabelOf(key) : '';
    var ident = clean(b.number || b.ident);
    var title = clean(b.title);
    var wid = whatItDoesOf(b);
    var cites = [];
    if (wid && wid.cite) cites.push('What it does: ' + wid.cite + (wid.host ? ' · ' + wid.host : ''));
    (Array.isArray(b.sources) ? b.sources : []).forEach(function (x) {
      if (!x || !clean(x.label)) return;
      var h = hostOf(x.url);
      cites.push(clean(x.label) + (h ? ' · ' + h : ''));
    });
    var outcomes = [];
    (Array.isArray(b.outcomes) ? b.outcomes : []).forEach(function (o) {
      if (!o || !clean(o.text)) return;
      var d = dayText(o.date);
      outcomes.push({ label: clean(o.label), text: clean(o.text), date: d, cite: clean(o.cite) });
      if (clean(o.cite)) cites.push(clean(o.cite));
    });
    var congress = b.congress ? ordinal(b.congress) + ' Congress' : '';
    return {
      kind: 'bill', pid: '', evType: '',
      eyebrow: [congress, clean(b.publicLaw)].filter(Boolean).join(' · '),
      ident: ident, title: title,
      topics: familyLabel ? [{ key: key, label: familyLabel }] : (topicLabel ? [{ key: key, label: topicLabel }] : []),
      specificTopic: specificTopicOf(topicLabel, familyLabel, ident),
      issueKey: key, whatItDoes: wid, outcomes: outcomes, tags: [],
      citation: cites.length ? cites[0] : 'Source on the PolitiDex bill page',
      citations: cites.length ? cites : ['Source on the PolitiDex bill page'],
      // The bill's own page, the address share-links.js (PDXShareLinks.bill) builds: /b/<congress>/<number>.
      footUrl: SITE + '/b/' + (b.congress ? encodeURIComponent(str(b.congress)) + '/' : '') + encodeURIComponent(ident),
      // What the footer prints: the same address, read as a person would say it (a space, not %20).
      // Only the space-separated form resolves (/b/119/hr1 is a 404), so the label is that form, decoded.
      footLabel: SITE + '/b/' + (b.congress ? str(b.congress) + '/' : '') + ident,
      sourceUrl: ''
    };
  }

  function normalize(kind, data, pid, extra) {
    if (kind === 'vote') return fromVrItem(data, pid);
    if (kind === 'state_vote') return fromStateVote(data, pid);
    if (kind === 'stance') return fromStance(data, pid, extra);
    if (kind === 'bill') return fromBill(data);
    return null;
  }

  function issueLabelOf(key) {
    try {
      var m = window.ISSUE_MAP && window.ISSUE_MAP[key];
      if (m && m.label) return clean(m.label).replace(/[\u200d\ufe0f\u2600-\u27bf]|[\ud83c-\ud83e][\udc00-\udfff]/g, '').replace(/\s+/g, ' ').trim();
    } catch (e) {}
    return str(key).replace(/_/g, ' ').replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }
  // The family colour token for a topic key, straight from PDXIssueColors (the table every
  // chip on the site reads). An unmapped key gets the same neutral slate the site paints.
  function familyColor(issueKey) {
    try {
      var C = window.PDXIssueColors;
      if (issueKey && C && typeof C.getIssueColor === 'function') {
        var t = C.getIssueColor(issueKey);
        if (t && t.mapped && t.color) return { color: t.color, soft: t.soft, ink: t.ink, label: t.label || '', mapped: true };
      }
    } catch (e) {}
    return { color: SLATE, soft: 'rgba(148,163,184,0.12)', ink: '#cbd5e1', label: '', mapped: false };
  }

  // ── text layout (pure given a measure function, so the test can run it) ────
  function wrap(measure, text, font, maxW, maxLines) {
    var words = str(text).split(/\s+/).filter(Boolean);
    var lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      var trial = cur ? cur + ' ' + w : w;
      if (measure(trial, font) <= maxW || !cur) {
        // a single word wider than the box is hard-broken
        if (!cur && measure(w, font) > maxW) {
          var part = '';
          for (var j = 0; j < w.length; j++) {
            if (measure(part + w[j], font) > maxW && part) { lines.push(part); part = ''; }
            part += w[j];
          }
          cur = part;
        } else cur = trial;
      } else { lines.push(cur); cur = w; }
    }
    if (cur) lines.push(cur);
    if (maxLines && lines.length > maxLines) {
      var kept = lines.slice(0, maxLines);
      var last = kept[maxLines - 1];
      while (last && measure(last + '…', font) > maxW) last = last.replace(/\s*\S+$/, '');
      kept[maxLines - 1] = (last || '') + '…';
      return { lines: kept, clipped: true };
    }
    return { lines: lines, clipped: false };
  }

  // Builds the full draw list for one record. Every string on the image comes
  // through here, which is what lets the test read the image's words without a
  // browser. Returns { ops, texts, family, person }.
  // One layout pass at a given canvas height. `overflow` is true when something had to be
  // trimmed, which is the cue (see plan) to try a taller canvas.
  function planAt(rec, measure, Hh, limitFrom) {
    var overflow = false;
    var who = personFor(rec);
    var fam = familyColor(rec.issueKey);
    var ops = [], texts = [];
    function mls(ls) { return function (t, f) { return measure(t, f) + (ls || 0) * String(t).length; }; }
    function text(t, x, y, font, color, align, ls) {
      if (!t) return;
      ops.push({ op: 'text', t: t, x: x, y: y, font: font, color: color, align: align || 'left', ls: ls || 0 });
      texts.push(t);
    }
    function lines(t, x, y, font, color, lh, maxW, maxLines, ls) {
      var r = wrap(mls(ls), t, font, maxW, maxLines);
      if (r.clipped) overflow = true;
      r.lines.forEach(function (ln, i) { text(ln, x, y + i * lh, font, color, 'left', ls); });
      return y + r.lines.length * lh;
    }
    // A flow of pills (tags and topic chips) that wraps inside maxW. Returns the next y.
    function chips(list, x, y, maxW) {
      var cx = x, cy = y, H1 = 52, gap = 14;
      list.forEach(function (c) {
        var f = '700 26px ' + COND, ls = 1.4, label = String(c.label).toUpperCase();
        var w = measure(label, f) + ls * label.length + 44 + (c.dot ? 26 : 0);
        w = Math.min(w, maxW);
        if (cx > x && cx + w > x + maxW) { cx = x; cy += H1 + gap; }
        ops.push({ op: 'pill', x: cx, y: cy, w: w, h: H1, fill: c.bg, line: c.line, lw: c.lw || 2 });
        if (c.dot) ops.push({ op: 'dot', x: cx + 26, y: cy + H1 / 2, r: 7, fill: c.color });
        text(label, cx + 22 + (c.dot ? 26 : 0), cy + 35, f, c.ink, 'left', ls);
        cx += w + gap;
      });
      return cy + H1;
    }
    var NEUTRAL = { bg: 'rgba(159,180,212,0.10)', line: 'rgba(159,180,212,0.22)', ink: '#8aa0c4', lw: 2 };

    // ground: the site's page colour with the profile-hero wash at the top
    ops.push({ op: 'ground' });

    // Brand row: the PDX mark the site puts in every letterhead's corner, the wordmark, the evidence label.
    // The real logo asset (assets/politidex-wordmark.png, 720x393: scales + PoliDex + tagline).
    ops.push({ op: 'logo', x: PAD - 8, y: 26, h: 128 });
    texts.push('POLITIDEX');   // the wordmark reads PoliDex; kept so the image's words can be checked
    // A stance card's corner badge says what the picture is; its evidence type is named in the Evidence block.
    var ev = rec.kind === 'stance' ? 'STANCE' : (rec.kind === 'bill' ? 'BILL' : (rec.evType ? EV_LABEL[rec.evType] : ''));
    if (ev) {
      var evFont = '700 26px ' + COND, evLs = 2.2;
      var evW = measure(ev, evFont) + evLs * ev.length + 44;
      ops.push({ op: 'pill', x: W - PAD - evW, y: 64, w: evW, h: 52, fill: NEUTRAL.bg, line: NEUTRAL.line, lw: 2 });
      text(ev, W - PAD - evW + 22, 99, evFont, NEUTRAL.ink, 'left', evLs);
    }

    // Hero: portrait frame + eyebrow (office), Bebas name, place, party — the letterhead's own arrangement.
    // A bill card has no person: the bill number is the hero.
    var PW = 240, PH = 288, hy = 178, heroBottom = hy + PH;
    if (rec.kind === 'bill') {
      var hx = PAD, hw = W - PAD * 2, hey = hy + 34;
      if (rec.eyebrow) hey = lines(rec.eyebrow.toUpperCase(), hx, hey, '700 27px ' + COND, EYEBROW, 34, hw, 2, 4.6);
      var idf = '400 150px ' + DISPLAY;
      if (mls(3)(rec.ident, idf) > hw) idf = '400 100px ' + DISPLAY;
      var idBase = hey + 12 + (idf.indexOf('150px') > 0 ? 112 : 76);
      text(rec.ident, hx, idBase, idf, INK, 'left', 3);
      var hy2 = idBase + 22;
      if (rec.title) hy2 = lines(rec.title, hx, hy2 + 48, '700 56px ' + SANS, '#e8eefc', 64, hw, 2) - 64 + 16;
      heroBottom = hy2;
    } else {
      ops.push({ op: 'photo', x: PAD, y: hy, w: PW, h: PH, initials: initialsOf(who.name) });
      var nx = PAD + PW + 40, nw = W - PAD - nx;
      var ey = hy + 34;
      ey = lines(who.office.toUpperCase(), nx, ey, '700 27px ' + COND, EYEBROW, 34, nw, 2, 4.6);
      var nameLines = wrap(measure, who.name.toUpperCase(), '400 100px ' + DISPLAY, nw - 8, 2).lines;
      var nfont = '400 ' + (nameLines.length > 1 ? 88 : 100) + 'px ' + DISPLAY;
      var nlh = nameLines.length > 1 ? 88 : 100;
      var ny = ey + 12 + (nameLines.length > 1 ? 66 : 76);
      nameLines = wrap(mls(3), who.name.toUpperCase(), nfont, nw - 8, 2).lines;
      nameLines.forEach(function (ln, i) { text(ln, nx, ny + i * nlh, nfont, INK, 'left', 3); });
      ny += (nameLines.length - 1) * nlh + 18;
      if (who.place) ny = lines(who.place, nx, ny + 30, '600 34px ' + COND, OFFICE, 40, nw, 1, 1);
      if (who.party) {
        ops.push({ op: 'dot', x: nx + 7, y: ny + 22, r: 7, fill: '#6f88ac' });
        text(who.party.toUpperCase(), nx + 26, ny + 29, '600 25px ' + COND, '#6f88ac', 'left', 2.6);
      }

    }

    // The record card.
    var cites = (rec.citations && rec.citations.length) ? rec.citations : [rec.citation];
    var citeLines = [];
    cites.forEach(function (c) { var r = wrap(measure, c, '500 30px ' + SANS, W - PAD * 2, 2); if (r.clipped) overflow = true; r.lines.forEach(function (l) { citeLines.push(l); }); });
    citeLines = citeLines.slice(0, 5);
    var FOOT_H = 90, SRC_HEAD = 54, CITE_LH = 38, CARD_PAD = 24, CARD_GAP = 20;
    var sourceBlock = SRC_HEAD + citeLines.length * CITE_LH + 10;
    // Room is always measured against the tallest canvas so a later shrink does not re-wrap.
    var tall = limitFrom || Hh;
    var SRC_TOP = tall - FOOT_H - sourceBlock;
    var FOOT = Hh - FOOT_H;
    var cardY = heroBottom + 32, cardX = PAD, cardW = W - PAD * 2, ix = cardX + 40, iw = cardW - 80;
    var cardOp = { op: 'card', x: cardX, y: cardY, w: cardW, h: 0, accent: fam.color };
    ops.push(cardOp);
    var y = cardY + 36;
    var tagRow = (rec.tags || []).map(function (t) { return { label: t, bg: NEUTRAL.bg, line: NEUTRAL.line, ink: NEUTRAL.ink }; });
    // Stance cards tell the topic later, in colour, under the bill. Vote cards
    // still lead with the family chip in this tag row.
    if (rec.kind === 'vote' || rec.kind === 'state_vote') {
      (rec.topics || []).forEach(function (t) {
        var tc = familyColor(t.key);
        tagRow.push({ label: t.label, bg: tc.soft, line: tc.color, ink: tc.ink, color: tc.color, dot: true });
      });
    }
    if (tagRow.length) y = chips(tagRow, ix, y, iw) + 22;
    var limit = SRC_TOP - CARD_GAP - 8;

    // ── What it does: one shared timeline, then (full card only) a keyed line per part ──
    var TONES = [
      { fill: 'rgba(186, 204, 226, 0.85)', line: 'rgba(210, 222, 238, 0.95)', key: '#bacce2' },
      { fill: 'rgba(96, 118, 148, 0.95)', line: 'rgba(150, 170, 196, 0.95)', key: '#607694' }
    ];
    // Draws (or, with paint=false, only measures) the year axis, the track and the end-point
    // labels. Returns the y just below them. No descriptions: those are layWid's.
    function layTimeline(parts, x, iw, y0, paint, slim) {
      var y = y0;
      // ONE shared timeline: a single year axis, every part drawn on the same
      // track. Open parts run on with an arrow; parts that end get a stop cap
      // and an end label. Two neutral slates, never green or red.
      var scale = whatItDoesScale(parts);
      var BAR_H = 18, LANE = 26;
      if (scale) {
        var arrowZone = scale.open ? Math.round(iw * 0.18) : 0;
        var xAt = function (year) { return x + (year - scale.from) / (scale.to - scale.from) * (iw - arrowZone); };
        if (paint) {
          var yr;
          // Ticks: the start, every end year, then even years, skipping any that would crowd a kept tick.
          var ticks = [scale.from];
          parts.forEach(function (q) { if (q.end && ticks.indexOf(q.end) < 0) ticks.push(q.end); });
          for (yr = scale.from + 1; yr <= scale.to; yr++) {
            if (yr % 2 || yr === scale.to && scale.open) continue;
            if (ticks.every(function (t) { return Math.abs(t - yr) > 1; })) ticks.push(yr);
          }
          ticks.forEach(function (t) {
            text(String(t), xAt(t), y + 26, '700 26px ' + COND, INK2, t === scale.from ? 'left' : 'center', 0.8);
          });
          if (scale.open) text(String(scale.to) + '+', x + iw, y + 26, '700 26px ' + COND, INK2, 'right', 0.8);
        }
        y += 40;
        var timed = parts.filter(function (q) { return q.start; });
        var trackH = timed.length * LANE + 8;
        if (paint) ops.push({ op: 'pill', x: x, y: y, w: iw, h: trackH, fill: 'rgba(159,180,212,0.10)', r: 12 });
        var ends = [];
        timed.forEach(function (q, i) {
          var tone = TONES[Math.min(i, 1)];
          var by = y + 4 + i * LANE + (LANE - BAR_H) / 2;
          var x0 = xAt(q.start), x1 = q.end ? xAt(q.end) : (x + iw - 18);
          if (paint) {
            ops.push({ op: 'pill', x: x0, y: by, w: Math.max(24, x1 - x0), h: BAR_H, fill: tone.fill, line: tone.line, lw: 2, r: BAR_H / 2 });
            if (q.open) ops.push({ op: 'arrow', x: x1, y: by + BAR_H / 2, w: 16, h: BAR_H + 4, fill: tone.fill });
            else ops.push({ op: 'rect', x: x1 - 3, y: y - 2, w: 6, h: trackH + 4, fill: '#c5d4e8' });
          }
          ends.push({ q: q, x: x1, tone: tone });
        });
        y += trackH + 8;
        if (slim) {
          // The slim strip: both end-point labels share one row, left to right, in track order.
          var cx = x;
          ends.forEach(function (e) {
            var lab0 = e.q.open ? (e.q.label ? e.q.label + ': no end date' : 'No end date')
              : ((e.q.label ? e.q.label + ' part ends ' : 'Ends ') + e.q.end);
            lab0 = lab0.charAt(0).toUpperCase() + lab0.slice(1);
            if (paint) {
              ops.push({ op: 'dot', x: cx + 8, y: y + 15, r: 7, fill: e.tone.key });
              text(lab0, cx + 24, y + 23, '700 24px ' + COND, INK2, 'left', 0.4);
            }
            cx += 24 + measure(lab0, '700 24px ' + COND) + 0.4 * lab0.length + 34;
          });
          if (cx - 34 > x + iw) overflow = true;
          return y + 32 + 6;
        }
        // End-point labels under the track, one line each, at the mark.
        ends.forEach(function (e) {
          var lab = e.q.open ? (e.q.label ? e.q.label + ': no end date' : 'No end date')
            : ((e.q.label ? e.q.label + ' part ends ' : 'Ends ') + e.q.end);
          lab = lab.charAt(0).toUpperCase() + lab.slice(1);
          if (paint) {
            var lw = measure(lab, '700 24px ' + COND) + 0.4 * lab.length;
            if (e.x - lw - 26 < x) {
              // Too close to the left edge to end at the mark: start just after the dot instead.
              var sx = Math.max(x, e.x - 26);
              ops.push({ op: 'dot', x: sx + 8, y: y + 15, r: 7, fill: e.tone.key });
              text(lab, sx + 24, y + 23, '700 24px ' + COND, INK2, 'left', 0.4);
            } else {
              var lx = Math.min(e.x, x + iw);
              ops.push({ op: 'dot', x: lx - lw - 16, y: y + 15, r: 7, fill: e.tone.key });
              text(lab, lx, y + 23, '700 24px ' + COND, INK2, 'right', 0.4);
            }
          }
          y += 32;
        });
        y += 10;
      }
      return y;
    }
    function layWid(wid, x, iw, y0, paint) {
      if (!wid || (!(wid.parts && wid.parts.length) && !wid.text)) return y0;
      var y = y0;
      if (paint) text('WHAT IT DOES', x, y + 22, '700 22px ' + COND, META_K, 'left', 2.6);
      y += 44;
      if (wid.parts && wid.parts.length) {
        y = layTimeline(wid.parts, x, iw, y, paint);
        // Short descriptions, keyed to the marks by the same tone.
        wid.parts.forEach(function (q, i) {
          var tone = TONES[Math.min(i, 1)];
          if (paint) {
            ops.push({ op: 'dot', x: x + 8, y: y + 15, r: 8, fill: tone.key });
            text((q.label || '').toUpperCase() + (q.span ? '  ·  ' + q.span : ''), x + 26, y + 24, '700 24px ' + COND, INK2, 'left', 1.2);
          }
          y += 32;
          var tl = wrap(measure, q.text, '500 26px ' + SANS, iw - 26, 3);
          if (tl.clipped) overflow = true;
          if (paint) tl.lines.forEach(function (ln, k) { text(ln, x + 26, y + 24 + k * 32, '500 26px ' + SANS, '#d5e2f4'); });
          y += tl.lines.length * 32 + 16;
        });
      } else {
        var widLines = wrap(measure, wid.text, '500 28px ' + SANS, iw, 5);
        if (widLines.clipped) overflow = true;
        if (paint) {
          widLines.lines.forEach(function (ln, i) { text(ln, x, y + 28 + i * 36, '500 28px ' + SANS, '#d5e2f4'); });
        }
        y += widLines.lines.length * 36 + 8;
      }
      if (wid.cite) {
        if (paint) text('Source: ' + wid.cite, x, y + 22, '600 24px ' + COND, INK3, 'left', 0.4);
        y += 34;
      }
      return y + 8;
    }

    if (rec.kind === 'vote' || rec.kind === 'state_vote') {
      if (rec.ident) { text(rec.ident, ix, y + 62, '400 84px ' + DISPLAY, INK, 'left', 2); }
      if (rec.date) text(rec.date, ix + iw, y + 58, '600 32px ' + COND, INK3, 'right', 1);
      y += 62 + 16;
      y = lines(rec.title || '(No title on file)', ix, y + 38, '600 38px ' + SANS, '#e8eefc', 48, iw, 4) - 30;
      if (rec.longTitle) {
        y += 14;
        text('OFFICIAL TITLE', ix, y + 26, '700 22px ' + COND, META_K, 'left', 2.4);
        y = lines(rec.longTitle, ix, y + 62, '500 28px ' + SANS, INK2, 36, iw, 9) - 20;
      }
      // The vote cast: the site's neutral pill, never green or red.
      var voteLine = (/^(DID NOT VOTE|PRESENT|NOT VOTING|ABSENT|EXCUSED)/.test(rec.vote) ? '' : 'VOTED ') + rec.vote;
      var vf = '700 52px ' + COND;
      var vw = Math.min(iw, measure(voteLine, vf) + 1.6 * voteLine.length + 64);
      y += 30;
      ops.push({ op: 'pill', x: ix, y: y, w: vw, h: 80, fill: NEUTRAL_BG, line: NEUTRAL_LINE, lw: 2, r: 20 });
      text(voteLine, ix + 32, y + 56, vf, NEUTRAL_INK, 'left', 1.6);
      y += 80 + 12;
      [['Question', rec.question], ['Result', rec.result]].forEach(function (m) {
        if (!m[1]) return;
        if (y + 44 > limit) { overflow = true; return; }
        text(m[0].toUpperCase(), ix, y + 32, '700 22px ' + COND, META_K, 'left', 2.4);
        y = lines(m[1], ix + 150, y + 32, '500 30px ' + SANS, INK2, 38, iw - 150, 2) - 8;
      });
      if (rec.note) { if (y + 40 <= limit) y = lines(rec.note, ix, y + 30, 'italic 500 27px ' + SANS, INK3, 34, iw, 1) + 4; else overflow = true; }
    } else if (rec.kind === 'bill') {
      // Bill-first, person-neutral: the topic, what the bill does (timeline + plain lines),
      // then how it passed. No stance, no score, no one featured.
      var bInk = fam.mapped ? fam.color : INK2;
      var bChips = (rec.topics || []).map(function (t) {
        var tc = familyColor(t.key);
        return { label: t.label, bg: tc.soft, line: tc.color, ink: tc.ink, color: tc.color, dot: true };
      });
      if (bChips.length) y = chips(bChips, ix, y, iw) + 14;
      if (rec.specificTopic) y = lines(rec.specificTopic, ix, y + 32, '700 34px ' + SANS, bInk, 40, iw, 2) - 8;
      y += 14;
      if (rec.whatItDoes) y = layWid(rec.whatItDoes, ix, iw, y, true);
      if (rec.outcomes && rec.outcomes.length) {
        ops.push({ op: 'rect', x: ix, y: y, w: iw, h: 1.5, fill: 'rgba(255,255,255,0.08)' });
        y += 36;
        text('HOW IT PASSED', ix, y + 4, '700 22px ' + COND, META_K, 'left', 2.6);
        y += 14;
        rec.outcomes.forEach(function (o) {
          if (o.label) text(o.label.toUpperCase(), ix, y + 38, '700 24px ' + COND, INK2, 'left', 2.4);
          if (o.date) text(o.date, ix + iw, y + 38, '600 26px ' + COND, INK3, 'right', 0.8);
          y = lines(o.text, ix, y + 38 + 44, '600 32px ' + SANS, '#e8eefc', 40, iw, 2) - 40 + 18;
        });
        y += 4;
      }
    } else {
      // Person first: their side, the topic, their words, one plain line on the bill with a
      // slim timeline, then the evidence and the vote. The explainer lives on the bill card.
      var sp = rec.stance ? STANCE_PILL[rec.stance] : null;
      var sf = '800 36px ' + SANS, sw = sp ? measure(rec.stance, sf) + 40 + 44 : 0;
      var topicChips = (rec.topics || []).map(function (t) {
        var tc = familyColor(t.key);
        return { label: t.label, bg: tc.soft, line: tc.color, ink: tc.ink, color: tc.color, dot: true };
      });
      function chipW(c) { var l = String(c.label).toUpperCase(); return measure(l, '700 26px ' + COND) + 1.4 * l.length + 44 + 26; }
      if (sp) {
        ops.push({ op: 'pill', x: ix, y: y, w: sw, h: 76, fill: sp.bg, line: sp.line, lw: 3, r: 18 });
        ops.push({ op: 'dot', x: ix + 32, y: y + 38, r: 9, fill: sp.c });
        text(rec.stance, ix + 58, y + 51, sf, sp.c);
        if (topicChips.length === 1 && sw + 18 + chipW(topicChips[0]) <= iw) {
          chips(topicChips, ix + sw + 18, y + 12, iw - sw - 18);
          y += 76 + 22;
        } else {
          y += 76 + 18;
          if (topicChips.length) y = chips(topicChips, ix, y, iw) + 14;
        }
      } else if (topicChips.length) {
        y = chips(topicChips, ix, y, iw) + 14;
      }
      // Reserve the bill line, the evidence and the vote blocks first; the words get what is left.
      var evItems = [];
      if (rec.evidence) evItems.push({ text: rec.evidence, cite: '' });
      (rec.moreEvidence || []).forEach(function (m) { evItems.push(m); });
      var wid = rec.whatItDoes;
      var strip = wid && wid.parts && wid.parts.length && whatItDoesScale(wid.parts) ? wid : null;
      var billHead = [rec.billIdent, rec.billTitle].filter(Boolean).join(' · ');
      var billLine = billHead ? billHead + (wid && wid.line ? ': ' + wid.line : '') : (wid && wid.line) || '';
      function layBill(y0, paint) {
        if (!billLine && !wid && !rec.specificTopic) return y0;
        var by = y0 + 12;
        if (paint) ops.push({ op: 'rect', x: ix, y: by, w: iw, h: 1.5, fill: 'rgba(255,255,255,0.08)' });
        by += 36;
        if (paint) text('ON THE BILL', ix, by + 4, '700 22px ' + COND, META_K, 'left', 2.6);
        by += 14;
        if (rec.specificTopic && !(wid && wid.line)) {
          if (paint) lines(rec.specificTopic, ix, by + 32, '700 34px ' + SANS, fam.mapped ? fam.color : INK2, 40, iw, 2);
          by += wrap(measure, rec.specificTopic, '700 34px ' + SANS, iw, 2).lines.length * 40 + 8;
        }
        if (billLine) {
          var bl = wrap(measure, billLine, '600 30px ' + SANS, iw, 3);
          if (bl.clipped) overflow = true;
          if (paint) bl.lines.forEach(function (ln, k) { text(ln, ix, by + 38 + k * 40, '600 30px ' + SANS, INK2); });
          by += bl.lines.length * 40 + 14;
        }
        if (strip) {
          by = layTimeline(strip.parts, ix, iw, by + 6, paint, true);
          if (strip.cite) {
            if (paint) text('Source: ' + strip.cite, ix, by + 22, '600 24px ' + COND, INK3, 'left', 0.4);
            by += 34;
          }
          by += 8;
        } else if (wid && wid.text) {
          by = layWid(wid, ix, iw, by + 6, paint);
        }
        return by;
      }
      // The other votes on this topic (stance card only): a count line, then one line per bill,
      // backs it up first. Neutral type and colour, the profile page's own words.
      var tv = rec.topicVotes || null;
      function layTopic(y0, paint) {
        if (!tv) return y0;
        var ty0 = y0 + 12;
        if (paint) ops.push({ op: 'rect', x: ix, y: ty0, w: iw, h: 1.5, fill: 'rgba(255,255,255,0.08)' });
        ty0 += 36;
        if (paint) text('VOTES ON THIS TOPIC', ix, ty0 + 4, '700 22px ' + COND, META_K, 'left', 2.6);
        ty0 += 14;
        var cl = 'Backs it up: ' + tv.backs + '  ·  Contradicts: ' + tv.cuts;
        if (paint) text(cl, ix, ty0 + 40, '700 34px ' + COND, INK, 'left', 0.6);
        ty0 += 50;
        var note = tv.votes + ' recorded votes on ' + tv.bills + ' bills' +
          (tv.procedural ? ' (' + tv.procedural + ' procedural)' : '') + '.' +
          (tv.featured ? ' ' + tv.featured + ' is in the vote record below.' : '');
        var nl = wrap(measure, note, '600 24px ' + COND, iw, 2);
        if (paint) nl.lines.forEach(function (ln, k) { text(ln, ix, ty0 + 24 + k * 30, '600 24px ' + COND, INK3, 'left', 0.4); });
        ty0 += nl.lines.length * 30 + 12;
        var identW = 0;
        tv.rows.forEach(function (r) { identW = Math.max(identW, measure(r.ident, '700 30px ' + COND) + r.ident.length + 22); });
        [['consistent', 'Backs it up'], ['contradicts', 'Contradicts']].forEach(function (g) {
          var rs = tv.rows.filter(function (r) { return r.verdict === g[0]; });
          if (!rs.length) return;
          if (paint) text(g[1].toUpperCase(), ix, ty0 + 26, '700 22px ' + COND, INK2, 'left', 2.2);
          ty0 += 38;
          rs.forEach(function (r) {
            var rf = '700 28px ' + COND, right = r.vote.toUpperCase() + ' · ' + r.date;
            var rightW = measure(right, rf) + 0.6 * right.length;
            var tw = iw - identW - rightW - 28;
            if (paint) {
              text(r.ident, ix, ty0 + 30, '700 30px ' + COND, INK, 'left', 1);
              var tl = wrap(measure, r.title, '500 27px ' + SANS, tw, 1).lines[0] || '';
              text(tl, ix + identW, ty0 + 30, '500 27px ' + SANS, INK2);
              text(right, ix + iw, ty0 + 30, rf, INK2, 'right', 0.6);
            }
            ty0 += 44;
          });
          ty0 += 6;
        });
        if (tv.more > 0) {
          if (paint) text('+' + tv.more + ' more at ' + tv.moreUrl, ix, ty0 + 26, '600 25px ' + COND, INK3, 'left', 0.6);
          ty0 += 40;
        }
        return ty0 + 4;
      }
      var billH = layBill(0, false) + layTopic(0, false);
      var evH = 0;
      if (evItems.length || rec.evType) {
        evH = 56;
        evItems.forEach(function (it) {
          evH += Math.min(3, wrap(measure, it.text, '500 29px ' + SANS, iw).lines.length) * 38 + (it.cite ? 34 : 0) + 12;
        });
      }
      var vr = rec.voteRec, vrH = 0, vrTitle = null;
      if (vr) {
        // Same short title as the bill block (no trailing parenthetical) so the mini-card stays tight.
        vrTitle = wrap(measure, stripIdent(vr.title).replace(/\s*\([^)]*\)\s*$/, ''), '500 28px ' + SANS, iw - 56, 2);
        vrH = 8 + 190 + vrTitle.lines.length * 36 + 8;
      }
      var room = limit - y - 100 - evH - vrH - billH;
      var sizes = [52, 46, 42, 38, 34, 30], chosen = null;
      for (var si = 0; si < sizes.length; si++) {
        var f = '500 ' + sizes[si] + 'px ' + SANS, lh = Math.round(sizes[si] * 1.34);
        var maxL = Math.max(2, Math.floor(room / lh));
        chosen = { f: f, lh: lh, maxL: maxL };
        if (wrap(measure, rec.text, f, iw).lines.length <= maxL) break;
      }
      if (chosen.f.indexOf('30px') > 0) overflow = true;   // last-resort type: the canvas is as tall as it can be
      // 1. Their words, big, right under their side.
      text('THEIR WORDS', ix, y + 22, '700 22px ' + COND, META_K, 'left', 2.6);
      y = lines(rec.text || '', ix, y + 22 + chosen.lh + 4, chosen.f, '#e8eefc', chosen.lh, iw, chosen.maxL) - chosen.lh + 30;
      // 2. The bill, in one plain line (from the official source stored on the stance).
      y = layBill(y, true);
      y = layTopic(y, true);
      // 3. The evidence behind it, with its type label and where it came from.
      if (evItems.length || rec.evType) {
        ops.push({ op: 'rect', x: ix, y: y, w: iw, h: 1.5, fill: 'rgba(255,255,255,0.08)' });
        y += 36;
        text('EVIDENCE', ix, y + 4, '700 22px ' + COND, META_K, 'left', 2.6);
        if (rec.evType) {
          var tl = EV_LABEL[rec.evType], tf = '700 22px ' + COND, tw = measure(tl, tf) + 2 * tl.length + 32;
          ops.push({ op: 'pill', x: ix + 170, y: y - 22, w: tw, h: 38, fill: NEUTRAL.bg, line: NEUTRAL.line, lw: 2 });
          text(tl, ix + 170 + 16, y + 4, tf, NEUTRAL.ink, 'left', 2);
        }
        y += 14;
        evItems.forEach(function (it) {
          y = lines(it.text, ix, y + 38, '500 29px ' + SANS, '#b9cae3', 38, iw, 3) - 38 + 46;
          if (it.cite) { text(it.cite, ix, y - 8, '600 24px ' + COND, INK3, 'left', 0.6); y += 26; }
        });
        y += 6;
      }
      // 4. The vote that backs it, when the stance data links one: neutral, no green or red.
      if (vr) {
        var vy = y + 8, ty = vy + 150;
        var qy = ty + vrTitle.lines.length * 36 + 14;
        var vh = Math.max(vrH - 8, qy + 28 - vy);
        ops.push({ op: 'pill', x: ix, y: vy, w: iw, h: vh, fill: 'rgba(255,255,255,0.04)', line: 'rgba(255,255,255,0.10)', lw: 2, r: 18 });
        text('VOTE RECORD', ix + 28, vy + 44, '700 22px ' + COND, META_K, 'left', 2.6);
        text(vr.ident, ix + 28, vy + 106, '400 62px ' + DISPLAY, INK, 'left', 2);
        var vl = (/^(DID NOT VOTE|PRESENT)/.test(vr.vote) ? '' : 'VOTED ') + vr.vote, vf2 = '700 36px ' + COND;
        var vw2 = measure(vl, vf2) + 1.4 * vl.length + 44;
        ops.push({ op: 'pill', x: ix + iw - 28 - vw2, y: vy + 62, w: vw2, h: 56, fill: NEUTRAL_BG, line: NEUTRAL_LINE, lw: 2, r: 14 });
        text(vl, ix + iw - 28 - vw2 + 22, vy + 100, vf2, NEUTRAL_INK, 'left', 1.4);
        vrTitle.lines.forEach(function (ln, i) { text(ln, ix + 28, ty + i * 36, '500 28px ' + SANS, INK2); });
        if (vrTitle.clipped) overflow = true;
        var qline = [vr.question, vr.result, vr.date].filter(Boolean).join(' · ');
        text(qline, ix + 28, qy, '600 25px ' + COND, INK3, 'left', 0.6);
        y = vy + vh;
      }
    }
    // The card's height is its content. It is never cropped to make room for SOURCE;
    // SOURCE sits below it, and the canvas grows (up to MAX_H) to hold both.
    var cardBottom = y + CARD_PAD;
    cardOp.h = cardBottom - cardY;
    var srcY = cardBottom + CARD_GAP;
    var neededH = srcY + sourceBlock + FOOT_H;
    if (neededH > tall) overflow = true;
    if (neededH > Hh) overflow = true;

    // Source, written out so the image verifies itself without a link.
    text('SOURCE', PAD, srcY + 22, '700 24px ' + COND, META_K, 'left', 3);
    citeLines.forEach(function (l, i) { text(l, PAD, srcY + SRC_HEAD + i * CITE_LH, '500 30px ' + SANS, INK2); });

    // Footer: the address that survives a stripped link.
    var footY = srcY + sourceBlock;
    ops.push({ op: 'rect', x: 0, y: footY, w: W, h: 1.5, fill: 'rgba(255,255,255,0.08)' });
    ops.push({ op: 'rect', x: 0, y: footY + 1.5, w: W, h: (Hh > footY ? Hh - footY : FOOT_H), fill: 'rgba(0,0,0,0.25)' });
    text(rec.kind === 'bill' ? (rec.footLabel || rec.footUrl) : slugUrl(rec.pid), PAD, footY + 56, '700 44px ' + COND, GOLD, 'left', 1.2);
    text('Check the record yourself', W - PAD, footY + 54, '600 24px ' + COND, META_K, 'right', 2.6);
    return { ops: ops, texts: texts, family: fam, person: who, H: Hh, overflow: overflow, neededH: neededH };
  }

  // 1080x1350 when the record fits; taller, in 30px steps up to 1920, only when it would otherwise
  // be trimmed. At the tallest size anything still too long is cut with an ellipsis, never overflowed.
  var MAX_H = 2400, MIN_H = 1350, STEP = 30;
  function plan(rec, measure) {
    // Lay out against the tallest canvas (so shrinking does not re-wrap), then
    // cut the canvas to the stacked height of card + SOURCE + footer.
    var p = planAt(rec, measure, MAX_H, MAX_H);
    var h = Math.min(MAX_H, Math.max(MIN_H, Math.ceil((p.neededH || p.H) / STEP) * STEP));
    if (h !== MAX_H) p = planAt(rec, measure, h, MAX_H);
    return p;
  }

  function initialsOf(name) {
    var parts = str(name).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return '★';
    return ((parts[0][0] || '') + (parts.length > 1 ? (parts[parts.length - 1][0] || '') : '')).toUpperCase();
  }

  // ── portrait (same rules as profile-card.js: same-origin or proxied, probed) ─
  function avatarSrc(pid) {
    var raw = '';
    try { if (typeof window.pdxPortrait === 'function') raw = str(window.pdxPortrait(pid)); } catch (e) {}
    try { if (!raw && typeof window._getPhotoUrl === 'function') raw = str(window._getPhotoUrl(pid)); } catch (e) {}
    if (!raw) { var p = profileOf(pid); raw = str(p.photo || ''); }
    raw = raw.trim();
    if (!raw) return '';
    if (/^data:image\//i.test(raw)) return raw;
    if (/^\/\//.test(raw)) raw = 'https:' + raw;
    if (/^https?:/i.test(raw)) {
      try { if (new URL(raw).origin === window.location.origin) return raw; } catch (e) {}
      return '/.netlify/images?url=' + encodeURIComponent(raw) + '&w=336&h=336&fit=cover&fm=png';
    }
    if (raw.charAt(0) === '/') return raw;
    return '';
  }
  function loadImage(src) {
    return new Promise(function (resolve) {
      if (!src || typeof window.Image !== 'function') return resolve(null);
      var done = false, img = new window.Image();
      function fin(v) { if (!done) { done = true; resolve(v); } }
      setTimeout(function () { fin(null); }, 3500);
      img.onload = function () {
        try {
          var c = document.createElement('canvas'); c.width = c.height = 1;
          var x = c.getContext('2d'); x.drawImage(img, 0, 0, 1, 1); x.getImageData(0, 0, 1, 1);
          fin(img);
        } catch (e) { fin(null); }
      };
      img.onerror = function () { fin(null); };
      img.src = src;
    });
  }
  function fontsReady() {
    try {
      if (!document.fonts || !document.fonts.load) return Promise.resolve();
      return Promise.race([
        Promise.all([document.fonts.load('400 66px "Bebas Neue"'), document.fonts.load('700 46px "Barlow Condensed"'), document.fonts.load('600 32px "Barlow Condensed"'), document.fonts.load('800 32px Barlow'), document.fonts.load('500 32px Barlow'), document.fonts.load('700 32px Barlow'), document.fonts.load('600 32px Barlow')]),
        new Promise(function (r) { setTimeout(r, 1500); })
      ]).then(function () {}, function () {});
    } catch (e) { return Promise.resolve(); }
  }

  // ── drawing ────────────────────────────────────────────────────────────────
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  // Text with letter-spacing, drawn per character so it does not depend on ctx.letterSpacing
  // (older Safari lacks it).
  function spacedWidth(ctx, t, ls) {
    var w = 0;
    for (var i = 0; i < t.length; i++) w += ctx.measureText(t[i]).width + ls;
    return w - ls;
  }
  function drawText(ctx, o) {
    ctx.font = o.font; ctx.fillStyle = o.color;
    if (!o.ls) { ctx.textAlign = o.align; ctx.fillText(o.t, o.x, o.y); return; }
    ctx.textAlign = 'left';
    var x = o.x, w = spacedWidth(ctx, o.t, o.ls);
    if (o.align === 'right') x = o.x - w; else if (o.align === 'center') x = o.x - w / 2;
    for (var i = 0; i < o.t.length; i++) { ctx.fillText(o.t[i], x, o.y); x += ctx.measureText(o.t[i]).width + o.ls; }
  }
  function coverDraw(ctx, img, x, y, w, h) {
    var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
    var s = Math.max(w / iw, h / ih), dw = iw * s, dh = ih * s;
    ctx.drawImage(img, x + (w - dw) / 2, y, dw, dh);   // top-centre, like object-position on the profile
  }
  function paint(canvas, p, imgs) {
    imgs = imgs || {};
    var ctx = canvas.getContext('2d');
    ctx.textBaseline = 'alphabetic';
    p.ops.forEach(function (o) {
      if (o.op === 'ground') {
        ctx.fillStyle = BG; ctx.fillRect(0, 0, W, canvas.height);
        var g = ctx.createLinearGradient(0, 0, 0, 640);
        g.addColorStop(0, 'rgba(30,53,96,0.42)'); g.addColorStop(1, 'rgba(30,53,96,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, 640);
      } else if (o.op === 'rect') { ctx.fillStyle = o.fill; ctx.fillRect(o.x, o.y, o.w, o.h); }
      else if (o.op === 'pill') {
        roundRect(ctx, o.x, o.y, o.w, o.h, o.r != null ? o.r : o.h / 2);
        ctx.fillStyle = o.fill; ctx.fill();
        if (o.line) { ctx.strokeStyle = o.line; ctx.lineWidth = o.lw || 2; ctx.stroke(); }
      } else if (o.op === 'arrow') {
        ctx.beginPath();
        ctx.moveTo(o.x, o.y - o.h / 2);
        ctx.lineTo(o.x + o.w, o.y);
        ctx.lineTo(o.x, o.y + o.h / 2);
        ctx.closePath();
        ctx.fillStyle = o.fill; ctx.fill();
      } else if (o.op === 'dot') {
        ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2); ctx.fillStyle = o.fill; ctx.fill();
      } else if (o.op === 'card') {
        roundRect(ctx, o.x, o.y, o.w, o.h, 26);
        ctx.fillStyle = CARD; ctx.fill();
        ctx.strokeStyle = CARD_LINE; ctx.lineWidth = 2; ctx.stroke();
        // the topic family's spine, as on the site's topic chips and stance cards
        ctx.save(); roundRect(ctx, o.x, o.y, o.w, o.h, 26); ctx.clip();
        ctx.fillStyle = o.accent; ctx.fillRect(o.x, o.y, 8, o.h);
        ctx.restore();
      } else if (o.op === 'text') { drawText(ctx, o); }
      else if (o.op === 'brand') {
        ctx.font = o.font; ctx.textAlign = 'left';
        var ls = 3, x = o.x, i;
        var word = [['POLITI', INK], ['DEX', BRAND_RED]];
        word.forEach(function (part) {
          ctx.fillStyle = part[1];
          for (i = 0; i < part[0].length; i++) { ctx.fillText(part[0][i], x, o.y); x += ctx.measureText(part[0][i]).width + ls; }
        });
      } else if (o.op === 'logo') {
        if (imgs.logo) ctx.drawImage(imgs.logo, o.x, o.y, o.h * 720 / 393, o.h);
        else { ctx.font = '400 66px ' + DISPLAY; ctx.textAlign = 'left'; ctx.fillStyle = INK; ctx.fillText('POLITI', o.x, o.y + 70); ctx.fillStyle = BRAND_RED; ctx.fillText('DEX', o.x + ctx.measureText('POLITI').width + 4, o.y + 70); }
      } else if (o.op === 'mark') {
        ctx.save(); roundRect(ctx, o.x, o.y, o.size, o.size, 16); ctx.clip();
        if (imgs.mark) ctx.drawImage(imgs.mark, o.x, o.y, o.size, o.size);
        else { ctx.fillStyle = '#000'; ctx.fillRect(o.x, o.y, o.size, o.size); ctx.font = '400 40px ' + DISPLAY; ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.fillText('PDX', o.x + o.size / 2, o.y + o.size / 2 + 14); }
        ctx.restore();
      } else if (o.op === 'photo') {
        ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 36; ctx.shadowOffsetY = 14;
        roundRect(ctx, o.x, o.y, o.w, o.h, 29);
        var pg = ctx.createLinearGradient(o.x, o.y, o.x + o.w, o.y + o.h);   // 150deg of the hero frame
        pg.addColorStop(0, 'rgba(30,53,96,0.9)'); pg.addColorStop(1, 'rgba(10,15,30,0.95)');
        ctx.fillStyle = pg; ctx.fill(); ctx.restore();
        ctx.save(); roundRect(ctx, o.x, o.y, o.w, o.h, 29); ctx.clip();
        if (imgs.photo) coverDraw(ctx, imgs.photo, o.x, o.y, o.w, o.h);
        else { ctx.font = '400 110px ' + DISPLAY; ctx.fillStyle = '#9fb4d4'; ctx.textAlign = 'center'; ctx.fillText(o.initials, o.x + o.w / 2, o.y + o.h / 2 + 38); }
        ctx.restore();
        roundRect(ctx, o.x, o.y, o.w, o.h, 29);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.stroke();
      }
    });
    ctx.textAlign = 'left';
  }

  function render(rec) {
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    if (!ctx) return Promise.reject(new Error('no canvas'));
    return Promise.all([fontsReady(), rec.kind === 'bill' ? Promise.resolve(null) : loadImage(avatarSrc(rec.pid)), loadImage('/assets/politidex-wordmark.png')]).then(function (r) {
      var measure = function (t, f) { ctx.font = f; return ctx.measureText(t).width; };
      var p = plan(rec, measure);
      canvas.height = p.H;   // resets the context; every draw sets its own font
      paint(canvas, p, { photo: r[1], logo: r[2] });
      return canvas;
    });
  }
  function toBlob(canvas) {
    return new Promise(function (resolve, reject) {
      try {
        if (canvas.toBlob) canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error('toBlob null')); }, 'image/png');
        else reject(new Error('no toBlob'));
      } catch (e) { reject(e); }
    });
  }
  function fileName(rec) {
    var base = rec.kind === 'bill' ? ['bill', rec.ident, 'card'].filter(Boolean).join('-')
      : [rec.pid, rec.ident || rec.kind, rec.date].filter(Boolean).join('-');
    return 'politidex-' + base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) + '.png';
  }
  function caption(rec) {
    if (rec.kind === 'bill') return rec.ident + (rec.title ? ' — ' + rec.title : '') + ': what it does and how it passed. Source: ' + rec.citation + '. ' + rec.footUrl;
    var who = personFor(rec).name;
    if (rec.kind === 'stance') return who + ' — stated position' + (rec.eyebrow ? ' (' + rec.eyebrow.replace(/^Stated position · /, '') + ')' : '') + '. Source: ' + rec.citation + '. ' + slugUrl(rec.pid);
    return who + ' voted ' + rec.vote + (rec.ident ? ' on ' + rec.ident : '') + (rec.date ? ', ' + rec.date : '') + '. Source: ' + rec.citation + '. ' + slugUrl(rec.pid);
  }

  // ── the fallback sheet: preview + Share (fresh tap) + Save ─────────────────
  // Used when the platform refused the share (no file sharing, or the tap's
  // activation expired while the image was drawn). A second tap on "Share
  // image" carries its own activation; "Save image" always works.
  function closeSheet() {
    var el = document.getElementById('pdx-shr-sheet');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }
  function download(url, name) {
    var a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click();
    setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 0);
  }
  function openSheet(blob, rec, msg) {
    closeSheet();
    var url = URL.createObjectURL(blob);
    var name = fileName(rec);
    var el = document.createElement('div');
    el.id = 'pdx-shr-sheet';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Share this record as an image');
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(3,8,18,.82);display:flex;align-items:center;justify-content:center;padding:16px;';
    var canFiles = false;
    try { canFiles = !!(navigator.canShare && navigator.canShare({ files: [new File([blob], name, { type: 'image/png' })] })); } catch (e) {}
    el.innerHTML =
      '<div style="background:#0f1d36;border:1px solid rgba(159,180,212,.25);border-radius:14px;max-width:420px;width:100%;max-height:100%;overflow:auto;padding:14px;color:#dbe6f5;font:500 14px/1.4 Inter,Arial,sans-serif;">' +
        '<img alt="Share image preview" style="display:block;width:100%;height:auto;border-radius:8px;" src="' + url + '">' +
        (msg ? '<p style="margin:.6rem 0 0;color:#9fb4d4;font-size:13px;">' + msg + '</p>' : '') +
        '<div style="display:flex;gap:8px;margin-top:12px;">' +
          (canFiles ? '<button type="button" data-shr="share" style="flex:1;min-height:44px;border-radius:10px;border:0;background:#f5c842;color:#111;font-weight:700;">Share image</button>' : '') +
          '<button type="button" data-shr="save" style="flex:1;min-height:44px;border-radius:10px;border:1px solid rgba(159,180,212,.35);background:rgba(159,180,212,.1);color:#dbe6f5;font-weight:700;">Save image</button>' +
          '<button type="button" data-shr="close" style="min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(159,180,212,.25);background:transparent;color:#9fb4d4;">Close</button>' +
        '</div>' +
      '</div>';
    el.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('[data-shr]') : null;
      if (!b) { if (ev.target === el) closeSheet(); return; }
      var a = b.getAttribute('data-shr');
      if (a === 'close') closeSheet();
      else if (a === 'save') download(url, name);
      else if (a === 'share') {
        var f = new File([blob], name, { type: 'image/png' });
        var L = window.PDXShareLinks;
        var go = L && L.native ? L.native({ files: [f], title: 'PolitiDex', text: caption(rec) })
          : Promise.resolve({ outcome: 'unsupported' });
        go.then(function (r) { if (r.outcome === 'shared') closeSheet(); else if (r.outcome !== 'cancelled') download(url, name); });
      }
    });
    document.body.appendChild(el);
    return el;
  }

  // Tap → draw → share sheet (or the fallback sheet). Resolves to the outcome.
  function share(rec, btn) {
    if (!rec) return Promise.resolve('invalid');
    if (btn) { btn.setAttribute('aria-busy', 'true'); btn.disabled = true; }
    function done(o) { if (btn) { btn.removeAttribute('aria-busy'); btn.disabled = false; } return o; }
    return render(rec).then(toBlob).then(function (blob) {
      var L = window.PDXShareLinks;
      if (L && L.blobOk && !L.blobOk(blob)) throw new Error('empty image');
      var file;
      try { file = new File([blob], fileName(rec), { type: 'image/png' }); } catch (e) { file = null; }
      var go = (file && L && L.native) ? L.native({ files: [file], title: 'PolitiDex', text: caption(rec) })
        : Promise.resolve({ outcome: 'unsupported' });
      return go.then(function (r) {
        if (r.outcome === 'shared' || r.outcome === 'cancelled') return done(r.outcome);
        openSheet(blob, rec, r.outcome === 'unsupported'
          ? 'This browser can’t attach images to a share. Save the image, then add it to your post.'
          : 'Tap Share image to open your share sheet, or save it and add it to your post.');
        return done('sheet');
      });
    }).catch(function () {
      try { if (window.PDXShareLinks && window.PDXShareLinks.notice) window.PDXShareLinks.notice('pdx-shr-fail', 'Share image', 'Could not build the image on this device.'); } catch (e) {}
      return done('failed');
    });
  }

  window.PDXShareRecordImage = {
    W: W, H: H, MAX_H: MAX_H,
    findLinkedVote: findLinkedVote,
    topicVotes: topicVotes,
    normalize: normalize,
    fromVrItem: fromVrItem,
    fromStateVote: fromStateVote,
    fromStance: fromStance,
    fromBill: fromBill,
    plan: plan,
    render: render,
    toBlob: toBlob,
    share: share,
    caption: caption,
    fileName: fileName,
    _wrap: wrap,
    _dayText: dayText,
    _avatarSrc: avatarSrc
  };
})();
