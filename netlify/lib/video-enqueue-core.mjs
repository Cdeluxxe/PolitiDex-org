// ─────────────────────────────────────────────────────────────────────────────
// video-enqueue-core.mjs — let the box-side YouTube drip hand a video it could
// not transcribe (YouTube blocks the box IP) to the site's Gemini transcriber.
// ─────────────────────────────────────────────────────────────────────────────
// The transcript queue is the "video-transcripts" Blobs store, one write-once
// entry per video at queue/<videoId>.json (video-transcripts.mjs). Until now
// only the raw-ingest cron and the requeue script wrote it, both from inside
// Netlify. This module is the logic behind POST /api/pipeline-two/video-enqueue
// (netlify/functions/video-transcript-enqueue.mts).
//
// Same gates as the raw-ingest pull of a cited video (pullYouTubeVideo):
//   · C-SPAN is never a source;
//   · any uploader channel is allowed, including podcasts and shows, when the
//     video is the politician's own channel, an institutional channel, or a
//     title that names the politician. The transcript later confirms that the
//     politician is the speaker before anything is published. A title that
//     does not name them is held for admin review and never queued.
// Idempotent: a video already queued, or already transcribed (cached), is
// reported as such and nothing is written.
import { createHash } from "node:crypto";
import { enqueueTranscript, readTranscript, queueKey, cacheKey, TRANSCRIPT_STORE_NAME } from "./video-transcripts.mjs";
import { uploaderCheck } from "./raw-ingest-social.mjs";
import { holdVideoForReview, identityReviewKey } from "./video-identity.mjs";
import { fetchOEmbed } from "./youtube-oembed.mjs";
import { ownYouTubeChannels, politicianNameOf, ROSTER } from "./raw-ingest-core.mjs";
import { topicForTitle, speechKindOf, INSTITUTIONAL_CHANNELS } from "./raw-ingest-video.mjs";
import { isCspanSource } from "./page-ownership.mjs";

export { TRANSCRIPT_STORE_NAME };
export const MAX_VIDEOS_PER_REQUEST = 25;
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export function videoIdOf(v) {
  const raw = String(v?.videoId || v?.video_id || v?.url || "").trim();
  if (VIDEO_ID.test(raw)) return raw;
  try {
    const u = new URL(raw);
    if (/(^|\.)youtu\.be$/.test(u.hostname)) { const id = u.pathname.slice(1).split("/")[0]; return VIDEO_ID.test(id) ? id : null; }
    if (/(^|\.)youtube\.com$/.test(u.hostname)) {
      const id = u.searchParams.get("v") || (/^\/(?:shorts|embed|live)\/([^/?]+)/.exec(u.pathname) || [])[1] || "";
      return VIDEO_ID.test(id) ? id : null;
    }
  } catch { /* not a URL */ }
  return null;
}

const norm = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/** Resolve the politician: explicit id, else an exact roster-name match. */
export function resolvePolitician(v) {
  const given = String(v?.politician_id || v?.personId || v?.person_id || "").trim();
  if (given) return ROSTER.some((r) => r?.politician_id === given) ? { pid: given } : { error: `unknown politician_id "${given}"` };
  const name = norm(v?.politician || v?.name);
  if (!name) return { error: "no politician_id or politician name" };
  const hits = [...new Set(ROSTER.filter((r) => norm(r?.name) === name).map((r) => r.politician_id))];
  if (hits.length === 1) return { pid: hits[0] };
  return { error: hits.length ? `politician name "${v?.politician}" matches several ids (${hits.join(", ")}); send politician_id` : `politician name "${v?.politician}" is not on the roster; send politician_id` };
}

const institutionalFor = (meta) => {
  const h = (/youtube\.com\/(@[A-Za-z0-9._-]+)/i.exec(String(meta?.channelUrl || "")) || [])[1];
  return (INSTITUTIONAL_CHANNELS || []).find((c) => norm(c.label) === norm(meta?.channel) || (h && c.handle && String(c.handle).toLowerCase() === h.toLowerCase())) || null;
};

const sourceIdFor = (url) => "fresh-vs-" + createHash("sha1").update(String(url).trim()).digest("hex").slice(0, 12);
const watchUrl = (id) => `https://www.youtube.com/watch?v=${id}`;

async function getJSON(store, key) { try { return await store.get(key, { type: "json" }); } catch { return null; } }

/**
 * Enqueue one video. Returns a result row:
 *   status: queued | already_queued | already_transcribed | refused | retry | invalid
 */
