// ─────────────────────────────────────────────────────────────────────────────
// video-transcripts.mjs — server-side transcripts for the politician's own
// YouTube videos, so a clear statement in a video can become an Evidence
// Locker citation the same way a campaign page does.
// ─────────────────────────────────────────────────────────────────────────────
// WHY. The old path scraped the caption track out of the YouTube watch page.
// YouTube serves automated server fetches a bot check / LOGIN_REQUIRED page
// with no `captionTracks` in it, so no transcript ever came back in production
// and the one cited video failed every run with "empty body".
//
// PROVIDER. Gemini through the Netlify AI Gateway. Gemini reads a public
// YouTube URL directly (fileData.fileUri), so Google fetches the video, not
// this site. The model is asked for a VERBATIM transcript, split into short
// segments, each with its start second and whether the speaker is the
// politician. Only the politician's own segments go into the text that is
// scored, so a debate or a host's question on their channel is never credited
// to them. At most MAX_TRANSCRIBE_SECONDS of each video is read.
//
// CACHE. One doc per video id in the TRANSCRIPT_STORE_NAME blob store
// (`video/<id>.json`), written once: a video is transcribed at most once
// (a video with no speech is cached as "empty"; one that keeps erroring is
// cached as "failed" after MAX_ATTEMPTS).
//
// QUEUE. Transcription takes 10–45 s per video, far too slow for the
// every-minute raw-ingest cron (30 s limit). The cron only READS the cache:
// a video with no cached transcript is queued (`queue/<id>.json`) and the
// background function (netlify/functions/video-transcribe.mts) works the
// queue: transcribe → cache → page-shaped raw record → the same scorer and
// Locker writer every campaign page goes through. A worker lock keeps two
// background runs from transcribing the same videos.
//
// RECORD. The raw record is page-shaped (body = the politician's own words
// only; the title rides along as `title`) with `type: "video"`, `link` (the watch URL) and `segments`
// ([{ t: start second, at: character offset into body }]); the Locker writer
// is handed, per candidate, a copy of the record whose link is
// watch?v=ID&t=NNs at the excerpt it cites (lockerRawFor), so the item and its
// citation point at the moment the words are spoken. The Locker writer itself
// is unchanged.

import { logCandidateStances, hasRulesFor, TOPIC_RULES, NO_POLE_TOPICS, SCORED_TOPICS, WEIGHTS } from "./stance-score-core.mjs";
import { maybeWriteLockerItem, citationExcerpts } from "./evidence-locker-core.mjs";
import { isCspanSource } from "./page-ownership.mjs";

export const TRANSCRIPT_STORE_NAME = "video-transcripts";
export const TRANSCRIPT_PROVIDER = "gemini";
export const TRANSCRIPT_MODEL = "gemini-3.5-flash";
export const MAX_TRANSCRIBE_SECONDS = 1200;      // the first 20 minutes of a video
// HEARINGS. A member may not speak until their turn an hour into a hearing.
// For a queued hearing whose first 20-minute window holds fewer than
// HEARING_MIN_OWN_SEGMENTS of the member's own segments, the next 20-minute
// window is transcribed too (up to HEARING_EXTRA_WINDOWS more), as long as the
// video is still running at the end of the last window read. Every other
// video keeps the single first-20-minutes read.
export const HEARING_EXTRA_WINDOWS = 2;          // up to the first 60 minutes of a hearing
export const HEARING_MIN_OWN_SEGMENTS = 6;
// RATE. 3 videos per run, and the worker is woken every 3 minutes
// (video-transcribe-cron.mts) besides its own self-wake chain: ~3 videos every
// 3–4 minutes. A 3-video run is 3 calls (10–45 s each) with two 18 s pauses,
// ~1–3 min, so it normally ends before the next wake; a hearing may add up to
// HEARING_EXTRA_WINDOWS calls. Every run stays inside the existing budget:
// no Gemini call STARTS after TRANSCRIBE_BUDGET_MS, and each call is cut off
// after TRANSCRIBE_CALL_TIMEOUT_MS, so the queue work ends by
// TRANSCRIBE_BUDGET_MS + TRANSCRIBE_CALL_TIMEOUT_MS (13.5 min) — inside the
// 15-min worker lock and the 15-min background limit.
export const TRANSCRIBE_PER_RUN = 3;             // videos per background run (kept small for Gemini rate limits)
export const TRANSCRIBE_CALL_TIMEOUT_MS = 150_000; // one Gemini call (a 20-minute window) is cut off after 2.5 min
export const TRANSCRIBE_CONCURRENCY = 1;         // one Gemini call at a time …
// … with a pause between calls, to stay under the 429 limit. A 20-minute video
// is a large request, so the limit that bites is tokens per minute, not
// requests: at 1.5 s the 3rd and 4th call of a batch drew 429s. 18 s keeps a
// batch near three calls a minute (a 3-video run is ~1–3 min, well inside the
// 11-min budget and the 15-min lock).
export const TRANSCRIBE_CALL_DELAY_MS = 18_000;
export const TRANSCRIBE_BUDGET_MS = 11 * 60_000; // stop starting new videos after this (15-min limit)
export const MAX_ATTEMPTS = 3;
export const LOCK_KEY = "worker-lock.json";
export const LOCK_TTL_MS = 15 * 60_000;
export const MAX_VIDEO_BODY_CHARS = 200_000;

export const cacheKey = (videoId) => `video/${videoId}.json`;
export const queueKey = (videoId) => `queue/${videoId}.json`;
const watchUrl = (videoId) => `https://www.youtube.com/watch?v=${videoId}`;
const oneLine = (s) => String(s || "").replace(/\s+/g, " ").trim();

/** Turn a politician id into a readable name when no roster name is at hand. */
export function nameFromId(pid) {
  const words = String(pid || "").split("_").filter(Boolean);
  if (words.length > 1 && /^[a-z]{2}$/.test(words[words.length - 1])) words.pop(); // "altendorf_mn" → "Altendorf"
  return words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}

// ── Provider ────────────────────────────────────────────────────────────────

export function transcriptPrompt(name) {
  return [
    "Transcribe the spoken words in this video VERBATIM — exactly as spoken. Do not summarise, paraphrase, correct or add anything.",
    "Split the transcript into segments of one or two sentences, in order.",
    "For each segment give `start` (its start time from the beginning of the video as a clock string: \"M:SS\" or \"MM:SS\" under an hour, \"H:MM:SS\" after — e.g. \"0:07\", \"11:47\", \"1:02:05\"), `text` (the exact words), and",
    `\`speaker_is_politician\`: true only when the person speaking is ${name || "the politician who owns this channel"}; false for anyone else (a host, moderator, opponent, narrator, voice-over or crowd).`,
    "Optionally give `speaker_confidence`: \"low\" when you cannot tell from the video who is speaking that segment, else \"high\".",
    "Leave out music, sound effects and on-screen text that nobody says. If nobody speaks, return an empty list of segments.",
  ].join("\n");
}

const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    segments: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        // A clock string ("11:47", "1:02:05"). As a NUMBER the model wrote the
        // clock digits as one number (11:47 → 1147), not seconds.
        properties: { start: { type: "STRING" }, text: { type: "STRING" }, speaker_is_politician: { type: "BOOLEAN" }, speaker_confidence: { type: "STRING", enum: ["high", "low"] } },
        required: ["start", "text", "speaker_is_politician"],
      },
    },
  },
  required: ["segments"],
};

/**
 * Default provider call: Gemini via the Netlify AI Gateway. Returns the
 * model's parsed JSON ({ segments: [...] }). Throws on a provider error.
 */
