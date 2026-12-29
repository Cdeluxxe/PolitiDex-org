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
import { loadSupportingCandidates, selectSupporting, effectiveAdminRows } from "../lib/pipeline-two-supporting.mjs";
import { legacyCuratedConflicts } from "../lib/pipeline-two-conflicts.mjs";
import { fillConflictDates } from "../lib/pipeline-two-conflict-dates.mjs";
import { getStore } from "@netlify/blobs";
import { LOCKER_STORE_NAME } from "../lib/evidence-locker-core.mjs";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export default async (req: Request) => {
  const auth: any = await requireAdmin(req);
  if (!auth.ok) return json({ error: auth.status === 403 ? "forbidden" : "unauthorized" }, auth.status);
  try {
    if (req.method === "GET") {
      const q = new URL(req.url).searchParams;
      const decision = q.get("decision");
      const lane = q.get("lane"), pid = q.get("pid"), reviewStatus = q.get("review_status");
      const limit = Math.min(500, Number(q.get("limit")) || 200);
      const candidates = await loadSupportingCandidates(db);
      const selected = selectSupporting(candidates);
      let rows: any[];
      if (decision === "review" || decision === "attached") {
        // Older queued cards are classified at read time with the same rule.
        const both = [
          ...await listIntake(db, { decision: "review", lane, reviewStatus, pid, limit: 500 }),
          ...await listIntake(db, { decision: "attached", lane, reviewStatus: null, pid, limit: 500 }),
        ];
        rows = effectiveAdminRows(both, selected)
          .filter((r: any) => r.decision === decision && (!reviewStatus || r.review_status === reviewStatus))
          .sort((a: any, b: any) => Number(b.id) - Number(a.id)).slice(0, limit);
      } else {
        rows = effectiveAdminRows(await listIntake(db, { decision, lane, reviewStatus, pid, limit }), selected);
      }
      const counts: any[] = (await intakeCounts(db)).map((c: any) => ({ ...c }));
      const effective = effectiveAdminRows(candidates, selected);
      candidates.forEach((c: any, i: number) => {
        const e: any = effective[i];
        if (e.decision === c.decision) return;
        for (const [from, delta] of [[c, -1], [e, 1]] as const) {
          let found = counts.find((x) => x.decision === from.decision && x.review_status === from.review_status && x.source_lane === from.source_lane);
          if (!found) { found = { decision: from.decision, review_status: from.review_status, source_lane: from.source_lane, n: 0 }; counts.push(found); }
          found.n += delta;
        }
      });
      rows = rows.map((r: any) => (!r.conflict && legacyCuratedConflicts(r)) ? { ...r, conflict: legacyCuratedConflicts(r) } : r);
      const cache = new Map<string, Promise<any>>();
      const readDoc = (key: string) => {
        if (!cache.has(key)) cache.set(key, (async () => await getStore(LOCKER_STORE_NAME).get(key, { type: "json" }))());
        return cache.get(key) as Promise<any>;
      };
      const deadline = Date.now() + 5000;
      for (let n = 0; n < rows.length; n++) {
        const r = rows[n];
        if (Date.now() > deadline) break;
        if (r.conflict?.existing?.some((e: any) => e.kind === "pipeline" && !e.date)) {
          rows[n] = { ...r, conflict: await fillConflictDates(db, { ...r.conflict, issueKey: r.issue_key }, readDoc) };
        }
      }
      return json({ pipeline: "pipeline_two", counts: counts.filter((c) => c.n > 0), rows });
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
