// ─────────────────────────────────────────────────────────────────────────────
// Compass Friction & Gap Logger (Netlify Blobs, aggregate + anonymized)
// ─────────────────────────────────────────────────────────────────────────────
// Flags and counts every kind of friction a visitor can hit inside Compass:
//   · missing_politician         — asked about a politician not in PolitiDex
//   · missing_stance_or_evidence — politician exists, but no stance / thin evidence
//                                  (also missing Word vs Action or voting record)
//   · missing_bill_or_action     — bill, vote, or executive action not on file
//   · unmatched_topic            — issue/subtopic not in the canonical taxonomy
//   · user_idea_or_friction      — feature request, confusion, dead end, fallback
//   · user_submitted             — a visitor manually flagged a missing politician,
//                                  wrong stance, broken link, or feature idea from
//                                  the expanded Compass overlay (public queue)
//
// Builds on the Mission 3 demand-gap counters (compass-demand-gaps.mjs) instead
// of replacing them: existing demand gaps are mapped into these categories, and
// new detectors cover bills, executive actions, unmatched topics, and friction.
//
// ZERO PII: only allowlisted, sanitized entity labels (politician names, bill
// numbers, executive action numbers, short topic phrases) are stored. Never raw
// messages, IP addresses, user IDs, emails, cookies, or headers. Every write is
// fire-and-forget and fully caught, so logging can never slow or break a reply.

import { getStore } from "@netlify/blobs";
import {
  createMemoryGapStore,
  sanitizePoliticianName,
} from "./compass-demand-gaps.mjs";
import {
  detectSiteKnowledgeQuery,
  resolveCompassSiteKnowledge,
} from "./compass-site-knowledge.mjs";
import {
  resolveCompassTopic,
  resolveCompassPerson,
  defaultCompassEntityIndex,
} from "./compass-entity-resolver.mjs";
import EXEC_SEED from "../../db/exec-action-seed.json" with { type: "json" };

export { createMemoryGapStore };

export const COMPASS_FRICTION_STORE = "compass-friction-gaps";
export const FRICTION_KEY_PREFIX = "friction/";

export const FRICTION_CATEGORIES = Object.freeze([
  "missing_politician",
  "missing_stance_or_evidence",
  "missing_bill_or_action",
  "unmatched_topic",
  "user_idea_or_friction",
  "user_submitted",
]);
const CATEGORY_SET = new Set(FRICTION_CATEGORIES);

export const FRICTION_REASONS = Object.freeze(
  new Set([
    "unprofiled_politician",
    "profile_not_found",
    "missing_stance",
    "missing_wva",
    "missing_voting_record",
    "thin_evidence",
    "bill_not_found",
    "vote_not_found",
    "executive_action_not_found",
    "topic_not_in_taxonomy",
    "feature_request",
    "user_confusion",
    "dead_end",
    "fallback_error",
    "usage_capped",
    "submitted_gap",
    "submitted_idea",
    "submitted_error",
    "submitted_unanswered",
    "submitted_missing_politician",
    "submitted_wrong_stance",
    "submitted_broken_link",
  ])
);

/** Picker values accepted from the public submission form, mapped to reasons. */
export const USER_SUBMIT_KINDS = Object.freeze({
  gap: "submitted_gap",
  idea: "submitted_idea",
  error: "submitted_error",
  unanswered: "submitted_unanswered",
  missing_politician: "submitted_missing_politician",
  wrong_stance: "submitted_wrong_stance",
  broken_link: "submitted_broken_link",
  feature_idea: "submitted_idea",
});

const USER_SUBMIT_REASON_SET = new Set(Object.values(USER_SUBMIT_KINDS));

export const DEMAND_KIND_TO_CATEGORY = Object.freeze({
  unprofiled_politician: "missing_politician",
  missing_stance: "missing_stance_or_evidence",
  missing_wva: "missing_stance_or_evidence",
  missing_voting_record: "missing_stance_or_evidence",
});

const SAFE_KEY_RE = /^[a-z0-9_:.-]{3,200}$/;

