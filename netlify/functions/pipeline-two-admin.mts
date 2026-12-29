// GET  /api/admin/pipeline-two — Pipeline Two intake log and review queue for /admin.
//      ?decision=review|published|rejected|duplicate  ?lane=govinfo_hearing|youtube|x|speech
//      ?review_status=pending|approved|rejected  ?pid=<politician id>
//      Everything is filtered to pipeline_label = 'pipeline_two'.
// POST /api/admin/pipeline-two — curator decision on a review-queue card:
//      { id, action: "approve" | "reject", note? }
//      Approve publishes the card (never over an existing row, never against a
//      locked ground-truth stance). Reject closes it.
// Gated by the existing curator login (Firebase ID token, requireAdmin).
import type { Config } from "@netlify/functions";
import { requireAdmin } from "../lib/admin-auth.mjs";
import { db } from "../../db/index.js";
import { listIntake, intakeCounts, reviewIntake } from "../lib/pipeline-two-db.mjs";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export default async (req: Request) => {
  const auth: any = await requireAdmin(req);
  if (!auth.ok) return json({ error: auth.status === 403 ? "forbidden" : "unauthorized" }, auth.status);
  try {
    if (req.method === "GET") {
      const q = new URL(req.url).searchParams;
      const rows = await listIntake(db, {
        decision: q.get("decision"), lane: q.get("lane"), reviewStatus: q.get("review_status"), pid: q.get("pid"),
        limit: Math.min(500, Number(q.get("limit")) || 200),
      });
      return json({ pipeline: "pipeline_two", counts: await intakeCounts(db), rows });
    }
    if (req.method === "POST") {
      const body: any = await req.json().catch(() => ({}));
      const id = Number(body?.id);
      if (!Number.isInteger(id) || id <= 0) return json({ error: "id required" }, 400);
      const out: any = await reviewIntake(db, { id, action: String(body?.action || ""), note: body?.note ? String(body.note).slice(0, 500) : null, by: auth.email || null });
      return json(out, out.ok ? 200 : out.status || 400);
    }
    return json({ error: "method not allowed" }, 405);
  } catch (e: any) {
    return json({ error: "unavailable", detail: String(e?.cause?.message || e?.message || e).slice(0, 300) }, 503);
  }
};

export const config: Config = { path: "/api/admin/pipeline-two", method: ["GET", "POST"] };
