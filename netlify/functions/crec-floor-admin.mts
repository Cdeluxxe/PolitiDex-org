// GET /api/admin/crec-floor — the latest Congressional Record floor-remarks pull,
// for the curator's /admin page. Gated by the existing curator login (Firebase
// ID token, verified server-side by requireAdmin). Read-only. Nothing public
// links to it.
import type { Config } from "@netlify/functions";
import { requireAdmin } from "../lib/admin-auth.mjs";
import { crecLatestPull } from "../lib/crec-floor-db.js";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default async (req: Request): Promise<Response> => {
  const who = await requireAdmin(req);
  if (!who.ok) return json(who.status, { error: who.status === 401 ? "sign in required" : "not the curator account" });
  try {
    return json(200, await crecLatestPull());
  } catch (e: any) {
    return json(500, { error: "floor remarks unavailable", detail: e?.message || String(e) });
  }
};

export const config: Config = {
  path: "/api/admin/crec-floor",
  method: ["GET"],
};
