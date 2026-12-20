/* ════════════════════════════════════════════════════════════════════════════
   PolitiDex — Compass Funded-Scale Client Controller
   window.PDXStanceGuideFunded
   ────────────────────────────────────────────────────────────────────────────
   Manages:
     1. Frontier thinking + voice turns against POST /api/stance-guide-agent
     2. Structured screen-control action execution (open_topic, highlight_card,
        show_evidence, open_confirm_card, park_topic, clear_highlight, revert_screen)
     3. Parked adjacent topics queue from debate/Q&A multi-topic weaving
     4. Pre-turn checkpoint stack + instant Stop-and-Revert interrupt
     5. 25% monthly refill budget tracking ($5/yr = ~$0.42/mo) + automatic
        default-to-manual fallback on cap hit, network/gateway error, or toggle
   HARD SUNLIGHT RULE: this controller NEVER saves a stance to storage.
   ════════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  var ENDPOINT = '/api/stance-guide-agent';
  var BUDGET_STORAGE_KEY = 'pdx_compass_budget_v1';
  var ALLOWED_ACTIONS = [
    'open_topic',
    'highlight_card',
    'show_evidence',
    'open_confirm_card',
    'park_topic',
    'clear_highlight',
    'revert_screen'
  ];

  function currentMonthKey() {
    var d = new Date();
    var m = String(d.getUTCMonth() + 1);
    return d.getUTCFullYear() + '-' + (m.length < 2 ? '0' + m : m);
  }

  function defaultBudget(tier) {
    var t = tier || 'premium';
    var isFree = t === 'free';
    return {
      tier: t,
      tierLabel: isFree ? 'Free' : (t === 'basic' ? 'Basic Membership' : 'Premium Compass'),
      monthKey: currentMonthKey(),
      spentUsd: 0,
      budgetUsd: isFree ? 0.08 : 0.4167,
      remainingUsd: isFree ? 0.08 : 0.4167,
      turnsUsed: 0,
      turnCap: isFree ? 20 : 120,
      percentUsed: 0
    };
  }

  function loadBudget(tier) {
    var base = defaultBudget(tier);
    try {
      if (!root.localStorage) return base;
      var raw = root.localStorage.getItem(BUDGET_STORAGE_KEY);
      if (!raw) return base;
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.monthKey !== base.monthKey) return base;
      return Object.assign(base, parsed);
    } catch (e) {
      return base;
    }
  }

  function saveBudget(b) {
    try {
      if (root.localStorage && b) {
        root.localStorage.setItem(BUDGET_STORAGE_KEY, JSON.stringify(b));
      }
    } catch (e) {}
  }

  function cloneState(s) {
    return {
      mode: s.mode,
      status: s.status,
      activeTopicKey: s.activeTopicKey,
      highlightedCardId: s.highlightedCardId,
      evidenceTopicKey: s.evidenceTopicKey,
      pendingConfirmDraft: s.pendingConfirmDraft ? Object.assign({}, s.pendingConfirmDraft) : null,
      parkedTopics: s.parkedTopics.map(function (p) { return Object.assign({}, p); }),
      budget: s.budget ? Object.assign({}, s.budget) : null,
      fallbackReason: s.fallbackReason,
      lastError: s.lastError,
      history: s.history.slice()
    };
  }

  function createFundedController(opts) {
    opts = opts || {};
    var fetchImpl = opts.fetch || (typeof fetch === 'function' ? fetch.bind(root) : null);
    var onScreenAction = typeof opts.onScreenAction === 'function' ? opts.onScreenAction : function () {};
    var onStateChange = typeof opts.onStateChange === 'function' ? opts.onStateChange : function () {};
    var onStageDirections = typeof opts.onStageDirections === 'function' ? opts.onStageDirections : function () {};
    var getPageManifest = typeof opts.getPageManifest === 'function' ? opts.getPageManifest : null;
    var initialTier = opts.tier || 'premium';

    var state = {
      mode: 'frontier', // 'frontier' | 'manual' | 'paused'
      status: 'idle',   // 'idle' | 'listening' | 'thinking' | 'interrupted' | 'manual'
      activeTopicKey: null,
      highlightedCardId: null,
      evidenceTopicKey: null,
      pendingConfirmDraft: null,
      parkedTopics: [],
      budget: opts.initialBudget ? Object.assign(defaultBudget(initialTier), opts.initialBudget) : loadBudget(initialTier),
      fallbackReason: null,
      lastError: null,
      history: []
    };

    var checkpoints = [];
    var inflightAbort = null;
    var activeRecorder = null;

    function notify() {
      onStateChange(cloneState(state));
    }

    function pushCheckpoint() {
      checkpoints.push({
        activeTopicKey: state.activeTopicKey,
        highlightedCardId: state.highlightedCardId,
        evidenceTopicKey: state.evidenceTopicKey,
        pendingConfirmDraft: state.pendingConfirmDraft ? Object.assign({}, state.pendingConfirmDraft) : null,
        parkedTopics: state.parkedTopics.map(function (p) { return Object.assign({}, p); })
      });
      if (checkpoints.length > 20) checkpoints.shift();
    }

    function revertToLastCheckpoint() {
      var snap = checkpoints.pop();
      if (!snap) {
        state.highlightedCardId = null;
        state.evidenceTopicKey = null;
        state.pendingConfirmDraft = null;
        return;
      }
      state.activeTopicKey = snap.activeTopicKey;
      state.highlightedCardId = snap.highlightedCardId;
      state.evidenceTopicKey = snap.evidenceTopicKey;
      state.pendingConfirmDraft = snap.pendingConfirmDraft;
      state.parkedTopics = snap.parkedTopics || [];
    }

    function addParkedTopic(topicKey, reason) {
      if (!topicKey || topicKey === state.activeTopicKey) return;
      for (var i = 0; i < state.parkedTopics.length; i++) {
        if (state.parkedTopics[i].topic_key === topicKey) {
          if (reason && !state.parkedTopics[i].reason) {
            state.parkedTopics[i].reason = reason;
          }
          return;
        }
      }
      state.parkedTopics.push({ topic_key: topicKey, reason: reason || '' });
      if (state.parkedTopics.length > 8) state.parkedTopics.shift();
    }

    function dismissParkedTopic(topicKey) {
      state.parkedTopics = state.parkedTopics.filter(function (p) { return p.topic_key !== topicKey; });
      notify();
    }

    function selectParkedTopic(topicKey) {
      state.parkedTopics = state.parkedTopics.filter(function (p) { return p.topic_key !== topicKey; });
      state.activeTopicKey = topicKey;
      state.highlightedCardId = null;
      state.evidenceTopicKey = null;
      onScreenAction({ type: 'open_topic', topic_key: topicKey });
      notify();
    }

    function switchToManual(reason) {
      state.mode = 'manual';
      state.status = 'manual';
      state.fallbackReason = reason || 'manual_fallback';
      state.highlightedCardId = null;
      notify();
    }

    function executeActions(actions) {
      if (!Array.isArray(actions)) return [];
      var applied = [];
      for (var i = 0; i < actions.length; i++) {
        var act = actions[i];
        if (!act || ALLOWED_ACTIONS.indexOf(act.type) === -1) continue;
        if (act.type === 'open_topic') {
          state.activeTopicKey = act.topic_key || null;
          state.parkedTopics = state.parkedTopics.filter(function (p) { return p.topic_key !== act.topic_key; });
        } else if (act.type === 'highlight_card') {
          state.highlightedCardId = act.card_id || ('card-' + (act.topic_key || ''));
        } else if (act.type === 'show_evidence') {
          state.activeTopicKey = act.topic_key || state.activeTopicKey;
          state.evidenceTopicKey = act.topic_key || state.activeTopicKey;
        } else if (act.type === 'park_topic') {
          addParkedTopic(act.topic_key, act.reason || '');
        } else if (act.type === 'open_confirm_card') {
          state.pendingConfirmDraft = {
            topic_key: act.topic_key,
            direction: act.direction,
            exact_user_words: act.exact_user_words || '',
            saved: false
          };
        } else if (act.type === 'clear_highlight') {
          state.highlightedCardId = null;
        } else if (act.type === 'revert_screen') {
          revertToLastCheckpoint();
        }
        applied.push(act);
        onScreenAction(act);
      }
      return applied;
    }

    /**
     * Instant Stop-and-Revert Interrupt:
     * Cancels any in-flight request or mic recording, stops TTS if speaking,
     * and reverts the screen to the exact pre-turn checkpoint.
     */
    function stopAndRevert(optsInterrupt) {
      optsInterrupt = optsInterrupt || {};
      if (inflightAbort) {
        try { inflightAbort.abort(); } catch (e) {}
        inflightAbort = null;
      }
      if (activeRecorder && activeRecorder.state === 'recording') {
        try { activeRecorder.stop(); } catch (e) {}
        activeRecorder = null;
      }
      if (root.speechSynthesis && typeof root.speechSynthesis.cancel === 'function') {
        try { root.speechSynthesis.cancel(); } catch (e) {}
      }
      revertToLastCheckpoint();
      state.status = optsInterrupt.switchToManual ? 'manual' : 'interrupted';
      state.mode = optsInterrupt.switchToManual ? 'manual' : 'paused';
      if (optsInterrupt.switchToManual) state.fallbackReason = 'user_interrupt_manual';
      onScreenAction({ type: 'revert_screen' });
      notify();
      return cloneState(state);
    }

    async function sendPayload(payload) {
      if (state.mode === 'manual') {
        var lockReason = String(state.fallbackReason || '');
        var sticky = lockReason === 'user_interrupt_manual' || /budget|turn_cap/.test(lockReason);
        if (sticky) {
          return { mode: 'manual', fallback_to_manual: true, actions: [], budget: state.budget };
        }
        // A single transient AI fallback must not lock the whole session:
        // the next visitor turn tries the AI again.
        state.mode = 'frontier';
        state.fallbackReason = null;
      }
      if (!fetchImpl) {
        switchToManual('fetch_unavailable');
        return { mode: 'manual', fallback_to_manual: true, fallback_reason: 'fetch_unavailable', actions: [], budget: state.budget };
      }

      pushCheckpoint();
      state.status = payload.mode === 'voice' ? 'listening' : 'thinking';
      state.lastError = null;
      notify();

      // Conversation Style preferences from Compass Settings (localStorage).
      var prefs = null;
      try {
        var rawPrefs = root.localStorage && root.localStorage.getItem('pdx_compass_overlay_settings_v1');
        if (true) {
          var parsedPrefs = rawPrefs ? JSON.parse(rawPrefs) : {};
          if (parsedPrefs && typeof parsedPrefs === 'object') {
            prefs = { replyDepth: 'brief', citeSources: true };
            if (parsedPrefs.replyDepth === 'brief' || parsedPrefs.replyDepth === 'deep') prefs.replyDepth = parsedPrefs.replyDepth;
            if (typeof parsedPrefs.citeSources === 'boolean') prefs.citeSources = parsedPrefs.citeSources;
          }
        }
      } catch (e) { prefs = null; }
      var manifest = payload.pageManifest || null;
      if (!manifest && getPageManifest) {
        try { manifest = getPageManifest(); } catch (e) { manifest = null; }
      }
      var reqBody = Object.assign({}, payload, prefs ? { preferences: prefs } : {}, manifest ? { pageManifest: manifest } : {}, {
        budget: {
          tier: state.budget.tier,
          monthKey: state.budget.monthKey,
          spentUsd: state.budget.spentUsd,
          turnsUsed: state.budget.turnsUsed
        }
      });

      inflightAbort = typeof AbortController !== 'undefined' ? new AbortController() : null;
      try {
        var res = await fetchImpl(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(reqBody),
          signal: inflightAbort ? inflightAbort.signal : undefined
        });
        inflightAbort = null;

        if (!res || !res.ok) {
          switchToManual('http_' + (res ? res.status : 'error'));
          return { mode: 'manual', fallback_to_manual: true, fallback_reason: state.fallbackReason, actions: [], budget: state.budget };
        }

        var data = await res.json();
        if (data && data.budget) {
          state.budget = Object.assign({}, state.budget, data.budget);
          saveBudget(state.budget);
        }

        if (data.interrupted) {
          revertToLastCheckpoint();
          state.mode = data.fallback_to_manual ? 'manual' : 'paused';
          state.status = data.fallback_to_manual ? 'manual' : 'interrupted';
          if (data.fallback_to_manual) state.fallbackReason = 'voice_manual_command';
          onScreenAction({ type: 'revert_screen' });
          notify();
          return data;
        }

        if (data.fallback_to_manual || data.mode === 'manual') {
          switchToManual(data.fallback_reason || 'agent_fallback');
          return data;
        }

        var userText = payload.message || data.transcript || '';
        if (userText) {
          state.history.push({ role: 'user', content: userText });
        }
        if (data.reply) {
          state.history.push({ role: 'assistant', content: data.reply });
        }

        executeActions(data.actions);
        if (data.stage_directions && typeof data.stage_directions === 'object') {
          try { onStageDirections(data.stage_directions); } catch (e) {}
        }

        if (Array.isArray(data.suggested_topics)) {
          for (var j = 0; j < data.suggested_topics.length; j++) {
            var st = data.suggested_topics[j];
            if (st && st.topic_key) addParkedTopic(st.topic_key, st.reason || '');
          }
        }

        if (data.proposed_stance && !state.pendingConfirmDraft) {
          state.pendingConfirmDraft = Object.assign({}, data.proposed_stance, { saved: false });
        }

        state.status = 'idle';
        notify();
        return data;
      } catch (err) {
        inflightAbort = null;
        if (err && err.name === 'AbortError') {
          return { interrupted: true, mode: state.mode, actions: [], budget: state.budget };
        }
        state.lastError = String(err && err.message ? err.message : err);
        switchToManual('network_error');
        return { mode: 'manual', fallback_to_manual: true, fallback_reason: 'network_error', actions: [], budget: state.budget };
      }
    }

    function sendTurn(message, turnOpts) {
      if (state.mode === 'paused') state.mode = 'frontier';
      turnOpts = turnOpts || {};
      var p = {
        mode: 'turn',
        message: String(message || ''),
        activeTopicKey: state.activeTopicKey,
        history: state.history.slice(-16)
      };
      if (turnOpts.pageManifest) p.pageManifest = turnOpts.pageManifest;
      return sendPayload(p);
    }

    function sendVoiceAudio(audioBase64, mimeType) {
      if (state.mode === 'paused') state.mode = 'frontier';
      return sendPayload({
        mode: 'voice',
        audioBase64: String(audioBase64 || ''),
        mimeType: mimeType || 'audio/webm',
        activeTopicKey: state.activeTopicKey,
        history: state.history.slice(-16)
      });
    }

    return {
      getState: function () { return cloneState(state); },
      sendTurn: sendTurn,
      sendVoiceAudio: sendVoiceAudio,
      stopAndRevert: stopAndRevert,
      switchToManual: switchToManual,
      executeActions: executeActions,
      dismissParkedTopic: dismissParkedTopic,
      selectParkedTopic: selectParkedTopic,
      clearPendingConfirm: function () {
        state.pendingConfirmDraft = null;
        notify();
      },
      setActiveTopic: function (topicKey) {
        state.activeTopicKey = topicKey || null;
        state.highlightedCardId = null;
        state.evidenceTopicKey = null;
        notify();
      },
      setActiveRecorder: function (rec) {
        activeRecorder = rec || null;
      },
      resumeFrontier: function () {
        state.mode = 'frontier';
        state.status = 'idle';
        state.fallbackReason = null;
        notify();
      }
    };
  }

  root.PDXStanceGuideFunded = {
    ENDPOINT: ENDPOINT,
    ALLOWED_ACTIONS: ALLOWED_ACTIONS,
    createFundedController: createFundedController
  };
})(typeof window !== 'undefined' ? window : globalThis);
