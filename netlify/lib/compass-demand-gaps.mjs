// ─────────────────────────────────────────────────────────────────────────────
// Compass Mission 3 — Anonymized Demand-Driven Gap Log (Netlify Blobs)
// ─────────────────────────────────────────────────────────────────────────────
// Records ONLY aggregate, anonymized demand counters whenever a visitor asks
// Compass about a politician's stance or Word vs Action record that PolitiDex
// does not yet have on file:
//   · missing_stance         — profiled politician, no stance card on that topic
//   · missing_wva            — profiled politician, no tested Word vs Action record
//   · unprofiled_politician  — asked about a politician not yet in the roster
//
// ZERO PII: never accepts or persists IP addresses, user IDs, emails, session
// tokens, cookies, headers, or raw user messages. Gracefully no-ops when
// Netlify Blobs is unavailable (local dev / unit tests without an injected
// store) so Compass never crashes on a logging failure.

import { getStore } from "@netlify/blobs";
import ISSUE_CORE_TABLE from "./issue-core-of.json" with { type: "json" };

export const COMPASS_DEMAND_GAPS_STORE = "compass-demand-gaps";
export const GAP_KEY_PREFIX = "gap/";

export const ALLOWED_GAP_KINDS = Object.freeze(
  new Set(["missing_stance", "missing_wva", "unprofiled_politician", "missing_voting_record"])
);

export const ALLOWED_QUERY_CATEGORIES = Object.freeze(
  new Set(["stance_lookup", "wva_lookup", "profile_lookup", "voting_record_lookup", "bill_lookup", "funding_lookup", "election_lookup", "district_voice_lookup"])
);

const PALETTE = (ISSUE_CORE_TABLE && ISSUE_CORE_TABLE.palette) || {};
const CANONICAL_BRANCH_ORDER = Object.keys(PALETTE);
const BRANCH_INDEX = new Map(CANONICAL_BRANCH_ORDER.map((k, i) => [k, i]));

const SAFE_KEY_RE = /^[a-z0-9_:-]{3,160}$/;
const SAFE_ID_RE = /^[a-z0-9_]{1,80}$/;

function cleanSlug(s, maxLen = 64) {
  return String(s || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, maxLen);
}

/**
 * Sanitize a politician display name for aggregate gap storage.
 * Strips emails, URLs, digits/phone-like sequences, and non-name punctuation.
 */
