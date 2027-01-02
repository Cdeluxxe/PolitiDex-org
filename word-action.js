/* ═══════════════════════════════════════════════════════════════════════════
   PolitiDex — Word vs Action  ·  window.PDXWordAction
   ────────────────────────────────────────────────────────────────────────────
   THE CORE ACCOUNTABILITY STANDARD.

   One question, asked the same way on every profile:

       Do they stand by what they said?

   For years this app answered a narrower question — "did they keep their formal
   campaign promises?" — and gave that answer the loudest surface on the profile.
   That was the wrong denominator. A politician's documented WORD is not only the
   handful of sentences phrased as a pledge. It is also the position they state in
   an interview, the stance on their platform, and the issue they brand themselves
   with over and over. All of it is their word, and all of it can be checked
   against the same thing: the formal record of what they actually did.

   So this module holds ONE pool with THREE TIERS OF WORD, tested by ONE kind of
   evidence:

     WORD (what they said) ─────────────────────────────────────────────────────
       🤝 pledge    weight 1   a tracked promise in the hand-entered ledger,
                               marked kept or broken from the record.
       🧭 position  weight 1   a stance they have stated and sourced. Every
                               stated position weighs the same, however it is
                               phrased ("I will…" counts no more than "I support…").
       📣 branding  weight 1   a signature issue they campaign on, repeated and
                               issue-linked.
                               Every tier counts the same (owner decision, Dec 10 2026).
                               The tier only says what KIND of word an item is.

     ACTION (what they did) ────────────────────────────────────────────────────
       Roll-call votes, sponsorships and formal acts — the Official Record, via
       PDXConsistency.officialRecord(). Nothing from the broader public record
       (interviews, news, social posts) is ever an ACTION in this percentage:
       blending the two would make the test unfalsifiable. The public record is
       reachable only on an issue row that no formal action could test at all —
       see the outcomes block below — and it never enters this arithmetic.

   Hard pledges are ONE KIND OF WORD INSIDE THIS SYSTEM, not a separate product lane. The
   Promise Follow-Through percentage that used to rate them separately has been
   RETIRED — no surface publishes it. What remains of that lane is its evidence:
   individual pledges with kept / broken / pending verdicts and their counts, which
   feed this read as the pledge kind of word. The separate pledge tracker display
   was retired in December 2026.

   THE FIVE RULES THIS FILE WILL NOT BREAK
   ─────────────────────────────────────────────────────────────────────────────
   1. IT NEVER INVENTS WORD. Every item traces to a curated stance, a tracked
      pledge, or a curated signature issue. An issue with votes but no documented
      word produces no item — silence is not a position.
   2. IT NEVER FORCES A CONTRADICTION. An item counts as "went against it" only
      when the Official Record's own verdict for that issue says contradicts.
      This module classifies nothing on its own.
   3. A POSITION IS NEVER ITS OWN TEST. Most curated stance cards are written FROM
      the record ("Voted no on H.R. 8", cited to the House Clerk). Scoring those
      against the same roll call would return 100% for everyone, forever. They are
      kept as positions and excluded from the number — see isIndependentWord().
   4. IT FAILS CLOSED, AND IT SAYS WHEN THE RECORD IS SMALL. Below MIN_TESTED_ITEMS
      tested items or MIN_TESTED_WEIGHT total weight the full read does not publish
      (`pct` stays null and `publishable` stays false, for every surface that has
      not been taught about a small record). A profile with at least one tested item
      still gets its result on its own page — the chip, the ring and the section —
      but only as a LIMITED RECORD: read().limited carries the same arithmetic over
      the same tested set, and every face that prints it prints "Limited record:
      based on N items" beside it, in a neutral colour and with no verdict word.
      Nothing tested at all stays ungraded. Never a 0% or a 100% with the count
      left off.
   5. IT DOUBLE-COUNTS NOTHING. At most one SCORED word item per issue; branding is
      dropped on any issue a scored item already holds.

   Reads (all optional / guarded — load order never matters):
     window.PDXConsistency.officialRecord(pid, issueKey)   → the ACTION test
     window.PDXConsistency.VERDICTS / .proof.proofText     → shared vocabulary
     window._resolveStanceList(pid, p)                     → documented positions
                                                             (curated + promoted pipeline cards)
     window._pdxRecordIssueItems(pid, issueKey)            → the named votes
     window.ISSUE_MAP                                      → the 110-key issue vocabulary
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXWordAction) return; // idempotent

  // ── The tiers ──────────────────────────────────────────────────────────────
  // Three kinds of word, and every kind counts the same: weight 1 each. The tier
  // label and icon only say what KIND of item something is. `counts` is the weight
  // expressed in words, and it says the same thing for every tier, so no row can
  // read as ranking one kind of word above another.
  var TIERS = {
    pledge:   { key: 'pledge',   ico: '🤝', label: 'Pledge',   weight: 1, counts: 'Counts the same',
                gloss: 'A tracked promise in the promise list, marked kept or broken from the record.' },
    position: { key: 'position', ico: '🧭', label: 'Position', weight: 1, counts: 'Counts the same',
                gloss: 'A stated, sourced position on where they stand.' },
    branding: { key: 'branding', ico: '📣', label: 'Branding', weight: 1, counts: 'Counts the same',
                gloss: 'An issue they campaign on — repeated and issue-linked, so it is a claim about themselves.' }
  };
  var TIER_ORDER = ['pledge', 'position', 'branding'];

  var FRAME = {
    icon: '⚖️',
    label: 'Word vs Action',
    question: 'Do they stand by what they said?',
    // WHAT THE NUMBER IS CALLED, AND WHAT IT IS NOT ────────────────────────────
    // The caption under the numeral used to read "Stood by their word". Read fast,
    // beside a large green percentage, that is a report card: a reader takes it as
    // "most of what they did was good", and nothing on the card contradicts them.
    // What the arithmetic actually measures is narrower and stranger than that —
    // whether their formal actions pointed the SAME DIRECTION as the positions they
    // stated. An action can point the right way and be struck down a week later; a
    // policy can match its promise exactly and be a disaster. Both of those score
    // the same here, and they should, because direction is the only thing a
    // stated position can be checked against.
    //   So the metric is named for what it is, and the two lines under it exist to
    // close the gap a percentage always opens: what it means, and what it does not
    // claim. `notClaim` is not a disclaimer bolted on for safety — it is the
    // shortest way to stop a high number being read as three other findings the
    // app never made.
    metric: 'Direction match',
    means: 'How often their formal record pointed the same way as the positions they stated.',
    notClaim: 'It is not an approval rating, not an outcome score, and not a measure of whether any of it worked or held up.',
    // The hero ring has room for two short lines and no more, and this caption is
    // the only text a reader gets beside the percentage. It used to read "Kept
    // word" — plain English, but a SECOND NAME for the one number, printed in the
    // header while "Word vs Action" named the same number in the rail and in the
    // section title. One read cannot have two names without reading as two reads,
    // so the caption now says what the score is called everywhere else.
    caption: 'Word vs Action'
  };

  // ── The fail-closed floors ─────────────────────────────────────────────────
  // A percentage needs both a count floor and a weight floor. The count floor
  // stops one resolved item from becoming a whole-profile verdict; the weight
  // floor stops three branding items — the lowest-confidence tier — from doing
  // the same. Both are exposed so the explainer copy and the tests read the real
  // numbers instead of restating them.
  // Dec 11 2026 (Colt): a full read needs 2 tested items. Every item counts 1, and
  // each tested item carries at least 1 of weight, so the weight floor is 2 as well
  // and never asks for more than the item floor does. A full read that rests on
  // only 2 or 3 tested items says so ("Based on only N tested items").
  // MIN_TESTED_* stay 3 / 4 and are still what read().floors reports, because the
  // serialized read is compared key for key by the drift checks. The full-read
  // decision uses FULL_READ_* below.
  var MIN_TESTED_ITEMS = 3;
  var MIN_TESTED_WEIGHT = 4;
  var FULL_READ_ITEMS = 2;
  var FULL_READ_WEIGHT = 2;
  var FEW_TESTED_MAX = 3;
  // How much extra an issue earns for having a deep record behind it. Capped so
  // one heavily-voted issue cannot swamp a profile, and floored at 1 so a scored
  // issue is never silently weightless.
  var EVIDENCE_CAP = 3;

  // ── LIMITED RECORD ─────────────────────────────────────────────────────────
  // Below the floors above the full read does not publish. That used to leave a
  // profile with one or two tested items showing nothing, which hides a real (if
  // small) finding. The result is now shown on that profile's own page, and the
  // thinness is said out loud with the exact count. The floors, the weights, the
  // percentage formula and every other surface are unchanged. This is the one
  // sentence every face uses, so no two of them can word it differently.
  function limitedLabel(n) {
    n = (typeof n === 'number' && isFinite(n) && n > 0) ? Math.round(n) : 0;
    return 'Limited record: based on ' + n + ' item' + (n === 1 ? '' : 's');
  }
  var LIMITED_COLOR = '#9fb4d4';

  // FEW TESTED ITEMS. A full read on 2 or 3 tested items is published, with its
  // verdict word, but it says how few items it rests on. One sentence, one place.
  function fewLabel(n) {
    n = (typeof n === 'number' && isFinite(n) && n > 0) ? Math.round(n) : 0;
    return 'Based on only ' + n + ' tested item' + (n === 1 ? '' : 's');
  }
  function fewOf(r) {
    if (!r || !r.publishable || typeof r.pct !== 'number') return null;
    var n = (r.coverage && typeof r.coverage.tested === 'number') ? r.coverage.tested : 0;
    return (n >= FULL_READ_ITEMS && n <= FEW_TESTED_MAX) ? { n: n, label: fewLabel(n) } : null;
  }

  function esc(s) {
    if (typeof window._slEsc === 'function') return window._slEsc(String(s == null ? '' : s));
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function C() { return window.PDXConsistency || null; }
  // The id-safe half of a per-issue DOM id. Kept next to esc() because both ends of
  // a cross-section jump have to sanitise identically or the link points at nothing.
  function _idPart(v) { return String(v == null ? '' : v).replace(/[^A-Za-z0-9_-]/g, ''); }
  // THE TWO LID KEYS THIS SECTION OWNS, in one place, because two of them are
  // written as a string into an HTML comment and read back as a DOM id by three
  // different callers. `wa-index` holds the tabbed issue index; applyLids() mints
  // its body as `pdxsp-lid-wa-index`, and revealIndex() has to name that id
  // BEFORE the index exists on the page — a deferred body cannot be found by
  // walking up from content that has not been mounted yet.
  var LID_INDEX_KEY = 'wa-index';
  var LID_INDEX_ID = 'pdxsp-lid-' + LID_INDEX_KEY;
  // The shared Mixed rule, borrowed rather than restated. Same function the issue
  // rows use, so the pooled read at the top of a profile and the per-issue rows
  // under it apply one definition of "split" — including its floor of two
  // separately judged directional items, which `judgedItems` carries.
  function _mixedGate(consistentScore, contradictScore, judgedItems) {
    var cs = C();
    if (cs && typeof cs.mixedGate === 'function') return cs.mixedGate(consistentScore, contradictScore, judgedItems);
    if (typeof window._pdxMixedGate === 'function') return window._pdxMixedGate(consistentScore, contradictScore, judgedItems);
    return contradictScore > consistentScore ? 'contradicts'
         : consistentScore > contradictScore ? 'consistent' : 'no_position';
  }
  function issueLabel(key) {
    try {
      var im = window.ISSUE_MAP || {};
      var e = im[key];
      if (e && e.label) return String(e.label).replace(/^[^\w]+\s*/, '');
    } catch (e) {}
    return String(key || '').replace(/_/g, ' ');
  }

  // ── Soft branding → issue key ──────────────────────────────────────────────
  // A signature issue is only WORD WE CAN TEST if we can say which issue it is.
  // The roster stores branding as a human label ("Anti-Surveillance", "Audit the
  // Fed"), so it is matched against ISSUE_MAP's keyword lists — the same 110-key
  // vocabulary the action side is keyed by.
  //
  // Three rules, each one closing a way this could put a position in someone's
  // mouth (all three were caught by real roster labels, not hypotheticals):
  //   • WHOLE WORDS ONLY. Substring matching sent "Constitutional Originalism" to
  //     tariffs_authority, because that issue lists the keyword "constitution".
  //   • LONGEST KEYWORD WINS. "Audit the Fed" matches the generic "audit" on four
  //     issues and the specific "audit the fed" on one. The specific one is meant.
  //   • A REMAINING TIE MUST BE THE SAME ISSUE IN THE SAME DIRECTION. "Second
  //     Amendment" ties gun_rights (lean R) and gun_balance (no lean) — two
  //     different readings of the same words — so it resolves to nothing. Picking
  //     one would decide for them which they meant, and the opposite-lean version
  //     of an issue inverts every consistency verdict downstream.
  // Unresolved labels are reported as not-yet-issue-linked and left out of the
  // number. Nothing about that costs anyone a percentage point.
  //
  // ── On the cost of asking ──────────────────────────────────────────────────
  // The answer is a pure function of (label, ISSUE_MAP), and ISSUE_MAP is a fixed
  // 110-issue / 1265-keyword vocabulary. This used to compile one RegExp per
  // keyword per call — 1265 constructions to resolve a single label — while the
  // roster render asks once per signature issue per person. Across a 756-person
  // homepage that is millions of RegExp compiles inside one task, which is what
  // hung the page. So the vocabulary is compiled once and the answers are
  // memoized. Both caches key on the ISSUE_MAP OBJECT, not a flag: the map is
  // published by a separate script, so a later or swapped vocabulary must rebuild
  // rather than answer from a stale index.
  var _bimSrc = null;    // the ISSUE_MAP these caches were built from
  var _bimRows = null;   // [{key, kw, re}] sorted longest keyword first
  var _bimMemo = null;   // normalized label → resolved key (or null)

  // COUNTRY LEAVES TAKE NO BRANDING. ukraine_policy, yemen_policy and
  // venezuela_policy name a
  // subject, not a proposition, and hold only acts about that country. A campaign
  // tag like "Israel & Ukraine" would otherwise resolve to Ukraine on keyword
  // length alone and add an untested item to the Direction Match set — moving its
  // "of N" on files whose record did not change. They answer the find box, not
  // the word ledger.
  var BRANDING_SKIP = { ukraine_policy: 1, yemen_policy: 1, venezuela_policy: 1 };
  function brandingIndex(im) {
    if (_bimSrc === im && _bimRows) return _bimRows;
    var rows = [];
    Object.keys(im).forEach(function (k) {
      if (BRANDING_SKIP[k]) return;
      var kws = (im[k] && im[k].keywords) || [];
      for (var i = 0; i < kws.length; i++) {
        var kw = String(kws[i] == null ? '' : kws[i]).toLowerCase();
        // Short keywords ('tax', 'debt', 'audit') identify a topic, not an issue.
        if (kw.length < 5) continue;
        rows.push({
          key: k, kw: kw,
          re: new RegExp('(?:^|[^a-z0-9])' + kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:[^a-z0-9]|$)')
        });
      }
    });
    // Longest first, so LONGEST KEYWORD WINS falls out of the scan order and the
    // loop can stop the moment a shorter keyword could no longer tie the best.
    rows.sort(function (a, b) { return b.kw.length - a.kw.length; });
    _bimSrc = im; _bimRows = rows; _bimMemo = {};
    return rows;
  }

  function brandingIssueKey(label) {
    var norm = String(label == null ? '' : label).toLowerCase().trim();
    if (norm.length < 4) return null;
    var im = null;
    try { im = window.ISSUE_MAP || null; } catch (e) { im = null; }
    if (!im) return null;
    var rows = brandingIndex(im);
    if (Object.prototype.hasOwnProperty.call(_bimMemo, norm)) return _bimMemo[norm];
    var hits = {}, best = 0;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      // Sorted longest-first, so once something has matched, every remaining row
      // is too short to tie it. Same answer as testing them all, minus the work.
      if (best && r.kw.length < best) break;
      if (norm === r.kw || r.re.test(norm)) { best = r.kw.length; hits[r.key] = 1; }
    }
    var out = resolveBrandingHits(im, hits);
    _bimMemo[norm] = out;
    return out;
  }

  function resolveBrandingHits(im, hits) {
    var keys = Object.keys(hits);
    if (!keys.length) return null;
    if (keys.length === 1) return keys[0];
    var cat = im[keys[0]].cat, lean = im[keys[0]].lean;
    var sameFrame = keys.every(function (k) { return im[k].cat === cat && im[k].lean === lean; });
    return sameFrame ? keys[0] : null;
  }

  // ── The circularity guard ──────────────────────────────────────────────────
  // The single biggest integrity risk in this whole model, and it is invisible
  // until you look at the data: most curated stance cards are written FROM the
  // formal record. "Voted no on the Bipartisan Background Checks Act (H.R. 8)",
  // sourced to the House Clerk, is a description of an action — not an independent
  // statement about it. Feeding that card in as WORD and then testing it against
  // the same roll call is a tautology: it would score 100%, on every profile, for
  // everyone, and the number would mean nothing.
  //
  // So a position only becomes TESTABLE WORD when there is something of their own
  // in it that the record did not supply:
  //   • a direct quotation, or
  //   • a stated-view verb (argues / calls / opposes / believes / warns …) in a
  //     card that is not simply narrating a roll call, or
  //   • a card that neither leads with an action verb nor cites the record.
  // Everything else stays in the ledger, is shown as coverage, and is never scored.
  // It is a real position — it just cannot be its own test.
  var Q_RE = /["“”]/;
  // A quotation mark is not automatically the politician's own words. Card text
  // often puts a program, bill or law nickname in quotes ("Utah Fits All"
  // scholarship, Georgia's "heartbeat" law) or scare-quotes a term ("deepfakes").
  // A quoted span counts as their words only when it reads as something they said:
  //   • it is introduced as speech (said, saying, posted, calling it, argued, a colon), or
  //   • it is a clause or sentence (a pronoun, auxiliary or verb, or 6+ words).
  // Otherwise it is a name or label and the rest of the card decides.
  var QUOTE_SPAN_RE = /["“]([^"”]*)["”]/g;
  var SPEECH_INTRO_RE = /(?:\b(?:said|says|saying|stated|states|stating|posted|posts|wrote|writes|writing|tweeted|argued|argues|arguing|declared|declares|remarked|noted|added|told|called it|calling it|calls it|promised|pledged|vowed)|:)[,]?\s*$/i;
  var CLAUSE_RE = /\b(?:i|we|you|they|he|she|i'm|we're|it's|my|our|their|is|are|was|were|be|been|will|would|should|must|can|could|have|has|had|do|does|did|don't|doesn't|not|never|no)\b/i;
  var LABEL_AFTER_RE = /^\s*(?:law|bill|act|scholarship|program|initiative|stance|pipeline|definition|measure|rule|tax|plan|policy|standard|provision)s?\b/i;
  function spanIsSpoken(span, before, after) {
    var s = String(span || '').trim();
    if (!s) return false;
    if (SPEECH_INTRO_RE.test(before)) return true;
    var words = s.split(/\s+/).filter(Boolean);
    if (LABEL_AFTER_RE.test(after) && words.length <= 5 && !CLAUSE_RE.test(s)) return false;
    if (CLAUSE_RE.test(s)) return true;
    if (words.length >= 6) return true;
    if (/[.!?]$/.test(s) && words.length >= 4) return true;
    // Short unattributed phrase: a slogan or quoted phrase ("not one more penny")
    // still reads as words; a Capitalized name does not.
    var content = words.filter(function (w, i) { return i === 0 || !/^(?:of|the|and|for|a|an|to|in|on)$/i.test(w); });
    var titleCase = content.length > 0 && content.every(function (w) { return /^["'(]?[A-Z0-9]/.test(w); });
    return !titleCase;
  }
  function hasSpokenQuotation(text) {
    var t = String(text == null ? '' : text);
    if (!Q_RE.test(t)) return false;
    var re = new RegExp(QUOTE_SPAN_RE.source, 'g');
    var m, found = false, any = false;
    while ((m = re.exec(t))) {
      any = true;
      var before = t.slice(Math.max(0, m.index - 40), m.index);
      var after = t.slice(m.index + m[0].length);
      if (spanIsSpoken(m[1], before, after)) { found = true; break; }
    }
    // Unbalanced quote marks with no closed span: keep the old behavior.
    if (!any) return true;
    return found;
  }
  var ASSERT_RE = /\b(argues?|argued|says?|said|calls?|called|warns?|warned|believes?|insists?|maintains?|contends?|opposes?|supports?|wants?|vows?|vowed|pledges?|pledged|promise[sd]?|recalls?|frames?|describes?|advocates?|campaigns? on|has long|has said)\b/i;
  var ACTION_LEAD_RE = /^\s*(?:voted|votes|co-?sponsored|co-?sponsors|sponsored|sponsors|introduced|introduces|reintroduced|filed|files|offers?|offered|authored|authors|led|lead sponsor|backed|backs|joined|joins|signed|signs|passed|broke with|breaks with)\b/i;
  var RECORD_SRC_RE = /house clerk|senate clerk|roll ?call|congress\.gov|govtrack|clerk\.house|congressional record/i;

  function isIndependentWord(text, source) {
    var t = String(text == null ? '' : text);
    var sl = String((source && (source.label || source.url)) || '');
    if (hasSpokenQuotation(t)) return true;                            // their own words, verbatim (not a quoted name or label)
    var narratesRecord = ACTION_LEAD_RE.test(t) && RECORD_SRC_RE.test(sl);
    if (ASSERT_RE.test(t)) return !narratesRecord;                     // a stated view, unless it is just vote narration
    return !ACTION_LEAD_RE.test(t) && !RECORD_SRC_RE.test(sl);
  }

  // ── THE WORD LEDGER ────────────────────────────────────────────────────────
  // Everything this person is on record as saying, tiered. Pure and synchronous:
  // it reads the stance list (curated cards, plus promoted pipeline cards on
  // issues no curated card covers — stance-helpers.js) and never fetches, so it
  // is identical on first paint and after the voting record warms. A pipeline
  // card counts exactly like a curated position (same tier, same scoring rules,
  // same one-per-issue rule); a curated card on the issue always wins.
  //
  // `scored: false` items are real word that cannot carry a number — a position
  // written from the record (see isIndependentWord), a signature issue we cannot
  // tie to an issue key. They stay visible as coverage. Rule 4 is enforced on the
  // SCORED set: at most one scored item per issue.
  function wordLedger(pid, p) {
    // A CALLER WITH ONLY A PID GETS THE SAME LEDGER. Without the person record
    // the tracked pledges (and the signature issues) on the roster row never
    // join the ledger, so read(pid) and read(pid, personRecord) could count
    // different tested sets — the 47-vs-48 flip between two surfaces on one
    // profile. briefPerson() is a hoisted declaration below: use what the
    // caller handed in, else the roster row.
    p = briefPerson(pid, p);
    var out = [], scoredIssue = {}, n = 0;

    // 1. Tracked pledges — the itemized ledger. Top tier by definition: the
    //    ledger only holds items someone phrased as a commitment.
    var proms = (p && Array.isArray(p.promises)) ? p.promises : [];
    proms.forEach(function (pr, i) {
      if (!pr || !pr.title) return;
      var v = String(pr.verdict == null ? '' : pr.verdict).toLowerCase();
      var key = pr.issueKey || null;
      out.push({
        id: 'wa-pl-' + i, seq: n++, tier: 'pledge', kind: 'pledge-tracked', scored: true,
        weight: TIERS.pledge.weight,
        issueKey: key, label: pr.title, text: pr.detail || '',
        sources: Array.isArray(pr.sources) ? pr.sources : [],
        resolution: (v === 'kept' || v === 'broken') ? v : 'pending'
      });
      if (key) scoredIssue[key] = 1;
    });

    // 2. Documented positions — one per issue. Every stated position weighs the same
    //    (TIERS.position). How a quote is phrased ("I will…", "I promise…") does not
    //    change its weight: only a hand-entered promise (step 1) sits in the pledge tier.
    var list = null;
    try {
      list = (typeof window._resolveStanceList === 'function') ? window._resolveStanceList(pid, p) : null;
    } catch (e) { list = null; }
    // WHICH card speaks for an issue, when several do. This used to be simply the
    // first one in the list order, which quietly threw the whole issue away
    // whenever the first card happened to be written from the record: a second,
    // independent card on the same subject never got a turn, and the issue left
    // the scorable set entirely — a record-derived card silencing real word, which
    // is the opposite of what the circularity rule is for. Rank instead: an
    // independently-worded card with a citation beats an unsourced one, and both
    // beat a card that only narrates the record. List order is the tie-break, so
    // the pick is deterministic and the emitted ids and ordering do not move.
    function cardRank(s) {
      var ind = isIndependentWord(s.text, s.source);
      var srcd = !!(s.source && (s.source.url || s.source.label));
      return (ind && srcd) ? 0 : (ind ? 1 : 2);
    }
    var byIssue = {};
    (list || []).forEach(function (s, i) {
      if (!s || !s.issueKey) return;
      var rk = cardRank(s);
      var cur = byIssue[s.issueKey];
      if (!cur || rk < cur.rank) byIssue[s.issueKey] = { s: s, i: i, rank: rk };
    });
    Object.keys(byIssue).map(function (k) { return byIssue[k]; })
      .sort(function (a, b) { return a.i - b.i; })
      .forEach(function (rec) {
      var s = rec.s, i = rec.i;
      var independent = isIndependentWord(s.text, s.source);
      var tier = 'position';
      var scored = independent && !scoredIssue[s.issueKey];
      if (scored) scoredIssue[s.issueKey] = 1;
      out.push({
        id: 'wa-st-' + i, seq: n++, tier: tier, scored: scored,
        kind: independent ? 'position' : 'position-derived',
        weight: TIERS[tier].weight,
        issueKey: s.issueKey, label: s.topic || issueLabel(s.issueKey), text: s.text || '',
        stance: s.issueStance || s.pos || 'mixed',
        sources: s.source ? [s.source] : [], resolution: null
      });
    });
    // A promoted Evidence Locker card (stance-helpers.js PIPELINE STANCE CARDS)
    // is a documented position like any other and is scored like one above; it
    // only carries its provenance so a row can say where it came from.
    (list || []).forEach(function (s, i) {
      if (!s || s.provenance !== 'pipeline') return;
      for (var j = 0; j < out.length; j++) if (out[j].id === 'wa-st-' + i) { out[j].provenance = 'pipeline'; break; }
    });

    // 2b. Locker claims matched to a formal record. A strong Evidence Locker
    //    stance is word only (layer "stated") and never enters this ledger on its
    //    own. The narrow formal-record matcher (profile-locker.js formalMatch)
    //    promotes one when the claim names a measure — bill number or title — and
    //    this member's own substantive act on that measure is on the record under
    //    the same issue key. Then it is a POSITION like any sourced card: one per
    //    issue, never over a curated card (promotedStance already stands down
    //    there) or an issue another scored item holds, and it must still pass
    //    the circularity rule — a claim that only narrates the vote is not
    //    independent word (Rule 3). It is tested in testOf against the matched
    //    acts only, never against the issue's whole record. Rule 1 holds: the
    //    word is the member's own sourced claim, read through the Locker hook
    //    window._pdxLockerFormalMatches(pid).
    var fm = [];
    try { fm = (typeof window._pdxLockerFormalMatches === 'function') ? (window._pdxLockerFormalMatches(pid) || []) : []; } catch (e) { fm = []; }
    fm.forEach(function (m, i) {
      if (!m || !m.key || scoredIssue[m.key] || !m.claim) return;
      var pl = m.claim.pipeline || {}, src = m.claim.source || {};
      if (!isIndependentWord(pl.excerpt, src)) return;
      scoredIssue[m.key] = 1;
      out.push({
        id: 'wa-fm-' + i, seq: n++, tier: 'position', scored: true, kind: 'position-verified',
        weight: TIERS.position.weight,
        issueKey: m.key, label: issueLabel(m.key), text: String(pl.excerpt || ''),
        stance: m.side, sources: src.url ? [src] : [], resolution: null,
        formalMatch: m
      });
    });

    // 3. Soft branding — signature issues they run on. Suppressed only where a
    //    SCORED item already speaks for the issue, so a record-derived stance card
    //    never silences an independent campaign claim on the same subject.
    var brand = (p && (Array.isArray(p.keyIssues) ? p.keyIssues : (Array.isArray(p.issues) ? p.issues : []))) || [];
    brand.forEach(function (lbl, i) {
      if (!lbl) return;
      var key = brandingIssueKey(lbl);
      if (key && scoredIssue[key]) return;
      var scored = !!key;
      if (key) scoredIssue[key] = 1;
      out.push({
        id: 'wa-br-' + i, seq: n++, tier: 'branding', kind: 'branding', scored: scored,
        weight: TIERS.branding.weight,
        issueKey: key, label: String(lbl), text: '',
        sources: [], resolution: null
      });
    });

    return out;
  }

  // Promise counts with no itemized pledges behind them. 41 roster records are in
  // this shape — a resolved kept/broken tally inherited from the old tracker, with
  // nothing to name, source or issue-link. They cannot enter this read (a synthetic
  // "37 pledges" item would be exactly the invention Rule 1 forbids), and staying
  // silent about them would be worse: the pledge tier would read "none on file" for
  // a record that plainly has something on file. So the count is surfaced in the
  // tier row as a COVERAGE GAP — word we hold but cannot test — and not as an
  // outcome, a tally band or a second read. Nothing downstream may score it.
  function pledgeAggregate(p) {
    if (!p) return null;
    if (Array.isArray(p.promises) && p.promises.length) return null;
    var k = +p.kept || 0, b = +p.broken || 0, pd = +p.pending || 0;
    if (!(k + b + pd)) return null;
    return { kept: k, broken: b, pending: pd, resolved: k + b, total: k + b + pd };
  }

  // …and the same disclosure has to survive the moment pledges ARE itemized.
  // pledgeAggregate() stands down as soon as p.promises has anything in it, so the
  // same commitments are never reported twice — but standing down SILENTLY was its
  // own dishonesty. A record with four written-up pledges and 176 resolved in the
  // tracker rendered "2/4 tested" and said nothing at all about the other 172,
  // which reads as full coverage of a complete pledge set. This is the remainder,
  // reported in the tier row as a coverage gap. It is never scored, never an
  // outcome, and never a second tally: it is the count of resolved pledges this
  // read cannot see inside.
  function pledgeRemainder(p, itemized) {
    if (!p) return 0;
    var resolved = (+p.kept || 0) + (+p.broken || 0);
    var n = resolved - (+itemized || 0);
    return n > 0 ? n : 0;
  }

  // How much judged record sits behind one issue's official-record score. Read off
  // the object officialRecord() already returns, so the weight can never disagree
  // with the percentage it is weighting.
  function judgedOf(ov) {
    if (!ov) return 0;
    if (ov.record) {
      var n = (ov.record.consistent || 0) + (ov.record.contradicts || 0);
      if (n > 0) return n;
    }
    if (ov.officialActions) {
      var a = (ov.officialActions.consistent || 0) + (ov.officialActions.contradicts || 0);
      if (a > 0) return a;
    }
    return 0;
  }

  // ── EVIDENCE: how much record, not how many rows of it ─────────────────────
  // The multiplier used to be judgedOf() alone — a HEAD COUNT of judged items,
  // capped at 3. That rewards density over significance, and on an executive
  // record the difference is not academic. climate_action is touched by three
  // orders whose own mapping tables call it a weight-55 side effect, so it earned
  // the full 3×; the national_debt contradiction, carried by the largest law of
  // the term at weight 65, earned 1×. Three incidental mentions outweighed the
  // single most consequential document on file, three to one — and because the
  // three pointed the same way as the stance and the one did not, the density
  // bonus landed entirely on the agreeing side of the ledger.
  //
  // The record summary already carries the weight it actually scored with
  // (consistentScore + contradictScore, in the same 0-100 units the issue mapping
  // tables use), so evidence is now the SMALLER of the head count and that weight
  // expressed in full-weight mappings. It can only ever REDUCE: a lane whose
  // mappings are full weight — every roll call mapped at 100 — is untouched, and a
  // figure credited three times over for side mappings is not. A summary that
  // carries no weight at all (curated formal actions, which are unweighted by
  // design) falls back to the head count rather than being penalised for it.
  function mappedUnits(sum) {
    if (!sum) return null;
    var w = (+sum.consistentScore || 0) + (+sum.contradictScore || 0);
    return w > 0 ? (w / 100) : null;
  }
  function evidenceOf(ov) {
    var n = judgedOf(ov);
    if (!n) return 1;
    var units = mappedUnits(ov && ov.record);
    if (units === null) units = mappedUnits(ov && ov.officialActions);
    var capped = (units === null) ? n : Math.min(n, Math.max(1, Math.round(units)));
    return Math.max(1, Math.min(capped, EVIDENCE_CAP));
  }

  // ── THE ACTION TEST ────────────────────────────────────────────────────────
  // One word item in, one outcome out. Every 'tested' result carries a token that
  // came from the Official Record itself — this function classifies nothing.
  // NO-SIDE GUARD (Dec 29, 2026). A key with no defined side is never scored: any
  // key still in the no-side table stance-helpers.js publishes, and the *_balance
  // family except gov_balance ("Balance the Budget" is a direction).
  function noSideKey(key) {
    var k = String(key || '');
    if (!k) return false;
    if (/_balance$/.test(k) && k !== 'gov_balance') return true;
    var np = window._PDX_RD_NO_POLE;
    return !!(np && Object.prototype.hasOwnProperty.call(np, k) && np[k]);
  }
  function noSideTest() { return { state: 'untested', reason: 'no_side', token: 'no_record' }; }
  function testOf(it, pid) {
    if (noSideKey(it.issueKey)) return noSideTest();
    // Word that cannot carry a number, decided in the ledger: a position written
    // from the record itself, a signature issue with no issue key, or an issue
    // whose one scored slot is already taken. Reported as coverage, never as a
    // mark against anyone.
    //
    // The third case only started firing once pledges were itemized. Rule 4 gives
    // each issue exactly one scored item and the pledge tier claims it first, so a
    // perfectly well-mapped position card can now come back unscored — and it was
    // being reported as "no issue mapping", which is not true of it and reads to a
    // gap list as sloppy data rather than as the deduplication it is.
    if (it.scored === false) {
      return { state: 'untested', token: 'no_record',
               reason: it.kind === 'position-derived' ? 'record_derived'
                     : (it.issueKey ? 'spoken_for' : 'not_issue_linked') };
    }
    // A tracked pledge is tested by its own resolution: the ledger records kept /
    // broken against sourced outcomes, and an unresolved pledge is not a failure.
    if (it.kind === 'pledge-tracked') {
      if (it.resolution === 'kept')   return { state: 'tested', score: 100, token: 'consistent',  evidence: 1, basis: 'pledge-ledger' };
      if (it.resolution === 'broken') return { state: 'tested', score: 0,   token: 'contradicts', evidence: 1, basis: 'pledge-ledger' };
      return { state: 'untested', reason: 'unresolved', token: 'pending' };
    }
    // Word we cannot point at an issue cannot be pointed at an action either.
    if (!it.issueKey) return { state: 'untested', reason: 'not_issue_linked', token: 'no_record' };

    // A Locker claim matched to a formal record is tested by exactly the acts it
    // was matched to — the record engine's own verdict for them against the
    // claim's side (Rule 2: this module classifies nothing).
    if (it.kind === 'position-verified') {
      var sm = it.formalMatch && it.formalMatch.summary;
      var jd = sm ? (sm.consistent || 0) + (sm.contradicts || 0) : 0;
      if (!jd || (sm.netVerdict !== 'consistent' && sm.netVerdict !== 'contradicts' && sm.netVerdict !== 'mixed')) {
        return { state: 'untested', reason: 'no_action_yet', token: 'no_record' };
      }
      var smScore = Math.round(100 * (sm.consistent || 0) / jd);
      return {
        state: 'tested', score: smScore,
        // Same cutoffs as every issue row: ≥95 backed up · 65–<95 mixed · <65 contradicted.
        token: (typeof window._pdxMatchBand === 'function' && window._pdxMatchBand(smScore)) || sm.netVerdict, evidence: evidenceOf({ record: sm }), judged: jd, basis: 'formal-match'
      };
    }

    var cs = C();
    if (!cs || typeof cs.officialRecord !== 'function') {
      return { state: 'untested', reason: 'engine_absent', token: 'pending' };
    }
    var ov = null;
    try { ov = cs.officialRecord(pid, it.issueKey); } catch (e) { ov = null; }
    if (!ov) return { state: 'untested', reason: 'engine_absent', token: 'pending' };

    if (typeof ov.score === 'number') {
      var j = judgedOf(ov);
      var TLW = window.PDXStanceTimeline;
      if (ov.flip && TLW) {
        var frW = ov.record || ov.officialActions;
        j = frW && frW.actionJudged > 0 ? frW.actionJudged : 1;
      }
      return {
        flip: !!ov.flip,
        flipPid: ov.flip ? pid : undefined,
        state: 'tested', score: ov.score,
        token: ov.token === 'contradicts' ? 'contradicts'
             : ov.token === 'consistent' ? 'consistent'
             : ov.token === 'mixed' ? 'mixed' : 'limited',
        evidence: evidenceOf(ov),
        judged: j, basis: (ov.sources && ov.sources[0]) || 'record'
      };
    }
    if (ov.pending) return { state: 'untested', reason: 'warming', token: 'pending' };
    return { state: 'untested', reason: 'no_action_yet', token: 'no_record' };
  }

  // ── IS THERE A FORMAL LANE TO TEST AGAINST AT ALL ──────────────────────────
  // A percentage here is one claim: this person's word, tested against their
  // OFFICIAL RECORD. That claim needs a formal record to exist. A governor casts
  // no roll calls, so the lane can be empty by construction rather than by
  // timing — which is what /p/cox was when this gate was written: no floor votes,
  // no committee votes, no sponsorships, no ✒️ executive acts, and the 🏛 record
  // brief on the same page saying so in plain words, "No formal pattern on file
  // yet."
  //   THAT IS NO LONGER COX'S STATE, AND THE GATE IS UNCHANGED BY THAT. Wave E1
  // put the Utah governor's own acts on file — 138 signed bills and 2 vetoes as
  // 'gov_signed' / 'gov_vetoed' rows — so his formal lane is readable and this
  // gate now passes him on the evidence, through exactly the four owners below.
  // Nothing here was widened to let him through and no floor was lowered. The
  // gate still fires, correctly, for a statewide exec whose lane really is empty:
  // Utah's Lieutenant Governor and Attorney General perform neither act, so they
  // hold zero rows and still get the sentence.
  //
  // The pledge ledger is not a substitute for it. A tracked pledge resolves in
  // testOf() from its own kept/broken verdict — `basis: 'pledge-ledger'`, no
  // formal act consulted — so nine resolved promises cleared both floors and
  // published "56% Word vs Action · 9 of 25 tested" beside a brief that had just
  // declared the same lane empty. One page, two facts. The number was never
  // wrong arithmetic; it was arithmetic over a record that is not there.
  //
  // So the read asks, before it publishes anything, whether a formal row exists
  // for this pid ANYWHERE. FOUR OWNERS ARE ASKED AND ANY ONE OF THEM
  // SAYING YES IS ENOUGH. This gate exists to catch an empty lane, not to
  // second-guess a lane with content in it:
  //
  //   1. PDXConsistency.formalPatternIndex — the roll-call / issue-row index the
  //      brief itself reads. Any row at all counts; see fpiLane() on why the
  //      row's `read` flag is not the test.
  //   2. PDXConsistency.execRecordSummary — the ✒️ executive lane's OWN index,
  //      asked separately because the pattern index holds exec rows it declines
  //      to characterise: /p/trump is 37 rows, none of them `read`, against 34
  //      readable executive acts and a legitimate 71%. Gating on `read` alone
  //      would have deleted a president's number — floor-lowering in reverse,
  //      and the one thing requirement 4 forbids in either direction.
  //   3. PDXFormalIndex — the generated per-pid count of Utah legislative acts
  //      on file, a static table that answers before anything has warmed.
  //   4. The read's own tested set. Any tested item whose basis is not the pledge
  //      ledger was, by definition, scored against a formal act; the lane has
  //      content whatever the indexes happen to say about it.
  //
  // …and then the OFFICE has to be one that casts no floor votes, or the gate
  // does not apply at all. That scope is requirement 2's, it is the difference
  // between a standing fact and a fetch still in flight, and castsNoFloorVotes()
  // below is where it is written down.
  //
  // NOTHING IS INVENTED AND NO FLOOR MOVES. No House or Senate vote is
  // synthesised for a governor, no stance is read as a formal act, and
  // MIN_TESTED_ITEMS / MIN_TESTED_WEIGHT are untouched. The gate only ever
  // subtracts a percentage that had no record under it.
  //
  // FAIL OPEN, ON PURPOSE. If any reader cannot be reached — a page or a harness
  // that loads word-action.js without the full consistency lane — the gate does
  // not apply. A file that cannot be asked is never called empty; the same rule
  // the brief's own absence copy already runs on.

  // WHAT THE READER IS TOLD INSTEAD OF A NUMBER. It names the missing side — the
  // OFFICE's formal acts — so nobody reads the silence as a mark against the
  // person, and it is the same sentence wherever the gate fires: the ⚖️ block, the
  // compare slot, anything that prints thin copy.
  var NO_FORMAL_LANE_COPY = 'Word vs Action needs a formal record to test against. ' +
                            'This office’s formal acts are not on file yet.';
  // ── AND THE OTHER HALF OF THE SAME HONESTY, WHICH WAVE E1 CREATED ──────────
  // A LANE THAT EXISTS IS NOT A LANE THAT TESTED ANYTHING. Before the Utah
  // executive ingest, an exec's formal lane was empty and the sentence above was
  // the whole story. Cox now holds 140 recorded gubernatorial acts, so
  // formalLaneReadable() answers true for him — correctly, they are on file — and
  // the veto above stands down. But every one of his tested items is still
  // resolved from the PLEDGE LEDGER, and nine resolved pledges clear both floors
  // on their own. Publishing there would print the same 56% the empty-lane pass
  // deleted, over a formal record that happens to exist and happens to test
  // nothing: a worse lie than the first one, because the record it points at is
  // real and a reader could go looking for the overlap that produced the number.
  //   So the number waits for an ACT THAT TESTS A STATED POSITION, and the
  // sentence says which of the two gaps this is. Scoped exactly as the lane gate
  // is — offices that cast no floor votes — so no member of Congress and no state
  // legislator can reach it: for them a tested set that is all pledge ledger is
  // ordinary, their roll calls are fetched per member, and suppressing there would
  // delete real numbers over a fetch. This is a veto and not a floor. Nothing is
  // loosened, MIN_TESTED_ITEMS and MIN_TESTED_WEIGHT are what they were, and a
  // read with one formal tested item on it passes straight through.
  var NO_TESTED_FORMAL_COPY = 'Word vs Action needs a formal act that tests something this office said. ' +
                              'The formal acts are on file — none of them lines up with a documented position yet.';

  // `true` there is a formal row for this pid · `false` there is none · `null` the
  // index could not be asked, which is not an answer.
  //
  // A ROW EXISTING IS ENOUGH; `read` IS NOT THE TEST. `read` means "this row has a
  // printable formal characterisation right now", and that flag goes false while
  // the roll-call payload is still in flight and on rows the index holds but
  // declines to characterise: /p/trump is 37 rows, not one of them `read`, over 34
  // readable executive acts and a legitimate percentage. Rows exist because the
  // index found formal material for this pid, so their presence is the positive
  // knowledge this gate needs; their `read` flag is a question about warmth and
  // printing, which is a different question.
  function fpiLane(pid) {
    try {
      var cs = C();
      var fpi = cs && cs.formalPatternIndex;
      if (!fpi || typeof fpi.rows !== 'function') return null;
      var rows = fpi.rows(pid);
      if (!rows || typeof rows.length !== 'number') return null;
      if (rows.length > 0) return true;
      return false;
    } catch (e) { return null; }
  }

  // Same three-valued answer from the executive lane's own index.
  function execReadableRow(pid) {
    try {
      var cs = C();
      var xs = cs && cs.execRecordSummary;
      if (!xs || typeof xs.pick !== 'function') return null;
      var s = xs.pick(pid);
      if (!s) return false;
      if (!s.on) return false;
      if (typeof s.readable !== 'number') return null;
      return s.readable > 0;
    } catch (e) { return null; }
  }

  // …and from the generated per-pid count of Utah legislative acts on file. This
  // one is a static table rather than a live index, so it answers the same the
  // moment the page opens: PDXFormalIndex.has('defay_h15') is true over 74 acts
  // whether or not the pattern index has warmed a single row for him yet.
  function fxLane(pid) {
    try {
      var fx = window.PDXFormalIndex;
      if (!fx || typeof fx.has !== 'function') return null;
      return !!fx.has(pid);
    } catch (e) { return null; }
  }

  // A tested item scored against anything other than the pledge ledger.
  function testedOnFormalAct(tested) {
    var list = tested || [];
    for (var i = 0; i < list.length; i++) {
      var t = list[i] && list[i].test;
      if (t && t.basis && t.basis !== 'pledge-ledger' && t.basis !== 'result-check') return true;
    }
    return false;
  }

  // ── WHICH OFFICES THIS GATE MAY FIRE ON AT ALL ─────────────────────────────
  // Requirement 2 scopes the rule to "any statewide exec with zero readable
  // formal rows" — NOT to any profile with zero readable rows, and the difference
  // is the whole safety of the gate. An empty index is two different facts
  // depending on the office. For a statewide exec it can be the standing state of
  // the world: the office casts no floor votes, and if it performs no act any lane
  // models — a Lieutenant Governor signs and vetoes nothing — there is nothing
  // else to hold. For a senator it is a timing artefact —
  // the roll-call payload is fetched per member, so ANY page that renders before
  // that fetch resolves reads zero rows for a member of Congress. Firing there
  // would print "This office's formal acts are not on file yet" onto a senator
  // whose votes were in the air, which is not a floor and not caution; it is a
  // false sentence, and the same "a file that is still loading is never called
  // empty" rule the brief's own absence copy runs on.
  //
  // So the office has to say, on its own, that no roll call was ever coming. The
  // two exclusions are checked FIRST and they are deliberately greedy — a title
  // that reads legislative, or local, takes itself out of scope even if it also
  // contains an executive word ("State Senate President", "Morgan School
  // District Board (President)").
  //
  // Cabinet secretaries, agency heads and envoys are LEFT OUT on purpose. They
  // cast no floor votes either, but their formal record is agency action that is
  // not on file in any lane, and that is a different class of absence with its
  // own copy to write. Out of scope reads as "gate does not apply", so their
  // numbers are untouched by this pass.
  var LEGISLATIVE_OFFICE = /senat|represent|congress|assembly|delegate|speaker|caucus|committee|legislat|\bhouse\b|\brep\b|\bwhip\b/i;
  var LOCAL_OFFICE = /county|city|\bmayor\b|sheriff|school|\bboard\b|council|precinct|commission/i;
  var STATEWIDE_EXEC_OFFICE = /\bgovernor\b|attorney general|secretary of state|state treasurer|state auditor|superintendent|\bpresident\b/i;

  // `true` this office casts no floor votes · `false` it does, or the title does
  // not say. No title is read as "exec" by elimination.
  function castsNoFloorVotes(pid, p) {
    var d = p || null;
    if (!d) { try { d = (window.CMP_DATA && window.CMP_DATA[pid]) || null; } catch (e) { d = null; } }
    var office = (d && d.office) ? String(d.office) : '';
    if (!office) return false;
    if (LEGISLATIVE_OFFICE.test(office)) return false;
    if (LOCAL_OFFICE.test(office)) return false;
    return STATEWIDE_EXEC_OFFICE.test(office);
  }

  // The one predicate every surface's silence comes from.
  function formalLaneReadable(pid, tested, p) {
    if (testedOnFormalAct(tested)) return true;
    var a = fpiLane(pid);
    if (a === true) return true;
    var b = execReadableRow(pid);
    if (b === true) return true;
    var c2 = fxLane(pid);
    if (c2 === true) return true;
    if (a === null || b === null || c2 === null) return true;  // could not be asked → not empty
    if (!castsNoFloorVotes(pid, p)) return true;               // out of scope → not this gate's call
    return false;
  }

  // …and the same answer for a caller holding a read. DELIBERATELY NOT A FIELD ON
  // THE READ. read()'s published object is compared byte-for-byte against HEAD by
  // the twin-boot drift harnesses, and one added key reads there as 537 profiles
  // whose arithmetic moved — which would bury the handful whose arithmetic
  // genuinely did. It is one function call on two memoised index lookups, so a
  // surface asking here is asking the same owner read() vetoed on and cannot come
  // to a different conclusion about the same person.
  function noFormalLane(pid, r, p) {
    return !formalLaneReadable(pid, r && r.tested, p || null);
  }

  // `true` when the formal lane HAS acts on file, the office casts no floor votes,
  // and not one tested item was resolved against a formal act. The two vetoes are
  // mutually exclusive by construction: this one returns false whenever the lane
  // is empty, because that case already has an owner and its own sentence.
  function formalActsTestNothing(pid, tested, p) {
    if (!castsNoFloorVotes(pid, p || null)) return false;   // out of scope, same as the lane gate
    // POSITIVE KNOWLEDGE, ASKED THE SAME WAY THE FIRST VETO ASKS IT. Not
    // `formalLaneReadable`, which fails OPEN — it answers true when no index can be
    // reached, and reading that as "the acts are on file and tested nothing" would
    // turn an unaskable index into a suppressed number, which is the first veto's
    // own mistake pointing the other way. A lane has to say, on its own, that it
    // holds acts before this gate is entitled to notice that none of them tested
    // anything.
    var onFile = fpiLane(pid) === true || execReadableRow(pid) === true || fxLane(pid) === true;
    if (!onFile) return false;      // empty, or could not be asked → not this gate's call
    return !testedOnFormalAct(tested);
  }
  // …and the same answer for a caller holding a read, for the same reason
  // noFormalLane() exists: not a field on the read, so read()'s published shape is
  // still the shape the twin-boot drift harnesses compare against HEAD.
  function untestedFormalLane(pid, r, p) {
    return formalActsTestNothing(pid, r && r.tested, p || null);
  }

  // ── THE READ ───────────────────────────────────────────────────────────────
  // SCOPE. `opts.termScope` selects which slice of the ✒️ executive lane the ACTION
  // side is drawn from — 'all_time' (the default, and the number every headline
  // surface prints) or 'current_term'. It changes nothing about the arithmetic: the
  // tiers, the weights, the evidence cap, the Mixed gate and both floors are the same
  // function of whatever record is in scope. The ONLY thing it selects is which formal
  // actions exist to be tested against.
  //
  // For every figure outside the executive lane the two scopes are the same read —
  // roll-call records carry no term scope — so this parameter is inert on the vast
  // majority of profiles and is not worth a second call there. `scopedRead()` below is
  // the one place that decides whether a second scope is worth computing.
  function read(pid, p, opts) {
    var want = (opts && opts.termScope) || null;
    var cs = C();
    var runner = cs && cs.execActions && typeof cs.execActions.withScope === 'function'
      ? cs.execActions.withScope : null;
    // No engine, or no scope asked for: run against whatever the engine's own default
    // is. That default is 'all_time' — see consistency.js EXEC_SCOPE_DEFAULT — so the
    // unscoped call and the explicitly-all-time call are the same read, and a caller
    // that never heard of scopes still gets the full formal record.
    if (!want || !runner) return _read(pid, p, want);
    return runner(want, function () { return _read(pid, p, want); });
  }

  // What scope a read was actually taken at, as the descriptor object the surfaces
  // label with. Asked of the engine rather than assumed, so the label can never claim
  // a scope the read did not use.
  function scopeOf(want) {
    var cs = C();
    var S = cs && cs.execActions && cs.execActions.SCOPES;
    if (!S) return null;
    if (want && S[want]) return S[want];
    try { return cs.execActions.scope(); } catch (e) { return null; }
  }

  // THE ONE HEADLINE FORMULA. read() publishes the ramped topic score: each
  // tested topic's actual match percentage, ramped by how many judged actions sit
  // behind that topic. Every surface that prints a Word vs Action headline reads
  // this figure, and wva-branch-fair.js uses this same function when it is loaded
  // (its own copy remains only for pages and tests that load it standalone).
  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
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
    if (typeof actionCount !== 'number' || !isFinite(actionCount) || actionCount <= 0) return 1;
    if (actionCount >= 4) return 1;
    if (actionCount >= 3) return 0.75;
    if (actionCount >= 2) return 0.5;
    return 0.25;
  }

  // ── 1. TOPIC-EQUAL SCORING, RAMPED BY ACTIONS ON THE TOPIC ───────────────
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
      var TL = window.PDXStanceTimeline;
      if (TL && ((item.test && item.test.flip) || item.flip)) {
        ramp *= TL.FLIP_HEADLINE_WEIGHT;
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

  function exactTopicPct(tested) {
    return topicEqualScore(Array.isArray(tested) ? tested : []).pct;
  }

  function directionPct(counts, n) {
    if (!n) return null;
    var c = (counts && counts.consistent) || 0, m = (counts && counts.mixed) || 0;
    return Math.round(100 * (c + m / 2) / n);
  }

  // ── FAMILY SCORES · FOR READING ONLY ──────────────────────────────────────
  // One figure per core topic family (the fourteen in CORE_NATIONAL_ISSUES), made
  // from the issues THIS read already tested and filed under that family. Same
  // formula as the headline — round(100 × (Backed up + ½ Mixed) ÷ tested) — and
  // the same two floors, applied inside the family: MIN_TESTED_ITEMS tested issues
  // and MIN_TESTED_WEIGHT of weight, or no number. It also needs the headline
  // itself to be publishable, so a family can never print a figure on a profile
  // whose own number is withheld.
  //   DISPLAY ONLY. Nothing here feeds read(), a verdict, a publish rule or a
  // promotion rule; it is asked beside a read, never carried inside one (read()'s
  // object is compared key for key by the drift harnesses). The topic tree prints
  // it at the top of an open branch and nothing else reads it.
  function familyScores(pid, p) {
    var r;
    try {
      if (!p) p = (window.CMP_DATA && window.CMP_DATA[pid]) || (window.PROFILES && window.PROFILES[pid]) || null;
      r = read(pid, p);
    } catch (e) { return []; }
    if (!r || !r.tested) return [];
    var cores = (Object.prototype.toString.call(window.CORE_NATIONAL_ISSUES) === '[object Array]')
      ? window.CORE_NATIONAL_ISSUES : [];
    var byCore = {};
    r.tested.forEach(function (it) {
      var c = null;
      try { c = (it && it.issueKey && typeof window.coreIssueForKey === 'function') ? window.coreIssueForKey((it.test && it.test.parentKey) || it.issueKey) : null; } catch (e) { c = null; }
      if (!c || !c.key) return;
      var f = byCore[c.key] || (byCore[c.key] = {
        key: c.key, label: c.label, tested: 0, weight: 0,
        counts: { consistent: 0, contradicts: 0, mixed: 0, limited: 0 }, issues: []
      });
      var tk = it.test && it.test.token;
      f.tested++;
      f.weight += (typeof it.appliedWeight === 'number') ? it.appliedWeight : 0;
      if (f.counts[tk] === undefined) f.counts[tk] = 0;
      f.counts[tk]++;
      f.items = f.items || [];
      f.items.push(it);
      f.issues.push({ issueKey: it.issueKey, token: tk });
    });
    var out = [];
    cores.forEach(function (c) {
      var f = byCore[c && c.key];
      if (!f) return;
      f.publishable = !!r.publishable && f.tested >= FULL_READ_ITEMS && f.weight >= FULL_READ_WEIGHT;
      // Actual per-topic percentages, the same arithmetic as the headline
      // (exactTopicPct). The Backed up / Mixed / Contradicted counts stay as the
      // bucket labels only.
      f.pct = f.publishable ? exactTopicPct(f.items || []) : null;
      delete f.items;
      f.floors = { items: MIN_TESTED_ITEMS, weight: MIN_TESTED_WEIGHT };
      out.push(f);
    });
    return out;
  }

  function _read(pid, p, want) {
    var items = wordLedger(pid, p);
    var tested = [], untested = [];
    var counts = { consistent: 0, contradicts: 0, mixed: 0, limited: 0 };
    // Five-tier counts of the tested topics, by each topic's own percentage.
    var tierCounts = { backed_up: 0, mostly_backed: 0, mixed: 0, mostly_contradicts: 0, contradicted: 0 };
    var wN = 0, warming = false, issueLinked = 0, derived = 0, scorable = 0;
    var trackedPledges = 0;
    // Weight on each side of the ledger, kept apart from wN so the overall
    // outcome can be put through the shared Mixed gate rather than flipping to
    // "Mixed record" the instant one contradiction appears next to seven backings.
    var consW = 0, contraW = 0;
    var tiers = {};
    TIER_ORDER.forEach(function (t) { tiers[t] = { key: t, total: 0, scorable: 0, tested: 0, weight: 0 }; });

    items.forEach(function (it) { it.test = testOf(it, pid); });
    // ONE TESTED SET — the issues the ⚖️ section shows. See sectionIssueSet().
    // Built from THIS read's own ledger, so a caller handing in a person record
    // gets the set its own word defines; the section asks with the roster's.
    var ranked0 = rankedRows(pid);
    var issueSet = ranked0 ? issueSetOf(pid, items, ranked0) : null;
    if (issueSet) alignToIssues(items, issueSet);
    // Result-check child topics (stance-timeline.js) join the tested set, but
    // only beside a formal record that already tested something.
    var TLr = window.PDXStanceTimeline;
    if (TLr && typeof TLr.resultTests === 'function') {
      var rts = TLr.resultTests(pid);
      if (rts.length && testedOnFormalAct(items.filter(function (it) { return it.test && it.test.state === 'tested'; }))) {
        items = items.slice();
        rts.forEach(function (x) {
          items.push({ id: 'wa-rc-' + x.key, seq: items.length, tier: 'position', kind: 'result-check', scored: true,
                       weight: TIERS.position.weight, issueKey: x.key, label: x.label, text: x.text, sources: [], test: x.test });
        });
      }
    }

    items.forEach(function (it) {
      var t = it.test;
      if (it.issueKey) issueLinked++;
      if (it.kind === 'position-derived') derived++;
      if (it.kind === 'pledge-tracked') trackedPledges++;
      if (it.scored !== false) scorable++;
      var bucket = tiers[it.tier] || (tiers[it.tier] = { key: it.tier, total: 0, scorable: 0, tested: 0, weight: 0 });
      bucket.total++;
      if (it.scored !== false) bucket.scorable++;
      if (t.state === 'tested') {
        tested.push(it);
        var w = it.weight * (t.evidence || 1);
        if (t.flip && window.PDXStanceTimeline) w *= window.PDXStanceTimeline.FLIP_HEADLINE_WEIGHT;
        it.appliedWeight = w;
        wN += w;
        if (t.token === 'consistent') consW += w;
        else if (t.token === 'contradicts') contraW += w;
        bucket.tested++; bucket.weight += w;
        if (counts[t.token] === undefined) counts[t.token] = 0;
        counts[t.token]++;
        if (typeof t.score === 'number' && typeof window._pdxHeadlineVerdict === 'function') {
          var ht = window._pdxHeadlineVerdict(t.score);
          if (ht && tierCounts[ht.tier] !== undefined) tierCounts[ht.tier]++;
        }
      } else {
        untested.push(it);
        if (t.reason === 'warming') warming = true;
      }
    });

    // The overall token comes from the OUTCOMES, not from the percentage — same
    // precedence PDXConsistency.scopedOverall uses, so a profile cannot read
    // "backs it up" here and "says one thing, does another" one section down.
    //
    // Both directions present no longer means "Mixed record" on its own. That
    // reading turned a lopsided ledger — seven items backed, one broken — into a
    // shrug, and it is the same soft middle the issue rows were tightened out of.
    // The split goes through the SHARED gate (consistency.js → _pdxMixedGate), so
    // a dominant side resolves outright and Mixed is reserved for a record that is
    // genuinely pulling two ways.
    var outcomeToken;
    if (counts.contradicts > 0 || counts.consistent > 0) {
      outcomeToken = _mixedGate(consW, contraW, (counts.consistent || 0) + (counts.contradicts || 0));
      if (outcomeToken === 'no_position') outcomeToken = 'limited';
    }
    else if (counts.mixed > 0) outcomeToken = 'mixed';
    else if (warming) outcomeToken = 'pending';
    else if (items.length) outcomeToken = 'limited';
    else outcomeToken = 'no_stance';

    // THE FORMAL LANE HAS TO EXIST BEFORE THE FLOORS ARE EVEN WORTH CHECKING.
    // See the long note over formalLaneReadable: on an office that casts no floor
    // votes and has no formal row anywhere, the pledge ledger clears both floors
    // on its own and prints a percentage against a record the same page calls
    // empty. This is a veto, not a floor — nothing is loosened, and a lane with
    // any content in it passes straight through unchanged.
    var laneEmpty = !formalLaneReadable(pid, tested, p);
    // …AND THE ACTS IN IT HAVE TO HAVE TESTED SOMETHING. See the note over
    // NO_TESTED_FORMAL_COPY: an exec whose formal lane is full and whose tested
    // items are all pledge ledger publishes nothing either, because the record the
    // percentage would point at never met the words it claims to measure.
    var laneUntested = formalActsTestNothing(pid, tested, p);

    // Rule 4 — fail closed. Both floors must clear before a number exists.
    var publishable = !laneEmpty && !laneUntested && tested.length >= FULL_READ_ITEMS && wN >= FULL_READ_WEIGHT;
    // THE PERCENTAGE IS THE BUCKETS' OWN ARITHMETIC. It used to be the weighted
    // mean of each tested issue's own score (a Backed up issue could score 67 or
    // 86, a Mixed one 50 or 67) times its tier weight times its evidence depth.
    // That figure was defensible and nobody could check it: /p/trump printed 79%
    // over 23 Backed up · 2 Contradicted · 11 Mixed, and no sum of those counts
    // gives 79. So the number is now a count a reader can redo from the counts
    // printed under it:
    //
    //     pct = round(100 × (Backed up + ½ × Mixed) ÷ issues tested)
    //
    // Backed up counts in full, Contradicted counts zero, Mixed — a record that
    // pointed both ways — counts half. The denominator is the tested set, the
    // same `coverage.tested` the "N of M issues tested" caption prints and the
    // same rows the three result buckets hold. Not enough on file and Record only
    // are not tested and sit outside it. Weight still decides whether a number
    // exists (the floor above) and which way the verdict word reads (the Mixed
    // gate), never what the number is.
    var pct = publishable ? exactTopicPct(tested) : null;
    // A LIMITED RECORD IS NOT A PUBLISHED READ. Same tested set, same formula —
    // directionPct over the same counts — but `pct` and `publishable` above stay
    // exactly what the floors made them, so a surface that was never taught about
    // a small record still prints nothing here. It exists only when the formal
    // lane is readable and tested something (the two vetoes above still apply),
    // at least one item was tested, and the record is not still loading. Nothing
    // tested means nothing to show.
    var limited = (!publishable && !laneEmpty && !laneUntested && !warming && tested.length >= 1)
      ? { pct: exactTopicPct(tested), n: tested.length, weight: wN, label: limitedLabel(tested.length) }
      : null;
    // THE VERDICT WORD FOLLOWS THE PRINTED FIGURE. ≥95% Backed up, 65% to <95%
    // Mixed, <65% Contradicted — so a published read can never print "Backs it
    // up" beside anything under 95%.
    if (pct !== null && typeof window._pdxMatchBand === 'function') {
      outcomeToken = window._pdxMatchBand(pct) || outcomeToken;
    }

    // …and the WORDS fail closed with the number. One tested item saying
    // "consistent" would otherwise render a confident "✓ Backs it up" next to a
    // blank percentage — a verdict resting on exactly the evidence the floor just
    // rejected. Below the floor the read says it is still looking, and the raw
    // outcome stays available as `outcomeToken` for anything that needs it.
    // THE FALLBACK LADDER IS UNTOUCHED, including for an empty formal lane. It is
    // tempting to move that case to `no_record` ("No record yet") — it is the more
    // exact word than `limited` ("Limited record") — and it is not this pass's
    // change to make: the ladder answers for every unpublished read in the
    // product, so relabelling one branch of it moves the verdict word on hundreds
    // of profiles that were never wrong, and the requirement here is about a
    // percentage, a ring and a MIXED RECORD chip. `limited` reaches no verdict and
    // makes no claim of a match, thinCopy() below says exactly which gap this is,
    // and the fallback words are somebody else's pass.
    var token = publishable ? outcomeToken
              : (warming ? 'pending' : (items.length ? 'limited' : 'no_stance'));

    var cs = C();
    var verdict = (cs && cs.VERDICTS && cs.VERDICTS[token]) || null;
    // THE HEADLINE WORD IS THE FIVE-TIER LADDER (window._pdxHeadlineVerdict):
    // ≥85 Backed up · 70–84 Mostly backs it up · 50–69 Mixed record ·
    // 30–49 Mostly contradicts · <30 Says one thing, does another. Only a
    // published read gets a verdict word; `token` stays the three-way bucket so
    // counts and filters are unchanged, and per-issue rows keep their own words.
    if (publishable && pct !== null && verdict && typeof window._pdxHeadlineDescriptor === 'function') {
      verdict = window._pdxHeadlineDescriptor(verdict, pct);
    }

    var out = {
      frame: FRAME,
      pct: pct, token: token, outcomeToken: outcomeToken, verdict: verdict,
      publishable: publishable,
      // Which slice of the formal record this number was taken from. Always present,
      // so no surface has to infer it and none can print a percentage without being
      // able to say what it counts.
      termScope: scopeOf(want),
      items: items, tested: tested, untested: untested,
      counts: counts, tierCounts: tierCounts, tiers: tiers,
      testedWeight: wN,
      pledgeAggregate: pledgeAggregate(p),
      pledgeRemainder: pledgeRemainder(p, trackedPledges),
      // What is missing, stated as data rather than hidden: a reader can see how
      // much of this person's word has an action to test it against, and why the
      // rest does not.
      coverage: {
        word: items.length, scorable: scorable, tested: tested.length, untested: untested.length,
        issueLinked: issueLinked, notIssueLinked: items.length - issueLinked,
        recordDerived: derived, warming: warming
      },
      floors: { items: MIN_TESTED_ITEMS, weight: MIN_TESTED_WEIGHT, evidenceCap: EVIDENCE_CAP }
    };
    // Not enumerable on purpose: the read's serialized shape (what a twin-boot or a
    // JSON copy sees) stays exactly what it was, and only a face that asks for
    // `.limited` by name can print a limited record.
    Object.defineProperty(out, 'limited', { value: limited, enumerable: false, writable: true, configurable: true });
    // Same non-enumerable treatment: { n, label } when a full read rests on 2-3 tested items.
    Object.defineProperty(out, 'few', { value: fewOf(out), enumerable: false, writable: true, configurable: true });
    return out;
  }

  // One issue's read, for surfaces that already work issue by issue.
  function issueRead(pid, p, issueKey) {
    var all = read(pid, p);
    var hit = null;
    all.items.forEach(function (it) { if (!hit && it.issueKey === issueKey) hit = it; });
    return hit;
  }

  // ── BOTH SCOPES, ONE CALL ──────────────────────────────────────────────────
  // The main read plus — for a figure who is SERVING NOW — the current-term slice of
  // it. Two rules decide whether the slice exists, and both are about not printing a
  // second number that means nothing:
  //
  //   · Not an executive lane → there is no term scope to slice by. A member's
  //     roll-call record is not filtered by term here, so a "current term" read would
  //     be the identical number under a different label: two figures, one fact, and a
  //     reader invited to look for the difference between them.
  //   · Not serving → "current term" is last term. The all-time read already contains
  //     it in full, and labelling history as the live slice is the specific dishonesty
  //     requirement 3 exists to prevent. The slice collapses; the main number, which
  //     is the whole record, is unaffected.
  //
  // `differs` is computed rather than assumed. A sitting president in their first term
  // has an identical all-time and current-term record, and a secondary number sitting
  // under the main one showing the same figure implies a comparison the data does not
  // support. Surfaces use this to decide whether to print the slice as a contrast or
  // as a confirmation — never to hide it, which would leave a reader unable to tell
  // "the same" from "not shown".
  // WHETHER THERE IS A SLICE AT ALL, decided without taking a read. Both rules
  // above are properties of the figure — which lane they are on and whether they
  // are serving — so a surface that only needs to know "is a current-term note
  // true here" can ask without paying for a second scoring pass. `scopedRead`
  // asks the same function, so the strip inside the card and the note in the
  // letterhead cannot come to different conclusions about the same person.
  function sliceApplies(pid) {
    var out = { lane: isExecLane(pid) ? 'exec' : 'record', serving: false, applicable: false, term: null };
    if (out.lane !== 'exec') return out;
    var cs = C();
    try { out.serving = !!(cs && cs.execActions && cs.execActions.serving(pid)); } catch (e) { out.serving = false; }
    if (!out.serving) return out;
    out.applicable = true;
    try { out.term = (cs.execActions.currentTerm && cs.execActions.currentTerm(pid)) || null; } catch (e) { out.term = null; }
    return out;
  }

  function scopedRead(pid, p) {
    var main = read(pid, p, { termScope: 'all_time' });
    var sl = sliceApplies(pid);
    var out = {
      main: main, current: null,
      scope: main.termScope,
      lane: sl.lane,
      serving: sl.serving, applicable: sl.applicable, term: sl.term, differs: false, delta: null
    };
    if (!out.applicable) return out;
    out.current = read(pid, p, { termScope: 'current_term' });
    var a = main.pct, b = out.current.pct;
    out.differs = (a !== b) || (main.token !== out.current.token) ||
                  (main.tested.length !== out.current.tested.length);
    if (typeof a === 'number' && typeof b === 'number') out.delta = b - a;
    return out;
  }

  // ── ONE TESTED SET, ONE OWNER ──────────────────────────────────────────
  // The letterhead chip and the ⚖️ section report the same finding about the same
  // person, a screen apart. For a while they reported two different SIZES of it:
  // the chip on /p/lee read "84% · 5 of 14 tested" beside the name while the section
  // below it read 72% over 15 of 26. Neither figure was invented — each was a
  // faithful print of a read taken at a different moment, and this ledger grows
  // during a page's life as the roll-call record and the lazy data bundles land.
  // That is exactly what made the pair a lie: a reader cannot see which tick a
  // number came from, and two "tested" counts on one page is a worse defect than
  // the missing denominator the chip was given one for.
  //
  // So the figure is a THING now, and not a habit repeated at each surface.
  // figure() answers, for one pid: the percentage, the tested count, the eligible
  // count, the outcome token, and the one fraction sentence those two integers
  // make. Every surface that publishes the pair prints THAT OBJECT. There is no
  // second place where the two integers are put beside each other, so there is no
  // second place for them to drift.
  //
  // IT IS THE SECTION'S READ, NOT A SECOND ONE. Both scopes come from
  // scopedRead(), which is what the section and the ring already call. The chip
  // used to call read() bare — at whatever term scope the engine happened to be
  // left in, which on the executive lane is a second way for one page to hold two
  // numbers with nothing on screen saying which is which. scopedRead itself is
  // untouched; this stops asking it a different question than the section asks.
  //
  // BOTH HALVES OR NEITHER — that is what `shows` is. A percentage with no set to
  // size it is the grade the denominator was added to stop printing, and a set
  // with no percentage is a count nobody asked for. Where both cannot be said the
  // surface says NOTHING: the chip is absent below the floor, never a smaller
  // secret set with a percentage still sitting on it.
  //
  // NO FLOOR OF ITS OWN AND NO SECOND ARITHMETIC. `pct` is read()'s pct, and it is
  // null below the publication floor — that gate, its two constants and every
  // weight behind them are outside this block and unchanged. Nothing here
  // compares, sums, rounds a score or ranks anybody; the only integers it handles
  // are two it was handed. `stamp` is the four fields joined, so a surface can be
  // asserted to be printing this object rather than a transcription of it that
  // happens to agree today.
  function fractionOf(tested, eligible) {
    var t = (typeof tested === 'number' && isFinite(tested) && tested > 0) ? Math.round(tested) : 0;
    var m = (typeof eligible === 'number' && isFinite(eligible) && eligible > 0) ? Math.round(eligible) : 0;
    // "0 of 0 tested" is worse than no fraction at all, so the empty string is the
    // answer and every caller reads it as "say nothing".
    return (t && m) ? (t + ' of ' + m + ' tested') : '';
  }

  // ── …AND THE OWNER TAKES A READ, NOT ONLY A PID ───────────────────────────
  // The chip and the section were the first two surfaces to print this pair. They
  // were not the only ones: the apparatus lid's own label, the Official Record
  // feed row and the hero's sub-line each spelled "N of M tested" for themselves,
  // out of a `coverage` block they were already holding — four spellings of one
  // sentence in one file, which is four places for it to rot and three places for
  // it to disagree with the section it sits on the same page as.
  //
  // Those three are all HOLDING A READ when they need the fraction, and asking
  // figure() by pid would have made them score a second time to print an object
  // they already have the ingredients for — which is the cost the section's `pre`
  // argument exists to avoid. So the assembly moved down one rung: figureOf() is
  // the object, built from whichever read the caller is publishing, and figure()
  // is the same call for a caller that has only a pid and needs scopedRead() to
  // get there first.
  //
  // ONE PLACE STILL, WHICH IS THE ENTIRE POINT. The two integers are put beside
  // each other here and nowhere else; `shows` is decided here and nowhere else;
  // the stamp is joined here and nowhere else. Nothing below computes, gates or
  // rounds anything — every face prints this object, so "the lid, the feed row,
  // the sub-line, the chip and the section agree" is a property of construction
  // rather than a habit five surfaces have to keep.
  //
  // TWO GATES, BECAUSE TWO KINDS OF SURFACE PUBLISH THIS OBJECT.
  // `shows` is "both halves or neither", and it is the whole rule for a surface
  // that sits beside the set it is describing: the letterhead chip and the ⚖️
  // section print what is tested so far, next to the ledger that says so, and
  // repaint in place as it grows. That is the person file's contract and it is
  // unchanged.
  //
  // `ready` adds one more clause for a surface where the reader has no ledger to
  // check the figure against and no way to tell one tick from another. The
  // homepage record card is that surface: it painted Mike Lee at 88% over five
  // tested and then settled to 72% over fifteen, because `pct` clears the
  // publication floor while the roll-call record is still arriving — two numbers
  // on one card, and the reader carries the wrong one to the file. So a card with
  // no set on screen publishes only a figure whose ledger has stopped growing
  // under it, and prints no percentage at all until then.
  //
  // NOT A NEW FLOOR AND NOT A SECOND JUDGEMENT. `warming` is read()'s own
  // coverage flag, unmodified, released by briefGaveUp() at the same 6s deadline
  // every other loading sentence in this file is released by — so a request that
  // failed cannot hold a card's figure back forever.
  function figureOf(pid, r, sr) {
    var c = (r && r.coverage) || {};
    var pct = (r && typeof r.pct === 'number') ? r.pct : null;
    var tested = (typeof c.tested === 'number') ? c.tested : 0;
    var eligible = (typeof c.scorable === 'number') ? c.scorable : 0;
    var fraction = fractionOf(tested, eligible);
    var warming = !!c.warming && !briefGaveUp(String(pid));
    return {
      pid: String(pid), read: r || null, scoped: sr || null,
      pct: pct, tested: tested, eligible: eligible,
      token: (r && r.token) || null, verdict: (r && r.verdict) || null,
      fraction: fraction,
      // The small-record result, for the faces that print it with its label.
      // `shows` and `ready` below are untouched, so a face that does not know
      // about it keeps failing closed.
      limited: (pct === null && r && r.limited) ? r.limited : null,
      shows: pct !== null && !!fraction,
      warming: warming,
      ready: pct !== null && !!fraction && !warming,
      stamp: [(pct === null ? '' : pct), tested, eligible, ((r && r.token) || '')].join('|')
    };
  }

  // A CALLER WITH ONLY A PID GETS THE SAME LEDGER. The homepage card holds no
  // person record — it carries a pid and a name from its own seed list — and
  // scoring a pid with `p` left undefined drops every tracked pledge off the
  // ledger, which is a different tested set, and therefore a different fraction,
  // than the letterhead prints for the same person. briefPerson() is the engine's
  // own resolver for exactly that ("use what I was handed, else the roster"), so
  // the two surfaces score the same word. It resolves into `p`, above the read,
  // because the read this owner takes is the term-scoped one the ring and the ⚖️
  // section take — never a bare read() at whatever scope the engine was left in.
  function figure(pid, p, pre) {
    // `pre` is an already-taken scopedRead, so the section does not pay for a
    // second scoring pass to print the object it is already holding.
    p = briefPerson(pid, p);
    var sr = pre || scopedRead(pid, p);
    return figureOf(pid, (sr && sr.main) || null, sr);
  }

  // ── …AND ONE REPAINT CONTRACT, SO THE TWO CANNOT BE DIFFERENT AGES ────────
  // Two surfaces printing one object still drift if they hear about the arrival at
  // different times. The chip listened for 'pdx-consistency-warm' and nothing
  // else, tested `detail.pid` strictly, and unbound itself the first time its host
  // was not in the document — three ways to go deaf, all three of which the ring
  // stopped having when bindHero was written. The section's own repaint had the
  // same three. So the ring's contract is now the ONLY contract, reused by
  // reference rather than copied:
  //   · every event in HERO_REPAINT, which is where the arrivals are argued
  //   · evForPid, so an aliased pid is not dropped on exactly the members whose
  //     record was hardest to find
  //   · a `seen` guard, because a mount armed beside a template string the caller
  //     is still assembling can be asked before its host exists, and unbinding
  //     there is permanent deafness on the file that needed the repaint most
  //   · one reconciling paint on the next tick, because the record can already be
  //     in memory and the event that would have repainted us was dispatched to
  //     nobody
  // HERO_REPAINT is read at arm time rather than copied at load time, so there is
  // one list and no chance of a second one drifting from it.
  function figureEvents() {
    return (typeof HERO_REPAINT !== 'undefined' && HERO_REPAINT && HERO_REPAINT.length)
      ? HERO_REPAINT : ['pdx-consistency-warm'];
  }

  function armFigureRepaint(find, pid, paint) {
    if (!window.addEventListener) return;
    var evs = figureEvents();
    var seen = false;
    var handler = function (ev) {
      var host = null;
      try { host = find(); } catch (e) { host = null; }
      if (!host) {
        if (seen) evs.forEach(function (n) { window.removeEventListener(n, handler); });
        return;
      }
      seen = true;
      if (!evForPid(ev, pid)) return;
      try { paint(host); } catch (e) {}
    };
    evs.forEach(function (n) { window.addEventListener(n, handler); });
    try { setTimeout(function () { handler(null); }, 0); } catch (e) {}
  }

  // ── CONNECTING THE DOTS ────────────────────────────────────────────────────
  // The actual thread, per issue: what they SAID → the formal ACTIONS on that
  // issue, named → the OUTCOME. Sorted so a reader meets the most consequential
  // rows first: tested before untested, contradictions before agreement (a gap is
  // the thing worth a reader's next tap), then by weight.
  function dots(pid, p, opts) {
    opts = opts || {};
    var limit = opts.limit || 3;
    var r = read(pid, p);
    var rank = { contradicts: 0, mixed: 1, consistent: 2, limited: 3 };
    var rows = r.items.filter(function (it) { return it.test && it.test.state === 'tested'; });
    rows.sort(function (a, b) {
      var ra = rank[a.test.token], rb = rank[b.test.token];
      if (ra !== rb) return ra - rb;
      if (b.appliedWeight !== a.appliedWeight) return b.appliedWeight - a.appliedWeight;
      return a.seq - b.seq;
    });
    return rows.slice(0, limit).map(function (it) {
      return {
        item: it,
        tier: (it.tier !== 'pledge' && TIERS[it.tier]) || TIERS.position, // display only: the pledge tracker is retired
        issueKey: it.issueKey,
        title: it.label,
        word: it.text || '',
        sources: it.sources || [],
        actions: namedActions(pid, it),
        outcome: it.test,
        verdict: (C() && C().VERDICTS && C().VERDICTS[it.test.token]) || null
      };
    });
  }

  // The formal actions behind one word item, NAMED — "H.R. 22 · On Motion to
  // Recommit · Voted Yea" — rather than a bare count. A pledge resolved in the
  // ledger has its own sourced outcome instead of a roll call, and says so.
  function namedActions(pid, it) {
    // A tracked pledge that carries its issue's formal-record verdict (the issue
    // had no other statement to carry it) is explained by the formal acts, like
    // any other tested issue — not by its ledger resolution, which is not what
    // was scored.
    if (it.kind === 'pledge-tracked' && !(it.test && it.test.issueRow)) {
      return [{ text: it.resolution === 'kept' ? 'Resolved in the pledge ledger as kept, against its own sources.'
                                               : 'Resolved in the pledge ledger as broken, against its own sources.',
                kind: 'ledger' }];
    }
    if (!it.issueKey) return [];
    // The ✒️ executive lane's "did" is a document, not a roll call — so it names the
    // order or law and where that document stands today. Delegated to consistency.js,
    // which owns the lane, so this file has one way of asking and no copy of the
    // vocabulary to drift from.
    if (it.test && it.test.basis === 'exec-actions') {
      var csx = C();
      var ex = csx && csx.execActions;
      if (!ex || typeof ex.proofLines !== 'function') return [];
      try { return ex.proofLines(pid, it.issueKey, 2) || []; } catch (e) { return []; }
    }
    var items = null;
    // A Locker claim matched to a formal record names the acts it was matched to.
    if (it.kind === 'position-verified' && it.formalMatch && Array.isArray(it.formalMatch.records)) {
      items = it.formalMatch.records;
    } else {
      try {
        items = (typeof window._pdxRecordIssueItems === 'function') ? window._pdxRecordIssueItems(pid, it.issueKey) : null;
      } catch (e) { items = null; }
    }
    if (!items || !items.length) return [];
    var cs = C();
    var proof = (cs && cs.proof && typeof cs.proof.proofText === 'function') ? cs.proof.proofText : null;
    var out = [];
    for (var i = 0; i < items.length && out.length < 2; i++) {
      var t = proof ? proof(items[i]) : (items[i] && (items[i].billLabel || items[i].question || ''));
      if (t) out.push({ text: t, kind: 'vote' });
    }
    return out;
  }

  // ═════════════════════════════════════════════════════════════════════════
  // RENDERERS
  // ═════════════════════════════════════════════════════════════════════════

  // The tag a pipeline-sourced position carries on every Word vs Action row: it
  // counts like a curated position, and it says it was read automatically.
  var PIPELINE_TAG = 'Pipeline-sourced';
  var PIPELINE_TAG_TITLE = 'Promoted automatically from Evidence Locker items (one high-confidence item, or three weaker ones, on the same side), not a hand-curated card. Counted like any documented position.';
  function pipelineTagHtml() {
    return ' <span class="pdxwa-pipeline-tag" data-pdx-stance-source="pipeline" title="' + esc(PIPELINE_TAG_TITLE) + '" ' +
      'style="display:inline-block;margin-left:0.35rem;padding:0 0.35rem;border:1px dashed rgba(159,180,212,0.6);' +
      'border-radius:0.6rem;font-size:0.62rem;font-weight:700;color:#9fb4d4;vertical-align:1px;">⚙︎ ' + esc(PIPELINE_TAG) + '</span>';
  }

  function tierRowHtml(t, bucket) {
    var def = TIERS[t];
    var have = bucket && bucket.total ? bucket.total : 0;
    var got = bucket && bucket.tested ? bucket.tested : 0;
    // The denominator is the SCORABLE count, not the raw count. Showing "6/30
    // tested" when 22 of the 30 are record-derived reads as poor coverage of a
    // full set, when in fact the tested share of what CAN be tested is 6 of 8.
    // The untestable ones are named on their own, right after.
    var can = bucket && bucket.scorable ? bucket.scorable : 0;
    var off = have - can;
    var n;
    if (!have) n = 'none on file';
    else if (!can) n = '<span class="pdxwa-tier-agg">' + have + ' on file, none testable</span>';
    else n = got + '<span class="pdxwa-tier-of">/' + can + ' tested' +
             (off ? '<br>+' + off + ' not testable' : '') + '</span>';

    return '' +
      '<li class="pdxwa-tier pdxwa-tier-' + t + (have ? '' : ' pdxwa-tier-empty') + '">' +
        '<span class="pdxwa-tier-ico" aria-hidden="true">' + def.ico + '</span>' +
        '<span class="pdxwa-tier-main">' +
          '<span class="pdxwa-tier-name">' + esc(def.label) + '<span class="pdxwa-tier-w">' + esc(def.counts) + '</span></span>' +
          '<span class="pdxwa-tier-gloss">' + esc(def.gloss) + '</span>' +
        '</span>' +
        '<span class="pdxwa-tier-n">' + n + '</span>' +
      '</li>';
  }

  // ── The basis: one line visible, the table one tap away ────────────────────
  // The percentage above is the read. What the percentage is MADE of — three tier
  // rows with their glosses and their tested/not-testable arithmetic, then a
  // coverage sentence carrying up to three clauses — is the working. Both used to
  // sit between the number and the first issue row, which is the worst place on
  // the card for them: a reader travelling from the verdict to the evidence had to
  // cross two dense blocks that answer a question they had not asked yet.
  //
  // So the working folds, and what stays is the one line that is genuinely
  // scannable: how many of each kind of statement went in. The tested count moves
  // to the lid label, where it doubles as the promise of what opening will show.
  // Neither number is recomputed here — both are read straight off the same `r`
  // the table itself renders from, so the digest cannot disagree with the detail
  // it hides.
  // THE PLEDGE TRACKER IS RETIRED (December 2026). The basis table folds any
  // scored pledge-tier item into Positions. Display only; r.tiers is untouched.
  var SHOWN_TIERS = ['position', 'branding'];
  function _shownBucket(t, r) {
    var b = r.tiers[t] || {};
    if (t !== 'position') return b;
    var g = r.tiers.pledge || {};
    return { total: (b.total || 0) + (g.scorable || 0), scorable: (b.scorable || 0) + (g.scorable || 0), tested: (b.tested || 0) + (g.tested || 0) };
  }
  function _basisCount(t, r) {
    var b = _shownBucket(t, r);
    return (b && b.total) || 0;
  }
  // Plural nouns for the digest. 'branding' is called Branding in the tier table,
  // where the weight column explains what that means; on a bare one-liner with no
  // such column "signature issues" is the phrase that survives without it.
  var BASIS_NOUN = { position: 'position', branding: 'signature issue' };
  function basisHtml(r) {
    var digest = SHOWN_TIERS.map(function (t) {
      var n = _basisCount(t, r);
      return { t: t, n: n };
    }).filter(function (x) { return x.n > 0; });

    var digestHtml = digest.length
      ? '<div class="pdxwa-basis-d">' + digest.map(function (x) {
          return '<span class="pdxwa-basis-i">' +
              '<span class="pdxwa-basis-ico" aria-hidden="true">' + TIERS[x.t].ico + '</span>' +
              '<span class="pdxwa-basis-n">' + x.n + '</span> ' +
              esc(BASIS_NOUN[x.t] + (x.n === 1 ? '' : 's')) +
            '</span>';
        }).join('') + '</div>'
      // Nothing on file in any tier. The tier table still renders (three empty
      // rows saying so), but a digest of three zeroes is furniture, not a summary.
      : '';

    // NO LID OF ITS OWN ANY MORE. The basis used to carry a `wa-basis` sentinel and
    // fold itself, which was right when it was one of three separate disclosures
    // stacked between the shape graph and the tree. All three now sit inside ONE
    // control (see apparatusHtml), and applyLids() refuses to fold any region
    // holding another PDXSP sentinel — a nested marker here would silently unfold
    // the whole apparatus and put the tier table back in the default read path.
    // The tested count it used to carry in its label moved to that outer label.
    return '<div class="pdxwa-basis">' +
        '<div class="pdxwa-basis-h">What this score is built from</div>' +
        digestHtml +
        '<ul class="pdxwa-tiers">' + SHOWN_TIERS.map(function (t) { return tierRowHtml(t, _shownBucket(t, r)); }).join('') + '</ul>' +
        '<div class="pdxwa-cov">' +
          '<span class="pdxwa-cov-n">' + r.coverage.tested + ' of ' + r.coverage.scorable + '</span> testable stated issue' +
          (r.coverage.scorable === 1 ? '' : 's') + ' have a formal-record verdict behind them' +
          (r.coverage.recordDerived
            ? ' · ' + r.coverage.recordDerived + ' more position' + (r.coverage.recordDerived === 1 ? '' : 's') +
              ' on file came from the record itself, so ' + (r.coverage.recordDerived === 1 ? 'it cannot' : 'they cannot') + ' test it'
            : '') +
          (r.coverage.notIssueLinked
            ? ' · ' + r.coverage.notIssueLinked + ' not yet tied to an issue'
            : '') +
          '.' +
        '</div>' +
      '</div>';
  }

  // The line under a limited-record number. Plain words: how many items, what it is
  // (an early read), and what it is not (a full grade).
  function limitedCopy(lim, name) {
    return 'Only ' + lim.n + ' tested item' + (lim.n === 1 ? ' is' : 's are') + ' on the record so far, so this is an early read for ' +
      name + ', not a full grade. It updates as more of the record is added.';
  }

  // The honest empty / thin state. It says which of the two things is missing —
  // word or action — because those are different gaps with different fixes, and a
  // single "no data" message hides which one a reader is looking at.
  function thinCopy(r, name, pid, p) {
    var c = r.coverage;
    if (!c.word) {
      return 'No documented position or signature issue is on file for ' + name + ' yet, so there is nothing to test a vote against. ' +
             'Word is added only as it is sourced — never inferred from how they voted.';
    }
    if (c.warming) return 'Checking ' + name + '’s formal record against ' + c.scorable + ' testable stated issue' + (c.scorable === 1 ? '' : 's') + '…';
    // AFTER the warming branch, never before it: a lane still being fetched is not
    // an empty one. See formalLaneReadable — this is the office with no formal
    // record on file, not the person with a thin one, and the two are different
    // gaps with different fixes.
    if (noFormalLane(pid, r, p)) return NO_FORMAL_LANE_COPY;
    if (untestedFormalLane(pid, r, p)) return NO_TESTED_FORMAL_COPY;
    if (!c.scorable) {
      return 'All ' + c.word + ' position' + (c.word === 1 ? '' : 's') + ' on file for ' + name + ' ' + (c.word === 1 ? 'was' : 'were') +
             ' written up from the formal record itself, so ' + (c.word === 1 ? 'it' : 'they') + ' cannot test it. ' +
             'This read needs something ' + name + ' said independently — a quote, an interview, a platform position.';
    }
    if (!c.tested) {
      return c.scorable + ' testable stated issue' + (c.scorable === 1 ? '' : 's') + ', and no formal action on record to test ' +
             (c.scorable === 1 ? 'it' : 'any of them') + ' against yet. That is a gap in the record, not a mark against ' + name + '.';
    }
    return 'Only ' + c.tested + ' of ' + c.scorable + ' testable stated issue' + (c.scorable === 1 ? '' : 's') + ' has a formal-record verdict so far — ' +
           'below the ' + FULL_READ_ITEMS + '-item floor this read needs before it publishes a percentage. ' +
           'The tested items are shown below; the number waits until the record is deep enough to carry it.';
  }

  // ── WHAT THE PERCENTAGE MEANS, AND WHAT IT DOES NOT CLAIM ──────────────────
  // Two sentences, full width, directly under the number they qualify. It is
  // deliberately NOT inside the drawer with the rest of the method: a reader who
  // never opens a drawer is exactly the reader who over-reads a large green
  // figure, and the sentence that stops them has to be on the same screen as the
  // figure. It renders only where a percentage rendered — below the floors there
  // is no number to over-read, and thinCopy already says what is missing.
  function meansHtml(hasPct) {
    if (!hasPct) return '';
    return '' +
      '<p class="pdxwa-means" data-pdxwa-tip-host="1">' +
        '<button type="button" class="pdxwa-tip-btn" data-pdxwa-tip="means" aria-expanded="false">' +
          '<span class="pdxwa-means-k">What this measures</span>' +
          '<span class="pdxwa-tip-ico" aria-hidden="true">ⓘ</span>' +
        '</button>' +
        '<span class="pdxwa-means-v pdxwa-tip-pop" role="tooltip">' + esc(FRAME.means) +
          '<span class="pdxwa-means-not">' + esc(FRAME.notClaim) + '</span>' +
        '</span>' +
      '</p>';
  }

  // Whether this figure's "did" side is the ✒️ executive record rather than roll
  // calls. Asked of consistency.js, which owns the office gate, so this file never
  // keeps a second list of who is a president. Guarded: a page that loads
  // word-action.js without the executive lane simply reads as congressional.
  function isExecLane(pid) {
    try {
      var cs = C();
      return !!(cs && cs.execActions && typeof cs.execActions.eligible === 'function' && cs.execActions.eligible(pid));
    } catch (e) { return false; }
  }

  // The explainer, in the vocabulary of the lane that produced the number. The
  // arithmetic is identical for a president and a member — same weights, same
  // floors, same circularity rule — so only the nouns and the worked example
  // change. Getting this wrong is not cosmetic: a reader on a president's profile
  // was being told the score came from roll-call votes, which is the one thing a
  // president has none of, and the "cannot be its own test" paragraph is the whole
  // reason 7 of Trump's pairs are held as coverage. An explanation that describes
  // the wrong lane cannot be checked by the reader against what they can see.
  function methodHtml(r, pid) {
    var ex = isExecLane(pid);
    // WHICH RECORD THE NUMBER IS OVER. On the executive lane this is a real choice
    // — a president has more than one term of formal actions on file — and the
    // choice used to be made silently, in favour of the term now being served. It
    // is stated here, in the same drawer that states every other rule, because a
    // percentage whose scope is unstated is a percentage a reader cannot check.
    // The wording matches the card: "the whole record, every term" is the phrase
    // the slice above uses too, so a reader who opens this drawer to check the
    // strip they just read meets the same sentence rather than a second theory.
    var scopeP = ex
      ? '<p><b>The record counted</b> is the whole one: every formal action on file, across every term in ' +
        'office. A president who signed something in one term and undid it in the next has both on this ' +
        'card, and the number weighs both. For someone serving now, the term being served is also shown on ' +
        'its own, just under the score — the same word, tested against that one term’s actions. It is part of ' +
        'the whole record, not a rival to it, and the two can read differently because the whole record has ' +
        'more action behind it to test the same word against.</p>'
      : '';
    // NOT A <details> ANY MORE. The method prose was the third of three separate
    // disclosures a reader had to get past — or decide to ignore — before the issue
    // tree. It is now inside the one apparatus control, and a fold inside a fold is
    // a second tap for the reader who has already said yes once. The class name is
    // kept because gaps.js aims its "How this is counted" row at it.
    return '' +
      '<div class="pdxwa-method">' +
        '<div class="pdxwa-method-h">How this is counted</div>' +
        '<div class="pdxwa-method-body">' +
          '<p><b>Word</b> counts the same wherever it comes from. Every stated position and campaign issue counts the same, ' +
            'and a stance phrased as a promise counts no more than one phrased as support.' +
            (ex ? '' : ' On the record side, each separate idea in a bill is mapped to its topic and counts 1, ' +
              'so one bill can count more than once on the same topic.') + '</p>' +
          '<p><b>Action</b> is the Official Record only — ' +
            (ex ? 'the laws they signed or vetoed, the executive orders and the formal directives on file. '
                : 'roll-call votes, sponsorships and formal acts. ') +
            'Interviews, news coverage and social posts are never counted as action in this percentage; they are word, or they are public-record context — and the public record decides an issue below only where no formal action exists to test it.</p>' +
          '<p><b>A position cannot be its own test.</b> Many of our position write-ups are drawn from the formal record — ' +
            (ex ? '“Signed Executive Order 14156”, cited to the Federal Register. Scoring that against the same order would return 100% for '
                : '“Voted no on H.R. 8”, cited to the House Clerk. Scoring that against the same roll call would return 100% for ') +
            'everyone and mean nothing, so those items are listed as positions and left out of the number. Only word with ' +
            'something of their own in it — a quotation, a stated view, a platform or campaign claim — is tested.</p>' +
          '<p><b>The percentage</b> is the average of each tested issue&#39;s own alignment score, with every tested issue counting equally. ' +
            'Each score is labelled on the five-tier ladder: 85–100% Backed up, 70–84% Mostly backs it up, 50–69% Mixed record, 30–49% Mostly contradicts, 0–29% Says one thing, does another. Not enough on file and Record only are not tested and are left out. ' +
            'How much each item counts decides whether the read counts as a full read, not what the number is. A full read needs at least ' +
            FULL_READ_ITEMS + ' tested items. A full read that rests on only 2 or 3 tested items says so: “Based on only N tested items.”' +
            ' With fewer than ' + FULL_READ_ITEMS + ' tested items, the same math still runs on whatever is on the record, and the result is shown as a <b>Limited record</b> with the exact number of items it rests on and no verdict word. With nothing tested, there is no number at all. Untested positions are excluded ' +
            'from the number and reported as coverage instead — they are not counted against anyone.</p>' +
          '<p><b>Nothing is inferred.</b> An issue with ' + (ex ? 'actions' : 'votes') + ' but no documented word produces no item, and an item counts as ' +
            'going against their word only when the Official Record’s own verdict for that issue says so.</p>' +
          // THE NON-CLAIM, AT LENGTH. The card states it in one line; this is the
          // same statement with the reasoning attached, because "not an outcome
          // score" is the kind of sentence a reader believes only once they can see
          // WHY the two come apart. The two examples are the two directions the
          // mistake runs in: a matched action that did not survive, and a matched
          // action nobody thinks worked.
          '<p><b>What this is not.</b> It is a direction match and nothing more. It does not say a policy was ' +
            'popular, that it achieved what it set out to, or that it is still standing today — ' +
            (ex ? 'an order can be signed exactly as promised and struck down the month after, and the direction it pointed in does not change either way. '
                : 'a position can be backed exactly as stated and go nowhere afterwards, and the direction it pointed in does not change either way. ') +
            (ex ? 'Where the standing of a supporting action is contested — blocked, struck down, overridden, rescinded or under an unresolved challenge — that issue’s row says so beside its verdict rather than in place of it, both in this score’s index and on 🌳 All Issues by Topic. '
                : '') +
            'A record that reads as one long agreement is a fact about the record, not a grade for it: the ' +
            'issue-by-issue composition under this read is there so the shape behind the average is visible.</p>' +
          scopeP +
        '</div>' +
      '</div>';
  }

  // ── WHAT WE DO NOT HAVE YET ────────────────────────────────────────────────
  // The coverage sentence above says how much of the word has an action behind
  // it. This is the other half of the same honesty: the specific holes in OUR
  // documentation, named, with one clean way for a reader to hand us a lead.
  // Delegated entirely to gaps.js — this module owns the read, not the ask — and
  // fully guarded, because the panel must render identically if gaps.js is
  // absent. `r` is passed through so the gap list never recomputes the read.
  function gapsHtml(pid, p, r) {
    try {
      if (window.PDXGaps && typeof window.PDXGaps.panelHtml === 'function') {
        return window.PDXGaps.panelHtml(pid, p, r) || '';
      }
    } catch (e) {}
    return '';
  }

  // ── ONE CONTROL FOR THE WHOLE APPARATUS ────────────────────────────────────
  // ⚖️ Word vs Action is the last thing between a reader and 🌳 All Issues by
  // Topic, and on a dense profile most of its height was never the score: it was
  // the machinery behind the score. The basis table, the sharpest-first sample
  // rows, the coverage ask, the feed map and the method essay are all real and all
  // stay — but they answer questions a reader asks AFTER the figure, not before
  // the issue list, and each of them used to arrive as its own disclosure. Three
  // separate folds stacked in a row read as a wall whether or not any of them is
  // open.
  //
  // So they collapse into ONE lid. What is above it is the score argument — the
  // figure, the tally, what it measures, the term slice, the shape graph and the
  // sentence that explains the shape. What is below it is the tree.
  //
  // NOT DEFERRED, deliberately, and this is the one place the cost is worth
  // naming. A deferred lid unmounts its body, and three things inside this one
  // need to exist as DOM from first paint: gaps.js hydrates its lead rows and
  // hands its own rows to the thread observer on render, its "How this is counted"
  // row resolves .pdxwa-method by query, and the feed rows are jump targets. The
  // index above it IS deferred, because it is 80% of the section's markup and
  // nothing reaches into it except a bucket tap that can mount it first.
  function apparatusHtml(pid, p, r, lead) {
    try {
      // `lead` is the shape behind the average (bar, counts, notes). It rides in
      // this one closed lid so the default read is the score and its five counts,
      // and everything that explains how the score came about sits behind a single
      // control. Same markup, same ids; only the fold around it changed.
      var inner = (lead || '') + basisHtml(r) + topRowsHtml(pid) + gapsHtml(pid, p, r) +
                  feedsHtml(pid, p, r) + methodHtml(r, pid);
      if (!inner) return '';
      // Numbers and ASCII only: the sentinel is parsed out of an HTML comment by
      // applyLids(), which escapes the label when it emits it. The tested count is
      // the one the basis lid used to carry in its own label — it is the honest
      // promise of what opening this shows, and it is the reason the control is
      // worth a tap.
      // …AND IT IS THE SECTION'S FRACTION, NOT A SECOND SPELLING OF IT. This label
      // sits inside the ⚖️ section, a screen below the number block it is sizing,
      // and it built the pair itself out of the same coverage block — so it agreed
      // with the section only for as long as nobody edited one of the two. It
      // prints the owner's object now, off the read the section already handed
      // this builder, which costs no second scoring pass. Where the set cannot be
      // said the CLAUSE goes rather than the label: "0 of 0 tested" on a control a
      // reader has to tap is the promise the fraction exists to keep, broken.
      var lidFig = figureOf(pid, r);
      var label = 'How we scored this · the shape, basis, method and sources' +
        (lidFig.fraction ? ' · ' + lidFig.fraction : '');
      return '<div class="pdxwa-how">' +
          '<!--PDXSP:lid id="wa-how" label="' + label + '"-->' + inner + '<!--PDXSP:/lid-->' +
        '</div>';
    } catch (e) { return ''; }
  }

  // ── THE SCORE'S OWN INDEX, BEHIND ONE CONTROL ──────────────────────────────
  // The tabbed index below used to be the largest single thing on a profile — on a
  // dense record it is four fifths of this section's markup — and it browses the
  // same person × issue population the tree browses one section later. Two open
  // full issue browsers, one above the other, is the duplication this pass removes:
  // the tree owns browse-all, and the label on this control says so.
  //
  // It is DEMOTED, NOT DELETED, because it answers a question the tree does not:
  // "which issues produced this number, sorted by what the record did to them."
  // The shape graph and the letterhead tally above are navigators INTO it, and
  // those still work — see revealIndex(), which mounts and opens this fold before
  // it selects a bucket.
  //
  // Deferred: nothing outside reaches in by id except that bucket tap, and holding
  // it as a string is the difference between a hundred thousand characters of DOM
  // before the tree and twenty.
  function indexLidHtml(pid) {
    try {
      var oc = outcomesHtml(pid);
      if (!oc) return '';
      var b = outcomeBuckets(pid);
      // TWO COUNTS WHEN THERE ARE TWO POPULATIONS. The lid used to promise "N
      // issues by result" over a total that, since Phase 4, can contain rows with
      // no result at all — opening the fold on a record-only member would have
      // shown eighteen issues under a label that said all eighteen had been
      // judged. The word count keeps the old clause and the old number; the
      // formal count gets its own, and only appears when it is non-zero.
      var w = (b && b.word) || 0, fm = (b && b.formal) || 0;
      var label = 'Issues in this score · ' + w + ' issue' + (w === 1 ? '' : 's') +
        ' by result' + (fm ? ' · ' + fm + ' on the formal record only' : '') +
        ' — the full map is All Issues by Topic, below';
      var tipNote = w + ' issue' + (w === 1 ? '' : 's') + ' scored by result' +
        (fm ? ' and ' + fm + ' on the formal record only' : '') +
        '. The full topic map is in All Issues by Topic below.';
      return '<div class="pdxwa-idxlid pdxwa-idxlid-compact">' +
          '<div class="pdxwa-idxlid-bar">' +
            '<div class="pdxwa-idxlid-lidwrap">' +
              '<!--PDXSP:lid id="' + LID_INDEX_KEY + '" label="' + label + '" defer-->' +
              oc +
              '<!--PDXSP:/lid-->' +
            '</div>' +
            '<span class="pdxwa-tip-host pdxwa-idxlid-tip">' +
              '<button type="button" class="pdxwa-tip-btn pdxwa-tip-btn-icon" data-pdxwa-tip="idxlid" aria-expanded="false" aria-label="About Issues in this score">' +
                '<span class="pdxwa-tip-ico" aria-hidden="true">ⓘ</span>' +
              '</button>' +
              '<span class="pdxwa-tip-pop" role="tooltip">' + esc(tipNote) + '</span>' +
            '</span>' +
          '</div>' +
        '</div>';
    } catch (e) { return ''; }
  }

  // ── WHAT FEEDS THIS SCORE ──────────────────────────────────────────────────
  // The profile used to read as four independent score widgets that happened to
  // share a page: a promise percentage, a Word vs Action percentage, an Official
  // Record percentage and a Say-vs-Do integrity percentage. Nothing on screen
  // said how they related, so a reader had to guess which one was "the" number.
  // This panel is that missing sentence, made navigable: every layer is named,
  // told what it contributes, counted, and linked. Word tiers feed the number and
  // the Official Record is the test. Say-vs-Do is not listed here because it is
  // no longer anywhere to link TO — it was merged into the issue rows in this
  // same section, and a feed row pointing at the card the reader is already
  // reading is not a feed, it is a loop.
  function jumpAttr(target) {
    var t = String(target).replace(/[^A-Za-z0-9_-]/g, '');
    return ' onclick="event.stopPropagation();if(window._pdxNavJump){window._pdxNavJump(\'' + t + '\');}' +
           'else{var e=document.getElementById(\'' + t + '\');if(e&&e.scrollIntoView)e.scrollIntoView({behavior:\'smooth\',block:\'start\'});}"';
  }

  function feedRowHtml(row) {
    return '' +
      '<li class="pdxwa-feed-li">' +
        '<button type="button" class="pdxwa-feed' + (row.counted ? '' : ' pdxwa-feed-ctx') + '"' + jumpAttr(row.target) +
          ' aria-label="' + esc(row.name + ' — ' + row.role) + '">' +
          '<span class="pdxwa-feed-ico" aria-hidden="true">' + row.ico + '</span>' +
          '<span class="pdxwa-feed-main">' +
            '<span class="pdxwa-feed-name">' + esc(row.name) + '</span>' +
            '<span class="pdxwa-feed-role">' + esc(row.role) + '</span>' +
          '</span>' +
          '<span class="pdxwa-feed-n">' + esc(row.n) + '<span class="pdxwa-feed-go" aria-hidden="true">→</span></span>' +
        '</button>' +
      '</li>';
  }

  function feedsHtml(pid, p, r) {
    try {
      r = r || read(pid, p);
      // Nothing said on file: there is no score for anything to feed, so the panel
      // says nothing rather than listing an Official Record row reading "0 of 0".
      if (!r || !r.coverage || !r.coverage.word) return '';
      var t = r.tiers, c = r.coverage;
      var rows = [];
      if (t.position && t.position.total) {
        rows.push({ ico: TIERS.position.ico, name: 'Stated positions', target: 'pdxsec-stated', counted: true,
          role: 'Sourced positions — counted when they said it independently',
          n: t.position.scorable + ' of ' + t.position.total + ' testable' });
      }
      if (t.branding && t.branding.total) {
        rows.push({ ico: TIERS.branding.ico, name: 'Signature issues', target: 'pdxsec-positions', counted: true,
          role: 'Issues they campaign on — counts the same as every other item',
          n: t.branding.total + ' on file' });
      }
      rows.push({ ico: '🏛️', name: 'Official Record', target: 'pdxsec-official-record', counted: true,
        role: isExecLane(pid)
          ? 'The test — laws signed or vetoed, orders and directives, judged issue by issue'
          : 'The test — roll-call votes and formal acts, judged issue by issue',
        // The same fraction the number block above and the lid below print, from
        // the same owner, off the read this panel is already holding. It said the
        // pair in its own hand until now — the row that names the test, disagreeing
        // with the figure it is the test for, is the drift this pass ends.
        n: figureOf(pid, r).fraction });
      // THE "🧾 SAY-VS-DO RECEIPTS → #pdxsec-saydo" ROW IS GONE. It pointed at a
      // section that no longer exists: the public record is an input to the issue rows
      // in THIS section now (PDXConsistency.issueRow resolves it), not a feed sitting
      // somewhere else on the page. A feed row whose destination is the card the
      // reader is already looking at is not a feed, it is a loop.
      // The receipt layer, named as a feed rather than left to look like a
      // separate vault. It is context, not arithmetic: the Locker documents the
      // word and the actions above, and changes no number on this card. The count
      // is read back through the Locker's own accessor so it always matches what
      // the filtered library actually contains, and the row is dropped entirely
      // while that library is still loading rather than guessing at a figure.
      try {
        var lockN = (typeof window._pdxLockerItemCount === 'function') ? window._pdxLockerItemCount(pid) : 0;
        if (lockN) {
          rows.push({ ico: '📂', name: 'Evidence Locker', target: 'pdxsec-evidence', counted: false,
            role: 'The receipts behind the word and the record — documents, clips and citations',
            n: lockN + ' item' + (lockN === 1 ? '' : 's') });
        }
      } catch (e) {}
      // Where these same issues get argued out in public. Also context: a
      // Spotlight can put a vote in its setting, but it never tests a statement,
      // so it is listed and never counted.
      try {
        var slN = (window.PDXSpotlight && typeof window.PDXSpotlight.forPolitician === 'function')
          ? (window.PDXSpotlight.forPolitician(pid) || []).length : 0;
        if (slN) {
          rows.push({ ico: '🔦', name: 'Issue Spotlights', target: 'spotlight-modal-section', counted: false,
            role: 'The issues these statements land in, argued out in public — context, never a test',
            n: slN + ' featured' });
        }
      } catch (e) {}
      return '' +
        '<div class="pdxwa-feeds">' +
          // NO LID OF ITS OWN ANY MORE. This panel used to fold behind a `wa-feeds`
          // sentinel whose label was its heading. It now sits inside the one
          // apparatus control with the basis and the method, so the heading comes
          // back as a heading — and the sentinel has to go, because applyLids()
          // leaves any region holding a nested PDXSP marker fully open.
          '<h4 class="pdxwa-feeds-h">What feeds this score</h4>' +
          '<ul class="pdxwa-feeds-l">' + rows.map(feedRowHtml).join('') + '</ul>' +
          '<p class="pdxwa-feeds-foot">One score, several layers of evidence. The solid rows are what the ' +
            'percentage is made of; the faded ones are the receipt and context layers that document it and ' +
            'change no number. Each section below shows its own working — counts, verdicts and sources — and ' +
            'this is the only place any of it is pooled into a percentage.</p>' +
        '</div>';
    } catch (e) { return ''; }
  }

  // ── The spine, on the one score's own card ──────────────────────────────────
  // Said → Did → Verdict → Receipts, for the two or three issues that carry the most
  // weight. This card used to state a percentage and then hand the reader a list of
  // section names; the actual content — which issue, what they said, what they did —
  // was several taps away in a different section. The rows below are the same
  // PDXConsistency issue-row unit the Official Record is built from, ranked by the
  // same rankIssueRows() contract, so "top" here means exactly what "first" means
  // there: real tension with real evidence, then well-evidenced agreement. Nothing is
  // recomputed and no number is published — the row's verdict and the row's receipt
  // count are read straight off the unit.
  var TOP_ROWS_MAX = 3;
  // ── The one place this file asks for an issue colour ────────────────────────
  // Every row on this card that names an issue goes through here, so there is one
  // guard, one fallback and one class name rather than three near-copies.
  //
  // The `mapped` flag is the part that matters. styleFor() never fails — an
  // unrecognised key comes back as neutral slate — which means a row that silently
  // stopped resolving looks identical to a row that resolved to slate on purpose,
  // and a whole card of grey rows reads as "the colour system is off" rather than
  // "these are not core issues". Splitting the two lets the CSS paint a resolved
  // row properly and leave an unresolved one alone.
  function issueSkin(key) {
    var IC = window.PDXIssueColors;
    if (!IC || typeof IC.styleFor !== 'function') return { style: '', cls: '', on: false };
    var on = false;
    try { on = (typeof IC.isCore === 'function') ? IC.isCore(key) : !!IC.getIssueColor(key).mapped; } catch (e) { on = false; }
    return { style: IC.styleFor(key), cls: on ? ' pdxwa-ic' : '', on: on };
  }
  // ── THE SAME SKIN, AS ATTRIBUTES ───────────────────────────────────────────
  // One guard, two spellings. The card rows above take the tint as a CLASS, which
  // is what they have always done and what their stylesheet keys off. The brief's
  // pattern rows take it as `[data-ic]` plus the inline properties — the spelling
  // bill-detail.js uses for a letterhead topic chip, and the one every chip surface
  // added since has followed. Both come out of issueSkin(), so a key that resolves
  // for one resolves for the other and the fallback story is identical.
  //
  // WHY NOT A SECOND CLASS ON THE BRIEF ROW. Its opening tag — `<li
  // class="pdxwa-shape-row"` — is matched verbatim by several harnesses that slice
  // rows out of a rendered mount, and a class appended inside that attribute would
  // stop those matches finding a row without failing anything. The tint is a
  // rendering fact ABOUT the row, not a new kind of row, so it rides beside the
  // class rather than inside it.
  //
  // AN UNRESOLVED KEY GETS NOTHING AT ALL, deliberately, for the reason spelled out
  // over issueSkin(): styleFor() never fails, so a row that quietly stopped
  // resolving would carry neutral-slate properties and look exactly like a row that
  // resolved to slate on purpose. No attribute means the row renders precisely as it
  // did before this system existed, and the stylesheet has nothing to hook.
  function issueTintAttr(key) {
    var skin = issueSkin(key);
    if (!skin.on || !skin.style) return '';
    return ' data-ic="on" style="' + skin.style + '"';
  }
  function _laneNoun(row, n) {
    var one = (row.lane === 'exec') ? 'executive action' : 'vote';
    return n + ' ' + one + (n === 1 ? '' : 's');
  }

  // ── ONE RANKED ROW SET, THREE SURFACES ─────────────────────────────────────
  // The composition strip, the top rows and the outcomes block all describe the
  // same set of issues. Each used to fetch and rank it separately, which is three
  // chances for the strip to count an issue the rows below it do not show. Guarded
  // exactly as the callers were: no row model, no block.
  //
  // MEMOIZED — see THE DERIVATION EPOCH in stance-helpers.js. "Three surfaces" is
  // now an undercount: the hero mount, the ledger read, the section, the gateway
  // and the warm repaint all land here, and the sort underneath it is over the
  // full row model. Cached per politician per epoch and handed back by reference —
  // every caller reads the array and none of them writes to it.
  //
  // Two invalidation signals, not one. The epoch covers data arriving underneath
  // the row model. The identity of the two functions that build it covers the row
  // model being supplied from somewhere else entirely — which is what a harness
  // does when it swaps PDXConsistency.issueRows to drive this block with a fixed
  // set of rows. A cache that answered from the previous source would be reporting
  // one politician's index while a different one was asked for.
  //
  // The key carries the engine's active exec term scope for the third: that scope
  // is a setting inside consistency.js read below issueRows(), not an argument to
  // it, so "this politician, this epoch" does not name one answer. The current-term
  // slice of a presidential profile is rendered beside the all-time one.
  var _rrCache = {}, _rrEpoch = 0;
  function scopeKey() {
    try {
      var X = window.PDXConsistency && window.PDXConsistency.execActions;
      return (X && typeof X.scope === 'function' && (X.scope() || {}).key) || '';
    } catch (e) { return ''; }
  }
  function _pdxLensTag() {
    try {
      var VR = window.PDXVotingRecord;
      if (VR && typeof VR.billFocusLens === 'function') return VR.billFocusLens() || 'all';
    } catch (e) {}
    return 'all';
  }
  function rankedRows(pid) {
    var CS = window.PDXConsistency;
    if (!CS || typeof CS.issueRows !== 'function' || typeof CS.rankIssueRows !== 'function') return null;
    var ep = (typeof window.PDXDataEpoch === 'function') ? window.PDXDataEpoch() : 0;
    if (_rrEpoch !== ep) { _rrCache = {}; _rrEpoch = ep; }
    var k = String(pid == null ? '' : pid) + '||' + scopeKey() + '||' + _pdxLensTag();
    var hit = _rrCache[k];
    if (hit && hit.src === CS.issueRows && hit.rank === CS.rankIssueRows) return hit.val;
    var v;
    try { v = CS.rankIssueRows(CS.issueRows(pid)); } catch (e) { return null; }
    // Only a real answer is cached. A null from a module that has not finished
    // loading is a fact about this instant, not about this politician.
    if (v) _rrCache[k] = { src: CS.issueRows, rank: CS.rankIssueRows, val: v };
    return v;
  }

  // ── AXIS B ON THE ROW — where the supporting action STANDS ─────────────────
  // The ✒️ executive lane resolves two independent questions about one document,
  // and this file was printing only the first. Axis A is direction: did the action
  // point the same way as the word? Axis B is standing: is that action in force,
  // blocked, struck down, overridden, rescinded, superseded, expired, or under a
  // challenge nobody has resolved? A row that says "Backed it up" off an order a
  // court enjoined last spring is answering A honestly and saying nothing about B —
  // and a reader who cannot see B reads the row as an unqualified win.
  //
  // The precedence is COPIED FROM exec-record.js's executiveIssue(), deliberately
  // and with the same comment attached to it there: the most contested standing
  // among the actions behind an issue is the one the issue is presented at, so an
  // issue is never shown as settled while one of its orders is enjoined. It is
  // read off the row's own pool rather than recomputed, so this surface cannot
  // disagree with the Executive Enactment Record about where an order stands.
  var STANDING_ORDER = ['struck_down', 'overridden', 'blocked', 'partly_blocked', 'rescinded',
                        'challenged_unverified', 'superseded', 'expired', 'in_force'];
  function rowStanding(r) {
    try {
      if (!r || r.lane !== 'exec') return null;
      var E = window.PDXExecRecord;
      if (!E || !E.STANDING) return null;
      var pool = r.ov && (r.ov.execPool || r.ov.execHeld);
      var items = (pool && pool.items) || [];
      if (!items.length) return null;
      for (var i = 0; i < STANDING_ORDER.length; i++) {
        for (var j = 0; j < items.length; j++) {
          if (items[j].standing === STANDING_ORDER[i]) return E.STANDING[STANDING_ORDER[i]] || null;
        }
      }
    } catch (e) {}
    return null;
  }
  // What the standing means, said once per token so no surface has to paraphrase
  // it. Note what these sentences do NOT say: nothing about direction. Direction is
  // the verdict chip's job and it is already on the row — a standing line that also
  // asserted "the direction matched" would be false on a contradicting row and
  // would be printing the same claim twice on an agreeing one.
  var STANDING_SAY = {
    struck_down:           'A court struck down an action behind this row.',
    overridden:            'Congress overrode an action behind this row.',
    blocked:               'A court has blocked an action behind this row.',
    partly_blocked:        'A court has blocked part of an action behind this row.',
    rescinded:             'An action behind this row was later rescinded.',
    challenged_unverified: 'An action behind this row is under a challenge that is not resolved.',
    superseded:            'A later action has superseded one of the actions behind this row.',
    expired:               'An action behind this row has lapsed or expired.',
    in_force:              'The actions behind this row are on file and in force.'
  };
  // THE PAIRED SIGNAL, IN ONE CLAUSE. Requirement: stop forcing one chip to carry
  // both meanings. This is the sentence that separates them — and it is appended
  // only where the two answers actually come apart, because telling a reader that
  // "what was done and whether it held are different questions" under a row where
  // both are clean is furniture.
  function standingLine(st) {
    if (!st) return '';
    var say = STANDING_SAY[st.key] || st.label;
    return (st.ico ? st.ico + ' ' : '') + say +
      (st.contested ? ' What they did and whether it held are two different questions; the verdict beside this row answers the first only.' : '');
  }
  function isContested(r) { var st = rowStanding(r); return !!(st && st.contested); }
  // A row resting on ONE sourced item. `strength` is the row model's own word for
  // it (PDXConsistency._EV_STRENGTH), so this file adds no second definition of
  // thin — it only makes the existing one impossible to scroll past.
  function isThin(r) { return !!(r && r.evidence && r.evidence.strength === 'thin'); }
  // Tension is not only disagreement. A row that agrees with the word on the
  // strength of an action a court has since struck down is not a clean win either,
  // and ranking it behind three uncontested agreements is how a contested record
  // ends up reading as a calm one.
  function isTension(r) {
    var t = r && r.verdict && r.verdict.token;
    return t === 'contradicts' || t === 'mixed' || isContested(r);
  }
  // ── ONE MEASURE, SAID IN THE OPEN ───────────────────────────────────────────
  // `isThin` above counts ITEMS. A finding built on six recorded votes is not thin
  // by that measure — and if all six are roll calls on the same bill, it rests on
  // exactly one document, which is the thing a hostile reader will find first and
  // the thing this row was not saying anywhere a reader could see it. The dossier
  // knew; the face did not.
  //
  // THE DEFINITION IS NOT RESTATED HERE. PDXConsistency.instruments owns it — one
  // distinct instrument across the judged evidence set, by the same identity the
  // dossier prints — so the chip and the list a reader opens to check the chip
  // cannot disagree.
  //
  // TESTED, FORMAL ROWS ONLY. rowResult()'s ('tested' + 'Direction match') pair is
  // the same gate the per-issue percentage uses, so the marker appears on exactly
  // the rows that carry a formal figure and never on a row the public lane
  // resolved. The public lane is not in the score and it is not in this.
  //
  // IT IS DEPTH, NOT A DIFFERENT OUTCOME. Nothing below reads it: the verdict, its
  // word, its colour and its percentage are identical with and without the chip. A
  // single-measure `contradicts` still says contradicts, in the same red, at the
  // same size.
  function _rowResult(r) {
    try {
      var CS = window.PDXConsistency;
      return (CS && typeof CS.rowResult === 'function') ? CS.rowResult(r) : null;
    } catch (e) { return null; }
  }
  function singleMeasure(r) {
    if (!r || !r.verdict || r.verdict.basis === 'public_record') return null;
    var res = _rowResult(r);
    if (!res || res.state !== 'tested' || res.metric !== 'Direction match') return null;
    var CS = window.PDXConsistency;
    var sp = null;
    try {
      if (CS && CS.instruments && typeof CS.instruments.row === 'function') sp = CS.instruments.row(r);
    } catch (e) { sp = null; }
    return (sp && sp.single) ? sp : null;
  }
  // The friction chips a row can carry, beside its verdict rather than instead of
  // it. Short and uniform on purpose: the detail is one line down, and a chip long
  // enough to need its own line stops being a chip.
  //
  // "Single measure" STANDS IN FOR "Thin evidence" when both apply, and only then.
  // A one-item row is a one-document row by construction, so printing both says one
  // fact twice — and the document sentence is the stronger of the two, because it
  // is also true of the six-votes-on-one-bill row that the item count calls deep.
  // Nothing is softened by the swap: every row that used to carry a thin chip still
  // carries a chip, and it names a narrower limit than the one it replaced.
  function flagsHtml(r, cls) {
    var out = '';
    var one = singleMeasure(r);
    if (isContested(r)) out += '<span class="' + cls + ' ' + cls + '-x">Standing contested</span>';
    if (one) {
      out += '<span class="' + cls + ' ' + cls + '-one" data-pdxwa-docs="1"' +
        ' title="' + esc(oneMeasureTitle(one)) + '">Single measure</span>';
    } else if (isThin(r)) {
      out += '<span class="' + cls + ' ' + cls + '-thin">Thin evidence</span>';
    }
    return out;
  }
  // The chip's own long form, for the title and for anywhere with room for a
  // sentence. It names the document when the file carries a name for it, because
  // "one document" a reader cannot identify is a claim they cannot check.
  function oneMeasureTitle(sp) {
    var n = (sp && sp.judged) || 0;
    var base = 'This finding rests on a single measure' +
      (n > 1 ? ' — ' + n + ' judged actions, all on the same document' : '') + '.';
    return (sp && sp.ident) ? base + ' ' + sp.ident : base;
  }
  // What tested this row, in the row's own terms. A row resolved on the formal record
  // counts the formal record; a row the formal record could not test counts the public
  // record instead and says so. Only one of the two is ever printed, because only one
  // of them was ever resolved — see PDXConsistency.issueRow.
  function _didLine(r) {
    if (r.verdict.basis === 'public_record') {
      var n = r.evidence.public;
      return n + ' sourced item' + (n === 1 ? '' : 's') + ' in the public record — no formal action tests this one' +
        (typeof r.verdict.score === 'number' ? ' · ' + r.verdict.score + '% of them back the position' : '');
    }
    return _laneNoun(r, r.evidence.actions) + ' on record' +
      (typeof r.verdict.score === 'number' ? ' · ' + r.verdict.score + '% of them back the position' : '');
  }
  // The counter-evidence the deciding record set aside, printed on the row that set
  // it aside. Only one record resolves a row — but a row that resolved "backs it up"
  // off two signed laws while a sourced item on the same issue says the opposite was
  // reporting the agreement and quietly binning the disagreement. Named, counted, and
  // pointed at the section that holds it; never folded into the verdict.
  function _setAsideLine(r) {
    var sa = r.setAside;
    if (!sa || !sa.count) return '';
    var what = (sa.lane === 'public_record')
      ? (sa.count + ' sourced item' + (sa.count === 1 ? '' : 's') + ' in the public record')
      : (_laneNoun(r, sa.count) + ' on the formal record');
    var dir = (sa.direction === 'contradicts') ? 'cut against this position' : 'back this position';
    return what + ' ' + dir + ' and did not decide this row.';
  }
  function topRowsHtml(pid) {
    try {
      var ranked = rankedRows(pid);
      if (!ranked) return '';
      // Tested rows only, and only rows whose SAID side can actually be printed. A
      // "said, no record yet" row is coverage, and leading the one score with a
      // coverage gap is precisely the ordering this pass removed from the Official
      // Record — it should not reappear one section higher up. A row with a verdict
      // but no quotable position is the mirror problem: "Backs it up / No position
      // stated" is not a Said → Did → Verdict chain, it is two thirds of one.
      var elig = ranked.filter(function (r) {
        return r.tested && r.evidence.total > 0 && !!r.stance.label;
      });
      // TENSION FIRST, INCLUDING CONTESTED TENSION. rankIssueRows already floats
      // contradictions and mixed results into tier 0, so half of this was true
      // before. What it could not know about is Axis B: a row that agrees with the
      // word on the strength of an order a court struck down ranks as a clean win
      // and, with three green rows above it, never appears at all. This is a stable
      // partition rather than a re-sort — inside each half the existing rank order
      // is untouched, so nothing is reordered except across the tension boundary.
      var top = elig.filter(isTension).concat(elig.filter(function (r) { return !isTension(r); }))
                    .slice(0, TOP_ROWS_MAX);
      // ONE RESERVED SLOT FOR AXIS B. Tension-first is not the same as
      // contested-visible. Every row in the tension half either contradicts or came
      // out mixed, so once the record holds three of those the contested row ranks
      // fourth and Axis B leaves the card altogether — the exact failure this
      // treatment exists to prevent, arriving through the row cap instead of the row
      // template. The standing chip, the standing line and the dotted stroke are all
      // still written; there is simply no row left to carry them. So when nothing
      // rendered rests on a contested action while an eligible row does, the
      // lowest-ranked rendered row gives up its slot to the highest-ranked contested
      // one. It is one substitution and never a re-sort: the rows that keep their
      // slots keep their order, and a card whose top rows are already contested is
      // left exactly as it was.
      if (top.length === TOP_ROWS_MAX && !top.some(isContested)) {
        for (var xi = 0; xi < elig.length; xi++) {
          if (isContested(elig[xi])) { top[TOP_ROWS_MAX - 1] = elig[xi]; break; }
        }
      }
      if (!top.length) return '';
      var rows = top.map(function (r) {
        var col = r.verdict.color || '#9fb4d4';
        // The row's spine and tint carry the ISSUE, not the verdict: scanning a
        // stack of rows, the first thing a reader should be able to do is find
        // the healthcare one. The verdict keeps its own colour on its own label
        // to the right, so nothing about the judgement is lost — the two colour
        // vocabularies sit side by side and mean different things.
        //
        // When the key resolves, the .pdxwa-ic class hands the spine to the issue
        // outright. It used to be a CSS fallback chain (issue colour, else verdict
        // colour), which meant a resolved row and an unresolved one were one typo
        // apart and the unresolved one came back green — the exact confusion this
        // whole colour vocabulary exists to prevent.
        var skin = issueSkin(r.key);
        var saidTxt = r.stance.text ? String(r.stance.text) : '';
        if (saidTxt.length > 150) saidTxt = saidTxt.slice(0, 147).replace(/\s+\S*$/, '') + '…';
        var said = r.stance.label + (saidTxt ? ' — ' + saidTxt : '');
        // FRICTION IS A CHANGE OF LINE, NOT A CHANGE OF COLOUR. The spine keeps the
        // issue's colour — that vocabulary is load-bearing everywhere else on the
        // card and recolouring it here would break the one thing it promises. What
        // changes is the stroke: solid for a settled row, dotted where the standing
        // is contested, dashed where the whole row rests on one item. A reader
        // scanning a stack sees the unbroken ones as unbroken.
        var friction = (isContested(r) ? ' pdxwa-row-x' : '') + (isThin(r) ? ' pdxwa-row-thin' : '');
        var st = rowStanding(r);
        return '' +
          '<li class="pdxwa-row' + skin.cls + friction + '" style="--pdxwa-col:' + col + ';' + skin.style + '">' +
            '<div class="pdxwa-row-h">' +
              '<span class="pdxwa-row-issue">' +
                (skin.on ? '<span class="pdxwa-row-dot" aria-hidden="true"></span>' : '') +
                esc(r.label) + '</span>' +
              '<span class="pdxwa-row-verdict" style="color:' + col + ';">' +
                esc((r.verdict.ico || '') + ' ' + (r.verdict.label || '')) + '</span>' +
            '</div>' +
            // The flags sit under the verdict, not inside it. The verdict answers
            // "which direction"; these answer "how much weight will it carry" —
            // one chip trying to say both is what made a struck-down order read
            // as an unqualified win.
            (flagsHtml(r, 'pdxwa-row-flag') ? '<div class="pdxwa-row-flags">' + flagsHtml(r, 'pdxwa-row-flag') + '</div>' : '') +
            '<div class="pdxwa-row-step"><span class="pdxwa-row-k">Said</span>' +
              '<span class="pdxwa-row-v">' + esc(said) + '</span></div>' +
            '<div class="pdxwa-row-step"><span class="pdxwa-row-k">Did</span>' +
              '<span class="pdxwa-row-v">' + esc(_didLine(r)) + '</span></div>' +
            // Axis B, said in words, on the row it qualifies. Only where there is a
            // standing to report — a member's row has no such axis and inherits
            // nothing from this.
            (st
              ? '<div class="pdxwa-row-step pdxwa-row-standing"><span class="pdxwa-row-k">Standing</span>' +
                  '<span class="pdxwa-row-v">' + esc(standingLine(st)) + '</span></div>'
              : '') +
            '<div class="pdxwa-row-step"><span class="pdxwa-row-k">Receipts</span>' +
              '<span class="pdxwa-row-v">' + esc(r.evidence.total + ' sourced item' + (r.evidence.total === 1 ? '' : 's') +
                ' · ' + r.evidence.strength + ' evidence' +
                (isThin(r) ? ' — this row rests on one item' : '')) + '</span></div>' +
            (_setAsideLine(r)
              ? '<div class="pdxwa-row-step pdxwa-row-aside"><span class="pdxwa-row-k">Counter</span>' +
                  '<span class="pdxwa-row-v">' + esc(_setAsideLine(r)) + '</span></div>'
              : '') +
          '</li>';
      }).join('');
      var more = ranked.filter(function (r) { return r.tested; }).length - top.length;
      // COLLAPSED, AND BELOW THE INDEX. These three rows are the deepest thing on
      // the card: a full Said → Did → Standing → Receipts chain each, four or five
      // lines apiece. Open by default they were roughly a phone screen of prose
      // sitting between the reader and the list they had just chosen a bucket in.
      // The heading still says exactly what is inside, and one tap still opens it —
      // what changed is that the reader chooses to spend the screen on it.
      return '' +
        '<details class="pdxwa-rows">' +
          '<summary class="pdxwa-rows-h">Where this number comes from — sharpest first' +
            '<span class="pdxwa-rows-c">' + esc(top.length + ' issue' + (top.length === 1 ? '' : 's')) + '</span>' +
          '</summary>' +
          '<div class="pdxwa-rows-body">' +
            '<ul class="pdxwa-rows-l">' + rows + '</ul>' +
            '<button type="button" class="pdxwa-rows-go"' + jumpAttr('pdxsec-official-record') + '>' +
              esc(more > 0
                ? 'See the full breakdown — ' + more + ' more tested issue' + (more === 1 ? '' : 's') + ' →'
                : 'See the full breakdown →') +
            '</button>' +
          '</div>' +
        '</details>';
    } catch (e) { return ''; }
  }

  // ── PER-ISSUE CONSISTENCY OUTCOMES — the merged Say-vs-Do ────────────────────
  // 🧾 Say-vs-Do was a separate section with its own head, its own coverage line and
  // its own per-issue verdict on issues the 🏛️ Official Record had already judged. Two
  // grading systems in one scroll, refereed by a third section. It is now THIS: the
  // consistency half of the one score, reading one verdict per issue off the row model
  // that resolves both records (PDXConsistency.issueRow). Four outcomes, no percentage
  // of its own, one line per issue — the receipts stay one tap away in the Official
  // Record row and the Evidence drawer rather than being reprinted here at full depth,
  // which is where the old section's height came from.
  // ONE VOCABULARY, PRINTED AT THREE LENGTHS. `label` is a sentence, because it heads
  // a bucket a reader has stopped to read. `short` is the shortest noun that still
  // means the same thing — it is what the composition strip, the bucket switcher and
  // the row-level result cue all print, and it is what the issue dossier repeats in
  // its own header when a row is tapped. `sub` says what the bucket means in one
  // clause, under the heading, for a reader who has never seen this card before.
  // Same tokens, same colours, everywhere: the strip can never name a bucket the
  // index below it does not have, and the dossier can never open under a word the
  // index did not use to get there.
  //
  // THE SHORT NOUN IS THE ONE THAT TRAVELS ALONE. `label` and `sub` are printed
  // together, so the heading has a clause under it saying whose gap this is. `short`
  // is printed by itself — on the composition strip, on the bucket switcher, on the
  // row-level cue, in the dossier header and on the profile rail — and for a long
  // time that word was "Thin record". Over a member with four hundred votes on file
  // and no statement we could test, that is a claim about THEIR record made out of a
  // shortfall in OURS, and it is the same false sentence the row faces already refuse
  // to print (see _stResult's 'Not scored yet' and scripts/test-thin-record-honesty).
  // "Not enough on file" says the true thing in the same space. The token, its colour,
  // its ordering and everything it counts are untouched — this is the noun only.
  //
  // `secondary` marks the TWO buckets that are not findings. Neither is a verdict
  // on the person; both are statements about which half of the file is missing, and
  // they are opposite halves:
  //
  //   · 'limited' — "Not enough on file". They stated a position; nothing on the
  //     formal record can test it yet. The WORD is there, the RECORD is the gap.
  //   · 'record'  — "Record only". Something formal is on file — roll calls, formal
  //     actions — and no documented position of theirs on that issue to test it
  //     against. The RECORD is there, the WORD is the gap.
  //
  // THE SECOND ONE IS NEW AND IT EXISTS BECAUSE THE OLD SHAPE LIED BY OMISSION.
  // outcomeBuckets() used to drop every wordless row on the floor (`if
  // (!r.stance.label && r.verdict.token === 'limited') return;`). The reasoning was
  // sound for what the index was then — a row with no stated position is not a
  // said-vs-did result — but the consequence was not: a member with eighteen issues
  // on the formal record and nothing quotable produced NO buckets at all, so the
  // composition strip, the letterhead tally and the issue index all rendered empty
  // over a hero that had just said "18 issues on the formal record". Three surfaces
  // on one profile disagreeing with a fourth about whether the record exists.
  // Silence in our word ledger was being published as absence in their record —
  // which is precisely the sentence the whole formal-first pass was written to stop
  // printing. So the rows are admitted, under their own name, in their own pile.
  //
  // WHAT THE NEW BUCKET IS NOT, and each of these is load-bearing:
  //   · NOT A RESULT. `secondary: true`, so searchBadgeHTML skips it when it looks
  //     for the strongest result on a record, and OUTCOME_OPEN never opens on it.
  //   · NOT FOLDED INTO 'limited'. "Stated, but nothing can test it" is false of
  //     these rows — nothing was stated. Two different gaps, two different piles.
  //   · NOT FOLDED INTO A WORD-TEST TOKEN. Nothing here has been compared against
  //     anything they said, so Contradicted / Mixed / Backed up would each be a
  //     verdict this index has not earned.
  //   · NOT A PERCENTAGE. It changes no arithmetic. Direction Match reads
  //     `read()`, which never touched these buckets and still does not.
  //
  // Both secondary buckets are listed, counted and reachable like every other
  // bucket, drawn quieter, and ordered last — because a reader scanning results
  // should not have to work out which pile is a result.
  var OUTCOMES = [
    { token: 'contradicts', label: 'Says one thing, does another', short: 'Says one thing, does another', col: '#f87171',
      sub: 'The record pushes back on what they said.' },
    { token: 'mixed',       label: 'Mixed record',                 short: 'Mixed record', col: '#f5c842',
      sub: 'The record goes both ways on this one.' },
    { token: 'consistent',  label: 'Backed up',                    short: 'Backed up',    col: '#6ee7a0',
      sub: 'The record points the same way as the word.' },
    { token: 'limited',     label: 'Not enough record yet',        short: 'Not enough on file',  col: '#9fb4d4',
      secondary: true, sub: 'Stated, but nothing on file yet can test it. Coverage, not a result.' },
    { token: 'record',      label: 'On the formal record only',    short: 'Record only', col: '#b7a6e6',
      secondary: true, formal: true,
      sub: 'Something formal is on file and no documented position of theirs to test it against. The record\u2019s own pattern, not a result.' }
  ];
  // FIVE-TIER DISPLAY BUCKETS (Colt, Dec 28 2026). The three result buckets stay
  // the filing keys for scoring and consumers; the tabs, strips and tallies show
  // the five headline tiers instead, each topic filed by its own percentage via
  // the shared ladder (window._pdxHeadlineVerdict).
  var TIER_OUTCOMES = [
    { token: 'contradicted',       label: 'Says one thing, does another', short: 'Says one thing, does another', col: '#f87171', sub: 'Their record runs against what they say.' },
    { token: 'mostly_contradicts', label: 'Mostly contradicts',           short: 'Mostly contradicts',           col: '#fb923c', sub: 'Their record mostly runs against what they say.' },
    { token: 'mixed',              label: 'Mixed record',                 short: 'Mixed record',                 col: '#f5c842', sub: 'Their record cuts both ways on what they say.' },
    { token: 'mostly_backed',      label: 'Mostly backs it up',           short: 'Mostly backs it up',           col: '#bef5d0', sub: 'Their record mostly backs up what they say.' },
    { token: 'backed_up',          label: 'Backed up',                    short: 'Backed up',                    col: '#6ee7a0', sub: 'Their record backs up what they say.' }
  ];
  var TIER_KEYS = { contradicted: 1, mostly_contradicts: 1, mostly_backed: 1, backed_up: 1 };
  function tierOfTested(t, row) {
    var sc = t && typeof t.score === 'number' ? t.score : (row && row.verdict && typeof row.verdict.score === 'number' ? row.verdict.score : null);
    if (sc !== null && typeof window._pdxHeadlineVerdict === 'function') {
      var h = window._pdxHeadlineVerdict(sc);
      if (h) return h.tier;
    }
    var tok = (t && t.token) || (row && row.verdict && row.verdict.token);
    return tok === 'consistent' ? 'backed_up' : tok === 'contradicts' ? 'contradicted' : tok === 'mixed' ? 'mixed' : null;
  }
  function displayOutcomes() {
    return TIER_OUTCOMES.concat(OUTCOMES.filter(function (o) { return o.secondary; }));
  }
  var DISPLAY_COMP_ORDER = ['contradicted', 'mostly_contradicts', 'mixed', 'mostly_backed', 'backed_up', 'limited', 'record'];
  function outcomeFor(token) {
    if (TIER_KEYS[token]) { for (var j = 0; j < TIER_OUTCOMES.length; j++) if (TIER_OUTCOMES[j].token === token) return TIER_OUTCOMES[j]; }
    for (var i = 0; i < OUTCOMES.length; i++) if (OUTCOMES[i].token === token) return OUTCOMES[i];
    return null;
  }
  // The strip reads worst-first for the same reason the rows do: a reader who stops
  // after the first chip should have stopped on the sharpest thing on file, not on
  // the largest. OUTCOMES is already in that order and the strip follows it.
  // The two coverage piles bring up the rear in the order they were added, so the
  // strip reads results first, then "we have their word and not the record", then
  // "we have the record and not their word".
  var COMP_ORDER = ['contradicts', 'mixed', 'consistent', 'limited', 'record'];
  // WHICH BUCKET IS SELECTED WHEN THE INDEX FIRST PAINTS. A TOKEN SET, not a count
  // of live buckets: "the first live bucket" quietly promoted whatever survived, so
  // a figure with no contradictions and no mixed rows opened on the "not enough
  // record yet" pile. Keyed on the outcome instead, an empty bucket above can never
  // promote either coverage pile — with one fallback, below, so the index never opens
  // on nothing. A record-only member has nothing but coverage, and the fallback
  // lands them on it; that is the correct door, because it is the only one with
  // anything behind it.
  var OUTCOME_OPEN = { contradicts: 1, contradicted: 1, mostly_contradicts: 1, mixed: 1 };

  // ── ONE OPEN BUCKET, DECIDED ONCE ──────────────────────────────────────────
  // Two surfaces now have to agree about which bucket is open: the shape strip,
  // which is the gateway a reader taps, and the index below it, which holds the
  // list. If each worked it out for itself the strip could highlight Contradicted
  // over a panel showing Backed up — the gateway pointing at the wrong door.
  //
  // The rule, unchanged from the index's own: the sharpest outcome that actually
  // HAS rows; then any bucket with rows; and only as a last resort the first chip,
  // so an index can never open on nothing. Keyed on OUTCOME_OPEN rather than on
  // "the first live bucket", so an empty Contradicted above can never promote the
  // coverage pile — "not enough record yet" is not a result and is never what a
  // profile opens on while real results exist.
  function openOutcome(b) {
    if (!b) return null;
    var buckets = b.buckets || {};
    var DO = displayOutcomes();
    var withRows = DO.filter(function (o) { return (buckets[o.token] || []).length > 0; });
    return withRows.filter(function (o) { return !!OUTCOME_OPEN[o.token]; })[0] ||
           withRows[0] || DO[0];
  }
  // The index's element-id namespace, derived from the politician alone so the
  // strip can address the panels of an index it never sees rendered. Two cards for
  // two people on one page get two namespaces; the same card repainted keeps its.
  function ocUid(pid) { return 'pdxwa-ocb-' + _idPart(pid); }

  // ── WHICH ISSUES THE FORMAL INDEX HOLDS ─────────────────────────────────
  // The set of issue keys PDXConsistency.formalPatternIndex admits for this
  // politician, as a lookup. THE PREDICATE IS NOT REIMPLEMENTED HERE — it is
  // "a readable pattern, or at least one instrument held", and it lives in
  // _fpiRows() in consistency.js. Copying it would give the tally and the atlas
  // two different ideas of how big the same record is, which is the exact class
  // of bug this pass exists to close: the browse chip, the shape hero and the
  // buckets all count the formal record by asking the same function.
  //
  // Epoch-keyed on the same (pid, scope, derivation-epoch) triple as everything
  // downstream, so a warm roll-call fetch cannot leave one surface counting the
  // cold inventory while its neighbour counts the warm one. Returns null — not an
  // empty set — when the index cannot be reached, and outcomeBuckets treats null
  // as "admit nothing", reproducing the old behaviour exactly rather than
  // promoting every wordless row on an engine that is still booting.
  function formalKeySet(pid) {
    var ep = (typeof window.PDXDataEpoch === 'function') ? window.PDXDataEpoch() : 0;
    if (_fkEpoch !== ep) { _fkCache = {}; _fkEpoch = ep; }
    var ck = String(pid == null ? '' : pid) + '||' + scopeKey() + '||' + _pdxLensTag();
    if (_fkCache.hasOwnProperty(ck)) return _fkCache[ck];
    var out = null;
    try {
      var FPI = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
      var rows = (FPI && typeof FPI.rows === 'function') ? FPI.rows(pid) : null;
      if (rows) {
        out = {};
        for (var i = 0; i < rows.length; i++) if (rows[i] && rows[i].key) out[rows[i].key] = 1;
      }
    } catch (e) { out = null; }
    _fkCache[ck] = out;
    return out;
  }
  var _fkCache = {}, _fkEpoch = 0;


  // ── ONE BUCKETING, TWO SURFACES ────────────────────────────────────────────
  // The composition strip and the outcomes section must agree about what counts,
  // or the strip becomes a fifth opinion on the record. Both now read this.
  //
  // ONE EXCLUSION SURVIVES: an outcome we do not name is not counted. The other
  // one — "drop every 'not enough record yet' row with nothing stated" — is gone,
  // and its removal is the whole of this pass. Those rows are not noise; they are
  // the formal record of a member nobody has quoted, and the atlas, the browse
  // chip and the shape hero were all already counting them while this function
  // pretended they did not exist. They are now admitted under the 'record' token
  // (see the long note over OUTCOMES) — but only if the formal index actually
  // holds the issue. A row with no stated position AND nothing formal on file is
  // still a gap in the map rather than a shape in the record, and it is still
  // dropped; formalKeySet() below is the gate, and it is the atlas's own.
  //
  // FOUR POPULATIONS, COUNTED SEPARATELY, because captions downstream need to say
  // which one they mean:
  //   · `total`  — every row in the index. What "N issues in this index" means.
  //   · `word`   — rows that arrived with a documented stated position. This is
  //                exactly the old `total`, so every existing caption keyed to
  //                the word ledger keeps its old number to the digit.
  //   · `judged` — rows carrying a real said-vs-did result.
  //   · `formal` — record-only rows. total === word + formal, always.
  //
  // The friction counters (thin / contested / contestedClean / tension) stay on
  // the `word` population ALONE. They are readings of how a word-test went, and a
  // row with no word in it cannot have gone any way at all; folding record-only
  // rows into their denominator would quietly dilute every tension sentence on
  // every deep-record profile in the product.
  function outcomeBuckets(pid) {
    var ep = (typeof window.PDXDataEpoch === 'function') ? window.PDXDataEpoch() : 0;
    if (_obEpoch !== ep) { _obCache = {}; _obEpoch = ep; }
    var ck = String(pid == null ? '' : pid) + '||' + scopeKey() + '||' + _pdxLensTag();
    var ranked = rankedRows(pid);
    if (!ranked) return null;
    // Keyed on the row set it grouped, not just the politician: rankedRows above
    // rebuilds when its source changes, and a bucketing held over a rebuilt row
    // set would describe rows that are no longer on the card.
    // Keyed on the formal index too, for the same reason and against the same
    // failure: the record-only population below is drawn from it, and a bucketing
    // held over a stale key set would report a different inventory size than the
    // browse chip and the shape hero, which read the index directly.
    // …and on the tested-issue set (see issueSetOf), because a Locker claim landing
    // or a pledge being itemized moves an issue in or out of the tested set without
    // moving the rows at all.
    var keys = formalKeySet(pid);
    var iv = issueSetOf(pid, ledgerTested(pid, briefPerson(pid, null)), ranked);
    var hit = _obCache[ck];
    if (hit && hit.ranked === ranked && hit.keys === keys && hit.sig === iv.sig) return hit.val;
    var b = { buckets: {}, total: 0, word: 0, judged: 0, formal: 0,
              contested: 0, contestedClean: 0, thin: 0, tension: 0, ranked: ranked };
    ranked.forEach(function (r) {
      var t = iv.tested[r.key];
      var tok, row = r;
      var recordOnly = false;
      if (t) {
        // A TESTED ISSUE is filed under the verdict read() scores it with. That is
        // the row's own verdict whenever the row has one; only a Locker claim
        // matched to a formal record can supply it otherwise, and then the row is
        // shown with that claim's verdict so the bucket and its chip agree.
        tok = t.token;
        if (r.verdict.token !== tok) row = withVerdict(r, tok, t.score);
      } else {
        if (!OUTCOMES.some(function (o) { return o.token === r.verdict.token; })) return;
        // RECORD-ONLY. Nothing of theirs to test, something of the record's to show.
        // Re-filed, not dropped, and re-filed under a token that carries no verdict.
        var recordOnly = (!r.stance.label && r.verdict.token === 'limited');
        if (recordOnly && !(keys && keys[r.key])) return;
        tok = recordOnly ? 'record' : r.verdict.token;
        // A ROW WITH A RESULT THAT WORD VS ACTION DOES NOT TEST is not filed as a
        // result: the stated word on it was written up from the record itself (the
        // circularity rule), or its verdict came from the public record rather than
        // a formal act, or there is no stated word of theirs on it at all. Its own
        // verdict is untouched; it sits with the coverage piles, so the three
        // result buckets are exactly the tested set the percentage is taken over.
        if (!recordOnly && JUDGED_TOKENS[tok]) {
          if (r.stance.label) tok = 'limited';
          else { tok = 'record'; recordOnly = true; }
        }
      }
      (b.buckets[tok] = b.buckets[tok] || []).push(row);
      if (t && JUDGED_TOKENS[tok]) {
        var tierKey = tierOfTested(t, row);
        if (tierKey && tierKey !== tok) (b.buckets[tierKey] = b.buckets[tierKey] || []).push(row);
        if (tierKey) { b.tierOf = b.tierOf || {}; b.tierOf[row.key] = tierKey; }
      }
      b.total++;
      if (recordOnly) { b.formal++; return; }
      // Below this line every row has a documented stated position behind it, and
      // every counter below is a reading of how testing it went. Record-only rows
      // returned above rather than being guarded four times.
      b.word++;
      if (tok !== 'limited') b.judged++;
      if (isThin(row)) b.thin++;
      if (isContested(row)) {
        b.contested++;
        // The row this whole pass exists for: the word and the action pointed the
        // same way, and the action did not survive. Counted separately because it
        // is invisible in every other tally on the card — it lands in the green
        // bucket, it raises the mean, and nothing about it is disputed except
        // whether it still stands.
        if (row.verdict.token === 'consistent') b.contestedClean++;
      }
      if (isTension(row)) b.tension++;
    });
    var res = b.total ? b : null;
    _obCache[ck] = { ranked: ranked, keys: keys, sig: iv.sig, val: res };
    return res;
  }
  var JUDGED_TOKENS = { contradicts: 1, mixed: 1, consistent: 1, contradicted: 1, mostly_contradicts: 1, mostly_backed: 1, backed_up: 1 };
  // A row shown under a verdict it did not carry itself — only ever the matched
  // Locker claim's formal verdict, above. A copy: the row model is read-only.
  function withVerdict(r, tok, score) {
    var cs = C();
    var V = (cs && cs.VERDICTS && cs.VERDICTS[tok]) || {};
    var out = {};
    for (var k in r) if (Object.prototype.hasOwnProperty.call(r, k)) out[k] = r[k];
    out.verdict = { token: tok, label: V.label || r.verdict.label, cls: V.cls || r.verdict.cls,
                    ico: V.ico || r.verdict.ico, color: V.color || r.verdict.color,
                    score: (typeof score === 'number') ? score : null, basis: 'formal-match' };
    out.tested = true;
    return out;
  }

  // ── ONE TESTED SET: THE ISSUES THE SECTION SHOWS ───────────────────────────
  // The letterhead chip printed "74% · 48 of 53 tested" over a section whose
  // buckets read "across 39 issues". Two denominators for one read: the chip's
  // came from read()'s STATEMENT ledger — several statements per issue, pledge
  // ledger resolutions included — and the section's from the ISSUE rows. So the
  // tested set is now defined once, here, and both read() and the buckets use it:
  //
  //     an ISSUE with a stated position of theirs (independent word on the
  //     ledger — never word written up from the record, which cannot test it)
  //     AND a formal-record Direction Match verdict: the issue row's own
  //     Contradicted / Mixed / Backed up from a formal act, or — where the row
  //     has none — a Locker claim's verdict against the measure it named.
  //
  // `tested` maps those keys to the verdict; `eligible` is every issue with such
  // stated word. read() scores `tested`, one entry per issue, with that verdict
  // and score — so the percentage, the chip's "X of Y", the tallies' "across N
  // tested issues" and the three result buckets are one population. No verdict
  // is re-derived: every token is the row's, or the claim's own formal match.
  //
  // The ledger half: which issues carry independent stated word, and which of
  // them carry a Locker claim matched to a formal record (with that test).
  function ledgerTested(pid, p) {
    var items = [];
    try { items = wordLedger(pid, p) || []; } catch (e) { items = []; }
    items.forEach(function (it) { if (it.kind === 'position-verified') it.test = testOf(it, pid); });
    return items;
  }
  function issueSetOf(pid, items, ranked) {
    var rows = {};
    (ranked || []).forEach(function (r) { if (r && r.key) rows[r.key] = r; });
    var out = { tested: {}, eligible: {}, nTested: 0, nEligible: 0, rows: rows, sig: '' };
    var sig = [];
    var onLedger = {};
    (items || []).forEach(function (it) {
      var k = it.issueKey;
      if (!k) return;
      onLedger[k] = true;
      if (it.kind === 'position-derived') return;
      if (!out.eligible[k]) { out.eligible[k] = true; out.nEligible++; }
    });
    // A row carrying a stated position the word ledger does not hold at all is
    // still stated word: it is eligible on the row's own stance. Only an issue
    // whose ledger word is ALL record-derived is kept out (the circularity rule).
    (ranked || []).forEach(function (r) {
      if (!r || !r.key || onLedger[r.key] || out.eligible[r.key] || !(r.stance && r.stance.label)) return;
      out.eligible[r.key] = true; out.nEligible++;
    });
    Object.keys(out.eligible).forEach(function (k) {
      if (noSideKey(k)) return;
      var r = rows[k];
      if (r && r.verdict && JUDGED_TOKENS[r.verdict.token] && (!r.verdict.basis || r.verdict.basis === 'action')) {
        out.tested[k] = rowTest(r);
      } else {
        for (var i = 0; i < items.length; i++) {
          var it = items[i];
          if (it.issueKey === k && it.kind === 'position-verified' && it.test && it.test.state === 'tested') {
            out.tested[k] = { state: 'tested', score: it.test.score, token: it.test.token,
                              evidence: it.test.evidence, judged: it.test.judged, basis: 'formal-match',
                              issueRow: true, verified: true };
            break;
          }
        }
      }
      if (out.tested[k]) { out.nTested++; sig.push(k + ':' + out.tested[k].token); }
    });
    out.sig = sig.sort().join(',') + '|' + Object.keys(out.eligible).sort().join(',');
    return out;
  }
  // The set for a pid, as the section reads it (the roster's person record).
  // null when the row model cannot be reached (a page or harness that loads this
  // file without the consistency lane); read() then keeps its statement ledger.
  function sectionIssueSet(pid, p) {
    var ranked = rankedRows(pid);
    if (!ranked) return null;
    return issueSetOf(pid, ledgerTested(pid, briefPerson(pid, p)), ranked);
  }
  // The row's verdict as a test result. The score is the row's own; a row whose
  // score was cleared by its Mixed floor falls back to the score its resolved
  // token stands for, never to a new judgement.
  var TOKEN_SCORE = { consistent: 100, contradicts: 0, mixed: 50 };
  function rowTest(r) {
    var v = r.verdict || {};
    var score = (typeof v.score === 'number' && isFinite(v.score)) ? v.score : TOKEN_SCORE[v.token];
    var basis = (r.lane === 'exec') ? 'exec-actions' : ((r.ov && r.ov.sources && r.ov.sources[0]) || 'record');
    if (r.ov && r.ov.flip && window.PDXStanceTimeline) {
      var fr = r.ov.record || r.ov.officialActions || {};
      var n = fr.actionJudged > 0 ? fr.actionJudged : 1;
      return { state: 'tested', score: score, token: v.token,
               evidence: Math.max(1, Math.min(Math.round(n), EVIDENCE_CAP)),
               judged: n, basis: basis, issueRow: true, flip: true };
    }
    return { state: 'tested', score: score, token: v.token, evidence: evidenceOf(r.ov),
             judged: judgedOf(r.ov), basis: basis, issueRow: true };
  }
  // Puts the statement ledger onto the issue set. One representative statement
  // per eligible issue carries the issue: the matched Locker claim when it is what
  // supplies the verdict, otherwise a stated position before a tracked pledge,
  // then tier order, then ledger order. Every other statement on that issue is
  // spoken for, and record-derived word is reported as such, exactly as before.
  var TIER_RANK = { pledge: 0, position: 1, branding: 2 };
  function repRank(it, t) {
    if (t && t.verified && it.kind === 'position-verified') return -1;
    var r = (it.kind === 'pledge-tracked') ? 10 : 0;
    return r + (TIER_RANK[it.tier] == null ? 9 : TIER_RANK[it.tier]);
  }
  function alignToIssues(items, set) {
    var rep = {};
    items.forEach(function (it) {
      var k = it.issueKey;
      if (!k || !set.eligible[k] || it.kind === 'position-derived') return;
      var cur = rep[k];
      if (!cur || repRank(it, set.tested[k]) < repRank(cur, set.tested[k])) rep[k] = it;
    });
    // An eligible issue with no statement on the ledger (its stance is the row's)
    // gets a position entry built from that stance, so nothing the section counts
    // is missing from the read.
    var seq = items.length;
    Object.keys(set.eligible).forEach(function (k) {
      if (rep[k]) return;
      var r = set.rows[k] || {};
      var it = { id: 'wa-ix-' + k, seq: seq++, tier: 'position', kind: 'position', scored: true,
                 weight: TIERS.position.weight, issueKey: k,
                 label: (r.stance && r.stance.label) || r.label || k, text: '', sources: [] };
      items.push(it);
      rep[k] = it;
    });
    items.forEach(function (it) {
      var prior = it.test;
      var k = it.issueKey;
      if (k && rep[k] === it) {
        it.scored = true;
        var row = set.rows[k];
        if (noSideKey(k)) it.test = noSideTest();
        else if (set.tested[k]) it.test = set.tested[k];
        else if ((prior && prior.reason === 'warming') ||
                 (row && row.verdict && row.verdict.token === 'pending')) {
          it.test = { state: 'untested', reason: 'warming', token: 'pending' };
        }
        // Untested statements keep the reason they already had (an unresolved
        // pledge stays "unresolved" — the gap list prints it).
        else if (prior && prior.state === 'untested') it.test = prior;
        else it.test = { state: 'untested', reason: 'no_action_yet', token: 'no_record' };
        return;
      }
      it.scored = false;
      if (noSideKey(k)) { it.test = noSideTest(); return; }
      if (prior && prior.state === 'untested') return;
      it.test = { state: 'untested', token: 'no_record',
                  reason: it.kind === 'position-derived' ? 'record_derived'
                        : (!k ? 'not_issue_linked' : (set.eligible[k] ? 'spoken_for' : 'no_action_yet')) };
    });
  }
  // The bucketed index, memoized alongside the ranked rows it groups — see THE
  // DERIVATION EPOCH in stance-helpers.js. Six surfaces ask for it while one
  // profile paints (the composition strip, the index itself, the ledger read, the
  // gateway, the search chip and the warm repaint), and it is the same answer to
  // all six. Null is cached too: "this politician has no index" is a real answer
  // and re-deriving it costs the whole row model.
  var _obCache = {}, _obEpoch = 0;

  // ── THE SEARCH CHIP, IN THE INDEX'S OWN WORDS ──────────────────────────────
  // ONE MEANING, published once, for the chip on an All-Seeing Eye politician row:
  //
  //     the strongest result in this politician's issue index, named and coloured
  //     exactly as the index names and colours it.
  //
  // It replaces a chip that was answering a different question with the profile's
  // hardest word. The old chip came from the curated Say-vs-Do receipt layer, whose
  // effective rule is "does a negative public-record item exist for someone with a
  // stated position" — and it printed the answer as "SAYS ONE THING · DOES ANOTHER".
  // That is the index's name for its worst bucket. So a profile whose index reads
  // 0 Contradicted and 4 Mixed carried the Contradicted words in search: two
  // evidence bases, two questions, one vocabulary, and a reader with no way to tell
  // that the chip and the profile were not talking about the same thing.
  //
  // Strongest means OUTCOMES order — contradicts, then mixed, then consistent —
  // and only a bucket that actually HAS rows can be it, so "Mixed" is reachable and
  // is never rendered as the hard negative. The coverage bucket is never the chip:
  // "not enough record yet" is not a result.
  //
  // AND WHERE THERE IS NO RESULT, THE RECORD STILL ANSWERS. Falling straight through
  // to PDXCoverage was right when the only thing this module could see was the word
  // ledger, and wrong the moment the formal atlas existed: it meant a member whose
  // roll-call record runs to sixty-odd issues, and who has simply never been quoted,
  // was published on the busiest surface in the product as "Still documenting". The
  // second answer is recordBadgeHTML — how many issues the formal record touched,
  // as a count, with no score and no direction in it. PDXCoverage keeps the third
  // and last word, which is now reserved for the people it was written about: the
  // ones with nothing on file at all.
  //
  // Counts ride in the tooltip, not in the chip. One word on a search row.
  function searchBadgeHTML(pid) {
    try {
      var b = outcomeBuckets(pid);
      if (b && b.total) {
        var o = null, n = 0;
        var SB = displayOutcomes();
        for (var i = 0; i < SB.length && !o; i++) {
          if (SB[i].secondary) continue;     // coverage is not a result
          var c = (b.buckets[SB[i].token] || []).length;
          if (c) { o = SB[i]; n = c; }
        }
        if (o) {
          var issues = n + ' issue' + (n === 1 ? '' : 's');
          return '<span class="pdxwa-eye-badge" data-pdxwa-eye="' + esc(o.token) + '"' +
            ' style="--pdxwa-col:' + o.col + ';"' +
            ' title="' + esc('Issue index: ' + issues + ' of ' + b.total + ' read ' + o.short +
              ' — the strongest result on this record. ' + o.sub) + '">' +
            esc(o.short) + '</span>';
        }
      }
      // NO RESULT IS NOT NO RECORD. Everything above needs a stated position: the
      // index is built from the word ledger, so a member with four hundred mapped
      // roll calls and nothing quotable produces no bucket, and this used to return
      // '' — which handed the row to PDXCoverage, whose honest-for-its-own-purpose
      // chip then announced "Still documenting" over a deep formal record. On the
      // browse surface, where most readers form their only impression, silence was
      // being reported as absence. See recordBadgeHTML.
      return recordBadgeHTML(pid);
    } catch (e) { return ''; }
  }

  // ── THE FORMAL-INVENTORY CHIP ──────────────────────────────────────────────
  // WHAT IT SAYS, and it is the whole claim: this many issues have something formal
  // on file. Roll-call votes and formal actions, counted by the same index the
  // profile's formal atlas renders (PDXConsistency.formalPatternIndex), so the chip
  // and the list it leads to cannot disagree about how many issues there are.
  //
  // WHAT IT IS NOT, and each of these is deliberate:
  //   · NOT A PERCENTAGE. Direction Match is the one formal percentage and nothing
  //     here has been tested against a stated position, so there is no score to
  //     print and none is printed. A count is not a rival measurement of a record;
  //     it is the size of the record.
  //   · NOT A DIRECTION. No tier, no lean, no "supports"/"opposes" — those need the
  //     issue's own pole label beside them to stay neutral, and a search row has no
  //     room for it. How many issues, and how many of those the index could read a
  //     pattern on. Both are counts.
  //   · NOT A GRADE, AND NOT PARTY. There is no word here that ranks the person and
  //     no reference to anyone else's record.
  //
  // Empty when there is genuinely nothing formal on file, so the receipt chip and
  // then PDXCoverage still get their turn — "not yet documented" stays reachable and
  // stays true.
  function recordBadgeHTML(pid) {
    try {
      var r = recordDepth(pid);
      if (!r || !r.issues) return '';
      var lb = r.issues + ' issue' + (r.issues === 1 ? '' : 's') + ' on record';
      var tip = 'Formal record: ' + r.issues + ' issue' + (r.issues === 1 ? '' : 's') +
        ' with roll-call votes or formal actions on file' +
        (r.read ? ', ' + r.read + ' with a pattern the record index could read' : '') + '. ' +
        'No stated position of theirs has been tested against it yet, so there is no ' +
        'Direction Match score here — this is the size of the record, not a reading of it.';
      return '<span class="pdxwa-eye-badge" data-pdxwa-eye="record"' +
        ' style="--pdxwa-col:#8fa6c6;"' +
        ' title="' + esc(tip) + '">🏛 ' + esc(lb) + '</span>';
    } catch (e) { return ''; }
  }
  // Memoized on the derivation epoch and the term scope, like every other read on
  // this card: a browse list asks for ten of these while one keystroke paints, and
  // the underlying row model is the expensive part of the profile.
  var _rdCache = {}, _rdEpoch = 0;
  function recordDepth(pid) {
    var ep = (typeof window.PDXDataEpoch === 'function') ? window.PDXDataEpoch() : 0;
    if (_rdEpoch !== ep) { _rdCache = {}; _rdEpoch = ep; }
    var ck = String(pid == null ? '' : pid) + '||' + scopeKey() + '||' + _pdxLensTag();
    if (_rdCache[ck]) return _rdCache[ck];
    var out = { issues: 0, read: 0 };
    try {
      var FPI = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
      var rows = (FPI && typeof FPI.rows === 'function' && pid) ? (FPI.rows(pid) || []) : [];
      out.issues = rows.length;
      for (var i = 0; i < rows.length; i++) if (rows[i] && rows[i].read) out.read++;
    } catch (e) { out = { issues: 0, read: 0 }; }
    _rdCache[ck] = out;
    return out;
  }

  // ── THE SHAPE BEHIND THE AVERAGE ───────────────────────────────────────────
  // A mean is a single number standing in for a distribution, and the distributions
  // it hides are not equally interesting. "82%" off eleven issues that all agree is
  // a different finding from "82%" off eleven issues where two flatly contradict —
  // and on this card, until now, they printed identically. This strip is the whole
  // fix: the same issues the section below judges, counted by outcome, next to the
  // number they produced.
  //
  // WHY COUNTS AND NOT PERCENTAGES. A second percentage beside the first is a second
  // score, and a reader will subtract them. These are counts, and the bar is drawn
  // with flex-grow off those counts, so the strip is a picture of a set rather than
  // a rival measurement of it.
  //
  // WHY IT CAN DISAGREE WITH THE PERCENTAGE, AND SAYS SO. The score weighs statements
  // by testability; the strip counts issues. Six thin issues and one dense one are
  // seven chips and nothing like seven equal contributions to the mean. The
  // clarifier line is not hedging — without it the two numbers look like an
  // arithmetic error, and a reader who spots one stops believing both.
  //
  // ── AND IT IS THE WAY IN ───────────────────────────────────────────────────
  // The strip used to be a picture and nothing more: it named four buckets and
  // counted them, and a reader who wanted the Contradicted issues had to scroll
  // past it, find the switcher inside the index below, and tap the chip with the
  // same word on it. Two vocabularies of one thing, one of them inert — and on a
  // wide screen the index answered by opening all four lists side by side, so the
  // summary led to a board rather than to a list.
  //
  // Every count here is now a control, and so is every segment of the bar: tapping
  // one selects that bucket in the index below and brings the index to the top of
  // the viewport. Nothing about the record moves — the strip switches WHICH list is
  // on screen, and the selected chip is the same bucket the panel shows, because
  // both read openOutcome() rather than each deciding for themselves.
  //
  // THE ZEROES ARE DOORS TOO. A "0 Contradicted" chip opens the Contradicted panel
  // on its honest empty state ("None. No issue in this index landed here — 11
  // issues checked"), which is a stronger statement than a chip that cannot be
  // tapped: the reader gets to check the pile they were told was empty.
  //
  // THE BAR IS A DUPLICATE, AND IS TREATED AS ONE. Its segments are pointer
  // affordances over the chips below them — the same four buckets, in the same
  // order, addressed by the same tokens. They stay out of the tab order and out of
  // the accessibility tree (the bar is aria-hidden either way, being a picture of
  // integers printed underneath it), so a keyboard or screen-reader user meets one
  // set of four labelled controls instead of eight.
  function compositionHtml(pid) {
    try {
      var b = outcomeBuckets(pid);
      // Below two issues there is no composition to show — one chip under a
      // percentage is not a distribution, it is the percentage again.
      if (!b || b.total < 2) return '';
      var live = DISPLAY_COMP_ORDER.map(function (t) {
        var o = outcomeFor(t);
        return { o: o, n: (b.buckets[t] || []).length };
      });
      var drawn = live.filter(function (x) { return x.n > 0; });
      if (!drawn.length) return '';
      // The strip's controls are live from the moment it paints, not from the
      // moment the index below it does: the same delegated listener runs both, and
      // an index that failed to render must not take the gateway down with it.
      armIndex();
      var uid = ocUid(pid);
      var openTok = (openOutcome(b) || {}).token || '';
      // Shared by every control in the strip: which bucket it opens, which index it
      // opens it in, and the marker that says "this one also has to scroll the index
      // into view" — the index is a screen below the strip on a phone.
      var gate = function (o, kind) {
        return ' data-pdxwa-seg="' + esc(o.token) + '" data-pdxwa-seg-uid="' + esc(uid) + '"' +
               ' data-pdxwa-gate="' + kind + '"';
      };
      // The BAR is drawn from the buckets that have width — a zero-flex segment is
      // an invisible segment either way. The CHIPS below it name all four, zeroes
      // included, so the strip and the index it sits above use the same vocabulary
      // on every profile. A "0 contradicted" chip is a result; a missing chip is a
      // reader wondering whether we checked.
      var bar = drawn.map(function (x) {
        return '<button type="button" class="pdxwa-comp-seg' + (x.o.token === openTok ? ' is-on' : '') + '"' +
          ' style="flex-grow:' + x.n + ';background:' + x.o.col + ';"' +
          ' tabindex="-1" aria-hidden="true"' + gate(x.o, 'bar') +
          ' title="' + esc(x.n + ' ' + x.o.short.toLowerCase() + ' — open this list') + '"></button>';
      }).join('');
      var chips = live.map(function (x) {
        var on = x.o.token === openTok;
        var issues = x.n + ' issue' + (x.n === 1 ? '' : 's');
        return '<li class="pdxwa-comp-i' + (x.n ? '' : ' is-zero') + '" style="--pdxwa-col:' + x.o.col + ';">' +
            '<button type="button" class="pdxwa-comp-b' + (on ? ' is-on' : '') + '"' + gate(x.o, 'count') +
              ' aria-pressed="' + (on ? 'true' : 'false') + '"' +
              ' aria-controls="' + esc(uid + '-p-' + _idPart(x.o.token)) + '"' +
              ' aria-label="' + esc(x.o.short + ': ' + issues + ' of ' + b.total +
                '. Opens that list of issues below.') + '">' +
              '<span class="pdxwa-comp-n">' + x.n + '</span>' +
              '<span class="pdxwa-comp-lbl">' + esc(x.o.short) + '</span>' +
            '</button>' +
          '</li>';
      }).join('');
      // THE LAST THING IN THIS BLOCK IS A CONTROL. Everything that explains the
      // graph — the instruction, the tension note, the clarifier — is either
      // above the bar or below the index (see shapeNotesHtml). What used to sit
      // here was three paragraphs between the chips and the list they open,
      // which on a phone is the destination pushed off-screen at the exact
      // moment the reader taps. The hint is the one line that has to stay inside
      // the block, because a count that looks like a number and behaves like a
      // button is only discovered by readers who happen to tap it — so it leads
      // the graph rather than trailing it.
      return '' +
        '<div class="pdxwa-comp">' +
          '<div class="pdxwa-comp-h">The shape behind the average' +
            '<span class="pdxwa-comp-sub">' + esc(bucketSub(b)) + '</span>' +
          '</div>' +
          '<p class="pdxwa-comp-hint">' +
            esc('Tap a segment of the bar to open that bucket’s issues below.') +
          '</p>' +
          '<div class="pdxwa-comp-bar" aria-hidden="true">' + bar + '</div>' +
        '</div>';
    } catch (e) { return ''; }
  }

  // ── WHAT THE SHAPE MEANS, UNDER THE LIST IT DESCRIBES ──────────────────────
  // The tension note and the score-vs-count clarifier used to close the graph
  // block. Both are prose, both are read once, and both were standing between a
  // navigator and its destination on the one screen where that distance costs
  // most. They are unchanged in wording and in what they count — they are simply
  // printed after the bucket list, where a reader who has picked a bucket and
  // read it is ready to ask what the whole shape means.
  //
  // Same gate as the graph (`b.total < 2`), so the note can never appear under an
  // index that has no graph above it and no counts to explain.
  function shapeNotesHtml(pid) {
    try {
      var b = outcomeBuckets(pid);
      if (!b || b.total < 2) return '';
      // The one sentence a high, calm-looking record most needs printed on it.
      // Worst-first: a contested-but-matching row is the subtlest of these and the
      // easiest to lose, so it is said in its own clause rather than folded into a
      // count of "issues with something wrong".
      var notes = [];
      // NOTHING WAS TESTED, so nothing can be reported about how the testing went.
      // The old copy below said "no contradictions, no mixed results and no
      // contested standings on the tested issues", which over a member with zero
      // tested issues reads as a clean bill of health issued by an exam that was
      // never sat. Record-only profiles get the true sentence instead.
      if (!b.word) {
        notes.push('Nothing here has been tested against a stated position — no documented word of theirs on these issues is on file, so there is no contradiction, no match and no mixed result to report. What is below is the formal record on its own.');
      } else if (b.tension) {
        // "the rows below" used to mean the index directly under this paragraph.
        // The index is behind a control now and the full issue list is the tree in
        // the next section, so the sentence names where tension-first actually
        // lives: the tree's own Tension order.
        // OF THE TESTED ISSUES, not of the index. Record-only rows joined the
        // index in Phase 4 and cannot carry tension — nothing of theirs was said
        // for the record to be in tension WITH — so counting them in this
        // denominator would report a calmer record every time the formal
        // inventory grew, which is the wrong direction for that number to move.
        notes.push(b.tension + ' of these ' + _plural(b.word, 'issue') +
          ' carr' + (b.tension === 1 ? 'ies' : 'y') + ' tension — a contradiction, a mixed result, or an action whose standing is contested. ' +
          'Tension leads every list that prints these issues, and 🌳 All Issues by Topic below can be ordered that way in one tap.');
      } else {
        notes.push('No contradictions, no mixed results and no contested standings on the tested issues. That is what the record shows, not a verdict on it.');
      }
      // The other half of the file, named rather than left to be inferred from a
      // chip. Said after the tension line because it is coverage, not a finding.
      if (b.formal && b.word) {
        notes.push('A further ' + _plural(b.formal, 'issue') + ' carr' + (b.formal === 1 ? 'ies' : 'y') +
          ' something on the formal record with no documented position of theirs to test it against. Counted here, never scored.');
      }
      if (b.contestedClean) {
        notes.push(b.contestedClean + ' issue' + (b.contestedClean === 1 ? '' : 's') +
          ' counted as backed up rest' + (b.contestedClean === 1 ? 's' : '') +
          ' on an action that has since been blocked, struck down, overridden, rescinded, or left under a challenge with no ruling on file.');
      }
      if (b.thin) {
        notes.push(b.thin + ' rest' + (b.thin === 1 ? 's' : '') + ' on a single sourced item.');
      }
      return '' +
        '<div class="pdxwa-shapenote">' +
          '<p class="pdxwa-comp-note">' + esc(notes.join(' ')) + '</p>' +
          '<p class="pdxwa-comp-note pdxwa-comp-fine">' +
            esc('The score above weighs statements by how testable they are; this counts issues. The two do not have to line up.') +
          '</p>' +
        '</div>';
    } catch (e) { return ''; }
  }

  // ── THE TALLY, BESIDE THE ONE NUMBER ───────────────────────────────────────
  // A reader who has just met "82%" has one question the percentage cannot
  // answer: how many issues went which way. The graph answers it — but the graph
  // is a screen further down on a phone, behind the line that says what the score
  // measures and the term slice. So the first screen carried a figure and no
  // shape, and a reader who stopped there stopped on the mean alone.
  //
  // This is that shape, printed at caption scale next to the number it belongs
  // to: four counts, in the four words the graph and the index already use.
  //
  // WHAT MAKES IT NOT A SECOND SCORE — the same four rules as the graph, and they
  // are the reason this can sit beside a headline percentage at all:
  //   · COUNTS ONLY. No percentage, no rate, no share, nothing that can be
  //     subtracted from the figure beside it.
  //   · ONE SOURCE. Every number is read from outcomeBuckets(), the same
  //     bucketing the graph draws and the index lists, so the tally cannot say
  //     four when the bar draws three.
  //   · SAME GATE. It renders exactly when the graph renders (`b.total < 2`
  //     returns nothing from both), so there is never a tally with no graph to
  //     check it against.
  //   · FORMAL LANE ONLY, because the buckets are. The public record is counted
  //     on the rows below and blended into nothing here.
  //
  // And it is a control, not a caption: each count carries the same three
  // attributes as the graph's counts, so tapping one selects that bucket in the
  // index and brings the index into view — the first screen's fastest route to
  // the list, without scrolling to the graph to start the trip.
  // ONE BUILDER, TWO MOUNTS. The tally is printed twice on a profile — once in the
  // card, under the section's own headline, and once in the letterhead at the top
  // of the page — and the whole claim of the thing is that its four integers are
  // the graph's four integers. Two copies of this loop is how that stops being
  // true. `gate` names the surface for the switcher's scroll rule and `extra` is
  // the one attribute a copy mounted OUTSIDE the ⚖️ section needs; everything
  // that carries meaning — the counts, the order, the vocabulary, the colours,
  // the panel each control addresses — is identical by construction.
  // ── SAYING WHICH POPULATION A NUMBER IS ABOUT ──────────────────────────────
  // Every caption under a count on this card used to be able to say "issues with
  // a verdict" and be right, because every row in the index had a stated position
  // behind it. Half of them no longer do. A record-only row has no verdict and
  // never will until someone quotes the member, so a caption that calls it one is
  // the same false sentence in the other direction — inventing a said-vs-did
  // result out of a roll call nobody has been asked about.
  //
  // So the captions are built here, once, from the three counts outcomeBuckets
  // keeps apart, and they name whichever populations are actually present:
  //   word only   → "3 issues with a verdict"        (unchanged, to the digit)
  //   record only → "18 issues on the formal record only"
  //   both        → "3 issues with a verdict, 18 on the formal record only"
  // Nothing is added to a profile that has no record-only rows, which is why
  // every existing caption on every existing member reads exactly as it did.
  function _plural(n, one) { return n + ' ' + one + (n === 1 ? '' : 's'); }
  function bucketSub(b) {
    var bits = [];
    if (b.word) bits.push(_plural(b.word, 'issue') + ' with a verdict');
    if (b.formal) bits.push((b.word ? b.formal : _plural(b.formal, 'issue')) + ' on the formal record only');
    return bits.join(', ') || _plural(b.total, 'issue');
  }

  // THE TALLY'S HEADLINE COUNT IS THE TESTED SET. "Across N issues" used to be
  // every row in the index — the coverage piles included — while the percentage
  // beside it was taken over a different set again. N is now b.judged: the issues
  // in Contradicted + Mixed + Backed up, which is exactly the set read() scores
  // (sectionIssueSet), so the three result buckets add up to N and N is the X in
  // the chip's "X of Y tested". The coverage piles are still listed and still
  // reachable; the caption names them as outside the tested set.
  function tallyCaption(b, lead) {
    var n = b.judged || 0;
    var bits = [];
    var lim = (b.buckets.limited || []).length, rec = (b.buckets.record || []).length;
    if (lim) bits.push(lim + ' not testable yet');
    if (rec) bits.push(rec + ' record only');
    return lead + ' ' + n + ' tested issue' + (n === 1 ? '' : 's') +
      (bits.length ? ' (+' + bits.join(', ') + ')' : '');
  }

  function tallyItemsHtml(b, uid, openTok, gate, extra) {
    return DISPLAY_COMP_ORDER.map(function (t) {
      var o = outcomeFor(t);
      if (!o) return '';
      var n = (b.buckets[t] || []).length;
      var on = t === openTok;
      var issues = n + ' issue' + (n === 1 ? '' : 's');
      // A result bucket is a share of the tested set; a coverage pile is not in it.
      var ofWhat = JUDGED_TOKENS[t] ? (' of ' + b.judged + ' tested')
                                    : (', outside the ' + b.judged + ' tested');
      return '<li class="pdxwa-tally-i' + (n ? '' : ' is-zero') + '" style="--pdxwa-col:' + o.col + ';">' +
          '<button type="button" class="pdxwa-tally-b' + (on ? ' is-on' : '') + '"' +
            ' data-pdxwa-seg="' + esc(o.token) + '" data-pdxwa-seg-uid="' + esc(uid) + '"' +
            ' data-pdxwa-gate="' + esc(gate) + '"' + (extra || '') +
            ' aria-pressed="' + (on ? 'true' : 'false') + '"' +
            ' aria-controls="' + esc(uid + '-p-' + _idPart(o.token)) + '"' +
            ' aria-label="' + esc(o.short + ': ' + issues + ofWhat +
              '. Opens that list of issues below.') + '">' +
            '<span class="pdxwa-tally-n">' + n + '</span>' +
            '<span class="pdxwa-tally-lbl">' + esc(o.short) + '</span>' +
          '</button>' +
        '</li>';
    }).join('');
  }

  function tallyHtml(pid) {
    try {
      var b = outcomeBuckets(pid);
      // Same gate as compositionHtml. One chip under a percentage is not a
      // distribution, and a tally with no graph below it has nothing to agree with.
      if (!b || b.total < 2) return '';
      armIndex();
      var uid = ocUid(pid);
      var openTok = (openOutcome(b) || {}).token || '';
      return '' +
        '<div class="pdxwa-tally">' +
          '<div class="pdxwa-tally-k">' +
            esc(tallyCaption(b, 'Across') + ' — tap one to open its list') +
          '</div>' +
          '<ul class="pdxwa-tally-l">' +
            tallyItemsHtml(b, uid, openTok, 'tally', '') +
          '</ul>' +
        '</div>';
    } catch (e) { return ''; }
  }

  // ── THE SAME TALLY, IN THE LETTERHEAD ──────────────────────────────────────
  // The tally above solved the phone, where the ring and the ⚖️ section are the
  // same screen. On a desktop they are not: the ring sits in the letterhead with
  // the photo and the name, and the shape behind it was a scroll away inside §1.
  // So the first glance at a profile — the glance most readers only ever take —
  // showed an average and nothing about whether the record it averages agrees
  // with itself. 82% over four backed-up issues and 82% over two contradictions
  // and two thin rows are the same figure and not remotely the same finding.
  //
  // This mounts those four counts in the header, immediately under the
  // letterhead, on both layouts. It is the same builder, the same buckets, the
  // same panels; the differences are two, and both are about position:
  //   · `data-pdxwa-outside` — this copy is not inside the [data-pdxwa] section,
  //     so the switcher cannot find its index by walking up from the tap. The
  //     attribute is what lets selectBucket() move it and what lets the click
  //     handler resolve the index by uid instead. See both, below.
  //   · gate "header" — a tap from up here is a trip down the page, so the index
  //     is scrolled into view exactly as it is from the strip.
  //
  // WHAT IT IS STILL NOT. Not a second score: four integers, no percentage, no
  // rate, nothing that can be read against the ring beside it. Not a second
  // reading of the record: outcomeBuckets() is memoized per row set, so the
  // header, the bar and the index are literally the same object's counts. Not
  // public: the buckets are formal-lane, and the public record is counted on the
  // rows far below, blended into nothing here.
  //
  // AND IT DOES NOT INVENT A SHAPE. Below the two-issue floor it renders nothing
  // at all — an empty host, no frame, no zeroes. Four greyed zeroes under a
  // letterhead read as four findings ("nothing contradicted!") when what is
  // actually true is that the engine has not tested enough to have a shape. The
  // card's own limited-record notice is where a thin profile is explained, and it
  // says so in words.
  // ── AND THE OTHER LANE, AS COUNTS, ON ONE LINE ─────────────────────────────
  // The four counts above are the FORMAL shape. The reported record is a separate
  // test of the same stances and it is already counted on every row and in the
  // dossier — but not anywhere a reader who never opens ⚖️ Word vs Action would
  // meet it, which meant the letterhead's summary of a profile silently ended at
  // one lane.
  //
  // FOUR RULES, and they are the same four that let the counts above sit under a
  // percentage at all:
  //   · COUNTS ONLY. No percentage, no rate, no ratio. The wall between the lanes
  //     is that one of them is rated and the other is not, and a public figure up
  //     here would erase it in a single glance.
  //   · NOT A SECOND SCORE, AND IT SAYS SO. PDXConsistency's own boundary tag —
  //     "Not in Direction Match" — is printed with the numbers, not left to a
  //     tooltip, because this line sits closer to the ring than anything else on
  //     the page that is not in the ring.
  //   · NOT DERIVED HERE. publicShape() walks publicTally(), which is the one
  //     place the directions are named and counted. This file does no arithmetic
  //     on the public lane and invents no vocabulary for it.
  //   · NOTHING TO SAY, NOTHING PRINTED. Gated on `directional`: a profile with
  //     items on file but nothing pointing either way has no shape to show, and
  //     "0 cut against · 0 back it up" under a letterhead reads as a finding.
  //
  // It is deliberately NOT a control. The four counts above are the header's one
  // gateway into a list; a second door up here — into a lane that has no bucket
  // index to land in — would be a jump with nowhere honest to arrive.
  function headerPublicHtml(pid) {
    try {
      var CS = window.PDXConsistency;
      if (!CS || typeof CS.publicShape !== 'function') return '';
      var t = CS.publicShape(pid);
      if (!t || !t.directional || !t.text) return '';
      var span = t.issues + ' issue' + (t.issues === 1 ? '' : 's');
      return '<p class="pdxwa-hpub" title="' +
          esc(t.note + ' Counted across ' + span + ' with something on file.') + '">' +
          '<span class="pdxwa-hpub-k">' + esc(t.lane) + '</span>' +
          '<span class="pdxwa-hpub-v">' + esc(t.text) + '</span>' +
          '<span class="pdxwa-hpub-tag">' + esc(t.tag) + '</span>' +
        '</p>';
    } catch (e) { return ''; }
  }

  function headerTallyHtml(pid) {
    try {
      var b = outcomeBuckets(pid);
      if (!b || b.total < 2) return '';
      armIndex();
      var uid = ocUid(pid);
      var openTok = (openOutcome(b) || {}).token || '';
      return '' +
        '<div class="pdxwa-tally pdxwa-htally">' +
          '<div class="pdxwa-tally-k">' +
            esc('The shape behind it — ' + tallyCaption(b, 'across') + ', tap one to open its list') +
          '</div>' +
          '<ul class="pdxwa-tally-l">' +
            tallyItemsHtml(b, uid, openTok, 'header', ' data-pdxwa-outside="' + esc(uid) + '"') +
          '</ul>' +
          headerPublicHtml(pid) +
        '</div>';
    } catch (e) { return ''; }
  }

  // The host is emitted whether or not there is a shape to put in it, because the
  // header is built from the synchronous word ledger while the roll-call record is
  // still in flight: a profile that has no shape at first paint usually has one a
  // moment later, and a mount that returned '' would have nothing left in the DOM
  // to grow into. Empty host, no chrome — `.pdxwa-htally-host:empty` collapses it.
  function bindHeaderTally(uid, pid) {
    if (!window.addEventListener) return;
    var handler = function (ev) {
      var host = document.querySelector('[data-pdxwa-htally="' + uid + '"]');
      if (!host) { window.removeEventListener('pdx-consistency-warm', handler); return; }
      if (ev && ev.detail && ev.detail.pid && String(ev.detail.pid) !== String(pid)) return;
      try {
        host.innerHTML = headerTallyHtml(pid);
        // Fresh markup opens on the DEFAULT bucket, which is not necessarily the
        // one the reader is on. This listener runs before the section's own
        // repaint (it is bound first, from the header), so the index in the DOM
        // is still the pre-warm one and still carries the reader's choice — read
        // it back rather than silently disagreeing with the list on screen.
        reflectOpenBucket(ocUid(pid));
      } catch (e) {}
    };
    window.addEventListener('pdx-consistency-warm', handler);
  }

  function headerTallyMount(pid) {
    try {
      var uid = ('htally-' + String(pid) + '-' + (++_seq)).replace(/[^A-Za-z0-9_-]/g, '');
      var inner = headerTallyHtml(pid);
      try { setTimeout(function () { bindHeaderTally(uid, pid); }, 0); } catch (e) {}
      return '<div class="pdxwa-htally-host" data-pdxwa-htally="' + esc(uid) + '">' + inner + '</div>';
    } catch (e) { return ''; }
  }

  // ── HOW MUCH RECORD, AND OVER WHAT SPAN — THE TAIL OF THE HEADER STACK ─────
  // The letterhead now answers three questions in the order a reader asks them:
  // the ring says how much of their word their record backs up and how much of it
  // was tested; the tally above says what shape that average came out of; and this
  // block says how much record there IS behind both, and — where a term scope
  // exists at all — which span the figure covers.
  //
  // That third question is the one the top of a profile kept leaving to a scroll.
  // 82% over four issues is a different finding depending on whether the file
  // behind it is twelve mapped votes or two hundred, and a reader who has to reach
  // the Official Record to learn which is a reader who has already decided.
  //
  // WHAT IT IS NOT.
  //   · Not a second read. Neither line is computed here: the member lane prints
  //     window._pdxMappedSummaryText over window._pdxRecordMappedCounts — the same
  //     sentence over the same warm cache the Official Record's entry line uses —
  //     and the executive lane prints PDXExecRecord.volumeText over that module's
  //     own summary, which is the first clause of the label rendered below. One
  //     builder each, so the header cannot describe our file in words the section
  //     it summarises would not use.
  //   · Not a second score. No percentage, no rate, no verdict, no colour keyed to
  //     a figure. The scope note names a span and says the score above contains
  //     it; it prints no number of its own, which is why the current-term SLICE
  //     stays where it already shipped, inside the card, and only its containment
  //     is said up here.
  //   · Not a navigator. The lines below are display-only mirrors — the four counts
  //     above them are the header's one gateway, and this pass adds no second one.
  //   · Not a claim of completeness. Both builders carry their own thinness caveat
  //     at low N and their own "counted from what we hold" tooltip, and when
  //     nothing is warm they return nothing at all rather than a zero.
  function headerDepthHtml(pid) {
    try {
      var txt = '', tip = '';
      if (isExecLane(pid)) {
        var X = window.PDXExecRecord;
        if (X && typeof X.summary === 'function' && typeof X.volumeText === 'function') {
          // All terms, because the figure this line sits under is the whole record.
          // Asking for the current term here would put a narrower denominator under
          // an all-time percentage, which is the mismatch the scope note exists to
          // prevent rather than to introduce.
          var sum = X.summary(pid, { allTerms: true });
          if (sum) {
            txt = X.volumeText(sum) || '';
            if (txt && typeof X.summaryTip === 'function') tip = X.summaryTip(sum) || '';
          }
        }
      } else if (typeof window._pdxRecordMappedCounts === 'function' &&
                 typeof window._pdxMappedSummaryText === 'function') {
        // Printed line: the whole record's figures when it runs past one page.
        var counts = (typeof window._pdxRecordMappedDisplayCounts === 'function')
          ? window._pdxRecordMappedDisplayCounts(pid) : window._pdxRecordMappedCounts(pid);
        if (counts && counts.votes) {
          txt = window._pdxMappedSummaryText(counts, pid) || '';
          if (txt && typeof window._pdxMappedSummaryTip === 'function') {
            tip = window._pdxMappedSummaryTip(counts, pid) || '';
          }
        }
      }
      if (!txt) return '';
      return '' +
        '<div class="pdxwa-hdepth"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' +
          '<span class="pdxwa-hdepth-ico" aria-hidden="true">🗂️</span>' +
          '<span class="pdxwa-hdepth-t">' + esc(txt) + '</span>' +
        '</div>';
    } catch (e) { return ''; }
  }

  // The scope note. Words only, and only where a term scope is a real distinction:
  // a member's roll-call record is not term-filtered anywhere in this engine, so
  // saying "all terms" on their profile would name a difference that does not
  // exist. The sentence is the containment half of the card's own slice note, which
  // is the half that stops two spans reading as two rival findings — the slice's
  // FIGURE stays in the card, because a second percentage in the letterhead is the
  // exact thing the ring is one number to avoid.
  function headerScopeHtml(pid) {
    try {
      var sl = sliceApplies(pid);
      if (!sl.applicable) return '';
      var termLabel = sl.term ? 'Current term (' + sl.term + ')' : 'Current term';
      return '' +
        '<div class="pdxwa-hscope">' +
          '<span class="pdxwa-hscope-tie" aria-hidden="true">↳</span>' +
          '<span class="pdxwa-hscope-t">' +
            esc(termLabel + ' is counted inside the score above — that figure is the whole record, every term.') +
          '</span>' +
        '</div>';
    } catch (e) { return ''; }
  }

  function headerStackHtml(pid) {
    var depth = headerDepthHtml(pid);
    var scope = headerScopeHtml(pid);
    // Nothing true to say yet → no frame, no rule, no reserved row. Same rule the
    // tally host follows, and for the same reason: an empty strip under a name
    // reads as something withheld.
    if (!depth && !scope) return '';
    return '<div class="pdxwa-hstack">' + depth + scope + '</div>';
  }

  // Emitted on every profile whether or not there is anything in it yet, because
  // the member lane's counts come off the roll-call cache and that cache is still
  // in flight when the header is built. Empty host, no chrome — repainted by the
  // same `pdx-consistency-warm` event the tally listens for.
  function bindHeaderStack(uid, pid) {
    if (!window.addEventListener) return;
    var handler = function (ev) {
      var host = document.querySelector('[data-pdxwa-hstack="' + uid + '"]');
      if (!host) { window.removeEventListener('pdx-consistency-warm', handler); return; }
      if (ev && ev.detail && ev.detail.pid && String(ev.detail.pid) !== String(pid)) return;
      try { host.innerHTML = headerStackHtml(pid); } catch (e) {}
    };
    window.addEventListener('pdx-consistency-warm', handler);
  }

  function headerStackMount(pid) {
    try {
      var uid = ('hstack-' + String(pid) + '-' + (++_seq)).replace(/[^A-Za-z0-9_-]/g, '');
      var inner = headerStackHtml(pid);
      try { setTimeout(function () { bindHeaderStack(uid, pid); }, 0); } catch (e) {}
      return '<div class="pdxwa-hstack-host" data-pdxwa-hstack="' + esc(uid) + '">' + inner + '</div>';
    } catch (e) { return ''; }
  }

  // ── THE LETTERHEAD BADGE — THE FIGURE, THE WORD, AND A WAY DOWN ──────────
  // One chip in the identity block: the percentage, the verdict in the same words
  // the section below prints, and nothing else. It is what is left of the header
  // stack — the four-count tally and the record-depth lines used to hang off the
  // letterhead as full-width strips, and both of them said, above the fold, what
  // ⚖️ Word vs Action says in full further down. Three blocks of the same finding
  // stood between the top of a profile and 🌳 All Issues by Topic. One chip does not.
  //
  // SECONDARY BY CONSTRUCTION. It takes the size, weight and shape of the status
  // pills it sits beside (.profile-status-monitoring, the depth badge), not the
  // ring's. The ring is still the headline read; this is the one-line version of
  // it, and the colour on the numeral is the only thing it borrows from the
  // verdict. Its job beyond naming the figure is to be a door: tapping it scrolls
  // to #pdxsec-wordaction, the section that explains where the figure came from.
  //
  // NO SECOND ARITHMETIC. read() is the same call the ring and the section make,
  // against the same ledger, so the three cannot disagree by construction. Below
  // the tested floor read() returns a null pct, and a chip reading "—%" beside a
  // person's name is worse than no chip at all — so nothing renders.
  //
  // …AND THE DENOMINATOR TRAVELS WITH THE FIGURE. "100% · Backs it up" beside a
  // person's name, on a page that also carries a hundred formal acts, reads as a
  // product grade — and most of the time it is standing on three statements. Of
  // the chips this app can currently paint, 102 of 187 sit on exactly
  // MIN_TESTED_ITEMS tested items: the publication floor, and not one item more.
  // The two facts a reader needs in order to size that percentage — how many
  // statements were tested, and how many were on offer to test — were printed
  // only in the section a screen below, which is the section this chip is a door
  // to. So the chip says them, in the same words the apparatus label and the
  // Official Record feed row already use for the same fraction, both of which are
  // built exactly this way ("15 of 26 tested"). No new sentence was written for
  // this and no figure is assembled here: `tested` and `scorable` arrive on the
  // same read() the percentage does.
  //
  // ANNOTATED, NOT SUPPRESSED, AND NO NEW FLOOR. Below MIN_TESTED_ITEMS read()
  // still returns a null pct and this still renders nothing — that gate is
  // untouched. Above it, every read that painted a chip yesterday paints one
  // today: a three-of-three read is not hidden here, it is LABELLED, which is the
  // honest treatment of a figure that is true and thin. Suppressing above the
  // publication floor would be this one surface inventing a second, higher floor
  // that nothing else in the stack agrees with, and a reader who saw a chip on one
  // profile and none on the next would have no way to know why.
  //
  // AND IT IS STILL NOT A RANK. Two integers do not make the chip sortable: no
  // surface reads them back, nothing orders on them, and the chip remains one
  // door to one section. It does not replace the formal record brief — that is a
  // different lane, about a different question, and this says nothing about it.
  //
  // …AND THE FIGURE IS THE SECTION'S, NOT A SECOND READING OF THE SAME LEDGER.
  // The percentage and both integers now arrive as ONE OBJECT from figure() — the
  // owner the ⚖️ section prints from — rather than from a read() this builder took
  // for itself. They had already come apart in the wild: the chip on /p/lee read
  // "84% · 5 of 14 tested" while the section a screen below read 72% over 15 of
  // 26. Two honest prints of two different moments, which on one page is a lie,
  // and the denominator made it a louder one, because now there were two sets.
  //
  // AND WHERE BOTH CANNOT BE SAID, NOTHING IS. `shows` is the whole gate: a
  // percentage AND a set to size it, or no chip. A figure with a smaller, quieter
  // set behind it is the exact impression the fraction was added to remove, and it
  // is not one this control is allowed to give by falling back.
  function compactBadgeHtml(pid, p) {
    try {
      var f = figure(pid, p);
      if (!f.shows) return '';
      var v = f.verdict;
      var label = (v && v.label) ? v.label : FRAME.metric;
      var col = (v && v.color) || '#9fb4d4';
      // The section's own words for the same two integers, built once, in the
      // owner, and printed here — in the visible text and in the accessible name,
      // which is the same sentence and not a shortened one.
      var den = f.fraction;
      var few = (f.read && f.read.few) ? f.read.few.label : '';
      return '<button type="button" class="pdxwa-cbadge" data-pdxwa-cbadge="' + esc(String(pid)) + '"' +
        jumpAttr('pdxsec-wordaction') +
        ' data-pdxwa-fig="' + esc(f.stamp) + '"' +
        ' aria-label="' + esc(f.pct + '% ' + FRAME.metric + ', ' + den + ' — ' +
          label + '. Open ' + FRAME.label + '.') + '">' +
          '<span class="pdxwa-cbadge-pct" style="color:' + col + ';">' + f.pct + '%</span>' +
          '<span class="pdxwa-cbadge-sep" aria-hidden="true">·</span>' +
          '<span class="pdxwa-cbadge-den">' + esc(den) + '</span>' +
          '<span class="pdxwa-cbadge-sep" aria-hidden="true">·</span>' +
          '<span class="pdxwa-cbadge-lbl">' + esc(label) + '</span>' +
        '</button>' +
        (few ? '<span class="pdxwa-cbadge-few" style="display:block;font-size:0.6rem;color:#9fb4d4;">' + esc(few) + '</span>' : '');
    } catch (e) { return ''; }
  }

  // LIMITED RECORD CHIP: the result, the count it rests on, and no verdict word.
  // Its own builder, so compactBadgeHtml above stays the full read's chip exactly
  // as it was: a face that asks for that one still gets nothing below the floors.
  function limitedChipHtml(pid, p) {
    try {
      var lf = figure(pid, p);
      if (lf.shows || !lf.limited) return '';
      return '<button type="button" class="pdxwa-cbadge pdxwa-cbadge-lim" data-pdxwa-cbadge="' + esc(String(pid)) + '"' +
        jumpAttr('pdxsec-wordaction') +
        ' data-pdxwa-fig="' + esc(lf.stamp) + '"' +
        ' aria-label="' + esc(lf.limited.pct + '% ' + FRAME.metric + '. ' + lf.limited.label + '. Open ' + FRAME.label + '.') + '">' +
          '<span class="pdxwa-cbadge-pct" style="color:' + LIMITED_COLOR + ';">' + lf.limited.pct + '%</span>' +
          '<span class="pdxwa-cbadge-sep" aria-hidden="true">·</span>' +
          '<span class="pdxwa-cbadge-den">' + esc(lf.limited.label) + '</span>' +
        '</button>';
    } catch (e) { return ''; }
  }
  function chipOrLimitedHtml(pid, p) { return compactBadgeHtml(pid, p) || limitedChipHtml(pid, p); }

  // Same host discipline as the two strips above, and for the same reason: the
  // letterhead is built from the synchronous word ledger while the roll-call
  // record is still in flight, so on a member profile read() has no percentage yet
  // at first paint and compactBadgeHtml() correctly returns nothing. A bare string
  // mount would leave no node for the figure to arrive into a moment later, and
  // the chip would be a thing that only ever appeared on profiles whose record was
  // already warm. Empty host, no chrome — `.pdxwa-cbadge-host:empty` collapses it
  // so a cold letterhead carries no stray gap between its badges.
  // …AND IT REPAINTS ON THE SAME CONTRACT THE SECTION AND THE RING USE. This
  // listened for one event, matched `detail.pid` strictly, and dropped its
  // subscription the first time the host was missing — so a chip could hold its
  // first-paint read for the life of the page while the section beside it showed a
  // later one. That is the drift, and it is fixed by not having a second contract:
  // armFigureRepaint is the ring's, reused. See the wall beside it.
  function bindCompactBadge(uid, pid, p) {
    armFigureRepaint(function () {
      return document.querySelector('[data-pdxwa-cbadge-host="' + uid + '"]');
    }, pid, function (host) {
      host.innerHTML = chipOrLimitedHtml(pid, p);
    });
  }

  function compactBadgeMount(pid, p) {
    try {
      var uid = ('cbadge-' + String(pid) + '-' + (++_seq)).replace(/[^A-Za-z0-9_-]/g, '');
      var inner = chipOrLimitedHtml(pid, p);
      try { setTimeout(function () { bindCompactBadge(uid, pid, p); }, 0); } catch (e) {}
      return '<span class="pdxwa-cbadge-host" data-pdxwa-cbadge-host="' + esc(uid) + '">' + inner + '</span>';
    } catch (e) { return ''; }
  }

  // ── THE ROW IS THE TAP TARGET ──────────────────────────────────────────────
  // Every row in the index opens the issue dossier for that politician and that
  // issue — the same assembled sheet the stance rows open, built once in
  // consistency.js and reused whole. The BUTTON is the row, not a chevron inside
  // it: a one-line row with a small affordance at the end is a row a reader has to
  // aim at, and this list is read on a phone.
  //
  // `origin` is the row's own id, and it is what makes the trip reversible. The
  // dossier keeps it, prints a return control, and puts the reader back on this
  // line in this bucket rather than at the top of the section they came from.
  //
  // WHAT STAYS ON THE ROW. Issue, what they said, how it came out, and the two
  // qualifications that change how the result should be read. Everything else —
  // which instruments, which way each one pointed, what the deciding record set
  // aside, where the issue lands in the score — is one tap down. A row carrying
  // its own explanation is a row nobody taps, and then the dossier exists for
  // nothing.
  // ── THE PUBLIC LANE, ON THE INDEX ROW ──────────────────────────────────────
  // The formal result on these rows has always been the whole row: the bucket cue,
  // the receipt count, the lane noun. The public record was reachable only by
  // opening the dossier, which means at the layer where readers actually skim, a
  // record with two sourced items cutting against a stated position looked exactly
  // like a record with nothing on file at all.
  //
  // So the tally ships beside the formal result — counts only, in the same words
  // the stance rows use, read from the same row model, through
  // PDXConsistency.publicTally so the two surfaces cannot drift.
  //
  // FOUR THINGS THIS DELIBERATELY DOES NOT DO:
  //   · No PUBLIC-lane percentage, and no second profile score. The row face does
  //     now carry a figure — see _outcomePct — but it is the issue's own, it is
  //     labelled with the issue's own name for it, and it is drawn at row scale.
  //     The public tally beside it stays counts-only: a percentage here would be a
  //     second measurement of the same row by the lane that did not decide it.
  //   · No merge into the result cue. The cue is the formal verdict's word; a
  //     public item has never moved it and must not look like it could.
  //   · No nesting inside the row button. A <button> inside a <button> is invalid
  //     markup that browsers repair unpredictably — the public tap is a SIBLING
  //     inside the same <li>, with its own attribute names so the row's own
  //     handler, its counts and its origin-id contract are untouched.
  //   · No silence when empty. "Nothing on file yet" is the answer for most issues
  //     on most profiles, it is true, and it is the state a reader can do something
  //     about — the tap still opens the dossier, on the coverage gap and its lead
  //     composer rather than on a column of receipts.
  function _outcomePub(r, rid) {
    var t = null;
    try {
      var CS = window.PDXConsistency;
      if (CS && typeof CS.publicTally === 'function') t = CS.publicTally(r);
    } catch (e) { t = null; }
    // Fail closed: no model, no line. An index that invents its own tally when the
    // shared one is unavailable is an index that can disagree with the stance row.
    if (!t) return '';
    var tip = t.text + ' — ' + t.note;
    return '<button type="button" class="pdxwa-oc-pub' + (t.empty ? ' pdxwa-oc-pub-0' : '') + '"' +
        ' data-pdxwa-pub="' + esc(r.key) + '" data-pdxwa-pub-pid="' + esc(String(r.pid)) + '"' +
        ' data-pdxwa-pub-origin="' + esc(rid) + '"' +
        ' data-pdxwa-pub-state="' + (t.empty ? 'empty' : 'tally') + '"' +
        ' aria-label="' + esc(t.cta + ' — ' + r.label + ': ' + tip) + '"' +
        ' title="' + esc(tip) + '">' +
        '<span class="pdxwa-oc-pub-k">' + esc(t.lane) + '</span>' +
        // The lane's subject, after its status. "Outside the score" answers the
        // question the reader has next to a percentage; this answers the one they
        // have immediately after. Lower case and quiet on purpose — a second
        // condensed caps run beside the first would read as a second key.
        '<span class="pdxwa-oc-pub-sub">' + esc('· ' + (t.laneSub || '')) + '</span>' +
        '<span class="pdxwa-oc-pub-t">' + esc(t.text) + '</span>' +
        '<span class="pdxwa-oc-pub-tag">' + esc(t.tag) + '</span>' +
        '<span class="pdxwa-oc-pub-go" aria-hidden="true">›</span>' +
      '</button>';
  }

  // ── THE PER-ISSUE FIGURE, ON THE ROW FACE ──────────────────────────────────
  // The row face has to answer "how did this issue come out" well enough that a
  // reader can decide whether to open it. The bucket cue gives the direction of
  // the finding; this gives its degree. Without it, a row that matched on eleven
  // of twelve instruments and a row that scraped through read as the same green
  // line, and the only way to tell them apart was to open both.
  //
  // IT IS THE STANCE ROW'S FIGURE, NOT A NEW ONE. Read from
  // PDXConsistency.rowResult — the same helper the tree's leaves and the issue
  // dossier print from — so one issue cannot carry two percentages on one profile. Fail
  // closed: no helper, or a row that is not tested, prints nothing at all rather
  // than a zero or a dash that would read as a result.
  //
  // WHY IT CANNOT BE MISTAKEN FOR THE PROFILE'S SCORE. Three things keep it
  // scoped, and all three are load-bearing:
  //   · It is inside the row, after the issue's own name, at row type scale — the
  //     headline % is a display-size number in its own block a screen above.
  //   · It carries its metric's name and the word "this issue alone" in the label
  //     a screen reader gets, so it is never an unqualified percentage.
  //   · It is drawn only for a row the FORMAL lane decided. rowResult also returns
  //     a figure for a row the public record resolved, under its own name
  //     ("Public-record match"), and the stance rows print that — they have the
  //     room to name a lane in full and the surface exists to compare the two.
  //     This index does not print it. ⚖️ Word vs Action is the score's own
  //     section; a percentage appearing on a row inside it because three receipts
  //     landed is indistinguishable, at a glance and at 0.68rem, from the public
  //     lane entering the score. The receipts are still on the row — the tally
  //     beside it counts them — they just do not get a rate here. Fail closed:
  //     no helper, an untested row, or any basis but the formal one prints nothing
  //     at all rather than a number the score did not authorise.
  function _outcomePct(r) {
    var res = null;
    try {
      var CS = window.PDXConsistency;
      if (CS && typeof CS.rowResult === 'function') res = CS.rowResult(r);
    } catch (e) { res = null; }
    if (!res || res.state !== 'tested' || typeof res.pct !== 'number') return { html: '', aria: '' };
    // The lane gate. 'Direction match' is rowResult's name for the formal
    // arithmetic; anything else came from a lane that is outside this section.
    if (res.metric !== 'Direction match') return { html: '', aria: '' };
    return {
      pct: res.pct,
      // Spoken in full, because a bare "78%" read out after an issue name is the
      // one form of this that COULD be heard as the profile's score.
      aria: ' · Formal Direction Match on this issue alone: ' + res.pct + '%',
      html: '<span class="pdxwa-oc-pct" style="--pdxwa-col:' + ((res.color || '#9fb4d4')) + ';"' +
          ' title="' + esc('Formal Direction Match on ' + r.label + ' alone — the scored lane, ' +
            'not this profile’s overall score') + '">' +
          '<span class="pdxwa-oc-pct-v">' + res.pct + '%</span>' +
          // THE LABEL NAMES THE LANE, NOT JUST THE SCOPE. "this issue" answered the
          // wrong half of the question: it walled the figure off from the profile
          // score and said nothing about which of the row's two signals it came from.
          // A reader looking at a percentage here and a receipt tally one line below
          // needs the percentage to say "formal" out loud, because the tally now says
          // "outside the score" out loud. Wrapped rather than truncated — the label is
          // the reason the figure is allowed on the row face at all.
          '<span class="pdxwa-oc-pct-l">Formal · Direction Match · this issue</span>' +
        '</span>'
    };
  }

  // THE ROW SPEAKS FOR THE BUCKET IT IS FILED UNDER. outcomeBuckets() files a
  // row by the tested set read() scores, and that is not always the row's own
  // verdict: a row whose stated word was written up from the record (the
  // circularity rule) keeps its own Contradicted / Backed up verdict but is filed
  // under "Not enough on file", and a row with no stated position is filed under
  // "Record only". Printing the row's own word and figure there put a
  // Contradicted 50% under "Not enough on file" — thirteen labelled results on a
  // profile whose header and summary count six. So the cue is the filed bucket's
  // word, and the per-issue figure is printed only in the three result buckets,
  // which are exactly the issues the header percentage is taken over.
  //
  // And the outside-the-score line is printed only where the row has no
  // Direction Match result on its face. A row already showing its figure and a
  // Contradicted, Mixed or Backed up word has its answer; the public receipts
  // stay one tap away in the dossier and are counted in the index's foot.
  function _outcomeRow(r, fileTok) {
    var tok = fileTok || r.verdict.token;
    var o = outcomeFor(tok);
    var judged = !!JUDGED_TOKENS[tok];
    // The "N receipts" count beside "N votes" repeated the same number on
    // nearly every card (33 receipts / 33 votes), so the card face drops it
    // (Dec 26 2026). The receipts stay one tap away in the dossier.
    var rcptTxt = '';
    // The politician's own stated stance, as the snippet the card was missing.
    var stanceSnip = '';
    try {
      stanceSnip = (r.stance && r.stance.text) ? String(r.stance.text).replace(/\s+/g, ' ').trim() : '';
    } catch (eS) { stanceSnip = ''; }
    if (stanceSnip.length > 180) stanceSnip = stanceSnip.slice(0, 177).replace(/\s+\S*$/, '') + '…';
    // The action lane is always named, zeros included, so a card reads
    // "0 executive actions" or "5 votes" instead of silently dropping an empty side.
    var actN = +r.evidence.actions || 0;
    var actTxt = r.verdict.basis === 'public_record'
      ? 'public record · ' + _laneNoun(r, actN)
      : _laneNoun(r, actN);
    // Same issue, same colour, one section down. These rows sit inside a bucket
    // whose heading already carries the outcome colour, so without this the only
    // colour on the line belonged to the bucket it happened to fall into — and
    // healthcare in one bucket looked like nothing to do with healthcare in the
    // next. The spine is the issue; the bucket heading keeps the outcome. Both
    // travel into the dossier header on the tap.
    var skin = issueSkin(r.key);
    // The same two flags the top rows carry, at one-line scale. Without them a
    // struck-down row and an in-force row are the same line in the same green
    // bucket — and the whole point of a bucket is that a reader can stop reading
    // closely inside it.
    var flags = flagsHtml(r, 'pdxwa-oc-flag');
    // The spine restyle follows the chip, including when the chip is the new
    // single-measure one — a row that reads deep by item count and rests on one
    // document gets the same dashed spine a thin row does.
    var friction = (isContested(r) ? ' pdxwa-oc-row-x' : '') +
      ((isThin(r) || singleMeasure(r)) ? ' pdxwa-oc-row-thin' : '');
    // A stable per-issue id, so another surface can land a reader on THIS issue's
    // line in the score rather than on the top of the section. Built from the same
    // (pid, key) pair every surface already agrees on; see wordActionRowId() in
    // consistency.js, which must build the same string.
    var rid = 'pdxwa-oc-' + _idPart(r.pid) + '-' + _idPart(r.key);
    var pct = judged ? _outcomePct(r) : { html: '', aria: '' };
    // The row's verdict cue is the five-tier word for this topic's own percentage,
    // in that tier's colour (shared ladder: window._pdxHeadlineVerdict).
    var cueO = o;
    if (judged && typeof pct.pct === 'number' && typeof window._pdxHeadlineVerdict === 'function') {
      var cueH = window._pdxHeadlineVerdict(pct.pct);
      if (cueH) cueO = { short: cueH.label, col: cueH.color };
    }
    var scored = judged && !!pct.html;
    // STATED OR VOTING PATTERN, on every row in every bucket — consistency.js's
    // stanceCoverage, so the index, the stance rows and the drawer agree.
    var cov = null;
    try {
      var CSc = window.PDXConsistency;
      if (CSc && typeof CSc.stanceCoverage === 'function') cov = CSc.stanceCoverage(r.pid, r.key);
    } catch (eC) { cov = null; }
    // A stated row keeps its own stance wording after the lead ("Stated: Cut
    // taxes"); a voting pattern is the record's side and never says "Stated".
    var said = !cov ? (r.stance.label || '')
      : cov.kind === 'stated' ? (cov.lead + ' ' + (r.stance.label || cov.sideLabel))
      : cov.chip;
    var evN = 0;
    if (r && r.evidence && typeof r.evidence.public === 'number' && r.evidence.public > 0) evN = r.evidence.public;
    else if (r && r.stance && Array.isArray(r.stance.evidence) && r.stance.evidence.length) evN = r.stance.evidence.length;
    else if (r && r.stance && typeof r.stance.evidenceCount === 'number' && r.stance.evidenceCount > 0) evN = r.stance.evidenceCount;
    var evBadge = (said && evN > 0) ? '<span class="pdxwa-oc-ev">' + evN + ' evidence</span>' : '';
    var aria = 'Open the issue dossier: ' + r.label +
      ((cueO || o) ? ' — ' + (cueO || o).short : '') + (said ? ' · ' + said : '') + (cov ? ' · ' + cov.label : '') + pct.aria;
    return '<li class="pdxwa-oc-li" id="' + esc(rid) + '" data-pdxwa-issue="' + esc(r.key) + '">' +
        '<button type="button" class="pdxwa-oc-row' + skin.cls + friction + '" style="' + skin.style + '"' +
          ' data-pdxwa-dos="' + esc(r.key) + '" data-pdxwa-dos-pid="' + esc(String(r.pid)) + '"' +
          ' data-pdxwa-dos-origin="' + esc(rid) + '"' +
          ' aria-label="' + esc(aria) + '">' +
          '<span class="pdxwa-oc-main">' +
            '<span class="pdxwa-oc-issue">' + esc(r.label) + '</span>' +
            (said ? '<span class="pdxwa-oc-said"' + (cov ? ' data-pdx-cov-chip="' + esc(cov.kind) + '"' : '') + '>' + esc(said) + '</span>' : '') +
            evBadge +
            (cov ? '<span class="pdxwa-oc-cov pdx-cov pdx-cov-' + esc(cov.kind) + '" data-pdx-cov="' + esc(cov.kind) + '">' + esc(cov.label) + '</span>' : '') +
            (stanceSnip ? '<span class="pdxwa-oc-snip">“' + esc(stanceSnip) + '”</span>' : '') +
            flags +
          '</span>' +
          '<span class="pdxwa-oc-go" aria-hidden="true">›</span>' +
          // Card footer: left side pairs the verdict cue ("Backed it up") with
          // receipts; right side pairs votes/actions with the per-issue figure.
          // Both stay inside .pdxwa-oc-res as one unit.
          (o || pct.html || rcptTxt || actTxt
            ? '<span class="pdxwa-oc-res">' +
                '<span class="pdxwa-oc-pair pdxwa-oc-pair-l">' +
                  (o ? '<span class="pdxwa-oc-cue" style="color:' + (cueO || o).col + ';border-color:' + (cueO || o).col + '55;">' +
                         esc((cueO || o).short) + '</span>' : '') +
                  (rcptTxt ? '<span class="pdxwa-oc-meta pdxwa-oc-meta-rcpt">' + esc(rcptTxt) + '</span>' : '') +
                '</span>' +
                '<span class="pdxwa-oc-pair pdxwa-oc-pair-r">' +
                  (actTxt ? '<span class="pdxwa-oc-meta pdxwa-oc-meta-act">' + esc(actTxt) + '</span>' : '') +
                  pct.html +
                '</span>' +
              '</span>'
            : '') +
        '</button>' +
        (scored ? '' : _outcomePub(r, rid)) +
      '</li>';
  }

  // ── THE ISSUE INDEX — FOUR BUCKETS, ONE SWITCHER ───────────────────────────
  // This block used to be one stack: the two sharp buckets open, everything else
  // behind a single "Show 3 more issues" fold. Two things were wrong with that.
  // The fold named its contents but not their shape, so a reader could not tell a
  // record with nine clean issues from one with three clean and six untested
  // without opening it — the other outcomes were only partially revealed. And a
  // fold is where reading stops, so the buckets that reached it were, in practice,
  // buckets nobody saw.
  //
  // It is now an index. Every bucket that has rows gets a chip in the switcher
  // with its own count and its own colour, so the SHAPE of the record is on the
  // face whether or not anything is opened; and every bucket is one tap from
  // there. Nothing is behind a fold.
  //
  // TWO SURFACES, ONE SELECTION. The switcher sets `.is-on` on exactly one panel,
  // and so does the shape strip above it — the counts and the bar segments in that
  // strip are the same control set pointed at these panels, which is why both are
  // built from openOutcome() and ocUid(). One bucket is on screen at a time at
  // every width: the strip is the map, this is the list it opens. A reader who
  // wants all four at once has the flat mode at the foot. No second render path,
  // no width sniffing in JS, and the same DOM on both screens — so a resize cannot
  // lose a reader's place.
  //
  // WHAT THIS IS NOT. It is not a second scoreboard. No bucket prints a
  // percentage, and the denominator is stated once, in words, at the foot. The one
  // number on this profile is the Direction Match above.
  //
  // ALL FOUR BUCKETS, ALWAYS, INCLUDING AT ZERO. This block used to render only
  // the buckets that had rows. That reads as an honest economy and is not one:
  // "Contradicted" simply vanished from a record with no contradictions, so the
  // switcher silently changed its own vocabulary from profile to profile, and a
  // reader had no way to tell "we found none" from "we do not look for that here".
  // Zero is a finding, and on this card it is often the most important one. Every
  // bucket now gets its chip, its count and its panel whatever the count, and an
  // empty panel says so in words instead of showing an empty list.
  function outcomesHtml(pid) {
    try {
      var b = outcomeBuckets(pid);
      if (!b) return '';
      armIndex();
      var buckets = b.buckets;
      var countOf = function (o) { return (buckets[o.token] || []).length; };
      // The full, fixed vocabulary — not a filtered subset of it.
      var live = displayOutcomes();
      // Which bucket the index opens on — decided in openOutcome() rather than here,
      // because the shape strip above has to highlight the SAME one. See openOutcome.
      var sel = openOutcome(b) || live[0];
      var uid = ocUid(pid);
      var panelId = function (o) { return uid + '-p-' + _idPart(o.token); };
      var tabId = function (o) { return uid + '-t-' + _idPart(o.token); };

      var tabs = live.map(function (o) {
        var on = (o === sel);
        var n = countOf(o);
        // An empty bucket keeps its tap target and its aria wiring — it is a real
        // panel with a real answer in it — and gives up contrast, so the row of
        // chips still reads worst-first without a zero shouting for attention.
        return '<button type="button" role="tab" id="' + esc(tabId(o)) + '"' +
            ' class="pdxwa-oc-tab' + (on ? ' is-on' : '') + (o.secondary ? ' pdxwa-oc-tab-2nd' : '') +
              (n ? '' : ' is-zero') + '"' +
            ' style="--pdxwa-col:' + o.col + ';"' +
            ' data-pdxwa-seg="' + esc(o.token) + '" data-pdxwa-seg-uid="' + esc(uid) + '"' +
            ' aria-selected="' + (on ? 'true' : 'false') + '" aria-controls="' + esc(panelId(o)) + '">' +
            '<span class="pdxwa-oc-tab-n">' + n + '</span>' +
            '<span class="pdxwa-oc-tab-l">' + esc(o.short) + '</span>' +
          '</button>';
      }).join('');

      var panels = live.map(function (o) {
        var list = buckets[o.token] || [];
        var body = list.length
          ? '<ul class="pdxwa-oc-l">' + list.map(function (r) { return _outcomeRow(r, o.token); }).join('') + '</ul>'
          // The empty state says which of the two zeroes this is: nothing on this
          // pile, out of a stated denominator. It is the sentence the missing chip
          // used to withhold.
          // "Checked" is only true of the word-tested population, so the record-only
          // rows are named separately rather than being folded into a count of
          // issues we tested. Absent entirely when there are none.
          : '<p class="pdxwa-oc-empty">' + esc('None. No issue in this index landed here — ' +
              _plural(b.word, 'issue') + ' checked' +
              (b.formal ? ', ' + b.formal + ' on the formal record only' : '') + '.') + '</p>';
        return '<section class="pdxwa-oc-grp' + (o === sel ? ' is-on' : '') +
            (o.secondary ? ' pdxwa-oc-grp-2nd' : '') + (list.length ? '' : ' is-zero') +
            '" role="tabpanel"' +
            ' id="' + esc(panelId(o)) + '" aria-labelledby="' + esc(tabId(o)) + '"' +
            ' data-pdxwa-oc-panel="' + esc(o.token) + '" style="--pdxwa-col:' + o.col + ';">' +
            '<div class="pdxwa-oc-h"><span class="pdxwa-oc-n">' + list.length + '</span> ' + esc(o.label) + '</div>' +
            '<div class="pdxwa-oc-hsub">' + esc(o.sub) + '</div>' +
            body +
          '</section>';
      }).join('');

      // The denominator, in words, once. A reader who wants to know what "3 backed
      // up" is 3 OF should not have to add the chips up, and the answer is not the
      // number above — the score weighs statements by testability and this counts
      // issues. Judged and untested are separated here for the same reason the
      // coverage bucket is drawn quieter: they are not the same claim.
      //
      // THREE CLAUSES, THREE POPULATIONS, and the arithmetic is outcomeBuckets'
      // rather than this function's — `judged` used to be computed here as
      // "total minus limited", which silently became wrong the moment a fifth
      // bucket joined the index. The two coverage clauses are printed only when
      // they have rows, so a profile with nothing record-only reads exactly as it
      // did before Phase 4, and the three counts always sum to the denominator.
      var foot = _plural(b.total, 'issue') + ' in this index — ' +
        b.judged + ' with a result on the record' +
        ((buckets.limited || []).length
          ? ', ' + buckets.limited.length + ' stated but not testable yet' : '') +
        (b.formal ? ', ' + b.formal + ' on the formal record with nothing stated to test' : '') +
        '. Tap any issue for its full record.';
      // WHICH SURFACE IS THE MAP. This index is the score's own working — the same
      // issues, filed by what the record did to them. The browse-all surface is the
      // tree one section down, and saying so here is the difference between a
      // demoted index and a second, competing one.
      var mapFoot = '<p class="pdxwa-oc-map">' + esc('This is the score\u2019s own index, filed by result. ' +
        '\ud83c\udf33 All Issues by Topic below is the full map of what they stand for \u2014 every issue, ' +
        'grouped by topic or ordered by tension, with the same door into each record.') + '</p>';
      // THE OUTSIDE-THE-SCORE LANE'S DENOMINATOR, once, in words. The rows say what
      // is on file per issue; this says how much of the index the reported record
      // reaches at all, which is the question a reader who has just skimmed twelve
      // "nothing on file yet" lines is actually asking. It is a coverage count and it
      // says so — no percentage, no share, and the sentence that follows it is the wall.
      var pubFoot = '';
      try {
        var CS = window.PDXConsistency;
        if (CS && typeof CS.publicCoverage === 'function') {
          // Counted over the rows this index actually lists, not over every issue the
          // row model knows: the sentence sits under a stated denominator and two
          // denominators in one foot is worse than none.
          var idxRows = [];
          for (var pi = 0; pi < live.length; pi++) {
            idxRows = idxRows.concat(buckets[live[pi].token] || []);
          }
          var pc = CS.publicCoverage(pid, idxRows);
          // The lane's own words, read from the module that owns them rather than
          // spelled again here — one lane, one name, on every surface that prints it.
          var L = (CS.LANE_LABELS || {});
          pubFoot = '<p class="pdxwa-oc-pubfoot"><b>' + esc((L.outsideFull || 'Outside the score') +
            ' · on file for ' + pc.issues + ' of ' + pc.total + ' issue' + (pc.total === 1 ? '' : 's') + '.') + '</b> ' +
            esc('That is the reported record — a separate test of the same stances, from statements and ' +
                'coverage. It is a count, never a percentage, and none of it is inside the ' +
                'Direction Match above.') + '</p>';
        }
      } catch (e) { pubFoot = ''; }

      return '<div class="pdxwa-oc" id="' + esc(uid) + '">' +
          '<div class="pdxwa-oc-t">Issue by issue — did the record back the word?</div>' +
          '<div class="pdxwa-oc-sub">' + esc('One verdict per issue. Where a formal action could test the claim it decided; where none could, the public record did — never both.' +
            (b.formal ? ' The last bucket carries no verdict: those issues have a formal record and no documented word of theirs to test it against.' : '')) + '</div>' +
          '<div class="pdxwa-oc-seg" role="tablist" aria-label="Results by issue — pick a result">' + tabs + '</div>' +
          '<div class="pdxwa-oc-panels">' + panels + '</div>' +
          // FLAT MODE, KEPT AND DEMOTED. One bucket at a time is the reading order
          // this index is built for, and it is what both screens now do. But a reader
          // comparing two buckets, or checking that the four add up to the
          // denominator, wants the whole thing in one stack — so the old all-lists
          // view survives as an explicit mode behind one control, rather than as the
          // desktop's default layout. It reveals the panels that are already on the
          // page; nothing is re-rendered and the selection is not disturbed, so
          // leaving flat mode puts the reader back on the bucket they came in on.
          '<div class="pdxwa-oc-allw">' +
            '<button type="button" class="pdxwa-oc-all" data-pdxwa-oc-all="' + esc(uid) + '"' +
              ' aria-pressed="false" aria-controls="' + esc(uid) + '">' +
              '<span class="pdxwa-oc-all-a">' + esc('See the full breakdown — all ' + b.total +
                ' issue' + (b.total === 1 ? '' : 's') + ' in one list') + '</span>' +
              '<span class="pdxwa-oc-all-b">' + esc('Back to one bucket at a time') + '</span>' +
            '</button>' +
          '</div>' +
          '<p class="pdxwa-oc-foot">' + esc(foot) + '</p>' +
          mapFoot +
          pubFoot +
        '</div>';
    } catch (e) { return ''; }
  }

  // ── SELECTION, IN ONE PLACE ────────────────────────────────────────────────
  // Moving the selection is three loops over the same section: the strip's counts
  // and bar segments, the index's chips, and the panels. Two callers need it — a
  // reader's tap, and the warm repaint that has to put back the bucket the reader
  // had chosen — and two copies of it is how the strip and the panel drift apart.
  // Presentational only: `.is-on` and the aria state, never a word of the record.
  // ── CONTROLS MOUNTED OUTSIDE THE SECTION ───────────────────────────────────
  // Everything above lives inside one [data-pdxwa] wrapper, which is why one
  // root-scoped sweep can move the strip, the chips and the panels together. The
  // letterhead tally does not: it is emitted by the profile builder into the page
  // header, several thousand characters of markup above the section it drives, and
  // no common ancestor short of the modal body holds both.
  //
  // So it declares itself. `data-pdxwa-outside="<uid>"` names the index a control
  // belongs to, and this is the one place that lookup happens — a document query
  // narrowed by the uid, which is derived from the politician alone, so it can only
  // ever match controls pointed at this exact index. The root-scoped sweep is left
  // exactly as it was: a stray control elsewhere on the page cannot widen the scope
  // of a selection, it can only opt into one.
  function selectDetached(uid, tok) {
    try {
      if (typeof document === 'undefined' || !document.querySelectorAll) return;
      var out = document.querySelectorAll('[data-pdxwa-outside="' + uid + '"]');
      for (var i = 0; i < out.length; i++) {
        var on = out[i].getAttribute('data-pdxwa-seg') === tok;
        if (out[i].classList) out[i].classList.toggle('is-on', on);
        out[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    } catch (e) {}
  }

  // Read the selection back OFF the index and onto the detached controls. Used
  // after the letterhead tally re-renders on a warm record, when its fresh markup
  // opens on the default bucket and the list on screen is on the reader's.
  function reflectOpenBucket(uid) {
    try {
      if (typeof document === 'undefined' || !document.getElementById) return;
      var idx = document.getElementById(uid);
      if (!idx || !idx.querySelector) return;
      var on = idx.querySelector('[data-pdxwa-oc-panel].is-on');
      var tok = on && on.getAttribute('data-pdxwa-oc-panel');
      if (tok) selectDetached(uid, tok);
    } catch (e) {}
  }

  function selectBucket(root, uid, tok) {
    if (!root || !uid || !tok || !root.querySelectorAll) return false;
    var panes = root.querySelectorAll('[data-pdxwa-oc-panel]');
    // A token with no panel in this root is not a selection. Switching to it would
    // turn every panel off and leave the index showing nothing — which is how a
    // stale bucket name, restored across a repaint, blanks the whole list.
    var exists = false;
    for (var k = 0; k < panes.length; k++) {
      if (panes[k].getAttribute('data-pdxwa-oc-panel') === tok) exists = true;
    }
    if (!exists) return false;
    var tabs = root.querySelectorAll('[data-pdxwa-seg-uid="' + uid + '"]');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-pdxwa-seg') === tok;
      tabs[i].classList.toggle('is-on', on);
      // Two kinds of control, two correct words for "selected". The index's chips
      // are tabs and own their panels; the strip's counts are toggle buttons that
      // point at them. aria-selected on a plain button says nothing to a screen
      // reader, and aria-pressed on a tab fights its role — so each control is
      // told in its own vocabulary.
      if (tabs[i].getAttribute('role') === 'tab' || tabs[i].getAttribute('aria-selected') !== null) {
        tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
      } else {
        tabs[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
    for (var j = 0; j < panes.length; j++) {
      panes[j].classList.toggle('is-on', panes[j].getAttribute('data-pdxwa-oc-panel') === tok);
    }
    // Last, the copies of these controls that are not in this root at all — today,
    // the letterhead tally. Done here rather than at the call sites so that every
    // route into a bucket moves it: a tap on the bar, a tap on a chip, and the warm
    // repaint that puts the reader's bucket back all pass through this function.
    selectDetached(uid, tok);
    return true;
  }

  // ── THE SWITCHER, AND THE TAP INTO THE DOSSIER ─────────────────────────────
  // One delegated listener on the document, bound once for the life of the page.
  // The index is re-rendered whole whenever the voting record warms — a listener
  // bound to the block would be a listener on a node that no longer exists, and
  // per-render binding on a surface that repaints is how duplicate handlers
  // accumulate. Delegation costs one listener and survives every repaint.
  // ── MOUNTING AND OPENING THE INDEX A COUNT POINTS AT ───────────────────────
  // The tally and the shape strip are navigators into the index, and the index is
  // now behind a closed, deferred lid. So a tap on a count has three things to do
  // before it can select anything: mount the stashed body, open the fold, and only
  // then move the selection — a panel that is not on the page cannot be selected,
  // and a selection inside a shut box cannot be seen.
  //
  // toggleDD() already does the first two together (it calls
  // PDXProfileSpine.materialize before it flips the open class, and it corrects the
  // scroll position so the control the reader aimed at stays put), which is why
  // this reaches for the lid BY ID rather than walking up from the index: while the
  // body is still a string there is nothing to walk up from.
  //
  // Fails open in both directions that matter. No lid on the page — applyLids never
  // ran, or the payload was too small to fold — means the index is already inline
  // and there is nothing to open. An already-open lid is left alone rather than
  // toggled shut under a reader who is aiming at a bucket inside it.
  function revealIndex(uid) {
    try {
      if (typeof document === 'undefined' || !document.getElementById) return;
      var lid = document.getElementById(LID_INDEX_ID);
      if (lid) {
        var shut = !(lid.classList && lid.classList.contains('dd-open'));
        if (shut && typeof window.toggleDD === 'function') { window.toggleDD(LID_INDEX_ID); return; }
      }
      // No lid, or a lid already open whose body is somehow still stashed: ask the
      // spine directly for whatever drawer holds this id.
      if (!document.getElementById(uid) && typeof window._pdxRevealTarget === 'function') {
        window._pdxRevealTarget(uid);
      }
    } catch (e) {}
  }

  // ── "ISSUES IN THIS SCORE" OPENS BY DEFAULT ────────────────────────────────
  // The issue-by-issue breakdown (Contradicted first, via openOutcome) should be
  // visible out of the gate on both Legislative and Executive profiles instead of
  // waiting behind a closed lid. The lid markup itself stays closed-by-default
  // (applyLids is shared); once it is in the page, open it through the same
  // toggleDD the button uses, so the deferred body mounts and the shared
  // per-profile memory (_pdxRestoreDD) keeps it open across warm repaints.
  // A reader who closes it afterwards is respected: their close is remembered
  // per profile and later repaints do not force it back open.
  var _idxDefaultClosed = {};
  var _idxDefaultWatched = false;
  function _idxPidOf(lid) {
    try {
      var host = lid && lid.closest && lid.closest('[data-pdxwa-pid]');
      var pid = host && host.getAttribute('data-pdxwa-pid');
      return String(pid || window._pdxCurrentProfileId || '');
    } catch (e) { return String(window._pdxCurrentProfileId || ''); }
  }
  function openIndexLidByDefault() {
    try {
      if (typeof document === 'undefined' || !document.getElementById) return;
      var lid = document.getElementById(LID_INDEX_ID);
      if (!lid || !lid.classList) return;
      if (lid.classList.contains('dd-open')) return;
      if (_idxDefaultClosed[_idxPidOf(lid)]) return;
      if (typeof window.toggleDD === 'function') window.toggleDD(LID_INDEX_ID);
    } catch (e) {}
  }
  function watchIndexLidDefault() {
    try {
      if (_idxDefaultWatched || typeof document === 'undefined' || !document.addEventListener) return;
      _idxDefaultWatched = true;
      // Remember a reader closing the lid (button tap or keyboard activation
      // both arrive as click). Read the state after toggleDD has flipped it.
      document.addEventListener('click', function (e) {
        try {
          var btn = e.target && e.target.closest && e.target.closest('#btn-' + LID_INDEX_ID);
          if (!btn) return;
          setTimeout(function () {
            try {
              var lid = document.getElementById(LID_INDEX_ID);
              if (!lid || !lid.classList) return;
              _idxDefaultClosed[_idxPidOf(lid)] = !lid.classList.contains('dd-open');
            } catch (e2) {}
          }, 0);
        } catch (e1) {}
      }, true);
      // The lid can arrive after first paint (record still loading) or be rebuilt
      // by a warm repaint; re-apply whenever the DOM changes, debounced.
      if (typeof MutationObserver === 'function' && document.documentElement) {
        var pending = false;
        var mo = new MutationObserver(function () {
          if (pending) return;
          pending = true;
          setTimeout(function () { pending = false; openIndexLidByDefault(); }, 60);
        });
        mo.observe(document.documentElement, { childList: true, subtree: true });
      }
    } catch (e) {}
  }

  var _ocArmed = false;
  function armIndex() {
    try {
      if (_ocArmed || typeof document === 'undefined' || !document.addEventListener) return;
    } catch (e0) { return; }
    _ocArmed = true;
    document.addEventListener('click', function (e) {
      if (!e.target || !e.target.closest) return;
      // The bucket switcher — and, since the shape strip's counts and bar segments
      // carry the same three attributes, the gateway above it. Selection is
      // presentational: it moves `.is-on` and the aria state and nothing else, so it
      // can never disagree with what the record says, only with which part of it is
      // on screen.
      //
      // ONE SCOPE FOR BOTH CONTROL SETS. This used to resolve `.pdxwa-oc` — the index
      // itself — which is the one ancestor the strip's controls do not share with the
      // chips they mirror. It now resolves the whole ⚖️ section, so a tap on a count
      // moves the strip chip, the bar segment, the index chip and the panel together;
      // the old selector is kept as the fallback, so a control mounted outside the
      // section wrapper still switches its own index rather than doing nothing.
      var seg = e.target.closest('[data-pdxwa-seg]');
      if (seg) {
        e.preventDefault();
        try {
          var uid = seg.getAttribute('data-pdxwa-seg-uid') || '';
          var tok = seg.getAttribute('data-pdxwa-seg') || '';
          var gate = seg.getAttribute('data-pdxwa-gate');
          var root = seg.closest('[data-pdxwa]') || seg.closest('.pdxwa-oc');
          // A control that declares itself outside the section has no index to walk
          // up to, so the index is resolved DOWN from its uid instead — that is the
          // whole point of the id namespace being derived from the politician. The
          // root is then widened to the section wrapper, so one tap in the
          // letterhead still moves the strip, the bar, the in-card tally, the chips
          // and the panel in one pass, exactly as a tap inside the section does.
          // A GATED CONTROL IS A CONTROL OUTSIDE THE FOLD. `gate` is set on exactly
          // the copies that sit above the index — the strip's counts and bar
          // segments, and the letterhead tally — so it is also the exact signal
          // that the index may still be shut or stashed. Chips inside the index
          // carry no gate and need no reveal: they are only reachable once it is
          // open. Done before the root lookup, because the root of a control in the
          // letterhead is resolved DOWN from the index's id.
          if (gate) revealIndex(uid);
          if (!root && uid) {
            try {
              var live = document.getElementById(uid);
              root = (live && live.closest && live.closest('[data-pdxwa]')) || live;
            } catch (e1) {}
          }
          if (!root || !uid) return;
          selectBucket(root, uid, tok);
          // Picking a bucket means picking ONE bucket, so the all-in-one-stack mode
          // ends here rather than staying on and showing four lists under a chip
          // that names one.
          var idx = (root.querySelector && root.querySelector('.pdxwa-oc')) ||
                    ((root.classList && root.classList.contains('pdxwa-oc')) ? root : null);
          if (idx && idx.classList) idx.classList.remove('is-flat');
          // Tapped from the summary — a screen above the list on a phone — so bring
          // the index to the top of the viewport. The reader lands on the bucket
          // heading with its rows under it, rather than wherever the strip left them.
          //
          // THROUGH THE PAGE'S OWN JUMP, NOT scrollIntoView. `block: 'start'` puts
          // the index at y=0 of the scroller, which on a profile is UNDER the sticky
          // section rail — a reader who taps a count in the letterhead lands on a
          // bucket heading hidden behind the nav and has to scroll back up to read
          // the thing they asked for. _pdxNavJump measures the rail, opens any shut
          // control above the target and offsets by both, which is the same landing
          // every other jump on the page gets. It scrolls #modal-body, so it is used
          // only where that scroller exists; everywhere else the plain scroll is
          // still correct and still fires.
          if (gate && idx) {
            var jumped = false;
            try {
              if (idx.id && typeof window._pdxNavJump === 'function' &&
                  document.getElementById && document.getElementById('modal-body')) {
                window._pdxNavJump(idx.id);
                jumped = true;
              }
            } catch (e6) {}
            if (!jumped && idx.scrollIntoView) {
              idx.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }
        } catch (e2) {}
        return;
      }
      // Flat mode — the old all-lists-at-once view, now behind one control. A class
      // on the index root and nothing more: the panels it reveals are already
      // rendered and already carry the selection, so the mode is reversible without
      // a repaint and cannot lose the reader's bucket.
      var all = e.target.closest('[data-pdxwa-oc-all]');
      if (all) {
        e.preventDefault();
        try {
          var aroot = all.closest('.pdxwa-oc');
          if (!aroot || !aroot.classList) return;
          var flat = !aroot.classList.contains('is-flat');
          aroot.classList.toggle('is-flat', flat);
          all.setAttribute('aria-pressed', flat ? 'true' : 'false');
        } catch (e5) {}
        return;
      }
      // The row. openGap() is PDXConsistency's own entry point to the issue
      // dossier — the same one the stance rows use — so there is exactly one
      // assembled sheet in the app and this surface only decides which issue it
      // opens on. Fails closed: no consistency module, no navigation, and the row
      // is left as inert text rather than a control that swallows the tap.
      //
      // SWALLOWING IS THE FAILURE MODE, not throwing. This block used to call
      // preventDefault() first and wrap the open in `catch (e3) {}`. If openGap
      // could not put a sheet on screen — module half-loaded, backdrop detached,
      // assembly throwing — the tap was consumed and absolutely nothing happened:
      // no sheet, no default action, no error, no second chance. A row that looks
      // like a button and eats taps is worse than a row that is plainly inert.
      //
      // So the default is now consumed only once openGap has confirmed a sheet is
      // up. openGap returns true for that; a module too old to return anything is
      // read as a success, which is the behaviour this had before.
      // The 🧾 tally beside the row. Same sheet, same entry point, same fail-closed
      // contract as the row above — it differs in one option: the sheet is asked to
      // stop on the public column rather than at the top. Read BEFORE the row branch
      // because the tally lives inside the same <li>, and a reader who aimed at the
      // public line should get the public column even if a future layout ever nests
      // the two.
      var pub = e.target.closest('[data-pdxwa-pub]');
      if (pub) {
        var CSP = window.PDXConsistency;
        if (!CSP || typeof CSP.openGap !== 'function') return;
        var pOpened = false;
        try {
          var pRes = CSP.openGap(pub.getAttribute('data-pdxwa-pub-pid') || '', pub.getAttribute('data-pdxwa-pub') || '',
            { arrival: false, origin: pub.getAttribute('data-pdxwa-pub-origin') || '', focus: 'public' });
          pOpened = (pRes !== false);
        } catch (e4) { pOpened = false; }
        if (pOpened) e.preventDefault();
        return;
      }
      var row = e.target.closest('[data-pdxwa-dos]');
      if (row) {
        var CS = window.PDXConsistency;
        if (!CS || typeof CS.openGap !== 'function') return;
        var opened = false;
        try {
          var res = CS.openGap(row.getAttribute('data-pdxwa-dos-pid') || '', row.getAttribute('data-pdxwa-dos') || '',
            { arrival: false, origin: row.getAttribute('data-pdxwa-dos-origin') || '' });
          opened = (res !== false);
        } catch (e3) { opened = false; }
        if (opened) e.preventDefault();
      }
    });
  }

  // ── THE SLICE, UNDER THE RECORD ────────────────────────────────────────────
  // One narrow strip beneath the main number, for a figure serving right now. It
  // is deliberately NOT a second card, a second ring or a second big numeral:
  // "secondary" here means the reader's eye reaches the all-time number first and
  // arrives at this one already knowing what it is a slice of. Everything it
  // prints is scoped in words a reader can check — the term it covers, how much of
  // the same word it tested, and the fact that it is contained in the score above.
  //
  // It renders even when the two reads agree. A slice that vanishes when it matches
  // is a slice that only ever appears as bad news, and a reader who saw it last
  // month and not today cannot tell "the same" from "not shown".
  //
  // THE DIFFERENCE IS SAID IN WORDS, NOT IN STATISTICS. This strip used to report the
  // gap as "3 points lower than the full record" — accurate, and exactly the register
  // a first-time reader skips. It now names the number it is being compared against
  // ("lower than the 84% above") and says in the same breath why the two can differ:
  // the score above also weighs the terms before this one. A reader who reads nothing
  // else on this strip should still come away knowing which number is the record and
  // which is the slice of it.

  // ── COMPACT TERM SELECTOR (multi-term executives, e.g. Trump 45 / 47) ─────
  // One small inline pill strip: All · 45th · 47th. Default All. Replaces the
  // standalone "Current term (47)" slice strip.
  var TERM_PICK = {};
  function termPickOf(pid) {
    var k = String(pid == null ? '' : pid);
    var v = TERM_PICK[k] || 'all';
    if (v !== 'all' && execTermsOf(k).indexOf(v) < 0) v = 'all';
    return v;
  }
  function execTermsOf(pid) {
    var out = [], seen = {};
    try {
      var raw = (window.EXEC_ACTIONS || {})[String(pid)] || [];
      for (var i = 0; i < raw.length; i++) {
        var t = raw[i] && raw[i].term != null ? String(raw[i].term).trim() : '';
        if (t && !seen[t]) { seen[t] = 1; out.push(t); }
      }
    } catch (e) {}
    out.sort(function (a, b) { return (Number(a) || 0) - (Number(b) || 0); });
    return out;
  }
  function termOrdinal(t) {
    var n = parseInt(t, 10);
    if (!n) return String(t);
    var m = n % 100;
    var suf = (m >= 11 && m <= 13) ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
    return n + suf;
  }
  function termPctText(pid, p, scope) {
    try {
      var rr = read(pid, p, { termScope: scope });
      return (rr && typeof rr.pct === 'number') ? (Math.round(rr.pct * 10) / 10) + '%' : '—';
    } catch (e) { return '—'; }
  }
  function termStripHtml(pid, p, sr) {
    try {
      if (!sr || sr.lane !== 'exec') return '';
      var terms = execTermsOf(pid);
      if (terms.length < 2) return '';
      var pick = termPickOf(pid);
      var btn = function (val, label, scope) {
        var on = pick === val;
        return '<button type="button" class="pdxwa-term-b' + (on ? ' is-on' : '') + '" data-pdxwa-term="' + esc(val) + '"' +
          ' data-pdxwa-term-pid="' + esc(String(pid)) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' +
          '<span class="pdxwa-term-l">' + esc(label) + '</span> <b>' + esc(termPctText(pid, briefPerson(pid, p), scope)) + '</b></button>';
      };
      var html = btn('all', 'All', 'all_time');
      for (var i = 0; i < terms.length; i++) html += btn(terms[i], termOrdinal(terms[i]), 'term:' + terms[i]);
      return '<div class="pdxwa-terms" role="group" aria-label="Word vs Action by term">' + html + '</div>';
    } catch (e) { return ''; }
  }
  if (typeof document !== 'undefined' && document.addEventListener && !window._pdxWaTermBound) {
    window._pdxWaTermBound = true;
    document.addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('[data-pdxwa-term]') : null;
      if (!b) return;
      e.preventDefault();
      var pid = b.getAttribute('data-pdxwa-term-pid') || '';
      TERM_PICK[pid] = b.getAttribute('data-pdxwa-term') || 'all';
      try {
        var host = b.closest('[data-pdxwa]');
        var p = briefPerson(pid, null);
        var fresh = headlineHtml(pid, p);
        if (!host || !fresh) return;
        var slot = document.createElement('div');
        slot.innerHTML = lidify(fresh);
        var fb = slot.querySelector('[data-pdxwa-body]');
        var lb = host.querySelector('[data-pdxwa-body]');
        if (fb && lb) lb.innerHTML = fb.innerHTML;
      } catch (err) {}
    });
  }

  function scopeStripHtml(sr) {
    if (!sr || !sr.applicable || !sr.current) return '';
    var c = sr.current;
    var v = c.verdict;
    var col = (v && v.color) || '#9fb4d4';
    var has = c.pct !== null;
    var termLabel = sr.term ? 'Current term (' + sr.term + ')' : 'Current term';
    var mainPct = sr.main.pct;
    var hasMain = typeof mainPct === 'number';

    // The comparison, in one clause, always relative to the main number so the main
    // number stays the thing being talked about. "Slightly" and "far" carry the size
    // of the gap without asking a reader to hold two percentages in their head — and
    // the clause stops there. WHY the two can differ is said once, in the note below,
    // rather than twice on a line a phone would wrap to three.
    var rel;
    if (!has) {
      rel = 'Too little of their word has been tested inside this term alone to give it a figure of its own';
    } else if (!hasMain || sr.delta === null) {
      rel = 'A narrower read of the same word';
    } else if (sr.delta === 0) {
      rel = 'The same as the ' + mainPct + '% above';
    } else {
      var mag = Math.abs(sr.delta);
      rel = (mag <= 3 ? 'slightly ' : mag >= 15 ? 'far ' : '') +
            (sr.delta > 0 ? 'higher' : 'lower') + ' than the ' + mainPct + '% above';
      rel = rel.charAt(0).toUpperCase() + rel.slice(1);
    }

    // The slice's own denominator, for the slice's own read — never the all-time
    // count, which is the whole point of a scoped figure. Same noun as the caption
    // under the big number above so a reader comparing the two is comparing like
    // with like.
    var counted = c.coverage.tested + ' of ' + c.coverage.scorable + ' issues tested';
    // …and the slice's own three result counts, so its percentage can be redone
    // from this line alone the way the main one can from the buckets: the slice's
    // tally is not the all-time buckets above it, and without these a reader
    // holding "79%" and "36 issues tested" has nothing to check it against.
    if (has) {
      var k = c.counts || {};
      counted += ' · ' + (k.consistent || 0) + ' backed up, ' + (k.contradicts || 0) +
                 ' contradicted, ' + (k.mixed || 0) + ' mixed';
    }

    // The containment sentence — the one line that stops the two figures being read
    // as rival systems. Its tail is the "why they can differ" answer, and it is only
    // asked when there ARE two figures that came out apart: promising a difference on
    // a strip showing the same number twice sends a reader hunting for one.
    var why = '.';
    if (has && hasMain) {
      why = sr.delta === 0 ? ', and here the two come out the same.' : ', which is why the two can differ.';
    }
    var note = 'Only the formal actions taken in this term. The score above is the whole record, ' +
               'every term — this one counted inside it' + why;

    return '' +
      '<div class="pdxwa-slice" data-pdxwa-slice-tested="' + (c.coverage.tested || 0) + '"' +
        ' style="--pdxwa-col:' + col + ';">' +
        // One glyph doing what a paragraph would otherwise have to: this row hangs
        // off the number above it. Decorative, so it is hidden from a screen reader,
        // which gets the same relationship spelled out in the note below.
        '<span class="pdxwa-slice-tie" aria-hidden="true">↳</span>' +
        '<span class="pdxwa-slice-k">' + esc(termLabel) + '</span>' +
        '<span class="pdxwa-slice-v">' + (has ? c.pct + '%' : '—') + '</span>' +
        '<span class="pdxwa-slice-n">' +
          esc(rel + ' · ' + counted) +
          '<span class="pdxwa-slice-note">' + esc(note) + '</span>' +
        '</span>' +
      '</div>';
  }

  // ── HOW MANY TESTS SIT UNDER THE NUMBER ─────────────────────────────────────
  // A percentage with no denominator is the easiest number in this product to
  // unmask. "100%" over three tested issues and "100%" over forty are the same
  // three characters, and until now only the tree leaves — behind a lid — said
  // which one a reader was looking at. The thin ones look strongest, which is
  // exactly backwards, and a hostile reader who opens the tree finds it out in one
  // click. So every surface that publishes the figure now publishes its depth in
  // the same chrome, unconditionally.
  //
  // ALWAYS ON WHENEVER A % IS SHOWN. There is no threshold and no gate: gating on
  // depth would hide the denominator precisely where it matters most. A thin score
  // and a deep one carry the caption in the same words, the same place and the
  // same weight.
  //
  // THE INTEGER IS THE ENGINE'S OWN. `coverage.tested` is the count read() already
  // uses for the tested set — the same rows that produced the weighted average —
  // so the caption cannot drift from the number it captions. Nothing here computes
  // anything: no second score, no ratio, no grade. It is the denominator, said out
  // loud.
  //
  // SCOPE FOLLOWS THE FIGURE. Callers pass the read whose percentage they are
  // printing, so the current-term slice captions its own tested count and never
  // the all-time one.
  //
  // PUBLIC LANE IS NOT IN IT, for the same reason it is not in the percentage.
  function testedOf(r) {
    var n = r && r.coverage && r.coverage.tested;
    return (typeof n === 'number' && isFinite(n) && n > 0) ? Math.round(n) : 0;
  }
  function depthCaption(n) {
    n = (typeof n === 'number' && isFinite(n) && n > 0) ? Math.round(n) : 0;
    return n ? (n + ' issue' + (n === 1 ? '' : 's') + ' tested') : '';
  }
  // The one-line explainer under the caption, offered to surfaces with room for it.
  // It is not a second score and it is not a hedge: it says what the figure counted
  // and names the two things it is not.
  var DEPTH_NOTE = 'How often the formal record matched the positions they stated, ' +
    'across the issues we could test. Not an approval rating.';

  // The primary accountability surface on a profile.
  var _seq = 0;
  // One line of counts under the tally: what the formal lane holds, what is still
  // open, when the file last grew. Read off window.PDXInventory, which takes them
  // from the same read() this card is built on. Guarded — a missing module is a
  // missing line, never a broken card.
  function invLine(pid) {
    try {
      var I = window.PDXInventory;
      if (!I || typeof I.lineHtml !== 'function') return '';
      return I.lineHtml(pid, null, { omit: ['word'], cls: 'pdxwa-inv' }) || '';
    } catch (e) { return ''; }
  }

  function activeBillLens() {
    try {
      var VR = typeof window !== 'undefined' ? window.PDXVotingRecord : null;
      if (VR && typeof VR.billFocusLens === 'function') return VR.billFocusLens() || 'all';
    } catch (e) {}
    return 'all';
  }

  function branchFairLens(pid) {
    try {
      var BF = typeof window !== 'undefined' ? window.PDXBranchFair : null;
      if (!BF || typeof BF.lensScores !== 'function') return null;
      var ls = BF.lensScores(pid);
      if (!ls) return null;
      var lens = activeBillLens();
      var slot = ls[lens] || ls.all;
      if (!slot || typeof slot.pct !== 'number') return null;
      return { pct: slot.pct, word: slot.word || '', lens: lens };
    } catch (e) { return null; }
  }

  function headlineHtml(pid, p) {
    var pick = termPickOf(pid);
    var csT = C();
    if (pick !== 'all' && csT && csT.execActions && typeof csT.execActions.withScope === 'function') {
      return csT.execActions.withScope('term:' + pick, function () { return headlineHtmlScoped(pid, p); });
    }
    return headlineHtmlScoped(pid, p);
  }

  function headlineHtmlScoped(pid, p) {
    try {
      if (!pid || !p) return '';
      // Both scopes, one call. `sr.main` is the all-time read and it is what every
      // line below prints; `sr.current` is the slice, and it is null for anyone the
      // slice would not mean anything for.
      var sr = scopedRead(pid, p);
      var r = sr.main;
      // …AND THE FIGURE THE LETTERHEAD CHIP PRINTS IS THIS ONE. `fig` is the owner's
      // object for this pid, taken off the read already in hand rather than by
      // scoring a second time, and the chip a screen above is built from the same
      // call. The number block stamps it so the pair can be checked rather than
      // trusted: same percentage, same tested count, same eligible count, same
      // token, or the harness says which surface is stale.
      var fig = figure(pid, p, sr);
      // A picked single term: the section's own number, verdict and depth come
      // from that term's read (scopedRead always takes the all-time main read).
      var pickH = termPickOf(pid);
      if (pickH !== 'all') {
        try {
          var rp = read(pid, p, { termScope: 'term:' + pickH });
          if (rp) { r = rp; fig = figureOf(pid, rp, null); }
        } catch (eP) {}
      }

      // Nothing said and nothing tracked. There is no read to print — a number and
      // a verdict over zero documented word would be an empty frame implying the
      // record should be here. But "we hold no word" is itself a fact about OUR
      // documentation, and on a spotlight-only profile it is the single most
      // useful thing this section can say. So the read disappears and the gap list
      // does not: if gaps.js has something honest to name, mount it alone, with no
      // metric, no verdict and no percentage anywhere near it. Same wrapper and
      // same data-pdxwa-body as the full section, so the warm-refresh below can
      // repaint this stub straight into the real read the day word lands.
      if (!r.coverage.word) {
        var stub = gapsHtml(pid, p, r);
        if (!stub) return '';
        return '' +
          '<span id="pdxsec-wordaction" class="pdx-nav-anchor" aria-hidden="true"></span>' +
          '<div class="modal-section pdxwa pdxwa-nowork" data-compass-target="profile-word-vs-action" data-pdxwa="' +
            (String(pid) + '-' + (++_seq)).replace(/[^A-Za-z0-9_-]/g, '') +
            '" data-pdxwa-pid="' + esc(String(pid)) + '">' +
            '<div class="modal-section-title">' + FRAME.icon + ' ' + esc(FRAME.label) +
              '<span class="pdxwa-q">' + esc(FRAME.question) + '</span></div>' +
            '<div class="pdxwa-body" data-pdxwa-body>' +
              '<p class="pdxwa-line pdxwa-nowork-line">We do not yet hold documented word for this record, so there is ' +
                'nothing here to test against their formal actions. Here is what we are missing.</p>' +
              stub +
            '</div>' +
          '</div>';
      }

      var uid = (String(pid) + '-' + (++_seq)).replace(/[^A-Za-z0-9_-]/g, '');
      var name = (p.name || 'this official').split(' ').slice(-1)[0] || p.name || 'they';
      var v = r.verdict;
      var col = (v && v.color) || '#9fb4d4';
      var cls = (v && v.cls) || 'none';
      var hasPct = r.pct !== null;
      // LIMITED RECORD: a result over fewer tested items than the full read needs.
      // Shown, in a neutral colour, with its count and no verdict word.
      var lim = (!hasPct && r.limited) ? r.limited : null;
      if (lim) { col = LIMITED_COLOR; cls = 'limited'; }
      var displayPct = hasPct ? r.pct : (lim ? lim.pct : null);
      if (pickH === 'all' && displayPct !== null) {
        var bfHeadline = branchFairLens(pid);
        if (bfHeadline && typeof bfHeadline.pct === 'number') {
          displayPct = bfHeadline.pct;
          if (hasPct && v && typeof window !== 'undefined' && typeof window._pdxHeadlineDescriptor === 'function') {
            v = window._pdxHeadlineDescriptor(v, displayPct);
            col = (v && v.color) || col;
            cls = (v && v.cls) || cls;
          }
        }
      }
      // The scope tag under the metric caption. Executive lane only: a member's
      // roll-call record is not term-scoped anywhere in this engine, so tagging it
      // "all time" would name a distinction that does not exist for them.
      var pickT = termPickOf(pid);
      var scopeTag = sr.lane === 'exec'
        ? '<div class="pdxwa-num-scope">' + esc(pickT !== 'all' ? (termOrdinal(pickT) + ' term only') : 'All terms') + '</div>'
        : '';
      // The denominator, in the number block, whenever there is a numerator. See
      // depthCaption(): no gate, no threshold, and read off the same `r` the
      // percentage above came from so the two always describe the same tested set.
      var depthTag = hasPct
        ? '<div class="pdxwa-num-n" data-pdxwa-tested="' + testedOf(r) + '"' +
            ' data-pdxwa-set="' + esc(fig.fraction) + '"' +
            ' data-pdxwa-fig="' + esc(fig.stamp) + '">' +
            esc(depthCaption(testedOf(r))) + '</div>' +
            (r.few ? '<div class="pdxwa-num-n pdxwa-num-few" data-pdxwa-few="' + r.few.n + '">' + esc(r.few.label) + '</div>' : '')
        : (lim
          ? '<div class="pdxwa-num-n pdxwa-num-lim" data-pdxwa-tested="' + lim.n + '"' +
              ' data-pdxwa-limited="1"' +
              ' data-pdxwa-set="' + esc(fig.fraction) + '"' +
              ' data-pdxwa-fig="' + esc(fig.stamp) + '">' +
              esc(lim.label) + '</div>'
          : '');

      var body = '' +
        '<div class="pdxwa-top">' +
          '<div class="pdxwa-num pdxwa-num-' + cls + '" style="--pdxwa-col:' + col + ';">' +
            '<div class="pdxwa-num-v">' + (displayPct !== null ? displayPct + '%' : '—') + '</div>' +
            '<div class="pdxwa-num-l">' + esc(FRAME.metric) + '</div>' +
            depthTag +
            scopeTag +
          '</div>' +
          '<div class="pdxwa-say">' +
            '<div class="pdxwa-verdict" style="color:' + col + ';">' +
              (v ? esc(v.ico + ' ' + v.label) : 'Building the record') + '</div>' +
            '<p class="pdxwa-line">' +
              // ONE clause. This line sits directly under the big number, and the
              // count it used to open with ("Weighed across 14 documented statements
              // that a formal action can test") is now said twice below it anyway —
              // once on the basis lid's own label, once in the coverage sentence
              // behind it. Two sentences here is what made the top of the card read
              // as a paragraph instead of a verdict.
              (hasPct
                ? esc((v && v.short) || '')
                : (lim ? esc(limitedCopy(lim, name)) : esc(thinCopy(r, name, pid, p)))) +
            '</p>' +
          '</div>' +
        '</div>' +
        // THE SHAPE, BESIDE THE NUMBER. Four counts in the index's own words,
        // attached to the figure they describe rather than a screen below it —
        // and each one a door into that bucket's list. Counts only: the profile
        // still has exactly one percentage on it, and it is the one above.
        tallyHtml(pid) +
        // 📋 THE COVERAGE INVENTORY, MINUS THE CLAUSE THE TALLY ABOVE JUST GAVE.
        // The tally is this card's own word ledger in its own words — held,
        // scorable, tested, untested — so the inventory drops its word clause and
        // contributes what this card cannot see: how much formal record the number
        // was tested against, how many gaps are still open behind it, and when the
        // file last grew. It is counts, in a card whose one number is the
        // percentage above it: no second figure, no ratio, no grade. See the wall
        // at the top of inventory.js, and note it renders '' on a record holding
        // nothing — the no-word branch above never reaches this line.
        invLine(pid) +
        // What the number means and what it does not claim, before anything else
        // has a chance to be read as a second finding.
        meansHtml(hasPct || !!lim) +
        termStripHtml(pid, p, sr) +
        // The shape behind the average. A single mean cannot say whether it came
        // from a record that agrees with itself everywhere or one pulling apart,
        // and the composition strip is the cheapest place to make that visible.
        //
        // IT HANDS STRAIGHT TO THE SENTENCE THAT READS IT. The strip is still a
        // navigator — every count and every bar segment selects a bucket in the
        // index — but the index is behind one control now, so what follows the strip
        // is the one short paragraph that says what the shape means, and then the
        // section stops.
        // (The strip and its notes now ride inside the closed 'How we scored this'
        // lid built by apparatusHtml, so the card's default read is the score and
        // its five counts.)
        // ─────────────────────────────────────────────────────────────────────
        // EVERYTHING BELOW THIS LINE IS CLOSED BY DEFAULT. Two controls, in the
        // order a reader asks for them: which issues made this number, and how the
        // number is built. Nothing else renders between the shape above and 🌳 All
        // Issues by Topic in the next section — which is the whole point of the
        // pass. The blocks themselves are unchanged and none of them lost a word.
        indexLidHtml(pid) +
        apparatusHtml(pid, p, r, compositionHtml(pid) + shapeNotesHtml(pid));

      return '' +
        '<span id="pdxsec-wordaction" class="pdx-nav-anchor" aria-hidden="true"></span>' +
        '<div class="modal-section pdxwa" data-compass-target="profile-word-vs-action" data-pdxwa="' + uid + '" data-pdxwa-pid="' + esc(String(pid)) + '">' +
          '<div class="modal-section-title">' + FRAME.icon + ' ' + esc(FRAME.label) +
            '<span class="pdxwa-q">' + esc(FRAME.question) + '</span></div>' +
          '<div class="pdxwa-body" data-pdxwa-body>' + body + '</div>' +
        '</div>';
    } catch (e) { return ''; }
  }

  // Re-render in place once the voting record warms. The word ledger is synchronous
  // and the action test is not, so the first paint is honest-but-thin and this is
  // what turns it into the real read. Bound once per mount; the listener drops
  // itself when its node leaves the DOM (a closed modal).
  // This repaint hands HTML straight to innerHTML, so the lid markers inside it never
  // meet the spine that resolves them. Resolve them here, in reclaim mode — the id
  // being re-registered belongs to the panel this repaint is replacing, not to a
  // second panel — and re-open the lid if the reader had already opened it.
  function lidify(html) {
    try {
      var SP = window.PDXProfileSpine;
      if (SP && typeof SP.applyLids === 'function') return SP.applyLids(html, true);
    } catch (e) {}
    return html;
  }
  // ONE CONTRACT, THE SAME ONE THE CHIP AND THE RING ARE ON. This had the chip's
  // three weaknesses — one event, a strict `detail.pid`, and an unbind the first
  // time the host was missing — and a section that stops listening while the chip
  // above it keeps listening is the other direction of the same drift. What it
  // does INSIDE the repaint is unchanged: the open lids, the picked bucket and
  // flat mode all still survive it.
  function bind(uid, pid, p) {
    armFigureRepaint(function () {
      return document.querySelector('[data-pdxwa="' + uid + '"]');
    }, pid, function (host) {
      try {
        var fresh = headlineHtml(pid, p);
        if (!fresh) return;
        var slot = document.createElement('div');
        slot.innerHTML = lidify(fresh);
        var freshBody = slot.querySelector('[data-pdxwa-body]');
        var liveBody = host.querySelector('[data-pdxwa-body]');
        if (!freshBody || !liveBody) return;
        // WHAT THE READER HAD OPEN SURVIVES THE REPAINT. The shared toggle now
        // remembers this per profile (window._pdxRestoreDD), which is the version
        // that works for every fold on the page rather than only the ones that
        // happen to be inside this section when the record warms. The DOM scrape
        // stays as the fallback for the case where profiles-full.js has not
        // defined the helper — an in-place repaint that silently closes the basis
        // a reader is mid-way through is the exact failure this guards.
        var wasOpen = [];
        try {
          var open = liveBody.querySelectorAll('.dd-body.dd-open[id^="pdxsp-lid-"]');
          for (var i = 0; i < open.length; i++) if (open[i].id) wasOpen.push(open[i].id);
        } catch (e2) {}
        // THE BUCKET THE READER PICKED SURVIVES IT TOO. The strip is a navigator,
        // so the open bucket is a place in the section, not decoration: a record
        // that warms while someone is reading the contradicted list should not
        // silently drop them back on whichever bucket the fresh markup opens with.
        // Flat mode is part of the same choice and comes back with it.
        var wasBucket = '';
        var wasFlat = false;
        try {
          var onPane = liveBody.querySelector('[data-pdxwa-oc-panel].is-on');
          if (onPane) wasBucket = onPane.getAttribute('data-pdxwa-oc-panel') || '';
          var liveOc = liveBody.querySelector('.pdxwa-oc');
          wasFlat = !!(liveOc && liveOc.classList && liveOc.classList.contains('is-flat'));
        } catch (e5) {}
        liveBody.innerHTML = freshBody.innerHTML;
        // THE FOLDS COME BACK BEFORE THE SELECTION DOES. The index lives inside a
        // deferred lid now, so a reader who had opened it and picked a bucket is
        // looking at panels that this innerHTML swap just re-stashed as a string.
        // Restoring the bucket first would run selectBucket against a body with no
        // panels in it, find nothing, and silently drop them back on the default —
        // so the reopen runs first and the selection is put back after it, in the
        // same tick, against whatever is actually mounted.
        var restoreSel = function () {
          try { reapplyFind(); } catch (e7) {}
          try {
            if (wasBucket) selectBucket(liveBody, ocUid(pid), wasBucket);
            if (wasFlat) {
              var newOc = liveBody.querySelector('.pdxwa-oc');
              if (newOc && newOc.classList) newOc.classList.add('is-flat');
              var allBtn = liveBody.querySelector('[data-pdxwa-oc-all]');
              if (allBtn) allBtn.setAttribute('aria-pressed', 'true');
            }
          } catch (e6) {}
        };
        setTimeout(function () {
          try {
            if (typeof window._pdxRestoreDD === 'function') { window._pdxRestoreDD(liveBody); restoreSel(); return; }
          } catch (e4) {}
          wasOpen.forEach(function (id) {
            try {
              var b = document.getElementById(id);
              if (b && !b.classList.contains('dd-open') && typeof window.toggleDD === 'function') window.toggleDD(id);
            } catch (e3) {}
          });
          restoreSel();
        }, 0);
      } catch (e) {}
    });
  }

  // Mountable wrapper: emit the section AND arm its refresh. Call sites render the
  // string; the arming happens on the next tick, once the string is in the DOM.
  function sectionHtml(pid, p) {
    var html = headlineHtml(pid, p);
    // The header magnifier is mounted (or taken down) once this section is in the page.
    try { setTimeout(function () { mountTopFind(pid); }, 0); } catch (e0) {}
    if (!html) return '';
    var m = /data-pdxwa="([^"]+)"/.exec(html);
    if (m) { try { setTimeout(function () { bind(m[1], pid, p); }, 0); } catch (e) {} }
    try { watchIndexLidDefault(); setTimeout(openIndexLidByDefault, 0); setTimeout(openIndexLidByDefault, 400); } catch (e8) {}
    return html + statedListHtml(pid);
  }

  // ── ✒️ STATED POSITIONS, FROM THE ONE STANCE STORE ─────────────────────────
  // Word vs Action's list of what they have said, read from
  // PDXConsistency.statedStances — the same entries the person-file "Said" list
  // and the issue drawer print, with the same side, signal and source note. Each
  // row wears its issue's topic colour (issueTintAttr, the person-file list's
  // own spelling). A curated entry prints "Said: <side>" plus the store's note;
  // a promoted Locker entry prints profile-locker.js's shared "Said:" line. An
  // issue with no entry is simply not here: nothing is defaulted or inferred,
  // and nothing in this list is a vote, a formal act or a score input.
  // The one note this list used to carry under its heading. It moved with the
  // pending line into All Issues by Topic (statedNoteHtml), the one place the
  // stances are listed now.
  var STATED_NOTE = 'What they have said, issue by issue — curated stances and stances read from the Evidence Locker. Word only: none of these is a formal act, and Locker-read stances are not counted in the Word vs Action figure unless the claim names a measure their own formal record on that issue answers.';
  // The stated positions, one per issue, in the topic tree's order. The 🎯 Positions
  // chip (statedCount), the waiting-on-a-record line (statedPending) and the stance
  // search all count this array, so the numbers cannot differ. There is no list
  // markup any more: each stance's wording, side, sources and proof open from its
  // leaf in 🌳 All Issues by Topic (the issue drawer), which reads the same store.
  function statedRows(pid) {
    var CS = window.PDXConsistency;
    if (!pid || !CS || typeof CS.statedStances !== 'function') return [];
    var list = [];
    try { list = CS.statedStances(pid) || []; } catch (e) { list = []; }
    var rows = [];
    var place = treePlacement(pid);
    for (var i = 0; i < list.length; i++) {
      var se = list[i];
      if (!se || !se.key || !se.side) continue;
      var pipe = se.source === 'pipeline';
      var line = '';
      try {
        line = (typeof CS.statedStanceLineHtml === 'function')
          ? CS.statedStanceLineHtml(se, 'span', 'pdxwa-stated-line',
              { issue: true, issueLabel: issueLabelOf(se.key), bare: pipe, style: 'display:inline;margin:0;' })
          : '';
      } catch (e) { line = ''; }
      if (!line) continue;
      var pl = treePlaceOf(place, se.key);
      var rowTopic = (pl && pl.topic) ? pl.topic : '';
      rows.push({ key: se.key, side: se.side, topic: rowTopic, skin: pl ? pl.skin : null,
        pipeline: !!(pipe || se.provenance === 'pipeline'), order: pl ? pl.rank : null, i: i,
        hay: findTextOf(se, rowTopic) });
    }
    // THE TREE'S ORDER. The topic tree files these same issues by topic (the
    // taxonomy's branch order, each branch's own leaf order); the rows read in that
    // order too. Without the tree on the page the store's own order stands.
    if (place) {
      rows.sort(function (a, b) {
        if (a.order !== b.order) return a.order < b.order ? -1 : 1;
        return a.i - b.i;
      });
    }
    return rows;
  }
  // Where the topic tree (stance-tree.js) files each issue, or null when the
  // tree is not on this page. One rank per row: a leaf's place in the tree,
  // or — for an issue the tree has no leaf for — after every leaf, by its
  // topic's place in the taxonomy.
  function treePlacement(pid) {
    var T = window.PDXStanceTree;
    if (!pid || !T || typeof T.placement !== 'function') return null;
    try { return { T: T, map: T.placement(pid) || {} }; } catch (e) { return null; }
  }
  function treePlaceOf(place, key) {
    if (!place) return null;
    var p = place.map[key];
    if (p) return { rank: p.at, topic: p.topic, skin: p.skin };
    var q = null;
    try { q = typeof place.T.placeOf === 'function' ? place.T.placeOf(key) : null; } catch (e) { q = null; }
    if (!q) return null;
    return { rank: 100000 + (q.topicAt || 0), topic: q.topic, skin: q.skin };
  }
  // ── 🧾 SEE PROOF — the claim's own door to its backing ──────────────────────
  // Every ✒️ stated-position row and every formal-record bar carries one short
  // control that opens that issue's drawer — the quick-proof layer: related
  // issues, where this conflicts, short evidence snippets and the latest vote
  // lines — landing on its 🧾 Quick proof block. Through the shared
  // [data-pdxst-dos] route, so it is the same sheet every other door opens.
  //   A stated row also gets the secondary jump, "Evidence ↓", to the same
  // issue's group in the page's Evidence section — drawn only where that group
  // carries material (window._pdxEvHas), so it never lands on an empty card.
  // Buttons, not links, and siblings of the row's overlay link (no nesting). They
  // add two words to a row and change nothing else on it.
  var PROOF_LABEL = 'See proof';
  var PROOF_EV_LABEL = 'Evidence';
  function proofControlsHtml(key, pid, label, where, origin) {
    if (!key || !pid) return '';
    var ev = '';
    if (where === 'stated') {
      try { ev = (typeof window._pdxEvHas === 'function') ? (window._pdxEvHas(pid, key) || '') : ''; } catch (e) { ev = ''; }
    }
    return '<span class="pdxwa-proof" data-pdxwa-proof="' + esc(key) + '" data-pdxwa-proof-at="' + esc(where) + '">' +
      '<button type="button" class="pdxwa-proof-go" data-pdxst-dos="' + esc(key) + '" data-pdxst-pid="' + esc(pid) + '"' +
        (origin ? ' data-pdxst-origin="' + esc(origin) + '"' : '') +
        ' data-pdxst-focus="proof" data-pdxwa-proof-open="' + esc(key) + '"' +
        ' aria-label="' + esc(PROOF_LABEL + ' for ' + label + ': open the issue drawer with its evidence and votes') + '">' +
        '<span aria-hidden="true">🧾</span> ' + PROOF_LABEL + '</button>' +
      (ev ? '<button type="button" class="pdxwa-proof-ev" data-pdxev-jump="' + esc(ev) + '" data-pdxwa-proof-ev="' + esc(key) + '"' +
          ' aria-label="' + esc('Jump to ' + label + ' in the Evidence section') + '">' +
          PROOF_EV_LABEL + ' <span aria-hidden="true">↓</span></button>' : '') +
    '</span>';
  }
  function statedFileHref(key, pid) {
    try {
      var F = window.PDXIssueFamily;
      return (F && typeof F.profileUrl === 'function') ? (F.profileUrl(key, pid) || '') : '';
    } catch (e) { return ''; }
  }
  // Every stated position on file — curated and pipeline-sourced — as listed.
  function statedCount(pid) {
    try { return statedRows(pid).length; } catch (e) { return 0; }
  }
  // ── STATED, BUT NOT IN THE SCORE YET ────────────────────────────────────────
  // Word vs Action scores an issue only where a stated position meets a formal
  // record. A stated position on an issue the formal record index does not hold
  // is waiting on a record, and this says how many there are. The gate is the
  // same index the outcome buckets read (formalKeySet); nothing is scored,
  // weighted or dropped differently. null when the index cannot be reached, so
  // a booting engine prints nothing rather than calling every stance waiting.
  function statedPending(pid, rows) {
    rows = rows || statedRows(pid);
    var keys = formalKeySet(pid);
    if (!keys) return null;
    var waiting = [];
    for (var i = 0; i < rows.length; i++) if (!keys[rows[i].key]) waiting.push(rows[i].key);
    return { stated: rows.length, waiting: waiting.length, keys: waiting };
  }
  function pendingLineHtml(pid, rows) {
    var pd = null;
    try { pd = statedPending(pid, rows); } catch (e) { pd = null; }
    if (!pd || !pd.waiting) return '';
    var n = pd.waiting;
    return '<p class="pdxtree-note pdxtree-pending" data-pdxtree-pending="' + n + '"' +
      ' style="font-size:0.74rem;line-height:1.45;color:#f5c842;margin:0.2rem 0 0.45rem;">' +
      '⏳ ' + n + ' of ' + pd.stated + ' stated position' + (pd.stated === 1 ? '' : 's') +
      (n === 1 ? ' is' : ' are') + ' waiting on a formal record, so ' + (n === 1 ? 'it is' : 'they are') +
      ' not in the score yet.</p>';
  }
  // The waiting-on-a-record line and the word-only note that headed the old
  // stated-positions list, for the one list of stances that remains — 🌳 All Issues
  // by Topic prints them with its own notes. '' for a person with no stated
  // positions.
  function statedNoteHtml(pid) {
    var rows = statedRows(pid);
    if (!rows.length) return '';
    return pendingLineHtml(pid, rows) + '<p class="pdxtree-note pdxtree-stated-note">' + esc(STATED_NOTE) + '</p>';
  }
  // ── 🔎 FIND A SPECIFIC STANCE — ONE SEARCH, THREE PLACES ────────────────────
  // The same field is printed in two places and they are ONE search: above the
  // "See all N positions" button in the said-brief, and — as a small magnifier in
  // the sticky header, opening a one-line bar under it — at the very top of the
  // profile. Typing in either fills the other, lists the first few matches as
  // buttons that jump straight to the issue's leaf in 🌳 All Issues by Topic, and
  // drives the "Find a topic" field of the topic tree, so the tree narrows with it
  // (the tree reads a stance's wording through PDXWordAction.stanceFindText). The
  // stated-positions list that used to carry a third copy is gone: the tree is the
  // one list. Typing in the tree's own field is mirrored back the same way.
  // Clearing the field puts every topic back the way the reader had it.
  //
  // WHAT IT READS. A stance's issue label, its key and the aliases the tree already
  // keeps for it ("kyiv" → Ukraine), its topic's name and the first 300 characters
  // of its own text. Every typed word has to appear in that text (the tree's own
  // word rule, "&" read as "and"). Nothing is scraped, scored or fetched, and no
  // stance is added, hidden for good or recounted: filtering narrows the tree's
  // own leaves, which are already in the page.
  var FIND_STANCE_LABEL = 'Find a specific stance';
  var FIND_STANCE_HINT = 'Find a specific stance, e.g. child care';
  var FIND_STANCE_NONE = 'No stated position matches';
  var FIND_STANCE_MAX = 80;
  var FIND_HITS_MAX = 6;
  var _find = { q: '', pid: '' };
  var _findBound = false;
  function findNorm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[&+]/g, ' and ')
      .replace(/[^a-z0-9À-ɏ]+/g, ' ')
      .trim();
  }
  function findClean(q) { return String(q == null ? '' : q).slice(0, FIND_STANCE_MAX); }
  function findWords(q) { var n = findNorm(q); return n ? n.split(' ') : []; }
  function findHit(hay, words) {
    hay = ' ' + String(hay || '') + ' ';
    for (var i = 0; i < words.length; i++) if (hay.indexOf(words[i]) === -1) return false;
    return true;
  }
  function topicLabelOf(key) {
    var T = window.PDXStanceTree;
    try {
      var ts = (T && typeof T.TOPICS === 'function') ? T.TOPICS() : [];
      for (var i = 0; i < ts.length; i++) if (ts[i].key === key) return ts[i].label || key;
    } catch (e) {}
    return '';
  }
  // The text one stated position is found by.
  function findTextOf(se, topic) {
    var T = window.PDXStanceTree, al = [];
    try {
      if (T && T.FIND_ALIASES && Object.prototype.hasOwnProperty.call(T.FIND_ALIASES, se.key)) al = T.FIND_ALIASES[se.key] || [];
    } catch (e) { al = []; }
    return findNorm([issueLabelOf(se.key), String(se.key).replace(/_/g, ' '), al.join(' '),
      topicLabelOf(topic), String(se.text || '').slice(0, 300)].join(' '));
  }
  function findBarHtml(pid, where) {
    var id = 'pdxwa-find-' + where + '-' + String(pid || '').replace(/[^A-Za-z0-9_-]/g, '');
    var top = where === 'top';
    return '<div class="pdxwa-find pdxwa-find-' + esc(where) + '" role="search" data-pdxwa-find-bar="' + esc(where) + '">' +
      '<label class="pdxwa-find-lbl' + (top ? ' pdxwa-sg-vh' : '') + '" for="' + esc(id) + '">' +
        '<span aria-hidden="true">🔎</span> ' + esc(FIND_STANCE_LABEL) + '</label>' +
      '<input type="search" class="pdxwa-find-in" id="' + esc(id) + '" data-pdxwa-find="' + esc(where) + '"' +
        ' placeholder="' + esc(FIND_STANCE_HINT) + '" maxlength="' + FIND_STANCE_MAX + '"' +
        ' autocomplete="off" spellcheck="false" enterkeyhint="search" aria-describedby="' + esc(id) + '-out">' +
      '<div class="pdxwa-find-out" id="' + esc(id) + '-out" data-pdxwa-find-out="1">' +
        '<p class="pdxwa-find-msg" role="status" aria-live="polite"></p>' +
        '<ul class="pdxwa-find-hits"></ul>' +
      '</div>' +
    '</div>';
  }
  function sideWord(side) { return side === 'support' ? 'Supports' : side === 'oppose' ? 'Opposes' : 'Mixed'; }
  // The stances a search reads: one entry per stated position — key, side, topic
  // and the text it is found by. Built from the store (statedRows), and kept for
  // as long as the data epoch holds so a keystroke does not rebuild forty rows.
  var _fidx = { pid: '', ep: -1, rows: [] };
  function statedFindIndex(pid) {
    var ep = 0;
    try { ep = (typeof window.PDXDataEpoch === 'function') ? window.PDXDataEpoch() : 0; } catch (e) { ep = 0; }
    var lens = _pdxLensTag();
    if (_fidx.pid === pid && _fidx.ep === ep && _fidx.lens === lens && _fidx.rows.length) return _fidx.rows;
    var rows = [];
    try { rows = statedRows(pid); } catch (e2) { rows = []; }
    _fidx = { pid: pid, ep: ep, lens: lens, rows: rows };
    return rows;
  }
  function statedFindMatches(pid, q) {
    var words = findWords(q);
    if (!words.length) return [];
    return statedFindIndex(pid).filter(function (r) { return findHit(r.hay, words); });
  }
  function hitHtml(r) {
    var key = r.key || '';
    var side = r.side || 'mixed';
    var CS = window.PDXConsistency, chip = '';
    try { if (CS && typeof CS.sideChipHtml === 'function') chip = CS.sideChipHtml(side, sideWord(side)); } catch (e) { chip = ''; }
    if (!chip) chip = '<span class="pdxwa-said-pat is-' + esc(side) + '">' + esc(sideWord(side)) + '</span>';
    return '<li><button type="button" class="pdxwa-find-hit" data-pdxwa-find-go="' + esc(key) + '">' +
      '<span class="pdxwa-find-hit-name">' + esc(issueLabelOf(key) || key) + '</span>' + chip + '</button></li>';
  }
  function paintFindOut(q, matches, groupsHit) {
    var outs = document.querySelectorAll('[data-pdxwa-find-out]');
    var on = !!findWords(q).length;
    for (var i = 0; i < outs.length; i++) {
      var msg = outs[i].querySelector('.pdxwa-find-msg');
      var ul = outs[i].querySelector('.pdxwa-find-hits');
      if (!msg || !ul) continue;
      if (!on) { msg.textContent = ''; ul.innerHTML = ''; outs[i].removeAttribute('data-pdxwa-find-state'); continue; }
      var n = matches.length;
      outs[i].setAttribute('data-pdxwa-find-state', n ? 'hits' : 'none');
      msg.textContent = n
        ? n + ' stance' + (n === 1 ? '' : 's') + ' match' + (n === 1 ? 'es' : '') + ' “' + q.trim() + '”' +
          (groupsHit > 1 ? ' in ' + groupsHit + ' topics' : '')
        : FIND_STANCE_NONE + ' “' + q.trim() + '”.';
      var html = matches.slice(0, FIND_HITS_MAX).map(hitHtml).join('');
      if (n > FIND_HITS_MAX) html += '<li class="pdxwa-find-more">+ ' + (n - FIND_HITS_MAX) + ' more, shown in All Issues by Topic below</li>';
      ul.innerHTML = html;
    }
  }
  // The one filter. `src` is the input being typed in (left alone so the caret
  // stays put); opts.noTree stops the echo when the tree is the one typed in.
  function applyFind(q, src, opts) {
    opts = opts || {};
    q = findClean(q);
    _find.q = q;
    var on = findWords(q).length > 0;
    var ins = document.querySelectorAll('input[data-pdxwa-find]');
    for (var a = 0; a < ins.length; a++) if (ins[a] !== src && ins[a].value !== q) ins[a].value = q;
    var matches = on ? statedFindMatches(_find.pid, q) : [];
    var topics = {}, groupsHit = 0;
    matches.forEach(function (r) { var k = r.topic || ''; if (!topics[k]) { topics[k] = 1; groupsHit++; } });
    paintFindOut(q, matches, groupsHit);
    // The topic tree narrows with it, through its own field and its own rule.
    if (!opts.noTree) {
      try {
        var ti = document.querySelector('input[data-pdxtree-find]');
        if (ti && ti.value !== q && typeof Event === 'function') {
          ti.value = q;
          ti.dispatchEvent(new Event('input', { bubbles: true }));
        }
      } catch (e) {}
    }
    return matches.length;
  }
  // ONE GATEWAY: a search hit goes to its leaf in 🌳 All Issues by Topic — the
  // branch opens, the leaf scrolls into view and flashes. Tapping the leaf opens
  // the issue drawer with the stance's wording, sources and proof.
  function goToTreeLeaf(key) {
    if (!key || typeof document === 'undefined') return false;
    var leaves = document.querySelectorAll('.pdxtree-leaf[data-pdxtree-issue]'), leaf = null;
    for (var i = 0; i < leaves.length; i++) if (leaves[i].getAttribute('data-pdxtree-issue') === key) { leaf = leaves[i]; break; }
    if (!leaf) return false;
    var branch = leaf.closest ? leaf.closest('.pdxtree-branch') : null;
    if (branch && branch.getAttribute('data-pdxtree-open') !== '1') {
      var tg = branch.querySelector('[data-pdxtree-toggle]');
      if (tg) tg.click();
    }
    try {
      var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      leaf.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
    } catch (e) { try { leaf.scrollIntoView(); } catch (e2) {} }
    try {
      leaf.classList.add('pdxwa-flash');
      setTimeout(function () { leaf.classList.remove('pdxwa-flash'); }, 1800);
    } catch (e3) {}
    return true;
  }
  function goToStance(key) {
    return goToTreeLeaf(key);
  }
  function goToFirstMatch() {
    var m = statedFindMatches(_find.pid, _find.q);
    return m.length ? goToStance(m[0].key) : false;
  }
  // A repaint of the brief (the record warming) replaces its field with a blank
  // one; this puts the reader's query back.
  function syncInlineBars() {}
  function reapplyFind() {
    try {
      syncInlineBars();
      if (_find.q) applyFind(_find.q, null, { noTree: true });
    } catch (e) {}
  }
  // The header's own control: a magnifier beside Share and Close, opening a bar
  // directly under the sticky header. Mounted from sectionHtml once the person's
  // stated positions are readable; removed again for a person with none.
  function mountTopFind(pid) {
    try {
      var bar = document.getElementById('modal-top-bar');
      if (!bar || !bar.parentNode || !pid) return;
      var oldBtn = document.getElementById('pdxwa-topfind-btn');
      var oldPanel = document.getElementById('pdxwa-topfind');
      var live = false;
      try { live = statedCount(pid) > 0; } catch (e0) { live = false; }
      if (_find.pid && _find.pid !== pid) _find.q = '';
      _find.pid = pid;
      if (!live || (oldPanel && oldPanel.getAttribute('data-pdxwa-pid') !== pid)) {
        if (oldBtn && oldBtn.parentNode) oldBtn.parentNode.removeChild(oldBtn);
        if (oldPanel && oldPanel.parentNode) oldPanel.parentNode.removeChild(oldPanel);
        oldBtn = oldPanel = null;
      }
      if (!live) { reapplyFind(); return; }
      if (!oldBtn) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.id = 'pdxwa-topfind-btn';
        btn.className = 'pdxwa-topfind-btn pdx-modal-share-btn';
        btn.setAttribute('aria-label', FIND_STANCE_LABEL);
        btn.setAttribute('title', FIND_STANCE_LABEL);
        btn.setAttribute('aria-expanded', 'false');
        btn.setAttribute('aria-controls', 'pdxwa-topfind');
        btn.setAttribute('data-pdxwa-topfind-toggle', '1');
        btn.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" ' +
          'stroke-linecap="round" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
        var share = document.getElementById('modal-share-btn');
        if (share && share.parentNode) share.parentNode.insertBefore(btn, share);
        else bar.appendChild(btn);
      }
      if (!oldPanel) {
        var panel = document.createElement('div');
        panel.id = 'pdxwa-topfind';
        panel.className = 'pdxwa-topfind';
        panel.setAttribute('data-pdxwa-pid', pid);
        panel.hidden = true;
        panel.innerHTML = findBarHtml(pid, 'top') +
          '<button type="button" class="pdxwa-topfind-x" data-pdxwa-topfind-close="1" aria-label="Close search">' +
          '<span aria-hidden="true">✕</span></button>';
        bar.parentNode.insertBefore(panel, bar.nextSibling);
      }
      bindFindOnce();
      reapplyFind();
    } catch (e) {}
  }
  function setTopFind(open, focus) {
    var panel = document.getElementById('pdxwa-topfind');
    var btn = document.getElementById('pdxwa-topfind-btn');
    if (!panel) return;
    panel.hidden = !open;
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open && focus) { var inp = panel.querySelector('input[data-pdxwa-find]'); if (inp) { try { inp.focus(); } catch (e) {} } }
    if (!open && focus && btn) { try { btn.focus(); } catch (e2) {} }
  }
  function bindFindOnce() {
    if (_findBound || typeof document === 'undefined' || !document.addEventListener) return;
    _findBound = true;
    document.addEventListener('input', function (e) {
      var t = e.target;
      if (!t || !t.matches) return;
      if (t.matches('input[data-pdxwa-find]')) { applyFind(t.value, t); return; }
      // The tree's own field, typed in by a person (not our echo into it).
      if (t.matches('input[data-pdxtree-find]') && e.isTrusted !== false) applyFind(t.value, null, { noTree: true });
    });
    document.addEventListener('keydown', function (e) {
      var t = e.target;
      if (!t || !t.matches || !t.matches('input[data-pdxwa-find]')) return;
      if (e.key === 'Enter') { e.preventDefault(); goToFirstMatch(); }
      else if (e.key === 'Escape' && t.closest && t.closest('#pdxwa-topfind')) { setTopFind(false, true); }
    });
    document.addEventListener('click', function (e) {
      var el = e.target && e.target.closest ? e.target : null;
      if (!el) return;
      var go = el.closest('[data-pdxwa-find-go]');
      if (go) {
        // A search hit, and "View this stance" (the evidence card's own jump), both
        // go to the issue's leaf in All Issues by Topic.
        goToStance(go.getAttribute('data-pdxwa-find-go'));
        return;
      }
      var tb = el.closest('[data-pdxwa-topfind-toggle]');
      if (tb) { var p = document.getElementById('pdxwa-topfind'); setTopFind(!!(p && p.hidden), true); return; }
      var cl = el.closest('[data-pdxwa-topfind-close]');
      if (cl) { applyFind('', null); setTopFind(false, true); }
    });
  }
  try { bindFindOnce(); } catch (e) {}

  // ── ✒️ THE STATED-POSITIONS LIST IS GONE: ONE LIST, ONE PLACE ───────────────
  // "✒️ Stated positions on file" (a search field, the waiting-on-a-record line and
  // a closed "Read each stated position in full" fold) listed the same stances the
  // topic tree files under the same topics. 🌳 All Issues by Topic is the one list
  // now: each stance's side is on its leaf, and tapping the leaf opens the issue
  // drawer with the wording, the source link and the proof. The waiting-on-a-record
  // line and the word-only note moved there (statedNoteHtml), and the stance search
  // reads the tree. This stays exported, and empty, so a shell that asks whether
  // the store-backed list exists (profile-locker.js) keeps getting a yes.
  function statedListHtml(pid) {
    return '';
  }

  // ── THE PROFILE HERO ───────────────────────────────────────────────────────
  // One number leads a profile, and it is this one. The hero used to print the
  // pledge-only rate captioned "Promises", which put a 73% at the top of a
  // profile whose Word vs Action section read 82% and whose Official Record read
  // something else again — three headline percentages for one question. The
  // pledge rate is now the top TIER of this read, so the hero and the section
  // cannot disagree: they call the same read() on the same ledger.
  //
  // The markup is emitted here rather than in the profile builder so the first
  // paint and the post-warm re-render are the same code path — the ring could
  // otherwise drift from the section it is a summary of.
  // Is the promoted-stance fetch still out? Only when stance-helpers.js exposes
  // the settled() flag, so a page without the pipeline loader never holds. A
  // fetch that never finishes is released by PIPELINE_HOLD_MS, which repaints
  // the hero through 'pdx-pipeline-timeout'.
  var PIPELINE_HOLD_MS = 6000;
  var _pipeHoldGaveUp = false, _pipeHoldTimer = null;
  function pipelineHold() {
    try {
      var P = window.PDXPipelineStances;
      if (!P || typeof P.settled !== 'function') return false;
      if (P.settled() || _pipeHoldGaveUp) return false;
      // On a surface that has not armed the loader yet, start it now rather
      // than waiting for idle time.
      if (typeof P.load === 'function') { try { P.load(); } catch (e) {} }
      if (P.settled()) return false;
      if (!_pipeHoldTimer) {
        _pipeHoldTimer = setTimeout(function () {
          _pipeHoldTimer = null;
          _pipeHoldGaveUp = true;
          try { window.dispatchEvent(new CustomEvent('pdx-pipeline-timeout')); } catch (e) {}
        }, PIPELINE_HOLD_MS);
      }
      return true;
    } catch (e) { return false; }
  }
  // The whole hold a score surface waits on: pipeline cards still out, or the
  // live voting record still warming (released by the brief's own deadline).
  function scoreHold(pid) {
    if (pipelineHold()) return true;
    try {
      var r = _read(pid, briefPerson(pid, null), null);
      if (r && r.coverage && r.coverage.warming && !briefGaveUp(String(pid))) {
        try { armBriefDeadline(pid, briefPerson(pid, null)); } catch (e) {}
        return true;
      }
    } catch (e) {}
    return false;
  }

  function heroRead(pid, p) {
    try {
      if (!pid || !p) return null;
      var sr = scopedRead(pid, p);
      var r = sr.main;
      var c = r.coverage, v = r.verdict;
      // THE PROFILE'S LOUDEST FIGURE, SIZED BY THE OWNER'S SENTENCE. The ring is
      // the first number on a profile and its sub-line was the fourth hand-built
      // spelling of the section's fraction: same two integers, same words, no
      // shared owner, so the ring could size itself against one set while the
      // section a screen below sized itself against another. It prints figure()'s
      // object now, taken off the scopedRead this read already has in hand.
      //
      // AND `shows` IS THE GATE, so the rule the chip is held to is the rule here:
      // no percentage without the set that sizes it. On every read this engine can
      // take the two are the same question — the publication floor needs three
      // tested items before pct is a number at all, so a percentage always has a
      // set — and asking the object rather than `pct !== null` means the ring fails
      // closed to its own waiting mark if that ever stops being true, instead of
      // publishing the profile's biggest number over nothing.
      var fig = figure(pid, p, sr);
      // HOLD THE FIGURE UNTIL BOTH HALVES HAVE LANDED. The promoted pipeline
      // stance cards (/api/stated-positions) and the live voting record each
      // change the tested set, so a figure painted before either has settled is
      // a partial score that jumps a few seconds later (98% over 5 tested, then
      // 70% over 47). Until both have settled the hero shows its waiting mark.
      var hold = pipelineHold() || (!!c.warming && !briefGaveUp(String(pid)));
      var hasPct = fig.shows && !hold;
      var sub;
      if (hasPct) sub = fig.fraction;
      // One phrase for this wait, shared with the Voting Record Highlights
      // placeholder in profiles-full.js. Both are waiting on the same roll-call
      // fetch and can be on screen together on a cold open, so two wordings read
      // as two different jobs in progress.
      else if (c.warming || hold) sub = 'Loading the record…';
      else if (!c.word) sub = '';
      // An empty formal lane before the floor phrasings, because those phrasings
      // are false here: the pledge ledger can carry nine tested items past a
      // three-item floor on its own, and "9 of 3 tested needed" is what the ring
      // said under a suppressed number on /p/cox.
      else if (noFormalLane(pid, r, p)) sub = 'No formal record on file to test against';
      // The lane is on file and tested nothing — a different gap, and the floor
      // phrasings below are just as false here as they are one line up.
      else if (untestedFormalLane(pid, r, p)) sub = 'No formal act tests a stated position yet';
      else if (!c.scorable) sub = 'Nothing said independently on file';
      else if (!c.tested) sub = c.scorable + ' on file, none tested yet';
      else sub = c.tested + ' of ' + FULL_READ_ITEMS + ' tested needed';
      // A LIMITED RECORD SHOWS ITS RESULT, WITH ITS COUNT, AFTER every named gap
      // above has been ruled out (those branches carry their own words).
      var lim = (!hasPct && !c.warming && !hold && r.limited) ? r.limited : null;
      if (lim) sub = lim.label;
      // THE ONE PLACE THE HERO SAYS WHICH RECORD. There is room for two short
      // lines under the ring and no more, so the scope is appended to the count
      // rather than given a line of its own — three words that stop the profile's
      // loudest number from being a number over an unstated span of time. The
      // current-term slice itself is NOT printed here: the hero has one number by
      // design, and a second percentage above the fold is the exact thing the
      // pledge chip was removed for.
      // The wording is TAKEN FROM the scope's own label rather than typed here, so
      // the ring and the card under it cannot drift into two names for one span.
      if (hasPct && sr.lane === 'exec' && sr.scope && sr.scope.label) {
        sub += ' · ' + sr.scope.label.toLowerCase();
      }
      var heroPct = lim ? lim.pct : r.pct;
      var heroVerdict = v;
      if ((hasPct || lim) && heroPct !== null) {
        var bfHero = branchFairLens(pid);
        if (bfHero && typeof bfHero.pct === 'number') {
          heroPct = bfHero.pct;
          if (hasPct && heroVerdict && typeof window !== 'undefined' && typeof window._pdxHeadlineDescriptor === 'function') {
            heroVerdict = window._pdxHeadlineDescriptor(heroVerdict, heroPct);
          }
        }
      }
      var out = {
        read: r,
        scoped: sr,
        word: c.word,
        pct: heroPct,
        // Fail closed in the hero too: below the floors there is a dash or a
        // waiting mark, never a number borrowed from a narrower lane. A limited
        // record shows its own result, in the neutral colour, with its count.
        text: hasPct ? (heroPct + '%') : (lim ? (heroPct + '%') : ((c.warming || hold) ? '⏳' : '—')),
        color: hasPct ? ((heroVerdict && heroVerdict.color) || '#9fb4d4') : '#9fb4d4',
        caption: FRAME.caption,
        scopeLabel: (sr.lane === 'exec' && sr.scope) ? sr.scope.label : '',
        verdict: heroVerdict, token: r.token, publishable: r.publishable,
        tested: c.tested, scorable: c.scorable, warming: c.warming || hold,
        sub: sub
      };
      if (lim) out.limited = true;
      // A full read on 2-3 tested items: the disclosure line, printed beside the ring.
      // Non-enumerable, so the hero's serialized shape stays what it was.
      Object.defineProperty(out, 'few', { value: (hasPct && r && r.few) ? r.few.label : null, enumerable: false, configurable: true });
      return out;
    } catch (e) { return null; }
  }

  // Display-order helper for the word-first brief (saidRowSet). Kept here, above
  // the shape hero, so the hero's own source slice contains no .sort( — that
  // slice is pinned to the atlas's strongest-first ranking and must not look
  // like it re-sorts the formal index.
  // The rows in the topic tree's order (see TOPIC-TREE ORDER above), then the cap.
  // Stable: rows the tree does not place, and rows tied on rank, keep their order.
  function saidTreeOrder(out, pid) {
    try {
      if (!out || !out.rows || out.rows.length < 2) return out;
      var place = treePlacement(pid);
      var IC = window.PDXIssueColors;
      // No tree on the page: the shared topic order (issue-colors.js) stands in.
      if (!place && !(IC && typeof IC.topicRank === 'function')) return out;
      var ranked = out.rows.map(function (r, i) {
        var pl = place ? treePlaceOf(place, r.key) : null;
        return { r: r, i: i, k: pl ? pl.rank : (place ? 1e9 : IC.topicRank(r.key)) };
      });
      ranked.sort(function (a, b) { return a.k !== b.k ? (a.k < b.k ? -1 : 1) : a.i - b.i; });
      out.rows = ranked.map(function (x) { return x.r; });
      out.shown = out.rows.slice(0, SAID_CAP);
    } catch (e) {}
    return out;
  }
  // ── 🏛 THE SHAPE HERO ───────────────────────────────────────────────────────
  // WHAT WAS WRONG. heroRead() above answers one question — did their words match
  // their record — and it is a good question. It is not the only one, and on a
  // large class of officeholders it is the one we cannot answer: a member with a
  // wide roll-call record and a thin stance ledger has nothing quotable to test,
  // so the ring failed closed to "—" under the caption "Monitoring". That is a
  // true statement about our word ledger printed in the position a reader reads
  // as a verdict on the person, at the top of a profile that holds sixty issues
  // of formal record. Phase 1 stopped browse doing it. This stops the profile.
  //
  // WHAT LEADS INSTEAD. Not another number — the SHAPE of the formal record, in
  // four facts the pattern engine already computed: how much is on file, the
  // strongest characterised patterns, the issues that ran both ways, and how much
  // is too thin to characterise. No mean of issue leans, no moral band, no grade.
  // Every tier word and every count is the atlas's own, rendered by the atlas's
  // own chip renderer, so the hero and the list below it cannot drift.
  //
  // WHAT HAPPENS TO DIRECTION MATCH. Nothing, except placement. Same read(), same
  // floors, same percentage, same ring — one block down, at secondary size, under
  // a heading that asks the question the metric actually answers. Where it cannot
  // publish, it says WHICH HALF is missing rather than printing an em-dash that
  // reads as "no record".
  //
  // THE GATE. Two constants, both on the formal index that Phase 1's recordDepth()
  // already reads, so browse and the profile agree about what "deep record" means:
  //
  //   SHAPE_MIN       issues with formal inventory on file. The face atlas is
  //                   useful as a LIST from 8 up (FACE_MIN in profiles-full.js);
  //                   a summary of a shape needs more than a list does, because
  //                   under about a dozen issues "tops / splits / thin" is three
  //                   buckets holding one row each and the browse chip already
  //                   said the only thing there was to say.
  //   SHAPE_MIN_READ  of those, how many the pattern engine could actually read.
  //                   Twelve issues of held instruments with no readable pattern
  //                   is inventory, not a shape, and leading with it would be the
  //                   same empty gesture in a new typeface.
  //
  // Below either bar, heroInner() is byte-for-byte what it was: candidates, new
  // members and thin inventory keep the ring they had. Fail closed on top of
  // that — no PDXConsistency, no formalPatternIndex, no shape() accessor, or any
  // throw anywhere in the read, and the whole branch declines.
  var SHAPE_MIN = 12;
  var SHAPE_MIN_READ = 4;
  // WHERE "SEE ALL N" GOES, AND WHY IT MOVED. It used to aim at #pdxsec-formalatlas
  // — the flat atlas that mounted open, directly under this hero, listing every
  // issue on the formal record. That list is now collapsed and sits below 🌳 All
  // Issues by Topic, because the tree is the index: every leaf carries the same
  // RECORD pattern chip these rows do and opens the same dossier. So the route out
  // of the summary is the gateway, not a second catalogue. #pdxsec-formalatlas
  // still exists and still resolves; it is simply not where a reader who wants to
  // see the rest of the record should be sent first.
  var SHAPE_JUMP = 'pdxsec-stancetree';

  function shapeRead(pid) {
    try {
      if (!pid) return null;
      var FPI = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
      if (!FPI || typeof FPI.shape !== 'function') return null;
      var sh = FPI.shape(pid);
      if (!sh || sh.issues < SHAPE_MIN || sh.read < SHAPE_MIN_READ) return null;
      return sh;
    } catch (e) { return null; }
  }
  // Published so the profile builder can ask the question without rendering the
  // answer twice — there is exactly one hero mount on a profile and this keeps it
  // that way.
  function shapeApplies(pid) { return !!shapeRead(pid); }
  // THE DEPTH PAIR THE WHOLE PROFILE PRINTS — "N issues on the formal record ·
  // M votes and formal actions" — read off PDXConsistency.profileCounts (onRecord,
  // acts), the one counts object the rail chips, the topic tree and the counts
  // line read too. The shape is only the fallback where that object is absent.
  function depthPair(pid, sh) {
    try {
      var CS = window.PDXConsistency;
      var pc = (CS && typeof CS.profileCounts === 'function') ? CS.profileCounts(pid) : null;
      if (pc) return { issues: +pc.onRecord || 0, acts: +pc.acts || 0 };
    } catch (e) {}
    return { issues: (sh && +sh.issues) || 0, acts: (sh && +sh.judged) || 0 };
  }

  // ONE PIECE OF RING ARITHMETIC, TWO RINGS. The primary ring and the demoted one
  // are different sizes and the same maths; a second copy of `pct / 100 * circ` is
  // how two rings on one page end up drawing two different arcs for one figure.
  function ringDash(pct, radius) {
    var circ = 2 * Math.PI * radius;
    return { circ: circ, dash: (pct === null ? 0 : pct / 100) * circ };
  }

  // ── DIRECTION MATCH, DEMOTED ────────────────────────────────────────────────
  // Secondary size, secondary position, and a heading that is a question rather
  // than a noun: "the score" is what this used to be called in the position it
  // used to occupy, and it is not what the number means.
  //
  // THE MISSING-HALF RULE. This metric needs two things — something they said,
  // and a formal record to test it against. Under the shape hero the second is
  // never the problem, so an unpublishable read here is always the word ledger,
  // and it says so. A naked "—" in this slot, under a block that just listed
  // twenty-four issues of record, would read as "no record" about the one thing
  // on the page that is demonstrably there.
  // `opts.deep` — TRUE under the letterhead above the depth gate, FALSE under the
  // brief below it. It changes nothing about the read, the figure or the floor.
  // What it changes is the two sentences that assert something about the RECORD
  // half: "the missing half is their word, not their record" and "the record is
  // deep enough; the word ledger is not yet" are true beneath twenty-four issues
  // of roll call and false beneath three, so below the gate this block names the
  // word ledger's absence without making a claim about the record's depth.
  function shapeMatchHtml(pid, p, opts) {
    var deep = !(opts && opts.deep === false);
    var h = heroRead(pid, p);
    var head = '<div class="pdxwa-shape-dm-hd">' +
      (deep ? '⚖️ Did their words match this record?'
            : '⚖️ Word vs Action — did their words match their record?') + '</div>';
    // "THE RECORD ABOVE IS THE HALF WE HOLD" IS A CLAIM, AND IT NEEDS A RECORD
    // ABOVE IT. Under the letterhead there always is one. Under the brief there
    // may not be — a file with nothing on the formal record prints an absence in
    // that slot, and telling a reader the absence is the half we hold is worse
    // than saying nothing. So the second half of the note is conditional on the
    // caller having a record above to point at.
    var gap = function (msg) {
      var hasRecord = deep || !!(opts && opts.recordAbove);
      return '<div class="pdxwa-shape-dm">' + head +
        '<p class="pdxwa-shape-dm-gap">' + esc(msg) + '</p>' +
        '<p class="pdxwa-shape-dm-note">' + esc(FRAME.label + ' tests documented positions against ' +
          'the formal record.' + (hasRecord ? ' The record above is the half we hold.' : '')) + '</p>' +
        '</div>';
    };
    if (!h) return gap('Direction Match is not available on this profile.');
    var c = h.read.coverage;
    // h.warming is the hero's own hold: the roll-call record OR the promoted
    // pipeline stance cards are still arriving (see heroRead).
    if (c.warming || h.warming) {
      var known = formalKnown(pid);
      if (known === 'empty') return gap('There is no formal record on file to test their words against.');
      // `formalHasRecord`, NOT `known === 'deep'`: formalKnown gained a fourth
      // word ('thin') above, and Direction Match's question is only ever "does
      // the index hold a record for this person at all". Asking it by name keeps
      // both sentences byte-identical to the ones this block shipped with on
      // every file, thin or deep — this pass changes the BRIEF's timing, and
      // nothing about the match.
      if (briefGaveUp(pid)) {
        return gap(formalHasRecord(pid)
          ? 'Their formal record is on file, but it did not load, so the match cannot be read. Reload to try again.'
          : 'The roll-call record did not load, so the match cannot be read. That is a loading failure, not an empty file — reload to try again.');
      }
      armBriefDeadline(pid, p);
      // The formal record can already be painted while the promoted stated
      // positions are still arriving. That hold must not say the record itself
      // is still loading.
      if (!c.warming && briefShaped(pid)) {
        return gap('Their stated positions have not arrived yet, so the match cannot be read until they do.');
      }
      return gap(formalHasRecord(pid)
        ? 'Their formal record is on file and still loading — the match cannot be read until it lands.'
        : 'Still loading the roll-call record — the match cannot be read until it lands.');
    }
    if (!c.word) {
      return gap('Nothing they have said is on file yet, so there is nothing to test' +
        (deep ? ' against this record. The missing half is their word, not their record.'
              : '. The missing half is their word.'));
    }
    if (!c.scorable) {
      // WHY, NOT JUST THAT. "Nothing said independently on file" is the hero
      // sub-line's four-word version and it is opaque under a block that just
      // listed two dozen issues of record. The coverage read already knows which
      // of the two disqualifications applied, so it says so.
      var bits = [];
      if (c.recordDerived) {
        bits.push(c.recordDerived + ' restate' + (c.recordDerived === 1 ? 's' : '') +
          ' a formal action, which cannot test itself');
      }
      if (c.notIssueLinked) {
        bits.push(c.notIssueLinked + ' ' + (c.notIssueLinked === 1 ? 'is' : 'are') +
          ' not tied to an issue this record covers');
      }
      return gap('None of the ' + c.word + ' documented position' + (c.word === 1 ? '' : 's') +
        ' we hold can be tested against this record' + (bits.length ? ' — ' + bits.join('; ') : '') + '.');
    }
    if (!c.tested) {
      return gap(c.scorable + ' documented position' + (c.scorable === 1 ? '' : 's') + ' could be tested, ' +
        'but nothing in the record has been matched against ' + (c.scorable === 1 ? 'it' : 'them') + ' yet.');
    }
    if (h.pct === null) {
      return gap(c.tested + ' of the ' + FULL_READ_ITEMS + ' tested issues needed for a reading.' +
        (deep ? ' The record is deep enough; the word ledger is not yet.'
              : ' Not enough tested word yet — no figure is published below that floor.'));
    }
    // Publishable: the same figure, the same colour, the same denominator caption
    // the primary ring prints — drawn small.
    var radius = 18, r = ringDash(h.pct, radius);
    return '<div class="pdxwa-shape-dm">' + head +
      '<button type="button" class="pdxwa-shape-dm-btn"' + jumpAttr('pdxsec-wordaction') +
        ' aria-label="' + esc(FRAME.label + ': ' + h.text + ' ' + FRAME.metric +
          '. ' + h.sub + '. Open the full breakdown.') + '">' +
        '<span class="pdxwa-shape-dm-ring">' +
          '<svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">' +
            '<circle cx="26" cy="26" r="' + radius + '" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="5"/>' +
            (r.dash > 0
              ? '<circle cx="26" cy="26" r="' + radius + '" fill="none" stroke="' + h.color + '" stroke-width="5" ' +
                'stroke-dasharray="' + r.dash.toFixed(1) + ' ' + r.circ.toFixed(1) + '" stroke-linecap="round"/>'
              : '') +
          '</svg>' +
          '<span class="pdxwa-shape-dm-v" style="color:' + h.color + ';">' + esc(h.text) + '</span>' +
        '</span>' +
        '<span class="pdxwa-shape-dm-txt">' +
          '<span class="pdxwa-shape-dm-lb">' + esc(FRAME.caption) + '</span>' +
          '<span class="pdxwa-shape-dm-sub">' + esc(h.sub) + '</span>' +
        '</span>' +
      '</button>' +
      '</div>';
  }

  // ── THE BLOCK ───────────────────────────────────────────────────────────────
  // Depth, tops, splits, thin — in that order, because that is the order the
  // claims get weaker in, and a reader who stops after two lines should have
  // stopped on the two strongest facts rather than on the caveat.
  //
  // ── ONE ROW OF THE BLOCK: A DOOR, ITS TALLY, AND A KEY ────────────────────
  // The row used to be two inert spans — an issue name and a tier chip — which
  // made the strongest four facts on a profile the only place in the product
  // where naming an issue did not open it. Everything that reads a formal record
  // elsewhere (the topic tree, the standout strip, the atlas) is a door onto that
  // issue's Official Record dossier, and this is now the same door: same
  // [data-pdxst-dos] contract, same delegated handler in consistency.js, same
  // openGap() with the same origin so closing the sheet returns the reader to the
  // row they left rather than the top of the page.
  //
  // THE SHAPE IS THE ATLAS ROW'S SHAPE, and deliberately so. A container carries
  // the pointer target, ONE inner button is the sole focus stop, and the chips are
  // inert siblings inside it — so a thumb has a 2.75rem target across the whole
  // title-and-bar area while a keyboard user tabs through one control per row, not
  // three. No button is nested inside another button anywhere in here.
  //
  // AND THE KEY CONTROL SITS OUTSIDE THE DOOR. The ⓘ opens the issue key's own
  // scope blurb — a different destination from the dossier — so it is a sibling of
  // the door span rather than a child of it. That is the whole mechanism: the
  // gateway's handler walks up with closest('[data-pdxst-dos]'), and from the ⓘ
  // there is no such ancestor to find, so a tap on the key cannot fall through
  // into the record sheet. No capture-phase listener, no stopPropagation, nothing
  // to keep in sync.
  function shapeRowId(mount, pid, key) {
    return 'pdxwa-shrow-' + _idPart(mount || 'hero') + '-' + _idPart(pid) + '-' + _idPart(key);
  }
  // ── THE TALLY THIS ROW OWES THE READER ────────────────────────────────────
  // A one-sided row printed "Mostly advances · 7 advanced · 0 against" and a split
  // row printed "Split" and nothing else — same block, same engine, same two
  // integers on file, and the row making the least flattering claim was the one
  // that showed no arithmetic. That reads as evasion, and it was really the
  // shallow-split publication rule (see _RD_TOKENS.record_split, counted:false)
  // arriving on a surface that had no way to say "the numbers exist".
  //
  // WHAT THIS DOES AND DOES NOT DO. It prints the two integers, in the product's
  // one phrase, when the chip did not already carry them. It does not lower the
  // floor: the tier is unchanged, `counts` is unchanged, the chip is unchanged,
  // every other surface reads what it read before, and Words-vs-Record and
  // Direction Match never see this string. It also derives nothing — no lead, no
  // direction word, no rate, no "mostly" from 5-vs-2. Two counts, side by side.
  //
  // AND WHERE THERE IS NOTHING TO PRINT, IT SAYS THAT. A characterised row with no
  // two-sided count on file gets the absence in words rather than a bare tier
  // label, because a reader cannot tell a withheld number from a missing one.
  //
  // ── AND THE LEFTOVER, WHERE THE LIST HOLDS ONE ────────────────────────────
  // The two integers are the JUDGED sides and always were: a Present, a Did Not
  // Vote or an act with no recorded direction has never incremented either, and
  // never could push a row to Strong or Mostly, because the engine drops it before
  // the tier is decided. What it does do is sit in the dossier's enumeration, which
  // lists everything on file — so a member who abstained on one of four mapped
  // bills met a brief saying "3 advanced · 0 against" and a dossier saying "4
  // listed", with nothing on either surface saying that the missing one was an
  // abstention rather than a receipt we had lost. A reader who notices that
  // subtracts and gets a fourth Yea.
  //   So the row accounts for the whole list: "· 1 no side", in the engine's own
  // words (_recordNoSidePhrase), appended AFTER the tally and never folded into it.
  // Two consequences worth stating because they are the point:
  //   · IT IS PRINTED EVEN WHERE THE CHIP ALREADY CARRIED THE TALLY. The early
  //     return above exists so the row does not print the same two integers twice;
  //     this is a third number the chip does not carry, so the return moved below
  //     it. A row whose chip reads "Strongly supports · 3 advanced · 0 against"
  //     gains "· 1 no side" beside it and nothing else changes.
  //   · IT IS NOT A SIDE. No lead, no tier, no direction word and no arithmetic
  //     over it — a surface that added it to either integer would be reporting an
  //     abstention as a vote, which is the exact defect this discloses.
  function shapeInventory(x) {
    try {
      var C = window.PDXConsistency;
      var pid = (x && (x.pid || x.owner)) || '';
      var key = (x && x.key) || '';
      if (C && typeof C.inventoryPhrase === 'function' && pid && key)
        return C.inventoryPhrase(pid, key) || '';
    } catch (e) {}
    return '';
  }
  function shapeNoSideHtml(x) {
    var n = (typeof x.noSide === 'number') ? x.noSide : 0;
    if (n <= 0) return '';
    var w = String(x.noSideCount ||
      (window._recordNoSidePhrase ? window._recordNoSidePhrase(x) : '') ||
      (n + ' neutral')).replace(/\bno[- ]side\b/gi, 'neutral');
    return '<span class="pdxwa-shape-n pdxwa-shape-n-off">· ' + esc(w) + '</span>';
  }
  function shapeTallyHtml(x) {
    var none = shapeNoSideHtml(x);
    // The RECORD chip already prints the inventory phrase (or counts) via
    // _stPatternHtml. Repeating it here doubled "18 votes on 2 bills" under
    // the chip. Same short-circuit as when x.counts is already on the chip.
    if (shapeInventory(x) || x.counts) return none;
    var t = x.sideCounts || '';
    if (t) return '<span class="pdxwa-shape-n">· ' + esc(t) + '</span>' + none;
    return '<span class="pdxwa-shape-n pdxwa-shape-n-off">· no count on file yet</span>' + none;
  }
  // ── ONE ROW, IN WORDS, ONCE ───────────────────────────────────────
  // The row's own sentence: the issue, the tier's published label, and the counts
  // it is allowed to print — no verb, no direction and no figure invented here.
  // It was inline in the row's aria-label, which was fine while the row was the
  // only surface that said it out loud. recordLine() below now prints the same
  // sentence onto a list card, and a card that reads "Health care — formal record:
  // every vote one way" over a profile row phrased any other way is two
  // vocabularies for one row. So the phrase moves here and both callers read it.
  function shapeRowSay(x) {
    if (!x) return '';
    var inv = shapeInventory(x);
    var sayN = (inv || x.counts || x.sideCounts || '') +
      (x.noSideCount ? ((inv || x.counts || x.sideCounts) ? ' · ' : '') + x.noSideCount : '');
    return x.label + ' — formal record: ' + (x.patLabel || 'on file') +
      (sayN ? ' (' + sayN + ')' : '');
  }
  // STATED OR VOTING RECORD ONLY, ON THE ROW. The RECORD chip above is the votes'
  // direction ("Strongly supports · 18 advanced · 0 against"), and on a row where
  // the person never said anything it read like a stated stance. consistency.js's
  // stanceCoverage is the one owner of which it is, so this prints its words.
  function shapeEvidenceCount(pid, key) {
    var best = 0;
    try {
      var S = window.ISSUE_STANCE_DATA || {};
      var arr = S[pid] || [];
      var seen = {}, srcCount = 0, cardCount = 0;
      for (var j = 0; j < arr.length; j++) {
        var c = arr[j];
        if (!c || c.issueKey !== key) continue;
        cardCount++;
        var list = [];
        if (c.source && (c.source.url || c.source.label)) list.push(c.source.url || c.source.label);
        if (Array.isArray(c.sources)) {
          for (var k = 0; k < c.sources.length; k++) {
            var sc = c.sources[k];
            if (sc && (sc.link || sc.url || sc.label)) list.push(sc.link || sc.url || sc.label);
          }
        }
        for (var m = 0; m < list.length; m++) {
          var sk = String(list[m] || '');
          if (sk && !seen[sk]) { seen[sk] = 1; srcCount++; }
        }
      }
      best = Math.max(best, srcCount || cardCount);
    } catch (e) {}
    try {
      var r = read(pid);
      var rows = (r && Array.isArray(r.rows)) ? r.rows : [];
      for (var i = 0; i < rows.length; i++) {
        if (rows[i] && rows[i].key === key) {
          var row = rows[i];
          if (row.evidence && typeof row.evidence.public === 'number') best = Math.max(best, row.evidence.public);
          if (row.stance && Array.isArray(row.stance.evidence)) best = Math.max(best, row.stance.evidence.length);
          if (row.stance && typeof row.stance.evidenceCount === 'number') best = Math.max(best, row.stance.evidenceCount);
          if (row.evidence && typeof row.evidence.total === 'number') best = Math.max(best, row.evidence.total);
        }
      }
    } catch (e) {}
    return best;
  }
  function shapeAlignPct(x, pid, key) {
    try {
      var r = read(pid);
      var rows = (r && Array.isArray(r.rows)) ? r.rows : [];
      for (var i = 0; i < rows.length; i++) {
        if (rows[i] && rows[i].key === key && rows[i].verdict && typeof rows[i].verdict.score === 'number') {
          return Math.round(rows[i].verdict.score * 100);
        }
      }
    } catch (e) {}
    if (x && typeof x.advances === 'number' && typeof x.opposes === 'number') {
      var tot = x.advances + x.opposes;
      if (tot > 0) return Math.round((Math.max(x.advances, x.opposes) / tot) * 100);
    }
    return null;
  }
  function shapeCovHtml(pid, key, x) {
    try {
      var CSc = window.PDXConsistency;
      var cov = (CSc && typeof CSc.stanceCoverage === 'function') ? CSc.stanceCoverage(pid, key) : null;
      var evN = shapeEvidenceCount(pid, key);
      var pct = shapeAlignPct(x, pid, key);
      var parts = [];
      if (cov && (cov.kind === 'stated' || cov.kind === 'pattern')) {
        var covText = cov.label + (cov.kind === 'stated' && evN > 0 ? ' · ' + evN + (evN === 1 ? ' source' : ' sources') : '');
        parts.push('<span class="pdxwa-shape-cov pdx-cov pdx-cov-' + esc(cov.kind) + '" data-pdx-cov="' + esc(cov.kind) + '"' +
          (evN > 0 ? ' data-pdxwa-ev-count="' + evN + '"' : '') + '>' + esc(covText) + '</span>');
      } else if (evN > 0) {
        parts.push('<span class="pdxwa-shape-ev" data-pdxwa-ev-count="' + evN + '">' + evN + (evN === 1 ? ' source' : ' sources') + '</span>');
      }
      if (pct !== null) {
        parts.push('<span class="pdxwa-shape-pct" data-pdxwa-align-pct="' + pct + '">' + pct + '% aligned</span>');
      }
      if (!parts.length) return '';
      return '<span class="pdxwa-shape-meta-group">' + parts.join('') + '</span>';
    } catch (e) { return ''; }
  }
  function shapeRowHtml(x, pid, mount) {
    var key = x.key || '';
    var owner = x.pid || pid || '';
    // FAIL CLOSED, NOT BLANK. Without a pid/key pair there is nothing to open, so
    // the row renders exactly as it always did — a labelled, inert fact — rather
    // than a control that goes nowhere.
    var door = !!(owner && key);
    var tally = shapeTallyHtml(x);
    var rowId = door ? shapeRowId(mount, owner, key) : '';
    // The same three facts the face carries, in the same order, so the announced
    // row and the seen row are one claim — including the leftover, which is the
    // fact a screen-reader user has least other way of reaching.
    var say = shapeRowSay(x) + '. Open the acts behind it.';
    var name = '<span class="pdxwa-shape-iss">' + esc(x.label) + '</span>';
    var bar = (x.chip || '') + tally;
    var body = door
      ? '<span class="pdxwa-shape-door"' +
          ' data-pdxst-dos="' + esc(key) + '" data-pdxst-pid="' + esc(owner) + '"' +
          ' data-pdxst-origin="' + esc(rowId) + '"' +
          ' data-pdxst-focus="record">' +
          '<button type="button" class="pdxwa-shape-lbl pdxst-open"' +
            ' aria-label="' + esc(say) + '">' +
            esc(x.label) +
            '<span class="pdxwa-shape-go" aria-hidden="true">›</span>' +
          '</button>' +
          '<span class="pdxwa-shape-bar">' + bar + '</span>' +
          shapeCovHtml(owner, key, x) +
        '</span>'
      : name + bar;
    // ── THE ROW WEARS ITS ISSUE ─────────────────────────────────────────────
    // These rows were the last place in the product that named an issue and then
    // painted it in house grey. Seven rows of identical steel is a list a reader
    // has to READ to navigate; with the rail on, Border is teal and Energy is
    // green before a word of it is parsed, and they are the same teal and the same
    // green as /issue/border_security, the Library's Immigration filter and that
    // topic's chip on a bill letterhead — which is the entire point of having one
    // palette rather than a nice colour per surface.
    //   TWO VOCABULARIES, SIDE BY SIDE, UNCHANGED. The rail is the ISSUE. The tier
    // chip inside `bar` keeps its own green / red / amber for the direction, out of
    // _stPatternHtml()'s tone table, and reads none of these properties — supports
    // stays green on an amber-railed economy row, which is the correct rendering of
    // "this is the cost-of-living row, and on it they advanced". Nothing here can
    // recolour a verdict and nothing here reads one.
    //   AND THE ⓘ STAYS THE GLOSSARY. It is a sibling of the door and it paints
    // itself; it consumes no --pdx-ic and must not start, because a key control
    // tinted by the key it explains reads as a state of that issue rather than as
    // the one control on the row that is about wording.
    return '<li class="pdxwa-shape-row"' + (rowId ? ' id="' + esc(rowId) + '"' : '') +
      issueTintAttr(key) + '>' +
      body +
      // The key, last and outside the door — see the wall above.
      (door ? scopeControlHtml(key) : '') +
      // And the issue file, on the same footing and for the same reason.
      (door ? issueFileHtml(key, x.label, owner) : '') +
      // 🧾 The bar's proof control: the same drawer, landing on its Quick proof.
      (door ? proofControlsHtml(key, owner, x.label, 'bar', rowId) : '') +
      (door ? (function () {
        var execJump = false;
        try { execJump = typeof window.PDXRecordWording === 'function' && window.PDXRecordWording(owner) === 'exec'; } catch (eJ) { execJump = false; }
        var jumpWord = execJump ? 'Actions' : 'Votes';
        return '<button type="button" class="pdxwa-shape-votes-go" data-pdxwa-jump-votes="' + esc(key) + '" aria-label="' + esc('Jump to ' + jumpWord.toLowerCase() + ' on ' + (x.label || key)) + '">🗳️ ' + jumpWord + ' →</button>';
      }()) : '') +
      '</li>';
  }
  // ── THE TITLE IS A DOOR, AND HERE THAT DOOR IS A SIBLING ──────────────────
  // The brief's pattern rows are the third surface where a reader meets an issue
  // name, and until now the name was the one part of the row that led nowhere.
  // /i/<key> is where the key's own file lives: what it covers, and who has a
  // formal record on it.
  //   WHY NOT THE LABEL ITSELF. On this row the label IS the dossier button —
  // wrapping it in an <a> would nest an anchor inside a button, which makes the
  // HTML parser close the button early and drops the tally span out of the row
  // entirely. It would also take the row's primary tap away from the person's own
  // record, which is what a reader on a person file asked for. So the row keeps
  // its one primary tap and the file gets a small named sibling — the pattern
  // stance-tree.js already ships on its leaves, for the same reasons.
  //   THE ADDRESS IS ASKED, NOT SPELLED. pdx-issue-family.js owns the string; no
  // module writes '/i/' inline, and a page served without that module renders no
  // control rather than a link to a guess.
  //   AND THE OWNER RIDES ALONG. Both row builders below know whose brief they
  // are rendering, so the address carries that pid as ?pid= and the issue file
  // can offer the way back to this person's file instead of the front page. The
  // query is PDXIssueFamily's to build, for the same reason the path is.
  function issueFileHtml(key, label, pid) {
    var href = '';
    try {
      var F = window.PDXIssueFamily;
      if (F && typeof F.profileUrl === 'function') href = F.profileUrl(key, pid) || '';
    } catch (e) { href = ''; }
    if (!href) return '';
    return '<a class="pdxwa-shape-file" href="' + esc(href) + '"' +
      ' data-pdxwa-file="' + esc(key) + '"' +
      ' aria-label="' + esc('Open the issue file for ' + (label || key) +
        ' — what this key covers and who has a formal record on it') + '">' +
      '🏛 Issue file<span aria-hidden="true"> ›</span></a>';
  }
  // THE KEY GLOSSARY IS A GUEST, NOT A DEPENDENCY. issue-scope.js publishes the
  // shipped scope prose for an issue key; if it is not on the page, the row loses
  // its ⓘ and keeps its door. Nothing here writes the copy — inventing a scope
  // blurb for a key whose definition is not on file is exactly what the module
  // refuses to do.
  function scopeControlHtml(key) {
    try {
      var S = window.PDXIssueScope;
      if (!S || typeof S.controlHtml !== 'function') return '';
      return S.controlHtml(key) || '';
    } catch (e) { return ''; }
  }
  // Both mounts render rows through one call so the letterhead and the brief
  // cannot drift into two row markups.
  // THE WHOLE TAIL, IN ONE NUMBER. Both surfaces below print one sentence about
  // every issue the formal-pattern index declined to characterise, and that
  // sentence is about the whole tail, so it reads the whole tail's size.
  //   WHY NOT `thinN` ANY MORE. shape() used to publish the tail as a single
  // `thinN`, mixing rows whose browse-lane side IS published (the dossier reads
  // "Thin supports") with rows that have no published side at all. It now splits
  // the three, and `thinN` narrowed to the last of them — so `tailN` is the field
  // that still means what these sentences say, and pointing at it keeps the
  // rendered number byte-identical to what it was. `thinN` remains the fallback
  // for a stale engine file, where it still carried the whole tail.
  function shapeTailN(sh) {
    if (!sh) return 0;
    return (typeof sh.tailN === 'number') ? sh.tailN : (sh.thinN || 0);
  }
  function shapeRowsHtml(rows, pid, mount) {
    return (rows || []).map(function (x) { return shapeRowHtml(x, pid, mount); }).join('');
  }

  // ── 🏛 THE SLICE LINE — WHAT THIS FILE IS, UNDER WHAT IT SHOWS ───────────────
  // WHAT WENT WRONG WITHOUT IT. The federal roster wave attached 7,138 member
  // cells across 23 House roll calls, which is 23 rolls each for several hundred
  // sitting Representatives who had no formal file at all the day before. Their
  // briefs are correct and they are all the same: permits 4–0, crime 4–0, energy
  // 4–0, three one-sided chips off the same 23 documents. Every number in that is
  // true of THE SLICE WE HOLD, and a reader meeting it at the top of a person's
  // file reads it as a description of the person. Nothing on the block said which
  // of the two it was, so this sentence says it.
  //
  // IT IS A SENTENCE, NOT A VERDICT. It carries no party, no intent, no
  // percentage, no "incomplete", no "limited record", no "early in term" — those
  // are findings about a career and this layer has not read one. It names the
  // DOCUMENTS the patterns above it came out of, in the reader's words, and stops.
  // The chips, their order, their tiers and every count on the block are the
  // engine's and are untouched by it.
  //
  // WHERE IT MAY PRINT, AND WHY EACH LEG IS THERE.
  //   · THE WHOLE READABLE LANE IS U.S. HOUSE ROLL CALLS. Exact 'house' on every
  //     warm record, every one of them a ballot with a roll number. This is the
  //     leg that makes the WORD "House" true, and it is checked rather than
  //     inferred from the office string: a file holding a Senate roll, a committee
  //     position, a co-sponsorship or a 'utah house' row is not a file whose
  //     patterns came from House rolls, and the sentence must not describe it.
  //     (The brief allows the office instead — every pid that prints here is in
  //     fact a U.S. Representative — but the office is the weaker test of the two
  //     and cannot make the sentence honest on its own: bmoore is a U.S.
  //     Representative with Senate rows and three Congresses on file.)
  //   · ONE CONGRESS. A file whose judged acts span the 117th, 118th and 119th is
  //     not a slice of one session's rolls; it is the beginning of a career
  //     record, and telling its reader it is a slice would be the same overclaim
  //     in the other direction.
  //   · A SMALL INSTRUMENT SET, MEASURED AGAINST A CUTOFF OFF THE LIVE CORPUS.
  //     SLICE_CUTOFF is 32. In the shipped corpus, every file that clears the two
  //     legs above sits at 23 judged acts or fewer — 23 is the R1 slice and the
  //     top bin, 225 members deep — and the nearest files above the cutoff are
  //     sarah_mcbride at 150 (one Congress, House only, but 86 distinct rolls: a
  //     file deep enough to read on its own terms) and lee at 126, curtis at 151
  //     and bmoore at 225 across three Congresses. 32 leaves the rest of this
  //     session's rolls room to land on the printing files without reaching any
  //     file we hold that is deep enough to be read as a career.
  //   · SOMETHING JUDGED IS ACTUALLY ON FILE. Zero judged acts is an absence, and
  //     the block already has its own locked words for an absence. This sentence
  //     is about where patterns came from; with no patterns it would be a
  //     description of nothing.
  //
  // THE NUMBER IS A RE-PRINT OR IT IS NOT PRINTED. Two figures already published
  // for this person answer "how many instruments": the inventory's `formal.acts`
  // (the same count the census directly above this line prints as "N votes and
  // formal actions read") and the record lane's own one-instrument-one-count
  // figure, _pdxRecordMappedCounts().votes. Where they agree, that agreed number
  // is N. Where they disagree — 98 of the 323 qualifying files in the corpus, where
  // a roll maps onto an issue the pattern engine could not read — there is no
  // number this layer is entitled to choose between them, so the sentence prints
  // without one. No arithmetic happens here in either branch.
  var SLICE_CUTOFF = 32;
  // Locked copy. Two forms of one sentence; nothing composes a third.
  var SLICE_LINE = 'Pattern from the House rolls on file — not a career score.';
  function sliceLineN(n) {
    return 'Pattern from ' + n + ' House rolls on file — not a career score.';
  }
  // Is every judged act on file a U.S. House roll call from a single Congress?
  // Returns the congress on a yes and null on every other answer, including a
  // cold record — a lane that has not arrived is not a lane we can describe.
  function sliceHouseLane(pid) {
    try {
      var VR = window.PDXVotingRecord;
      var recs = (VR && typeof VR.memberRecords === 'function') ? VR.memberRecords(pid) : null;
      if (!recs || !recs.length) return null;
      var cong = null;
      for (var i = 0; i < recs.length; i++) {
        var it = recs[i];
        if (!it) return null;
        if (it.kind === 'position') return null;      // not a ballot
        if (it.chamber !== 'house') return null;      // 'senate', 'utah house', anything else
        if (it.rollNumber == null || it.rollNumber === '') return null;
        if (it.congress == null) return null;
        if (cong === null) cong = it.congress;
        else if (it.congress !== cong) return null;   // more than one Congress
      }
      return cong === null ? null : cong;
    } catch (e) { return null; }
  }
  // The two already-published instrument counts, read where they are published.
  function sliceCounts(pid, sh) {
    var acts = null, rolls = null;
    try {
      var INV = window.PDXInventory;
      var r = (INV && typeof INV.read === 'function') ? INV.read(pid) : null;
      if (r && r.formal && typeof r.formal.acts === 'number') acts = r.formal.acts;
    } catch (e) { acts = null; }
    // The inventory is a guest on this page like every other reader here; where it
    // is absent the census's own field is the same number from the same shape.
    if (acts === null && sh && typeof sh.judged === 'number') acts = sh.judged;
    try {
      var mc = (typeof window._pdxRecordMappedCounts === 'function')
        ? window._pdxRecordMappedCounts(pid) : null;
      if (mc && typeof mc.votes === 'number') rolls = mc.votes;
    } catch (e) { rolls = null; }
    return { acts: acts, rolls: rolls };
  }
  // Both mounts call this one function, so the letterhead and the brief cannot
  // drift into two wordings or two gates. Fails closed to '' everywhere.
  function sliceNoteHtml(pid, sh) {
    try {
      if (!pid || !sh || !(sh.judged > 0)) return '';
      if (sliceHouseLane(pid) === null) return '';
      var c = sliceCounts(pid, sh);
      if (!(c.acts > 0) || c.acts > SLICE_CUTOFF) return '';
      if (!(c.rolls > 0) || c.rolls > SLICE_CUTOFF) return '';
      var line = (c.acts === c.rolls) ? sliceLineN(c.acts) : SLICE_LINE;
      return '<p class="pdxwa-shape-slice">' + esc(line) + '</p>';
    } catch (e) { return ''; }
  }
  // WHAT EACH NUMBER COUNTS, in one plain note under the depth line. The profile
  // prints 504 formal acts, 93 votes, 66 issues on record, 36 stated and a 77-issue
  // topic tree, and they are different things: one vote counts once for every issue
  // it touches, and the tree adds issues that have only a vote or only a statement.
  // Every figure is re-printed from the module that owns it; nothing is computed.
  function depthNoteHtml(pid) {
    try {
      var CS = window.PDXConsistency;
      var pc = (CS && typeof CS.profileCounts === 'function') ? CS.profileCounts(pid) : null;
      var mc = (typeof window._pdxRecordMappedCounts === 'function') ? window._pdxRecordMappedCounts(pid) : null;
      var TR = window.PDXStanceTree;
      var tree = (TR && typeof TR.count === 'function') ? (TR.count(pid) || 0) : 0;
      if (!pc || !(pc.acts > 0)) return '';
      var bits = [];
      if (mc && mc.total > 0 && mc.total < pc.acts) {
        bits.push('One vote counts once for each issue it touches, so ' + pc.acts +
          ' is more than the ' + mc.total + ' separate votes.');
      }
      if (tree > 0 && pc.onRecord > 0 && pc.stated > 0) {
        bits.push('The topic tree lists ' + tree + ' issues: ' + pc.onRecord +
          ' with a formal record and ' + pc.stated + ' with a stated position.');
      }
      return bits.length ? '<p class="pdxwa-shape-depth-note">' + esc(bits.join(' ')) + '</p>' : '';
    } catch (e) { return ''; }
  }
  // Up to 2 supports, 2 splits, 2 opposes for the shape hero's Strongest
  // patterns, read off the engine's full ranked lists (topsAll / splitsAll).
  function shapeMix(sh) {
    var all = (sh && (sh.topsAll || sh.tops)) || [];
    var sup = [], opp = [];
    for (var i = 0; i < all.length; i++) (briefSideOf(all[i]) === 'opp' ? opp : sup).push(all[i]);
    var splAll = (sh && (sh.splitsAll || sh.splits)) || [];
    var mSup = sup.slice(0, 2), mOpp = opp.slice(0, 2), mSpl = splAll.slice(0, 2);
    var cap = (sh && sh.splits && sh.splits.length) || 3;
    return {
      sup: mSup, opp: mOpp, spl: mSpl,
      rows: mSup.concat(mSpl).concat(mOpp),
      restSplits: splAll.slice(mSpl.length, mSpl.length + cap)
    };
  }
  function shapeHeroHtml(pid, p) {
    try {
      var sh = shapeRead(pid);
      if (!sh) return '';
      var FPI = window.PDXConsistency.formalPatternIndex;
      var total = (typeof FPI.count === 'function') ? (FPI.count(pid) || sh.issues) : sh.issues;
      // The lane wall, in the sentence every tier chip in the product already
      // carries. Taken from the engine rather than typed here so the hero cannot
      // become a second wording of the one rule that keeps these labels out of
      // the score.
      var wall = window._PDX_RD_TIER_NOTE || '';
      var dp = depthPair(pid, sh);
      var depth = '<b>' + dp.issues + '</b> issue' + (dp.issues === 1 ? '' : 's') + ' on the formal record' +
        ' · <b>' + dp.acts + '</b> vote' + (dp.acts === 1 ? '' : 's') + ' and formal action' +
          (dp.acts === 1 ? '' : 's') + ' read' +
        ' · <b>' + sh.characterised + '</b> deep enough to characterize';
      // BALANCED MIX (Dec 26 2026): Strongest patterns shows up to 2 record-
      // supports, 2 ran-both-ways and 2 record-opposes, instead of the top four
      // one-sided rows (which leaned "Strongly supports") plus splits apart.
      var mix = shapeMix(sh);
      var mixOneSided = mix.sup.length + mix.opp.length;
      var moreOne = Math.max(0, sh.strongN - mixOneSided);
      var tops = mix.rows.length
        ? '<div class="pdxwa-shape-grp">' +
            '<div class="pdxwa-shape-grp-h">Strongest patterns</div>' +
            '<ul class="pdxwa-shape-list">' + shapeRowsHtml(mix.rows, pid, 'let') + '</ul>' +
            (moreOne
              ? '<p class="pdxwa-shape-more">' + moreOne +
                ' more one-sided pattern' + (moreOne === 1 ? '' : 's') +
                ' in the topic tree below.</p>' : '') +
          '</div>'
        // Fail closed rather than filling the slot: twelve issues of readable
        // record and nothing one-sided enough to characterise is a finding, and
        // it is not the same finding as "no record".
        : '<div class="pdxwa-shape-grp"><div class="pdxwa-shape-grp-h">Strongest patterns</div>' +
            '<p class="pdxwa-shape-none">No issue yet has a record one-sided enough to characterize.</p>' +
          '</div>';
      // NOT BURIED. The splits are the least flattering thing in the block and
      // they get the same heading treatment as the tops, immediately after them,
      // with their counts — not folded into the thin line at the bottom.
      // Splits already shown in the balanced Strongest patterns mix are not
      // repeated here; this group carries the next split issues, if any.
      var restSplits = mix.restSplits;
      var shownSplits = mix.spl.length + restSplits.length;
      var moreSplit = Math.max(0, sh.splitN - shownSplits);
      var splits = restSplits.length
        ? '<div class="pdxwa-shape-grp">' +
            '<div class="pdxwa-shape-grp-h">Ran both ways</div>' +
            '<ul class="pdxwa-shape-list">' + shapeRowsHtml(restSplits, pid, 'let-split') + '</ul>' +
            (moreSplit
              ? '<p class="pdxwa-shape-more">' + moreSplit +
                ' more split issue' + (moreSplit === 1 ? '' : 's') +
                ' in the topic tree below.</p>' : '') +
          '</div>'
        : (mix.spl.length && moreSplit
          ? '<p class="pdxwa-shape-more">' + moreSplit +
            ' more split issue' + (moreSplit === 1 ? '' : 's') +
            ' ran both ways in the topic tree below.</p>'
          : '');
      // THE HONESTY VALVE, COUNTED OUT LOUD. Every issue the engine declined to
      // characterise is in this number, and the number is printed whatever it is
      // — including when it is most of the list.
      //   AND IT IS A COUNT, NOT A SECOND REFUSAL. The line used to end "…but not
      // enough of them to characterise a pattern yet", which is the blanket sentence
      // the tail is not entitled to: shapeTailN() is readThinN + readOtherN + thinN,
      // and the first of those three is issues whose dossier one click away reads
      // "Thin supports" or "Thin opposes" in as many words. Telling a reader nothing
      // could be characterised there and then showing them a side is two answers to
      // one question. What is true of all three populations is the FILE — it is thin,
      // or it is unread — so that is what the line says, and the count does the rest
      // of the work it was always doing.
      var tailN = shapeTailN(sh);
      var thin = tailN
        ? '<p class="pdxwa-shape-thin"><b>' + tailN + '</b> more issue' + (tailN === 1 ? '' : 's') +
            ' ha' + (tailN === 1 ? 's' : 've') + ' a thin or unread formal file.</p>'
        : '';
      return '<div class="pdxwa-shape">' +
          '<div class="pdxwa-shape-hd">' +
            '<span aria-hidden="true">🏛</span> The formal record — what it looks like' +
          '</div>' +
          '<p class="pdxwa-shape-depth">' + depth + '</p>' + depthNoteHtml(pid) +
          tops + splits + thin + sliceNoteHtml(pid, sh) +
          '<button type="button" class="pdxwa-shape-all"' + jumpAttr(SHAPE_JUMP) +
            ' aria-label="' + esc('Explore all ' + total + ' issues on the formal record, by topic') + '">' +
            'Explore all ' + total + ' issues by topic <span aria-hidden="true">↓</span>' +
          '</button>' +
          shapeMatchHtml(pid, p) +
          (wall ? '<p class="pdxwa-shape-wall">' + esc(wall) + '</p>' : '') +
        '</div>';
    } catch (e) { return ''; }
  }

  // THE HERO PLEDGE CHIP IS GONE. It rendered "🤝 6 kept · 6 broken · 2 pending"
  // directly beneath the one percentage, in the header, above the fold — promise
  // counts as the second thing a reader met on the profile. Counts are not a
  // rate, but three numbers sitting under one number still read as two findings,
  // and on a president that chip was the loudest promise chrome on the page.
  // Pledges are the top tier INSIDE the score above; they are named in the feeds
  // list, where an input belongs, and the ledger itself is in the drawers.
  // `opts.pledge` is still accepted by heroInner so no caller has to change
  // shape — nothing reads it any more.

  // ── 🏛 THE RECORD BRIEF — THE SHAPE HERO'S SHORT FORM, BELOW THE DEPTH GATE ──
  // WHY THIS EXISTS. shapeHeroHtml() only fires above SHAPE_MIN / SHAPE_MIN_READ,
  // and below that gate the hero used to be an 80px Direction Match ring and
  // nothing else. On a state legislator with a handful of readable issues — or
  // none — that meant the first thing on the file was a percentage about our word
  // ledger, and the formal record did not appear until the standout strip, below
  // the nav rail, the banners and the two-jobs note. A reader on a phone met a
  // ring, scrolled, and never learned whether there was a record at all.
  //
  // The brief is the same read in fewer lines. Every figure is a count or a slice
  // off PDXConsistency.formalPatternIndex.shape() — the identical accessor the
  // letterhead above the gate reads — and every sentence is one the letterhead
  // already prints. There is no threshold of its own, no new bucket, no
  // percentage, and no ratio: at any depth it prints what is on file, and at zero
  // depth it says so in the product's own refusal voice rather than filling the
  // slot.
  //
  // THREE STATES, AND THE THIRD IS THE POINT.
  //   patterns — tops / splits / thin, the letterhead's own groups and headings
  //   thin     — inventory on file, nothing one-sided enough to characterise
  //   empty    — nothing on the formal record yet, named as an absence
  // Nothing is ever inferred from what they SAID to fill the record slot; a file
  // with a stated position and no vote lands in `empty` and reads as empty.
  //
  // IT DECLINES FOR A PID WE DO NOT HOLD. An unresolvable pid has no absence to
  // report — "no formal pattern on file" about a person who is not in the roster
  // is a sentence about nothing — so the brief returns '' and heroInner falls back
  // to the ring path exactly as before.
  function briefPerson(pid, p) {
    if (p) return p;
    try {
      var R = window.CMP_DATA || window.PROFILES;
      return (R && pid && R[pid]) ? R[pid] : null;
    } catch (e) { return null; }
  }
  function briefWarming(pid, p) {
    try {
      var h = heroRead(pid, p);
      return !!(h && h.read && h.read.coverage && h.read.coverage.warming);
    } catch (e) { return false; }
  }
  // WHAT THE GENERATED INDEX ALREADY KNOWS WHILE THE PACK IS STILL IN FLIGHT.
  // "Still loading the roll-call record" was the only top-of-file state for as
  // long as the member pack took to arrive, which on a cold profile is long
  // enough to read as a broken page — and on the ten reviewed empty files it was
  // also wrong twice over: it made a reader wait for something that was never
  // going to arrive, and then replaced the wait with "no formal pattern on file".
  // formal-index.js is a static file that ships with the app and is parsed before
  // any fetch starts, so the answer to "is there anything to wait for" is already
  // in hand. It returns 'deep' when there is, 'empty' when the index positively
  // says there is not, and '' when the index is absent — because a missing index
  // means we cannot tell, not that the file is empty, and the only safe thing to
  // do with "cannot tell" is keep the wording we already shipped.
  //
  // It reports a STATE, never a figure: formal-index.js's own header says no
  // surface prints its counts, and a loading line is not the place to start.
  //
  // ABSENT FROM THE INDEX IS NOT EMPTY. The generated index covers ONE lane, and
  // `has()` false means only "this lane holds no counted record for that pid" —
  // for a federal member, or anyone the generator never reviewed, that is not a
  // statement about their file at all. Reading it as 'empty' printed "No formal
  // pattern on file yet" over a cold /p/lee, which has a real record still in
  // flight. So 'empty' is now returned ONLY for the hand-reviewed empty notes the
  // index publishes for exactly that purpose, and everything else the index
  // cannot speak for returns '' — cannot tell — which keeps the wording we
  // already shipped for the case where we do not know.
  //
  // FOUR WORDS, NOT THREE. 'deep' used to be the answer for every id the index
  // counts a single act for, which made it two claims at once: "there is a record
  // here" and "there is a lot of it". Only the first is what the copy below needs,
  // and the second is what the word says — so a file the index holds four acts for
  // was described to a reader in the same sentence as one holding a hundred and
  // forty. The count is split at a documented floor and reported as 'thin' below
  // it. NEITHER IS A FIGURE: the index's own header says no surface prints its
  // counts, and both words are consumed by the same predicate everywhere the
  // question is "is there a formal record to wait for". A missing measures()
  // accessor answers 'deep', which is the wording we already shipped.
  var FORMAL_DEEP_MIN = 8;   // distinct measures with a sourced act
  function formalKnown(pid) {
    try {
      var FX = window.PDXFormalIndex;
      if (!FX || typeof FX.has !== 'function') return '';
      if (FX.has(pid)) {
        var m = 0;
        try { m = (typeof FX.measures === 'function') ? (FX.measures(pid) || 0) : 0; } catch (e) { m = 0; }
        return (m > 0 && m < FORMAL_DEEP_MIN) ? 'thin' : 'deep';
      }
      if (typeof FX.emptyNote === 'function' && FX.emptyNote(pid)) return 'empty';
      return '';
    } catch (e) { return ''; }
  }
  // "The shipped index counts a formal record for them", which is the only thing
  // any wait, any absence sentence and any explore-stage mount asks of the index.
  // Both depth words answer it; '' (no index) and 'empty' (a reviewed empty note)
  // do not. One predicate, so a new depth word can never be introduced as a state
  // that silently reads as "no record".
  function formalHasRecord(pid) {
    var k = formalKnown(pid);
    return k === 'deep' || k === 'thin';
  }

  // ── The loading state gets a deadline ───────────────────────────────────────
  // "Still loading the roll-call record" is honest for a few seconds and a lie
  // about the page after that: a fetch that failed, was aborted at its 12s
  // deadline, or resolved to nothing leaves coverage.warming true forever, and
  // the top of the file then promises something that is never coming. This gives
  // the wait a bound. When it expires and the record is still not here, the copy
  // changes to say the record did not load — which is a different fact from an
  // empty file, and is never allowed to be printed as one (formalKnown ===
  // 'empty' keeps its own sentence, and a landed record wins over both, because
  // warming goes false the moment it arrives).
  //
  // 6s is chosen against the thing being waited for, not the reader's patience:
  // the request now starts in the head of index.html rather than after the
  // roster, so a page that has not answered in six seconds has almost certainly
  // failed rather than queued.
  var BRIEF_WAIT_MS = 6000;
  // ── AND THE SHORTER DEADLINE, FOR THE WAIT THAT IS ALREADY OVER ─────────────
  // A DIFFERENT WAIT WITH A DIFFERENT ANSWER. Above, the page is waiting for the
  // member payload and the honest sentence is "still loading". Once the payload is
  // IN MEMORY that wait has ended, whatever the pattern index makes of it — and
  // the copy went on saying "still loading" anyway, because `settled` is the only
  // thing that used to release it and nothing sets it on the identity-only path.
  // A reader on /p/steven_lund therefore sat under "still loading the roll-call
  // record" beside a chip counting ninety of them.
  //
  // So the payload gets its own, much shorter clock. Two seconds after the rows
  // land, a still-empty shape stops being reported as an arrival and is reported
  // as what it is: a record on file that our mapping cannot read an issue off yet.
  // That is the mapped-gap sentence, and it is OURS rather than theirs.
  // Two seconds is chosen against the work, not the reader: the pattern index is
  // recomputed synchronously on the next read after PDXDataChanged, so anything
  // still empty two seconds later is not mid-derivation.
  var PAYLOAD_GRACE_MS = 2000;
  var _briefGaveUp = {}, _briefTimer = {};
  var _liveAt = {}, _liveTimer = {};
  function nowMs() { try { return Date.now(); } catch (e) { return 0; } }
  // WHEN THE ROWS LANDED, stamped from the two places that know: the arrival
  // events, and the first read that finds rows on hand (for a record that was
  // already warm before this file mounted). First write wins, so the clock is the
  // payload's and not the repaint's.
  function stampLive(pid) {
    if (!pid) return;
    if (!_liveAt[pid]) _liveAt[pid] = nowMs();
  }
  function liveHeldMs(pid) {
    var t = _liveAt[pid];
    return t ? (nowMs() - t) : 0;
  }
  // The repaint the sentence above needs to actually reach the screen. Without it
  // the copy would only change on the next unrelated warm event, which on an
  // identity-only file is never. Same channel as the 6s deadline — one event, one
  // set of listeners — and once per pid.
  function armPayloadDeadline(pid) {
    if (!pid || _liveTimer[pid]) return;
    try {
      _liveTimer[pid] = setTimeout(function () {
        if (briefShaped(pid)) return;
        try { window.dispatchEvent(new CustomEvent('pdx-brief-timeout', { detail: { pid: pid } })); } catch (e) {}
      }, PAYLOAD_GRACE_MS + 50);
    } catch (e) { _liveTimer[pid] = null; }
  }
  // ── A GIVE-UP IS A STATEMENT ABOUT A REQUEST, NOT ABOUT A PERSON ──────────
  // The deadline below means one thing: a member request went out and did not
  // come back. It is read as "the record did not load" by the absence copy and as
  // a veto by saidLead, and BOTH of those are wrong the moment the payload is
  // actually in memory. The cold /p/lyman report is that second reading: the lane
  // answered empty at ~300ms and filed it silently (see THE ARRIVAL, ANNOUNCED
  // WHERE IT HAPPENS in voting-record.js), nothing repainted, the 6s timer fired
  // over a payload that had already landed, and from then on the word-first
  // letterhead was permanently vetoed by a loading failure that had not happened.
  // briefNoted is the payload's own answer and it outranks the clock: once the
  // rows are filed — rows or none — there is nothing left to have given up on.
  function briefGaveUp(pid) { return !!_briefGaveUp[pid] && !briefNoted(pid); }
  function armBriefDeadline(pid, p) {
    if (!pid || _briefGaveUp[pid] || _briefTimer[pid]) return;
    try {
      _briefTimer[pid] = setTimeout(function () {
        _briefTimer[pid] = null;
        // It may have landed while the timer ran; then there is nothing to
        // report and the next repaint shows the record itself. THREE WAYS TO HAVE
        // LANDED, because three different waits arm this deadline: the warm read
        // resolving (coverage.warming goes false), the index simply acquiring rows
        // — which is the only signal the identity-only path below ever gets, since
        // nothing ever set warming for it to unset — and a member request that
        // went out and never came back (briefAsked), which is the wait on a file
        // no other reader in the tab can speak for. Without that third one the
        // give-up could not fire there at all, and "still loading" would be
        // permanent on a request that failed.
        if (briefShaped(pid)) return;
        if (!briefWarming(pid, p) && !briefRecordOnHand(pid) && !briefAsked(pid)) return;
        // THE PAYLOAD MAY HAVE LANDED WITHOUT A SOUND. An empty answer used to be
        // filed with no event behind it, so this timer was the first moment any
        // surface could learn the lane had answered at all. Declaring a failure
        // then would be a lie about a record that is in memory — but the repaint
        // is still owed, because whatever is on screen is a wait that is over. So
        // the flag is skipped and the event fires anyway.
        if (!briefNoted(pid)) _briefGaveUp[pid] = true;
        // Same repaint path the warm events use, so the surfaces that render a
        // loading state are the surfaces that get to replace it. bindHero
        // listens for this alongside the two warm events.
        try { window.dispatchEvent(new CustomEvent('pdx-brief-timeout', { detail: { pid: pid } })); } catch (e) {}
      }, BRIEF_WAIT_MS);
    } catch (e) { _briefTimer[pid] = null; }
  }

  // ── WHAT THE TAB ALREADY HOLDS, BEFORE THE ENGINE HOLDS IT ─────────────────
  // A cold /p/<pid> arrival mounts this brief from the seed roster, before the
  // roll-call engine has read a single row — and the empty branch below used to be
  // the only sentence available there. On a member with stated positions that was
  // survivable: consistency.js queues a warm read only where there is a stance to
  // test, so coverage.warming was set for them and the wait got a sentence of its
  // own. ON AN IDENTITY-ONLY ROSTER RECORD IT WAS NOT. steven_lund,
  // jeffrey_stenquist and brett_garner carry no stance ledger, so warming is never
  // set for them at all, and the first paint of the gold file fell straight through
  // to "No formal pattern on file yet" — over a document whose own header had just
  // printed Parental Rights 8-2 and Water 7-0, beside a chip counting 97 records.
  // Two surfaces, one person, opposite sentences, and the empty one arrived second
  // and won.
  //
  // So the wait is no longer asked of the stance ledger. These readers answer "is
  // there a formal record in this tab" from the three places that already know,
  // and not one of them is a new source of fact:
  //
  //   briefLiveN      the member payload the API answered with, through the same
  //                   memberRecords() accessor the vote chip counts.
  //   briefSeedRows   the rows the EDGE printed into the first byte of this exact
  //                   document, through PDXPerson.crawlRecord — which keeps the
  //                   identity guard where it belongs, in the module that owns the
  //                   header, and returns nothing at all for anybody else.
  //   formalKnown     the static index, already consulted below. 'deep' means the
  //                   shipped file counts acts for them; it reports a STATE and
  //                   never a figure, and that is unchanged here.
  //
  // Nothing here infers a stance, characterises a record, or moves a floor. They
  // decide WHICH TRUE SENTENCE the top of the file gets while the engine is still
  // arriving — and they take the empty-file sentence off the table while any of
  // the three can still speak.
  function briefLiveN(pid) {
    try {
      var VR = window.PDXVotingRecord;
      if (!VR || typeof VR.memberRecords !== 'function') return 0;
      var r = VR.memberRecords(pid);
      var n = (r && r.length) ? r.length : 0;
      if (n > 0) stampLive(pid);
      return n;
    } catch (e) { return 0; }
  }
  // EVERY ROW THE HEADER LISTS, whether or not this surface can draw it. The two
  // readers below answer two different questions and conflating them was a way
  // for the empty paragraph to escape: briefSeedRows answers "what can I PRINT"
  // (a row needs a pattern and an issue label to render as a row), and
  // briefHeaderRowN answers "does this document's own header list formal record
  // for this person" — which is the fact the empty paragraph is a denial of. A
  // header line the edge wrote in a shape this file cannot draw is still a
  // formal-record row sitting on screen behind the modal, and "nothing we hold
  // for them is a vote or formal action" may not be printed over it.
  function briefHeaderRowN(pid) {
    try {
      var PP = window.PDXPerson;
      if (!PP || typeof PP.crawlRecord !== 'function') return 0;
      var rows = PP.crawlRecord(pid) || [];
      return rows.length;
    } catch (e) { return 0; }
  }
  function briefSeedRows(pid) {
    try {
      var PP = window.PDXPerson;
      if (!PP || typeof PP.crawlRecord !== 'function') return [];
      return (PP.crawlRecord(pid) || []).filter(function (x) {
        return !!(x && x.pattern && x.label);
      });
    } catch (e) { return []; }
  }
  // THE VOTE CHIP'S OWN COUNT, ASKED AS THE CHIP ASKS IT. The nav pill two
  // surfaces up reads _pdxRecordMappedCounts(pid).total and prints "VOTES · 68
  // RECORDS" off it; a document whose chip is counting records may not, in the
  // same frame, contain a paragraph saying nothing on file is a vote or a formal
  // action. It is derived from the same memberRecords() rows briefLiveN counts —
  // no second source of fact — and it is asked here by the chip's own name so the
  // rule is legible at the decision: THE CHIP AND THE EMPTY PARAGRAPH CANNOT BOTH
  // BE TRUE. No figure of it is ever printed.
  function briefChipN(pid) {
    try {
      var f = window._pdxRecordMappedCounts;
      if (typeof f !== 'function') return 0;
      var c = f(pid);
      return (c && c.total) ? c.total : 0;
    } catch (e) { return 0; }
  }
  function briefRecordOnHand(pid) {
    if (briefLiveN(pid) > 0) return true;
    if (voteChipN(pid) > 0) return true;
    if (briefHeaderRowN(pid) > 0) return true;
    return formalHasRecord(pid);
  }
  // THE CHIP'S OWN NAME, BECAUSE THE RULE IS WRITTEN IN IT. The hard rule this
  // file now enforces is one line long — "if the vote chip is counting, the
  // empty-file paragraph may not be printed" — and a rule about the chip has to
  // be readable as a rule about the chip at every site that applies it. Same
  // reader, same single source (memberRecords through _pdxRecordMappedCounts),
  // no second count: briefChipN is kept as its historical spelling so the two
  // can never drift, and both are exported so a harness can assert the rule
  // against the served module rather than against the source on disk.
  function voteChipN(pid) { return briefChipN(pid); }

  // ── AND THE ONE DOOR THE EMPTY PARAGRAPH IS ALLOWED THROUGH ─────────────────
  // WHY A GATE AND NOT A CONDITION. Every defect this brief has ever shipped was
  // the empty-file paragraph escaping through a fall-through, and every fix was a
  // new clause on a DIFFERENT `if` — so the paragraph's safety came to depend on
  // the ORDER of four branches rather than on anything the paragraph itself
  // checked. Reorder them, add a fifth, return early for a new lane, and the
  // sentence escapes again while every clause that was supposed to stop it is
  // still present and still correct. The report is that shape: a letterhead
  // reading "No formal pattern on file yet" beside a chip reading VOTES · 68.
  //
  // So the four vetoes move INSIDE the paragraph's own door, and they are
  // absolute. Not "unless the wait is over", not "unless the index says
  // otherwise", not "unless this is the reviewed-note branch" — if any one of
  // these four can speak, this document is showing formal record for this person
  // and may not, in the same frame, deny holding any:
  //
  //   voteChipN        the nav pill's own count. THE CHIP AND THE EMPTY
  //                    PARAGRAPH CANNOT BOTH BE TRUE — that is the whole rule.
  //   briefLiveN       the member payload in memory (memberRecords), which is
  //                    what the chip counts, asked directly.
  //   briefHeaderRowN  the rows the edge printed into this document's own header.
  //   formalHasRecord  the shipped index counting acts at either depth.
  //
  // NOTHING HERE IS A NEW SOURCE OF FACT and nothing here is a figure: it is the
  // same four readers briefRecordOnHand already joined, restated as a refusal so
  // the refusal is legible at the decision.
  function briefEmptyForbidden(pid) {
    if (voteChipN(pid) > 0) return true;
    if (briefLiveN(pid) > 0) return true;
    if (briefHeaderRowN(pid) > 0) return true;
    if (formalHasRecord(pid)) return true;
    return false;
  }
  // …AND THE SECOND HALF OF THE SAME DOOR, for the branch that is not a reviewed
  // note. A reviewed empty note is hand-checked knowledge that there is nothing
  // to wait for, so it may outrank a wait (jknotts gets his sentence and his
  // reason at first paint). The FALL-THROUGH may not: it also needs positive
  // knowledge that the wait is over, which is what briefWaitOver reports.
  function briefEmptyLegal(pid) {
    return !briefEmptyForbidden(pid) && briefWaitOver(pid);
  }

  // ── AND THE QUESTION NONE OF THE READERS ABOVE WAS ASKING ───────────────────
  // IS A ROLL-CALL PAYLOAD ON ITS WAY FOR THIS PERSON. Every reader above asks
  // what the tab already HOLDS, and each one can come up empty for a reason that
  // has nothing to do with the person: the crawl header can be a cache artifact
  // this document is right to refuse, the shipped index covers one lane and
  // cannot speak for a federal member, and the payload is by definition not here
  // yet on the frame this brief first paints. Three sources that can all say
  // nothing at t=0 — and the old copy read "all three said nothing" as "there is
  // nothing on file", which is the sentence the report is about: /p/brett_garner
  // opened on "No formal pattern on file yet" while the header behind the modal
  // listed six characterised rows and the chip settled at 68 records.
  //
  // THE REQUEST ITSELF IS THE MISSING FACT, and it is the one thing that is
  // already true at first paint. index.html's head issues exactly one member
  // request per /p/<pid> arrival and publishes it on window.__pdxVRPrefetch with
  // the pid it asked for; PDXVotingRecord claims the row in _liveRead the moment
  // fetchMember starts. Either one means A PAYLOAD IS COMING, so "no formal
  // pattern on file" is not a statement anybody is in a position to make yet.
  //
  // It reads a REQUEST, never a response: nothing here counts a row, infers a
  // stance, or characterises anything. And it is positive knowledge in the same
  // sense as formalKnown — "nobody asked" is not "a request is outstanding", so a
  // surface with no fetcher behind it (a bare engine read, a compare sheet, the
  // showcase harness) is not put into a wait that is never going to end.
  function briefCanonPid(pid) {
    try { return (window.PDXCanonicalPid && window.PDXCanonicalPid(pid)) || pid; } catch (e) { return pid; }
  }
  // ── ONE MEMBER, UP TO THREE SPELLINGS ───────────────────────────────────────
  // A cold arrival spells the same person three ways, in three different layers,
  // and none of them is wrong: the id the ADDRESS carried (/p/mike_lee), the
  // roster id PDXProfilePid folds it to (lee), and the canonical id
  // PDXCanonicalPid folds a retirement to (slee). The prefetch box is keyed by
  // the first, _liveRead by whatever fetchMember was handed, and this brief by
  // whatever openModal resolved — so a ONE-SIDED comparison (fold my id, then
  // test the other one raw) misses on exactly the members whose record was
  // hardest to find, and a missed match here does not degrade to a wait: it
  // degrades to "no request is outstanding", which is the door the empty
  // paragraph comes through. Fold BOTH sides through BOTH tables and compare the
  // sets. It resolves spellings; it never invents a member.
  function briefIdSet(pid) {
    var out = [];
    var push = function (x) {
      if (!x) return;
      x = String(x);
      for (var i = 0; i < out.length; i++) if (out[i] === x) return;
      out.push(x);
    };
    push(pid);
    try { if (typeof window.PDXCanonicalPid === 'function') push(window.PDXCanonicalPid(pid)); } catch (e) {}
    try { if (typeof window.PDXProfilePid === 'function') push(window.PDXProfilePid(pid)); } catch (e) {}
    return out;
  }
  function briefSameMember(a, b) {
    if (!a || !b) return false;
    if (String(a) === String(b)) return true;
    var A = briefIdSet(a), B = briefIdSet(b);
    for (var i = 0; i < A.length; i++) {
      for (var j = 0; j < B.length; j++) if (A[i] === B[j]) return true;
    }
    return false;
  }
  // noteMember RAN for this member — with rows or with none. memberRecords()
  // answers null until it does and an array (possibly empty) forever after, which
  // is the difference between "the answer is not here" and "the answer is none".
  function briefNoted(pid) {
    try {
      var VR = window.PDXVotingRecord;
      if (!VR || typeof VR.memberRecords !== 'function') return false;
      return VR.memberRecords(pid) !== null;
    } catch (e) { return false; }
  }
  function briefAsked(pid) {
    if (!pid) return false;
    // THE HEAD'S BOX, IN ANY OF ITS THREE STATES. In flight, resolved, or already
    // claimed by fetchMember — all three mean the same thing to this predicate: a
    // member payload was requested for this person on this page load, so nobody
    // is in a position to say there is nothing on file. The box is a hand-over
    // rather than a cache and nothing ever removes it, so `claimed` is a fact
    // about who owns the promise and not about whether the request happened.
    try {
      var box = window.__pdxVRPrefetch;
      if (box && box.pid && briefSameMember(box.pid, pid)) return true;
    } catch (e) {}
    // …and fetchMember's own claim, which is set at REQUEST time (not at answer
    // time) for whatever spelling the caller handed it.
    try {
      var VR = window.PDXVotingRecord, lr = VR && VR._liveRead;
      if (lr) {
        var ids = briefIdSet(pid);
        for (var i = 0; i < ids.length; i++) if (lr[ids[i]]) return true;
      }
    } catch (e) {}
    return false;
  }
  // A request was started for this member and has not been filed yet.
  function briefComing(pid) { return briefAsked(pid) && !briefNoted(pid); }
  // ── AND THEREFORE: MAY THIS FILE BE CALLED EMPTY AT ALL ─────────────────────
  // The empty-file paragraph is a statement about the PERSON, so it takes the one
  // thing an absence of signals never gave it: positive knowledge that the wait is
  // over. Three ways it is over, and no fourth —
  //   · noteMember ran (the payload is filed, rows or none);
  //   · nobody ever asked (no request was started, so nothing is coming);
  //   · the 6s deadline already expired on a request that never answered — and
  //     THAT case does not reach the empty paragraph at all, because "the record
  //     did not load" is a different fact with a sentence of its own.
  // PAYLOAD_GRACE is deliberately NOT a release here: it is the clock for the
  // other absence (rows on hand, nothing mapped), and spending it on this one
  // would print "nothing on file" two seconds into a request that answers with
  // sixty-eight records on the third. This door is narrower than the report asked
  // for, never wider.
  function briefWaitOver(pid) {
    return briefNoted(pid) || briefGaveUp(pid) || !briefAsked(pid);
  }
  // The engine's own answer: does the formal-pattern index list a row for them
  // yet. Every wait above is waiting for exactly this, so this is what "it landed"
  // means — on the warmed path and on the identity-only path alike.
  function briefShaped(pid) {
    try {
      var FPI = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
      if (!FPI || typeof FPI.shape !== 'function') return false;
      var sh = FPI.shape(pid);
      return !!(sh && sh.issues);
    } catch (e) { return false; }
  }
  // Is the wait for this page load over. consistency.js owns the answer and
  // publishes it; absent, there is no request outstanding that this page started,
  // so the honest default is "settled" — the same fail-open the record chip uses.
  function briefSettled(pid) {
    try {
      var CS = window.PDXConsistency;
      if (!CS || typeof CS.recordSettled !== 'function') return true;
      return !!CS.recordSettled(pid);
    } catch (e) { return true; }
  }

  // ── THE FIRST-BYTE RECORD, PRINTED AS THE RECORD IT IS ─────────────────────
  // The best record already in the tab, where the engine has none: the rows the
  // edge wrote into this document's header, in the brief, under the brief's own
  // heading. They are the same projection of the same shipped seeds the index
  // itself is generated from (db/share-index.json's personRecord, via
  // gen-crawl-record.mjs), which is why they can be printed here without the file
  // saying two things at once — and why the live read replaces them in place
  // rather than correcting them, when 'pdx-voting-warm' repaints the hero.
  //
  // WHAT IT REFUSES TO DRESS THEM AS.
  //   · NO TIER CHIP. .pdxst-pat is the characterisation engine's own claim,
  //     painted from its own tone table, and this is not the engine. Reconstructing
  //     a tier from the label the header printed would be this surface inventing
  //     agreement with a read it has not performed.
  //   · NO DOOR. shapeRowHtml's door needs an issue KEY and the header carries
  //     labels; a control that opened nothing, or worse opened the wrong dossier
  //     off a label match, is not an improvement on an inert row.
  //   · NO COUNT AND NO ROUTE-OUT. The edge caps the header at six rows, so the
  //     length of this list is a fact about the cap and not about the file.
  //     "Explore all 3 issues by topic" would be a total, and it would be wrong.
  //   · NO "STRONGEST PATTERNS" HEADING. These rows are not ranked into tops and
  //     splits here; the engine does that, and it has not run yet.
  // Three facts per row, in the header's own words, plus one line saying where
  // they came from and that they are about to be replaced.
  var SEED_NOTE = 'These rows came with the page itself — the same formal record the ' +
    'header at the top of this document printed. The live roll-call read is still ' +
    'arriving, and replaces them the moment it lands.';
  //
  // AND IT IS FIRST PAINT ONLY. THE GUARD IS HERE, IN THE BUILDER, because the
  // seed's whole licence is "the best record in the tab while the engine has
  // none" — and the moment PDXVotingRecord holds a non-empty answer for this
  // member that is no longer true, whether or not the pattern index made anything
  // of it. The header is HIDDEN rather than removed when the file mounts
  // (crawlDone), so crawlRecord() keeps returning rows for the life of the
  // document and the old gate — "the engine shape is empty" — went on being true
  // on a file whose mapping we simply have no read for. That is how a cold
  // /p/steven_lund kept the grey pills and the words "the live roll-call read is
  // still arriving" over a payload that had arrived. A payload with no readable
  // issue in it is a MAPPING GAP with a sentence of its own (briefAbsenceCopy),
  // and that sentence is true where the seed's is not.
  function briefSeedHtml(pid, p) {
    if (briefLiveN(pid) > 0) return '';
    var rows = briefSeedRows(pid);
    if (!rows.length) return '';
    var lis = rows.map(function (x) {
      return '<li class="pdxwa-shape-row">' +
          '<span class="pdxwa-shape-iss">' + esc(x.label) + '</span>' +
          '<span class="pdxwa-shape-bar">' +
            '<span class="pdxwa-seed-pat">' + esc(x.pattern) + '</span>' +
            (x.counts ? '<span class="pdxwa-shape-n">· ' + esc(x.counts) + '</span>' : '') +
          '</span>' +
        '</li>';
    }).join('');
    return '<div class="pdxwa-brief pdxwa-brief-seed">' + briefHeadHtml() +
        '<div class="pdxwa-shape-grp">' +
          '<div class="pdxwa-shape-grp-h">On the formal record</div>' +
          '<ul class="pdxwa-shape-list">' + lis + '</ul>' +
        '</div>' +
        '<p class="pdxwa-seed-note">' + esc(SEED_NOTE) + '</p>' +
        shapeMatchHtml(pid, p, { deep: false, recordAbove: true }) +
      '</div>';
  }

  // The three absences the top of an empty-shaped file can be in, in the order
  // they have to be told apart: the record is coming, the record was coming and
  // did not arrive, or there is nothing on it. Only the last one is a statement
  // about the person.
  var MAPPED_GAP_COPY = 'Their roll-call record is on file, but none of it is mapped yet to an issue ' +
    'a direction can be read from. That gap is ours, not an empty file.';
  // ── THE EMPTY-FILE PARAGRAPH, IN ONE PLACE ──────────────────────────────────
  // Quoted once and reachable from one branch, because it is the only sentence in
  // this function that is a statement about the PERSON rather than about this page
  // load, and every defect this function has ever had was that sentence escaping
  // through a fall-through.
  var EMPTY_FILE_COPY = 'No formal pattern on file yet. Nothing we hold for them is a vote or formal action ' +
    'a direction can be read from, and nothing here is inferred from what they said.';
  // ── THE HARD RULE, ENFORCED AT THE ONLY PLACE THAT CAN BREAK IT ─────────────
  // EMPTY_FILE_COPY is referenced exactly once in this file — inside
  // emptyFileCopy() below — and every branch that wants to print it asks THAT
  // function for it. That is the point: a branch can be wrong, a branch can be
  // added, a branch can be reordered, a new lane can return early — and the
  // paragraph still cannot reach the screen while the vote chip is counting,
  // because the veto is on the STRING and not on the route to it. Every previous
  // fix here added a clause to a different `if`, which left the sentence's safety
  // depending on the order of four branches instead of on anything the sentence
  // itself checked.
  //
  // When the door is locked, the caller does not get a different absence: it gets
  // the true sentence for the frame it is actually in — a record is on file and
  // the lane has not landed — with the repaint that ends that sentence already
  // armed, and it consults the shipped index for which of the two wordings applies
  // in exactly the expression the sibling branch below uses, so the two cannot
  // drift. The four sentences are ONE unbroken literal each, deliberately:
  // harnesses assert them against this file character for character, and a wrapped
  // concatenation is invisible to a reader and invisible to those greps too.
  var WAIT_ONFILE_COPY = 'Their formal record is on file and still loading — no pattern can be read until it lands.';
  var WAIT_BARE_COPY = 'Still loading the roll-call record — no formal pattern can be read until it lands.';
  var FAILED_ONFILE_COPY = 'Their formal record is on file, but it did not load, so no pattern can be read. Reload to try again.';
  var FAILED_BARE_COPY = 'The roll-call record did not load, so no formal pattern can be read. That is a loading failure, not an empty file — reload to try again.';
  function emptyFileCopy(pid, p) {
    if (!briefEmptyForbidden(pid)) return EMPTY_FILE_COPY;
    var onFile = formalHasRecord(pid) || briefRecordOnHand(pid);
    if (briefGaveUp(pid)) return onFile ? FAILED_ONFILE_COPY : FAILED_BARE_COPY;
    armBriefDeadline(pid, p);
    return onFile ? WAIT_ONFILE_COPY : WAIT_BARE_COPY;
  }
  // A FILE THAT IS STILL LOADING IS NEVER CALLED EMPTY.
  //
  // The order below is the order the facts have to be told apart in, and the last
  // branch is the only one that may say the file is empty. What changed, and why:
  //
  //   BEFORE, the empty paragraph was the FALL-THROUGH — the sentence printed when
  //   none of the three record readers happened to answer. Each of them can answer
  //   nothing at first paint for reasons that are not about the person (a crawl
  //   header this document is right to refuse, a shipped index that covers one
  //   lane, a payload that has not landed), so on the identity-only class —
  //   coverage.scorable === 0, warming never set, nothing queued — the file opened
  //   on "No formal pattern on file yet" over a header listing six characterised
  //   rows. /p/lee got the wait only because a stance ledger happened to set
  //   warming for him. That is "with stated positions" printed as "has a record".
  //
  //   NOW, the empty paragraph takes POSITIVE KNOWLEDGE that the wait is over
  //   (briefWaitOver) and no record signal anywhere in the tab (briefRecordOnHand,
  //   which is the vote chip's own count, the header's own rows and the shipped
  //   index, in one predicate). Everything else is a wait, and a wait is true of
  //   every one of those frames. THE DEFAULT IS "STILL LOADING", NOT "NOTHING ON
  //   FILE" — that inversion is the whole pass.
  function briefAbsenceCopy(pid, p) {
    var known = formalKnown(pid);
    var live = briefLiveN(pid);
    var onHand = briefRecordOnHand(pid);
    // A REVIEWED EMPTY FILE OUTRANKS EVERY WAIT BELOW, because it is the one place
    // the app holds positive, hand-checked knowledge that there is nothing to wait
    // for. formalKnown returns 'empty' only for the notes the index publishes for
    // exactly that purpose, so jknotts gets his sentence and his reviewed reason at
    // first paint instead of a wait that is never coming.
    //
    // AND IT STILL YIELDS TO A RECORD IN THE TAB. If a reviewed note and a counting
    // chip ever disagree about the same person, the note is the thing under review
    // — it may not be printed over rows the same document is showing.
    if (known === 'empty' && !briefEmptyForbidden(pid)) return emptyFileCopy(pid, p);
    // ── THE PAYLOAD IS IN MEMORY: THE WAIT IS OVER, WHATEVER THE INDEX MADE OF IT
    // Asked ahead of every wait, because it is the fact that ends them. `settled`
    // was the only release before, and consistency.js only sets it where a request
    // it started is outstanding — so on an identity-only file, where nothing ever
    // queued one, "still loading" was permanent. Three ways the wait is over: the
    // lane settled, two seconds have passed since the rows landed, or the 6s
    // deadline already expired. In all three the honest sentence is the mapping
    // gap, and it is OURS.
    if (live > 0) {
      if (briefSettled(pid) || liveHeldMs(pid) >= PAYLOAD_GRACE_MS || briefGaveUp(pid)) {
        return MAPPED_GAP_COPY;
      }
      // Landed a moment ago and the index may still be recomputing. One short,
      // bounded arrival sentence — with the repaint that ends it already armed.
      armPayloadDeadline(pid);
      return 'Their formal record is on file and the roll-call lane is arriving — no pattern ' +
        'can be read until it lands.';
    }
    // THE RECORD IN THE TAB OPENS THE SAME DOOR THE WARM READ DOES, AND SO DOES
    // THE REQUEST. A file the header has already listed, or the chip is counting,
    // or the shipped index counts acts for at either depth, is a file with a
    // record; and a member request that has gone out and not come back is a
    // payload on its way. Any one of them, and the top of the file is waiting —
    // whether or not anything ever queued a warm read for it.
    if (briefWarming(pid, p) || onHand || briefComing(pid)) {
      if (briefGaveUp(pid)) {
        return (formalHasRecord(pid) || onHand) ? FAILED_ONFILE_COPY : FAILED_BARE_COPY;
      }
      armBriefDeadline(pid, p);
      // Still arriving. Same two sentences, same split on what formalKnown already
      // knows — widened only by `onHand`, which is the same claim reached from the
      // header instead of from the index. Both are the named constants above, so
      // the locked door returns the same wording this branch does.
      return (formalHasRecord(pid) || onHand) ? WAIT_ONFILE_COPY : WAIT_BARE_COPY;
    }
    // NOTHING IN THE TAB, NOTHING COMING, NOTHING SAID. The wait is over by the
    // one reading that does not need a lane to publish it (briefWaitOver: the
    // payload was filed, or no request was ever started), and no reader in the
    // document holds a record. That is the empty file, and this is the only
    // sentence in this function allowed to say so.
    if (briefEmptyLegal(pid)) return emptyFileCopy(pid, p);
    // A request is outstanding and has neither answered nor timed out. There is
    // exactly one true thing to say about this frame.
    armBriefDeadline(pid, p);
    return WAIT_BARE_COPY;
  }
  // The brief's heading, in one place, because the empty states print it without a
  // body under it.
  function briefHeadHtml() {
    return '<div class="pdxwa-shape-hd">' +
        '<span aria-hidden="true">🏛</span> The formal record' +
      '</div>';
  }
  // THE ROUTE OUT, IN ONE PLACE. Every brief ends the same way — the count of
  // everything on the formal record, and a jump to the topic tree where each of
  // those issues is reachable with its own refusal attached. It is one builder
  // because it used to be two: the exec lane's fallback wrote its own button, in
  // its own words, at a different destination, and that is how a president's file
  // came to offer "See what this record holds ↓" while every other file offered
  // the tree. One copy, one count, one door.
  function exploreAllHtml(total) {
    return '<button type="button" class="pdxwa-shape-all"' + jumpAttr(SHAPE_JUMP) +
        ' aria-label="' + esc('Explore all ' + total + ' issues on the formal record, by topic') + '">' +
        'Explore all ' + total + ' issue' + (total === 1 ? '' : 's') +
        ' by topic <span aria-hidden="true">↓</span>' +
      '</button>';
  }

  // ── ONE BRIEF BODY, BOTH LANES ──────────────────────────────────────────────
  // WHAT THIS IS. The rendered brief, from its heading to its tier wall: the
  // strongest one-sided issues, then the ones that ran both ways, then the count
  // of everything the engine declined to characterise, then the route out to the
  // topic tree, then Direction Match demoted beneath it. Both the roll-call lane
  // and the executive lane render THROUGH THIS CALL, so the two cannot drift into
  // two briefs — a president's file and a member's file are the same block, the
  // same headings, the same row markup, the same order.
  //
  // WHAT THE LANE STILL OWNS, AND WHY IT IS ONLY THIS.
  //   opts.census — the paragraph(s) directly under the heading that say how much
  //     is on file. A member's is three counts of a roll-call ledger; an
  //     executive's is the volume clause and the per-class inventory the exec lane
  //     already publishes ("8 laws signed · 4 vetoes · …"). It is a census in both
  //     lanes and it is a different census, because the things being counted are
  //     different things and calling forty vetoes "votes" would be the lie the row
  //     copy is careful not to tell.
  //   opts.total  — what "Explore all N issues" counts, from the lane's own index.
  //   opts.cls    — a lane class on the wrapper, for CSS only. No copy hangs off it.
  // Everything else — the ladder, the caps, the tier words, the chips, the
  // tallies, the refusals, the wall — comes from the shape and is identical.
  //
  // THE SHAPE IS THE CONTRACT. Whatever produces it (formalPatternIndex.shape for
  // the roll-call lane, execRecordSummary.shape for the executive one) publishes
  // the same fields in the same row shape and reads its tiers out of the same
  // record-direction engine. That is why no verb, no bucket and no score is
  // invented here: this function does not know which lane it is drawing.

  function briefSideOf(x) {
    if (!x) return 'sup';
    var a = x.advances, o = x.opposes;
    if (typeof a === 'number' && typeof o === 'number' && a !== o) return o > a ? 'opp' : 'sup';
    var l = String(x.patLabel || '') + ' ' + String(x.sideCounts || '');
    if (/oppos|against/i.test(String(x.patLabel || ''))) return 'opp';
    return 'sup';
  }
  function briefBalance(sh) {
    var all = (sh && (sh.topsAll || sh.tops)) || [];
    var sup = [], opp = [];
    for (var i = 0; i < all.length; i++) (briefSideOf(all[i]) === 'opp' ? opp : sup).push(all[i]);
    var splAll = (sh && (sh.splitsAll || sh.splits)) || [];
    return {
      sup: sup.slice(0, 2), supN: sup.length,
      opp: opp.slice(0, 2), oppN: opp.length,
      spl: splAll.slice(0, 2)
    };
  }

  function briefBodyHtml(pid, p, sh, opts) {
    opts = opts || {};
    var head = briefHeadHtml();
    var dmFor = function (recordAbove) {
      return shapeMatchHtml(pid, p, { deep: false, recordAbove: recordAbove });
    };
    var grp = function (label, rows, shown, of, mount) {
      if (!rows.length) return '';
      return '<div class="pdxwa-shape-grp">' +
          '<div class="pdxwa-shape-grp-h">' + label + '</div>' +
          '<ul class="pdxwa-shape-list">' + shapeRowsHtml(rows, pid, mount) + '</ul>' +
          (of > shown
            ? '<p class="pdxwa-shape-more">' + (of - shown) + ' more in the topic tree below.</p>' : '') +
        '</div>';
    };
    // Balanced spread (Dec 26 2026): up to 2 record-supports, up to 2 ran both
    // ways, up to 2 record-opposes (2/2/2), matching shapeMix.
    var bal = briefBalance(sh);
    var tops = grp('Strongest patterns', bal.sup, bal.sup.length, bal.supN, 'brief');
    var splits = grp('Ran both ways', bal.spl, bal.spl.length, sh.splitN, 'brief-split');
    var opps = grp('Record opposes', bal.opp, bal.opp.length, bal.oppN, 'brief-oppose');
    // ── thin ─────────────────────────────────────────────────────────────
    // Nothing one-sided, nothing split: the letterhead's own refusal, word for
    // word, and then the count behind it.
    //
    // "MORE" ONLY WHERE SOMETHING CAME BEFORE. The letterhead's thin line always
    // follows a list, so it can say "N MORE issues have formal items on file".
    // Here nothing may have been listed, and "1 more issue" under "no issue yet
    // has a record one-sided enough" is one sentence too many about one issue.
    // Where no rows ran, the refusal and the count are the same sentence.
    var listed = !!(tops || splits);
    var tailN = shapeTailN(sh);
    var none = '', thin = '';
    if (listed) {
      thin = tailN
        ? '<p class="pdxwa-shape-thin"><b>' + tailN + '</b> more issue' + (tailN === 1 ? '' : 's') +
            ' ha' + (tailN === 1 ? 's' : 've') + ' a thin or unread formal file.</p>'
        : '';
    } else {
      none = '<p class="pdxwa-shape-none">No issue yet has a record one-sided enough to ' +
        'characterize' + (tailN
          ? ' — <b>' + tailN + '</b> ' + (tailN === 1 ? 'has' : 'have') +
            ' a thin or unread formal file.'
          : '.') + '</p>';
    }
    // The tier wall explains the CHIPS. Where no chip rendered it is a rule about
    // nothing, so it stands down with them. The lane may carry its own wording of
    // it — an executive's says "actions on file" where a member's says "votes on
    // file", because that is what each lane holds — and it is the same sentence and
    // the same rule either way; where the shape publishes none, the shared sentence
    // prints unchanged.
    var wall = listed ? (sh.wall || window._PDX_RD_TIER_NOTE || '') : '';
    var total = opts.total || sh.issues;
    return '<div class="pdxwa-brief' + (opts.cls || '') + (listed ? '' : ' pdxwa-brief-thin') + '">' + head +
        (opts.census || '') + tops + splits + opps + none + thin + sliceNoteHtml(pid, sh) +
        exploreAllHtml(total) +
        dmFor(true) +
        (wall ? '<p class="pdxwa-shape-wall">' + esc(wall) + '</p>' : '') +
      '</div>';
  }

  // Does the block at the top of the file NAME this person's formal patterns?
  // Published because profiles-full.js has to keep exactly one record block on a
  // profile: where the top names the patterns, the standout strip below stands
  // down, which is the same coordination shapeApplies() already does above the
  // gate. Counts-only and empty briefs do not claim the strip's job, so the strip
  // is free to mount under them.
  //
  // IT ASKS BOTH LANES, BECAUSE BOTH LANES NOW LIST ROWS. An executive file used
  // to answer false here always — its top block was a pointer DOWN INTO the strip,
  // so the strip had to mount and the pill had to aim at it. The exec brief lists
  // the patterns itself now, so on a president this returns true and the strip
  // stands down exactly as it does on a deep member. Where the exec shape lists
  // nothing — a file whose acts are all too thin to characterise, or a stale
  // engine that publishes no shape at all — it returns false, the strip mounts,
  // and the pointer's old destination is there again.
  function heroNamesPatterns(pid) {
    try {
      if (shapeApplies(pid)) return true;
      var XS = window.PDXConsistency && window.PDXConsistency.execRecordSummary;
      if (XS && typeof XS.pick === 'function' && typeof XS.shape === 'function') {
        var xp = null;
        try { xp = XS.pick(pid); } catch (e) { xp = null; }
        if (xp && xp.on) {
          var xsh = null;
          try { xsh = XS.shape(pid); } catch (e) { xsh = null; }
          return !!(xsh && (xsh.tops.length || xsh.splits.length));
        }
      }
      var FPI = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
      if (!FPI || typeof FPI.shape !== 'function') return false;
      var sh = FPI.shape(pid);
      return !!(sh && (sh.tops.length || sh.splits.length));
    } catch (e) { return false; }
  }

  // 🏛 THE EXEC LANE'S TOP-OF-FILE BRIEF. An executive has no roll-call ledger, so
  // for a while this slot was a POINTER: the volume clause, the inventory, and a
  // button reading "See what this record holds ↓" that jumped a rung down to the
  // standouts strip. Every figure in it was a count, so the most-visited profile in
  // the roster opened on a census and a promise, while the file next door opened on
  // "🛡 Strong Border & Enforcement — Strongly supports · 9 actions advanced" and
  // three more like it. Same formal lane, same reader, different treatment.
  //
  // It is the member brief now, through briefBodyHtml, on the exec lane's own acts:
  //   · THE ROWS ARE THE ACTS ALREADY ON FILE — signed law, veto, executive order,
  //     directive — weighted by the act table the exec lane already owns. No floor
  //     vote is invented to stand in for one, because there is no floor here.
  //   · THE VERBS ARE THE ONES THE PRODUCT ALREADY PRINTS. The chip and tally come
  //     out of the record-direction engine, so a row reads "Strongly supports ·
  //     9 actions advanced", never "9 votes". The lane's own noun does that swap;
  //     nothing here writes copy about it.
  //   · THE CENSUS SURVIVES THE CHANGE. The volume clause and the per-class
  //     inventory still print, in the same words, directly under the heading —
  //     they are the denominator for the rows beneath them, and they were never a
  //     substitute for the list.
  //   · THE CENSUS IS ONE LINE. It was two blocks — the volume clause, then the
  //     per-class inventory in a second paragraph under it — and on a phone that
  //     spent about a third of the first screen saying how much is on file before
  //     the first pattern row appeared. Same words, same order, same two classes:
  //     the inventory is now an inline run at the end of the clause it breaks
  //     down, joined by the separator it already uses between its own phrases.
  //     NOTHING IS ABBREVIATED TO FIT. The counted phrases are the lane's own —
  //     execInventory() in exec-record.js owns those nouns and never shortens
  //     "executive orders" — and the framing clause stays whole, because "80
  //     across 37 issues" read alone claims our file is their complete output,
  //     which is the one thing the census exists to avoid claiming.
  //
  // The empty state is untouched: no acts, no rows, and the absence is named rather
  // than filled.
  //
  // THE FALLBACK CANNOT POINT AT THE STRIP ANY MORE, AND SAYS SO IN THE SHARED
  // WORDS. If the engine on the page publishes no exec shape, this block has no
  // rows to list, so it prints the census and then the route-out every other brief
  // prints — "Explore all N issues by topic ↓", into the topic tree, where every
  // issue with an act on file is reachable with its own refusal. It used to be a
  // button reading "See what this record holds ↓" aimed a rung down at the
  // standouts strip, which made the top of the file an advertisement for a block
  // further down instead of a record. The strip still mounts on that path —
  // heroNamesPatterns() returns false for exactly this case — so nothing about it
  // is orphaned; it is simply no longer the thing the letterhead is for.
  function execBriefHtml(pid, p, xp) {
    try {
      var head = briefHeadHtml();
      var vol = xp.volume
        ? esc(xp.volume)
        : (xp.acts
            ? '<b>' + xp.acts + '</b> formal action' +
                (xp.acts === 1 ? '' : 's') + ' on file across <b>' + xp.issues + '</b> issue' +
                (xp.issues === 1 ? '' : 's')
            : '');
      if (!xp.acts) {
        return '<div class="pdxwa-brief pdxwa-brief-empty">' + head +
            '<p class="pdxwa-shape-none">No formal action on file yet. Nothing we hold for them ' +
              'is an act a direction can be read from, and nothing here is inferred from what ' +
              'they said.</p>' +
            shapeMatchHtml(pid, p, { deep: false, recordAbove: false }) +
          '</div>';
      }
      var inv = (xp.inventory && xp.inventory.length)
        ? '<span class="pdxwa-shape-inv"> · ' + esc(xp.inventory.join(' · ')) + '</span>' : '';
      var census = vol ? '<p class="pdxwa-shape-depth">' + vol + inv + '</p>' : '';
      var XS = window.PDXConsistency && window.PDXConsistency.execRecordSummary;
      var sh = null;
      try { sh = (XS && typeof XS.shape === 'function') ? XS.shape(pid) : null; } catch (e) { sh = null; }
      if (sh && sh.issues) {
        return briefBodyHtml(pid, p, sh, {
          census: census,
          total: sh.issues,
          cls: ' pdxwa-brief-exec'
        });
      }
      return '<div class="pdxwa-brief pdxwa-brief-exec">' + head + census +
          exploreAllHtml(xp.issues || 0) +
          shapeMatchHtml(pid, p, { deep: false, recordAbove: true }) +
        '</div>';
    } catch (e) { return ''; }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // 🏛 THE RECORD LINE — THE BRIEF'S FINDING, ON ONE LINE, FOR A LIST CARD
  // ══════════════════════════════════════════════════════════════════════════
  // WHAT IT IS. One short read of the formal record for a person, in the same
  // three states the brief above resolves to and in the brief's own words:
  //   'pattern'   — the record ran a way on an issue, named with that row's tier
  //                 and counts (shapeRowSay, the row's own sentence).
  //   'none'      — there is a file and no pattern in it yet.
  //   'preoffice' — they have never held the office, so there is no formal record
  //                 to read: "Record begins in office".
  //
  // WHY IT EXISTS. A list card used to lead with a metric — a ⚖️ Word vs Action
  // rail, sometimes a kept/broken tally — while the person's own file led with the
  // formal record. Two surfaces, two headlines, and the card's was the one a
  // reader met first. So the card now prints THIS, and the person file's brief and
  // the card are one finding at two lengths.
  //
  // IT IS THE SAME PRECEDENCE, NOT A SECOND ONE. Exec lane first, asked the way
  // briefHeroHtml asks it (execRecordSummary.pick(pid).on — the lane publishes
  // whether it is in play; the office string is never guessed from), then the
  // roll-call lane's formalPatternIndex.shape. Both lanes publish the same shape
  // fields, so one code path reads a president and a freshman member.
  //
  // IT RETURNS TEXT, NOT MARKUP. Every field on the object is a plain sentence or
  // a token. The shape rows this reads carry a `chip` that is the characterisation
  // engine's RENDERED .pdxst-pat span — HTML, built by _stPatternHtml — and a card
  // that passed it on printed the tag source into a text node: five cards on a
  // live Layton ballot read "Strongly supports" and then a serialized <span
  // class="pdxst-pat …" beneath it. So the row's chip is not carried here at all,
  // and the one sentence this returns is shapeRowSay's, which composes nothing but
  // the label, the tier's published words and the counts. A caller that wants the
  // engine's visual chip mounts it as its own sibling node from the engine's own
  // helper; it may not come through this object, where the only safe assumption a
  // caller can make is that everything is text.
  //
  // WHAT IT REFUSES. No percentage, no grade, no verdict, and — on a candidate
  // with no file — no sentence that could be read as an in-office voting pattern.
  // It also never prints the empty-file claim ("nothing on file"): that sentence
  // has a wall of its own around it in briefAbsenceCopy and it is not this
  // surface's to make. Where the shape is missing, still arriving, or empty, the
  // honest card line is the pattern refusal, which is true in all three.
  // ── IS ANYTHING ACTUALLY STILL COMING ─────────────────────────────────────
  // THREE CONDITIONS, ALL OF THEM, because this is the one surface here that arms
  // nothing. briefAbsenceCopy owns the brief's 6s deadline and the repaint that
  // clears it; a list card that called it would arm a timer per row, and it is not
  // this surface's paragraph to print anyway. Without a deadline of its own,
  // `!briefWaitOver` is PERMANENT on a request that was started and never filed —
  // which is what shipped: a card that read "Formal record still loading…" for the
  // whole life of the page, on a person whose record was simply empty.
  //   · briefWaitOver  — the brief's own answer, so the card and the file agree
  //                      about the same second.
  //   · briefSettled   — consistency.js's published answer for the whole lane. It
  //                      has a deadline of its own (WARM_DEADLINE_MS) and flips to
  //                      settled when a request expires, so "outstanding" ends.
  //   · and a wall clock this line owns, from its own first read of the page, so
  //     the sentence cannot outlive the wait even if neither answer above ever
  //     arrives. Read-only: no timer is armed and no repaint is scheduled here —
  //     the card's own warm listener is what brings it back to repaint.
  // Any one of them saying "settled" ends the wait, which is the safe direction:
  // the sentence below it is a refusal about the file, not a claim about the person.
  var RECORD_LINE_WAIT_MS = 12000;
  var _rlFirstRead = 0;
  function recordLineWaiting(pid) {
    if (!_rlFirstRead) _rlFirstRead = Date.now();
    if (Date.now() - _rlFirstRead > RECORD_LINE_WAIT_MS) return false;
    return !briefWaitOver(pid) && !briefSettled(pid);
  }

  function recordLine(pid, p) {
    var out = { kind: 'none', text: 'No formal pattern yet.', issue: '', lane: '' };
    try {
      if (!pid) return out;
      var d = p || (window.CMP_DATA ? window.CMP_DATA[pid] : null) || null;
      var status = '';
      try {
        if (typeof window._pdxOfficeStatus === 'function' && d) status = window._pdxOfficeStatus(d);
      } catch (e) { status = ''; }

      var sh = null, lane = 'member', acts = null;
      var XS = window.PDXConsistency && window.PDXConsistency.execRecordSummary;
      if (XS && typeof XS.pick === 'function') {
        var xp = null;
        try { xp = XS.pick(pid); } catch (e) { xp = null; }
        if (xp && xp.on) {
          lane = 'exec';
          acts = xp.acts || 0;
          try { sh = (typeof XS.shape === 'function') ? XS.shape(pid) : null; } catch (e) { sh = null; }
        }
      }
      if (lane === 'member') {
        var FPI = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
        try { sh = (FPI && typeof FPI.shape === 'function') ? FPI.shape(pid) : null; } catch (e) { sh = null; }
      }
      out.lane = lane;

      // ── The pattern, where there is one ──
      var row = (sh && sh.tops && sh.tops.length) ? sh.tops[0]
              : ((sh && sh.splits && sh.splits.length) ? sh.splits[0] : null);
      if (row) {
        out.kind = 'pattern';
        // shapeRowSay, and nothing appended: the row's `chip` beside it is the
        // engine's rendered span and `tier` is its token, so the sentence is the
        // only field here a caller may print without knowing what it holds.
        out.text = shapeRowSay(row);
        out.issue = row.label || '';
        out.tier = row.tier || '';
        out.more = Math.max(0, ((sh.strongN || 0) + (sh.splitN || 0)) - 1);
        return out;
      }

      // ── No pattern. Which absence is it ──
      // A file's worth of issues with nothing characterised is the brief's own
      // refusal, and the count behind it is the one number this line may print
      // (it is an inventory, not a score).
      var issues = (sh && sh.issues) || 0;
      if (lane === 'exec' && acts) {
        out.text = 'No formal pattern yet — ' + acts + ' formal action' + (acts === 1 ? '' : 's') +
          ' on file' + (issues ? ' across ' + issues + ' issue' + (issues === 1 ? '' : 's') : '') + '.';
        return out;
      }
      if (issues) {
        out.text = 'No formal pattern yet — ' + issues + ' issue' + (issues === 1 ? '' : 's') +
          ' on the formal record, none deep enough to characterize.';
        return out;
      }
      // Nothing in either lane. A person who has never held the office has no
      // in-office record to be missing, and saying "no pattern yet" about them
      // reads as a finding about a ledger they do not have. This is the ledger
      // slot's own sentence for the same state, so the card and the ⚖️ chip
      // beside it cannot phrase one candidacy two ways.
      if (status === 'candidate' && !briefRecordOnHand(pid)) {
        out.kind = 'preoffice';
        out.text = 'Record begins in office — no votes or formal actions on file yet.';
        return out;
      }
      // AND THE DEFAULT IS "STILL LOADING", THE SAME WAY THE BRIEF'S IS — BUT ONLY
      // WHILE SOMETHING IS ACTUALLY IN FLIGHT. On a cold arrival the roll-call lane
      // has not answered yet, and a card reading "no formal pattern yet" beside a
      // file reading "still loading the roll-call record" is the two surfaces
      // disagreeing about the same second. What that must not become is a line that
      // never resolves; see recordLineWaiting() for the three conditions it takes.
      if (recordLineWaiting(pid)) {
        out.text = 'Formal record still loading…';
        return out;
      }
      return out;
    } catch (e) { return out; }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ✒️ THE SAID BRIEF — WORD FIRST, WHERE THE FORMAL LANE IS EMPTY
  // ══════════════════════════════════════════════════════════════════════════
  // WHAT WENT WRONG. /p/lyman opened like a sitting member with no file. Three
  // absences, in the first screen, in this order: the kicker said "record still
  // being built", the 🏛 brief printed a formal record of nought acts, and the
  // demoted ⚖️ block said there was not enough on file to test. Every one of
  // those sentences was true. Together they answered a question nobody asked. A
  // reader who arrives at a candidate's file arrives with "who is this person,
  // and what do they want" — and the answer was already in the document, seven
  // sourced positions of his own words, filed below three denials.
  //
  // WHAT THIS IS. On a file with ZERO READABLE ACTS and at least one CITED
  // position, the identity zone leads with what they said, in the same visual
  // system as the Strongest patterns / Ran both ways rows above the gate: the
  // issue's own colour rail, the issue name as the door, a side word, the ⓘ
  // glossary and the 🏛 issue file, in that order. Same rows, different lane.
  //
  // WHAT IT REFUSES, AND WHY EACH REFUSAL IS LOAD-BEARING.
  //   · NO PERCENTAGE. shapeMatchHtml is not called from here, at all. Direction
  //     Match needs two halves and this class has one; a figure over it — even
  //     a demoted one, even one whose own copy explains the gap — is the third
  //     absence the pass exists to remove.
  //   · NO RECORD WORD ON A STANCE ROW. The tag reads SAID. Not RECORD, not
  //     PATTERN, and not the engine's .pdxst-pat chip: that span is the
  //     characterisation engine's own claim, painted from its own tone table, and
  //     nothing here has performed a characterisation. The side word is still
  //     the card's own label (Supports / Opposes / Mixed), and it now wears
  //     the same green / red tokens the rest of the site uses for support and
  //     oppose, with a matching thin left rail, so the stance is clear at a
  //     glance. Mixed and unclear stay grey. The colour is a label, not a
  //     formal-record verdict: the SAID tag and the wording stay as they are.
  //   · NO SIDE INFERRED FROM PARTY. The side word is the stance card's own,
  //     read through PDXConsistency.issueRows — the exact object the topic tree's
  //     leaf and the issue dossier read — so the row, the leaf and the sheet say
  //     one thing about one position. There is no fallback that guesses.
  //   · NO CLAIM ABOUT A RECORD IT HAS NOT SEEN. One honest line under the list
  //     says the formal lane is empty and that these are documented positions
  //     rather than a voting pattern. It is a statement about our file.
  //
  // AND IT DOES NOT MOVE THE RECORD-FIRST FILES AN INCH. The gate below takes
  // positive knowledge on both sides — the pattern index has read nothing, AND
  // the empty-file door (briefEmptyLegal: the vote chip is not counting, the
  // header printed no rows, the shipped index holds nothing, and the wait is
  // genuinely over) is open. cox is on the exec lane and returns before this is
  // reached; chew_h68 has 118 measures in the shipped index; lee's roll calls
  // veto it the moment they land and their outstanding request vetoes it before
  // then. A file that is still loading is never called word-first, because a
  // record that has not arrived is not an empty lane.
  var SAID_CAP = 6;
  // The eyebrow says which lane this is and what the other lane's silence means,
  // in one line, because those are the two things a reader of a candidate file
  // has to be told before the first row. "No formal term on file yet" is about
  // the OFFICE, not the person: nobody has a voting record before they have a
  // seat, and printing the absence as a property of the file is what made it read
  // as a shortcoming.
  var SAID_EYEBROW = 'What they have said — no formal term on file yet';
  // THE HONEST LINE, QUOTED ONCE. It is the only sentence in this block that
  // makes a claim about the formal record, and it makes the narrowest true one:
  // nothing is on file, and what is above it is not a pattern. One unbroken
  // literal — harnesses assert it character for character.
  var SAID_NOTE = 'No roll call or signed act on file. These are documented positions, not a voting pattern.';

  // ── THE ROWS, FROM THE ROW MODEL EVERY OTHER STANCE SURFACE READS ──────────
  // PDXConsistency.issueRows(pid) is the profile's whole row model, memoized per
  // politician per epoch, and `row.stance` on it is the shared SAID object:
  // key ('support' / 'oppose' / 'mixed'), the published label for that key, and
  // the card's own citation. Reading it here rather than resolving the stance
  // list again is the difference between a summary and a second opinion — the
  // tree's leaf and the dossier's "They said" line read the same object, so the
  // row cannot say Supports over a sheet that says anything else.
  //
  // TOPIC-TREE ORDER, AND NOTHING RANKED HERE. The row model arrives in the order
  // the curated cards were filed, one row per issue key. Before the cap is taken,
  // the rows are put in the topic tree's own order (PDXStanceTree.placement — the
  // same order the "Stated positions on file" list and the tree below read in),
  // so the first SAID_CAP cards are the first ones the tree would show, and a
  // reader sees Economy before Healthcare no matter how the file was kept. Ties
  // and issues the tree does not place keep the curator's order. No tension
  // score, no salience weight: "strongest" would be this surface inventing a
  // ranking of a person's own words, and the order is the taxonomy's, not ours.
  // Without the tree on the page the curator's order stands.
  //
  // TWO COUNTS, AND THEY ARE DIFFERENT ON PURPOSE. `cited` is what earns the
  // brief — a position with no source URL is exactly what this product declines
  // to publish, so it cannot be the thing that leads a file. `stated` is what the
  // route-out counts, because the destination is the topic tree filtered to
  // stated positions and the button has to name the set the reader will land in.
  //
  // ── ONE PERSON, TWO KEYS, AND A GATE THAT ONLY KNEW ONE OF THEM ────────────
  // Curated cards are routinely filed under a slug of the display name while the
  // roster keeps a short id. /p/lyman is the case this was reported on: the
  // roster row is `lyman`, the seven sourced cards are `phil_lyman`, and every
  // other surface in the app that reads cards crosses that gap the same way —
  // stance-helpers._resolveStanceList hops id → explicit alias → slug of the
  // display name → alias of that slug, and PDXPublicationFloor.stanceList copies
  // those four hops verbatim so the sitemap cannot disagree with the file.
  //
  // THIS GATE TOOK NONE OF THEM. It asked issueRows(pid) with the raw address,
  // and issueRows resolves stances through _polPositionMap(pid, CMP_DATA[pid]) —
  // the ROSTER's copy of the name, never the person object this gate was handed.
  // So the cited count was hostage to one roster row, and the frame the letterhead
  // is repainted in is exactly the frame that row is least reliable in: the warm
  // path re-renders with a person assembled from the merge (roster row, Firestore
  // document, noteMember pack), and on any frame where CMP_DATA[pid] has not
  // landed or its name is still blank, `cited` falls to zero and the SAID brief is
  // refused for a file whose cards never moved. The reader sees a word-first
  // letterhead flip to record-first empty over the same seven positions.
  //
  // So the pid is resolved through the same hop chain BEFORE the cards are
  // counted, and the person object the caller was already passing is what carries
  // the display name when the roster cannot — p.name is tried AHEAD of the roster
  // name for that reason, and it is the only thing read off the person object.
  //
  // IT CAN ONLY EVER ADD A HOP. The direct read is taken first and kept whenever
  // it finds a single cited card, so no file that leads with its word today
  // changes lane, and no file that leads with its record can be talked into the
  // word lane by this: the hop moves which cards are COUNTED and touches none of
  // the four refusals in saidLead below.
  function saidSlug(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  }
  // ── AND THE HOP HAS TO SURVIVE A FRAME WITH NO DISPLAY NAME ON IT ──────────
  // THE NAME SLUG IS THE FLOOR'S HOP, AND IT IS NOT ENOUGH HERE. The publication
  // floor resolves cards off a person it has already loaded, so a display name is
  // always in its hand. This gate is asked on the warm frame, and the warm frame
  // is exactly where a display name is the field most likely to be missing:
  // _pdxColdOpen.merge re-runs the file with the Firestore document over the
  // roster row, bindHero repaints with the person object captured at MOUNT — which
  // on a cold arrival is a bare { id } — and firebase-boot.js will not let a blank
  // document field overwrite a curated one, so a roster row can legitimately be
  // present with `name` empty. In every one of those frames the slug hop has
  // nothing to slug, `cited` fell to zero, and /p/lyman re-rendered record-first
  // empty over seven sourced positions. Three additions, all of them readers of
  // tables this repo already writes:
  //
  //   · PROFILES[pid].name, AHEAD OF THE ROSTER. The merged profile is where the
  //     warm path puts the name first — the photo resolver reads it in exactly
  //     this order and for exactly this reason — so the frame where CMP_DATA has
  //     not landed still has a name to slug.
  //   · THE ALIAS TABLES, READ BACKWARDS. They are written pointing AT the roster
  //     id (PDX_PROFILE_ALIAS maps phil_lyman → lyman), and the id we hold IS the
  //     roster id, so the useful direction is the reverse one — found by scanning
  //     for entries that point here. This is the hop that needs NO display name at
  //     all, which is what makes the nameless frame safe: the app's own statement
  //     that these two keys are one person is the whole resolution.
  //   · PDX_PROFILE_ALIAS AND PDX_PID_ALIASES ALONGSIDE STANCE_ALIASES, both ways,
  //     because a curated card block can be filed under any key one of those three
  //     tables has already declared to be this person.
  //
  // IT STILL CANNOT INVENT A PERSON. Every candidate key must carry a non-empty
  // stance list of its own before it is returned, the direct read is taken first,
  // and an id with no list, no alias and no matching name resolves to itself and
  // reads nothing. And it still only ever ADDS a hop: an id whose cards are filed
  // under the id itself returns at the first line, so no file that resolves today
  // resolves differently.
  function saidAliasTables() {
    return [window.STANCE_ALIASES, window.PDX_PROFILE_ALIAS, window.PDX_PID_ALIASES];
  }
  function saidStanceId(pid, p) {
    try {
      var S = window.ISSUE_STANCE_DATA || {};
      var A = window.STANCE_ALIASES || {};
      var isList = function (v) { return !!v && typeof v.length === 'number' && v.length > 0; };
      if (!pid) return pid;
      if (isList(S[pid])) return pid;
      if (A[pid] && isList(S[A[pid]])) return A[pid];
      var pr = window.PROFILES && window.PROFILES[pid];
      var d = window.CMP_DATA && window.CMP_DATA[pid];
      var names = pid === 'stephen_miller_ut' ? [] : [p && p.name, pr && pr.name, d && d.name];
      for (var i = 0; i < names.length; i++) {
        var slug = saidSlug(names[i]);
        if (!slug || slug === pid) continue;
        if (isList(S[slug])) return slug;
        if (A[slug] && isList(S[A[slug]])) return A[slug];
      }
      // The alias tables, forward first (a table written this way round) and then
      // backwards (the way they are actually written), with no name required.
      var tables = saidAliasTables();
      for (var t = 0; t < tables.length; t++) {
        var tbl = tables[t];
        if (!tbl || typeof tbl !== 'object') continue;
        if (tbl[pid] && tbl[pid] !== pid && isList(S[tbl[pid]])) return tbl[pid];
        for (var k in tbl) {
          if (!Object.prototype.hasOwnProperty.call(tbl, k)) continue;
          if (tbl[k] !== pid || k === pid) continue;
          if (isList(S[k])) return k;
        }
      }
      return pid;
    } catch (e) { return pid; }
  }
  // window._pdxSaidCitation(pid, issueKey, side) is an optional hook another
  // module may provide: it returns { url, label } for a sourced statement of
  // the same side on the same issue, or null. Absent hook → nothing changes.
  function saidOutsideCitation(id, key, st) {
    try {
      var side = st && st.key;
      if (side !== 'support' && side !== 'oppose') return null;
      var f = window._pdxSaidCitation;
      if (typeof f !== 'function') return null;
      var src = f(id, key, side);
      if (!src || !/^https?:\/\//.test(String(src.url || ''))) return null;
      var copy = {};
      for (var k in st) if (Object.prototype.hasOwnProperty.call(st, k)) copy[k] = st[k];
      copy.source = { url: String(src.url), label: String(src.label || 'Source') };
      return copy;
    } catch (e) { return null; }
  }
  function saidRowsUnder(id) {
    var out = { rows: [], shown: [], cited: 0, stated: 0, uncited: [] };
    var CS = window.PDXConsistency;
    if (!CS || typeof CS.issueRows !== 'function') return out;
    var rows = CS.issueRows(id) || [];
    var seen = {};
    // THE ONE STANCE STORE. Each row's side, signal and source note come from
    // PDXConsistency.statedStance — the entry Word vs Action and the issue drawer
    // print too — so this list cannot read a side the others do not.
    var store = (typeof CS.statedStance === 'function') ? CS.statedStance : null;
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var st = r && r.stance;
      if (!r || !r.key || !st || !st.key) continue;
      if (seen[r.key]) continue;
      seen[r.key] = 1;
      if (store) {
        var se = null;
        try { se = store(id, r.key); } catch (e) { se = null; }
        if (!se || se.source !== 'curated') continue;
        out.stated++;
        if (!se.cited) { out.uncited.push(r.key); continue; }
        out.cited++;
        out.rows.push({ key: r.key, label: r.label || r.key, side: se.side, sideLabel: se.sideLabel || '', store: se });
        continue;
      }
      out.stated++;
      // A card with no link of its own can still be cited: a strong Evidence
      // Locker item on the same issue, stating the same side, carries its own
      // source link. That item IS the citation, so the row is read through a
      // copy that holds it. The shared stance object is never touched, and a
      // position with no citation anywhere is still never published here.
      if (!(st.source && st.source.url)) st = saidOutsideCitation(id, r.key, st) || st;
      // Counted for the "more in the topic tree" line only; never a row.
      if (!(st.source && st.source.url)) out.uncited.push(r.key);
      if (!(st.source && st.source.url)) continue;
      out.cited++;
      out.rows.push({
        key: r.key, label: r.label || r.key,
        side: st.key, sideLabel: st.label || ''
      });
    }
    out.keys = seen;
    out.shown = out.rows.slice(0, SAID_CAP);
    return out;
  }
  // window._pdxLockerSaidRows(pid) is an optional hook profile-locker.js
  // provides: promoted stances read from Evidence Locker items on issues with
  // NO curated stance. They join the row list after every curated row (curator
  // order first), are marked pipeline-sourced, and never replace a curated row:
  // any issue already in the set is skipped. Absent hook → nothing changes.
  // The issue's name as the Locker lines print it (profile-locker.js issueLabel):
  // the shared label with its leading emoji dropped.
  function issueLabelOf(k) {
    var l = '';
    try { if (typeof window._issueLabel === 'function') l = window._issueLabel(k) || ''; } catch (e) {}
    if (!l) l = String(k || '').replace(/_/g, ' ');
    var parts = String(l).trim().split(/\s+/);
    if (parts.length > 1 && /[^\x00-\x7F]/.test(parts[0])) parts.shift();
    return parts.join(' ');
  }
  function saidWithLocker(out, pid) {
    // The store first: its pipeline entries are the promoted Locker stances,
    // with the same side, signal and note every other surface prints.
    try {
      var CS = window.PDXConsistency;
      if (CS && typeof CS.statedStances === 'function') {
        var all = CS.statedStances(pid) || [];
        var seenS = out.keys || {};
        for (var a = 0; a < out.rows.length; a++) seenS[out.rows[a].key] = 1;
        for (var b = 0; b < all.length; b++) {
          var e = all[b];
          if (!e || e.source !== 'pipeline' || seenS[e.key]) continue;
          if (e.side !== 'support' && e.side !== 'oppose') continue;
          seenS[e.key] = 1;
          out.stated++;
          out.cited++;
          out.rows.push({
            key: e.key, label: issueLabelOf(e.key), side: e.side, sideLabel: e.sideLabel || '',
            locker: { strength: e.signal === 'strong' ? 'strong' : 'weak', n: e.n || 0 }, store: e
          });
        }
        out.shown = out.rows.slice(0, SAID_CAP);
        return out;
      }
    } catch (e0) {}
    try {
      var f = window._pdxLockerSaidRows;
      if (typeof f !== 'function') return out;
      var extra = f(pid) || [];
      if (!extra.length) return out;
      var seen = out.keys || {};
      for (var i = 0; i < out.rows.length; i++) seen[out.rows[i].key] = 1;
      for (var j = 0; j < extra.length; j++) {
        var x = extra[j];
        if (!x || !x.key || seen[x.key]) continue;
        if (x.side !== 'support' && x.side !== 'oppose') continue;
        seen[x.key] = 1;
        out.stated++;
        out.cited++;
        out.rows.push({
          key: x.key, label: x.label || x.key, side: x.side, sideLabel: x.sideLabel || '',
          locker: { strength: x.strength === 'strong' ? 'strong' : 'weak', n: x.n || 0 }
        });
      }
      out.shown = out.rows.slice(0, SAID_CAP);
    } catch (e) {}
    return out;
  }
  function saidRowSet(pid, p) {
    try {
      var out = saidRowsUnder(pid);
      if (out.cited) return saidTreeOrder(saidWithLocker(out, pid), pid);
      var alt = saidStanceId(pid, p);
      if (alt && alt !== pid) {
        var hop = saidRowsUnder(alt);
        if (hop.cited) return saidTreeOrder(saidWithLocker(hop, pid), pid);
      }
      return saidTreeOrder(saidWithLocker(out, pid), pid);
    } catch (e) { return { rows: [], shown: [], cited: 0, stated: 0 }; }
  }

  // ── AND THE ROLL-CALL LANE ITSELF HAS TO HAVE ANSWERED ────────────────────
  // briefEmptyLegal accepts THREE ways for the wait to be over, and one of them —
  // "nobody ever asked" — is the wrong kind of knowing for this block. person-file
  // warms the member AFTER the modal is up (see warm(pid), fired so a fetch cannot
  // delay the open), so an in-app navigation to a sitting senator has a frame
  // where no request is registered and no rows are in the tab. Reading that frame
  // as "no formal term on file yet" would flash the word lane over a record
  // already on its way, and a letterhead that changes its mind in front of a
  // reader is worse than either version of it.
  //
  // So this asks for the payload itself, in the shape memberRecords documents:
  // null until noteMember has run for this member, and an ARRAY — possibly empty
  // — forever after. An empty array is the answer this block is entitled to act
  // on: the lane was asked and it holds nothing. Anything that is not an array is
  // not an answer, and the record leads until one arrives.
  function saidLanded(pid) {
    try {
      var VR = window.PDXVotingRecord;
      if (!VR || typeof VR.memberRecords !== 'function') return false;
      var rows = VR.memberRecords(pid);
      return !!rows && typeof rows.length === 'number';
    } catch (e) { return false; }
  }

  // ── ONE INERT ROW ─────────────────────────────────────────────────────────
  // AN UNREAD CRUMB IS NOT A TERM. The pattern index lists a row for every issue
  // that holds anything formal at all, and "anything" includes material that is
  // not a term in office in any sense a reader would recognise: a curated
  // narrative the official-actions feeder mapped to an issue key, a recorded
  // absence, an issue our own mapping gives no for-or-against side, a lane the
  // pattern read has not been extended to. Those rows are why /p/lyman mounted a
  // record-first letterhead reading "1 issue on the formal record · 0 votes and
  // formal actions read · 0 deep enough to characterise" over seven sourced
  // positions: one crumb outranked the whole word lane, and the letterhead it
  // won was an empty-looking one.
  //
  // SO THE TEST IS THE ACTS, NOT THE ROW COUNT, and the field that carries acts
  // is `judged` — the items the index actually weighed on this row. It is zero on
  // every unread row, on every no-side row, and on every incidental one; it is
  // NON-zero the moment there is a recorded vote or signed act behind the row,
  // whatever the index made of it. `read` is deliberately NOT asked: a row can
  // read `true` off the third rung (_fpiPublishedRead quotes the browse lane's
  // published tier so the index cannot contradict the chip beside it), and a read
  // quoted from a member's own stated positions is not evidence of a formal term.
  // That is exactly the row this brief was reported over.
  //
  // AND ONE ROW IS NEVER INERT: the one still waiting. _fpiUnreadWhy's `pending`
  // is a statement about our network, not their record, so a row that says it is
  // still loading holds the record-first letterhead until it has an answer. Same
  // doctrine as saidLanded below, one layer in.
  function saidRowInert(x) {
    if (!x) return true;
    if ((x.judged || 0) > 0) return false;
    if (x.why && x.why.id === 'pending') return false;
    return true;
  }
  // ── AND THEREFORE: IS THERE A FORMAL TERM TO TEST YET ─────────────────────
  // The rule, in the shape it was written: readable characterised acts === 0, and
  // either nothing on the formal record at all or every row on it inert, with no
  // act judged anywhere on it. Two doors, one answer, and the shape's own counters
  // carry both halves — `characterised` is strongN + splitN, and the judged count
  // is the acts summed across every row, so a file that clears this holds no act
  // any surface here has weighed.
  //
  // Published, because three surfaces have to agree about this class: the
  // letterhead, the two-jobs explainer that says which of the two jobs is the
  // main view, and the evidence locker's open-gaps band, which may not list a
  // documented position as a ducked vote. One predicate, one answer, no second
  // opinion about the same file.
  function saidNoTerm(pid) {
    try {
      var FPI = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
      if (!FPI || typeof FPI.shape !== 'function') return false;
      var sh = FPI.shape(pid);
      if (!sh) return false;
      if ((sh.characterised || 0) > 0) return false;
      if ((sh.judged || 0) > 0) return false;
      if (!sh.issues) return true;
      var rows = (typeof FPI.rows === 'function') ? (FPI.rows(pid) || []) : null;
      if (!rows || !rows.length) return true;
      for (var i = 0; i < rows.length; i++) {
        if (!saidRowInert(rows[i])) return false;
      }
      return true;
    } catch (e) { return false; }
  }

  // ── THE GATE ──────────────────────────────────────────────────────────────
  // Both halves of the rule, asked of the two engines that already publish the
  // answers, and three vetoes that are not in the rule as written but follow from
  // it. The first: A LOADING FAILURE IS NOT AN EMPTY LANE. briefWaitOver counts an
  // expired deadline as "the wait is over", which is right for the sentence that
  // says the record did not load and wrong for a block that leads with "no formal
  // term on file yet" — so briefGaveUp is refused here even though briefEmptyLegal
  // admits it. The second is saidLanded above: A LANE NOBODY HAS ASKED YET IS NOT
  // AN EMPTY LANE EITHER.
  //
  // THE THIRD IS briefEmptyLegal, AND IT IS WHY THE RECORD-FIRST FILES DO NOT
  // MOVE. saidNoTerm is a statement about the pattern index, and the index covers
  // one lane: a member whose acts are in the shipped formal index, on the vote
  // chip, or in the rows the edge printed into this document's own header can
  // reach it with an index that lists nothing. chew_h68 is that file — 118
  // measures in the shipped index, zero rows here — and the empty-file door is
  // what keeps their letterhead. cox is on the exec lane and returns before this is
  // reached; lee's roll calls veto it the moment they land and their outstanding
  // request vetoes it before then.
  //
  // Returns the row set rather than a boolean, so the caller renders exactly what
  // the gate measured and the two cannot disagree.
  // ── AND THE DOOR THIS LANE ACTUALLY NEEDS ─────────────────────────────────
  // briefEmptyLegal IS THE WRONG DOOR FOR THIS BLOCK, and it took a roster warm to
  // show it. That door guards the EMPTY-FILE PARAGRAPH — "nothing we hold for them
  // is a vote or a formal action" printed beside a nav chip reading VOTES · 68 —
  // and its four vetoes are calibrated for exactly that sentence: if the tab holds
  // ANY member record at all, in any shape, the paragraph is a lie and may not be
  // printed. briefLiveN counts the raw payload and voteChipN counts what the chip
  // counts off the same payload, and both of them are right about the paragraph.
  //
  // They are wrong about this letterhead, and /p/lyman is the report. Boot cold
  // and the SAID brief paints: the cards are there, the index reads nothing, the
  // payload is empty. Then the roster warms, noteMember lands ONE row — a curated
  // narrative the official-actions feeder mapped to an issue, a backfill crumb, a
  // sponsorship the record lane routes to the executive lane — and briefLiveN goes
  // to 1, voteChipN goes to 1, this door slams, and the letterhead re-renders as
  // record-first empty: courthouse art, CURRENT CANDIDATE, "No formal pattern on
  // file yet", chips gone. Nothing about the person changed. One inert row arrived
  // and the file changed its mind in front of the reader.
  //
  // saidNoTerm IS ALREADY THE AUTHORITY ON THAT ROW. It asks the acts — judged and
  // characterised, both zero, every row on the index inert — so an empty payload
  // stays SAID, an unread row stays SAID, a deferred read stays SAID, and the
  // moment a vote is weighed anywhere on the index it refuses. Re-asking the raw
  // payload afterwards is not a second safeguard, it is a SECOND OPINION about the
  // same row, and it is the one that cannot tell an act from a crumb.
  //
  // SO THIS DOOR ASKS THE THREE THINGS saidNoTerm CANNOT SEE, and nothing else:
  //
  //   briefHeaderRowN  the formal-record rows the EDGE printed into this exact
  //                    document's header. On screen behind the modal, and no
  //                    letterhead of ours may deny them.
  //   formalHasRecord  the shipped static index, which covers a lane the pattern
  //                    index can be empty for — chew_h68 is 118 measures in the
  //                    index and zero rows here, and THIS is the veto that keeps
  //                    their record-first letterhead, not the payload counts.
  //   payloadHasAct    the payload's own answer to the only question SAID_NOTE
  //                    makes a claim about: is there a roll call or a signed act
  //                    on file. Asked of memberRecords directly, row by row, in
  //                    the two halves consistency.js's lane read asks one issue at
  //                    a time — a ballot word in `position` on a row that is not a
  //                    stated position, or a kind 'position' row the act layer can
  //                    class and therefore weigh. Asked here of the WHOLE payload,
  //                    because a roll call the issue mapping never reached is on no
  //                    row of the index and would otherwise pass unseen under a
  //                    sentence that denies it. A recorded absence counts: they
  //                    were at the roll call.
  //                      THE VOCABULARY IS CONSISTENCY.JS'S, COPIED RATHER THAN
  //                    CALLED. _anyBallot, _anyWeighedAct and _BALLOTS are private
  //                    to that engine, and the formal pattern index publishes one
  //                    row and its band — an export list the wave suites argue
  //                    CLOSED, which this pass is not entitled to widen. A copy is
  //                    a drift risk, so the two ballot tables are asserted equal at
  //                    source in scripts/test-said-brief-word-first.mjs: add a
  //                    ballot word to consistency.js and not here, and that harness
  //                    fails before any letterhead prints the wrong sentence.
  //
  // Plus briefWaitOver, unchanged and still required, so a lane nobody has heard
  // from yet cannot buy the word-first letterhead.
  //
  // NOTHING HERE IS A NEW SOURCE OF FACT and nothing here is a figure. Two of the
  // three readers are briefEmptyForbidden's own, kept verbatim; the third replaces
  // that door's two payload COUNTS with the payload's own PREDICATE, so the test
  // matches the sentence the block prints instead of over-shooting it. The
  // empty-file paragraph's door is untouched — briefEmptyForbidden still refuses on
  // all four, and every record-first branch below still goes through it.
  var SAID_BALLOTS = {
    yea: 1, nay: 1, aye: 1, no: 1, yes: 1, present: 1,
    not_voting: 1, notvoting: 1, 'not voting': 1, abstain: 1, absent: 1, excused: 1
  };
  // A BALLOT IS A POSITION CAST, NOT A KIND. Roll calls arrive as kind 'vote' with
  // the ballot in `position`; a stated position arrives as kind 'position' with an
  // actionType in that same field, through the same endpoint. So the test is the
  // ballot word, on a row that is not a stated position — consistency.js's
  // _anyBallot, one row at a time.
  function saidBallotRow(it) {
    return !!it && it.kind !== 'position' && SAID_BALLOTS[String(it.position || '').toLowerCase()] === 1;
  }
  // AND A FORMAL ACT THAT IS NOT A BALLOT. A co-sponsorship, a lead sponsorship, a
  // committee vote, a signed law: kind 'position' rows the act layer can class,
  // which is what makes them weighable — consistency.js's _anyWeighedAct, one row
  // at a time. FAILS CLOSED TO FALSE with no act layer, exactly as it does there:
  // a row nothing can weigh is not an act this sentence must deny.
  function saidWeighedRow(it) {
    var f = window._pdxActClass;
    if (typeof f !== 'function') return false;
    if (!it || it.kind !== 'position') return false;
    try { return !!f(it); } catch (e) { return false; }
  }
  function saidPayloadHasAct(pid) {
    try {
      var VR = window.PDXVotingRecord;
      // FAILS CLOSED TO THE OLD TEST. A runtime with no record lane to ask gets the
      // raw payload count this door had before, which refuses more than it should
      // rather than printing "no roll call or signed act on file" behind nothing.
      if (!VR || typeof VR.memberRecords !== 'function') return briefLiveN(pid) > 0;
      var recs = VR.memberRecords(pid);
      if (!recs || typeof recs.length !== 'number') return briefLiveN(pid) > 0;
      for (var i = 0; i < recs.length; i++)
        if (saidBallotRow(recs[i]) || saidWeighedRow(recs[i])) return true;
      return false;
    } catch (e) { return true; }
  }
  function saidEmptyLegal(pid) {
    if (briefHeaderRowN(pid) > 0) return false;
    if (formalHasRecord(pid)) return false;
    if (saidPayloadHasAct(pid)) return false;
    return briefWaitOver(pid);
  }

  function saidLead(pid, p) {
    try {
      if (!pid) return null;
      if (!briefPerson(pid, p)) return null;
      if (!saidNoTerm(pid)) return null;
      if (!saidEmptyLegal(pid)) return null;
      if (briefGaveUp(pid)) return null;
      if (!saidLanded(pid)) return null;
      var set = saidRowSet(pid, p);
      if (!set.cited) return null;
      return set;
    } catch (e) { return null; }
  }
  // Published for the surfaces that have to agree with this decision without
  // rendering it twice — the two-jobs explainer asks it to know which of its two
  // jobs is the main view on this file. One predicate, one answer.
  function saidLeadApplies(pid, p) { return !!saidLead(pid, p); }

  // ── ONE SAID ROW ──────────────────────────────────────────────────────────
  // shapeRowHtml's markup, lane swapped: the same <li>, the same colour rail, the
  // same door span with the same four data attributes, the same label button with
  // the same ›, the same bar, the same two siblings outside the door. What differs
  // is what goes in the bar and where the door lands.
  //
  // NO data-pdxst-focus, DELIBERATELY. The dossier takes three focus values —
  // public, lanes, record — and there is no word column among them. `record`
  // would scroll a reader with no record to the panel that says so, and `public`
  // opens the Say-vs-Do coverage panel, which on a candidate is another absence.
  // With no focus the sheet opens at the top, where _dosSummaryHtml already leads
  // with its "They said" line — which is the word column, and is where this row
  // promised to take them.
  // The store's marks and note (PDXConsistency.statedStanceAttrs / NoteHtml).
  // A row without a store entry — the store absent on an older shell — prints
  // exactly what it did before.
  function saidSideClass(side) {
    return side === 'support' ? ' is-support' : side === 'oppose' ? ' is-oppose' : ' is-mixed';
  }
  function saidDateText(d) {
    var s = String(d || '').trim();
    if (!s) return '';
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (!m) return s;
    var months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    var mo = months[Number(m[2]) - 1];
    if (!mo) return s;
    return mo + ' ' + Number(m[3]) + ', ' + m[1];
  }
  // One evidence item already on file for this stance — a short quote, the
  // source name and date, a link to the source, and a link to the issue file.
  // Hidden when the store has nothing to show. Display only.
  function stanceEvidenceHtml(pid, se, key) {
    if (!se || !pid || !key) return '';
    var ev = null;
    try {
      var CS = window.PDXConsistency;
      ev = (CS && typeof CS.statedStanceEvidence === 'function') ? CS.statedStanceEvidence(pid, se) : null;
    } catch (e) { ev = null; }
    if (!ev || !ev.url) return '';
    var bits = [];
    if (ev.label) bits.push(esc(ev.label));
    var when = saidDateText(ev.date);
    if (when) bits.push(esc(when));
    var file = '';
    try { file = statedFileHref(key, pid) || ''; } catch (e2) { file = ''; }
    return '<div class="pdxwa-said-ev" data-pdxwa-said-ev="' + esc(key) + '">' +
      (ev.summary ? '<p class="pdxwa-said-ev-quote">“' + esc(ev.summary) + '”</p>' : '') +
      '<p class="pdxwa-said-ev-meta">' +
        (bits.length ? '<span class="pdxwa-said-ev-src">' + bits.join(' · ') + '</span> · ' : '') +
        '<a class="pdxwa-said-ev-link" href="' + esc(ev.url) + '" target="_blank" rel="noopener noreferrer"' +
          ' onclick="event.stopPropagation();">View source <span aria-hidden="true">↗</span></a>' +
        (file ? ' · <a class="pdxwa-said-ev-file" href="' + esc(file) + '"' +
          ' data-pdxwa-file="' + esc(key) + '"' +
          ' onclick="event.stopPropagation();">Issue file <span aria-hidden="true">›</span></a>' : '') +
      '</p></div>';
  }
  function storeAttrs(se) {
    var CS = window.PDXConsistency;
    try { return (se && CS && typeof CS.statedStanceAttrs === 'function') ? CS.statedStanceAttrs(se) : ''; } catch (e) { return ''; }
  }
  function storeNoteHtml(se) {
    var CS = window.PDXConsistency;
    try { return (se && CS && typeof CS.statedStanceNoteHtml === 'function') ? CS.statedStanceNoteHtml(se) : ''; } catch (e) { return ''; }
  }
  function saidRowHtml(x, pid) {
    var key = x.key || '';
    var door = !!(pid && key);
    var rowId = door ? shapeRowId('said', pid, key) : '';
    var lk = x.locker || null;
    var side = (x.store && x.store.side) || x.side || '';
    var say = x.label + ' — said: ' + (x.sideLabel || 'position on file') +
      (lk
        ? '. Read from Evidence Locker items (pipeline-sourced, ' +
          (lk.strength === 'weak' ? 'weak signal' : 'stronger signal') + '), not a curated stance. Open what they said on it.'
        : '. A documented position of theirs. Open what they said on it.');
    var bar = '<span class="pdxwa-shape-bar">' +
        '<span class="pdxwa-said-pat' + saidSideClass(side) + '">' + esc(x.sideLabel || 'Position on file') + '</span>' +
        (lk
          ? '<span class="pdxwa-said-tag pdxwa-said-tag-pipeline" title="' +
              esc('Read automatically from Evidence Locker items, not a hand-curated stance. Not a vote, not a formal act, and not counted in any score.') +
              '">SAID · PIPELINE</span>' +
            (lk.strength === 'weak'
              ? '<span class="pdxwa-said-strength is-weak" data-pdx-locker-weak="1" title="' +
                  esc('Weak stance: limited, low-confidence Locker evidence on this issue.') + '">◔ Weak signal</span>'
              : '<span class="pdxwa-said-strength is-strong" data-pdx-locker-stronger="1" title="' +
                  esc('Stronger stance: a high-confidence Locker item, or several weaker ones, on the same side.') + '">● Stronger signal</span>')
          : '<span class="pdxwa-said-tag" title="' +
              esc('A documented position of theirs, with a citation. Not a vote and not a formal act.') +
              '">SAID</span>' +
            // The store's own signal + source note, the words the issue drawer
            // and Word vs Action print beside the same entry.
            storeNoteHtml(x.store)) +
      '</span>';
    var body = door
      ? '<span class="pdxwa-shape-door"' +
          ' data-pdxst-dos="' + esc(key) + '" data-pdxst-pid="' + esc(pid) + '"' +
          ' data-pdxst-origin="' + esc(rowId) + '">' +
          '<button type="button" class="pdxwa-shape-lbl pdxst-open"' +
            ' aria-label="' + esc(say) + '">' +
            esc(x.label) +
            '<span class="pdxwa-shape-go" aria-hidden="true">›</span>' +
          '</button>' +
          bar +
        '</span>'
      : '<span class="pdxwa-shape-iss">' + esc(x.label) + '</span>' + bar;
    var sideAttr = (!x.store && side) ? ' data-pdx-stance-side="' + esc(side) + '"' : '';
    return '<li class="pdxwa-shape-row pdxwa-said-row"' + (rowId ? ' id="' + esc(rowId) + '"' : '') +
      (lk ? ' data-pdx-locker-said="' + esc(key) + '" data-pdx-locker-said-side="' + esc(x.side || '') + '"' +
        ' data-pdx-locker-said-strength="' + esc(lk.strength) + '" data-pdx-stance-source="pipeline"' : '') +
      storeAttrs(x.store) + sideAttr +
      issueTintAttr(key) + '>' +
      body +
      (door ? scopeControlHtml(key) : '') +
      (door ? issueFileHtml(key, x.label, pid) : '') +
      stanceEvidenceHtml(pid, x.store, key) +
      '</li>';
  }

  // ── THE ROUTE OUT, FILTERED TO WHAT IT PROMISES ───────────────────────────
  // exploreAllHtml's destination (the topic tree is the index for both lanes)
  // with exploreAllHtml's jump, plus one thing the record lane's button does not
  // need: the view. A reader who taps "See all 7 positions" and lands on a tree
  // showing every issue — most of them nothing but an absence — was told a
  // number and handed a different set. PDXStanceTree.showFilter puts the tree in
  // its own "With stance" view before the jump, through the tree's own builder
  // and its own filter table.
  //
  // IT ASKS, IT DOES NOT REQUIRE. A page served without stance-tree.js loses the
  // filter and keeps the jump; the anchor is carried by the section's own three
  // ids and resolves either way.
  function saidAllHtml(total) {
    var t = String(SHAPE_JUMP).replace(/[^A-Za-z0-9_-]/g, '');
    var oc = ' onclick="event.stopPropagation();' +
      'try{if(window.PDXStanceTree&&window.PDXStanceTree.showFilter){window.PDXStanceTree.showFilter(\'stance\');}}catch(err){}' +
      'if(window._pdxNavJump){window._pdxNavJump(\'' + t + '\');}' +
      'else{var el=document.getElementById(\'' + t + '\');if(el&&el.scrollIntoView){el.scrollIntoView({behavior:\'smooth\',block:\'start\'});}}"';
    return '<button type="button" class="pdxwa-shape-all pdxwa-said-all"' + oc +
        ' aria-label="' + esc('See all ' + total + ' stated position' + (total === 1 ? '' : 's') +
          ', by topic') + '">' +
        'See all ' + total + ' position' + (total === 1 ? '' : 's') +
        ' <span aria-hidden="true">↓</span>' +
      '</button>';
  }

  // ── THE BRIEF ─────────────────────────────────────────────────────────────
  // The eyebrow, the capped rows, the honest line, the route out. No census (a
  // count of an empty lane is the absence again, in figures), no tier wall (it
  // explains chips this block does not print), no Direction Match.
  function saidBriefHtml(pid, p, set) {
    set = set || saidLead(pid, p);
    if (!set) return '';
    var shown = set.shown, more = Math.max(0, set.rows.length - shown.length);
    // Stated positions with no citation anywhere are never rows. They are
    // named as a count, so the gap between the rows and "See all N positions"
    // is said out loud rather than left for a reader to wonder about.
    var uncited = Array.isArray(set.uncited) ? set.uncited.length : 0;
    more += uncited;
    return '<div class="pdxwa-brief pdxwa-brief-said">' +
        '<div class="pdxwa-shape-hd pdxwa-said-hd">' +
          '<span aria-hidden="true">✒️</span> ' + esc(SAID_EYEBROW) +
        '</div>' +
        '<div class="pdxwa-shape-grp">' +
          // NOT pdxwa-shape-list, AND THE DIFFERENCE IS LOAD-BEARING. That class
          // is the marker profiles-full.js and heroNamesPatterns() read as "the
          // top of this file NAMED this person's formal patterns", which is how a
          // profile keeps exactly one record block: where the top names them, the
          // standout strip below stands down. This block names no formal pattern
          // — that is the whole reason it exists — so it must not claim the
          // strip's job, and the strip stays free to mount beneath it. Same list
          // reset, different claim.
          '<ul class="pdxwa-said-list">' +
            shown.map(function (x) { return saidRowHtml(x, pid); }).join('') +
          '</ul>' +
          // Find a specific stance sits directly above the route out.
          findBarHtml(pid, 'brief') +
          // The route out sits directly under the rows it extends.
          saidAllHtml(set.stated || set.cited) +
          (more
            ? '<p class="pdxwa-shape-more">' + more + ' more stated position' +
                (more === 1 ? '' : 's') + ' in the topic tree below.</p>'
            : '') +
        '</div>' +
        '<p class="pdxwa-said-note">' + esc(SAID_NOTE) + '</p>' +
      '</div>';
  }

  function briefHeroHtml(pid, p) {
    try {
      if (!pid) return '';
      if (!briefPerson(pid, p)) return '';
      // ✒️ THE EXEC LANE OWNS ITS OWN RECORD SLOT, AND THIS BLOCK MUST NOT SPEAK
      // FOR IT. consistency.js's _stDirRaw() returns null for every exec row by
      // design, so a president reaches formalPatternIndex.shape() as "37 issues on
      // the formal record · 0 read · 0 deep enough to characterise" — three counts
      // that are true about the roll-call engine and false about the person. The
      // exec-native summary already answers this question in its own vocabulary,
      // and it publishes whether it is the surface in play, so that is the question
      // asked here rather than a guess from the office string.
      var XS = window.PDXConsistency && window.PDXConsistency.execRecordSummary;
      if (XS && typeof XS.pick === 'function') {
        var xp = null;
        try { xp = XS.pick(pid); } catch (e) { xp = null; }
        if (xp && xp.on) return execBriefHtml(pid, p, xp);
      }
      var FPI = window.PDXConsistency && window.PDXConsistency.formalPatternIndex;
      if (!FPI || typeof FPI.shape !== 'function') return '';
      var sh = FPI.shape(pid);
      if (!sh) return '';
      // ── ✒️ word first, where the formal lane is empty ─────────────────────
      // ASKED BEFORE THE RECORD BRANCHES BELOW, AND NOWHERE ELSE. The gate is
      // the whole reason this can sit at the top of the function safely: it
      // takes positive knowledge that the pattern index has read nothing AND
      // that the empty-file door is open, so every file with a record — arriving,
      // arrived, shipped in the index, or counted by the chip — falls straight
      // past it into the record-first briefs that were here before. It is asked
      // ahead of `!sh.issues` rather than inside it because a thin candidate file
      // can carry an issue row with no readable act behind it (one mapped
      // instrument, nothing judged), and the block those files were getting was a
      // formal brief of nought acts over a document holding seven sourced
      // positions.
      var said = saidLead(pid, p);
      if (said) return saidBriefHtml(pid, p, said);
      // ── empty ────────────────────────────────────────────────────────────
      // Two different absences, and they are not interchangeable: a record that
      // has not arrived is a fact about this page load, a record with nothing on
      // it is a fact about the file. Both refuse to print a figure.
      if (!sh.issues) {
        // FIRST, WHAT IS ALREADY ON THE PAGE. Before either absence is named, the
        // rows this document's own header printed get the slot: on a cold arrival
        // they are the best record in the tab for as long as the engine has none,
        // and mounting the empty letterhead over them is the file contradicting
        // its own first paint. They are replaced in place when the live read lands
        // (bindHero repaints on 'pdx-voting-warm'), never flashed away — the seed
        // is re-read on every repaint, so a repaint that still has no engine rows
        // keeps the rows it already showed.
        // …AND ONLY WHILE THE ENGINE IS THE ONLY THING WITHOUT AN ANSWER. The
        // seed builder refuses on its own once memberRecords(pid) is non-empty
        // (see briefSeedHtml); the same question is asked out loud here so the
        // one rule a reader of this function needs — SEED IS FIRST PAINT ONLY —
        // is visible at the decision, not two hundred lines away.
        if (briefLiveN(pid) <= 0) {
          var seeded = briefSeedHtml(pid, p);
          if (seeded) return seeded;
        }
        return '<div class="pdxwa-brief pdxwa-brief-empty">' + briefHeadHtml() +
            '<p class="pdxwa-shape-none">' +
              briefAbsenceCopy(pid, p) +
            '</p>' +
            shapeMatchHtml(pid, p, { deep: false, recordAbove: false }) +
          '</div>';
      }
      var total = (typeof FPI.count === 'function') ? (FPI.count(pid) || sh.issues) : sh.issues;
      // The depth line, in the letterhead's own nouns and the letterhead's own
      // order. Three counts, no rate.
      var dpb = depthPair(pid, sh);
      var depth = '<p class="pdxwa-shape-depth">' +
          '<b>' + dpb.issues + '</b> issue' + (dpb.issues === 1 ? '' : 's') + ' on the formal record' +
          ' · <b>' + dpb.acts + '</b> vote' + (dpb.acts === 1 ? '' : 's') + ' and formal action' +
            (dpb.acts === 1 ? '' : 's') + ' read' +
          ' · <b>' + sh.characterised + '</b> deep enough to characterize' +
        '</p>' + depthNoteHtml(pid);
      return briefBodyHtml(pid, p, sh, { census: depth, total: total, cls: '' });
    } catch (e) { return ''; }
  }

  // ── THE BRIEF'S TWO STAGES, ON THE CLOCK ──────────────────────────────────
  // pdx-perf.js has documented `brief-loading` and `brief` since the first perf
  // pass — "formal brief painted a loading state" and "formal brief swapped off
  // loading" — and NOTHING EVER TOOK THEM. Both printed an em dash on every
  // waterfall, the headline "time to brief off-loading" printed one with them,
  // and the report reads that absence as a finding in as many words ("`brief`
  // missing while `vr-data` is present means the brief painted a loading state
  // and never swapped off it"). So the one stage a person-file pass is judged on
  // was not merely unreadable, it was a permanent false positive. Taken here.
  //
  // MARKED OFF THE FRAME, NOT OFF THE BRANCH. heroInner is the letterhead's one
  // choke point — the shape lane, the brief lane and the executive lane all
  // return through it — so the mark is laid once, on the string that is about to
  // be painted, rather than at four render sites that would each have to remember
  // to. It also makes the instrument honest about the thing it measures: what
  // counts is not "the brief rendered" (it renders a wait too, and a mark taken
  // on every render would land at t=0 on a page that then sat on "still loading"
  // for six seconds) but WHICH FRAME painted. A frame carrying one of the two
  // wait sentences is `brief-loading`; every other frame the brief produces — the
  // census with its real counts, the exec lane's census, or a settled absence: a
  // reviewed empty file, a mapping gap, a load that failed and says so — is the
  // brief being TRUE, which is `brief`. First write wins on both, so a cold open
  // that waited and then painted carries the pair, and the gap between them is
  // the wait the reader actually sat through.
  //
  // ON /p/<pid> ONLY, for the same reason pdx-perf.js's cold line is: these are
  // navigation-relative stages about the file this address named, and the same
  // renderer also draws heroes inside homepage strips, where a mark would be
  // taken for somebody else and first-write-wins would keep it.
  //
  // COSTS NOTHING AND CHANGES NOTHING. The html is returned unaltered; no count,
  // no copy, no gate, no threshold and no branch moves. PDXPerf.mark is
  // idempotent, and its absence — a document served without the head clock — is a
  // no-op.
  var _WAIT_COPIES = null;
  function perfBrief(html) {
    try {
      if (!/^\/p\/[A-Za-z0-9_]+\/?$/.test(String(window.location.pathname || ''))) return html;
      var P = window.PDXPerf;
      if (!P || typeof P.mark !== 'function') return html;
      if (!_WAIT_COPIES) _WAIT_COPIES = [WAIT_ONFILE_COPY, WAIT_BARE_COPY];
      var waiting = false;
      for (var i = 0; i < _WAIT_COPIES.length; i++) {
        if (String(html).indexOf(_WAIT_COPIES[i]) !== -1) { waiting = true; break; }
      }
      P.mark(waiting ? 'brief-loading' : 'brief');
    } catch (e) {}
    return html;
  }

  function heroInner(pid, p, opts) {
    opts = opts || {};
    // 🏛 SHAPE FIRST, WHERE THERE IS A SHAPE. Above the depth gate the lead is
    // what the formal record looks like and Direction Match rides inside it, one
    // block down at secondary size.
    var shaped = shapeHeroHtml(pid, p);
    if (shaped) return perfBrief(shaped);
    // 🏛 …AND THE RECORD FIRST WHERE THERE IS NO SHAPE. Below the gate the brief
    // does the same job in fewer lines, including on a file with nothing on the
    // formal record at all, where it names the absence. Direction Match rides
    // inside it, demoted, exactly as it does above the gate.
    var brief = briefHeroHtml(pid, p);
    if (brief) return perfBrief(brief);
    // Fail closed to the hero this file has always drawn. Reachable when the
    // formal-pattern index is unavailable or the pid resolves to nobody — never
    // as the ordinary state of a profile. NOT a brief, so it takes neither mark:
    // the waterfall says the brief never painted, which is what happened.
    return ringHtml(pid, p, opts);
  }

  function ringHtml(pid, p, opts) {
    opts = opts || {};
    var h = heroRead(pid, p);
    // No word on file at all: there is nothing to test, so there is no primary
    // number — not a zero, and never the pledge rate standing in for one.
    if (!h || !h.word) {
      return '' +
        '<div class="flex-shrink-0 w-20 h-20 rounded-2xl flex flex-col items-center justify-center pdxwa-hero-none">' +
          '<div class="pdxwa-hero-v" style="color:#9fb4d4;">—</div>' +
          '<div class="pdxwa-hero-cap">Monitoring</div>' +
        '</div>';
    }
    var radius = 28, _r = ringDash(h.pct, radius), circ = _r.circ, dash = _r.dash;
    return '' +
      '<button type="button" class="pdxwa-hero-jump"' + jumpAttr('pdxsec-wordaction') +
        ' aria-label="' + esc(FRAME.label + ': ' + h.text + ' ' + FRAME.metric +
          (h.scopeLabel ? ', ' + h.scopeLabel.toLowerCase() : '') + '. Open the full breakdown.') + '">' +
        '<span class="score-ring w-20 h-20 flex-shrink-0">' +
          '<svg width="80" height="80" viewBox="0 0 80 80" aria-hidden="true">' +
            '<circle cx="40" cy="40" r="' + radius + '" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="6"/>' +
            (dash > 0
              ? '<circle cx="40" cy="40" r="' + radius + '" fill="none" stroke="' + h.color + '" stroke-width="6" ' +
                'stroke-dasharray="' + dash.toFixed(1) + ' ' + circ.toFixed(1) + '" stroke-linecap="round" ' +
                'style="transition:stroke-dasharray 1.2s cubic-bezier(0.4,0,0.2,1);filter:drop-shadow(0 0 4px ' + h.color + '66)"/>'
              : '') +
          '</svg>' +
          '<span class="pdxwa-hero-in">' +
            '<span class="pdxwa-hero-v" style="color:' + h.color + ';">' + esc(h.text) + '</span>' +
            '<span class="pdxwa-hero-cap">' + esc(h.caption) + '</span>' +
          '</span>' +
        '</span>' +
      '</button>' +
      '<div class="pdxwa-hero-sub">' + esc(h.sub) + '</div>' +
      (h.few ? '<div class="pdxwa-hero-sub pdxwa-hero-few">' + esc(h.few) + '</div>' : '');
  }

  // THREE MOMENTS, NOT ONE. This used to listen only for 'pdx-consistency-warm'
  // — consistency's own warm queue resolving — which on a cold /p/ arrival is not
  // the moment the roll-call record lands. The record now arrives from the head
  // prefetch, often before that queue has started, and 'pdx-voting-warm' is the
  // event that says the sync record cache is warm for this member; without it the
  // hero held its loading letterhead until some other repaint happened to come
  // along. 'pdx-brief-timeout' is the other end of the same problem: the moment
  // the wait is declared over, so loading is never the last thing on screen.
  // 'pdx-record-noted' IS THE ARRIVAL ITSELF. The three events above are all
  // reported by a LANE — the consistency queue warmed, the sync record cache
  // warmed, the wait expired — and every one of them can be silent on the path
  // that actually feeds an identity-only profile: a head prefetch adopted inside
  // fetchMember, a /compare read, the offline pack. PDXVotingRecord.noteMember is
  // the one line all of those go through, so it now announces itself and the hero
  // listens for it. Anything that puts rows in memory repaints the brief; nothing
  // has to remember to warm a queue first.
  var HERO_REPAINT = ['pdx-consistency-warm', 'pdx-voting-warm', 'pdx-brief-timeout',
    'pdx-record-noted', 'pdx-locker-verified', 'pdx-stated-positions',
    'pdx-pipeline-timeout', 'pdx-bill-focus-changed'];

  // Does an event about SOME member concern the one this hero is drawing? Both
  // ids travel on 'pdx-record-noted' (the caller's and the canonical one the rows
  // are stored under), and the two differ for every aliased pid — so a strict
  // `detail.pid !== pid` test drops the repaint on exactly the members whose
  // record was hardest to find. One alias hop on each side, then compare.
  function evForPid(ev, pid) {
    if (!ev || !ev.detail) return true;
    var d = ev.detail;
    if (!d.pid && !d.canon) return true;
    var want = String(pid);
    var alias = want;
    try {
      if (typeof window.PDXCanonicalPid === 'function') alias = String(window.PDXCanonicalPid(want) || want);
    } catch (e) { alias = want; }
    var names = [d.pid, d.canon];
    for (var i = 0; i < names.length; i++) {
      if (!names[i]) continue;
      var got = String(names[i]);
      if (got === want || got === alias) return true;
      try {
        if (typeof window.PDXCanonicalPid === 'function' &&
            String(window.PDXCanonicalPid(got) || got) === alias) return true;
      } catch (e) {}
    }
    return false;
  }

  function bindHero(uid, pid, p, opts) {
    if (!window.addEventListener) return;
    // THE HOST MAY NOT BE IN THE DOCUMENT YET. bindHero is armed from a
    // setTimeout(…,0) beside markup the caller is still assembling into a bigger
    // template string, so the first event can arrive before the host exists.
    // Unbinding then is permanent deafness on the very file that needed the
    // repaint most, so a missing host only ends the subscription AFTER the host
    // has been seen at least once — i.e. once it can mean "this hero is gone",
    // and not "this hero has not landed".
    var seen = false;
    var handler = function (ev) {
      var host = document.querySelector('[data-pdxwa-hero="' + uid + '"]');
      if (!host) {
        if (seen) HERO_REPAINT.forEach(function (n) { window.removeEventListener(n, handler); });
        return;
      }
      seen = true;
      if (!evForPid(ev, pid)) return;
      try {
        var fresh = heroInner(pid, p, opts);
        // The shape gate reads the roll-call index, which is exactly what this
        // event says has just arrived — so the COMMON case is a cold open that
        // rendered the ring and a warm refresh that qualifies for the shape. The
        // wrapper's modifier has to move with the content or the hero lays out
        // as an 80px column with a letterhead stuffed into it.
        if (fresh) { host.innerHTML = fresh; heroFlag(host, fresh); }
      } catch (e) {}
    };
    HERO_REPAINT.forEach(function (n) { window.addEventListener(n, handler); });
    // ── AND ONE RECONCILING PAINT, BECAUSE THE ARRIVAL DOES NOT WAIT FOR US.
    // The record can already be in memory by the time this listener is armed —
    // the pack is synchronous, and a prefetch started in <head> routinely lands
    // first — in which case the event that would have repainted the brief has
    // already been dispatched to nobody. So ask once, on our own, as soon as the
    // host can exist. `null` is not an event: evForPid treats it as "concerns
    // everyone", and heroInner is a pure read, so the worst case is repainting
    // identical markup one time.
    try {
      setTimeout(function () { handler(null); }, 0);
    } catch (e) {}
  }

  // ONE MARKER, ONE PLACE. `is-shape` is what the stylesheet keys the full-width
  // letterhead off, and it is set from the rendered markup rather than by asking
  // the gate a second time — two independent answers to "is this the shape hero"
  // is how a wrapper ends up disagreeing with its contents.
  // The brief is a letterhead too — narrower in content, identical in layout
  // needs — so it carries the same modifier. One class, one stylesheet rule, and
  // no second set of phone overrides to drift from the first.
  function isLetterhead(inner) {
    return inner.indexOf('class="pdxwa-shape"') !== -1 ||
           inner.indexOf('class="pdxwa-brief') !== -1;
  }
  function heroFlag(host, inner) {
    try {
      if (!host || !host.classList) return;
      host.classList.toggle('is-shape', isLetterhead(inner));
    } catch (e) {}
  }

  // Mountable hero: the stack markup plus its warm-refresh, so the ring turns
  // from "⏳ Loading the record…" into the real read without a reload — and
  // without the reflow that a differently-sized replacement would cause, since
  // the sub-line reserves its height in CSS.
  function heroMount(pid, p, opts) {
    try {
      var uid = (String(pid) + '-hero' + (++_seq)).replace(/[^A-Za-z0-9_-]/g, '');
      var inner = heroInner(pid, p, opts);
      if (!inner) return '';
      try { setTimeout(function () { bindHero(uid, pid, p, opts); }, 0); } catch (e) {}
      var mod = isLetterhead(inner) ? ' is-shape' : '';
      return '<div class="profile-score-stack pdxwa-hero' + mod + '" data-pdxwa-hero="' + uid + '">' + inner + '</div>';
    } catch (e) { return ''; }
  }

  // ── the dots rows, as markup ───────────────────────────────────────────────
  function dotRowHtml(d) {
    var v = d.verdict;
    var col = (v && v.color) || '#9fb4d4';
    var quote = d.word ? String(d.word) : '';
    if (quote.length > 220) quote = quote.slice(0, 217).replace(/\s+\S*$/, '') + '…';
    var src = (d.sources && d.sources[0]) || null;
    // What was counted, in the noun of the lane that counted it. "3 judged votes" is
    // false about a president — they cast none — and this row is the flagship Word vs
    // Action surface, so it is the last place a borrowed noun should survive.
    var jn = (d.outcome && d.outcome.basis === 'exec-actions') ? 'judged action' : 'judged vote';
    return '' +
      '<li class="pdxwa-dot" style="--pdxwa-col:' + col + ';">' +
        '<div class="pdxwa-dot-head">' +
          '<span class="pdxwa-dot-tier">' + d.tier.ico + ' ' + esc(d.tier.label) + '</span>' +
          '<span class="pdxwa-dot-title">' + esc(d.title) + '</span>' +
          (d.item && d.item.provenance === 'pipeline' ? pipelineTagHtml() : '') +
        '</div>' +
        '<div class="pdxwa-dot-step pdxwa-dot-word">' +
          '<span class="pdxwa-dot-k">' + esc((quote && d.item && d.item.saidLabel) || 'They said') + '</span>' +
          '<span class="pdxwa-dot-v">' + (quote ? esc(quote) : esc('They campaign on ' + d.title + '.')) +
            (src && src.url ? ' <a class="pdxwa-dot-src" href="' + esc(src.url) + '" target="_blank" rel="noopener noreferrer">' + esc(src.label || 'source') + '</a>'
                            : (src && src.label ? ' <span class="pdxwa-dot-src">' + esc(src.label) + '</span>' : '')) +
          '</span>' +
        '</div>' +
        '<div class="pdxwa-dot-step pdxwa-dot-act">' +
          '<span class="pdxwa-dot-k">They did</span>' +
          '<span class="pdxwa-dot-v">' +
            (d.actions.length
              // `a.text` is the citation — document · class of power · standing. `a.plain`
              // is the one sentence saying what the instrument did and how that touches
              // THIS issue, curated per (action, issue) pair in the executive seed. It
              // fails closed: a proof line with no sentence prints the citation alone
              // rather than borrowing prose from somewhere it does not belong.
              ? d.actions.map(function (a) {
                  return '<span class="pdxwa-dot-act-1">' + esc(a.text) +
                    (a.plain ? '<span class="pdxwa-dot-why">' + esc(a.plain) + '</span>' : '') +
                    '</span>';
                }).join('')
              : '<span class="pdxwa-dot-none">No formal action on this issue is on record yet.</span>') +
          '</span>' +
        '</div>' +
        '<div class="pdxwa-dot-step pdxwa-dot-out">' +
          '<span class="pdxwa-dot-k">So</span>' +
          '<span class="pdxwa-dot-v" style="color:' + col + ';">' +
            (v ? esc(v.ico + ' ' + v.label) : 'Not yet testable') +
            (typeof d.outcome.judged === 'number' && d.outcome.judged > 0
              ? '<span class="pdxwa-dot-j">' + d.outcome.judged + ' ' + jn + (d.outcome.judged === 1 ? '' : 's') + '</span>' : '') +
          '</span>' +
        '</div>' +
      '</li>';
  }

  function dotsHtml(pid, p, opts) {
    try {
      var rows = dots(pid, p, opts);
      if (!rows.length) return '';
      return '<ul class="pdxwa-dots">' + rows.map(dotRowHtml).join('') + '</ul>';
    } catch (e) { return ''; }
  }

  // Hover/focus on desktop (CSS) + tap toggle & outside-tap/Escape dismiss on mobile
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function' && !window.__pdxWaTipWired) {
    window.__pdxWaTipWired = true;
    var _closeAllTips = function (except) {
      try {
        var open = document.querySelectorAll('[data-pdxwa-tip-host].is-tip-open, .pdxwa-tip-host.is-tip-open');
        for (var i = 0; i < open.length; i++) {
          if (except && open[i] === except) continue;
          open[i].classList.remove('is-tip-open');
          var b = open[i].querySelector('.pdxwa-tip-btn');
          if (b) b.setAttribute('aria-expanded', 'false');
        }
      } catch (e) {}
    };
    document.addEventListener('click', function (ev) {
      var t = ev && ev.target;
      if (!t || !t.closest) { _closeAllTips(); return; }
      var btn = t.closest('.pdxwa-tip-btn[data-pdxwa-tip]');
      if (btn) {
        ev.preventDefault();
        ev.stopPropagation();
        var host = btn.closest('[data-pdxwa-tip-host], .pdxwa-tip-host');
        if (!host) return;
        var willOpen = !host.classList.contains('is-tip-open');
        _closeAllTips(host);
        host.classList.toggle('is-tip-open', willOpen);
        btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        return;
      }
      if (!t.closest('[data-pdxwa-tip-host], .pdxwa-tip-host')) _closeAllTips();
    }, false);
    document.addEventListener('keydown', function (ev) {
      if (ev && ev.key === 'Escape') _closeAllTips();
    }, false);
  }

  window.PDXWordAction = {
    topicEqualScore: topicEqualScore,
    FRAME: FRAME,
    directionPct: directionPct,
    topicEvidenceRamp: topicEvidenceRamp,
    actionCountFromEntry: actionCountFromEntry,
    // Per-family figures for the topic tree. Display only — see familyScores().
    familyScores: familyScores,
    TIERS: TIERS,
    TIER_ORDER: TIER_ORDER,
    MIN_TESTED_ITEMS: MIN_TESTED_ITEMS,
    MIN_TESTED_WEIGHT: MIN_TESTED_WEIGHT,
    FULL_READ_ITEMS: FULL_READ_ITEMS,
    FULL_READ_WEIGHT: FULL_READ_WEIGHT,
    fewLabel: fewLabel,
    fewOf: fewOf,
    EVIDENCE_CAP: EVIDENCE_CAP,
    // The issue index's result buckets: token, heading, short name, colour. Published
    // so the issue dossier can open under the SAME word and the SAME colour the row a
    // reader tapped was filed under. One vocabulary, one source; a bucket renamed here
    // is renamed in the dossier header on the next paint, and neither surface can
    // invent a result the other does not have.
    OUTCOMES: OUTCOMES,
    outcomeFor: outcomeFor,
    // The All-Seeing Eye politician chip, in the buckets' own vocabulary. See
    // searchBadgeHTML(): one meaning — the strongest result in this politician's
    // issue index — so the chip and the profile can never name different things.
    // Where there is no result to name because nothing of theirs was ever quotable,
    // it falls through to recordBadgeHTML rather than to silence: the formal record
    // is still a record, and browse is where that used to be denied.
    searchBadgeHTML: searchBadgeHTML,
    // The formal-inventory fallback, published on its own so a surface that wants
    // "how big is the formal record" can ask for exactly that without going through
    // the result chip. Counts only — no percentage, no direction, no grade.
    recordBadgeHTML: recordBadgeHTML,
    recordDepth: recordDepth,
    // Pure reads — no DOM, no fetch, safe to call from anywhere.
    wordLedger: wordLedger,
    read: read,
    // True while the promoted pipeline stance cards are still being fetched
    // (released by a 6s fallback). Score surfaces hold their figure on it.
    pipelineHold: pipelineHold,
    scoreHold: scoreHold,
    // Both scopes in one call: the all-time read every headline prints, plus the
    // current-term slice for a figure who is serving. See scopedRead().
    scopedRead: scopedRead,
    issueRead: issueRead,
    heroRead: heroRead,
    // ⚖️ WHETHER THERE IS A FORMAL LANE TO TEST AGAINST. Published so a surface
    // that needs the answer without paying for a scoring pass — and the harness
    // that proves a governor cannot publish a percentage — asks the same function
    // `read()` vetoes on, rather than re-deriving it from the indexes. The answer
    // is DELIBERATELY NOT a field on the read — noFormalLane(pid, r, p) is asked
    // beside a read rather than carried inside one, because read()'s published
    // object is compared key for key against HEAD by the twin-boot drift harnesses
    // and one added key reads there as every profile in the roster moving at once.
    // The sentence a reader is shown in place of the number is
    // NO_FORMAL_LANE_COPY. See the wall over formalLaneReadable().
    formalLaneReadable: formalLaneReadable,
    noFormalLane: noFormalLane,
    // The second veto, published beside the first so a surface prints the gap it
    // actually has: acts on file, none of them testing a stated position. The
    // sentence is NO_TESTED_FORMAL_COPY.
    untestedFormalLane: untestedFormalLane,
    NO_TESTED_FORMAL_COPY: NO_TESTED_FORMAL_COPY,
    castsNoFloorVotes: castsNoFloorVotes,
    NO_FORMAL_LANE_COPY: NO_FORMAL_LANE_COPY,
    // 🏛 The depth gate, published so tests and callers read the same two numbers
    // the hero does rather than a copy of them.
    SHAPE_MIN: SHAPE_MIN,
    SHAPE_MIN_READ: SHAPE_MIN_READ,
    shapeRead: shapeRead,
    // Deliberately NOT a second hero mount. A profile has one hero; this only
    // answers whether that hero is the shape, for chrome that has to get out of
    // its way.
    shapeApplies: shapeApplies,
    shapeHtml: shapeHeroHtml,
    // 🏛 The short form of the same block, for every profile below the gate — and
    // the accessor that tells the profile builder whether the top of the file has
    // already NAMED this person's formal patterns, so the standout strip below can
    // stand down instead of printing them twice. Same coordination shapeApplies()
    // does above the gate, one rung wider.
    briefHtml: briefHeroHtml,
    heroNamesPatterns: heroNamesPatterns,
    // ✒️ The word-first lane: the predicate, the block, the row set and the two
    // sentences it prints. Published as data-and-accessors for the same reason
    // every other copy constant in this file is — the two-jobs explainer has to
    // agree with this decision without rendering it, and a harness asserts the
    // eyebrow and the honest line character for character rather than scraping
    // markup for literals.
    SAID_CAP: SAID_CAP,
    SAID_EYEBROW: SAID_EYEBROW,
    SAID_NOTE: SAID_NOTE,
    saidRowSet: saidRowSet,
    statedListHtml: statedListHtml,
    statedNoteHtml: statedNoteHtml,
    stanceFindText: function (pid, key) {
      try {
        var r = statedFindIndex(pid);
        for (var i = 0; i < r.length; i++) if (r[i].key === key) return r[i].hay;
      } catch (e) {}
      return '';
    },
    statedKeys: function (pid) { try { return statedRows(pid).map(function (r) { return r.key; }); } catch (e) { return []; } },
    // Whether this person has a stated position on the issue (for a control that
    // points at its card). Cheap: one store read, no markup.
    statedHas: function (pid, key) {
      try {
        var CS = window.PDXConsistency;
        var se = (CS && typeof CS.statedStance === 'function') ? CS.statedStance(pid, key) : null;
        return !!(se && se.side);
      } catch (e) { return false; }
    },
    findStance: applyFind,
    proofControlsHtml: proofControlsHtml,
    statedCount: statedCount,
    statedPending: statedPending,
    saidLeadApplies: saidLeadApplies,
    saidEmptyLegal: saidEmptyLegal,
    saidPayloadHasAct: saidPayloadHasAct,
    saidStanceId: saidStanceId,
    // THE CLASS, WITHOUT THE LETTERHEAD. saidLeadApplies answers "does this file
    // lead with its words", which is the letterhead's question and carries the
    // letterhead's own loading vetoes. saidNoTerm answers the narrower one the
    // evidence locker needs — "is there a formal term to test yet at all" — so a
    // surface that is not deciding a hero does not have to borrow one's refusals.
    saidNoTerm: saidNoTerm,
    saidRowInert: saidRowInert,
    saidBriefHtml: saidBriefHtml,
    // 🏛 And the one-line form of the same finding, for a list card. Same lanes,
    // same precedence, same words — three kinds ('pattern' / 'none' /
    // 'preoffice'), no figure. See recordLine(): a card that prints this and a
    // profile that prints briefHtml are one record read at two lengths.
    recordLine: recordLine,
    // Published with it because the card and the brief's own rows print the same
    // sentence about the same row, and it may only be written down once.
    shapeRowSay: shapeRowSay,
    // 📏 THE DENOMINATOR, IN ONE VOCABULARY. Every surface that publishes the
    // engine's percentage prints the tested count beside it, and they all print it
    // in these words — a caption that reads "32 issues tested" here and "over 32"
    // somewhere else is two captions, and one of them will rot. `testedOf(read)`
    // pulls the integer off whichever read the caller is publishing, so scope
    // follows the figure; `depthCaption(n)` turns it into the phrase. See the note
    // over testedOf().
    testedOf: testedOf,
    depthCaption: depthCaption,
    DEPTH_NOTE: DEPTH_NOTE,
    // 📏 …AND THE TESTED SET ITSELF, OWNED IN ONE PLACE. figure(pid, p) is the
    // object the letterhead chip and the ⚖️ section both print: the percentage, the
    // tested count, the eligible count, the token, and fractionOf() applied to the
    // two integers. Published so a surface never has to put those integers beside
    // each other itself — the way the chip once did, which is how one page came to
    // carry two different "tested" counts for one person. See the wall over it.
    figure: figure,
    fractionOf: fractionOf,
    // 📏 …AND THE SET ITSELF. sectionIssueSet(pid) is the tested-issue definition
    // read() scores and the ⚖️ section's buckets display; outcomeBuckets(pid) is
    // that bucketing. Published read-only so a harness can hold the chip's X, the
    // tally's N and the three result buckets to one population.
    sectionIssueSet: sectionIssueSet,
    noSideKey: noSideKey,
    testOf: testOf,
    outcomeBuckets: outcomeBuckets,
    // 📏 …AND THE REPAINT LIST THE FIGURE TRAVELS ON. Two surfaces printing one
    // object still hold different ages of it if they hear about the arrival at
    // different times. HERO_REPAINT is the four moments a record can land (see
    // the wall over it), and the homepage record card used to subscribe to two of
    // them — so a card whose rows arrived by any of the other two paths kept a
    // figure the profile behind it had already replaced. Exported as a call
    // rather than a copy of the array, so there is one list and arming reads it
    // at arm time.
    repaintEvents: figureEvents,
    dots: dots,
    brandingIssueKey: brandingIssueKey,
    isIndependentWord: isIndependentWord,
    pledgeAggregate: pledgeAggregate,
    // Renderers. sectionHtml() also arms the warm-refresh; headlineHtml() is the
    // pure string for anything that mounts it itself.
    sectionHtml: sectionHtml,
    headlineHtml: headlineHtml,
    feedsHtml: feedsHtml,
    // The profile hero. heroMount() is the one call sites want: markup + refresh.
    heroMount: heroMount,
    // The letterhead's formal tally — the four bucket counts, in the header, beside
    // the ring rather than a scroll below it. headerTallyMount() is the mountable
    // form (host + warm refresh); headerTallyHtml() is the pure string. Counts only,
    // formal lane only, and nothing at all below the two-issue floor.
    headerTallyMount: headerTallyMount,
    headerTallyHtml: headerTallyHtml,
    // The tail of that same header stack: how much record is on file, in the
    // vocabulary the section below uses for it, plus the span the figure covers
    // where a span is a real distinction. Display-only, no percentage, no gateway
    // of its own — the tally above it is the header's one set of doors.
    headerStackMount: headerStackMount,
    headerStackHtml: headerStackHtml,
    // The letterhead chip that replaced both of the strips above on the profile:
    // percentage + verdict word, sized like the status pills it sits among, and a
    // scroll down to the full section. See compactBadgeHtml().
    compactBadgeHtml: compactBadgeHtml,
    limitedChipHtml: limitedChipHtml,
    compactBadgeMount: compactBadgeMount,
    // WHAT THE GENERATED INDEX ALREADY KNOWS, PUBLISHED FOR THE CHIPS BESIDE IT.
    // formalKnown() is the four-valued read the brief above uses to tell "the
    // record is on its way" apart from "there is nothing on it": 'deep' when
    // formal-index.js counts sourced acts across eight or more distinct measures,
    // 'thin' when it counts acts on fewer than that, 'empty' ONLY for the
    // hand-reviewed empty notes, and '' when the index cannot speak for that
    // person at all. 'deep' and 'thin' are the same claim about WHETHER there is
    // a record — callers asking only that should test for either, which is what
    // formalHasRecord() does internally. It answers from a static file, before any fetch starts, which
    // is the whole reason it is worth exporting — a surface can stand its absence
    // wording down on a deep file at first paint instead of flashing it and taking
    // it back when the pack lands.
    //
    // The identity strip in profiles-full.js reads it so its depth and monitoring
    // chips ask the same question this brief asks, rather than growing a second
    // loading flag of their own. It reports a STATE and never a count; see the
    // header of formal-index.js for why no surface prints those figures.
    formalKnown: formalKnown,
    // ── THE HARD RULE, EXPORTED SO IT CAN BE ASSERTED ON THE SERVED MODULE ─────
    // The reported contradiction — an empty letterhead beside a chip reading
    // VOTES · 68 — was not reproducible from this file's source: the source
    // already forbade it, and the harnesses that ask the source already pass. It
    // was reproducible from the file the SERVICE WORKER was serving, which was
    // three fixes behind because /word-action.js is a precached shell asset and
    // CACHE_VERSION had not moved with it. A rule that only lives inside a
    // closure cannot be checked against the bytes a browser actually ran, so the
    // three readers the rule is written in are published here. They are pure
    // reads, they print no figure anywhere, and a harness (or a console) can now
    // ask the LOADED module whether the rule is in it.
    voteChipN: voteChipN,
    briefRecordOnHand: briefRecordOnHand,
    // "May the empty-file paragraph be printed for this person, in this frame."
    // false whenever the chip, the payload, the crawl header or the shipped index
    // can speak for them — which is the rule, stated as one call.
    briefEmptyForbidden: briefEmptyForbidden,
    briefEmptyLegal: briefEmptyLegal,
    heroHtml: heroInner,
    dotsHtml: dotsHtml
  };
  if (typeof document !== 'undefined' && document.addEventListener && !window.__pdxWaVotesJumpBound) {
    window.__pdxWaVotesJumpBound = true;
    document.addEventListener('click', function (ev) {
      var btn = ev.target && ev.target.closest && ev.target.closest('[data-pdxwa-jump-votes]');
      if (!btn) return;
      ev.preventDefault();
      ev.stopPropagation();
      var ik = btn.getAttribute('data-pdxwa-jump-votes') || '';
      if (typeof window._pdxVotingJumpIssue === 'function' && ik) {
        window._pdxVotingJumpIssue(ik);
        return;
      }
      if (typeof window._pdxNavJump === 'function') window._pdxNavJump('pdxsec-voting', btn);
      if (ik) {
        setTimeout(function () {
          var chip = document.querySelector('#pdx-voting-record [data-vr-issue="' + ik + '"]');
          if (chip && typeof chip.click === 'function') chip.click();
        }, 120);
      }
    });
  }
})();
