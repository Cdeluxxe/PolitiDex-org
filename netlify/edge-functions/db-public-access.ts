// /db/* public access gate.
//
// The db/ folder is the repo's build and server data folder. Netlify publishes
// the repo root, so until this gate every file in db/ was downloadable straight
// from https://politidex.fyi/db/<file>: vote seeds, roster seeds, raw-ingest
// batches, committee and cosponsorship sources, runbooks and the Drizzle schema.
//
// Only three files under db/ are fetched by the browser, all by the share-card
// renderer (share-record-image.js, loaded on the first share tap):
//   /db/bill-docs.json, /db/share-index.json, /db/bill-record.json
// Those pass through unchanged. Every other path under db/ gets a small 404.
//
// Netlify Functions and the other edge functions read db/ files from the bundle
// (JSON imports) or the filesystem, never over public HTTP, so nothing server
// side depends on these addresses.
//
// WHY AN EDGE FUNCTION AND NOT A REDIRECT. A netlify.toml redirect only shadows
// a static file when it is forced, and a forced rule cannot then fall through to
// the file for an allow-listed path. Static serving is also case-insensitive and
// accepts percent-encoded spellings (/DB/..., /%64b/..., /db%2F...), so the gate
// runs on every path and decides on a normalized pathname instead of trusting a
// path pattern. Requests outside db/ return context.next() untouched.
//
// scripts/test-db-public-access.mjs re-derives the browser-fetched set from the
// shipped frontend and fails if it drifts from PUBLIC_DB_FILES.

export const PUBLIC_DB_FILES: readonly string[] = [
  "/db/bill-docs.json",
  "/db/share-index.json",
  "/db/bill-record.json",
];

const PUBLIC = new Set(PUBLIC_DB_FILES);

// One generated summary per person or issue, fetched by the share-preview edge
// function so the corpus stays out of its bundle. Each holds only the content
// that the public profile or issue page itself prints. Every other db/ path
// outside PUBLIC_DB_FILES remains refused.
export const SEO_SHARD = /^\/db\/seo-crawl\/(person|issue)\/[a-z0-9_-]+\.json$/;

// Lowercase, percent-decode, collapse duplicate slashes, drop a trailing slash.
// Returns null when the escape sequence is malformed.
export function normalizeDbPath(pathname: string): string | null {
  let p = pathname;
  for (let i = 0; i < 2; i++) {
    try {
      const d = decodeURIComponent(p);
      if (d === p) break;
      p = d;
    } catch {
      return null;
    }
  }
  p = p.replace(/\\/g, "/").replace(/\/{2,}/g, "/").toLowerCase();
  if (p.length > 1 && p.endsWith("/")) p = p.slice(0, -1);
  return p;
}

export function isDbPath(normalized: string): boolean {
  return normalized === "/db" || normalized.startsWith("/db/");
}

export default async (req: Request, context: { next: () => Promise<Response> }): Promise<Response> => {
  let pathname: string;
  try {
    pathname = new URL(req.url).pathname;
  } catch {
    return context.next();
  }
  const normalized = normalizeDbPath(pathname);
  // A malformed escape that still looks like a db address is refused.
  if (normalized === null) {
    if (/^\/(d|%64)(b|%62)/i.test(pathname)) return notFound();
    return context.next();
  }
  if (!isDbPath(normalized)) return context.next();
  if ((PUBLIC.has(normalized) || SEO_SHARD.test(normalized)) && (req.method === "GET" || req.method === "HEAD")) {
    return context.next();
  }
  return notFound();
};

function notFound(): Response {
  return new Response("Not found\n", {
    status: 404,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}

export const config = { path: "/*" };
