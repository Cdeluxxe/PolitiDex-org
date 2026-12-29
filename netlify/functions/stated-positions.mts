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

import type { Config } from "@netlify/functions";
import { eq } from "drizzle-orm";
import { getStore } from "@netlify/blobs";
import { db } from "../../db/index.js";
import { pdxStatedPositions } from "../../db/schema.js";
import { cardsBody, keysBody, unbackedRows, rowAtRisk, rowId } from "../lib/stated-positions-core.mjs";
import { ISSUE_TOPIC_LABELS } from "../lib/stance-topic-vocab.mjs";
import { applyLiveStanceExtraQuotes } from "../lib/live-stance-extra-quotes.mjs";
import { loadSupportingCandidates, selectSupporting, applySupportingEvidence } from "../lib/pipeline-two-supporting.mjs";
import { loadReviewFlags, reviewFor, LOCKER_STORE_NAME } from "../lib/evidence-locker-core.mjs";
import reviewFile from "../../db/evidence-locker-review.json" with { type: "json" };
import { limitPublicRead } from "../lib/rate-limit.js";
import { publicCdnHeaders } from "../lib/public-cdn-cache.mjs";

// The at-risk rows' verdict, kept for a few minutes on a warm instance (the
// response itself is cached 5 minutes at the edge). Keyed by what it was computed
// from, so a recompute that changes a row is re-checked at once.
const VERIFY_TTL_MS = 10 * 60 * 1000;
const VERIFY_BUDGET_MS = 8000;
let verified: { at: number; sig: string; set: Set<string> } | null = null;

async function unbackedFor(rows: any[], flags: any): Promise<Set<string>> {
  const sig = rows.filter((r) => r.status === "active" && (!(r.evidence || []).length || rowAtRisk(r))).map((r) => `${rowId(r)}:${(r.evidence || []).join(",")}`).sort().join(";");
  if (verified && verified.sig === sig && Date.now() - verified.at < VERIFY_TTL_MS) return verified.set;
  const store = getStore(LOCKER_STORE_NAME);
  const set = await unbackedRows(rows, { readDoc: (key: string) => store.get(key, { type: "json" }), flags, budgetMs: VERIFY_BUDGET_MS });
  verified = { at: Date.now(), sig, set };
  return set;
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== "GET") return new Response("Method not allowed", { status: 405 });
  try {
    const limited = await limitPublicRead(req);
    if (limited) return limited;
    const rows = await db.select().from(pdxStatedPositions).where(eq(pdxStatedPositions.status, "active"));
    const flags = loadReviewFlags(reviewFile);
    const hiddenKey = (k: string) => reviewFor({}, k, flags)?.status === "hidden";
    // A card needs accepted evidence behind it. If the check itself fails (Blobs
    // down) the cards are served as they were; only a database failure is a 503.
    const unbacked = await unbackedFor(rows, flags).catch((e: any) => { console.log(`stated-positions: evidence check skipped ${e?.message || e}`); return null; });
    // ?pipeline=pipeline_two — only the cards Pipeline Two published.
    const pipelineFilter = new URL(req.url).searchParams.get("pipeline");
    const scoped = pipelineFilter ? rows.filter((r: any) => (r.pipelineLabel ?? null) === pipelineFilter) : rows;
    const body = cardsBody(scoped, ISSUE_TOPIC_LABELS, { hiddenKey, unbacked });
    // Extra verbatim quotes registered for live-only cards (sidecar, zero migrations).
    // Appends to text/sources only; primary source, direction and keys are untouched.
    let withExtras: any = applyLiveStanceExtraQuotes(body);
    // Supporting Pipeline Two quotes: added to existing cards' sources only.
    const view = new URL(req.url).searchParams.get("view");
    if (view !== "keys" && (!pipelineFilter || pipelineFilter === "pipeline_two")) {
      try {
        withExtras = applySupportingEvidence(withExtras, selectSupporting(await loadSupportingCandidates(db)));
      } catch (e: any) {
        console.log("stated-positions: supporting evidence skipped " + String(e?.message || e));
      }
    }
    // ?view=keys — the same served set as issue keys only, for the edge (the
    // sitemap's floor merge and the person share preview / crawl block).
    const out = new URL(req.url).searchParams.get("view") === "keys" ? keysBody(withExtras) : withExtras;
    return Response.json(out, { headers: publicCdnHeaders({ status: 200, body: out, cacheControl: "public, max-age=300", varyQuery: true }) });
  } catch (e: any) {
    console.log(`stated-positions: ERROR ${e?.message || e}`);
    const empty = new URL(req.url).searchParams.get("view") === "keys" ? { keys: {}, count: 0 } : { cards: {}, count: 0 };
    return Response.json({ ...empty, error: "unavailable" }, { status: 503, headers: publicCdnHeaders({ status: 503, body: { error: "unavailable" }, cacheControl: "no-store" }) });
  }
};

export const config: Config = {
  path: "/api/stated-positions",
  method: ["GET"],
};
