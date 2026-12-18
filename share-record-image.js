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
  // The profile page's own colours for a vote that backs a stated position and one that does not
  // (app.css .sag-verdict.sag-v-consistent / .sag-v-contradicts). Used only for those two on the
  // stance card's votes block; the bill card and every other block stay neutral.
  var VERDICT = {
    consistent:  { solid: '#4ade80', ink: '#6ee7a0', fill: 'rgba(74,222,128,0.16)',  line: 'rgba(74,222,128,0.34)' },
    contradicts: { solid: '#f87171', ink: '#fca5a5', fill: 'rgba(248,113,113,0.18)', line: 'rgba(248,113,113,0.36)' }
  };
  var PANEL = { x: PAD, w: W - PAD * 2, padT: 18, padB: 16 }, PANEL_GAP = 12, BILL_ROWS_MAX = 8, LENS_ROWS_MAX = 9;
  function rgbOf(c) {
    var m = /^#([0-9a-f]{6})$/i.exec(String(c || ''));
    if (m) return parseInt(m[1].slice(0, 2), 16) + ',' + parseInt(m[1].slice(2, 4), 16) + ',' + parseInt(m[1].slice(4, 6), 16);
    m = /(\d+)\D+(\d+)\D+(\d+)/.exec(String(c || ''));
    return m ? m[1] + ',' + m[2] + ',' + m[3] : '148,163,184';
  }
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
  // A state session code spelled the way the legislature spells it ("2023GS" → "2023 General
  // Session"), the same words the bill page's docket prints. An unknown code is printed as is.
  var SESSION_KIND = { GS: 'General Session', VS: 'Veto Override Session', S1: '1st Special Session', S2: '2nd Special Session',
    S3: '3rd Special Session', S4: '4th Special Session', S5: '5th Special Session' };
  function sittingLabel(sit) {
    var m = /^(\d{4})([A-Z]\d?|GS|VS)$/.exec(str(sit).trim());
    return m && SESSION_KIND[m[2]] ? m[1] + ' ' + SESSION_KIND[m[2]] : str(sit).trim();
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
  // A lead line is "their words" only when the stance carries an actual sourced quote
  // from the person (a quote / pullQuote / ownWords field, or the whole text is a
  // quotation). Otherwise the card prints a short, sourced "what they did" line from
  // the official whatItDoes line and the recorded vote — never a whip-framing
  // paraphrase, and never a made-up claim.
  function quotedText(s) {
    s = s || {};
    var q = clean(s.quote || s.pullQuote || s.ownWords);
    if (q) return q;
    var t = clean(s.text);
    if (!t) return '';
    var m = /^[\u201c\u201d"'](.+)[\u201d\u201c"']$/.exec(t);
    return m ? clean(m[1]) : '';
  }
  var TO_INF = { extends: 'extend', adds: 'add', makes: 'make', keeps: 'keep', cuts: 'cut', raises: 'raise', funds: 'fund', creates: 'create', expands: 'expand', reduces: 'reduce', limits: 'limit', repeals: 'repeal', sets: 'set', locks: 'lock', establishes: 'establish', provides: 'provide', increases: 'increase', lowers: 'lower', eliminates: 'eliminate', restores: 'restore', renews: 'renew', maintains: 'maintain', shortens: 'shorten', narrows: 'narrow', assigns: 'assign', bars: 'bar', requires: 'require' };
  function infinitiveLine(line) {
    var t = clean(line).replace(/\.+$/, '');
    if (!t) return '';
    return t.replace(/\b(extends|adds|makes|keeps|cuts|raises|funds|creates|expands|reduces|limits|repeals|sets|locks|establishes|provides|increases|lowers|eliminates|restores|renews|maintains|shortens|narrows|assigns|bars|requires)\b/gi, function (w) {
      var k = w.toLowerCase();
      return TO_INF[k] || w;
    });
  }
  function positionLead(s, rec) {
    var quoted = quotedText(s);
    if (quoted) return { text: quoted, kind: 'words' };
    var line = rec && rec.whatItDoes && rec.whatItDoes.line;
    var vote = rec && rec.voteRec;
    var yes = vote && /^yea$/i.test(vote.vote);
    var no = vote && /^nay$/i.test(vote.vote);
    var text = '';
    if (vote && line) {
      text = (yes ? 'Voted yes to ' : no ? 'Voted no to ' : 'Voted on a bill that ') + infinitiveLine(line) + '.';
    } else if (line) {
      var side = rec.stance === 'SUPPORTS' ? 'Backs a bill that ' : rec.stance === 'OPPOSES' ? 'Opposes a bill that ' : 'On a bill that ';
      text = side + infinitiveLine(line) + '.';
    } else if (vote) {
      text = (yes ? 'Voted yes' : no ? 'Voted no' : 'Voted') + ' on ' + vote.ident + (vote.date ? ' on ' + vote.date : '') + '.';
    } else {
      text = clean(s && s.text);
    }
    return { text: text, kind: 'did' };
  }
  function restatesLinkedVote(text, vr) {
    if (!vr || !text) return false;
    var id = clean(vr.ident);
    return !!(id && text.indexOf(id) >= 0 && /\b(vote|yea|nay|roll\s*call)\b/i.test(text));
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
    if (open) to = Math.max(to + 2, Math.min(to + 8, from + 11));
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
    both.bothSides = true;
    // BOTH SIDES EACH COUNT: one mapping per side (same as stance-helpers.js).
    both.sides = [];
    var seenSide = {};
    for (var j = 0; j < item.issues.length; j++) {
      var mj = item.issues[j];
      if (!mj || mj.issueKey !== key) continue;
      var sk = mj.supportMeaning === 'yea_opposes' ? 'yea_opposes' : 'yea_supports';
      if (seenSide[sk]) continue;
      seenSide[sk] = true;
      both.sides.push(mj);
    }
    return both;
  }
  function mappingForSide(item, key) {
    try { if (typeof window._pdxIssueMapping === 'function') return window._pdxIssueMapping(item, key); } catch (e) {}
    return mappingFor(item, key);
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
  // Display only: a budget resolution's long official title becomes "FY2025 budget resolution".
  function shortTitle(t) {
    var m = /^Establishing the congressional budget for the United States Government for fiscal year (\d{4})/i.exec(clean(t));
    return m ? 'FY' + m[1] + ' budget resolution' : clean(t);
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
      var m = mappingForSide(it, key);
      if (!m) return;
      // BOTH SIDES EACH COUNT: a bill filed both ways on this topic is listed once
      // on each side (Backs it up and Contradicts), one vote each.
      if (m.bothSides && m.sides && m.sides.length > 1) {
        var advB = effectiveSupport(it, 'yea_supports');
        if (advB === null || typeof advB === 'undefined') return;
        m.sides.forEach(function (sm) {
          var vb = stanceVerdict(stance, sm.supportMeaning === 'yea_opposes' ? !advB : advB);
          if (vb !== 'consistent' && vb !== 'contradicts') return;
          votes++;
          if (it.isProcedural) procedural++;
          var gkb = [it.congress, clean(it.number), vb].join('|');
          var gb = groups[gkb];
          if (!gb) { gb = groups[gkb] = { ident: clean(it.number), title: clean(it.title), congress: it.congress, verdict: vb, n: 0, best: null }; order.push(gkb); }
          gb.n++;
          var rankB = function (x) { return (x.isProcedural ? 0 : 1) * 1e15 + new Date(x.date).getTime(); };
          if (!gb.best || rankB(it) > rankB(gb.best)) gb.best = it;
        });
        return;
      }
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
        title: shortTitle(stripIdent(g.title).replace(/\s*\([^)]*\)\s*$/, '').trim() || clean((b.measureIdent && b.measureIdent.officialTitle) || '')),
        vote: str(b.position).toLowerCase() === 'yea' ? 'Yea' : 'Nay',
        date: dayText(b.date), time: new Date(b.date).getTime() || 0,
        chamber: CHAMBER[ch] || '', roll: b.rollNumber || '',
        label: clean(b.source && b.source.label).replace(/\s*\([^)]*\)\s*/g, ' ').trim()
      };
    });
    return { key: key, votes: votes, procedural: procedural, rows: rows };
  }
  // The block the stance card prints: every roll-call bill on the topic, including the
  // one named in the stance (so H.R. 1 is in this list, not repeated in VOTE RECORD).
  // One bill is enough — the list is the main evidence.
  var TOPIC_MAX = 6;
  function topicBlockOf(t, featuredIdent, pid) {
    if (!t || !t.rows || !t.rows.length) return null;
    var backs = t.rows.filter(function (r) { return r.verdict === 'consistent'; }).length;
    var cuts = t.rows.length - backs;
    var shown = t.rows.slice();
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
      featured: '',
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
    var rec0 = {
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
    var lead = positionLead(s, rec0);
    rec0.text = lead.text;
    rec0.leadKind = lead.kind;
    // The evidence line is dropped when it only restates the linked roll call —
    // that vote already lives in VOTES ON THIS TOPIC or VOTE RECORD.
    if (rec0.evidence && restatesLinkedVote(rec0.evidence, rec0.voteRec)) rec0.evidence = '';
    return rec0;
  }

  // Sponsors and co-sponsors from the official record (payload only; nothing is guessed).
  // { sponsor:{ name, party, state, district }, cosponsors:[{ name, party, state }],
  //   noneConfirmed: true only when the official record has zero co-sponsors,
  //   parties: optional '1 R, 2 D' breakdown of the co-sponsors, source }.
  function personLine(p) {
    p = p || {};
    var name = clean(p.name);
    if (!name) return null;
    var party = clean(p.party), st = clean(p.state), dist = clean(p.district);
    var tag = [party, st].filter(Boolean).join('-');
    if (party && st && dist) tag = party + '-' + st + '-' + dist;
    return { name: name, party: party, state: st, district: dist, line: name + (tag ? ' (' + tag + ')' : '') };
  }
  function joinNames(lines) {
    if (!lines.length) return '';
    if (lines.length === 1) return lines[0];
    if (lines.length === 2) return lines[0] + ' and ' + lines[1];
    return lines.slice(0, -1).join(', ') + ' and ' + lines[lines.length - 1];
  }
  function sponsorsOf(b) {
    var s = b && b.sponsors;
    if (!s) return null;
    var sponsor = personLine(s.sponsor);
    var list = [];
    (Array.isArray(s.cosponsors) ? s.cosponsors : []).forEach(function (p) {
      var x = personLine(p);
      if (x) list.push(x);
    });
    var count = (s.cosponsorCount != null && s.cosponsorCount !== '') ? +s.cosponsorCount : list.length;
    if (isNaN(count)) count = list.length;
    var none = !!s.noneConfirmed && count === 0 && list.length === 0;
    if (!sponsor && !list.length && !none) return null;
    var parties = clean(s.parties);
    var cite = '';
    if (s.source) {
      var lab = clean(s.source.label || s.source.cite), d = dayText(s.source.date || '');
      var host = hostOf(s.source.url);
      cite = [lab, d].filter(Boolean).join(', ');
      if (host && cite.toLowerCase().indexOf(host) < 0) cite += ' · ' + host;
    }
    return { sponsor: sponsor, cosponsors: list, count: count, noneConfirmed: none, parties: parties, cite: cite };
  }
  // ── Lenses: one big bill, several themed cards ───────────────────────────────────────────
  // A big bill has too many topics for one card. The payload may carry
  //   lenses: [{ id, label }]   and each row (and time-limited lane) a `lens` id,
  // grouping the same sourced rows by what people are looking for. A card is drawn for one lens
  // by passing `lens` (the id, or its 1-based number) in the payload; with no `lens` the overview
  // card is drawn exactly as before. Nothing is added: a lens only filters the payload's rows.
  // Any bill with sourced rows can be grouped without hand-made lenses: withLenses() sorts each row
  // under the core family its topic key belongs to (the 13 families PDXIssueColors paints). A family
  // with two or more rows becomes a lens; rows left in one-row families gather in "Other topics" when
  // there are two or more of them. Fewer than two lenses means the bill has the overview card only.
  // Payloads that bring their own `lenses` are used as they are. Nothing is added or reworded.
  function familyOrderIds() {
    try { return window.PDXIssueColors.all().map(function (x) { return str(x && x.key); }); } catch (e) { return []; }
  }
  function withLenses(b) {
    if (!b || !Array.isArray(b.rows)) return b;
    if (Array.isArray(b.lenses) && b.lenses.length) return b;
    var groups = {}, order = [], assign = [];
    b.rows.forEach(function (r, i) {
      if (!r || !clean(r.text)) { assign[i] = ''; return; }
      var f = familyColor(str(r.key));
      var id = f.mapped && f.core ? f.core : '';
      assign[i] = id;
      if (!id) return;
      if (!groups[id]) { groups[id] = { id: id, label: f.label, n: 0 }; order.push(id); }
      groups[id].n++;
    });
    var rank = familyOrderIds();
    order.sort(function (x, y) { var a = rank.indexOf(x), c = rank.indexOf(y); return (a < 0 ? 99 : a) - (c < 0 ? 99 : c); });
    var lenses = [], keep = {};
    order.forEach(function (id) { if (groups[id].n >= 2 && clean(groups[id].label)) { lenses.push({ id: id, label: clean(groups[id].label) + ' lens' }); keep[id] = true; } });
    var strays = 0;
    b.rows.forEach(function (r, i) { if (r && clean(r.text) && !keep[assign[i]]) strays++; });
    if (strays >= 2) { lenses.push({ id: 'other', label: 'Other topics lens' }); keep.other = true; }
    if (lenses.length < 2) return b;
    var rows = b.rows.map(function (r, i) {
      if (!r || !clean(r.text)) return r;
      return Object.assign({}, r, { lens: keep[assign[i]] ? assign[i] : 'other' });
    });
    return Object.assign({}, b, { lenses: lenses, rows: rows });
  }
  function lensesOf(b) {
    b = withLenses(b);
    var raw = b && Array.isArray(b.lenses) ? b.lenses : [];
    var rows = b && Array.isArray(b.rows) ? b.rows : [];
    var out = [];
    raw.forEach(function (l) {
      if (!l || !clean(l.id) || !clean(l.label)) return;
      var n = rows.filter(function (r) { return r && str(r.lens) === str(l.id) && clean(r.text); }).length;
      if (n) out.push({ id: str(l.id), label: clean(l.label), rows: n });
    });
    if (out.length < 2) return [];
    return out.map(function (l, i) { return { id: l.id, label: l.label, rows: l.rows, index: i + 1, total: out.length }; });
  }
  function pickLens(b) {
    var all = lensesOf(b);
    if (!all.length || b.lens == null || b.lens === '') return null;
    var want = str(b.lens), hit = null;
    all.forEach(function (l) { if (l.id === want || String(l.index) === want) hit = l; });
    return hit;
  }
  // A bill on its own, with no person: the bill-first share card. Everything printed comes
  // from the payload (the same official `whatItDoes` the stance carries, the bill's own
  // identity, and the roll calls it passed on); nothing is invented here.
  //   { congress, number, title, publicLaw, issueKey, topic, whatItDoes:{ parts, source },
  //     outcomes:[{ label, text, date, cite }], sources:[{ label, url }] }
  function fromBill(b) {
    b = withLenses(b);
    b = b || {};
    var lens = pickLens(b);
    var key = str(b.issueKey);
    if (lens) {
      var firstRow = (b.rows || []).filter(function (r) { return r && str(r.lens) === lens.id && str(r.key); })[0];
      if (firstRow) key = str(firstRow.key);
    }
    var topicLabel = clean(b.topic) || (key ? issueLabelOf(key) : '');
    var familyLabel = key ? issueLabelOf(key) : '';
    var ident = clean(b.number || b.ident);
    var title = clean(b.title);
    try {
      var T = window.PDXBillTitle;
      if (T && typeof T.title === 'function') title = clean(T.title(ident, title)) || title;
    } catch (e) {}
    var wid = whatItDoesOf(b);
    var cites = [];
    if (wid && wid.cite) cites.push('What it does: ' + wid.cite + (wid.host ? ' · ' + wid.host : ''));
    (Array.isArray(b.sources) ? b.sources : []).forEach(function (x) {
      if (!x || !clean(x.label)) return;
      var h = hostOf(x.url);
      cites.push(clean(x.label) + (h ? ' · ' + h : ''));
    });
    var sponsors = sponsorsOf(b);
    if (sponsors && sponsors.cite) cites.push('Sponsors: ' + sponsors.cite);
    var outcomes = [];
    (Array.isArray(b.outcomes) ? b.outcomes : []).forEach(function (o) {
      if (!o || !clean(o.text)) return;
      var d = dayText(o.date);
      outcomes.push({ label: clean(o.label), text: clean(o.text), date: d, cite: clean(o.cite) });
      if (clean(o.cite)) cites.push(clean(o.cite));
    });
    var congress = b.congress ? (/^\d{2,3}$/.test(str(b.congress)) ? ordinal(b.congress) + ' Congress' : sittingLabel(b.congress)) : '';
    // Topic rows: one per major topic in the law, each with the topic key (its family colour), one
    // plain line and, only where an official source states it, one key number. Nothing is derived here.
    var rows = [];
    (Array.isArray(b.rows) ? b.rows : []).forEach(function (r) {
      if (!r || !clean(r.text)) return;
      if (lens && str(r.lens) !== lens.id) return;
      rows.push({ key: str(r.key), label: clean(r.label) || (r.key ? issueLabelOf(str(r.key)) : ''), text: clean(r.text), number: clean(r.number), cite: clean(r.cite) });
    });
    // Time-limited parts, one bar each: { label, span, start, end } (no end = no end date).
    var lanes = [];
    (Array.isArray(b.lanes) ? b.lanes : []).forEach(function (q) {
      if (!q || !yearOf(q.start)) return;
      if (lens && str(q.lens) !== lens.id) return;
      var hasEnd = q.end != null && q.end !== '';
      lanes.push({ label: clean(q.label), span: clean(q.span), text: '', start: yearOf(q.start), end: hasEnd ? yearOf(q.end) : null, open: !hasEnd });
    });
    return {
      kind: 'bill', pid: '', evType: '',
      // Bill Snapshot: the basic card for a bill with no sourced "What's in it" list.
      snapshot: b.snapshot === true,
      statusLabel: b.snapshot === true ? clean(b.statusLabel) : '',
      statusGroup: b.snapshot === true ? str(b.statusGroup) : '',
      summary: b.snapshot === true ? clean(b.summary) : '',
      tallies: b.snapshot === true && Array.isArray(b.tallies) ? b.tallies.filter(function (t) { return t && clean(t.chamber) && clean(t.tally); }).map(function (t) { return { chamber: clean(t.chamber), tally: clean(t.tally) }; }) : [],
      pills: b.snapshot === true && Array.isArray(b.topics) ? b.topics.filter(function (t) { return t && clean(t.label); }).map(function (t) { return { key: str(t.key), label: clean(t.label) }; }) : [],
      eyebrow: [congress, clean(b.publicLaw) || clean(b.acronym)].filter(Boolean).join(' · '),
      ident: ident, title: title,
      topics: familyLabel ? [{ key: key, label: familyLabel }] : (topicLabel ? [{ key: key, label: topicLabel }] : []),
      specificTopic: specificTopicOf(topicLabel, familyLabel, ident),
      issueKey: key, whatItDoes: wid, outcomes: outcomes,
      outcomesLabel: clean(b.outcomesLabel) || 'HOW IT PASSED',
      // WHERE IT STANDS, upgraded: real status headline, chamber vote chips and a milestone trail.
      stands: b.snapshot === true ? null : standsOf(b.stands),
      sponsors: sponsors, rows: rows, lanes: lanes, tags: [],
      lens: lens ? { id: lens.id, label: lens.label, index: lens.index, total: lens.total, prefix: clean(b.acronym) || ident } : null,
      citation: cites.length ? cites[0] : 'Source on the PolitiDex bill page',
      citations: cites.length ? cites : ['Source on the PolitiDex bill page'],
      // The bill's own page, the address share-links.js (PDXShareLinks.bill) builds: /b/<congress>/<number>.
      footUrl: SITE + '/b/' + (b.congress ? encodeURIComponent(str(b.congress)) + '/' : '') + encodeURIComponent(ident) + (lens ? '?lens=' + encodeURIComponent(lens.id) : ''),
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
    if (kind === 'topic') return fromTopic(data);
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
        if (t && t.mapped && t.color) return { color: t.color, soft: t.soft, ink: t.ink, label: t.label || '', mapped: true, core: str(t.key) };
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
      var hx = PAD, hw = W - PAD * 2, hey = hy + 14;
      ops.push({ op: 'glow', x: PAD + 330, y: hy + 120, r: 560, rgb: rgbOf(fam.color), a: 0.30 });
      ops.push({ op: 'glow', x: W - 80, y: hy + 40, r: 300, rgb: '96,165,250', a: 0.16 });
      if (rec.eyebrow) hey = lines(rec.eyebrow.toUpperCase(), hx, hey, '700 27px ' + COND, EYEBROW, 34, hw, 2, 4.6);
      var idf = '400 128px ' + DISPLAY;
      if (mls(3)(rec.ident, idf) > hw) idf = '400 90px ' + DISPLAY;
      var idBase = hey + 8 + (idf.indexOf('128px') > 0 ? 96 : 68);
      text(rec.ident, hx, idBase, idf, INK, 'left', 3);
      var hy2 = idBase + 14;
      if (rec.title) hy2 = lines(rec.title, hx, hy2 + 42, '700 48px ' + SANS, '#e8eefc', 56, hw, 2) - 56 + 14;
      // Bill Snapshot: the bill page's own status words, as a badge under the title.
      if (rec.snapshot && rec.statusLabel) {
        var sbTone = STATUS_TONE[rec.statusGroup] || STATUS_TONE.pending;
        var sbf = '700 30px ' + COND, sbls = 2.2, sbl = rec.statusLabel.toUpperCase();
        var sbLines = wrap(mls(sbls), sbl, sbf, hw - 44, 2).lines;
        var sbw = Math.min(hw, Math.max.apply(null, sbLines.map(function (ln) { return mls(sbls)(ln, sbf); })) + 44);
        var sbh = 54 + (sbLines.length - 1) * 34;
        ops.push({ op: 'pill', x: hx, y: hy2 + 6, w: sbw, h: sbh, fill: sbTone.bg, line: sbTone.line, lw: 2, r: 27 });
        sbLines.forEach(function (ln, k) { text(ln, hx + 22, hy2 + 43 + k * 34, sbf, sbTone.ink, 'left', sbls); });
        hy2 += 6 + sbh + 8;
      }
      // Sponsor and co-sponsors sit right under the title, from the official record only.
      if (rec.sponsors) {
        var sp = rec.sponsors, spY = hy2 + 16;
        if (sp.sponsor && sp.sponsor.line) {
          text('SPONSOR', hx, spY + 22, '700 22px ' + COND, META_K, 'left', 2.4);
          var sLines = wrap(measure, sp.sponsor.line, '600 30px ' + SANS, hw - 170, 2);
          sLines.lines.forEach(function (ln, k) { text(ln, hx + 170, spY + 24 + k * 34, '600 30px ' + SANS, '#e2ebf8'); });
          spY += Math.max(36, sLines.lines.length * 34) + 6;
        }
        if (sp.noneConfirmed) {
          text('No cosponsors', hx, spY + 24, '600 28px ' + SANS, INK2);
          spY += 36;
        } else if (sp.count > 0 || (sp.cosponsors && sp.cosponsors.length)) {
          var names = (sp.cosponsors || []).map(function (c) { return c.line; });
          var shownN = names.slice(), moreN = 0;
          // Keep the first few names when the list is long; the count and a sourced
          // party breakdown carry the rest. Nothing is invented to fill a gap.
          if (names.length > 4 || (sp.count > names.length && names.length)) {
            shownN = names.slice(0, 3);
            moreN = Math.max(0, (sp.count || names.length) - shownN.length);
          }
          var cLab = 'COSPONSORS' + (sp.count ? ' · ' + sp.count : '');
          text(cLab, hx, spY + 22, '700 22px ' + COND, META_K, 'left', 2.4);
          var cText = joinNames(shownN);
          if (moreN) cText += ' and ' + moreN + ' more';
          if (sp.parties) cText += (cText ? ' · ' : '') + sp.parties;
          if (!cText && sp.count) cText = String(sp.count) + ' cosponsor' + (sp.count === 1 ? '' : 's');
          var cLines = wrap(measure, cText, '600 28px ' + SANS, hw - 8, 3);
          if (cLines.clipped) overflow = true;
          cLines.lines.forEach(function (ln, k) { text(ln, hx, spY + 22 + 32 + k * 34, '600 28px ' + SANS, '#e2ebf8'); });
          spY += 22 + 32 + cLines.lines.length * 34;
        }
        hy2 = spY + 4;
      }
      heroBottom = hy2;
    } else {
      if (rec.kind === 'stance') {
        ops.push({ op: 'glow', x: PAD + PW / 2, y: hy + PH / 2, r: 470, rgb: rgbOf(fam.color), a: 0.34 });
        ops.push({ op: 'glow', x: W - 120, y: hy + 60, r: 320, rgb: '96,165,250', a: 0.14 });
      }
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
    citeLines = citeLines.slice(0, rec.kind === 'bill' ? 6 : 5);
    var FOOT_H = 90, SRC_HEAD = 54, CITE_LH = 38, CARD_PAD = 24, CARD_GAP = 20;
    var sourceBlock = SRC_HEAD + citeLines.length * CITE_LH + 10;
    // Room is always measured against the tallest canvas so a later shrink does not re-wrap.
    var tall = limitFrom || Hh;
    var SRC_TOP = tall - FOOT_H - sourceBlock;
    var FOOT = Hh - FOOT_H;
    var cardY = heroBottom + 32, cardX = PAD, cardW = W - PAD * 2, ix = cardX + 40, iw = cardW - 80;
    var cardOp = { op: 'card', x: cardX, y: cardY, w: cardW, h: 0, accent: fam.color };
    if (rec.kind !== 'stance' && rec.kind !== 'bill') ops.push(cardOp);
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

    var panelKind = rec.kind === 'stance' || rec.kind === 'bill';
    if (panelKind) { ix = PAD + 34; iw = W - PAD * 2 - 34 - 26; ops[0].rich = true; }
    // Runs a layout without keeping what it drew (heights only).
    function dry(fn) {
      var o = ops.length, t = texts.length, ov = overflow, r = fn();
      ops.length = o; texts.length = t; overflow = ov;
      return r;
    }
    // One section's own panel: a tinted gradient, its colour as a left bar and top rule, rounded
    // corners, an icon + label header. The panel is inserted under what it holds once the height is known.
    function panel(y0, spec, body) {
      var at = ops.length;
      var padT = spec.padT != null ? spec.padT : PANEL.padT, padB = spec.padB != null ? spec.padB : PANEL.padB;
      var gap = spec.gap != null ? spec.gap : PANEL_GAP;
      var yy = y0 + padT;
      if (spec.label) {
        ops.push({ op: 'icon', name: spec.icon, x: ix, y: yy, s: 28, color: spec.ink });
        text(spec.label, ix + 40, yy + 23, '700 24px ' + COND, spec.ink, 'left', 2.6);
        if (spec.badge) {
          var bf = '700 22px ' + COND, bw = measure(spec.badge, bf) + 2 * spec.badge.length + 32;
          ops.push({ op: 'pill', x: ix + iw - bw, y: yy - 5, w: bw, h: 38, fill: NEUTRAL.bg, line: NEUTRAL.line, lw: 2 });
          text(spec.badge, ix + iw - bw + 16, yy + 21, bf, NEUTRAL.ink, 'left', 2);
        }
        yy += 44;
      }
      yy = body(yy);
      var h = yy + padB - y0;
      ops.splice(at, 0, { op: 'panel', x: PANEL.x, y: y0, w: PANEL.w, h: h, rgb: spec.rgb, accent: spec.accent });
      return y0 + h + gap;
    }
    // Compact timeline: one bar per time-limited part, labelled on the bar (or beside it when the
    // bar is short), on one shared year axis. Neutral slate and blue tones only.
    var LANE_TONES = ['#bacce2', '#8fb0d9', '#9aa6d6', '#7f9bc7'];
    function layLanes(parts, x, w, y0) {
      var scale = whatItDoesScale(parts);
      if (!scale) return y0;
      var LANE = 34, y = y0, n = parts.filter(function (q) { return q.start; }).length;
      var arrowZone = scale.open ? Math.round(w * 0.08) : 0;
      var xAt = function (year) { return x + (year - scale.from) / (scale.to - scale.from) * (w - arrowZone); };
      var ticks = [scale.from], yr;
      parts.forEach(function (q) { if (q.end && ticks.indexOf(q.end) < 0) ticks.push(q.end); });
      for (yr = scale.from + 1; yr <= scale.to; yr++) {
        if (yr % 2 || yr === scale.to && scale.open) continue;
        if (ticks.every(function (t) { return Math.abs(t - yr) > 1; })) ticks.push(yr);
      }
      ticks.forEach(function (t) {
        text(String(t), xAt(t), y + 22, '700 24px ' + COND, INK2, t === scale.from ? 'left' : 'center', 0.8);
        ops.push({ op: 'rect', x: xAt(t) - 0.5, y: y + 32, w: 1.5, h: n * LANE + 2, fill: 'rgba(255,255,255,0.07)' });
      });
      if (scale.open) text(String(scale.to) + '+', x + w, y + 22, '700 24px ' + COND, INK2, 'right', 0.8);
      y += 36;
      parts.filter(function (q) { return q.start; }).forEach(function (q, i) {
        var tone = LANE_TONES[i % LANE_TONES.length], by = y + i * LANE + 2;
        var x0 = xAt(q.start), x1 = q.end ? xAt(q.end) : x + w - 16;
        ops.push({ op: 'pill', x: x0, y: by, w: Math.max(24, x1 - x0), h: 28, fill: tone, r: 14 });
        if (q.open) ops.push({ op: 'arrow', x: x1, y: by + 14, w: 14, h: 32, fill: tone });
        else ops.push({ op: 'rect', x: x1 - 3, y: by - 3, w: 6, h: 34, fill: '#e6eefb' });
        var lab = q.label + (q.span ? ' · ' + q.span : ''), lf = '700 21px ' + COND, lw = measure(lab, lf) + 0.5 * lab.length;
        if (lw + 28 <= x1 - x0) text(lab, x0 + 14, by + 21, lf, '#0a0f1e', 'left', 0.5);
        else {
          if (x1 + 14 + lw > x + w) overflow = true;
          text(lab, x1 + 14, by + 21, lf, INK2, 'left', 0.5);
        }
      });
      return y + n * LANE + 2;
    }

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
    } else if (rec.kind === 'bill' && rec.snapshot) {
      // Bill Snapshot: plain-English summary, the chamber vote tallies, and the mapped topics as
      // pills in their topic-tree family colours, in topic-tree order. Neutral: no stance, no score.
      y = cardY;
      if (rec.summary) {
        y = panel(y, { rgb: '129,140,248', accent: '#818cf8', ink: '#a5b4fc', icon: 'document', label: 'IN PLAIN ENGLISH' }, function (yy) {
          var sl = wrap(measure, rec.summary, '500 34px ' + SANS, iw, 6);
          if (sl.clipped) overflow = true;
          sl.lines.forEach(function (ln, k) { text(ln, ix, yy + 32 + k * 44, '500 34px ' + SANS, '#e8eefc'); });
          return yy + 4 + sl.lines.length * 44;
        });
      }
      if (rec.tallies && rec.tallies.length) {
        y = panel(y, { rgb: '245,200,66', accent: GOLD, ink: '#f7d97a', icon: 'gavel', label: 'RECORDED VOTES' }, function (yy) {
          var tx = ix, ty = yy;
          rec.tallies.forEach(function (t) {
            var cf = '700 28px ' + COND, vf = '400 60px ' + DISPLAY;
            var cw = measure(t.chamber.toUpperCase(), cf) + 2 * t.chamber.length;
            var vw = measure(t.tally, vf) + 2 * t.tally.length;
            var tw = Math.max(cw, vw) + 56;
            if (tx > ix && tx + tw > ix + iw) { tx = ix; ty += 124 + 16; }
            ops.push({ op: 'pill', x: tx, y: ty, w: tw, h: 124, fill: 'rgba(245,200,66,0.07)', line: 'rgba(245,200,66,0.38)', lw: 2, r: 20 });
            text(t.chamber.toUpperCase(), tx + tw / 2, ty + 40, cf, '#f7d97a', 'center', 2);
            text(t.tally, tx + tw / 2, ty + 104, vf, INK, 'center', 2);
            tx += tw + 18;
          });
          return ty + 124 + 4;
        });
      }
      if (rec.pills && rec.pills.length) {
        y = panel(y, { rgb: '96,165,250', accent: '#60a5fa', ink: '#bfdbfe', icon: 'list', label: 'TOPICS THIS BILL TOUCHES' }, function (yy) {
          var list = rec.pills.map(function (t) {
            var tc = familyColor(t.key);
            return { label: t.label, bg: tc.soft, line: tc.color, ink: tc.ink, color: tc.color, dot: true };
          });
          return chips(list, ix, yy, iw) + 6;
        });
      }
      y -= PANEL_GAP;
    } else if (rec.kind === 'bill') {
      // Bill-first, person-neutral, many topics at once: one panel per topic, each tinted in its
      // topic family's colour, then a compact timeline and how it passed. No stance, no score,
      // no one featured, no verdict colours.
      var bRows = (rec.rows || []).slice(0, rec.rowCap || (rec.lens ? LENS_ROWS_MAX : BILL_ROWS_MAX));
      var bMore = (rec.rows || []).length - bRows.length;
      y = cardY;
      if (rec.lens) {
        // The lens banner: which themed card this is ("BAAJA · Energy & data centers lens") and where
        // it sits in the set ("Lens 2 of 3"), in the lens's own family colour.
        var lc = familyColor(rec.issueKey), L = rec.lens;
        y = panel(y, { rgb: rgbOf(lc.color), accent: lc.color, ink: lc.ink, padT: 12, padB: 12, gap: 14 }, function (yy) {
          var mark = 'LENS ' + L.index + ' OF ' + L.total, mf = '700 24px ' + COND, mw = measure(mark, mf) + 2.2 * mark.length + 34;
          ops.push({ op: 'pill', x: ix + iw - mw, y: yy, w: mw, h: 38, fill: NEUTRAL.bg, line: NEUTRAL.line, lw: 2 });
          text(mark, ix + iw - mw + 17, yy + 27, mf, NEUTRAL.ink, 'left', 2.2);
          var lab = (L.prefix + ' · ' + L.label).toUpperCase();
          var ll = wrap(mls(1.6), lab, '700 30px ' + COND, iw - mw - 18, 2);
          if (ll.clipped) overflow = true;
          ll.lines.forEach(function (ln, k) { text(ln, ix, yy + 29 + k * 34, '700 30px ' + COND, lc.ink, 'left', 1.6); });
          return yy + Math.max(38, ll.lines.length * 34 + 4);
        });
      }
      if (bRows.length) {
        ops.push({ op: 'icon', name: 'list', x: PAD + 2, y: y + 2, s: 30, color: '#9fb4d4' });
        text("WHAT'S IN IT", PAD + 44, y + 26, '700 26px ' + COND, '#b9cae3', 'left', 3);
        text(rec.lens ? 'topics in this lens' : 'main topics in the law', W - PAD, y + 26, '600 24px ' + COND, INK3, 'right', 0.6);
        y += 42;
        bRows.forEach(function (r) {
          var tc = familyColor(r.key), rgb = rgbOf(tc.color);
          // A lens card carries many rows, so its rows are a little tighter (same type, less air).
          var lensRow = !!rec.lens, rLH = lensRow ? 28 : 30, rPill = lensRow ? 30 : 34, rF = lensRow ? '500 24px ' : '500 25px ';
          y = panel(y, { rgb: rgb, accent: tc.color, padT: lensRow ? 7 : 10, padB: lensRow ? 6 : 9, gap: lensRow ? 5 : 7 }, function (yy) {
            var lab = r.label ? String(r.label) : (tc.label || '');
            var f = '700 22px ' + COND, ls = 1.3, lw = measure(lab.toUpperCase(), f) + ls * lab.length + 40 + 22;
            var keyW = r.number ? measure(r.number, '400 48px ' + DISPLAY) + 2 * r.number.length : 0;
            lw = Math.min(lw, iw - keyW - 20);
            ops.push({ op: 'pill', x: ix, y: yy, w: lw, h: rPill, fill: tc.soft, line: tc.color, lw: 2 });
            ops.push({ op: 'dot', x: ix + 20, y: yy + rPill / 2, r: 6, fill: tc.color });
            text(lab.toUpperCase(), ix + 36, yy + rPill / 2 + 7, f, tc.ink, 'left', ls);
            if (r.number) text(r.number, ix + iw, yy + rPill - 3, '400 46px ' + DISPLAY, INK, 'right', 2);
            var tl = wrap(measure, r.text, rF + SANS, iw, 3);
            if (tl.clipped) overflow = true;
            tl.lines.forEach(function (ln, k) { text(ln, ix, yy + rPill + 25 + k * rLH, rF + SANS, '#e2ebf8'); });
            return yy + rPill + 7 + tl.lines.length * rLH;
          });
        });
        if (bMore > 0) {
          text('+' + bMore + ' more topic' + (bMore > 1 ? 's' : '') + ' at ' + (rec.footLabel || rec.footUrl), PAD + 4, y + 26, '600 25px ' + COND, INK3, 'left', 0.6);
          y += 44;
        }
        y += 6;
      }
      if (rec.lanes && rec.lanes.length) {
        y = panel(y, { rgb: '129,140,248', accent: '#818cf8', ink: '#a5b4fc', icon: 'clock', label: 'TIMELINE: WHAT ENDS AND WHEN' }, function (yy) { return layLanes(rec.lanes, ix, iw, yy); });
      } else if (rec.whatItDoes) {
        y = panel(y, { rgb: '129,140,248', accent: '#818cf8', ink: '#a5b4fc', icon: 'document', label: 'WHAT IT DOES' }, function (yy) { return layWid(rec.whatItDoes, ix, iw, yy - 20, true) - 24; });
      }
      if (rec.kind === 'bill' && rec.stands && !rec.snapshot) {
        var SD = rec.stands, tone = STATUS_TONE[SD.group] || STATUS_TONE.pending;
        var toneRgb = SD.group === 'enacted' ? '74,222,128' : SD.group === 'failed' ? '248,113,113' : SD.group === 'passed' ? '245,200,66' : '159,180,212';
        y = panel(y, { rgb: toneRgb, accent: tone.ink, ink: '#f7d97a', icon: 'gavel', label: rec.outcomesLabel || 'WHERE IT STANDS' }, function (yy) {
          // Status headline badge, in the status colour group the bill page uses.
          var hf = '700 32px ' + COND, hls = 1.8;
          var hl = wrap(mls(hls), SD.headline.toUpperCase(), hf, iw - 44, 2);
          var bh = 50 + (hl.lines.length - 1) * 36;
          var bw = Math.min(iw, Math.max.apply(null, hl.lines.map(function (ln) { return measure(ln, hf) + hls * ln.length; })) + 44);
          ops.push({ op: 'pill', x: ix, y: yy, w: bw, h: bh, fill: tone.bg, line: tone.line, lw: 2, r: 14 });
          hl.lines.forEach(function (ln, k) { text(ln, ix + 22, yy + 35 + k * 36, hf, tone.ink, 'left', hls); });
          yy += bh + 14;
          // Chamber vote chips: House / Senate result, tally and date.
          if (SD.votes.length) {
            var gap = 14, cw = SD.votes.length === 2 ? (iw - gap) / 2 : Math.min(iw, 440), chh = 62;
            SD.votes.forEach(function (v, vi) {
              var cx = ix + vi * (cw + gap);
              var vt = STATUS_TONE[v.result === 'Failed' ? 'failed' : (SD.group === 'enacted' ? 'enacted' : 'passed')];
              ops.push({ op: 'pill', x: cx, y: yy, w: cw, h: chh, fill: 'rgba(255,255,255,0.035)', line: vt.line, lw: 2, r: 14 });
              ops.push({ op: 'dot', x: cx + 22, y: yy + chh / 2, r: 6, fill: vt.ink });
              var main = v.chamber.toUpperCase() + '  ' + v.result.toUpperCase() + (v.tally ? '  ' + v.tally.toUpperCase() : '');
              var mf = '700 28px ' + COND;
              var dw = v.date ? measure(v.date.replace(/,\s*\d{4}$/, ''), '600 23px ' + COND) + 18 : 0;
              var ml = wrap(mls(1.2), main, mf, cw - 44 - dw, 1);
              text(ml.lines[0] || main, cx + 38, yy + 40, mf, vt.ink, 'left', 1.2);
              if (v.date) text(v.date.replace(/,\s*\d{4}$/, ''), cx + cw - 16, yy + 39, '600 23px ' + COND, INK3, 'right', 0.4);
            });
            yy += chh + 14;
          }
          // Milestone trail: Introduced → Passed House 376–43 → Passed Senate 88–9 → …
          if (SD.steps.length) {
            var pf = '600 24px ' + COND, df = '500 20px ' + COND, pgap = 26;
            var pills = SD.steps.map(function (mstep) {
              var lab = mstep.label, dt = mstep.date;
              var w = measure(lab, pf) + (dt ? measure(' · ' + dt, df) : 0) + 30;
              return { lab: lab, dt: dt, w: Math.min(w, iw) };
            });
            var px = ix, py = yy, rowh = 44;
            pills.forEach(function (pp, pi) {
              var need = pp.w + (pi < pills.length - 1 ? pgap : 0);
              if (px > ix && px + pp.w > ix + iw) { px = ix; py += rowh + 8; }
              ops.push({ op: 'pill', x: px, y: py, w: pp.w, h: rowh, fill: 'rgba(245,200,66,0.07)', line: 'rgba(245,200,66,0.32)', lw: 1.5, r: 12 });
              var lw2 = measure(pp.lab, pf);
              text(pp.lab, px + 15, py + 30, pf, '#e8eefc');
              if (pp.dt) text(' · ' + pp.dt, px + 15 + lw2, py + 29, df, INK3);
              px += pp.w;
              if (pi < pills.length - 1) {
                if (px + pgap + pills[pi + 1].w <= ix + iw) {
                  text('\u2192', px + 5, py + 30, '600 24px ' + SANS, '#f7d97a');
                  px += pgap;
                } else {
                  px += pgap; // wraps on the next pill
                }
              }
            });
            yy = py + rowh;
          }
          return yy + 2;
        });
      } else if (rec.outcomes && rec.outcomes.length) {
        y = panel(y, { rgb: '245,200,66', accent: GOLD, ink: '#f7d97a', icon: 'gavel', label: rec.outcomesLabel || 'HOW IT PASSED' }, function (yy) {
          rec.outcomes.forEach(function (o, i) {
            if (rec.lens) {
              // Compact on a lens card: label and date share a line, a smaller sentence under it.
              if (i) yy += 2;
              if (o.label) text(o.label.toUpperCase(), ix, yy + 22, '700 22px ' + COND, INK2, 'left', 2.2);
              if (o.date) text(o.date, ix + iw, yy + 22, '600 24px ' + COND, INK3, 'right', 0.8);
              var cl = wrap(measure, o.text, '600 25px ' + SANS, iw, 2);
              if (cl.clipped) overflow = true;
              cl.lines.forEach(function (ln, k) { text(ln, ix, yy + 22 + 32 + k * 30, '600 25px ' + SANS, '#e8eefc'); });
              yy += 22 + 18 + cl.lines.length * 30 + 4;
              return;
            }
            if (i) yy += 4;
            if (o.label) text(o.label.toUpperCase(), ix, yy + 24, '700 24px ' + COND, INK2, 'left', 2.4);
            if (o.date) text(o.date, ix + iw, yy + 24, '600 26px ' + COND, INK3, 'right', 0.8);
            var ol = wrap(measure, o.text, '600 28px ' + SANS, iw, 2);
            if (ol.clipped) overflow = true;
            ol.lines.forEach(function (ln, k) { text(ln, ix, yy + 24 + 36 + k * 34, '600 28px ' + SANS, '#e8eefc'); });
            yy += 24 + 12 + ol.lines.length * 34 + 8;
          });
          return yy - 4;
        });
      }
      y -= PANEL_GAP;
    } else {
      // Person first: their side, the topic, a topic-focused lead (their words when the
      // text is a sourced quote, otherwise what they did), the votes on the topic as the
      // main evidence, then one plain line on the bill. The explainer lives on the bill
      // card. Every section is its own tinted panel with its own icon.
      var sp = rec.stance ? STANCE_PILL[rec.stance] : null;
      var sf = '800 36px ' + SANS, sw = sp ? measure(rec.stance, sf) + 40 + 44 : 0;
      var topicChips = (rec.topics || []).map(function (t) {
        var tc = familyColor(t.key);
        return { label: t.label, bg: tc.soft, line: tc.color, ink: tc.ink, color: tc.color, dot: true };
      });
      function chipW(c) { var l = String(c.label).toUpperCase(); return measure(l, '700 26px ' + COND) + 1.4 * l.length + 44 + 26; }
      var hx = PAD, hw = W - PAD * 2;
      y = cardY - 4;
      if (sp) {
        ops.push({ op: 'pill', x: hx, y: y, w: sw, h: 76, fill: sp.bg, line: sp.line, lw: 3, r: 18 });
        ops.push({ op: 'dot', x: hx + 32, y: y + 38, r: 9, fill: sp.c });
        text(rec.stance, hx + 58, y + 51, sf, sp.c);
        if (topicChips.length === 1 && sw + 18 + chipW(topicChips[0]) <= hw) {
          chips(topicChips, hx + sw + 18, y + 12, hw - sw - 18);
          y += 76 + 18;
        } else {
          y += 76 + 14;
          if (topicChips.length) y = chips(topicChips, hx, y, hw) + 12;
        }
      } else if (topicChips.length) {
        y = chips(topicChips, hx, y, hw) + 12;
      }
      var evItems = [];
      if (rec.evidence) evItems.push({ text: rec.evidence, cite: '' });
      (rec.moreEvidence || []).forEach(function (m) { evItems.push(m); });
      var wid = rec.whatItDoes;
      var strip = wid && wid.parts && wid.parts.length && whatItDoesScale(wid.parts) ? wid : null;
      var billHead = [rec.billIdent, rec.billTitle].filter(Boolean).join(' · ');
      var billLine = billHead ? billHead + (wid && wid.line ? ': ' + wid.line : '') : (wid && wid.line) || '';
      var vr = rec.voteRec, vrTitle = null;
      if (vr) vrTitle = wrap(measure, stripIdent(vr.title).replace(/\s*\([^)]*\)\s*$/, ''), '500 28px ' + SANS, iw - 220, 2);
      var tv = rec.topicVotes || null;
      var BLUE = { rgb: '96,165,250', accent: '#60a5fa', ink: '#93c5fd' }, VIOLET = { rgb: '167,139,250', accent: '#a78bfa', ink: '#c4b5fd' },
          AMBER = { rgb: '245,200,66', accent: GOLD, ink: '#f7d97a' }, CYAN = { rgb: '34,211,238', accent: '#22d3ee', ink: '#67e8f9' };
      function secBill(y0) {
        if (!billLine && !wid && !rec.specificTopic) return y0;
        return panel(y0, { rgb: BLUE.rgb, accent: BLUE.accent, ink: BLUE.ink, icon: 'document', label: 'ON THE BILL' }, function (by) {
          if (rec.specificTopic && !(wid && wid.line)) {
            lines(rec.specificTopic, ix, by + 30, '700 34px ' + SANS, fam.mapped ? fam.color : INK2, 40, iw, 2);
            by += wrap(measure, rec.specificTopic, '700 34px ' + SANS, iw, 2).lines.length * 40 + 8;
          }
          if (billLine) {
            var bl = wrap(measure, billLine, '600 30px ' + SANS, iw, 3);
            if (bl.clipped) overflow = true;
            bl.lines.forEach(function (ln, k) { text(ln, ix, by + 30 + k * 40, '600 30px ' + SANS, '#e2ebf8'); });
            by += bl.lines.length * 40 + 10;
          }
          if (strip) {
            by = layTimeline(strip.parts, ix, iw, by + 4, true, true);
            if (strip.cite) { text('Source: ' + strip.cite, ix, by + 20, '600 24px ' + COND, INK3, 'left', 0.4); by += 30; }
          } else if (wid && wid.text) {
            by = layWid(wid, ix, iw, by + 4, true);
          }
          return by;
        });
      }
      function secTopic(y0) {
        if (!tv) return y0;
        return panel(y0, { rgb: VIOLET.rgb, accent: VIOLET.accent, ink: VIOLET.ink, icon: 'ballot', label: 'VOTES ON THIS TOPIC' }, function (ty0) {
          // The profile page's own verdict colours (app.css .sag-verdict) on the two counts.
          var px = ix;
          [['consistent', 'Backs it up: ' + tv.backs], ['contradicts', 'Contradicts: ' + tv.cuts]].forEach(function (c) {
            var V = VERDICT[c[0]], f = '700 30px ' + COND, w = measure(c[1], f) + 0.6 * c[1].length + 56;
            ops.push({ op: 'pill', x: px, y: ty0, w: w, h: 46, fill: V.fill, line: V.line, lw: 2 });
            ops.push({ op: 'dot', x: px + 24, y: ty0 + 23, r: 7, fill: V.solid });
            text(c[1], px + 42, ty0 + 33, f, V.ink, 'left', 0.6);
            px += w + 14;
          });
          ty0 += 46 + 8;
          var note = tv.votes + ' recorded votes on ' + tv.bills + ' bills' +
            (tv.procedural ? ' (' + tv.procedural + ' procedural)' : '') + '.';
          var nl = wrap(measure, note, '600 24px ' + COND, iw, 2);
          nl.lines.forEach(function (ln, k) { text(ln, ix, ty0 + 22 + k * 30, '600 24px ' + COND, INK3, 'left', 0.4); });
          ty0 += nl.lines.length * 30 + 10;
          var identW = 0;
          tv.rows.forEach(function (r) { identW = Math.max(identW, measure(r.ident, '700 30px ' + COND) + r.ident.length + 22); });
          [['consistent', 'Backs it up'], ['contradicts', 'Contradicts']].forEach(function (g) {
            var rs = tv.rows.filter(function (r) { return r.verdict === g[0]; });
            if (!rs.length) return;
            var V = VERDICT[g[0]];
            text(g[1].toUpperCase(), ix, ty0 + 24, '700 22px ' + COND, V.ink, 'left', 2.4);
            ty0 += 34;
            rs.forEach(function (r) {
              var rf = '700 28px ' + COND, right = r.vote.toUpperCase() + ' · ' + r.date;
              var rightW = measure(right, rf) + 0.6 * right.length;
              var tw = iw - 20 - identW - rightW - 24;
              ops.push({ op: 'pill', x: ix, y: ty0 + 3, w: 6, h: 32, fill: V.solid, r: 3 });
              text(r.ident, ix + 20, ty0 + 30, '700 30px ' + COND, INK, 'left', 1);
              text(wrap(measure, r.title, '500 27px ' + SANS, tw, 1).lines[0] || '', ix + 20 + identW, ty0 + 30, '500 27px ' + SANS, INK2);
              text(right, ix + iw, ty0 + 30, rf, V.ink, 'right', 0.6);
              ty0 += 42;
            });
            ty0 += 6;
          });
          if (tv.more > 0) { text('+' + tv.more + ' more at ' + tv.moreUrl, ix, ty0 + 24, '600 25px ' + COND, INK3, 'left', 0.6); ty0 += 36; }
          return ty0 - 2;
        });
      }
      var vrInTopic = !!(tv && vr && tv.rows.some(function (r) { return r.ident === vr.ident; }));
      function secEvidence(y0) {
        if (!evItems.length) return y0;
        var badge = rec.evType ? EV_LABEL[rec.evType] : '';
        return panel(y0, { rgb: AMBER.rgb, accent: AMBER.accent, ink: AMBER.ink, icon: 'magnifier', label: 'EVIDENCE', badge: badge }, function (ey) {
          evItems.forEach(function (it) {
            var el = wrap(measure, it.text, '500 29px ' + SANS, iw, 3);
            if (el.clipped) overflow = true;
            el.lines.forEach(function (ln, k) { text(ln, ix, ey + 28 + k * 38, '500 29px ' + SANS, '#d3e0f3'); });
            var lastB = ey + 28 + (el.lines.length - 1) * 38;
            if (it.cite) { text(it.cite, ix, lastB + 34, '600 24px ' + COND, INK3, 'left', 0.6); ey = lastB + 34 + 14; }
            else ey = lastB + 16;
          });
          return ey - 2;
        });
      }
      function secVote(y0) {
        if (!vr || vrInTopic) return y0;
        return panel(y0, { rgb: CYAN.rgb, accent: CYAN.accent, ink: CYAN.ink, icon: 'gavel', label: 'VOTE RECORD' }, function (vy) {
          text(vr.ident, ix, vy + 52, '400 62px ' + DISPLAY, INK, 'left', 2);
          var vl = (/^(DID NOT VOTE|PRESENT)/.test(vr.vote) ? '' : 'VOTED ') + vr.vote, vf2 = '700 36px ' + COND;
          var vw2 = measure(vl, vf2) + 1.4 * vl.length + 44;
          ops.push({ op: 'pill', x: ix + iw - vw2, y: vy + 2, w: vw2, h: 56, fill: NEUTRAL_BG, line: NEUTRAL_LINE, lw: 2, r: 14 });
          text(vl, ix + iw - vw2 + 22, vy + 40, vf2, NEUTRAL_INK, 'left', 1.4);
          vrTitle.lines.forEach(function (ln, i) { text(ln, ix, vy + 96 + i * 36, '500 28px ' + SANS, INK2); });
          if (vrTitle.clipped) overflow = true;
          var qy = vy + 96 + vrTitle.lines.length * 36 + 4;
          text([vr.question, vr.result, vr.date].filter(Boolean).join(' · '), ix, qy, '600 25px ' + COND, INK3, 'left', 0.6);
          return qy + 12;
        });
      }
      // Heights of the other panels first (a dry run), then the lead gets what is left.
      // Votes on the topic come first (the main evidence); the bill line follows.
      var restH = dry(function () { var yy = 0; [secTopic, secBill, secEvidence, secVote].forEach(function (f) { yy = f(yy); }); return yy; });
      var room = limit - y - restH - (PANEL.padT + 44 + PANEL.padB + PANEL_GAP);
      var sizes = [52, 46, 42, 38, 34, 30], chosen = null;
      for (var si = 0; si < sizes.length; si++) {
        var f = '500 ' + sizes[si] + 'px ' + SANS, lh = Math.round(sizes[si] * 1.34);
        var maxL = Math.max(2, Math.floor(room / lh));
        chosen = { f: f, lh: lh, maxL: maxL };
        if (wrap(measure, rec.text, f, iw).lines.length <= maxL) break;
      }
      if (chosen.f.indexOf('30px') > 0) overflow = true;   // last-resort type: the canvas is as tall as it can be
      var tc0 = fam.mapped ? { rgb: rgbOf(fam.color), accent: fam.color, ink: fam.ink } : { rgb: '148,163,184', accent: SLATE, ink: '#cbd5e1' };
      var leadKind = rec.leadKind === 'words' ? 'words' : 'did';
      var leadLabel = leadKind === 'words' ? 'THEIR WORDS' : 'WHAT THEY DID';
      var leadIcon = leadKind === 'words' ? 'quote' : 'list';
      if (rec.text) {
        y = panel(y, { rgb: tc0.rgb, accent: tc0.accent, ink: tc0.ink, icon: leadIcon, label: leadLabel, badge: rec.evType ? EV_LABEL[rec.evType] : '' }, function (wy) {
          var yb = wy + chosen.lh - 10;
          return lines(rec.text || '', ix, yb, chosen.f, '#eef3fc', chosen.lh, iw, chosen.maxL) - chosen.lh + 14;
        });
      }
      [secTopic, secBill, secEvidence, secVote].forEach(function (f) { y = f(y); });
      y -= PANEL_GAP;
    }
    // The card's height is its content. It is never cropped to make room for SOURCE;
    // SOURCE sits below it, and the canvas grows (up to MAX_H) to hold both.
    var cardBottom = y + (panelKind ? 0 : CARD_PAD);
    cardOp.h = cardBottom - cardY;
    var srcY = cardBottom + CARD_GAP + (panelKind ? 8 : 0);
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

  // ── TOPIC CARD ─────────────────────────────────────────────────────────────
  // One topic, every bill on file that touches it, split the way /i/<key> splits it:
  // Supports, Opposes, Neutral (a Yea advances / works against / has no clear direction on the topic).
  // Under each bill, the ONE plain line the page prints for that bill and topic, or nothing.
  //   payload: { key, rows:[{ sitting, number, title, status, dir:'s'|'o'|'m'|'', lines:[] }], mode:'short'|'full' }
  // No score, no verdict, no one featured. The side colours are the ones the /i/ page already tints with.
  var TOPIC_SHORT_ROWS = 8, TOPIC_MAX_H = 7200, TOPIC_SHORT_MAX_H = 2400;
  var TOPIC_SIDES = [
    { id: 'supports', dirs: { s: 1 }, label: 'SUPPORTS', rgb: '45,212,164', c: STANCE_PILL.SUPPORTS.c, icon: 'ballot' },
    { id: 'opposes', dirs: { o: 1 }, label: 'OPPOSES', rgb: '248,113,90', c: STANCE_PILL.OPPOSES.c, icon: 'ballot' },
    { id: 'neutral', dirs: { '': 1, m: 1 }, label: 'NEUTRAL', rgb: '148,163,184', c: '#cbd5e1', icon: 'list' }
  ];
  function sittingTag(s) {
    s = str(s);
    var m = /^(\d{4})(GS|VS|S\d)$/i.exec(s);
    if (m) return 'Utah ' + m[1] + (/^VS$/i.test(m[2]) ? ' veto session' : /^S\d$/i.test(m[2]) ? ' special session' : '');
    return /^\d+$/.test(s) ? ordinal(s) + ' Congress' : s;
  }
  function topicSideOf(dir) { return /^[so]$/.test(str(dir)) ? (dir === 's' ? 0 : 1) : 2; }
  // Which rows a card shows. 'full' = all of them, in the page's order. 'short' = at most TOPIC_SHORT_ROWS,
  // taken round-robin from Supports and Opposes (so neither side vanishes), then Neutral, preferring
  // bills that have a plain line and then the newer ones. Shown rows keep the page's order.
  function topicPick(rows, mode, cap) {
    var groups = [[], [], []];
    cap = cap || (mode === 'short' ? TOPIC_SHORT_ROWS : rows.length);
    rows.forEach(function (r) { groups[topicSideOf(r.dir)].push(r); });
    if (rows.length <= cap) return { groups: groups, hidden: [0, 0, 0], shown: rows.length };
    var rank = groups.map(function (g) { return g.slice().sort(function (a, b) { return (b.line ? 1 : 0) - (a.line ? 1 : 0); }); });
    var take = [0, 0, 0], n = 0, order = [0, 1, 2], progressed = true;
    while (n < cap && progressed) {
      progressed = false;
      for (var i = 0; i < order.length && n < cap; i++) {
        var side = order[i];
        if (side === 2 && (groups[0].length + groups[1].length) > take[0] + take[1]) continue;  // Neutral only after every Supports/Opposes bill has a place
        if (take[side] < rank[side].length) { take[side]++; n++; progressed = true; }
      }
      if (!progressed && n < cap && take[2] < rank[2].length) { take[2]++; n++; progressed = true; }
    }
    var keep = groups.map(function (g, i) { var set = rank[i].slice(0, take[i]); return g.filter(function (r) { return set.indexOf(r) >= 0; }); });
    return { groups: keep, hidden: groups.map(function (g, i) { return g.length - keep[i].length; }), shown: n };
  }
  function fromTopic(t) {
    t = t || {};
    var key = str(t.key), m = (window.ISSUE_MAP && window.ISSUE_MAP[key]) || {};
    var rows = (Array.isArray(t.rows) ? t.rows : []).filter(function (r) { return r && clean(r.number); }).map(function (r) {
      var a = r.action && clean(r.action.label) && dayText(r.action.date) ? r.action : null;
      return { sitting: str(r.sitting), number: clean(r.number), title: clean(r.title), status: str(r.status), dir: str(r.dir),
        line: clean((r.lines && r.lines[0]) || ''), when: a ? clean(a.label) + ' · ' + dayText(a.date) : '' };
    });
    // Congress first (newest sitting first), then Utah sessions, so a capped card leads with the federal record.
    rows.sort(function (a, b) {
      var fa = /^\d+$/.test(a.sitting) ? 1 : 0, fb = /^\d+$/.test(b.sitting) ? 1 : 0;
      if (fa !== fb) return fb - fa;
      var c = fa ? (+b.sitting) - (+a.sitting) : str(b.sitting).localeCompare(str(a.sitting));
      return c || a.number.localeCompare(b.number);
    });
    var hosts = [];
    if (rows.some(function (r) { return /^\d+$/.test(r.sitting); })) hosts.push('congress.gov');
    if (rows.some(function (r) { return /GS$|VS$|S\d$/i.test(r.sitting); })) hosts.push('le.utah.gov');
    return { kind: 'topic', issueKey: key, label: issueLabelOf(key), chip: clean(m.chip), mode: t.mode === 'full' ? 'full' : 'short',
      rows: rows, hosts: hosts, footLabel: SITE + '/i/' + key, footUrl: SITE + '/i/' + key };
  }
  function planTopicAt(rec, measure, Hh, limitFrom) {
    var overflow = false, ops = [], texts = [];
    var fam = familyColor(rec.issueKey);
    function mls(ls) { return function (tx, f) { return measure(tx, f) + (ls || 0) * String(tx).length; }; }
    function text(tx, x, y, font, color, align, ls) {
      if (!tx) return;
      ops.push({ op: 'text', t: tx, x: x, y: y, font: font, color: color, align: align || 'left', ls: ls || 0 });
      texts.push(tx);
    }
    function lines(tx, x, y, font, color, lh, maxW, maxLines, ls) {
      var r = wrap(mls(ls), tx, font, maxW, maxLines);
      if (r.clipped) overflow = true;
      r.lines.forEach(function (ln, i) { text(ln, x, y + i * lh, font, color, 'left', ls); });
      return y + r.lines.length * lh;
    }
    var NEUTRAL = { bg: 'rgba(159,180,212,0.10)', line: 'rgba(159,180,212,0.22)', ink: '#8aa0c4' };
    // The header wears the topic family's colours, the same PDXIssueColors tokens
    // the /i/ page title, the issue drawer and every topic chip already use:
    // ink for text (clears contrast on navy), color for the rail and the pill
    // stroke, soft for the pill fill, and the glow as the background tint.
    // SUPPORT / OPPOSE stay teal and coral, because those mean direction, not family.
    var headInk = fam.mapped ? fam.ink : EYEBROW;
    var headTitle = fam.mapped ? fam.ink : INK;
    var headChip = fam.mapped ? fam.ink : '#dbe6f5';
    var pillFill = fam.mapped ? fam.soft : NEUTRAL.bg;
    var pillLine = fam.mapped ? fam.color : NEUTRAL.line;
    var pillInk = fam.mapped ? fam.ink : NEUTRAL.ink;
    ops.push({ op: 'ground', rich: true });
    ops.push({ op: 'logo', x: PAD - 8, y: 26, h: 128 });
    texts.push('POLITIDEX');
    var tagF = '700 26px ' + COND, tagLs = 2.2, tagW = measure('TOPIC', tagF) + tagLs * 5 + 44;
    ops.push({ op: 'pill', x: W - PAD - tagW, y: 64, w: tagW, h: 52, fill: pillFill, line: pillLine, lw: 2 });
    text('TOPIC', W - PAD - tagW + 22, 99, tagF, pillInk, 'left', tagLs);

    var hx = PAD, hw = W - PAD * 2, hy = 178;
    ops.push({ op: 'glow', x: PAD + 330, y: hy + 120, r: 560, rgb: rgbOf(fam.color), a: fam.mapped ? 0.42 : 0.30 });
    ops.push({ op: 'glow', x: W - 80, y: hy + 40, r: 300, rgb: rgbOf(fam.color), a: fam.mapped ? 0.22 : 0.16 });
    var y = hy + 14;
    y = lines(('Topic' + (fam.label ? ' · ' + fam.label : '')).toUpperCase(), hx, y, '700 27px ' + COND, headInk, 34, hw, 2, 4.6);
    var tf = '400 118px ' + DISPLAY;
    var tl = wrap(mls(3), rec.label.toUpperCase(), tf, hw, 2);
    if (tl.lines.length > 1) { tf = '400 92px ' + DISPLAY; tl = wrap(mls(3), rec.label.toUpperCase(), tf, hw, 2); }
    var tlh = tl.lines.length > 1 ? 92 : 118;
    var ty = y + 8 + (tl.lines.length > 1 ? 70 : 90);
    tl.lines.forEach(function (ln, i) { text(ln, hx, ty + i * tlh, tf, headTitle, 'left', 3); });
    y = ty + (tl.lines.length - 1) * tlh + 22;
    if (rec.chip) y = lines(rec.chip, hx, y + 30, '600 31px ' + SANS, headChip, 41, hw, 3) + 6;
    // Family rail, the same spine the /i/ letterhead and the stance/vote cards paint.
    if (fam.mapped) ops.push({ op: 'rect', x: hx - 18, y: hy + 8, w: 8, h: Math.max(48, y - (hy + 8)), fill: fam.color });

    var pick = topicPick(rec.rows, rec.mode, rec.cap);
    var allG = [[], [], []];
    rec.rows.forEach(function (r) { allG[topicSideOf(r.dir)].push(r); });
    // counts strip: the whole list, even when the card shows only some of it
    y += 14;
    var cx = hx;
    function pillAt(label, bg, line, ink, dotc) {
      var f = '700 26px ' + COND, ls = 1.4, w = measure(label, f) + ls * label.length + 44 + (dotc ? 26 : 0);
      if (cx > hx && cx + w > hx + hw) { cx = hx; y += 66; }
      ops.push({ op: 'pill', x: cx, y: y, w: w, h: 52, fill: bg, line: line, lw: 2 });
      if (dotc) ops.push({ op: 'dot', x: cx + 26, y: y + 26, r: 7, fill: dotc });
      text(label, cx + 22 + (dotc ? 26 : 0), y + 35, f, ink, 'left', ls);
      cx += w + 14;
    }
    var total = rec.rows.length;
    if (total) {
      pillAt(total + (total === 1 ? ' BILL' : ' BILLS') + ' ON FILE', NEUTRAL.bg, NEUTRAL.line, '#cbd9ec', '');
      if (allG[0].length) pillAt(allG[0].length + ' SUPPORT', STANCE_PILL.SUPPORTS.bg, STANCE_PILL.SUPPORTS.line, STANCE_PILL.SUPPORTS.c, STANCE_PILL.SUPPORTS.c);
      if (allG[1].length) pillAt(allG[1].length + ' OPPOSE', STANCE_PILL.OPPOSES.bg, STANCE_PILL.OPPOSES.line, STANCE_PILL.OPPOSES.c, STANCE_PILL.OPPOSES.c);
      if (allG[2].length) pillAt(allG[2].length + ' NEUTRAL', NEUTRAL.bg, NEUTRAL.line, '#cbd9ec', '#94a3b8');
      y += 52 + 20;
      y = lines('SUPPORTS means a Yea vote on the bill advances this topic. OPPOSES means a Yea vote works against it. NEUTRAL means no clear direction.', hx, y + 22, '500 25px ' + SANS, INK3, 32, hw, 3) + 14;
    }
    var heroBottom = y;

    // ── the lists
    var ix = PAD + 34, iw = W - PAD * 2 - 34 - 26;
    function panel(y0, spec, body) {
      var at = ops.length, yy = y0 + 18;
      ops.push({ op: 'icon', name: spec.icon, x: ix, y: yy, s: 28, color: spec.ink });
      text(spec.label, ix + 40, yy + 23, '700 26px ' + COND, spec.ink, 'left', 3);
      var cf = '700 24px ' + COND, cw = measure(String(spec.count), cf) + 34;
      ops.push({ op: 'pill', x: ix + iw - cw, y: yy - 5, w: cw, h: 38, fill: NEUTRAL.bg, line: NEUTRAL.line, lw: 2 });
      text(String(spec.count), ix + iw - cw / 2, yy + 22, cf, NEUTRAL.ink, 'center', 1);
      yy = body(yy + 46);
      var h = yy + 14 - y0;
      ops.splice(at, 0, { op: 'panel', x: PANEL.x, y: y0, w: PANEL.w, h: h, rgb: spec.rgb, accent: spec.accent });
      return y0 + h + 14;
    }
    y = heroBottom;
    if (!total) {
      y = panel(y, { icon: 'list', label: 'NO BILLS ON FILE YET', count: 0, rgb: '148,163,184', accent: '#94a3b8', ink: '#cbd5e1' }, function (yy) {
        return lines('No bill pages on file for this topic yet.', ix, yy + 30, '600 30px ' + SANS, '#e8eefc', 40, iw, 2) + 6;
      });
    }
    TOPIC_SIDES.forEach(function (sd, si) {
      var g = pick.groups[si];
      if (!g.length) return;
      y = panel(y, { icon: sd.icon, label: sd.label, count: allG[si].length, rgb: sd.rgb, accent: sd.c, ink: sd.c }, function (yy) {
        g.forEach(function (r, ri) {
          if (ri) { ops.push({ op: 'rect', x: ix, y: yy - 6, w: iw, h: 1.5, fill: 'rgba(255,255,255,0.09)' }); yy += 8; }
          var base = yy + 40, idF = '400 44px ' + DISPLAY, idW = measure(r.number, idF) + 2 * r.number.length;
          text(r.number, ix, base, idF, INK, 'left', 2);
          var tag = sittingTag(r.sitting).toUpperCase(), tagF2 = '700 22px ' + COND, tagW2 = measure(tag, tagF2) + 1.8 * tag.length;
          if (tag && tagW2 <= iw - idW - 20) text(tag, ix + idW + 20, base - 4, tagF2, INK3, 'left', 1.8);
          yy = base + 8;
          // The bill's latest recorded action and its date, as the bill page prints them; none on file, none shown.
          if (r.when) {
            var wl = wrap(mls(0.6), r.when, '700 24px ' + COND, iw, 1);
            text(wl.lines[0] || '', ix, yy + 20, '700 24px ' + COND, '#b9cae3', 'left', 0.6);
            yy += 28;
          }
          if (r.line) {
            var tt = wrap(measure, r.title, '500 24px ' + SANS, iw, 1); text(tt.lines[0] || '', ix, yy + 26, '500 24px ' + SANS, INK3); yy += 30 + 12;
            var hl = wrap(measure, r.line, '600 28px ' + SANS, iw, 8);   // the line is printed whole; 8 lines is far past the longest on file
            hl.lines.forEach(function (ln, k) { text(ln, ix, yy + 24 + k * 36, '600 28px ' + SANS, '#e8eefc'); });
            yy += 24 + hl.lines.length * 36 + 6;
          } else {
            var nt = wrap(measure, r.title, '600 27px ' + SANS, iw, 2);   // a long title ends in an ellipsis; that is not a reason to drop bills
            nt.lines.forEach(function (ln, k) { text(ln, ix, yy + 28 + k * 34, '600 27px ' + SANS, INK2); });
            yy += 28 + nt.lines.length * 34 + 6;
          }
        });
        return yy;
      });
    });
    var hiddenN = pick.hidden[0] + pick.hidden[1] + pick.hidden[2];
    if (hiddenN > 0) {
      var parts = [];
      if (pick.hidden[0]) parts.push(pick.hidden[0] + ' support');
      if (pick.hidden[1]) parts.push(pick.hidden[1] + ' oppose');
      if (pick.hidden[2]) parts.push(pick.hidden[2] + ' neutral');
      text('+' + hiddenN + ' more bill' + (hiddenN > 1 ? 's' : '') + ' (' + parts.join(' · ') + ') at ' + rec.footLabel, PAD + 4, y + 26, '600 25px ' + COND, INK3, 'left', 0.6);
      y += 44;
    }
    y -= 14;

    // source, written out
    var cites = [
      'Bills and summaries: PolitiDex bill pages, from each bill\'s official text and record' + (rec.hosts.length ? ' · ' + rec.hosts.join(' · ') : ''),
      'Supports / Opposes: whether a Yea vote advances or works against this topic (PolitiDex Voting Record)'
    ];
    var citeLines = [];
    cites.forEach(function (c) { var r = wrap(measure, c, '500 30px ' + SANS, W - PAD * 2, 2); if (r.clipped) overflow = true; r.lines.forEach(function (l) { citeLines.push(l); }); });
    var FOOT_H = 90, SRC_HEAD = 54, CITE_LH = 38;
    var sourceBlock = SRC_HEAD + citeLines.length * CITE_LH + 10;
    var tall = limitFrom || Hh;
    var srcY = y + 20 + 8;
    var neededH = srcY + sourceBlock + FOOT_H;
    if (neededH > tall || neededH > Hh) overflow = true;
    if (Hh < tall) srcY = Math.max(srcY, Hh - FOOT_H - sourceBlock);
    text('SOURCE', PAD, srcY + 22, '700 24px ' + COND, META_K, 'left', 3);
    citeLines.forEach(function (l, i) { text(l, PAD, srcY + SRC_HEAD + i * CITE_LH, '500 30px ' + SANS, INK2); });
    var footY = srcY + sourceBlock;
    ops.push({ op: 'rect', x: 0, y: footY, w: W, h: 1.5, fill: 'rgba(255,255,255,0.08)' });
    ops.push({ op: 'rect', x: 0, y: footY + 1.5, w: W, h: (Hh > footY ? Hh - footY : FOOT_H), fill: 'rgba(0,0,0,0.25)' });
    text(rec.footLabel, PAD, footY + 56, '700 44px ' + COND, GOLD, 'left', 1.2);
    text('Check the record yourself', W - PAD, footY + 54, '600 24px ' + COND, META_K, 'right', 2.6);
    return { ops: ops, texts: texts, family: fam, person: null, H: Hh, overflow: overflow, neededH: neededH, shown: pick.shown, hidden: hiddenN,
      shownRows: pick.groups.reduce(function (a, g) { return a.concat(g); }, []) };
  }
  function planTopic(rec, measure) {
    var CAP = rec.mode === 'full' ? TOPIC_MAX_H : TOPIC_SHORT_MAX_H;
    var p = planTopicAt(rec, measure, CAP, CAP);
    // A card that does not fit drops its last bills (counted in "+N more"): a short card until it fits one
    // phone screen, a full list only past the canvas limit. A live topic can hold hundreds of bills, so the
    // most bills that fit is found by halving, not one at a time.
    if (p.overflow) {
      var lo = 2, hi = Math.min(rec.mode === 'full' ? rec.rows.length : TOPIC_SHORT_ROWS, rec.rows.length) - 1, best = null;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1, tryRec = Object.assign({}, rec, { cap: mid }), tp = planTopicAt(tryRec, measure, CAP, CAP);
        if (!tp.overflow) { best = { rec: tryRec, p: tp }; lo = mid + 1; } else hi = mid - 1;
      }
      if (best) { rec = best.rec; p = best.p; }
      else { rec = Object.assign({}, rec, { cap: 2 }); p = planTopicAt(rec, measure, CAP, CAP); }
    }
    var h = Math.min(CAP, Math.max(MIN_H, Math.ceil((p.neededH || p.H) / STEP) * STEP));
    if (h !== CAP) p = planTopicAt(rec, measure, h, CAP);
    return p;
  }

  // 1080x1350 when the record fits; taller, in 30px steps up to 1920, only when it would otherwise
  // be trimmed. At the tallest size anything still too long is cut with an ellipsis, never overflowed.
  var MAX_H = 2400, MIN_H = 1350, STEP = 30;
  // A lens card holds up to nine rows of one theme, so it may grow to 3000. It is still only as tall
  // as its content, and the other cards keep their 2400 cap.
  var LENS_MAX_H = 3000;
  function plan(rec, measure) {
    if (rec.kind === 'topic') return planTopic(rec, measure);
    // Lay out against the tallest canvas (so shrinking does not re-wrap), then
    // cut the canvas to the stacked height of card + SOURCE + footer.
    var CAP = rec.lens ? LENS_MAX_H : MAX_H;
    var p = planAt(rec, measure, CAP, CAP);
    // A bill card with many topics drops its last rows (counted in "+K more") before it would overflow.
    if (rec.kind === 'bill' && rec.rows && p.overflow) {
      for (var cap = Math.min(rec.lens ? LENS_ROWS_MAX : BILL_ROWS_MAX, rec.rows.length) - 1; cap >= 4 && p.overflow; cap--) {
        rec = Object.assign({}, rec, { rowCap: cap });
        p = planAt(rec, measure, CAP, CAP);
      }
    }
    var h = Math.min(CAP, Math.max(MIN_H, Math.ceil((p.neededH || p.H) / STEP) * STEP));
    if (h !== CAP) p = planAt(rec, measure, h, CAP);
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
  // Section icons, drawn as paths on a 24-unit grid (no images). Stroke style, one colour.
  function drawIcon(ctx, o) {
    var k = o.s / 24;
    ctx.save();
    ctx.translate(o.x, o.y); ctx.scale(k, k);
    ctx.strokeStyle = o.color; ctx.fillStyle = o.color; ctx.lineWidth = 2.1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var n = o.name;
    if (n === 'quote') {
      [3.5, 13.5].forEach(function (dx) {
        ctx.beginPath(); ctx.moveTo(dx + 1, 6); ctx.lineTo(dx + 6, 6); ctx.lineTo(dx + 6, 12.5);
        ctx.quadraticCurveTo(dx + 6, 17, dx + 1.5, 18); ctx.lineTo(dx + 1.5, 16);
        ctx.quadraticCurveTo(dx + 3.6, 15.2, dx + 3.8, 12.5); ctx.lineTo(dx + 1, 12.5); ctx.closePath(); ctx.fill();
      });
    } else if (n === 'document') {
      ctx.beginPath(); ctx.moveTo(6, 2.5); ctx.lineTo(14, 2.5); ctx.lineTo(19, 7.5); ctx.lineTo(19, 21.5); ctx.lineTo(6, 21.5); ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(14, 2.5); ctx.lineTo(14, 7.5); ctx.lineTo(19, 7.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9, 12.5); ctx.lineTo(16, 12.5); ctx.moveTo(9, 16.5); ctx.lineTo(16, 16.5); ctx.stroke();
    } else if (n === 'ballot') {
      ctx.beginPath(); ctx.moveTo(3.5, 12.5); ctx.lineTo(3.5, 21); ctx.lineTo(20.5, 21); ctx.lineTo(20.5, 12.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(2.5, 12.5); ctx.lineTo(21.5, 12.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(7, 12.5); ctx.lineTo(7, 3.5); ctx.lineTo(17, 3.5); ctx.lineTo(17, 12.5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(9.4, 7.8); ctx.lineTo(11.4, 9.8); ctx.lineTo(14.8, 6); ctx.stroke();
    } else if (n === 'magnifier') {
      ctx.beginPath(); ctx.arc(10, 10, 6.5, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(15, 15); ctx.lineTo(21, 21); ctx.stroke();
    } else if (n === 'gavel') {
      ctx.save(); ctx.translate(11, 8); ctx.rotate(-Math.PI / 4);
      roundRect(ctx, -6, -3.5, 12, 7, 1.8); ctx.fill(); ctx.restore();
      ctx.lineWidth = 2.8; ctx.beginPath(); ctx.moveTo(12.2, 12); ctx.lineTo(20, 19.8); ctx.stroke();
      ctx.lineWidth = 2.1; ctx.beginPath(); ctx.moveTo(3, 22); ctx.lineTo(12, 22); ctx.stroke();
    } else if (n === 'list') {
      [6, 12, 18].forEach(function (yy) {
        ctx.beginPath(); ctx.arc(4.5, yy, 1.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(9, yy); ctx.lineTo(21, yy); ctx.stroke();
      });
    } else if (n === 'clock') {
      ctx.beginPath(); ctx.arc(12, 12, 9, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(12, 6.5); ctx.lineTo(12, 12); ctx.lineTo(16, 14.5); ctx.stroke();
    }
    ctx.restore();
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
        if (o.rich) {
          // Depth for the stance and bill cards: a slow diagonal colour wash and a fine, fixed-seed grain.
          var dg = ctx.createLinearGradient(0, 0, W, canvas.height);
          dg.addColorStop(0, 'rgba(56,120,220,0.07)'); dg.addColorStop(0.5, 'rgba(0,0,0,0)'); dg.addColorStop(1, 'rgba(150,110,240,0.07)');
          ctx.fillStyle = dg; ctx.fillRect(0, 0, W, canvas.height);
          var seed = 20261204, k;
          for (k = 0; k < 1800; k++) {
            seed = (seed * 1664525 + 1013904223) % 4294967296;
            var gx = seed % W; seed = (seed * 1664525 + 1013904223) % 4294967296;
            var gy = seed % canvas.height; seed = (seed * 1664525 + 1013904223) % 4294967296;
            ctx.fillStyle = 'rgba(255,255,255,' + (0.018 + (seed % 100) / 100 * 0.03).toFixed(3) + ')';
            ctx.fillRect(gx, gy, 2, 2);
          }
        }
      } else if (o.op === 'glow') {
        var rg = ctx.createRadialGradient(o.x, o.y, 0, o.x, o.y, o.r);
        rg.addColorStop(0, 'rgba(' + o.rgb + ',' + o.a + ')'); rg.addColorStop(1, 'rgba(' + o.rgb + ',0)');
        ctx.fillStyle = rg; ctx.fillRect(o.x - o.r, o.y - o.r, o.r * 2, o.r * 2);
      } else if (o.op === 'panel') {
        ctx.save(); roundRect(ctx, o.x, o.y, o.w, o.h, 22); ctx.clip();
        ctx.fillStyle = 'rgba(8,12,24,0.55)'; ctx.fillRect(o.x, o.y, o.w, o.h);
        var pg2 = ctx.createLinearGradient(o.x, o.y, o.x + o.w, o.y + o.h);
        pg2.addColorStop(0, 'rgba(' + o.rgb + ',0.22)'); pg2.addColorStop(1, 'rgba(' + o.rgb + ',0.05)');
        ctx.fillStyle = pg2; ctx.fillRect(o.x, o.y, o.w, o.h);
        ctx.fillStyle = 'rgba(' + o.rgb + ',0.55)'; ctx.fillRect(o.x, o.y, o.w, 2);
        ctx.fillStyle = o.accent; ctx.fillRect(o.x, o.y, 8, o.h);
        ctx.restore();
        roundRect(ctx, o.x, o.y, o.w, o.h, 22);
        ctx.strokeStyle = 'rgba(' + o.rgb + ',0.30)'; ctx.lineWidth = 2; ctx.stroke();
      } else if (o.op === 'icon') { drawIcon(ctx, o); }
      else if (o.op === 'rect') { ctx.fillStyle = o.fill; ctx.fillRect(o.x, o.y, o.w, o.h); }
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
    return Promise.all([fontsReady(), (rec.kind === 'bill' || rec.kind === 'topic') ? Promise.resolve(null) : loadImage(avatarSrc(rec.pid)), loadImage('/assets/politidex-wordmark.png')]).then(function (r) {
      var measure = function (t, f) { ctx.font = f; return ctx.measureText(t).width; };
      var p = plan(rec, measure);
      canvas.height = p.H;   // resets the context; every draw sets its own font
      paint(canvas, p, { photo: r[1], logo: r[2] });
      return canvas;
    });
  }
  // Timeouts can be shortened in tests via window.PDXShareImageTimeouts.{toBlob,share,watchdog}.
  function timeoutMs(key, fallback) {
    try {
      var t = window.PDXShareImageTimeouts && window.PDXShareImageTimeouts[key];
      if (typeof t === 'number' && t >= 0) return t;
    } catch (e) {}
    return fallback;
  }
  function dataUrlToBlob(data) {
    try {
      if (!data || typeof data !== 'string' || data.slice(0, 5) !== 'data:') return null;
      var i = data.indexOf(',');
      if (i < 0) return null;
      var meta = data.slice(5, i), payload = data.slice(i + 1);
      var mime = meta.split(';')[0] || 'image/png';
      var bytes;
      if (/base64/i.test(meta)) {
        if (typeof atob !== 'function') return null;
        var raw = atob(payload), arr = new Uint8Array(raw.length), j;
        for (j = 0; j < raw.length; j++) arr[j] = raw.charCodeAt(j);
        bytes = arr;
      } else bytes = payload;
      return new Blob([bytes], { type: mime });
    } catch (e) { return null; }
  }
  // canvas.toBlob can return null, or never call back on some Android devices with a large
  // PNG. Fall back to toDataURL so the reader still gets an image, and time out so this
  // never hangs on "Making image…".
  function toBlob(canvas) {
    return new Promise(function (resolve, reject) {
      var done = false;
      function finish(ok, val) { if (!done) { done = true; ok ? resolve(val) : reject(val); } }
      function fromDataUrl() {
        try {
          var blob = canvas && canvas.toDataURL ? dataUrlToBlob(canvas.toDataURL('image/png')) : null;
          if (blob) finish(true, blob);
          else finish(false, new Error('toBlob failed'));
        } catch (e) { finish(false, e); }
      }
      setTimeout(function () { if (!done) fromDataUrl(); }, timeoutMs('toBlob', 4000));
      try {
        if (canvas && canvas.toBlob) {
          canvas.toBlob(function (b) { b ? finish(true, b) : fromDataUrl(); }, 'image/png');
        } else fromDataUrl();
      } catch (e) { fromDataUrl(); }
    });
  }
  // The Web Share API with files is present on Android Chrome and canShare often returns true,
  // but after the async canvas draw the promise can hang forever instead of rejecting.
  // If the page is still visible after a short wait, the OS sheet never opened — fall back.
  // If the page hid, the sheet is likely open; wait until we are visible again.
  function nativeOrTimeout(file, rec) {
    var L = window.PDXShareLinks;
    if (!(file && L && L.native)) return Promise.resolve({ outcome: 'unsupported' });
    // File only. Facebook (and some other apps) drop the picture when a url or
    // caption travels with the file. The site address is already printed on every
    // card (politidex.fyi/p/<slug>, /b/<bill>, or /i/<topic>).
    var go = L.native({ files: [file] });
    var ms = timeoutMs('share', 4000);
    return new Promise(function (resolve) {
      var settled = false;
      function finish(r) { if (!settled) { settled = true; resolve(r || { outcome: 'failed' }); } }
      function hidden() {
        try { return !!(document.hidden || document.visibilityState === 'hidden'); } catch (e) { return false; }
      }
      function expire() { finish({ outcome: 'failed', error: 'share timeout' }); }
      var timer = setTimeout(function tick() {
        if (settled) return;
        if (hidden()) {
          var onVis = function () {
            try { document.removeEventListener('visibilitychange', onVis); } catch (e) {}
            if (!settled) setTimeout(function () { if (!settled && !hidden()) expire(); }, ms);
          };
          try { document.addEventListener('visibilitychange', onVis); } catch (e) { expire(); }
          return;
        }
        expire();
      }, ms);
      Promise.resolve(go).then(function (r) { clearTimeout(timer); finish(r); }, function () { clearTimeout(timer); finish({ outcome: 'failed' }); });
    });
  }
  function fileName(rec) {
    if (rec.kind === 'topic') return 'politidex-topic-' + rec.issueKey.replace(/_/g, '-') + (rec.mode === 'full' ? '-full' : '') + '-card.png';
    var base = rec.kind === 'bill' ? ['bill', rec.ident, rec.lens ? 'lens-' + rec.lens.id : '', 'card'].filter(Boolean).join('-')
      : [rec.pid, rec.ident || rec.kind, rec.date].filter(Boolean).join('-');
    return 'politidex-' + base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) + '.png';
  }
  function caption(rec) {
    if (rec.kind === 'topic') return 'Topic: ' + rec.label + ' — ' + rec.rows.length + ' bill' + (rec.rows.length === 1 ? '' : 's') + ' on file, split by whether a Yea vote advances or works against it. ' + rec.footUrl;
    if (rec.kind === 'bill' && rec.lens) return rec.ident + (rec.title ? ' — ' + rec.title : '') + ' · ' + rec.lens.label + ' (lens ' + rec.lens.index + ' of ' + rec.lens.total + '). Source: ' + rec.citation + '. ' + rec.footUrl;
    if (rec.kind === 'bill' && rec.snapshot) return rec.ident + (rec.title ? ' — ' + rec.title : '') + ': status, plain-English summary, recorded votes and topics. Source: ' + rec.citation + '. ' + rec.footUrl;
    if (rec.kind === 'bill') return rec.ident + (rec.title ? ' — ' + rec.title : '') + ': what it does and how it passed. Source: ' + rec.citation + '. ' + rec.footUrl;
    var who = personFor(rec).name;
    if (rec.kind === 'stance') return who + ' — stated position' + (rec.eyebrow ? ' (' + rec.eyebrow.replace(/^Stated position · /, '') + ')' : '') + '. Source: ' + rec.citation + '. ' + slugUrl(rec.pid);
    return who + ' voted ' + rec.vote + (rec.ident ? ' on ' + rec.ident : '') + (rec.date ? ', ' + rec.date : '') + '. Source: ' + rec.citation + '. ' + slugUrl(rec.pid);
  }

  // ── the fallback sheet: preview + Share (fresh tap) + Save ─────────────────
  // Used when the platform refused the share (no file sharing, or the tap's
  // activation expired while the image was drawn). A second tap on "Share
  // image" carries its own activation; "Save image" always works.
  // Lift a share sheet above any fixed bottom chrome (the Collaborate / Log in bar,
  // the Your Trail bar, the offline banner) and the iOS home indicator, so the last
  // lens and the Save / Close buttons stay visible and tappable. Same idea as the
  // profile share sheet, which adds env(safe-area-inset-bottom) to its padding.
  // z-index sits above the offline banner's 2147483000.
  var SHEET_Z = 2147483640;
  function sheetClearance() {
    var bar = 0;
    try {
      var vh = window.innerHeight || 0, nodes = document.body ? document.body.getElementsByTagName('*') : [];
      for (var i = 0; i < nodes.length && i < 400; i++) {
        var n = nodes[i];
        if (!n || n.id === 'pdx-shr-sheet' || n.id === 'pdx-bcard-sheet' || (n.closest && n.closest('#pdx-shr-sheet, #pdx-bcard-sheet'))) continue;
        var st = window.getComputedStyle(n);
        if ((st.position !== 'fixed' && st.position !== 'sticky') || st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity) === 0) continue;
        var r = n.getBoundingClientRect();
        if (r.height < 24 || r.height > vh * 0.45 || r.width < 80) continue;
        var fromBottom = vh - r.bottom;
        if (fromBottom >= -2 && fromBottom < 24 && r.top > vh * 0.5) bar = Math.max(bar, Math.ceil(r.height - Math.max(0, fromBottom)));
      }
    } catch (e) {}
    return { z: SHEET_Z, pad: '16px 16px calc(' + (16 + bar) + 'px + env(safe-area-inset-bottom, 0px))', bar: bar };
  }

  function closeSheet() {
    var el = document.getElementById('pdx-shr-sheet');
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }
  // Android Brave and some in-app browsers ignore <a download> on blob: links, so
  // "Save image" can silently do nothing. The preview carries a data: URL (press and
  // hold works in every browser), and on those browsers Save also opens the picture
  // on its own page. Detection only; nothing is spoofed.
  function needsTabFallback() {
    try {
      if (navigator.brave) return true;
      var ua = String(navigator.userAgent || '');
      return /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Snapchat|musical_ly|TikTok|Twitter|; wv\)/i.test(ua);
    } catch (e) { return false; }
  }
  // A blank tab we write ourselves: data: URLs can't be navigated to, but they load fine as an <img> here.
  function openImageTab(dataUrl) {
    try {
      var w = window.open('', '_blank');
      if (!w || !w.document) return false;
      w.document.write('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><title>PolitiDex image</title>' +
        '<body style="margin:0;background:#0f1d36;color:#dbe6f5;font:500 15px/1.4 Arial,sans-serif;text-align:center">' +
        '<p style="margin:12px">Press and hold the picture, then choose Download image.</p>' +
        '<img alt="Share image" style="width:100%;height:auto" src="' + dataUrl + '"></body>');
      w.document.close();
      return true;
    } catch (e) { return false; }
  }
  function download(url, name, dataUrl) {
    var a = document.createElement('a');
    a.href = dataUrl || url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click();
    setTimeout(function () { if (a.parentNode) a.parentNode.removeChild(a); }, 0);
    // Where blob/data downloads are unreliable, also show the picture on its own page.
    if (dataUrl && needsTabFallback()) return openImageTab(dataUrl) ? 'tab' : 'hint';
    return 'hint';
  }
  function openSheet(blob, rec, msg) {
    closeSheet();
    var url = URL.createObjectURL(blob);
    var dataUrl = '';
    var name = fileName(rec);
    var el = document.createElement('div');
    el.id = 'pdx-shr-sheet';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Share this record as an image');
    var clear = sheetClearance();
    el.style.cssText = 'position:fixed;inset:0;z-index:' + clear.z + ';background:rgba(3,8,18,.82);display:flex;align-items:center;justify-content:center;padding:' + clear.pad + ';box-sizing:border-box;';
    var canFiles = false;
    try { canFiles = !!(navigator.canShare && navigator.canShare({ files: [new File([blob], name, { type: 'image/png' })] })); } catch (e) {}
    el.innerHTML =
      '<div style="background:#0f1d36;border:1px solid rgba(159,180,212,.25);border-radius:14px;max-width:420px;width:100%;max-height:100%;overflow:auto;padding:14px;color:#dbe6f5;font:500 14px/1.4 Inter,Arial,sans-serif;">' +
        '<img alt="Share image preview" style="display:block;width:100%;height:auto;border-radius:8px;" src="' + url + '">' +
        (msg ? '<p style="margin:.6rem 0 0;color:#9fb4d4;font-size:13px;">' + msg + '</p>' : '') +
        '<p data-shr="hint" style="margin:.5rem 0 0;padding:4px 6px;border-radius:6px;color:#9fb4d4;font-size:13px;font-weight:600;">Tip: press and hold the picture to save it.</p>' +
        '<div style="display:flex;gap:8px;margin-top:12px;">' +
          (canFiles ? '<button type="button" data-shr="share" style="flex:1;min-height:44px;border-radius:10px;border:0;background:#f5c842;color:#111;font-weight:700;">Share image</button>' : '') +
          '<button type="button" data-shr="save" style="flex:1;min-height:44px;border-radius:10px;border:1px solid rgba(159,180,212,.35);background:rgba(159,180,212,.1);color:#dbe6f5;font-weight:700;">Save image</button>' +
          '<button type="button" data-shr="close" style="min-height:44px;padding:0 14px;border-radius:10px;border:1px solid rgba(159,180,212,.25);background:transparent;color:#9fb4d4;">Close</button>' +
        '</div>' +
      '</div>';
    // Swap the preview to a data: URL so press-and-hold "Download image" works everywhere.
    try {
      if (typeof FileReader === 'function') {
        var fr = new FileReader();
        fr.onload = function () {
          var r = String(fr.result || '');
          if (r.slice(0, 5) !== 'data:' || r.length < 100) return;
          dataUrl = r;
          var im = el.querySelector && el.querySelector('img');
          if (im) im.src = dataUrl;
        };
        fr.readAsDataURL(blob);
      }
    } catch (e) {}
    function flashHint() {
      var h = el.querySelector && el.querySelector('[data-shr="hint"]');
      if (h) { h.style.background = '#f5c842'; h.style.color = '#111'; h.textContent = 'Nothing downloaded? Press and hold the picture, then choose Download image.'; }
    }
    el.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('[data-shr]') : null;
      if (!b) { if (ev.target === el) closeSheet(); return; }
      var a = b.getAttribute('data-shr');
      if (a === 'close') closeSheet();
      else if (a === 'hint') return;
      else if (a === 'save') { download(url, name, dataUrl); flashHint(); }
      else if (a === 'share') {
        var f = new File([blob], name, { type: 'image/png' });
        var L = window.PDXShareLinks;
        var go = L && L.native ? L.native({ files: [f] })
          : Promise.resolve({ outcome: 'unsupported' });
        go.then(function (r) { if (r.outcome === 'shared') closeSheet(); else if (r.outcome !== 'cancelled') { download(url, name, dataUrl); flashHint(); } });
      }
    });
    document.body.appendChild(el);
    return el;
  }

  // After the PNG is ready: try the native share sheet, and if that is missing, refused,
  // or hangs, show the image so it can be long-pressed or saved.
  function offerBlob(blob, rec) {
    var L = window.PDXShareLinks;
    if (L && L.blobOk && !L.blobOk(blob)) throw new Error('empty image');
    var file;
    try { file = new File([blob], fileName(rec), { type: 'image/png' }); } catch (e) { file = null; }
    return nativeOrTimeout(file, rec).then(function (r) {
      if (r.outcome === 'shared' || r.outcome === 'cancelled') return r.outcome;
      var msg = r.outcome === 'unsupported'
        ? 'This browser can’t attach images to a share. Save the image, then add it to your post.'
        : (r.error === 'share timeout'
          ? 'Sharing didn’t open. Long-press the image to save it, or tap Share image to try again.'
          : 'Tap Share image to open your share sheet, or save it and add it to your post.');
      openSheet(blob, rec, msg);
      return 'sheet';
    });
  }

  // Tap → draw → share sheet (or the fallback sheet). Resolves to the outcome.
  // A watchdog makes sure "Making image…" never sits forever if render, toBlob, or
  // the native share call fails to settle.
  function share(rec, btn) {
    if (!rec) return Promise.resolve('invalid');
    if (btn) { btn.setAttribute('aria-busy', 'true'); btn.disabled = true; }
    var finished = false;
    function done(o) {
      if (finished) return o;
      finished = true;
      if (btn) { btn.removeAttribute('aria-busy'); btn.disabled = false; }
      return o;
    }
    var work = render(rec).then(toBlob).then(function (blob) {
      return offerBlob(blob, rec);
    }).then(done, function () {
      try { if (window.PDXShareLinks && window.PDXShareLinks.notice) window.PDXShareLinks.notice('pdx-shr-fail', 'Share image', 'Could not build the image on this device.'); } catch (e) {}
      return done('failed');
    });
    return new Promise(function (resolve) {
      var t = setTimeout(function () {
        if (finished) return;
        try { if (window.PDXShareLinks && window.PDXShareLinks.notice) window.PDXShareLinks.notice('pdx-shr-fail', 'Share image', 'Could not finish the image. Try again, or check your connection.'); } catch (e) {}
        resolve(done('failed'));
      }, timeoutMs('watchdog', 15000));
      work.then(function (o) { clearTimeout(t); resolve(o); });
    });
  }


  // ══ A BILL'S CARD, FROM WHATEVER THE SITE HAS FOR IT ═══════════════════════════════════════
  // billPayloadFromDetail(detail) turns the bill panel's own record (/api measure + its named
  // provisions) into a bill payload: one WHAT'S IN IT row per provision that has a plain description,
  // each keeping its own topic key and source link, plus the bill's status when it has one. It adds no
  // number and no sentence of its own; a long description is cut at a sentence or word boundary with
  // an ellipsis, and the full text stays on the bill page. A bill with no described provisions gets
  // the Bill Snapshot instead (see below). Bills the ground-truth ledger covers (H.R. 1,
  // S. 5653) ship a hand-checked payload in /share-bill-cards.json, which wins over this builder.
  var ROW_TEXT_MAX = 170;
  // Abbreviations whose period is not the end of a sentence: "Title IV, Sec. 4102", "Secs. 12401",
  // "H.R. 11270", "7 U.S.C. 2013", "Roll no. 355", "Dec. 11". Splitting on ". " alone cut topic
  // lines right after "Sec." / "Secs." on the bill card.
  var ABBR_WORDS = /(?:^|[\s(\[\/,"'“‘-])(?:secs?|sect|secy|mr|mrs|ms|dr|jr|sr|st|mt|no|nos|inc|dept|div|art|para|ch|chap|pt|fig|approx|est|gov|gen|lt|col|sgt|rep|reps|sen|sens|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec|vs|etc|cf|al|e\.g|i\.e)\.$/i;
  var ABBR_DOTTED = /(?:^|[\s(\[\/,"'“‘-])(?:[A-Za-z]\.){1,4}$/;
  function isAbbreviationDot(head) {
    // head ends with the '.' being tested.
    if (ABBR_WORDS.test(head)) return true;
    // Dotted initials and acronyms: H.R.  S.  U.S.  U.S.C.  D.C.  A.M.
    if (ABBR_DOTTED.test(head)) return true;
    return false;
  }
  // The first real sentence of s (ending punctuation kept), or '' when none ends inside s.
  function firstSentence(s) {
    var re = /[.!?](?=\s|$|["'”’)])/g, m;
    while ((m = re.exec(s))) {
      var end = m.index + 1;
      // "?!" runs: take the last mark.
      while (end < s.length && /[.!?]/.test(s[end])) end++;
      var head = s.slice(0, m.index + 1);
      if (s[m.index] === '.' && isAbbreviationDot(head)) { re.lastIndex = end; continue; }
      // A period between digits is a decimal, never a sentence end.
      if (s[m.index] === '.' && /\d/.test(s[m.index - 1] || '') && /\d/.test(s[m.index + 1] || '')) { re.lastIndex = end; continue; }
      return s.slice(0, end);
    }
    return '';
  }
  function clipSentence(s, n) {
    s = clean(s);
    if (s.length <= n) return s;
    var fs = firstSentence(s);
    if (fs && fs.length <= n && fs.length > 40) return fs;
    var cut = s.slice(0, n), sp = cut.lastIndexOf(' ');
    return cut.slice(0, sp > n * 0.6 ? sp : n).replace(/[\s,;:(\-–—]+$/, '') + '…';
  }
  // ── WHERE IT STANDS, upgraded ────────────────────────────────────────────────────────────────
  // The bill card's status panel used to print the Voting Record API's own measure.status, which is
  // often a stale "pending" (H.R. 11270: API says pending after passing the House 376–43 and the
  // Senate 88–9), and its VOTE line read rc.yeaCount / rc.yea while the API stores counts under
  // rc.totals, so no tally was ever printed. The bill page document (db/bill-docs.json) carries the
  // status words the page prints and the official history, so the card now tells the story from it:
  //   { st, group, headline, votes:[{ chamber, result, tally, date }], steps:[{ label, date }] }
  // Nothing is written that the document or the record does not hold.
  var STANDS_HEADLINE = { introduced: 'Introduced', in_committee: 'In committee', pending: 'Pending — no final action yet',
    passed_house: 'Passed the House — not law', passed_senate: 'Passed the Senate — not law', passed_both: 'Passed both chambers — not yet law',
    passed: 'Passed', adopted: 'Adopted', confirmed: 'Confirmed by the Senate', enacted: 'Signed into law', became_law: 'Signed into law',
    signed: 'Signed into law', failed: 'Failed', vetoed: 'Vetoed' };
  function standsGroupOf(st, headline) {
    st = str(st);
    // S. 5653: st is "pending" but the page's words say it became law through H.R. 2347.
    if (/^became law|^enacted|^signed/i.test(clean(headline))) return 'enacted';
    if (STATUS_GROUP[st]) return STATUS_GROUP[st];
    if (/^(enacted|became_law|signed)$/.test(st)) return 'enacted';
    if (st === 'vetoed' || /^failed/.test(st)) return 'failed';
    if (/^passed/.test(st) || st === 'adopted' || st === 'confirmed') return 'passed';
    var h = clean(headline);
    if (/^enacted|^became law|^signed/i.test(h)) return 'enacted';
    if (/^failed|^vetoed/i.test(h)) return 'failed';
    if (/^passed|^adopted|^confirmed/i.test(h)) return 'passed';
    return 'pending';
  }
  function standsOf(x) {
    if (!x || typeof x !== 'object') return null;
    var headline = clean(x.headline);
    if (!headline) return null;
    var votes = (Array.isArray(x.votes) ? x.votes : []).filter(function (v) { return v && clean(v.chamber) && clean(v.result); })
      .map(function (v) { return { chamber: clean(v.chamber), result: clean(v.result), tally: clean(v.tally), date: clean(v.date) }; }).slice(0, 2);
    var steps = (Array.isArray(x.steps) ? x.steps : []).filter(function (m) { return m && clean(m.label); })
      .map(function (m) { return { label: clean(m.label), date: clean(m.date) }; }).slice(0, 6);
    return { st: str(x.st), group: str(x.group) || standsGroupOf(x.st, headline), headline: headline, votes: votes, steps: steps };
  }
  function shortDay(d) {
    var t = dayText(d);
    return t ? t.replace(/,\s*\d{4}$/, '') : '';
  }
  function histTally(x) {
    var t = docTally(x);
    return t;
  }
  // Classify one official history step. chamber: 'House' | 'Senate' | ''.
  function histKind(a) {
    a = clean(a);
    var base = a.replace(/^.*?\s—\s/, '');   // "H.R. 2347 — Passed the Senate" → "Passed the Senate"
    var ch = /\bsenate\b/i.test(base) ? 'Senate' : /\bhouse\b/i.test(base) ? 'House' : '';
    if (/^introduced\b/i.test(base)) return { kind: 'introduced', ch: ch };
    if (/^veto override passed/i.test(base)) return { kind: 'override', ch: ch };
    if (/^vetoed/i.test(base)) return { kind: 'vetoed', ch: '' };
    if (/^became law|^signed by/i.test(base)) return { kind: 'law', ch: '' };
    if (/^presented to the president|^sent to the (president|governor)/i.test(base)) return { kind: 'presented', ch: '' };
    if (/^both chambers agreed/i.test(base)) return { kind: 'agreed', ch: '' };
    if (/^passed the (house|senate)\b/i.test(base) || /^adopted\b/i.test(base)) return { kind: 'passed', ch: ch };
    if (/^confirmed\b/i.test(base)) return { kind: 'passed', ch: 'Senate', confirm: true };
    if (/^failed\b|floor vote against|enacting clause struck|^not passed out of/i.test(base)) return { kind: 'failed', ch: ch };
    if (/^filed without/i.test(base) || /^died\b/i.test(base)) return { kind: 'died', ch: ch };
    return { kind: '', ch: ch };
  }
  function stepLabel(row, k) {
    var a = clean(row.a).replace(/^.*?\s—\s/, '');
    var t = histTally(row.x);
    var voice = !t && /voice vote/i.test(str(row.x));
    var uc = !t && /unanimous consent/i.test(str(row.x));
    var label = a.replace(/^Introduced in the (House|Senate)$/i, 'Introduced')
      .replace(/^Presented to the President$/i, 'Sent to the President')
      .replace(/^Signed by the President$/i, 'Signed into law')
      .replace(/^Became law$/i, 'Became law');
    if (k.confirm) label = 'Confirmed by the Senate';
    if (t && (k.kind === 'passed' || k.kind === 'failed' || k.kind === 'override' || k.kind === 'agreed')) label += ' ' + t;
    else if (voice && (k.kind === 'passed' || k.kind === 'agreed')) label += ' (voice vote)';
    else if (uc && k.kind === 'passed') label += ' (unanimous consent)';
    return label;
  }
  // Chamber vote chips from the official history: the latest passage / failure / override step per chamber.
  function votesFromHistory(history) {
    var latest = {};
    (Array.isArray(history) ? history : []).forEach(function (row) {
      if (!row) return;
      var k = histKind(row.a);
      if (!k.ch || !(k.kind === 'passed' || k.kind === 'failed' || k.kind === 'override')) return;
      var t = histTally(row.x);
      var result = k.kind === 'failed' ? 'Failed' : k.kind === 'override' ? 'Override passed' : (k.confirm ? 'Confirmed' : 'Passed');
      if (!t && /voice vote/i.test(str(row.x))) t = 'voice vote';
      else if (!t && /unanimous consent/i.test(str(row.x))) t = 'unanimous consent';
      latest[k.ch] = { chamber: k.ch, result: result, tally: t, date: dayText(row.d) };
    });
    return [latest.House, latest.Senate].filter(Boolean);
  }
  function rollCounts(rc) {
    var t = (rc && rc.totals) || {};
    var y = rc.yeaCount != null ? rc.yeaCount : (rc.yea != null ? rc.yea : t.yea);
    var n = rc.nayCount != null ? rc.nayCount : (rc.nay != null ? rc.nay : t.nay);
    if (typeof y === 'number' && typeof n === 'number' && y + n > 0) return y + '\u2013' + n;
    return '';
  }
  // Fallback chamber votes from the record's roll calls: passage votes only (never cloture or
  // motions to proceed), latest per chamber, counts read from totals.
  function votesFromRolls(rolls) {
    var list = (Array.isArray(rolls) ? rolls : []).filter(function (rc) {
      if (!rc || rc.procedural) return false;
      if (rc.actionType) return /^(passage|adoption|confirmation|veto_override)$/i.test(str(rc.actionType));
      return /\b(passage|pass|suspend the rules|agreeing to the resolution|confirmation)\b/i.test(str(rc.question)) && !/cloture|motion to proceed/i.test(str(rc.question));
    });
    list = list.map(function (rc, i) { return { rc: rc, i: i }; }).sort(function (a, b) {
      var d = str(b.rc.voteDate).localeCompare(str(a.rc.voteDate));
      return d || ((Number(b.rc.rollNumber) || 0) - (Number(a.rc.rollNumber) || 0)) || (a.i - b.i);
    }).map(function (x) { return x.rc; });
    var latest = {};
    list.forEach(function (rc) {
      var ch = /senate/i.test(str(rc.chamber)) ? 'Senate' : /house/i.test(str(rc.chamber)) ? 'House' : '';
      if (!ch || latest[ch]) return;
      var res = str(rc.result);
      var failed = /fail|reject|not agree|defeat/i.test(res);
      if (!failed && !/pass|agree|confirm|adopt|sustain/i.test(res)) return;
      latest[ch] = { chamber: ch, result: failed ? 'Failed' : (/veto/i.test(str(rc.question)) ? 'Override passed' : 'Passed'), tally: rollCounts(rc), date: dayText(rc.voteDate) };
    });
    return [latest.House, latest.Senate].filter(Boolean);
  }
  // 2–5 key milestones: introduced, each chamber's latest passage/failure, agreement, sent to the
  // President, veto / override, became law, died. Committee steps are left off to keep it compact.
  function stepsFromHistory(history) {
    var rows = (Array.isArray(history) ? history : []).filter(Boolean);
    var keep = [], intro = null, chambers = {}, tail = [];
    rows.forEach(function (row, i) {
      var k = histKind(row.a);
      if (!k.kind) return;
      var item = { i: i, label: stepLabel(row, k), date: shortDay(row.d), kind: k.kind, ch: k.ch };
      if (k.kind === 'introduced') { if (!intro) intro = item; return; }
      if ((k.kind === 'passed' || k.kind === 'failed') && k.ch) { chambers[k.ch] = item; return; }
      tail.push(item);
    });
    if (intro) keep.push(intro);
    [chambers.House, chambers.Senate].filter(Boolean).sort(function (a, b) { return a.i - b.i; }).forEach(function (x) { keep.push(x); });
    // Signed + became law on the same day: one step is enough.
    var seenLaw = false;
    tail.forEach(function (x) {
      if (x.kind === 'law') { if (seenLaw) { keep[keep.length - 1] = /became law/i.test(x.label) ? x : keep[keep.length - 1]; return; } seenLaw = true; }
      keep.push(x);
    });
    keep.sort(function (a, b) { return a.i - b.i; });
    // Over six: drop "Sent to the President/Governor" first (the final step implies it), then
    // keep the introduction plus the latest steps.
    if (keep.length > 6) keep = keep.filter(function (x, i) { return !(x.kind === 'presented' && keep.length > 6); });
    if (keep.length > 6) keep = [keep[0]].concat(keep.slice(keep.length - 5));
    return keep.map(function (x) { return { label: x.label, date: x.date }; });
  }
  // Status from the record alone, used when the bill page document is missing.
  function standsFromDetail(detail) {
    var m = (detail && detail.measure) || {};
    var votes = votesFromRolls(detail && detail.rollcalls);
    var st = str(m.status);
    var hp = votes.filter(function (v) { return v.chamber === 'House'; })[0];
    var sp = votes.filter(function (v) { return v.chamber === 'Senate'; })[0];
    var headline = '';
    // A stale "pending" never wins over recorded passage votes.
    if (!st || st === 'pending' || st === 'introduced' || st === 'in_committee') {
      var hOk = hp && hp.result !== 'Failed', sOk = sp && sp.result !== 'Failed';
      if (hOk && sOk) { st = 'passed_both'; }
      else if (hOk) { st = 'passed_house'; }
      else if (sOk) { st = 'passed_senate'; }
    }
    headline = st ? (STANDS_HEADLINE[st] || clean(st.replace(/_/g, ' ')).replace(/^./, function (c) { return c.toUpperCase(); })) : '';
    if (!headline && !votes.length) return null;
    var steps = [];
    votes.slice().sort(function (a, b) { return 0; }).forEach(function (v) {
      steps.push({ label: v.result + ' the ' + v.chamber + (v.tally ? ' ' + v.tally : ''), date: shortDay(v.date) });
    });
    return standsOf({ st: st, group: standsGroupOf(st, headline), headline: headline || 'Pending — no final action yet', votes: votes, steps: steps });
  }
  // Status from the bill page document, which is what the bill page itself prints.
  function standsFromDoc(doc, fallback) {
    if (!doc) return fallback || null;
    var hist = Array.isArray(doc.h) ? doc.h : [];
    var st = str(doc.st);
    var headline = clean(doc.sl);
    if (!headline && st) headline = STANDS_HEADLINE[st] || '';
    if (!headline && fallback) headline = fallback.headline;
    if (!headline) return fallback || null;
    var votes = votesFromHistory(hist);
    if (!votes.length && fallback) votes = fallback.votes || [];
    var steps = stepsFromHistory(hist);
    if (!steps.length && fallback) steps = fallback.steps || [];
    // The page's own status wins; but if the page says pending while its history records passage,
    // say what the history records instead of "Pending".
    if ((!st || st === 'pending') && /^pending/i.test(headline)) {
      var hp = votes.filter(function (v) { return v.chamber === 'House' && v.result !== 'Failed'; })[0];
      var sp = votes.filter(function (v) { return v.chamber === 'Senate' && v.result !== 'Failed'; })[0];
      if (hp && sp) { st = 'passed_both'; headline = STANDS_HEADLINE.passed_both; }
      else if (hp) { st = 'passed_house'; headline = STANDS_HEADLINE.passed_house; }
      else if (sp) { st = 'passed_senate'; headline = STANDS_HEADLINE.passed_senate; }
    }
    return standsOf({ st: st, group: standsGroupOf(st, headline), headline: headline, votes: votes, steps: steps });
  }
  // Badge tones follow the bill page's status pill groups (bill.html data-pdx-bill-group).
  var STATUS_TONE = {
    enacted: { bg: 'rgba(74,222,128,0.12)', line: 'rgba(74,222,128,0.45)', ink: '#bbf7d0' },
    passed: { bg: 'rgba(245,200,66,0.08)', line: 'rgba(245,200,66,0.45)', ink: '#fde68a' },
    failed: { bg: 'rgba(248,113,113,0.12)', line: 'rgba(248,113,113,0.5)', ink: '#fecaca' },
    pending: { bg: 'rgba(159,180,212,0.10)', line: 'rgba(159,180,212,0.30)', ink: '#c7d5ea' }
  };
  var STATUS_LINE = { introduced: 'Introduced.', in_committee: 'In committee.', pending: 'Pending.', passed_house: 'Passed the House.', passed_senate: 'Passed the Senate.',
    passed: 'Passed.', enacted: 'Became law.', became_law: 'Became law.', signed: 'Signed into law.', failed: 'Failed.', vetoed: 'Vetoed.' };
  function billPayloadFromDetail(detail) {
    var m = detail && detail.measure;
    if (!m || !clean(m.number)) return null;
    var mu = m.source && m.source.url ? str(m.source.url) : '';
    var rows = [], srcUrl = '', fromIssues = false;
    (Array.isArray(detail.provisions) ? detail.provisions : []).forEach(function (pv) {
      if (!pv) return;
      var d = clean(pv.description), l = clean(pv.label);
      if (!d) return;
      var url = pv.source && pv.source.url ? str(pv.source.url) : str(pv.sourceUrl);
      if (!/^https?:\/\//i.test(url)) return;          // a row needs its own official link
      if (!srcUrl) srcUrl = url;
      rows.push({ key: str(pv.issueKey), text: clipSentence(l ? l + ': ' + d : d, ROW_TEXT_MAX), src: [url] });
    });
    if (!rows.length) return snapshotFromDetail(detail);
    var cong = /^\d{2,3}$/.test(str(m.congress)) ? str(m.congress) : '';
    var outcomes = [];
    var line = STATUS_LINE[str(m.status)] || (m.status ? clean(str(m.status).replace(/_/g, ' ')).replace(/^./, function (c) { return c.toUpperCase(); }) + '.' : '');
    if (line && /^https?:\/\//i.test(mu)) outcomes.push({ label: 'STATUS', text: line, cite: clean((m.source && m.source.label) || hostOf(mu)) });
    if (Array.isArray(detail.rollcalls) && detail.rollcalls.length && /^https?:\/\//i.test(mu)) {
      var latest = {};
      detail.rollcalls.forEach(function (rc) {
        if (!rc || rc.procedural) return;
        var ch = /senate/i.test(str(rc.chamber)) ? 'Senate' : /house/i.test(str(rc.chamber)) ? 'House' : '';
        if (!ch || latest[ch]) return;
        var y = rc.yeaCount != null ? rc.yeaCount : rc.yea, n = rc.nayCount != null ? rc.nayCount : rc.nay;
        if (typeof y === 'number' && typeof n === 'number' && y + n > 0) latest[ch] = ch + ' ' + y + '\u2013' + n;
      });
      var tallyBits = [latest.House, latest.Senate].filter(Boolean);
      if (tallyBits.length) outcomes.push({ label: 'VOTE', text: tallyBits.join(' \u00b7 ') + '.', cite: clean((m.source && m.source.label) || hostOf(mu)) });
    }
    var srcs = [{ label: "What's in it: " + clean(m.number) + ' provisions', url: srcUrl }];
    return { congress: cong, number: clean(m.number), title: billTitleOf(m), outcomesLabel: 'WHERE IT STANDS',
      rows: rows, lanes: [], sources: srcs, outcomes: outcomes, stands: standsFromDetail(detail) };
  }
  function billTitleOf(m) {
    var raw = clean(m.title || m.shortTitle);
    try {
      var T = window.PDXBillTitle;
      if (T && typeof T.title === 'function') return clean(T.title(clean(m.number), raw)) || raw;
    } catch (e) {}
    return raw;
  }

  // ── BILL SNAPSHOT: the basic card for a bill with no sourced provision list ─────────────────
  // Built only from what the bill's own record and its /b/ page document (db/bill-docs.json, the
  // words the page prints) already say: the page's status words, a plain-English line, the latest
  // recorded House and Senate floor tallies the page's At-a-Glance strip shows, and the mapped
  // topics. Nothing is written that the record does not hold. A bill with none of a summary, a
  // tally or a topic has no snapshot (null), and the picker offers the link.
  var STATUS_GROUP = { enacted: 'enacted', vetoed: 'failed', failed: 'failed', passed_both: 'passed', passed_house: 'passed',
    passed_senate: 'passed', adopted: 'passed', confirmed: 'passed', pending: 'pending' };
  var STATUS_BADGE = { introduced: 'Introduced', in_committee: 'In committee', pending: 'Pending', passed_house: 'Passed House',
    passed_senate: 'Passed Senate', passed: 'Passed', enacted: 'Enacted', became_law: 'Became law', signed: 'Signed into law',
    failed: 'Failed', vetoed: 'Vetoed' };
  function snapshotFromDetail(detail) {
    var m = (detail && detail.measure) || {};
    if (!clean(m.number)) return null;
    var topics = [], seen = {};
    (Array.isArray(detail.issues) ? detail.issues : []).forEach(function (it) {
      var k = it && str(it.issueKey);
      if (!k || seen[k]) return;
      seen[k] = 1;
      topics.push({ key: k, label: issueLabelOf(k) });
    });
    var tallies = talliesFromRolls(detail.rollcalls);
    var summary = clean(m.summary);
    var st = str(m.status);
    var mu = m.source && m.source.url ? str(m.source.url) : '';
    return { snapshot: true, congress: m.congress != null && m.congress !== '' ? str(m.congress) : '', number: clean(m.number),
      title: billTitleOf(m), statusLabel: st ? (STATUS_BADGE[st] || clean(st.replace(/_/g, ' ')).replace(/^./, function (c) { return c.toUpperCase(); })) : '',
      statusGroup: STATUS_GROUP[st] || (st === 'vetoed' ? 'failed' : 'pending'),
      summary: summary, tallies: tallies, topics: topics,
      sources: /^https?:\/\//i.test(mu) ? [{ label: 'Bill record: ' + clean(m.number), url: mu }] : [], rows: [], lanes: [] };
  }
  // Latest recorded roll call per chamber, newest first by date then roll number.
  function talliesFromRolls(rolls) {
    var list = (Array.isArray(rolls) ? rolls : []).filter(function (rc) { return rc && !rc.procedural; });
    list = list.map(function (rc, i) { return { rc: rc, i: i }; }).sort(function (a, b) {
      var d = str(b.rc.voteDate).localeCompare(str(a.rc.voteDate));
      if (d) return d;
      var r = (Number(b.rc.rollNumber) || 0) - (Number(a.rc.rollNumber) || 0);
      return r || (a.i - b.i);
    }).map(function (x) { return x.rc; });
    var latest = {};
    list.forEach(function (rc) {
      var ch = /senate/i.test(str(rc.chamber)) ? 'Senate' : /house/i.test(str(rc.chamber)) ? 'House' : '';
      if (!ch || latest[ch]) return;
      var t = rc.totals || {};
      var y = rc.yeaCount != null ? rc.yeaCount : (rc.yea != null ? rc.yea : t.yea);
      var n = rc.nayCount != null ? rc.nayCount : (rc.nay != null ? rc.nay : t.nay);
      if (typeof y === 'number' && typeof n === 'number' && y + n > 0) latest[ch] = { chamber: ch, tally: y + '\u2013' + n };
    });
    return [latest.House, latest.Senate].filter(Boolean);
  }
  // The page's At-a-Glance rule (bill-timeline-stance.mjs headlineTallies), on the document's history:
  // the latest passed / failed / veto override / confirmed step per chamber that prints a tally.
  function docTally(x) {
    x = clean(x);
    if (!x || !/\b(?:yeas? and nays?|yea-nay|recorded vote|roll no\.|record vote|passed|failed|agreed to|rejected)\b/i.test(x)) return '';
    var m = /(?:[:.]\s*|\b)(\d{1,3})\s*[-\u2013]\s*(\d{1,3})(?=\s*(?:[.,;()]|\(|$))/i.exec(x);
    if (!m) return '';
    var y = parseInt(m[1], 10), n = parseInt(m[2], 10);
    if (!(y + n > 0) || y > 540 || n > 540) return '';
    return y + '\u2013' + n;
  }
  function talliesFromDocHistory(history) {
    var house = '', senate = '';
    (Array.isArray(history) ? history : []).forEach(function (row) {
      if (!row) return;
      var st = clean(row.a);
      if (!/\b(?:passed|failed|veto override|confirmed)\b/i.test(st)) return;
      var t = docTally(row.x);
      if (!t) return;
      if (/\bhouse\b/i.test(st)) house = t;
      else if (/\bsenate\b/i.test(st) || /^confirmed\b/i.test(st)) senate = t;
    });
    var out = [];
    if (house) out.push({ chamber: 'House', tally: house });
    if (senate) out.push({ chamber: 'Senate', tally: senate });
    return out;
  }
  function orderTopics(topics) {
    try {
      var C = window.PDXIssueColors;
      if (C && typeof C.sortByFamily === 'function') {
        var byKey = {};
        topics.forEach(function (t) { if (t.key && !byKey[t.key]) byKey[t.key] = t; });
        var sorted = C.sortByFamily(topics.map(function (t) { return t.key; }).filter(Boolean)).map(function (k) { return byKey[k]; }).filter(Boolean);
        var rest = topics.filter(function (t) { return sorted.indexOf(t) < 0; });
        return sorted.concat(rest);
      }
    } catch (e) {}
    return topics;
  }
  function snapshotUsable(p) { return !!(p && p.snapshot && (clean(p.summary) || (p.tallies && p.tallies.length) || (p.topics && p.topics.length))); }
  // Lay the bill page document over the snapshot: its status words and colour group, its
  // plain-English topic lines (or the CRS summary it holds), its At-a-Glance tallies and its
  // topic labels, each in topic-tree order.
  function applyBillDoc(p, doc, sitting) {
    if (!p || !p.snapshot) return p;
    p = Object.assign({}, p);
    if (sitting && !p.congress) p.congress = str(sitting);
    if (doc) {
      if (!p.congress && doc.s) p.congress = str(doc.s);
      if (clean(doc.sl)) { p.statusLabel = clean(doc.sl); p.statusGroup = STATUS_GROUP[str(doc.st)] || 'pending'; }
      var lines_ = (Array.isArray(doc.m) ? doc.m : []).filter(function (x) { return x && (str(x.k) || clean(x.i)); });
      if (lines_.length) p.topics = lines_.map(function (x) { return { key: str(x.k), label: clean(x.i) || issueLabelOf(str(x.k)) }; });
      // The page's own plain-English topic line wins over the record's stored summary, which can
      // describe a different version of a state bill (Utah H.B. 27, 2023).
      var eff = lines_.filter(function (x) { return clean(x.l); })[0];
      if (eff) p.summary = clean(eff.l);
      else if (!clean(p.summary) && doc.crs && clean(doc.crs.b)) p.summary = clipSentence(doc.crs.b, 320);
      var dt = talliesFromDocHistory(doc.h);
      if (dt.length) p.tallies = dt;
      if (!clean(p.title) && clean(doc.t)) p.title = clean(doc.t);
      if (!(p.sources && p.sources.length) && /^https?:\/\//i.test(str(doc.rs))) p.sources = [{ label: 'Bill record: ' + clean(p.number), url: str(doc.rs) }];
    }
    // No plain line on file: a title that is itself a plain description (an amendment's "strike
    // section …", a resolution's "Directing …") is the bill's own words, so it can stand in.
    if (!clean(p.summary)) {
      var t = clean(p.title), cut = t.indexOf(' — ');
      if (cut > 0 && t.length - cut > 30) p.summary = clean(t.slice(cut + 3));
      else if (/^(directing|providing|expressing|recognizing|condemning|supporting|designating|honoring|commending)\b/i.test(t)) p.summary = t;
    }
    p.topics = orderTopics(p.topics || []);
    return p;
  }
  var _docs = null;
  function loadBillDocs() {
    if (_docs) return _docs;
    _docs = (typeof fetch === 'function' ? fetch('/db/bill-docs.json', { credentials: 'same-origin' }) : Promise.reject(new Error('no fetch')))
      .then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { return (j && j.docs) || null; })
      .catch(function () { _docs = null; return null; });
    return _docs;
  }
  function docFor(docs, ref, p) {
    if (!docs) return null;
    var num = clean((ref && ref.number) || (p && p.number));
    var sit = str(ref && ref.sitting) || str(p && p.congress);
    if (sit && docs[sit + '|' + num]) return docs[sit + '|' + num];
    if (!sit) {
      var ks = Object.keys(docs).filter(function (k) { return k.slice(k.indexOf('|') + 1) === num; });
      if (ks.length === 1) return docs[ks[0]];
    }
    return null;
  }
  // A snapshot is finished with its page document; without usable content it becomes null (link only).
  function finishSnapshot(p, ref) {
    if (!p) return Promise.resolve(p);
    // Provision-breakdown cards: lay the bill page document's status, votes and history over
    // WHERE IT STANDS, so the card never prints a stale "Pending." once the page records passage.
    if (!p.snapshot) return loadBillDocs().then(function (docs) {
      var doc = docFor(docs, ref, p);
      if (!doc) return p;
      var out = Object.assign({}, p);
      var st = standsFromDoc(doc, standsOf(p.stands));
      if (st) out.stands = st;
      if (ref && ref.sitting && !out.congress) out.congress = str(ref.sitting);
      return out;
    }, function () { return p; });
    return loadBillDocs().then(function (docs) {
      var out = applyBillDoc(p, docFor(docs, ref, p), ref && ref.sitting);
      return snapshotUsable(out) ? out : null;
    });
  }
  function curatedStandsStale(hit) {
    var outs = Array.isArray(hit && hit.outcomes) ? hit.outcomes : [];
    if (hit && hit.stands) return false;
    if (!outs.length) return true;
    return outs.every(function (o) { return o && /^pending\.?$/i.test(clean(o.text)); });
  }
  function refreshCuratedStands(hit, ref) {
    if (!curatedStandsStale(hit)) return Promise.resolve(hit);
    return loadBillDocs().then(function (docs) {
      var st = standsFromDoc(docFor(docs, ref, hit), null);
      if (!st || /^pending/i.test(st.headline)) return hit;
      return Object.assign({}, hit, { stands: st, outcomes: [] });
    }, function () { return hit; });
  }
  // Which payload a bill gets: the hand-checked one for its key (a card is only ever drawn from what
  // the ground-truth ledger or the bill's own record says), else the builder above. null = link only.
  function cardKeyOf(ref) { return str(ref && ref.sitting) + '/' + clean(ref && ref.number); }
  var _curated = null;
  function loadCurated() {
    if (_curated) return _curated;
    _curated = (typeof fetch === 'function' ? fetch('/share-bill-cards.json', { credentials: 'same-origin' }) : Promise.reject(new Error('no fetch')))
      .then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { return (j && j.cards) || {}; })
      .catch(function () { _curated = null; return {}; });
    return _curated;
  }
  function payloadFor(ref, detail) {
    return loadCurated().then(function (cards) {
      var hit = cards[cardKeyOf(ref)];
      if (!hit && !str(ref && ref.sitting)) {
        var n = clean(ref && ref.number), ks = Object.keys(cards).filter(function (k) { return k.slice(k.indexOf('/') + 1) === n; });
        if (ks.length === 1) hit = cards[ks[0]];
      }
      // Hand-checked cards keep their own WHERE IT STANDS lines unless they are a single stale
      // "Pending." status; then the bill page document's real status, votes and history replace it.
      if (hit) return refreshCuratedStands(hit, ref);
      // No sourced provision list: the Bill Snapshot, finished with the bill page's own document.
      // When the record itself cannot be loaded, the page document alone can still make the snapshot.
      var fromDocOnly = function () {
        if (!clean(ref && ref.number)) return null;
        return finishSnapshot({ snapshot: true, congress: str(ref.sitting), number: clean(ref.number), title: clean(ref.title),
          statusLabel: '', statusGroup: '', summary: '', tallies: [], topics: [], sources: [], rows: [], lanes: [] }, ref);
      };
      if (detail) return finishSnapshot(billPayloadFromDetail(detail), ref);
      var BD = window.PDXBillDetail;
      if (BD && typeof BD.detailFor === 'function') return BD.detailFor(ref.number, ref.sitting).then(function (d) {
        var p = billPayloadFromDetail(d);
        return p ? finishSnapshot(p, ref) : fromDocOnly();
      }, fromDocOnly);
      return fromDocOnly();

    });
  }
  // The options a picker offers for a payload: the whole bill first, then one per lens.
  function billChoices(payload) {
    var out = [{ id: '', label: 'Whole bill', note: 'All the main topics in one card' }];
    lensesOf(payload).forEach(function (l) { out.push({ id: l.id, label: l.label.replace(/\s+lens$/i, ''), note: l.rows + ' topic' + (l.rows === 1 ? '' : 's') }); });
    return out;
  }
  function billRecord(payload, choiceId) { return normalize('bill', choiceId ? Object.assign({}, payload, { lens: choiceId }) : Object.assign({}, payload, { lens: '' })); }

  // ── the picker: "Whole bill" + one button per lens ─────────────────────────────────────────
  function closePicker() { var el = document.getElementById('pdx-bcard-sheet'); if (el && el.parentNode) el.parentNode.removeChild(el); }
  function pickerShell(titleText) {
    closePicker();
    var el = document.createElement('div');
    el.id = 'pdx-bcard-sheet';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Share this bill as an image');
    var clear = sheetClearance();
    el.style.cssText = 'position:fixed;inset:0;z-index:' + clear.z + ';background:rgba(3,8,18,.78);display:flex;align-items:flex-end;justify-content:center;padding:' + clear.pad + ';box-sizing:border-box;';
    el.innerHTML = '<div data-bc="panel" style="background:#0f1d36;border:1px solid rgba(159,180,212,.25);border-radius:16px 16px 0 0;max-width:460px;width:100%;max-height:86%;overflow:auto;padding:16px 14px;color:#dbe6f5;font:500 14px/1.4 Inter,Arial,sans-serif;">' +
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:4px;"><strong data-bc="title" style="font:700 15px/1.25 \'Barlow Condensed\',Inter,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:#f5c842;"></strong>' +
      '<button type="button" data-bc="close" aria-label="Close" style="min-height:36px;min-width:36px;border-radius:10px;border:1px solid rgba(159,180,212,.25);background:transparent;color:#9fb4d4;font-size:18px;line-height:1;">×</button></div>' +
      '<div data-bc="body"></div></div>';
    el.querySelector('[data-bc="title"]').textContent = titleText;
    el.addEventListener('click', function (ev) {
      if (ev.target === el || (ev.target.closest && ev.target.closest('[data-bc="close"]'))) closePicker();
    });
    document.body.appendChild(el);
    return el;
  }
  function pickerMsg(el, text, link) {
    var body = el.querySelector('[data-bc="body"]');
    body.innerHTML = '<p data-bc="msg" style="margin:.4rem 0 .8rem;color:#9fb4d4;font-size:13px;"></p>' + (link ? '<button type="button" data-bc="link" style="width:100%;min-height:46px;border-radius:10px;border:1px solid rgba(159,180,212,.35);background:rgba(159,180,212,.1);color:#dbe6f5;font-weight:700;">Share the link</button>' : '');
    body.querySelector('[data-bc="msg"]').textContent = text;
    var lb = body.querySelector('[data-bc="link"]');
    if (lb) lb.addEventListener('click', function () {
      var L = window.PDXShareLinks, url = L && L.bill ? L.bill(link.sitting, link.number) : '';
      var title = (function () {
        try {
          var T = window.PDXBillTitle;
          if (T && typeof T.line === 'function') return T.line(link.number, link.title || 'Bill');
        } catch (e) {}
        return (link.number ? link.number + ' — ' : '') + (link.title || 'Bill');
      }());
      var copy = function () { try { navigator.clipboard.writeText(url).then(function () { lb.textContent = '✓ Link copied'; }); } catch (e) { window.prompt('Copy this link', url); } };
      if (L && L.native) L.native({ title: title, text: title, url: url }).then(function (r) { if (r.outcome === 'shared') closePicker(); else if (r.outcome !== 'cancelled') copy(); }); else copy();
    });
  }
  // pickBill(ref, detail, btn): ref = { sitting, number, title }. Resolves to the picker element, or
  // to 'direct' when the bill has one card only (no lenses) and it was shared straight away.
  function pickBill(ref, detail, btn) {
    ref = ref || {};
    var el = pickerShell('Share ' + (clean(ref.number) || 'this bill') + ' as an image');
    pickerMsg(el, 'Getting the bill…');
    return payloadFor(ref, detail).then(function (payload) {
      if (!el.parentNode) return null;
      if (!payload) { pickerMsg(el, 'There is no picture card for this bill yet, because it has no sourced list of what is in it and no summary, vote or topic on file. You can share its link.', ref); return el; }
      var choices = billChoices(payload);
      if (choices.length === 1) { closePicker(); return share(billRecord(payload, ''), btn).then(function () { return 'direct'; }); }
      var body = el.querySelector('[data-bc="body"]');
      body.innerHTML = '<p style="margin:.2rem 0 .7rem;color:#9fb4d4;font-size:13px;">Pick a card. Each one shows only its own topics.</p><div data-bc="list" style="display:flex;flex-direction:column;gap:8px;"></div>';
      var list = body.querySelector('[data-bc="list"]');
      choices.forEach(function (c, i) {
        var b = document.createElement('button');
        b.type = 'button'; b.setAttribute('data-bc-choice', c.id);
        b.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:48px;padding:8px 14px;border-radius:12px;text-align:left;cursor:pointer;color:#eef3fc;font:700 15px/1.2 Inter,Arial,sans-serif;' +
          (i === 0 ? 'border:1px solid #f5c842;background:rgba(245,200,66,.12);' : 'border:1px solid rgba(159,180,212,.3);background:rgba(159,180,212,.08);');
        var a = document.createElement('span'); a.textContent = c.label;
        var n = document.createElement('span'); n.textContent = c.note; n.style.cssText = 'font:600 12px/1 Inter,Arial,sans-serif;color:#9fb4d4;white-space:nowrap;';
        b.appendChild(a); b.appendChild(n);
        b.addEventListener('click', function () {
          if (b.getAttribute('aria-busy') === 'true') return;
          var rec = billRecord(payload, c.id);
          n.textContent = 'Making image…';
          share(rec, b).then(function (o) { n.textContent = c.note; if (o === 'shared' || o === 'sheet') closePicker(); });
        });
        list.appendChild(b);
      });
      return el;
    }, function () { if (el.parentNode) pickerMsg(el, 'Could not get this bill right now. Try again in a moment.', ref); return el; });
  }

  // ── the topic picker: "Short card" or "Full list" ───────────────────────────────────────────
  // pickTopic(key, btn, opts): reads the same bills and lines the /i/ page lists (PDXIssueFile.topicShareData).
  // A topic with up to four bills has one card, so it is shared straight away; with none there is no card,
  // and the link is copied instead. opts.offerLink (the issue-page SHARE jump) also puts a Copy link
  // choice on the sheet, and shows that choice even when there is only one card.
  function topicRecord(data, mode) { return normalize('topic', Object.assign({}, data, { mode: mode })); }
  function topicPageUrl(key) {
    var A = window.PDXIssueProfile;
    try { if (A && typeof A.url === 'function') { var u = A.url(key); if (u) return u; } } catch (e) {}
    return 'https://' + SITE + '/i/' + String(key || '');
  }
  function copyTopicLink(key, noteEl) {
    var url = topicPageUrl(key);
    function done(ok) {
      if (noteEl) noteEl.textContent = ok ? '✓ Copied' : url;
      try { if (window._showToast) window._showToast(ok ? 'Link copied — it opens this issue file ✓' : url); } catch (e) {}
    }
    try {
      var c = navigator && navigator.clipboard;
      if (c && typeof c.writeText === 'function') {
        c.writeText(url).then(function () { done(true); }, function () { done(false); });
        return;
      }
    } catch (e) {}
    done(false);
  }
  function choiceBtn(label, note, primary, onClick) {
    var b = document.createElement('button');
    b.type = 'button';
    b.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;min-height:48px;padding:8px 14px;border-radius:12px;text-align:left;cursor:pointer;color:#eef3fc;font:700 15px/1.2 Inter,Arial,sans-serif;' +
      (primary ? 'border:1px solid #f5c842;background:rgba(245,200,66,.12);' : 'border:1px solid rgba(159,180,212,.3);background:rgba(159,180,212,.08);');
    var a = document.createElement('span'); a.textContent = label;
    var nn = document.createElement('span'); nn.textContent = note; nn.style.cssText = 'font:600 12px/1 Inter,Arial,sans-serif;color:#9fb4d4;white-space:nowrap;';
    b.appendChild(a); b.appendChild(nn);
    b.addEventListener('click', function () { onClick(b, nn); });
    return b;
  }
  function addCopyLinkChoice(list, key) {
    list.appendChild(choiceBtn('Copy link', 'The page address', false, function (b, nn) {
      if (b.getAttribute('aria-busy') === 'true') return;
      copyTopicLink(key, nn);
    }));
  }
  function pickTopic(key, btn, opts) {
    opts = opts || {};
    var offerLink = !!opts.offerLink;
    var el = pickerShell(offerLink ? 'Share this topic' : 'Share this topic as an image');
    pickerMsg(el, 'Getting the bills…');
    var F = window.PDXIssueFile;
    if (!F || typeof F.topicShareData !== 'function') { pickerMsg(el, 'Could not get this topic right now. Try again in a moment.'); return Promise.resolve(el); }
    return new Promise(function (res) { F.topicShareData(key, res); }).then(function (data) {
      if (!el.parentNode) return null;
      if (!data) { pickerMsg(el, 'Could not get this topic right now. Try again in a moment.'); return el; }
      var n = (data.rows || []).length;
      if (!n) {
        var empty = el.querySelector('[data-bc="body"]');
        empty.innerHTML = '<p style="margin:.4rem 0 .8rem;color:#9fb4d4;font-size:13px;"></p><div data-bc="list" style="display:flex;flex-direction:column;gap:8px;"></div>';
        empty.querySelector('p').textContent = 'No bills are on file for this topic yet, so there is no picture card. You can copy the link instead.';
        addCopyLinkChoice(empty.querySelector('[data-bc="list"]'), key);
        copyTopicLink(key, null);
        return el;
      }
      if (n <= 4 && !offerLink) { closePicker(); return share(topicRecord(data, 'full'), btn).then(function () { return 'direct'; }); }
      var choices = n <= 4
        ? [{ id: 'full', label: 'Share image', note: n === 1 ? '1 bill on file' : 'All ' + n + ' bills' }]
        : [
            { id: 'short', label: 'Short card', note: 'Top bills, then “+N more”' },
            { id: 'full', label: 'Full list', note: 'All ' + n + ' bills, taller image' }
          ];
      var body = el.querySelector('[data-bc="body"]');
      body.innerHTML = '<p style="margin:.2rem 0 .7rem;color:#9fb4d4;font-size:13px;">' + (n <= 4 ? 'Share a picture of the bills on this topic, or copy the link.' : 'Pick a card. Both split the bills into Supports and Opposes.') + '</p><div data-bc="list" style="display:flex;flex-direction:column;gap:8px;"></div>';
      var list = body.querySelector('[data-bc="list"]');
      choices.forEach(function (c, i) {
        list.appendChild(choiceBtn(c.label, c.note, i === 0, function (b, nn) {
          if (b.getAttribute('aria-busy') === 'true') return;
          nn.textContent = 'Making image…';
          share(topicRecord(data, c.id), b).then(function (o) { nn.textContent = c.note; if (o === 'shared' || o === 'sheet') closePicker(); });
        }));
      });
      addCopyLinkChoice(list, key);
      return el;
    }, function () { if (el.parentNode) pickerMsg(el, 'Could not get this topic right now. Try again in a moment.'); return el; });
  }

  window.PDXShareRecordImage = {
    W: W, H: H, MAX_H: MAX_H, LENS_MAX_H: LENS_MAX_H,
    findLinkedVote: findLinkedVote,
    topicVotes: topicVotes,
    lensesOf: lensesOf,
    withLenses: withLenses,
    billPayloadFromDetail: billPayloadFromDetail,
    standsFromDoc: standsFromDoc,
    standsFromDetail: standsFromDetail,
    _clipSentence: clipSentence,
    _firstSentence: firstSentence,
    applyBillDoc: applyBillDoc,
    billChoices: billChoices,
    billRecord: billRecord,
    payloadFor: payloadFor,
    pickBill: pickBill,
    pickTopic: pickTopic,
    topicRecord: topicRecord,
    sheetClearance: sheetClearance,
    normalize: normalize,
    fromVrItem: fromVrItem,
    fromStateVote: fromStateVote,
    fromStance: fromStance,
    fromBill: fromBill,
    fromTopic: fromTopic,
    plan: plan,
    render: render,
    toBlob: toBlob,
    offerBlob: offerBlob,
    _needsTabFallback: needsTabFallback,
    _download: download,
    share: share,
    caption: caption,
    fileName: fileName,
    _wrap: wrap,
    _dayText: dayText,
    _avatarSrc: avatarSrc
  };
})();