// ── Sanitizers ───────────────────────────────────────────────────────────────

function stripPii(s) {
  return String(s || "")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/www\.\S+/gi, " ")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, " ")
    .replace(/@[A-Za-z0-9_]{2,}/g, " ")
    .replace(/\+?\d[\d\s().-]{6,}\d/g, " ")
    .replace(/\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b/g, " ");
}

/** Short, sanitized topic phrase (letters and spaces only, max 6 words). */
export function sanitizeTopicPhrase(raw) {
  const s = stripPii(raw)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, 6)
    .join(" ")
    .slice(0, 60)
    .trim();
  return s.length >= 3 ? s : null;
}

/** Bill / executive action label such as "H.R. 99999" or "Executive Order 14999". */
function sanitizeActionLabel(raw) {
  const s = stripPii(raw)
    .replace(/[^A-Za-z0-9.\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  return s || null;
}

/**
 * Short visitor-typed label for a manual gap report.
 * Strips URLs, emails, handles, phones, and IPs, then keeps letters, digits,
 * spaces, periods and hyphens only. Max 8 words / 80 chars. Never the raw text
 * beyond that cleaned label.
 */
export function sanitizeSubmittedLabel(raw) {
  const s = stripPii(raw)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9.\-\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, 8)
    .join(" ")
    .slice(0, 80)
    .trim();
  return s.length >= 3 ? s : null;
}

/** Site path only: leading slash, safe path chars, no query, hash, or host. */
export function sanitizePagePath(raw) {
  let s = String(raw || "").trim();
  if (!s) return null;
  try {
    if (/^https?:\/\//i.test(s)) {
      const u = new URL(s);
      s = u.pathname || "/";
    }
  } catch {
    return null;
  }
  s = s.split("?")[0].split("#")[0];
  if (!s.startsWith("/")) return null;
  if (s.length > 120) s = s.slice(0, 120);
  if (!/^\/[A-Za-z0-9\/_.\-]*$/.test(s)) return null;
  if (s.includes("..")) return null;
  return s;
}

const SOURCE_HOSTS = new Set(["politidex.fyi", "www.politidex.fyi"]);

/**
 * Optional source URL. Only a same-site path or an https URL on politidex.fyi
 * is kept, and query/hash are dropped. Anything else is discarded.
 */
export function sanitizeSourceUrl(raw) {
  const s = String(raw || "").trim();
  if (!s || s.length > 300) return null;
  if (s.startsWith("/")) return sanitizePagePath(s);
  let u;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== "https:") return null;
  if (!SOURCE_HOSTS.has(u.hostname.toLowerCase())) return null;
  if (u.username || u.password) return null;
  const path = sanitizePagePath(u.pathname || "/");
  if (!path) return null;
  return "https://politidex.fyi" + (path === "/" ? "/" : path);
}

function slug(s, max = 64) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, max);
}

function cleanId(v) {
  const s = String(v || "");
  return /^[a-z0-9_]{1,80}$/.test(s) ? s : null;
}

function cleanIssueKey(v) {
  const s = String(v || "");
  return /^[a-z0-9_]{1,80}$/.test(s) ? s : null;
}

/**
 * Allowlist-sanitize one friction event. Returns null when invalid.
 */
