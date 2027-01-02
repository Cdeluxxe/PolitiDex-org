// POST / DELETE / GET /api/push/register — Native app push token registration.
// Stores APNs (iOS) and FCM (Android) device tokens in pdx_push_devices.
// Works both signed-out (general ledger updates) and signed-in (linked to Firebase uid).
import type { Config } from "@netlify/functions";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pdxPushDevices } from "../../db/schema.js";
import { authenticate } from "../lib/digest.js";
import { pushConfigStatus } from "../lib/push-sender.mjs";

const ALLOWED_PLATFORMS = new Set(["ios", "android"]);
const ALLOWED_TOPICS = new Set(["ledger_updates", "followed_politicians", "breaking_votes"]);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function cleanTopics(input: unknown): string[] {
  if (!Array.isArray(input)) return ["ledger_updates", "followed_politicians"];
  const out = input
    .map((t) => String(t || "").trim())
    .filter((t) => ALLOWED_TOPICS.has(t));
  return out.length ? [...new Set(out)] : ["ledger_updates"];
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204 });

  if (req.method === "GET") {
    const auth = await authenticate(req).catch(() => null);
    if (!auth?.uid) {
      return json({ signedIn: false, devices: [], pushStatus: pushConfigStatus() });
    }
    const rows = await db
      .select({
        platform: pdxPushDevices.platform,
        topics: pdxPushDevices.topics,
        updatedAt: pdxPushDevices.updatedAt,
      })
      .from(pdxPushDevices)
      .where(and(eq(pdxPushDevices.uid, auth.uid), isNull(pdxPushDevices.disabledAt)));
    return json({ signedIn: true, devices: rows, pushStatus: pushConfigStatus() });
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const platform = String(body.platform || "").trim().toLowerCase();
  const token = String(body.token || "").trim();
  if (!ALLOWED_PLATFORMS.has(platform)) {
    return json({ error: "invalid_platform", allowed: ["ios", "android"] }, 400);
  }
  if (token.length < 16 || token.length > 512) {
    return json({ error: "invalid_token" }, 400);
  }

  if (req.method === "DELETE") {
    await db
      .update(pdxPushDevices)
      .set({ disabledAt: new Date(), updatedAt: new Date() })
      .where(and(eq(pdxPushDevices.platform, platform), eq(pdxPushDevices.token, token)));
    return json({ ok: true, unregistered: true });
  }

  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  const auth = await authenticate(req).catch(() => null);
  const uid = auth?.uid || null;
  const topics = cleanTopics(body.topics);
  const appVersion = String(body.appVersion || "1.0.0").slice(0, 32);

  await db
    .insert(pdxPushDevices)
    .values({
      platform,
      token,
      uid,
      topics,
      appVersion,
      updatedAt: new Date(),
      disabledAt: null,
    })
    .onConflictDoUpdate({
      target: [pdxPushDevices.platform, pdxPushDevices.token],
      set: {
        uid,
        topics,
        appVersion,
        updatedAt: new Date(),
        disabledAt: null,
      },
    });

  return json({ ok: true, platform, topics, linkedAccount: !!uid });
}

export default handle;

export const config: Config = {
  path: "/api/push/register",
};
