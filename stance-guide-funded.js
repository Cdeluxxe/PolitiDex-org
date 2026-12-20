/* ═══════════════════════════════════════════════════════════════════════════
   stance-guide-funded.js — FUNDED-SCALE CONVERSATIONAL STANCE GUIDE CONTROLLER
   ───────────────────────────────────────────────────────────────────────────
   Client runtime for the frontier-model voice + thinking Stance Guide:
     · Frontier open-ended turns + voice audio input via /api/stance-guide-agent
     · Structured screen-control actions (open_topic, highlight_card,
       show_evidence, open_confirm_card, clear_highlight, revert_screen)
     · Instant Stop-and-Revert Interrupt (aborts in-flight fetch/mic/TTS and
       restores the exact pre-turn UI checkpoint)
     · Default-to-Manual Fallback (switches cleanly to manual mode on any
       gateway error, mic refusal, or user toggle without losing state)
     · Hard Sunlight Transparency Rule: AI actions can NEVER write or confirm
       a stance — only an explicit user click on Confirm & Save writes.
   ═══════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  var ENDPOINT = '/api/stance-guide-agent';
  var ALLOWED_ACTIONS = {
    open_topic: true,
    highlight_card: true,
    show_evidence: true,
    open_confirm_card: true,
    clear_highlight: true,
    revert_screen: true
  };

  function cloneState(s) {
    return JSON.parse(JSON.stringify(s));
  }

  function createFundedController(opts) {
    opts = opts || {};
    var fetchImpl = opts.fetch || (typeof fetch === 'function' ? fetch.bind(root) : null);
    var onScreenAction = typeof opts.onScreenAction === 'function' ? opts.onScreenAction : function () {};
    var onStateChange = typeof opts.onStateChange === 'function' ? opts.onStateChange : function () {};

    var state = {
      mode: opts.initialMode || 'frontier', // 'frontier' | 'manual' | 'paused'
      status: 'idle',                       // 'idle' | 'listening' | 'thinking' | 'interrupted' | 'manual'
      activeTopicKey: null,
      highlightedCardId: null,
      evidenceTopicKey: null,
      pendingConfirmDraft: null,            // never saved until explicit user click
      history: [],
      lastError: null,
      fallbackReason: null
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
        pendingConfirmDraft: state.pendingConfirmDraft ? cloneState(state.pendingConfirmDraft) : null
      });
      if (checkpoints.length > 20) checkpoints.shift();
    }

    function revertToLastCheckpoint() {
      var prev = checkpoints.pop();
      if (prev) {
        state.activeTopicKey = prev.activeTopicKey;
        state.highlightedCardId = prev.highlightedCardId;
        state.evidenceTopicKey = prev.evidenceTopicKey;
        state.pendingConfirmDraft = prev.pendingConfirmDraft;
      } else {
        state.highlightedCardId = null;
        state.pendingConfirmDraft = null;
      }
      onScreenAction({ type: 'revert_screen', restored: cloneState(state) });
    }

    function switchToManual(reason) {
      state.mode = 'manual';
      state.status = 'manual';
      state.fallbackReason = reason || 'user_requested';
      state.highlightedCardId = null;
      notify();
      return cloneState(state);
    }

    function executeActions(actions) {
      if (!Array.isArray(actions)) return [];
      var applied = [];
      for (var i = 0; i < actions.length; i++) {
        var act = actions[i];
        if (!act || !ALLOWED_ACTIONS[act.type]) continue;
        if (act.type === 'open_topic' && act.topic_key) {
          state.activeTopicKey = act.topic_key;
        } else if (act.type === 'highlight_card') {
          state.highlightedCardId = act.card_id || ('card-' + (act.topic_key || ''));
          if (act.topic_key) state.activeTopicKey = act.topic_key;
        } else if (act.type === 'show_evidence' && act.topic_key) {
          state.evidenceTopicKey = act.topic_key;
        } else if (act.type === 'open_confirm_card' && act.topic_key) {
          // Hard Sunlight rule: only stages an unconfirmed draft; never saves
          state.pendingConfirmDraft = {
            topic_key: act.topic_key,
            direction: act.direction || 'unclear',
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
      notify();
      return cloneState(state);
    }

    async function sendPayload(payload) {
      if (state.mode === 'manual') {
        return { mode: 'manual', fallback_to_manual: true, actions: [] };
      }
      if (!fetchImpl) {
        switchToManual('fetch_unavailable');
        return { mode: 'manual', fallback_to_manual: true, fallback_reason: 'fetch_unavailable', actions: [] };
      }

      pushCheckpoint();
      state.status = 'thinking';
      state.lastError = null;
      notify();

      inflightAbort = typeof AbortController !== 'undefined' ? new AbortController() : null;
      try {
        var res = await fetchImpl(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
          signal: inflightAbort ? inflightAbort.signal : undefined
        });
        inflightAbort = null;

        if (!res || !res.ok) {
          switchToManual('http_' + (res ? res.status : 'error'));
          return { mode: 'manual', fallback_to_manual: true, fallback_reason: state.fallbackReason, actions: [] };
        }

        var data = await res.json();
        if (data.interrupted) {
          revertToLastCheckpoint();
          state.status = data.fallback_to_manual ? 'manual' : 'interrupted';
          state.mode = data.fallback_to_manual ? 'manual' : 'paused';
          notify();
          return data;
        }

        if (data.fallback_to_manual) {
          switchToManual(data.fallback_reason || 'gateway_fallback');
          return data;
        }

        if (data.transcript) {
          state.history.push({ role: 'user', content: data.transcript });
        } else if (payload.message) {
          state.history.push({ role: 'user', content: payload.message });
        }
        if (data.reply) {
          state.history.push({ role: 'assistant', content: data.reply });
        }

        executeActions(data.actions);
        if (data.proposed_stance && !state.pendingConfirmDraft) {
          state.pendingConfirmDraft = Object.assign({}, data.proposed_stance, { saved: false });
        }

        state.status = 'idle';
        notify();
        return data;
      } catch (err) {
        inflightAbort = null;
        if (err && err.name === 'AbortError') {
          return { interrupted: true, mode: state.mode, actions: [] };
        }
        state.lastError = String(err && err.message ? err.message : err);
        switchToManual('network_error');
        return { mode: 'manual', fallback_to_manual: true, fallback_reason: 'network_error', actions: [] };
      }
    }

    function sendTurn(message) {
      return sendPayload({
        mode: 'turn',
        message: String(message || ''),
        activeTopicKey: state.activeTopicKey,
        history: state.history.slice(-16)
      });
    }

    function sendVoiceAudio(audioBase64, mimeType) {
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
