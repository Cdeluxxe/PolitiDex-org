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

  // THE SLOT VALUE IS THE TOPIC'S ACTUAL MATCH PERCENTAGE (Colt, Dec 28 2026:
  // "We got rid of that and it should be the actual"). A topic used to be
  // snapped to its label: consistent 1, mixed 0.5, contradicts 0. Trump's
  // states_federal_power is 83% matched in Focused but labelled mixed, so it
  // counted 0.5. Now the slot is the topic's own score: test.score / 100, then
  // aligned / total, then pct. The label is only the fallback when the topic
  // carries no numeric score, and it still names the bucket and the word.
  function bucketFromToken(tk) {
    if (tk === 'consistent' || tk === 'backed' || tk === 'aligned') return 'consistent';
    if (tk === 'mixed') return 'mixed';
    if (tk === 'contradicts' || tk === 'contradicted' || tk === 'opposed') return 'contradicts';
    return '';
  }
  function bucketFromRatio(v) {
    return v >= 0.8 ? 'consistent' : (v >= 0.4 ? 'mixed' : 'contradicts');
  }
  function slotValueFromEntry(entry) {
    if (!entry || typeof entry !== 'object') return null;
    var tk = (entry.test && entry.test.token) || entry.token || entry.outcome || '';
    tk = String(tk).toLowerCase();
    var bucket = bucketFromToken(tk);
    var value = null;
    if (entry.test && typeof entry.test.score === 'number' && isFinite(entry.test.score)) {
      value = clamp(entry.test.score / 100, 0, 1);
    } else if (typeof entry.score === 'number' && isFinite(entry.score)) {
      value = clamp(entry.score / 100, 0, 1);
    } else if (typeof entry.aligned === 'number' && typeof entry.total === 'number' && entry.total > 0) {
      value = clamp(entry.aligned / entry.total, 0, 1);
    } else if (typeof entry.pct === 'number' && isFinite(entry.pct)) {
      value = clamp(entry.pct / 100, 0, 1);
    }
    if (value !== null) return { value: value, bucket: bucket || bucketFromRatio(value) };
    if (bucket === 'consistent') return { value: 1, bucket: 'consistent' };
    if (bucket === 'mixed') return { value: 0.5, bucket: 'mixed' };
    if (bucket === 'contradicts') return { value: 0, bucket: 'contradicts' };
    return null;
  }

  // ── PER-TOPIC EVIDENCE WEIGHT RAMP (Colt, Dec 26 2026) ───────────────────
  // A tested topic's slot grows with how many judged actions sit behind it:
  //   1 action  -> 0.25 (quarter)
  //   2 actions -> 0.50 (half)
  //   3 actions -> 0.75 (three-quarters)
  //   4+ actions -> 1.0 (full topic slot)
  // The action count is read from test.judged, then judged, actionCount, total.
  // An entry with none of those fields keeps a full 1.0 slot (older fixtures).
  function actionCountFromEntry(entry) {
    if (root.PDXWordAction && typeof root.PDXWordAction.topicEqualScore === 'function' && root.PDXWordAction.actionCountFromEntry) {
      return root.PDXWordAction.actionCountFromEntry(entry);
    }
    if (!entry || typeof entry !== 'object') return null;
    var cands = [];
    if (entry.test && typeof entry.test === 'object') cands.push(entry.test.judged);
    cands.push(entry.judged, entry.actionCount, entry.total);
    for (var i = 0; i < cands.length; i++) {
      var n = cands[i];
      if (typeof n === 'number' && isFinite(n) && n > 0) return n;
    }
    return null;
  }

  function topicEvidenceRamp(actionCount) {
    if (root.PDXWordAction && typeof root.PDXWordAction.topicEqualScore === 'function' && root.PDXWordAction.topicEvidenceRamp) {
      return root.PDXWordAction.topicEvidenceRamp(actionCount);
    }
    if (typeof actionCount !== 'number' || !isFinite(actionCount) || actionCount <= 0) return 1;
    if (actionCount >= 4) return 1;
    if (actionCount >= 3) return 0.75;
    if (actionCount >= 2) return 0.5;
    return 0.25;
  }

  // ── 1. TOPIC-EQUAL SCORING, RAMPED BY ACTIONS ON THE TOPIC ───────────────
  function topicEqualScore(input) {
    if (root.PDXWordAction && typeof root.PDXWordAction.topicEqualScore === 'function' && root.PDXWordAction.topicEqualScore) {
      return root.PDXWordAction.topicEqualScore(input);
    }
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
    var weightSum = 0;
    var consistent = 0, mixed = 0, contradicts = 0;

    for (var i = 0; i < list.length; i++) {
      var item = list[i];
      if (!item) continue;
      var key = item.issueKey ? String(item.issueKey) : ('__slot_' + i);
      if (item.issueKey && seenKeys[key]) continue;
      var sv = slotValueFromEntry(item);
      if (!sv) continue;
      seenKeys[key] = 1;
      var actions = actionCountFromEntry(item);
      var ramp = topicEvidenceRamp(actions);
      var TL = root.PDXStanceTimeline;
      if ((item.test && item.test.flip) || item.flip) {
        ramp *= (TL && TL.FLIP_HEADLINE_WEIGHT) || 4;
      }
      sum += sv.value * ramp;
      weightSum += ramp;
      if (sv.bucket === 'consistent') consistent++;
      else if (sv.bucket === 'mixed') mixed++;
      else contradicts++;
      slots.push({
        issueKey: item.issueKey || null,
        value: sv.value,
        bucket: sv.bucket,
        actionCount: actions,
        ramp: ramp
      });
    }

    var slotCount = slots.length;
    return {
      pct: weightSum > 0 ? Math.round(100 * sum / weightSum) : null,
      exactPct: weightSum > 0 ? 100 * sum / weightSum : null,
      weightedSlots: Math.round(weightSum * 1000) / 1000,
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

  // Benchmark-only refinement of classifyBranch. classifyBranch itself is
  // unchanged; this only decides which peer group an official is compared
  // against in the Branch Benchmark.
  //  · Senate / House leadership & committee titles that never say "U.S."
  //    ("Senate Judiciary Chair", "House Majority Leader") -> that chamber.
  //  · State-legislature leadership ("Utah Senate President") -> State Legislature.
  //  · Federal agency heads, ambassadors and envoys -> Executive.
  var EXEC_AGENCY_TITLE = /\b(epa|fda|cia|fbi|fcc|ftc|sec|nih|cms|sba|fema|nasa|omb|irs|faa|tsa|cfpb|atf)\b|\b(ambassador|director of national intelligence|director of nat\.? intel\.?|trade representative|envoy)\b|council of economic advisers|national economic council|\b(hhs|hud|va|usda) secretary\b/i;

  function classifyBranchForBenchmark(person) {
    if (!person || typeof person !== 'object') return BRANCH_META.other;
    var office = String(person.office || person.title || person.role || '').toLowerCase();
    var chamber = String(person.chamber || '').toLowerCase();
    var level = String(person.level || '').toLowerCase();
    var isState = /state/.test(office) || chamber === 'state_senate' || chamber === 'state_house' || level === 'state';

    if (!isState && !/\bu\.s\./.test(office) && !/vice president/.test(office) &&
        /\b(senate president|house speaker|assembly speaker)\b/.test(office)) {
      return BRANCH_META.state_leg;
    }
    // Checked before classifyBranch: "President pro tempore" would otherwise
    // read as Executive.
    if (!isState && /\bsenate\b/.test(office)) return BRANCH_META.us_senate;
    if (!isState && /\bhouse\b/.test(office) && !/white house/.test(office)) return BRANCH_META.us_house;
    var base = classifyBranch(person);
    if (base.key !== 'other') return base;

    if (EXEC_AGENCY_TITLE.test(office) && !/school|county|city|state board/.test(office)) return BRANCH_META.executive;
    if (/congressional .*caucus|resident commissioner|\b(nrcc|dccc)\b|republican study committee/.test(office)) return BRANCH_META.us_house;
    return base;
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

  var PEER_CACHE = {};
  var PEER_CACHE_MS = 60000;

  function rosterMap() {
    var out = {};
    try {
      var sources = [root.CMP_DATA, root.PROFILES];
      for (var si = 0; si < sources.length; si++) {
        var src = sources[si];
        if (!src || typeof src !== 'object') continue;
        for (var k in src) {
          if (!Object.prototype.hasOwnProperty.call(src, k)) continue;
          var ck = canonPid(k);
          if (ck && !out[ck] && src[k] && typeof src[k] === 'object') out[ck] = src[k];
        }
      }
    } catch (e) {}
    return out;
  }

  function collectBranchPeers(branchKey, lens) {
    var list = [];
    var WA = root.PDXWordAction;
    if (!WA || typeof WA.read !== 'function' || !branchKey) return list;
    var roster = rosterMap();
    var ids = Object.keys(roster);
    var run = function () {
      for (var i = 0; i < ids.length; i++) {
        var id = ids[i];
        var person = roster[id];
        if (classifyBranchForBenchmark(person).key !== branchKey) continue;
        var office = String(person.office || person.title || '').toLowerCase();
        if (/candidate|nominee/.test(office)) continue;
        var pr = null;
        try { pr = WA.read(id); } catch (e) { pr = null; }
        var fallback = false;
        // Executive + Focused view: an Executive peer whose Focused headline is
        // not published falls back to their published All Votes score instead
        // of being dropped (owner decision, Dec 19 2026).
        if ((!pr || typeof pr.pct !== 'number' || !isFinite(pr.pct)) &&
            lens === 'focused' && branchKey === 'executive' && VR && typeof VR.withBillFocusLens === 'function') {
          var ar = null;
          try { ar = VR.withBillFocusLens('all', function () { return WA.read(id); }); } catch (e) { ar = null; }
          if (ar && typeof ar.pct === 'number' && isFinite(ar.pct)) { pr = ar; fallback = true; }
        }
        // Only officials whose headline Word vs Action percentage is published.
        if (!pr || typeof pr.pct !== 'number' || !isFinite(pr.pct)) continue;
        list.push({ pid: id, score: pr.pct, fallback: fallback });
      }
    };
    var VR = root.PDXVotingRecord;
    if (lens && lens !== 'all' && VR && typeof VR.withBillFocusLens === 'function') {
      try { VR.withBillFocusLens(lens, run); } catch (e) {}
    } else {
      run();
    }
    return list;
  }

  function branchBenchmark(pid, opts) {
    opts = opts || {};
    var person = opts.person || personRecord(pid);
    var branch = classifyBranchForBenchmark(person);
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

    // Live peer scores: every roster official in the same branch benchmark
    // group whose Word vs Action headline is published (read().pct), read at
    // the same lens. Peers come from the roster, not only from loaded voting
    // records, so executive officials without floor votes count as peers too.
    // The official themself is not counted as their own peer. No cap.
    var livePeers = [];
    var fallbackPeers = 0;
    var branchKey = branch && branch.key;
    var selfKey = canonPid(pid);
    try {
      var cacheKey = branchKey + '|' + (lens || '');
      var cached = PEER_CACHE[cacheKey];
      if (!cached || (Date.now() - cached.at) > PEER_CACHE_MS) {
        cached = { at: Date.now(), list: collectBranchPeers(branchKey, lens) };
        PEER_CACHE[cacheKey] = cached;
      }
      for (var pi = 0; pi < cached.list.length; pi++) {
        if (cached.list[pi].pid === selfKey) continue;
        livePeers.push(cached.list[pi].score);
        if (cached.list[pi].fallback) fallbackPeers++;
      }
    } catch (e) { livePeers = []; fallbackPeers = 0; }

    var bm = computeBranchBenchmark(score, livePeers, branch);
    // How many live peers used their All Votes score because their Focused
    // headline was not published (Executive + Focused only). Added beside the
    // benchmark result, never inside read().
    if (bm && typeof bm === 'object') bm.fallbackPeers = bm.source === 'live' ? fallbackPeers : 0;
    return bm;
  }

  // ── 3. MULTI-LENS SCORE SNAPSHOT (Focused vs All Votes vs Bundled) ───────
  // ── ALL ACTIONS / ALL VOTES: HOW THE COMBINED SCORE IS CHOSEN ─────────────
  // The one place the combined lens's headline is decided, so switching the rule
  // is a change here only.
  //   'pooled': the ramped topic score of the whole record.
  //   'weighted' (current, Colt approved Dec 28 2026): the action-count-weighted
  //               average of the Focused and Multi-Topic / Omnibus scores,
  //               All = (F * nF + M * nM) / (nF + nM), so All always falls
  //               between the two lens scores. Falls back to pooled when either
  //               subgroup has no published score.
  // The pooled score could land outside the two subgroup scores because a topic's
  // evidence weight is capped at 1.0 once it has 4+ actions: a topic in both
  // subgroups carries its weight in each of them but only once, capped, in the
  // pooled score.
  var ALL_LENS_RULE = 'weighted';
  function executiveLenses(pid) {
    try {
      var VR = root.PDXVotingRecord;
      return !!(VR && typeof VR.usesExecutiveLenses === 'function' && VR.usesExecutiveLenses(pid));
    } catch (e) { return false; }
  }
  function governorLenses(pid) {
    try {
      var VR = root.PDXVotingRecord;
      return !!(VR && typeof VR.usesGovernorLenses === 'function' && VR.usesGovernorLenses(pid));
    } catch (e) { return false; }
  }
  function combineLensScore(pid, out) {
    var pooled = out.all;
    // Executive All Actions is one score over every action in the whole record.
    if (executiveLenses(pid)) return pooled;
    if (ALL_LENS_RULE !== 'weighted') return pooled;
    var f = out.focused, b = out.bundled;
    if (!f || !b || typeof f.pct !== 'number' || typeof b.pct !== 'number') return pooled;
    var lc = null;
    try {
      var VR = root.PDXVotingRecord;
      lc = VR && typeof VR.billFocusCounts === 'function' ? VR.billFocusCounts(pid) : null;
    } catch (e) { lc = null; }
    var nf = lc && lc.focused > 0 ? lc.focused : 0;
    var nb = lc && lc.bundled > 0 ? lc.bundled : 0;
    if (!(nf + nb)) return pooled;
    // Blend the unrounded lens scores and round once, only for display.
    var fe = typeof f.exactPct === 'number' && isFinite(f.exactPct) ? f.exactPct : f.pct;
    var be = typeof b.exactPct === 'number' && isFinite(b.exactPct) ? b.exactPct : b.pct;
    var exact = (fe * nf + be * nb) / (nf + nb);
    var pct = Math.round(exact + 1e-9);
    var word = pooled && pooled.word;
    if (typeof root._pdxHeadlineVerdict === 'function') {
      var hv = root._pdxHeadlineVerdict(pct);
      if (hv) word = hv.label;
    }
    return Object.assign({}, pooled || {}, { pct: pct, exactPct: exact, word: word || '' });
  }

  function scoreEntryForLens(pid, l) {
    var r = readForLens(pid, l);
    if (!r) return { pct: null, exactPct: null, topicEqualPct: null, slotCount: 0, word: '' };
    var te = topicEqualScore(r);
    // Headline badge = the ramped topic score, so the badge and the topic
    // breakdown are the same arithmetic. The engine's own figure is only a
    // fallback when the topic score cannot be built. A read the engine did
    // not publish (and that has no limited-record figure) stays unpublished.
    var published = typeof r.pct === 'number' ? r.pct
      : (r.limited && typeof r.limited.pct === 'number' ? r.limited.pct : null);
    var pct = published;
    if (published !== null && typeof te.pct === 'number') pct = te.pct;
    // For single-slice governor lenses (Ordered / Board-approved) that may test
    // fewer than the full-profile floor of topics, still surface the topic-equal
    // score when at least 1 topic is tested so the toggle shows its honest read.
    if (pct === null && /^gov_/.test(l) && typeof te.pct === 'number' && te.slotCount > 0) {
      pct = te.pct;
      published = te.pct;
    }
    var word = (r.verdict && r.verdict.label) || '';
    if (typeof pct === 'number' && published !== null &&
        (!word || /backed up|backs it up|mixed record|mostly contradicts|says one thing|limited|too few/i.test(word))) {
      if (typeof root._pdxHeadlineVerdict === 'function') {
        var hvDiff = root._pdxHeadlineVerdict(pct);
        if (hvDiff) word = hvDiff.label;
      } else {
        word = Math.round(pct) >= 85 ? 'Backed up' : Math.round(pct) >= 70 ? 'Mostly backs it up' : Math.round(pct) >= 50 ? 'Mixed record' : Math.round(pct) >= 30 ? 'Mostly contradicts' : 'Says one thing, does another';
      }
    } else if (r.publishable && typeof r.pct === 'number' && pct === r.pct &&
        typeof root._pdxHeadlineVerdict === 'function') {
      var hv = root._pdxHeadlineVerdict(pct);
      if (hv) word = hv.label;
    }
    return {
      pct: typeof pct === 'number' ? pct : null,
      exactPct: published !== null && typeof te.pct === 'number' && typeof te.exactPct === 'number' ? te.exactPct : (typeof pct === 'number' ? pct : null),
      topicEqualPct: te.pct,
      slotCount: te.slotCount || (r.tested ? r.tested.length : 0),
      word: word
    };
  }

  var GOV_EXTRA_LENSES = ['gov_ordered', 'gov_board', 'gov_signed_ordered', 'gov_signed_board', 'gov_ordered_board'];

  function lensScores(pid) {
    // Executives show only All Actions and Bills Signed or Vetoed (and governors
    // show three stackable lenses: Signed, Ordered, Board-approved), while the
    // Focused read is still computed for legacy callers.
    var lenses = ['focused', 'all', 'bundled'];
    var out = { focused: null, all: null, bundled: null, dropDelta: null };
    for (var i = 0; i < lenses.length; i++) {
      var l = lenses[i];
      out[l] = scoreEntryForLens(pid, l);
    }
    out.all = combineLensScore(pid, out);
    if (executiveLenses(pid)) {
      out.executive = true;
      out.dropDelta = null;
      if (governorLenses(pid)) {
        out.governor = true;
        for (var gi = 0; gi < GOV_EXTRA_LENSES.length; gi++) {
          var gl = GOV_EXTRA_LENSES[gi];
          out[gl] = scoreEntryForLens(pid, gl);
        }
      }
    } else if (out.focused && out.focused.pct !== null && out.all && out.all.pct !== null) {
      out.dropDelta = Math.round(out.focused.pct - out.all.pct);
    }
    return out;
  }

  // The lens a comparison uses (Colt, Dec 29 2026): executives are compared on
  // Bills Signed or Vetoed, falling back to All Actions only when that lane has
  // no published score. Everyone else keeps All Votes.
  function comparisonLens(pid) {
    try {
      if (!executiveLenses(pid)) return 'all';
      var counts = root.PDXVotingRecord.billFocusCounts(pid);
      if (!counts || !(counts.bundled > 0)) return 'all';
      var r = readForLens(pid, 'bundled');
      if (!r || !r.publishable || typeof r.pct !== 'number') return 'all';
      var e = lensScores(pid).bundled;
      return e && typeof e.pct === 'number' ? 'bundled' : 'all';
    } catch (err) { return 'all'; }
  }
  // Comparison shows the published score of comparisonLens(pid).
  function comparisonRead(pid, r) {
    if (executiveLenses(pid) && comparisonLens(pid) === 'bundled') r = readForLens(pid, 'bundled') || r;
    if (!r || !r.publishable || typeof r.pct !== 'number' || !r.verdict) return r;
    if (r.verdict.key === 'flag') return r;
    try {
      var VR = root.PDXVotingRecord;
      if (!VR || typeof VR.billFocusCounts !== 'function' || !VR.billFocusCounts(pid)) return r;
      var e = lensScores(pid)[comparisonLens(pid)];
      if (!e || typeof e.pct !== 'number' || !isFinite(e.pct)) return r;
      var out = Object.assign({}, r, { pct: e.pct });
      if (typeof root._pdxHeadlineDescriptor === 'function') out.verdict = root._pdxHeadlineDescriptor(r.verdict, e.pct);
      return out;
    } catch (err) { return r; }
  }

  // Compare and tray cells: both executive scores, each read from its own view,
  // with the default (Bills Signed or Vetoed) first.
  function executiveCompareHtml(pid) {
    if (!executiveLenses(pid)) return null;
    var VR = root.PDXVotingRecord;
    var counts = null;
    try { counts = VR.billFocusCounts(pid); } catch (e) {}
    if (!counts) return null;
    var ls = lensScores(pid);
    var escape = function (s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    };
    var office = '';
    try { var p = root.CMP_DATA && root.CMP_DATA[pid]; office = p ? String(p.office || p.title || '') : ''; } catch (e2) {}
    var body = /governor/i.test(office) ? 'the state legislature' : 'Congress';
    var any = false, lead = comparisonLens(pid);
    var html = [lead, lead === 'all' ? 'bundled' : 'all'].map(function (id) {
      var r = null;
      try { r = readForLens(pid, id); } catch (e3) {}
      var e = ls[id], big = '—', word = 'Not enough record yet', color = '#9fb4d4';
      if (counts[id] > 0 && r && r.publishable && e && typeof e.pct === 'number') {
        any = true;
        big = e.pct + '%';
        var h = typeof root._pdxHeadlineVerdict === 'function' ? root._pdxHeadlineVerdict(e.pct) : null;
        word = h ? h.label : (e.word || '');
        if (h) color = h.color || color;
      } else if (counts[id] > 0 && r && r.limited && r.limited.label) {
        big = r.limited.pct + '%';
        word = r.limited.label;
      } else if (id === 'bundled' && !counts[id]) {
        word = 'No bills on file';
      }
      var label = id === 'all' ? 'All Actions' : '<span class="pdx-exec-lbl-long">Bills Signed or Vetoed</span><span class="pdx-exec-lbl-short">Bills only</span>';
      var explain = id === 'all'
        ? 'Everything this official did: executive orders, proclamations, memoranda, signed bills, and vetoes.'
        : 'Only the bills ' + body + ' sent to this official, which they signed or vetoed.';
      return '<div class="pdx-exec-compare-item" data-pdx-exec-compare="' + id + '"' + (id === lead ? ' data-pdx-exec-default="1"' : '') + ' title="' + escape(explain) + '" style="text-align:center;overflow-wrap:break-word;white-space:normal;">' +
        '<div class="pdx-exec-compare-lbl" style="font-size:0.7rem;font-weight:600;color:#cbd9ee;">' + (id === 'all' ? escape(label) : label) + '</div>' +
        '<div class="cmp-score-val" style="font-size:1.15rem;color:' + escape(color) + ';">' + escape(big) + '</div>' +
        '<div style="font-size:0.65rem;color:' + escape(color) + ';">' + escape(word) + '</div></div>';
    }).join('');
    if (!any) return null;
    return '<div class="pdx-exec-compare" data-pdx-exec-compare-grid="1">' + html + '</div>';
  }

  // ── TREE ROLL-UPS (Colt, Dec 29 2026) ────────────────────────────────────
  // The headline's own arithmetic over a subset of topics, on the active lens.
  // The root is the headline figure itself. Nothing tested means no figure.
  var _rollMemo = null;
  function rollupContext(pid) {
    var VR = root.PDXVotingRecord;
    var lens = (VR && typeof VR.billFocusLens === 'function' && VR.billFocusLens()) || 'all';
    var ep = typeof root.PDXDataEpoch === 'function' ? root.PDXDataEpoch() : 0;
    var now = Date.now();
    if (_rollMemo && _rollMemo.pid === pid && _rollMemo.lens === lens && _rollMemo.ep === ep && now - _rollMemo.at < 1500) return _rollMemo;
    var ls = lensScores(pid), reads = {};
    var get = function (l) { if (!(l in reads)) reads[l] = readForLens(pid, l); return reads[l]; };
    var lc = null;
    try { lc = VR && typeof VR.billFocusCounts === 'function' ? VR.billFocusCounts(pid) : null; } catch (e) {}
    var blend = lens === 'all' && !ls.executive && ls.focused && ls.bundled && typeof ls.focused.pct === 'number' &&
      typeof ls.bundled.pct === 'number' && lc && ((lc.focused || 0) + (lc.bundled || 0)) > 0;
    _rollMemo = { pid: pid, lens: lens, ep: ep, at: now, head: ls[lens] || ls.all, get: get, blend: blend ? lc : null };
    return _rollMemo;
  }
  function subsetScore(ctx, lens, pick) {
    var r = ctx.get(lens);
    var list = ((r && r.tested) || []).filter(function (it) { return it && it.issueKey && pick(it.issueKey, it); });
    return topicEqualScore(list);
  }
  function groupScoreIn(ctx, pick) {
    if (!ctx.head || typeof ctx.head.pct !== 'number') return null;
    var te = subsetScore(ctx, ctx.lens, pick);
    var pct = te.pct, n = te.slotCount;
    if (ctx.blend) {
      var f = subsetScore(ctx, 'focused', pick), b = subsetScore(ctx, 'bundled', pick);
      var nf = f.pct !== null && ctx.blend.focused > 0 ? ctx.blend.focused : 0;
      var nb = b.pct !== null && ctx.blend.bundled > 0 ? ctx.blend.bundled : 0;
      if (nf + nb > 0) {
        pct = Math.round(((nf ? f.exactPct * nf : 0) + (nb ? b.exactPct * nb : 0)) / (nf + nb) + 1e-9);
        n = n || Math.max(f.slotCount, b.slotCount);
      }
    }
    return typeof pct === 'number' ? { pct: pct, tested: n } : null;
  }
  function groupScore(pid, pick) { return groupScoreIn(rollupContext(pid), pick); }
  // groupOf(issueKey, item) -> group id. Returns { root, groups }.
  function treeScores(pid, groupOf) {
    var ctx = rollupContext(pid);
    var out = { lens: ctx.lens, root: null, groups: {} };
    if (!ctx.head || typeof ctx.head.pct !== 'number') return out;
    out.root = { pct: ctx.head.pct, tested: ctx.head.slotCount };
    var ids = {};
    (ctx.blend ? [ctx.lens, 'focused', 'bundled'] : [ctx.lens]).forEach(function (l) {
      var r = ctx.get(l);
      ((r && r.tested) || []).forEach(function (it) { if (it && it.issueKey) ids[groupOf(it.issueKey, it)] = 1; });
    });
    Object.keys(ids).forEach(function (g) {
      var s = groupScoreIn(ctx, function (k, it) { return groupOf(k, it) === g; });
      if (s) out.groups[g] = s;
    });
    return out;
  }

  // Per-topic evidence weight for the topic rows: issueKey -> { actionCount, ramp }
  // for the tested topics of one lens, using the same slots the ramped score uses.
  function topicRamps(pid, lens) {
    var out = Object.create(null);
    var r = null;
    try { r = readForLens(pid, lens || 'all'); } catch (e) { r = null; }
    if (!r) return out;
    var te = topicEqualScore(r);
    var slots = (te && te.slots) || [];
    for (var i = 0; i < slots.length; i++) {
      var s = slots[i];
      if (s && s.issueKey) out[s.issueKey] = { actionCount: s.actionCount, ramp: s.ramp };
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
        if (executiveLenses(pid)) {
          if (!VR.isBillDecision(rec)) continue;
        } else if (topicCount <= ((VR && VR.focusedMaxTopics) || 3)) continue;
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
    groupScore: groupScore,
    treeScores: treeScores,
    topicEvidenceRamp: topicEvidenceRamp,
    actionCountFromEntry: actionCountFromEntry,
    classifyBranch: classifyBranch,
    computeBranchBenchmark: computeBranchBenchmark,
    branchBenchmark: branchBenchmark,
    classifyBranchForBenchmark: classifyBranchForBenchmark,
    BOARD_APPROVAL_WEIGHT: (typeof root.BOARD_APPROVAL_WEIGHT === 'number' ? root.BOARD_APPROVAL_WEIGHT : 0.5),
    governorLenses: governorLenses,
    lensScores: lensScores,
    executiveCompareHtml: executiveCompareHtml,
    comparisonRead: comparisonRead,
    comparisonLens: comparisonLens,
    topicRamps: topicRamps,
    bundledDropBills: bundledDropBills
  };

  root.PDXBranchFair = api;
})(typeof window !== 'undefined' ? window : globalThis);