export function sanitizePoliticianName(raw) {
  const s = String(raw || "")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, " ")
    .replace(/[0-9]+/g, " ")
    .replace(/[^a-zA-ZÀ-ÿ.'\-\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
  return s || "Unknown Politician";
}

function sanitizeLabel(raw, maxLen = 80) {
  if (raw == null || raw === "") return null;
  const s = String(raw).replace(/[\r\n\t]+/g, " ").trim().slice(0, maxLen);
  return s || null;
}

export function buildDemandGapKey({ kind, politician_id, politician_name, topic_id }) {
  const k = ALLOWED_GAP_KINDS.has(kind) ? kind : "missing_stance";
  const who =
    politician_id && SAFE_ID_RE.test(String(politician_id))
      ? String(politician_id)
      : cleanSlug(sanitizePoliticianName(politician_name), 64) || "unknown";
  const topic =
    topic_id && SAFE_ID_RE.test(String(topic_id))
      ? String(topic_id)
      : "overall";
  return `${k}:${who}:${topic}`.slice(0, 160);
}

/**
 * Strictly allowlist-sanitize an incoming demand gap event.
 * Drops any unexpected or potentially PII-bearing fields.
 */
export function sanitizeDemandGapInput(raw) {
  if (!raw || typeof raw !== "object") return null;
  const kind = String(raw.kind || "");
  if (!ALLOWED_GAP_KINDS.has(kind)) return null;

  const politician_id =
    raw.politician_id && SAFE_ID_RE.test(String(raw.politician_id))
      ? String(raw.politician_id)
      : null;
  const politician_name = sanitizePoliticianName(raw.politician_name || politician_id || "");
  if (!politician_name || politician_name === "Unknown Politician") {
    if (!politician_id) return null;
  }

  const topic_id =
    raw.topic_id && SAFE_ID_RE.test(String(raw.topic_id))
      ? String(raw.topic_id)
      : null;
  const topic_label = topic_id ? sanitizeLabel(raw.topic_label, 80) : null;
  const branch_id =
    raw.branch_id && Object.prototype.hasOwnProperty.call(PALETTE, String(raw.branch_id))
      ? String(raw.branch_id)
      : null;
  const query_category = ALLOWED_QUERY_CATEGORIES.has(String(raw.query_category || ""))
    ? String(raw.query_category)
    : kind === "missing_wva"
      ? "wva_lookup"
      : kind === "unprofiled_politician"
        ? "profile_lookup"
        : "stance_lookup";

  const key = buildDemandGapKey({ kind, politician_id, politician_name, topic_id });
  if (!SAFE_KEY_RE.test(key)) return null;

  return {
    key,
    kind,
    politician_id,
    politician_name,
    topic_id,
    topic_label,
    branch_id,
    query_category,
  };
}

function defaultBlobsStore() {
  try {
    return getStore(COMPASS_DEMAND_GAPS_STORE);
  } catch {
    return null;
  }
}

/**
 * In-memory Netlify Blobs-compatible store for unit tests and local checks.
 */
export function createMemoryGapStore() {
  const map = new Map();
  return {
    async get(key, opts) {
      if (!map.has(key)) return null;
      const raw = map.get(key);
      if (opts && opts.type === "json") {
        try {
          return JSON.parse(raw);
        } catch {
          return null;
        }
      }
      return raw;
    },
    async setJSON(key, value) {
      map.set(key, JSON.stringify(value));
      return { modified: true, etag: String(Date.now()) };
    },
    async delete(key) {
      map.delete(key);
    },
    async list(opts = {}) {
      const prefix = String(opts.prefix || "");
      const blobs = [];
      for (const k of map.keys()) {
        if (!prefix || k.startsWith(prefix)) {
          blobs.push({ key: k, etag: "mem" });
        }
      }
      return { blobs };
    },
    _dump() {
      const out = {};
      for (const [k, v] of map.entries()) out[k] = JSON.parse(v);
      return out;
    },
  };
}

function toBlobKey(gapKey) {
  return GAP_KEY_PREFIX + gapKey;
}

/**
 * Record (or increment) one anonymized demand gap in Netlify Blobs.
 * Fire-and-forget safe: never throws into a live Compass request.
 */
export async function recordDemandGap(rawInput, opts = {}) {
  const clean = sanitizeDemandGapInput(rawInput);
  if (!clean) return { recorded: false, reason: "invalid_gap" };

  const store = opts.store !== undefined ? opts.store : defaultBlobsStore();
  if (!store) return { recorded: false, reason: "store_unavailable" };

  const nowIso = (opts.now instanceof Date ? opts.now : new Date()).toISOString();
  const blobKey = toBlobKey(clean.key);

  try {
    const existing = await store.get(blobKey, { type: "json" }).catch(() => null);
    const prevCount =
      existing && Number.isFinite(Number(existing.count)) && Number(existing.count) > 0
        ? Math.floor(Number(existing.count))
        : 0;
    const firstSeen =
      existing && typeof existing.first_seen === "string" && existing.first_seen
        ? existing.first_seen
        : nowIso;

    // Strictly allowlisted record — ZERO PII fields can ever be written.
    const nextRecord = {
      key: clean.key,
      kind: clean.kind,
      politician_id: clean.politician_id,
      politician_name: clean.politician_name,
      topic_id: clean.topic_id,
      topic_label: clean.topic_label || (existing && existing.topic_label) || null,
      branch_id: clean.branch_id || (existing && existing.branch_id) || null,
      query_category: clean.query_category,
      count: prevCount + 1,
      first_seen: firstSeen,
      last_seen: nowIso,
    };

    await store.setJSON(blobKey, nextRecord);
    return { recorded: true, entry: nextRecord };
  } catch (err) {
    return { recorded: false, reason: err?.message || "blob_write_failed" };
  }
}

/**
 * List ranked demand gaps from Netlify Blobs (sorted by count desc, then last_seen desc).
 */
export async function listDemandGaps(opts = {}) {
  const store = opts.store !== undefined ? opts.store : defaultBlobsStore();
  const kindFilter = opts.kind && ALLOWED_GAP_KINDS.has(opts.kind) ? opts.kind : null;
  const topicFilter = opts.topic && SAFE_ID_RE.test(String(opts.topic)) ? String(opts.topic) : null;
  const branchFilter =
    opts.branch && Object.prototype.hasOwnProperty.call(PALETTE, String(opts.branch))
      ? String(opts.branch)
      : null;
  const limit = Math.min(Math.max(Number(opts.limit) || 100, 1), 500);

  const empty = {
    available: Boolean(store),
    totalGaps: 0,
    totalDemand: 0,
    byKind: { missing_stance: 0, missing_wva: 0, unprofiled_politician: 0 },
    byBranch: [],
    items: [],
  };
  if (!store) return empty;

  try {
    const listed = await store.list({ prefix: GAP_KEY_PREFIX });
    const blobs = Array.isArray(listed?.blobs) ? listed.blobs : [];
    const loaded = [];
    // Read in small concurrent batches to stay polite to Blobs API.
    const BATCH = 16;
    for (let i = 0; i < blobs.length; i += BATCH) {
      const slice = blobs.slice(i, i + BATCH);
      const rows = await Promise.all(
        slice.map((b) => store.get(b.key, { type: "json" }).catch(() => null))
      );
      for (const r of rows) {
        if (!r || typeof r !== "object" || !ALLOWED_GAP_KINDS.has(r.kind)) continue;
        loaded.push({
          key: String(r.key || ""),
          kind: r.kind,
          politician_id: r.politician_id || null,
          politician_name: sanitizePoliticianName(r.politician_name || r.politician_id || ""),
          topic_id: r.topic_id || null,
          topic_label: r.topic_label || null,
          branch_id: r.branch_id || null,
          query_category: ALLOWED_QUERY_CATEGORIES.has(r.query_category) ? r.query_category : "stance_lookup",
          count: Math.max(1, Math.floor(Number(r.count) || 1)),
          first_seen: typeof r.first_seen === "string" ? r.first_seen : null,
          last_seen: typeof r.last_seen === "string" ? r.last_seen : null,
        });
      }
    }

    const byKind = { missing_stance: 0, missing_wva: 0, unprofiled_politician: 0 };
    const branchAgg = new Map();
    let totalDemand = 0;

    for (const item of loaded) {
      byKind[item.kind] = (byKind[item.kind] || 0) + item.count;
      totalDemand += item.count;
      if (item.branch_id && PALETTE[item.branch_id]) {
        const cur = branchAgg.get(item.branch_id) || {
          branch_id: item.branch_id,
          label: PALETTE[item.branch_id].label || item.branch_id,
          color: PALETTE[item.branch_id].color || "#94a3b8",
          gaps: 0,
          demand: 0,
        };
        cur.gaps += 1;
        cur.demand += item.count;
        branchAgg.set(item.branch_id, cur);
      }
    }

    // Canonical branch order (never alphabetical)
    const byBranch = [...branchAgg.values()].sort(
      (a, b) => (BRANCH_INDEX.get(a.branch_id) ?? 999) - (BRANCH_INDEX.get(b.branch_id) ?? 999)
    );

    const filtered = loaded
      .filter((it) => (!kindFilter || it.kind === kindFilter))
      .filter((it) => (!topicFilter || it.topic_id === topicFilter))
      .filter((it) => (!branchFilter || it.branch_id === branchFilter))
      .sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        return String(b.last_seen || "").localeCompare(String(a.last_seen || ""));
      });

    return {
      available: true,
      totalGaps: loaded.length,
      totalDemand,
      byKind,
      byBranch,
      items: filtered.slice(0, limit),
    };
  } catch (err) {
    return { ...empty, available: false, error: err?.message || "blob_list_failed" };
  }
}

