// Compass Site-Wide Hands-Free Cursor & Action Engine — Phase 1 (pure logic).
//
// Shared, DOM-free helpers for the hands-free cursor: intent parsing for tour /
// Education Hub controls, politician section and stance deep-links, and
// "click <label>" commands; cross-page handoff serialization; the safe on-page
// click filter; and the AI cursor_action allowlist validator.
//
// compass-overlay.js carries a browser mirror of this file between the markers
// "HANDSFREE-CURSOR-PURE-BEGIN" and "HANDSFREE-CURSOR-PURE-END";
// scripts/test-compass-handsfree-cursor.mjs checks the two stay identical.

// HANDSFREE-CURSOR-PURE-BEGIN
var HANDSFREE_CURSOR_HANDOFF_KEY = 'pdx_compass_cursor_handoff_v1';
var HANDSFREE_CURSOR_HANDOFF_TTL_MS = 120000;
var HANDSFREE_CURSOR_SECTIONS = ['word-vs-action', 'executive-actions', 'voting-record', 'stances', 'stance-topic', 'bills', 'money', 'evidence', 'overview'];
var HANDSFREE_CURSOR_ACADEMY_OPS = ['expand_all', 'collapse_all', 'open_lesson', 'track'];
var HANDSFREE_CURSOR_TRACKS = ['foundations', 'documents', 'money', 'rights'];
var HANDSFREE_CURSOR_TOUR_OPS = ['next', 'back', 'stop'];
var HANDSFREE_CURSOR_UNSAFE_RE = /\b(save|saved|confirm|submit|delete|remove|logout|log\s*out|sign\s*out|sign\s*in|log\s*in|publish|send|post|pay|checkout|purchase|buy|donate|revoke|disconnect|deactivate|clear\s*all|reset|unfollow|unsubscribe|download)\b/i;
var HANDSFREE_CURSOR_SELECTOR_RE = /^(?:\[data-compass-target="[a-z0-9-]{1,60}"\]|#[a-zA-Z][a-zA-Z0-9_-]{0,60}|\[data-pdx-sj="[a-z0-9_-]{1,60}"\]|\[data-pdxtree-issue="[a-z0-9_]{1,80}"\])$/;
var HANDSFREE_CURSOR_PATH_RE = /^\/(?:p\/[a-z0-9_]+|academy|education|learn|[a-z0-9-]+(?:\/[a-z0-9._-]+)*)?$/i;
// Bill files (/b/<sitting>/<number>) percent-encode the space in the number, e.g. /b/119/H.R.%20142.
var HANDSFREE_CURSOR_BILL_PATH_RE = /^\/b\/(?:1\d{2}|20\d{2}[a-z]{2})\/[a-z0-9._%\-]+$/i;

function handsFreeCursorNorm(text) {
  return String(text || '')
    .replace(/[\u2019\u2018`]/g, "'")
    .replace(/\bw\s*\.\s*v\s*\.\s*a\b\.?/gi, ' wva ')
    .toLowerCase()
    .replace(/\bword\s+verses\s+action\b/g, 'word versus action')
    .replace(/[^a-z0-9'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function handsFreeStripLead(t) {
  return t.replace(/^(?:(?:hey|ok|okay|hi|yo)\s+)?(?:compass\s+)?(?:(?:please|can you|could you|would you|will you|i want to|i wanna|i would like to|id like to|lets|let us|now)\s+)*(?:please\s+)?/, '');
}

function handsFreeCleanPerson(p) {
  var s = String(p || '').replace(/'s$/, '').replace(/'$/, '').trim();
  s = s.replace(/^(?:the\s+)?(?:senator|sen|representative|rep|congressman|congresswoman|governor|gov|president|mayor|mr|mrs|ms|dr)\s+/, '');
  s = s.replace(/\s+(?:does|do|did)$/, '').trim();
  if (!s || s.split(' ').length > 5) return '';
  if (/\b(page|site|politidex|compass|tracker|me|my|your|our|this|that|it|here|the|his|her|their)\b/.test(s)) return '';
  if (!/^[a-z][a-z'\s.-]*$/.test(s)) return '';
  return s;
}

function handsFreeSectionFromPhrase(t) {
  if (/\b(?:word|words)\s+(?:vs|versus|v|and)\s+(?:action|actions|deed|deeds)\b|\bwva\b|\bword action\b/.test(t)) return 'word-vs-action';
  if (/\bexecutive (?:actions?|orders?|record)\b/.test(t)) return 'executive-actions';
  if (/\b(?:voting records?|voting history|vote history|roll call votes?|roll calls?|recorded votes?|votes)\b/.test(t)) return 'voting-record';
  if (/\b(?:sponsored bills|bills)\b/.test(t)) return 'bills';
  if (/\b(?:donors?|campaign finance|funding|money)\b/.test(t)) return 'money';
  if (/\b(?:evidence|receipts)\b/.test(t)) return 'evidence';
  if (/\b(?:stances|stance|positions|position)\b/.test(t)) return 'stances';
  return '';
}

var HANDSFREE_NAV_VERB_RE = /^(?:take me to|take me|go to|bring me to|bring me|navigate to|navigate me to|head to|jump to|send me to|get me to|show me|show|open|pull up|see|view|find|click|tap|scroll to|expand)\b/;

/**
 * Parse a hands-free cursor command. ctx: { walkthroughActive, onAcademy, onProfile }.
 * Returns null or one of:
 *   { kind: 'tour', op: 'next'|'back'|'stop' }
 *   { kind: 'academy', op: 'expand_all'|'collapse_all'|'open_lesson'|'track', track? }
 *   { kind: 'person_section', person, section }
 *   { kind: 'person_stance', person, topic }
 *   { kind: 'click_label', label }
 */
function parseHandsFreeCursorCommand(text, ctx) {
  ctx = ctx || {};
  var raw = String(text || '').trim();
  if (!raw || raw.length > 240) return null;
  var t = handsFreeStripLead(handsFreeCursorNorm(raw));
  if (!t) return null;

  // Tour controls only count while a guided walkthrough is running, so a bare
  // "next" in conversation never gets hijacked.
  if (ctx.walkthroughActive) {
    if (/^(?:next|next step|next one|continue|go on|keep going|move on)(?: step)?(?: please)?$/.test(t)) return { kind: 'tour', op: 'next' };
    if (/^(?:back|go back|previous|previous step|prev|last step)(?: please)?$/.test(t)) return { kind: 'tour', op: 'back' };
    if (/^(?:stop|end|exit|close|quit|finish|cancel)(?: the| this)?(?: tour| walkthrough)?(?: please)?$/.test(t) && /tour|walkthrough|stop|end tour|exit/.test(t)) return { kind: 'tour', op: 'stop' };
  }
  if (/^(?:stop|end|exit|quit)(?: the| this)? (?:tour|walkthrough)$/.test(t)) return { kind: 'tour', op: 'stop' };

  // Education Hub controls.
  var academyish = !!ctx.onAcademy;
  if (/^(?:expand|open|show)(?: all)?(?: the)?(?: lessons| tracks)?(?: all)?$/.test(t) && /\ball\b/.test(t)) return { kind: 'academy', op: 'expand_all' };
  if (/^(?:collapse|close|hide)(?: all)?(?: the)?(?: lessons| tracks)?$/.test(t) && (/\ball\b/.test(t) || academyish)) return { kind: 'academy', op: 'collapse_all' };
  if (/^(?:open|click|tap|expand|read) (?:that|this|the current|the highlighted|the first)?\s*(?:lesson|one)?$/.test(t) && /\b(that|this|current|highlighted|lesson)\b/.test(t) && (academyish || ctx.walkthroughActive || /lesson/.test(t))) {
    return { kind: 'academy', op: 'open_lesson' };
  }
  var tm = /^(?:jump to|go to|take me to|show me|open|scroll to|head to|bring me to)?\s*(?:the\s+)?track\s+(i|ii|iii|iv|1|2|3|4|one|two|three|four)\b/.exec(t);
  if (!tm) {
    var named = /^(?:jump to|go to|take me to|show me|open|scroll to|head to|bring me to)\s+(?:the\s+)?(foundations|decode the documents|follow the money|know your rights)(?: track)?$/.exec(t);
    if (named && (academyish || /track/.test(t))) tm = [null, named[1]];
  }
  if (tm) {
    var map = { i: 'foundations', '1': 'foundations', one: 'foundations', foundations: 'foundations',
      ii: 'documents', '2': 'documents', two: 'documents', 'decode the documents': 'documents',
      iii: 'money', '3': 'money', three: 'money', 'follow the money': 'money',
      iv: 'rights', '4': 'rights', four: 'rights', 'know your rights': 'rights' };
    var track = map[tm[1]];
    if (track) return { kind: 'academy', op: 'track', track: track };
  }

  // "open <person>'s stance on <topic>" / "take me to <person>'s stance on <topic>".
  var sm = /^(?:take me to|go to|bring me to|open|show me|show|pull up|jump to|click|see|view)?\s*(.+?)(?:'s|s')?\s+(?:stance|position|view|stand)\s+(?:on|about|regarding)\s+(.+)$/.exec(t);
  if (!sm) sm = /^(?:take me to|go to|open|show me|pull up|jump to|click)\s+(.+?)\s+on\s+(.+)$/.exec(t);
  if (sm && HANDSFREE_NAV_VERB_RE.test(t) && !handsFreeSectionFromPhrase(sm[1]) && !/^(?:the\s+)?(?:word|words)\b/.test(sm[1].trim())) {
    var sp = handsFreeCleanPerson(sm[1].replace(/'s$/, ''));
    var topic = sm[2].replace(/\s+(?:please|for me)$/, '').trim();
    if (sp && topic && topic.split(' ').length <= 8) return { kind: 'person_stance', person: sp, topic: topic };
  }

  // Politician section deep-links.
  var section = handsFreeSectionFromPhrase(t);
  if (section && HANDSFREE_NAV_VERB_RE.test(t) && !/\b(how|why|what is|what's|explain)\b/.test(t)) {
    var person = '';
    var m;
    if ((m = /\b(?:on|for|of)\s+(.+)$/.exec(t)) && handsFreeSectionFromPhrase(t.slice(0, m.index))) person = m[1];
    if (!person && (m = /^(?:take me to|take me|go to|bring me to|bring me|navigate to|navigate me to|head to|jump to|send me to|get me to|show me|show|open|pull up|see|view|find|click|tap|scroll to|expand)\s+(?:to\s+)?(.+?)\s+(?:word|words|wva|executive|voting|vote|roll|recorded|sponsored|bills|donors?|campaign|funding|money|evidence|receipts|stances?|positions?)\b/.exec(t))) person = m[1];
    if (!person && (m = /^(.+?)\s+(?:word|words|wva|executive|voting|vote|roll|recorded|sponsored|bills|donors?|campaign|funding|money|evidence|receipts|stances?|positions?)\b/.exec(t))) person = m[1];
    person = handsFreeCleanPerson(String(person || '').replace(/^(?:the\s+)?/, ''));
    if (!person && ctx.onProfile && /\b(his|her|their|this)\b|^(?:take me to|go to|show me|open|jump to|scroll to)\s+(?:the\s+)?/.test(t)) person = '__current__';
    if (person) return { kind: 'person_section', person: person, section: section };
  }

  // On-page label click.
  var cm = /^(?:click|tap|press|hit)(?:\s+on)?\s+(?:the\s+)?(.+?)(?:\s+(?:button|tab|link))?$/.exec(t);
  if (cm) {
    var label = cm[1].replace(/\s+(?:please|for me)$/, '').trim();
    if (label && label.length <= 60 && !/^(?:that|this|it)$/.test(label)) return { kind: 'click_label', label: label };
    if (/^(?:that|this|it)$/.test(label) && (academyish || ctx.walkthroughActive)) return { kind: 'academy', op: 'open_lesson' };
  }
  return null;
}

function handsFreeCursorPath(p) {
  var x = String(p || '/').toLowerCase().split(/[?#]/)[0].replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  if (x === '/index') x = '/';
  if (x === '/education' || x === '/learn') x = '/academy';
  return x;
}

/** Validate a cursor target spec. Returns a clean spec or null. */
function validateHandsFreeCursorSpec(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  var allowed = ['action', 'path', 'section', 'topic', 'label', 'academy', 'track', 'selector', 'click', 'at', 'v'];
  var keys = Object.keys(raw);
  for (var i = 0; i < keys.length; i++) if (allowed.indexOf(keys[i]) === -1) return null;
  var out = { action: 'glide_click' };
  if (raw.action !== undefined && String(raw.action) !== 'glide_click') return null;
  if (raw.path !== undefined && raw.path !== null && raw.path !== '') {
    var p = String(raw.path).trim();
    if (p.length > 120 || !(HANDSFREE_CURSOR_PATH_RE.test(p.split(/[?#]/)[0].replace(/\.html$/i, '')) || HANDSFREE_CURSOR_BILL_PATH_RE.test(p.split(/[?#]/)[0])) || /\.\.|\/\//.test(p)) return null;
    out.path = handsFreeCursorPath(p);
  }
  if (raw.section !== undefined && raw.section !== null && raw.section !== '') {
    var s = String(raw.section).trim().toLowerCase().replace(/_/g, '-');
    var alias = { wva: 'word-vs-action', 'word-action': 'word-vs-action', votes: 'voting-record', voting: 'voting-record', exec: 'executive-actions', 'executive-record': 'executive-actions', positions: 'stances', stance: 'stances', topic: 'stance-topic' };
    if (alias[s]) s = alias[s];
    if (HANDSFREE_CURSOR_SECTIONS.indexOf(s) === -1) return null;
    out.section = s;
  }
  if (raw.topic !== undefined && raw.topic !== null && raw.topic !== '') {
    var k = String(raw.topic).trim().toLowerCase();
    if (!/^[a-z0-9_]{1,80}$/.test(k)) return null;
    out.topic = k;
  }
  if (raw.label !== undefined && raw.label !== null && raw.label !== '') {
    var l = String(raw.label).replace(/[\r\n<>]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!l || l.length > 60 || /javascript:|https?:|[{}]/i.test(l)) return null;
    out.label = l;
  }
  if (raw.academy !== undefined && raw.academy !== null && raw.academy !== '') {
    var a = String(raw.academy).trim().toLowerCase();
    if (HANDSFREE_CURSOR_ACADEMY_OPS.indexOf(a) === -1) return null;
    out.academy = a;
  }
  if (raw.track !== undefined && raw.track !== null && raw.track !== '') {
    var tr = String(raw.track).trim().toLowerCase();
    if (HANDSFREE_CURSOR_TRACKS.indexOf(tr) === -1) return null;
    out.track = tr;
  }
  if (raw.selector !== undefined && raw.selector !== null && raw.selector !== '') {
    var sel = String(raw.selector).trim();
    if (!HANDSFREE_CURSOR_SELECTOR_RE.test(sel)) return null;
    out.selector = sel;
  }
  out.click = raw.click === false ? false : true;
  if (!out.section && !out.label && !out.academy && !out.selector && !out.topic) return null;
  if (out.academy === 'track' && !out.track) return null;
  return out;
}

function serializeHandsFreeCursorHandoff(spec, now) {
  var clean = validateHandsFreeCursorSpec(spec);
  if (!clean || !clean.path) return '';
  clean.v = 1;
  clean.at = Number(now) || Date.now();
  return JSON.stringify(clean);
}

/** Parse a stored handoff. Returns the spec when fresh and (optionally) for this path. */
function deserializeHandsFreeCursorHandoff(raw, currentPath, now) {
  try {
    if (!raw) return null;
    var o = JSON.parse(raw);
    if (!o || o.v !== 1) return null;
    var t = Number(now) || Date.now();
    if (!o.at || t - Number(o.at) > HANDSFREE_CURSOR_HANDOFF_TTL_MS || Number(o.at) - t > 60000) return null;
    var spec = validateHandsFreeCursorSpec(o);
    if (!spec || !spec.path) return null;
    if (currentPath !== undefined && currentPath !== null && handsFreeCursorPath(currentPath) !== spec.path) return null;
    return spec;
  } catch (e) { return null; }
}

/**
 * Safe on-page click filter over a plain description of an element:
 * { tag, type, role, href, target, download, inForm, inCompass, disabled, hidden, text, ariaLabel, origin, pageOrigin, pagePath }
 * Allows visible buttons, summaries, tabs, role=button and same-site links.
 * Refuses Compass's own UI, disabled/hidden controls, submits, form submits,
 * downloads, new-tab links, external links, and save/confirm/delete-like controls.
 */
function isSafeHandsFreeClickDescriptor(d) {
  if (!d || typeof d !== 'object') return false;
  if (d.inCompass || d.disabled || d.hidden) return false;
  var tag = String(d.tag || '').toUpperCase();
  var type = String(d.type || '').toLowerCase();
  var role = String(d.role || '').toLowerCase();
  if (type === 'submit' || type === 'reset' || type === 'file' || type === 'password') return false;
  if (d.inForm && !(tag === 'BUTTON' && type === 'button') && tag !== 'SUMMARY' && role !== 'tab') return false;
  var blob = [d.ariaLabel || '', d.text || '', d.id || ''].join(' ').slice(0, 200);
  if (HANDSFREE_CURSOR_UNSAFE_RE.test(blob)) return false;
  if (tag === 'A') {
    if (d.download) return false;
    var href = String(d.href || '').trim();
    if (/^(?:javascript|data|mailto|tel|blob):/i.test(href)) return false;
    if (String(d.target || '').toLowerCase() === '_blank') return false;
    if (!href) return false;
    if (d.origin && d.pageOrigin && d.origin !== d.pageOrigin) return false;
    return true;
  }
  if (tag === 'BUTTON' || tag === 'SUMMARY') return true;
  if (role === 'tab' || role === 'button') return tag !== 'INPUT' && tag !== 'FORM';
  if (tag === 'INPUT') return type === 'button' || type === 'checkbox' || type === 'radio';
  return false;
}

function handsFreeLabelNorm(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Score how well a candidate's visible label matches the spoken label (0 = no match). */
function handsFreeLabelMatchScore(candidateText, wanted) {
  var c = handsFreeLabelNorm(candidateText), w = handsFreeLabelNorm(wanted);
  if (!c || !w) return 0;
  if (c === w) return 3;
  if (c.indexOf(w) === 0 && w.length >= 3) return 2;
  if ((' ' + c + ' ').indexOf(' ' + w + ' ') !== -1 && w.length >= 3) return 1;
  return 0;
}

/** AI cursor_action allowlist. Accepts { type:'glide_click', path?, selector?, label?, section?, topic?, academy?, track? }. */
function validateCursorAction(raw, verifyPath) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  var keys = Object.keys(raw);
  for (var i = 0; i < keys.length; i++) if (['type', 'path', 'selector', 'label', 'section', 'topic', 'academy', 'track', 'click'].indexOf(keys[i]) === -1) return null;
  if (raw.type !== undefined && String(raw.type).trim().toLowerCase() !== 'glide_click') return null;
  var spec = {};
  ['path', 'selector', 'label', 'section', 'topic', 'academy', 'track', 'click'].forEach(function (k) { if (raw[k] !== undefined) spec[k] = raw[k]; });
  if (spec.path !== undefined && spec.path !== null && spec.path !== '') {
    var p = String(spec.path).trim();
    if (!p.startsWith('/') || p.startsWith('//')) return null;
    if (typeof verifyPath === 'function') {
      var v = verifyPath(p);
      if (!v) return null;
      p = v;
    }
    spec.path = p.split(/[?#]/)[0];
  }
  var clean = validateHandsFreeCursorSpec(spec);
  if (!clean) return null;
  clean.type = 'glide_click';
  return clean;
}
// HANDSFREE-CURSOR-PURE-END

export {
  HANDSFREE_CURSOR_HANDOFF_KEY,
  HANDSFREE_CURSOR_HANDOFF_TTL_MS,
  parseHandsFreeCursorCommand,
  validateHandsFreeCursorSpec,
  serializeHandsFreeCursorHandoff,
  deserializeHandsFreeCursorHandoff,
  isSafeHandsFreeClickDescriptor,
  handsFreeLabelMatchScore,
  validateCursorAction,
  handsFreeCursorPath,
};
