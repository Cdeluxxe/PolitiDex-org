/* ═══════════════════════════════════════════════════════════════════════════
   submit-evidence.js — SUBMIT EVIDENCE, OFF THE FRONT PAGE
   ───────────────────────────────────────────────────────────────────────────
   The Submit Evidence tool ("Hold them accountable": the tabbed community chat
   and the multi-AI claim check) used to be a closed section of index.html, so
   its two engines ran only there: the chat lived in like-dislike.js and the
   claim check was an inline block near the bottom of the homepage. The tool
   is now a section of the receipts room, /evidence#submit (evidence.html), and
   this file is both engines, MOVED VERBATIM rather than rewritten:

     · _timeAgo, _nameColor and the LIVE COMMUNITY CHAT SYSTEM — from
       like-dislike.js, which no longer carries the chat (nothing on the front
       page renders it any more, so it no longer opens a Firestore listener
       there for a section nobody can see);
     · the MULTI-AI VERIFICATION logic (openMultiAIVerify, closeVerifyModal,
       openVerifyFromProfile and the retired stubs) — from index.html.

   Same globals, same Firestore collection (comments_v2), same localStorage
   keys, same markup ids. Loaded only by evidence.html.
   ═══════════════════════════════════════════════════════════════════════════ */
  function _timeAgo(date) {
    var s = Math.floor((Date.now() - date.getTime()) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + 'm ago';
    if (s < 86400) return Math.floor(s / 3600) + 'h ago';
    if (s < 604800) return Math.floor(s / 86400) + 'd ago';
    return date.toLocaleDateString();
  }

  function _nameColor(name) {
    var h = 0;
    for (var i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
    h = Math.abs(h) % 360;
    return 'hsl(' + h + ', 50%, 35%)';
  }

  // ════════════════════════════════════════════════════════
  // LIVE COMMUNITY CHAT SYSTEM
  // Real-time tabbed chat with replies, likes, dislikes
  // ════════════════════════════════════════════════════════
  var _currentChatPid = 'chat_promise_breaks';
  var _chatUnsubscribe = null;
  var _chatReplyToId = null;
  var _chatVotes = JSON.parse(localStorage.getItem('pdx_chat_votes') || '{}');
  var _chatMessagesList = [];
  var _chatDbList = [];
  // New messages go only to the server, which applies the shared content filter.
  function _chatServerPost(payload) {
    var A = window.PDXPostAuth;
    if (!A) return Promise.reject(new Error('Sign in to do that.'));
    return A.post('/api/legacy-comments', payload).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok || !data.comment) throw new Error(data.error || 'Could not post this. Please try again.');
        return data.comment;
      });
    });
  }
  function _chatLoad(pid) {
    if (!pid) return Promise.resolve([]);
    return fetch('/api/legacy-comments?pid=' + encodeURIComponent(pid))
      .then(function (res) { if (!res.ok) throw new Error('Could not load comments'); return res.json(); })
      .then(function (data) { return Array.isArray(data.comments) ? data.comments : []; });
  }
  function _chatVote(id, likes, dislikes) {
    var A = window.PDXPostAuth;
    if (!A) return Promise.resolve();
    return A.post('/api/legacy-comments/vote', { id: id, likes: likes, dislikes: dislikes }).catch(function () {});
  }
  function _chatMerge(a, b) {
    var out = a.slice(), ids = {};
    a.forEach(function (m) { ids[m.id] = true; });
    b.forEach(function (m) { if (!ids[m.id]) { ids[m.id] = true; out.push(m); } });
    return out;
  }

  var _chatDbTimer = null;
  var _chatLoaded = false;
  var _chatPending = [];
  function _chatSignature(list) {
    return list.map(function (m) { return m.id + ':' + m.likes + ':' + m.dislikes; }).sort().join('|');
  }
  // The server endpoint returns every message for this chat: the older Firestore
  // messages (read by the server) plus messages stored in the site database.
  function _loadChatDb() {
    var pid = _currentChatPid;
    return _chatLoad(pid).then(function (list) {
      if (pid !== _currentChatPid) return;
      var ids = {};
      list.forEach(function (m) { ids[m.id] = true; });
      _chatPending = _chatPending.filter(function (m) { return m.pid === pid && !ids[m.id]; });
      var next = _chatMerge(list, _chatPending);
      var changed = !_chatLoaded || _chatSignature(next) !== _chatSignature(_chatMessagesList);
      _chatMessagesList = next;
      _chatDbList = list;
      _chatLoaded = true;
      if (changed) renderChatMessages();
    }).catch(function (err) {
      console.warn("Chat read failed:", err);
      if (!_chatLoaded && pid === _currentChatPid) renderChatMessages();
    });
  }

  function _chatRequiresSignIn() {
    return window.PDXPostAuth ? !window.PDXPostAuth.requireUser() : true;
  }

  function _syncChatComposerAuth() {
    var A = window.PDXPostAuth;
    if (!A) return;
    var name = document.getElementById('chat-name-input');
    if (!name) return;
    var form = name.parentNode && name.parentNode.parentNode;
    if (!form) return;
    A.composer('chat-signin-prompt', {
      anchor: 'chat-name-input',
      container: function () { return form; },
      targets: function () { return [form]; },
      name: 'chat-name-input'
    });
  }

  function initChatSystem() {
    var nameInput = document.getElementById('chat-name-input');
    if (nameInput) {
      nameInput.value = localStorage.getItem('pdx_comment_name') || localStorage.getItem('pdx_chat_name') || '';
    }
    
    // Listen for name input changes to sync with comment system name
    nameInput?.addEventListener('input', function(e) {
      localStorage.setItem('pdx_chat_name', e.target.value.trim());
      localStorage.setItem('pdx_comment_name', e.target.value.trim());
    });

    if (window.PDXPostAuth) _syncChatComposerAuth();
    else if (document.readyState !== 'complete') document.addEventListener('DOMContentLoaded', _syncChatComposerAuth, { once: true });
    startChatRealtimeListener();
  }

  function switchChatTab(pid) {
    if (_currentChatPid === pid) return;
    _currentChatPid = pid;

    // Update active tab styling
    document.querySelectorAll('.chat-tab-btn').forEach(function(btn) {
      btn.classList.remove('active');
    });
    var activeBtn = document.getElementById('tab-' + pid);
    if (activeBtn) activeBtn.classList.add('active');

    // Update stream title text
    var titleEl = document.getElementById('chat-stream-title');
    if (titleEl) {
      var labels = {
        'chat_promise_breaks': 'Promise Breaks & Flip-Flops Chat',
        'chat_legislation_voting': 'Legislation & Voting Record Chat',
        'chat_constitutional_rights': 'Constitutional Rights & Freedoms Chat',
        'chat_local_state': 'Local & State Issues Chat'
      };
      titleEl.textContent = labels[pid] || 'Live Community Chat';
    }

    cancelChatReply();
    startChatRealtimeListener();
  }

  function startChatRealtimeListener() {
    _chatMessagesList = [];
    _chatDbList = [];
    _chatPending = [];
    _chatLoaded = false;
    if (_chatUnsubscribe) {
      _chatUnsubscribe();
      _chatUnsubscribe = null;
    }

    var container = document.getElementById('chat-messages-container');
    if (container) {
      container.innerHTML = '<div class="text-center py-8 text-steel-500 text-sm">Connecting to live stream...</div>';
    }

    // Messages are read through the server, never straight from Firestore:
    // the live rules do not let browsers read comments_v2.
    _loadChatDb();
    if (!_chatDbTimer) {
      _chatDbTimer = setInterval(function () {
        if (!document.hidden && document.getElementById('chat-messages-container')) _loadChatDb();
      }, 15000);
    }
  }

  function renderChatMessages() {
    var container = document.getElementById('chat-messages-container');
    if (!container) return;

    if (!_chatMessagesList || _chatMessagesList.length === 0) {
      container.innerHTML = '<div class="text-center py-8 text-steel-500 text-sm">No messages yet. Be the first to start the debate!</div>';
      return;
    }

    // Build hierarchical replies map
    var rootMessages = [];
    var repliesByParent = {};

    _chatMessagesList.forEach(function(m) {
      if (m.parent_id) {
        if (!repliesByParent[m.parent_id]) {
          repliesByParent[m.parent_id] = [];
        }
        repliesByParent[m.parent_id].push(m);
      } else {
        rootMessages.push(m);
      }
    });

    // Sort root messages oldest first (ascending) so scrolling down shows latest messages
    rootMessages.sort(function(a, b) {
      return (a.created_at || 0) - (b.created_at || 0);
    });

    // Sort replies oldest first too
    Object.keys(repliesByParent).forEach(function(pId) {
      repliesByParent[pId].sort(function(a, b) {
        return (a.created_at || 0) - (b.created_at || 0);
      });
    });

    container.innerHTML = '';
    
    rootMessages.forEach(function(rm) {
      var rootNode = buildChatMessageNode(rm, false);
      container.appendChild(rootNode);

      // Render nested replies
      var replies = repliesByParent[rm.id] || [];
      if (replies.length > 0) {
        var repliesWrapper = document.createElement('div');
        repliesWrapper.className = 'ml-6 sm:ml-10 mt-1.5 pl-3 border-l-2 border-white/5 space-y-2';
        replies.forEach(function(rep) {
          var repNode = buildChatMessageNode(rep, true, rm.id);
          repliesWrapper.appendChild(repNode);
        });
        container.appendChild(repliesWrapper);
      }
    });

    // Scroll to the bottom of the container
    setTimeout(function() {
      container.scrollTop = container.scrollHeight;
    }, 100);
  }

  function buildChatMessageNode(m, isReply, rootId) {
    var item = document.createElement('div');
    item.className = 'py-2 px-3 rounded-xl border border-white/5 bg-white/[0.01] hover:bg-white/[0.015] transition-colors';

    var ts = m.created_at ? _timeAgo(new Date(m.created_at)) : 'just now';

    var flexRow = document.createElement('div');
    flexRow.className = 'flex gap-2.5';

    // Avatar
    var avatar = document.createElement('div');
    avatar.className = 'w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white flex-shrink-0 mt-0.5 shadow-sm';
    avatar.style.background = _nameColor(m.name || 'Anonymous');
    avatar.textContent = (m.name || 'A')[0].toUpperCase();
    flexRow.appendChild(avatar);

    // Content
    var contentCol = document.createElement('div');
    contentCol.className = 'flex-1 min-w-0';

    // Header
    var header = document.createElement('div');
    header.className = 'flex items-center gap-1.5 mb-0.5';
    
    var nameSpan = document.createElement('span');
    nameSpan.className = 'font-condensed text-[12px] font-700 text-white tracking-wide';
    nameSpan.textContent = m.name || 'Anonymous';
    header.appendChild(nameSpan);

    var tsSpan = document.createElement('span');
    tsSpan.className = 'text-steel-500 text-[9px] font-condensed tracking-wider';
    tsSpan.textContent = ts;
    header.appendChild(tsSpan);
    contentCol.appendChild(header);

    // Body text
    var bodyP = document.createElement('p');
    bodyP.className = 'text-xs text-steel-200 leading-relaxed font-body break-words';
    bodyP.textContent = m.text || '';
    contentCol.appendChild(bodyP);

    // Actions
    var actions = document.createElement('div');
    actions.className = 'flex items-center gap-2.5 mt-1';

    // Likes
    var likeBtn = document.createElement('button');
    likeBtn.className = 'flex items-center gap-0.5 text-steel-500 hover:text-green-400 active:scale-90 transition-all text-[10px] font-condensed font-600 h-auto min-h-0';
    likeBtn.style.minHeight = 'unset';
    var hasLiked = _chatVotes[m.id] === 'like';
    if (hasLiked) {
      likeBtn.classList.add('text-green-400');
      likeBtn.innerHTML = '<svg class="w-3.5 h-3.5 fill-green-400/20 text-green-400" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-2.3H14z M4 15v7"/></svg> ' + (m.likes || 0);
    } else {
      likeBtn.innerHTML = '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 9V5a3 3 0 00-3-3l-4 9v11h11.28a2 2 0 002-1.7l1.38-9a2 2 0 00-2-2.3H14z M4 15v7"/></svg> ' + (m.likes || 0);
    }
    likeBtn.onclick = function() { voteChatMessage(m.id, 'like'); };
    actions.appendChild(likeBtn);

    // Dislikes
    var dislikeBtn = document.createElement('button');
    dislikeBtn.className = 'flex items-center gap-0.5 text-steel-500 hover:text-red-400 active:scale-90 transition-all text-[10px] font-condensed font-600 h-auto min-h-0';
    dislikeBtn.style.minHeight = 'unset';
    var hasDisliked = _chatVotes[m.id] === 'dislike';
    if (hasDisliked) {
      dislikeBtn.classList.add('text-red-400');
      dislikeBtn.innerHTML = '<svg class="w-3.5 h-3.5 fill-red-400/20 text-red-400" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 15v4a3 3 0 003 3l4-9V2H5.72a2 2 0 00-2 1.7l-1.38 9a2 2 0 002 2.3H10z M20 2v7"/></svg> ' + (m.dislikes || 0);
    } else {
      dislikeBtn.innerHTML = '<svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 15v4a3 3 0 003 3l4-9V2H5.72a2 2 0 00-2 1.7l-1.38 9a2 2 0 002 2.3H10z M20 2v7"/></svg> ' + (m.dislikes || 0);
    }
    dislikeBtn.onclick = function() { voteChatMessage(m.id, 'dislike'); };
    actions.appendChild(dislikeBtn);

    // Reply
    var replyBtn = document.createElement('button');
    replyBtn.className = 'text-steel-500 hover:text-white text-[9px] font-condensed font-700 tracking-wider uppercase px-1.5 py-0.5 rounded hover:bg-white/5 transition-all ml-1 h-auto min-h-0';
    replyBtn.style.minHeight = 'unset';
    replyBtn.textContent = 'Reply';
    replyBtn.onclick = function() {
      var parentId = isReply ? rootId : m.id;
      startChatReply(parentId, m.name);
    };
    actions.appendChild(replyBtn);
    item.setAttribute('data-ugc-report', 'chat_message');
    item.setAttribute('data-ugc-report-id', String(m.id));

    contentCol.appendChild(actions);
    flexRow.appendChild(contentCol);
    item.appendChild(flexRow);

    return item;
  }

  function startChatReply(msgId, authorName) {
    if (_chatRequiresSignIn()) return;
    _chatReplyToId = msgId;
    var ind = document.getElementById('chat-reply-indicator');
    if (ind) {
      ind.classList.remove('hidden');
      document.getElementById('chat-reply-to-name').textContent = authorName || 'Anonymous';
    }
    var msgInput = document.getElementById('chat-message-input');
    if (msgInput) {
      msgInput.value = '@' + authorName + ' ';
      msgInput.focus();
    }
  }

  function cancelChatReply() {
    _chatReplyToId = null;
    var ind = document.getElementById('chat-reply-indicator');
    if (ind) ind.classList.add('hidden');
    var msgInput = document.getElementById('chat-message-input');
    if (msgInput && msgInput.value.startsWith('@')) {
      msgInput.value = '';
    }
  }

  function voteChatMessage(msgId, voteType) {
    if (_chatRequiresSignIn()) return;
    var currentVote = _chatVotes[msgId];
    var likeChange = 0;
    var dislikeChange = 0;

    if (currentVote === voteType) {
      delete _chatVotes[msgId];
      if (voteType === 'like') likeChange = -1;
      else dislikeChange = -1;
    } else {
      if (currentVote === 'like') likeChange = -1;
      else if (currentVote === 'dislike') dislikeChange = -1;

      _chatVotes[msgId] = voteType;
      if (voteType === 'like') likeChange += 1;
      else dislikeChange += 1;
    }

    localStorage.setItem('pdx_chat_votes', JSON.stringify(_chatVotes));

    // Update local list instantly
    for (var i = 0; i < _chatMessagesList.length; i++) {
      if (_chatMessagesList[i].id === msgId) {
        _chatMessagesList[i].likes = Math.max(0, (_chatMessagesList[i].likes || 0) + likeChange);
        _chatMessagesList[i].dislikes = Math.max(0, (_chatMessagesList[i].dislikes || 0) + dislikeChange);
        break;
      }
    }
    renderChatMessages();

    _chatDbList.forEach(function (m) {
      if (m.id === msgId) {
        m.likes = Math.max(0, (m.likes || 0) + likeChange);
        m.dislikes = Math.max(0, (m.dislikes || 0) + dislikeChange);
      }
    });
    // Every vote goes through the server, which updates the database row or the
    // Firestore message. Browsers cannot write comments_v2 directly.
    _chatVote(msgId, likeChange, dislikeChange);
  }

  var _chatSubmitting = false;
  function submitChatMessage() {
    if (_chatRequiresSignIn()) return;
    var nameInput = document.getElementById('chat-name-input');
    var msgInput = document.getElementById('chat-message-input');
    var errAlert = document.getElementById('chat-error-alert');
    var errText = document.getElementById('chat-error-text');

    if (!nameInput || !msgInput || _chatSubmitting) return;

    var name = nameInput.value.trim();
    var text = msgInput.value.trim();

    function fail(message) {
      errText.textContent = message;
      errAlert?.classList.remove('hidden');
    }
    if (!name) { fail('Please enter your display name.'); return; }
    if (!text || text.length < 2) { fail('Please enter a message (at least 2 characters).'); return; }

    errAlert?.classList.add('hidden');
    _chatSubmitting = true;
    var pid = _currentChatPid;
    return _chatServerPost({ kind: 'chat', pid: pid, name: name, text: text, parent_id: _chatReplyToId || null })
      .then(function (newMsg) {
        localStorage.setItem('pdx_chat_name', newMsg.name);
        localStorage.setItem('pdx_comment_name', newMsg.name);
        if (msgInput.value.trim() === text) {
          msgInput.value = '';
          cancelChatReply();
        }
        if (pid === _currentChatPid) {
          _chatPending = _chatMerge(_chatPending, [Object.assign({ pid: pid }, newMsg)]);
          _chatMessagesList = _chatMerge(_chatMessagesList, [newMsg]);
          _chatLoaded = true;
          renderChatMessages();
        }
      })
      .catch(function (err) {
        fail((err && err.message) || 'Could not post this. Please try again.');
      })
      .finally(function () { _chatSubmitting = false; });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initChatSystem);
  } else {
    initChatSystem();
  }

  // ═══════════════════ MULTI-AI VERIFICATION — LOGIC ═══════
  (function() {
    var VERDICT_COLORS = {
      'Likely True': '#4ade80', 'Mostly True': '#86efac', 'Mixed': '#f5c842',
      'Unverifiable': '#9fb4d4', 'Mostly False': '#fb923c', 'Likely False': '#f87171',
      'Inconclusive': '#9fb4d4', 'No response': '#64748b'
    };
    var MODEL_STYLES = {
      claude: { color: '#93c5fd', bg: 'rgba(59,130,246,0.12)', border: 'rgba(99,179,237,0.3)', icon: '🔵' },
      gemini: { color: '#c4b5fd', bg: 'rgba(167,139,250,0.12)', border: 'rgba(167,139,250,0.3)', icon: '✦' },
      gpt:    { color: '#6ee7b7', bg: 'rgba(52,211,153,0.12)', border: 'rgba(52,211,153,0.3)', icon: '⚡' }
    };

    function esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }

    function setVerifyError(msg) {
      var el = document.getElementById('verify-error');
      document.getElementById('verify-error-text').textContent = msg;
      el.classList.remove('hidden');
    }
    function clearVerifyError() {
      document.getElementById('verify-error').classList.add('hidden');
    }

    // opts: { politician, office, claim, showPoliticianInput }
    window.openMultiAIVerify = function(opts) {
      opts = opts || {};
      var overlay = document.getElementById('verify-overlay');
      var ctx = document.getElementById('verify-context-label');
      var polWrap = document.getElementById('verify-politician-wrap');
      var polInput = document.getElementById('verify-politician-input');
      var claimInput = document.getElementById('verify-claim-input');
      var chips = document.getElementById('verify-chips');

      // Reset state
      clearVerifyError();
      document.getElementById('verify-results').classList.add('hidden');
      document.getElementById('verify-results').innerHTML = '';
      document.getElementById('verify-loading').classList.add('hidden');

      // Stash context for the request
      overlay._verifyPolitician = opts.politician || '';
      overlay._verifyOffice = opts.office || '';

      if (opts.politician) {
        ctx.textContent = opts.politician + (opts.office ? ' · ' + opts.office.replace(/^[^\w]*/, '') : '');
      } else {
        ctx.textContent = 'Cross-reference a claim across leading AI models';
      }

      if (opts.showPoliticianInput) {
        polWrap.style.display = 'block';
        if (polInput) polInput.value = opts.politician || '';
      } else {
        polWrap.style.display = 'none';
      }

      claimInput.value = opts.claim || '';

      chips.innerHTML = '';
      chips.style.display = 'none';

      overlay.style.display = 'flex';
      overlay.style.alignItems = 'center';
      overlay.style.justifyContent = 'center';
      overlay.style.opacity = '0';
      document.body.style.overflow = 'hidden';
      requestAnimationFrame(function() { requestAnimationFrame(function() {
        overlay.style.transition = 'opacity 0.22s ease';
        overlay.style.opacity = '1';
      }); });
    };

    window.closeVerifyModal = function() {
      var overlay = document.getElementById('verify-overlay');
      overlay.style.opacity = '0';
      setTimeout(function() {
        overlay.style.display = 'none';
        var others = ['modal-overlay', 'comment-overlay', 'auth-overlay', 'evidence-overlay'];
        var anyOpen = others.some(function(id) {
          var el = document.getElementById(id);
          return el && el.style.display !== 'none' && el.style.display !== '';
        });
        if (!anyOpen) document.body.style.overflow = '';
      }, 220);
    };

    // Open the verifier prefilled from a politician profile (Promise Tracker).
    window.openVerifyFromProfile = function(pid) {
      var p = (typeof PROFILES !== 'undefined') ? PROFILES[pid] : null;
      if (!p) { window.openMultiAIVerify({ showPoliticianInput: true }); return; }
      window.openMultiAIVerify({
        politician: p.name,
        office: (p.office || '') + (p.state ? ' · ' + p.state : ''),
        claim: ''
      });
    };

    // ── RETIRED: MULTI-AI FULL PROFILE VERIFICATION ─────────────────
    // This produced a fabricated "Trust Score": a weighted percentage assembled on
    // the client out of hand-written prose, behind a 1500ms delay that imitated
    // network latency. On a product whose premise is that every figure traces to a
    // roll-call vote, an official filing or a dated public statement, that was a
    // second primary score with no record behind it.
    //
    // The whole subsystem is gone: the ProfileVerifier object and its per-provider
    // score arithmetic, renderProfileVerifyPanel and its helpers, and the
    // #profile-verify-overlay markup. Only this stub remains.
    //
    // The NAME is kept deliberately, and only as a warning. Any surface still
    // holding a reference — a cached page, an onclick attribute in someone's branch
    // — degrades to a console warning instead of a TypeError that takes out the rest
    // of its handler. It must never grow a body again: the real methodology control
    // is PDXConsistency.openMethodology(), which explains figures that have records
    // behind them.
    window.openFullProfileVerify = function() {
      console.warn('[PolitiDex] openFullProfileVerify was retired — it produced a fabricated Trust Score. Use PDXConsistency.openMethodology() instead.');
    };

    window.runMultiAIVerification = function() {
      var overlay = document.getElementById('verify-overlay');
      var claim = (document.getElementById('verify-claim-input').value || '').trim();
      var polInput = document.getElementById('verify-politician-input');
      var politician = overlay._verifyPolitician || '';
      if (document.getElementById('verify-politician-wrap').style.display !== 'none' && polInput) {
        politician = (polInput.value || '').trim() || politician;
      }
      var office = overlay._verifyOffice || '';

      clearVerifyError();
      if (!claim || claim.length < 6) {
        setVerifyError('Please enter a specific claim or promise to verify (at least a few words).');
        return;
      }

      var btn = document.getElementById('verify-run-btn');
      var label = document.getElementById('verify-run-label');
      btn.disabled = true; btn.style.opacity = '0.65';
      label.textContent = 'Verifying…';
      document.getElementById('verify-results').classList.add('hidden');
      document.getElementById('verify-loading').classList.remove('hidden');

      fetch('/api/verify-claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ politician: politician, office: office, claim: claim })
      })
      .then(function(res) {
        return res.json().then(function(data) {
          if (!res.ok || !data.ok) throw new Error(data && data.error ? data.error : 'Verification service is temporarily unavailable.');
          return data;
        });
      })
      .then(function(data) {
        renderVerifyResults(data);
      })
      .catch(function(err) {
        document.getElementById('verify-loading').classList.add('hidden');
        setVerifyError(err.message || 'Could not reach the verification service. Please try again shortly.');
      })
      .finally(function() {
        btn.disabled = false; btn.style.opacity = '1';
        label.textContent = 'Run AI Verification Again';
        document.getElementById('verify-loading').classList.add('hidden');
      });
    };

    function confidenceBar(conf, color) {
      conf = Math.max(0, Math.min(100, conf || 0));
      return '<div style="height:5px;background:rgba(10,15,30,0.8);border-radius:999px;overflow:hidden;margin-top:0.35rem;">' +
        '<div style="height:100%;width:' + conf + '%;background:' + color + ';border-radius:999px;transition:width 0.8s cubic-bezier(0.4,0,0.2,1);"></div></div>';
    }

    function renderVerifyResults(data) {
      var c = data.consensus || {};
      var cColor = VERDICT_COLORS[c.verdict] || '#9fb4d4';
      var html = '';

      // Consensus card
      html += '<div style="background:linear-gradient(135deg,rgba(37,99,235,0.12),rgba(124,58,237,0.1));border:1px solid ' + cColor + '55;border-radius:1rem;padding:1rem 1.1rem;margin-bottom:1rem;box-shadow:0 0 22px ' + cColor + '1f;">';
      html += '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.75rem;flex-wrap:wrap;">';
      html += '<div><div style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.6rem;letter-spacing:0.14em;text-transform:uppercase;color:#7596c0;">AI Panel Consensus</div>';
      html += '<div style="font-family:\'Bebas Neue\',sans-serif;font-size:1.7rem;letter-spacing:0.04em;color:' + cColor + ';line-height:1.05;">' + esc(c.verdict || 'Inconclusive') + '</div></div>';
      html += '<div style="text-align:right;"><div style="font-family:\'Bebas Neue\',sans-serif;font-size:1.5rem;color:white;line-height:1;">' + (c.confidence || 0) + '%</div>';
      html += '<div style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.55rem;letter-spacing:0.1em;text-transform:uppercase;color:#7596c0;">Avg. confidence</div></div>';
      html += '</div>';
      html += '<div style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.68rem;letter-spacing:0.04em;color:#9fb4d4;margin-top:0.5rem;">' +
        esc(c.agreement || 0) + '% of responding models agree · ' + esc(c.answered || 0) + ' of ' + (data.results || []).length + ' models responded</div>';
      html += '</div>';

      // Per-model cards
      (data.results || []).forEach(function(r) {
        var ms = MODEL_STYLES[r.id] || { color: '#9fb4d4', bg: 'rgba(159,180,212,0.1)', border: 'rgba(159,180,212,0.25)', icon: '🤖' };
        var vColor = VERDICT_COLORS[r.verdict] || '#9fb4d4';
        html += '<div style="background:rgba(10,15,30,0.5);border:1px solid rgba(255,255,255,0.07);border-radius:0.9rem;padding:0.85rem 0.95rem;margin-bottom:0.7rem;">';
        html += '<div style="display:flex;align-items:center;justify-content:space-between;gap:0.5rem;margin-bottom:0.4rem;">';
        html += '<span style="display:inline-flex;align-items:center;gap:0.35rem;background:' + ms.bg + ';border:1px solid ' + ms.border + ';color:' + ms.color + ';font-family:\'Barlow Condensed\',sans-serif;font-size:0.65rem;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;padding:0.2rem 0.5rem;border-radius:999px;">' + ms.icon + ' ' + esc(r.label) + '</span>';
        html += '<span style="font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.72rem;letter-spacing:0.04em;color:' + vColor + ';">' + esc(r.verdict) + '</span>';
        html += '</div>';
        if (r.ok && r.verdict !== 'No response') {
          html += '<div style="display:flex;align-items:center;gap:0.5rem;">';
          html += '<span style="font-family:\'Barlow Condensed\',sans-serif;font-size:0.58rem;letter-spacing:0.08em;text-transform:uppercase;color:#7596c0;white-space:nowrap;">Confidence ' + (r.confidence || 0) + '%</span>';
          html += '<div style="flex:1;">' + confidenceBar(r.confidence, vColor) + '</div></div>';
        }
        if (r.summary) {
          html += '<p style="font-size:0.78rem;color:#cbd9ec;line-height:1.55;margin:0.5rem 0 0;">' + esc(r.summary) + '</p>';
        }
        if (r.sources && r.sources.length) {
          html += '<div style="display:flex;flex-wrap:wrap;gap:0.3rem;margin-top:0.5rem;">';
          r.sources.forEach(function(s) {
            if (s.url) {
              html += '<a href="' + esc(s.url) + '" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:0.2rem;background:rgba(159,180,212,0.1);border:1px solid rgba(159,180,212,0.22);color:#bfdbfe;font-family:\'Barlow Condensed\',sans-serif;font-size:0.62rem;letter-spacing:0.03em;padding:0.15rem 0.45rem;border-radius:999px;text-decoration:none;">🔗 ' + esc(s.label) + '</a>';
            } else {
              html += '<span style="display:inline-flex;align-items:center;gap:0.2rem;background:rgba(159,180,212,0.06);border:1px solid rgba(159,180,212,0.15);color:#9fb4d4;font-family:\'Barlow Condensed\',sans-serif;font-size:0.62rem;letter-spacing:0.03em;padding:0.15rem 0.45rem;border-radius:999px;">📄 ' + esc(s.label) + '</span>';
            }
          });
          html += '</div>';
        }
        html += '</div>';
      });

      // Disclaimer
      if (data.disclaimer) {
        html += '<div style="display:flex;gap:0.5rem;align-items:flex-start;background:rgba(245,200,66,0.07);border:1px solid rgba(245,200,66,0.22);border-radius:0.75rem;padding:0.6rem 0.8rem;margin-top:0.3rem;">';
        html += '<span style="flex-shrink:0;">⚠️</span><p style="font-size:0.68rem;color:rgba(253,224,107,0.9);line-height:1.5;margin:0;">' + esc(data.disclaimer) + '</p></div>';
      }

      var rc = document.getElementById('verify-results');
      rc.innerHTML = html;
      rc.classList.remove('hidden');
    }
  })();