export async function geminiGenerate({ videoId, name, model = TRANSCRIPT_MODEL, maxSeconds = MAX_TRANSCRIBE_SECONDS, startSeconds = 0 }) {
  const { GoogleGenAI } = await import("@google/genai");
  const ai = new GoogleGenAI({
    apiKey: process.env.NETLIFY_AI_GATEWAY_KEY,
    httpOptions: { baseUrl: process.env.NETLIFY_AI_GATEWAY_URL?.replace(/\/$/, "") },
  });
  const response = await ai.models.generateContent({
    model,
    contents: [{
      role: "user",
      parts: [
        { fileData: { fileUri: watchUrl(videoId), mimeType: "video/*" }, videoMetadata: { startOffset: `${startSeconds}s`, endOffset: `${startSeconds + maxSeconds}s` } },
        { text: transcriptPrompt(name) },
      ],
    }],
    config: {
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
      mediaResolution: "MEDIA_RESOLUTION_LOW",
      thinkingConfig: { thinkingLevel: "low" },
    },
  });
  return JSON.parse(String(response.text || "{}"));
}

// ── Segment times ───────────────────────────────────────────────────────────
// Every `t` this module writes from now on is SECONDS from the start of the
// video (TIME_FORMAT, stamped as `time_format` on the cache doc and the raw
// record). Transcripts cached before that asked Gemini for a NUMBER and got the
// clock digits instead: 1:07 → 107, 19:57 → 1957. Those docs carry no
// `time_format`; segmentSeconds decodes them on read (looksLikeClockDigits), so
// already-cached data resolves to the right second without a re-transcription.
export const TIME_FORMAT = "seconds";

// ── Transcript versions ─────────────────────────────────────────────────────
// Every cached doc written from now on carries the prompt and the segment
// schema it was made with. Older docs carry neither; transcriptVersionOf
// infers theirs (v1 = clock digits as numbers, v2 = clock strings, no
// speaker confidence). A doc older than the current versions is only
// re-transcribed when someone asks for it (requestRetranscribe) — never
// automatically.
//   prompt v1 · `start` as a NUMBER (read back as clock digits)
//   prompt v2 · `start` as a clock string ("11:47")
//   prompt v3 · v2 + optional `speaker_confidence` ("low" | "high")
//   schema v1 · segments [{ t (clock digits), text, own }]
//   schema v2 · segments [{ t (seconds), text, own }], time_format "seconds"
//   schema v3 · v2 + optional `low: true` on a segment whose speaker is uncertain
export const TRANSCRIPT_PROMPT_VERSION = "transcript-prompt-v3";
export const TRANSCRIPT_SCHEMA_VERSION = "transcript-schema-v3";

/** { prompt_version, schema_version, stamped, current } of a cached doc (inferred for older docs). */
export function transcriptVersionOf(doc) {
  if (!doc || typeof doc !== "object") return { prompt_version: null, schema_version: null, stamped: false, current: false };
  const stamped = !!(doc.prompt_version || doc.schema_version);
  const seconds = doc.time_format === TIME_FORMAT;
  const prompt_version = doc.prompt_version || (seconds ? "transcript-prompt-v2" : "transcript-prompt-v1");
  const schema_version = doc.schema_version || (seconds ? "transcript-schema-v2" : "transcript-schema-v1");
  return { prompt_version, schema_version, stamped, current: prompt_version === TRANSCRIPT_PROMPT_VERSION && schema_version === TRANSCRIPT_SCHEMA_VERSION };
}

/** "M:SS" / "MM:SS" / "H:MM:SS" → seconds; null when the value is not a clock string. */
export function parseClock(v) {
  const m = /^\s*(?:(\d+):)?(\d{1,3}):(\d{1,2}(?:\.\d+)?)\s*$/.exec(String(v ?? ""));
  if (!m) return null;
  const h = Number(m[1] || 0), mi = Number(m[2]), se = Math.floor(Number(m[3]));
  if (se >= 60 || (m[1] !== undefined && mi >= 60)) return null;
  return h * 3600 + mi * 60 + se;
}

/** Clock digits written as one number (1147 = 11:47, 10507 = 1:05:07) → seconds. */
export const clockDigitsToSeconds = (n) => {
  const v = Math.max(0, Math.floor(Number(n) || 0));
  return Math.floor(v / 10000) * 3600 + (Math.floor(v / 100) % 100) * 60 + (v % 100);
};

/**
 * Do these numeric start values look like clock digits rather than seconds?
 * Yes when some value is ≥ 100 and none has last two digits ≥ 60 (nor, past
 * 9999, a minutes pair ≥ 60) — real seconds land on :60–:99 about 40% of the
 * time, clock digits never do.
 */
export function looksLikeClockDigits(values) {
  const v = (values || []).map((x) => Math.floor(Number(x))).filter((x) => Number.isFinite(x) && x >= 0);
  if (!v.some((x) => x >= 100)) return false;
  return v.every((x) => x % 100 < 60 && (x < 10000 || Math.floor(x / 100) % 100 < 60));
}

/**
 * A cached doc's (or stored raw record's) segments with `t` in seconds. Docs
 * stamped time_format "seconds" are returned as is; older ones are decoded
 * when their times look like clock digits.
 */
export function segmentSeconds(docOrRecord) {
  const segs = Array.isArray(docOrRecord?.segments) ? docOrRecord.segments : [];
  if (docOrRecord?.time_format === TIME_FORMAT || !looksLikeClockDigits(segs.map((s) => s?.t))) return segs;
  return segs.map((s) => ({ ...s, t: clockDigitsToSeconds(s.t) }));
}

/** Was this cached doc written with clock digits (needs decoding)? */
export const hasClockDigitTimes = (doc) => !!doc && doc.time_format !== TIME_FORMAT && looksLikeClockDigits((doc.segments || []).map((s) => s?.t));

/**
 * Clean the provider's segments: [{ t, text, own }], t in seconds, in time
 * order, empty text dropped. A clock string start is parsed; a bare number
 * (an injected or older provider) is read as seconds unless the response's
 * numbers look like clock digits, then they are decoded.
 */
export function normaliseSegments(json) {
  const list = Array.isArray(json?.segments) ? json.segments : [];
  const rows = list.map((s) => {
    const v = s?.start ?? s?.t;
    const clock = parseClock(v);
    // A segment with no speaker flag is NOT assumed to be the politician's:
    // its words are kept, but marked unflagged (uncertain speaker), so a clear
    // read that rests on them is read as a mention (uncertainSpeaker).
    const flag = s?.speaker_is_politician;
    const unflagged = flag !== true && flag !== false;
    return { clock, num: clock === null ? Math.max(0, Math.floor(Number(v) || 0)) : null, text: oneLine(s?.text), own: flag !== false, low: unflagged || String(s?.speaker_confidence || "").toLowerCase() === "low", unflagged };
  });
  const digits = looksLikeClockDigits(rows.filter((r) => r.clock === null).map((r) => r.num));
  return rows
    .map((r) => ({ t: r.clock !== null ? r.clock : digits ? clockDigitsToSeconds(r.num) : r.num, text: r.text, own: r.own, ...(r.low ? { low: true } : {}), ...(r.unflagged ? { unflagged: true } : {}) }))
    .filter((s) => s.text)
    .sort((a, b) => a.t - b.t);
}

/**
 * Transcribe one video. Never throws:
 *   { ok: true, segments, text }   (text = every segment, whoever speaks)
 *   { ok: false, error }
 */
