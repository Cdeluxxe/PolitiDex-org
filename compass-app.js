/* ════════════════════════════════════════════════════════════════════════════
   PolitiDex — Compass Live Page Controller (/compass.html)
   ────────────────────────────────────────────────────────────────────────────
   Wires:
     - window.PDXStanceGuideFunded -> POST /api/stance-guide-agent
     - window.PDXCompassPopup -> friendly person-silhouette arrival pop-up
     - window.CORE_NATIONAL_ISSUES (exact canonical order, never alphabetical)
     - window.PDXIssueColors (canonical branch colors only)
     - window.PDXIssueScope (locked PolitiDex scope sentences on show_evidence)
     - MediaRecorder voice capture + waveform indicator
     - Instant Stop & Revert button + Escape hotkey + spoken interrupts
     - Hard Sunlight Confirmation Card (NOTHING saved until explicit click)
     - Transparency Ledger (localStorage + Export JSON + Reset)
   ════════════════════════════════════════════════════════════════════════════ */
(function (root) {
  'use strict';

  var LEDGER_STORAGE_KEY = 'pdx_compass_ledger_v1';

  function escHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function topicMeta(topicKey) {
    var map = root.ISSUE_MAP || {};
    var entry = map[topicKey] || null;
    var label = (entry && entry.label) || topicKey.replace(/_/g, ' ');
    var chip = (entry && entry.chip) || '';
    var core = typeof root.coreIssueForKey === 'function' ? root.coreIssueForKey(topicKey) : null;
    var scopeObj = root.PDXIssueScope && typeof root.PDXIssueScope.forKey === 'function'
      ? root.PDXIssueScope.forKey(topicKey)
      : (root.PDXIssueScope && root.PDXIssueScope.ENTRIES && root.PDXIssueScope.ENTRIES[topicKey]) || null;
    var scopeText = '';
    if (typeof scopeObj === 'string') scopeText = scopeObj;
    else if (scopeObj && typeof scopeObj === 'object') {
      scopeText = scopeObj.scope || scopeObj.summary || scopeObj.in || scopeObj.plain || '';
    }
    var ic = root.PDXIssueColors;
    var skin = ic && typeof ic.skin === 'function' ? ic.skin(topicKey) : { on: false, style: '', attr: '' };
    return {
      key: topicKey,
      label: label,
      chip: chip,
      coreLabel: core ? core.label : '',
      coreKey: core ? core.key : '',
      scopeText: scopeText,
      skin: skin
    };
  }

  function loadLedger() {
    try {
      if (!root.localStorage) return [];
      var raw = root.localStorage.getItem(LEDGER_STORAGE_KEY);
      if (!raw) return [];
      var arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (e) {
      return [];
    }
  }

  function saveLedger(items) {
    try {
      if (root.localStorage) {
        root.localStorage.setItem(LEDGER_STORAGE_KEY, JSON.stringify(items));
      }
    } catch (e) {}
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onloadend = function () {
        var dataUrl = String(reader.result || '');
        var idx = dataUrl.indexOf(',');
        resolve(idx >= 0 ? dataUrl.slice(idx + 1) : dataUrl);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function boot() {
    var doc = root.document;
    if (!doc) return;

    var chatLogEl = doc.getElementById('cp-chat-log');
    var inputEl = doc.getElementById('cp-input');
    var sendBtn = doc.getElementById('cp-send-btn');
    var micBtn = doc.getElementById('cp-mic-btn');
    var micLabelEl = doc.getElementById('cp-mic-label');
    var waveEl = doc.getElementById('cp-wave');
    var stopBtn = doc.getElementById('cp-stop-btn');
    var modePillEl = doc.getElementById('cp-mode-pill');
    var modeToggleBtn = doc.getElementById('cp-mode-toggle');
    var budgetTextEl = doc.getElementById('cp-budget-text');
    var budgetFillEl = doc.getElementById('cp-budget-fill');
    var parkedPanelEl = doc.getElementById('cp-parked-panel');
    var parkedListEl = doc.getElementById('cp-parked-list');
    var stageCardEl = doc.getElementById('cp-active-topic-card');
    var confirmCardEl = doc.getElementById('cp-confirm-card');
    var confirmTopicEl = doc.getElementById('cp-confirm-topic');
    var confirmWordsEl = doc.getElementById('cp-confirm-words');
    var confirmSaveBtn = doc.getElementById('cp-confirm-save');
    var confirmCancelBtn = doc.getElementById('cp-confirm-cancel');
    var dirButtons = Array.prototype.slice.call(doc.querySelectorAll('.cp-dir-btn'));
    var searchEl = doc.getElementById('cp-topic-search');
    var branchesEl = doc.getElementById('cp-branches');
    var ledgerListEl = doc.getElementById('cp-ledger-list');
    var ledgerCountEl = doc.getElementById('cp-ledger-count');
    var exportBtn = doc.getElementById('cp-export-btn');
    var resetBtn = doc.getElementById('cp-reset-btn');
    var reopenPopupBtn = doc.getElementById('cp-reopen-popup');

    var ledger = loadLedger();
    var selectedConfirmDirection = 'support';
    var confirmTopicKey = null;
    var activeRecorder = null;
    var activeStream = null;
    var recordedChunks = [];

    function appendMessage(role, text) {
      if (!chatLogEl || !text) return;
      var div = doc.createElement('div');
      div.className = 'cp-msg cp-msg-' + role;
      var label = role === 'compass' ? 'Compass' : (role === 'user' ? 'You' : 'Status');
      div.innerHTML = '<span class="cp-msg-label">' + escHtml(label) + '</span>' + escHtml(text);
      chatLogEl.appendChild(div);
      chatLogEl.scrollTop = chatLogEl.scrollHeight;
    }

    // Phase 4: guest taste used up → warm Join the People link (never a paywall).
    function appendGuestCapLink(res) {
      if (!chatLogEl || !res || !(res.guest_capped === true || res.account_capped === true || res.member_capped === true || res.ultra_capped === true || res.capped === true)) return;
      var scope = res.scope || (res.ultra_capped ? 'ultra' : res.member_capped ? 'member' : res.account_capped ? 'account' : 'guest');
      var meta = res.guest_cap && typeof res.guest_cap === 'object' ? res.guest_cap
        : res.account_cap && typeof res.account_cap === 'object' ? res.account_cap : res;
      var url = String(meta.ctaUrl || res.ctaUrl || (scope === 'ultra' ? '/me.html#pdx-me-compass-packs' : '/me.html#pdx-me-membership'));
      if (!/^\/[a-z0-9\-._~\/]*(#[a-z0-9\-_]+)?$/i.test(url)) url = '/me.html#pdx-me-membership';
      var div = doc.createElement('div');
      div.className = 'cp-msg cp-msg-system cp-guest-cap';
      div.setAttribute('data-guest-cap', '1');
      var a = doc.createElement('a');
      a.href = url;
      a.className = 'cp-guest-cap-cta';
      a.textContent = String(meta.ctaLabel || res.ctaLabel || 'See Membership & Credit Packs') + ' \u2192';
      var note = scope === 'ultra'
        ? 'Add a non-expiring credit pack to keep going. Voice replies use 2 credits, text replies use 1. '
        : scope === 'member'
          ? 'Upgrade to Grand Jury · Ultra membership or add a non-expiring credit pack. Voice replies use 2 credits, text replies use 1. '
          : scope === 'account'
            ? 'PolitiDex is free to browse, always. Membership, Grand Jury · Ultra membership, or credit packs unlock more Compass. Voice replies use 2 credits, text replies use 1. '
            : 'PolitiDex is free to browse. Joining is free too and unlocks 14 credits a week, and unused credits carry over one week (up to 28). Voice replies use 2 credits, text replies use 1. ';
      div.appendChild(doc.createTextNode(note));
      div.appendChild(a);
      chatLogEl.appendChild(div);
      chatLogEl.scrollTop = chatLogEl.scrollHeight;
    }

    function setConfirmDirection(dir) {
      selectedConfirmDirection = dir || 'unclear';
      dirButtons.forEach(function (btn) {
        btn.setAttribute('aria-pressed', btn.getAttribute('data-dir') === selectedConfirmDirection ? 'true' : 'false');
      });
    }

    function renderBudget(b, al) {
      if (!budgetTextEl || !budgetFillEl) return;
      var a = al || (b && b.daily ? b : null);
      if (a && a.daily && a.daily.limit > 0) {
        var left = Math.max(0, Number(a.daily.limit) - Number(a.daily.used || 0));
        var pctLeft = Math.min(100, Math.max(0, Math.round((left / Number(a.daily.limit)) * 100)));
        var unit = a.unit === 'credits' ? 'credits' : 'replies';
        var pack = Number(a.packCredits || 0);
        budgetTextEl.textContent = (a.tierLabel ? a.tierLabel + ': ' : '') + left + ' ' + unit + (a.weekly ? ' left this week' + (Number(a.weekly.carriedOver) > 0 ? ' (' + Number(a.weekly.carriedOver) + ' carried over)' : '') : ' left today') + (pack > 0 ? ' · ' + pack + ' pack credits' : '');
        budgetFillEl.style.width = pctLeft + '%';
        return;
      }
      budgetTextEl.textContent = 'Compass allowance: only real answers count';
      budgetFillEl.style.width = '100%';
    }

    function renderParkedTopics(list) {
      if (!parkedPanelEl || !parkedListEl) return;
      if (!list || !list.length) {
        parkedPanelEl.hidden = true;
        parkedListEl.innerHTML = '';
        return;
      }
      parkedPanelEl.hidden = false;
      parkedListEl.innerHTML = list.map(function (item) {
        var meta = topicMeta(item.topic_key);
        return (
          '<div class="cp-parked-item"' + meta.skin.attr + '>' +
            '<button type="button" class="cp-parked-go" data-park-open="' + escHtml(item.topic_key) + '">' +
              escHtml(meta.label) +
              (item.reason ? '<small>' + escHtml(item.reason) + '</small>' : '') +
            '</button>' +
            '<button type="button" class="cp-parked-x" aria-label="Dismiss parked topic" data-park-dismiss="' + escHtml(item.topic_key) + '">&times;</button>' +
          '</div>'
        );
      }).join('');
    }

    function renderActiveTopic(state) {
      if (!stageCardEl) return;
      if (!state.activeTopicKey) {
        stageCardEl.removeAttribute('data-ic');
        stageCardEl.removeAttribute('style');
        stageCardEl.classList.remove('is-highlighted');
        stageCardEl.innerHTML =
          '<p class="cp-empty">No topic open yet. Ask Compass a question, speak into the mic, or pick any canonical branch below.</p>';
        return;
      }

      var meta = topicMeta(state.activeTopicKey);
      if (meta.skin.on) {
        stageCardEl.setAttribute('data-ic', 'on');
        stageCardEl.setAttribute('style', meta.skin.style);
      } else {
        stageCardEl.removeAttribute('data-ic');
        stageCardEl.removeAttribute('style');
      }
      stageCardEl.classList.toggle('is-highlighted', Boolean(state.highlightedCardId));

      var showEvidence = state.evidenceTopicKey === state.activeTopicKey;
      var scopeBlock = (showEvidence || meta.scopeText)
        ? '<div class="cp-topic-scope"><strong>PolitiDex Scope' + (showEvidence ? ' (Evidence View)' : '') + ':</strong> ' +
            escHtml(meta.scopeText || meta.chip || 'Canonical PolitiDex issue key: ' + meta.key) +
          '</div>'
        : '';

      stageCardEl.innerHTML =
        '<div class="cp-ic-badge"' + meta.skin.attr + '>' + escHtml(meta.coreLabel || 'PolitiDex Issue') + '</div>' +
        '<h3 class="cp-topic-title">' + escHtml(meta.label) + '</h3>' +
        (meta.chip ? '<p style="margin:0;color:#dce7fa">' + escHtml(meta.chip) + '</p>' : '') +
        scopeBlock +
        '<div style="margin-top:0.85rem;display:flex;flex-wrap:wrap;gap:0.5rem">' +
          '<button type="button" class="cp-btn cp-btn-gold" data-open-manual-confirm="' + escHtml(meta.key) + '">Draft My Stance on This Topic</button>' +
        '</div>';
    }

    function renderConfirmCard(draft) {
      if (!confirmCardEl) return;
      if (!draft || !draft.topic_key) {
        confirmCardEl.hidden = true;
        confirmTopicKey = null;
        return;
      }
      var meta = topicMeta(draft.topic_key);
      confirmTopicKey = draft.topic_key;
      confirmCardEl.hidden = false;
      confirmTopicEl.innerHTML =
        '<span class="cp-ic-badge"' + meta.skin.attr + '>' + escHtml(meta.coreLabel || 'Topic') + '</span> ' +
        '<strong>' + escHtml(meta.label) + '</strong>';
      setConfirmDirection(draft.direction || 'support');
      confirmWordsEl.value = draft.exact_user_words || '';
    }

    function renderLedger() {
      if (!ledgerListEl || !ledgerCountEl) return;
      ledgerCountEl.textContent = String(ledger.length);
      if (!ledger.length) {
        ledgerListEl.innerHTML =
          '<li class="cp-empty">No stances saved yet. Compass NEVER auto-saves — only stances you explicitly confirm appear here.</li>';
        return;
      }
      ledgerListEl.innerHTML = ledger.map(function (entry, idx) {
        var meta = topicMeta(entry.topic_key);
        return (
          '<li class="cp-ledger-item"' + meta.skin.attr + '>' +
            '<div class="cp-ledger-top">' +
              '<span><strong>' + escHtml(meta.label) + '</strong> &middot; ' + escHtml(String(entry.direction || '').toUpperCase()) + '</span>' +
              '<button type="button" class="cp-parked-x" aria-label="Remove stance" data-ledger-del="' + idx + '">&times;</button>' +
            '</div>' +
            (entry.exact_user_words ? '<p class="cp-ledger-quote">&ldquo;' + escHtml(entry.exact_user_words) + '&rdquo;</p>' : '') +
            '<p class="cp-ledger-meta">Confirmed by you &middot; ' + escHtml(entry.confirmed_at || '') + '</p>' +
          '</li>'
        );
      }).join('');
    }

    function renderManualBrowser(filterText) {
      if (!branchesEl) return;
      var cores = Array.isArray(root.CORE_NATIONAL_ISSUES) ? root.CORE_NATIONAL_ISSUES : [];
      var q = String(filterText || '').trim().toLowerCase();
      var ic = root.PDXIssueColors;
      var html = [];

      for (var i = 0; i < cores.length; i++) {
        var branch = cores[i];
        var keys = Array.isArray(branch.keys) ? branch.keys : [];
        var matching = [];
        for (var j = 0; j < keys.length; j++) {
          var meta = topicMeta(keys[j]);
          if (!q || meta.label.toLowerCase().indexOf(q) !== -1 || meta.key.indexOf(q) !== -1 || meta.chip.toLowerCase().indexOf(q) !== -1) {
            matching.push(meta);
          }
        }
        if (q && !matching.length) continue;
        var bSkin = ic && typeof ic.skin === 'function' ? ic.skin(branch.key) : { attr: '' };
        html.push(
          '<details class="cp-branch"' + bSkin.attr + (q ? ' open' : '') + '>' +
            '<summary><span>' + escHtml(branch.label) + '</span><span style="font-size:0.85rem;opacity:0.85">' + matching.length + ' topics</span></summary>' +
            '<div class="cp-branch-chips">' +
              matching.map(function (m) {
                return '<button type="button" class="cp-topic-chip" data-pick-topic="' + escHtml(m.key) + '">' + escHtml(m.label) + '</button>';
              }).join('') +
            '</div>' +
          '</details>'
        );
      }
      branchesEl.innerHTML = html.length ? html.join('') : '<p class="cp-empty">No matching canonical topics found.</p>';
    }

    function renderState(st) {
      if (modePillEl) {
        modePillEl.setAttribute('data-mode', st.mode);
        modePillEl.textContent =
          st.mode === 'frontier' ? ('Compass AI · ' + (st.status === 'thinking' ? 'Thinking…' : st.status === 'listening' ? 'Listening…' : 'Ready')) :
          st.mode === 'paused' ? 'Paused · Reverted' :
          'Manual Mode (Always Open)';
      }
      if (modeToggleBtn) {
        modeToggleBtn.textContent = st.mode === 'manual' ? 'Switch to Compass AI' : 'Switch to Manual Mode';
      }
      renderBudget(st.budget, st.allowance);
      renderParkedTopics(st.parkedTopics);
      renderActiveTopic(st);
      renderConfirmCard(st.pendingConfirmDraft);
    }

    var controller = root.PDXStanceGuideFunded.createFundedController({
      onStateChange: renderState,
      onScreenAction: function (act) {
        if (act && act.type === 'open_confirm_card' && confirmCardEl) {
          try { confirmCardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
        }
      }
    });

    function triggerStopAndRevert(switchToManual) {
      if (activeStream) {
        try { activeStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        activeStream = null;
      }
      if (micBtn) micBtn.setAttribute('data-recording', '0');
      if (waveEl) waveEl.hidden = true;
      if (micLabelEl) micLabelEl.textContent = 'Speak';
      controller.stopAndRevert({ switchToManual: Boolean(switchToManual) });
      appendMessage('system', 'Stopped and reverted the last screen change. Nothing was saved.');
    }

    async function handleSendText(textOverride) {
      var text = String(textOverride != null ? textOverride : (inputEl ? inputEl.value : '')).trim();
      if (!text) return;
      if (inputEl && textOverride == null) inputEl.value = '';
      appendMessage('user', text);

      var st = controller.getState();
      if (st.mode === 'manual') {
        appendMessage('compass', 'You are in Manual Mode — pick any topic below (or switch back to Compass AI) and click Draft My Stance to confirm your words.');
        if (st.activeTopicKey) {
          renderConfirmCard({ topic_key: st.activeTopicKey, direction: 'support', exact_user_words: text, saved: false });
        }
        return;
      }

      var res = await controller.sendTurn(text);
      if (res && res.reply) {
        appendMessage('compass', res.reply);
        appendGuestCapLink(res);
      } else if (res && res.fallback_to_manual) {
        appendMessage('system', 'Switched smoothly to Manual Mode (' + (res.fallback_reason || 'offline') + '). All topics and stances stay 100% available.');
      }
    }

    var micRequestPending = false;
    async function toggleMicRecording() {
      if (activeRecorder && activeRecorder.state === 'recording') {
        try { activeRecorder.stop(); } catch (e) {}
        return;
      }
      if (!root.navigator || !root.navigator.mediaDevices || !root.navigator.mediaDevices.getUserMedia || typeof root.MediaRecorder === 'undefined') {
        appendMessage('system', 'Voice recording is not available in this browser — type your thoughts below or use Manual Mode.');
        return;
      }
      if (micRequestPending) return;
      micRequestPending = true;
      try {
        if (root.PDXCompassOverlay && typeof root.PDXCompassOverlay.interruptForMic === 'function') {
          root.PDXCompassOverlay.interruptForMic();
        }
        try {
          var synth = root.speechSynthesis;
          if (synth && synth.cancel && (synth.speaking || synth.pending)) synth.cancel();
        } catch (e) {}
        activeStream = await root.navigator.mediaDevices.getUserMedia({ audio: true });
        recordedChunks = [];
        var mimeType = (root.MediaRecorder.isTypeSupported && root.MediaRecorder.isTypeSupported('audio/webm')) ? 'audio/webm' : '';
        activeRecorder = mimeType ? new root.MediaRecorder(activeStream, { mimeType: mimeType }) : new root.MediaRecorder(activeStream);
        controller.setActiveRecorder(activeRecorder);

        activeRecorder.ondataavailable = function (ev) {
          if (ev.data && ev.data.size > 0) recordedChunks.push(ev.data);
        };
        activeRecorder.onstop = async function () {
          if (micBtn) micBtn.setAttribute('data-recording', '0');
          if (waveEl) waveEl.hidden = true;
          if (micLabelEl) micLabelEl.textContent = 'Speak';
          if (activeStream) {
            try { activeStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
            activeStream = null;
          }
          if (!recordedChunks.length) return;
          var blob = new Blob(recordedChunks, { type: activeRecorder.mimeType || 'audio/webm' });
          var b64 = await blobToBase64(blob);
          appendMessage('system', 'Listening with Compass frontier audio…');
          var res = await controller.sendVoiceAudio(b64, blob.type || 'audio/webm');
          if (res && res.transcript) appendMessage('user', res.transcript);
          if (res && res.reply) appendMessage('compass', res.reply);
          appendGuestCapLink(res);
        };

        activeRecorder.start();
        if (micBtn) micBtn.setAttribute('data-recording', '1');
        if (waveEl) waveEl.hidden = false;
        if (micLabelEl) micLabelEl.textContent = 'Stop Listening';
      } catch (err) {
        if (activeStream) {
          try { activeStream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
          activeStream = null;
        }
        activeRecorder = null;
        appendMessage('system', 'Microphone permission was not granted — allow microphone access in your browser or Android app settings and try again, or type right here.');
      } finally {
        micRequestPending = false;
      }
    }

    // Wire events
    if (sendBtn) sendBtn.addEventListener('click', function () { handleSendText(); });
    function ensureInputReady(el) {
      if (!el) return;
      el.readOnly = false;
      el.disabled = false;
      if (!el.getAttribute('inputmode')) el.setAttribute('inputmode', 'text');
    }

    function wireMobileKeyboardFocus(el) {
      if (!el) return;
      ensureInputReady(el);
      var hadProgrammaticFocus = false;
      // On iOS Safari / Android Chrome, a stale programmatic .focus() can show a
      // blinking caret without raising the OS soft keyboard. Re-focusing cleanly
      // inside a real user tap (never calling preventDefault) raises the keyboard.
      el.addEventListener('pointerup', function () {
        ensureInputReady(el);
        if (hadProgrammaticFocus && doc.activeElement === el) {
          hadProgrammaticFocus = false;
          try { el.blur(); } catch (e) {}
          try { el.focus(); } catch (e) {}
        }
      });
      el.addEventListener('focus', function () {
        ensureInputReady(el);
      });
      return function focusFromGesture(isDirectUserTap) {
        ensureInputReady(el);
        // Dismiss any fixed popup that could intercept touch/keyboard activation.
        if (root.PDXCompassPopup) root.PDXCompassPopup.dismiss(doc);
        if (!isDirectUserTap && root.innerWidth && root.innerWidth <= 760) {
          hadProgrammaticFocus = true;
          return;
        }
        hadProgrammaticFocus = false;
        try { el.focus(); } catch (e) {}
      };
    }

    var focusYourWords = wireMobileKeyboardFocus(inputEl);
    wireMobileKeyboardFocus(confirmWordsEl);

    if (inputEl) {
      var wordsLabel = doc.querySelector('label[for="cp-input"]');
      if (wordsLabel) {
        wordsLabel.addEventListener('click', function () {
          ensureInputReady(inputEl);
          try { inputEl.focus(); } catch (e) {}
        });
      }
      inputEl.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
          ev.preventDefault();
          handleSendText();
        }
      });
    }
    if (micBtn) micBtn.addEventListener('click', toggleMicRecording);
    if (stopBtn) stopBtn.addEventListener('click', function () { triggerStopAndRevert(false); });
    if (modeToggleBtn) {
      modeToggleBtn.addEventListener('click', function () {
        var st = controller.getState();
        if (st.mode === 'manual') controller.resumeFrontier();
        else controller.switchToManual('user_toggle');
      });
    }

    // Escape hotkey = Instant Stop & Revert
    doc.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') {
        if (root.PDXCompassPopup) root.PDXCompassPopup.dismiss(doc);
        triggerStopAndRevert(false);
      }
    });

    // Starter buttons
    Array.prototype.slice.call(doc.querySelectorAll('.cp-starter-btn')).forEach(function (btn) {
      btn.addEventListener('click', function () {
        handleSendText(btn.getAttribute('data-starter') || btn.textContent);
      });
    });

    // Parked topics click / dismiss
    if (parkedListEl) {
      parkedListEl.addEventListener('click', function (ev) {
        var openBtn = ev.target.closest('[data-park-open]');
        if (openBtn) {
          var key = openBtn.getAttribute('data-park-open');
          controller.selectParkedTopic(key);
          var meta = topicMeta(key);
          appendMessage('compass', 'Circling back to ' + meta.label + ' — where do you stand on this one?');
          return;
        }
        var disBtn = ev.target.closest('[data-park-dismiss]');
        if (disBtn) {
          controller.dismissParkedTopic(disBtn.getAttribute('data-park-dismiss'));
        }
      });
    }

    // Active topic manual confirm button
    if (stageCardEl) {
      stageCardEl.addEventListener('click', function (ev) {
        var btn = ev.target.closest('[data-open-manual-confirm]');
        if (!btn) return;
        var key = btn.getAttribute('data-open-manual-confirm');
        renderConfirmCard({ topic_key: key, direction: 'support', exact_user_words: '', saved: false });
        if (confirmWordsEl) confirmWordsEl.focus();
      });
    }

    // Direction buttons on Hard Sunlight Confirm card
    dirButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        setConfirmDirection(btn.getAttribute('data-dir'));
      });
    });

    // Explicit Hard Sunlight Confirm & Save
    if (confirmSaveBtn) {
      confirmSaveBtn.addEventListener('click', function () {
        if (!confirmTopicKey) return;
        var entry = {
          topic_key: confirmTopicKey,
          direction: selectedConfirmDirection,
          exact_user_words: String(confirmWordsEl ? confirmWordsEl.value : '').trim(),
          confirmed_at: new Date().toLocaleString()
        };
        ledger.unshift(entry);
        saveLedger(ledger);
        renderLedger();
        controller.clearPendingConfirm();
        renderConfirmCard(null);
        appendMessage('system', 'Saved your confirmed stance on ' + topicMeta(entry.topic_key).label + ' to your local Transparency Ledger.');
      });
    }
    if (confirmCancelBtn) {
      confirmCancelBtn.addEventListener('click', function () {
        controller.clearPendingConfirm();
        renderConfirmCard(null);
        appendMessage('system', 'Draft discarded — nothing was saved.');
      });
    }

    // Manual browser search & topic pick
    if (searchEl) {
      searchEl.addEventListener('input', function () {
        renderManualBrowser(searchEl.value);
      });
    }
    if (branchesEl) {
      branchesEl.addEventListener('click', function (ev) {
        var chip = ev.target.closest('[data-pick-topic]');
        if (!chip) return;
        var key = chip.getAttribute('data-pick-topic');
        controller.setActiveTopic(key);
        if (stageCardEl) {
          try { stageCardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
        }
      });
    }

    // Ledger item delete, Export JSON, Reset
    if (ledgerListEl) {
      ledgerListEl.addEventListener('click', function (ev) {
        var del = ev.target.closest('[data-ledger-del]');
        if (!del) return;
        var idx = Number(del.getAttribute('data-ledger-del'));
        if (Number.isInteger(idx) && idx >= 0 && idx < ledger.length) {
          ledger.splice(idx, 1);
          saveLedger(ledger);
          renderLedger();
        }
      });
    }
    if (exportBtn) {
      exportBtn.addEventListener('click', function () {
        var blob = new Blob([JSON.stringify({ exported_at: new Date().toISOString(), stances: ledger }, null, 2)], { type: 'application/json' });
        var url = URL.createObjectURL(blob);
        var a = doc.createElement('a');
        a.href = url;
        a.download = 'politidex-compass-stances.json';
        a.click();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      });
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        ledger = [];
        saveLedger(ledger);
        renderLedger();
        appendMessage('system', 'Transparency Ledger cleared.');
      });
    }
    if (reopenPopupBtn) {
      reopenPopupBtn.addEventListener('click', function () {
        if (root.PDXCompassPopup) {
          root.PDXCompassPopup.show({
            onStart: function () { if (focusYourWords) focusYourWords(true); }
          });
        }
      });
    }

    // Initial paint
    renderState(controller.getState());
    renderManualBrowser('');
    renderLedger();
    appendMessage(
      'compass',
      "Welcome! I'm Compass — your moral-compass guide on PolitiDex. Tell me what's on your mind, ask a question, or start a friendly two-sided debate. If you touch on extra issues along the way, I'll park them right here so nothing gets lost — and I will NEVER save a stance until you click Confirm & Save."
    );

    // Mount friendly person-silhouette arrival pop-up
    if (root.PDXCompassPopup) {
      root.PDXCompassPopup.mount({
        onStart: function () {
          if (focusYourWords) focusYourWords(true);
        }
      });
    }
  }

  root.PDXCompassApp = {
    LEDGER_STORAGE_KEY: LEDGER_STORAGE_KEY,
    boot: boot,
    ensureInputReady: function (el) {
      if (!el) return;
      el.readOnly = false;
      el.disabled = false;
      if (!el.getAttribute('inputmode')) el.setAttribute('inputmode', 'text');
    }
  };

  if (root.document) {
    if (root.document.readyState === 'loading') {
      root.document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
