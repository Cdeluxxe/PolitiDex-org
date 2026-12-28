// ─────────────────────────────────────────────────────────────────────────────
// GET / DELETE /api/admin/compass-friction-gaps — Compass Friction & Gap summary
// ─────────────────────────────────────────────────────────────────────────────
// Curator-only (same Firebase curator auth as /api/admin/compass-gaps).
// GET also accepts a read-only bearer token (COMPASS_FRICTION_READ_TOKEN) so the
// weekly Compass Gap & Friction Review routine can read the queue headlessly.
// Send it as `Authorization: Bearer <token>` or `X-Compass-Read-Token: <token>`.
// The read-only token is ignored for every non-GET method, and it is disabled
// when the env var is unset or shorter than 24 characters.
// GET  ?category=<category>&limit=<n>  -> totals plus top gaps by category and frequency
// DELETE ?key=<key>                   -> mark one logged gap resolved

import crypto from "node:crypto";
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
  env?: Record<string, string | undefined>;
};

export const READ_TOKEN_MIN_LENGTH = 24;

const sha256 = (s: string) => crypto.createHash("sha256").update(s, "utf8").digest();

/** Constant-time equality over SHA-256 digests, so length never leaks or throws. */
function digestEqual(a: string, b: string): boolean {
  return crypto.timingSafeEqual(sha256(a), sha256(b));
}

/**
 * True only for a GET that presents the configured read-only token.
 * Never true for other methods, and never true when the env var is unset,
 * blank, or shorter than READ_TOKEN_MIN_LENGTH.
 */
export function hasReadOnlyToken(req: Request, env: Record<string, string | undefined> = process.env): boolean {
  if (req.method !== "GET") return false;
  const expected = String(env.COMPASS_FRICTION_READ_TOKEN ?? "").trim();
  if (expected.length < READ_TOKEN_MIN_LENGTH) return false;
  const candidates: string[] = [];
  const header = (req.headers.get("authorization") || "").trim();
  const m = header.match(/^Bearer\s+(.+)$/i);
  if (m) candidates.push(m[1].trim());
  const alt = (req.headers.get("x-compass-read-token") || "").trim();
  if (alt) candidates.push(alt);
  let matched = false;
  for (const c of candidates) {
    if (c && digestEqual(c, expected)) matched = true;
  }
  return matched;
}

export async function handle(req: Request, deps: Deps = {}): Promise<Response> {
  const readOnly = hasReadOnlyToken(req, deps.env ?? process.env);
  const who = readOnly ? { ok: true as const, status: 200 } : await requireAdmin(req, deps.auth);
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
