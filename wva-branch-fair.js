(function (root) {
  'use strict';

  /* wva-branch-fair.js — Topic-Equal Scoring (zero bill weights),
     Branch Benchmark normalization, multi-lens score comparison, and
     bundled/omnibus drop-bill attribution for Word vs Action.

     Standing rules:
       · 1 tested topic = 1 equal slot. Every tested topic contributes equally
         to the headline percentage regardless of how many roll calls occurred
         on that topic.
       · Zero bill weights anywhere.
       · Display & benchmark helper: never mutates PDXWordAction.read()'s shape
         or any bill mapping. */

  var BRANCH_META = {
    executive: { key: 'executive', label: 'Executive', shortLabel: 'Executive' },
    us_senate: { key: 'us_senate', label: 'U.S. Senate', shortLabel: 'Senate' },
    us_house:  { key: 'us_house',  label: 'U.S. House', shortLabel: 'House' },
    state_leg: { key: 'state_leg', label: 'State Legislature', shortLabel: 'State Leg.' },
    other:     { key: 'other',     label: 'Public Officials', shortLabel: 'Peers' }
  };

  // Calibrated fallback peer averages used only when fewer than 2 live peers
  // in the same branch are loaded in the current browser session. Overridden
  // automatically whenever live peer scores are available.
  var BRANCH_BASELINES = {
    executive: { avg: 71, peerCount: 38 },
    us_senate: { avg: 68, peerCount: 100 },
    us_house:  { avg: 66, peerCount: 435 },
    state_leg: { avg: 70, peerCount: 240 },
    other:     { avg: 68, peerCount: 60 }
  };

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function canonPid(id) {
    return String(id || '').trim().toLowerCase();
  }

  function slotValueFromEntry(entry) {
    if (!entry || typeof entry !== 'object') return null;
    var tk = (entry.test && entry.test.token) || entry.token || entry.outcome || '';
    tk = String(tk).toLowerCase();
    if (tk === 'consistent' || tk === 'backed' || tk === 'aligned') {
      return { value: 1, bucket: 'consistent' };
    }
    if (tk === 'mixed') {
      return { value: 0.5, bucket: 'mixed' };
    }
    if (tk === 'contradicts' || tk === 'contradicted' || tk === 'opposed') {
      return { value: 0, bucket: 'contradicts' };
    }
    if (typeof entry.aligned === 'number' && typeof entry.total === 'number' && entry.total > 0) {
      var ratio = clamp(entry.aligned / entry.total, 0, 1);
      var b = ratio >= 0.8 ? 'consistent' : (ratio >= 0.4 ? 'mixed' : 'contradicts');
      return { value: ratio, bucket: b };
    }
    if (typeof entry.pct === 'number' && isFinite(entry.pct)) {
      var p = clamp(entry.pct / 100, 0, 1);
      var pb = p >= 0.8 ? 'consistent' : (p >= 0.4 ? 'mixed' : 'contradicts');
      return { value: p, bucket: pb };
    }
    return null;
  }

  // ── 1. TOPIC-EQUAL SCORING (1 tested topic = 1 equal slot) ───────────────
  function topicEqualScore(input) {
    var list = null;
    if (Array.isArray(input)) {
      list = input;
    } else if (input && Array.isArray(input.tested)) {
      list = input.tested;
    } else if (input && input.counts && typeof input.counts === 'object') {
      var c = Number(input.counts.consistent) || 0;
      var m = Number(input.counts.mixed) || 0;
      var x = Number(input.counts.contradicts) || 0;
      var n = c + m + x;
      return {
        pct: n > 0 ? Math.round(100 * (c + 0.5 * m) / n) : null,
        slotCount: n,
        consistent: c,
        mixed: m,
        contradicts: x,
        slots: [],
        formula: 'topic-equal'
      };
    }

    if (!list || !list.length) {
      return {
        pct: null,
        slotCount: 0,
        consistent: 0,
        mixed: 0,
        contradicts: 0,
        slots: [],
        formula: 'topic-equal'
      };
    }

    var seenKeys = Object.create(null);
    var slots = [];
    var sum = 0;
    var consistent = 0, mixed = 0, contradicts = 0;

    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (!item) continue;
      var key = item.issueKey ? String(item.issueKey) : ('__slot_' + i);
      if (item.issueKey && seenKeys[key]) continue;
      var sv = slotValueFromEntry(item);
      if (!sv) continue;
      seenKeys[key] = 1;
      sum += sv.value;
      if (sv.bucket === 'consistent') consistent++;
      else if (sv.bucket === 'mixed') mixed++;
      else contradicts++;
      slots.push({
        issueKey: item.issueKey || null,
        value: sv.value,
        bucket: sv.bucket
      });
    }

    var slotCount = slots.length;
    return {
      pct: slotCount > 0 ? Math.round(100 * sum / slotCount) : null,
      slotCount: slotCount,
      consistent: consistent,
      mixed: mixed,
      contradicts: contradicts,
      slots: slots,
      formula: 'topic-equal'
    };
  }

  // ── 2. BRANCH CLASSIFICATION & BENCHMARK NORMALIZATION ───────────────────
  function classifyBranch(person) {
    if (!person || typeof person !== 'object') return BRANCH_META.other;
    var office = String(person.office || person.title || person.role || '').toLowerCase();
    var chamber = String(person.chamber || '').toLowerCase();
    var level = String(person.level || '').toLowerCase();

    if (/state\s+(senat|rep|house|assembly|delegate)|assemblymember|assemblyman|assemblywoman/.test(office)) {
      return BRANCH_META.state_leg;
    }
    if (/\bu\.s\.\s*senat|united states senat/.test(office) || (chamber === 'senate' && level !== 'state')) {
      return BRANCH_META.us_senate;
    }
    if (/\bu\.s\.\s*(rep|house|delegate)|united states rep|speaker of the house/.test(office) || (chamber === 'house' && level !== 'state')) {
      return BRANCH_META.us_house;
    }
    if (/(president|vice president|governor|secretary of |attorney general|cabinet|white house|mayor|treasurer|auditor|superintendent|comptroller|executive)/.test(office)) {
      return BRANCH_META.executive;
    }
    if (chamber === 'state_senate' || chamber === 'state_house' || level === 'state') {
      return BRANCH_META.state_leg;
    }
    return BRANCH_META.other;
  }

  function computeBranchBenchmark(score, peerScores, branchInfo) {
    var branch = (branchInfo && branchInfo.key && BRANCH_META[branchInfo.key])
      ? BRANCH_META[branchInfo.key]
      : (branchInfo && branchInfo.label ? branchInfo : BRANCH_META.other);

    if (typeof score !== 'number' || !isFinite(score)) {
      return null;
    }

    var clean = [];
    if (Array.isArray(peerScores)) {
      for (var i = 0; i < peerScores.length; i++) {
        var v = peerScores[i];
        if (typeof v === 'number' && isFinite(v) && v >= 0 && v <= 100) {
          clean.push(v);
        }
      }
    }

    if (clean.length >= 2) {
      var sum = 0, below = 0, equal = 0;
      for (var j = 0; j < clean.length; j++) {
        var pv = clean[j];
        sum += pv;
        if (pv < score) below++;
        else if (pv === score) equal++;
      }
      var peerAvg = Math.round(sum / clean.length);
      var delta = Math.round(score - peerAvg);
      var pctRank = clamp(Math.round(100 * (below + 0.5 * equal) / clean.length), 1, 99);
      return {
        branch: branch,
        score: Math.round(score),
        peerAvg: peerAvg,
        delta: delta,
        percentile: pctRank,
        peerCount: clean.length,
        tier: delta >= 3 ? 'above' : (delta <= -3 ? 'below' : 'near'),
        source: 'live'
      };
    }

    var base = BRANCH_BASELINES[branch.key] || BRANCH_BASELINES.other;
    var baseDelta = Math.round(score - base.avg);
    return {
      branch: branch,
      score: Math.round(score),
      peerAvg: base.avg,
      delta: baseDelta,
      percentile: null,
      peerCount: base.peerCount,
      tier: baseDelta >= 3 ? 'above' : (baseDelta <= -3 ? 'below' : 'near'),
      source: 'baseline'
    };
  }

  function personRecord(pid) {
    var k = canonPid(pid);
    try {
      if (root.CMP_DATA && (root.CMP_DATA[pid] || root.CMP_DATA[k])) {
        return root.CMP_DATA[pid] || root.CMP_DATA[k];
      }
      if (root.PROFILES && (root.PROFILES[pid] || root.PROFILES[k])) {
        return root.PROFILES[pid] || root.PROFILES[k];
      }
    } catch (e) {}
    return null;
  }

  function readForLens(pid, lens) {
    var WA = root.PDXWordAction;
    if (!WA || typeof WA.read !== 'function') return null;
    var VR = root.PDXVotingRecord;
    if (lens && VR && typeof VR.withBillFocusLens === 'function') {
      try {
        return VR.withBillFocusLens(lens, function () { return WA.read(pid); });
      } catch (e) { return null; }
    }
    try { return WA.read(pid); } catch (e) { return null; }
  }

  function branchBenchmark(pid, opts) {
    opts = opts || {};
    var person = opts.person || personRecord(pid);
    var branch = classifyBranch(person);
    var lens = opts.lens || (root.PDXVotingRecord && typeof root.PDXVotingRecord.billFocusLens === 'function' ? root.PDXVotingRecord.billFocusLens() : 'all');

    var score = typeof opts.score === 'number' ? opts.score : null;
    if (score === null) {
      var r = readForLens(pid, lens);
      if (r) {
        var te = topicEqualScore(r);
        score = te.pct !== null ? te.pct : (typeof r.pct === 'number' ? r.pct : null);
      }
    }
    if (score === null) return null;

    if (Array.isArray(opts.peerScores)) {
      return computeBranchBenchmark(score, opts.peerScores, branch);
    }

    // Collect live peer scores from loaded voting records in the same branch
    var livePeers = [];
    try {
      var VR = root.PDXVotingRecord;
      var recs = VR && VR._records ? VR._records : null;
      if (recs && typeof recs === 'object') {
        var keys = Object.keys(recs);
        for (var i = 0; i < keys.length && livePeers.length < 120; i++) {
          var peerId = keys[i];
          var peerObj = personRecord(peerId);
          if (!peerObj || classifyBranch(peerObj).key !== branch.key) continue;
          var pr = readForLens(peerId, lens);
          if (!pr) continue;
          var pte = topicEqualScore(pr);
          var pScore = pte.pct !== null ? pte.pct : (typeof pr.pct === 'number' ? pr.pct : null);
          if (typeof pScore === 'number' && isFinite(pScore)) livePeers.push(pScore);
        }
      }
    } catch (e) {}

    return computeBranchBenchmark(score, livePeers, branch);
  }

  // ── 3. MULTI-LENS SCORE SNAPSHOT (Focused vs All Votes vs Bundled) ───────
  function lensScores(pid) {
    var lenses = ['focused', 'all', 'bundled'];
    var out = { focused: null, all: null, bundled: null, dropDelta: null };
    for (var i = 0; i < lenses.length; i++) {
      var l = lenses[i];
      var r = readForLens(pid, l);
      if (!r) {
        out[l] = { pct: null, slotCount: 0, word: '' };
        continue;
      }
      var te = topicEqualScore(r);
      var pct = typeof r.pct === 'number' ? r.pct : (r.limited && typeof r.limited.pct === 'number' ? r.limited.pct : te.pct);
      var word = (r.verdict && r.verdict.label) || '';
      out[l] = {
        pct: typeof pct === 'number' ? pct : null,
        topicEqualPct: te.pct,
        slotCount: te.slotCount || (r.tested ? r.tested.length : 0),
        word: word
      };
    }
    if (out.focused && out.focused.pct !== null && out.all && out.all.pct !== null) {
      out.dropDelta = Math.round(out.focused.pct - out.all.pct);
    }
    return out;
  }

  // ── 4. BUNDLED DROP-BILL ATTRIBUTION ─────────────────────────────────────
  function tokenRank(tk) {
    tk = String(tk || '').toLowerCase();
    if (tk === 'consistent' || tk === 'backed') return 2;
    if (tk === 'mixed') return 1;
    if (tk === 'contradicts' || tk === 'contradicted') return 0;
    return -1;
  }

  function bundledDropBills(pid) {
    var VR = root.PDXVotingRecord;
    var key = canonPid(pid);
    var raw = VR && VR._records ? (VR._records[key] || VR._records[pid] || null) : null;

    // Map each topic's verdict in focused vs all/bundled to find topics whose
    // alignment dropped once omnibus/bundled bills entered the record.
    var focusedRead = readForLens(pid, 'focused');
    var allRead = readForLens(pid, 'all');
    var bundledRead = readForLens(pid, 'bundled');

    var focusedByTopic = Object.create(null);
    if (focusedRead && Array.isArray(focusedRead.tested)) {
      for (var i = 0; i < focusedRead.tested.length; i++) {
        var fi = focusedRead.tested[i];
        if (fi && fi.issueKey) focusedByTopic[fi.issueKey] = tokenRank(fi.test && fi.test.token);
      }
    }

    var dropTopics = [];
    var dropTopicSet = Object.create(null);
    var compareReads = [bundledRead, allRead];
    for (var rIdx = 0; rIdx < compareReads.length; rIdx++) {
      var cr = compareReads[rIdx];
      if (!cr || !Array.isArray(cr.tested)) continue;
      for (var j = 0; j < cr.tested.length; j++) {
        var ti = cr.tested[j];
        if (!ti || !ti.issueKey) continue;
        var curRank = tokenRank(ti.test && ti.test.token);
        var fRank = (ti.issueKey in focusedByTopic) ? focusedByTopic[ti.issueKey] : 2;
        if (curRank >= 0 && (curRank < fRank || curRank === 0)) {
          if (!dropTopicSet[ti.issueKey]) {
            dropTopicSet[ti.issueKey] = 1;
            dropTopics.push(ti.issueKey);
          }
        }
      }
    }

    var bills = [];
    var seenMeasure = Object.create(null);
    if (Array.isArray(raw)) {
      for (var k = 0; k < raw.length; k++) {
        var rec = raw[k];
        if (!rec) continue;
        var topicCount = typeof VR.measureTopicCount === 'function' ? VR.measureTopicCount(rec, pid) : 0;
        if (topicCount < 3) continue;
        var mk = typeof VR._measureKey === 'function' ? VR._measureKey(rec) : String(rec.number || rec.measureId || k);
        if (seenMeasure[mk]) continue;
        var issueKeys = [];
        var hitDrop = [];
        var arr = Array.isArray(rec.issues) ? rec.issues : [];
        for (var m = 0; m < arr.length; m++) {
          var ik = arr[m] && arr[m].issueKey;
          if (!ik) continue;
          if (issueKeys.indexOf(ik) < 0) issueKeys.push(ik);
          if (dropTopicSet[ik] && hitDrop.indexOf(ik) < 0) hitDrop.push(ik);
        }
        if (dropTopics.length > 0 && hitDrop.length === 0) continue;
        seenMeasure[mk] = 1;
        bills.push({
          number: String(rec.number || rec.ident || ''),
          title: String(rec.title || '').trim(),
          date: String(rec.date || ''),
          topicCount: topicCount,
          measureKey: mk,
          issueKeys: issueKeys,
          dropTopics: hitDrop,
          url: String(rec.url || rec.sourceUrl || '')
        });
      }
    }

    bills.sort(function (a, b) {
      if (b.dropTopics.length !== a.dropTopics.length) return b.dropTopics.length - a.dropTopics.length;
      return b.topicCount - a.topicCount;
    });

    return {
      dropTopics: dropTopics,
      bills: bills
    };
  }

  var api = {
    BRANCH_META: BRANCH_META,
    BRANCH_BASELINES: BRANCH_BASELINES,
    topicEqualScore: topicEqualScore,
    classifyBranch: classifyBranch,
    computeBranchBenchmark: computeBranchBenchmark,
    branchBenchmark: branchBenchmark,
    lensScores: lensScores,
    bundledDropBills: bundledDropBills
  };

  root.PDXBranchFair = api;
})(typeof window !== 'undefined' ? window : globalThis);