export function sanitizeFrictionInput(raw) {
  if (!raw || typeof raw !== "object") return null;
  const category = String(raw.category || "");
  if (!CATEGORY_SET.has(category)) return null;
  const reason = FRICTION_REASONS.has(String(raw.reason || "")) ? String(raw.reason) : null;
  if (!reason) return null;

  const politician_id = cleanId(raw.politician_id);
  let politician_name = null;
  if (raw.politician_name) {
    const n = sanitizePoliticianName(stripPii(raw.politician_name));
    politician_name = n && n !== "Unknown Politician" ? n : null;
  }
  const topic_id = cleanIssueKey(raw.topic_id);
  const topic_label = topic_id && raw.topic_label ? String(raw.topic_label).replace(/[\r\n\t]+/g, " ").slice(0, 80) : null;
  const topic_phrase = raw.topic_phrase ? sanitizeTopicPhrase(raw.topic_phrase) : null;
  const entity_label = raw.entity_label ? sanitizeActionLabel(raw.entity_label) : null;
  const detail = raw.detail && /^[a-z0-9_]{1,60}$/.test(String(raw.detail)) ? String(raw.detail) : null;

  // Manual visitor reports live only in user_submitted, and only with a
  // submitted_* reason. Automatic detectors can never write this category.
  let submitted_label = null;
  let page = null;
  let source_url = null;
  if (category === "user_submitted") {
    if (!USER_SUBMIT_REASON_SET.has(reason)) return null;
    submitted_label = sanitizeSubmittedLabel(raw.submitted_label || raw.label || raw.topic_phrase || "");
    if (!submitted_label) return null;
    page = raw.page ? sanitizePagePath(raw.page) : null;
    source_url = raw.source_url ? sanitizeSourceUrl(raw.source_url) : null;
  } else if (USER_SUBMIT_REASON_SET.has(reason)) {
    return null;
  }

  const subject =
    (category === "user_submitted" && submitted_label) ||
    (category === "unmatched_topic" && topic_phrase) ||
    entity_label ||
    politician_id ||
    politician_name ||
    topic_id ||
    topic_phrase ||
    detail ||
    "general";
  const subjectSlug = slug(subject, 70) || "general";
  const topicSlug = topic_id || (topic_phrase ? slug(topic_phrase, 60) : "");
  const tailSlug = category === "user_submitted" ? (page ? slug(page, 60) : "") : category === "unmatched_topic" ? "" : topicSlug;
  const key = [category, reason, subjectSlug, tailSlug]
    .filter((p, i) => p || i < 3)
    .join(":")
    .replace(/:+$/g, "")
    .slice(0, 200);
  if (!SAFE_KEY_RE.test(key)) return null;

  return {
    key,
    category,
    reason,
    politician_id,
    politician_name,
    topic_id,
    topic_label,
    topic_phrase,
    entity_label,
    detail,
    submitted_label,
    page,
    source_url,
  };
}

/**
 * Normalize a public submission body into a sanitizable friction event.
 * Returns { honeypot: true } when the hidden trap field is filled.
 * Returns null when the report is not usable.
 * Never copies raw message, email, or identity fields.
 */
export function buildUserSubmission(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const trap = body.website ?? body.company ?? body.hp;
  if (typeof trap === "string" && trap.trim()) return { honeypot: true };
  const kind = String(body.kind || "").trim().toLowerCase();
  const reason = USER_SUBMIT_KINDS[kind] || null;
  if (!reason) return null;
  const label = typeof body.label === "string" ? body.label : "";
  if (label.length > 400) return null;
  return sanitizeFrictionInput({
    category: "user_submitted",
    reason,
    submitted_label: label,
    page: typeof body.page === "string" ? body.page : null,
    source_url: typeof body.source_url === "string" ? body.source_url : null,
  });
}

// ── Store helpers ────────────────────────────────────────────────────────────

function defaultBlobsStore() {
  try {
    return getStore(COMPASS_FRICTION_STORE);
  } catch {
    return null;
  }
}

export async function recordFrictionEvent(rawInput, opts = {}) {
  const clean = sanitizeFrictionInput(rawInput);
  if (!clean) return { recorded: false, reason: "invalid_event" };
  const store = opts.store !== undefined ? opts.store : defaultBlobsStore();
  if (!store) return { recorded: false, reason: "store_unavailable" };
  const nowIso = (opts.now instanceof Date ? opts.now : new Date()).toISOString();
  const blobKey = FRICTION_KEY_PREFIX + clean.key;
  try {
    const existing = await store.get(blobKey, { type: "json" }).catch(() => null);
    const prev = existing && Number.isFinite(Number(existing.count)) ? Math.max(0, Math.floor(Number(existing.count))) : 0;
    const next = {
      ...clean,
      topic_label: clean.topic_label || (existing && existing.topic_label) || null,
      politician_name: clean.politician_name || (existing && existing.politician_name) || null,
      source_url: clean.source_url || (existing && existing.source_url) || null,
      count: prev + 1,
      first_seen: (existing && typeof existing.first_seen === "string" && existing.first_seen) || nowIso,
      last_seen: nowIso,
    };
    await store.setJSON(blobKey, next);
    return { recorded: true, entry: next };
  } catch (err) {
    return { recorded: false, reason: err?.message || "blob_write_failed" };
  }
}

