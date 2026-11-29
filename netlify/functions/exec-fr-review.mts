// ─────────────────────────────────────────────────────────────────────────────
// ✒️ Executive Enactment Record — review queue for Federal Register drafts
// ─────────────────────────────────────────────────────────────────────────────
// The ONLY path from a drafted register document into the live record.
//
// AUTH: same bearer gate as /api/vr-ingest — `Authorization: Bearer <VR_INGEST_TOKEN>`.
// Disabled (503) when the token is unset, never open.
//
//   GET  /api/exec-fr/drafts?status=proposed   drafts + their links (proposed | on_file | approved | rejected)
//   GET  /api/exec-fr/drafts/:id               one draft, including the raw register record
//   POST /api/exec-fr/drafts/:id/approve       write measure + issued position + standing rows
//        body (optional): { presidentId, note, measure: { shortTitle, summary } }
//   POST /api/exec-fr/drafts/:id/reject        body (optional): { note }
//   GET  /api/exec-fr/links                    revocation links awaiting review
//   POST /api/exec-fr/links/:id/apply          append the proposed rescinded/superseded row
//   POST /api/exec-fr/links/:id/dismiss
import type { Config } from "@netlify/functions";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { vrExecActionDrafts, vrExecActionLinks } from "../../db/schema.js";
import { applyLink, dismissLink, listDrafts, listPendingLinks, promoteDraft, rejectDraft } from "../lib/exec-fr-db.js";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function guard(req: Request): Response | null {
  const token = process.env.VR_INGEST_TOKEN;
  if (!token) return json({ error: "Review disabled: VR_INGEST_TOKEN not configured" }, 503);
  const m = (req.headers.get("authorization") || "").match(/^Bearer\s+(.+)$/i);
  if (!m || m[1] !== token) return json({ error: "Unauthorized" }, 401);
  return null;
}

const STATUSES = ["proposed", "on_file", "approved", "rejected"];

export default async (req: Request): Promise<Response> => {
  const denied = guard(req);
  if (denied) return denied;
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/exec-fr/, "").replace(/\/+$/, "");
  const method = req.method.toUpperCase();
  const body: any = method === "POST" ? await req.json().catch(() => ({})) : {};
  const reviewer = typeof body.reviewer === "string" && body.reviewer ? body.reviewer.slice(0, 80) : "curator";
  const result = (r: any) => (r.ok ? json(r) : json({ error: r.error }, r.status || 400));

  try {
    if (method === "GET" && path === "/drafts") {
      const status = STATUSES.includes(url.searchParams.get("status") || "") ? url.searchParams.get("status")! : "proposed";
      return json({ status, drafts: await listDrafts(status) });
    }
    let m = path.match(/^\/drafts\/(\d+)$/);
    if (method === "GET" && m) {
      const id = +m[1];
      const d = await db.select().from(vrExecActionDrafts).where(eq(vrExecActionDrafts.id, id)).limit(1);
      if (!d.length) return json({ error: "No such draft" }, 404);
      const links = await db.select().from(vrExecActionLinks).where(eq(vrExecActionLinks.draftId, id));
      return json({ draft: d[0], links });
    }
    m = path.match(/^\/drafts\/(\d+)\/(approve|reject)$/);
    if (method === "POST" && m) {
      return result(m[2] === "approve"
        ? await promoteDraft(+m[1], reviewer, body)
        : await rejectDraft(+m[1], reviewer, typeof body.note === "string" ? body.note : undefined));
    }
    if (method === "GET" && path === "/links") return json({ links: await listPendingLinks() });
    m = path.match(/^\/links\/(\d+)\/(apply|dismiss)$/);
    if (method === "POST" && m) {
      return result(m[2] === "apply" ? await applyLink(+m[1], reviewer) : await dismissLink(+m[1], reviewer));
    }
    return json({ error: "Not found" }, 404);
  } catch (e: any) {
    console.log(`exec-fr-review: ${e?.message || e}`);
    return json({ error: "Internal error" }, 500);
  }
};

export const config: Config = {
  path: ["/api/exec-fr", "/api/exec-fr/*"],
};
