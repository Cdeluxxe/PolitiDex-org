/* ═══════════════════════════════════════════════════════════════════════════
   profile-coverage-note.js — "how much record is this reading built on?"
   ────────────────────────────────────────────────────────────────────────────
   One small line under the letterhead of a person's file:

     Based on 42 recorded votes across 9 topics and 6 stated positions.

   It is a sample size. Someone with 3 votes on file and someone with 300 can both
   wear the same read, and a reader cannot tell which one is solid and which is
   still filling in. This line says so, in plain words, and nothing else.

   WHAT IT IS NOT.
     · NOT a grade, a tier, a colour or a verdict. Counts only, and a short
       "too few to show a pattern yet" when there are one or two votes (the same
       floor the Official Record's own entry line uses).
     · NOT a percentage, a ratio or an estimate. No denominator, nothing guessed.
     · NOT a second engine. Nothing is scored here and no grade, floor or read
       moves because of it. It reads what the page already holds.

   WHERE THE NUMBERS COME FROM (all already on the page, no new request):
     recorded votes   unique roll calls in PDXVotingRecord.memberRecords(pid)
                      (kind 'vote'), plus the repeat votes the record holds out
                      (memberRepeats). One roll call is one vote, however many
                      topics or bills it carries.
                      THE PROFILE LOADS THE FIRST 100 RECORDS (?pageSize=100), so
                      for a longer record memberRecords is only the newest page.
                      The same response carries the true total (summary.votes,
                      hasMore); this reads it from the memoised fetchMember call
                      the Voting Record section already made (same query, no new
                      request) and prints THAT number, not the page size.
     topics           unique issue keys those votes are mapped to. A topic listed
                      twice on one bill, or on two votes, counts once. Only
                      counted when the whole record is in hand: with more than
                      one page there is no topic total without new backend work,
                      so the line leaves the topic clause out rather than count
                      a page and call it the record.
     stated positions PDXConsistency.profileCounts(pid).stated — the same "N Stated"
                      the rest of the profile prints — else PDXWordAction.statedCount.

   WHEN IT STAYS QUIET.
     · The roll-call record has not landed yet (memberRecords is null): nothing is
       drawn, because "no votes" must never be said about a fetch that is still in
       flight. It fills in on the same warm events every other cold-start figure
       on the profile uses.
     · Executive-lane files (their record is acts, not votes): the executive
       record prints its own volume line.
     · No votes and no stated positions AND a reviewed "Documentation status"
       note exists: that note already says why the file is empty.

   API: window.PDXCoverageNote
     countRecord(records, repeats) → { votes, topics }   (pure)
     read(pid, p)  → { answered, exec, votes, topics, statements, emptyNoted }
     text(c)       → the sentence, or ''
     html(pid, p)  → one <p>, or ''
     mount(pid, p) → host <div> that repaints when the record lands
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXCoverageNote) return;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : (many || one + 's')); }

  // ── one roll call, one key ─────────────────────────────────────────────────
  function rollKey(it, idx) {
    if (it.rollcallId != null && it.rollcallId !== '') return 'r:' + it.rollcallId;
    if (it.congress != null && it.rollNumber != null) {
      return 'c:' + [it.congress, it.chamber || '', it.session == null ? '' : it.session, it.rollNumber].join('|');
    }
    if (it.measureId != null && it.measureId !== '') {
      return 'm:' + [it.measureId, it.date || '', it.action || ''].join('|');
    }
    var n = String(it.number || it.title || '').trim().toLowerCase();
    if (n) return 'n:' + [n, it.date || '', it.action || ''].join('|');
    return 'x:' + idx; // nothing to identify it by: count it once, never twice
  }

  // Pure. Unique roll calls, and the unique topics those votes are mapped to.
  function countRecord(records, repeats) {
    var seen = {}, topics = {}, votes = 0, nTopics = 0, idx = 0;
    function take(list) {
      if (!Array.isArray(list)) return;
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        idx++;
        if (!it || it.kind !== 'vote') continue;
        var k = rollKey(it, idx);
        if (seen[k]) continue;
        seen[k] = 1;
        votes++;
        var iss = Array.isArray(it.issues) ? it.issues : [];
        for (var j = 0; j < iss.length; j++) {
          var key = iss[j] && iss[j].issueKey;
          if (key && !topics[key]) { topics[key] = 1; nTopics++; }
        }
      }
    }
    take(records);
    take(repeats);
    return { votes: votes, topics: nTopics };
  }

  function isExec(pid) {
    try {
      var C = window.PDXConsistency;
      return !!(C && C.execActions && typeof C.execActions.eligible === 'function' && C.execActions.eligible(pid));
    } catch (e) { return false; }
  }
  function statedOf(pid, p) {
    try {
      var C = window.PDXConsistency;
      if (C && typeof C.profileCounts === 'function') {
        var pc = C.profileCounts(pid, p);
        if (pc && typeof pc.stated === 'number') return Math.max(0, Math.round(pc.stated));
      }
    } catch (e) {}
    try {
      var W = window.PDXWordAction;
      if (W && typeof W.statedCount === 'function') return Math.max(0, Math.round(W.statedCount(pid) || 0));
    } catch (e) {}
    return 0;
  }
  function emptyNoted(pid) {
    try {
      var FX = window.PDXFormalIndex;
      return !!(FX && typeof FX.emptyNote === 'function' && FX.emptyNote(pid));
    } catch (e) { return false; }
  }

  // ── the true size of a record longer than one page ─────────────────────────
  // TOT[pid] = { state: 'pending' | 'done', more: bool, votes: n }.
  // Started the first time a member's record has landed; the promise is the same
  // memoised one the Voting Record section holds (same pid, same ?pageSize=100),
  // so it costs no request. If it fails, the record in hand is all there is (the
  // offline pack is the whole record) and is counted as it stands.
  var TOT = {};
  var BASE_OPTS = { pageSize: 1000 };
  function announce(pid) {
    try {
      if (typeof window.dispatchEvent === 'function' && typeof window.CustomEvent === 'function') {
        window.dispatchEvent(new window.CustomEvent('pdx-coverage-note-ready', { detail: { pid: String(pid) } }));
      }
    } catch (e) {}
  }
  function startTotals(pid) {
    var VR = window.PDXVotingRecord;
    var rec = TOT[pid] = { state: 'pending', more: false, votes: 0 };
    function done(data) {
      try {
        if (data && data.hasMore === true) {
          rec.more = true;
          rec.votes = Math.max(0, Math.round(Number(data.summary && data.summary.votes) || 0));
        }
      } catch (e) {}
      rec.state = 'done';
      announce(pid);
    }
    try {
      if (!VR || typeof VR.fetchMember !== 'function') { done(null); return; }
      var pr = VR.fetchMember(pid, BASE_OPTS);
      if (pr && typeof pr.then === 'function') pr.then(done, function () { done(null); });
      else done(null);
    } catch (e) { done(null); }
  }

  function read(pid, p) {
    var out = { answered: false, exec: false, votes: 0, topics: 0, statements: 0, emptyNoted: false, partial: false };
    if (!pid) return out;
    var VR = window.PDXVotingRecord;
    var recs = null, reps = [];
    try {
      recs = (VR && typeof VR.memberRecords === 'function') ? VR.memberRecords(pid) : null;
      reps = (VR && typeof VR.memberRepeats === 'function') ? (VR.memberRepeats(pid) || []) : [];
    } catch (e) { recs = null; }
    if (!Array.isArray(recs)) return out;
    var tot = TOT[pid];
    if (!tot) startTotals(pid);
    tot = TOT[pid];
    if (!tot || tot.state !== 'done') return out; // still finding out how long the record is
    var c = countRecord(recs, reps);
    out.votes = c.votes;
    out.topics = c.topics;
    if (tot.more) {
      // More than one page: the page's own topic count would be a partial one.
      if (!(tot.votes > 0)) return out; // cannot say how many: say nothing
      out.partial = true;
      out.votes = Math.max(tot.votes, c.votes);
      out.topics = null;
    }
    out.answered = true;
    out.exec = isExec(pid);
    out.statements = statedOf(pid, p);
    out.emptyNoted = emptyNoted(pid);
    return out;
  }

  // The sentence. Plain words, counts only, singular where it is 1.
  function text(c) {
    if (!c || !c.answered || c.exec) return '';
    var v = c.votes, t = c.topics, s = c.statements;
    var votePart = plural(v, 'recorded vote') + (t && t > 0 ? (t === 1 ? ' on 1 topic' : ' across ' + t + ' topics') : '');
    var stmtPart = plural(s, 'stated position');
    if (v > 0 && s > 0) {
      return 'Based on ' + votePart + ' and ' + stmtPart + '.' + (v <= 2 ? ' Too few votes to show a pattern yet.' : '');
    }
    if (v > 0) {
      return 'Based on ' + votePart + '. No stated positions on file yet.' + (v <= 2 ? ' Too few votes to show a pattern yet.' : '');
    }
    if (s > 0) return 'Based on ' + stmtPart + '. No recorded votes on file yet.';
    if (c.emptyNoted) return '';
    return 'Not enough on file yet: no recorded votes or stated positions.';
  }

  var TIP = 'How much record this page is built on. Recorded votes are counted once per roll call, ' +
    'and topics once each. A stated position is something they said publicly on a topic, with a source. ' +
    'This is a count of what we hold, not a score.';

  function ensureStyles() {
    try {
      if (!document.head || document.getElementById('pdx-covnote-css')) return;
      var css =
        '.pdxcn-host{margin:-0.8rem 0 1.2rem;}' +
        '.pdxcn-host:empty{display:none;margin:0;}' +
        '.pdxcn{font-family:"Barlow Condensed",sans-serif;font-weight:600;font-size:0.8rem;' +
          'letter-spacing:0.02em;line-height:1.45;color:#9fb4d4;margin:0;}' +
        '.pdxcn-ico{margin-right:0.3rem;}' +
        '.pdxcn-more{margin-left:0.4rem;color:#93b4e6;text-decoration:underline;' +
          'text-decoration-style:dotted;text-underline-offset:2px;white-space:nowrap;}' +
        '.pdxcn-more:hover,.pdxcn-more:focus-visible{color:#e8f0ff;}';
      var el = document.createElement('style');
      el.id = 'pdx-covnote-css';
      el.textContent = css;
      document.head.appendChild(el);
    } catch (e) {}
  }

  function html(pid, p) {
    try {
      var c = read(pid, p);
      var t = text(c);
      if (!t) return '';
      ensureStyles();
      return '<p class="pdxcn" data-pdxcn-note="' + esc(String(pid)) + '" title="' + esc(TIP) + '">' +
        '<span class="pdxcn-ico" aria-hidden="true">🗂️</span><span class="pdxcn-t">' + esc(t) + '</span>' +
        '<a class="pdxcn-more" href="/about#how-we-score">What this means</a></p>';
    } catch (e) { return ''; }
  }

  var _seq = 0;
  function bind(uid, pid, p) {
    if (!window.addEventListener) return;
    var handler = function (ev) {
      var host = null;
      try { host = document.querySelector('[data-pdxcn="' + uid + '"]'); } catch (e) { host = null; }
      if (!host) {
        window.removeEventListener('pdx-consistency-warm', handler);
        window.removeEventListener('pdx-record-noted', handler);
        window.removeEventListener('pdx-coverage-note-ready', handler);
        return;
      }
      var d = ev && ev.detail;
      if (d && d.pid && String(d.pid) !== String(pid) && String(d.canon || '') !== String(pid)) return;
      try { host.innerHTML = html(pid, p); } catch (e) {}
    };
    window.addEventListener('pdx-consistency-warm', handler);
    window.addEventListener('pdx-record-noted', handler);
    window.addEventListener('pdx-coverage-note-ready', handler);
    // The record (or the length check) can finish between mount and this bind,
    // and its event is then missed. Paint once now so a fast answer is not lost.
    try { handler(null); } catch (e) {}
  }

  // Emitted on every profile, empty until the roll-call record lands (the
  // letterhead is built while it is still in flight). An empty host takes no room.
  function mount(pid, p) {
    try {
      var uid = ('cn-' + String(pid) + '-' + (++_seq)).replace(/[^A-Za-z0-9_-]/g, '');
      var inner = html(pid, p);
      try { setTimeout(function () { bind(uid, pid, p); }, 0); } catch (e) {}
      return '<div class="pdxcn-host" data-pdxcn="' + esc(uid) + '">' + inner + '</div>';
    } catch (e) { return ''; }
  }

  window.PDXCoverageNote = { countRecord: countRecord, read: read, text: text, html: html, mount: mount, TIP: TIP };
})();
