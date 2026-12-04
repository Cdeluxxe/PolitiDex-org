// ─────────────────────────────────────────────────────────────────────────────
// Public read-API rate limits — policy only, no database in this file
// ─────────────────────────────────────────────────────────────────────────────
// The write limiter (rate-limit.ts / checkLimits) already meters anonymous
// POSTs. The public GET (and digest-build) surfaces did not, so a single IP
// could scrape voting records, stance cards, the Evidence Locker and the rest
// without pause. This module holds the ceilings and the allow/refuse decision
// for those reads, and imports nothing that talks to Postgres, so the suite can
// exercise the real policy with a fake counter.
//
// WHAT IS LIMITED
//
// One shared bucket across every wired public read (`public-read`), keyed by
// client IP, with two independent ceilings that both must pass:
//
//   · 120 requests in a 60-second window
//   · 5,000 requests in a 24-hour window
//
// A shared bucket is the point: 120 per endpoint would be a much higher cap
// than 120 per visitor. checkLimits is a fixed window and has no separate burst
// parameter; the usual fixed-window edge (up to 2× at a boundary) is the only
// burst that exists, and we do not add another.
//
// WHO IS EXEMPT
//
//   · A request that already carries a Netlify scheduled-function event header
//     (`x-nf-event` or `x-netlify-event`) — so a cron or build invoke is not
//     crowded out by visitor traffic on the same platform address.
//   · A request that passes the existing curator check (requireAdmin), injected
//     by the caller so this file never imports Firebase.
//
// An unidentifiable caller (no IP) is skipped inside checkLimits itself — the
// same rule the write limiter uses, so strangers are not lumped into one bucket.
//
// FAILURE
//
// The limiter fails open: if the counter throws, or the helper itself throws,
// the request is allowed. A rate limiter that 500s a person file because
// Postgres blipped is worse than a brief unmetered window.

export const READ_LIMIT_ENDPOINT = "public-read";

export const READ_LIMIT_MINUTE = { max: 120, windowSeconds: 60 };
export const READ_LIMIT_DAY = { max: 5000, windowSeconds: 86400 };

export const READ_LIMIT_ERROR = "Too many requests, try again in a minute";

// Honest copy when the remaining window is longer than a minute (the daily cap).
export function readLimitError(retryAfter) {
  const sec = Number(retryAfter) || 0;
  if (sec > 3600) return "Too many requests, try again later";
  if (sec > 60) return "Too many requests, try again in a few minutes";
  return READ_LIMIT_ERROR;
}

// HTML document routes must not be answered with a JSON body — that would
// render as a broken page at /changes and /committee/<code>.
export function wantsHtml(req) {
  let path = "";
  try { path = new URL(req.url, "http://local").pathname; } catch { path = ""; }
  if (path === "/changes") return true;
  if (path.startsWith("/api/committee-page") || path.startsWith("/committee")) return true;
  return false;
}

export function isInternalReadRequest(req) {
  const event = (req.headers.get("x-nf-event") || req.headers.get("x-netlify-event") || "").trim();
  return event.length > 0;
}

export function htmlTooManyRequests(retryAfter, error) {
  const msg = error || readLimitError(retryAfter);
  const safe = String(msg).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Try again shortly</title>
<body>
  <p>${safe}</p>
</body>
</html>`;
}

// Check (and consume) the public-read limits for one request.
//
// `deps.checkLimits`, `deps.clientIp` and `deps.tooManyRequests` are the same
// helpers the write routes use. `deps.isAdmin` is optional; when provided and
// it returns true, the limiter is skipped. The request passes when every
// injected dependency says so, or when a dependency throws (fail open).
export async function enforcePublicReadLimits(req, deps = {}) {
  const {
    checkLimits,
    clientIp,
    tooManyRequests,
    isAdmin,
    isInternal = isInternalReadRequest,
  } = deps;
  try {
    if (isInternal(req)) return null;
    if (typeof isAdmin === "function" && await isAdmin(req)) return null;
    const ip = typeof clientIp === "function" ? clientIp(req) : "";
    const decision = await checkLimits(READ_LIMIT_ENDPOINT, [
      { cls: "ip", id: ip, limit: READ_LIMIT_MINUTE },
      { cls: "ip-day", id: ip, limit: READ_LIMIT_DAY },
    ]);
    if (!decision || decision.ok) return null;
    const retryAfter = Math.max(1, Number(decision.retryAfter) || 1);
    const error = readLimitError(retryAfter);
    return tooManyRequests(retryAfter, { error, html: wantsHtml(req) });
  } catch {
    return null;
  }
}