export async function transcribeVideo(videoId, { name, generate = geminiGenerate, model = TRANSCRIPT_MODEL, startSeconds = 0, maxSeconds = MAX_TRANSCRIBE_SECONDS, timeoutMs = 0 } = {}) {
  let timer = null;
  try {
    const call = generate(startSeconds ? { videoId, name, model, startSeconds, maxSeconds } : { videoId, name, model });
    // A call that hangs is cut off (the run's time budget); it counts as a failed attempt.
    const out = timeoutMs > 0
      ? await Promise.race([call, new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`transcription call timed out after ${Math.round(timeoutMs / 1000)} s`)), timeoutMs); })])
      : await call;
    const raw = normaliseSegments(out);
    const segments = startSeconds ? windowToVideoSeconds(raw, startSeconds) : raw;
    return { ok: true, segments, text: segments.map((s) => s.text).join(" ") };
  } catch (e) {
    return { ok: false, error: oneLine(e?.message || e).slice(0, 300) || "transcription failed" };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/**
 * Segments of a later window, in seconds from the start of the VIDEO. The
 * model may count from the start of the clip it was given; those times sit
 * below the window start, and are shifted by it.
 */
export function windowToVideoSeconds(segments, startSeconds) {
  const list = segments || [];
  if (!list.length || !startSeconds) return list;
  const ts = list.map((s) => s.t).sort((a, b) => a - b);
  const median = ts[Math.floor(ts.length / 2)];
  return median < startSeconds ? list.map((s) => ({ ...s, t: s.t + startSeconds })) : list;
}

/** Is this queue entry a hearing (kind, else its title)? Floor speeches are not. */
export function isHearingEntry(entry) {
  const kind = String(entry?.src?.speech_kind || entry?.speech_kind || "");
  if (kind) return kind === "hearing";
  return entry?.src?.source_class === "hearing_transcript"
    || /\b(?:hearings?|committee|subcommittee|markup|testif\w*)\b/i.test(String(entry?.title || ""));
}

// ── Cache + queue ───────────────────────────────────────────────────────────

async function getJSON(store, key) {
  if (!store) return null;
  try {
    let v = await store.get(key, { type: "json" });
    if (typeof v === "string") { try { v = JSON.parse(v); } catch { v = null; } }
    return v ?? null;
  } catch { return null; }
}

/** The cached transcript doc for a video, or null. status: "ok" | "empty" | "failed". */
export const readTranscript = (store, videoId) => getJSON(store, cacheKey(videoId));

/** The politician's own segments of a cached transcript doc. */
export const ownSegments = (doc) => segmentSeconds(doc).filter((s) => s.own !== false && s.text)
  // A cached segment with no own flag at all is an uncertain speaker, never assumed to be them.
  .map((s) => (s.own === true ? s : { ...s, low: true, unflagged: true }));

/** Does this cached doc carry words by the politician (scorable)? */
export const hasOwnSpeech = (doc) => doc?.status === "ok" && ownSegments(doc).length > 0;

/**
 * Queue a video for the background transcriber. Write-once: a video already
 * queued is left alone. Returns true when newly queued.
 */
export async function enqueueTranscript(store, src, { videoId, title = "", channel = "", published = "", name = "" } = {}) {
  if (!store || !videoId) return false;
  const entry = {
    video_id: videoId,
    queued_at: new Date().toISOString(),
    attempts: 0,
    title: oneLine(title),
    ...(channel ? { channel } : {}),
    ...(published ? { published: String(published).slice(0, 10) } : {}),
    ...(name || src?.name ? { name: name || src.name } : {}),
    // Queue order hints (queuePriority): the run's roster tier / band /
    // evidence for this politician, when the cron knew them.
    ...(src?.queue_priority && typeof src.queue_priority === "object" ? { priority: { ...src.queue_priority } } : {}),
    src: {
      politician_id: src.politician_id,
      topic: src.topic,
      source_type: src.source_type,
      source_class: src.source_class,
      ...(src.source_id ? { source_id: src.source_id } : {}),
      ...(src.speech_kind ? { speech_kind: src.speech_kind } : {}),
      ...(src.authenticity && typeof src.authenticity === "object" ? { authenticity: { ...src.authenticity } } : {}),
      source_tier: 2,
      url: src.url,
    },
  };
  try {
    const r = await store.setJSON(queueKey(videoId), entry, { onlyIfNew: true });
    return !(r && r.modified === false);
  } catch { return false; }
}

/**
 * Ask for one video to be transcribed again with the current prompt. Safe:
 *   · only this video is queued (nothing re-runs automatically);
 *   · a cached doc already at the current versions is skipped unless `force`;
 *   · a re-transcription that fails keeps the old transcript (never replaced
 *     by a "failed" doc);
 *   · the new record's Locker items go through the video rescore (move to the
 *     corrected key, never a second copy).
 * `src` is the queue source ({ politician_id, topic, source_type, source_class,
 * source_id?, speech_kind?, url }) — e.g. retranscribeSrcFromRecord(rawRecord).
 * Returns { queued, reason }.
 */
export async function requestRetranscribe(store, { videoId, src, title = "", name = "", channel = "", published = "", reason = "", force = false, at = new Date().toISOString() } = {}) {
  if (!store || !/^[A-Za-z0-9_-]{11}$/.test(String(videoId || ""))) return { queued: false, reason: "no video id" };
  if (!src?.politician_id || !src?.url) return { queued: false, reason: "no source (politician / url) for the video" };
  const doc = await readTranscript(store, videoId);
  const v = transcriptVersionOf(doc);
  if (doc && v.current && !force) return { queued: false, reason: `already at ${v.prompt_version} / ${v.schema_version}` };
  const existing = await getJSON(store, queueKey(videoId));
  const entry = {
    ...(existing || {}),
    video_id: videoId,
    queued_at: existing?.queued_at || at,
    attempts: 0,
    title: oneLine(title || existing?.title || ""),
    ...(channel || existing?.channel ? { channel: channel || existing.channel } : {}),
    ...(published || existing?.published ? { published: String(published || existing.published).slice(0, 10) } : {}),
    ...(name || existing?.name ? { name: name || existing.name } : {}),
    retranscribe: { requested_at: at, reason: oneLine(reason) || null, force: !!force, from: doc ? { prompt_version: v.prompt_version, schema_version: v.schema_version } : null },
    src: { ...(existing?.src || {}), ...src, source_tier: 2 },
  };
  try { await store.setJSON(queueKey(videoId), entry); return { queued: true, reason: doc ? `re-transcribe ${v.prompt_version} → ${TRANSCRIPT_PROMPT_VERSION}` : "not cached yet: transcribe" }; }
  catch (e) { return { queued: false, reason: oneLine(e?.message || e) }; }
}

/** The queue source for a stored raw video record (to re-transcribe it). */
export function retranscribeSrcFromRecord(rec) {
  if (!rec?.politician_id || !rec?.video_id) return null;
  return {
    politician_id: rec.politician_id, topic: rec.topic, source_type: rec.source_type, source_class: "youtube_video",
    ...(rec.source_id ? { source_id: rec.source_id } : {}), ...(rec.speech_kind ? { speech_kind: rec.speech_kind } : {}),
    ...(rec.authenticity ? { authenticity: { ...rec.authenticity } } : {}),
    url: rec.url || watchUrl(rec.video_id),
  };
}

// ── Queue order ─────────────────────────────────────────────────────────────
// The queue is worked in priority order, not blob-list (video id) order:
//   1. what the video is — a hearing or floor speech, then a C-SPAN clip, then
//      the member's official channel, then a campaign channel;
//   2. the politician's roster tier (1 first);
//   3. evidence need — no Locker evidence at all, then an open issue (band 0),
//      then fully filled (band 1);
//   4. newest first (published date, else when it was queued).
// Between 1 and 2: an entry that works on a Word vs Action gap issue
// (priority.gap, set by the raw-ingest cron) goes before one that does not.
// Ties fall back to the queue key, so the order is deterministic.
const HEARING_OR_FLOOR = /\b(?:hearings?|committee|subcommittee|markup|testif\w*|floor (?:speech|remarks|debate)|on (?:the )?(?:house |senate )?floor|house floor|senate floor|speaks on floor)\b/i;

/** 0 hearing / floor speech · 1 C-SPAN · 2 official channel · 3 campaign channel. */
export function queueKindRank(entry) {
  const src = entry?.src || {};
  const kind = String(src.speech_kind || entry?.speech_kind || "");
  if (/^(?:hearing|floor speech)$/.test(kind) || src.source_class === "floor_speech" || src.source_class === "hearing_transcript") return 0;
  if (!kind && HEARING_OR_FLOOR.test(String(entry?.title || ""))) return 0;
  const st = String(src.source_type || "");
  if (/\bc-span\b/i.test(st)) return 1;
  if (/\bcampaign\b/i.test(st)) return 3;
  return 2;
}

/**
 * Sort key for one queue entry (lower runs first). `tierOf(pid)` supplies a
 * roster tier when the entry carries none.
 */
export function queuePriority(entry, { tierOf = null } = {}) {
  const p = entry?.priority || {};
  const pid = entry?.src?.politician_id;
  const tier = Number(p.tier ?? (tierOf ? tierOf(pid) : null));
  const need = p.no_evidence === true ? 0 : Number(p.band) === 1 ? 2 : 1;
  return {
    kind: queueKindRank(entry),
    gap: p.gap === true ? 0 : 1,
    tier: Number.isFinite(tier) && tier > 0 ? tier : 9,
    need,
    when: String(entry?.published || entry?.queued_at || ""),
  };
}

/** Queue entries ([{ key, entry }]) in processing order. */
export function orderQueue(rows, { tierOf = null } = {}) {
  return rows
    .map((r) => ({ ...r, p: queuePriority(r.entry, { tierOf }) }))
    .sort((a, b) => (a.p.kind - b.p.kind) || (a.p.gap - b.p.gap) || (a.p.tier - b.p.tier) || (a.p.need - b.p.need) || b.p.when.localeCompare(a.p.when) || String(a.key).localeCompare(String(b.key)))
    .map(({ p, ...r }) => r);
}

// ── The page-shaped record ──────────────────────────────────────────────────

/** Raw-store key of a video's record: one per politician + topic + source + video id. */
export function videoRecordKey(src, videoId) {
  return `${[src.politician_id, src.topic, src.source_id].filter(Boolean).join("/")}/${videoId}.json`;
}

/**
 * The page-shaped raw record for a video with a transcript, or null when the
 * politician says nothing in it. body = the politician's own words only;
 * segments = [{ t, at }] (start second, character offset into body).
 */
export function buildVideoRecord({ src, videoId, title = "", doc, fetchedAt, published = "", channel = "" }) {
  const own = ownSegments(doc);
  if (!own.length) return null;
  // The body is ONLY the politician's spoken words: the title is not speech,
  // and the sentence splitter would otherwise fold it into the first quote.
  let body = "";
  const segments = [];
  for (const s of own) {
    if (body.length >= MAX_VIDEO_BODY_CHARS) break;
    if (segments.length && !/\s$/.test(body)) body += " ";
    segments.push({ t: s.t, at: body.length, ...(s.low ? { low: true } : {}), ...(s.unflagged ? { unflagged: true } : {}) });
    body += s.text;
  }
  body = body.slice(0, MAX_VIDEO_BODY_CHARS);
  return {
    url: src.url,
    final_url: watchUrl(videoId),
    fetched_at: fetchedAt,
    source_type: src.source_type,
    politician_id: src.politician_id,
    topic: src.topic,
    ...(src.source_id ? { source_id: src.source_id } : {}),
    source_tier: 2,
    http_status: 200,
    content_type: `text/plain; source=youtube-transcript (${doc.provider || TRANSCRIPT_PROVIDER})`,
    body_chars: body.length,
    body,
    type: "video",
    link: watchUrl(videoId),
    video_id: videoId,
    ...(published ? { date: String(published).slice(0, 10) } : {}),
    ...(oneLine(title) ? { title: oneLine(title) } : {}),
    ...(channel ? { channel } : {}),
    segments,
    time_format: TIME_FORMAT,
    // Own-channel / institutional / third-party checks made before the video
    // was queued (raw-ingest-social.mjs uploaderCheck); audited on every item.
    ...(src.authenticity && typeof src.authenticity === "object" ? { authenticity: { ...src.authenticity } } : {}),
    transcript: { provider: doc.provider || TRANSCRIPT_PROVIDER, model: doc.model || TRANSCRIPT_MODEL, transcribed_at: doc.transcribed_at || null, own_segments: own.length, all_segments: (doc.segments || []).length, ...versionFields(doc), ...(own.some((s) => s.low) ? { low_confidence_segments: own.filter((s) => s.low).length } : {}) },
  };
}

// ── Timestamped video links ────────────────────────────────────────────────
const foldText = (s) => String(s || "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ").toLowerCase();

const versionFields = (doc) => { const v = transcriptVersionOf(doc); return { prompt_version: v.prompt_version, schema_version: v.schema_version }; };

/** The segment ({ t, at, low? }) of a timed record the excerpt is in, or null. */
export function videoExcerptSegment(raw, excerpt) {
  // A raw record stored before time_format existed may carry clock digits.
  const segs = segmentSeconds(raw);
  if (!segs.length || !excerpt) return null;
  const needle = foldText(String(excerpt).replace(/…\s*$/, "")).trim().slice(0, 60);
  if (needle.length < 8) return null;
  // Fold the body character by character so offsets stay aligned with `at`.
  const body = String(raw.body || "").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s/g, " ").toLowerCase();
  let at = body.indexOf(needle);
  if (at < 0) {
    // The scorer collapses whitespace; retry on a collapsed body with an offset map.
    const map = []; let flat = "";
    for (let i = 0; i < body.length; i++) { if (body[i] === " " && flat.endsWith(" ")) continue; map.push(i); flat += body[i]; }
    const j = flat.indexOf(needle);
    if (j < 0) return null;
    at = map[j];
  }
  let hit = null;
  for (const s of segs) if (Number(s.at) <= at) hit = s; else break;
  return hit;
}

