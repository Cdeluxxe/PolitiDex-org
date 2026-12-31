// ─────────────────────────────────────────────────────────────────────────────
// raw-ingest-social.mjs — official social sources for the raw-ingest rotation
// ─────────────────────────────────────────────────────────────────────────────
// YouTube only for now (X and Facebook need paid / page-token API access and
// show no posts to an anonymous fetch, so they are not configured).
//
// One configured channel = ONE source slot in the planner. Pulling it reads the
// channel's public Atom feed (recent uploads, with title + description). Per
// new video:
//   · a cached transcript in which the politician speaks
//     (video-transcripts.mjs) → ONE page-shaped raw record (body = the
//     politician's own words, title as a field, `segments` for timestamped links, tier 2) that IS
//     handed to the scorer / Locker hook, exactly like a campaign page;
//   · otherwise the unscored item in the locked shape —
//       type "video" · date (YYYY-MM-DD) · link (watch URL) · excerpt · weight
//     plus the identity fields every raw record carries — with the description
//     (the title when it is blank) as the excerpt, and, when nothing is cached
//     yet, a queue entry for the background transcriber. One
//     "raw-ingest: TRANSCRIPT FALLBACK …" line per such video.
// Videos already in the store (same channel + video id key) are skipped, so a
// channel costs one feed fetch per run once its recent uploads are stored.
//
// TRANSCRIPTS. The watch page cannot be read from a server (YouTube answers
// with a bot check and no caption track), so captions are no longer scraped.
// Transcripts come from the background transcriber (Gemini via the Netlify AI
// Gateway, cached once per video id); this module only reads that cache.
//
// CITED OWN-CHANNEL VIDEOS (source_class "youtube_video", evidence tier 2).
// Title and channel come from YouTube oEmbed (youtube-oembed.mjs, shared with
// /api/yt-verify). With a cached transcript the video is scored like a page;
// without one it is queued and the run moves on (not a failure).

import { cleanReadableText } from "./evidence-locker-core.mjs";
import { fetchOEmbed } from "./youtube-oembed.mjs";
import { readTranscript, hasOwnSpeech, enqueueTranscript, buildVideoRecord, videoRecordKey } from "./video-transcripts.mjs";
import { isCspanSource } from "./page-ownership.mjs";
import { namesPolitician, holdVideoForReview, isThirdPartyVideo, identityConfirmed } from "./video-identity.mjs";
import { describeFetchError } from "./raw-ingest-hosts.mjs";

export const SOCIAL_CLASSES = {
  youtube: "official YouTube channel — recent videos (transcript, else description)",
  youtube_video: "video already cited from the politician's own YouTube channel — transcript (else description), scored as tier-2 evidence",
};
export const SOCIAL_CLASS_SET = new Set(Object.keys(SOCIAL_CLASSES));
export const isSocial = (s) => SOCIAL_CLASS_SET.has(s?.source_class);

export const YOUTUBE_MAX_VIDEOS = 3;          // most recent uploads read per channel per run
export const SOCIAL_FEED_TIMEOUT_MS = 6_000;  // channel feed fetch
export const VIDEO_META_TIMEOUT_MS = 6_000;   // oEmbed lookup for one cited video
export const SOCIAL_EXCERPT_MAX = 280;        // same ceiling as a Locker excerpt
export const SOCIAL_WEIGHT = "mention";       // unscored: the lowest weight

const UA = "PolitiDex raw-ingest (+https://politidex.fyi/crawler)";

// ── Official press-release feeds (source_class "official_feed") ─────────────
// A member's own RSS / Atom press-release feed, used where their HTML pages
// refuse the crawler. One configured feed = one source slot. Per new item
// (not already stored under its key) ONE page-shaped raw record is written:
// `url` = the item's own link on the member's official host (so a Locker item
// cites the real release, not the feed), `body` = the item's title and text as
// the feed publishes them (HTML), `feed_url` = the feed. The record then goes
// through the same onRecord hook as a page. Items off the feed's host are
// dropped. Feeds are never harvested for links (raw-ingest-fresh.mjs).
export const FEED_MAX_ITEMS = 3;
export const FEED_TIMEOUT_MS = 8_000;
const feedHost = (u) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
const shortHash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619) >>> 0; } return h.toString(36); };

