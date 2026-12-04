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

  var W = 1080, H = 1350, PAD = 72;
  var SITE = 'politidex.fyi';
  var BG_TOP = '#0b1424', BG_BOT = '#101f3a';
  var INK = '#f1f5fb', INK2 = '#c3d4ec', INK3 = '#8ea4c6';
  var GOLD = '#f5c842';
  var SLATE = '#94a3b8';
  var PANEL = 'rgba(255,255,255,0.05)', PANEL_LINE = 'rgba(159,180,212,0.22)';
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
  function personFor(rec) {
    var p = profileOf(rec.pid);
    var name = clean(rec.name || p.name || p.fullName || p.displayName || '');
    var office = clean(rec.office || p.office || p.title || '');
    var bits = [];
    if (p.party && /^[A-Z]$/.test(String(p.party))) bits.push(p.party);
    if (p.state && office.indexOf(String(p.state)) < 0) bits.push(String(p.state));
    var sub = office + (bits.length ? (office ? ' · ' : '') + bits.join('-') : '');
    return { name: name || 'Unknown official', office: sub };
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
    cite.push('via Open States');
    var w = str(it.voteWord || it.vote).trim();
    return {
      kind: 'state_vote', pid: str(pid || it.pid), evType: 'vote',
      eyebrow: 'State legislature vote' + (it.chamberLabel ? ' · ' + clean(it.chamberLabel) : ''),
      ident: clean(it.bill), title: clean(it.title),
      vote: w ? w.toUpperCase() : 'VOTE',
      question: clean(it.motion), result: res, date: date, issueKey: '',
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
  function fromStance(s, pid, extra) {
    s = s || {};
    extra = extra || {};
    var src = s.source || {};
    var label = clean(src.label).replace(/^Source:\s*/i, '');
    var host = hostOf(src.url);
    var date = dayText(s.date || s.statedOn || s.publishedAt || (s.pipeline && (s.pipeline.date || s.pipeline.publishedAt)) || '');
    var cite = [];
    if (label) cite.push(label);
    if (date) cite.push(date);
    if (host && label.toLowerCase().indexOf(host) < 0) cite.push(host);
    var t = evTypeOf(s);
    return {
      kind: 'stance', pid: str(pid || s.pid), evType: t,
      eyebrow: 'Stated position' + (clean(s.topic) ? ' · ' + clean(s.topic) : ''),
      stance: STANCE_WORD[str(s.issueStance || s.pos).toLowerCase()] || '',
      text: clean(s.text), evidence: clean(s.evidence), date: date,
      issueKey: str(s.issueKey),
      name: extra.name || '', office: extra.office || '',
      citation: cite.join(' · ') || 'Source on the PolitiDex profile',
      sourceUrl: str(src.url)
    };
  }

  function normalize(kind, data, pid, extra) {
    if (kind === 'vote') return fromVrItem(data, pid);
    if (kind === 'state_vote') return fromStateVote(data, pid);
    if (kind === 'stance') return fromStance(data, pid, extra);
    return null;
  }

  function familyColor(issueKey) {
    try {
      var C = window.PDXIssueColors;
      if (issueKey && C && typeof C.getIssueColor === 'function') {
        var t = C.getIssueColor(issueKey);
        if (t && t.mapped && t.color) return { color: t.color, label: t.label || '' };
      }
    } catch (e) {}
    return { color: SLATE, label: '' };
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
  // browser. Returns { ops, texts, family }.
  function plan(rec, measure, opts) {
    opts = opts || {};
    var who = personFor(rec);
    var fam = familyColor(rec.issueKey);
    var ops = [], texts = [];
    var innerW = W - PAD * 2;
    function text(t, x, y, font, color, align) {
      if (!t) return;
      ops.push({ op: 'text', t: t, x: x, y: y, font: font, color: color, align: align || 'left' });
      texts.push(t);
    }
    function lines(t, x, y, font, color, lh, maxW, maxLines) {
      var r = wrap(measure, t, font, maxW, maxLines);
      r.lines.forEach(function (ln, i) { text(ln, x, y + i * lh, font, color); });
      return y + r.lines.length * lh;
    }

    // Header: brand + evidence-type label.
    text('POLITIDEX', PAD, 112, '700 46px ' + COND, GOLD);
    var ev = rec.evType ? EV_LABEL[rec.evType] : '';
    if (ev) {
      var evFont = '700 30px ' + COND;
      var evW = measure(ev, evFont) + 44;
      ops.push({ op: 'pill', x: W - PAD - evW, y: 72, w: evW, h: 54, fill: 'rgba(159,180,212,0.12)', line: 'rgba(159,180,212,0.35)' });
      text(ev, W - PAD - evW / 2, 110, evFont, INK2, 'center');
    }

    // Person.
    var AV = 150, avX = PAD, avY = 150;
    ops.push({ op: 'avatar', x: avX, y: avY, size: AV, initials: initialsOf(who.name), ring: fam.color });
    var nx = avX + AV + 36, nw = W - PAD - nx;
    var ny = lines(who.name, nx, avY + 62, '700 64px ' + COND, INK, 66, nw, 2);
    lines(who.office, nx, ny + 4, '500 32px ' + SANS, INK3, 40, nw, 2);

    var y = avY + AV + 48;
    // Family-colour rule + eyebrow.
    ops.push({ op: 'rect', x: PAD, y: y, w: 120, h: 8, fill: fam.color });
    y += 52;
    y = lines(String(rec.eyebrow || '').toUpperCase(), PAD, y, '700 34px ' + COND, fam.color === SLATE ? INK2 : fam.color, 40, innerW, 2);
    y += 18;

    // Space reserved at the bottom for the source block and the footer.
    var FOOT_TOP = H - 280;

    if (rec.kind === 'vote' || rec.kind === 'state_vote') {
      if (rec.ident) { y = lines(rec.ident, PAD, y + 52, '700 72px ' + COND, INK, 76, innerW, 1); y += 2; }
      var titleFont = '600 40px ' + SANS;
      y = lines(rec.title || '(No title on file)', PAD, y + 30, titleFont, INK, 50, innerW, 4);
      y += 18;
      // The vote, neutral: slate panel, white word. No green, no red.
      var vFont = '700 64px ' + COND;
      var lead = 'VOTED ';
      var voteLine = (/^(DID NOT VOTE|PRESENT|NOT VOTING|ABSENT|EXCUSED)/.test(rec.vote) ? '' : lead) + rec.vote;
      var vW = Math.min(innerW, measure(voteLine, vFont) + 64);
      ops.push({ op: 'pill', x: PAD, y: y, w: vW, h: 96, fill: PANEL, line: PANEL_LINE, r: 18 });
      text(voteLine, PAD + 32, y + 70, vFont, INK);
      if (rec.date) text(rec.date, W - PAD, y + 64, '600 36px ' + SANS, INK2, 'right');
      y += 96 + 40;
      var meta = [];
      if (rec.question) meta.push('Question: ' + rec.question);
      if (rec.result) meta.push('Result: ' + rec.result);
      meta.forEach(function (m) {
        if (y + 44 > FOOT_TOP - 8) return;
        y = lines(m, PAD, y + 4, '500 32px ' + SANS, INK2, 42, innerW, 2) + 8;
      });
      if (rec.note && y + 40 <= FOOT_TOP - 8) lines(rec.note, PAD, y + 8, 'italic 500 28px ' + SANS, INK3, 36, innerW, 1);
    } else {
      if (rec.stance) {
        var sFont = '700 40px ' + COND;
        var sW = measure(rec.stance, sFont) + 48;
        ops.push({ op: 'pill', x: PAD, y: y + 8, w: sW, h: 64, fill: PANEL, line: PANEL_LINE, r: 32 });
        text(rec.stance, PAD + sW / 2, y + 54, sFont, INK, 'center');
        y += 64 + 30;
      }
      // Quote mark + text. Sized down until it fits the space above the source.
      var room = FOOT_TOP - 30 - y - (rec.evidence ? 110 : 0);
      var sizes = [50, 44, 40, 36, 32];
      var chosen = null;
      for (var si = 0; si < sizes.length; si++) {
        var f = '500 ' + sizes[si] + 'px ' + SANS, lh = Math.round(sizes[si] * 1.32);
        var maxL = Math.max(1, Math.floor(room / lh));
        var r = wrap(measure, rec.text, f, innerW - 40, maxL);
        chosen = { f: f, lh: lh, maxL: maxL };
        if (!r.clipped) break;
      }
      ops.push({ op: 'rect', x: PAD, y: y + 10, w: 6, h: 0, fill: fam.color, grow: true });
      var startY = y;
      y = lines(rec.text || '', PAD + 34, y + chosen.lh - 6, chosen.f, INK, chosen.lh, innerW - 40, chosen.maxL);
      // grow the bar to the text block height
      for (var oi = ops.length - 1; oi >= 0; oi--) { if (ops[oi].grow) { ops[oi].h = y - startY - 4; delete ops[oi].grow; break; } }
      if (rec.evidence && y + 60 < FOOT_TOP - 20) {
        y = lines('Record: ' + rec.evidence, PAD, y + 50, '500 30px ' + SANS, INK2, 40, innerW, 2);
      }
    }

    // Source block.
    var sy = FOOT_TOP;
    ops.push({ op: 'rect', x: PAD, y: sy, w: innerW, h: 2, fill: PANEL_LINE });
    text('SOURCE', PAD, sy + 50, '700 28px ' + COND, INK3);
    lines(rec.citation, PAD, sy + 90, '500 30px ' + SANS, INK, 38, innerW, 3);

    // Footer: brand + typeable address. The address is the link that survives.
    ops.push({ op: 'rect', x: 0, y: H - 100, w: W, h: 100, fill: 'rgba(0,0,0,0.28)' });
    text(slugUrl(rec.pid), PAD, H - 36, '700 40px ' + SANS, INK);
    text('Check the record yourself', W - PAD, H - 38, '500 28px ' + SANS, INK3, 'right');
    return { ops: ops, texts: texts, family: fam, person: who };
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
        Promise.all([document.fonts.load('700 46px "Barlow Condensed"'), document.fonts.load('500 32px Barlow'), document.fonts.load('700 32px Barlow'), document.fonts.load('600 32px Barlow')]),
        new Promise(function (r) { setTimeout(r, 1200); })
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
  function paint(canvas, p, img) {
    var ctx = canvas.getContext('2d');
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, BG_TOP); g.addColorStop(1, BG_BOT);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.textBaseline = 'alphabetic';
    p.ops.forEach(function (o) {
      if (o.op === 'rect') { ctx.fillStyle = o.fill; ctx.fillRect(o.x, o.y, o.w, o.h); }
      else if (o.op === 'pill') {
        roundRect(ctx, o.x, o.y, o.w, o.h, o.r != null ? o.r : o.h / 2);
        ctx.fillStyle = o.fill; ctx.fill();
        if (o.line) { ctx.strokeStyle = o.line; ctx.lineWidth = 2; ctx.stroke(); }
      } else if (o.op === 'text') {
        ctx.font = o.font; ctx.fillStyle = o.color; ctx.textAlign = o.align;
        ctx.fillText(o.t, o.x, o.y);
      } else if (o.op === 'avatar') {
        var r = o.size / 2, cx = o.x + r, cy = o.y + r;
        ctx.save();
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.closePath();
        ctx.fillStyle = '#1b2d4f'; ctx.fill(); ctx.clip();
        if (img) {
          var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
          var s = Math.max(o.size / iw, o.size / ih);
          ctx.drawImage(img, cx - iw * s / 2, cy - ih * s / 2.6, iw * s, ih * s);
        } else {
          ctx.font = '700 64px ' + COND; ctx.fillStyle = INK2; ctx.textAlign = 'center';
          ctx.fillText(o.initials, cx, cy + 22);
        }
        ctx.restore();
        ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, Math.PI * 2);
        ctx.strokeStyle = o.ring || SLATE; ctx.lineWidth = 6; ctx.stroke();
      }
    });
    ctx.textAlign = 'left';
  }

  function render(rec) {
    var canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    if (!ctx) return Promise.reject(new Error('no canvas'));
    return Promise.all([fontsReady(), loadImage(avatarSrc(rec.pid))]).then(function (r) {
      var measure = function (t, f) { ctx.font = f; return ctx.measureText(t).width; };
      var p = plan(rec, measure);
      paint(canvas, p, r[1]);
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
    var base = [rec.pid, rec.ident || rec.kind, rec.date].filter(Boolean).join('-');
    return 'politidex-' + base.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 80) + '.png';
  }
  function caption(rec) {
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
    W: W, H: H,
    normalize: normalize,
    fromVrItem: fromVrItem,
    fromStateVote: fromStateVote,
    fromStance: fromStance,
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
