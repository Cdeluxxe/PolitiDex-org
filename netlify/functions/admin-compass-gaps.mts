// ─────────────────────────────────────────────────────────────────────────────
// GET / DELETE / POST /api/admin/compass-gaps — Ranked Compass Demand Gaps
// ─────────────────────────────────────────────────────────────────────────────
// Curator-only admin endpoint gated by the exact existing Firebase curator auth
// (netlify/lib/admin-auth.mjs -> requireAdmin). Reads anonymized demand-gap
// counters from Netlify Blobs ("compass-demand-gaps") and lets the curator
// filter by kind/topic/branch or resolve/reset addressed gaps.

import type { Config } from "@netlify/functions";
import { requireAdmin } from "../lib/admin-auth.mjs";
import {
  listDemandGaps,
  resolveDemandGap,
  resetDemandGaps,
} from "../lib/compass-demand-gaps.mjs";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

export type Deps = {
  auth?: any;
  store?: any;
};

export async function handle(req: Request, deps: Deps = {}): Promise<Response> {
  const who = await requireAdmin(req, deps.auth);
  if (!who.ok) {
    return json(who.status, {
      error: who.status === 401 ? "sign in required" : "not the curator account",
    });
  }

  const url = new URL(req.url);
  const storeOpt = deps.store !== undefined ? { store: deps.store } : {};

  if (req.method === "GET") {
    const kind = url.searchParams.get("kind") || undefined;
    const topic = url.searchParams.get("topic") || undefined;
    const branch = url.searchParams.get("branch") || undefined;
    const limitRaw = url.searchParams.get("limit");
    const limit = limitRaw ? Number(limitRaw) : 100;
    const data = await listDemandGaps({ ...storeOpt, kind, topic, branch, limit });
    return json(200, {
      ok: true,
      ...data,
    });
  }

  if (req.method === "DELETE") {
    const key = url.searchParams.get("key") || "";
    if (!key) {
      return json(400, { error: "missing key query parameter" });
    }
    const res = await resolveDemandGap(key, storeOpt);
    if (!res.ok) {
      return json(res.reason === "invalid_key" ? 400 : 503, { error: res.reason });
    }
    return json(200, { ok: true, resolved: res.key });
  }

  if (req.method === "POST") {
    let body: any = null;
    try {
      body = await req.json();
    } catch {
      return json(400, { error: "invalid JSON body" });
    }
    const action = String(body?.action || "");
    if (action === "resolve") {
      const res = await resolveDemandGap(String(body?.key || ""), storeOpt);
      if (!res.ok) {
        return json(res.reason === "invalid_key" ? 400 : 503, { error: res.reason });
      }
      return json(200, { ok: true, resolved: res.key });
    }
    if (action === "reset") {
      const res = await resetDemandGaps(storeOpt);
      if (!res.ok) {
        return json(503, { error: res.reason });
      }
      return json(200, { ok: true, deleted: res.deleted });
    }
    return json(400, { error: "unsupported action" });
  }

  return json(405, { error: "method not allowed" });
}

export default async (req: Request) => handle(req);

export const config: Config = {
  path: "/api/admin/compass-gaps",
  method: ["GET", "POST", "DELETE"],
};
