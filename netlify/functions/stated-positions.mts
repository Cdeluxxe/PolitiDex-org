// ─────────────────────────────────────────────────────────────────────────────
// GET /api/stated-positions — promoted Evidence Locker stances, as stance cards
// ─────────────────────────────────────────────────────────────────────────────
// Read-only. Serves the active rows of pdx_stated_positions (written by the
// raw-ingest cron's promotion step, netlify/lib/stated-positions-core.mjs) in the
// ISSUE_STANCE_DATA card shape, grouped by politician id:
//
//   { cards: { <pid>: [{ topic, icon, pos, issueKey, issueStance, text,
//                        source: { label, url }, provenance: "pipeline",
//                        pipeline: { strength, confidence, strong, weak, items,
//                                    rules_version, promoted_at, updated_at } }] },
//     count, version }
//
// `provenance: "pipeline"` is the tag (the card's `source` field is already the
// citation object every surface reads, so the tag rides beside it). stance-helpers.js
// fetches this once and merges the cards into _resolveStanceList / _polPositionMap
// for issue keys the person's curated cards do not carry — curated always wins.
//
// ?view=keys answers { keys: { <pid>: [issueKey] }, count, version } — the same
// rows, issue keys only — for the edge functions that count pipeline positions.
//
// ?pid=<id>[,<id>…] answers the same body with only those politicians' cards
// (stance-helpers.js asks for the person file's id plus its alias forms). Each
// listed person's cards are exactly the ones the full body carries for them.
//
// A row is served only while at least one stored evidence item is accepted
// (their own page or an attributed quote, not privacy-policy text): rows the
// card's own fields cannot vouch for are checked against the Locker store, and a
// card whose evidence is all refused, gone or hidden is not served, even before
// the cron withdraws it. An unreadable Locker store leaves the cards served.
//
// A row whose every evidence item has since been hidden by a review flag
// (db/evidence-locker-review.json) is not served, even before the cron
// withdraws it. A database failure answers 503 with an empty body, so the
// client falls back to curated cards only.
//
// BUILT COPY IN NETLIFY BLOBS. A cold or stale function used to rebuild the
// whole body on the visitor's request (database read of every active row, then
// the Locker evidence check), which took 13–25 s. The gated body is now kept in
// Netlify Blobs. A request reads that copy and answers from it; when the copy is
// older than SNAPSHOT_FRESH_MS the rebuild runs after the response
// (context.waitUntil), so visitors are not held for it. Only when no copy exists
// at all does a request build inline. ?pid= with no copy reads and checks only
// those politicians' rows, through the same gate.
//
// Server-Timing reports where the time went: blob (reading the built copy), db,
// verify (the Locker evidence check), build (cards, extra quotes, JSON) and snap
// (writing the built copy).

import type { Config, Context } from "@netlify/functions";
import { AsyncLocalStorage } from "node:async_hooks";
import { eq, inArray } from "drizzle-orm";
import { getStore } from "@netlify/blobs";
import { db } from "../../db/index.js";
import { pdxStatedPositions } from "../../db/schema.js";
import { cardsBody, keysBody, unbackedRows, rowAtRisk, rowId } from "../lib/stated-positions-core.mjs";
import { ISSUE_TOPIC_LABELS } from "../lib/stance-topic-vocab.mjs";
import { applyLiveStanceExtraQuotes } from "../lib/live-stance-extra-quotes.mjs";
import { loadSupportingCandidates, selectSupporting, applySupportingEvidence } from "../lib/pipeline-two-supporting.mjs";
import { loadReviewFlags, reviewFor, LOCKER_STORE_NAME } from "../lib/evidence-locker-core.mjs";
import shareIndex from "../../db/share-index.json" with { type: "json" };
import reviewFile from "../../db/evidence-locker-review.json" with { type: "json" };
import { limitPublicRead } from "../lib/rate-limit.js";
import { publicCdnHeaders } from "../lib/public-cdn-cache.mjs";

// The at-risk rows' verdict, kept for a few minutes on a warm instance (the
// response itself is cached 5 minutes at the edge). Keyed by what it was computed
// from, so a recompute that changes a row is re-checked at once.
const VERIFY_TTL_MS = 10 * 60 * 1000;
const VERIFY_BUDGET_MS = 8000;
let verified: { at: number; sig: string; set: Set<string> } | null = null;

