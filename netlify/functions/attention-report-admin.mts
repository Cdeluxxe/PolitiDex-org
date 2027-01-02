// GET /api/admin/attention-report — read-only report of /admin's items needing
// attention. ?format=json (default) or ?format=md; ?limit=1..500&offset=0 pages
// the pending Pipeline Two review items.
// Auth: the existing curator login, or Authorization: Bearer <COMPASS_FRICTION_READ_TOKEN>.
import type { Config, Context } from "@netlify/functions";
import { requireAdmin } from "../lib/admin-auth.mjs";
import { hasReadOnlyToken } from "./admin-compass-friction-gaps.mts";
import { buildAttentionReport, renderMarkdown, type Page } from "../lib/attention-report.mts";
import { dashboardCache } from "../lib/admin-dashboard-cache.mjs";

const BASE_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Robots-Tag": "noindex, nofollow",
  "X-Content-Type-Options": "nosniff",
};
const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...BASE_HEADERS, "Content-Type": "application/json; charset=utf-8", ...extra },
  });

const WINDOW_MS = 60_000;
const PER_IP_MAX = 60;
const AUTHENTICATED_MAX = 30;
type Bucket = { count: number; resetAt: number };

export function createRateLimiter() {
  const buckets = new Map<string, Bucket>();
  return (key: string, max: number, now: number) => {
    if (buckets.size > 5000) {
      for (const [k, b] of buckets) if (now >= b.resetAt) buckets.delete(k);
    }
    let b = buckets.get(key);
    if (!b || now >= b.resetAt) {
      b = { count: 0, resetAt: now + WINDOW_MS };
      buckets.set(key, b);
    }
    b.count++;
    return { ok: b.count <= max, retryAfter: Math.max(1, Math.ceil((b.resetAt - now) / 1000)) };
  };
}
const defaultLimiter = createRateLimiter();

export type Deps = {
  auth?: any;
  env?: Record<string, string | undefined>;
  sources?: Record<string, any>;
  timeoutMs?: number;
  now?: () => Date;
  limiter?: ReturnType<typeof createRateLimiter>;
};

function integer(raw: string | null, fallback: number, min: number, max: number): number | null {
  if (raw == null) return fallback;
  if (!/^\d+$/.test(raw)) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= min && n <= max ? n : null;
}

export async function handle(req: Request, deps: Deps = {}, context?: { ip?: string }): Promise<Response> {
  const env = deps.env ?? process.env;
  const limiter = deps.limiter ?? defaultLimiter;
  const now = (deps.now ?? (() => new Date()))().getTime();
  const ip = context?.ip || req.headers.get("x-nf-client-connection-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  const limited = (retryAfter: number) =>
    json(429, { error: "too many reports, try again later" }, { "Retry-After": String(retryAfter) });

  const perIp = limiter("ip:" + ip, PER_IP_MAX, now);
  if (!perIp.ok) return limited(perIp.retryAfter);

  // Only the Authorization header is accepted here. The existing Compass check
  // compares SHA-256 digests in constant time and disables short or unset tokens.
  const authHeader = req.headers.get("authorization") || "";
  const readOnly = req.method === "GET" && hasReadOnlyToken(
    new Request(req.url, { method: "GET", headers: authHeader ? { authorization: authHeader } : {} }),
    env,
  );
  let identity = "ops-reader";
  if (!readOnly) {
    const who = await requireAdmin(req, deps.auth);
    if (!who.ok) {
      return json(who.status, { error: who.status === 401 ? "sign in required" : "not the curator account" });
    }
    identity = "curator";
  }

  if (req.method !== "GET") return json(405, { error: "method not allowed" }, { Allow: "GET" });

  const userLimit = limiter("auth:" + identity, AUTHENTICATED_MAX, now);
  if (!userLimit.ok) return limited(userLimit.retryAfter);

  const q = new URL(req.url).searchParams;
  const format = q.get("format") || "json";
  if (format !== "json" && format !== "md") return json(400, { error: "format must be json or md" });
  const limit = integer(q.get("limit"), 100, 1, 500);
  const offset = integer(q.get("offset"), 0, 0, 1_000_000);
  if (limit == null) return json(400, { error: "limit must be an integer from 1 to 500" });
  if (offset == null) return json(400, { error: "offset must be an integer from 0 to 1000000" });
  const page: Page = { limit, offset };

  const report = await buildAttentionReport(page, {
    sources: deps.sources, timeoutMs: deps.timeoutMs, now: deps.now,
    summaryCache: () => dashboardCache(req, context, [], { readOnly: true }),
  });
  const queue = report.pipeline_two;
  const headers: Record<string, string> = {
    "X-Report-Alerts": String(report.alerts.length),
    "X-Report-Pending": queue ? String(queue.pending_total) : "unavailable",
    "X-Report-Returned": String(queue?.returned ?? 0),
  };
  if (queue?.next_offset != null) headers["X-Report-Next-Offset"] = String(queue.next_offset);

  if (format === "md") {
    return new Response(renderMarkdown(report), {
      status: 200,
      headers: { ...BASE_HEADERS, ...headers, "Content-Type": "text/markdown; charset=utf-8" },
    });
  }
  return json(200, report, headers);
}

export default (req: Request, context: Context) => handle(req, {}, context);

export const config: Config = {
  path: "/api/admin/attention-report",
};
