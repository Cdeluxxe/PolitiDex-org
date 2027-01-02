/* PolitiDex — STANCE TIMELINE, CHANGED POSITION, STRENGTH, VOTER-PROMISE ANCHOR
   window.PDXStanceTimeline

   A stance (one person + one issue key) can hold a dated list of statements.
   Each statement: { date, quote, direction: support|oppose, sourceUrl,
   sourceType, sourceLabel, timestamp, campaign }.

   BACKWARD COMPATIBLE. A card with no timeline is a one-entry timeline built
   from the quote, date and source it already carries.

   CHANGED POSITION. If the timeline holds statements in both directions, the
   stance is "Changed position". Older quotes are never dropped: the ledger is a
   list of all the receipts. The current position is the latest statement.

   STRENGTH, in plain words:
     Thin    one primary statement
     Solid   two or more agreeing statements on different dates
     Changed statements point in conflicting directions

   VOTER-PROMISE RULE (owner decision, Dec 28 2026). Word vs Action scores every
   action against the ANCHOR: the position the politician stated to voters while
   campaigning for the office they hold, meaning the latest campaign statement
   dated on or before the action. If there is no campaign statement before the
   action, the earliest primary statement on that key is used. A later flip never
   changes how an action is scored, so a flip can never raise a score.

   HOW IT REACHES SCORING, WITHOUT EDITING THE SCORING FILES. The shared stance
   source, window._polPositionMap, hands every scoring lane the stance to test
   against. This file wraps it and, for a stance whose anchor differs from the
   card's own direction, returns the anchor instead. The card keeps its own
   direction, and the display layer shows the current position (latest statement)
   plus the timeline. perf/wva-load edits the scoring files; this wrapper sits
   outside them so the two merge cleanly.
*/
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.PDXStanceTimeline) return;

  // Turning away from a promise, in the politician's own words, counts as this
  // many contradicting actions inside the topic. Change these to tune the penalty.
  var FLIP_WEIGHT = 3;
  // In the headline average, a topic with such a flip counts this many times its normal weight.
  var FLIP_HEADLINE_WEIGHT = 4;
  // A topic with a flip away from the promise can rate no higher than Mixed record.
  var FLIP_SCORE_CAP = 69;
  // One completed result check (a missed or met deadline, or one yearly price
  // check) counts as this many actions inside its topic, the same in every
  // lens, All Actions included (Colt, Dec 29 2026). Change this to tune it.
  var RESULT_CHECK_WEIGHT = 1;

  var DIR = { support: 1, oppose: 1 };
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function isoDate(d) {
    d = String(d == null ? '' : d).trim();
    if (/^\d{4}-\d{2}-\d{2}/.test(d)) return d.slice(0, 10);
    if (/^\d{4}-\d{2}$/.test(d)) return d + '-01';
    if (/^\d{4}$/.test(d)) return d + '-01-01';
    return '';
  }
  var MONTHS = ['Jan.', 'Feb.', 'March', 'April', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
  function plainDate(d) {
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || ''));
    if (!m) return String(d || '');
    return MONTHS[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1];
  }

  function cardsFor(pid) {
    try {
      if (typeof window._resolveStanceList !== 'function') return [];
      var p = (window.CMP_DATA || {})[pid] || null;
      return window._resolveStanceList(pid, p) || [];
    } catch (e) { return []; }
  }
  var _indexes = typeof WeakMap === 'function' ? new WeakMap() : null;
  function indexFor(pid) {
    var list = cardsFor(pid);
    if (!Array.isArray(list)) list = [];
    var hit = _indexes && _indexes.get(list);
    var ep = typeof window.PDXDataEpoch === 'function' ? window.PDXDataEpoch() : 0;
    if (hit && hit.len === list.length && hit.ep === ep) return hit;
    var byKey = Object.create(null), explicit = false;
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (!c || !c.issueKey) continue;
      if (Array.isArray(c.timeline) && c.timeline.length) explicit = true;
      var found = byKey[c.issueKey];
      var st = c.issueStance || c.pos || 'mixed';
      var foundExplicit = found && Array.isArray(found.timeline) && found.timeline.length;
      var cExplicit = Array.isArray(c.timeline) && c.timeline.length;
      if (!found) byKey[c.issueKey] = c;
      else if (cExplicit && !foundExplicit) byKey[c.issueKey] = c;
      else if (!foundExplicit && (found.issueStance || found.pos) === 'mixed' && st !== 'mixed') byKey[c.issueKey] = c;
    }
    hit = { list: list, len: list.length, ep: ep, byKey: byKey, explicit: explicit };
    if (_indexes) _indexes.set(list, hit);
    return hit;
  }
  function invalidate() { if (typeof WeakMap === 'function') _indexes = new WeakMap(); _infoCache = {}; }
  function cardFor(pid, issueKey) {
    return indexFor(pid).byKey[issueKey] || resultCard(pid, issueKey);
  }

  function timelineOf(card) {
    if (!card) return [];
    var out = [];
    if (Array.isArray(card.timeline) && card.timeline.length) {
      card.timeline.forEach(function (e) {
        if (!e) return;
        out.push({
          date: String(e.date || ''), sortDate: isoDate(e.date),
          quote: String(e.quote || ''),
          direction: DIR[e.direction] ? e.direction : null,
          sourceUrl: String(e.sourceUrl || e.link || ''),
          sourceType: String(e.sourceType || e.type || ''),
          sourceLabel: String(e.sourceLabel || e.label || ''),
          timestamp: String(e.timestamp || ''),
          unclear: !!(e.unclear || e.vague || e.joking || e.joke || e.hedged || /^(unclear|vague|joking|joke|hedged|hedged-only|sarcastic)$/i.test(String(e.clarity || e.tone || ''))),
          campaign: !!e.campaign,
          kind: String(e.kind || e.entryType || ''),
          action: !!(e.action || e.isAction)
        });
      });
    } else {
      var src = card.source || {};
      var first = Array.isArray(card.sources) && card.sources.length ? card.sources[0] : null;
      var dir = card.issueStance || card.pos || null;
      out.push({
        date: String(card.date || (first && first.date) || ''),
        sortDate: isoDate(card.date || (first && first.date) || ''),
        quote: String(card.text || ''),
        direction: DIR[dir] ? dir : null,
        sourceUrl: String(src.url || (first && (first.link || first.url)) || ''),
        sourceType: String((first && first.type) || ''),
        sourceLabel: String(src.label || (first && first.label) || ''),
        timestamp: '',
        campaign: card.claim === 'campaign'
      });
    }
    return out.map(function (e, i) { e._i = i; return e; })
      .sort(function (a, b) { return (a.sortDate < b.sortDate ? -1 : a.sortDate > b.sortDate ? 1 : a._i - b._i); });
  }

  function directions(tl) {
    var s = {};
    tl.forEach(function (e) { if (e.direction && !e.unclear) s[e.direction] = 1; });
    return Object.keys(s);
  }
  function changed(tl) { return directions(tl).length > 1; }
  function strength(tl) {
    if (!tl.length) return null;
    if (changed(tl)) return 'changed';
    var dates = {}, directional = 0;
    tl.forEach(function (e) { if (e.direction && !e.unclear) { directional++; dates[e.sortDate || ('#' + e._i)] = 1; } });
    if (directional >= 2 && Object.keys(dates).length >= 2) return 'solid';
    return 'thin';
  }
  var STRENGTH_WORDS = {
    thin: 'Thin: one statement on file',
    solid: 'Solid: said the same thing more than once',
    changed: 'Changed position'
  };
  function current(tl) {
    for (var i = tl.length - 1; i >= 0; i--) if (tl[i].direction && !tl[i].unclear) return tl[i];
    return tl.length ? tl[tl.length - 1] : null;
  }

  function anchorFor(tl, actionDate) {
    if (!tl.length) return null;
    var d = isoDate(actionDate);
    var camps = tl.filter(function (e) {
      return e.campaign && e.direction && !e.unclear && (!d || !e.sortDate || e.sortDate <= d);
    });
    if (camps.length) return camps[camps.length - 1];
    for (var i = 0; i < tl.length; i++) if (tl[i].direction && !tl[i].unclear) return tl[i];
    return null;
  }

  // ── Flip penalty ──────────────────────────────────────────────────────────
  var NEWS = /(^|\.)(usatoday\.com|gannettfeeds\.co\.uk|cnn\.com|nytimes\.com|washingtonpost\.com|politico\.com|reuters\.com|apnews\.com|nbcnews\.com|abcnews\.go\.com|cbsnews\.com|thehill\.com|axios\.com|bbc\.com|bbc\.co\.uk|theguardian\.com|britannica\.com)$/i;
  function safeUrl(u) { return /^https?:\/\//i.test(String(u || '')) ? String(u) : ''; }
  function isPrimary(e) {
    if (!e || e.unclear || !e.direction || !e.sortDate || !String(e.quote || '').trim() || !safeUrl(e.sourceUrl)) return false;
    if (/news article|secondhand|hearsay|quoted in news/i.test(e.sourceType || '')) return false;
    var host = (/^https?:\/\/([^\/?#]+)/i.exec(e.sourceUrl) || [])[1] || '';
    return !NEWS.test(host.toLowerCase());
  }
  // Actions (executive orders, signed laws, votes) are contradicting actions, never flips.
  function isActionEntry(e) {
    if (!e) return false;
    if (e.action || e.isAction) return true;
    var kind = String(e.kind || e.entryType || '').toLowerCase();
    if (/^(action|executive_order|signed_law|vote)$/.test(kind)) return true;
    return /executive order|signed (?:into )?law|roll[- ]call|\bvote\b/i.test(String(e.sourceType || ''));
  }
  // Any clear primary statement followed LATER by an opposite-direction clear
  // primary statement is a flip, whichever statement is the campaign anchor.
  // Statements are read in date order (timelineOf sorts them). One flip per
  // topic: repeating the new position does not add another penalty, and turning
  // back toward the earlier position neither earns credit nor removes the flip.
  // A campaign statement: the curator flagged it, or its source says so.
  // Wording only; the anchor keeps reading the campaign flag.
  var CAMPAIGN_SRC = /\bcampaign(?:ing|'s)?\b|\bcampaigning\b/i;
  function isCampaign(e) {
    if (!e) return false;
    if (e.campaign) return true;
    var src = (String(e.sourceType || '') + ' ' + String(e.sourceLabel || '')).replace(/campaign[ -]finance/gi, '');
    return CAMPAIGN_SRC.test(src);
  }
  // The earlier position is the EARLIEST clear primary statement of the original
  // direction, not the last time that direction was repeated before the change.
  function flipOf(tl) {
    var sorted = (tl || []).slice().sort(function (a, b) {
      return (a.sortDate < b.sortDate ? -1 : a.sortDate > b.sortDate ? 1 : (a._i || 0) - (b._i || 0));
    });
    var origin = null, prev = null, reversals = 0, first = null;
    for (var i = 0; i < sorted.length; i++) {
      var e = sorted[i];
      if (!e.direction || isActionEntry(e) || !isPrimary(e)) continue;
      if (prev && e.direction !== prev.direction) {
        reversals++;
        if (!first) first = { from: origin, to: e };
      }
      if (!origin) origin = e;
      prev = e;
    }
    if (!first) return null;
    var a = first.from, e2 = first.to;
    return {
      kind: 'stance-flip',
      label: a.campaign ? 'Changed position from campaign statement' : 'Changed position from earlier statement',
      verdict: 'contradicts', weight: FLIP_WEIGHT, reversals: reversals,
      date: e2.date, quote: e2.quote, direction: e2.direction,
      sourceUrl: e2.sourceUrl, sourceType: e2.sourceType, sourceLabel: e2.sourceLabel, timestamp: e2.timestamp, campaign: isCampaign(e2),
      promise: { date: a.date, quote: a.quote, direction: a.direction, campaign: isCampaign(a),
                 sourceUrl: a.sourceUrl, sourceType: a.sourceType, sourceLabel: a.sourceLabel, timestamp: a.timestamp }
    };
  }
  function flipFor(pid, issueKey) {
    if (!indexFor(pid).explicit && !resultCard(pid, issueKey)) return null;
    var inf = info(pid, issueKey);
    return inf && inf.explicit ? inf.flip : null;
  }
  function flipsFor(pid) {
    var idx = indexFor(pid), out = [];
    var keys = (idx.explicit ? Object.keys(idx.byKey) : []).concat(resultTopics(pid).map(function (t) { return t.key; }));
    keys.forEach(function (k) {
      var f = flipFor(pid, k);
      if (f) out.push({ pid: pid, issueKey: k, flip: f });
    });
    return out;
  }
  function tier(pct) {
    if (typeof pct !== 'number' || !isFinite(pct)) return null;
    var r = Math.round(pct);
    try {
      if (typeof window._pdxHeadlineVerdict === 'function') {
        var h = window._pdxHeadlineVerdict(r);
        if (h) return h;
      }
    } catch (e) {}
    if (r >= 85) return { label: 'Backed up', color: '#6ee7a0' };
    if (r >= 70) return { label: 'Mostly backs it up', color: '#bef5d0' };
    if (r >= 50) return { label: 'Mixed record', color: '#f5c842' };
    if (r >= 30) return { label: 'Mostly contradicts', color: '#fb923c' };
    return { label: 'Says one thing, does another', color: '#f87171' };
  }
  function band(pct) {
    var r = Math.round(pct);
    return r >= 85 ? 'consistent' : r >= 50 ? 'mixed' : 'contradicts';
  }
  function calc(consistent, contradicts) {
    var c = Number(consistent) || 0;
    var x = (Number(contradicts) || 0) + FLIP_WEIGHT;
    var raw = 100 * c / (c + x);
    var capped = raw > FLIP_SCORE_CAP;
    // Extra contradicting weight that brings a capped topic down to 69%, so every
    // surface that divides consistent by total prints the same capped score.
    var capWeight = capped ? (c * 100 / FLIP_SCORE_CAP) - (c + x) : 0;
    if (capped) x += capWeight;
    var pct = capped ? FLIP_SCORE_CAP : Math.min(FLIP_SCORE_CAP, Math.round(raw));
    return { consistent: c, contradicts: x, pct: pct, raw: raw, capped: capped, capWeight: capWeight };
  }
  function applyFlip(pid, issueKey, sum) {
    if (!sum || sum.flip) return sum;
    var f = flipFor(pid, issueKey);
    if (!f) return sum;
    var baseC = Number(sum.consistent) || 0, baseX = Number(sum.contradicts) || 0;
    var r = calc(baseC, baseX);
    var out = Object.assign({}, sum);
    out.actionJudged = baseC + baseX;
    out.actionConsistent = baseC;
    out.actionContradicts = baseX;
    out.consistent = r.consistent;
    out.contradicts = r.contradicts;
    out.flip = f;
    out.flipCapped = r.capped;
    out.flipScore = r.pct;
    out.flipRawScore = Math.round(r.raw);
    if ('contradictScore' in sum || 'consistentScore' in sum) {
      out.contradictScore = (Number(sum.contradictScore) || 0) + 100 * (FLIP_WEIGHT + r.capWeight);
    }
    var tok = band(r.pct);
    if ('netVerdict' in out) {
      out.netVerdict = tok;
      var hasA = !!sum.hasStance || !!sum.stance;
      if (!hasA) { var inf = info(pid, issueKey); out.stance = inf && inf.anchor; out.hasStance = true; }
    }
    if ('label' in out) out.label = tier(r.pct).label;
    out.hasContradiction = true;
    if (!out.total) out.total = 1;
    return out;
  }

  // ── RESULT CHECKS (Colt, Dec 29 2026) ────────────────────────────────────
  // A promise about an outcome. Each lives on its own child topic under a
  // canonical parent (Grocery Prices under Cost of Living). Deadline promises
  // count once the deadline has passed. Open-ended ones are checked once per
  // completed year in office, as that year's average against the
  // inauguration-day baseline. "Too early" checkpoints are shown, never scored.
  /* RESULT-CHECKS-DATA:BEGIN generated by scripts/gen-result-checks.mjs */
  var RESULT_DATA = {"asOf":"2027-01-01","quotes":{"trump_liberation_day_jobs_factories":{"date":"2025-04-02","quote":"Jobs and factories will come roaring back into our country","sourceUrl":"https://www.govinfo.gov/content/pkg/DCPD-202500423/html/DCPD-202500423.htm","sourceType":"official transcript (Daily Compilation of Presidential Documents, GovInfo)","sourceLabel":"GovInfo: Remarks announcing additional tariff actions on foreign imports, April 2, 2025"}},"topics":[{"pid":"trump","term":"47","termStart":"2025-01-20","termYears":4,"key":"result_end_ukraine_war","parent":"ukraine_policy","parentLabel":"Ukraine","label":"End the Ukraine War","icon":"🕊️","kind":"deadline","promise":{"date":"2024-06-27","quote":"I will have that war settled between Putin and Zelenskyy as president-elect before I take office on January 20th.","sourceUrl":"https://www.presidency.ucsb.edu/documents/presidential-debate-atlanta-georgia","sourceType":"presidential debate transcript","sourceLabel":"The American Presidency Project: Atlanta debate, June 27, 2024"},"alsoPromised":[{"date":"2023-05-10","quote":"If I'm president, I will have that war settled in one day, 24 hours.","sourceUrl":"https://www.youtube.com/watch?v=L07fMoafVh4&t=152","sourceType":"video of campaign town hall","sourceLabel":"CNN town hall video, May 10, 2023","timestamp":"2:32"}],"deadline":"2025-01-20","measuredAgainst":"the Jan 20, 2025 deadline he set","phrases":{"support":"Will end the war fast","oppose":"Walked back the fast deadline"},"flipLabel":"Promised to end the war in 24 hours (2023), now says that was sarcastic (2025)","timeline":[{"date":"2023-05-10","quote":"If I'm president, I will have that war settled in one day, 24 hours.","sourceUrl":"https://www.youtube.com/watch?v=L07fMoafVh4&t=152","sourceType":"video of campaign town hall","sourceLabel":"CNN town hall video, May 10, 2023","timestamp":"2:32","direction":"support","campaign":true},{"date":"2024-06-27","quote":"I will have that war settled between Putin and Zelenskyy as president-elect before I take office on January 20th.","sourceUrl":"https://www.presidency.ucsb.edu/documents/presidential-debate-atlanta-georgia","sourceType":"presidential debate transcript","sourceLabel":"The American Presidency Project: Atlanta debate, June 27, 2024","direction":"support","campaign":true},{"date":"2025-03-16","direction":"oppose","quote":"Well, I was being a little bit sarcastic when I said that, what I really mean is I'd like to get it settled and I think I'll be successful.","sourceUrl":"https://www.youtube.com/watch?v=Y16M67qNot8&t=180","sourceType":"video interview","sourceLabel":"Full Measure interview video, aired March 16, 2025","timestamp":"3:00"},{"date":"2025-04-22","direction":"oppose","quote":"Well, I said that figuratively, and I said that as an exaggeration, because to make a point … Obviously, people know that when I said that, it was said in jest, but it was also said that it will be ended.","sourceUrl":"https://time.com/7280114/donald-trump-2025-interview-transcript/","sourceType":"interview transcript","sourceLabel":"Time interview transcript, April 22, 2025 (published April 25)"}],"checkpoints":[{"id":"result_end_ukraine_war:deadline","label":"Deadline","end":"2025-01-20","status":"not_delivered","asOf":"2026-01-03","text":"The war was still going after the deadline. On March 7, 2025 he wrote that Russia was “pounding” Ukraine on the battlefield, and on Jan. 3, 2026 he said settling Russia-Ukraine had not been easy and that “Thirty thousand, mostly soldiers, were killed this last month.”","sources":[{"label":"Truth Social post, March 7, 2025","url":"https://truthsocial.com/@realDonaldTrump/114121576367163341"},{"label":"GovInfo: news conference, Jan. 3, 2026","url":"https://www.govinfo.gov/content/pkg/DCPD-202600003/html/DCPD-202600003.htm"}]}]},{"pid":"trump","term":"47","termStart":"2025-01-20","termYears":4,"key":"result_grocery_prices","parent":"cost_living","parentLabel":"Cost of Living","label":"Grocery Prices","icon":"🛒","kind":"annual_average","series":"groceries","rule":{"type":"below_baseline"},"measuredAgainst":"inauguration-day baseline, year-long average","promise":{"date":"2024-11-04","quote":"A vote for Trump means your groceries will be cheaper.","sourceUrl":"https://www.youtube.com/watch?v=AtZRWrDJwRM&t=406","sourceType":"video of campaign rally","sourceLabel":"Donald J Trump: Pittsburgh rally video, Nov. 4, 2024","timestamp":"6:46"},"seriesInfo":{"label":"BLS Consumer Price Index, Food at home (CUUR0000SAF11)","url":"https://data.bls.gov/timeseries/CUUR0000SAF11","unit":"index","cadence":"monthly","id":"CUUR0000SAF11"},"baseline":{"period":"2025-01","value":310.936},"checkpoints":[{"id":"result_grocery_prices:y1","label":"Year 1","start":"2025-01-20","end":"2026-01-19","status":"not_delivered","average":313.856,"changePct":0.9,"readings":11,"firstReading":"2025-02","lastReading":"2026-01","missing":["2025-10"]},{"id":"result_grocery_prices:y2","label":"Year 2","start":"2026-01-20","end":"2027-01-19","status":"too_early"}]},{"pid":"trump","term":"47","termStart":"2025-01-20","termYears":4,"key":"result_gas_prices","parent":"cost_living","parentLabel":"Cost of Living","label":"Gas Prices","icon":"⛽","kind":"annual_average","series":"gas","rule":{"type":"below_target","target":2},"measuredAgainst":"inauguration-day baseline, year-long average","targetNote":"Delivered only when the year-long average is below the $2 a gallon he promised.","promise":{"date":"2024-09-05","quote":"That means we're going down and getting gasoline below $2 a gallon.","sourceUrl":"https://www.youtube.com/watch?v=ekGoeX5AW4w&t=1206","sourceType":"video of campaign speech","sourceLabel":"Economic Club of New York speech video (CNBC), Sept. 5, 2024","timestamp":"20:06"},"seriesInfo":{"label":"EIA weekly U.S. regular gasoline retail price","url":"https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=EMM_EPMR_PTE_NUS_DPG&f=W","unit":"usd_per_gallon","cadence":"weekly","id":"EMM_EPMR_PTE_NUS_DPG"},"baseline":{"period":"2025-01-20","value":3.109},"checkpoints":[{"id":"result_gas_prices:y1","label":"Year 1","start":"2025-01-20","end":"2026-01-19","status":"not_delivered","average":3.082,"changePct":-0.9,"readings":53,"firstReading":"2025-01-20","lastReading":"2026-01-19","missing":[]},{"id":"result_gas_prices:y2","label":"Year 2","start":"2026-01-20","end":"2027-01-19","status":"too_early"}]},{"pid":"cox","term":"2025-2029","termStart":"2025-01-06","termYears":4,"key":"result_gsl_4198_2034","parent":"great_salt_lake","parentLabel":"Great Salt Lake","label":"Great Salt Lake at 4,198 Feet by 2034","icon":"🌊","kind":"deadline","promise":{"date":"2026-12-17","quote":"No, it's it's not too ambitious. I I I really believe that we can make it happen. … it is an ambitious goal, but it's it's absolutely one we can accomplish and and one I'm not willing to give up on.","sourceUrl":"https://www.youtube.com/watch?v=SIkXDA3DrvA&t=63s","sourceType":"video interview","sourceLabel":"FOX 13 News Utah: Cox defends goal to raise Great Salt Lake water levels by 2034, Dec. 17, 2026","timestamp":"1:03"},"alsoPromised":[{"date":"2025-09-24","quote":"We envision a future where Utahns rally to restore the Great Salt Lake to improved health in time for the 2034 Olympic and Paralympic Winter Games.","sourceUrl":"https://governor.utah.gov/wp-content/uploads/2024.09.24-GSL-2034-Charter-PUBLIC.pdf","sourceType":"Great Salt Lake 2034 Charter signed by Gov. Spencer Cox","sourceLabel":"Great Salt Lake 2034 Charter, signed by Gov. Cox on Sept. 24, 2025"}],"deadline":"2034-12-31","measuredAgainst":"4,198 feet by 2034","targetNote":"On Dec. 17, 2026, Cox affirmed this goal when asked whether getting to 4,198 feet by 2034 was too ambitious. USGS gauge 10010000 at Saltair: 4,191.1 ft when Cox signed the Great Salt Lake 2034 Charter on Sept. 24, 2025, and 4,190.7 ft on Dec. 29, 2026 (provisional), down 0.4 ft and 7.3 ft short of 4,198 (https://waterdata.usgs.gov/monitoring-location/10010000/). Not scored before the 2034 deadline","seriesInfo":{"label":"USGS 10010000, Great Salt Lake at Saltair Boat Harbor, UT","url":"https://waterdata.usgs.gov/monitoring-location/10010000/","unit":"ft","cadence":"daily","id":"10010000"},"phrases":{"support":"Will raise the Great Salt Lake to 4,198 feet by 2034","oppose":"Dropped the 2034 Great Salt Lake goal"},"checkpoints":[{"id":"result_gsl_4198_2034:deadline","label":"Deadline","end":"2034-12-31","status":"too_early"}]},{"pid":"cox","term":"2025-2029","termStart":"2025-01-06","termYears":4,"key":"result_utah_starter_homes_2028","parent":"housing_build","parentLabel":"Housing Affordability","label":"35,000 New Starter Homes by 2029","icon":"🏠","kind":"deadline","promise":{"date":"2025-01-23","quote":"We can do what the greatest generation did after World War II. Together, we will build enough housing supply to keep the Utah dream alive.","sourceUrl":"https://governor.utah.gov/press/news-release-built-here-gov-cox-outlines-ambitious-plan-for-utahs-prosperity/","sourceType":"official State of the State news release (governor.utah.gov)","sourceLabel":"governor.utah.gov — 2025 State of the State (Built Here), Jan. 23, 2025"},"deadline":"2029-12-31","measuredAgainst":"35,000 new starter homes within five years (by 2029)","targetNote":"Gov. Cox pledged in his Jan. 23, 2025 State of the State to construct 35,000 starter homes within five years, and launched the Division of Housing and Community Development on July 1, 2026 to track progress. Not scored before the 2029 deadline.","phrases":{"support":"Will build 35,000 new starter homes within five years","oppose":"Dropped the 35,000 starter homes goal"},"checkpoints":[{"id":"result_utah_starter_homes_2028:deadline","label":"Deadline","end":"2029-12-31","status":"too_early"}]},{"pid":"cox","term":"2025-2029","termStart":"2025-01-06","termYears":4,"key":"result_operation_gigawatt_2034","parent":"enviro_energy","parentLabel":"Energy & Operation Gigawatt","label":"Double Utah Power Production by 2034","icon":"⚡","kind":"deadline","promise":{"date":"2024-10-08","quote":"We will build upon Utah's 'any of the above' energy policy with a 'more of the above' approach by doubling our energy-generating capacity over the next 10 years.","sourceUrl":"https://governor.utah.gov/press/news-release-gov-cox-unveils-operation-gigawatt/","sourceType":"official news release (governor.utah.gov)","sourceLabel":"governor.utah.gov — Gov. Cox unveils Operation Gigawatt, Oct. 8, 2024"},"deadline":"2034-10-08","measuredAgainst":"doubling Utah's power production over 10 years (by Oct. 2034)","targetNote":"Announced at the Oct. 8, 2024 One Utah Summit as Operation Gigawatt. Not scored before the Oct. 2034 deadline.","phrases":{"support":"Will double Utah's power production over 10 years","oppose":"Dropped the Operation Gigawatt doubling goal"},"checkpoints":[{"id":"result_operation_gigawatt_2034:deadline","label":"Deadline","end":"2034-10-08","status":"too_early"}]},{"pid":"trump","term":"47","termStart":"2025-01-20","termYears":4,"parent":"tariffs_growth","parentLabel":"Tariffs & American Industry","kind":"annual_average","rule":{"type":"above_baseline"},"measuredAgainst":"inauguration-day baseline, year-long average","showLatest":true,"quoteId":"trump_liberation_day_jobs_factories","sharedQuoteNote":"One quote, two checks: this sentence promised both jobs and factories, so each is checked separately.","key":"result_manufacturing_jobs","label":"Manufacturing Jobs","icon":"🏭","series":"mfg_jobs","leadSubject":"Manufacturing jobs","seriesInfo":{"label":"BLS Current Employment Statistics, all employees, manufacturing, seasonally adjusted (CES3000000001)","url":"https://data.bls.gov/timeseries/CES3000000001","unit":"thousands_jobs","cadence":"monthly","id":"CES3000000001"},"baseline":{"period":"2025-01","value":12673},"latest":{"period":"2026-11","value":12697,"changePct":0.2},"checkpoints":[{"id":"result_manufacturing_jobs:y1","label":"Year 1","start":"2025-01-20","end":"2026-01-19","status":"not_delivered","average":12624.667,"changePct":-0.4,"readings":12,"firstReading":"2025-02","lastReading":"2026-01","missing":[]},{"id":"result_manufacturing_jobs:y2","label":"Year 2","start":"2026-01-20","end":"2027-01-19","status":"too_early"}]},{"pid":"trump","term":"47","termStart":"2025-01-20","termYears":4,"parent":"tariffs_growth","parentLabel":"Tariffs & American Industry","kind":"annual_average","rule":{"type":"above_baseline"},"measuredAgainst":"inauguration-day baseline, year-long average","showLatest":true,"quoteId":"trump_liberation_day_jobs_factories","sharedQuoteNote":"One quote, two checks: this sentence promised both jobs and factories, so each is checked separately.","key":"result_factory_construction","label":"Factories: Manufacturing Construction Spending","icon":"🏗️","series":"mfg_construction","leadSubject":"Factory construction spending","targetNote":"Factories are measured by Census manufacturing construction spending, in nominal dollars (seasonally adjusted, not adjusted for price changes)","seriesInfo":{"label":"Census Bureau Construction Spending (C30), manufacturing, seasonally adjusted annual rate, nominal dollars","url":"https://www.census.gov/construction/c30/xlsx/totsatime.xlsx","unit":"millions_usd_saar","cadence":"monthly","id":"C30-total-manufacturing"},"baseline":{"period":"2025-01","value":237485},"latest":{"period":"2026-10","value":168637,"changePct":-29},"checkpoints":[{"id":"result_factory_construction:y1","label":"Year 1","start":"2025-01-20","end":"2026-01-19","status":"not_delivered","average":210923.333,"changePct":-11.2,"readings":12,"firstReading":"2025-02","lastReading":"2026-01","missing":[]},{"id":"result_factory_construction:y2","label":"Year 2","start":"2026-01-20","end":"2027-01-19","status":"too_early"}]}],"context":[{"pid":"trump","parent":"tariffs_growth","term":"47","baselineMonth":"2025-01","title":"What it cost and who paid","note":"Context only. These figures are not scored; only the jobs and factory checks above count.","items":[{"kind":"change","series":"mfg_jobs","label":"Manufacturing jobs since January 2025","seriesInfo":{"label":"BLS Current Employment Statistics, all employees, manufacturing, seasonally adjusted (CES3000000001)","url":"https://data.bls.gov/timeseries/CES3000000001","unit":"thousands_jobs"},"from":{"period":"2025-01","value":12673},"to":{"period":"2026-11","value":12697},"change":24,"changePct":0.2},{"kind":"change","series":"mfg_pay_hourly","label":"Average hourly pay in manufacturing","seriesInfo":{"label":"BLS Current Employment Statistics, average hourly earnings of all employees, manufacturing (CES3000000003)","url":"https://data.bls.gov/timeseries/CES3000000003","unit":"usd_per_hour"},"from":{"period":"2025-01","value":34.73},"to":{"period":"2026-11","value":37.33},"change":2.6,"changePct":7.5},{"kind":"change","series":"mfg_pay_weekly","label":"Average weekly pay in manufacturing","seriesInfo":{"label":"BLS Current Employment Statistics, average weekly earnings of all employees, manufacturing (CES3000000030)","url":"https://data.bls.gov/timeseries/CES3000000030","unit":"usd_per_week"},"from":{"period":"2025-01","value":1161.99},"to":{"period":"2026-11","value":1282.98},"change":120.99,"changePct":10.4},{"kind":"change","series":"mfg_construction","label":"Manufacturing construction spending since January 2025","seriesInfo":{"label":"Census Bureau Construction Spending (C30), manufacturing, seasonally adjusted annual rate, nominal dollars","url":"https://www.census.gov/construction/c30/xlsx/totsatime.xlsx","unit":"millions_usd_saar"},"from":{"period":"2025-01","value":237485},"to":{"period":"2026-10","value":168637},"change":-68848,"changePct":-29},{"kind":"change","series":"steel_ppi","label":"Domestic steel mill prices since the June 2025 increase of steel tariffs from 25% to 50%","from":{"period":"2025-05","value":326.743},"note":"Compared with May 2025, the last full month before Proclamation 10947 raised steel tariffs to 50% on June 4, 2025.","extraSources":[{"label":"Federal Register: Proclamation 10947, June 3, 2025 (90 FR 24199)","url":"https://www.federalregister.gov/documents/2025/06/09/2025-10524/adjusting-imports-of-aluminum-and-steel-into-the-united-states"}],"seriesInfo":{"label":"BLS Producer Price Index, steel mill products, not seasonally adjusted (WPU1017)","url":"https://data.bls.gov/timeseries/WPU1017","unit":"index"},"to":{"period":"2026-11","value":404.979},"change":78.236,"changePct":23.9},{"kind":"sum","series":"customs_duties","label":"Customs duties collected, January 2025 through the latest month","from":"2025-01","seriesInfo":{"label":"Treasury Monthly Treasury Statement, Table 4, Customs Duties receipts and refunds","url":"https://fiscaldata.treasury.gov/datasets/monthly-treasury-statement/receipts-of-the-u-s-government","unit":"usd"},"to":"2026-11","months":23,"gross":548978861389,"refunds":162597560722,"net":386381300668},{"kind":"fact","label":"IEEPA tariff refunds certified by CBP","text":"As of Nov. 24, 2026, refunds of IEEPA duties plus interest of approximately $130.94 billion had been certified by CBP and sent to Treasury, out of approximately $138.73 billion in potential and certified refunds accepted for processing.","sources":[{"label":"Court of International Trade, Freestyle World, Inc. v. U.S. Customs and Border Protection, No. 26-01088, Document 74, Declaration of Brandon Lord (CBP), filed Dec. 1, 2026","url":"https://storage.courtlistener.com/recap/gov.uscourts.cit.19175/gov.uscourts.cit.19175.74.0.pdf"}]},{"kind":"change","series":"goods_balance","label":"Goods trade deficit (monthly, seasonally adjusted)","seriesInfo":{"label":"Census Bureau, U.S. trade in goods with world, seasonally adjusted, balance (FT-900 basis)","url":"https://www.census.gov/foreign-trade/balance/c0004.html","unit":"millions_usd"},"from":{"period":"2025-01","value":-151704.5},"to":{"period":"2026-10","value":-149676.2},"change":2028.3,"changePct":-1.3},{"kind":"fact","label":"Who can receive IEEPA refunds","text":"Consumers who paid higher prices are not eligible for CBP refunds, which go only to the importer of record or its designated notify party.","sources":[{"label":"CBP: IEEPA Duty Refunds, \"Is CBP sending refunds directly to consumers who may have paid additional money because of an IEEPA duty?\" (updated May 20, 2026)","url":"https://www.cbp.gov/trade/programs-administration/trade-remedies/ieepa-duty-refunds"}]}]}]};
  /* RESULT-CHECKS-DATA:END */
  var RESULT_WORDS = { delivered: 'Delivered', not_delivered: 'Not delivered', too_early: 'Too early' };
  var RESULT_COLORS = { delivered: '#6ee7a0', not_delivered: '#f87171', too_early: '#9fb4d4' };
  var _resultCards = {};
  function resultPid(pid) {
    try { if (typeof window.PDXCanonicalPid === 'function') return window.PDXCanonicalPid(pid) || pid; } catch (e) {}
    return pid;
  }
  function resultTopics(pid) {
    var id = resultPid(pid);
    return (RESULT_DATA.topics || []).filter(function (t) { return t.pid === pid || t.pid === id; });
  }
  function resultTopic(pid, key) {
    if (String(key || '').indexOf('result_') !== 0) return null;
    return resultTopics(pid).filter(function (t) { return t.key === key; })[0] || null;
  }
  function resultTopicAny(key) {
    if (String(key || '').indexOf('result_') !== 0) return null;
    return (RESULT_DATA.topics || []).filter(function (t) { return t.key === key; })[0] || null;
  }
  function resultChildren(pid, parent) {
    return resultTopics(pid).filter(function (t) { return t.parent === parent; });
  }
  function resultCard(pid, key) {
    var t = resultTopic(pid, key);
    if (!t || !t.timeline) return null;
    return _resultCards[t.pid + '|' + key] || (_resultCards[t.pid + '|' + key] = {
      issueKey: key, topic: t.label, pos: 'support', issueStance: 'support', flipLabel: t.flipLabel, timeline: t.timeline
    });
  }
  // Weighted inside the topic exactly like actions: each completed checkpoint
  // is `weight` units, and a flip adds FLIP_WEIGHT against.
  function scoreResultChecks(checkpoints, flipped) {
    var w = RESULT_CHECK_WEIGHT;
    var c = 0, x = 0, n = 0;
    (checkpoints || []).forEach(function (cp) {
      if (cp.status === 'delivered') { c += w; n++; }
      else if (cp.status === 'not_delivered') { x += w; n++; }
    });
    if (!n) return null;
    var pct = flipped ? calc(c, x).pct : Math.round(100 * c / (c + x));
    return { pct: pct, consistent: c, contradicts: x, judged: c + x, checks: n };
  }
  function resultScore(pid, key) {
    var t = resultTopic(pid, key);
    if (!t) return null;
    var f = !!flipFor(pid, key);
    var s = scoreResultChecks(t.checkpoints, f);
    if (s) s.flip = f;
    return s;
  }
  // Result checks count in every lens of their term, including the default
  // "Bills Signed or Vetoed" lens (Colt, Dec 29 2026).
  function resultInScope(t) {
    try {
      var E = window.PDXConsistency && window.PDXConsistency.execActions;
      var sc = E && typeof E.scope === 'function' ? E.scope() : null;
      if (sc && sc.term && String(sc.term) !== String(t.term)) return false;
    } catch (e) {}
    return true;
  }
  function resultTests(pid) {
    var out = [];
    resultTopics(pid).forEach(function (t) {
      if (!resultInScope(t)) return;
      var s = resultScore(pid, t.key);
      if (!s) return;
      var tok = (typeof window._pdxMatchBand === 'function' && window._pdxMatchBand(s.pct)) || band(s.pct);
      out.push({ key: t.key, parent: t.parent, label: t.label, text: resultPromise(t).quote,
        test: { state: 'tested', score: s.pct, token: tok, evidence: Math.min(3, s.judged), judged: s.judged,
                basis: 'result-check', parentKey: t.parent, flip: s.flip } });
    });
    return out;
  }
  function resultPeriod(p) {
    var m = /^(\d{4})-(\d{2})$/.exec(String(p || ''));
    return m ? MONTHS[+m[2] - 1] + ' ' + m[1] : plainDate(p);
  }
  function resultValue(t, v) {
    var unit = t.seriesInfo && t.seriesInfo.unit;
    if (unit === 'usd_per_gallon') return '$' + Number(v).toFixed(2) + '/gal';
    if (unit === 'thousands_jobs') return (Number(v) / 1000).toFixed(3) + ' million jobs';
    if (unit === 'millions_usd_saar') return '$' + (Number(v) / 1000).toFixed(1) + ' billion a year';
    if (unit === 'usd_per_hour') return '$' + Number(v).toFixed(2) + '/hr';
    if (unit === 'usd_per_week') return '$' + Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '/week';
    return 'index ' + Number(v).toFixed(1);
  }
  function resultChange(p) { return '(' + (p > 0 ? '+' : '') + p + '%)'; }
  function resultDirection(p) { return p > 0 ? 'up' : p < 0 ? 'down' : 'unchanged'; }
  function resultPromise(t) {
    return t.promise || (t.quoteId && RESULT_DATA.quotes && RESULT_DATA.quotes[t.quoteId]) || {};
  }
  // Plain-words lead: the outcome first, then the latest reading.
  function resultLead(t) {
    var cp = (t.checkpoints || []).filter(function (c) { return typeof c.average === 'number'; }).pop();
    var subj = t.leadSubject;
    var txt = cp ? 'In ' + cp.label + ' (the year after inauguration), ' + subj.charAt(0).toLowerCase() + subj.slice(1) + ' averaged ' + resultValue(t, cp.average) + ', ' +
      resultDirection(cp.changePct) + ' ' + Math.abs(cp.changePct) + '% from ' + resultValue(t, t.baseline.value) + ' in ' + resultPeriod(t.baseline.period) + '.'
      : subj + ': the baseline was ' + resultValue(t, t.baseline.value) + ' in ' + resultPeriod(t.baseline.period) + '.';
    if (t.latest) txt += ' Latest (' + resultPeriod(t.latest.period) + '): ' + resultValue(t, t.latest.value) + ', ' +
      resultDirection(t.latest.changePct) + (t.latest.changePct ? ' ' + Math.abs(t.latest.changePct) + '%' : '') + ' from the baseline.';
    return txt;
  }
  function resultLink(label, url) {
    var u = safeUrl(url);
    return u ? '<a class="pdxtl-src" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + ' ↗</a>' : esc(label);
  }
  function resultChip(status) {
    var col = RESULT_COLORS[status] || '#9fb4d4';
    return '<span class="pdxrc-chip" data-pdxrc-status="' + esc(status) + '" style="color:' + col + ';border-color:' + col + '">' + esc(RESULT_WORDS[status] || '') + '</span>';
  }
  function resultPctHtml(pct) {
    if (typeof pct !== 'number') return '';
    var v = tier(pct);
    return '<span class="pdxrc-pct" style="color:' + esc(v.color) + '"><b>' + pct + '%</b> ' + esc(v.label) + '</span>';
  }
  function resultQuoteHtml(e) {
    return '<p class="pdxtl-quote">“' + esc(e.quote) + '”</p><div class="pdxtl-srcline"><span class="pdxtl-type">' + esc(plainDate(e.date)) + ' · </span>' + sourceLink(e) + '</div>';
  }
  function resultTopicHtml(pid, t) {
    var s = resultScore(pid, t.key), f = flipFor(pid, t.key);
    var h = '<div class="pdxrc-topic" data-pdxrc-topic="' + esc(t.key) + '"><div class="pdxrc-head"><b>' + esc((t.icon || '') + ' ' + t.label) + '</b>' + (s ? resultPctHtml(s.pct) : '') + '</div>';
    if (f) {
      h += '<div class="pdxtl-changed" data-pdxrc-flip="1"><b>↻ ' + esc(flipStanceLabel(pid, t.key)) + '</b><br>' + flipBasisHtml(pid, t.key) + '</div>';
    }
    h += resultQuoteHtml(resultPromise(t));
    if (t.sharedQuoteNote) h += '<div class="pdxrc-note" data-pdxrc-shared-quote="' + esc(t.quoteId || '') + '">' + esc(t.sharedQuoteNote) + '</div>';
    (t.alsoPromised || []).forEach(function (e) { h += resultQuoteHtml(e); });
    if (f) {
      h += '<div class="pdxrc-sub">Later walked back · counts ' + FLIP_WEIGHT + '× against</div>';
      info(pid, t.key).timeline.forEach(function (e) { if (e.direction !== f.promise.direction) h += resultQuoteHtml(e); });
    }
    h += '<p class="pdxrc-basis"><b>Measured against:</b> ' + esc(t.measuredAgainst) + (t.targetNote ? '. ' + esc(t.targetNote) : '') + '</p>';
    if (t.leadSubject && t.baseline) h += '<p class="pdxrc-lead" data-pdxrc-lead="1">' + esc(resultLead(t)) + '</p>';
    (t.checkpoints || []).forEach(function (cp) {
      h += '<div class="pdxrc-row" data-pdxrc-check="' + esc(cp.id) + '"><div class="pdxrc-head"><span>' + esc(cp.label) + ': ' +
        esc(cp.start ? plainDate(cp.start) + ' to ' + plainDate(cp.end) : plainDate(cp.end)) + '</span>' + resultChip(cp.status) + '</div>';
      if (t.baseline) {
        h += '<div class="pdxrc-nums"><span>Baseline (' + esc(resultPeriod(t.baseline.period)) + '): <b>' + esc(resultValue(t, t.baseline.value)) + '</b></span>';
        if (typeof cp.average === 'number') {
          h += '<span>' + esc(cp.label) + ' average: <b>' + esc(resultValue(t, cp.average)) + '</b> (' + (cp.changePct > 0 ? '+' : '') + cp.changePct + '%)</span></div>';
          h += '<div class="pdxrc-note">Average of ' + cp.readings + ' ' + esc(t.seriesInfo.cadence) + ' readings, ' + esc(resultPeriod(cp.firstReading)) + ' to ' + esc(resultPeriod(cp.lastReading)) + '.' +
            (cp.missing && cp.missing.length ? ' No official figure was published for ' + esc(cp.missing.map(resultPeriod).join(', ')) + '.' : '') + '</div>';
        } else h += '<span>' + esc(cp.label) + ' average: not yet available</span></div>';
      }
      if (t.latest && cp.start && cp === t.checkpoints[0]) h += '<div class="pdxrc-note" data-pdxrc-latest="1">Latest (' + esc(resultPeriod(t.latest.period)) + '): <b>' + esc(resultValue(t, t.latest.value)) + '</b> ' +
        resultChange(t.latest.changePct) + ' from the baseline, ' + resultDirection(t.latest.changePct) + '.</div>';
      if (cp.text) h += '<p class="pdxrc-note">' + esc(cp.text) + '</p><div class="pdxtl-srcline">' + (cp.sources || []).map(function (x) { return resultLink(x.label, x.url); }).join(' · ') + '</div>';
      if (cp.status !== 'too_early') h += '<div class="pdxrc-note">Counts ' + RESULT_CHECK_WEIGHT + '× ' + (cp.status === 'delivered' ? 'for' : 'against') + '.</div>';
      else if (cp.start) h += '<div class="pdxrc-note">This year is still in progress, so it is not scored.</div>';
      h += '</div>';
    });
    if (t.seriesInfo) h += '<div class="pdxtl-srcline">Data: ' + resultLink(t.seriesInfo.label, t.seriesInfo.url) + '</div>';
    return h + '</div>';
  }
  // Unscored context panel ("What it cost and who paid") beside the scored checks.
  function resultContextFor(pid, parent) {
    var id = resultPid(pid);
    return (RESULT_DATA.context || []).filter(function (c) { return (c.pid === pid || c.pid === id) && c.parent === parent; })[0] || null;
  }
  function ctxMoneyB(v) { return '$' + (Math.abs(v) / 1e9).toFixed(1) + ' billion'; }
  function resultContextItemHtml(it) {
    var h = '<div class="pdxrc-row" data-pdxrc-context-item="' + esc(it.series || it.label) + '"><div class="pdxrc-sub"><b>' + esc(it.label) + '</b></div>';
    var val = function (v) { return resultValue({ seriesInfo: it.seriesInfo }, v); };
    if (it.kind === 'fact') {
      h += '<p class="pdxrc-note">' + esc(it.text) + '</p>';
    } else if (it.kind === 'sum') {
      h += '<div class="pdxrc-nums"><span>' + esc(resultPeriod(it.from)) + ' to ' + esc(resultPeriod(it.to)) + ': <b>' + ctxMoneyB(it.gross) + '</b> collected before refunds</span>' +
        '<span>Refunds paid out: <b>' + ctxMoneyB(it.refunds) + '</b></span><span>Net: <b>' + ctxMoneyB(it.net) + '</b></span></div>';
    } else if (it.kind === 'change' && it.series === 'goods_balance') {
      var f = Math.abs(it.from.value) / 1000, t2 = Math.abs(it.to.value) / 1000;
      var dir = t2 < f ? 'smaller' : t2 > f ? 'larger' : 'unchanged';
      h += '<div class="pdxrc-nums"><span>' + esc(resultPeriod(it.from.period)) + ': <b>$' + f.toFixed(1) + ' billion deficit</b></span>' +
        '<span>' + esc(resultPeriod(it.to.period)) + ': <b>$' + t2.toFixed(1) + ' billion deficit</b></span></div>' +
        '<div class="pdxrc-note">The monthly goods deficit in ' + esc(resultPeriod(it.to.period)) + ' was ' + dir + (dir === 'unchanged' ? '' : ' by $' + Math.abs(t2 - f).toFixed(1) + ' billion') + ' than in ' + esc(resultPeriod(it.from.period)) + '.</div>';
    } else if (it.kind === 'change' && it.series === 'mfg_jobs') {
      h += '<div class="pdxrc-nums"><span>' + esc(resultPeriod(it.from.period)) + ': <b>' + esc(val(it.from.value)) + '</b></span>' +
        '<span>' + esc(resultPeriod(it.to.period)) + ': <b>' + esc(val(it.to.value)) + '</b></span></div>' +
        '<div class="pdxrc-note">Net change: ' + (it.change > 0 ? '+' : '') + Math.round(it.change * 1000).toLocaleString('en-US') + ' jobs (' + (it.changePct > 0 ? '+' : '') + it.changePct + '%), ' + resultDirection(it.change) + '.</div>';
    } else if (it.kind === 'change') {
      h += '<div class="pdxrc-nums"><span>' + esc(resultPeriod(it.from.period)) + ': <b>' + esc(val(it.from.value)) + '</b></span>' +
        '<span>' + esc(resultPeriod(it.to.period)) + ': <b>' + esc(val(it.to.value)) + '</b> ' + resultChange(it.changePct) + ', ' + resultDirection(it.changePct) + '</span></div>';
    }
    if (it.note) h += '<div class="pdxrc-note">' + esc(it.note) + '</div>';
    var srcs = (it.seriesInfo ? [it.seriesInfo] : []).concat(it.sources || []).concat(it.extraSources || []);
    if (srcs.length) h += '<div class="pdxtl-srcline">Source: ' + srcs.map(function (x) { return resultLink(x.label, x.url); }).join(' · ') + '</div>';
    return h + '</div>';
  }
  function resultContextHtml(pid, parent) {
    var c = resultContextFor(pid, parent);
    if (!c) return '';
    return '<div class="pdxrc-context" data-pdxrc-context="' + esc(parent) + '"><div class="pdxrc-head"><b>' + esc(c.title) + '</b><span class="pdxrc-chip" data-pdxrc-unscored="1">Not scored</span></div>' +
      '<p class="pdxrc-basis">' + esc(c.note) + '</p>' + c.items.map(resultContextItemHtml).join('') + '</div>';
  }
  function resultRollup(pid, parent) {
    var BF = window.PDXBranchFair;
    if (!BF || typeof BF.groupScore !== 'function') return null;
    var keys = {}; keys[parent] = 1;
    var kids = resultChildren(pid, parent);
    if (!kids.some(resultInScope)) return null;
    kids.forEach(function (t) { keys[t.key] = 1; });
    try { return BF.groupScore(pid, function (k) { return !!keys[k]; }); } catch (e) { return null; }
  }
  function resultScopeNote(kids) {
    return kids.some(resultInScope) ? '' : 'These results are from another term, so they do not count in this view.';
  }
  function lobbyingSlotHtml(parent) {
    return '<div class="pdxlb-slot" data-pdxlb-slot="' + esc(parent) + '"></div>';
  }
  function fillLobbyingSlots() {
    var slots = document.querySelectorAll('[data-pdxlb-slot]');
    if (!slots.length) return;
    var api = window.PDXLobbyingContext;
    if (!api || typeof api.load !== 'function') return;
    api.load().then(function (doc) {
      if (!doc) return;
      slots.forEach(function (slot) {
        if (slot.getAttribute('data-pdxlb-filled')) return;
        var parent = slot.getAttribute('data-pdxlb-slot');
        var topic = (doc.topics || []).filter(function (t) {
          return (t.placements || []).some(function (p) { return p.profileParent === parent; });
        })[0];
        if (!topic) return;
        if (api.css) api.css();
        slot.innerHTML = api.topicHtml(topic);
        slot.setAttribute('data-pdxlb-filled', '1');
      });
    });
  }
  function resultsHtml(pid, parent) {
    var kids = resultChildren(pid, parent);
    if (!kids.length) return '';
    ensureCss();
    var g = resultRollup(pid, parent);
    return '<section class="pdxrc" data-pdxrc-parent="' + esc(parent) + '"><div class="pdxgap-sec-h" data-pdxgap-sec="results">Results promised</div>' +
      (g && typeof g.pct === 'number' ? '<p class="pdxrc-basis">' + esc(kids[0].parentLabel) + ' overall, with these results: ' + resultPctHtml(g.pct) + '</p>' : (resultScopeNote(kids) ? '<p class="pdxrc-basis">' + resultScopeNote(kids) + '</p>' : '')) +
      kids.map(function (t) { return resultTopicHtml(pid, t); }).join('') + resultContextHtml(pid, parent) + lobbyingSlotHtml(parent) + '</section>';
  }
  // Compact child rows under the parent in the topic tree.
  function resultTreeHtml(pid, parent, attrs) {
    var kids = resultChildren(pid, parent);
    if (!kids.length) return '';
    ensureCss();
    var g = resultRollup(pid, parent);
    return '<div class="pdxrc-kids" data-pdxrc-kids="' + esc(parent) + '">' +
      (g && typeof g.pct === 'number' ? '<div class="pdxrc-note">' + esc(kids[0].parentLabel) + ' overall, with results: ' + resultPctHtml(g.pct) + '</div>' : (resultScopeNote(kids) ? '<div class="pdxrc-note">' + resultScopeNote(kids) + '</div>' : '')) +
      kids.map(function (t) {
        var s = resultScore(pid, t.key);
        var done = (t.checkpoints || []).filter(function (c) { return c.status !== 'too_early'; });
        var last = done[done.length - 1] || (t.checkpoints || [])[0] || {};
        return '<button type="button" class="pdxrc-kid" data-pdxrc-kid="' + esc(t.key) + '" ' + (attrs || '') + '><span>↳ ' + esc((t.icon || '') + ' ' + t.label) + '</span>' +
          resultChip(last.status) + (s && s.flip ? '<span class="pdxrc-note">↻ ' + esc(flipStanceLabel(pid, t.key)) + '</span>' : '') + (s ? resultPctHtml(s.pct) : '') + '</button>';
      }).join('') + '</div>';
  }

  function headlineMultiplier(pid, issueKey) {
    return pid && issueKey && flipFor(pid, issueKey) ? FLIP_HEADLINE_WEIGHT : 1;
  }

  var _infoCache = {}, _infoEpoch = null;
  function info(pid, issueKey) {
    var ck = pid + '|' + issueKey;
    var card = cardFor(pid, issueKey);
    if (!card) return null;
    if (_infoCache[ck] && _infoCache[ck].card === card) return _infoCache[ck];
    var tl = timelineOf(card);
    var cur = current(tl);
    var anc = anchorFor(tl, null);
    var st = strength(tl);
    var r = {
      pid: pid, issueKey: issueKey, card: card, timeline: tl,
      explicit: Array.isArray(card.timeline) && card.timeline.length > 0,
      changed: changed(tl), strength: st,
      strengthWords: STRENGTH_WORDS[st] || '',
      current: cur ? cur.direction : null,
      anchor: anc ? anc.direction : null,
      anchorEntry: anc,
      cardDirection: card.issueStance || card.pos || null,
      flip: flipOf(tl)
    };
    _infoCache[ck] = r;
    return r;
  }

  function plainDirection(issueKey, direction) {
    var rt = resultTopicAny(issueKey);
    if (rt) return (rt.phrases && rt.phrases[direction]) || '';
    try {
      var S = window.PDXIssueScope;
      if (S && typeof S.directionPhrase === 'function') {
        var p = S.directionPhrase(issueKey, direction);
        if (p) return p;
      }
    } catch (e) {}
    // Same wording when the page does not load issue-scope.js.
    if (issueKey === 'epstein_files_transparency') {
      if (direction === 'support') return 'Wants the files released';
      if (direction === 'oppose') return 'Against forcing the files out';
    }
    return '';
  }
  function phrase(issueKey, direction) {
    var p = plainDirection(issueKey, direction);
    return p || (direction === 'support' ? 'Supports' : direction === 'oppose' ? 'Opposes' : '');
  }
  function hasPhrase(issueKey) {
    if (plainDirection(issueKey, 'support')) return true;
    try {
      var S = window.PDXIssueScope;
      return !!(S && typeof S.directionPhrase === 'function' && S.directionPhrase(issueKey, 'support'));
    } catch (e) { return false; }
  }

  // ── Scoring hook ─────────────────────────────────────────────────────────
  var wrapped = false;
  function wrapPositionMap() {
    if (wrapped || typeof window._polPositionMap !== 'function') return;
    var orig = window._polPositionMap;
    wrapped = true;
    var cache = typeof WeakMap === 'function' ? new WeakMap() : null;
    var fn = function (id, p) {
      var pm = orig.apply(this, arguments);
      if (!pm || typeof pm !== 'object') return pm;
      var idx = indexFor(id);
      if (!idx.explicit) return pm;
      var hit = cache && cache.get(pm);
      if (hit && hit.idx === idx) return hit.out;
      var out = Object.assign({}, pm);
      Object.keys(idx.byKey).forEach(function (k) {
        var card = idx.byKey[k];
        if (!Array.isArray(card.timeline) || !card.timeline.length || !out[k]) return;
        var inf = info(id, k);
        if (!inf || !inf.anchor) return;
        out[k] = Object.assign({}, out[k], {
          stance: inf.anchor, cardStance: out[k].stance,
          timelineAnchor: inf.anchor, timelineCurrent: inf.current
        });
      });
      if (cache) cache.set(pm, { idx: idx, out: out });
      return out;
    };
    fn._pdxTimelineWrapped = true;
    window._polPositionMap = fn;
  }

  // The position the score is measured against: the side the scoring lanes read.
  function scoredSide(pid, issueKey) {
    try {
      if (typeof window._polPositionMap === 'function') {
        var pm = window._polPositionMap(pid, (window.CMP_DATA || {})[pid]) || {};
        if (pm[issueKey] && DIR[pm[issueKey].stance]) return pm[issueKey].stance;
      }
    } catch (e) {}
    var inf = info(pid, issueKey);
    return (inf && inf.anchor) || null;
  }
  function usable(e) { return !!(e && e.direction && !isActionEntry(e) && isPrimary(e)); }
  // Whether this card's own sources belong with the given side. A timeline card
  // can carry the latest direction while the score uses the anchor.
  function cardBacksSide(pid, issueKey, card, side) {
    if (!card || !Array.isArray(card.timeline) || !card.timeline.length || !DIR[side]) return false;
    var inf = info(pid, issueKey);
    return !!(inf && inf.explicit && inf.anchor === side && timelineOf(card).some(function (e) { return usable(e) && e.direction === side; }));
  }
  // The politician's own words for the stated side. On a flipped topic this is
  // the same statement the Changed stance block shows for that side.
  function proofFor(pid, issueKey, side) {
    if (!DIR[side] || !indexFor(pid).explicit) return null;
    var inf = info(pid, issueKey);
    if (!inf || !inf.explicit) return null;
    var f = inf.flip;
    if (f) return f.promise.direction === side ? f.promise : f;
    var same = inf.timeline.filter(function (e) { return usable(e) && e.direction === side; });
    if (!same.length) return null;
    if (inf.anchorEntry && same.indexOf(inf.anchorEntry) >= 0) return inf.anchorEntry;
    return same[same.length - 1];
  }

  // Sources on a timeline card that clearly back the given side.
  function sourcesForSide(pid, issueKey, side) {
    var inf = info(pid, issueKey), out = {};
    if (inf) inf.timeline.forEach(function (e) { if (usable(e) && e.direction === side) out[e.sourceUrl] = true; });
    return out;
  }

  // ── STATEMENT STRENGTH (display only) ─────────────────────────────────────
  // Measured from the same evidence set as the "N sources" count
  // (PDXConsistency.statementEvidence): clear primary statements from every card
  // on this person + issue key, plus Evidence Locker items, with mentions, votes
  // and secondary pages left out. Separate from the scoring timeline above, so
  // Word vs Action scores never read it.
  var STATEMENT_WORDS = {
    repeated: 'Repeated on different dates',
    one: 'One sourced statement',
    unclear: 'Multiple sources, dates unclear',
    changed: 'Changed position',
    unsourced: 'Unsourced'
  };
  var STATEMENT_DETAIL = {
    repeated: 'Repeated on different dates: two or more sourced statements on different dates say the same thing.',
    one: 'One sourced statement: one clear statement in their own words is on file.',
    unclear: 'Multiple sources, dates unclear: more than one sourced statement, but not on two different known dates.',
    changed: 'Changed position: sourced statements point in opposite directions.',
    unsourced: 'Unsourced: no primary source in their own words is on file for this position.'
  };
  var MONTH_NUM = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function stmtDate(d) {
    d = String(d == null ? '' : d).trim();
    var iso = isoDate(d);
    if (iso) return iso;
    var m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/.exec(d);
    if (m && MONTH_NUM[m[1].slice(0, 3).toLowerCase()]) {
      var mm = MONTH_NUM[m[1].slice(0, 3).toLowerCase()];
      return m[3] + '-' + (mm < 10 ? '0' : '') + mm + '-' + (+m[2] < 10 ? '0' : '') + (+m[2]);
    }
    m = /^([A-Za-z]{3,9})\.?\s+(\d{4})$/.exec(d);
    if (m && MONTH_NUM[m[1].slice(0, 3).toLowerCase()]) {
      var m2 = MONTH_NUM[m[1].slice(0, 3).toLowerCase()];
      return m[2] + '-' + (m2 < 10 ? '0' : '') + m2;
    }
    return '';
  }
  function normQuote(q) {
    return String(q || '').toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z0-9']+/g, ' ').trim();
  }
  function normUrl(u) {
    return String(u || '').trim().replace(/[?#].*$/, '').replace(/\/+$/, '').replace(/^http:/, 'https:').replace(/^(https:\/\/)www\./, '$1').toLowerCase();
  }
  function fallbackEvidence(pid, issueKey) {
    // Pages without consistency.js: the cards' own sources, every card on the key.
    var out = [], seen = {};
    cardsFor(pid).forEach(function (c) {
      if (!c || c.issueKey !== issueKey) return;
      var srcs = Array.isArray(c.sources) && c.sources.length ? c.sources : (c.source ? [c.source] : []);
      srcs.forEach(function (x) {
        var u = typeof x === 'string' ? x : (x && (x.url || x.link)) || '';
        if (!/^https?:\/\//i.test(u) || seen[u]) return;
        var type = typeof x === 'string' ? '' : String(x.type || x.label || '');
        if (/\bvote|roll[- ]call|journal/i.test(type) || /journals\.(house|senate)\.|clerk\.house\.gov\/evs|roll_call/i.test(u)) return;
        if (typeof x !== 'string' && /^(mention|mentioned)$/i.test(String(x.weight || x.kind || ''))) return;
        if (/ballotpedia\.org|wikipedia\.org|texastribune\.org|nytimes\.com|cnn\.com|apnews\.com|reuters\.com/i.test(u)) return;
        seen[u] = 1;
        out.push({ url: u, said: typeof x === 'string' ? '' : String(x.date || ''), dir: c.issueStance || c.pos || '', quote: typeof x === 'string' ? '' : String(x.excerpt || '') });
      });
    });
    return { stated: out.length > 0, items: out };
  }
  function statementStrength(pid, issueKey) {
    if (!pid || !issueKey) return null;
    var ev = null;
    try {
      var CS = window.PDXConsistency;
      if (CS && typeof CS.statementEvidence === 'function') ev = CS.statementEvidence(pid, issueKey);
    } catch (e) { ev = null; }
    if (!ev) ev = fallbackEvidence(pid, issueKey);
    var inf = info(pid, issueKey);
    if (!ev.stated && !inf) return null;
    var items = (ev.items || []).filter(function (x) { return x && x.url; });
    // One entry per link.
    var byUrl = {}, list = [];
    items.forEach(function (x) {
      var k = normUrl(x.url);
      if (byUrl[k]) {
        if (!byUrl[k].said && x.said) byUrl[k].said = x.said;
        return;
      }
      var c = { url: x.url, said: stmtDate(x.said), dir: x.dir || '', quote: normQuote(x.quote || x.summary) };
      byUrl[k] = c;
      list.push(c);
    });
    // The same statement quoted again on the same date (or with no date) counts once.
    var kept = [];
    list.forEach(function (c) {
      if (c.quote && kept.some(function (k) { return k.quote === c.quote && (!k.said || !c.said || k.said === c.said); })) {
        var hit = kept.filter(function (k) { return k.quote === c.quote; })[0];
        if (hit && !hit.said && c.said) hit.said = c.said;
        return;
      }
      kept.push(c);
    });
    // Undated pages count as one undated statement.
    var dated = kept.filter(function (c) { return c.said; });
    var undated = kept.filter(function (c) { return !c.said; });
    var statements = dated.length + (undated.length ? 1 : 0);
    var dates = {};
    dated.forEach(function (c) { dates[c.said] = 1; });
    var dirs = {};
    kept.forEach(function (c) { if (c.dir === 'support' || c.dir === 'oppose') dirs[c.dir] = 1; });
    var key;
    if (!statements) key = 'unsourced';
    else if ((inf && inf.changed) || Object.keys(dirs).length > 1) key = 'changed';
    else if (statements < 2) key = 'one';
    else if (Object.keys(dates).length >= 2) key = 'repeated';
    else key = 'unclear';
    return { key: key, label: STATEMENT_WORDS[key], detail: STATEMENT_DETAIL[key], statements: statements,
      sources: list.length, dates: Object.keys(dates).sort(), undated: undated.length };
  }

  // ── Display ──────────────────────────────────────────────────────────────
  function badgeHtml(inf) {
    if (!inf) return '';
    var ss = statementStrength(inf.pid, inf.issueKey);
    var key = ss ? ss.key : (inf.changed ? 'changed' : '');
    if (!key) return '';
    return '<span class="pdxtl-badge pdxtl-badge-' + esc(key) + '" data-pdxtl-stmt="' + esc(inf.pid + '|' + inf.issueKey) + '" title="' + esc(STATEMENT_DETAIL[key] || '') + '">' + esc(STATEMENT_WORDS[key] || '') + '</span>';
  }
  function statementWords(inf) {
    var ss = inf ? statementStrength(inf.pid, inf.issueKey) : null;
    return ss ? ss.detail : (inf ? inf.strengthWords : '');
  }


  function timelineHtml(inf) {
    var key = inf.issueKey;
    var last = inf.timeline.length - 1;
    var rows = inf.timeline.map(function (e, idx) {
      var isAnchor = inf.anchorEntry && e === inf.anchorEntry;
      var tags = [];
      if (e.campaign) tags.push('<span class="pdxtl-tag pdxtl-tag-promise">Said while campaigning</span>');
      if (isAnchor) tags.push('<span class="pdxtl-tag pdxtl-tag-anchor">Score is measured against this</span>');
      if (idx === last && inf.timeline.length > 1) tags.push('<span class="pdxtl-tag">Latest</span>');
      var dir = e.unclear ? 'Unclear · not scored as a change' : (e.direction ? phrase(key, e.direction) : '');
      var link = safeUrl(e.sourceUrl)
        ? '<a class="pdxtl-src" href="' + esc(e.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' +
          esc(e.sourceLabel || e.sourceType || 'Source') + (e.timestamp ? ' · ' + esc(e.timestamp) : '') + ' ↗</a>'
        : esc(e.sourceLabel || '');
      return '<li class="pdxtl-row">' +
        '<div class="pdxtl-head"><span class="pdxtl-date">' + esc(plainDate(e.date) || 'Date not on file') + '</span>' +
        (dir ? '<span class="pdxtl-dir d-' + esc(e.unclear ? 'unclear' : e.direction) + '">' + esc(dir) + '</span>' : '') +
        tags.join('') + '</div>' +
        (e.quote ? '<p class="pdxtl-quote">' + esc(e.quote) + '</p>' : '') +
        (link ? '<div class="pdxtl-srcline">' + link + (e.sourceType ? ' <span class="pdxtl-type">· ' + esc(e.sourceType) + '</span>' : '') + '</div>' : '') +
        '</li>';
    }).join('');
    var head = '';
    if (inf.changed) {
      var a = inf.anchorEntry;
      head = '<div class="pdxtl-changed"><b>Changed position.</b> ' +
        (a ? (a.campaign ? 'Told voters: ' : 'First said: ') + esc(phrase(key, a.direction)) + ' (' + esc(plainDate(a.date)) + '). ' : '') +
        (inf.flip ? 'Later changed to: ' + esc(phrase(key, inf.flip.direction)) + ' (' + esc(plainDate(inf.flip.date)) + '). ' : '') +
        (inf.current ? 'Latest statement: ' + esc(phrase(key, inf.current)) + ' (' + esc(plainDate(current(inf.timeline).date)) + '). ' : '') +
        (a && !a.campaign
          ? 'The score holds them to the first clear position they stated, so actions that follow the later position still count against it.'
          : 'The score holds them to what they told voters while campaigning, so actions that follow the later position still count against that campaign position.') +
        (inf.flip ? '<div class="pdxtl-rule">' + esc(ruleText()) + '</div>' : '') + '</div>';
    }
    return '<div class="pdxtl" data-pdxtl-for="' + esc(inf.pid + '|' + key) + '">' +
      '<div class="pdxtl-strength s-' + esc((statementStrength(inf.pid, inf.issueKey) || {}).key || inf.strength) + '">' + esc(statementWords(inf)) + '</div>' +
      head +
      '<details class="pdxtl-details"' + (inf.changed ? ' open' : '') + '><summary>What they said over time (' + inf.timeline.length + ')</summary>' +
      '<ol class="pdxtl-list">' + rows + '</ol></details></div>';
  }

  function ruleText() {
    var w = FLIP_WEIGHT === 3 ? 'three times' : FLIP_WEIGHT === 2 ? 'twice' : FLIP_WEIGHT + ' times';
    return 'Breaking a promise to voters, or clearly changing a position they stated, weighs ' + w + ' as much as a single action. ' +
      'That topic can rate no higher than Mixed record (' + FLIP_SCORE_CAP + '%). Going back to the original position earns no extra credit. ' +
      'In the overall Word vs Action score, a topic like this counts ' + FLIP_HEADLINE_WEIGHT + ' times its normal weight.';
  }
  function sourceLink(e) {
    if (!e) return '';
    var label = esc(e.sourceLabel || e.sourceType || 'Source') + (e.timestamp ? ' · ' + esc(e.timestamp) : '');
    var u = safeUrl(e.sourceUrl);
    return u ? '<a class="pdxtl-src" href="' + esc(u) + '" target="_blank" rel="noopener noreferrer">' + label + ' ↗</a>' : label;
  }
  function flipHtml(pid, key) {
    var f = flipFor(pid, key);
    if (!f) return '';
    ensureCss();
    return '<div class="pdxtl-flip" data-pdxtl-flip="' + esc(pid + '|' + key) + '">' +
      '<div class="pdxtl-head"><b class="pdxtl-flip-label">' + esc(f.label) + '</b>' +
      '<span class="pdxtl-date">' + esc(plainDate(f.date)) + '</span>' +
      '<span class="pdxtl-tag pdxtl-tag-flip">Contradiction · counts ' + FLIP_WEIGHT + '×</span></div>' +
      '<p class="pdxtl-quote">' + esc(f.quote) + '</p><div class="pdxtl-srcline">' + sourceLink(f) + '</div></div>';
  }
  // ── CHANGED STANCE, ON THE ISSUE SHEET AND THE TOPIC ROW ─────────────────
  // The issue sheet leads with the stated stance (the anchor the score is measured
  // against, which can be either the earlier or the later position) and the Words vs. action
  // verdict. When the topic holds a flip, that verdict carries the flip penalty,
  // so the sheet has to say so where the reader meets the verdict: the earlier
  // position, the later position, and one plain sentence on how it is scored.
  // Built from the same flip detection (flipFor) the score uses. Display only.
  function yearOf(d) {
    var m = /^(\d{4})/.exec(String(d || ''));
    return m ? m[1] : '';
  }
  function shortQuote(q, max) {
    q = String(q || '').replace(/\s+/g, ' ').trim();
    max = max || 150;
    if (q.length <= max) return q;
    var cut = q.slice(0, max), sp = cut.lastIndexOf(' ');
    return (sp > 60 ? cut.slice(0, sp) : cut).replace(/[\s,;:.]+$/, '') + '…';
  }
  function flipPillHtml(pid, key) {
    if (!flipFor(pid, key)) return '';
    ensureCss();
    return '<span class="pdxtl-flip-pill" data-pdxtl-flip-pill="' + esc(pid + '|' + key) + '" title="Changed stance: see the Changed stance block">↻ Changed stance</span>';
  }
  function positionLine(key, e, label, scored, onSheet) {
    if (!e) return '';
    var y = yearOf(e.date);
    var q = shortQuote(e.quote, 420);
    var when = plainDate(e.date);
    // Most labels already carry the date; do not print it twice.
    var dated = !!when && String(e.sourceLabel || '').indexOf(when) >= 0;
    return '<div class="pdxtl-sheetflip-pos" data-pdxtl-sheetflip-pos="' + esc(label) + '"' + (scored ? ' data-pdxtl-scored="' + esc(e.direction) + '"' : '') + '>' +
      '<div class="pdxtl-head">' +
        '<span class="pdxtl-sheetflip-k">' + esc(label) + (y ? ' · ' + esc(y) : '') + '</span>' +
        (e.direction ? '<span class="pdxtl-dir d-' + esc(e.direction) + '">' + esc(phrase(key, e.direction)) + '</span>' : '') +
        (scored && !onSheet ? '<span class="pdxtl-tag pdxtl-tag-anchor">Score is measured against this</span>' : '') +
      '</div>' +
      (q ? '<p class="pdxtl-quote">' + esc(q) + '</p>' : '') +
      '<div class="pdxtl-srcline">' + (e.date && !dated ? '<span class="pdxtl-type">' + esc(when) + ' · </span>' : '') + sourceLink(e) + '</div>' +
    '</div>';
  }
  // opts: { backs, judged, score } from the surface that prints the verdict, so
  // the sentence counts the same actions the sheet counts. Missing counts fall
  // back to the official record.
  function basisOf(pid, key, f, opts) {
    var b = (opts && DIR[opts.basis]) ? opts.basis : scoredSide(pid, key);
    return DIR[b] ? b : f.promise.direction;
  }
  function flipSentence(pid, key, f, opts) {
    opts = opts || {};
    var backs = opts.backs, judged = opts.judged, score = opts.score;
    var basis = basisOf(pid, key, f, opts);
    // Counts by issue direction, so they are read against the same side the sentence names.
    if (typeof opts.advances === 'number' && typeof opts.opposes === 'number') {
      backs = basis === 'oppose' ? opts.opposes : opts.advances;
      judged = opts.advances + opts.opposes;
    }
    if (typeof judged !== 'number' || typeof score !== 'number') {
      try {
        var ov = window.PDXConsistency && typeof window.PDXConsistency.officialRecord === 'function'
          ? window.PDXConsistency.officialRecord(pid, key) : null;
        if (ov) {
          if (typeof score !== 'number' && typeof ov.score === 'number') score = ov.score;
          var fa = ov.officialActions;
          if (typeof judged !== 'number' && fa && typeof fa.actionJudged === 'number') {
            judged = fa.actionJudged; backs = fa.actionConsistent;
          } else if (typeof judged !== 'number' && ov.record && typeof ov.record.consistent === 'number') {
            backs = ov.record.consistent; judged = backs + (Number(ov.record.contradicts) || 0);
          }
        }
      } catch (e) {}
    }
    backs = Number(backs) || 0; judged = Number(judged) || 0;
    var w = FLIP_WEIGHT === 3 ? 'three times' : FLIP_WEIGHT === 2 ? 'twice' : FLIP_WEIGHT + ' times';
    var tierWord = (typeof score === 'number') ? tier(score).label : '';
    var reads = tierWord ? 'reads ' + tierWord : 'can rate no higher than Mixed record';
    var hw = FLIP_HEADLINE_WEIGHT === 4 ? 'four times' : FLIP_HEADLINE_WEIGHT === 3 ? 'three times' : FLIP_HEADLINE_WEIGHT === 2 ? 'twice' : FLIP_HEADLINE_WEIGHT + ' times';
    // Name the side the actions are actually measured against.
    var inf = info(pid, key);
    var which = basis === f.direction ? (inf && inf.current && inf.current !== basis ? 'the later position' : 'the current stance') : 'the earlier position';
    var cur = which + (opts.noteAbove ? '' : ' (' + phrase(key, basis) + ')');
    var overall = 'the topic counts ' + hw + ' as much in their overall score';
    // The owner counts the flip twice on purpose: it weighs FLIP_WEIGHT inside the
    // topic and the topic itself counts FLIP_HEADLINE_WEIGHT in the overall score.
    var s = (f.promise && f.promise.campaign ? 'They ran on the earlier position' : 'They took the earlier position first') + ', so the changed stance counts against them twice. ';
    if (opts.noteAbove) {
      // Inside the sheet the Position line above already names the side.
      var count = judged <= 0 ? '' : backs === judged
        ? ', even though ' + (judged === 1 ? 'the one action on file backs ' : 'all ' + judged + ' actions back ') + cur
        : ': ' + backs + ' of ' + judged + ' actions ' + (backs === 1 ? 'backs ' : 'back ') + cur;
      var lc = overall.charAt(0).toUpperCase() + overall.slice(1);
      return s + 'It weighs ' + w + ' as much as one action' + (tierWord ? ', so this topic reads ' + tierWord : '') + count + '. ' +
        lc + ' and can rate no higher than Mixed record (' + FLIP_SCORE_CAP + '%).';
    }
    s += 'It weighs ' + w + ' as much as one action inside this topic, so this topic ' + reads;
    if (judged > 0 && backs === judged) {
      s += ' even though ' + (judged === 1 ? 'the one action on file backs ' : 'all ' + judged + ' actions back ') + cur + ', and ' + overall + '.';
    } else if (judged > 0) {
      s += '; ' + backs + ' of ' + judged + ' actions ' + (backs === 1 ? 'backs ' : 'back ') + cur + ', and ' + overall + '.';
    } else {
      s += ', and ' + overall + '.';
    }
    s += ' A topic with a changed stance can rate no higher than Mixed record (' + FLIP_SCORE_CAP + '%).';
    return s;
  }
  // The scoring explanation stays folded until the reader asks for it.
  function howScoredHtml(pid, key, f, opts) {
    return '<details class="pdxtl-sheetflip-how" data-pdxtl-how="1"><summary>How this is scored <span class="pdxtl-caret" aria-hidden="true">▾</span></summary>' +
      '<p class="pdxtl-sheetflip-why">' + esc(flipSentence(pid, key, f, opts)) + '</p></details>';
  }
  // The earlier and later positions as the first items of the sheet's Quick proof.
  function flipProofHtml(pid, key, opts) {
    var f = flipFor(pid, key);
    if (!f) return '';
    ensureCss();
    opts = opts || {};
    var basis = basisOf(pid, key, f, opts);
    var item = function (e, label) {
      if (!e) return '';
      var y = yearOf(e.date), scored = basis === e.direction;
      var q = String(e.quote || '').replace(/\s+/g, ' ').trim();
      if (q && !/[“”"]/.test(q)) q = '“' + q + '”';
      var when = plainDate(e.date);
      var dated = !!when && String(e.sourceLabel || '').indexOf(when) >= 0;
      return '<div class="pdxtl-sheetflip-pos" data-pdxtl-sheetflip-pos="' + esc(label) + '"' + (scored ? ' data-pdxtl-scored="' + esc(e.direction) + '"' : '') + '>' +
        '<div class="pdxtl-head"><span class="pdxtl-sheetflip-k">' + esc(label) + (y ? ' · ' + esc(y) : '') + '</span>' +
          (e.direction ? '<span class="pdxtl-dir d-' + esc(e.direction) + '">' + esc(phrase(key, e.direction)) + '</span>' : '') + '</div>' +
        (q ? '<blockquote class="pdxtl-quote"' + (scored ? ' data-pdxgap-qp-quote="1" data-pdxgap-qp-statement="1"' : ' data-pdxtl-flip-quote="1"') + '>' + esc(q) + '</blockquote>' : '') +
        '<div class="pdxtl-srcline">' + (e.date && !dated ? '<span class="pdxtl-type">' + esc(when) + ' · </span>' : '') + sourceLink(e) + '</div>' +
      '</div>';
    };
    return '<div class="pdxgap-qp-lead pdxtl-flipproof" data-pdxgap-qp-lead="1" data-pdxtl-flipproof="' + esc(pid + '|' + key) + '">' +
      '<div class="pdxtl-flipproof-h"><div class="pdxgap-qp-gh">Evidence' + (opts.countHtml ? ' ' + opts.countHtml : '') + '</div>' +
        '<span role="button" tabindex="0" class="pdxtl-sheetflip-more" data-pdxtl-more="1" aria-expanded="false">Full quotes ▾</span></div>' +
      '<div class="pdxtl-sheetflip-pair">' + item(f.promise, 'Earlier position') + item(f, 'Later position') + '</div>' +
    '</div>';
  }
  // True when another piece of evidence repeats one of the two flip quotes.
  function repeatsFlipQuote(pid, key, url, text) {
    var f = flipFor(pid, key);
    if (!f) return false;
    var norm = function (v) { return String(v || '').toLowerCase().replace(/&[#a-z0-9]+;/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim(); };
    var t = norm(text);
    return [f.promise, f].some(function (e) {
      if (!e) return false;
      if (url && e.sourceUrl === url) return true;
      var q = norm(e.quote);
      if (q.length < 12 || t.length < 12) return false;
      if (t.indexOf(q) >= 0 || (t.length >= 30 && q.indexOf(t) >= 0)) return true;
      // A shortened or re-cut copy: any run of eight words in common.
      var words = q.split(' ');
      for (var i = 0; i + 8 <= words.length; i += 4) if ((' ' + t + ' ').indexOf(' ' + words.slice(i, i + 8).join(' ') + ' ') >= 0) return true;
      return false;
    });
  }
  function sheetFlipHtml(pid, key, opts) {
    var f = flipFor(pid, key);
    if (!f) return '';
    ensureCss();
    var basis = basisOf(pid, key, f, opts), onSheet = !!(opts && DIR[opts.basis]);
    if (opts && opts.compact) {
      // Issue sheet: one compact card. The quotes live in Quick proof.
      var label = flipStanceLabel(pid, key);
      return '<section class="pdxtl-sheetflip pdxtl-sheetflip-compact" data-pdxtl-sheetflip="' + esc(pid + '|' + key) + '" aria-label="Changed stance">' +
        '<div class="pdxtl-sheetflip-h"><span><span aria-hidden="true">↻</span> Changed stance</span></div>' +
        '<div class="pdxgap-stance pdxtl-sheetflip-stance"' + (opts.stanceAttrs || '') + '>' +
          (label ? '<span class="pdxtl-flip-label">' + esc((opts.lead || 'Stated:') + ' ' + label) + '</span>' : '') +
          flipBasisHtml(pid, key) +
          (opts.extraHtml ? '<div class="pdxtl-sheetflip-extra">' + opts.extraHtml + '</div>' : '') +
        '</div>' +
        howScoredHtml(pid, key, f, opts) +
      '</section>';
    }
    return '<section class="pdxtl-sheetflip" data-pdxtl-sheetflip="' + esc(pid + '|' + key) + '" aria-label="Changed stance">' +
      '<div class="pdxtl-sheetflip-h"><span><span aria-hidden="true">↻</span> Changed stance</span>' +
        '<span role="button" tabindex="0" class="pdxtl-sheetflip-more" data-pdxtl-more="1" aria-expanded="false">Full quotes ▾</span></div>' +
      '<div class="pdxtl-sheetflip-pair">' +
        positionLine(key, f.promise, 'Earlier position', basis === f.promise.direction, onSheet) +
        positionLine(key, f, 'Later position', basis === f.direction, onSheet) +
      '</div>' +
      howScoredHtml(pid, key, f, opts) +
    '</section>';
  }
  // ── FLIPPED TOPIC: STATED STANCE LABEL SHOWS BOTH POSITIONS ───────────────
  // On a flipped topic the stated stance label used to show only the scored
  // side ("Supports"), which hid that the position changed. The label now names
  // the earlier and the later position with their years, and one short line
  // under it says which position the score is measured against. Display only.
  // Past-tense form of a direction phrase for the "Was ..." half of the label.
  function wasWords(key, direction) {
    if (!hasPhrase(key)) return direction === 'support' ? 'supporting' : 'against';
    var p = phrase(key, direction);
    var m = /^(Backs|Supports|Wants)\s+(.*)$/.exec(p);
    if (m && m[1] !== 'Wants') return ({ Backs: 'backing ', Supports: 'supporting ' })[m[1]] + m[2];
    // "Wants ..." reads naturally in the past as "Wanted ...".
    if (m) return 'wanted ' + m[2];
    if (/^Against\s/.test(p)) return 'against ' + p.slice(8);
    return null;
  }
  function nowWords(key, direction) {
    if (!hasPhrase(key)) return direction === 'support' ? 'supports' : 'opposes';
    var p = phrase(key, direction);
    return p.charAt(0).toLowerCase() + p.slice(1);
  }
  function flipStanceLabel(pid, key) {
    var f = flipFor(pid, key);
    if (!f || !f.promise) return '';
    var ey = yearOf(f.promise.date), ly = yearOf(f.date);
    var w = wasWords(key, f.promise.direction);
    var a, b;
    if (w === null) {
      var pw = phrase(key, f.promise.direction);
      w = pw.charAt(0).toLowerCase() + pw.slice(1);
    }
    // A past-tense verb phrase ("Wanted ...") stands on its own without "Was".
    a = /^wanted\b/.test(w) ? w.charAt(0).toUpperCase() + w.slice(1) : 'Was ' + w;
    b = 'now ' + nowWords(key, f.direction);
    // When the later half repeats the same object ("the files"), use a pronoun.
    if (/\bthe files\b/.test(w) && /\bthe files\b/.test(b)) b = b.replace(/\bthe files\b/, 'them');
    return a + (ey ? ' (' + ey + ')' : '') + ', ' + b + (ly ? ' (' + ly + ')' : '');
  }
  // The statement the score is measured against: the anchor entry when it is on
  // the scored side, otherwise the latest clear statement on the scored side.
  function scoredEntry(pid, key) {
    var inf = info(pid, key);
    if (!inf) return null;
    var side = scoredSide(pid, key);
    if (inf.anchorEntry && (!DIR[side] || inf.anchorEntry.direction === side)) return inf.anchorEntry;
    var same = (inf.timeline || []).filter(function (e) { return usable(e) && e.direction === side; });
    return same.length ? same[same.length - 1] : (inf.anchorEntry || null);
  }
  function flipBasisText(pid, key) {
    if (!flipFor(pid, key)) return '';
    var e = scoredEntry(pid, key);
    if (e && e.campaign) {
      var y = yearOf(e.date);
      return 'Scored against the ' + (y ? y + ' ' : '') + 'campaign promise';
    }
    return 'Scored against the first stated position';
  }
  function flipBasisHtml(pid, key) {
    var t = flipBasisText(pid, key);
    if (!t) return '';
    ensureCss();
    return '<span class="pdxtl-flip-basis" data-pdxtl-flip-basis="' + esc(pid + '|' + key) + '">' + esc(t) + '</span>';
  }

  // Ties the sheet's Position line to the side of the flip it is scored against.
  function positionNote(pid, key, side) {
    var f = flipFor(pid, key);
    if (!f || !DIR[side]) return '';
    return 'Scored against the ' + (f.direction === side ? 'later' : 'earlier') + ' position' + (hasPhrase(key) ? ': ' + phrase(key, side) : '');
  }
  function issueName(key) {
    var rt = resultTopicAny(key);
    if (rt) return rt.label;
    try {
      var m = window.ISSUE_MAP && window.ISSUE_MAP[key];
      var s = m && (m.label || m.name || m.title);
      if (s) return String(s).replace(/^[^A-Za-z0-9]+/, '');
    } catch (e) {}
    return String(key || '').replace(/_/g, ' ');
  }
  function counterHtml(pid) {
    var n = flipsFor(pid).length;
    if (!n) return '';
    ensureCss();
    var person = (window.CMP_DATA || {})[pid] || (window.PROFILES || {})[pid] || {};
    var who = person.name ? person.name : 'this official';
    return '<span class="pdxtl-counter-wrap"><button type="button" class="pdxtl-counter" data-pdxtl-counter="' + esc(pid) + '" aria-haspopup="dialog"><span class="pdxtl-counter-ico" aria-hidden="true">⇄</span>Changed stances: ' + n + '</button><span class="pdxtl-counter-note">Topics where ' + esc(who) + ' flipped a stated position</span></span>';
  }
  function counterIssueKey(key) {
    var rt = resultTopicAny(key);
    return rt && rt.parent ? rt.parent : key;
  }
  function counterRelated(key) {
    var rt = resultTopicAny(key);
    var out = [];
    if (rt && rt.parent) out.push(rt.key);
    return out;
  }
  function counterPerson(pid) {
    try {
      var PL = window.PDXPersonLink;
      if (PL && typeof PL.pid === 'function') return PL.pid(pid) || pid;
    } catch (e) {}
    return pid;
  }
  function counterIcon(key) {
    try {
      var T = window.PDXStanceTree;
      var rt = resultTopicAny(key);
      if (rt && rt.icon) return String(rt.icon);
      var m = window.ISSUE_MAP && window.ISSUE_MAP[key];
      var labels = [m && m.label];
      var C = window.PDXIssueColors;
      var core = C && C.coreKeyFor ? C.coreKeyFor(counterIssueKey(key)) : '';
      var list = window.CORE_NATIONAL_ISSUES || [];
      for (var i = 0; i < list.length; i++) if (list[i] && list[i].key === core) labels.push(list[i].label);
      for (var j = 0; j < labels.length; j++) {
        var hit = /^([^A-Za-z0-9'"“(]+)\s+/.exec(String(labels[j] || ''));
        if (hit) return hit[1].trim();
      }
      if (T && typeof T.placeOf === 'function') {
        var place = T.placeOf(counterIssueKey(key));
        for (var n = 0; place && n < list.length; n++) if (list[n] && list[n].key === place.topic) {
          var h = /^([^A-Za-z0-9'"“(]+)\s+/.exec(String(list[n].label || ''));
          if (h) return h[1].trim();
        }
      }
    } catch (e) {}
    return '📌';
  }
  function counterSkin(key) {
    var k = counterIssueKey(key);
    try {
      var T = window.PDXStanceTree;
      if (T && typeof T.placeOf === 'function') {
        var pl = T.placeOf(k);
        if (pl && pl.skin && pl.skin.style) return String(pl.skin.style);
      }
    } catch (e) {}
    try {
      if (window.PDXIssueColors && typeof window.PDXIssueColors.styleFor === 'function')
        return String(window.PDXIssueColors.styleFor(k) || '');
    } catch (e2) {}
    return '';
  }
  function counterLockerHref(pid, key, entry) {
    var k = counterIssueKey(key), rel = counterRelated(key);
    return '/evidence?pol=' + encodeURIComponent(pid) + '&issue=' + encodeURIComponent(k) +
      '&flip=' + encodeURIComponent(rel.length ? rel.join(',') : '1') +
      (entry ? '&entry=' + encodeURIComponent(entry) : '');
  }
  function counterLockerEntries(pid, key) {
    var keys = [counterIssueKey(key)].concat(counterRelated(key));
    var out = [], seen = Object.create(null);
    var sources = [];
    var P = (window.CMP_DATA || {})[pid] || {};
    var R = (window.PROFILES || {})[pid] || {};
    if (Array.isArray(R.spotlight)) sources = sources.concat(R.spotlight);
    else if (Array.isArray(P.spotlight)) sources = sources.concat(P.spotlight);
    try { if (window.SPOTLIGHT_DATA && Array.isArray(window.SPOTLIGHT_DATA[pid])) sources = sources.concat(window.SPOTLIGHT_DATA[pid]); } catch (e) {}
    try {
      var L = window.PDXProfileLocker;
      if (L && typeof L.items === 'function') sources = sources.concat(L.items(pid) || []);
    } catch (e2) {}
    sources.forEach(function (it) {
      if (!it || !it.headline || keys.indexOf(it.issueKey) < 0) return;
      if (it.hidden || (it.review && it.review.status === 'hidden')) return;
      if (it.pipeline && it.pipeline.strength && it.pipeline.strength !== 'strong') return;
      var url = (it.media && it.media.url) || (it.source && it.source.url) || '';
      if (!safeUrl(url)) return;
      var entry = pid + '|' + String(it.headline).toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 80);
      if (seen[entry]) return;
      seen[entry] = 1;
      out.push({ headline: String(it.headline), date: String(it.date || ''), url: url, entry: entry });
    });
    return out;
  }
  function counterVoice(kind) {
    // Two speech bubbles: the first voice turns into the later one.
    var wave = kind === 'then'
      ? '<path d="M10 13h2m3-3v6m3-9v12m3-8v4m3-2h2"/>'
      : '<path d="M10 15h2m3-2h2m3-3v6m3-8v10m3-6h2"/>';
    return '<svg class="pdxtl-voice" viewBox="0 0 32 28" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
      (kind === 'then'
        ? '<path d="M7 3h20a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3H14l-7 4v-4H5a3 3 0 0 1-3-3V6a3 3 0 0 1 5-3z"/>'
        : '<path d="M5 3h22a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3h-2v4l-7-4H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z"/>') +
      wave + '</svg>';
  }
  function counterReversal() {
    return '<div class="pdxtl-reversal" aria-hidden="true"><span class="pdxtl-reversal-line"></span>' +
      '<span class="pdxtl-reversal-icon"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M6 12h19m-5-5 5 5-5 5"/><path d="M26 21H7m5-5-5 5 5 5"/></svg></span>' +
      '<span class="pdxtl-reversal-word">Flip</span><span class="pdxtl-reversal-line"></span></div>';
  }
  function counterListHtml(pid) {
    return '<ol class="pdxtl-list pdxtl-fliplist">' + flipsFor(pid).map(function (x) {
      var key = x.issueKey, f = x.flip, a = f.promise;
      var k = counterIssueKey(key), name = issueName(key);
      var who = counterPerson(pid);
      var profile = '/p/' + encodeURIComponent(who);
      var issueHref = '/i/' + encodeURIComponent(k) + '?pid=' + encodeURIComponent(who);
      try {
        var F = window.PDXIssueFamily;
        if (F && typeof F.profileUrl === 'function') issueHref = F.profileUrl(k, pid) || issueHref;
      } catch (e) {}
      var core = '';
      try { if (window.PDXIssueColors && window.PDXIssueColors.topicLabel) core = window.PDXIssueColors.topicLabel(k) || ''; } catch (e2) {}
      var scored = scoredEntry(pid, key);
      var entries = counterLockerEntries(pid, key);
      var side = function (e, kind) {
        var then = kind === 'then';
        var title = then ? (e.campaign ? 'Said while campaigning' : 'First said') : 'Changed stance';
        var isScored = !!scored && scored.direction === e.direction &&
          (scored.date === e.date || scored.sourceUrl === e.sourceUrl);
        return '<div class="pdxtl-position pdxtl-position-' + kind + (isScored ? ' is-scored' : '') + '">' +
          '<div class="pdxtl-position-top">' + counterVoice(kind) +
            '<span class="pdxtl-position-when">' + (then ? 'Then' : 'Now') + '</span>' +
            '<span class="pdxtl-position-year">' + esc(yearOf(e.date)) + '</span></div>' +
          '<div class="pdxtl-position-stance">' + esc(phrase(key, e.direction)) + '</div>' +
          (isScored ? '<span class="pdxtl-position-score">Scoring basis</span>' : '') +
        '</div>';
      };
      var proof = function (e, kind) {
        var then = kind === 'then';
        var title = then ? (e.campaign ? 'Said while campaigning' : 'First said') : 'Changed stance';
        return '<div class="pdxtl-proof-item">' +
          '<div class="pdxtl-head"><b>' + title + '</b><span>' + esc(plainDate(e.date)) + '</span>' +
          '<span class="pdxtl-dir d-' + esc(e.direction) + '">' + esc(phrase(key, e.direction)) + '</span></div>' +
          '<p class="pdxtl-quote">' + esc(e.quote) + '</p><div class="pdxtl-srcline">' + sourceLink(e) + '</div>' +
          (safeUrl(e.sourceUrl) ? '<a class="pdxtl-entrylink" href="' + esc(counterLockerHref(pid, key, 'flip|' + pid + '|' + key + '|' + kind + '|' + e.date + '|' + e.sourceUrl)) + '">Open this statement in the Evidence Locker <span aria-hidden="true">↗</span></a>' : '') +
        '</div>';
      };
      var timeline = timelineOf(cardFor(pid, key));
      var extra = timeline.filter(function (e) {
        return !((e.date === a.date && e.quote === a.quote) || (e.date === f.date && e.quote === f.quote));
      });
      var attrs = ' data-pdxtl-go-pid="' + esc(pid) + '" data-pdxtl-go-key="' + esc(key) + '"';
      var parentNote = k !== key ? '<span class="pdxtl-topic-core">Related issue: ' + esc(issueName(k)) + '</span>' :
        (core && core !== name ? '<span class="pdxtl-topic-core">' + esc(core) + '</span>' : '');
      return '<li class="pdxtl-row pdxtl-flipcard" data-pdxtl-counter-issue="' + esc(key) + '" style="' + esc(counterSkin(key)) + '">' +
        '<details class="pdxtl-fold">' +
        '<summary class="pdxtl-fold-sum"><span class="pdxtl-topic-icon" aria-hidden="true">' + esc(counterIcon(key)) + '</span>' +
          '<span class="pdxtl-topic-name">' + esc(name) + '</span>' +
          '<span class="pdxtl-fold-years">Then ' + esc(yearOf(a.date)) + ' · Now ' + esc(yearOf(f.date)) + '</span></summary>' +
        '<h3 class="pdxtl-counter-topic"><a class="pdxtl-topic-link" href="' + esc(issueHref) + '" aria-label="' + esc(name + ' — open the issue page') + '">' +
          '<span class="pdxtl-topic-icon" aria-hidden="true">' + esc(counterIcon(key)) + '</span>' +
          '<span class="pdxtl-topic-text"><span class="pdxtl-topic-name">' + esc(name) + '</span>' + parentNote + '</span>' +
          '<span class="pdxtl-topic-go" aria-hidden="true">Issue page ›</span></a></h3>' +
        '<div class="pdxtl-flipcard-body">' +
          '<div class="pdxtl-comparison">' + side(a, 'then') + counterReversal() + side(f, 'now') + '</div>' +
          '<p class="pdxtl-counter-label">' + esc(flipStanceLabel(pid, key)) + '</p>' +
          '<p class="pdxtl-counter-basis">' + flipBasisHtml(pid, key) + '</p>' +
          '<div class="pdxtl-counter-proof">' + proof(a, 'then') + proof(f, 'now') + '</div>' +
          (extra.length ? '<details class="pdxtl-more-proof"><summary>Other dated statements on this issue (' + extra.length + ')</summary><ul>' +
            extra.map(function (e) {
              return '<li><div class="pdxtl-head"><b>' + esc(plainDate(e.date)) + '</b>' +
                (e.direction ? '<span class="pdxtl-dir d-' + esc(e.direction) + '">' + esc(phrase(key, e.direction)) + '</span>' : '') + '</div>' +
                '<p class="pdxtl-quote">' + esc(e.quote) + '</p><div class="pdxtl-srcline">' + sourceLink(e) + '</div></li>';
            }).join('') + '</ul></details>' : '') +
          '<div class="pdxtl-dive">' +
            '<a class="pdxtl-dive-link" href="' + esc(profile + '#stance-' + encodeURIComponent(k)) + '" data-pdxtl-go="proof"' + attrs + '>⚖️ View word vs. action proof</a>' +
            '<a class="pdxtl-dive-link" href="' + esc('/evidence?pol=' + encodeURIComponent(String(pid))) + '" data-pdxtl-go="evidence"' + attrs + '>🧩 Evidence Locker</a>' +
            '<a class="pdxtl-dive-link" href="' + esc(counterLockerHref(pid, key)) + '">📂 Evidence Locker: ' + esc(k === key ? name : issueName(k)) + '</a>' +
          '</div>' +
          (entries.length ? '<details class="pdxtl-more-proof"><summary>Evidence Locker entries (' + entries.length + ')</summary><ul>' +
            entries.map(function (it) {
              return '<li><a class="pdxtl-src" href="' + esc(counterLockerHref(pid, key, it.entry)) + '">' + esc(it.headline) + '</a>' +
                (it.date ? ' <span class="pdxtl-type">· ' + esc(it.date) + '</span>' : '') + '</li>';
            }).join('') + '</ul></details>' : '') +
        '</div></details></li>';
    }).join('') + '</ol>';
  }
  function showEvidence(pid, key) {
    if (!pid) return '';
    try {
      location.assign('/evidence?pol=' + encodeURIComponent(String(pid)));
      return 'evidence';
    } catch (e) {}
    return '';
  }
  function evidenceDeepLink() {
    var m = /^#flip-evidence-(.+)$/.exec(location.hash || '');
    if (!m) return false;
    try {
      var key = decodeURIComponent(m[1]), pid = pidFromPage();
      if (pid && showEvidence(pid, key)) return true;
    } catch (e) {}
    return false;
  }
  function startEvidenceDeepLink() {
    if (!/^#flip-evidence-/.test(location.hash || '')) return;
    var tries = 0;
    var timer = setInterval(function () {
      tries++;
      if (tries > 40) { clearInterval(timer); return; }
      if (tries >= 4 && evidenceDeepLink()) clearInterval(timer);
    }, 500);
  }
  function openCounter(pid) {
    var old = document.getElementById('pdxtl-dialog');
    if (old) old.remove();
    var d = document.createElement('dialog');
    d.id = 'pdxtl-dialog';
    d.className = 'pdxtl-dialog';
    d.setAttribute('aria-labelledby', 'pdxtl-dialog-title');
    var previous = document.activeElement;
    var person = (window.CMP_DATA || {})[pid] || (window.PROFILES || {})[pid] || {};
    d.innerHTML = '<div class="pdxtl-dialog-head"><h2 id="pdxtl-dialog-title">' + esc((person.name ? person.name + ' · ' : '') + 'Changed stances: ' + flipsFor(pid).length) + '</h2>' +
      '<button type="button" class="pdxtl-close" aria-label="Close">Close</button></div>' +
      counterListHtml(pid) + '<p class="pdxtl-rule">' + esc(ruleText()) + '</p>';
    document.body.appendChild(d);
    // Escape closes only this dialog, leaving the profile underneath open.
    // Capture on window runs before the profile's own Escape handlers.
    var onKey = function (ev) {
      if (ev.key !== 'Escape' && ev.key !== 'Esc') return;
      if (!d.isConnected) { window.removeEventListener('keydown', onKey, true); return; }
      ev.preventDefault();
      ev.stopImmediatePropagation();
      close();
    };
    window.addEventListener('keydown', onKey, true);
    var close = function () {
      window.removeEventListener('keydown', onKey, true);
      if (d.close && d.open) d.close();
      d.remove();
      if (previous && previous.isConnected && typeof previous.focus === 'function') {
        try { previous.focus({ preventScroll: true }); } catch (e) {}
      }
    };
    d.querySelector('.pdxtl-close').addEventListener('click', close);
    d.addEventListener('cancel', function (ev) { ev.preventDefault(); close(); });
    d.addEventListener('click', function (ev) {
      ev.stopPropagation();
      if (ev.target === d) { close(); return; }
      var go = ev.target && ev.target.closest ? ev.target.closest('[data-pdxtl-go]') : null;
      if (!go || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
      var who = go.getAttribute('data-pdxtl-go-pid'), key = go.getAttribute('data-pdxtl-go-key');
      if (pidFromPage() !== who && counterPerson(pidFromPage()) !== counterPerson(who)) return;
      var k = counterIssueKey(key), kind = go.getAttribute('data-pdxtl-go');
      var done = false;
      // Close first so the profile underneath is no longer inert.
      close();
      if (kind === 'proof') {
        try {
          var CS = window.PDXConsistency;
          if (CS && typeof CS.openGap === 'function') done = CS.openGap(who, k, { arrival: false }) !== false;
        } catch (e) { done = false; }
        if (!done) {
          try { history.replaceState(history.state, '', '#stance-' + encodeURIComponent(k)); } catch (e2) {}
          done = deepLink();
        }
      } else {
        done = !!showEvidence(who, k);
        if (done) {
          try { history.replaceState(history.state, '', '#flip-evidence-' + encodeURIComponent(k)); } catch (e3) {}
        } else {
          try { history.replaceState(history.state, '', '#stance-' + encodeURIComponent(k)); } catch (e4) {}
          done = deepLink();
        }
      }
      ev.preventDefault();
      if (!done) location.assign(go.getAttribute('href'));
    });
    if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
    try {
      var st = history.state || {};
      if (!st.pdxtlModal) {
        history.pushState(Object.assign({}, st, { pdxtlModal: pid, pdxtlScroll: d.scrollTop || 0 }), '', location.href);
      }
    } catch (eH) {}
    d.addEventListener('scroll', function () {
      try {
        var cur = history.state || {};
        if (cur.pdxtlModal) history.replaceState(Object.assign({}, cur, { pdxtlScroll: d.scrollTop || 0 }), '', location.href);
      } catch (eS) {}
    }, { passive: true });
    d.addEventListener('click', function (ev) {
      var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
      if (!a) return;
      try {
        sessionStorage.setItem('pdxtl_modal_return', JSON.stringify({ pid: pid, scroll: d.scrollTop || 0, ts: Date.now() }));
        var cur = history.state || {};
        history.replaceState(Object.assign({}, cur, { pdxtlModal: pid, pdxtlScroll: d.scrollTop || 0 }), '', location.href);
      } catch (eA) {}
    }, true);
    var closeBtn = d.querySelector('.pdxtl-close');
    if (closeBtn) closeBtn.addEventListener('click', function () {
      if (window._pdxtlClosingFromPop) return;
      try {
        if (history.state && history.state.pdxtlModal) history.back();
      } catch (eB) {}
    });
  }

  function restoreCounterFromHistory() {
    var st = null;
    try { st = history.state; } catch (e) { st = null; }
    var saved = null;
    try { saved = JSON.parse(sessionStorage.getItem('pdxtl_modal_return') || 'null'); } catch (e2) { saved = null; }
    var pid = (st && st.pdxtlModal) || (saved && saved.pid) || '';
    if (!pid) return;
    if (saved && saved.ts && Date.now() - saved.ts > 30 * 60 * 1000) return;
    if (document.getElementById('pdxtl-dialog')) return;
    openCounter(pid);
    var d = document.getElementById('pdxtl-dialog');
    var y = (st && st.pdxtlScroll) || (saved && saved.scroll) || 0;
    if (d && y) d.scrollTop = y;
    try { sessionStorage.removeItem('pdxtl_modal_return'); } catch (e3) {}
  }
  if (typeof window.addEventListener === 'function') window.addEventListener('popstate', function () {
    var d = document.getElementById('pdxtl-dialog');
    var st = history.state || {};
    if (st.pdxtlModal) {
      restoreCounterFromHistory();
      return;
    }
    if (d) {
      var close = d.querySelector('.pdxtl-close');
      window._pdxtlClosingFromPop = true;
      if (close) close.click();
      window._pdxtlClosingFromPop = false;
    }
  });
  if (typeof window.addEventListener === 'function') window.addEventListener('pageshow', function () {
    setTimeout(restoreCounterFromHistory, 400);
  });

  function pidFromPage() {
    try {
      var m = /^\/p\/([^\/?#]+)/.exec(location.pathname || '');
      if (m) return decodeURIComponent(m[1]);
      if (window._pdxCurrentProfileId) return window._pdxCurrentProfileId;
    } catch (e) {}
    return '';
  }

  // Swap a bare Supports / Opposes inside `el` for the plain phrase.
  function swapWords(el, text) {
    if (!el) return;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var n;
    while ((n = walker.nextNode())) {
      if (/^\s*(Supports|Opposes|Supported|Opposed)\s*$/.test(n.textContent)) { n.textContent = text; return true; }
    }
    return false;
  }

  // A curated card may carry its own wording for the flipped label (card.flipLabel)
  // when the later half describes a statement after the first change, such as a
  // 2026 denial that follows a 2025 reversal. Display only: the flip, its date and
  // the score are unchanged. Cards without flipLabel keep the standard wording.
  var standardFlipStanceLabel = flipStanceLabel;
  flipStanceLabel = function (pid, key) {
    var base = standardFlipStanceLabel(pid, key);
    var card = base ? cardFor(pid, key) : null;
    var own = card && typeof card.flipLabel === 'string' ? card.flipLabel.trim() : '';
    return own || base;
  };

  function decorate(root) {
    root = root || document;
    if (!root.querySelectorAll) return;
    root.querySelectorAll('.stance-card[data-ev-issue]').forEach(function (el) {
      if (el.getAttribute('data-pdxtl') === '1') return;
      var pid = el.getAttribute('data-ev-pol'), key = el.getAttribute('data-ev-issue');
      var inf = info(pid, key);
      if (!inf) return;
      el.setAttribute('data-pdxtl', '1');
      var pill = el.querySelector('.pdxis-stance');
      if (pill) {
        if (inf.current && hasPhrase(key)) swapWords(pill, phrase(key, inf.explicit && inf.current ? inf.current : (inf.cardDirection || inf.current)));
        pill.insertAdjacentHTML('afterend', badgeHtml(inf));
      }
      if (inf.explicit) el.insertAdjacentHTML('beforeend', timelineHtml(inf));
    });
    decorateLeafRows(root);
    markUnsourced(root);
  }

  function put(el, text) {
    if (el && el.textContent !== text) el.textContent = text;
  }
  // Profile Word vs Action topic rows (word-action.js li.pdxwa-oc-li): a flipped
  // topic gets the same Changed stance pill the stance card and issue sheet show.
  function decorateTopicRows(root) {
    root.querySelectorAll('li.pdxwa-oc-li[data-pdxwa-issue]').forEach(function (li) {
      var btn = li.querySelector('[data-pdxwa-dos-pid]');
      var pid = (btn && btn.getAttribute('data-pdxwa-dos-pid')) || pidFromPage();
      var key = li.getAttribute('data-pdxwa-issue');
      if (!pid || !key || !flipFor(pid, key)) return;
      var issue = li.querySelector('.pdxwa-oc-issue');
      if (issue && !li.querySelector('[data-pdxtl-flip-pill]')) issue.insertAdjacentHTML('beforeend', flipPillHtml(pid, key));
      // The row's stated stance wording ("Stated: Supports") names both positions.
      var said = li.querySelector('.pdxwa-oc-said');
      var label = flipStanceLabel(pid, key);
      if (said && label && !said.hasAttribute('data-pdxtl-flip-label')) {
        var txt = said.textContent.replace(/\s+/g, ' ').trim();
        var m = /^(.*?):\s*(.+)$/.exec(txt);
        said.setAttribute('data-pdxtl-flip-label', txt);
        said.classList.add('pdxtl-flip-label');
        said.textContent = (m ? m[1] + ': ' : '') + label;
        if (!li.querySelector('[data-pdxtl-flip-basis]')) said.insertAdjacentHTML('afterend', flipBasisHtml(pid, key));
      }
    });
  }

  function decorateLeafRows(root) {
    decorateTopicRows(root);
    root.querySelectorAll('.pdxtree-leaf[data-pdxtree-issue]').forEach(function (el) {
      var face = el.querySelector('[data-pdxtree-pid]');
      var tree = el.closest('[data-pdxtree-pid]');
      var pid = el.getAttribute('data-pdxv3-pid') || (tree && tree.getAttribute('data-pdxtree-pid')) ||
        (face && face.getAttribute('data-pdxtree-pid')) || pidFromPage();
      var key = el.getAttribute('data-pdxtree-issue');
      var inf = info(pid, key);
      if (!inf) return;
      var show = inf.explicit && inf.current ? inf.current : inf.cardDirection;
      var plain = !!(show && hasPhrase(key));
      var word = plain ? phrase(key, show) : '';
      var said = el.querySelector('.pdxtree-said');
      if (said) {
        if (plain && !said.querySelector('.pdxtl-plain')) {
          said.innerHTML = '<b>Said:</b> <span class="pdxtl-plain">' + esc(word) + '</span> ' + badgeHtml(inf);
        } else if (!said.querySelector('.pdxtl-badge')) {
          said.insertAdjacentHTML('beforeend', ' ' + badgeHtml(inf));
        }
      }
      var card = el.querySelector(':scope > .pdxv3-card');
      if (card) {
        var pills = card.querySelector('.pdxv3-sum-pills');
        if (plain) {
          put(pills && pills.querySelector('.pdxv3-sp'), word);
          put(card.querySelector('.pdxv3-col.l > div:not([class]) > .pdxv3-sp'), word);
          var rightDir = card.querySelector('.pdxv3-col.r > div > .pdxv3-sp');
          if (rightDir) {
            var rt = rightDir.textContent.trim();
            if (rt === 'Supports' || rt === 'Opposes') put(rightDir, phrase(key, rt === 'Supports' ? 'support' : 'oppose'));
          }
          if (face) {
            var al = face.getAttribute('aria-label') || '';
            var next = al.replace(/Their stated position: (Supports|Opposes)\./, 'Their stated position: ' + word + '.');
            if (next !== al) face.setAttribute('aria-label', next);
          }
        }
        if (pills && !pills.querySelector('.pdxtl-badge')) pills.insertAdjacentHTML('beforeend', badgeHtml(inf));
        var body = card.querySelector('.pdxv3-body');
        if (inf.explicit && body && !body.querySelector('.pdxtl')) body.insertAdjacentHTML('beforeend', timelineHtml(inf));
        if (inf.flip) {
          var sumPills = card.querySelector('.pdxv3-sum-pills');
          if (sumPills && !sumPills.querySelector('[data-pdxtl-flip-pill]')) sumPills.insertAdjacentHTML('beforeend', flipPillHtml(pid, key));
          if (body && !body.querySelector('[data-pdxtl-sheetflip]')) body.insertAdjacentHTML('afterbegin', sheetFlipHtml(pid, key));
          var votes = card.querySelector('[data-pdxv3-votes]');
          if (votes && !votes.querySelector('[data-pdxtl-flip]')) votes.insertAdjacentHTML('beforeend', flipHtml(pid, key));
          flipScoreWords(el, card, pid, key);
        }
      } else if (inf.explicit && !el.querySelector('.pdxtl')) {
        el.insertAdjacentHTML('beforeend', timelineHtml(inf));
      }
      el.setAttribute('data-pdxtl', '1');
    });

    root.querySelectorAll('.cmp-issue-cell .cmp-issue-rdir[data-vrdir]').forEach(function (slot) {
      var cell = slot.closest('.cmp-issue-cell');
      if (!cell) return;
      var parts = String(slot.getAttribute('data-vrdir') || '').split('|');
      var inf = info(parts[0], parts[1]);
      if (!inf) return;
      var dirEl = cell.querySelector('.cmp-issue-dir');
      if (!dirEl) return;
      var show = inf.explicit && inf.current ? inf.current : inf.cardDirection;
      if (show && hasPhrase(parts[1])) swapWords(dirEl, phrase(parts[1], show));
      if (!dirEl.querySelector('.pdxtl-badge')) dirEl.insertAdjacentHTML('beforeend', ' ' + badgeHtml(inf));
      if (inf.explicit && !cell.querySelector('.pdxtl')) {
        cell.insertAdjacentHTML('beforeend', '<details class="pdxtl-cmp"><summary>' +
          (inf.changed ? 'See how this position changed' : 'See statements') + '</summary>' +
          (inf.flip ? flipHtml(parts[0], parts[1]) : '') + timelineHtml(inf) + '</details>');
      }
      cell.setAttribute('data-pdxtl', '1');
    });
  }

  function flipScoreWords(el, card, pid, key) {
    var ov = null;
    try { ov = window.PDXConsistency && window.PDXConsistency.officialRecord(pid, key); } catch (e) {}
    if (!ov || typeof ov.score !== 'number') return;
    var tr = tier(ov.score);
    var sump = card.querySelector('.pdxv3-sum-pct');
    put(sump, tr.label + ' · ' + ov.score + '% (includes changed stance, ' + FLIP_WEIGHT + '×)');
    var v = card.querySelector('.pdxv3-verdict');
    if (v) {
      var spans = v.querySelectorAll('span');
      if (spans.length >= 3) put(spans[2], tr.label);
      put(v.querySelector('.pc'), ov.score + '%');
    }
    var tone = ov.score >= 70 ? 'g' : ov.score >= 50 ? 'y' : 'r';
    [sump, v].forEach(function (node) {
      if (node && !node.classList.contains(tone)) { node.classList.remove('g', 'y', 'r'); node.classList.add(tone); }
    });
    var pat = el.querySelector('.pdxtree-pat');
    if (pat) {
      var walker = document.createTreeWalker(pat, NodeFilter.SHOW_TEXT, null), n;
      while ((n = walker.nextNode())) {
        if (n.parentNode && n.parentNode.nodeName === 'B') continue;
        if (n.parentNode && n.parentNode.classList && n.parentNode.classList.contains('pdxtree-depth')) continue;
        if (n.textContent.trim()) { if (n.textContent !== tr.label) n.textContent = tr.label; break; }
      }
    }
  }

  function ensureCss() {
    try {
      if (typeof document === 'undefined' || !document.head || document.getElementById('pdxtl-css')) return;
      var st = document.createElement('style');
      st.id = 'pdxtl-css';
      st.textContent = CSS;
      document.head.appendChild(st);
    } catch (e) {}
  }

  var CSS = '' +
    '.pdxrc{margin:.8rem 0;font-size:.8rem;color:#c7d5ea;text-align:left}.pdxrc-topic{margin:.5rem 0;padding:.65rem .75rem;border:1px solid rgba(255,255,255,.12);border-radius:.6rem;background:rgba(255,255,255,.03);line-height:1.45}' +
    '.pdxrc-head{display:flex;flex-wrap:wrap;gap:.3rem .6rem;align-items:center;justify-content:space-between}.pdxrc-chip{border:1px solid;border-radius:999px;padding:.05rem .5rem;font-size:.72rem;font-weight:700;white-space:nowrap}' +
    '.pdxrc-row{margin:.5rem 0;padding:.45rem .55rem;border-radius:.45rem;background:rgba(148,163,184,.08)}.pdxrc-nums{display:flex;flex-wrap:wrap;gap:.2rem 1rem;margin:.3rem 0}' +
    '.pdxrc-note{margin:.25rem 0;font-size:.74rem;color:#9fb4d4}.pdxrc-basis{margin:.45rem 0}.pdxrc-sub{margin:.6rem 0 .2rem;font-weight:700;color:#fbbf24}.pdxrc-pct{font-size:.76rem;font-weight:600}' +
    '.pdxrc-kids{margin:.3rem 0 .5rem 1.2rem;padding-left:.6rem;border-left:2px solid rgba(148,163,184,.35);display:flex;flex-direction:column;gap:.3rem}' +
    '.pdxrc-kid{display:flex;flex-wrap:wrap;gap:.3rem .6rem;align-items:center;width:100%;min-height:40px;padding:.4rem .6rem;text-align:left;font:inherit;font-size:.84rem;color:#eaf2ff;background:rgba(148,163,184,.08);border:1px solid rgba(148,163,184,.2);border-radius:.5rem;cursor:pointer}' +
    '.pdxtl{margin:.55rem 0 .2rem;padding:.55rem .65rem;border:1px solid rgba(255,255,255,.1);border-radius:.6rem;background:rgba(255,255,255,.03);font-size:.76rem;color:#c7d5ea;text-align:left}' +
    '.pdxtl-strength{font-weight:700;letter-spacing:.02em;margin-bottom:.3rem}' +
    '.pdxtl-strength.s-changed{color:#fbbf24}.pdxtl-strength.s-solid{color:#86efac}.pdxtl-strength.s-thin{color:#9fb4d4}' +
    '.pdxtl-changed{margin:.2rem 0 .4rem;padding:.4rem .5rem;border-left:3px solid #fbbf24;background:rgba(251,191,36,.08);line-height:1.5}' +
    '.pdxtl-details summary{cursor:pointer;color:#9fb4d4}' +
    '.pdxtl-list{list-style:none;margin:.4rem 0 0;padding:0}' +
    '.pdxtl-row{padding:.35rem 0;border-top:1px solid rgba(255,255,255,.06)}' +
    '.pdxtl-head{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center}' +
    '.pdxtl-date{font-weight:700;color:#e2e8f0}' +
    '.pdxtl-dir{padding:.05rem .4rem;border-radius:.4rem;font-weight:700}' +
    '.pdxtl-dir.d-support{background:rgba(74,222,128,.14);color:#86efac}.pdxtl-dir.d-oppose{background:rgba(248,113,113,.14);color:#fca5a5}' +
    '.pdxtl-tag{font-size:.66rem;padding:.03rem .35rem;border-radius:.35rem;border:1px solid rgba(255,255,255,.15);color:#b9cae3}' +
    '.pdxtl-tag-promise{border-color:rgba(96,165,250,.5);color:#93c5fd}.pdxtl-tag-anchor{border-color:rgba(251,191,36,.5);color:#fcd34d}' +
    '.pdxtl-quote{margin:.2rem 0;line-height:1.5}' +
    '.pdxtl-type{color:#8ea4c6}' +
    '.pdxtl-src{color:#93c5fd;text-decoration:underline}' +
    '.pdxtl-badge{display:inline-block;margin-left:.3rem;padding:.02rem .38rem;border-radius:.4rem;font-size:.64rem;font-weight:700;vertical-align:middle;border:1px solid rgba(255,255,255,.15)}' +
    '.pdxtl-badge-changed{background:rgba(251,191,36,.18);color:#fcd34d;border-color:rgba(251,191,36,.5)}' +
    '.pdxtl-badge-solid{color:#86efac}.pdxtl-badge-thin{color:#9fb4d4}' +
    '.pdxtl-badge{white-space:normal}' +
    '.pdxtl-badge-repeated{color:#86efac}.pdxtl-badge-one{color:#9fb4d4}.pdxtl-badge-unclear{color:#cbd5e1}.pdxtl-badge-unsourced{color:#fca5a5;border-color:rgba(248,113,113,.45)}' +
    '.pdxtl-strength.s-repeated{color:#86efac}.pdxtl-strength.s-one{color:#9fb4d4}.pdxtl-strength.s-unclear{color:#cbd5e1}.pdxtl-strength.s-unsourced{color:#fca5a5}' +
    '.pdxtl-unsourced-said{color:#fca5a5;font-weight:700}' +
    '.pdxtl-flip{margin:.45rem 0;padding:.45rem .55rem;border:1px solid rgba(248,113,113,.4);border-radius:.5rem;background:rgba(248,113,113,.08);font-size:.76rem;color:#e2e8f0;text-align:left;white-space:normal}' +
    '.pdxtl-flip-label{color:#fca5a5}.pdxtl-tag-flip{color:#fca5a5;border-color:rgba(248,113,113,.4)}' +
    '.pdxtl-rule{margin-top:.35rem;color:#e2e8f0}' +
    '.pdxtl-counter{display:inline-flex;align-items:center;justify-content:center;margin:.35rem auto;padding:.3rem .7rem;border:1px solid rgba(251,191,36,.6);border-radius:999px;background:rgba(251,191,36,.13);color:#fcd34d;font:inherit;font-size:.76rem;font-weight:700;cursor:pointer;position:relative;z-index:2}' +
    '.pdxtl-counter-ico{display:inline-block;margin-right:.35rem;font-size:1.05em;line-height:1;color:#fcd34d;animation:pdxtl-swap 2.8s ease-in-out infinite}' +
    '@keyframes pdxtl-swap{0%,70%,100%{transform:rotate(0)}80%{transform:rotate(180deg)}90%{transform:rotate(360deg)}}' +
    '@media (prefers-reduced-motion: reduce){.pdxtl-counter-ico{animation:none}}' +
    '.pdxtl-counter:focus-visible{outline:2px solid #fff;outline-offset:2px}' +
    '.pdxtl-counter-line{display:flex;flex-direction:column;justify-content:center;align-items:center;width:100%}' +'.pdxtl-counter-wrap{display:flex;flex-direction:column;align-items:center;gap:.2rem;width:100%}' +'.pdxtl-counter{padding:.42rem .95rem;border:1.5px solid rgba(251,191,36,.85);border-radius:.65rem;background:linear-gradient(180deg,rgba(251,191,36,.28),rgba(120,80,10,.35));box-shadow:0 2px 0 rgba(0,0,0,.35), inset 0 1px 0 rgba(255,255,255,.18);font-size:.82rem}' +'.pdxtl-counter-note{display:block;font-size:.68rem;line-height:1.25;color:#d6c48a;text-align:center}' +'.pdxtl-fold-sum{display:flex;align-items:center;gap:.45rem;cursor:pointer;list-style:none;padding:.45rem .55rem}' +'.pdxtl-fold-sum::-webkit-details-marker{display:none}' +'.pdxtl-fold-years{margin-left:auto;flex:none;font-size:.72rem;color:#fcd34d;white-space:nowrap}' +'.pdxtl-fold:not([open]) .pdxtl-counter-topic,.pdxtl-fold:not([open]) .pdxtl-flipcard-body{display:none}' +
    '.pdxtl-dialog{box-sizing:border-box;width:min(780px,calc(100vw - 20px));max-height:88vh;overflow:auto;padding:1rem;border:1px solid rgba(255,255,255,.2);border-radius:.8rem;background:#0b1426;color:#dbe6f5;font-size:.85rem;text-align:left}' +
    '.pdxtl-dialog::backdrop{background:rgba(0,0,0,.7)}' +
    '.pdxtl-dialog-head{display:flex;align-items:center;justify-content:space-between;gap:.7rem;margin-bottom:.5rem}' +
    '.pdxtl-dialog h2{font-size:1.05rem;font-weight:700;margin:0}' +
    '.pdxtl-close{padding:.3rem .65rem;border:1px solid rgba(255,255,255,.25);border-radius:.4rem;background:transparent;color:#fff;cursor:pointer}' +
    '.pdxtl-counter-topic{font-weight:700;font-size:.92rem;color:#fff;margin-bottom:.3rem}' +
    '.pdxtl-sheetflip{grid-column:1 / -1;order:9;box-sizing:border-box;width:100%;max-width:100%;margin:.55rem 0 .2rem;padding:.55rem .65rem;border:1px solid rgba(251,191,36,.5);border-left:3px solid #fbbf24;border-radius:.6rem;background:rgba(251,191,36,.07);font-size:.78rem;line-height:1.45;color:#e2e8f0;text-align:left;white-space:normal;overflow-wrap:anywhere}' +
    '.pdxtl-sheetflip-h{font-weight:800;letter-spacing:.04em;text-transform:uppercase;font-size:.72rem;color:#fcd34d;margin-bottom:.25rem}' +
    '.pdxtl-sheetflip-pos{padding:.3rem 0;border-top:1px solid rgba(255,255,255,.07)}' +
    '.pdxtl-sheetflip-k{font-weight:700;color:#f6efd9}' +
    '.pdxtl-sheetflip .pdxtl-quote{color:#dbe6f5}' +
    '.pdxtl-sheetflip-why{margin:.4rem 0 0;padding-top:.35rem;border-top:1px solid rgba(251,191,36,.25);color:#f1e6c2}' +
    '.pdxtl-flip-pill{display:inline-flex;align-items:center;gap:.2rem;margin-left:.35rem;padding:.04rem .45rem;border-radius:999px;border:1px solid rgba(251,191,36,.6);background:rgba(251,191,36,.14);color:#fcd34d;font-size:.66rem;font-weight:800;letter-spacing:.02em;white-space:nowrap;vertical-align:middle}' +
    '.pdxlg-find .pdxtl-flip-pill{margin-left:.4rem}' +
    '.pdxtl-sheetflip-more:focus-visible{outline:2px solid #fff}.pdxtl-sheetflip-more{display:none;border:0;background:none;padding:.1rem 0 .1rem .4rem;font:inherit;font-size:.7rem;letter-spacing:0;text-transform:none;color:#93c5fd;cursor:pointer;white-space:nowrap}' +
    // On the issue sheet this compact card sits under the issue (order 9), above
    // Words vs. action (10) and Quick proof (14), which opens with both quotes.
    // Only sheets that hold the card are rearranged.
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body:has(>.pdxtl-sheetflip) .pdxgap-hmeta>.pdxgap-stance,#pdxc-gap-back .pdxgap-sheet .pdxgap-body:has(>.pdxtl-sheetflip) .pdxgap-hmeta>.pdxgap-cov,#pdxc-gap-back .pdxgap-sheet .pdxgap-body:has(>.pdxtl-sheetflip)>.pdxgap-sig,#pdxc-gap-back .pdxgap-sheet .pdxgap-body:has(>.pdxtl-sheetflip)>.pdxgap-qp{grid-column:1 / -1;grid-row:auto}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body>.pdxtl-sheetflip{order:9;grid-column:1 / -1}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body:has(>.pdxtl-sheetflip)>.pdxgap-qp{order:14}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body:has(>.pdxtl-sheetflip)>.pdxgap-sig{order:15;margin-top:.45rem}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body:has(>.pdxtl-sheetflip) .pdxlg-find .pdxtl-flip-pill{display:none}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body>.pdxtl-sheetflip.pdxtl-sheetflip-compact:not(#hero){margin:.35rem 0 .45rem;padding:.4rem .6rem .45rem !important;line-height:1.35}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body>.pdxtl-sheetflip.pdxtl-sheetflip-compact .pdxtl-sheetflip-h{margin:0 0 .15rem;min-height:1.3rem;line-height:1.3rem;padding-right:8.2rem}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body>.pdxtl-sheetflip.pdxtl-sheetflip-compact .pdxtl-sheetflip-stance{margin:0}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body>.pdxtl-sheetflip.pdxtl-sheetflip-compact .pdxtl-sheetflip-stance .pdxtl-flip-label{display:block;font-family:"Barlow Condensed",sans-serif;font-size:1.08rem;font-weight:800;line-height:1.2;color:#f8f4e6;letter-spacing:.01em}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body>.pdxtl-sheetflip.pdxtl-sheetflip-compact .pdxtl-flip-basis{margin:.12rem 0 0}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body>.pdxtl-sheetflip.pdxtl-sheetflip-compact .pdxtl-sheetflip-extra{margin-top:.2rem;font-size:.68rem;color:#9fb4d4}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body>.pdxtl-sheetflip.pdxtl-sheetflip-compact{position:relative}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body>.pdxtl-sheetflip.pdxtl-sheetflip-compact .pdxtl-sheetflip-how{margin:0}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body>.pdxtl-sheetflip.pdxtl-sheetflip-compact .pdxtl-sheetflip-how>summary{position:absolute;top:.4rem;right:.6rem;min-height:1.3rem;line-height:1.3rem;padding:0}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body>.pdxtl-sheetflip.pdxtl-sheetflip-compact .pdxtl-sheetflip-how>summary::after{content:"";position:absolute;inset:-8px -6px}' +
    '#pdxc-gap-back .pdxgap-sheet .pdxgap-body>.pdxtl-sheetflip.pdxtl-sheetflip-compact .pdxtl-sheetflip-why{margin:.35rem 0 0;padding-top:.3rem}' +
    '.pdxtl-sheetflip-how{margin:.3rem 0 0}' +
    '.pdxtl-sheetflip-how>summary{position:relative;display:inline-block;list-style:none;cursor:pointer;font-size:.74rem;font-weight:700;color:#93c5fd;white-space:nowrap}' +
    '.pdxtl-sheetflip-how>summary::-webkit-details-marker{display:none}' +
    '.pdxtl-sheetflip-how>summary::marker{content:""}' +
    '.pdxtl-sheetflip-how>summary:focus-visible{outline:2px solid #fff;outline-offset:2px}' +
    '.pdxtl-sheetflip-how .pdxtl-caret{display:inline-block;transition:transform .15s}' +
    '.pdxtl-sheetflip-how[open] .pdxtl-caret{transform:rotate(180deg)}' +
    '.pdxtl-sheetflip-how .pdxtl-sheetflip-why{margin-top:.25rem}' +
    '#pdxc-gap-back .pdxtl-flipproof{margin:0 0 .4rem;font-size:.8rem;line-height:1.4;color:#dbe5f5;text-align:left;overflow-wrap:anywhere}' +
    '#pdxc-gap-back .pdxtl-flipproof .pdxtl-flipproof-h{display:flex;justify-content:space-between;align-items:center;gap:.5rem;margin:0 0 .15rem}' +
    '#pdxc-gap-back .pdxtl-flipproof .pdxtl-flipproof-h .pdxgap-qp-gh{margin:0}' +
    '#pdxc-gap-back .pdxtl-flipproof .pdxtl-sheetflip-more{display:inline-block;position:relative;padding:2px 0 2px 8px}' +
    '#pdxc-gap-back .pdxtl-flipproof .pdxtl-sheetflip-more::after{content:"";position:absolute;inset:-10px -6px}' +
    '#pdxc-gap-back .pdxtl-flipproof .pdxtl-sheetflip-pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:.4rem .8rem}' +
    '#pdxc-gap-back .pdxtl-flipproof .pdxtl-sheetflip-pos{min-width:0;padding:.1rem 0 .1rem .55rem;border-top:0;border-left:3px solid rgba(251,191,36,.7)}' +
    '#pdxc-gap-back .pdxtl-flipproof .pdxtl-head{gap:.2rem .4rem;font-size:.74rem}' +
    '#pdxc-gap-back .pdxtl-flipproof .pdxtl-dir{font-size:.7rem}' +
    '#pdxc-gap-back .pdxtl-flipproof blockquote.pdxtl-quote{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;line-clamp:3;overflow:hidden;margin:.2rem 0 .1rem;padding:0;border:0;background:none;font-size:.84rem;font-style:normal;line-height:1.4;color:#e8eefc;cursor:pointer}' +
    '#pdxc-gap-back .pdxtl-flipproof .pdxtl-srcline{font-size:.72rem;line-height:1.35}' +
    '#pdxc-gap-back .pdxtl-flipproof .pdxtl-src{color:#7fb4ff;font-weight:600;text-decoration:none}' +
    '#pdxc-gap-back .pdxtl-flipproof.is-open blockquote.pdxtl-quote{display:block;-webkit-line-clamp:unset;line-clamp:none;overflow:visible}' +
    '@media (max-width:640px){#pdxc-gap-back .pdxgap-sheet .pdxgap-body:has(>.pdxtl-sheetflip) .pdxgap-h2>.pdxgap-id{padding:.4rem .6rem;margin-bottom:.45rem}#pdxc-gap-back .pdxgap-sheet .pdxgap-body:has(>.pdxtl-sheetflip) .pdxgap-face{width:3.4rem;height:3.4rem}}' +
    '.pdxtl-flip-basis{display:block;flex-basis:100%;width:100%;margin:.18rem 0 0;font-family:system-ui,sans-serif;font-size:.74rem;font-weight:600;line-height:1.3;letter-spacing:0;color:#e6cf86;white-space:normal;text-align:left}' +
    '.pdxor-stance.pdxtl-flip-label,.pdxgap-locker-said.pdxtl-flip-label,.pdx-stance-line.pdxtl-flip-label{white-space:normal;flex-wrap:wrap;max-width:100%;border-radius:.7rem;text-align:left}' +
    '.pdxgap-hmeta .pdxgap-stance .pdxor-stance.pdxtl-flip-label{font-size:.98rem;line-height:1.2}' +
    '.pdxwa-oc-said.pdxtl-flip-label{white-space:normal;overflow-wrap:anywhere}' +
    '.pdxwa-oc-main>.pdxtl-flip-basis{font-size:.7rem}' +
    '.pdxtl-cmp{margin-top:.35rem;font-size:.74rem;text-align:left;color:#b9cae3}.pdxtl-cmp>summary{cursor:pointer}' +
    '.pdxtl-dialog-head .pdxtl-close{flex:none;min-height:40px;min-width:58px}.pdxtl-dialog-head h2{font-size:1.1rem;line-height:1.25;margin:0}' +
    '.pdxtl-dialog :is(a,button,summary):focus-visible{outline:2px solid #f5c842;outline-offset:2px}' +
    '.pdxtl-fliplist{display:grid;gap:.85rem;margin-top:.7rem}' +
    '.pdxtl-fliplist>.pdxtl-flipcard{padding:0;margin:0;overflow:hidden;border:1px solid color-mix(in srgb,var(--pdx-ic,#94a3b8) 55%,transparent);border-left:5px solid var(--pdx-ic,#94a3b8);border-radius:.75rem;background:#0a0f1e;min-width:0;animation:pdxtl-enter .22s ease-out both}' +
    '.pdxtl-flipcard .pdxtl-counter-topic{margin:0;font-size:1rem;line-height:1.25}' +
    '.pdxtl-topic-link{display:flex;align-items:center;gap:.6rem;min-height:44px;padding:.65rem .75rem;background:linear-gradient(90deg,var(--pdx-ic-wash,rgba(148,163,184,.16)),var(--pdx-ic-soft,rgba(148,163,184,.08)));color:var(--pdx-ic-ink,#cbd5e1);text-decoration:none}' +
    '.pdxtl-topic-link:hover .pdxtl-topic-name{text-decoration:underline}' +
    '.pdxtl-topic-icon{display:inline-flex;align-items:center;justify-content:center;flex:none;width:34px;height:34px;border:1px solid var(--pdx-ic,#94a3b8);border-radius:50%;background:rgba(10,15,30,.65);font-size:1.05rem}' +
    '.pdxtl-topic-text{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0;overflow-wrap:anywhere}' +
    '.pdxtl-topic-name{font-weight:800;color:var(--pdx-ic-ink,#e2e8f0);color:color-mix(in srgb,var(--pdx-ic-ink,#e2e8f0) 72%,#fff)}' +
    '.pdxtl-topic-core{font-size:.7rem;font-weight:600;color:#cbd5e1}' +
    '.pdxtl-topic-go{flex:none;font-size:.7rem;font-weight:700;color:#e2e8f0}' +
    '.pdxtl-flipcard-body{padding:.75rem;overflow-wrap:anywhere}' +
    '.pdxtl-comparison{display:grid;grid-template-columns:minmax(0,1fr) 42px minmax(0,1fr);align-items:stretch;gap:4px}' +
    '.pdxtl-position{position:relative;display:flex;flex-direction:column;gap:.4rem;padding:.6rem;border-radius:.85rem;min-width:0;border:1px solid rgba(196,181,253,.5);background:rgba(139,110,230,.12)}' +
    '.pdxtl-position-then{border-bottom-left-radius:.2rem}' +
    '.pdxtl-position-now{border-bottom-right-radius:.2rem;border-color:color-mix(in srgb,var(--pdx-ic,#94a3b8) 65%,transparent);background:var(--pdx-ic-soft,rgba(148,163,184,.12))}' +
    '.pdxtl-position-top{display:flex;align-items:center;gap:.3rem;flex-wrap:wrap}' +
    '.pdxtl-voice{width:28px;height:25px;flex:none}' +
    '.pdxtl-position-then .pdxtl-voice{color:#d8ccff}.pdxtl-position-now .pdxtl-voice{color:#e2e8f0}' +
    '.pdxtl-position-when{font-family:"Barlow Condensed",sans-serif;font-size:.8rem;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:#e2e8f0}' +
    '.pdxtl-position-year{margin-left:auto;font-family:"Barlow Condensed",sans-serif;font-size:1.15rem;font-weight:700;color:#fff}' +
    '.pdxtl-position-stance{font-size:.88rem;font-weight:700;line-height:1.3;color:#fff}' +
    '.pdxtl-position-score{align-self:flex-start;margin-top:auto;padding:.08rem .38rem;border:1px solid rgba(251,191,36,.65);border-radius:999px;color:#fcd34d;font-size:.65rem;font-weight:700}' +
    '.pdxtl-reversal{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.2rem;color:#fcd34d}' +
    '.pdxtl-reversal-line{width:1px;flex:0 1 12px;background:rgba(251,191,36,.45)}' +
    '.pdxtl-reversal-icon{display:flex;align-items:center;justify-content:center;width:34px;height:34px;border:1.5px solid rgba(251,191,36,.75);border-radius:50%;background:#172033}' +
    '.pdxtl-reversal-icon svg{width:23px;height:23px}' +
    '.pdxtl-reversal-word{font-family:"Barlow Condensed",sans-serif;font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase}' +
    '.pdxtl-counter-label{margin:.7rem 0 .2rem;font-weight:700;line-height:1.4;color:#f1f5f9}' +
    '.pdxtl-counter-basis{margin:0 0 .4rem;font-size:.75rem;color:#fcd34d}' +
    '.pdxtl-counter-proof{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.65rem;margin-top:.5rem}' +
    '.pdxtl-proof-item{border-top:1px solid rgba(255,255,255,.12);padding-top:.5rem;min-width:0;font-size:.8rem}' +
    '.pdxtl-entrylink{display:inline-block;margin-top:.35rem;color:#d8ccff;font-size:.74rem;text-decoration:underline;text-underline-offset:2px}' +
    '.pdxtl-more-proof{margin-top:.6rem;font-size:.78rem;color:#cbd5e1}' +
    '.pdxtl-more-proof>summary{cursor:pointer;padding:.3rem 0;font-weight:600;color:#dbe6f5}' +
    '.pdxtl-more-proof ul{margin:.35rem 0 0;padding-left:1.1rem;display:grid;gap:.5rem}' +
    '.pdxtl-dive{display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.75rem;padding-top:.65rem;border-top:1px solid rgba(255,255,255,.1)}' +
    '.pdxtl-dive-link{display:inline-flex;align-items:center;min-height:40px;box-sizing:border-box;padding:.35rem .6rem;border:1px solid rgba(147,197,253,.45);border-radius:.5rem;background:rgba(59,130,246,.1);color:#dbeafe;font-size:.76rem;font-weight:600;text-decoration:none}' +
    '.pdxtl-dive-link:hover{background:rgba(59,130,246,.22);text-decoration:underline}' +
    '.pdxtl-landed{outline:2px solid #f5c842!important;outline-offset:2px}' +
    '@media(max-width:600px){.pdxtl-dialog{padding:.7rem}.pdxtl-flipcard-body{padding:.6rem}.pdxtl-counter-proof{grid-template-columns:minmax(0,1fr)}.pdxtl-topic-go{font-size:0}.pdxtl-topic-go::after{content:"›";font-size:1.2rem}.pdxtl-comparison{grid-template-columns:minmax(0,1fr) 34px minmax(0,1fr);gap:3px}.pdxtl-reversal-icon{width:30px;height:30px}.pdxtl-position{padding:.5rem}.pdxtl-voice{width:23px;height:21px}.pdxtl-position-top{gap:.2rem}.pdxtl-dive-link{flex:1 1 100%}}' +
    '@keyframes pdxtl-enter{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}' +
    '@media(prefers-reduced-motion:reduce){.pdxtl-fliplist>.pdxtl-flipcard{animation:none}}';

  function deepLink() {
    try {
      var m = /^#stance-(.+)$/.exec(location.hash || '');
      if (!m) return false;
      var key = decodeURIComponent(m[1]);
      var leaf = Array.prototype.find.call(document.querySelectorAll('.pdxtree-leaf[data-pdxtree-issue]'), function (e) {
        return e.getAttribute('data-pdxtree-issue') === key;
      });
      if (!leaf) return false;
      var branch = leaf.closest('.pdxtree-branch');
      if (branch) {
        var toggle = branch.querySelector('[aria-expanded="false"]');
        if (branch.tagName === 'DETAILS') branch.open = true;
        else if (toggle && !toggle.closest('.pdxtree-leaf')) toggle.click();
      }
      decorate(document);
      var sum = leaf.querySelector('.pdxv3-summary');
      if (sum && sum.getAttribute('aria-expanded') !== 'true') sum.click();
      var verdict = leaf.querySelector('.pdxv3-verdict');
      if (verdict && !leaf.classList.contains('is-open')) verdict.click();
      decorate(document);
      leaf.scrollIntoView({ block: 'start' });
      return true;
    } catch (e) { return false; }
  }

  // Locker items and pipeline cards land after first paint: re-read every badge
  // and every stated-side chip from the evidence that is on file now.
  function repaintStatements() {
    try {
      document.querySelectorAll('[data-pdxtl-stmt]').forEach(function (b) {
        var parts = String(b.getAttribute('data-pdxtl-stmt') || '').split('|');
        var ss = statementStrength(parts[0], parts.slice(1).join('|'));
        if (!ss) return;
        if (b.textContent !== ss.label) b.textContent = ss.label;
        var cls = 'pdxtl-badge pdxtl-badge-' + ss.key;
        if (b.className !== cls) b.className = cls;
      });
      document.querySelectorAll('.pdxtl-strength[data-pdxtl-for], .pdxtl[data-pdxtl-for] .pdxtl-strength').forEach(function (el) {
        var box = el.closest('[data-pdxtl-for]');
        var parts = String(box && box.getAttribute('data-pdxtl-for') || '').split('|');
        var ss = statementStrength(parts[0], parts.slice(1).join('|'));
        if (ss && el.textContent !== ss.detail) el.textContent = ss.detail;
      });
      markUnsourced(document);
    } catch (e) {}
  }
  // A stated position with no primary source is not shown as "Says: Supports".
  function markUnsourced(root) {
    root = root || document;
    if (!root.querySelectorAll) return;
    root.querySelectorAll('.pdx-hs-said').forEach(function (el) {
      var badge = el.querySelector('[data-pdxtl-stmt]');
      if (!badge) return;
      var uns = /pdxtl-badge-unsourced/.test(badge.className);
      if (uns && !el.hasAttribute('data-pdxtl-said')) {
        el.setAttribute('data-pdxtl-said', el.innerHTML);
        var b = badge.outerHTML;
        el.innerHTML = b;
        el.classList.add('is-unsourced');
      } else if (!uns && el.hasAttribute('data-pdxtl-said')) {
        el.innerHTML = el.getAttribute('data-pdxtl-said');
        el.removeAttribute('data-pdxtl-said');
        el.classList.remove('is-unsourced');
      }
    });
  }

  function boot() {
    try {
      wrapPositionMap();
  if (typeof document !== 'undefined') {
    var lobbyTries = 0;
    var lobbyTimer = setInterval(function () { lobbyTries++; try { fillLobbyingSlots(); } catch (e) {} if (lobbyTries > 40) clearInterval(lobbyTimer); }, 1000);
  }
      ensureCss();
      decorate(document);
      var pending = false;
      var mo = new MutationObserver(function () {
        if (pending) return;
        pending = true;
        setTimeout(function () {
          pending = false;
          try { wrapPositionMap(); decorate(document); } catch (e) { if (window.console) console.error(e); }
        }, 120);
      });
      mo.observe(document.documentElement, { childList: true, subtree: true });
      document.addEventListener('pdx-locker-items', repaintStatements);
      window.addEventListener('pdx-stated-positions', repaintStatements);
      document.addEventListener('pdx-stated-positions', repaintStatements);
      document.addEventListener('keydown', function (ev) {
        if ((ev.key === 'Enter' || ev.key === ' ') && ev.target && ev.target.matches && ev.target.matches('[data-pdxtl-more]')) { ev.preventDefault(); ev.target.click(); }
      });
      document.addEventListener('click', function (ev) {
        var t = ev.target && ev.target.closest ? ev.target : null;
        var hitEl = t && (t.closest('[data-pdxtl-more]') || t.closest('#pdxc-gap-back .pdxtl-flipproof .pdxtl-quote'));
        var blk = hitEl && hitEl.closest('[data-pdxtl-flipproof], [data-pdxtl-sheetflip]');
        if (!blk) return;
        var open = blk.classList.toggle('is-open');
        var more = blk.querySelector('[data-pdxtl-more]');
        if (more) { more.setAttribute('aria-expanded', open ? 'true' : 'false'); more.textContent = open ? 'Show less ▴' : 'Full quotes ▾'; }
      });
      document.addEventListener('click', function (ev) {
        var btn = ev.target && ev.target.closest && ev.target.closest('[data-pdxtl-counter]');
        if (!btn) return;
        ev.preventDefault(); ev.stopPropagation();
        openCounter(btn.getAttribute('data-pdxtl-counter'));
      }, true);
      if (/^#stance-/.test(location.hash || '')) {
        var tries = 0;
        var timer = setInterval(function () {
          tries++;
          if (tries > 40) { clearInterval(timer); return; }
          if (tries >= 6 && deepLink()) {
            clearInterval(timer);
            setTimeout(deepLink, 1500);
          }
        }, 500);
      }
      startEvidenceDeepLink();
      window.addEventListener('hashchange', deepLink);
      window.addEventListener('hashchange', startEvidenceDeepLink);
    } catch (e) {}
  }

  window.PDXStanceTimeline = {
    RESULT_CHECK_WEIGHT: RESULT_CHECK_WEIGHT, resultTopics: resultTopics, resultScore: resultScore, resultTests: resultTests,
    scoreResultChecks: scoreResultChecks, resultsHtml: resultsHtml, resultTreeHtml: resultTreeHtml, resultRollup: resultRollup,
    FLIP_WEIGHT: FLIP_WEIGHT, FLIP_HEADLINE_WEIGHT: FLIP_HEADLINE_WEIGHT, FLIP_SCORE_CAP: FLIP_SCORE_CAP,
    flipOf: flipOf, flipFor: flipFor, flipsFor: flipsFor, applyFlip: applyFlip,
    headlineMultiplier: headlineMultiplier, tier: tier, band: band, invalidate: invalidate,
    timelineOf: timelineOf, cardFor: cardFor, info: info, strength: strength,
    changed: changed, anchorFor: anchorFor, current: current, phrase: phrase,
    timelineHtml: timelineHtml, decorate: decorate, wrapPositionMap: wrapPositionMap,
    STRENGTH_WORDS: STRENGTH_WORDS, flipHtml: flipHtml, sheetFlipHtml: sheetFlipHtml, flipProofHtml: flipProofHtml, repeatsFlipQuote: repeatsFlipQuote, flipPillHtml: flipPillHtml, counterHtml: counterHtml,
    positionNote: positionNote,
    flipStanceLabel: flipStanceLabel, flipBasisText: flipBasisText, flipBasisHtml: flipBasisHtml,
    proofFor: proofFor, sourcesForSide: sourcesForSide, scoredSide: scoredSide, cardBacksSide: cardBacksSide, isCampaign: isCampaign,
    counterListHtml: counterListHtml, ruleText: ruleText, hasPhrase: hasPhrase, badgeHtml: badgeHtml, statementStrength: statementStrength, STATEMENT_WORDS: STATEMENT_WORDS
  };

  wrapPositionMap();
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})();