export async function recordFrictionEvents(events, opts = {}) {
  const out = [];
  for (const ev of Array.isArray(events) ? events : []) {
    out.push(await recordFrictionEvent(ev, opts));
  }
  return out;
}

export async function listFrictionGaps(opts = {}) {
  const store = opts.store !== undefined ? opts.store : defaultBlobsStore();
  const catFilter = opts.category && CATEGORY_SET.has(opts.category) ? opts.category : null;
  const limit = Math.min(Math.max(Number(opts.limit) || 25, 1), 500);
  const byCategory = {};
  for (const c of FRICTION_CATEGORIES) byCategory[c] = { events: 0, hits: 0, top: [] };
  const empty = { available: Boolean(store), totalEvents: 0, totalHits: 0, byCategory, items: [] };
  if (!store) return empty;
  try {
    const listed = await store.list({ prefix: FRICTION_KEY_PREFIX });
    const blobs = Array.isArray(listed?.blobs) ? listed.blobs : [];
    const loaded = [];
    for (let i = 0; i < blobs.length; i += 16) {
      const rows = await Promise.all(blobs.slice(i, i + 16).map((b) => store.get(b.key, { type: "json" }).catch(() => null)));
      for (const r of rows) {
        if (!r || typeof r !== "object" || !CATEGORY_SET.has(r.category)) continue;
        loaded.push({
          key: String(r.key || ""),
          category: r.category,
          reason: FRICTION_REASONS.has(r.reason) ? r.reason : null,
          politician_id: r.politician_id || null,
          politician_name: r.politician_name || null,
          topic_id: r.topic_id || null,
          topic_label: r.topic_label || null,
          topic_phrase: r.topic_phrase || null,
          entity_label: r.entity_label || null,
          detail: r.detail || null,
          submitted_label: r.category === "user_submitted" ? r.submitted_label || null : null,
          page: r.category === "user_submitted" ? r.page || null : null,
          source_url: r.category === "user_submitted" ? r.source_url || null : null,
          count: Math.max(1, Math.floor(Number(r.count) || 1)),
          first_seen: typeof r.first_seen === "string" ? r.first_seen : null,
          last_seen: typeof r.last_seen === "string" ? r.last_seen : null,
        });
      }
    }
    const rank = (a, b) => b.count - a.count || String(b.last_seen || "").localeCompare(String(a.last_seen || ""));
    let totalHits = 0;
    for (const it of loaded) {
      byCategory[it.category].events += 1;
      byCategory[it.category].hits += it.count;
      totalHits += it.count;
    }
    for (const c of FRICTION_CATEGORIES) {
      byCategory[c].top = loaded.filter((it) => it.category === c).sort(rank).slice(0, limit);
    }
    const items = loaded.filter((it) => !catFilter || it.category === catFilter).sort(rank).slice(0, catFilter ? limit : limit * FRICTION_CATEGORIES.length);
    return { available: true, totalEvents: loaded.length, totalHits, byCategory, items };
  } catch (err) {
    return { ...empty, available: false, error: err?.message || "blob_list_failed" };
  }
}

export async function resolveFrictionGap(key, opts = {}) {
  const k = String(key || "").trim();
  if (!SAFE_KEY_RE.test(k)) return { ok: false, reason: "invalid_key" };
  const store = opts.store !== undefined ? opts.store : defaultBlobsStore();
  if (!store) return { ok: false, reason: "store_unavailable" };
  try {
    await store.delete(FRICTION_KEY_PREFIX + k);
    return { ok: true, key: k };
  } catch (err) {
    return { ok: false, reason: err?.message || "blob_delete_failed" };
  }
}