/**
 * Resolve (delete) one gap key from the demand log (admin action).
 */
export async function resolveDemandGap(gapKey, opts = {}) {
  const k = String(gapKey || "").trim();
  if (!SAFE_KEY_RE.test(k)) return { ok: false, reason: "invalid_key" };
  const store = opts.store !== undefined ? opts.store : defaultBlobsStore();
  if (!store) return { ok: false, reason: "store_unavailable" };
  try {
    await store.delete(toBlobKey(k));
    return { ok: true, key: k };
  } catch (err) {
    return { ok: false, reason: err?.message || "blob_delete_failed" };
  }
}

/**
 * Clear all recorded demand gaps (admin action).
 */
export async function resetDemandGaps(opts = {}) {
  const store = opts.store !== undefined ? opts.store : defaultBlobsStore();
  if (!store) return { ok: false, deleted: 0, reason: "store_unavailable" };
  try {
    const listed = await store.list({ prefix: GAP_KEY_PREFIX });
    const blobs = Array.isArray(listed?.blobs) ? listed.blobs : [];
    for (const b of blobs) {
      await store.delete(b.key);
    }
    return { ok: true, deleted: blobs.length };
  } catch (err) {
    return { ok: false, deleted: 0, reason: err?.message || "blob_reset_failed" };
  }
}
