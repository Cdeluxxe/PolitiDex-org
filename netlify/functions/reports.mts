// /api/reports — shared reporting for user-generated content.
//   POST /api/reports                    { kind, id, reason, note? }  (signed-in member)
//   GET  /api/reports                    open moderator queue          (moderator)
//   POST /api/reports/moderate           { kind, id, action: remove|resolve }
//   GET  /api/reports/hidden-chat        ids of hidden evidence-room chat messages

import type { Config } from "@netlify/functions";
import { verifyUser } from "../../db/firebase-auth.js";
import { hiddenIds, moderateReport, reportQueue, saveReport } from "../lib/ugc-reports.mjs";
import { checkLimits, clientIp, tooManyRequests } from "../lib/rate-limit.js";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export default async (req: Request): Promise<Response> => {
  const path = new URL(req.url).pathname.replace(/^\/api\/reports/, "").replace(/\/+$/, "");
  const method = req.method.toUpperCase();
  try {
    if (path === "/hidden-chat" && method === "GET") {
      return json({ ids: Array.from(await hiddenIds("chat_message")) });
    }
    const viewer = await verifyUser(req);
    if (!viewer || viewer.isAnonymous) return json({ error: "Sign in to do that." }, 401);
    if (method === "POST") {
      const decision = await checkLimits("reports:write", [
        { cls: "user", id: viewer.uid, limit: { max: 30, windowSeconds: 600 } },
        { cls: "ip", id: clientIp(req), limit: { max: 60, windowSeconds: 600 } },
      ]);
      if (!decision.ok) return tooManyRequests(decision.retryAfter);
    }
    const authorization = req.headers.get("authorization") || "";
    if (path === "" && method === "POST") {
      const res = await saveReport(viewer, await req.json().catch(() => ({})), authorization);
      return json(res.body, res.status);
    }
    if (path === "" && method === "GET") {
      if (!viewer.isModerator) return json({ error: "Not allowed." }, 403);
      return json({ reports: await reportQueue(authorization) });
    }
    if (path === "/moderate" && method === "POST") {
      if (!viewer.isModerator) return json({ error: "Not allowed." }, 403);
      const res = await moderateReport(await req.json().catch(() => ({})));
      return json(res.body, res.status);
    }
    return json({ error: "Not found." }, 404);
  } catch (e) {
    console.error("reports api error:", e);
    return json({ error: "Server error" }, 500);
  }
};

export const config: Config = {
  path: ["/api/reports", "/api/reports/*"],
};
