/* ─────────────────────────────────────────────────────────────────────────────
   ugc-safety.js — Block controls, the blocked-members list on /me, and early
   content-filter feedback in composers.
   ─────────────────────────────────────────────────────────────────────────────
   Loaded by firebase-boot.js on every page that signs people in. It adds a
   "Block author" button to posts, replies and comments that carry
   data-ugc-kind / data-ugc-id (community, forum, item threads, district rooms,
   district boards, Sunlight comments). The server (/api/blocks) looks up the
   author, so no author id is ever exposed to the browser.

   The content check below is EARLY FEEDBACK ONLY. The server
   (netlify/lib/content-filter.mjs) is the authority and applies the same rules.
*/
(function () {
  'use strict';
  if (window.PDXUgcSafety) return;

  var REJECT_MESSAGE = "Keep it civil: posts can't include threats, slurs, or personal info.";

  // ── Early content feedback (mirror of netlify/lib/content-filter.mjs) ─────
  var LEET = { '0': 'o', '1': 'i', '!': 'i', '|': 'i', '3': 'e', '4': 'a', '@': 'a', '5': 's', '$': 's', '7': 't', '+': 't', '8': 'b', '9': 'g' };
  var ZERO_WIDTH = /[\u200B-\u200F\u2060\uFEFF\u00AD]/g;
  var PROFANITY = ['fuck','fucks','fucked','fucker','fuckers','fuckin','fucking','fuckface','fuckhead','motherfuck','motherfucker','motherfuckers','motherfucking','clusterfuck','shit','shits','shitty','shitting','bullshit','shithead','shitheads','dipshit','shitshow','bitch','bitches','bitchy','bitching','asshole','assholes','jackass','dumbass','dumbasses','smartass','bastard','bastards','dickhead','dickheads','crap','crappy','piss','pissed','pissing','prick','pricks','wanker','wankers','twat','twats','bollocks','douche','douchebag','douchebags','slut','sluts','whore','whores','goddamn','goddammit','dammit'];
  var SLURS = ['nigger','niggers','nigga','niggas','niggaz','faggot','faggots','kike','kikes','spic','spics','wetback','wetbacks','chink','chinks','gook','gooks','towelhead','towelheads','raghead','ragheads','beaner','beaners','tranny','trannies','retard','retards','retarded','coon','coons','jigaboo'];
  var PERSON = '(?:you|u|ya|yourself)';
  var ANYONE = '(?:you|u|ya|him|her|them|yourself|himself|herself|themselves|your\\s+(?:family|kids|children|wife|husband|mom|mother|dad|father|daughter|son))';
  var VIOLENT = '(?:kill|murder|shoot|stab|slaughter|behead|lynch|hang|rape|assassinate|execute|strangle|bomb)';
  var THREATS = [
    new RegExp('\\b' + VIOLENT + '\\s+' + PERSON + '\\b'),
    new RegExp('\\b(?:i|we|im|i\'m|we\'ll|i\'ll|gonna)\\s+(?:will\\s+|am\\s+going\\s+to\\s+|going\\s+to\\s+)?' + VIOLENT + '\\s+' + ANYONE + '\\b'),
    /\b(?:kill|hang)\s+yourself\b/, /\bkys\b/,
    new RegExp('\\b' + PERSON + '\\s+(?:should|will|deserve\\s+to|gonna|need\\s+to|ought\\s+to)\\s+(?:die|be\\s+killed|be\\s+shot|be\\s+hanged|be\\s+lynched|be\\s+murdered)\\b'),
    /\bi(?:'ll|\s+will)\s+(?:find|come\s+to)\s+where\s+you\s+live\b/,
    /\b(?:beat|kick)\s+(?:the\s+)?(?:shit|crap)\s+out\s+of\s+(?:you|u|him|her|them)\b/
  ];
  var HATE = [/\b(?:gas|kill|exterminate|deport)\s+(?:all\s+)?(?:the\s+)?(?:jews|muslims|blacks|mexicans|immigrants|gays|trans\s+people)\b/, /\b(?:white|aryan)\s+power\b/, /\bheil\s+hitler\b/];
  var DOXX = [
    /(?:^|[^\d])(?:\+?1[\s.-]?)?(?:\(\d{3}\)[\s.-]?\d{3}[\s.-]?\d{4}|\d{3}[\s.-]\d{3}[\s.-]?\d{4})(?!\d)/,
    /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i,
    /\b\d{3}-\d{2}-\d{4}\b/,
    /\b\d{1,6}\s+(?:[nsew]\.?\s+|(?:north|south|east|west)\s+)?(?:[a-z0-9'.]+\s+){1,4}(?:street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|court|ct|circle|cir|way|place|pl|terrace|parkway|pkwy|highway|hwy)\b\.?(?=\s|,|$|\d)/i,
    /\b(?:lives\s+at|home\s+address(?:\s+is)?|his\s+address(?:\s+is)?|her\s+address(?:\s+is)?|their\s+address(?:\s+is)?)\s*[:\-]?\s*\d/i
  ];

  function fold(ch) {
    var c = ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return LEET[c] || c;
  }
  function squeeze(s) { return s.replace(/(.)\1+/g, '$1'); }
  function form(raw) {
    var out = '';
    var s = raw.replace(ZERO_WIDTH, '');
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === '*' || ch === '#') { out += '*'; continue; }
      var f = fold(ch);
      if (/[a-z]/.test(f)) out += f; else if (/[0-9]/.test(ch)) out += ch;
    }
    return out;
  }
  function wild(f, w) {
    if (f.length !== w.length) return false;
    for (var i = 0; i < w.length; i++) if (f[i] !== '*' && f[i] !== w[i]) return false;
    return true;
  }
  function matches(f, w) {
    if (!f) return false;
    if (f === w || squeeze(f) === squeeze(w)) return true;
    if (f.indexOf('*') >= 0) {
      if (wild(f, w)) return true;
      var sf = squeeze(f.replace(/\*+/g, '*'));
      if (sf.indexOf('*') >= 0 && wild(sf, squeeze(w))) return true;
    }
    return false;
  }
  function inList(f, list) { for (var i = 0; i < list.length; i++) if (matches(f, list[i])) return true; return false; }
  function phraseText(text) {
    var s = String(text).replace(ZERO_WIDTH, ''), out = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i], f = fold(ch);
      if (/[a-z0-9']/.test(f)) out += f; else out += ' ';
    }
    return out.replace(/\s+/g, ' ').trim();
  }
  // 'reject' | 'mask' | 'allow'
  function checkText(text) {
    var s = String(text == null ? '' : text);
    if (!s.trim()) return 'allow';
    var raw = s.replace(ZERO_WIDTH, '');
    for (var d = 0; d < DOXX.length; d++) if (DOXX[d].test(raw)) return 'reject';
    var p = phraseText(s), sq = p.split(' ').map(squeeze).join(' ');
    var i;
    for (i = 0; i < THREATS.length; i++) if (THREATS[i].test(p) || THREATS[i].test(sq)) return 'reject';
    for (i = 0; i < HATE.length; i++) if (HATE[i].test(p) || HATE[i].test(sq)) return 'reject';
    var tokens = raw.match(/[\p{L}\p{N}!|$@+*#\p{M}]+/gu) || [];
    var forms = tokens.map(form);
    var runs = [];
    // spaced evasions: single letters separated by spaces/punctuation
    var parts = raw.split(/([\p{L}\p{N}!|$@+*#]+)/u);
    var run = [];
    for (var k = 1; k < parts.length; k += 2) {
      var f = form(parts[k]);
      var gap = k >= 2 ? parts[k - 1] : '';
      if (f.length === 1 && (run.length === 0 || /^[\s.\-_*·•]{1,2}$/.test(gap))) run.push(f);
      else { if (run.length >= 3) runs.push(run.join('')); run = f.length === 1 ? [f] : []; }
    }
    if (run.length >= 3) runs.push(run.join(''));
    var all = forms.concat(runs);
    var mask = false;
    for (i = 0; i < all.length; i++) {
      if (inList(all[i], SLURS)) return 'reject';
      if (inList(all[i], PROFANITY)) mask = true;
    }
    if (/\bkiss\s+my\s+ass\b/.test(p)) mask = true;
    return mask ? 'mask' : 'allow';
  }

  // ── Auth ────────────────────────────────────────────────────────────────
  function currentUser() {
    try {
      var u = window.firebase && firebase.auth && firebase.auth().currentUser;
      return u && !u.isAnonymous ? u : null;
    } catch (e) { return null; }
  }
  function token() {
    var u = currentUser();
    return u ? u.getIdToken().catch(function () { return null; }) : Promise.resolve(null);
  }
  function api(path, opts) {
    opts = opts || {};
    return token().then(function (t) {
      if (!t) return { ok: false, status: 401, data: { error: 'Sign in to do that.' } };
      return fetch(path, {
        method: opts.method || 'GET',
        headers: { Authorization: 'Bearer ' + t, 'content-type': 'application/json' }
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; });
      });
    });
  }

  // ── Block buttons ───────────────────────────────────────────────────────
  function injectStyle() {
    if (document.getElementById('pdx-ugc-style')) return;
    var st = document.createElement('style');
    st.id = 'pdx-ugc-style';
    st.textContent = '.pdx-ugc-block{background:none;border:0;padding:0 0.2rem;margin-left:0.4rem;font:inherit;font-size:0.74rem;color:#94a3b8;cursor:pointer;text-decoration:underline;}' +
      '.pdx-ugc-block:hover{color:#fca5a5;}' +
      '.pdx-ugc-note{display:block;margin-top:0.3rem;font-size:0.78rem;color:#fca5a5;}' +
      '.pdx-ugc-note.is-mask{color:#fcd34d;}' +
      '.pdx-ugc-blocked{margin-top:1rem;padding:0.9rem 1rem;border:1px solid rgba(255,255,255,0.1);border-radius:12px;}' +
      '.pdx-ugc-blocked h2{font-size:1rem;margin:0 0 0.5rem;}' +
      '.pdx-ugc-blocked ul{list-style:none;padding:0;margin:0;}' +
      '.pdx-ugc-blocked li{display:flex;justify-content:space-between;gap:0.6rem;align-items:center;padding:0.35rem 0;border-top:1px solid rgba(255,255,255,0.06);}' +
      '.pdx-ugc-blocked button{font:inherit;font-size:0.8rem;cursor:pointer;}' +
      '.pdx-ugc-dialog{width:min(28rem,calc(100vw - 2rem));box-sizing:border-box;padding:1.2rem;border:1px solid #475569;border-radius:12px;background:#0f172a;color:#f1f5f9;font:inherit;}' +
      '.pdx-ugc-dialog::backdrop{background:rgba(0,0,0,0.65);}' +
      '.pdx-ugc-dialog h2{font-size:1.15rem;margin:0 0 1rem;}' +
      '.pdx-ugc-dialog label{display:block;margin:0.7rem 0 0.3rem;font-size:0.85rem;}' +
      '.pdx-ugc-dialog select,.pdx-ugc-dialog textarea{display:block;width:100%;box-sizing:border-box;padding:0.55rem;border:1px solid #64748b;border-radius:6px;background:#1e293b;color:#f1f5f9;font:inherit;}' +
      '.pdx-ugc-dialog-actions{display:flex;justify-content:flex-end;gap:0.6rem;margin-top:1rem;}' +
      '.pdx-ugc-dialog-actions button{padding:0.5rem 0.9rem;border:1px solid #64748b;border-radius:6px;background:#1e293b;color:#fff;cursor:pointer;font:inherit;}' +
      '.pdx-ugc-dialog-actions .pdx-ugc-send{background:#b91c1c;border-color:#b91c1c;}' +
      '.pdx-ugc-mod{margin:1rem 0;padding:0.9rem;border:1px solid rgba(255,255,255,0.15);border-radius:10px;}' +
      '.pdx-ugc-mod h3{font-size:1rem;margin:0 0 0.6rem;}' +
      '.pdx-ugc-mod-headline{font-weight:700;}' +
      '.pdx-ugc-mod-text{white-space:pre-wrap;overflow-wrap:anywhere;}';
    document.head.appendChild(st);
  }

  function blockButton(kind, id) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'pdx-ugc-block';
    b.textContent = 'Block author';
    b.setAttribute('aria-label', 'Block this author');
    b.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      if (!currentUser()) {
        if (typeof window.openAuthModal === 'function') window.openAuthModal();
        else b.textContent = 'Sign in to block';
        return;
      }
      if (!window.confirm('Block this author? You will no longer see their posts, replies or comments, and they will not be able to reply to you. You can unblock them from your account page.')) return;
      b.disabled = true;
      token().then(function (t) {
        return fetch('/api/blocks', {
          method: 'POST',
          headers: { Authorization: 'Bearer ' + (t || ''), 'content-type': 'application/json' },
          body: JSON.stringify({ kind: kind, id: Number(id) })
        }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, data: d }; }); });
      }).then(function (res) {
        if (!res.ok) { b.disabled = false; b.textContent = (res.data && res.data.error) || 'Could not block'; return; }
        b.textContent = 'Blocked';
        // Reload so every surface re-reads from the server, which now hides them.
        location.reload();
      }).catch(function () { b.disabled = false; b.textContent = 'Could not block'; });
    });
    return b;
  }

  // ── Report ──────────────────────────────────────────────────────────────
  var REPORT_REASONS = [
    { key: 'spam', label: 'Spam' },
    { key: 'misinformation', label: 'Misinformation' },
    { key: 'bad_faith', label: 'Bad faith / trolling' },
    { key: 'off_topic', label: 'Off topic' },
    { key: 'harassment_or_threat', label: 'Harassment or threat' },
    { key: 'hate_speech', label: 'Hate speech' },
    { key: 'other', label: 'Other' }
  ];
  var KIND_LABELS = {
    community_post: 'Community post',
    community_comment: 'Community comment',
    community_promoted: 'Graduated contribution',
    forum_thread: 'Forum thread',
    forum_reply: 'Forum reply',
    item_comment: 'Thread comment',
    district_post: 'District room post',
    voice_take: 'District board post',
    sunlight_comment: 'Sunlight comment',
    mandate_proposal: 'Mandate proposal',
    chat_message: 'Legacy comment or chat message'
  };

  function postJson(path, body) {
    return token().then(function (t) {
      if (!t) return { ok: false, status: 401, data: { error: 'Sign in to do that.' } };
      return fetch(path, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + t, 'content-type': 'application/json' },
        body: JSON.stringify(body)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, status: r.status, data: d }; });
      });
    });
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function reasonLabel(key) {
    for (var i = 0; i < REPORT_REASONS.length; i++) if (REPORT_REASONS[i].key === key) return REPORT_REASONS[i].label;
    return key;
  }

  function openReport(kind, id, trigger) {
    if (!currentUser()) {
      if (typeof window.openAuthModal === 'function') window.openAuthModal();
      else if (trigger) trigger.textContent = 'Sign in to report';
      return;
    }
    var existing = document.getElementById('pdx-ugc-report-dialog');
    if (existing) existing.parentNode.removeChild(existing);
    var dlg = el('dialog', 'pdx-ugc-dialog');
    dlg.id = 'pdx-ugc-report-dialog';
    dlg.setAttribute('aria-labelledby', 'pdx-ugc-report-title');
    var form = el('form');
    var title = el('h2', '', 'Report this content');
    title.id = 'pdx-ugc-report-title';
    form.appendChild(title);
    var label = el('label', '', 'Reason');
    label.htmlFor = 'pdx-ugc-report-reason';
    var select = el('select');
    select.id = 'pdx-ugc-report-reason';
    select.required = true;
    var placeholder = el('option', '', 'Choose a reason');
    placeholder.value = '';
    select.appendChild(placeholder);
    REPORT_REASONS.forEach(function (r) {
      var o = el('option', '', r.label);
      o.value = r.key;
      select.appendChild(o);
    });
    var noteLabel = el('label', '', 'Details (optional)');
    noteLabel.htmlFor = 'pdx-ugc-report-note';
    var note = el('textarea');
    note.id = 'pdx-ugc-report-note';
    note.maxLength = 1000;
    note.rows = 3;
    var status = el('p', 'pdx-ugc-dialog-status');
    status.setAttribute('role', 'status');
    var actions = el('div', 'pdx-ugc-dialog-actions');
    var cancel = el('button', '', 'Cancel');
    cancel.type = 'button';
    var send = el('button', 'pdx-ugc-send', 'Send report');
    send.type = 'submit';
    actions.appendChild(cancel);
    actions.appendChild(send);
    [label, select, noteLabel, note, status, actions].forEach(function (n) { form.appendChild(n); });
    dlg.appendChild(form);
    document.body.appendChild(dlg);

    function close() {
      if (dlg.open && dlg.close) dlg.close();
      if (dlg.parentNode) dlg.parentNode.removeChild(dlg);
      if (trigger && trigger.isConnected) trigger.focus();
    }
    ['click', 'submit', 'keydown'].forEach(function (type) {
      dlg.addEventListener(type, function (ev) { ev.stopPropagation(); });
    });
    cancel.addEventListener('click', close);
    dlg.addEventListener('cancel', function (ev) { ev.preventDefault(); ev.stopPropagation(); close(); });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (!select.value) { status.textContent = 'Choose a reason.'; return; }
      send.disabled = true;
      status.textContent = 'Sending…';
      postJson('/api/reports', { kind: kind, id: String(id), reason: select.value, note: note.value })
        .then(function (res) {
          if (!res.ok) {
            send.disabled = false;
            status.textContent = (res.data && res.data.error) || 'Could not send the report. Try again.';
            return;
          }
          close();
          if (trigger) {
            trigger.textContent = 'Reported';
            trigger.disabled = true;
          }
        }).catch(function () {
          send.disabled = false;
          status.textContent = 'Could not send the report. Try again.';
        });
    });
    if (dlg.showModal) dlg.showModal();
    else dlg.setAttribute('open', '');
    select.focus();
  }

  function reportButton(kind, id) {
    var b = el('button', 'pdx-ugc-block pdx-ugc-report', 'Report');
    b.type = 'button';
    b.setAttribute('aria-label', 'Report this content');
    b.setAttribute('data-ugc-report-button', kind);
    b.addEventListener('click', function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      openReport(kind, id, b);
    });
    return b;
  }

  // Existing Report buttons keep their own moderator queues.
  function ownExistingReport(node) {
    var candidates = node.querySelectorAll('[data-flag-reply], [data-pdxdr-flag], .pdx-cmt-act[onclick*="_pdxFlagItemComment"]');
    for (var i = 0; i < candidates.length; i++) {
      if (candidates[i].closest('[data-ugc-kind]') === node) return candidates[i];
    }
    return null;
  }

  function directChild(node, selector) {
    return node.querySelector(':scope > ' + selector);
  }

  function place(node, button) {
    var host = node.querySelector('.cee-card-actions, .fbd-actions, .fbd-reply-actions, .pdx-cmt-foot, .pdxdr-postmeta, .pdxdc-post-likes, .pdxus-post-act');
    if (host && (!node.hasAttribute('data-ugc-kind') || host.closest('[data-ugc-kind]') === node)) {
      host.appendChild(button);
      return;
    }
    var reply = directChild(node, '.cee-comment-reply');
    if (reply) {
      var after = reply;
      while (after.nextElementSibling && after.nextElementSibling.classList.contains('pdx-ugc-block')) after = after.nextElementSibling;
      after.insertAdjacentElement('afterend', button);
    }
    else node.appendChild(button);
  }

  // Moderation removed legacy Firestore messages by hiding them for every reader.
  var hiddenChat = {};
  var hiddenChatAt = 0;
  var hiddenChatLoading = false;
  function syncHiddenChat() {
    var nodes = document.querySelectorAll('[data-ugc-report="chat_message"]');
    for (var i = 0; i < nodes.length; i++) {
      if (hiddenChat[nodes[i].getAttribute('data-ugc-report-id')]) nodes[i].style.display = 'none';
    }
    if (!nodes.length || hiddenChatLoading || Date.now() - hiddenChatAt < 15000) return;
    hiddenChatLoading = true;
    hiddenChatAt = Date.now();
    fetch('/api/reports/hidden-chat').then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      hiddenChatLoading = false;
      if (!d) return;
      hiddenChat = {};
      (d.ids || []).forEach(function (id) { hiddenChat[id] = true; });
      syncHiddenChat();
    }).catch(function () { hiddenChatLoading = false; });
  }

  function decorate(root) {
    var scope = root && root.querySelectorAll ? root : document;
    var nodes = scope.querySelectorAll('[data-ugc-kind][data-ugc-id]:not([data-ugc-done])');
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      node.setAttribute('data-ugc-done', '1');
      if (node.getAttribute('data-ugc-mine') === '1') continue;
      if (node.classList.contains('pdx-cmt-removed')) continue;
      var kind = node.getAttribute('data-ugc-kind');
      var id = node.getAttribute('data-ugc-id');
      if (!ownExistingReport(node)) place(node, reportButton(kind, id));
      var btn = blockButton(kind, id);
      place(node, btn);
    }
    // District board Mandate rows already identify each proposal.
    var boardMandates = scope.querySelectorAll('.pdxdb-mandate[data-pdxdb-mandate]:not([data-ugc-report])');
    for (var m = 0; m < boardMandates.length; m++) {
      boardMandates[m].setAttribute('data-ugc-report', 'mandate_proposal');
      boardMandates[m].setAttribute('data-ugc-report-id', boardMandates[m].getAttribute('data-pdxdb-mandate'));
    }
    var reportsOnly = scope.querySelectorAll('[data-ugc-report][data-ugc-report-id]:not([data-ugc-report-done])');
    for (var k = 0; k < reportsOnly.length; k++) {
      var ro = reportsOnly[k];
      ro.setAttribute('data-ugc-report-done', '1');
      var reportHost = ro.classList.contains('pp-card') ? ro.querySelector(':scope > .pp-card-meta') : ro;
      (reportHost || ro).appendChild(reportButton(ro.getAttribute('data-ugc-report'), ro.getAttribute('data-ugc-report-id')));
    }
    // Community and forum cards/details carry their id on the Report button.
    var flags = scope.querySelectorAll('[data-flag]:not([data-ugc-done]), [data-flag-thread]:not([data-ugc-done])');
    for (var j = 0; j < flags.length; j++) {
      var f = flags[j];
      f.setAttribute('data-ugc-done', '1');
      if (f.getAttribute('data-ugc-owner') === '1') continue;
      var isForum = f.hasAttribute('data-flag-thread');
      var fid = f.getAttribute(isForum ? 'data-flag-thread' : 'data-flag');
      f.parentNode.insertBefore(blockButton(isForum ? 'forum_thread' : 'community_post', fid), f.nextSibling);
    }
    syncHiddenChat();
  }

  // ── Moderator queue for shared reports ──────────────────────────────────
  var modUser = null;
  var modLoading = false;
  function loadReportQueue() {
    var mod = document.getElementById('cee-mod');
    if (!mod) return;
    var u = currentUser();
    var box = document.getElementById('pdx-ugc-mod-reports');
    if (!u) {
      if (box) box.parentNode.removeChild(box);
      modUser = null;
      return;
    }
    modLoading = true;
    var uid = u.uid;
    api('/api/reports').then(function (res) {
      modLoading = false;
      var now = currentUser();
      if (!now || now.uid !== uid) return;
      modUser = uid;
      box = document.getElementById('pdx-ugc-mod-reports');
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          if (box) box.parentNode.removeChild(box);
          return;
        }
        if (box) box.textContent = 'Could not load reported comments and other content.';
        return;
      }
      if (!box) {
        box = el('section', 'pdx-ugc-mod');
        box.id = 'pdx-ugc-mod-reports';
        box.setAttribute('aria-labelledby', 'pdx-ugc-mod-title');
        var anchor = document.getElementById('cee-mod-body');
        if (anchor && anchor.parentNode === mod) mod.insertBefore(box, anchor);
        else mod.appendChild(box);
      }
      box.textContent = '';
      var list = (res.data && res.data.reports) || [];
      var h = el('h3', '', 'Reported comments and other content (' + list.length + ')');
      h.id = 'pdx-ugc-mod-title';
      box.appendChild(h);
      if (!list.length) box.appendChild(el('p', '', 'No open reports.'));
      list.forEach(function (item) {
        var row = el('div', 'cee-mod-item pdx-ugc-mod-item');
        var c = item.content;
        row.appendChild(el('div', 'cee-meta', (KIND_LABELS[item.kind] || item.kind) + ' #' + item.id + (c ? ' · by ' + (c.authorName || 'Anonymous') : '')));
        if (c) {
          row.appendChild(el('div', 'pdx-ugc-mod-headline', c.title || ''));
          if (c.body) row.appendChild(el('p', 'pdx-ugc-mod-text', c.body));
          if (c.sourceUrl && /^https?:\/\//i.test(c.sourceUrl)) {
            var a = el('a', 'cee-source', c.sourceUrl);
            a.href = c.sourceUrl;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            row.appendChild(a);
          }
        } else {
          row.appendChild(el('p', '', 'This content is no longer available.'));
        }
        (item.reports || []).forEach(function (r) {
          row.appendChild(el('div', 'cee-mod-reasons', '🚩 ' + reasonLabel(r.reason) + (r.note ? ' — ' + r.note : '')));
        });
        var actions = el('div', 'cee-mod-actions');
        var remove = el('button', 'cee-btn cee-btn-ghost', 'Remove');
        var resolve = el('button', 'cee-btn cee-btn-ghost', 'Keep content and resolve');
        remove.type = 'button';
        resolve.type = 'button';
        var error = el('p', 'pdx-ugc-note');
        error.setAttribute('role', 'status');
        function act(action) {
          remove.disabled = true;
          resolve.disabled = true;
          postJson('/api/reports/moderate', { kind: item.kind, id: item.id, action: action }).then(function (result) {
            if (!result.ok) {
              remove.disabled = false;
              resolve.disabled = false;
              error.textContent = (result.data && result.data.error) || 'Could not save that decision.';
              return;
            }
            loadReportQueue();
          }).catch(function () {
            remove.disabled = false;
            resolve.disabled = false;
            error.textContent = 'Could not save that decision.';
          });
        }
        remove.addEventListener('click', function () { act('remove'); });
        resolve.addEventListener('click', function () { act('resolve'); });
        actions.appendChild(remove);
        actions.appendChild(resolve);
        row.appendChild(actions);
        row.appendChild(error);
        box.appendChild(row);
      });
    }).catch(function () {
      modLoading = false;
      var failed = document.getElementById('pdx-ugc-mod-reports');
      if (failed) failed.textContent = 'Could not load reported comments and other content.';
    });
  }

  function syncReportQueue() {
    if (!document.getElementById('cee-mod')) return;
    var u = currentUser();
    var uid = u ? u.uid : null;
    if (!modLoading && uid !== modUser) loadReportQueue();
  }

  // ── Composer feedback ───────────────────────────────────────────────────
  var COMPOSER = 'textarea, input[type="text"]';
  var COMPOSER_IDS = /^(cee-|fbd-|pdx-cmt|pdxdr-|pdxdc-|pdxv-|pdxsv-|pdxus-|af-)/;
  function feedback(field) {
    if (!field.id && !field.className) return;
    var key = (field.id || '') + ' ' + (field.className || '');
    if (!COMPOSER_IDS.test(field.id || '') && !/cee-|fbd-|pdx-cmt|pdxdr-|pdxdc-|pdxv-|pdxsv-|pdxus-/.test(key)) return;
    var note = field.parentNode && field.parentNode.querySelector(':scope > .pdx-ugc-note[data-for="' + (field.id || 'x') + '"]');
    var verdict = checkText(field.value);
    if (verdict === 'allow') { if (note) note.parentNode.removeChild(note); return; }
    if (!note) {
      note = document.createElement('span');
      note.className = 'pdx-ugc-note';
      note.setAttribute('data-for', field.id || 'x');
      note.setAttribute('role', 'status');
      field.insertAdjacentElement('afterend', note);
    }
    note.classList.toggle('is-mask', verdict === 'mask');
    note.textContent = verdict === 'reject' ? REJECT_MESSAGE : 'Heads up: profanity will be masked (for example s***) when this is posted.';
  }
  document.addEventListener('input', function (ev) {
    var t = ev.target;
    if (t && t.matches && t.matches(COMPOSER)) feedback(t);
  }, true);

  // ── Blocked members on /me ──────────────────────────────────────────────
  function renderBlockedList() {
    if (!/^\/me\/?$/.test(location.pathname)) return;
    var anchor = document.getElementById('me-identity');
    if (!anchor || !currentUser()) return;
    var box = document.getElementById('pdx-ugc-blocked');
    if (!box) {
      box = document.createElement('section');
      box.id = 'pdx-ugc-blocked';
      box.className = 'pdx-ugc-blocked';
      box.setAttribute('aria-labelledby', 'pdx-ugc-blocked-t');
      anchor.insertAdjacentElement('afterend', box);
    }
    api('/api/blocks').then(function (res) {
      if (!res.ok) { box.innerHTML = '<h2 id="pdx-ugc-blocked-t">Blocked members</h2><p>Could not load your blocked list.</p>'; return; }
      var list = (res.data && res.data.blocks) || [];
      var html = '<h2 id="pdx-ugc-blocked-t">Blocked members</h2>';
      if (!list.length) html += '<p>You have not blocked anyone. Use "Block author" on any post, reply or comment to block its author.</p>';
      else {
        html += '<ul>' + list.map(function (b) {
          var scope = b.scope === 'everywhere' ? '' : ' <small>(district board only)</small>';
          return '<li><span>' + escHtml(b.name || 'Community member') + scope + '</span><button type="button" data-unblock="' + Number(b.id) + '">Unblock</button></li>';
        }).join('') + '</ul>';
      }
      box.innerHTML = html;
    });
  }
  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  document.addEventListener('click', function (ev) {
    var b = ev.target && ev.target.closest && ev.target.closest('[data-unblock]');
    if (!b) return;
    b.disabled = true;
    token().then(function (t) {
      return fetch('/api/blocks/' + encodeURIComponent(b.getAttribute('data-unblock')), { method: 'DELETE', headers: { Authorization: 'Bearer ' + (t || '') } });
    }).then(function () { renderBlockedList(); });
  });

  function start() {
    injectStyle();
    decorate(document);
    renderBlockedList();
    syncReportQueue();
    var refresh = document.getElementById('cee-mod-refresh');
    if (refresh) refresh.addEventListener('click', loadReportQueue);
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () {
        pending = false;
        decorate(document);
        if (/^\/me\/?$/.test(location.pathname) && !document.getElementById('pdx-ugc-blocked')) renderBlockedList();
        syncReportQueue();
      }, 60);
    }).observe(document.body, { childList: true, subtree: true });
    try {
      if (window.firebase && firebase.auth) firebase.auth().onAuthStateChanged(function () { renderBlockedList(); if (document.getElementById('cee-mod')) loadReportQueue(); });
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  window.PDXUgcSafety = { checkText: checkText, REJECT_MESSAGE: REJECT_MESSAGE, openReport: openReport };
})();
