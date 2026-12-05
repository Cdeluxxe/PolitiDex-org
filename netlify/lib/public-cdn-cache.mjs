// ─────────────────────────────────────────────────────────────────────────────
// public-cdn-cache.mjs — CDN cache headers for anonymous public GET responses
// ─────────────────────────────────────────────────────────────────────────────
// Adds Netlify-CDN-Cache-Control (and Netlify-Vary when the body depends on
// the query string) so repeat visitors are served from the CDN instead of
// waking the database. Browser Cache-Control values are passed through as
// they already were, except for responses that must never be cached:
//   · 5xx, 429, 405
//   · a body that mentions usage_exceeded
//   · an existing Cache-Control of no-store (redirects, unknown mapping packs)
// Those get no-store on both the browser and the CDN.
//
// Only 200 and 304 success responses are stored at the CDN. 4xx keep their
// existing browser Cache-Control and get no CDN store.

export const CDN_DEFAULT = "public, durable, s-maxage=300, stale-while-revalidate=3600";
/** Committee pages are built from committed files and change only on deploy. */
export const CDN_COMMITTEE = "public, s-maxage=3600, stale-while-revalidate=86400";
/** A short CDN life for a 200 that already carries a short browser max-age (partial feeds). */
export const CDN_SHORT = "public, durable, s-maxage=60, stale-while-revalidate=300";

export function looksLikeUsageExceeded(body) {
  if (body == null) return false;
  const s = typeof body === "string" ? body : (typeof body === "object" ? JSON.stringify(body) : String(body));
  return /usage_exceeded/i.test(s);
}

export function isUncacheableStatus(status) {
  const n = Number(status);
  return n >= 500 || n === 429 || n === 405;
}

/**
 * Headers to merge onto a public GET response.
 * `cacheControl` is the existing browser Cache-Control value.
 */
export function publicCdnHeaders({
  status = 200,
  body = null,
  cacheControl = "public, max-age=300",
  cdn = CDN_DEFAULT,
  varyQuery = false,
} = {}) {
  const cc = String(cacheControl || "");
  const uncacheable = isUncacheableStatus(status) || looksLikeUsageExceeded(body) || /(?:^|,)\s*no-store\b/i.test(cc);
  if (uncacheable) {
    return {
      "cache-control": "no-store",
      "netlify-cdn-cache-control": "no-store",
    };
  }
  const headers = { "cache-control": cc };
  if (status === 200 || status === 304) {
    headers["netlify-cdn-cache-control"] = cdn;
    if (varyQuery) headers["netlify-vary"] = "query";
  }
  return headers;
}
