// ─────────────────────────────────────────────────────────────────────────────
// GET / DELETE /api/admin/compass-friction-gaps — Compass Friction & Gap summary
// ─────────────────────────────────────────────────────────────────────────────
// Curator-only (same Firebase curator auth as /api/admin/compass-gaps).
// GET  ?category=<category>&limit=<n>  -> totals plus top gaps by category and frequency
// DELETE ?key=<key>                   -> mark one logged gap resolved

import type { Config } from "@netlify/functions";
import { requireAdmin } from "../lib/admin-auth.mjs";
import {
  listFrictionGaps,
  resolveFrictionGap,
  FRICTION_CATEGORIES,
} from "../lib/compass-friction-gaps.mjs";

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
    const category = url.searchParams.get("category") || undefined;
    if (category && !(FRICTION_CATEGORIES as readonly string[]).includes(category)) {
      return json(400, { error: "unknown category", categories: FRICTION_CATEGORIES });
    }
    const limitRaw = url.searchParams.get("limit");
    const limit = limitRaw ? Number(limitRaw) : 25;
    const data = await listFrictionGaps({ ...storeOpt, category, limit });
    return json(200, { ok: true, categories: FRICTION_CATEGORIES, ...data });
  }

  if (req.method === "DELETE") {
    const key = url.searchParams.get("key") || "";
    if (!key) return json(400, { error: "missing key query parameter" });
    const res = await resolveFrictionGap(key, storeOpt);
    if (!res.ok) return json(res.reason === "invalid_key" ? 400 : 503, { error: res.reason });
    return json(200, { ok: true, resolved: res.key });
  }

  return json(405, { error: "method not allowed" });
}

export default async (req: Request) => handle(req);

export const config: Config = {
  path: "/api/admin/compass-friction-gaps",
  method: ["GET", "DELETE"],
};
