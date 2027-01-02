// ─────────────────────────────────────────────────────────────────────────────
// /api/blocks — member blocking (UGC safety)
// ─────────────────────────────────────────────────────────────────────────────
//   GET    /api/blocks                 the signed-in member's blocked list
//   POST   /api/blocks                 { kind, id } block the author of that content
//   DELETE /api/blocks/:id             unblock one entry from the list
//
// kind is one of: community_post, community_comment, forum_thread, forum_reply,
// item_comment, district_post, voice_take, sunlight_comment. The server looks up
// the author itself, so no author id is ever sent to or trusted from the browser.

import type { Config } from "@netlify/functions";
import { verifyUser } from "../../db/firebase-auth.js";
import { BLOCK_KINDS, addBlock, listBlocks, removeBlock } from "../lib/user-blocks.mjs";
import { checkLimits, clientIp, tooManyRequests } from "../lib/rate-limit.js";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export default async (req: Request): Promise<Response> => {
  const viewer = await verifyUser(req);
  if (!viewer || viewer.isAnonymous) return json({ error: "Sign in to do that." }, 401);
  if (["POST", "DELETE"].includes(req.method.toUpperCase())) {
    const decision = await checkLimits("blocks:write", [
      { cls: "user", id: viewer.uid, limit: { max: 60, windowSeconds: 600 } },
      { cls: "ip", id: clientIp(req), limit: { max: 120, windowSeconds: 600 } },
    ]);
    if (!decision.ok) return tooManyRequests(decision.retryAfter);
  }
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/blocks/, "").replace(/\/+$/, "");
  const method = req.method.toUpperCase();

  try {
    if (path === "") {
      if (method === "GET") return json({ blocks: await listBlocks(viewer) });
      if (method === "POST") {
        const body: any = await req.json().catch(() => ({}));
        const kind = typeof body?.kind === "string" ? body.kind : "";
        if (!BLOCK_KINDS.has(kind)) return json({ error: "Unknown content type." }, 400);
        const res = await addBlock(viewer, kind, body?.id);
        return json(res.body, res.status);
      }
      return json({ error: "Method not allowed" }, 405);
    }
    const m = path.match(/^\/(\d+)$/);
    if (m && method === "DELETE") {
      const removed = await removeBlock(viewer, m[1]);
      return removed ? json({ unblocked: true }) : json({ error: "Not found." }, 404);
    }
    return json({ error: "Not found." }, 404);
  } catch (e: any) {
    console.error("blocks api error:", e);
    return json({ error: "Server error" }, 500);
  }
};

export const config: Config = {
  path: ["/api/blocks", "/api/blocks/*"],
};
