/* ═══════════════════════════════════════════════════════════════════════════
   profile-locker.js — Evidence Locker items on the person profile
   ────────────────────────────────────────────────────────────────────────────
   The raw-ingest cron writes finished Evidence Locker items (clear position,
   confidence >= 0.8, campaign/official page) and /api/evidence-locker/items
   serves them, grouped by politician id, already in the SPOTLIGHT_DATA entry
   shape. The main Locker folds them in through spotlight-cards-data.js. The
   person document does not load that file, so until now a profile never saw
   them. This module is the person document's half of the same fold:

     · it fetches the endpoint ONCE,
     · folds each item into window.SPOTLIGHT_DATA under the profile id (never
       replacing a curated row with the same headline) — which is what
       _issueEvidenceMap already reads, so the Evidence tab, Connected Evidence,
       Key Issue Stances and In the Spotlight pick the items up with no change
       to how they read data,
     · and exposes the items per person and per issue so the two surfaces that
       do NOT read the evidence map — 🌳 All Issues by Topic (stance-tree.js)
       and ⚖️ Word vs Action (word-action.js) — can print them in their own line
       style.

   STRENGTH. Every item is read at one of three strengths (strengthOf):
     · strong  — a clear support/oppose at confidence >= 0.8 (or no confidence
                 given, which is every item the cron has written so far). The
                 behaviour above, unchanged.
     · weak    — a clear support/oppose at 0.3–0.79. Same line or card in each
                 surface, plus a "Weak signal" badge. NOT folded into
                 SPOTLIGHT_DATA, so it never reaches Key Issue Stances, In the
                 Spotlight, the Evidence banner counts or any score.
     · mention — below 0.3, or no clear position (mixed / "no clear position")
                 with an excerpt to show. A "Mentions this topic" line — excerpt,
                 link, attribution — marked as not a stance. Its generated
                 headline (which names a direction) is never printed.
   An item with no clear position and no excerpt has nothing to show and is
   dropped.

   PROMOTED STANCES. On an issue with no hand-curated stance, directional
   items (strong or weak, never mentions) fill the Stated stance slot with a
   "Said: Supports/Opposes" line marked pipeline-sourced: one weak item → a weak
   stance ("Weak signal"); one strong item or three weak items on that side → a
   stronger stance ("Stronger signal"). Shown in the top section's Said rows,
   All Issues by Topic, the Evidence tab and Word vs Action. A curated stance
   always wins and is never touched; an even split promotes nothing; display
   only (see promotedStance below). This line is the interim read until the
   server's promoted card for the issue lands (see NOT A SCORE INPUT below).

   WHERE THIS CONFLICTS. Each of those three Locker lines (Evidence tab card,
   topic-tree leaf, Word vs Action list) gains one short line when the voting
   record on the item's issue — or on a related issue, when its own has no
   one-way record — runs the other way from the item's position: "On [issue],
   their voting record runs against this statement." No record, or an agreeing one,
   prints nothing. See conflictOf below.

   PLEDGES. A Locker item (strong or weak) on the same issue as a tracked
   pledge that has no outcome yet is that pledge's connected evidence, and every
   surface says so where the pledge is (pledgeMatches below):
     · the pledge row in "What the record can't test yet" and in Word vs
       Action's gap list prints the excerpt, link and attribution in place of
       the "Open gap / no sourced outcome" copy. A weak-only match keeps a light
       gap note under the item, because a weak read is not a firm stance;
     · the pledge's row in the Promise Tracker gains the same line;
     · the item's line under its topic leaf names the pledge;
     · in the Evidence tab the item sits under the pledge in that issue's card
       (a weak one moves there out of the separate weaker-signals block);
     · in Word vs Action it is listed first, as evidence for the pledge.
   It is context: no pledge is resolved by it and nothing is counted.

   REVIEW FLAGS. An editor can mark an item reviewed, needs_edit or hidden
   (db/evidence-locker-review.json; the endpoint serves the flag as
   entry.review.status). A hidden item is dropped here as well as at the
   endpoint, so no surface on the profile can print it. A reviewed item's line
   carries a small "✓ Reviewed" note in every surface that prints the item.
   needs_edit changes nothing on the profile.

   If the open profile gained items, the file is repainted in place (same
   renderer, scroll position kept), the way the cold-open document merge does it.

   THE RULES
   · ADDITIVE ONLY. Curated content is never removed or reordered; a person the
     endpoint returns nothing for renders byte-for-byte as before, because every
     hook below returns '' when items(pid) is empty.
   · NOT A SCORE INPUT — HERE. An automated stance read is a public statement.
     Nothing in THIS file enters Word vs Action's arithmetic, the record
     pattern, or any count a percentage is built from. Scoring happens one step
     later, server-side: the raw-ingest cron promotes the same items with the
     same thresholds as promotedStance() into pdx_stated_positions, and
     stance-helpers.js merges those PROMOTED CARDS (provenance 'pipeline') into
     _resolveStanceList, where Word vs Action and the Alignment Tool count them
     like any documented position. Once a promoted card is on an issue,
     curatedOn() sees it and the display-only "Said:" line below stands down,
     so the issue never prints two stated lines.
   · FAILS CLOSED. A failed fetch, a 503, or a malformed body changes nothing.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXProfileLocker) return;

  var ENDPOINT = '/api/evidence-locker/items';
  var HEAD = '📂 From the Evidence Locker';
  var WA_NOTE = 'Public statements the Locker holds on issues they have taken a position on. ' +
    'Context only — they are not formal actions and are not part of the figure above, ' +
    'unless a claim names a measure their own formal record on the same issue answers.';
  var TREE_NOTE = 'Locker statements on issues not yet listed above.';
  var POS = { support: 'Supports', oppose: 'Opposes', mixed: 'Mixed' };
  var STRONG_MIN = 0.8, WEAK_MIN = 0.3;
  var WEAK_BADGE = 'Weak signal';
  var WEAK_TITLE = 'Limited evidence: the pipeline read this position at low confidence. It is not a firm stance.';
  var MENTION_LABEL = 'Mentions this topic';
  var MENTION_NOTE = 'not a stance';
  var EVD_HEAD = '📂 From the Evidence Locker: weaker signals';
  var EVD_NOTE = 'What the pipeline found that does not reach a firm stance. Weak signals are low-confidence reads; ' +
    'mentions only show the topic came up. Neither is counted anywhere on this profile.';

  var REVIEWED_LABEL = 'Reviewed';
  var REVIEWED_TITLE = 'A PolitiDex editor checked this item against its source.';

  var byPid = {};      // profile id → [entry]
  var loading = null;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function canon(pid) {
    var id = String(pid == null ? '' : pid);
    try { if (id && typeof window.PDXProfilePid === 'function') return String(window.PDXProfilePid(id) || id); } catch (e) {}
    return id;
  }
  // ── Readable-text gate for weaker signals and mentions ──────────────────
  // A page the pipeline fetched can be a PDF or other binary read as text, and
  // the excerpt it scored is then stream data ("stream x\u009c…endstream",
  // "/FlateDecode", "12 0 obj") or replacement glyphs, not words. This keeps
  // only clean readable text: PDF structure and control / replacement / private
  // characters are cut, and every word that is not a plausible word is dropped.
  // Where junk was cut, only runs of at least four consecutive clean words
  // survive, so no stray fragments of a stream are left behind. Returns '' when
  // nothing readable is left — the caller drops the item. Strong stances never
  // pass through here. Kept identical in profile-locker.js and
  // netlify/lib/evidence-locker-core.mjs.
  var RT_ALLOWED = /^[\p{L}\p{M}\p{N}_'’\-–.,\/&%$@:#+]+$/u;
  var RT_EDGE = /^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu;
  // Control, C1, replacement, BOM, zero-width, line-separator, private-use and
  // lone-surrogate code units, tested by number so no literal of them sits here.
  function rtBadUnit(c, next, prev) {
    if (c < 32) return c !== 9 && c !== 10 && c !== 13;
    if (c >= 0x7F && c <= 0x9F) return true;
    if (c === 0xFFFD || c === 0xFFFE || c === 0xFFFF || c === 0xFEFF) return true;
    if (c >= 0x200B && c <= 0x200F) return true;
    if (c === 0x2028 || c === 0x2029) return true;
    if (c >= 0xE000 && c <= 0xF8FF) return true;
    if (c >= 0xD800 && c <= 0xDBFF) return !(next >= 0xDC00 && next <= 0xDFFF);
    if (c >= 0xDC00 && c <= 0xDFFF) return !(prev >= 0xD800 && prev <= 0xDBFF);
    return false;
  }
  function rtStripBad(t) {
    var out = '';
    for (var i = 0; i < t.length; i++) {
      var c = t.charCodeAt(i);
      out += rtBadUnit(c, t.charCodeAt(i + 1), t.charCodeAt(i - 1)) ? ' ' : t.charAt(i);
    }
    return out;
  }
  function rtWordOk(w, cut) {
    if (/^(?:https?:\/\/|www\.)\S+$/i.test(w) && w.length <= 200) return true;
    var core = w.replace(RT_EDGE, '');
    if (!core) return w.length <= 3 && /^[—–\-&+=…"'“”‘’()]+$/.test(w);
    if (core.length > 30) return false;
    // In text that had junk cut out, a lone letter is a stream fragment.
    if (cut && core.length === 1 && /\p{L}/u.test(core) && !/^[aAI]$/.test(core)) return false;
    if (!RT_ALLOWED.test(core)) return false;
    var letters = core.match(/\p{L}/gu) || [];
    var ext = core.match(/[^\x00-\x7F]/g) || [];
    if (letters.length && ext.length * 2 > core.length && /[A-Za-z]/.test(core)) return false;
    // Bytes read as Latin-1 ("ÿØÿà", a lone "ÿ"): real words in Latin-script
    // languages always carry plain ASCII letters alongside their accents.
    if (/^[\u00A0-\u00FF]+$/.test(core)) return false;
    if (letters.length >= 6 && letters.length === core.length && !/[aeiouyAEIOUYÀ-ɏ]/.test(core)) return false;
    if ((core.match(/[a-z][A-Z]/g) || []).length > 1) return false;
    if ((core.match(/[A-Za-z]\d|\d[A-Za-z]/g) || []).length > 2) return false;
    return true;
  }
  function cleanReadableText(s) {
    var raw = String(s == null ? '' : s);
    if (!raw) return '';
    var t = rtStripBad(raw);
    // Two or more junk code units means the text was not clean to begin with.
    var cut = (t.match(/ /g) || []).length - (raw.match(/ /g) || []).length >= 2;
    var before = t;
    t = t
      .replace(/\bstream\b[\s\S]*?\bendstream\b/g, ' ')
      .replace(/<<[\s\S]*?>>/g, ' ')
      .replace(/%PDF-\d(?:\.\d)?|%%EOF/g, ' ')
      .replace(/\b\d+\s+\d+\s+(?:obj|R)\b/g, ' ')
      .replace(/\b(?:endobj|endstream|startxref|xref|trailer)\b/g, ' ')
      .replace(/(^|\s)\/[A-Za-z][A-Za-z0-9#]*/g, '$1 ');
    if (t !== before) cut = true;
    var words = t.split(/\s+/).filter(Boolean);
    if (!words.length) return '';
    var keep = words.map(function (w) { return rtWordOk(w, cut); });
    var dropped = cut || keep.some(function (k) { return !k; });
    var runs = [], cur = [];
    for (var i = 0; i <= words.length; i++) {
      if (i < words.length && keep[i]) { cur.push(words[i]); continue; }
      if (cur.length && (!dropped || cur.length >= 4)) runs.push(cur.join(' '));
      cur = [];
    }
    var out = runs.join(' … ').trim();
    var real = (out.match(/\p{L}{2,}/gu) || []).filter(function (x) { return /[aeiouyAEIOUYÀ-ɏ]/.test(x); });
    if (real.length < 2) return '';
    var lettersN = (out.match(/\p{L}/gu) || []).length;
    if (lettersN < out.replace(/\s/g, '').length * 0.5) return '';
    return out;
  }

  function hk(it) { return String((it && it.headline) || '').toLowerCase().replace(/\s+/g, ' ').trim(); }

  // 'strong' | 'weak' | 'mention' | null (nothing to show).
  function strengthOf(it) {
    var pl = (it && it.pipeline) || {};
    var clear = pl.position === 'support' || pl.position === 'oppose';
    var c = (typeof pl.confidence === 'number' && isFinite(pl.confidence)) ? pl.confidence : null;
    if (clear && (c === null || c >= STRONG_MIN)) return 'strong';
    if (clear && c >= WEAK_MIN) return 'weak';
    return String(pl.excerpt || '').trim() ? 'mention' : null;
  }
  function isStrong(it) { return strengthOf(it) === 'strong'; }
  // Identity within a person's list. A strong item keeps the headline key it
  // always had; a weaker one is keyed by its link and issue, because a
  // mention's generated headline names a direction it does not have and could
  // collide with a real stance's.
  // (One entry per Locker item: generated headlines repeat across different
  // pages, so keying strong items by headline folded many items into one and
  // the profile counted fewer items than the stance label and the issue drawer.)
  function ik(it) {
    return 'u:' + String((it.source && it.source.url) || '') + '|' + String(it.issueKey || '');
  }
  function reviewOf(it) {
    var r = it && (it.review || (it.pipeline && it.pipeline.review));
    var st = r && r.status;
    return (st === 'reviewed' || st === 'needs_edit' || st === 'hidden') ? st : '';
  }
  function isHidden(it) { return reviewOf(it) === 'hidden'; }
  // The small note a manually reviewed item carries; '' for anything else.
  function reviewedHtml(it) {
    if (reviewOf(it) !== 'reviewed') return '';
    return ' <span class="pdx-locker-reviewed" data-pdx-locker-reviewed="1" title="' + esc(REVIEWED_TITLE) + '" ' +
      'style="display:inline-block;margin-left:0.3rem;padding:0 0.35rem;border:1px solid rgba(110,231,183,0.45);' +
      'border-radius:0.6rem;font-size:0.62rem;font-weight:700;letter-spacing:0.02em;color:#6ee7b7;vertical-align:1px;">' +
      '✓ ' + esc(REVIEWED_LABEL) + '</span>';
  }
  function isEntry(it) {
    return !!(it && it.headline && it.issueKey && it.source && /^https?:\/\//.test(String(it.source.url || '')));
  }

  // A weak signal or mention shows only clean readable text: its excerpt is
  // cleaned, and the item is dropped (null) when nothing readable is left. A
  // strong item is returned exactly as served.
  function readableWeaker(it) {
    if (strengthOf(it) === 'strong') return it;
    var pl = it.pipeline || {};
    var raw = String(pl.excerpt || '');
    if (!raw.trim()) return it;
    var clean = cleanReadableText(raw);
    if (!clean) return null;
    if (clean === raw) return it;
    var copy = {};
    Object.keys(it).forEach(function (k) { copy[k] = it[k]; });
    var pc = {};
    Object.keys(pl).forEach(function (k) { pc[k] = pl[k]; });
    pc.excerpt = clean;
    copy.pipeline = pc;
    return strengthOf(copy) ? copy : null;
  }

  function pushUnique(list, it, key) {
    key = key || hk;
    var h = key(it);
    for (var i = 0; i < list.length; i++) if (key(list[i]) === h) return false;
    list.push(it);
    return true;
  }

  // Fold one endpoint body. Returns how many new items landed, and the ids
  // that gained any.
  function ingest(body) {
    var out = { added: 0, pids: [] };
    var items = body && body.items;
    if (!items || typeof items !== 'object') return out;
    var SD = (window.SPOTLIGHT_DATA = window.SPOTLIGHT_DATA || {});
    Object.keys(items).forEach(function (raw) {
      var arr = items[raw];
      if (!Array.isArray(arr)) return;
      var id = canon(raw);
      var keys = (id && id !== raw) ? [id, raw] : [raw];
      var gained = false;
      arr.forEach(function (it) {
        if (!isEntry(it) || !strengthOf(it) || isHidden(it)) return;
        it = readableWeaker(it);
        if (!it) return;
        var mine = byPid[id] || (byPid[id] = []);
        if (!pushUnique(mine, it, ik)) return;
        gained = true; out.added++;
        // Only a firm stance joins the evidence the rest of the profile reads.
        if (!isStrong(it)) return;
        keys.forEach(function (k) {
          var list = Array.isArray(SD[k]) ? SD[k] : (SD[k] = []);
          pushUnique(list, it, ik);
        });
      });
      if (gained) out.pids.push(id);
    });
    return out;
  }

  function items(pid) {
    if (!pid) return [];
    var id = canon(pid);
    return (byPid[id] || byPid[String(pid)] || []).slice();
  }
  function forIssue(pid, key) {
    return items(pid).filter(function (it) { return it.issueKey === key; });
  }
  function weaker(pid) {
    return items(pid).filter(function (it) { return !isStrong(it); });
  }

  // ── Pledges ──────────────────────────────────────────────────────────────
  function profileOf(pid, p) {
    if (p && typeof p === 'object') return p;
    var ids = [String(pid || ''), canon(pid)];
    for (var i = 0; i < ids.length; i++) {
      var k = ids[i];
      if (!k) continue;
      try { if (window.PROFILES && window.PROFILES[k]) return window.PROFILES[k]; } catch (e) {}
      try { if (window.CMP_DATA && window.CMP_DATA[k]) return window.CMP_DATA[k]; } catch (e) {}
    }
    return null;
  }
  // A tracked pledge with no sourced outcome: the same split Word vs Action's
  // ledger makes (anything that is not kept or broken is still open).
  function isOpenPledge(pr) {
    if (!pr || !pr.title || !pr.issueKey) return false;
    var v = String(pr.verdict == null ? '' : pr.verdict).toLowerCase();
    return v !== 'kept' && v !== 'broken';
  }
  // The Locker items that count as a pledge's evidence: a firm or weak stance on
  // the pledge's own issue. A mention is not evidence for a commitment.
  function pledgeItems(pid, key) {
    if (!key) return [];
    return forIssue(pid, key).filter(function (it) {
      var st = strengthOf(it);
      return st === 'strong' || st === 'weak';
    });
  }
  // [{ pledge, items, strong }] for every open pledge with at least one match.
  function pledgeMatches(pid, p) {
    if (!pid || !items(pid).length) return [];
    var d = profileOf(pid, p);
    var proms = (d && Array.isArray(d.promises)) ? d.promises : [];
    var out = [];
    proms.forEach(function (pr) {
      if (!isOpenPledge(pr)) return;
      var its = pledgeItems(pid, pr.issueKey);
      if (!its.length) return;
      out.push({ pledge: pr, items: its, strong: its.some(isStrong) });
    });
    return out;
  }
  // The open pledges on one issue that an item is evidence for.
  function pledgesFor(pid, it, p) {
    var st = strengthOf(it);
    if (st !== 'strong' && st !== 'weak') return [];
    return pledgeMatches(pid, p).filter(function (m) { return m.pledge.issueKey === it.issueKey; })
      .map(function (m) { return m.pledge; });
  }

  // One Locker line in a pledge's own box: badge, position, excerpt, link,
  // attribution, date. Shared by the gap row, the Promise Tracker row and the
  // Evidence tab, so the pledge reads the same wherever it is.
  function pledgeLineHtml(it, tag, cls, attr) {
    var x = partsOf(it);
    if (!/^https?:\/\//.test(x.url)) return '';
    var st = strengthOf(it);
    return '<' + tag + ' class="' + cls + '" ' + attr + '="' + esc(it.issueKey) + '"' +
      (st === 'weak' ? ' data-pdx-locker-strength="weak"' : '') +
      ' style="margin:0.25rem 0 0;font-size:0.74rem;line-height:1.45;color:#c9d6ea;">' +
      weakBadgeHtml(it) + '📂 ' +
      (x.pos ? posChipHtml(x) + ' ' : '') +
      (x.excerpt ? '“' + esc(x.excerpt) + '”' : esc(x.headline)) + ' ' +
      '<a href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation();" style="color:#9fb4d4;">— ' +
        esc(x.attribution) + ' ↗</a>' +
      (x.date ? ' <span style="color:#5f7da6;">· ' + esc(x.date) + '</span>' : '') +
      reviewedHtml(it) +
    '</' + tag + '>';
  }
  var PLEDGE_TAG = '📂 Locker evidence on file';
  var PLEDGE_TAG_WEAK = '📂 Locker item on file';
  var PLEDGE_NOTE = 'From the Evidence Locker, on this pledge’s issue. Context for the pledge, not a sourced outcome — it counts neither for nor against them.';
  var PLEDGE_GAP_NOTE = 'Open gap · no sourced outcome for this pledge yet. The Locker item above is a weak signal, not a firm stance.';

  // The badge a weak item carries in every surface; '' for any other strength.
  function weakBadgeHtml(it) {
    if (strengthOf(it) !== 'weak') return '';
    return '<span class="pdx-locker-weak" data-pdx-locker-weak="1" title="' + esc(WEAK_TITLE) + '" ' +
      'style="display:inline-block;margin-right:0.3rem;padding:0 0.35rem;border:1px dashed rgba(245,200,66,0.55);' +
      'border-radius:0.6rem;font-size:0.62rem;font-weight:700;letter-spacing:0.02em;color:#f5c842;vertical-align:1px;">' +
      '◔ ' + esc(WEAK_BADGE) + '</span>';
  }
  // The lead of a mention line: label + "not a stance", never a direction word.
  function mentionLeadHtml() {
    return '<span class="pdx-locker-mention-lb" style="color:#9fb4d4;font-weight:700;">💬 ' + esc(MENTION_LABEL) +
      '</span> <span style="color:#5f7da6;">(' + esc(MENTION_NOTE) + ')</span>';
  }

  function issueLabel(k) {
    var l = '';
    try { if (typeof window._issueLabel === 'function') l = window._issueLabel(k) || ''; } catch (e) {}
    if (!l) l = String(k || '').replace(/_/g, ' ');
    var parts = String(l).trim().split(/\s+/);
    if (parts.length > 1 && /[^\x00-\x7F]/.test(parts[0])) parts.shift();
    return parts.join(' ');
  }

  // The parts every surface prints: position, excerpt, attribution, date, link.
  function partsOf(it) {
    var pl = it.pipeline || {};
    return {
      pos: POS[pl.position] || '',
      side: pl.position || '',
      excerpt: pl.excerpt || '',
      attribution: (it.source && it.source.label) || pl.attribution || 'Source',
      date: it.date || '',
      url: (it.source && it.source.url) || '',
      headline: it.headline || ''
    };
  }

  // The position of an item as the green / red chip every stance list wears
  // (Supports green, Opposes red, Mixed grey) — PDXConsistency.sideChipHtml, the
  // one spelling. Falls back to the same markup where consistency.js is absent.
  // '' when the item carries no position. Display only.
  function posChipHtml(x) {
    if (!x || !x.pos) return '';
    var side = x.side === 'support' || x.side === 'oppose' ? x.side : 'mixed';
    try {
      var CS = window.PDXConsistency;
      if (CS && typeof CS.sideChipHtml === 'function') return CS.sideChipHtml(side, x.pos);
    } catch (e) {}
    return '<span class="pdxwa-said-pat is-' + side + '">' + esc(x.pos) + '</span>';
  }

  // ── Where this conflicts ─────────────────────────────────────────────────
  // A Locker item states a position (support / oppose). The person's voting
  // record on the same issue — or, where that issue has no one-way record, on
  // an issue PDXRelatedIssues lists as related — may run the other way. That is
  // the whole test, and it reads only what is already published:
  //   · the record's way, from PDXRelatedIssues.recordOf (the shared
  //     record-direction index: a characterised one-way read, 'with' or
  //     'against'; a split, thin, poleless or unloaded record is null);
  //   · the item's own position.
  // The item's own issue decides when it has a one-way record (agreeing → no
  // flag). Only when it has none are the related issues asked, and then a flag
  // needs at least one related record running the other way and none running
  // the same way. No record anywhere → no flag. Context only: nothing here is a
  // score input, and no verdict word is printed.
  var CONFLICT_RUNS = { support: 'against', oppose: 'with' };
  function recordWay(pid, key) {
    try {
      var RI = window.PDXRelatedIssues;
      if (!pid || !key || !RI || typeof RI.recordOf !== 'function') return null;
      var r = RI.recordOf(pid, key);
      return (r === 'with' || r === 'against') ? r : null;
    } catch (e) { return null; }
  }
  function conflictOf(pid, it) {
    // A firm stance only: a weak read or a mention is not a statement a record
    // can be said to run against.
    if (!isStrong(it)) return null;
    var pos = it && it.pipeline && it.pipeline.position;
    var bad = CONFLICT_RUNS[pos];
    if (!bad || !it.issueKey) return null;
    var id = canon(pid);
    var own = recordWay(id, it.issueKey);
    if (own) return own === bad ? { key: it.issueKey, related: false } : null;
    var RI = window.PDXRelatedIssues, rel = [];
    try { rel = (RI && typeof RI.related === 'function') ? (RI.related(it.issueKey) || []) : []; } catch (e) { rel = []; }
    var hit = null;
    for (var i = 0; i < rel.length; i++) {
      var w = recordWay(id, rel[i]);
      if (!w) continue;
      if (w !== bad) return null;           // a related record agrees: no flag
      if (!hit) hit = { key: rel[i], related: true };
    }
    return hit;
  }
  function conflictText(c) {
    return c ? 'On ' + issueLabel(c.key) + ', their voting record runs against this statement.' : '';
  }
  // One short line, in whichever surface's box it is placed in.
  function conflictHtml(pid, it, tag, style) {
    var c = conflictOf(pid, it);
    if (!c) return '';
    return '<' + tag + ' class="pdx-locker-conflict" data-pdx-locker-conflict="' + esc(it.issueKey) + '"' +
      ' data-pdx-locker-conflict-on="' + esc(c.key) + '" style="' + style + '">' +
      '⚠️ <b style="color:#f5c842;">Where this conflicts:</b> ' + esc(conflictText(c)) +
      '</' + tag + '>';
  }
  var CONFLICT_STYLE = 'font-size:0.7rem;line-height:1.4;color:#f8b4b4;';

  // ── Promoted stances: Locker evidence in the "Stated stance" slot ───────
  // An issue with NO hand-curated stance, but with directional Locker evidence
  // (strong or weak — never a mention), gets a visible "Said: Supports/Opposes"
  // line in the slot a curated stance would fill:
  //   · weak   — at least one weak item on that side: the line carries a
  //              "Weak signal" badge;
  //   · strong — at least one strong item, or PROMOTE_WEAK_N weak items, on
  //              that side: the line carries a "Stronger signal" note instead.
  // Every line is marked pipeline-sourced (data-pdx-stance-source="pipeline"
  // and a visible tag) so it never reads as a curated card.
  // Rules:
  //   · a curated stance on the issue (any side, including mixed) always wins:
  //     no promoted line is drawn there, and the curated one is never touched;
  //   · evidence on both sides at the same level is a split, not a stance:
  //     nothing is promoted; otherwise the better-evidenced side is shown;
  //   · display only. Nothing here enters _resolveStanceList, the row model,
  //     a verdict, a count or a score.
  var PROMOTE_WEAK_N = 3;
  var SAID_LABEL = 'Said:';
  var PROMO_TAG = 'Pipeline-sourced';
  var PROMO_TITLE = 'Read automatically from Evidence Locker items, not a hand-curated stance. Not counted in any score.';
  var PROMO_WEAK_TITLE = 'Weak stance: limited, low-confidence Locker evidence on this issue. Not a firm stance.';
  var PROMO_STRONG_BADGE = 'Stronger signal';
  var PROMO_STRONG_TITLE = 'Stronger stance: a high-confidence Locker item, or ' + PROMOTE_WEAK_N +
    '+ weaker items, on the same side of this issue.';
  var EVD_SAID_HEAD = '📂 Stated stances read from the Evidence Locker';
  var EVD_SAID_NOTE = 'Issues with no curated stance yet, where the pipeline found statements that lean one way. Pipeline-sourced; not counted anywhere on this profile.';
  var WA_SAID_HEAD = '✒️ Stated stances read from the Locker';

  // Does a hand-curated stance already sit in this issue's slot?
  function curatedOn(pid, key) {
    var ids = [String(pid || '')];
    var c = canon(pid);
    if (c && ids.indexOf(c) === -1) ids.push(c);
    for (var i = 0; i < ids.length; i++) {
      var id = ids[i];
      if (!id) continue;
      try {
        if (typeof window._resolveStanceList === 'function') {
          var list = window._resolveStanceList(id, profileOf(id)) || [];
          for (var j = 0; j < list.length; j++) if (list[j] && list[j].issueKey === key) return true;
        }
      } catch (e) {}
      try {
        var CS = window.PDXConsistency;
        if (CS && typeof CS.issueRows === 'function') {
          var rows = CS.issueRows(id, [key]) || [];
          for (var r = 0; r < rows.length; r++) {
            var row = rows[r];
            if (row && row.key === key && (row.said || (row.stance && row.stance.key))) return true;
          }
        }
      } catch (e) {}
    }
    return false;
  }
  // { key, side, label, strength: 'weak'|'strong', strong, weak, items, source }
  // or null when nothing should be promoted.
  function promotedStance(pid, key) {
    if (!pid || !key) return null;
    var side = { support: { strong: 0, weak: 0, items: [] }, oppose: { strong: 0, weak: 0, items: [] } };
    forIssue(pid, key).forEach(function (it) {
      var st = strengthOf(it);
      if (st !== 'strong' && st !== 'weak') return;      // a mention is never a stance
      var s = side[it.pipeline.position];
      if (!s) return;
      s[st]++;
      s.items.push(it);
    });
    var level = function (s) { return (s.strong || s.weak >= PROMOTE_WEAK_N) ? 2 : (s.weak ? 1 : 0); };
    var ls = level(side.support), lo = level(side.oppose);
    // A weak split promotes nothing; solid evidence on both sides is a MIXED
    // stance (phase9-v1, the same rule as stated-positions-core.mjs).
    if (ls === lo && ls < 2) return null;
    if (curatedOn(pid, key)) return null;                // curated always wins
    var cons = consistencyOf(pid, key);
    var pos = ls !== lo ? (ls > lo ? 'support' : 'oppose') : (cons && cons.label === 'mixed') ? 'mixed' : (cons ? cons.side : 'support');
    var s = pos === 'mixed'
      ? { strong: side.support.strong + side.oppose.strong, weak: side.support.weak + side.oppose.weak, items: side.support.items.concat(side.oppose.items) }
      : side[pos];
    return {
      key: key, side: pos, label: POS[pos],
      strength: Math.max(ls, lo) === 2 ? 'strong' : 'weak',
      strong: s.strong, weak: s.weak, items: s.items.slice(), source: 'pipeline',
      consistency: cons
    };
  }

  // ── CONSISTENCY (phase9-v1) ──────────────────────────────────────────────
  // Steady / Mixed / Thin for one politician + issue, from the same Locker
  // items the promotion reads — the same rule as stanceConsistency() in
  // netlify/lib/stated-positions-core.mjs (kept in step by
  // scripts/test-stance-consistency.mjs):
  //   steady — 2+ strong items on the leading side, no solid evidence the
  //            other way (a stray item is counted, not hidden);
  //   mixed  — solid evidence on both sides (each at the promotion bar, the
  //            smaller side 25%+ of the items or 2+ strong), or a change over
  //            time (2+ dated items on one side, then 2+ on the other);
  //   thin   — anything else.
  // It reports what the scorer found; it never changes a side.
  var MIXED_MIN_SHARE = 0.25, MIXED_MIN_STRONG = 2, SHIFT_MIN_ITEMS = 2;
  var CONSISTENCY = {
    steady: { lb: 'Steady', c: '#6ee7b7', ico: '═', note: 'Several strong statements, all on the same side.' },
    mixed:  { lb: 'Mixed',  c: '#f5c842', ico: '⇄', note: 'Solid evidence on both sides, or a change of position over time.' },
    thin:   { lb: 'Thin',   c: '#9fb4d4', ico: '·', note: 'Only one or two items, or only weak evidence, so far.' }
  };
  function consistencyFromItems(list) {
    var side = { support: { strong: 0, weak: 0 }, oppose: { strong: 0, weak: 0 } };
    var dated = [];
    (list || []).forEach(function (it) {
      if (!it || !it.source || !/^https?:\/\//.test(String(it.source.url || ''))) return;
      if (it.review && it.review.status === 'hidden') return;
      var st = strengthOf(it);
      if (st !== 'strong' && st !== 'weak') return;
      var pos = it.pipeline.position;
      if (!side[pos]) return;
      side[pos][st]++;
      var d = String(it.pipeline.stated_date || '');
      if (/^\d{4}-\d{2}-\d{2}$/.test(d)) dated.push({ d: d, pos: pos, st: st });
    });
    var n = function (x) { return x.strong + x.weak; };
    var total = n(side.support) + n(side.oppose);
    if (!total) return null;
    var lead = (n(side.oppose) > n(side.support) || (n(side.oppose) === n(side.support) && side.oppose.strong > side.support.strong)) ? 'oppose' : 'support';
    var other = lead === 'support' ? 'oppose' : 'support';
    var level = function (s) { return (s.strong || s.weak >= PROMOTE_WEAK_N) ? 2 : (s.weak ? 1 : 0); };
    var shift = null;
    dated.sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; });
    if (dated.length >= 2) {
      var runs = [];
      dated.forEach(function (x) {
        var r = runs[runs.length - 1];
        if (r && r.pos === x.pos) { r.to = x.d; r.items.push(x); } else runs.push({ pos: x.pos, from: x.d, to: x.d, items: [x] });
      });
      if (runs.length === 2 && runs[0].items.length >= SHIFT_MIN_ITEMS && runs[1].items.length >= SHIFT_MIN_ITEMS &&
          runs[1].items.some(function (x) { return x.st === 'strong'; })) shift = { from: runs[0].pos, to: runs[1].pos, until: runs[0].to, since: runs[1].from };
    }
    var solidBoth = level(side.support) === 2 && level(side.oppose) === 2 &&
      (n(side[other]) / total >= MIXED_MIN_SHARE || side[other].strong >= MIXED_MIN_STRONG);
    var label = (solidBoth || shift) ? 'mixed' : side[lead].strong >= 2 ? 'steady' : 'thin';
    var out = { label: label, title: CONSISTENCY[label].lb, note: CONSISTENCY[label].note,
      support: { strong: side.support.strong, weak: side.support.weak }, oppose: { strong: side.oppose.strong, weak: side.oppose.weak },
      items: total, same: n(side[lead]), side: lead };
    if (shift) out.shift = shift;
    return out;
  }
  function consistencyOf(pid, key) { return consistencyFromItems(forIssue(pid, key)); }
  // "Steady · same position in 4 of 4 items" — the chip every surface prints.
  function consistencyText(c) {
    if (!c || !CONSISTENCY[c.label]) return '';
    var m = CONSISTENCY[c.label];
    var sideWord = { support: 'for', oppose: 'against' };
    var detail;
    if (c.shift) {
      detail = 'changed: ' + (POS[c.shift.from] || c.shift.from).toLowerCase() + ' until ' + c.shift.until + ', ' + (POS[c.shift.to] || c.shift.to).toLowerCase() + ' since ' + c.shift.since;
    } else if (c.label === 'mixed') {
      var sp = c.support || {}, op = c.oppose || {};
      detail = (sp.strong + sp.weak) + ' ' + sideWord.support + ' · ' + (op.strong + op.weak) + ' ' + sideWord.oppose;
    } else {
      detail = 'same position in ' + c.same + ' of ' + c.items + ' item' + (c.items === 1 ? '' : 's');
    }
    return m.lb + ' · ' + detail;
  }
  function consistencyChipHtml(c) {
    if (!c || !CONSISTENCY[c.label]) return '';
    var m = CONSISTENCY[c.label];
    var sp = c.support || {}, op = c.oppose || {};
    var title = m.note + ' Supports: ' + sp.strong + ' strong, ' + sp.weak + ' weak. Opposes: ' + op.strong + ' strong, ' + op.weak + ' weak.' +
      ' Reports what the stance reader found; it does not change the stance.';
    return '<span class="pdx-consistency" data-pdx-consistency="' + esc(c.label) + '" title="' + esc(title) + '" ' +
      'style="display:inline-block;margin-left:0.3rem;padding:0 0.35rem;border:1px solid ' + m.c + '66;' +
      'border-radius:0.6rem;font-size:0.62rem;font-weight:700;color:' + m.c + ';vertical-align:1px;">' +
      esc(m.ico) + ' ' + esc(consistencyText(c)) + '</span>';
  }
  function promotedStances(pid) {
    var seen = {}, out = [];
    items(pid).forEach(function (it) {
      var k = it.issueKey;
      if (!k || seen[k]) return;
      seen[k] = 1;
      var ps = promotedStance(pid, k);
      if (ps) out.push(ps);
    });
    return out;
  }
  function promoBadgeHtml(ps) {
    if (ps.strength === 'weak') {
      return '<span class="pdx-locker-weak pdx-locker-said-weak" data-pdx-locker-weak="1" title="' + esc(PROMO_WEAK_TITLE) + '" ' +
        'style="display:inline-block;margin-left:0.3rem;padding:0 0.35rem;border:1px dashed rgba(245,200,66,0.55);' +
        'border-radius:0.6rem;font-size:0.62rem;font-weight:700;letter-spacing:0.02em;color:#f5c842;vertical-align:1px;">' +
        '◔ ' + esc(WEAK_BADGE) + '</span>';
    }
    return '<span class="pdx-locker-said-strong" data-pdx-locker-stronger="1" title="' + esc(PROMO_STRONG_TITLE) + '" ' +
      'style="display:inline-block;margin-left:0.3rem;padding:0 0.35rem;border:1px solid rgba(110,231,183,0.45);' +
      'border-radius:0.6rem;font-size:0.62rem;font-weight:700;letter-spacing:0.02em;color:#6ee7b7;vertical-align:1px;">' +
      '● ' + esc(PROMO_STRONG_BADGE) + '</span>';
  }
  function promoTagHtml() {
    return '<span class="pdx-locker-said-src" data-pdx-stance-source-tag="pipeline" title="' + esc(PROMO_TITLE) + '" ' +
      'style="display:inline-block;margin-left:0.3rem;padding:0 0.35rem;border:1px solid rgba(159,180,212,0.4);' +
      'border-radius:0.6rem;font-size:0.6rem;font-weight:600;color:#9fb4d4;vertical-align:1px;">' +
      '📂 ' + esc(PROMO_TAG) + '</span>';
  }
  function promoCountText(ps) {
    var n = ps.items.length;
    return n + ' Locker item' + (n === 1 ? '' : 's');
  }
  // One "Said:" line, the same in every surface; `opts.issue` prefixes the
  // issue name (for lists that are not already under an issue heading).
  // `opts.lead` replaces the "Said:" lead word (the issue drawer's header
  // reads "Stated:"); every other surface passes nothing.
  // `opts.bare` drops the data attributes, for a host element (the top
  // section's row) that already carries them, so one stance is one marked node.
  function saidLineHtml(ps, tag, cls, opts) {
    if (!ps) return '';
    opts = opts || {};
    tag = tag || 'div';
    return '<' + tag + ' class="pdx-locker-said' + (cls ? ' ' + cls : '') + '"' +
      (opts.bare ? '' :
      ' data-pdx-locker-said="' + esc(ps.key) + '"' +
      ' data-pdx-locker-said-side="' + esc(ps.side) + '"' +
      ' data-pdx-locker-said-strength="' + esc(ps.strength) + '"' +
      ' data-pdx-stance-source="pipeline"') +
      ' style="' + (opts.style || 'margin:0.2rem 0;') + 'font-size:0.74rem;line-height:1.45;color:#c9d6ea;">' +
      (opts.issue ? '<span style="color:#cbd9ec;">' + esc(issueLabel(ps.key)) + ' — </span>' : '') +
      '<b class="pdx-locker-said-lb">' + esc(opts.lead || SAID_LABEL) + '</b> ' +
      '<b class="pdx-locker-said-pos" style="color:#f5c842;">' + esc(ps.label) + '</b>' +
      promoBadgeHtml(ps) + promoTagHtml() +
      consistencyChipHtml(ps.consistency || consistencyOf(opts.pid || null, ps.key)) +
      ' <span style="color:#5f7da6;">· from ' + esc(promoCountText(ps)) + '</span>' +
    '</' + tag + '>';
  }

  // ── 🌳 All Issues by Topic ───────────────────────────────────────────────
  // One line under a leaf, in the leaf's own source-link style (.pdxtree-src).
  function treeLineHtml(it, pid) {
    var x = partsOf(it);
    if (!/^https?:\/\//.test(x.url)) return '';
    var st = strengthOf(it);
    if (st === 'mention') {
      return '<div class="pdxtree-locker pdxtree-locker-mention" data-pdxtree-locker="1" data-pdx-locker-mention="1" data-pdxtree-locker-issue="' + esc(it.issueKey) + '">' +
        mentionLeadHtml() + ' ' +
        '<a class="pdxtree-src" data-pdxtree-src="1" href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' +
          '“' + esc(x.excerpt) + '” — ' + esc(x.attribution) + (x.date ? ' · ' + esc(x.date) : '') + ' ↗</a>' +
        reviewedHtml(it) +
      '</div>';
    }
    return '<div class="pdxtree-locker" data-pdxtree-locker="1"' + (st === 'weak' ? ' data-pdx-locker-strength="weak"' : '') +
      ' data-pdxtree-locker-issue="' + esc(it.issueKey) + '">' + weakBadgeHtml(it) +
      '<a class="pdxtree-src" data-pdxtree-src="1" href="' + esc(x.url) + '" target="_blank" rel="noopener noreferrer">' +
        '📂 ' + (x.pos ? '<b>' + esc(x.pos) + ':</b> ' : '') +
        (x.excerpt ? '“' + esc(x.excerpt) + '”' : esc(x.headline)) +
        ' — ' + esc(x.attribution) + (x.date ? ' · ' + esc(x.date) : '') + ' ↗</a>' +
        reviewedHtml(it) +
        (pid ? conflictHtml(pid, it, 'div', 'margin:0.15rem 0 0;' + CONFLICT_STYLE) : '') +
        (pid ? treePledgeHtml(pid, it) : '') +
      '</div>';
  }
  // Under the leaf, the item names the open pledge it is evidence for.
  function treePledgeHtml(pid, it) {
    var ps = pledgesFor(pid, it);
    if (!ps.length) return '';
    return ps.map(function (pr) {
      return '<div class="pdxtree-locker-pledge" data-pdxtree-locker-pledge="' + esc(it.issueKey) + '"' +
        ' style="margin:0.15rem 0 0;font-size:0.7rem;line-height:1.4;color:#9fb4d4;">' +
        '🤝 <b style="color:#cbd9ec;">Evidence for their pledge:</b> ' + esc(pr.title) + '</div>';
    }).join('');
  }
  function treeLeafHtml(pid, key) {
    var its = forIssue(pid, key);
    if (!its.length) return '';
    return saidLineHtml(promotedStance(pid, key), 'div', 'pdxtree-locker-said') +
      its.map(function (it) { return treeLineHtml(it, pid); }).join('');
  }
  // Items whose issue has no leaf in the tree still belong in the topic
  // section: they are listed under it, grouped by issue, in the same line style.
  function treeFootHtml(pid, leafKeys) {
    var have = {};
    (leafKeys || []).forEach(function (k) { have[k] = 1; });
    var rest = items(pid).filter(function (it) { return !have[it.issueKey]; });
    if (!rest.length) return '';
    var byKey = {}, order = [];
    rest.forEach(function (it) {
      if (!byKey[it.issueKey]) { byKey[it.issueKey] = []; order.push(it.issueKey); }
      byKey[it.issueKey].push(it);
    });
    return '<div class="pdxtree-lockerfoot" data-pdxtree-lockerfoot="1">' +
      '<p class="pdxtree-note"><b>' + esc(HEAD) + '</b> · ' + esc(TREE_NOTE) + '</p>' +
      order.map(function (k) {
        return '<div class="pdxtree-lockergrp" data-pdxtree-locker-grp="' + esc(k) + '">' +
          '<span class="pdxtree-name">' + esc(issueLabel(k)) + '</span>' +
          saidLineHtml(promotedStance(pid, k), 'div', 'pdxtree-locker-said') +
          byKey[k].map(function (it) { return treeLineHtml(it, pid); }).join('') +
        '</div>';
      }).join('') +
    '</div>';
  }

  // ── ⚖️ Word vs Action ────────────────────────────────────────────────────
  // Only items whose issue matches a stated position (any word-ledger entry)
  // or an issue related to one (PDXRelatedIssues). Listed, never scored.
  function waMatches(pid, p) {
    var mine = items(pid);
    if (!mine.length) return [];
    var keys = {};
    try {
      var WA = window.PDXWordAction;
      var led = (WA && typeof WA.wordLedger === 'function') ? (WA.wordLedger(pid, p) || []) : [];
      led.forEach(function (w) { if (w && w.issueKey) keys[w.issueKey] = 1; });
    } catch (e) {}
    var RI = window.PDXRelatedIssues;
    var out = [];
    mine.forEach(function (it) {
      var k = it.issueKey;
      if (keys[k]) { out.push({ item: it, via: k, direct: true }); return; }
      if (!RI || typeof RI.related !== 'function') return;
      for (var w in keys) {
        if (!Object.prototype.hasOwnProperty.call(keys, w)) continue;
        var rel = [];
        try { rel = RI.related(w) || []; } catch (e) { rel = []; }
        if (rel.indexOf(k) !== -1) { out.push({ item: it, via: w, direct: false }); return; }
      }
    });
    return out;
  }
  function waHtml(pid, p) {
    var m = waMatches(pid, p);
    // Promoted stances are no longer listed here: Word vs Action's own
    // "✒️ Stated positions on file" list (word-action.js statedListHtml) reads
    // every stance — curated and Locker-promoted — from the one stance store,
    // PDXConsistency.statedStances, the same entries the person-file list and
    // the issue drawer print. This block keeps the Locker's statements only.
    // (Older shells without the store keep the list here, unchanged.)
    var CS = window.PDXConsistency;
    var storeOn = !!(CS && typeof CS.statedStances === 'function' && window.PDXWordAction &&
      typeof window.PDXWordAction.statedListHtml === 'function');
    var promo = (!storeOn && items(pid).length) ? promotedStances(pid) : [];
    if (!m.length && !promo.length) return '';
    // An item on an open pledge's issue is that pledge's evidence: it is listed
    // first, under the pledge it belongs to, rather than as one more statement.
    var forPledge = [], rest = [];
    m.forEach(function (x) {
      var ps = x.direct ? pledgesFor(pid, x.item, p) : [];
      if (ps.length) { x.pledges = ps; forPledge.push(x); } else rest.push(x);
    });
    return '<div class="modal-section pdxwa-locker" data-pdxwa-locker="1" style="margin-top:-0.4rem;padding-top:0.6rem;border-top:1px solid rgba(159,180,212,0.18);">' +
      '<div class="pdxwa-verdict" style="color:#f5c842;font-size:0.8rem;">' + esc(HEAD) + '</div>' +
      '<p class="pdxwa-line" style="font-size:0.72rem;color:#9fb4d4;">' + esc(WA_NOTE) + '</p>' +
      (promo.length
        ? '<div class="pdxwa-locker-said" data-pdxwa-locker-said="1">' +
            '<p class="pdxwa-line" style="font-size:0.74rem;color:#cbd9ec;margin-bottom:0.2rem;"><b>' + esc(WA_SAID_HEAD) + '</b></p>' +
            promo.map(function (ps) { return saidLineHtml(ps, 'p', 'pdxwa-line', { issue: true, style: 'margin:0 0 0.3rem;' }); }).join('') +
          '</div>'
        : '') +
      (forPledge.length
        ? '<div class="pdxwa-locker-pledges" data-pdxwa-locker-pledges="1">' +
            '<p class="pdxwa-line" style="font-size:0.74rem;color:#cbd9ec;margin-bottom:0.2rem;"><b>🤝 Evidence for their open pledges</b></p>' +
            forPledge.map(function (x) { return waLineHtml(pid, x); }).join('') +
          '</div>'
        : '') +
      rest.map(function (x) { return waLineHtml(pid, x); }).join('') +
    '</div>';
  }
  // Word vs Action rows wear their issue's topic colour, the same
  // [data-ic] + inline-property spelling the person-file list and All Issues
  // by Topic use (PDXIssueColors). An unresolved key gets nothing.
  function tintAttr(key) {
    try {
      var IC = window.PDXIssueColors;
      if (!IC || typeof IC.styleFor !== 'function' || typeof IC.isCore !== 'function' || !IC.isCore(key)) return '';
      var st = IC.styleFor(key);
      return st ? ' data-ic="on" style="' + esc(st) + '"' : '';
    } catch (e) { return ''; }
  }
  // ── 🤝 EVIDENCE FOR AN OPEN PLEDGE, ONE LINE EACH ─────────────────────────
  // Each item used to print its whole quote in a paragraph under the heading, so
  // three pledges' worth of evidence was a wall. It is now a one-line summary —
  // the green / red Supports / Opposes chip, the stance it backs, the source and
  // date — and the quote, the pledge it answers and the source link sit behind a
  // "Show evidence" button (aria-expanded). The rail wears the stance colour, the
  // same green / red the stated-position cards wear, and the body carries a
  // "View this stance" jump to that stance's card. Display only: the same item,
  // the same wording, nothing counted or dropped.
  var _pevOpen = {};
  function hashOf(str) {
    var h = 5381;
    str = String(str || '');
    for (var i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  }
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function shortDate(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || '').trim());
    if (!m || !MON[Number(m[2]) - 1]) return String(d || '').trim();
    return MON[Number(m[2]) - 1] + ' ' + Number(m[3]) + ', ' + m[1];
  }
  function stanceJumpHtml(pid, key) {
    var yes = false;
    try { var WA = window.PDXWordAction; yes = !!(WA && typeof WA.statedHas === 'function' && WA.statedHas(pid, key)); } catch (e) { yes = false; }
    if (!yes) return '';
    return '<button type="button" class="pdxwa-pev-jump" data-pdxwa-find-go="' + esc(key) + '"' +
      ' aria-label="' + esc('View their stated position on ' + issueLabel(key)) + '">' +
      'View this stance <span aria-hidden="true">↑</span></button>';
  }
  function pledgeEvHtml(pid, x) {
    var it = x.item, y = partsOf(it), key = it.issueKey;
    var id = 'pdxwa-pev-' + String(key).replace(/[^A-Za-z0-9_-]/g, '') + '-' + hashOf((it.source && it.source.url) + '|' + it.date + '|' + y.excerpt);
    var open = !!_pevOpen[id];
    var side = (y.side === 'support' || y.side === 'oppose') ? y.side : 'mixed';
    var st = strengthOf(it);
    var src = esc(y.attribution) + (y.date ? ' · ' + esc(shortDate(y.date)) : '');
    var pledge = x.pledges.map(function (pr) { return pr.title; }).join(' · ');
    return '<div class="pdxwa-line pdxwa-pev" data-pdxwa-locker-item="' + esc(key) + '"' +
      tintAttr(key) + ' data-pdxwa-locker-pledge="' + esc(key) + '" data-pdx-stance-side="' + side + '"' +
      (st === 'weak' ? ' data-pdx-locker-strength="weak"' : '') + '>' +
      '<button type="button" class="pdxwa-pev-btn" data-pdxwa-pev-toggle="1" aria-expanded="' + (open ? 'true' : 'false') + '"' +
        ' aria-controls="' + esc(id) + '">' +
        '<span class="pdxwa-pev-top">' + (y.pos ? posChipHtml(y) : '') +
          '<span class="pdxwa-pev-stance">' + esc(issueLabel(key)) + '</span>' +
          (st === 'weak' ? '<span class="pdxwa-pev-weak" title="' + esc(WEAK_TITLE) + '">◔ ' + esc(WEAK_BADGE) + '</span>' : '') +
        '</span>' +
        '<span class="pdxwa-pev-meta"><span class="pdxwa-pev-src">' + src + '</span>' +
          '<span class="pdxwa-pev-more"><span class="pdxwa-pev-more-t">' + (open ? 'Hide evidence' : 'Show evidence') + '</span>' +
          ' <span class="pdxwa-pev-caret" aria-hidden="true">▾</span></span></span>' +
      '</button>' +
      '<div class="pdxwa-pev-body" id="' + esc(id) + '"' + (open ? '' : ' hidden') + '>' +
        '<p class="pdxwa-pev-pledge"><b>Pledge:</b> ' + esc(pledge) + '</p>' +
        '<p class="pdxwa-pev-quote">' + (y.excerpt ? '“' + esc(y.excerpt) + '”' : esc(y.headline)) + '</p>' +
        '<p class="pdxwa-pev-links">' +
          (/^https?:\/\//.test(y.url)
            ? '<a href="' + esc(y.url) + '" target="_blank" rel="noopener noreferrer">' + esc(y.attribution) + ' ↗</a>'
            : esc(y.attribution)) +
          (y.date ? ' <span class="pdxwa-pev-date">· ' + esc(y.date) + '</span>' : '') +
          reviewedHtml(it) +
        '</p>' +
        stanceJumpHtml(pid, key) +
      '</div>' +
    '</div>' +
      conflictHtml(pid, it, 'p', 'margin:-0.25rem 0 0.45rem;' + CONFLICT_STYLE);
  }
  var _pevBound = false;
  function bindPev() {
    if (_pevBound || typeof document === 'undefined' || !document.addEventListener) return;
    _pevBound = true;
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-pdxwa-pev-toggle]') : null;
      if (!b) return;
      var open = b.getAttribute('aria-expanded') !== 'true';
      var body = document.getElementById(b.getAttribute('aria-controls') || '');
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (body) { if (open) body.removeAttribute('hidden'); else body.setAttribute('hidden', ''); _pevOpen[body.id] = open ? 1 : 0; }
      var t = b.querySelector('.pdxwa-pev-more-t');
      if (t) t.textContent = open ? 'Hide evidence' : 'Show evidence';
    });
  }
  try { bindPev(); } catch (e) {}
  function waLineHtml(pid, x) {
    if (x.pledges && x.pledges.length && strengthOf(x.item) !== 'mention') return pledgeEvHtml(pid, x);
    var y = partsOf(x.item);
    var on = x.pledges
      ? 'Pledge: ' + x.pledges.map(function (pr) { return pr.title; }).join(' · ')
      : (x.direct ? 'On ' : 'Related to ') + issueLabel(x.via);
    var st = strengthOf(x.item);
    var mention = st === 'mention';
    return '<p class="pdxwa-line" data-pdxwa-locker-item="' + esc(x.item.issueKey) + '"' +
      tintAttr(x.item.issueKey) +
      (x.pledges ? ' data-pdxwa-locker-pledge="' + esc(x.item.issueKey) + '"' : '') +
      (mention ? ' data-pdx-locker-mention="1"' : st === 'weak' ? ' data-pdx-locker-strength="weak"' : '') + '>' +
      weakBadgeHtml(x.item) +
      (mention
        ? '<b>' + esc(on) + ':</b> ' + mentionLeadHtml() + ' “' + esc(y.excerpt) + '” '
        : '<b>' + esc(on) + ':</b> ' + (y.pos ? posChipHtml(y) + ' ' : '') +
          (y.excerpt ? '“' + esc(y.excerpt) + '”' : esc(y.headline)) + ' ') +
      (/^https?:\/\//.test(y.url)
        ? '<a href="' + esc(y.url) + '" target="_blank" rel="noopener noreferrer" style="color:#9fb4d4;">' + esc(y.attribution) + ' ↗</a>'
        : esc(y.attribution)) +
      (y.date ? ' <span style="color:#5f7da6;">· ' + esc(y.date) + '</span>' : '') +
      reviewedHtml(x.item) +
    '</p>' +
      conflictHtml(pid, x.item, 'p', 'margin:-0.25rem 0 0.45rem;' + CONFLICT_STYLE);
  }

  // ── 🧩 Connected Evidence (the Evidence tab) ────────────────────────────
  // The card already prints the item's headline, date and source link (the
  // item reaches it through SPOTLIGHT_DATA → _issueEvidenceMap). What the card
  // has no slot for is the quoted excerpt and the position, so they are added
  // under the headline of each Locker item's card — matched by the exact
  // escaped headline the card printed — and nowhere else.
  function evdExcerptHtml(it, pid) {
    var x = partsOf(it);
    var cf = pid ? conflictHtml(pid, it, 'p', 'margin:0.1rem 0 0.15rem 1.1rem;' + CONFLICT_STYLE) : '';
    // A conflict line carries the same marker so a second wrap never repeats it.
    if (cf) cf = cf.replace('class="pdx-locker-conflict"', 'class="pdx-locker-conflict" data-evd-locker="1"');
    if (!x.excerpt) return cf;
    return '<p class="evd-spot-excerpt" data-evd-locker="1" style="margin:0.2rem 0 0.15rem 1.1rem;font-size:0.72rem;line-height:1.45;color:#c9d6ea;">' +
      (x.pos ? '<b style="color:#f5c842;">' + esc(x.pos) + ':</b> ' : '') +
      '“' + esc(x.excerpt) + '”' +
      (x.attribution ? ' <span style="color:#5f7da6;">— ' + esc(x.attribution) + '</span>' : '') +
      reviewedHtml(it) +
    '</p>' + cf;
  }
  // Under an open pledge in its issue card's 🤝 Promises lane, the Locker items
  // that are its evidence. Returns the html and the items it placed, so a weak
  // item placed here is not listed a second time in the weaker-signals block.
  function decoratePledges(html, pid) {
    var placed = [];
    if (!html) return { html: html, placed: placed };
    pledgeMatches(pid).forEach(function (m) {
      var key = m.pledge.issueKey;
      var anchor = '';
      try { anchor = typeof window._pdxEvAnchor === 'function' ? window._pdxEvAnchor(pid, key) : ''; } catch (e) { anchor = ''; }
      if (!anchor) return;
      var start = html.indexOf('id="' + anchor + '"');
      if (start === -1) return;
      var tagEnd = html.indexOf('>', start);
      var stop = tagEnd === -1 ? -1 : html.indexOf('class="evd-card', tagEnd);
      if (stop === -1) stop = html.length;
      var needle = '<span>' + esc(m.pledge.title) + '<span class="evd-prom-verdict';
      var at = html.indexOf(needle, start);
      if (at === -1 || at > stop) return;
      var close = html.indexOf('</div>', at);
      if (close === -1 || close > stop) return;
      close += 6;
      if (html.slice(close, close + 80).indexOf('data-evd-locker-pledge=') !== -1) return;
      var add = '<div class="evd-prom-locker" data-evd-locker-pledge="' + esc(key) + '" style="margin:0 0 0.35rem 1rem;">' +
        m.items.map(function (it) {
          return pledgeLineHtml(it, 'p', 'evd-prom-locker-line', 'data-evd-locker-pledge-item');
        }).join('') +
      '</div>';
      html = html.slice(0, close) + add + html.slice(close);
      m.items.forEach(function (it) { placed.push(it); });
    });
    return { html: html, placed: placed };
  }
  function decorateEvidence(html, pid) {
    var mine = items(pid).filter(isStrong);
    if (!html || !mine.length) return html;
    mine.forEach(function (it) {
      var add = evdExcerptHtml(it, pid);
      if (!add) return;
      var needle = 'evd-spot-headline">' + esc(it.headline);
      var from = 0, at;
      while ((at = html.indexOf(needle, from)) !== -1) {
        var close = html.indexOf('</div>', at);          // end of .evd-spot-head
        if (close === -1) break;
        close += 6;
        // Already decorated (a wrapper applied twice) — leave it.
        if (html.slice(close, close + 60).indexOf('data-evd-locker="1"') === -1) {
          html = html.slice(0, close) + add + html.slice(close);
          close += add.length;
        }
        from = close;
      }
    });
    return html;
  }

  // Weak signals and mentions are not in SPOTLIGHT_DATA, so Connected Evidence
  // never sees them. They get their own short section right after it, in the
  // same .evd-spot card markup, grouped by issue: a weak item as a card with
  // its badge, a mention as a "Mentions this topic" card with no headline.
  function evdWeakCardHtml(it) {
    var x = partsOf(it);
    var st = strengthOf(it);
    var date = x.date ? ' <span style="color:#5f7da6;font-weight:400;">· ' + esc(x.date) + '</span>' : '';
    var link = /^https?:\/\//.test(x.url)
      ? '<div class="evd-spot-links"><a href="' + esc(x.url) + '" target="_blank" rel="noopener" class="evd-src-link" title="' +
        esc(x.attribution) + '">🔗 ' + esc(x.attribution) + '</a></div>' : '';
    var head = st === 'mention'
      ? '<span class="evd-spot-headline">' + mentionLeadHtml() + date + '</span>'
      : '<span class="evd-spot-headline">' + weakBadgeHtml(it) + esc(x.headline) + date + '</span>';
    var body = x.excerpt
      ? '<p class="evd-spot-excerpt" style="margin:0.2rem 0 0.15rem 1.1rem;font-size:0.72rem;line-height:1.45;color:#c9d6ea;">' +
        (st === 'weak' && x.pos ? '<b style="color:#f5c842;">' + esc(x.pos) + ':</b> ' : '') +
        '“' + esc(x.excerpt) + '”' +
        ' <span style="color:#5f7da6;">— ' + esc(x.attribution) + '</span>' + reviewedHtml(it) + '</p>' : '';
    return '<div class="evd-spot" data-evd-locker-weak="' + esc(st) + '" data-evd-locker-issue="' + esc(it.issueKey) + '"' +
      (st === 'mention' ? ' data-pdx-locker-mention="1"' : ' data-pdx-locker-strength="weak"') + '>' +
      '<div class="evd-spot-head"><span class="evd-spot-impact neutral" aria-hidden="true">•</span>' + head + '</div>' +
      body + link + '</div>';
  }
  // ── Weaker signals, collapsed by topic ──────────────────────────────────
  // The block used to be one long scroll of issue cards. It is now grouped by
  // the same topics All Issues by Topic files issues under (CORE_NATIONAL_ISSUES,
  // in its order, then "Other tracked issues"), each topic wearing the same
  // colour (PDXIssueColors) and icon (the topic's own label) and the same branch
  // face. Every topic starts closed with a short count on its face; opening one
  // opens only that one. A topic a reader opened stays open across an in-place
  // repaint of the same profile.
  var weakOpen = {};
  function weakCoreOf(key) {
    try {
      var F = window.PDXIssueFamily;
      if (F && typeof F.coreOf === 'function') { var id = F.coreOf(key); if (id) return id; }
    } catch (e) {}
    try {
      var IC = window.PDXIssueColors;
      if (IC && typeof IC.coreKeyFor === 'function') { var k = IC.coreKeyFor(key); if (k) return k; }
    } catch (e) {}
    try {
      var c = (typeof window.coreIssueForKey === 'function') ? window.coreIssueForKey(key) : null;
      if (c && c.key) return c.key;
    } catch (e) {}
    return '';
  }
  function weakTopics() {
    var out = [];
    try {
      var T = window.PDXStanceTree;
      if (T && typeof T.TOPICS === 'function') out = T.TOPICS() || [];
    } catch (e) { out = []; }
    if (!out.length) {
      try {
        (window.CORE_NATIONAL_ISSUES || []).forEach(function (c) {
          if (c && c.key) out.push({ key: c.key, label: c.label || c.key });
        });
      } catch (e) {}
      out.push({ key: '', label: '🗂 Other tracked issues' });
    }
    return out;
  }
  function weakSkin(coreKey) {
    try {
      var IC = window.PDXIssueColors;
      if (!IC || typeof IC.styleFor !== 'function') return { on: false, style: '' };
      var on = coreKey && typeof IC.isCore === 'function' ? !!IC.isCore(coreKey) : false;
      return { on: on, style: IC.styleFor(coreKey || '') || '' };
    } catch (e) { return { on: false, style: '' }; }
  }
  function weakCountText(list) {
    var w = 0, m = 0;
    list.forEach(function (it) { if (strengthOf(it) === 'weak') w++; else m++; });
    var bits = [];
    if (w) bits.push(w + ' weak signal' + (w === 1 ? '' : 's'));
    if (m) bits.push(m + ' mention' + (m === 1 ? '' : 's'));
    return bits.join(' \u00b7 ');
  }
  function weakSlug(s) { return String(s || 'other').replace(/[^A-Za-z0-9_-]/g, '_'); }
  // One topic opens or closes; no other topic is touched.
  window._pdxEvdWeakToggle = function (btn) {
    try {
      var br = btn && btn.closest ? btn.closest('[data-evd-weak-topic]') : null;
      if (!br) return;
      var open = br.getAttribute('data-pdxtree-open') !== '1';
      br.setAttribute('data-pdxtree-open', open ? '1' : '0');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      var panel = document.getElementById(btn.getAttribute('aria-controls') || '');
      if (panel) { if (open) panel.removeAttribute('hidden'); else panel.setAttribute('hidden', ''); }
      var mk = br.getAttribute('data-evd-weak-mem') || '';
      if (mk) { if (open) weakOpen[mk] = 1; else delete weakOpen[mk]; }
    } catch (e) {}
  };
  function evdWeakHtml(pid, skip, promoBy) {
    var rest = weaker(pid).filter(function (it) { return !skip || skip.indexOf(it) === -1; });
    if (!rest.length) return '';
    var byKey = {}, order = [];
    rest.forEach(function (it) {
      if (!byKey[it.issueKey]) { byKey[it.issueKey] = []; order.push(it.issueKey); }
      byKey[it.issueKey].push(it);
    });
    // Issue keys → topics, in the tree's topic order.
    var byTopic = {};
    order.forEach(function (k) {
      var t = weakCoreOf(k);
      (byTopic[t] || (byTopic[t] = [])).push(k);
    });
    var topics = weakTopics();
    var known = {};
    topics.forEach(function (t) { known[t.key] = 1; });
    // A core key the topic list does not carry is filed under Other.
    Object.keys(byTopic).forEach(function (t) {
      if (t && !known[t]) {
        byTopic[''] = (byTopic[''] || []).concat(byTopic[t]);
        delete byTopic[t];
      }
    });
    var pslug = weakSlug(canon(pid));
    var issueCard = function (k) {
      var ps = promoBy && promoBy[k];
      if (ps) delete promoBy[k];
      return '<div class="evd-card" data-evd-locker-grp="' + esc(k) + '">' +
        '<div class="evd-head"><span class="evd-head-label">' + esc(issueLabel(k)) + '</span></div>' +
        (ps ? saidLineHtml(ps, 'div', 'evd-locker-said', { style: 'margin:0.2rem 0 0.3rem;' }) : '') +
        byKey[k].map(evdWeakCardHtml).join('') +
      '</div>';
    };
    var faces = topics.filter(function (t) { return byTopic[t.key] && byTopic[t.key].length; }).map(function (t) {
      var keys = byTopic[t.key];
      var list = [];
      keys.forEach(function (k) { list = list.concat(byKey[k]); });
      var skin = weakSkin(t.key);
      var mem = canon(pid) + '|' + (t.key || '__other');
      var open = !!weakOpen[mem];
      var panel = 'evd-weak-' + pslug + '-' + weakSlug(t.key || '__other');
      var n = weakCountText(list);
      return '<div class="pdxtree-branch evd-weak-topic' + (skin.on ? ' pdxtree-ic' : '') + '"' +
          (skin.style ? ' style="' + esc(skin.style) + '"' : '') +
          ' data-evd-weak-topic="' + esc(t.key || '__other') + '"' +
          ' data-evd-weak-mem="' + esc(mem) + '"' +
          ' data-pdxtree-open="' + (open ? '1' : '0') + '">' +
          '<button type="button" class="pdxtree-bface evd-weak-face"' +
            ' aria-expanded="' + (open ? 'true' : 'false') + '" aria-controls="' + esc(panel) + '"' +
            ' title="' + esc(t.label + ' \u00b7 ' + n) + '"' +
            ' onclick="window._pdxEvdWeakToggle && window._pdxEvdWeakToggle(this)">' +
            '<span class="pdxtree-caret" aria-hidden="true">\u25b8</span>' +
            '<span class="pdxtree-btitle">' + esc(t.label) + '</span>' +
            '<span class="pdxtree-bn">' + esc(n) + '</span>' +
          '</button>' +
          '<div class="pdxtree-panel evd-weak-panel" id="' + esc(panel) + '"' + (open ? '' : ' hidden') + '>' +
            keys.map(issueCard).join('') +
          '</div>' +
        '</div>';
    });
    return '<div class="modal-section evd-locker-weak" data-evd-locker-weakblock="1">' +
      '<div class="modal-section-title">' + esc(EVD_HEAD) + '</div>' +
      '<p class="evd-foot-note" style="margin-top:0;">' + esc(EVD_NOTE) + '</p>' +
      '<div class="evd-weak-topics" style="display:flex;flex-direction:column;gap:0.4rem;">' + faces.join('') + '</div>' +
    '</div>';
  }
  // The issue card's "📌 Stated stance" lane prints "No curated stance written
  // yet" when no curated card exists. A promoted stance takes that slot. Returns
  // the html and a key → stance map of the stances it could not place (no card
  // for that issue on the tab).
  var EVD_LANE_H = '<div class="evd-lane-h">📌 Stated stance</div>';
  function decorateStanceLanes(html, pid) {
    var rest = {};
    var promo = items(pid).length ? promotedStances(pid) : [];
    promo.forEach(function (ps) {
      var anchor = '';
      try { anchor = typeof window._pdxEvAnchor === 'function' ? window._pdxEvAnchor(pid, ps.key) : ''; } catch (e) { anchor = ''; }
      var start = (html && anchor) ? html.indexOf('id="' + anchor + '"') : -1;
      var tagEnd = start === -1 ? -1 : html.indexOf('>', start);
      var lane = tagEnd === -1 ? -1 : html.indexOf(EVD_LANE_H, tagEnd);
      var next = tagEnd === -1 ? -1 : html.indexOf('class="evd-card', tagEnd);
      if (lane === -1 || (next !== -1 && lane > next)) { rest[ps.key] = ps; return; }
      var from = lane + EVD_LANE_H.length;
      var emptyOpen = '<p class="evd-empty-line">';
      if (html.slice(from, from + emptyOpen.length) !== emptyOpen) {
        // The lane already holds something (a curated badge, or this line):
        // never replaced.
        return;
      }
      var end = html.indexOf('</p>', from);
      if (end === -1) { rest[ps.key] = ps; return; }
      end += 4;
      html = html.slice(0, from) + saidLineHtml(ps, 'div', 'evd-locker-said', { style: 'margin:0.15rem 0;' }) + html.slice(end);
      // The card no longer lacks a stance, so its "◆ Stance not yet written"
      // read badge (and the gap rail) give way to a pipeline-sourced one.
      var head = html.slice(start, lane);
      var fixed = head
        .replace(/class="evd-card evd-gap"/, 'class="evd-card evd-said"')
        .replace(/<span class="evd-read evd-gap">[^<]*<\/span>/, EVD_READ_SAID);
      if (fixed !== head) html = html.slice(0, start) + fixed + html.slice(lane);
    });
    return { html: html, rest: rest };
  }
  var EVD_READ_SAID = '<span class="evd-read evd-said" data-evd-read="pipeline" title="' + esc(PROMO_TITLE) + '">📂 Stance read from the Locker</span>';
  function evdSaidRestHtml(rest) {
    var keys = Object.keys(rest || {});
    if (!keys.length) return '';
    return '<div class="modal-section evd-locker-said-block" data-evd-locker-saidblock="1">' +
      '<div class="modal-section-title">' + esc(EVD_SAID_HEAD) + '</div>' +
      '<p class="evd-foot-note" style="margin-top:0;">' + esc(EVD_SAID_NOTE) + '</p>' +
      keys.map(function (k) { return saidLineHtml(rest[k], 'div', 'evd-locker-said', { issue: true }); }).join('') +
    '</div>';
  }

  // ── 🤝 The pledge rows ───────────────────────────────────────────────────
  // gaps.js prints an open pledge as "Pledge still open — <title>" with an Open
  // gap pill, "no sourced outcome" copy and an ask. Where the Locker holds a
  // strong item on the pledge's issue, that row is replaced by the pledge and
  // its evidence: excerpt, link, attribution, and the row's own lead bar. A
  // weak-only match shows the item AND keeps a light gap note plus the ask.
  // Matched by the gap's own key, so nothing else in the list moves.
  function gapRowHtml(g, its, orig) {
    var strong = its.some(isStrong);
    var open = orig.slice(0, orig.indexOf('>') + 1);
    var ic = (open.match(/\sstyle="[^"]*"/) || [''])[0];
    var barAt = orig.indexOf('<div class="pdxg-row-bar">');
    var tail = barAt === -1 ? '' : orig.slice(barAt, orig.lastIndexOf('</li>'));
    var askAt = orig.indexOf('<p class="pdxg-row-ask">');
    var ask = (!strong && askAt !== -1) ? orig.slice(askAt, barAt === -1 ? orig.lastIndexOf('</li>') : barAt) : '';
    var title = g.label.replace(/^Pledge still open — /, '');
    return '<li class="pdxg-row pdxg-row-locker" data-pdx-gap="' + esc(g.key) + '"' +
        ' data-pdx-gap-locker="' + (strong ? 'strong' : 'weak') + '"' + ic + '>' +
        '<div class="pdxg-row-h">' +
          '<span class="pdxg-row-label">' + esc('Pledge — ' + title) + '</span>' +
          '<span class="pdxg-row-tag pdxg-row-tag-locker" style="color:#f5c842;border-color:rgba(245,200,66,0.45);">' +
            esc(strong ? PLEDGE_TAG : PLEDGE_TAG_WEAK) + '</span>' +
        '</div>' +
        its.map(function (it) { return pledgeLineHtml(it, 'p', 'pdxg-row-locker-line', 'data-pdx-gap-locker-item'); }).join('') +
        '<p class="pdxg-row-detail" style="font-size:0.7rem;color:#7596c0;">' + esc(PLEDGE_NOTE) + '</p>' +
        (strong ? '' :
          '<p class="pdxg-row-gapnote" data-pdx-gap-note="1" style="margin:0.2rem 0 0;font-size:0.66rem;line-height:1.4;color:#7596c0;opacity:0.85;">' +
            esc(PLEDGE_GAP_NOTE) + '</p>') +
        ask + tail +
      '</li>';
  }
  function decorateGaps(html, pid, p, pre) {
    if (!html || !pid || !items(pid).length) return html;
    var G = window.PDXGaps;
    if (!G || typeof G.forPolitician !== 'function') return html;
    var gaps = [];
    try { gaps = G.forPolitician(pid, p, pre) || []; } catch (e) { gaps = []; }
    gaps.forEach(function (g) {
      if (!g || g.type !== 'pending_pledge' || !g.issueKey) return;
      var its = pledgeItems(pid, g.issueKey);
      if (!its.length) return;
      var mark = 'data-pdx-gap="' + esc(g.key) + '"';
      var from = 0, at;
      while ((at = html.indexOf(mark, from)) !== -1) {
        var start = html.lastIndexOf('<li', at);
        var end = html.indexOf('</li>', at);
        if (start === -1 || end === -1) break;
        end += 5;
        var orig = html.slice(start, end);
        if (orig.indexOf('data-pdx-gap-locker=') !== -1) { from = end; continue; }
        var row = gapRowHtml(g, its, orig);
        html = html.slice(0, start) + row + html.slice(end);
        from = start + row.length;
      }
    });
    return html;
  }

  // The Promise Tracker row: the open pledge gains its Locker evidence under it.
  function promiseHtml(id, p, pr) {
    if (!isOpenPledge(pr)) return '';
    var its = pledgeItems(id, pr.issueKey);
    if (!its.length) return '';
    return '<div class="pdx-locker-pledge" data-pdx-locker-pledge="' + esc(pr.issueKey) + '" style="margin-top:0.4rem;">' +
      its.map(function (it) { return pledgeLineHtml(it, 'p', 'pdx-locker-pledge-line', 'data-pdx-locker-pledge-item'); }).join('') +
    '</div>';
  }

  // ── The hooks into the two engines that are not edited for this ─────────
  // word-action.js and profiles-full.js are left byte-identical; their public
  // renderers are wrapped instead. Each wrapper returns the original output
  // untouched when the person has no Locker items.
  function wrap() {
    var WA = window.PDXWordAction;
    if (WA && typeof WA.sectionHtml === 'function' && !WA.sectionHtml.__pdxLocker) {
      var origWA = WA.sectionHtml;
      var w = function (pid, p) {
        var h = origWA.apply(this, arguments);
        if (!h) return h;
        var extra = '';
        try { extra = waHtml(pid, p) || ''; } catch (e) { extra = ''; }
        return extra ? h + extra : h;
      };
      w.__pdxLocker = true;
      WA.sectionHtml = w;
    }
    if (WA && typeof WA.saidBriefHtml === 'function' && !WA.saidBriefHtml.__pdxLocker) {
      var origSB = WA.saidBriefHtml;
      var sb = function (pid) {
        var h = origSB.apply(this, arguments);
        try { return decorateTopRows(h, pid); } catch (e) { return h; }
      };
      sb.__pdxLocker = true;
      WA.saidBriefHtml = sb;
    }
    var RC = window._renderEvidenceConnections;
    if (typeof RC === 'function' && !RC.__pdxLocker) {
      var e = function (id) {
        var h = RC.apply(this, arguments);
        try { h = decorateEvidence(h, id); } catch (er) {}
        var placed = [];
        try { var d = decoratePledges(h, id); h = d.html; placed = d.placed; } catch (er) { placed = []; }
        var promoRest = {};
        try { var sl = decorateStanceLanes(h, id); h = sl.html; promoRest = sl.rest; } catch (er) { promoRest = {}; }
        var extra = '';
        try { extra = evdWeakHtml(id, placed, promoRest) || ''; } catch (er) { extra = ''; }
        try { extra += evdSaidRestHtml(promoRest) || ''; } catch (er) {}
        return extra ? (h || '') + extra : h;
      };
      e.__pdxLocker = true;
      window._renderEvidenceConnections = e;
    }
    var G = window.PDXGaps;
    ['panelHtml', 'sectionHtml'].forEach(function (name) {
      if (!G || typeof G[name] !== 'function' || G[name].__pdxLocker) return;
      var orig = G[name];
      var g = function (pid, p, pre) {
        var h = orig.apply(this, arguments);
        try { return decorateGaps(h, pid, p, pre); } catch (er) { return h; }
      };
      g.__pdxLocker = true;
      G[name] = g;
    });
    var PE = window._pdxPromiseEvidenceLink;
    if (typeof PE === 'function' && !PE.__pdxLocker) {
      var pe = function (id, p, pr) {
        var h = PE.apply(this, arguments);
        var extra = '';
        try { extra = promiseHtml(id, p, pr) || ''; } catch (er) { extra = ''; }
        return extra ? (h || '') + extra : h;
      };
      pe.__pdxLocker = true;
      window._pdxPromiseEvidenceLink = pe;
    }
  }

  // ── The repaint ──────────────────────────────────────────────────────────
  function repaint(pid) {
    try {
      var cur = String(window._pdxCurrentProfileId || '');
      if (!cur || canon(cur) !== pid || typeof window.openModal !== 'function') return;
      // A full document still in flight will repaint the file itself when it
      // lands (and read these items then); repainting now would put the loading
      // shell back over a file the reader is already in.
      var F = window._pdxFullIds;
      if (F && typeof F.has === 'function' && !F.has(cur)) {
        var pend = window._pdxFullPending && window._pdxFullPending[cur];
        if (pend && typeof pend.then === 'function') pend.then(function () { repaint(pid); }, function () {});
        return;
      }
      var body = null, top = 0;
      try { body = document.getElementById('modal-body'); top = body ? body.scrollTop : 0; } catch (e) {}
      window.openModal(cur);
      try { if (body && top) body.scrollTop = top; } catch (e) {}
    } catch (e) {}
  }

  function onBody(body) {
    var r = ingest(body);
    if (!r.added) return r;
    try { wrap(); } catch (e) {}
    try { watchTop(); } catch (e) {}
    try { if (typeof window.PDXDataChanged === 'function') window.PDXDataChanged(); } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('pdx-spotlight-data-updated', { detail: { added: r.added } })); } catch (e) {}
    try { document.dispatchEvent(new CustomEvent('pdx-locker-items', { detail: { added: r.added, pids: r.pids } })); } catch (e) {}
    try { announceVerified(r.pids); } catch (e) {}
    var cur = canon(window._pdxCurrentProfileId || '');
    if (cur && r.pids.indexOf(cur) !== -1) repaint(cur);
    return r;
  }

  // One politician's items, through the endpoint's ?pid= read (a prefix list
  // of that person's blobs). The full list has outgrown the time the CDN waits
  // for it, so a person file asks for its own politician first; the items fold
  // in through the same ingest and repaint. The full list is read only when the
  // page's politician cannot be told (load() below).
  var loadingFor = {};
  function pidIds(pid) {
    var out = [];
    var add = function (x) {
      x = String(x == null ? '' : x).trim();
      if (x && /^[A-Za-z0-9_-]{1,80}$/.test(x) && out.indexOf(x) === -1) out.push(x);
    };
    add(pid); add(canon(pid));
    try { if (typeof window.PDXCanonicalPid === 'function') add(window.PDXCanonicalPid(pid)); } catch (e) {}
    return out.slice(0, 6);
  }
  function loadFor(pid) {
    var ids = pidIds(pid);
    if (!ids.length) return Promise.resolve(null);
    var k = ids.join(',');
    if (loadingFor[k]) return loadingFor[k];
    if (typeof fetch !== 'function') return (loadingFor[k] = Promise.resolve(null));
    loadingFor[k] = fetch(ENDPOINT + '?pid=' + encodeURIComponent(k), { headers: { accept: 'application/json' } })
      .then(function (res) { return res && res.ok ? res.json() : null; })
      .then(function (body) { return (body && body.count) ? onBody(body) : null; })
      .catch(function () { return null; });
    return loadingFor[k];
  }
  function pagePid() {
    try {
      var m = /^\/p\/([^\/?#]+)/.exec(String((window.location && window.location.pathname) || ''));
      if (m) return decodeURIComponent(m[1]);
    } catch (e) {}
    try { return String(window._pdxCurrentProfileId || ''); } catch (e) { return ''; }
  }

  function load() {
    if (loading) return loading;
    // A person page reads only its own politician (?pid=, a prefix read of that
    // person's blobs). The whole-store list is 30,000+ blobs and is served cut
    // off, so it added nothing a person page could rely on; it is read only when
    // the page's politician cannot be told.
    var pp = '';
    try { pp = pagePid(); } catch (e) { pp = ''; }
    if (pp) return (loading = loadFor(pp));
    if (typeof fetch !== 'function') return (loading = Promise.resolve(null));
    loading = fetch(ENDPOINT, { headers: { accept: 'application/json' } })
      .then(function (res) { return res && res.ok ? res.json() : null; })
      .then(function (body) { return (body && body.count) ? onBody(body) : null; })
      .catch(function () { return null; });
    return loading;
  }

  // ── FORMAL-RECORD MATCHING (strongest campaign claims) ──────────────────
  // A Locker item is what a politician SAID (layer "stated"). It only enters
  // the formal-record layer — and so Word vs Action's figure — when it is
  // independently matched to an official record. The matcher is deliberately
  // narrow:
  //   · only the members in FORMAL_MATCH_MEMBERS (each already holds strong
  //     Locker claims) and only the issues in FORMAL_MATCH_ISSUES;
  //   · only the issue's promoted pipeline stance, which is strong (a weak
  //     read, a mention, an even split or an issue a curated card already
  //     speaks for never gets this far — see promotedStance);
  //   · the claim must NAME the measure: its bill number ("H.R. 5376") or its
  //     title ("Inflation Reduction Act"). A shared subject word is not a match;
  //   · the record must be this member's own substantive act on that measure —
  //     a roll call cast yea/nay or a sponsorship/co-sponsorship — already
  //     mapped by the record ingest to the SAME issue key. Procedural votes and
  //     amendments do not count;
  //   · the act's direction is read by the shared record engine
  //     (_issueRecordSummary) against the claim's side. A record that points
  //     the other way is still a match: it is reported, and counted, as the
  //     contradiction it is. Only a record with no direction is no match.
  // The record is read from the warm voting-record cache. Until it is warm the
  // claim stays a stated position, exactly as before. Pure: nothing ingested
  // is mutated; the match is returned alongside the item.
  var FORMAL_MATCH_ISSUES = { healthcare_costs: 1, cost_living: 1 };
  var FORMAL_MATCH_MEMBERS = {
    james_talarico: 1, gina_hinojosa: 1, greg_abbott: 1, ken_paxton: 1, dan_patrick: 1,
    john_cornyn: 1, chip_roy: 1, aoc: 1, khanna: 1, boebert: 1, roger_williams: 1, tom_cole: 1
  };
  var FORMAL_BALLOTS = { yea: 1, nay: 1, aye: 1, no: 1, yes: 1 };

  function _reEsc(x) { return String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  function _flat(t) {
    return String(t == null ? '' : t).toLowerCase().replace(/&amp;/g, '&')
      .replace(/[“”"‘’'.,:;()–—-]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // "H.R. 5376" → /H\.?\s?R\.?\s?5376\b/ ; "S. 56" needs its dot (an "S 56" is too loose).
  function numberNamedIn(text, number) {
    var m = /^\s*([A-Za-z.\s]+?)\s*(\d+)\s*$/.exec(String(number || ''));
    if (!m) return false;
    var letters = m[1].replace(/[^A-Za-z]/g, '');
    if (!letters) return false;
    var body = letters.split('').map(function (c, i) {
      return _reEsc(c) + (letters.length === 1 ? '\\.' : '\\.?') + (i < letters.length - 1 ? '\\s?' : '');
    }).join('');
    return new RegExp('(?:^|[^A-Za-z])' + body + '\\s?' + m[2] + '(?!\\d)', 'i').test(String(text || ''));
  }
  // The measure's own title, without a trailing "of 2022", as words in the claim.
  // At least two words and an "Act"/"Resolution" noun, so a generic word never matches.
  function titleNamedIn(text, title) {
    var t = _flat(String(title || '').replace(/\s+of\s+\d{4}\s*$/i, ''));
    if (!/\b(act|resolution)\b/.test(t) || t.split(' ').length < 2 || t.length > 90) return false;
    return (' ' + _flat(text) + ' ').indexOf(' ' + t + ' ') !== -1;
  }
  function measureNamedIn(text, rec) {
    return numberNamedIn(text, rec && rec.number) || titleNamedIn(text, rec && rec.title);
  }
  function substantiveAct(rec) {
    if (!rec || rec.isProcedural || rec.isAmendment) return false;
    if (rec.kind === 'position') return rec.supports === true || rec.supports === false;
    return FORMAL_BALLOTS[String(rec.position || '').toLowerCase()] === 1;
  }

  /**
   * The formal-record match for one member + issue, or null. Shape:
   *   { key, side, verified: true, layer: 'formal', claim (the Locker item),
   *     records (the matched acts), measures [{ number, title }], summary
   *     (the record engine's verdict for these acts against the claim's side),
   *     token: 'consistent'|'contradicts' }
   */
  function formalMatch(pid, key) {
    if (!pid || !FORMAL_MATCH_ISSUES[key]) return null;
    var id = canon(pid);
    if (!FORMAL_MATCH_MEMBERS[id] && !FORMAL_MATCH_MEMBERS[String(pid)]) return null;
    var ps = promotedStance(pid, key);
    if (!ps || ps.strength !== 'strong') return null;
    var recs = null;
    try { recs = (typeof window._pdxRecordIssueItems === 'function') ? window._pdxRecordIssueItems(pid, key) : null; } catch (e) { recs = null; }
    if ((!recs || !recs.length) && id !== String(pid)) {
      try { recs = window._pdxRecordIssueItems(id, key); } catch (e) { recs = null; }
    }
    if (!recs || !recs.length || typeof window._issueRecordSummary !== 'function') return null;
    var claims = ps.items.filter(function (it) {
      return isStrong(it) && it.pipeline && it.pipeline.position === ps.side && String(it.pipeline.excerpt || '').trim();
    });
    for (var i = 0; i < claims.length; i++) {
      var claim = claims[i], text = claim.pipeline.excerpt;
      var hit = recs.filter(function (r) { return substantiveAct(r) && measureNamedIn(text, r); });
      if (!hit.length) continue;
      var sum = null;
      try { sum = window._issueRecordSummary(key, ps.side, hit); } catch (e) { sum = null; }
      if (!sum || (sum.netVerdict !== 'consistent' && sum.netVerdict !== 'contradicts')) continue;
      var seen = {}, measures = [];
      hit.forEach(function (r) {
        var k = String(r.measureId != null ? r.measureId : (r.number || r.title));
        if (seen[k]) return;
        seen[k] = 1;
        measures.push({ number: r.number || null, title: r.title || '' });
      });
      return {
        key: key, side: ps.side, verified: true, layer: 'formal',
        claim: claim, records: hit, measures: measures, summary: sum, token: sum.netVerdict
      };
    }
    return null;
  }
  /** Every verified claim for a member (one per issue at most). */
  function formalMatches(pid) {
    var out = [];
    Object.keys(FORMAL_MATCH_ISSUES).forEach(function (k) {
      var m = formalMatch(pid, k);
      if (m) out.push(m);
    });
    return out;
  }
  // Tell Word vs Action a member now has a verified claim (it repaints its figure).
  function announceVerified(pids) {
    (pids || []).forEach(function (id) {
      var n = 0;
      try { n = formalMatches(id).length; } catch (e) { n = 0; }
      if (!n) return;
      try { window.dispatchEvent(new CustomEvent('pdx-locker-verified', { detail: { pid: id } })); } catch (e) {}
    });
  }

  window.PDXProfileLocker = {
    ENDPOINT: ENDPOINT, HEAD: HEAD, WA_NOTE: WA_NOTE, TREE_NOTE: TREE_NOTE, POS: POS,
    ingest: ingest, onBody: onBody, load: load, loadFor: loadFor,
    items: items, forIssue: forIssue,
    treeLeafHtml: treeLeafHtml, treeFootHtml: treeFootHtml, treeLineHtml: treeLineHtml,
    waMatches: waMatches, waHtml: waHtml,
    STRONG_MIN: STRONG_MIN, WEAK_MIN: WEAK_MIN, WEAK_BADGE: WEAK_BADGE, MENTION_LABEL: MENTION_LABEL,
    strengthOf: strengthOf, weaker: weaker, evdWeakHtml: evdWeakHtml,
    cleanReadableText: cleanReadableText, readableWeaker: readableWeaker,
    conflictOf: conflictOf, conflictText: conflictText, conflictHtml: conflictHtml,
    decorateEvidence: decorateEvidence, wrap: wrap,
    pledgeMatches: pledgeMatches, pledgesFor: pledgesFor, decorateGaps: decorateGaps,
    decoratePledges: decoratePledges, promiseHtml: promiseHtml,
    PLEDGE_NOTE: PLEDGE_NOTE, PLEDGE_GAP_NOTE: PLEDGE_GAP_NOTE,
    REVIEWED_LABEL: REVIEWED_LABEL, reviewOf: reviewOf, reviewedHtml: reviewedHtml,
    PROMOTE_WEAK_N: PROMOTE_WEAK_N, PROMO_TAG: PROMO_TAG, PROMO_STRONG_BADGE: PROMO_STRONG_BADGE,
    promotedStance: promotedStance, promotedStances: promotedStances, saidLineHtml: saidLineHtml,
    CONSISTENCY: CONSISTENCY, consistencyOf: consistencyOf, consistencyFromItems: consistencyFromItems,
    consistencyText: consistencyText, consistencyChipHtml: consistencyChipHtml,
    decorateTopRows: decorateTopRows, decorateTopDom: decorateTopDom,
    curatedOn: curatedOn, decorateStanceLanes: decorateStanceLanes,
    FORMAL_MATCH_ISSUES: FORMAL_MATCH_ISSUES, FORMAL_MATCH_MEMBERS: FORMAL_MATCH_MEMBERS,
    formalMatch: formalMatch, formalMatches: formalMatches, measureNamedIn: measureNamedIn,
    // Test seam: forget everything ingested (does not touch SPOTLIGHT_DATA).
    _reset: function () { byPid = {}; loading = null; loadingFor = {}; }
  };

  // The 🕑 Activity badge's hook (profiles-full.js _pdxNewestEvidenceTs): the
  // capture date of every item held for a person — strong, weak and mention —
  // so freshness reflects the newest pipeline read, not a static timestamp.
  window._pdxLockerItemDates = function (pid) {
    try {
      return items(pid).map(function (it) {
        return (it.pipeline && it.pipeline.captured) || it.date || '';
      }).filter(Boolean);
    } catch (e) { return []; }
  };

  // Word vs Action's formal-record hook (word-action.js wordLedger): the
  // Locker claims this member has matched to a formal record (formalMatch).
  window._pdxLockerFormalMatches = function (pid) {
    try { return formalMatches(pid); } catch (e) { return []; }
  };

  // The word-first letterhead's citation hook (word-action.js): a strong item
  // on the same issue stating the same side is a sourced statement, and its
  // link cites a stated position whose card has none. Weak reads never cite.
  window._pdxSaidCitation = function (pid, key, side) {
    try {
      var its = forIssue(pid, key);
      for (var i = 0; i < its.length; i++) {
        var it = its[i];
        if (!isStrong(it) || !it.pipeline || it.pipeline.position !== side) continue;
        var src = it.source || {};
        if (/^https?:\/\//.test(String(src.url || ''))) return { url: src.url, label: src.label || 'Evidence Locker' };
      }
    } catch (e) {}
    return null;
  };

  // The word-first letterhead's promoted-stance hook (word-action.js): the
  // issues with no curated stance where Locker evidence leans one way, as rows
  // for the top section's "Said" list. Display only — never a score input.
  window._pdxLockerSaidRows = function (pid) {
    try {
      if (!items(pid).length) return [];
      return promotedStances(pid).map(function (ps) {
        var src = (ps.items[0] && ps.items[0].source) || {};
        return {
          key: ps.key, label: issueLabel(ps.key), side: ps.side, sideLabel: ps.label,
          strength: ps.strength, n: ps.items.length, source: 'pipeline',
          url: String(src.url || ''), sourceLabel: String(src.label || 'Evidence Locker')
        };
      });
    } catch (e) { return []; }
  };

  // ── ✒️ The top section's "Said" rows ─────────────────────────────────────
  // word-action.js prints a promoted row's bar as its own chips (side, lane tag,
  // strength). That file is a twin-boot engine and is not edited, so the bar is
  // swapped here for the lane tag plus the shared "Said:" line, word for word
  // what the tree, the Evidence tab and Word vs Action print. Two seams: the
  // exported saidBriefHtml (string callers) and, on the live page, the mounted
  // rows (the hero mounts and repaints through innerHTML inside word-action.js).
  var TOP_BAR = '<span class="pdxwa-shape-bar">';
  var TOP_TAG_RE = /<span class="pdxwa-said-tag pdxwa-said-tag-pipeline"[^>]*>[^<]*<\/span>/;
  function topLineHtml(pid, key, side) {
    var ps = promotedStance(pid, key);
    if (!ps || (side && ps.side !== side)) return '';
    return saidLineHtml(ps, 'span', 'pdxwa-said-line', { bare: true, style: 'display:inline;margin:0;' });
  }
  function decorateTopRows(html, pid) {
    if (!html || html.indexOf('data-pdx-locker-said="') === -1) return html;
    var re = /<li class="pdxwa-shape-row pdxwa-said-row"[^>]*data-pdx-locker-said="([^"]+)" data-pdx-locker-said-side="([^"]*)"[^>]*>/g;
    var out = '', last = 0, m;
    while ((m = re.exec(html))) {
      var rowEnd = html.indexOf('</li>', re.lastIndex);
      var bar = html.indexOf(TOP_BAR, re.lastIndex);
      if (rowEnd === -1 || bar === -1 || bar > rowEnd) continue;
      var st = html.indexOf('class="pdxwa-said-strength', bar);
      var stEnd = st === -1 ? -1 : html.indexOf('</span>', st);
      var barEnd = stEnd === -1 ? -1 : html.indexOf('</span>', stEnd + 7);
      if (barEnd === -1 || barEnd > rowEnd) continue;
      var inner = html.slice(bar + TOP_BAR.length, barEnd);
      var line = topLineHtml(pid, m[1], m[2]);
      var tag = (inner.match(TOP_TAG_RE) || [''])[0];
      if (!line) continue;
      out += html.slice(last, bar + TOP_BAR.length) + tag + line;
      last = barEnd;
    }
    return last ? out + html.slice(last) : html;
  }
  function decorateTopDom(root) {
    try {
      var rows = (root || document).querySelectorAll('li.pdxwa-said-row[data-pdx-locker-said]:not([data-pdx-locker-line])');
      for (var i = 0; i < rows.length; i++) {
        var li = rows[i];
        li.setAttribute('data-pdx-locker-line', '1');
        var bar = li.querySelector('.pdxwa-shape-bar');
        if (!bar || bar.querySelector('.pdx-locker-said')) continue;
        var door = li.querySelector('[data-pdxst-pid]');
        var pid = (door && door.getAttribute('data-pdxst-pid')) || String(window._pdxCurrentProfileId || '');
        var line = topLineHtml(pid, li.getAttribute('data-pdx-locker-said'), li.getAttribute('data-pdx-locker-said-side'));
        if (!line) continue;
        var tag = bar.querySelector('.pdxwa-said-tag-pipeline');
        bar.innerHTML = (tag ? tag.outerHTML : '') + line;
      }
    } catch (e) {}
  }
  var topObs = null;
  function watchTop() {
    if (topObs || typeof MutationObserver !== 'function' || typeof document === 'undefined' || !document.documentElement) return;
    try {
      topObs = new MutationObserver(function () {
        if (document.querySelector('li.pdxwa-said-row[data-pdx-locker-said]:not([data-pdx-locker-line])')) decorateTopDom(document);
      });
      topObs.observe(document.documentElement, { childList: true, subtree: true });
      decorateTopDom(document);
    } catch (e) { topObs = null; }
  }

  // Person document only: index.html and the Locker page fold these items
  // through spotlight-cards-data.js already.
  wrap();
  try { document.addEventListener('DOMContentLoaded', wrap); } catch (e) {}
  if (window.__PDX_PERSON_DOC) load();
})();