/** The start second of the segment the excerpt is in, or null. */
export function videoExcerptSecond(raw, excerpt) {
  const hit = videoExcerptSegment(raw, excerpt);
  return hit ? Math.max(0, Math.floor(Number(hit.t) || 0)) : null;
}

/** watch?v=ID&t=NNs for a timed video record, else the plain link. */
export function videoTimestampLink(raw, excerpt, link = raw?.final_url || raw?.url) {
  const t = videoExcerptSecond(raw, excerpt);
  if (t === null || !link) return link;
  try {
    const u = new URL(link);
    if (!/(?:^|\.)youtube\.com$/.test(u.hostname) || !u.searchParams.get("v")) return link;
    return `https://www.youtube.com/watch?v=${u.searchParams.get("v")}&t=${t}s`;
  } catch { return link; }
}

/**
 * The record to hand the Locker writer for one candidate. A timed video record
 * gets its link (final_url) set to the second the candidate's cited excerpt is
 * spoken; every other record is returned as is.
 */
export function lockerRawFor(candidate, rec) {
  if (!rec?.segments?.length) return rec;
  const excerpt = citationExcerpts(candidate)[0] || candidate?.sources?.[0]?.excerpt;
  const link = videoTimestampLink(rec, excerpt);
  return link && link !== rec.final_url ? Object.freeze({ ...rec, final_url: link }) : rec;
}