type Timing = Record<string, number>;
async function timed<T>(t: Timing, key: string, fn: () => Promise<T>): Promise<T> {
  const s = Date.now();
  try { return await fn(); } finally { t[key] = (t[key] || 0) + (Date.now() - s); }
}

async function unbackedFor(rows: any[], flags: any, t: Timing = {}): Promise<Set<string>> {
  const sig = rows.filter((r) => r.status === "active" && (!(r.evidence || []).length || rowAtRisk(r))).map((r) => `${rowId(r)}:${(r.evidence || []).join(",")}`).sort().join(";");
  if (verified && verified.sig === sig && Date.now() - verified.at < VERIFY_TTL_MS) return verified.set;
  const store = getStore(LOCKER_STORE_NAME);
  const set = await timed(t, "verify", () => unbackedRows(rows, { readDoc: (key: string) => store.get(key, { type: "json" }), flags, budgetMs: VERIFY_BUDGET_MS })) as Set<string>;
  verified = { at: Date.now(), sig, set };
  return set;
}

// ── Built copy ───────────────────────────────────────────────────────────────
export const SNAPSHOT_STORE_NAME = "stated-positions-built";
const SNAPSHOT_KEY = "cards-v2";
const SNAPSHOT_FRESH_MS = 5 * 60 * 1000;
// A copy older than this is not served: the request rebuilds inline instead, so a
// stalled background refresh can never keep serving an old evidence verdict.
const SNAPSHOT_MAX_AGE_MS = 60 * 60 * 1000;
const REBUILD_LOCK_MS = 2 * 60 * 1000;

type Snapshot = { at: number; body: any; supporting?: any[] };
// Supporting Pipeline Two quotes are kept beside the built copy and applied
// after the pid and pipeline filters. Every rebuild rechecks current directions.
const supportingBodies = new WeakMap<object, any[]>();
const supportingFailed = new WeakSet<object>();
const enrichedBodies = new WeakMap<object, any>();

function supportingIds(pids: string[]): Set<string> {
  const aliases: Record<string, string> = (shareIndex as any).personAliases || {};
  const ids = new Set(pids);
  const canonical = new Set<string>();
  for (const id of pids) {
    const target = Object.prototype.hasOwnProperty.call(aliases, id) ? aliases[id] : id;
    canonical.add(target);
    ids.add(target);
  }
  for (const [alias, target] of Object.entries(aliases)) if (canonical.has(target)) ids.add(alias);
  return ids;
}

async function keepSupporting(body: any, t: Timing, pids?: string[]): Promise<void> {
  try {
    let selected: any[] = await timed(t, "support", async () => selectSupporting(await loadSupportingCandidates(db)));
    if (pids) {
      const ids = supportingIds(pids);
      selected = selected.filter((r) => ids.has(r.politician_id));
    }
    supportingBodies.set(body, selected);
  } catch (e: any) {
    supportingFailed.add(body);
    console.log("stated-positions: supporting evidence skipped " + String(e?.message || e));
  }
}
// Netlify Blobs getStore() is site-wide. Keep each deployment's built copy,
// memory copy and rebuild lock separate: a preview has its own database branch,
// and every deployment can apply new migrations. Tests and local runs use the
// original keys.
const requestScope = new AsyncLocalStorage<string>();
const memos = new Map<string, Snapshot>();
const rebuilds = new Map<string, Promise<void>>();

function snapshotScope(url: URL, context?: Context): string {
  const deploy = context?.deploy;
  const host = url.hostname.toLowerCase();
  const clean = (v: string) => v.replace(/[^a-zA-Z0-9.-]/g, "_");
  if (deploy?.id) return clean(deploy.context || "deploy") + "/" + clean(deploy.id);
  if (deploy?.context && deploy.context !== "production") return "preview/" + clean(host);
  if (!deploy?.context && /--politidex-org\.netlify\.app$/.test(host)) return "preview/" + clean(host);
  return "";
}
function scopedKey(key: string): string {
  const scope = requestScope.getStore() || "";
  return scope ? scope + "/" + key : key;
}
function scopeId(): string { return requestScope.getStore() || ""; }

function snapshotStore() {
  return getStore({ name: SNAPSHOT_STORE_NAME, consistency: "strong" });
}