/** Parse an RSS 2.0 or Atom feed → [{ title, link, published, html }], in feed order. */
export function parseFeedItems(xml) {
  const out = [];
  for (const m of String(xml || "").matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/g)) {
    const e = m[2];
    const title = tag(e, "title");
    const link = tag(e, "link") || (/<link\b[^>]*\bhref="([^"]+)"/.exec(e) || [])[1] || "";
    const published = tag(e, "pubDate") || tag(e, "published") || tag(e, "updated") || "";
    const html = tag(e, "content:encoded") || tag(e, "content") || tag(e, "description") || tag(e, "summary") || "";
    if (link) out.push({ title, link: decode(link).trim(), published, html });
  }
  return out;
}

/** The record for one feed item, or null when its link is not on the feed's own host. */
export function feedItemRecord(src, it, fetchedAt) {
  const want = feedHost(src.url);
  let link;
  try { const u = new URL(it.link); if (u.protocol === "http:") u.protocol = "https:"; for (const k of [...u.searchParams.keys()]) if (/^utm_/i.test(k)) u.searchParams.delete(k); link = u.toString(); } catch { return null; }
  if (feedHost(link) !== want) return null;
  const body = `<article><h1>${String(it.title).replace(/</g, "&lt;")}</h1>\n${it.html}</article>`;
  return {
    url: link, final_url: link, fetched_at: fetchedAt, source_type: src.source_type, politician_id: src.politician_id, topic: src.topic,
    source_id: src.source_id, ...(src.source_tier ? { source_tier: src.source_tier } : {}),
    http_status: 200, content_type: "text/html (from the member's feed)", feed_url: src.url, ...(it.published ? { published: it.published } : {}),
    body_chars: body.length, body,
  };
}

/** Pull one official feed. Never throws; same result shape as pullOne. */
export async function pullOfficialFeed(src, { fetch, store, now = () => new Date(), onRecord, log = console.log, storeName = "raw-ingest" }) {
  const fetchedAt = now().toISOString();
  const stats = { items: 0, stored: 0, seen: 0 };
  try {
    const res = await fetch(src.url, { headers: { "user-agent": UA, accept: "application/rss+xml,application/atom+xml,application/xml,text/xml,*/*" }, redirect: "follow", signal: AbortSignal.timeout(FEED_TIMEOUT_MS) });
    const xml = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const items = parseFeedItems(xml).map((it) => feedItemRecord(src, it, fetchedAt)).filter(Boolean).slice(0, FEED_MAX_ITEMS);
    if (!items.length) throw new Error("empty body");
    stats.items = items.length;
    const keys = [];
    for (const record of items) {
      const key = [src.politician_id, src.topic, src.source_id, shortHash(record.url)].filter(Boolean).join("/") + ".json";
      if (await storedRecord(store, key)) { stats.seen++; continue; }
      await store.setJSON(key, record);
      stats.stored++; keys.push(key);
      log(`raw-ingest: OK ${record.url} (feed ${src.url}) → ${storeName}/${key} (${record.body_chars} chars)`);
      if (onRecord) {
        try { await onRecord(Object.freeze({ ...record, key })); }
        catch (e) { log(`raw-ingest: hook error for ${key} — ${e?.message || e}`); }
      }
    }
    return { ok: true, key: keys[0] ?? null, url: src.url, fetched_at: fetchedAt, feed: stats };
  } catch (e) {
    const { cls, error } = describeFetchError(e);
    log(`raw-ingest: FAIL ${src.url} at ${fetchedAt} — ${error}`);
    return { ok: false, url: src.url, fetched_at: fetchedAt, error, error_class: cls, feed: stats };
  }
}

export const youtubeFeedUrl = (channelId) => `https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`;
export const youtubeWatchUrl = (videoId) => `https://www.youtube.com/watch?v=${videoId}`;