// ── Long videos: scored in time windows ────────────────────────────────────
// A long official speech or hearing is many answers on many subjects. Read as
// one page, a clear position in one answer was cancelled by an aside or a
// passing counter-note twenty minutes later (R5 outliers → mixed, R16 needs
// it uncontested, R15 needs no conflicting lean anywhere on the page). A long
// video (≥ LONG_VIDEO_MIN_SEGMENTS own segments, or own speech spanning
// ≥ LONG_VIDEO_MIN_SECONDS) is therefore split into time windows of the
// politician's own segments — a new window after SCORE_WINDOW_SECONDS, or
// when someone else speaks for more than ANSWER_GAP_SECONDS (a new answer
// block) — and each window is scored on its own by the unchanged scorer.
// Per issue key:
//   · windows that read a clear side vote by window — windows with an explicit
//     statement first; a window read from implications only (a passing
//     counter-note) votes only when no window is explicit. The side more
//     windows read wins and its strongest window is the candidate; each window
//     on the other side costs WEIGHTS.outlierPenalty (R5's per-outlier cost)
//     but no longer flips it. An even split falls back to the whole-video read;
//   · with no clear window, the whole-video read is used, exactly as before
//     (so corroboration spread across windows still counts).
// Topic: the page topic still comes from the title. When the title names no
// issue (a generic "Full Committee Hearing"), a window whose own words clearly
// centre on one issue (WINDOW_TOPIC_MIN_HITS mentions, more than any other)
// is scored under that issue. Short videos are scored exactly as before.
export const LONG_VIDEO_MIN_SEGMENTS = 40;
export const LONG_VIDEO_MIN_SECONDS = 900;          // 15 minutes of own speech …
export const LONG_VIDEO_DURATION_MIN_SEGMENTS = 12; // … over at least this many segments
export const SCORE_WINDOW_SECONDS = 150;            // ~2.5 minutes per window
export const ANSWER_GAP_SECONDS = 45;               // silence (someone else talking) that closes an answer block
export const WINDOW_TOPIC_MIN_HITS = 3;

