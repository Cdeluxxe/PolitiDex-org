/* ═══════════════════════════════════════════════════════════════════════════
   PolitiDex — bill title display  ·  window.PDXBillTitle
   ────────────────────────────────────────────────────────────────────────────
   DISPLAY ONLY. Official titles are left alone in the data. This helper is
   for the moment a page prints a measure number next to its title.

   House and Senate amendments often have no real name from Congress, so the
   official title is just "H.Amdt. 232 (Bost) to H.R. 8598". Printing the
   number and then that title doubles the number. When the title starts with
   the measure's own number:

     · If it names a sponsor and a parent bill, show
       "H.Amdt. 232: Rep. Bost's amendment to H.R. 8598"
       (Sen. for S.Amdt.). A description after a dash is kept.
     · Otherwise, drop the duplicated number and keep the rest.

   Other measures are unchanged: "H.R. 1 — One Big Beautiful Bill Act".
   ═══════════════════════════════════════════════════════════════════════════ */
(function (root) {
  function str(v) { return String(v == null ? '' : v).trim(); }

  function escapeRe(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // How many leading characters of `title` are the measure number, if any.
  function numberPrefixLen(title, number) {
    var n = str(number), t = String(title == null ? '' : title);
    if (!n || !t) return 0;
    var re = new RegExp('^' + escapeRe(n).replace(/\\s+/g, '\\s+') + '(?=\\s|[([—–-]|$)', 'i');
    var m = re.exec(t);
    return m ? m[0].length : 0;
  }

  function honorific(number) {
    var n = str(number);
    if (/^S\.Amdt/i.test(n)) return 'Sen.';
    if (/^H\.Amdt/i.test(n)) return 'Rep.';
    return '';
  }

  function possessive(name) {
    name = str(name);
    if (!name) return '';
    return /s$/i.test(name) ? name + '\'' : name + '\'s';
  }

  // Title to print beside the number — never repeats the number.
  function title(number, rawTitle) {
    var n = str(number);
    var t = str(rawTitle);
    if (!t) return '';
    var pre = numberPrefixLen(t, n);
    if (!pre) return t;
    var rest = t.slice(pre).replace(/^\s*[—–-]\s*/, '').trim();
    var m = /^\(([^)]+)\)\s+to\s+(.+)$/.exec(rest);
    if (m) {
      var parentAndDesc = m[2];
      var dash = parentAndDesc.search(/\s+[—–-]\s+/);
      var parent = (dash >= 0 ? parentAndDesc.slice(0, dash) : parentAndDesc).trim();
      var desc = dash >= 0 ? parentAndDesc.slice(dash).replace(/^\s*[—–-]\s*/, '').trim() : '';
      var honor = honorific(n);
      var phrase = (honor ? honor + ' ' : '') + possessive(m[1]) + ' amendment to ' + parent;
      return desc ? phrase + ' — ' + desc : phrase;
    }
    return rest;
  }

  // One-line form: the rewritten amendment line, or "number — title".
  function line(number, rawTitle) {
    var n = str(number);
    var t = str(rawTitle);
    if (!n) return t;
    if (!t) return n;
    var pre = numberPrefixLen(t, n);
    if (pre) {
      var shown = title(n, t);
      return shown ? n + ': ' + shown : n;
    }
    if (t === n) return n;
    return n + ' — ' + t;
  }

  var API = {
    numberPrefixLen: numberPrefixLen,
    title: title,
    line: line
  };

  root.PDXBillTitle = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : typeof globalThis !== 'undefined' ? globalThis : this);
