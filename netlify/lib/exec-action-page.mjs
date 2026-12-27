// exec-action-page.mjs — resolve an executive action by slug and render its
// /exec/<slug> page into exec.html's seam, in the bill file's own design.
//
// Source of the record: db/exec-action-seed.json (the curated Executive Enactment
// Record). Live database rows (vr_measures in the executive chamber, with their
// vr_positions actor and vr_measure_issues mappings) are merged in by the function
// when the database answers; the seed wins on any document both hold.

import { execActionSlug, execActionAliases, normalizeExecSlug } from "./exec-action-slug.mjs";

export const SITE = "https://politidex.fyi";

export function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// ── Index ──────────────────────────────────────────────────────────────────
export function buildExecIndex(seed, extra = []) {
  const bySlug = new Map();
  const actions = [];
  const add = (pid, a, origin) => {
    if (!a || !a.documentId) return;
    const slug = execActionSlug(a);
    if (!slug) return;
    const rec = { ...a, pid, slug, origin };
    actions.push(rec);
    for (const al of execActionAliases(a)) if (!bySlug.has(al)) bySlug.set(al, rec);
  };
  const groups = (seed && seed.actions) || {};
  for (const [pid, list] of Object.entries(groups)) for (const a of list || []) add(pid, a, "seed");
  for (const e of extra || []) add(e.pid, e.action, "db");
  return { bySlug, actions };
}

export function resolveExecAction(index, rawSlug) {
  const s = normalizeExecSlug(rawSlug);
  if (!s || !/^[a-z0-9][a-z0-9._-]{0,120}$/.test(s)) return null;
  return index.bySlug.get(s) || null;
}

export function execSlugFromPath(pathname) {
  let p = String(pathname || "");
  p = p.replace(/^\/\.netlify\/functions\/exec-action-page/, "/exec").replace(/^\/api\/exec-action-page/, "/exec");
  const m = /^\/exec(?:\/(.*))?$/.exec(p);
  if (!m) return null;
  return m[1] == null ? "" : m[1];
}

// ── Labels ─────────────────────────────────────────────────────────────────
export function execTypeBadge(a) {
  const id = String(a.documentId || "");
  if (a.actionClass === "executive_order") return "Executive Order";
  if (a.actionClass === "signed_law") return "Signed Law";
  if (a.actionClass === "vetoed_law") return "Veto";
  if (/^Proclamation\b/i.test(id)) return "Proclamation";
  if (/Memorandum\b/i.test(id)) return "Memorandum";
  if (/Determination\b/i.test(id)) return "Determination";
  return "Directive";
}

const STANDING_LABEL = {
  in_force: "In force",
  partly_blocked: "Partly blocked in court",
  blocked: "Blocked by court order",
  struck_down: "Struck down",
  overridden: "Overridden by Congress",
  rescinded: "Rescinded",
  challenged_unverified: "Challenged in court — no ruling on file",
  superseded: "Superseded by later action",
  expired: "Lapsed or expired",
  published_dcpd: "Published in the Daily Compilation",
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function niceDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!m) return String(iso || "");
  return MONTHS[+m[2] - 1] + " " + (+m[3]) + ", " + m[1];
}

function termWords(term) {
  const t = String(term || "");
  if (t === "45") return "First term (45th President)";
  if (t === "47") return "Second term (47th President)";
  return t ? "Term " + t : "";
}

function hostOf(u) {
  try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; }
}

