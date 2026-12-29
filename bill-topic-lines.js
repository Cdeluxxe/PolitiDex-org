/* ═══════════════════════════════════════════════════════════════════════════
   PolitiDex — the one plain line a bill has on a topic  ·  window.PDXBillTopicLines
   ────────────────────────────────────────────────────────────────────────────
   The issue drawer's bill list (issue-file.js) prints, under each bill, what that
   bill does on THIS topic. The rules for which sentence may be printed live in
   netlify/lib/bill-topic-line.ts (the /b/ page) and in bill-detail.js (the panel).
   The block below is a verbatim copy of the panel's `<topic-line>` block, so the
   drawer, the panel and the page can never disagree about a line.
   scripts/test-issue-drawer-bill-lines.mjs fails if this copy drifts from
   bill-detail.js, and runs it over every ledger provision.

   DISPLAY ONLY. Nothing here reads or writes a score, a mapping or a direction,
   and it composes no text: a line is a ledger provision's own plain sentence, or
   nothing. issue-file.js loads this file on demand, when a drawer lists bills.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXBillTopicLines) return;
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
  window.PDXBillTopicLines = { from: topicLinesFrom, unique: uniqueTopicItems };
})();
