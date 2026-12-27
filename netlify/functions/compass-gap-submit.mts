// ─────────────────────────────────────────────────────────────────────────────
// POST /api/compass-gap-submit — public Compass gap / idea / error reports
// ─────────────────────────────────────────────────────────────────────────────
// Visitors can flag a gap, an idea, an error, or "didn't answer my question"
// from the expanded Compass overlay. Reports are sanitized down to a short
// label, a site page path, an allowlisted source URL, and a submitted_* reason,
// then counted in the same compass-friction-gaps Blobs store under the
// user_submitted category.
//
// Privacy: raw message text, emails, phones, handles, IPs, cookies, and user
// ids are never stored. The client IP is used only as an in-memory rate-limit
// input for this instance and is never written to Blobs.
//
// This endpoint never mutates live politician, stance, bill, or issue data.
// It only increments an aggregate counter for curator review.

import type { Config } from "@netlify/functions";
import {
  buildUserSubmission,
  recordFrictionEvent,
} from "../lib/compass-friction-gaps.mjs";

const MAX_BODY_BYTES = 2048;
const PER_IP_MAX = 6;
const PER_IP_WINDOW_MS = 10 * 60 * 1000;
const GLOBAL_MAX = 120;
const GLOBAL_WINDOW_MS = 60 * 1000;

type Bucket = { count: number; resetAt: number };

const ipBuckets = new Map<string, Bucket>();
let globalBucket: Bucket = { count: 0, resetAt: 0 };

const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extra,
    },
  });

function clientIp(req: Request): string {
  const direct = req.headers.get("x-nf-client-connection-ip");
  if (direct) return direct.trim();
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return "";
}

function bump(bucket: Bucket, now: number, windowMs: number, max: number): { allowed: boolean; retryAfter: number } {
  if (now >= bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + windowMs;
  }
  bucket.count += 1;
  const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
  return { allowed: bucket.count <= max, retryAfter };
}

export function resetSubmitRateLimits() {
  ipBuckets.clear();
  globalBucket = { count: 0, resetAt: 0 };
}

function takeRateLimit(req: Request, now: number) {
  const global = bump(globalBucket, now, GLOBAL_WINDOW_MS, GLOBAL_MAX);
  const ip = clientIp(req);
  let perIp = { allowed: true, retryAfter: 1 };
  if (ip) {
    let bucket = ipBuckets.get(ip);
    if (!bucket) {
      bucket = { count: 0, resetAt: 0 };
      ipBuckets.set(ip, bucket);
    }
    perIp = bump(bucket, now, PER_IP_WINDOW_MS, PER_IP_MAX);
    if (ipBuckets.size > 5000) {
      for (const [k, b] of ipBuckets) {
        if (now >= b.resetAt) ipBuckets.delete(k);
      }
    }
  }
  if (!global.allowed || !perIp.allowed) {
    return { ok: false, retryAfter: Math.max(global.retryAfter, perIp.retryAfter) };
  }
  return { ok: true, retryAfter: 1 };
}

export type Deps = {
  store?: any;
  now?: number;
  rateLimit?: (req: Request) => { ok: boolean; retryAfter: number } | Promise<{ ok: boolean; retryAfter: number }>;
};

export async function handle(req: Request, deps: Deps = {}): Promise<Response> {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  }
  if (req.method !== "POST") return json(405, { ok: false, error: "method not allowed" });

  const now = typeof deps.now === "number" ? deps.now : Date.now();
  try {
    const decision = deps.rateLimit ? await deps.rateLimit(req) : takeRateLimit(req, now);
    if (!decision.ok) {
      return json(429, { ok: false, error: "too many reports, try again later" }, {
        "Retry-After": String(decision.retryAfter || 60),
      });
    }
  } catch {
    // Limiter failure must not block a real report, and must not throw.
  }

  const len = Number(req.headers.get("content-length") || "0");
  if (Number.isFinite(len) && len > MAX_BODY_BYTES) {
    return json(413, { ok: false, error: "report too large" });
  }

  let rawText = "";
  try {
    rawText = await req.text();
  } catch {
    return json(400, { ok: false, error: "invalid body" });
  }
  if (rawText.length > MAX_BODY_BYTES) return json(413, { ok: false, error: "report too large" });

  let body: unknown;
  try {
    body = rawText ? JSON.parse(rawText) : null;
  } catch {
    return json(400, { ok: false, error: "invalid json" });
  }

  const built = buildUserSubmission(body);
  if (built && (built as any).honeypot) {
    // Pretend success so bots learn nothing, and store nothing.
    return json(200, { ok: true, recorded: false });
  }
  if (!built) return json(400, { ok: false, error: "a short label and a report type are required" });

  const storeOpt = deps.store !== undefined ? { store: deps.store } : {};
  try {
    const saved = await recordFrictionEvent(built, storeOpt);
    if (!saved || !saved.recorded) {
      return json(202, { ok: true, recorded: false });
    }
    return json(200, { ok: true, recorded: true });
  } catch {
    return json(202, { ok: true, recorded: false });
  }
}

export default async (req: Request) => handle(req);

export const config: Config = {
  path: "/api/compass-gap-submit",
  method: ["POST", "OPTIONS"],
};
