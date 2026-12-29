/* ═══════════════════════════════════════════════════════════════════════════
   stance-guide.js — CONVERSATIONAL STANCE GUIDE (design-spike prototype)
   ───────────────────────────────────────────────────────────────────────────
   A guided, natural-feeling conversation that walks a new visitor topic by
   topic and helps them put THEIR OWN position on file.

   HARD SUNLIGHT TRANSPARENCY RULE (non-negotiable):
     · The guide never puts words in the user's mouth.
     · A reply (typed or chip) only ever produces a DRAFT suggestion.
     · Nothing is saved until the user clicks "Confirm & Save" on the
       "Confirm Your Stance (Nothing Saved Until You Click)" card.
     · Skip, Flip/Adjust and Edit Words never save anything by themselves.

   ZERO API COST: the v1 engine is deterministic — neutral question scripts,
   quick-thought chips and a small keyword/nuance parser. No network calls.

   STORAGE: confirmed stances live in this prototype's own localStorage key
   (pdx_stance_guide_ledger_v1). The prototype deliberately does NOT write
   pdx_my_stances_v1; syncing confirmed stances into the real profile store is
   a v1 "fully implemented" step (see docs/conversational-stance-guide-spike.md).

   COLOURS & ORDER: every topic pill comes from window.PDXIssueColors and the
   topic walk follows the canonical CORE_NATIONAL_ISSUES branch order from
   issue-map.js (window.coreIssueForKey), never alphabetical order.
   ═══════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  var LEDGER_KEY = 'pdx_stance_guide_ledger_v1';
  var STARTER_COUNT = 10;
  var HOOK = "Hey, you got an issue with someone? Let's talk about it.";

  // One starter topic per canonical core branch, plus three more offered by
  // "Continue with more topics". Order is recomputed from the canonical branch
  // order at runtime; this list only names the keys.
  var TOPIC_DEFS = [
    { key: 'cost_living', starter: true,
      question: "Let's start with everyday costs. When it comes to the cost of living — rent, groceries, gas, utilities — what do you think government's role should be?",
      support: 'Supporters say lowering everyday prices should be the top economic priority, through targeted relief, competition and supply.',
      oppose: 'Skeptics say price-focused programs raise spending and can distort markets, and that growth does more for household budgets.',
      words: ['cost of living', 'groceries', 'grocery', 'inflation', 'prices', 'rent', 'afford'] },
    { key: 'border_security', starter: true,
      question: 'Next up, immigration and the border. How do you feel about stronger border enforcement?',
      support: 'Supporters say tighter enforcement and barriers reduce illegal crossings, trafficking and strain on border communities.',
      oppose: 'Skeptics say enforcement-first policy is costly, harms asylum seekers and families, and should be paired with legal pathways.',
      words: ['border', 'immigration', 'immigrant', 'deport', 'asylum', 'migrant'] },
    { key: 'health_drug_prices', starter: true,
      question: 'Health care now. Should the government cap or negotiate prescription drug prices?',
      support: 'Supporters say Americans pay far more for drugs than other countries and negotiation brings prices down for patients.',
      oppose: 'Skeptics say price controls can reduce investment in new medicines and lead to fewer drugs reaching patients.',
      words: ['drug price', 'prescription', 'insulin', 'pharma', 'medication'] },
    { key: 'cut_spending', starter: true,
      question: "On the federal budget: should Washington cut federal spending and shrink government to reduce waste?",
      support: 'Supporters say federal spending and waste are out of control and cuts are needed to rein in debt.',
      oppose: 'Skeptics say deep cuts hit services people rely on, and that revenue and targeted efficiency are better tools.',
      words: ['spending', 'debt', 'deficit', 'waste', 'doge', 'budget'] },
    { key: 'pro_choice', starter: true,
      question: 'A personal one: where do you stand on protecting abortion access and reproductive rights?',
      support: 'Supporters say decisions about pregnancy belong to individuals and their doctors, protected in law.',
      oppose: 'Opponents say unborn life deserves legal protection and that states should be able to set limits.',
      words: ['abortion', 'reproductive', 'roe', 'pro-life', 'pro life', 'pro-choice', 'pro choice'] },
    { key: 'gun_safety', starter: true,
      question: 'On guns: should there be stronger gun safety laws to reduce gun violence?',
      support: 'Supporters say measures like expanded background checks and red-flag laws reduce shootings while respecting lawful owners.',
      oppose: 'Skeptics say new restrictions burden lawful gun owners and infringe on Second Amendment rights without stopping criminals.',
      words: ['gun', 'guns', 'second amendment', '2nd amendment', 'firearm'] },
    { key: 'climate_action', starter: true,
      question: 'Energy and climate: should the country act on climate change and invest in clean energy?',
      support: 'Supporters say climate risks are urgent and clean-energy investment creates jobs and energy independence.',
      oppose: 'Skeptics say mandates raise energy costs and that reliable, affordable domestic energy should come first.',
      words: ['climate', 'clean energy', 'renewable', 'emissions', 'global warming'] },
    { key: 'back_police', starter: true,
      question: 'Public safety: should we fund police more and impose tougher penalties for violent crime?',
      support: 'Supporters say more officers and stronger penalties deter violent crime and support communities.',
      oppose: 'Skeptics say more policing and longer sentences do not fix root causes and can deepen inequities.',
      words: ['police', 'crime', 'public safety', 'law enforcement'] },
    { key: 'voter_id', starter: true,
      question: 'Elections: should voters be required to show photo ID to vote?',
      support: 'Supporters say photo ID protects confidence in elections and is a common requirement in daily life.',
      oppose: 'Skeptics say ID requirements can make voting harder for eligible voters who lack ID, while fraud is rare.',
      words: ['voter id', 'voter fraud', 'election integrity', 'elections'] },
    { key: 'stock_trading_ban', starter: true,
      question: 'Government reform: should members of Congress be banned from trading individual stocks while in office?',
      support: 'Supporters say lawmakers see nonpublic information and trade on it, so a ban restores trust.',
      oppose: 'Skeptics say existing disclosure rules and blind trusts address conflicts without barring normal investing.',
      words: ['stock trading', 'insider trading', 'stocks', 'pelosi'] },
    { key: 'school_choice', starter: false,
      question: 'Education: should public money follow students to the school their families choose, including private or charter schools?',
      support: 'Supporters say families, not zip codes, should pick schools and competition improves all schools.',
      oppose: 'Skeptics say vouchers pull money from public schools that serve most students, with little accountability.',
      words: ['school choice', 'voucher', 'charter', 'schools', 'education'] },
    { key: 'free_speech', starter: false,
      question: 'On speech: should free speech be protected from government and Big Tech censorship?',
      support: 'Supporters say open debate is essential and powerful institutions should not decide what people may say.',
      oppose: 'Skeptics say some limits on harassment, threats and deliberate disinformation protect people without silencing real debate.',
      words: ['free speech', 'censorship', 'first amendment'] },
    { key: 'ukraine_aid', starter: false,
      question: 'Foreign policy: should the U.S. keep sending aid to Ukraine?',
      support: 'Supporters say aid helps Ukraine defend itself against invasion and deters aggression against allies.',
      oppose: 'Skeptics say the money is better spent at home and that prolonged aid risks deeper U.S. involvement.',
      words: ['ukraine', 'foreign aid'] }
  ];

  var DIRECTIONS = ['support', 'mixed', 'oppose'];
  var DIR_LABEL = { support: 'Support', mixed: 'Mixed', oppose: 'Oppose' };

  // ── Canonical order ──────────────────────────────────────────────────────
  function coreOrder() {
    var list = root.CORE_NATIONAL_ISSUES;
    if (Array.isArray(list) && list.length) return list.map(function (c) { return c.key; });
    return ['economy_cost_of_living', 'immigration_border', 'healthcare', 'spending_debt_waste',
      'abortion_repro', 'guns', 'climate_energy', 'crime_safety', 'election_integrity',
      'checks_and_balances', 'transparency_ethics', 'education_parental', 'civil_rights_culture', 'foreign_policy_defense'];
  }
  function coreOf(key) {
    if (typeof root.coreIssueForKey === 'function') {
      var c = root.coreIssueForKey(key);
      if (c && c.key) return c.key;
    }
    return '';
  }
  function orderedTopics() {
    var order = coreOrder();
    return TOPIC_DEFS.map(function (t, i) {
      var core = coreOf(t.key);
      var bi = order.indexOf(core);
      return { t: t, i: i, bi: bi < 0 ? order.length : bi };
    }).sort(function (a, b) { return (a.bi - b.bi) || (a.i - b.i); })
      .map(function (x) { return x.t; });
  }

  function labelFor(key) {
    var m = root.ISSUE_MAP && root.ISSUE_MAP[key];
    return (m && m.label) || key;
  }
  function colorFor(key) {
    if (root.PDXIssueColors && typeof root.PDXIssueColors.getIssueColor === 'function') {
      return root.PDXIssueColors.getIssueColor(key);
    }
    return { label: '', color: '#64748B', ink: '#94A3B8', soft: 'rgba(100,116,139,0.14)' };
  }
  function coreLabelFor(key) {
    var core = coreOf(key);
    var list = root.CORE_NATIONAL_ISSUES || [];
    for (var i = 0; i < list.length; i++) if (list[i].key === core) return list[i].label;
    return colorFor(key).label || '';
  }

  // ── Deterministic keyword / nuance parser (suggestion only) ───────────────
  var SUPPORT_RE = /\b(support|agree|yes|yeah|yep|for it|in favou?r|back it|i'm for|im for|absolutely|definitely|should)\b/i;
  var OPPOSE_RE = /\b(oppose|against|disagree|no|nope|don't|dont|do not|shouldn't|should not|never)\b/i;
  var MIXED_RE = /\b(mixed|depends|both|middle|unsure|not sure|complicated|somewhat|partly|on the one hand|torn)\b/i;
  var NEG_SUPPORT_RE = /\b(don't|dont|do not|not|never|no)\s+(really\s+)?(support|agree|back|favou?r)\b/i;

  function parseReply(text) {
    var s = String(text || '').trim();
    if (!s) return { direction: null, confidence: 'none' };
    if (MIXED_RE.test(s)) return { direction: 'mixed', confidence: 'medium' };
    if (NEG_SUPPORT_RE.test(s)) return { direction: 'oppose', confidence: 'medium' };
    var sup = SUPPORT_RE.test(s), opp = OPPOSE_RE.test(s);
    if (sup && opp) return { direction: 'mixed', confidence: 'low' };
    if (opp) return { direction: 'oppose', confidence: 'medium' };
    if (sup) return { direction: 'support', confidence: 'medium' };
    return { direction: null, confidence: 'none' };
  }

  function matchTopicFromText(text) {
    var s = String(text || '').toLowerCase();
    var topics = orderedTopics();
    for (var i = 0; i < topics.length; i++) {
      var w = topics[i].words || [];
      for (var j = 0; j < w.length; j++) if (s.indexOf(w[j]) >= 0) return topics[i].key;
    }
    return null;
  }

  // ── Engine (pure state machine; DOM-free so it can be tested in Node) ─────
  function createEngine(opts) {
    opts = opts || {};
    var storage = opts.storage || null;
    var now = opts.now || function () { return new Date().toISOString(); };
    var all = orderedTopics();
    var state = {
      phase: 'landing',        // landing | branch | ask | confirm | payoff | finished
      entry: null,             // 'person' | 'topics'
      personText: '',
      queue: all.filter(function (t) { return t.starter; }).map(function (t) { return t.key; }),
      extra: all.filter(function (t) { return !t.starter; }).map(function (t) { return t.key; }),
      index: 0,
      draft: null,             // { key, words, proposed, source }
      ledger: [],
      confirmedCount: 0,
      firstPayoffShown: false
    };

    function load() {
      if (!storage) return;
      try {
        var raw = storage.getItem(LEDGER_KEY);
        if (raw) { var arr = JSON.parse(raw); if (Array.isArray(arr)) state.ledger = arr; }
      } catch (e) {}
    }
    function persist() {
      if (!storage) return;
      try { storage.setItem(LEDGER_KEY, JSON.stringify(state.ledger)); } catch (e) {}
    }
    load();

    function currentKey() { return state.queue[state.index] || null; }
    function topicDef(key) {
      for (var i = 0; i < TOPIC_DEFS.length; i++) if (TOPIC_DEFS[i].key === key) return TOPIC_DEFS[i];
      return null;
    }

    function startPerson() { state.entry = 'person'; state.phase = 'branch'; }
    function startTopics() { state.entry = 'topics'; state.phase = 'ask'; state.index = 0; }

    // Person/frustration branch: the text only helps PICK A TOPIC. It never
    // becomes a stance and never proposes a direction.
    function submitPerson(text) {
      state.personText = String(text || '').trim();
      var hit = matchTopicFromText(state.personText);
      if (hit) {
        var rest = state.queue.filter(function (k) { return k !== hit; });
        state.queue = [hit].concat(rest);
        if (state.extra.indexOf(hit) >= 0) {
          state.extra = state.extra.filter(function (k) { return k !== hit; });
        }
      }
      state.index = 0;
      state.phase = 'ask';
    }

    // A reply only creates a DRAFT. It never writes to the ledger.
    function reply(text, chipDirection) {
      if (state.phase !== 'ask') return null;
      var key = currentKey();
      if (!key) return null;
      var words = String(text || '').trim();
      var proposed = null, source = 'typed';
      if (chipDirection && DIRECTIONS.indexOf(chipDirection) >= 0) {
        proposed = chipDirection; source = 'chip';
        if (!words) words = 'I ' + (chipDirection === 'support' ? 'support' : chipDirection === 'oppose' ? 'oppose' : 'am mixed on') + ' this.';
      } else {
        proposed = parseReply(words).direction;
      }
      state.draft = { key: key, words: words, proposed: proposed, source: source };
      state.phase = 'confirm';
      return state.draft;
    }

    function adjust(direction) {
      if (state.phase !== 'confirm' || !state.draft) return null;
      if (direction && DIRECTIONS.indexOf(direction) >= 0) state.draft.proposed = direction;
      else {
        var i = DIRECTIONS.indexOf(state.draft.proposed);
        state.draft.proposed = DIRECTIONS[(i + 1) % DIRECTIONS.length];
      }
      return state.draft;
    }
    function editWords(text) {
      if (state.phase !== 'confirm' || !state.draft) return null;
      state.draft.words = String(text || '').trim();
      return state.draft;
    }

    function advance() {
      state.draft = null;
      state.index += 1;
      state.phase = state.index < state.queue.length ? 'ask' : 'finished';
    }

    // THE ONLY WRITE PATH. Requires phase 'confirm', a live draft, and a
    // direction the user has seen on the card.
    function confirm() {
      if (state.phase !== 'confirm' || !state.draft || !state.draft.proposed) return null;
      var d = state.draft;
      var entry = {
        key: d.key,
        label: labelFor(d.key),
        core: coreOf(d.key),
        direction: d.proposed,
        words: d.words,
        source: d.source,
        confirmedAt: now(),
        confirmedBy: 'explicit_user_click'
      };
      state.ledger = state.ledger.filter(function (e) { return e.key !== d.key; }).concat([entry]);
      state.confirmedCount += 1;
      persist();
      var first = !state.firstPayoffShown;
      advance();
      if (first) { state.firstPayoffShown = true; state.afterPayoff = state.phase; state.phase = 'payoff'; }
      return entry;
    }

    function continueAfterPayoff() {
      if (state.phase === 'payoff') state.phase = state.afterPayoff || 'ask';
    }

    function skip() {
      if (state.phase !== 'confirm' && state.phase !== 'ask') return;
      advance();
    }

    function continueMore() {
      if (!state.extra.length) return false;
      // Keep the whole walk in canonical branch order, even when earlier-branch
      // extras are added after the starter walk.
      var rank = {};
      orderedTopics().forEach(function (t, i) { rank[t.key] = i; });
      var merged = state.queue.concat(state.extra).sort(function (a, b) { return rank[a] - rank[b]; });
      var firstExtra = state.extra.slice().sort(function (a, b) { return rank[a] - rank[b]; })[0];
      state.queue = merged;
      state.index = Math.max(0, merged.indexOf(firstExtra));
      state.extra = [];
      if (state.phase === 'finished') { state.phase = 'ask'; }
      return true;
    }

    function reset() {
      state.ledger = [];
      persist();
      state.phase = 'landing'; state.entry = null; state.personText = '';
      var fresh = orderedTopics();
      state.queue = fresh.filter(function (t) { return t.starter; }).map(function (t) { return t.key; });
      state.extra = fresh.filter(function (t) { return !t.starter; }).map(function (t) { return t.key; });
      state.index = 0; state.draft = null; state.confirmedCount = 0; state.firstPayoffShown = false;
    }

    function exportJSON() {
      return JSON.stringify({ exportedAt: now(), rule: 'Every entry was explicitly confirmed by the user.', stances: state.ledger }, null, 2);
    }

    return {
      state: state,
      currentKey: currentKey,
      topicDef: topicDef,
      startPerson: startPerson,
      startTopics: startTopics,
      submitPerson: submitPerson,
      reply: reply,
      adjust: adjust,
      editWords: editWords,
      confirm: confirm,
      skip: skip,
      continueMore: continueMore,
      continueAfterPayoff: continueAfterPayoff,
      reset: reset,
      exportJSON: exportJSON
    };
  }

  var api = {
    LEDGER_KEY: LEDGER_KEY, HOOK: HOOK, STARTER_COUNT: STARTER_COUNT, TOPIC_DEFS: TOPIC_DEFS,
    orderedTopics: orderedTopics, coreOrder: coreOrder, coreOf: coreOf, labelFor: labelFor,
    colorFor: colorFor, coreLabelFor: coreLabelFor, parseReply: parseReply,
    matchTopicFromText: matchTopicFromText, createEngine: createEngine, DIR_LABEL: DIR_LABEL
  };
  root.PDXStanceGuide = api;

  // ── DOM wiring (browser only) ────────────────────────────────────────────
  if (typeof document === 'undefined' || !document.getElementById) return;
  var chat = document.getElementById('sg-chat');
  if (!chat) return;

  var engine = createEngine({ storage: (function () { try { return root.localStorage; } catch (e) { return null; } })() });
  var transcript = [];

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pill(key) {
    var c = colorFor(key);
    var core = coreLabelFor(key).replace(/^[^\w⚖️💵🛡🏥🧾🕊🔫🌱👮🗳🎓🦅]+\s*/u, '');
    return '<span class="sg-pill" data-core="' + esc(coreOf(key)) + '" style="--pdx-ic:' + esc(c.color) + ';--pdx-ic-ink:' + esc(c.ink || c.color) + ';--pdx-ic-soft:' + esc(c.soft) + '">' + esc(core) + '</span>';
  }
  function say(who, html) { transcript.push({ who: who, html: html }); }
  function timeLabel(iso) {
    try { return new Date(iso).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (e) { return iso; }
  }

  function evidenceCard(def) {
    return '<div class="sg-evidence" data-testid="evidence-card">' +
      '<div class="sg-ev-head">' + pill(def.key) + '<a class="sg-topic" href="/i/' + esc(def.key) + '">' + esc(labelFor(def.key)) + ' <span aria-hidden="true">↗</span></a></div>' +
      '<div class="sg-ev-cols">' +
        '<div class="sg-ev-col sg-ev-sup"><strong>Supporters say</strong><p>' + esc(def.support.replace(/^Supporters say /, '')) + '</p></div>' +
        '<div class="sg-ev-col sg-ev-opp"><strong>The other side says</strong><p>' + esc(def.oppose.replace(/^(Skeptics|Opponents) say /, '')) + '</p></div>' +
      '</div>' +
      '<a class="sg-ev-link" href="/i/' + esc(def.key) + '">See the full PolitiDex issue page &amp; evidence →</a>' +
    '</div>';
  }

  function composer(placeholder, chips, formId) {
    var h = '';
    if (chips && chips.length) {
      h += '<div class="sg-chips">' + chips.map(function (c) {
        return '<button type="button" class="sg-chip" data-chip="' + esc(c.dir || '') + '" data-text="' + esc(c.text) + '">' + esc(c.text) + '</button>';
      }).join('') + '</div>';
    }
    h += '<form class="sg-form" id="' + formId + '"><input type="text" id="' + formId + '-input" autocomplete="off" placeholder="' + esc(placeholder) + '" aria-label="' + esc(placeholder) + '" /><button type="submit" class="sg-send">Send</button></form>';
    return h;
  }

  function confirmCard() {
    var d = engine.state.draft;
    var prop = d.proposed;
    var dirs = ['support', 'mixed', 'oppose'].map(function (x) {
      return '<button type="button" class="sg-dir' + (prop === x ? ' is-on' : '') + '" data-dir="' + x + '" aria-pressed="' + (prop === x) + '">' + DIR_LABEL[x] + '</button>';
    }).join('');
    return '<div class="sg-confirm" data-testid="confirm-card" role="group" aria-label="Confirm your stance">' +
      '<div class="sg-confirm-title">🔒 Confirm Your Stance <span>(Nothing Saved Until You Click)</span></div>' +
      '<div class="sg-confirm-topic">' + pill(d.key) + '<span>' + esc(labelFor(d.key)) + '</span></div>' +
      '<div class="sg-side-by-side">' +
        '<div class="sg-sbs"><div class="sg-sbs-h">Your exact words</div><blockquote id="sg-words">“' + esc(d.words) + '”</blockquote>' +
          '<div class="sg-edit" id="sg-edit" hidden><textarea id="sg-edit-text" rows="2" aria-label="Edit your words">' + esc(d.words) + '</textarea><button type="button" class="sg-btn" data-act="save-words">Save my words</button></div></div>' +
        '<div class="sg-sbs"><div class="sg-sbs-h">Suggested stance <em>(just a suggestion — you decide)</em></div>' +
          (prop ? '<div class="sg-proposed sg-d-' + prop + '">' + DIR_LABEL[prop] + '</div>' : '<div class="sg-proposed sg-d-none">Couldn\'t tell — pick one below</div>') +
          '<div class="sg-dirs">' + dirs + '</div></div>' +
      '</div>' +
      '<div class="sg-actions">' +
        '<button type="button" class="sg-btn sg-primary" data-act="confirm"' + (prop ? '' : ' disabled') + '>✓ Confirm &amp; Save</button>' +
        '<button type="button" class="sg-btn" data-act="adjust">⇄ Flip / Adjust</button>' +
        '<button type="button" class="sg-btn" data-act="edit">✎ Edit Words</button>' +
        '<button type="button" class="sg-btn sg-ghost" data-act="skip">Skip</button>' +
      '</div>' +
      '<p class="sg-fineprint">PolitiDex never records a stance you didn\'t explicitly confirm. Adjusting or editing changes only this draft.</p>' +
    '</div>';
  }

  var lastAsked = null, lastPhase = null;

  function render() {
    var st = engine.state;
    var html = transcript.map(function (m) {
      return '<div class="sg-msg sg-' + m.who + '"><div class="sg-bubble">' + m.html + '</div></div>';
    }).join('');

    if (st.phase === 'landing') {
      html += '<div class="sg-msg sg-guide"><div class="sg-bubble sg-hook" data-testid="hook">' + esc(HOOK) + '</div></div>';
      html += '<div class="sg-entry">' +
        '<button type="button" class="sg-btn sg-primary" data-act="person">😤 I\'ve got an issue with someone</button>' +
        '<button type="button" class="sg-btn" data-act="topics">🧭 Walk me through the topics</button></div>';
    } else if (st.phase === 'branch') {
      html += composer('Tell me who or what is bugging you…', [
        { text: 'Congress trading stocks' }, { text: 'The border' }, { text: 'Drug prices' }, { text: 'Cost of living' }
      ], 'sg-person-form');
    } else if (st.phase === 'ask') {
      var key = engine.currentKey();
      var def = engine.topicDef(key);
      html += evidenceCard(def);
      html += composer('Say it in your own words…', [
        { dir: 'support', text: 'I support this' },
        { dir: 'mixed', text: "I'm mixed / it depends" },
        { dir: 'oppose', text: 'I oppose this' }
      ], 'sg-reply-form');
      html += '<button type="button" class="sg-skip-link" data-act="skip">Skip this topic</button>';
    } else if (st.phase === 'confirm') {
      // Keep the balanced evidence card in view while the user decides.
      html += evidenceCard(engine.topicDef(st.draft.key));
      html += confirmCard();
    } else if (st.phase === 'payoff') {
      html += '<div class="sg-payoff" data-testid="payoff"><strong>🎯 Your first stance is on file — in your own words.</strong>' +
        '<p>Next, see how your representatives line up with what you just confirmed.</p>' +
        '<div class="sg-actions"><a class="sg-btn sg-primary" href="/my-stances">Open My Stances</a>' +
        '<a class="sg-btn" href="/#say-vs-do">Compare Word vs Action</a>' +
        '<button type="button" class="sg-btn" data-act="next">Next topic →</button></div></div>';
    } else if (st.phase === 'finished') {
      html += '<div class="sg-payoff"><strong>That\'s the starter walk.</strong><p>' + st.ledger.length + ' stance' + (st.ledger.length === 1 ? '' : 's') + ' confirmed by you.</p><div class="sg-actions">' +
        (st.extra.length ? '<button type="button" class="sg-btn sg-primary" data-act="more">Continue with more topics</button>' : '') +
        '<a class="sg-btn" href="/my-stances">Open My Stances</a></div></div>';
    }
    chat.innerHTML = html;
    chat.scrollTop = chat.scrollHeight;
    renderProgress();
    renderLedger();
    var inp = chat.querySelector('input[type=text]');
    if (inp && root.innerWidth > 760) { try { inp.focus({ preventScroll: true }); } catch (e) {} }
  }

  function renderProgress() {
    var el = document.getElementById('sg-progress');
    if (!el) return;
    var st = engine.state;
    var topics = orderedTopics();
    var done = {};
    st.ledger.forEach(function (e) { done[e.key] = true; });
    var cur = (st.phase === 'ask' || st.phase === 'confirm') ? engine.currentKey() : (st.phase === 'confirm' && st.draft ? st.draft.key : null);
    el.innerHTML = st.queue.map(function (k) {
      var c = colorFor(k);
      var cls = 'sg-dot' + (done[k] ? ' is-done' : '') + (k === cur ? ' is-cur' : '');
      return '<span class="' + cls + '" title="' + esc(labelFor(k)) + '" style="--pdx-ic:' + esc(c.color) + '"></span>';
    }).join('');
  }

  function renderLedger() {
    var el = document.getElementById('sg-ledger-list');
    if (!el) return;
    var led = engine.state.ledger.slice();
    var order = coreOrder();
    led.sort(function (a, b) { return order.indexOf(a.core) - order.indexOf(b.core); });
    var count = document.getElementById('sg-ledger-count');
    if (count) count.textContent = String(led.length);
    if (!led.length) {
      el.innerHTML = '<p class="sg-empty">Nothing here yet. A stance only appears once you click <strong>Confirm &amp; Save</strong>.</p>';
      return;
    }
    el.innerHTML = led.map(function (e) {
      var c = colorFor(e.key);
      return '<div class="sg-led" style="--pdx-ic:' + esc(c.color) + '">' +
        '<div class="sg-led-top">' + pill(e.key) + '<span class="sg-led-dir sg-d-' + esc(e.direction) + '">' + esc(DIR_LABEL[e.direction]) + '</span></div>' +
        '<a class="sg-led-topic" href="/i/' + esc(e.key) + '">' + esc(e.label) + '</a>' +
        '<blockquote>“' + esc(e.words) + '”</blockquote>' +
        '<div class="sg-led-meta">✓ Confirmed by you · ' + esc(timeLabel(e.confirmedAt)) + '</div></div>';
    }).join('');
  }

  function askCurrent() {
    var key = engine.currentKey();
    if (!key) return;
    var def = engine.topicDef(key);
    say('guide', pill(key) + '<span class="sg-q">' + esc(def.question) + '</span>');
  }

  function handleReply(text, chipDir) {
    var before = engine.state.ledger.length;
    var d = engine.reply(text, chipDir);
    if (!d) return;
    say('user', esc(d.words));
    say('guide', d.proposed
      ? 'Thanks — here\'s what I think I heard. Check it against your own words and confirm only if it\'s right.'
      : 'Thanks. I don\'t want to guess your position — pick the stance that matches what you meant.');
    if (engine.state.ledger.length !== before) throw new Error('Sunlight violation: reply saved a stance');
    render();
  }

  chat.addEventListener('click', function (ev) {
    var b = ev.target.closest('button');
    if (!b) return;
    var st = engine.state;
    if (b.dataset.act === 'person') { engine.startPerson(); say('guide', 'Got it. Who is it, or what did they do? Tell me in your own words.'); render(); return; }
    if (b.dataset.act === 'topics') { engine.startTopics(); say('guide', 'Sounds good. We\'ll go one topic at a time, and nothing is saved until you confirm it.'); askCurrent(); render(); return; }
    if (b.classList.contains('sg-chip')) {
      if (st.phase === 'branch') { submitPerson(b.dataset.text); return; }
      handleReply(b.dataset.text, b.dataset.chip || null); return;
    }
    if (b.dataset.dir) { engine.adjust(b.dataset.dir); render(); return; }
    var act = b.dataset.act;
    if (act === 'adjust') { engine.adjust(); render(); return; }
    if (act === 'edit') { var ed = document.getElementById('sg-edit'); if (ed) { ed.hidden = !ed.hidden; var t = document.getElementById('sg-edit-text'); if (t && !ed.hidden) t.focus(); } return; }
    if (act === 'save-words') { var tx = document.getElementById('sg-edit-text'); if (tx) engine.editWords(tx.value); render(); return; }
    if (act === 'confirm') {
      var e = engine.confirm();
      if (!e) return;
      say('guide', '✓ Saved <strong>' + esc(DIR_LABEL[e.direction]) + '</strong> on ' + esc(e.label) + ' — confirmed by you, in your words: “' + esc(e.words) + '”');
      if (engine.state.phase === 'ask') askCurrent();
      render(); return;
    }
    if (act === 'skip') { engine.skip(); say('guide', 'No problem — skipped, nothing saved.'); if (engine.state.phase === 'ask') askCurrent(); render(); return; }
    if (act === 'next') { engine.continueAfterPayoff(); if (engine.state.phase === 'ask') askCurrent(); render(); return; }
    if (act === 'more') { engine.continueMore(); if (engine.state.phase === 'ask') askCurrent(); render(); return; }
  });

  function submitPerson(text) {
    if (!String(text || '').trim()) return;
    engine.submitPerson(text);
    say('user', esc(String(text).trim()));
    var k = engine.currentKey();
    say('guide', 'Thanks for telling me. I won\'t assume what you think about it — let\'s look at ' + esc(labelFor(k).replace(/^\S+\s/, '')) + ' together, and you tell me where you stand.');
    askCurrent();
    render();
  }

  chat.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = ev.target;
    var inp = f.querySelector('input[type=text]');
    var v = inp ? inp.value : '';
    if (!v.trim()) return;
    if (f.id === 'sg-person-form') submitPerson(v);
    else if (f.id === 'sg-reply-form') handleReply(v, null);
  });

  var resetBtn = document.getElementById('sg-reset');
  if (resetBtn) resetBtn.addEventListener('click', function () { engine.reset(); transcript = []; render(); });
  var exportBtn = document.getElementById('sg-export');
  if (exportBtn) exportBtn.addEventListener('click', function () {
    var blob = new Blob([engine.exportJSON()], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'politidex-stance-guide.json';
    document.body.appendChild(a); a.click(); a.remove();
  });
  var ledgerToggle = document.getElementById('sg-ledger-toggle');
  if (ledgerToggle) ledgerToggle.addEventListener('click', function () {
    var l = document.getElementById('sg-ledger'); if (l) l.classList.toggle('is-open');
  });

  render();
})(typeof window !== 'undefined' ? window : globalThis);
