// exec-action-page.mjs — resolve an executive action by slug and render its
// /exec/<slug> page into exec.html's seam, in the bill file's own design.
//
// Source of the record: db/exec-action-seed.json (the curated Executive Enactment
// Record). Live database rows (vr_measures in the executive chamber, with their
// vr_positions actor and vr_measure_issues mappings) are merged in by the function
// when the database answers; the seed wins on any document both hold.

import { execActionSlug, execActionAliases, normalizeExecSlug } from "./exec-action-slug.mjs";
import coreTable from "./issue-core-of.json" with { type: "json" };

export const SITE = "https://politidex.fyi";

export function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function slugifyPid(pid) {
  return String(pid || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// ── Index ──────────────────────────────────────────────────────────────────
export function buildExecIndex(seed, extra = []) {
  const bySlug = new Map();
  const actions = [];
  const add = (pid, a, origin) => {
    if (!a || !a.documentId) return;
    let slug = execActionSlug(a);
    if (!slug) return;
    const taken = actions.find((x) => x.slug === slug);
    if (taken && taken.pid !== pid && origin === "db") slug = slug + "-" + slugifyPid(pid);
    else if (taken && taken.pid === pid) return;
    const rec = { ...a, pid, slug, origin };
    actions.push(rec);
    if (!bySlug.has(slug)) bySlug.set(slug, rec);
    for (const al of execActionAliases(a)) if (!bySlug.has(al)) bySlug.set(al, rec);
  };
  const groups = (seed && seed.actions) || {};
  for (const [pid, list] of Object.entries(groups)) for (const a of list || []) add(pid, a, "seed");
  for (const e of extra || []) add(e.pid, e.action, "db");
  return { bySlug, actions };
}

// ── Live database rows ─────────────────────────────────────────────────────
// A row read from vr_measures + vr_positions (+ vr_measure_issues), shaped like
// a seed row. Presidential rows only: a governor's signed or vetoed bill is not
// a presidential executive action.
export function isPresidentialOffice(person) {
  const o = String((person && (person.o || person.office)) || "");
  if (!/president/i.test(o)) return false;
  if (/vice president|president pro|senate president|state senate|assembly|board|city|council|candidate/i.test(o)) return false;
  return /president/i.test(o);
}

export function dbRowToExecAction(r, issueRows = []) {
  const ext = r && r.external_ids && typeof r.external_ids === "object" ? r.external_ids : {};
  const at = String((r && r.action_type) || "");
  const mt = String((r && r.measure_type) || "");
  const number = String((r && r.number) || "").trim();
  const cls = at === "vetoed" ? "vetoed_law" : at === "signed" && mt !== "executive_order" && mt !== "proclamation" && mt !== "memorandum"
    ? "signed_law"
    : (mt === "executive_order" || /^Executive Order\b/i.test(number) ? "executive_order" : "directive");
  const acted = r && r.acted_at ? new Date(r.acted_at).toISOString().slice(0, 10) : "";
  const billLike = /^(?:H\.R\.|S\.|H\.J\.\s*Res\.|S\.J\.\s*Res\.|H\.\s*Res\.|S\.\s*Res\.)\s*\d+/i.test(number);
  const action = {
    actionClass: cls,
    documentId: number,
    title: String((r && r.title) || ""),
    actedAt: acted,
    term: ext.term || "",
    congress: (r && r.congress) || undefined,
    frDocumentNumber: ext.frDocumentNumber || ext.fr_document_number || undefined,
    frCitation: ext.frCitation || ext.fr_citation || undefined,
    sourceUrl: (r && r.source_url) || "",
    sourceLabel: (r && r.source_label) || "Official source",
    issues: (issueRows || []).map((m) => ({
      issueKey: m.issue_key,
      direction: m.support_meaning === "yea_opposes" ? "opposes" : "advances",
      isPrimary: !!m.is_primary,
      plain: "",
      rationale: m.rationale || "",
    })),
    status: [],
  };
  if (ext.executiveOrder && !action.executiveOrderNumber) action.executiveOrderNumber = Number(ext.executiveOrder) || undefined;
  if ((cls === "signed_law" || cls === "vetoed_law") && billLike) {
    action.measureNumber = number.replace(/\s*\(.*$/, "").replace(/\s+/g, " ");
    // A signed law is addressed by its public law number when the row knows it.
    const pl = ext.publicLaw || ext.public_law || "";
    if (cls === "signed_law" && /^\d+-\d+$/.test(String(pl))) action.documentId = "Public Law " + pl;
  }
  return { pid: String((r && r.politician_id) || ""), action };
}

const normUrlKey = (u) => String(u || "").trim().replace(/[#?].*$/, "").replace(/\/+$/, "").toLowerCase();

// Drop database rows the seed already holds, matched on any shared identity:
// document id, source URL, Federal Register document number, or the bill a
// signed law or veto acted on. Also drops rows that are not a president's.
export function filterDbExtras(seedIdx, extras, people = null) {
  const docs = new Set(), urls = new Set(), frs = new Set(), bills = new Set(), slugs = new Set();
  for (const a of seedIdx.actions || []) {
    docs.add(a.pid + "|" + String(a.documentId || "").trim().toLowerCase());
    if (a.sourceUrl) urls.add(normUrlKey(a.sourceUrl));
    if (a.frDocumentNumber) frs.add(String(a.frDocumentNumber));
    if (a.measureNumber && a.congress) bills.add(a.pid + "|" + a.congress + "|" + String(a.measureNumber).replace(/\s+/g, " ").toLowerCase() + "|" + a.actionClass);
    slugs.add(a.slug);
  }
  const out = [];
  for (const e of extras || []) {
    if (!e || !e.pid || !e.action) continue;
    if (people && people[e.pid] && !isPresidentialOffice(people[e.pid])) continue;
    const a = e.action;
    if (docs.has(e.pid + "|" + String(a.documentId || "").trim().toLowerCase())) continue;
    if (a.sourceUrl && urls.has(normUrlKey(a.sourceUrl))) continue;
    if (a.frDocumentNumber && frs.has(String(a.frDocumentNumber))) continue;
    if (a.measureNumber && a.congress && bills.has(e.pid + "|" + a.congress + "|" + String(a.measureNumber).replace(/\s+/g, " ").toLowerCase() + "|" + a.actionClass)) continue;
    out.push(e);
  }
  return out;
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
  reported_action: "Military action reported",
};

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
export function niceDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!m) return String(iso || "");
  return MONTHS[+m[2] - 1] + " " + (+m[3]) + ", " + m[1];
}

export function ordinal(n) {
  const v = Number(n);
  const mod100 = v % 100;
  const suffix = mod100 >= 11 && mod100 <= 13 ? "th" : ({ 1: "st", 2: "nd", 3: "rd" })[v % 10] || "th";
  return v + suffix;
}

// The term label is read from the president's own profile office line
// ("46th President", "45th & 47th President"), so it is right for any president
// and for a president who served two terms. The action's term number picks
// which term when the office names more than one.
export function termWords(term, office = "") {
  const t = String(term || "").trim();
  const off = String(office || "");
  const nums = /president/i.test(off) && !/vice president/i.test(off)
    ? [...off.matchAll(/(\d+)(?:st|nd|rd|th)/gi)].map((m) => m[1])
    : [];
  if (/^\d+$/.test(t)) {
    const label = ordinal(t) + " President";
    if (nums.length > 1 && nums.includes(t)) {
      const words = ["First", "Second", "Third", "Fourth"];
      const i = nums.indexOf(t);
      return (words[i] || "Term " + (i + 1)) + " term (" + label + ")";
    }
    return label;
  }
  if (nums.length) return nums.map((n) => ordinal(n) + " President").join(" & ");
  return t ? "Term " + t : "";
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



// ── Section touchpoints per issue ───────────────────────────────────────────
// One mapped issue can be touched by several parts of the order. EO 13813 maps
// one issue, Lower Healthcare Costs, but Sec. 1, Sec. 2, Sec. 3 and Sec. 4 each
// carry that issue's chip. The touchpoints are exactly the parts whose
// "Issues this part touches" row carries the issue, so the count on the issue
// card matches what the section-by-section list shows.
function touchUnit(part) {
  const kind = part.kind || "section";
  if (kind === "paragraph" || kind === "text") return "paragraph";
  if (kind === "clause") return "clause";
  if (kind === "division") return "division";
  return "section";
}
function shortPartLabel(part) {
  const kind = part.kind || "section";
  if (kind === "paragraph" || kind === "text") return "Para. " + part.number;
  if (kind === "clause") return "Clause (" + part.number + ")";
  if (kind === "division") return String(part.number || "");
  return "Sec. " + part.number;
}
function oneLine(text, max = 170) {
  let t = String(text || "").replace(/\s+/g, " ").trim();
  t = t.replace(/^\((?:[a-z]|\d+|[ivx]+)\)\s*/i, "");
  const m = /^(.{30,}?[.;])\s+[A-Z(]/.exec(t);
  if (m) t = m[1];
  if (t.length > max) {
    const cut = t.slice(0, max);
    t = cut.slice(0, Math.max(cut.lastIndexOf(" "), 40)).replace(/[,;:\s]+$/, "") + "…";
  }
  return t;
}
export function issueTouchpoints(a, fr) {
  const out = new Map();
  if (!fr || !Array.isArray(fr.sections) || !fr.sections.length) return out;
  const parts = fr.sections;
  const chips = sectionIssueChips(a, parts);
  parts.forEach((part, i) => {
    for (const c of chips[i] || []) {
      if (!out.has(c.issueKey)) out.set(c.issueKey, []);
      const body = (part.paragraphs || []).join(" ") || part.line || part.text || "";
      out.get(c.issueKey).push({
        id: partId(part),
        label: shortPartLabel(part),
        heading: String(part.heading || "").replace(/(\w)- (\w)/g, "$1-$2").trim(),
        unit: touchUnit(part),
        line: oneLine(body),
      });
    }
  });
  return out;
}
// Counted in "ways", not "sections": one issue can be touched in several
// different ways, and those touches can run across sections that build on
// each other (Colt, Dec 27, 2026).
function touchCountText(list) {
  return list.length + (list.length === 1 ? " way" : " ways");
}
// Same rule the top topic chip uses: when any issue in the Core Topic is touched
// across several parts, add how many ways, e.g. " · 5 ways".
function coreWaysSuffix(keys, touch) {
  const hits = [];
  for (const k of keys) for (const t of touch.get(k) || []) hits.push(t);
  const multi = keys.some((k) => (touch.get(k) || []).length > 1);
  return multi ? " · " + touchCountText(hits) : "";
}

// ── Issue cards on an omnibus revocation order ──────────────────────────────
// EO 14148 revokes 78 actions inside one Sec. 2, so the opening line of that
// section (EO 13985, the racial equity order) was printed on every issue card,
// climate included. When a touched section is a list of revoked actions, the
// card instead lists the revoked orders and memoranda that belong to THAT
// issue: the ones its own rationale cites by number or by subsection letter,
// plus any revoked order on file whose own issue mappings carry that key.
function revokedListItems(part) {
  const text = ((part && part.paragraphs) || []).join(" ") || (part && part.text) || "";
  const t = String(text).replace(/\s+/g, " ");
  if (!/\brevoked\b/i.test(t)) return [];
  const items = [];
  const re = /\(([a-z]{1,3})\)\s+(Executive Order\s+(\d{3,5})\b[^()]*?\(([^()]{3,400})\)|(?:The\s+)?(?:Presidential\s+)?Memorand(?:um|a)\s+of\s+([^()]+?)\s*\(([^()]{3,400})\))/g;
  for (const m of t.matchAll(re)) {
    if (m[3]) items.push({ letter: m[1], kind: "eo", number: m[3], title: m[4].trim(), label: "EO " + m[3] });
    else items.push({ letter: m[1], kind: "memo", number: "", title: m[6].trim(), label: "Memorandum of " + m[5].replace(/\s+/g, " ").trim() });
  }
  return items.length >= 3 ? items : [];
}

function rationaleLetters(rationale, sectionNumber) {
  const out = new Set();
  const r = String(rationale || "");
  const n = String(sectionNumber);
  for (const m of r.matchAll(/(?:Sections?|Sec\.)\s*(\d+)\s*\(([a-z]{1,3})\)((?:\s*(?:,|and)\s*(?:\d+\s*)?\([a-z]{1,3}\))*)/gi)) {
    if (m[1] !== n) continue;
    out.add(m[2].toLowerCase());
    for (const x of (m[3] || "").matchAll(/\(([a-z]{1,3})\)/g)) out.add(x[1].toLowerCase());
  }
  for (const m of r.matchAll(/(?:^|[\s,])(\d+)\(([a-z]{1,3})\)/g)) if (m[1] === n) out.add(m[2].toLowerCase());
  return out;
}

function matchingRevokedItems(a, m, part, items, catalog) {
  const nums = rationaleEoNumbers(m.rationale);
  const letters = rationaleLetters(m.rationale, part.number);
  const known = eoLookup(catalog);
  return items.filter((it) => {
    if (letters.has(it.letter)) return true;
    if (it.kind !== "eo") return false;
    if (nums.has(it.number)) return true;
    const hit = known.get(it.number);
    return !!(hit && hit.slug !== a.slug && (hit.issues || []).some((x) => x && x.issueKey === m.issueKey));
  }).map((it) => {
    const hit = it.kind === "eo" ? known.get(it.number) : null;
    return { ...it, hit: hit && hit.slug !== a.slug ? hit : null };
  });
}

function revokedItemsHtml(list) {
  if (!list || !list.length) return "";
  return '<ul class="pdx-exec-touch-revoked" data-pdx-exec-touch-revoked="' + list.length + '">' + list.map((it) => {
    const name = it.hit
      ? '<a class="pdx-exec-disp-link" href="/exec/' + esc(encodeURIComponent(it.hit.slug)) + '">' + esc(it.label) + "</a>"
      : '<span class="pdx-exec-disp-num">' + esc(it.label) + "</span>";
    const title = (it.hit && it.hit.title) || it.title;
    const desc = it.hit ? seededOneLiner(it.hit) : "";
    return '<li data-pdx-exec-revoked-letter="' + esc(it.letter) + '">' + name +
      (title ? ' <span class="pdx-exec-disp-title">' + esc(title) + "</span>" : "") +
      (desc ? '<span class="pdx-exec-disp-desc" data-pdx-exec-disp-desc>' + esc(desc) + "</span>" : "") + "</li>";
  }).join("") + "</ul>";
}

function touchOutline(list, a, m, ctx = {}) {
  if (!list || !list.length) return "";
  const parts = (ctx.fr && ctx.fr.sections) || [];
  const lists = new Map();
  for (const part of parts) {
    const items = revokedListItems(part);
    if (items.length) lists.set(shortPartLabel(part), { part, items });
  }
  const omnibus = lists.size > 0 && !!m;
  if (omnibus) {
    // An omnibus revocation order touches an issue through the specific actions it
    // revokes. The purpose section is the order's general justification, so it is
    // dropped, and the badge counts the revoked actions on this issue rather than
    // the sections (Colt, Dec 27, 2026).
    const rows = [];
    let revoked = 0;
    for (const t of list) {
      const listed = lists.get(t.label);
      if (!listed) continue;
      const matches = matchingRevokedItems(a, m, listed.part, listed.items, ctx.catalog);
      revoked += matches.length;
      const head = '<a class="pdx-exec-touch-sec" href="#' + esc(t.id) + '" data-pdx-exec-touch-link>' + esc(t.label) + "</a>" +
        (t.heading ? ' <b class="pdx-exec-touch-t">' + esc(t.heading) + "</b>" : "");
      rows.push('<li data-pdx-exec-touch-part="' + esc(t.label) + '" data-pdx-exec-touch-revocation-list="' + listed.items.length + '">' + head +
        (matches.length
          ? ' <span class="pdx-exec-touch-x">' + (matches.length === 1 ? "This revoked action" : "These " + matches.length + " revoked actions") + " on this issue:</span>" + revokedItemsHtml(matches)
          : ' <span class="pdx-exec-touch-x">Lists ' + listed.items.length + " revoked actions.</span>") +
        "</li>");
    }
    if (!rows.length || !revoked) return "";
    const badge = "Revokes " + revoked + (revoked === 1 ? " action" : " actions");
    return '<div class="pdx-exec-touch" data-pdx-exec-touch="' + revoked + '" data-pdx-exec-touch-kind="revokes">' +
      '<p class="pdx-exec-touch-h"><span class="pdx-exec-touch-badge" data-pdx-exec-touch-badge>' + esc(badge) + "</span></p>" +
      '<ul class="pdx-exec-touch-list">' + rows.join("") + "</ul></div>";
  }
  if (list.length < 2) return "";
  return '<div class="pdx-exec-touch" data-pdx-exec-touch="' + list.length + '">' +
    '<p class="pdx-exec-touch-h"><span class="pdx-exec-touch-badge" data-pdx-exec-touch-badge>Touched ' + esc(touchCountText(list)) + "</span></p>" +
    '<ul class="pdx-exec-touch-list">' +
    list.map((t) => '<li data-pdx-exec-touch-part="' + esc(t.label) + '"><a class="pdx-exec-touch-sec" href="#' + esc(t.id) + '" data-pdx-exec-touch-link>' + esc(t.label) + "</a>" +
      (t.heading ? ' <b class="pdx-exec-touch-t">' + esc(t.heading) + "</b>" : "") +
      (t.line ? ' <span class="pdx-exec-touch-x">' + (t.heading ? "— " : "") + esc(t.line) + "</span>" : "") +
      "</li>").join("") +
    "</ul></div>";
}

// ── Top "Topics this action touches" bar ────────────────────────────────────
// The bill file's top strip, on the executive action page: right under the hero
// header, ahead of the history timeline. One chip per Core Topic the action
// touches, in the site's core order, each in its Core Topic colour with a count
// of the specific issues inside it. The header counts the distinct issues mapped
// to the action, the same way "Topics this bill touches (N)" counts a bill's.
const CORE_OF = (coreTable && coreTable.coreOf) || {};
const CORE_PALETTE = (coreTable && coreTable.palette) || {};
function rgbaOf(hex, a) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ""));
  if (!m) return "rgba(148,163,184," + a + ")";
  const n = parseInt(m[1], 16);
  return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
}
function coreSkinAttr(core) {
  const t = core && CORE_PALETTE[core];
  if (!t || !t.color) return "";
  return ' data-ic="on" style="--pdx-ic:' + esc(t.color) + ";--pdx-ic-soft:" + rgbaOf(t.color, 0.14) +
    ";--pdx-ic-wash:" + rgbaOf(t.color, 0.26) + ";--pdx-ic-ink:" + esc(t.ink || t.color) + ';"';
}
export function coreTopicGroups(issues) {
  const seen = new Set();
  const keys = [];
  for (const m of issues || []) {
    const k = m && m.issueKey ? String(m.issueKey) : "";
    if (!k || seen.has(k)) continue;
    seen.add(k);
    keys.push(k);
  }
  const order = Object.keys(CORE_PALETTE);
  const buckets = new Map();
  const other = [];
  for (const k of keys) {
    const c = CORE_OF[k] || CORE_OF[k.toLowerCase()] || "";
    if (!c || !CORE_PALETTE[c]) { other.push(k); continue; }
    if (!buckets.has(c)) buckets.set(c, []);
    buckets.get(c).push(k);
  }
  const out = [];
  for (const c of order) if (buckets.has(c)) out.push({ core: c, label: CORE_PALETTE[c].label || c, keys: buckets.get(c) });
  if (other.length) out.push({ core: "", label: "Other", keys: other });
  return { total: keys.length, groups: out };
}
function topicsSummarySection(a, fr) {
  const { total, groups } = coreTopicGroups(a.issues || []);
  const touch = issueTouchpoints(a, fr);
  if (!total) return "";
  const head = "Topics this action touches (" + total + ")";
  const chips = groups.map((g) => {
    const n = g.keys.length;
    let count = n === 1 ? "1 issue" : n + " issues";
    // When the issues in this Core Topic are touched across several parts, the
    // chip says how many ways, e.g. "1 issue · 4 ways".
    const hits = [];
    for (const k of g.keys) for (const t of touch.get(k) || []) hits.push(t);
    const multi = g.keys.some((k) => (touch.get(k) || []).length > 1);
    count += coreWaysSuffix(g.keys, touch);
    // Split pill (Colt, Dec 27, 2026, same as the bill page in PR #2005): the left
    // half starts with a down arrow and jumps down this page to the matching topic
    // branch; the contrasting right half reads "Topic ↗" and opens the topic page.
    const core = g.core || "other";
    // The "Topic ↗" half opens the chip's own topic page, as on the bill page:
    // the broad branch page (/i/<core>), or for an "Other" chip the first
    // specific issue page.
    const outKey = g.core && /^[A-Za-z0-9_]+$/.test(g.core) ? g.core : (g.keys.find((k) => /^[A-Za-z0-9_]+$/.test(k)) || "");
    return '<span class="pdx-exec-chipdual"' + coreSkinAttr(g.core) + ">" +
      '<a class="pdx-bill-tag pdx-bill-isum-chip pdx-bill-isum-branch"' + (multi ? ' data-pdx-exec-branch-touch="' + hits.length + '"' : "") + ' href="#pdx-core-' + esc(core) + '" data-pdx-exec-jump="' + esc(core) + '" data-pdx-bill-branch-chip="' + esc(core) + '"' +
      (g.core ? ' data-pdx-bill-tag="' + esc(g.core) + '"' : "") + ' data-pdx-bill-branch-n="' + n + '"' +
      ' aria-label="' + esc(g.label + ": " + count + ". Jump to this topic on this page") + '"' + coreSkinAttr(g.core) + ">" +
      '<span class="pdx-exec-chip-down" aria-hidden="true">\u2193</span>' +
      '<span class="pdx-bill-isum-bl">' + esc(g.label) + '</span><span class="pdx-bill-isum-bn">' + count + "</span></a>" +
      (outKey ? '<a class="pdx-exec-chip-out" href="/i/' + esc(encodeURIComponent(outKey)) + '" title="Open topic page" aria-label="' + esc("Open full issue page: " + g.label) + '"><span>Topic</span><span class="pdx-exec-chip-out-a" aria-hidden="true">\u2197</span></a>' : "") +
      "</span>";
  }).join("");
  return '<section class="pdx-bill-isum" data-pdx-bill-issue-summary data-pdx-exec-issue-summary data-pdx-branch-chips="1" aria-label="' + esc(head) + '">' +
    '<p class="pdx-bill-isum-h"><span class="pdx-bill-isum-k">' + esc(head) + "</span></p>" +
    '<span class="pdx-bill-isum-chips">' + chips + "</span></section>";
}

// ── "History — from the official record" vertical timeline ──────────────────
// The bill file's timeline, on the executive action page, right after "What this
// action does". Every row is read from the action's own record: the signed (or
// issued / vetoed) date, the Federal Register publication with its citation, and
// each later standing change on file (rescinded, revoked, amended, superseded,
// reinstated, court rulings, lapse) with the order or authority that made it.
const HISTORY_VERB = {
  rescinded: "Rescinded",
  revoked: "Revoked",
  superseded: "Superseded",
  expired: "Lapsed or expired",
  struck_down: "Struck down",
  overridden: "Overridden by Congress",
  blocked: "Blocked by court order",
  partly_blocked: "Partly blocked in court",
  challenged_unverified: "Challenged in court",
  published_dcpd: "Published in the Daily Compilation",
  reported_action: "Military action reported",
};
const MONTH_RE = "(January|February|March|April|May|June|July|August|September|October|November|December)\\s+(\\d{1,2}),\\s+(\\d{4})";
function isoFromWords(mon, day, year) {
  const i = MONTHS.indexOf(mon);
  if (i < 0) return "";
  return year + "-" + String(i + 1).padStart(2, "0") + "-" + String(+day).padStart(2, "0");
}
function historyKind(s, seenEnded) {
  const st = String(s.status || "").toLowerCase();
  const words = String(s.authority || "") + " " + String(s.note || "");
  if (st === "in_force") return seenEnded && /reinstat/i.test(words) ? "Reinstated" : "In force";
  return HISTORY_VERB[st] || STANDING_LABEL[st] || st.replace(/_/g, " ");
}
// "Amended by: EO 14410, June 3, 2026" lines quoted in a standing note are part of
// the standing record too, so each dated amendment becomes its own milestone.
function amendmentsFromNotes(status) {
  const out = [];
  const item = new RegExp("(EOs?|E\\.O\\.|Executive Orders?|Proc\\.|Proclamation|Public Law|Pub\\. L\\.)\\s*(?:No\\.\\s*)?([\\d-]+)(?:\\s+of|,)?\\s+" + MONTH_RE, "gi");
  const push = (chunk, s) => {
    let x;
    item.lastIndex = 0;
    while ((x = item.exec(chunk))) {
      const kind = /^(proc\.|proclamation)$/i.test(x[1]) ? "Proclamation " : /^(public law|pub\. l\.)$/i.test(x[1]) ? "Public Law " : "Executive Order ";
      out.push({ date: isoFromWords(x[3], x[4], x[5]), stage: "Amended", text: "Amended by " + kind + x[2], sourceUrl: s.sourceUrl || "", sourceLabel: s.sourceLabel || "" });
    }
  };
  for (const s of status || []) {
    const note = String((s && s.note) || "");
    // The register quotes its disposition lines inside single quotes: "Amended by:
    // EO 14410, June 3, 2026'". A chunk ends at that closing quote, the next
    // "See:" line, or a sentence end.
    const quoted = /Amended by:\s*([^\n]*?)(?='|\u2019|"|\u201c|\u201d|\bSee:|$)/gi;
    let m;
    while ((m = quoted.exec(note))) push(m[1], s);
    // Narrative notes: "as amended by Executive Order 14226 of March 2, 2025 and
    // Executive Order 14289 of April 29, 2025".
    const prose = /\bamended by\s+((?:Executive Order|EO|Proclamation)\s+\d[\s\S]*?\d{4})(?=[,;.]|\s+for\b|$)/gi;
    while ((m = prose.exec(note))) push(m[1], s);
  }
  return out;
}
export function execHistoryRows(a) {
  const rows = [];
  const cls = a.actionClass;
  const signedVerb = cls === "vetoed_law" ? "Vetoed" : cls === "directive" ? "Issued" : "Signed";
  if (a.actedAt) rows.push({ date: a.actedAt, stage: signedVerb, text: signedVerb + " by the President", ord: 0 });
  const status = (a.status || []).filter((s) => s && s.status);
  if (a.publishedAt && !a.frCitation && /^https:[/][/]www[.]whitehouse[.]gov[/]presidential-actions[/]/i.test(a.sourceUrl || "")) {
    rows.push({ date: a.publishedAt, stage: "Published by the White House", text: "Published by the White House", ord: 1,
      sourceUrl: a.sourceUrl, sourceLabel: a.sourceLabel || "" });
  } else if (a.publishedAt || a.frCitation) {
    const cite = a.frCitation ? " at " + a.frCitation : "";
    rows.push({ date: a.publishedAt || "", stage: "Published in the Federal Register", text: "Published in the Federal Register" + cite, ord: 1,
      sourceUrl: a.sourceUrl || "", sourceLabel: a.sourceLabel || "" });
  }
  let seenEnded = false;
  status.forEach((s, i) => {
    const st = String(s.status || "").toLowerCase();
    const d = String(s.effectiveAt || "");
    // The opening "in force" row is the issuance itself, already shown as Signed
    // and Published; only later standing changes are milestones of their own.
    const opening = i === 0 && (st === "in_force" || st === "published_dcpd" || st === "reported_action");
    if (opening) return;
    if (st === "in_force" && !seenEnded && (d === a.actedAt || d === a.publishedAt)) return;
    const stage = historyKind(s, seenEnded);
    if (st !== "in_force" && st !== "challenged_unverified") seenEnded = true;
    if (st === "in_force") seenEnded = false;
    rows.push({ date: d, stage, text: s.authority || "", note: "", sourceUrl: s.sourceUrl || "", sourceLabel: s.sourceLabel || "", ord: 2 });
  });
  for (const am of amendmentsFromNotes(status)) {
    if (!rows.some((r) => r.stage === "Amended" && r.text === am.text)) rows.push({ ...am, ord: 2 });
  }
  rows.sort((x, y) => {
    const dx = x.date || "9999", dy = y.date || "9999";
    return dx < dy ? -1 : dx > dy ? 1 : x.ord - y.ord;
  });
  return rows;
}
function historySection(a) {
  const rows = execHistoryRows(a);
  if (!rows.length) return "";
  const lis = rows.map((r) =>
    '<li data-pdx-bill-step data-pdx-exec-history-step="' + esc(r.stage.toLowerCase().replace(/[^a-z]+/g, "-")) + '" data-pdx-stance="neutral">' +
    (r.date ? '<time datetime="' + esc(r.date) + '">' + esc(niceDate(r.date)) + "</time> " : "") +
    "<b>" + esc(r.stage) + "</b>" +
    (r.text && r.text !== r.stage ? ' <span class="pdx-bill-step-x">' + esc(r.text) + "</span>" : "") +
    (r.sourceUrl ? ' <a class="pdx-bill-step-text" href="' + esc(r.sourceUrl) + '" rel="noopener noreferrer" target="_blank" data-pdx-exec-history-src>' +
      esc(r.stage === "Published in the Federal Register" ? "Federal Register" : (r.sourceLabel || "Official source")) + " ↗</a>" : "") +
    "</li>").join("");
  return '<section class="pdx-bill-history" data-pdx-bill-history data-pdx-exec-history><h2>History — from the official record</h2>' +
    '<ol class="pdx-bill-hx-main">' + lis + "</ol></section>";
}

// ── Section citations ──────────────────────────────────────────────────────
// The curated rationale on each issue mapping says which part of the document
// it relies on ("Section 2(a) …", "Paragraph 14 …", "clause (3)(d) …"). Those
// citations are read back here to put that issue's chip on that part. A
// citation of an outside statute ("section 232 of the Trade Expansion Act",
// "section 2(a) of Executive Order 14195", "Internal Revenue Code section 1(j)")
// is not a part of this document and is skipped.

const NUMTOK = "\\d+[A-Za-z]?(?:\\([^()]{1,8}\\))*";
const LIST_RE = new RegExp(
  "\\b(sections?|secs?\\.|paragraphs?|paras?\\.|clauses?)\\s*(\\(\\d+[A-Za-z]?\\)(?:\\([^()]{1,8}\\))*|" + NUMTOK + ")" +
  "((?:\\s*(?:,|and|or|through|to|–|—|-)\\s*(?:\\(\\d+[A-Za-z]?\\)|\\d+[A-Za-z]?)(?:\\([^()]{1,8}\\))*)*)",
  "gi");

function topNumber(tok) {
  const m = /^\(?(\d+)/.exec(String(tok || "").trim());
  return m ? m[1] : "";
}

function externalCitation(text, start, end) {
  const before = text.slice(Math.max(0, start - 48), start);
  if (/(?:U\.\s?S\.\s?C\.|\bCode|\bStat\.|\bC\.F\.R\.|\bAct|\btitle\s+\d+)\s*,?\s*$/i.test(before)) return true;
  if (/\b(?:new|whose|under|within|holds|adds)\s+$/i.test(before)) return true;
  // "the section 232 steel tariff", "section 301 tariffs": a statute's section used as a name.
  if (/^\s*(?:steel|aluminum|aluminium|tariffs?|duties|duty|surcharge|investigation|report|finding|actions?|authority|powers?|exemptions?|collection)\b/i.test(text.slice(end, end + 40))) return true;
  const after = text.slice(end, end + 90);
  const of = /^\s*(?:of|to|in)\s+(?:the\s+)?([^,;:.]{0,70})/i.exec(after);
  if (of && !/^this\b/i.test(of[1])) return true;
  return false;
}

// Returns [{ kind: "section"|"paragraph"|"clause", number }] cited by text.
export function citedParts(text) {
  const t = String(text || "");
  const out = [];
  for (const m of t.matchAll(LIST_RE)) {
    const lead = m[1].toLowerCase();
    const first = m[2];
    const start = m.index;
    const end = m.index + m[0].length;
    if (externalCitation(t, start, end)) continue;
    let kind;
    if (/^sec/.test(lead)) kind = "section";
    else if (/^cla/.test(lead)) kind = "clause";
    else kind = /^\(/.test(first) ? "clause" : "paragraph";
    const toks = [first];
    const seps = [];
    const tail = m[3] || "";
    const re = /(\s*(?:,|and|or|through|to|–|—|-)\s*)(\(\d+[A-Za-z]?\)|\d+[A-Za-z]?)((?:\([^()]{1,8}\))*)/gi;
    for (const x of tail.matchAll(re)) { seps.push(x[1].trim().toLowerCase()); toks.push(x[2]); }
    const nums = toks.map(topNumber).filter(Boolean);
    const add = (n) => { if (n && !out.some((o) => o.kind === kind && o.number === n)) out.push({ kind, number: n }); };
    add(nums[0]);
    for (let i = 1; i < nums.length; i++) {
      const sep = seps[i - 1] || ",";
      const a = Number(nums[i - 1]), b = Number(nums[i]);
      if (/through|to|–|—|-/.test(sep) && b > a && b - a <= 40) for (let k = a; k <= b; k++) add(String(k));
      else add(nums[i]);
    }
  }
  return out;
}

function partId(part) {
  const kind = part.kind || "section";
  return "pdx-exec-" + kind + (part.number ? "-" + String(part.number).toLowerCase() : "");
}

export function partLabel(part) {
  const kind = part.kind || "section";
  if (kind === "paragraph") return "Paragraph " + part.number;
  if (kind === "clause") return "Clause (" + part.number + ")";
  if (kind === "operative") return "What the proclamation orders";
  if (kind === "text") return "Paragraph " + part.number;
  if (kind === "division") return part.number + (part.heading ? ": " + part.heading : "");
  return "Sec. " + part.number + (part.heading ? ". " + part.heading : "");
}

// Issue chips for each part, from the action's own mappings.
// parts: [{ kind, number }]. Returns array parallel to parts of [{ issueKey, direction }].
export function sectionIssueChips(a, parts) {
  const issues = (a.issues || []).filter((m) => m && m.issueKey);
  const has = (kind) => parts.some((p) => (p.kind || "section") === kind);
  return parts.map((part) => {
    const kind = part.kind || "section";
    const chips = [];
    if (kind === "text" || kind === "operative") return chips;
    for (const m of issues) {
      const cites = citedParts(m.rationale || "");
      const hit = cites.some((c) => {
        if (String(c.number) !== String(part.number)) return false;
        // "Section N" only names a part of a document that is written in sections.
        if (c.kind === "section" && !has("section")) return false;
        if (c.kind === kind) return true;
        // A proclamation written in "Sec." sections may be cited as "Section N"
        // or as "paragraph N"; a document with only sections reads either as that section.
        if (kind === "section" && !has("paragraph") && !has("clause")) return true;
        return false;
      });
      if (hit && !chips.some((c) => c.issueKey === m.issueKey)) chips.push({ issueKey: m.issueKey, direction: m.direction || "" });
    }
    return chips;
  });
}

function chipHtml(c, ctx) {
  const k = /^[A-Za-z0-9_]+$/.test(c.issueKey) ? c.issueKey : "";
  if (!k) return "";
  const dir = c.direction === "advances" || c.direction === "opposes" ? c.direction : "";
  return '<span class="pdx-exec-sec-chip" data-pdx-exec-sec-issue="' + esc(k) + '">' +
    '<a class="pdx-bill-tag" href="/i/' + esc(encodeURIComponent(k)) + '" data-pdx-bill-tag="' + esc(k) + '">' + esc(issueLabel(k, ctx.issues)) + "</a>" +
    (dir ? ' <span class="pdx-exec-dir" data-dir="' + dir + '">' + (dir === "advances" ? "Advances" : "Cuts against") + "</span>" : "") +
    "</span>";
}

function chipsRow(chips, ctx, a) {
  const html = (chips || []).map((c) => chipHtml(c, ctx)).filter(Boolean).join(" ");
  if (!html) return "";
  const note = a && a.actionClass === "vetoed_law"
    ? ' <span class="pdx-exec-read">Direction describes the vetoed measure.</span>' : "";
  return '<p class="pdx-exec-sec-issues" data-pdx-exec-sec-issues><span class="pdx-bill-k">Issues this part touches</span> ' + html + note + "</p>";
}

function partBlock(part, chips, ctx, a) {
  const kind = part.kind || "section";
  return '<div class="pdx-exec-sec" id="' + esc(partId(part)) + '" data-pdx-exec-section="' + esc(part.number || "") + '" data-pdx-exec-part="' + esc(kind) + '">' +
    "<h3>" + esc(partLabel(part)) + "</h3>" +
    chipsRow(chips, ctx, a) +
    (part.paragraphs || []).map((p) => "<p>" + esc(p) + "</p>").join("") +
    (part.line && !(part.paragraphs || []).length ? "<p>" + esc(part.line) + "</p>" : "") +
    "</div>";
}

function tocLabel(p) {
  const kind = p.kind || "section";
  if (kind === "division") return p.number;
  if (kind === "operative") return "Operative text";
  if (kind === "paragraph" || kind === "text") return "Paragraph " + p.number;
  if (kind === "clause") return "Clause (" + p.number + ")";
  return "Sec. " + p.number;
}

function tocHtml(parts) {
  if (parts.length < 3) return "";
  return '<nav class="pdx-exec-toc" aria-label="Parts of this action" data-pdx-exec-toc>' +
    parts.map((p) => '<a href="#' + esc(partId(p)) + '">' + esc(tocLabel(p)) + "</a>").join("") +
    "</nav>";
}

function sectionsBlock(a, fr, ctx = {}) {
  if (!fr || !fr.sections || !fr.sections.length) return "";
  const parts = fr.sections;
  const structure = fr.structure || (parts.every((p) => !p.kind || p.kind === "section") ? "sections" : "");
  const chips = sectionIssueChips(a, parts);
  const rows = parts.map((s, i) => partBlock(s, chips[i], ctx, a)).join("");
  const n = parts.length;
  let heading = "Section by section";
  let lead = "The official Federal Register text, split into its " + n + " sections.";
  if (structure === "proclamation") {
    heading = "Paragraph by paragraph";
    const np = parts.filter((p) => p.kind === "paragraph").length;
    const nc = parts.filter((p) => p.kind === "clause").length;
    lead = "The official Federal Register text: " +
      (np ? np + " numbered preamble paragraph" + (np === 1 ? "" : "s") : "") +
      (np && nc ? " and " : "") +
      (nc ? nc + " operative clause" + (nc === 1 ? "" : "s") : "") +
      (!np && !nc ? "the operative proclamation" : "") + ".";
  } else if (structure === "paragraphs") {
    heading = "Full text, paragraph by paragraph";
    lead = "This document has no numbered sections, so its official Federal Register text is shown in its " + n + " paragraphs.";
  }
  const mapped = chips.filter((c) => c.length).length;
  if (mapped) lead += " " + mapped + " of them " + (mapped === 1 ? "is" : "are") + " cited by an issue mapping, and carry that issue's chip.";
  return '<section class="pdx-bill-issues pdx-exec-sections-wrap" data-pdx-exec-sections data-pdx-exec-structure="' + esc(structure) + '">' +
    '<details class="pdx-exec-fulltext" data-pdx-exec-fulltext>' +
    '<summary class="pdx-exec-fulltext-sum">See full section details</summary>' +
    '<div class="pdx-exec-fulltext-body"><h2>' + heading + "</h2>" +
    '<p class="pdx-exec-meta">' + esc(lead) + "</p>" +
    tocHtml(parts) + rows +
    (fr.htmlUrl ? '<p class="pdx-bill-src"><a href="' + esc(fr.htmlUrl) + '" target="_blank" rel="noopener noreferrer">Full text on federalregister.gov ↗</a></p>' : "") +
    "</div></details></section>";
}

// ── Signed laws and vetoes: the bill file's own breakdown ───────────────────
// db/bill-docs.json records, for bills that have a bill page, the section each
// issue mapping rests on ("Sec. 70404") and, for omnibus laws, the divisions
// and the issues each division touches. Where the signed or vetoed measure has
// such a record, the action page shows that breakdown with issue chips.
function parseJsonish(v) {
  if (v == null) return null;
  if (typeof v !== "string") return v;
  try { return JSON.parse(v); } catch (e) { return null; }
}

export function billDocFor(a, billDocs) {
  if (!billDocs || !a || !(a.actionClass === "signed_law" || a.actionClass === "vetoed_law")) return null;
  if (!a.measureNumber || !a.congress) return null;
  const docs = billDocs.docs || billDocs;
  return docs[String(a.congress) + "|" + String(a.measureNumber)] || null;
}

function sectionKeyOf(ref) {
  const r = String(ref || "").trim();
  let m = /^(?:sec\.|section|§)\s*(\d+[A-Za-z]?)/i.exec(r);
  if (m) return { kind: "section", number: m[1], label: "Sec. " + m[1] };
  m = /^title\s+([IVXLC]+|\d+)/i.exec(r);
  if (m) return { kind: "title", number: m[1].toUpperCase(), label: "Title " + m[1].toUpperCase() };
  m = /^division\s+([A-Z]+)/i.exec(r);
  if (m) return { kind: "division", number: "Division " + m[1].toUpperCase(), label: "Division " + m[1].toUpperCase() };
  return null;
}

export function billBreakdown(a, doc) {
  if (!a || !(a.actionClass === "signed_law" || a.actionClass === "vetoed_law")) return null;
  const actionDir = new Map();
  for (const m of a.issues || []) if (m && m.issueKey && !actionDir.has(m.issueKey)) actionDir.set(m.issueKey, m.direction || "");
  const groups = new Map();
  const order = [];
  const push = (key, chip) => {
    if (!groups.has(key.id)) { groups.set(key.id, { ...key, chips: [] }); order.push(key.id); }
    const g = groups.get(key.id);
    if (!g.chips.some((c) => c.issueKey === chip.issueKey)) g.chips.push(chip);
  };
  for (const m of (doc && parseJsonish(doc.m)) || []) {
    if (!m || !m.k) continue;
    const key = sectionKeyOf(m.r);
    if (!key) continue;
    push({ id: key.kind + ":" + key.number, ...key }, { issueKey: m.k, direction: actionDir.get(m.k) || "", line: m.l || "", onAction: actionDir.has(m.k) });
  }
  // Sections the action's own rationale cites, when the bill file names none for that issue.
  if (a.actionClass === "signed_law" || a.actionClass === "vetoed_law") {
    for (const m of a.issues || []) {
      if (!m || !m.issueKey) continue;
      for (const c of citedParts(m.rationale || "")) {
        if (c.kind !== "section") continue;
        push({ id: "section:" + c.number, kind: "section", number: c.number, label: "Sec. " + c.number },
          { issueKey: m.issueKey, direction: m.direction || "", line: m.plain || "", onAction: true });
      }
    }
  }
  if (!doc) {
    for (const k of [...groups.keys()]) if (!groups.get(k).chips.some((c) => c.onAction)) groups.delete(k);
  }
  const sections = order.filter((id) => groups.has(id)).map((id) => groups.get(id)).sort((x, y) => {
    const rank = { title: 0, division: 1, section: 2 };
    if (rank[x.kind] !== rank[y.kind]) return rank[x.kind] - rank[y.kind];
    return (parseInt(x.number, 10) || 0) - (parseInt(y.number, 10) || 0);
  });
  const divisions = ((doc && parseJsonish(doc.dv)) || []).map((d) => ({
    kind: "division",
    number: String(d.d || ""),
    heading: String(d.h || ""),
    paragraphs: [],
    chips: (d.m || []).filter((x) => x && x.k).map((x) => ({ issueKey: x.k, direction: actionDir.get(x.k) || "", onAction: actionDir.has(x.k) })),
  })).filter((d) => d.number);
  if (!sections.length && !divisions.length) return null;
  return { sections, divisions, fromBillFile: !!doc };
}

function billBreakdownBlock(a, ctx) {
  const bd = ctx.billBreakdown;
  if (!bd) return "";
  const veto = a.actionClass === "vetoed_law";
  const chip = (c) => chipHtml(c, ctx);
  const secRows = bd.sections.map((g) =>
    '<div class="pdx-exec-sec" data-pdx-exec-bill-section="' + esc(g.label) + '" data-pdx-exec-part="' + esc(g.kind) + '"><h3>' + esc(g.label) + "</h3>" +
    '<p class="pdx-exec-sec-issues" data-pdx-exec-sec-issues>' + g.chips.map(chip).filter(Boolean).join(" ") + "</p>" +
    g.chips.filter((c) => c.line).map((c) => '<p class="pdx-exec-sec-line">' + esc(c.line) + "</p>").join("") +
    "</div>").join("");
  const divRows = bd.divisions.map((d) =>
    '<div class="pdx-exec-sec" data-pdx-exec-division="' + esc(d.number) + '" data-pdx-exec-part="division"><h3>' + esc(d.number + (d.heading ? ": " + d.heading : "")) + "</h3>" +
    (d.chips.length ? '<p class="pdx-exec-sec-issues" data-pdx-exec-sec-issues>' + d.chips.map(chip).filter(Boolean).join(" ") + "</p>"
      : '<p class="pdx-exec-read">No issue is mapped to this division.</p>') +
    "</div>").join("");
  const billHref = billFileLink(a);
  return '<section class="pdx-bill-issues" data-pdx-exec-bill-breakdown><h2>' + (bd.divisions.length && !bd.sections.length ? "Division by division" : "Section by section") + "</h2>" +
    '<p class="pdx-exec-meta">' + (bd.fromBillFile ? "From the bill file for " : "From the sections cited in this action's curated record for ") + esc(a.measureNumber || a.documentId) + ": " +
    (bd.sections.length ? "the sections its issue mappings rest on" : "") +
    (bd.sections.length && bd.divisions.length ? ", and " : "") +
    (bd.divisions.length ? "its " + bd.divisions.length + " divisions" : "") + ". " +
    (veto ? "Directions describe the vetoed measure; the veto itself reads the other way. " : "") +
    "</p>" +
    secRows + divRows +
    (billHref ? '<p class="pdx-bill-src pdx-exec-links">' + billHref + "</p>" : "") +
    "</section>";
}

function issuesSection(a, ctx) {
  const issues = (a.issues || []).filter((m) => m && m.issueKey);
  const touch = issueTouchpoints(a, ctx.fr);
  if (!issues.length) {
    return (a.unmappedSummary ? '<p class="pdx-exec-read" data-pdx-exec-unmapped-description>' + esc(a.unmappedSummary) + '</p>' : '') +
      '<section class="pdx-bill-issues pdx-bill-topics-one" data-pdx-bill-issues><h2>Every issue this action touches</h2>' +
      '<p class="pdx-bill-issues-none">No issues are mapped to this action yet.</p></section>';
  }
  const card = (m) => {
    const k = /^[A-Za-z0-9_]+$/.test(m.issueKey) ? m.issueKey : "";
    const dir = m.direction === "advances" || m.direction === "opposes" ? m.direction : "";
    return '<li data-pdx-bill-issue' + (k ? ' id="pdx-topic-' + esc(k) + '" data-pdx-bill-issue-key="' + esc(k) + '"' : "") + ">" +
      (k ? '<a class="pdx-bill-iss-i pdx-bill-iss-link" href="/i/' + esc(encodeURIComponent(k)) + '">' + esc(issueLabel(k, ctx.issues)) + "</a>"
         : '<span class="pdx-bill-iss-i">' + esc(m.issueKey) + "</span>") +
      (dir ? ' <span class="pdx-exec-dir" data-dir="' + dir + '">' + (dir === "advances" ? "Advances" : "Cuts against") + "</span>" : "") +
      (m.isPrimary ? ' <span class="pdx-exec-read">primary</span>' : "") +
      (m.plain ? ' <span class="pdx-bill-iss-l">' + esc(m.plain) + "</span>" : "") +
      touchOutline(touch.get(m.issueKey), a, m, ctx) +
      "</li>";
  };
  // One branch per Core Topic, in the same order as the chips at the top, each
  // with the id the matching top chip jumps to.
  const byCore = new Map();
  for (const m of issues) {
    const c = coreOfKey(m.issueKey) || "other";
    if (!byCore.has(c)) byCore.set(c, []);
    byCore.get(c).push(m);
  }
  const coreOrder = [...Object.keys(CORE_PALETTE), "other"].filter((c) => byCore.has(c));
  const branches = coreOrder.map((c) => {
    const list = byCore.get(c);
    const label = (CORE_PALETTE[c] && CORE_PALETTE[c].label) || "Other";
    const keys = [...new Set(list.map((m) => m.issueKey))];
    const n = keys.length;
    const count = n + (n === 1 ? " issue" : " issues") + coreWaysSuffix(keys, touch);
    return '<li class="pdx-exec-corebranch" id="pdx-core-' + esc(c) + '" data-pdx-exec-corebranch="' + esc(c) + '"' + coreSkinAttr(c === "other" ? "" : c) + ">" +
      '<p class="pdx-exec-corebranch-h"><span class="pdx-exec-corebranch-k">' + esc(label) + '</span> <span class="pdx-exec-corebranch-n">' + esc(count) + "</span></p>" +
      '<ul class="pdx-exec-corebranch-list">' + list.map(card).join("") + "</ul></li>";
  }).join("");
  return '<section class="pdx-bill-issues pdx-bill-topics-one" id="pdx-bill-every-topic" data-pdx-bill-issues data-pdx-bill-topics-one data-pdx-exec-issues>' +
    "<h2>Every issue this action touches</h2>" +
    '<ul class="pdx-exec-coretree" data-pdx-exec-coretree="' + coreOrder.length + '">' + branches + "</ul></section>";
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
    const core = coreOfKey(k);
    return '<li data-pdx-exec-stance="' + esc(k) + '"' + coreSkinAttr(core) + '>' +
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


// ── Standing: long Federal Register disposition records ─────────────────────
// A disposition record is usually one short line ("See: EO 11582 of February 11,
// 1971"). EO 14148's lists 67 revoked executive orders and 11 memoranda, which
// rendered as one raw wall of numbers. A long record now shows a plain-English
// count line, and the record itself moves behind a toggle, laid out as a reverse
// topic tree: each referenced order under the topic branch it belongs to, in
// that topic's colour, branches sorted by count, with the verbatim record kept
// underneath as the receipt (Colt, Dec 27, 2026).
const DISPOSITION_QUOTE_RE = /reads(?:, in full)?:\s*([\u2018\u201c'"])([\s\S]*?)(?:\1|[\u2019\u201d])(?=[\s.,;]|$)/;
const DISPOSITION_VERB_RE = /(?:^|\s|\/)\s*(Supersedes \(in part\)|Superseded by \(in part\)|Superseded by|Supersedes|Revoked by|Revokes|Rescinded by|Rescinds|Amended by|Amends|Continues|Continued by|Reinstates|Reinstated by|See)\s*:/g;
const DISPOSITION_LONG_CHARS = 160;
const DISPOSITION_LONG_REFS = 5;

function dispositionRecord(note) {
  const s = String(note || "");
  const m = DISPOSITION_QUOTE_RE.exec(s);
  if (!m) return null;
  const open = m.index + m[0].indexOf(m[1], m[0].indexOf("reads"));
  return { quote: m[2].trim(), before: s.slice(0, m.index + m[0].length - m[2].length - 1), after: s.slice(m.index + m[0].length) , openAt: open };
}

export function parseDispositionRecord(quote) {
  const q = String(quote || "");
  const marks = [];
  DISPOSITION_VERB_RE.lastIndex = 0;
  for (const m of q.matchAll(DISPOSITION_VERB_RE)) marks.push({ verb: m[1], at: m.index, bodyAt: m.index + m[0].length });
  const groups = [];
  for (let i = 0; i < marks.length; i++) {
    const body = q.slice(marks[i].bodyAt, i + 1 < marks.length ? marks[i + 1].at : q.length).replace(/^\s*\/\s*|\s*\/\s*$/g, "");
    const refs = [];
    for (const piece of body.split(";")) {
      const p = piece.trim().replace(/\.$/, "");
      if (!p) continue;
      const eos = [...p.matchAll(/\bEO\s+(\d{3,5})\b/g)].map((x) => x[1]);
      if (eos.length) for (const n of eos) refs.push({ kind: "eo", number: n, text: "EO " + n, piece: p });
      else refs.push({ kind: /^memo/i.test(p) || /memorandum/i.test(p) ? "memo" : /^proc/i.test(p) ? "proc" : "other", number: "", text: p, piece: p });
    }
    groups.push({ verb: marks[i].verb, refs });
  }
  return groups;
}

function refCountText(refs) {
  const eo = refs.filter((r) => r.kind === "eo").length;
  const memo = refs.filter((r) => r.kind === "memo").length;
  const proc = refs.filter((r) => r.kind === "proc").length;
  const other = refs.length - eo - memo - proc;
  const bits = [];
  if (eo) bits.push(eo + (eo === 1 ? " executive order" : " executive orders"));
  if (memo) bits.push(memo + (memo === 1 ? " presidential memorandum" : " presidential memoranda"));
  if (proc) bits.push(proc + (proc === 1 ? " proclamation" : " proclamations"));
  if (other) bits.push(other + (other === 1 ? " other document" : " other documents"));
  if (bits.length <= 1) return bits[0] || "nothing";
  return bits.slice(0, -1).join(", ") + " and " + bits[bits.length - 1];
}

export function dispositionSummaryLine(groups) {
  const phrase = {
    "Revokes": (t) => "Revokes " + t,
    "Rescinds": (t) => "Rescinds " + t,
    "Amends": (t) => "Amends " + t,
    "Supersedes": (t) => "Supersedes " + t,
    "Supersedes (in part)": (t) => "Supersedes " + t + " in part",
    "Continues": (t) => "Continues " + t,
    "Reinstates": (t) => "Reinstates " + t,
    "See": (t) => "Cross-references " + t,
    "Amended by": (t) => "Later amended by " + t,
    "Revoked by": (t) => "Later revoked by " + t,
    "Rescinded by": (t) => "Later rescinded by " + t,
    "Superseded by": (t) => "Later superseded by " + t,
    "Superseded by (in part)": (t) => "Later superseded in part by " + t,
    "Continued by": (t) => "Later continued by " + t,
    "Reinstated by": (t) => "Later reinstated by " + t,
  };
  const parts = groups.filter((g) => g.refs.length).map((g) => {
    const f = phrase[g.verb] || ((t) => g.verb + " " + t);
    let t = refCountText(g.refs);
    if (g.verb === "Revokes" || g.verb === "Rescinds") t = t.replace(/^(\d+) executive/, "$1 prior executive").replace(/^(\d+) presidential/, "$1 prior presidential");
    return f(t, g.refs.length);
  });
  if (!parts.length) return "";
  return parts.join(". ") + ".";
}

// Titles of the orders and memoranda an action revokes, read from its own
// official Federal Register text: "Executive Order 13985 of January 20, 2021
// (Advancing Racial Equity …)".
export function revokedTitlesFromText(fr) {
  const out = new Map();
  if (!fr || !fr.sections) return out;
  const text = fr.sections.map((s) => [s.heading || "", s.text || "", (s.paragraphs || []).join(" ")].join(" ")).join(" ").replace(/\s+/g, " ");
  for (const m of text.matchAll(/Executive Order\s+(\d{3,5})\s+of\s+[A-Z][a-z]+\.?\s+\d{1,2},\s+\d{4}\s*,?\s*\(([^()]{3,400})\)/g)) {
    if (!out.has("eo:" + m[1])) out.set("eo:" + m[1], m[2].trim());
  }
  for (const m of text.matchAll(/(?:Presidential\s+)?Memorandum\s+of\s+([A-Z][a-z]+\.?\s+\d{1,2},\s+\d{4})\s*,?\s*\(([^()]{3,400})\)/g)) {
    const k = "memo:" + m[1].replace(/\./g, "").toLowerCase();
    // Several memoranda can share one date, so keep them in document order.
    if (!out.has(k)) out.set(k, []);
    out.get(k).push(m[2].trim());
  }
  return out;
}

function nextMemoTitle(titles, seen, key) {
  const list = key && titles.get(key);
  if (!Array.isArray(list) || !list.length) return "";
  const i = seen.get(key) || 0;
  seen.set(key, i + 1);
  return list[Math.min(i, list.length - 1)] || "";
}

function seededOneLiner(action) {
  const issues = ((action && action.issues) || []).filter((m) => m && m.issueKey);
  const p = issues.find((m) => m.isPrimary && m.plain) || issues.find((m) => m.plain);
  let t = String((p && p.plain) || "").replace(/\s+/g, " ").trim();
  if (t.length > 220) {
    const cut = t.slice(0, 220);
    const sp = cut.lastIndexOf(" ");
    t = cut.slice(0, sp > 120 ? sp : 220).replace(/[,;:]$/, "") + "…";
  }
  return t;
}

function memoKeyOf(ref) {
  const m = /of\s+([A-Z][a-z]+\.?\s+\d{1,2},\s+\d{4})/.exec(ref.text || "");
  return m ? "memo:" + m[1].replace(/\./g, "").toLowerCase() : "";
}

// EO numbers named by one issue mapping's rationale on this action.
function rationaleEoNumbers(text) {
  const out = new Set();
  const t = String(text || "");
  for (const m of t.matchAll(/\b(?:Executive Orders?|EOs?)\s+((?:\d{3,5})(?:\s*(?:,\s*(?:and\s+)?|\s+and\s+|\s*&\s*)\d{3,5})*)/g)) {
    for (const n of m[1].match(/\d{3,5}/g) || []) out.add(n);
  }
  return out;
}

function coreOfKey(k) {
  const c = CORE_OF[k] || CORE_OF[String(k || "").toLowerCase()] || "";
  return c && CORE_PALETTE[c] ? c : "";
}

function primaryIssueOf(action) {
  const issues = ((action && action.issues) || []).filter((m) => m && m.issueKey);
  return issues.find((m) => m.isPrimary) || issues[0] || null;
}

function eoLookup(catalog) {
  const map = new Map();
  for (const x of catalog || []) {
    if (!x || x.actionClass !== "executive_order") continue;
    const n = x.executiveOrderNumber || Number((/(\d{3,5})/.exec(x.documentId || "") || [])[1]);
    if (n && !map.has(String(n))) map.set(String(n), x);
  }
  return map;
}

function actionLookup(catalog) {
  const map = new Map();
  for (const x of catalog || []) {
    if (!x) continue;
    const doc = String(x.documentId || "").trim();
    if (doc) map.set("doc:" + doc.toLowerCase(), x);
    if (x.actionClass === "executive_order" || /^Executive Order\s+\d/i.test(doc)) {
      const n = x.executiveOrderNumber || Number((/(\d{3,5})/.exec(doc) || [])[1]);
      if (n && !map.has("eo:" + n)) map.set("eo:" + n, x);
    } else if (/^Proclamation\s+\d/i.test(doc)) {
      const n = Number((/(\d{3,5})/.exec(doc) || [])[1]);
      if (n && !map.has("proc:" + n)) map.set("proc:" + n, x);
    }
  }
  return map;
}

function officialActionFallbackUrl(kind, num, fallbackUrl) {
  if (fallbackUrl && /^https:\/\/(?:www\.)?(?:federalregister\.gov|govinfo\.gov)\//i.test(fallbackUrl)) {
    return fallbackUrl;
  }
  if (kind === "eo") return "https://www.federalregister.gov/executive-orders/" + encodeURIComponent(String(num));
  if (kind === "proc") return "https://www.federalregister.gov/documents/search?conditions%5Bterm%5D=Proclamation+" + encodeURIComponent(String(num));
  return "";
}

const ACTION_REF_RE = /\b(?:Executive Orders?\s+(\d{3,5})|EO\s+(\d{3,5})|Proclamations?\s+(\d{3,5}))\b/g;

export function linkActionRefs(text, currentAction, ctx = {}, fallbackUrl = "") {
  const raw = String(text || "");
  if (!raw) return "";
  const known = actionLookup(ctx.catalog);
  const selfSlug = currentAction && currentAction.slug ? String(currentAction.slug) : "";
  const selfDoc = currentAction && currentAction.documentId ? String(currentAction.documentId).toLowerCase() : "";
  let out = "";
  let last = 0;
  for (const m of raw.matchAll(ACTION_REF_RE)) {
    const idx = m.index ?? 0;
    out += esc(raw.slice(last, idx));
    const full = m[0];
    const kind = m[3] ? "proc" : "eo";
    const num = m[1] || m[2] || m[3];
    const hit = known.get(kind + ":" + num) || null;
    const isSelf = (hit && selfSlug && hit.slug === selfSlug) || (selfDoc && (
      (kind === "eo" && selfDoc === "executive order " + num) ||
      (kind === "proc" && selfDoc === "proclamation " + num)
    ));
    if (isSelf) {
      out += esc(full);
    } else if (hit && hit.slug) {
      out += '<a class="pdx-exec-disp-link" data-pdx-exec-ref="local" href="/exec/' + esc(encodeURIComponent(hit.slug)) + '">' + esc(full) + "</a>";
    } else {
      const ext = officialActionFallbackUrl(kind, num, fallbackUrl);
      if (ext) {
        out += '<a class="pdx-exec-disp-link" data-pdx-exec-ref="official" href="' + esc(ext) + '" target="_blank" rel="noopener noreferrer">' + esc(full) + " ↗</a>";
      } else {
        out += esc(full);
      }
    }
    last = idx + full.length;
  }
  out += esc(raw.slice(last));
  return out;
}

function actionsSupersededBy(a, catalog) {
  if (!a || !Array.isArray(catalog) || !catalog.length) return [];
  const doc = String(a.documentId || "").trim();
  if (!doc) return [];
  const eoM = /^Executive Order\s+(\d{3,5})$/i.exec(doc);
  const prM = /^Proclamation\s+(\d{3,5})$/i.exec(doc);
  if (!eoM && !prM) return [];
  const num = (eoM && eoM[1]) || (prM && prM[1]);
  const re = eoM
    ? new RegExp("\\b(?:Executive Order|EO)\\s+" + num + "\\b", "i")
    : new RegExp("\\bProclamation\\s+" + num + "\\b", "i");
  const out = [];
  const seen = new Set();
  for (const other of catalog) {
    if (!other || !other.slug || other.slug === a.slug || seen.has(other.slug)) continue;
    const hit = (other.status || []).find((s) =>
      s && /^(?:superseded|revoked|rescinded|amended)$/i.test(String(s.status || "")) &&
      (re.test(String(s.note || "")) || re.test(String(s.authority || "")))
    );
    if (hit) {
      seen.add(other.slug);
      out.push({ action: other, status: String(hit.status || "").toLowerCase() });
    }
  }
  return out;
}

function dispositionTree(a, groups, ctx) {
  const known = actionLookup(ctx.catalog);
  const titles = revokedTitlesFromText(ctx.fr);
  const memoSeen = new Map();
  const own = new Map(); // eo number -> issue key on this action whose rationale cites it
  const ownMemo = [];
  for (const m of (a.issues || []).filter((x) => x && x.issueKey)) {
    for (const n of rationaleEoNumbers(m.rationale)) if (!own.has(n)) own.set(n, m.issueKey);
    if (/memorand/i.test(m.rationale || "")) ownMemo.push(m);
  }
  let html = "";
  const idTaken = new Set();
  for (const g of groups) {
    if (!g.refs.length) continue;
    const branches = new Map();
    const other = [];
    for (const r of g.refs) {
      let hit = null;
      let issueKey = "";
      let core = "";
      if (r.kind === "eo" || r.kind === "proc") {
        hit = known.get(r.kind + ":" + r.number) || null;
        if (hit && hit.slug !== a.slug) {
          const p = primaryIssueOf(hit);
          if (p) { issueKey = p.issueKey; core = coreOfKey(p.issueKey); }
        } else hit = null;
        if (!core && own.has(r.number)) { issueKey = own.get(r.number); core = coreOfKey(issueKey); }
      }
      const title = (hit && hit.title) || (r.kind === "eo" ? titles.get("eo:" + r.number) : r.kind === "memo" ? nextMemoTitle(titles, memoSeen, memoKeyOf(r)) : "") || "";
      const item = { ref: r, hit, title, issueKey };
      if (core) {
        if (!branches.has(core)) branches.set(core, []);
        branches.get(core).push(item);
      } else other.push(item);
    }
    const order = Object.keys(CORE_PALETTE);
    const sorted = [...branches.entries()].sort((x, y) => y[1].length - x[1].length || order.indexOf(x[0]) - order.indexOf(y[0]));
    const verbLabel = g.verb;
    const itemHtml = (it) => {
      const label = it.ref.kind === "eo" ? "EO " + it.ref.number : it.ref.text;
      const extUrl = !it.hit && (it.ref.kind === "eo" || it.ref.kind === "proc") ? officialActionFallbackUrl(it.ref.kind, it.ref.number, "") : "";
      const name = it.hit
        ? '<a class="pdx-exec-disp-link" data-pdx-exec-ref="local" href="/exec/' + esc(encodeURIComponent(it.hit.slug)) + '">' + esc(label) + "</a>"
        : (extUrl
          ? '<a class="pdx-exec-disp-link" data-pdx-exec-ref="official" href="' + esc(extUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + " ↗</a>"
          : '<span class="pdx-exec-disp-num">' + esc(label) + "</span>");
      // A referenced order on file gets a one-line plain description from its own
      // seeded record (its primary issue line), so visitors see what it put in place.
      const desc = it.hit ? seededOneLiner(it.hit) : "";
      return "<li>" + name + (it.title ? ' <span class="pdx-exec-disp-title">' + esc(it.title) + "</span>" : "") +
        (desc ? '<span class="pdx-exec-disp-desc" data-pdx-exec-disp-desc>' + esc(desc) + "</span>" : "") + "</li>";
    };
    html += '<div class="pdx-exec-disp-group" data-pdx-exec-disp-verb="' + esc(verbLabel) + '">' +
      '<p class="pdx-exec-disp-verb">' + esc(verbLabel) + ": " + esc(refCountText(g.refs)) + "</p>";
    if (sorted.length) {
      html += '<ul class="pdx-exec-revtree" data-pdx-exec-revtree="' + sorted.length + '">' + sorted.map(([core, items]) => {
        const pal = CORE_PALETTE[core] || {};
        const firstIssue = ((a.issues || []).find((m) => m && m.issueKey && coreOfKey(m.issueKey) === core) || {}).issueKey || "";
        const branchId = idTaken.has(core) ? "" : ' id="pdx-rev-' + esc(core) + '"';
        idTaken.add(core);
        return '<li class="pdx-exec-revbranch"' + branchId + ' data-pdx-exec-revbranch="' + esc(core) + '"' + coreSkinAttr(core) + ">" +
          '<p class="pdx-exec-revbranch-h"><span class="pdx-exec-revbranch-k">' + esc(pal.label || core) + '</span> <span class="pdx-exec-revbranch-n">' + items.length + "</span>" +
          (firstIssue ? ' <a class="pdx-exec-revbranch-i" href="/i/' + esc(encodeURIComponent(firstIssue)) + '">Issue page →</a>' : "") + "</p>" +
          '<ul class="pdx-exec-revleaf">' + items.map(itemHtml).join("") + "</ul></li>";
      }).join("") + "</ul>";
    }
    if (other.length) {
      html += '<div class="pdx-exec-disp-other" data-pdx-exec-disp-other="' + other.length + '"><p class="pdx-exec-disp-other-h">' +
        (sorted.length ? "Other referenced orders and documents" : "Referenced orders and documents") + " (" + other.length + ")</p>" +
        '<ul class="pdx-exec-revleaf pdx-exec-revleaf-other">' + other.map(itemHtml).join("") + "</ul></div>";
    }
    html += "</div>";
  }
  return html;
}

function standingNoteHtml(a, s, ctx) {
  const note = String(s.note || "");
  const rec = dispositionRecord(note);
  const refFallback = /^(?:superseded|revoked|rescinded|amended)$/i.test(String(s.status || "")) ? (s.sourceUrl || "") : "";
  if (!rec) return '<span class="pdx-exec-stance-text">' + linkActionRefs(note, a, ctx, refFallback) + "</span>";
  const groups = parseDispositionRecord(rec.quote);
  const refs = groups.reduce((n, g) => n + g.refs.length, 0);
  const long = rec.quote.length >= DISPOSITION_LONG_CHARS || refs >= DISPOSITION_LONG_REFS;
  if (!long || !refs) return '<span class="pdx-exec-stance-text">' + linkActionRefs(note, a, ctx, refFallback) + "</span>";
  const summary = dispositionSummaryLine(groups);
  const before = rec.before.replace(/[\u2018\u201c'"]\s*$/, "").replace(/\s*reads(?:, in full)?:\s*$/, ":").replace(/\s*$/, " ");
  const after = rec.after.replace(/^\s*/, "");
  return '<span class="pdx-exec-stance-text" data-pdx-exec-disp="collapsed">' + esc(before.trim()) + " " +
    '<b class="pdx-exec-disp-sum" data-pdx-exec-disp-summary>' + esc(summary) + "</b>" + esc(after.replace(/\s+$/, "").replace(/^\.\s*/, " ")) + "</span>" +
    '<details class="pdx-exec-disp" data-pdx-exec-disp-details><summary class="pdx-exec-disp-toggle">Show full Federal Register disposition record</summary>' +
    '<div class="pdx-exec-disp-body">' + dispositionTree(a, groups, ctx) +
    '<p class="pdx-exec-disp-verbatim-h">Verbatim Federal Register disposition record</p>' +
    '<blockquote class="pdx-exec-disp-verbatim" data-pdx-exec-disp-verbatim>' + esc(rec.quote) + "</blockquote></div></details>";
}

function standingBlock(a, ctx = {}) {
  const st = (a.status || []).filter((s) => s && s.status);
  const reverse = actionsSupersededBy(a, ctx.catalog);
  if (!st.length && !reverse.length) return "";
  const rows = st.map((s) => "<li><b>" + esc(STANDING_LABEL[s.status] || s.status) + "</b>" +
    (s.effectiveAt ? " · " + esc(niceDate(s.effectiveAt)) : "") +
    (s.authority ? " · " + linkActionRefs(s.authority, a, ctx, /^(?:superseded|revoked|rescinded|amended)$/i.test(String(s.status || "")) ? (s.sourceUrl || "") : "") : "") +
    (s.note ? standingNoteHtml(a, s, ctx) : "") +
    (s.sourceUrl ? '<p class="pdx-bill-iss-src"><a class="pdx-bill-iss-src-link" href="' + esc(s.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(s.sourceLabel || "Source") + " ↗</a></p>" : "") +
    "</li>");
  if (reverse.length) {
    rows.push('<li data-pdx-exec-supersedes="' + reverse.length + '"><b>Supersedes or revokes earlier ' + (reverse.length === 1 ? "action" : "actions") + ' on file</b>' +
      '<span class="pdx-exec-stance-text">' + reverse.map((r) => {
        const verb = r.status === "revoked" || r.status === "rescinded" ? "Revoked" : r.status === "amended" ? "Amended" : "Superseded";
        return verb + ' <a class="pdx-exec-disp-link" data-pdx-exec-ref="local" href="/exec/' + esc(encodeURIComponent(r.action.slug)) + '">' + esc(r.action.documentId) + "</a>" +
          (r.action.title ? " (" + esc(r.action.title) + ")" : "");
      }).join(" · ") + "</span></li>");
  }
  return '<section class="pdx-bill-issues" data-pdx-exec-standing><h2>Standing</h2><ul>' +
    rows.join("") + "</ul></section>";
}

function billFileLink(a) {
  if ((a.actionClass === "signed_law" || a.actionClass === "vetoed_law") && a.measureNumber && a.congress) {
    return '<a href="/b/' + esc(encodeURIComponent(String(a.congress))) + "/" + esc(encodeURIComponent(String(a.measureNumber))) + '">Bill page for ' + esc(a.measureNumber) + " →</a>";
  }
  return "";
}

// FRAME BY STANDING. An executive action still in force keeps the gold engraved
// "in force" frame the bill file uses for enacted law. One that is no longer in
// force (rescinded / revoked, superseded, lapsed, struck down, or a veto Congress
// overrode) takes the muted dashed slate frame the bill file gives superseded and
// stopped bills, so the gold frame never reads as "still the law" on an order
// that is not.
const EXEC_NOT_IN_FORCE = { rescinded: 1, revoked: 1, superseded: 1, expired: 1, struck_down: 1, overridden: 1 };
export function execFrameTier(a, latest) {
  const st = latest === undefined ? ((a && a.status || []).length ? a.status[a.status.length - 1] : null) : latest;
  const k = String((st && st.status) || "").toLowerCase();
  return EXEC_NOT_IN_FORCE[k] ? "superseded" : "";
}
function execTierAttr(a, latest) {
  const t = execFrameTier(a, latest);
  return t ? ' data-pdx-bill-tier="' + t + '" data-pdx-exec-tier="not-in-force"' : ' data-pdx-exec-tier="in-force"';
}

export function renderExecBody(a, ctx = {}) {
  const name = ctx.personName || a.pid;
  const badge = execTypeBadge(a);
  const meta = [];
  if (a.actedAt) meta.push((a.actionClass === "vetoed_law" ? "Vetoed " : a.actionClass === "directive" ? "Issued " : "Signed ") + niceDate(a.actedAt));
  if (a.publishedAt && a.publishedAt !== a.actedAt) meta.push("published " + niceDate(a.publishedAt));
  if (a.frCitation) meta.push(a.frCitation);
  const tw = termWords(a.term, ctx.personOffice || "");
  if (tw) meta.push(tw);
  const latest = (a.status || []).length ? a.status[a.status.length - 1] : null;
  const statusLine = latest && latest.status
    ? '<p class="pdx-bill-status" data-pdx-exec-status="' + esc(latest.status) + '"><span class="pdx-bill-status-k">Standing</span> ' +
      esc(a.actionClass === "vetoed_law" && latest.status === "in_force" ? "Veto held" : (STANDING_LABEL[latest.status] || latest.status)) + "</p>"
    : "";
  return '<main id="pdx-bill-doc" class="pdx-bill-doc" data-pdx-bill-doc data-pdx-exec-doc data-pdx-exec-slug="' + esc(a.slug) + '" data-pdx-exec-class="' + esc(a.actionClass) + '">' +
    statusLine +
    '<header class="pdx-bill-head" data-pdx-bill-head' + execTierAttr(a, latest) + '>' +
    '<p class="pdx-bill-kicker"><span class="pdx-exec-badge" data-class="' + esc(a.actionClass) + '" data-pdx-exec-badge>' + esc(badge) + "</span> · Executive action</p>" +
    '<h1 class="pdx-bill-num">' + esc(a.documentId) + "</h1>" +
    (a.title ? '<p class="pdx-bill-title">' + esc(a.title) + "</p>" : "") +
    '<p class="pdx-exec-meta" data-pdx-exec-meta>' + meta.map(esc).join(" · ") +
    (meta.length ? " · " : "") + '<a data-pdx-exec-person href="/p/' + esc(encodeURIComponent(a.pid)) + '">' + esc(name) + "</a>" +
    (a.sourceUrl ? ' · <a data-pdx-exec-source href="' + esc(a.sourceUrl) + '" target="_blank" rel="noopener noreferrer">' + esc(a.sourceLabel || "Official source") + " ↗</a>" : "") +
    "</p>" +
    (billFileLink(a) ? '<p class="pdx-exec-meta pdx-exec-links">' + billFileLink(a) + "</p>" : "") +
    "</header>" +
    topicsSummarySection(a, ctx.fr) +
    historySection(a) +
    issuesSection(a, ctx) +
    sectionsBlock(a, ctx.fr, ctx) +
    billBreakdownBlock(a, ctx) +
    stanceSection(a, ctx) +
    standingBlock(a, ctx) +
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