// ── Detectors ────────────────────────────────────────────────────────────────

const EXEC_EO_NUMBERS = (() => {
  const set = new Set();
  const groups = (EXEC_SEED && EXEC_SEED.actions) || {};
  for (const list of Object.values(groups)) {
    if (!Array.isArray(list)) continue;
    for (const a of list) {
      if (a && a.executiveOrderNumber) set.add(Number(a.executiveOrderNumber));
    }
  }
  return set;
})();

const BILL_CITATION_RE =
  /\b(H\.?\s?R\.?|S\.|H\.?\s?J\.?\s?Res\.?|S\.?\s?J\.?\s?Res\.?|HB|SB|HF|SF|AB)\s*#?\s*(\d{1,5})\b/i;
const EO_RE = /\b(?:executive order|e\.o\.)\s*(?:no\.?\s*|number\s*)?(\d{4,5})\b/i;
const EXEC_WORD_RE = /\b(executive order|presidential memorandum|proclamation|executive action)\b/i;

const FEATURE_RE =
  /\b(you should (?:add|build|support|let|allow|show|include)|(?:can|could|would) you (?:please )?add|please add|feature request|i wish (?:compass|politidex|you|this|there)|it would be (?:nice|great|helpful|cool) if|(?:compass|politidex) should (?:add|have|support|show|let)|suggestion)\b/i;