/** Build the full gated body from the database. Throws on a database failure. */
async function buildFullBody(t: Timing): Promise<any> {
  const rows = await timed(t, "db", () => db.select().from(pdxStatedPositions).where(eq(pdxStatedPositions.status, "active")));
  const flags = loadReviewFlags(reviewFile);
  const hiddenKey = (k: string) => reviewFor({}, k, flags)?.status === "hidden";
  // A card needs accepted evidence behind it. If the check itself fails (Blobs
  // down) the cards are served as they were; only a database failure is a 503.
  const unbacked = await unbackedFor(rows, flags, t).catch((e: any) => { console.log(`stated-positions: evidence check skipped ${e?.message || e}`); return null; });
  const s = Date.now();
  const body = cardsBody(rows, ISSUE_TOPIC_LABELS, { hiddenKey, unbacked });
  // Extra verbatim quotes registered for live-only cards (sidecar, zero migrations).
  // Appends to text/sources only; primary source, direction and keys are untouched.
  const withExtras = applyLiveStanceExtraQuotes(body);
  await keepSupporting(withExtras, t);
  t.build = (t.build || 0) + (Date.now() - s);
  return withExtras;
}

async function rebuildAndStore(t: Timing): Promise<any> {
  const body = await buildFullBody(t);
  const snap: Snapshot = { at: supportingFailed.has(body) ? Date.now() - SNAPSHOT_FRESH_MS : Date.now(), body, supporting: supportingBodies.get(body) || [] };
  memos.set(scopeId(), snap);
  try {
    await timed(t, "snap", () => snapshotStore().setJSON(scopedKey(SNAPSHOT_KEY), snap));
  } catch (e: any) {
    console.log(`stated-positions: built copy not stored ${e?.message || e}`);
  }
  return body;
}

async function readSnapshot(t: Timing): Promise<Snapshot | null> {
  let memo = memos.get(scopeId()) || null;
  if (memo && Date.now() - memo.at < SNAPSHOT_FRESH_MS) return memo;
  try {
    const snap = await timed(t, "blob", () => snapshotStore().get(scopedKey(SNAPSHOT_KEY), { type: "json" })) as Snapshot | null;
    if (snap && snap.body && typeof snap.at === "number") {
      if (!memo || snap.at > memo.at) {
        memo = snap;
        memos.set(scopeId(), snap);
        supportingBodies.set(snap.body, snap.supporting || []);
      }
      return memo;
    }
  } catch (e: any) {
    console.log(`stated-positions: built copy unreadable ${e?.message || e}`);
  }
  return memo;
}

// Refresh the built copy in the background, at most one rebuild per lock window
// across instances (a lock blob), so a burst of stale reads starts one rebuild.
function scheduleRebuild(context: Context | undefined, t: Timing) {
  const id = scopeId();
  if (rebuilds.has(id)) return;
  const task = (async () => {
    try {
      const store = snapshotStore();
      const lock = await store.get(scopedKey("rebuild-lock"), { type: "json" }) as { at: number } | null;
      if (lock && Date.now() - lock.at < REBUILD_LOCK_MS) return;
      await store.setJSON(scopedKey("rebuild-lock"), { at: Date.now() });
      await rebuildAndStore({});
    } catch (e: any) {
      console.log(`stated-positions: background rebuild failed ${e?.message || e}`);
    } finally {
      rebuilds.delete(id);
    }
  })();
  rebuilds.set(id, task);
  if (context && typeof context.waitUntil === "function") context.waitUntil(task);
}

/** The gated cards for the requested politicians only, built from their own rows. */
async function buildPidBody(pids: string[], t: Timing): Promise<any> {
  const rows = await timed(t, "db", () => db.select().from(pdxStatedPositions).where(inArray(pdxStatedPositions.politicianId, pids)));
  const active = rows.filter((r: any) => r.status === "active");
  const flags = loadReviewFlags(reviewFile);
  const hiddenKey = (k: string) => reviewFor({}, k, flags)?.status === "hidden";
  // Same gate as the full body: unbackedRows judges each row on its own evidence.
  const unbacked = await unbackedFor(active, flags, t).catch((e: any) => { console.log(`stated-positions: evidence check skipped ${e?.message || e}`); return null; });
  const s = Date.now();
  const out = applyLiveStanceExtraQuotes(cardsBody(active, ISSUE_TOPIC_LABELS, { hiddenKey, unbacked }));
  await keepSupporting(out, t, pids);
  t.build = (t.build || 0) + (Date.now() - s);
  return out;
}

function slicePids(body: any, pids: string[]): any {
  const cards: Record<string, any> = {};
  let count = 0;
  for (const pid of pids) {
    const arr = body?.cards?.[pid];
    if (!Array.isArray(arr) || cards[pid]) continue;
    cards[pid] = arr;
    count += arr.length;
  }
  return { cards, count, version: body?.version };
}