const CLEAR = (c) => c?.position === "support" || c?.position === "oppose";
/** Explicit (clear) statements a window candidate holds for its own side. */
const explicitFor = (c) => (c?.sources?.[0]?.statements || []).filter((s) => s.kind === "clear" && s.side === c.position).length;
const clockOf = (s) => { const n = Math.max(0, Math.floor(Number(s) || 0)), h = Math.floor(n / 3600), m = Math.floor((n % 3600) / 60), x = String(n % 60).padStart(2, "0"); return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`; };

/** Is this a video transcript record long enough to be scored in windows? */
export function isLongVideoRecord(rec) {
  if (rec?.type !== "video" || !Array.isArray(rec?.segments) || !rec.segments.length) return false;
  const segs = segmentSeconds(rec);
  if (segs.length >= LONG_VIDEO_MIN_SEGMENTS) return true;
  const span = Number(segs[segs.length - 1]?.t) - Number(segs[0]?.t);
  return segs.length >= LONG_VIDEO_DURATION_MIN_SEGMENTS && span >= LONG_VIDEO_MIN_SECONDS;
}

/**
 * The politician's own words split into time windows:
 * [{ index, start, end, body, segments: [{ t, at }] }] — `at` relative to the
 * window body, `t` seconds from the start of the video.
 */
export function videoWindows(rec, { windowSeconds = SCORE_WINDOW_SECONDS, gapSeconds = ANSWER_GAP_SECONDS } = {}) {
  const segs = segmentSeconds(rec);
  const body = String(rec?.body || "");
  const pieces = segs.map((s, i) => ({ t: Math.max(0, Math.floor(Number(s.t) || 0)), low: !!s.low, unflagged: !!s.unflagged, text: body.slice(Number(s.at) || 0, i + 1 < segs.length ? Number(segs[i + 1].at) || body.length : body.length).trim() }))
    .filter((p) => p.text);
  const out = [];
  let cur = null, prevT = null;
  for (const p of pieces) {
    if (!cur || p.t - cur.start >= windowSeconds || (prevT !== null && p.t - prevT > gapSeconds)) {
      if (cur) out.push(cur);
      cur = { index: out.length, start: p.t, end: p.t, body: "", segments: [] };
    }
    if (cur.body) cur.body += " ";
    cur.segments.push({ t: p.t, at: cur.body.length, ...(p.low ? { low: true } : {}), ...(p.unflagged ? { unflagged: true } : {}) });
    cur.body += p.text;
    cur.end = p.t;
    prevT = p.t;
  }
  if (cur) out.push(cur);
  return out;
}

/** Issue key a window's own words clearly centre on (rules-backed, no-pole keys excluded), else null. */
export function windowTopic(text) {
  const s = String(text || "");
  const hits = [];
  for (const t of SCORED_TOPICS) {
    if (!hasRulesFor(t) || NO_POLE_TOPICS.has(t)) continue;
    const re = TOPIC_RULES[t].mention;
    if (!re) continue;
    const n = (s.match(new RegExp(re.source, re.flags.includes("g") ? re.flags : re.flags + "g")) || []).length;
    if (n) hits.push([t, n]);
  }
  hits.sort((a, b) => b[1] - a[1]);
  return hits[0] && hits[0][1] >= WINDOW_TOPIC_MIN_HITS && (!hits[1] || hits[1][1] < hits[0][1]) ? hits[0][0] : null;
}

/** Does the title name an issue the scorer has rules for? */
function titleNamesTopic(title) {
  const s = String(title || "");
  return !!s && SCORED_TOPICS.some((t) => hasRulesFor(t) && TOPIC_RULES[t].mention && new RegExp(TOPIC_RULES[t].mention.source, TOPIC_RULES[t].mention.flags.replace("g", "")).test(s));
}

/** The page-shaped record for one window (same source, link and metadata; the window's words only). */
export function windowRecord(rec, w, of, topic = rec.topic) {
  return Object.freeze({
    ...rec,
    topic,
    body: w.body,
    body_chars: w.body.length,
    segments: w.segments,
    time_format: TIME_FORMAT,
    window: { index: w.index, of, start: w.start, end: w.end },
  });
}

/**
 * Score one record into Locker candidates: [{ candidate, raw }], `raw` being
 * the record to hand the Locker writer for it. Short videos and every other
 * record: logCandidateStances on the whole record, unchanged. Long videos:
 * scored in time windows (see above).
 */
export function scoreRecordCandidates(rec, { log = console.log } = {}) {
  return scoreWholeOrWindows(rec, { log }).map((x) => thirdPartyRule(uncertainSpeaker(x, rec, { log }), rec, { log }));
}

// ── Speaker confidence ─────────────────────────────────────────────────────
// A mixed video (others speak too) whose clear read rests on words the model
// could not attribute with confidence (`low` segments) is read as a mention,
// not a stance: when the cited segment is low, or at least
// LOW_SPEAKER_SHARE of the politician's segments are. Videos without
// speaker confidence (every older transcript) are unaffected.
export const LOW_SPEAKER_SHARE = 0.5;
const LEGACY_PROMPTS = new Set(["transcript-prompt-v1", "transcript-prompt-v2"]);
/** Did this record's transcript come from a prompt with no speaker confidence (v1 / v2, or unstamped)? */
export const predatesSpeakerConfidence = (rec) => !rec?.transcript?.prompt_version || LEGACY_PROMPTS.has(String(rec.transcript.prompt_version));
const toMention = (x, c, why, extra = {}) => {
  const candidate = {
    ...c,
    position: "no clear position",
    confidence: WEIGHTS.mentionOnlyConfidence,
    confidence_reason: `${c.confidence_reason}; read as a mention: ${why}`,
    ...extra,
  };
  delete candidate.stated_position;
  delete candidate.primary_kind;
  return { ...x, candidate };
};
function uncertainSpeaker(x, rec, { log }) {
  const c = x.candidate;
  if (!CLEAR(c) || rec?.type !== "video") return x;
  const t = rec.transcript || {};
  const mixed = Number(t.all_segments) > Number(t.own_segments);
  const segs = Array.isArray(rec.segments) ? rec.segments : [];
  const cited = videoExcerptSegment(x.raw, c.sources?.[0]?.excerpt);
  const id = `${rec.politician_id}|${c.topic}${rec.source_id ? "|" + rec.source_id : ""}`;
  const down = (why) => {
    log(`stance-score: SPEAKER UNCERTAIN ${id} — ${c.position} ${c.confidence} read as a mention: ${why}`);
    return toMention(x, c, why, { speaker_uncertain: { was: c.position, confidence: c.confidence } });
  };
  // No speaker label on the cited words: never assumed to be the politician.
  if (cited?.unflagged) return down("the transcriber gave no speaker label for the cited words");
  if (!mixed) return x;
  // Others speak in the video and the transcript has no speaker confidence at
  // all (made before prompt v3): the attribution cannot be checked. Such
  // transcripts are re-made over time (video-reprocess.mjs sweepStaleTranscripts).
  if (predatesSpeakerConfidence(rec)) return down("the transcript predates speaker confidence (prompt v1 / v2) in a video with other speakers; re-transcription pending");
  const lows = segs.filter((s) => s.low || s.unflagged).length;
  if (!lows) return x;
  const share = lows / segs.length;
  if (!cited?.low && share < LOW_SPEAKER_SHARE) return x;
  return down(`${cited?.low ? "the cited words are in a segment whose speaker the transcriber marked uncertain" : `${lows} of ${segs.length} of the politician's segments have an uncertain speaker`} in a video with other speakers`);
}

// ── Authentic third-party video (publisher allowlist) ──────────────────────
// A video uploaded by an allowlisted publisher (db/video-publishers.json), not
// by the politician. It counts only when EVERY check holds; the checks are
// stamped on the candidate (authenticity.checks) and the Locker item for audit:
//   · uploader_allowlisted — uploader on the allowlist (checked before queueing);
//   · named_in_title — the politician is named in the video title;
//   · transcript_current — transcribed with the current prompt (speaker confidence);
//   · speaker_high_confidence — the cited words are flagged as theirs with high
//     confidence, and under LOW_SPEAKER_SHARE of their segments are uncertain;
//   · corroborated — when the publisher's own transcript text is on the record,
//     the cited quote is in it (a mismatch reads as a mention).
// A failed check reads the item as a mention. With no corroboration the clear
// read is capped at THIRD_PARTY_UNCORROBORATED_MAX: a weak item, never strong.
export const THIRD_PARTY_UNCORROBORATED_MAX = 0.6;
const squash = (t) => foldText(t).replace(/[^a-z0-9' ]/g, " ").replace(/\s+/g, " ").trim();
export function quoteInText(text, excerpt) {
  const needle = squash(String(excerpt || "").replace(/…\s*$/, "")).slice(0, 80);
  if (needle.length < 12) return false;
  return squash(text).includes(needle);
}
export function thirdPartyRule(x, rec, { log = () => {} } = {}) {
  const a = rec?.authenticity;
  if (rec?.type !== "video" || a?.tier !== "third_party") return x;
  const c = x.candidate;
  const segs = Array.isArray(rec.segments) ? rec.segments : [];
  const checks = {
    uploader_allowlisted: a.uploader_allowlisted === true,
    named_in_title: a.named_in_title === true,
    transcript_current: rec.transcript?.prompt_version === TRANSCRIPT_PROMPT_VERSION,
    speaker_high_confidence: null,
    corroborated: null,
  };
  const stamp = (cand, extra = {}) => ({ ...cand, authenticity: { ...a, checks, ...extra } });
  if (!CLEAR(c)) return { ...x, candidate: stamp(c) };
  const cited = videoExcerptSegment(x.raw, c.sources?.[0]?.excerpt);
  const lows = segs.filter((s) => s.low || s.unflagged).length;
  checks.speaker_high_confidence = !!cited && !cited.low && !cited.unflagged && lows / Math.max(1, segs.length) < LOW_SPEAKER_SHARE;
  const text = rec.corroboration?.text;
  if (typeof text === "string" && text.trim()) checks.corroborated = quoteInText(text, c.sources?.[0]?.excerpt);
  const fail = !checks.uploader_allowlisted ? "the uploader is not on the publisher allowlist"
    : !checks.named_in_title ? "the politician is not named in the video title"
    : !checks.transcript_current ? "the transcript predates speaker confidence"
    : !checks.speaker_high_confidence ? "the cited words are not attributed to the politician with high confidence"
    : checks.corroborated === false ? "the quote does not match the publisher's own transcript"
    : null;
  const id = `${rec.politician_id}|${c.topic}${rec.source_id ? "|" + rec.source_id : ""}`;
  if (fail) {
    log(`stance-score: THIRD-PARTY VIDEO ${id} — ${c.position} ${c.confidence} read as a mention: ${fail}`);
    const m = toMention(x, c, `third-party video: ${fail}`);
    return { ...m, candidate: stamp(m.candidate, { passed: false, failed: fail }) };
  }
  if (checks.corroborated !== true && c.confidence > THIRD_PARTY_UNCORROBORATED_MAX) {
    log(`stance-score: THIRD-PARTY VIDEO ${id} — ${c.position} capped ${c.confidence} → ${THIRD_PARTY_UNCORROBORATED_MAX}: no publisher transcript corroborates the quote`);
    return { ...x, candidate: stamp({ ...c, confidence: THIRD_PARTY_UNCORROBORATED_MAX, confidence_reason: `${c.confidence_reason}; third-party video not corroborated by a publisher transcript: capped at ${THIRD_PARTY_UNCORROBORATED_MAX} (weak)` }, { passed: true, cap: "weak" }) };
  }
  return { ...x, candidate: stamp(c, { passed: true }) };
}

function scoreWholeOrWindows(rec, { log }) {
  if (!isLongVideoRecord(rec)) return logCandidateStances(rec, { log }).map((candidate) => ({ candidate, raw: rec }));
  const id = `${rec?.politician_id}${rec?.source_id ? "|" + rec.source_id : ""}`;
  const whole = logCandidateStances(rec, { log });
  const windows = videoWindows(rec);
  const generic = !titleNamesTopic(rec.title);
  const silent = () => {};
  const byTopic = new Map(); // topic → [{ candidate, raw, w }]
  for (const w of windows) {
    const wt = generic ? windowTopic(w.body) : null;
    const topic = wt && hasRulesFor(wt) ? wt : rec.topic;
    const wr = windowRecord(rec, w, windows.length, topic);
    for (const c of logCandidateStances(wr, { log: silent })) {
      if (!CLEAR(c)) continue;
      if (!byTopic.has(c.topic)) byTopic.set(c.topic, []);
      byTopic.get(c.topic).push({ candidate: c, raw: wr, w });
    }
  }
  const out = [];
  const used = new Set();
  for (const [topic, list] of byTopic) {
    // Windows with an explicit statement for their side vote first; windows
    // read from implications only are notes, and vote only when no window is explicit.
    const explicitList = list.filter((x) => explicitFor(x.candidate) > 0);
    const voters = explicitList.length ? explicitList : list;
    const n = { support: 0, oppose: 0 };
    for (const x of voters) n[x.candidate.position]++;
    if (n.support === n.oppose) {
      log(`stance-score: WINDOWS ${id}|${topic} — ${n.support} ${explicitList.length ? "explicit " : ""}window(s) read support, ${n.oppose} oppose: even split, the whole-video read stands`);
      continue;
    }
    const side = n.support > n.oppose ? "support" : "oppose";
    const counter = list.filter((x) => x.candidate.position !== side).length;
    n[side] = list.filter((x) => x.candidate.position === side).length;
    const best = voters.filter((x) => x.candidate.position === side)
      .sort((a, b) => (b.candidate.confidence - a.candidate.confidence) || (a.w.index - b.w.index))[0];
    const c = best.candidate;
    const confidence = Math.round(Math.max(0, c.confidence - WEIGHTS.outlierPenalty * counter) * 100) / 100;
    const note = `scored in time window ${best.w.index + 1}/${windows.length} (${clockOf(best.w.start)}–${clockOf(best.w.end)}) of a long video; ${n[side]} window(s) read ${side}${counter ? `, ${counter} read the other side (−${WEIGHTS.outlierPenalty} each, R5)` : ", none the other side"}`;
    const candidate = {
      ...c,
      confidence,
      confidence_reason: `${c.confidence_reason}; ${note}`,
      sources: [{ ...c.sources[0], window: { index: best.w.index, of: windows.length, start: best.w.start, end: best.w.end }, windows_for: n[side], windows_against: counter }],
      ...(topic !== rec.topic ? { page_topic: rec.topic } : {}),
      windowed: true,
    };
    const wasWhole = whole.find((x) => x.topic === topic);
    log(`stance-score: WINDOWS ${id}|${topic} → ${side.toUpperCase()} ${confidence} — ${note}${wasWhole ? ` (whole video read ${wasWhole.position} ${wasWhole.confidence})` : " (whole video gave no candidate)"}`);
    out.push({ candidate, raw: best.raw });
    used.add(topic);
  }
  for (const c of whole) if (!used.has(c.topic)) out.push({ candidate: c, raw: rec });
  // The page's own topic first, as logCandidateStances orders them.
  out.sort((a, b) => (a.candidate.topic === rec.topic ? 0 : 1) - (b.candidate.topic === rec.topic ? 0 : 1));
  log(`stance-score: ${id} long video — ${windows.length} time window(s) scored separately; ${used.size} issue(s) read from a window${generic ? " (generic title: a window may set its own issue)" : ""}`);
  return out;
}

// ── Scoring hook (same path as campaign pages) ─────────────────────────────

/**
 * Score a stored record and hand every candidate to the Locker writer —
 * logCandidateStances + maybeWriteLockerItem, exactly what the raw-ingest
 * cron does for a page (long videos: per time window, scoreRecordCandidates).
 * Returns the writes.
 */
export async function scoreIntoLocker(rec, { lockerStore, gt = null, flags = null, log = console.log } = {}) {
  const scored = scoreRecordCandidates(rec, { log });
  const writes = [];
  if (!lockerStore) return { candidates: scored.length, writes };
  if (!scored.length) {
    log(`evidence-locker: SKIP ${rec?.politician_id}|${rec?.topic}${rec?.source_id ? "|" + rec.source_id : ""} — no scored candidate`);
    return { candidates: 0, writes };
  }
  for (const { candidate: c, raw } of scored) {
    const w = await maybeWriteLockerItem(c, lockerRawFor(c, raw), { store: lockerStore, gt, log, flags });
    if (w.written) writes.push({ key: w.key, politician_id: c.politician_id, topic: c.topic, strength: w.item?.strength, confidence: w.item?.confidence, link: w.item?.link });
  }
  return { candidates: scored.length, writes };
}

// ── The background worker ───────────────────────────────────────────────────

export async function acquireLock(store, nowMs, ttl = LOCK_TTL_MS) {
  const doc = { until: nowMs + ttl, taken_at: new Date(nowMs).toISOString() };
  try {
    const r = await store.setJSON(LOCK_KEY, doc, { onlyIfNew: true });
    if (!(r && r.modified === false)) return true;
    const cur = store.getWithMetadata ? await store.getWithMetadata(LOCK_KEY, { type: "json" }) : null;
    const held = cur?.data && typeof cur.data === "object" ? cur.data : null;
    if (held && Number(held.until) > nowMs) return false;
    // A stale lock (a run that died): take it over, but only if nobody else just did.
    const r2 = await store.setJSON(LOCK_KEY, doc, cur?.etag ? { onlyIfMatch: cur.etag } : {});
    return !(r2 && r2.modified === false);
  } catch { return false; }
}
export async function releaseLock(store) { try { await store.delete(LOCK_KEY); } catch { /* expires on its own */ } }

/**
 * Work the queue once. Never throws. Per queued video: use the cache if it is
 * already there, else transcribe and cache it; then, when the politician
 * speaks in it, store the page-shaped raw record and run `onRecord` on it.
 * Returns a summary.
 */
export async function processTranscriptQueue({
  store, rawStore, onRecord, generate = geminiGenerate, nameOf = (pid) => nameFromId(pid), tierOf = null,
  max = TRANSCRIBE_PER_RUN, concurrency = TRANSCRIBE_CONCURRENCY, budgetMs = TRANSCRIBE_BUDGET_MS,
  now = () => new Date(), log = console.log, lock = true,
  callDelayMs = TRANSCRIBE_CALL_DELAY_MS, sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  callTimeoutMs = TRANSCRIBE_CALL_TIMEOUT_MS, clock = Date.now,
} = {}) {
  const summary = { locked: false, picked: 0, transcribed: 0, cache_hits: 0, recorded: 0, no_own_speech: 0, failed: 0, retry_later: 0, deferred: 0, remaining: 0, records: [] };
  if (!store) return summary;
  const started = clock();
  if (lock && !(await acquireLock(store, now().getTime()))) {
    summary.locked = true;
    log("video-transcribe: another run holds the worker lock — nothing to do");
    return summary;
  }
  try {
    let keys = [];
    try { keys = ((await store.list({ prefix: "queue/" }))?.blobs || []).map((b) => b.key); } catch (e) { log(`video-transcribe: queue unreadable — ${e?.message || e}`); }
    // Read every queued entry and work the highest-priority ones first (orderQueue).
    const rows = [];
    for (let i = 0; i < keys.length; i += 16) {
      rows.push(...await Promise.all(keys.slice(i, i + 16).map(async (key) => ({ key, entry: await getJSON(store, key) }))));
    }
    const batch = orderQueue(rows, { tierOf }).slice(0, max);
    summary.picked = batch.length;
    if (batch.length) log(`video-transcribe: queue order — ${batch.map((r) => `${r.entry?.video_id || r.key} (${["hearing/floor", "C-SPAN", "official", "campaign"][queueKindRank(r.entry)]})`).join(", ")} first of ${keys.length}`);
    // Gemini rate limit: space the transcription calls out. Cache hits make no
    // call, so they never wait; the first call of a run starts at once.
    let callsMade = 0;
    let gate = Promise.resolve();
    summary.retranscribed = 0;
    // A call never STARTS past the budget (checked after its pause): the
    // video stays queued, untouched, for the next run.
    const DEFERRED = { ok: false, deferred: true, error: "time budget reached before the call" };
    const throttled = (f) => {
      const run = gate.then(async () => {
        if (clock() - started > budgetMs) return DEFERRED;
        if (callsMade > 0 && callDelayMs > 0) await sleep(callDelayMs);
        if (clock() - started > budgetMs) return DEFERRED;
        callsMade++;
        return f();
      });
      gate = run.catch(() => {});
      return run;
    };
    const one = async ({ key, entry }) => {
      const videoId = entry?.video_id;
      if (!videoId || !entry?.src?.politician_id) { try { await store.delete(key); } catch {} return; }
      const pid = entry.src.politician_id;
      // C-SPAN is not a source: an entry queued before that is dropped, no transcription call.
      if (isCspanSource({ sourceType: entry.src.source_type })) {
        log(`video-transcribe: SKIP ${pid} ${watchUrl(videoId)} — C-SPAN video is not used as a source; queue entry dropped`);
        try { await store.delete(key); } catch {}
        return;
      }
      let doc = await readTranscript(store, videoId);
      // Re-transcription (requestRetranscribe): the cached doc is set aside —
      // unless it is already at the current versions and no force was asked.
      let previous = null;
      if (doc && entry.retranscribe) {
        const v = transcriptVersionOf(doc);
        if (v.current && !entry.retranscribe.force) log(`video-transcribe: RE-TRANSCRIBE SKIP ${pid} ${watchUrl(videoId)} — already at ${v.prompt_version} / ${v.schema_version}`);
        else {
          previous = { prompt_version: v.prompt_version, schema_version: v.schema_version, status: doc.status || null, transcribed_at: doc.transcribed_at || null, segments: (doc.segments || []).length, reason: entry.retranscribe.reason || null };
          log(`video-transcribe: RE-TRANSCRIBE ${pid} ${watchUrl(videoId)} — ${v.prompt_version} / ${v.schema_version} → ${TRANSCRIPT_PROMPT_VERSION} / ${TRANSCRIPT_SCHEMA_VERSION}${entry.retranscribe.reason ? ` (${entry.retranscribe.reason})` : ""}`);
          doc = null;
        }
      }
      if (doc) summary.cache_hits++;
      else {
        const name = entry.name || nameOf(pid);
        const tr = await throttled(() => transcribeVideo(videoId, { name, generate, timeoutMs: callTimeoutMs }));
        if (tr.deferred) {
          summary.deferred++;
          log(`video-transcribe: DEFER ${pid} ${watchUrl(videoId)} — time budget reached; waits in the queue for the next run`);
          return;
        }
        let readTo = MAX_TRANSCRIBE_SECONDS, windowsRead = 1;
        // Hearings: little of the member in the first window → read the next ones.
        if (tr.ok && isHearingEntry(entry)) {
          while (windowsRead <= HEARING_EXTRA_WINDOWS && tr.segments.length) {
            const own = tr.segments.filter((s) => s.own).length;
            const last = tr.segments[tr.segments.length - 1].t;
            if (own >= HEARING_MIN_OWN_SEGMENTS) break;
            if (last < readTo - 120) { log(`video-transcribe: HEARING ${pid} ${watchUrl(videoId)} — ${own} own segment(s), the video ends before ${Math.round(readTo / 60)} min; no further window`); break; }
            if (clock() - started > budgetMs) { log(`video-transcribe: HEARING ${pid} ${watchUrl(videoId)} — time budget reached; no further window`); break; }
            const startSeconds = readTo;
            const more = await throttled(() => transcribeVideo(videoId, { name, generate, startSeconds, maxSeconds: MAX_TRANSCRIBE_SECONDS, timeoutMs: callTimeoutMs }));
            if (more.deferred) { log(`video-transcribe: HEARING ${pid} ${watchUrl(videoId)} — time budget reached; no further window`); break; }
            if (!more.ok) { log(`video-transcribe: HEARING ${pid} ${watchUrl(videoId)} — window ${Math.round(startSeconds / 60)}–${Math.round((startSeconds + MAX_TRANSCRIBE_SECONDS) / 60)} min failed (${more.error}); keeping what was read`); break; }
            windowsRead++;
            readTo = startSeconds + MAX_TRANSCRIBE_SECONDS;
            const seen = new Set(tr.segments.map((s) => `${s.t}|${s.text}`));
            const added = more.segments.filter((s) => s.t >= startSeconds - 5 && !seen.has(`${s.t}|${s.text}`));
            log(`video-transcribe: HEARING ${pid} ${watchUrl(videoId)} — ${own} own segment(s) in the first ${Math.round(startSeconds / 60)} min; read ${Math.round(startSeconds / 60)}–${Math.round(readTo / 60)} min: ${added.length} segment(s), ${added.filter((s) => s.own).length} by ${name}`);
            if (!added.length) break;
            tr.segments = [...tr.segments, ...added].sort((a, b) => a.t - b.t);
            tr.text = tr.segments.map((s) => s.text).join(" ");
          }
        }
        if (!tr.ok) {
          const attempts = (Number(entry.attempts) || 0) + 1;
          if (attempts < MAX_ATTEMPTS) {
            summary.retry_later++;
            log(`video-transcribe: FAIL ${pid} ${watchUrl(videoId)} — ${tr.error} (attempt ${attempts}/${MAX_ATTEMPTS}, kept in the queue)`);
            try { await store.setJSON(key, { ...entry, attempts, last_error: tr.error }); } catch {}
            return;
          }
          summary.failed++;
          if (previous) {
            // A re-transcription that keeps failing never replaces a good transcript.
            log(`video-transcribe: RE-TRANSCRIBE GAVE UP ${pid} ${watchUrl(videoId)} — ${tr.error} after ${attempts} attempts; the ${previous.prompt_version} transcript is kept`);
            try { await store.delete(key); } catch {}
            return;
          }
          doc = { video_id: videoId, status: "failed", error: tr.error, attempts, provider: TRANSCRIPT_PROVIDER, model: TRANSCRIPT_MODEL, prompt_version: TRANSCRIPT_PROMPT_VERSION, schema_version: TRANSCRIPT_SCHEMA_VERSION, transcribed_at: now().toISOString() };
          log(`video-transcribe: GAVE UP ${pid} ${watchUrl(videoId)} — ${tr.error} after ${attempts} attempts`);
        } else {
          summary.transcribed++;
          if (previous) summary.retranscribed++;
          const own = tr.segments.filter((s) => s.own).length;
          doc = { video_id: videoId, politician_id: pid, status: tr.segments.length ? "ok" : "empty", provider: TRANSCRIPT_PROVIDER, model: TRANSCRIPT_MODEL, prompt_version: TRANSCRIPT_PROMPT_VERSION, schema_version: TRANSCRIPT_SCHEMA_VERSION, transcribed_at: now().toISOString(), speaker: name, max_seconds: readTo, ...(windowsRead > 1 ? { windows_read: windowsRead } : {}), time_format: TIME_FORMAT, segments: tr.segments,
            ...(previous ? { previous } : {}) };
          log(`video-transcribe: OK ${pid} ${watchUrl(videoId)} — ${tr.segments.length} segment(s), ${own} by ${name}`);
        }
        try { await store.setJSON(cacheKey(videoId), doc); } catch (e) { log(`video-transcribe: cache write failed for ${videoId} — ${e?.message || e}`); }
      }
      if (hasOwnSpeech(doc) && rawStore) {
        const rec = buildVideoRecord({ src: entry.src, videoId, title: entry.title, doc, fetchedAt: now().toISOString(), published: entry.published, channel: entry.channel });
        const rk = videoRecordKey(entry.src, videoId);
        try {
          await rawStore.setJSON(rk, rec);
          summary.recorded++;
          summary.records.push(rk);
          log(`video-transcribe: RECORD ${pid} ${watchUrl(videoId)} → raw-ingest/${rk} (${rec.body_chars} chars, ${rec.segments.length} timed segment(s), tier 2)`);
          if (onRecord) {
            try { await onRecord(Object.freeze({ ...rec, key: rk, ...(previous ? { retranscribed: previous } : {}) })); }
            catch (e) { log(`video-transcribe: hook error for ${rk} — ${e?.message || e}`); }
          }
        } catch (e) { log(`video-transcribe: raw record not written for ${videoId} — ${e?.message || e}`); return; }
      } else if (doc?.status !== "failed") {
        summary.no_own_speech++;
        log(`video-transcribe: NO OWN SPEECH ${pid} ${watchUrl(videoId)} — stays a mention (description only)`);
      }
      try { await store.delete(key); } catch {}
    };
    for (let i = 0; i < batch.length; i += concurrency) {
      if (clock() - started > budgetMs) { log("video-transcribe: time budget reached — the rest waits for the next run"); break; }
      await Promise.all(batch.slice(i, i + concurrency).map((k) => one(k).catch((e) => log(`video-transcribe: error on ${k.key} — ${e?.message || e}`))));
    }
    try { summary.remaining = ((await store.list({ prefix: "queue/" }))?.blobs || []).length; } catch {}
    summary.elapsed_ms = clock() - started;
    log(`video-transcribe: run — ${summary.picked} picked · ${summary.transcribed} transcribed · ${summary.cache_hits} from cache · ${summary.recorded} scored record(s) · ${summary.no_own_speech} without the politician's words · ${summary.retry_later} retry later · ${summary.failed} given up${summary.deferred ? ` · ${summary.deferred} deferred (time budget)` : ""} · ${summary.remaining} left in the queue · ${Math.round(summary.elapsed_ms / 1000)} s of the ${Math.round(budgetMs / 60_000)}-min budget`);
    return summary;
  } finally {
    if (lock) await releaseLock(store);
  }
}