const CONFUSION_RE =
  /\b(i (?:don'?t|do not|didn'?t|did not) understand|what do you mean|that (?:didn'?t|did not) help|not what i (?:asked|meant)|i'?m confused|i am confused|(?:that'?s|this is|that is) confusing|you misunderstood|that'?s (?:wrong|not right)|wrong answer|huh)\b/i;
const DEAD_END_REPLY_RE =
  /\b(i (?:can'?t|cannot|couldn'?t|could not) (?:find|help|answer)|i (?:don'?t|do not) have (?:that|enough|any)|not (?:able|sure) (?:to|what)|i'?m not sure|no (?:results|information) (?:found|available))\b/i;

const TOPIC_STOP = new Set([
  "it", "that", "this", "them", "him", "her", "you", "me", "us", "the", "a", "an", "politidex", "compass",
  "his", "their", "your", "my", "anything", "something", "everything", "stuff", "things",
]);

function quotedTarget(reply) {
  const m = /"([^"]{1,80})"/.exec(String(reply || ""));
  return m ? m[1] : null;
}

function topicIsCanonical(phrase, pid = null) {
  if (!phrase) return true;
  try {
    const r = resolveCompassTopic(phrase, pid);
    return r && r.status !== "none";
  } catch {
    return true;
  }
}

function extractLooseTopicPhrase(text) {
  const t = String(text || "");
  const pats = [
    /\b(?:stand|stands|stance|position|positions|views?|opinion|think|thoughts|record)\b[^?.;]{0,40}?\b(?:on|about)\s+(?:the\s+)?([^?.;!,]{3,60})/i,
    /\b(?:what about|tell me about|explain)\s+(?:the\s+)?([^?.;!,]{3,60}?)\s+(?:issue|policy|topic)\b/i,
    /\bwhere does (?:politidex|compass) stand on\s+(?:the\s+)?([^?.;!,]{3,60})/i,
  ];
  for (const re of pats) {
    const m = re.exec(t);
    if (m && m[1]) {
      const p = m[1].replace(/\b(?:please|thanks|thank you)\b.*$/i, "").trim();
      if (p && !TOPIC_STOP.has(p.toLowerCase())) return p;
    }
  }
  return null;
}

function billLabelFromText(text) {
  const m = BILL_CITATION_RE.exec(String(text || ""));
  if (!m) return null;
  const type = m[1].replace(/[\s.]/g, "").toUpperCase();
  const pretty = { HR: "H.R.", S: "S.", HJRES: "H.J.Res.", SJRES: "S.J.Res." }[type] || type;
  return pretty + " " + m[2];
}

/**
 * Classify one finished Compass turn into zero or more friction events.
 * Pure apart from read-only lookups; never throws.
 */
export async function classifyCompassFriction(input = {}) {
  const events = [];
  try {
    const text = String(input.text || "").trim();
    const result = input.result && typeof input.result === "object" ? input.result : {};
    if (!text && !result.fallback_to_manual) return events;
    const sk = result.site_knowledge && typeof result.site_knowledge === "object" ? result.site_knowledge : null;
    const push = (ev) => {
      const k = [ev.category, ev.reason, ev.politician_id || ev.politician_name || "", ev.entity_label || "", ev.topic_id || ev.topic_phrase || "", ev.detail || ""].join("|");
      if (!events.some((e) => e._k === k)) events.push({ ...ev, _k: k });
    };

    // 1. Missing politician / bill via deterministic entity jumps.
    const ej = result.entity_jump;
    if (ej && ej.status === "not_found") {
      const target = quotedTarget(result.reply);
      if (ej.kind === "person") {
        push({ category: "missing_politician", reason: "profile_not_found", politician_name: target });
      } else if (ej.kind === "bill") {
        push({ category: "missing_bill_or_action", reason: "bill_not_found", entity_label: billLabelFromText(target || "") || target });
      }
    }

    // 2. Site-knowledge gaps (map Mission 3 demand kinds) + unmatched topic.
    let knowledge = input.siteKnowledge || null;
    if (!knowledge && text) {
      try {
        knowledge = await resolveCompassSiteKnowledge(text, {
          loadLiveStances: input.loadLiveStances,
          loadLiveVotingRecord: input.loadLiveVotingRecord,
        });
      } catch {
        knowledge = null;
      }
    }
    const gap = knowledge && knowledge.gap ? knowledge.gap : null;
    const gapKind = gap ? gap.kind : sk && sk.gap_kind ? sk.gap_kind : null;
    const billInText = billLabelFromText(text);
    if (gapKind && DEMAND_KIND_TO_CATEGORY[gapKind]) {
      const base = {
        politician_id: gap ? gap.politician_id : sk?.politician?.id || null,
        politician_name: gap ? gap.politician_name : sk?.politician?.name || null,
        topic_id: gap ? gap.topic_id : sk?.topic?.issueKey || null,
        topic_label: gap ? gap.topic_label : sk?.topic?.issueLabel || null,
      };
      if (gapKind === "missing_voting_record" && billInText) {
        push({ ...base, category: "missing_bill_or_action", reason: "vote_not_found", entity_label: billInText });
      } else {
        push({ ...base, category: DEMAND_KIND_TO_CATEGORY[gapKind], reason: gapKind });
      }
    }

    // Bill lookup that found nothing.
    const billRec = knowledge && knowledge.billRecord ? knowledge.billRecord : null;
    if (billRec && billRec.found === false && billRec.disclosure) {
      const label = billInText || ((/for ([A-Z][\w.\s]*? \d+)/.exec(billRec.disclosure) || [])[1]) || null;
      push({ category: "missing_bill_or_action", reason: "bill_not_found", entity_label: label || "unknown bill" });
    } else if (sk && sk.intent === "bill_lookup" && sk.bill_found === false && billInText && !(billRec && billRec.found)) {
      push({ category: "missing_bill_or_action", reason: "bill_not_found", entity_label: billInText });
    }
    // Entity jump bill not found already handled; bill citation in a question whose reply says not found.
    if (billInText && !billRec && /couldn'?t find a PolitiDex bill|does not have a bill page/i.test(String(result.reply || ""))) {
      push({ category: "missing_bill_or_action", reason: "bill_not_found", entity_label: billInText });
    }

    // Thin evidence: stance card exists for the asked topic but carries no quote and no source.
    if (knowledge && knowledge.matched && knowledge.stanceHit && knowledge.politician) {
      const s = knowledge.stanceHit;
      if (!s.quote && !s.sourceUrl && !s.sourceLabel) {
        push({
          category: "missing_stance_or_evidence",
          reason: "thin_evidence",
          politician_id: knowledge.politician.id,
          politician_name: knowledge.politician.name,
          topic_id: s.issueKey,
          topic_label: s.issueLabel,
        });
      }
    }

    // Unmatched topic: visitor named a topic phrase that is not in the taxonomy.
    let topicPhrase = null;
    let pid = null;
    try {
      const det = text ? detectSiteKnowledgeQuery(text, defaultCompassEntityIndex()) : null;
      if (det && det.topicPhrase && !det.topicKey) {
        topicPhrase = det.topicPhrase;
        pid = det.person && (det.person.pid || det.person.id) ? det.person.pid || det.person.id : null;
      }
    } catch {}
    if (!topicPhrase && text && !billInText) {
      const loose = extractLooseTopicPhrase(text);
      if (loose && !topicIsCanonical(loose)) {
        // Don't treat a politician name as a topic.
        let isPerson = false;
        try { isPerson = resolveCompassPerson(loose).status !== "none"; } catch {}
        if (!isPerson) topicPhrase = loose;
      }
    }
    if (topicPhrase && !topicIsCanonical(topicPhrase, pid)) {
      const clean = sanitizeTopicPhrase(topicPhrase);
      if (clean) {
        push({
          category: "unmatched_topic",
          reason: "topic_not_in_taxonomy",
          topic_phrase: clean,
          politician_id: knowledge?.politician?.id || pid || null,
          politician_name: knowledge?.politician?.name || null,
        });
      }
    }

    // 3. Executive actions not on file.
    const eo = EO_RE.exec(text);
    if (eo) {
      const n = Number(eo[1]);
      if (n && !EXEC_EO_NUMBERS.has(n)) {
        push({ category: "missing_bill_or_action", reason: "executive_action_not_found", entity_label: "Executive Order " + n });
      }
    } else if (EXEC_WORD_RE.test(text) && /\b(memorandum|proclamation)\b/i.test(text)) {
      const num = /\b(\d{4,6})\b/.exec(text);
      // Memoranda/proclamations are keyed by Federal Register citation; without a
      // resolver hit we can only flag a numbered ask that Compass did not ground.
      if (num && !(knowledge && knowledge.matched)) {
        const kind = /proclamation/i.test(text) ? "Proclamation" : "Memorandum";
        push({ category: "missing_bill_or_action", reason: "executive_action_not_found", entity_label: kind + " " + num[1] });
      }
    }

    // 4. User ideas and friction.
    if (FEATURE_RE.test(text)) {
      push({ category: "user_idea_or_friction", reason: "feature_request", detail: "feature_request" });
    }
    if (CONFUSION_RE.test(text)) {
      push({ category: "user_idea_or_friction", reason: "user_confusion", detail: "user_confusion" });
    }
    if (result.fallback_to_manual) {
      const detail = slug(String(result.fallback_reason || "unavailable").split(":")[0], 60) || "unavailable";
      push({ category: "user_idea_or_friction", reason: "fallback_error", detail });
    } else if (result.capped || result.guest_capped || result.account_capped) {
      push({ category: "user_idea_or_friction", reason: "usage_capped", detail: "usage_capped" });
    } else if (
      events.length === 0 &&
      DEAD_END_REPLY_RE.test(String(result.reply || "")) &&
      !(ej && ej.status === "not_found")
    ) {
      push({ category: "user_idea_or_friction", reason: "dead_end", detail: "dead_end" });
    }
  } catch {
    // Classification never breaks a reply.
  }
  return events.map(({ _k, ...rest }) => rest);
}

/**
 * Fire-and-forget logger for a finished Compass turn. Never throws, never awaited
 * by the reply path.
 */
export function logCompassFriction(input = {}, opts = {}) {
  try {
    return Promise.resolve()
      .then(async () => {
        const events = await classifyCompassFriction(input);
        if (!events.length) return [];
        return recordFrictionEvents(events, opts);
      })
      .catch(() => []);
  } catch {
    return Promise.resolve([]);
  }
}