function parsePids(url: URL): string[] | null {
  if (!url.searchParams.has("pid")) return null;
  const ids = url.searchParams.getAll("pid").flatMap((v) => String(v).split(",")).map((s) => s.trim()).filter((s) => /^[A-Za-z0-9_.\-]{1,120}$/.test(s));
  return [...new Set(ids)].slice(0, 20);
}

function timingHeader(t: Timing, src: string): string {
  return [`src;desc="${src}"`, ...Object.entries(t).map(([k, v]) => `${k};dur=${v}`)].join(", ");
}

export default async (req: Request, context?: Context): Promise<Response> => {
  return requestScope.run(snapshotScope(new URL(req.url), context), () => handle(req, context));
};

async function handle(req: Request, context?: Context): Promise<Response> {
  if (req.method !== "GET") return new Response("Method not allowed", { status: 405 });
  const url = new URL(req.url);
  const keysView = url.searchParams.get("view") === "keys";
  const t: Timing = {};
  try {
    const limited = await limitPublicRead(req);
    if (limited) return limited;
    const pids = parsePids(url);
    let full: any = null;
    let src = "snapshot";
    const snap = await readSnapshot(t);
    if (snap && Date.now() - snap.at < SNAPSHOT_MAX_AGE_MS) {
      full = snap.body;
      if (Date.now() - snap.at >= SNAPSHOT_FRESH_MS) { src = "snapshot-stale"; scheduleRebuild(context, t); }
    }
    let out: any;
    if (full) {
      out = pids ? slicePids(full, pids) : full;
    } else if (pids && pids.length) {
      // No usable copy: answer this person from their own rows, and build the
      // full copy in the background for everyone else.
      src = "pid-build";
      out = await buildPidBody(pids, t);
      scheduleRebuild(context, t);
    } else {
      src = "build";
      full = await rebuildAndStore(t);
      out = full;
    }
    if (pids && !pids.length) out = { cards: {}, count: 0, version: out?.version };
    // ?pipeline=pipeline_two: only the cards Pipeline Two published (from main).
    // Pipeline Two cards carry pipelineLabel on the served card, so the filter
    // applies to the built copy the same way it applied to the rows.
    const supporting = supportingBodies.get(full || out) || [];
    const pipelineFilter = url.searchParams.get("pipeline");
    if (pipelineFilter) {
      const cards: Record<string, any> = {};
      let count = 0;
      for (const [pid, arr] of Object.entries((out && out.cards) || {})) {
        const kept = (Array.isArray(arr) ? arr : []).filter((c: any) => ((c && c.pipelineLabel) ?? null) === pipelineFilter);
        if (kept.length) { cards[pid] = kept; count += kept.length; }
      }
      out = { ...out, cards, count };
    }
    if (!keysView && (!pipelineFilter || pipelineFilter === "pipeline_two") && supporting.length) {
      try {
        const ids = pids ? supportingIds(pids) : null;
        const selected = ids ? supporting.filter((r) => ids.has(r.politician_id)) : supporting;
        if (pids || pipelineFilter) out = applySupportingEvidence(out, selected);
        else {
          if (!enrichedBodies.has(out)) enrichedBodies.set(out, applySupportingEvidence(out, selected));
          out = enrichedBodies.get(out);
        }
      } catch (e: any) {
        console.log("stated-positions: supporting evidence skipped " + String(e?.message || e));
      }
    }
    if (keysView) out = keysBody(out);
    const s = Date.now();
    const res = Response.json(out, { headers: publicCdnHeaders({ status: 200, body: out, cacheControl: "public, max-age=300", varyQuery: true }) });
    t.json = Date.now() - s;
    res.headers.set("server-timing", timingHeader(t, src));
    console.log(`stated-positions: ${src} ${JSON.stringify(t)}`);
    return res;
  } catch (e: any) {
    console.log(`stated-positions: ERROR ${e?.message || e}`);
    const empty = keysView ? { keys: {}, count: 0 } : { cards: {}, count: 0 };
    return Response.json({ ...empty, error: "unavailable" }, { status: 503, headers: publicCdnHeaders({ status: 503, body: { error: "unavailable" }, cacheControl: "no-store" }) });
  }
}

export const config: Config = {
  path: "/api/stated-positions",
  method: ["GET"],
};
