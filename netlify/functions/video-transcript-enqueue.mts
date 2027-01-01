// ─────────────────────────────────────────────────────────────────────────────
// /api/pipeline-two/video-enqueue — hand blocked YouTube drip videos to the
// site's Gemini transcript queue
// ─────────────────────────────────────────────────────────────────────────────
// POST { videos: [{ videoId, politician_id | personId | politician, ... }] }
//      (or a bare array, or the drip's gemini-fallback-queue.json, whose
//      queuedForGeminiFallback list is read). ?dryRun=1 checks and answers
//      without writing. Each video is queued write-once in the
//      "video-transcripts" Blobs store (queue/<videoId>.json), the queue the
//      background video-transcribe worker reads. After a write the worker is
//      woken; otherwise its every-10-minute schedule picks the entry up.
// GET  ?videoId=<id>[,<id>…][&pid=<politician_id>] — queue / transcript cache /
//      raw record / Evidence Locker status for each video.
//
// AUTH: same as Pipeline Two intake — Authorization: Bearer
// <PIPELINE_TWO_INTAKE_TOKEN> (or x-pipeline-two-token). Disabled (503) when the
// env var is unset; 401 on a wrong or missing token.
import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import { timingSafeEqual } from "node:crypto";
import { enqueueOne, statusOf, MAX_VIDEOS_PER_REQUEST, TRANSCRIPT_STORE_NAME } from "../lib/video-enqueue-core.mjs";
import { RAW_STORE_NAME } from "../lib/raw-ingest-core.mjs";
import { LOCKER_STORE_NAME } from "../lib/evidence-locker-core.mjs";

// Same rule as pipeline-two-intake.mts checkToken (kept local so this function
// does not load the database client): 503 when the token is not configured.
export function checkToken(req: Request, env: Record<string, string | undefined> = process.env) {
  const want = env.PIPELINE_TWO_INTAKE_TOKEN;
  if (!want) return { ok: false, status: 503, error: "Video enqueue disabled: PIPELINE_TWO_INTAKE_TOKEN not configured" };
  const h = req.headers.get("authorization") || "";
  const got = h.startsWith("Bearer ") ? h.slice(7).trim() : (req.headers.get("x-pipeline-two-token") || "").trim();
  const a = Buffer.from(got), b = Buffer.from(want);
  if (!got || a.length !== b.length || !timingSafeEqual(a, b)) return { ok: false, status: 401, error: "unauthorized" };
  return { ok: true };
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

async function wakeWorker(): Promise<boolean> {
  const origin = process.env.URL || "https://politidex.fyi";
  try {
    await fetch(`${origin}/.netlify/functions/video-transcribe`, { method: "POST", signal: AbortSignal.timeout(4_000) });
    return true;
  } catch { return false; }
}

export default async (req: Request) => {
  const auth = checkToken(req);
  if (!auth.ok) return json({ error: auth.error }, auth.status);
  const url = new URL(req.url);
  const store = getStore({ name: TRANSCRIPT_STORE_NAME, consistency: "strong" });

  if (req.method === "GET") {
    const ids = String(url.searchParams.get("videoId") || "").split(",").map((s) => s.trim()).filter(Boolean);
    if (!ids.length || ids.length > MAX_VIDEOS_PER_REQUEST) return json({ error: `videoId=<id>[,<id>…] (1 to ${MAX_VIDEOS_PER_REQUEST})` }, 400);
    const pid = url.searchParams.get("pid");
    const rawStore = getStore(RAW_STORE_NAME);
    const lockerStore = getStore(LOCKER_STORE_NAME);
    const results = [];
    for (const id of ids) {
      if (!/^[A-Za-z0-9_-]{11}$/.test(id)) { results.push({ videoId: id, error: "not a YouTube video id" }); continue; }
      results.push(await statusOf(id, { store, rawStore, lockerStore, pid }));
    }
    let queueLength: number | null = null;
    try { queueLength = ((await store.list({ prefix: "queue/" }))?.blobs || []).length; } catch { /* unknown */ }
    return json({ queue_length: queueLength, results });
  }

  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: "body must be JSON" }, 400); }
  const videos = Array.isArray(body) ? body : Array.isArray(body?.videos) ? body.videos : Array.isArray(body?.queuedForGeminiFallback) ? body.queuedForGeminiFallback : null;
  if (!videos) return json({ error: "expected { videos: [...] }" }, 400);
  if (videos.length > MAX_VIDEOS_PER_REQUEST) return json({ error: `at most ${MAX_VIDEOS_PER_REQUEST} videos per request` }, 413);
  const dryRun = url.searchParams.get("dryRun") === "1" || body?.dryRun === true;
  const results: any[] = [];
  for (const v of videos) {
    try { results.push(await enqueueOne(v, { store, dryRun })); }
    catch (e: any) { results.push({ videoId: v?.videoId || null, status: "retry", reason: String(e?.message || e).slice(0, 200) }); }
  }
  const queued = results.filter((r) => r.status === "queued").length;
  const woke = queued > 0 && !dryRun ? await wakeWorker() : false;
  const counts: Record<string, number> = {};
  for (const r of results) counts[r.status] = (counts[r.status] || 0) + 1;
  return json({ dryRun, counts, worker_woken: woke, results });
};

export const config: Config = { path: "/api/pipeline-two/video-enqueue", method: ["GET", "POST"] };