export async function enqueueOne(v, { store, fetch = globalThis.fetch, dryRun = false, oembed = fetchOEmbed, check = uploaderCheck } = {}) {
  const videoId = videoIdOf(v);
  if (!videoId) return { videoId: v?.videoId || v?.url || null, status: "invalid", reason: "not a YouTube video id or URL" };
  const who = resolvePolitician(v);
  if (who.error) return { videoId, status: "invalid", reason: who.error };
  const pid = who.pid;
  const base = { videoId, politician_id: pid };

  const queued = await getJSON(store, queueKey(videoId));
  if (queued) return { ...base, status: "already_queued", queued_at: queued.queued_at || null, queued_for: queued.src?.politician_id || null, attempts: queued.attempts ?? 0 };
  const cached = await readTranscript(store, videoId).catch(() => null);
  if (cached) return { ...base, status: "already_transcribed", transcript_status: cached.status || null, transcribed_at: cached.transcribed_at || null, ...(cached.error ? { error: cached.error } : {}) };

  const meta = await oembed(videoId, { fetch });
  if (!meta?.ok) return { ...base, status: meta?.missing ? "refused" : "retry", reason: `oEmbed ${meta?.status ? "HTTP " + meta.status : "unreachable"}: ${meta?.error || "no metadata"}` };
  if (isCspanSource({ sourceType: meta.channel, link: meta.channelUrl }) || /c-span/i.test(meta.channel || "")) {
    return { ...base, status: "refused", reason: "C-SPAN video is not used as a source", title: meta.title, channel: meta.channel };
  }
  const inst = institutionalFor(meta);
  const src0 = { politician_id: pid, url: watchUrl(videoId), ...(inst ? { institutional: true } : {}) };
  const up = await check(src0, meta, { fetch, ownChannels: ownYouTubeChannels(pid), politicianName: politicianNameOf(pid) });
  const info = { title: meta.title, channel: meta.channel, channel_url: meta.channelUrl };
  if (!up.ok) {
    if (up.review && !dryRun) await holdVideoForReview(store, { videoId, src: { politician_id: pid, url: watchUrl(videoId) }, title: meta.title, channel: meta.channel, reason: up.reason }, console.log);
    return { ...base, ...info, status: up.retry ? "retry" : "refused", reason: up.reason, ...(up.review ? { review: true } : {}) };
  }

  const tier = up.authenticity?.tier;
  const kind = speechKindOf(meta.title);
  const source_type = tier === "third_party"
    ? `third-party video (${up.authenticity.publisher}) — ${up.authenticity.publisher_kind || "interview"}`
    : tier === "institutional"
      ? `official ${inst?.chamber === "senate" ? "Senate" : "House"} ${inst?.kind === "conference" ? "party conference" : "committee"} video (${inst?.label || meta.channel}) — ${kind}`
      : `official YouTube video (own channel) — ${kind}`;
  const src = {
    politician_id: pid,
    topic: topicForTitle(meta.title, "cost_living"),
    source_type,
    source_class: "youtube_video",
    source_id: sourceIdFor(watchUrl(videoId)),
    speech_kind: kind,
    authenticity: { ...(up.authenticity || {}), requested_by: "youtube-drip-gemini-fallback" },
    url: watchUrl(videoId),
  };
  if (dryRun) return { ...base, ...info, status: "would_queue", tier, source_type };
  const wrote = await enqueueTranscript(store, src, { videoId, title: meta.title, channel: meta.channel, name: politicianNameOf(pid) });
  return { ...base, ...info, status: wrote ? "queued" : "already_queued", tier, source_type };
}

/** Status of videos in the queue / transcript cache (GET). */
export async function statusOf(videoId, { store, rawStore = null, lockerStore = null, pid = null } = {}) {
  const out = { videoId };
  const q = await getJSON(store, queueKey(videoId));
  out.queued = !!q;
  if (q) out.queue_entry = { queued_at: q.queued_at || null, attempts: q.attempts ?? 0, politician_id: q.src?.politician_id || null, last_error: q.last_error || null, requested_by: q.src?.authenticity?.requested_by || null };
  const c = await readTranscript(store, videoId).catch(() => null);
  const held = await getJSON(store, identityReviewKey(videoId));
  out.review = held ? { status: held.status || "needs_review", reason: held.reason || null, politician_id: held.politician_id || null, held_at: held.held_at || null } : null;
  out.transcript = c ? { status: c.status || null, transcribed_at: c.transcribed_at || null, segments: (c.segments || []).length, own_segments: (c.segments || []).filter((s) => s.own !== false).length, politician_id: c.politician_id || null, error: c.error || null, attempts: c.attempts ?? null } : null;
  const p = pid || q?.src?.politician_id || c?.politician_id || null;
  if (p && rawStore) {
    const recs = [];
    try {
      for await (const page of rawStore.list({ prefix: `${p}/`, paginate: true })) {
        for (const b of page.blobs) if (b.key.endsWith(`/${videoId}.json`)) recs.push(b.key);
      }
    } catch { /* listing unavailable */ }
    out.raw_records = [];
    for (const k of recs) {
      const r = await getJSON(rawStore, k);
      out.raw_records.push({ key: k, scored: !!r?.body, body_chars: r?.body_chars ?? (r?.body ? r.body.length : 0), source_type: r?.source_type || null, topic: r?.topic || null });
    }
  }
  if (p && lockerStore) {
    const items = [];
    try {
      for await (const page of lockerStore.list({ prefix: `${p}/`, paginate: true })) {
        for (const b of page.blobs) {
          const it = await getJSON(lockerStore, b.key);
          const link = String(it?.link || it?.sources?.[0]?.url || "");
          if (link.includes(videoId) || JSON.stringify(it?.sources || []).includes(videoId)) items.push({ key: b.key, topic: it?.topic || b.key.split("/")[1], strength: it?.strength || null, confidence: it?.confidence ?? null, link });
        }
      }
    } catch { /* listing unavailable */ }
    out.locker_items = items;
  }
  return out;
}

export { cacheKey };
