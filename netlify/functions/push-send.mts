// POST /api/push/send — Curator-only server-side push notification dispatch hook.
// Sends notifications to registered iOS (APNs) and Android (FCM) devices.
// Supports dryRun: true and returns credential status when keys are not yet configured.
import type { Config } from "@netlify/functions";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pdxPushDevices } from "../../db/schema.js";
import { requireAdmin } from "../lib/admin-auth.mjs";
import { pushConfigStatus, sendPushBatch } from "../lib/push-sender.mjs";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export async function handle(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204 });

  const who = await requireAdmin(req);
  if (!who.ok) {
    return json({ error: who.status === 401 ? "sign in required" : "not the curator account" }, who.status);
  }

  if (req.method === "GET") {
    return json({ ok: true, status: pushConfigStatus() });
  }
  if (req.method !== "POST") {
    return json({ error: "method_not_allowed" }, 405);
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return json({ error: "invalid_json" }, 400);
  }

  const title = String(body.title || "").trim();
  const message = String(body.body || "").trim();
  if (!title || !message) {
    return json({ error: "title_and_body_required" }, 400);
  }

  const targetUrl = String(body.url || "https://politidex.fyi/changes").trim();
  const topic = body.topic ? String(body.topic).trim() : null;
  const targetUid = body.uid ? String(body.uid).trim() : null;
  const platformFilter = body.platform === "ios" || body.platform === "android" ? body.platform : null;
  const dryRun = body.dryRun === true;

  const filters = [isNull(pdxPushDevices.disabledAt)];
  if (targetUid) filters.push(eq(pdxPushDevices.uid, targetUid));
  if (platformFilter) filters.push(eq(pdxPushDevices.platform, platformFilter));

  const rows = await db
    .select({
      platform: pdxPushDevices.platform,
      token: pdxPushDevices.token,
      topics: pdxPushDevices.topics,
    })
    .from(pdxPushDevices)
    .where(and(...filters))
    .limit(500);

  const matched = topic
    ? rows.filter((r) => Array.isArray(r.topics) && r.topics.includes(topic))
    : rows;

  const report = await sendPushBatch(
    matched,
    { title, body: message, url: targetUrl, data: { topic: topic || "ledger_updates" } },
    { dryRun }
  );

  return json(report);
}

export default handle;

export const config: Config = {
  path: "/api/push/send",
};
