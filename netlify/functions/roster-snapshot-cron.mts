// Scheduled, once a day: copy the lightweight politicians index from Firestore
// into ONE Netlify Blobs file (store `roster`, key `politicians-index.json`),
// so a first page view reads that file instead of every Firestore document.
// All of the logic, and the reasons, are in netlify/lib/roster-snapshot-core.mjs.
// With FIREBASE_SERVICE_ACCOUNT missing the run logs one line and does nothing.
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { ROSTER_STORE, runSnapshot } from "../lib/roster-snapshot-core.mjs";

export default async (_req?: Request, context?: { deploy?: { context?: string } }): Promise<void> => {
  const deploy = context?.deploy?.context;
  await runSnapshot({
    env: { ...(process.env as Record<string, string | undefined>), ...(deploy ? { CONTEXT: deploy } : {}) },
    fetchFn: fetch,
    store: getStore(ROSTER_STORE),
    log: (l: string) => console.log(l),
  });
};

export const config: Config = {
  schedule: "17 10 * * *",
};
