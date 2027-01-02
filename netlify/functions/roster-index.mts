// GET /api/roster-index — PUBLIC. The daily copy of the lightweight politicians
// index (netlify/functions/roster-snapshot-cron.mts → Blobs store `roster`, key
// `politicians-index.json`), streamed as it was written. The browser
// (firebase-boot.js) reads this before it asks Firestore for anything.
// Cached for 10 minutes in the browser and for an hour at Netlify's CDN, so a
// visit costs no Firestore reads and almost never reaches this function.
// 404 when no snapshot has been written yet; the browser then falls back to its
// own read, exactly as before.
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { ROSTER_STORE, ROSTER_KEY, DEFAULT_PROJECT_ID, getAccessToken, parseServiceAccount } from "../lib/roster-snapshot-core.mjs";
import { migrateFirestoreStephenMiller } from "../lib/migrate-firestore-stephen-miller.mjs";
import { splitLiveRoster } from "../lib/roster-identity-split.mjs";

export default async (_req?: Request, context?: { waitUntil?: (p: Promise<unknown>) => void; deploy?: { context?: string } }): Promise<Response> => {
  let body: ReadableStream | null = null;
  try {
    body = (await getStore(ROSTER_STORE).get(ROSTER_KEY, { type: "stream" })) as ReadableStream | null;
  } catch (e: any) {
    console.log(`roster-index: snapshot unreadable (${e?.message || e})`);
  }
  if (!body) {
    return new Response(JSON.stringify({ error: "no roster snapshot yet" }), {
      status: 404, headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }
  // Snapshots written before the Stephen Miller split still hold the Utah
  // candidate under the shared id. Serve them corrected without waiting for the
  // next nightly run.
  let served = await new Response(body).text();
  if (served.includes('"stephen_miller"')) {
    let snap: any = null;
    try { snap = JSON.parse(served); } catch { /* The browser rejects an invalid snapshot and falls back. */ }
    if (snap && snap.docs) {
      const split = splitLiveRoster(snap.docs);
      if (split !== snap.docs) {
        served = JSON.stringify({ ...snap, count: Object.keys(split).length, docs: split });
        const corrected = served;
        const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
        if ((context?.deploy?.context || process.env.CONTEXT) === "production" && raw && context && typeof context.waitUntil === "function") {
          context.waitUntil((async () => {
            try {
              const sa = parseServiceAccount(raw);
              if (!sa) return;
              const token = await getAccessToken(fetch, sa);
              const result = await migrateFirestoreStephenMiller({
                fetchFn: fetch, token, projectId: (sa as any).project_id || DEFAULT_PROJECT_ID,
              });
              console.log("roster-index: Stephen Miller Firestore move: " + result);
              if (result === "moved") {
                await getStore(ROSTER_STORE).set(ROSTER_KEY, corrected, {
                  metadata: { count: Object.keys(split).length, asOf: snap.asOf },
                });
              }
            } catch (e: any) {
              console.log("roster-index: Stephen Miller Firestore move failed: " + (e?.message || e));
            }
          })());
        }
      }
    }
  }

  return new Response(served, {
    status: 200,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "public, max-age=600",
      "netlify-cdn-cache-control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
};

export const config: Config = {
  path: "/api/roster-index",
  method: ["GET"],
};