const decode = (s) => String(s || "")
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`)); return m ? decode(m[1]).trim() : ""; };

/** Parse a YouTube channel Atom feed → [{ video_id, title, published, description }], newest first. */
export function parseYouTubeFeed(xml) {
  const out = [];
  for (const m of String(xml || "").matchAll(/<entry>([\s\S]*?)<\/entry>/g)) {
    const e = m[1];
    const video_id = tag(e, "yt:videoId");
    if (!/^[A-Za-z0-9_-]{11}$/.test(video_id)) continue;
    out.push({ video_id, title: tag(e, "title"), published: tag(e, "published"), description: tag(e, "media:description") });
  }
  return out.sort((a, b) => String(b.published).localeCompare(String(a.published)));
}

export function trimExcerpt(s, max = SOCIAL_EXCERPT_MAX) {
  // A mention excerpt keeps only clean readable text (see cleanReadableText).
  const t = cleanReadableText(String(s || "")).replace(/\s+/g, " ").trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + "…" : t;
}

/** The 11-character video id of a watch / youtu.be / embed URL, or null. */
export function youtubeVideoId(url) {
  const m = /(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(String(url || ""));
  return m ? m[1] : null;
}

export function youtubeItemKey(src, videoId) {
  return videoRecordKey(src, videoId);
}

async function storedRecord(store, key) {
  if (typeof store?.get !== "function") return null;
  try {
    let v = await store.get(key);
    if (typeof v === "string") { try { v = JSON.parse(v); } catch { /* present, unreadable */ } }
    return v ?? null;
  } catch { return null; }
}

/**
 * A video with a cached transcript in which the politician speaks: store the
 * page-shaped record and run the scorer / Locker hook on it. Returns the key,
 * or null when the cache holds no words by the politician.
 */
async function storeTranscriptRecord(src, videoId, doc, { store, onRecord, fetchedAt, title, published, channel, storeName }) {
  if (!hasOwnSpeech(doc)) return null;
  const record = buildVideoRecord({ src, videoId, title, doc, fetchedAt, published, channel });
  const key = videoRecordKey(src, videoId);
  await store.setJSON(key, record);
  console.log(`raw-ingest: OK ${youtubeWatchUrl(videoId)} → ${storeName}/${key} (${record.body_chars} chars, transcript (${doc.provider || "cached"}), ${record.segments.length} timed segment(s), tier 2)`);
  if (onRecord) {
    try { await onRecord(Object.freeze({ ...record, key })); }
    catch (e) { console.log(`raw-ingest: hook error for ${key} — ${e?.message || e}`); }
  }
  return key;
}

/** The unscored mention item for a video with no usable transcript (locked item shape). */
function mentionRecord(src, v, excerpt, fetchedAt) {
  return {
    type: "video",
    date: String(v.published || fetchedAt).slice(0, 10),
    link: youtubeWatchUrl(v.video_id),
    excerpt,
    weight: SOCIAL_WEIGHT,
    politician_id: src.politician_id,
    topic: src.topic,
    source_type: src.source_type,
    source_id: src.source_id,
    url: src.url,
    fetched_at: fetchedAt,
  };
}

/** Why a video has no transcript to score, for the TRANSCRIPT FALLBACK line. */
const fallbackWhy = (doc, queued) => !doc
  ? (queued ? "transcript queued for the background transcriber" : "no transcript cached (no transcript store)")
  : doc.status === "failed" ? `transcription failed (${doc.error || "error"})`
  : doc.status === "empty" ? "no speech in the video"
  : "the politician does not speak in it";

/**
 * Pull one cited own-channel video (source_class "youtube_video"). Never
 * throws. Title + channel come from oEmbed (the watch page is a bot check to
 * server fetches). With a cached transcript in which the politician speaks it
 * writes ONE page-shaped raw record and runs `onRecord` on it, so the scorer
 * and the Locker writer read it like any page. Without one, the video is
 * queued for the background transcriber (`transcriptStore`) and the run moves
 * on — that is not a failure; the background run scores it once transcribed.
 */
export async function pullYouTubeVideo(src, { fetch, store, now = () => new Date(), onRecord, log = console.log, storeName = "raw-ingest", transcriptStore = null, ownChannels = null, politicianName = "" }) {
  const fetchedAt = now().toISOString();
  const stats = { videos: 1, stored: 0, transcript: 0, fallback: 0, seen: 0, queued: 0 };
  const id = youtubeVideoId(src.url);
  // C-SPAN is not a source: no oEmbed call, no transcript queue entry, nothing stored.
  if (isCspanSource({ sourceType: src.source_type, link: src.url })) {
    log(`raw-ingest: SKIP ${src.politician_id} ${src.url} — C-SPAN video is not used as a source`);
    return { ok: true, key: null, url: src.url, fetched_at: fetchedAt, skipped: "C-SPAN is not a source", youtube: stats };
  }
  try {
    if (!id) throw new Error("not a YouTube video URL");
    const meta = await fetchOEmbed(id, { fetch, timeoutMs: VIDEO_META_TIMEOUT_MS });
    if (!meta.ok) throw new Error(`oEmbed ${meta.status ? `HTTP ${meta.status}` : "unreachable"} — ${meta.error}`);
    // Any channel goes on when the politician is named; the transcript confirms the speaker.
    const up = await uploaderCheck(src, meta, { fetch, ownChannels, politicianName });
    if (!up.ok && up.retry) throw new Error(up.reason);
    if (!up.ok) {
      log(`raw-ingest: SKIP ${src.politician_id} ${youtubeWatchUrl(id)} — ${up.reason}`);
      if (up.review && transcriptStore) await holdVideoForReview(transcriptStore, { videoId: id, src, title: meta.title, channel: meta.channel, reason: up.reason }, log);
      return { ok: true, key: null, url: src.url, fetched_at: fetchedAt, skipped: up.reason, ...(up.review ? { review: true } : {}), youtube: stats };
    }
    src = { ...src, authenticity: up.authenticity,
      // Another channel's video is labelled with that channel, never as the politician's own.
      ...(up.authenticity?.tier === "third_party" ? { source_type: `third-party video (${up.authenticity.publisher}) — ${up.authenticity.publisher_kind || "interview"}` } : {}) };
    // The video's publish date, when the source carries it (cited and discovered videos).
    const published = src.published || src.date || "";
    const doc = await readTranscript(transcriptStore, id);
    if (isThirdPartyVideo(src) && hasOwnSpeech(doc) && !identityConfirmed(doc.identity, src.politician_id)) {
      const reason = doc.identity?.reason || "the transcript does not confirm that the politician is the speaker";
      await holdVideoForReview(transcriptStore, { videoId: id, src, title: meta.title, channel: meta.channel, reason }, log);
      return { ok: true, key: null, url: src.url, fetched_at: fetchedAt, review: true, skipped: reason, youtube: stats };
    }
    if (hasOwnSpeech(doc)) {
      const key = await storeTranscriptRecord(src, id, doc, { store, onRecord, fetchedAt, title: meta.title, channel: meta.channel, published, storeName });
      stats.stored++; stats.transcript++;
      return { ok: true, key, url: src.url, fetched_at: fetchedAt, youtube: stats };
    }
    const queued = !doc && transcriptStore ? await enqueueTranscript(transcriptStore, src, { videoId: id, title: meta.title, channel: meta.channel, published }) : false;
    if (queued) stats.queued++;
    const pending = !doc && transcriptStore;
    stats.fallback++;
    log(`raw-ingest: TRANSCRIPT FALLBACK ${src.politician_id} ${youtubeWatchUrl(id)} — ${fallbackWhy(doc, pending)} → ${pending ? "nothing scored this run" : "video title (mention)"}`);
    if (pending) return { ok: true, key: null, queued: true, url: src.url, fetched_at: fetchedAt, youtube: stats };
    // No words by the politician to score: an unscored mention, like a channel video.
    const excerpt = trimExcerpt(meta.title);
    const key = videoRecordKey(src, id);
    if (excerpt) { await store.setJSON(key, mentionRecord(src, { video_id: id, published }, excerpt, fetchedAt)); stats.stored++; }
    return { ok: true, key: excerpt ? key : null, url: src.url, fetched_at: fetchedAt, youtube: stats };
  } catch (e) {
    const error = e?.message || String(e);
    console.log(`raw-ingest: FAIL ${src.url} at ${fetchedAt} — ${error}`);
    return { ok: false, url: src.url, fetched_at: fetchedAt, error, youtube: stats };
  }
}

// ── UPLOADER CHECK (video-quality-v1) ──────────────────────────────────────
// A cited single video may come from any channel, including podcasts and
// shows: what matters is that the politician is the person speaking. Their own
// verified channel and the institutional channel that listed the video pass as
// before. Any other channel passes when the title names the politician; the
// transcript then has to confirm they are the speaker before anything is
// published (video-identity.mjs). A video whose title does not name them is
// skipped before any transcript call.
const ownFeedAuthors = new Map(); // channel_id → { name, uri } from the channel's public feed
async function ownChannelAuthor(channelId, fetch) {
  if (ownFeedAuthors.has(channelId)) return ownFeedAuthors.get(channelId);
  const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, { headers: { "user-agent": UA, accept: "application/atom+xml,application/xml,*/*" }, redirect: "follow", signal: AbortSignal.timeout(SOCIAL_FEED_TIMEOUT_MS) });
  const body = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const m = /<author>\s*<name>([^<]*)<\/name>(?:\s*<uri>([^<]*)<\/uri>)?/i.exec(body);
  const author = { name: decode(m?.[1] || "").trim(), uri: (m?.[2] || "").trim() };
  ownFeedAuthors.set(channelId, author);
  return author;
}
const squashName = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

/**
 * Which kind of channel uploaded this video. Any channel is allowed; another
 * channel's video must name the politician in its title, and its transcript
 * must confirm the speaker before publication.
 * Returns { ok: true, authenticity } | { ok: false, reason, retry?, review? }.
 */
export async function uploaderCheck(src, meta, { fetch, ownChannels = null, politicianName = "" } = {}) {
  if (isCspanSource({ sourceType: meta?.channel || "", link: meta?.channelUrl || "" }) || /c-span/i.test(meta?.channel || "")) {
    return { ok: false, reason: "C-SPAN video is not used as a source" };
  }
  if (src?.institutional || src?.authenticity?.tier === "institutional") {
    return { ok: true, authenticity: { tier: "institutional", channel: meta?.channel || "", checks: { listed_by_institutional_feed: true } } };
  }
  ownChannels = Array.isArray(ownChannels) ? ownChannels : [];
  const idm = /youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})/.exec(String(meta?.channelUrl || ""));
  if (idm && ownChannels.includes(idm[1])) return { ok: true, authenticity: { tier: "own", channel_id: idm[1], channel: meta?.channel || "", checks: { uploader_is_own_channel: true } } };
  let feedError = null;
  for (const cid of ownChannels) {
    try {
      const a = await ownChannelAuthor(cid, fetch);
      const sameUri = a.uri && meta?.channelUrl && a.uri.replace(/\/+$/, "").toLowerCase() === String(meta.channelUrl).replace(/\/+$/, "").toLowerCase();
      if ((a.name && squashName(a.name) === squashName(meta?.channel)) || sameUri) {
        return { ok: true, authenticity: { tier: "own", channel_id: cid, channel: meta?.channel || "", checks: { uploader_is_own_channel: true } } };
      }
    } catch (e) { feedError = e?.message || String(e); }
  }
  const name = src?.speaker_name || politicianName || "";
  if (namesPolitician(meta?.title, name)) {
    const channel = String(meta?.channel || "unknown channel").replace(/[()]/g, "").trim() || "unknown channel";
    const discovered = src?.authenticity?.tier === "third_party" ? src.authenticity : null;
    return { ok: true, authenticity: {
      tier: "third_party", publisher: channel, channel,
      publisher_kind: discovered?.publisher_kind || "interview",
      ...(discovered?.found_via ? { found_via: discovered.found_via } : {}),
      named_in_title: true,
    } };
  }
  // An own channel whose feed could not be read: it may be the politician's own video with a generic title.
  if (feedError) return { ok: false, retry: true, reason: `own-channel feed unreadable (${feedError}) — uploader not checked yet` };
  return { ok: false, review: true, reason: `the title "${meta?.title || ""}" does not name ${name || src?.politician_id}, so the speaker cannot be confirmed` };
}

/**
 * Pull one YouTube channel source. Never throws. Per new video (not already in
 * the raw store): with a cached transcript in which the politician speaks, a
 * page-shaped record that IS scored (`onRecord`); otherwise the unscored
 * mention item (description, else title) and — when nothing is cached yet —
 * a queue entry for the background transcriber. Returns the pullOne result
 * shape plus `items` and `youtube` ({ videos, stored, transcript, fallback, seen, queued }).
 */
export async function pullYouTube(src, { fetch, store, now = () => new Date(), log = console.log, storeName = "raw-ingest", transcriptStore = null, onRecord = null }) {
  const fetchedAt = now().toISOString();
  const stats = { videos: 0, stored: 0, transcript: 0, fallback: 0, seen: 0, queued: 0 };
  try {
    const res = await fetch(src.url, { headers: { "user-agent": UA, accept: "application/atom+xml,application/xml,*/*" }, redirect: "follow", signal: AbortSignal.timeout(SOCIAL_FEED_TIMEOUT_MS) });
    const body = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const videos = parseYouTubeFeed(body).slice(0, YOUTUBE_MAX_VIDEOS);
    if (!videos.length) throw new Error("no videos in the channel feed");
    stats.videos = videos.length;
    const keys = [];
    await Promise.all(videos.map(async (v) => {
      const key = youtubeItemKey(src, v.video_id);
      const stored = await storedRecord(store, key);
      const doc = stored && (stored.body || !transcriptStore) ? null : await readTranscript(transcriptStore, v.video_id);
      if (stored) {
        stats.seen++;
        // Already scored (page-shaped record), or no transcript store: nothing to do.
        if (stored.body || !transcriptStore) return;
        // A video stored as a mention before transcripts existed (the backlog):
        // score it if its transcript is cached by now, else queue it once
        // (write-once; a transcribed video is never queued again).
        if (hasOwnSpeech(doc)) {
          await storeTranscriptRecord(src, v.video_id, doc, { store, onRecord, fetchedAt, title: v.title, published: v.published, storeName });
          keys.push(key); stats.transcript++;
        } else if (!doc && await enqueueTranscript(transcriptStore, src, { videoId: v.video_id, title: v.title, published: v.published })) stats.queued++;
        return;
      }
      if (hasOwnSpeech(doc)) {
        await storeTranscriptRecord(src, v.video_id, doc, { store, onRecord, fetchedAt, title: v.title, published: v.published, storeName });
        keys.push(key); stats.stored++; stats.transcript++;
        return;
      }
      stats.fallback++;
      const excerpt = trimExcerpt(v.description) || trimExcerpt(v.title);
      log(`raw-ingest: TRANSCRIPT FALLBACK ${src.politician_id} ${youtubeWatchUrl(v.video_id)} — ${fallbackWhy(doc, !doc && !!transcriptStore)} → video ${trimExcerpt(v.description) ? "description" : "title (description empty)"} (mention)`);
      // The mention goes in first; the background transcriber later replaces
      // it (same key) with the scored page-shaped record.
      if (excerpt) {
        await store.setJSON(key, mentionRecord(src, v, excerpt, fetchedAt));
        keys.push(key);
        stats.stored++;
      }
      if (!doc && transcriptStore && await enqueueTranscript(transcriptStore, src, { videoId: v.video_id, title: v.title, published: v.published })) stats.queued++;
    }));
    console.log(`raw-ingest: OK ${src.url} → ${storeName} (${stats.stored} new video(s), ${stats.seen} already stored; transcript ${stats.transcript}, description fallback ${stats.fallback}, queued ${stats.queued})`);
    return { ok: true, key: keys[0] || null, keys, items: stats.stored, url: src.url, fetched_at: fetchedAt, youtube: stats };
  } catch (e) {
    const error = e?.message || String(e);
    console.log(`raw-ingest: FAIL ${src.url} at ${fetchedAt} — ${error}`);
    return { ok: false, url: src.url, fetched_at: fetchedAt, error, youtube: stats };
  }
}
