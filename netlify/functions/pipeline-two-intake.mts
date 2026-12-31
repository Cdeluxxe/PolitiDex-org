// ─────────────────────────────────────────────────────────────────────────────
// POST /api/pipeline-two/intake — Pipeline Two intake for the drip routines
// ─────────────────────────────────────────────────────────────────────────────
// Body: a staging file ({ cards: [...] }), { cards: [...], lane?, batch? } or an
// array of cards. ?dryRun=1 evaluates and answers without writing.
// ?retryReview=1 reevaluates submitted cards that are still pending only because
// earlier Pipeline Two intake held the same person and issue, or were rejected
// only because their quote or speaker could not be verified.
//
// AUTH: Authorization: Bearer <PIPELINE_TWO_INTAKE_TOKEN>. When the env var is
// unset the endpoint is DISABLED (503), never open. A wrong or missing token is
// 401.
//
// Every card is tagged pipeline_two plus its source lane and run through the
// hard gates (netlify/lib/pipeline-two-gates.mjs). Outcomes are recorded in
// pdx_pipeline_two_intake; high-confidence cards are published into
// pdx_stated_positions with pipeline_label = 'pipeline_two'. Writes land on the
// database branch of the deploy that serves the request, so a Deploy Preview
// writes only its own branch.
import type { Config } from "@netlify/functions";
import { timingSafeEqual } from "node:crypto";
import { db } from "../../db/index.js";
import { runIntake } from "../lib/pipeline-two-intake-core.mjs";
import { loadExisting, dbStore } from "../lib/pipeline-two-db.mjs";
import { persistLegacyCuratedConflicts } from "../lib/pipeline-two-conflicts.mjs";
import { getStore } from "@netlify/blobs";
import { LOCKER_STORE_NAME } from "../lib/evidence-locker-core.mjs";
import { backfillConflictDates, storeWithConflictDates, fillConflictDates } from "../lib/pipeline-two-conflict-dates.mjs";
import { sql } from "drizzle-orm";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export function checkToken(req: Request, env: Record<string, string | undefined> = process.env) {
  const want = env.PIPELINE_TWO_INTAKE_TOKEN;
  if (!want) return { ok: false, status: 503, error: "Pipeline Two intake disabled: PIPELINE_TWO_INTAKE_TOKEN not configured" };
  const h = req.headers.get("authorization") || "";
  const got = h.startsWith("Bearer ") ? h.slice(7).trim() : (req.headers.get("x-pipeline-two-token") || "").trim();
  const a = Buffer.from(got), b = Buffer.from(want);
  if (!got || a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, status: 401, error: "unauthorized" };
  return { ok: true };
}

export default async (req: Request) => {
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  const auth = checkToken(req);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "body must be JSON" }, 400); }
  const url = new URL(req.url);
  const dryRun = url.searchParams.get("dryRun") === "1" || body?.dryRun === true;
  const retryReview = url.searchParams.get("retryReview") === "1";
  const cards = Array.isArray(body) ? body : body?.cards;
  if (!Array.isArray(cards)) return json({ error: "expected { cards: [...] } or a staging file" }, 400);
  if (cards.length > 400) return json({ error: "at most 400 cards per request" }, 413);
  try {
    const existing: any = dryRun ? { existingRows: new Map(), intakeRows: new Map() } : await loadExisting(db);
    let liveDb = "live DB rows checked for duplicates";
    if (dryRun) {
      // Read-only: loadExisting only selects. Say so when it could not be read.
      try { Object.assign(existing, await loadExisting(db)); }
      catch (e: any) { liveDb = `live DB rows NOT checked: ${String(e?.cause?.message || e?.message || e).slice(0, 160)}`; }
    }
    if (!dryRun) {
      try { await persistLegacyCuratedConflicts(db); }
      catch (e: any) { console.log("pipeline-two: legacy conflict backfill skipped " + String(e?.message || e)); }
    }
    let cache = new Map<string, Promise<any>>();
    const readDoc = (key: string) => {
      if (!cache.has(key)) cache.set(key, (async () => await getStore(LOCKER_STORE_NAME).get(key, { type: "json" }))());
      return cache.get(key) as Promise<any>;
    };
    const fillDates = async () => {
      try { await backfillConflictDates(db, readDoc); }
      catch (e: any) { console.log("pipeline-two: conflict date backfill skipped " + String(e?.message || e)); }
    };
    if (!dryRun) await fillDates();
    let store: any = null;
    if (!dryRun) {
      store = storeWithConflictDates(db, dbStore(db), readDoc);
    }
    const out = await runIntake(body, { ...existing, dryRun, store, lane: body?.lane || null, retryReview });
    if (!dryRun) {
      for (const r of out.results as any[]) {
        if (r.conflict?.existing?.some((e: any) => e.kind === "pipeline" && !e.date)) {
          try {
            const filled = await fillConflictDates(db, { ...r.conflict, issueKey: r.issueKey }, readDoc);
            if (JSON.stringify(filled.existing) !== JSON.stringify(r.conflict.existing)) {
              await db.execute(sql`UPDATE pdx_pipeline_two_intake SET conflict = ${JSON.stringify(filled)}::jsonb, updated_at = now() WHERE card_hash = ${r.cardHash}`);
              r.conflict = filled;
            }
          } catch (e: any) { console.log("pipeline-two: conflict date update skipped " + String(e?.message || e)); }
        }
      }
    } else {
      for (const r of out.results as any[]) {
        if (r.conflict) r.conflict = await fillConflictDates(db, { ...r.conflict, issueKey: r.issueKey }, readDoc);
      }
    }
    return json({ ...out, liveDb });
  } catch (e: any) {
    return json({ error: "intake failed", detail: String(e?.cause?.message || e?.message || e).slice(0, 300) }, 500);
  }
};

export const config: Config = { path: "/api/pipeline-two/intake", method: ["POST"] };