function stripEmoji(s) {
  return String(s || "").replace(/^[^A-Za-z0-9"'(]+\s*/, "").trim();
}

export function issueLabel(key, issues) {
  const v = issues && issues[key];
  return stripEmoji(typeof v === "string" ? v : (v && (v.label || v.l)) || "") || key;
}

// Stance card address on the profile: the Compass topic jump the person file reads.
export function stanceCardHref(pid, key) {
  return "/p/" + encodeURIComponent(pid) + "?topic=" + encodeURIComponent(key) + "#stances";
}

const SAID_LABEL = { support: "Said: supports", oppose: "Said: opposes", mixed: "Said: mixed" };

// Neutral reading of the stated position against what the action did on the issue.
export function wordActionReading(said, direction) {
  if (!said) return "No stated position on file for this issue";
  if (said === "mixed") return "Stated position is mixed, so it is not checked for direction";
  if (said === "support") return direction === "advances" ? "Action lines up with the stated position" : "Action cuts against the stated position";
  if (said === "oppose") return direction === "opposes" ? "Action lines up with the stated position" : "Action cuts against the stated position";
  return "";
}

// ── Body ───────────────────────────────────────────────────────────────────
function summarySection(a, fr) {
  const issues = (a.issues || []).filter((m) => m && m.issueKey);
  const items = issues.filter((m) => m.plain).map((m) =>
    '<li data-pdx-bill-provision data-pdx-exec-issue="' + esc(m.issueKey) + '"><p class="pdx-bill-does-t">' + esc(m.plain) + "</p>" +
    (m.rationale
      ? '<details class="pdx-bill-does-q"><summary>Sections relied on</summary><blockquote>' + esc(m.rationale) + "</blockquote></details>"
      : "") +
    "</li>").join("");
  const abstract = fr && fr.abstract ? '<p class="pdx-bill-crs-blurb">' + esc(fr.abstract) + "</p>" : "";
  const src = a.sourceUrl
    ? '<p class="pdx-bill-src" data-pdx-exec-summary-src><span class="pdx-bill-k">Source</span> ' + esc(a.sourceLabel || "Official source") +
      ' · <a href="' + esc(a.sourceUrl) + '" rel="noopener noreferrer" target="_blank">' + esc(hostOf(a.sourceUrl)) + " ↗</a></p>"
    : "";
  return '<section class="pdx-bill-issues pdx-bill-does" data-pdx-exec-summary>' +
    "<h2>What this action does</h2>" + abstract +
    (items ? "<ul>" + items + "</ul>" : '<p class="pdx-bill-issues-none">No plain-language summary is on file for this action yet.</p>') +
    src +
    '<p class="pdx-bill-does-note">Each line says what the action did on one issue it touches, written from the official document. For the exact legal text, read the official record.</p>' +
    "</section>";
}

function sectionsBlock(a, fr) {
  if (!fr || !fr.sections || !fr.sections.length) return "";
  const rows = fr.sections.map((s) =>
    '<div class="pdx-exec-sec" data-pdx-exec-section="' + esc(s.number) + '"><h3>Sec. ' + esc(s.number) + (s.heading ? ". " + esc(s.heading) : "") + "</h3>" +
    s.paragraphs.map((p) => "<p>" + esc(p) + "</p>").join("") + "</div>").join("");
  return '<section class="pdx-bill-issues" data-pdx-exec-sections><h2>Section by section</h2>' +
    '<details class="pdx-bill-crs-more"><summary>Read the ' + fr.sections.length + " sections from the Federal Register text</summary>" + rows + "</details>" +
    (fr.htmlUrl ? '<p class="pdx-bill-src"><a href="' + esc(fr.htmlUrl) + '" target="_blank" rel="noopener noreferrer">Full text on federalregister.gov ↗</a></p>' : "") +
    "</section>";
}

function issuesSection(a, ctx) {
  const issues = (a.issues || []).filter((m) => m && m.issueKey);
  if (!issues.length) {
    return '<section class="pdx-bill-issues pdx-bill-topics-one" data-pdx-bill-issues><h2>Every issue this action touches</h2>' +
      '<p class="pdx-bill-issues-none">No issues are mapped to this action yet.</p></section>';
  }
  const seen = new Set();
  const chips = issues.filter((m) => /^[A-Za-z0-9_]+$/.test(m.issueKey) && (seen.has(m.issueKey) ? false : (seen.add(m.issueKey), true)))
    .map((m) => '<a class="pdx-bill-tag" href="/i/' + esc(encodeURIComponent(m.issueKey)) + '" data-pdx-bill-tag="' + esc(m.issueKey) + '">' +
      esc(issueLabel(m.issueKey, ctx.issues)) + "</a>").join(" ");
  const cards = issues.map((m) => {
    const k = /^[A-Za-z0-9_]+$/.test(m.issueKey) ? m.issueKey : "";
    const dir = m.direction === "advances" || m.direction === "opposes" ? m.direction : "";
    return '<li data-pdx-bill-issue' + (k ? ' id="pdx-topic-' + esc(k) + '" data-pdx-bill-issue-key="' + esc(k) + '"' : "") + ">" +
      (k ? '<a class="pdx-bill-iss-i pdx-bill-iss-link" href="/i/' + esc(encodeURIComponent(k)) + '">' + esc(issueLabel(k, ctx.issues)) + "</a>"
         : '<span class="pdx-bill-iss-i">' + esc(m.issueKey) + "</span>") +
      (dir ? ' <span class="pdx-exec-dir" data-dir="' + dir + '">' + (dir === "advances" ? "Advances" : "Cuts against") + "</span>" : "") +
      (m.isPrimary ? ' <span class="pdx-exec-read">primary</span>' : "") +
      (m.plain ? ' <span class="pdx-bill-iss-l">' + esc(m.plain) + "</span>" : "") +
      "</li>";
  }).join("");
  return '<section class="pdx-bill-issues pdx-bill-topics-one" data-pdx-bill-issues data-pdx-bill-topics-one data-pdx-exec-issues>' +
    "<h2>Every issue this action touches</h2>" +
    '<p class="pdx-bill-also" data-pdx-bill-also>' + chips + "</p>" +
    "<ul>" + cards + "</ul></section>";
}

function stanceSection(a, ctx) {
  const pid = a.pid;
  const name = ctx.personName || pid;
  const stances = ctx.stances || {};
  const issues = (a.issues || []).filter((m) => m && m.issueKey);
  const rows = issues.map((m) => {
    const k = m.issueKey;
    const st = stances[pid + "|" + k] || null;
    const said = st && st.w ? String(st.w) : "";
    const reading = wordActionReading(said, m.direction);
    return '<li data-pdx-exec-stance="' + esc(k) + '">' +
      '<a class="pdx-bill-iss-i pdx-bill-iss-link" href="/i/' + esc(encodeURIComponent(k)) + '">' + esc(issueLabel(k, ctx.issues)) + "</a>" +
      (said ? ' <span class="pdx-exec-said" data-said="' + esc(said) + '">' + esc(SAID_LABEL[said] || said) + "</span>" : "") +
      (m.direction ? ' <span class="pdx-exec-dir" data-dir="' + esc(m.direction) + '">Action: ' + (m.direction === "advances" ? "advances" : "cuts against") + "</span>" : "") +
      (st && st.t ? '<span class="pdx-exec-stance-text">“' + esc(st.t) + "”" + (st.s ? ' <span class="pdx-exec-read">— ' + esc(st.s) + "</span>" : "") + "</span>" : "") +
      '<span class="pdx-exec-stance-text pdx-exec-read">' + esc(reading) + "</span>" +
      '<p class="pdx-bill-iss-src pdx-exec-links">' +
      '<a class="pdx-bill-iss-src-link" data-pdx-exec-stance-link="' + esc(k) + '" href="' + esc(stanceCardHref(pid, k)) + '">' +
      esc(st ? "See " + name + "’s stance card on this issue →" : "See " + name + "’s stance section →") + "</a></p>" +
      "</li>";
  }).join("");
  return '<section class="pdx-bill-issues" data-pdx-exec-stances><h2>Word vs Action: what ' + esc(name) + " said on these issues</h2>" +
    '<p class="pdx-exec-meta">Each issue this action touches, next to ' + esc(name) + "’s stated position on that same issue. " +
    '<a href="/p/' + esc(encodeURIComponent(pid)) + '">Open ' + esc(name) + "’s profile →</a></p>" +
    (rows ? "<ul>" + rows + "</ul>" : '<p class="pdx-bill-issues-none">No issues are mapped to this action yet.</p>') +
    "</section>";
}

function standingBlock(a) {
  const st = (a.status || []).filter((s) => s && s.status);
  if (!st.length) return "";
  return '<section class="pdx-bill-issues" data-pdx-exec-standing><h2>Standing</h2><ul>' +
    st.map((s) => "<li><b>" + esc(STANDING_LABEL[s.status] || s.status) + "</b>" +
      (s.effectiveAt ? " · " + esc(niceDate(s.effectiveAt)) : "") +
      (s.authority ? " · " + esc(s.authority) : "") +
      (s.note ? '<span class="pdx-exec-stance-text">' + esc(s.note) + "</span>" : "") +
      (s.sourceUrl ? '<p class="pdx-bill-iss-src"><a class="pdx-bill-iss-src-link" href="' + esc(s.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(s.sourceLabel || "Source") + " ↗</a></p>" : "") +
      "</li>").join("") + "</ul></section>";
}

function billFileLink(a) {
  if ((a.actionClass === "signed_law" || a.actionClass === "vetoed_law") && a.measureNumber && a.congress) {
    return '<a href="/b/' + esc(encodeURIComponent(String(a.congress))) + "/" + esc(encodeURIComponent(String(a.measureNumber))) + '">Bill page for ' + esc(a.measureNumber) + " →</a>";
  }
  return "";
}

export function renderExecBody(a, ctx = {}) {
  const name = ctx.personName || a.pid;
  const badge = execTypeBadge(a);
  const meta = [];
  if (a.actedAt) meta.push((a.actionClass === "vetoed_law" ? "Vetoed " : a.actionClass === "directive" ? "Issued " : "Signed ") + niceDate(a.actedAt));
  if (a.publishedAt && a.publishedAt !== a.actedAt) meta.push("published " + niceDate(a.publishedAt));
  if (a.frCitation) meta.push(a.frCitation);
  const tw = termWords(a.term);
  if (tw) meta.push(tw);
  const latest = (a.status || []).length ? a.status[a.status.length - 1] : null;
  const statusLine = latest && latest.status
    ? '<p class="pdx-bill-status" data-pdx-exec-status="' + esc(latest.status) + '"><span class="pdx-bill-status-k">Standing</span> ' +
      esc(a.actionClass === "vetoed_law" && latest.status === "in_force" ? "Veto held" : (STANDING_LABEL[latest.status] || latest.status)) + "</p>"
    : "";
  return '<main id="pdx-bill-doc" class="pdx-bill-doc" data-pdx-bill-doc data-pdx-exec-doc data-pdx-exec-slug="' + esc(a.slug) + '" data-pdx-exec-class="' + esc(a.actionClass) + '">' +
    statusLine +
    '<header class="pdx-bill-head" data-pdx-bill-head>' +
    '<p class="pdx-bill-kicker"><span class="pdx-exec-badge" data-class="' + esc(a.actionClass) + '" data-pdx-exec-badge>' + esc(badge) + "</span> · Executive action</p>" +
    '<h1 class="pdx-bill-num">' + esc(a.documentId) + "</h1>" +
    (a.title ? '<p class="pdx-bill-title">' + esc(a.title) + "</p>" : "") +
    '<p class="pdx-exec-meta" data-pdx-exec-meta>' + meta.map(esc).join(" · ") +
    (meta.length ? " · " : "") + '<a data-pdx-exec-person href="/p/' + esc(encodeURIComponent(a.pid)) + '">' + esc(name) + "</a>" +
    (a.sourceUrl ? ' · <a data-pdx-exec-source href="' + esc(a.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(a.sourceLabel || "Official source") + " ↗</a>" : "") +
    "</p>" +
    (billFileLink(a) ? '<p class="pdx-exec-meta pdx-exec-links">' + billFileLink(a) + "</p>" : "") +
    "</header>" +
    summarySection(a, ctx.fr) +
    sectionsBlock(a, ctx.fr) +
    issuesSection(a, ctx) +
    stanceSection(a, ctx) +
    standingBlock(a) +
    "</main>";
}

export function renderExecEmpty(slug) {
  return '<main id="pdx-bill-doc" class="pdx-bill-doc" data-pdx-bill-doc data-pdx-exec-doc data-pdx-exec-empty="1">' +
    '<p class="pdx-bill-kicker">Executive action</p>' +
    '<h1 class="pdx-bill-num">No executive action on file at this address</h1>' +
    "<p>PolitiDex holds no executive action under this address" + (slug ? " (" + esc(slug) + ")" : "") +
    ". Rather than show you the front page and let you think the link worked, here is the plain answer: it does not resolve to a record we hold.</p>" +
    '<p class="pdx-bill-open"><a href="/">Go to PolitiDex</a></p></main>';
}

function setMeta(html, attr, key, value) {
  const needle = "<meta " + attr + '="' + key + '" content="';
  const at = html.indexOf(needle);
  if (at < 0) return html;
  const end = html.indexOf('"', at + needle.length);
  if (end < 0) return html;
  return html.slice(0, at + needle.length) + esc(value) + html.slice(end);
}

export function renderExecPage(shell, a, ctx = {}) {
  let html = String(shell || "");
  const A = "<!--pdx:exec-doc-->", B = "<!--/pdx:exec-doc-->";
  const ia = html.indexOf(A), ib = html.indexOf(B);
  const body = a ? renderExecBody(a, ctx) : renderExecEmpty(ctx.slug || "");
  if (ia >= 0 && ib > ia) html = html.slice(0, ia + A.length) + body + html.slice(ib);
  if (a) {
    const badge = execTypeBadge(a);
    const title = a.documentId + (a.title ? " · " + a.title : "") + " · PolitiDex";
    const first = ((a.issues || []).find((m) => m && m.plain) || {}).plain || "";
    const desc = (badge + ": " + a.documentId + ", " + (a.title || "") + ". " + first).slice(0, 300);
    const url = SITE + "/exec/" + a.slug;
    html = html.replace(/<title>[^<]*<\/title>/, () => "<title>" + esc(title) + "</title>");
    html = html.replace(/(<link rel="canonical" href=")[^"]*(")/, (m, x, y) => x + esc(url) + y);
    html = setMeta(html, "name", "description", desc);
    html = setMeta(html, "property", "og:title", title);
    html = setMeta(html, "property", "og:description", desc);
    html = setMeta(html, "property", "og:url", url);
    html = setMeta(html, "name", "twitter:title", title);
    html = setMeta(html, "name", "twitter:description", desc);
  } else {
    html = html.replace(/<title>[^<]*<\/title>/, "<title>No executive action on file · PolitiDex</title>");
    html = html.replace(/<\/head>/i, '<meta name="robots" content="noindex" /></head>');
  }
  return html;
}
