// GET /api/admin/politician-roster — the roster behind the admin Politician
// Manager: the same full raw-ingest ROSTER the System Summary counts, with each
// row's name / office / state / party from the site roster index. READ-ONLY;
// curator edits are still saved by the manager itself (Firestore) and layered
// over these rows in the browser.
// Gated by the existing curator login (Firebase ID token, requireAdmin).
import type { Config } from "@netlify/functions";
import { requireAdmin } from "../lib/admin-auth.mjs";
import { ROSTER } from "../lib/raw-ingest-core.mjs";
import { buildPoliticianRoster } from "../lib/politician-roster.mjs";
import shareIndex from "../../db/share-index.json" with { type: "json" };

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export type Deps = { auth?: any; roster?: any[]; people?: Record<string, any> };

export async function handle(req: Request, deps: Deps = {}): Promise<Response> {
  const who = await requireAdmin(req, deps.auth);
  if (!who.ok) return json(who.status, { error: who.status === 401 ? "sign in required" : "not the curator account" });
  const body = buildPoliticianRoster(deps.roster ?? (ROSTER as any[]), deps.people ?? ((shareIndex as any).people || {}));
  return json(200, body);
}

export default (req: Request) => handle(req);

export const config: Config = {
  path: "/api/admin/politician-roster",
  method: ["GET"],
};
