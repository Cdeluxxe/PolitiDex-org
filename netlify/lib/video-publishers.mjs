// ─────────────────────────────────────────────────────────────────────────────
// video-publishers.mjs — the allowlist of established third-party video
// publishers (db/video-publishers.json) and the uploader / name checks the
// video path runs before a third-party video is ever queued for transcription.
// ─────────────────────────────────────────────────────────────────────────────
// A video does not have to be on the politician's own channel to show what
// they said, but it must be authentic: uploaded by an allowlisted publisher
// (both the oEmbed author URL and the author name must match the row), and
// naming the politician in its title. The scoring-side checks (speaker
// confidence, corroboration, the weak cap) are in video-transcripts.mjs
// thirdPartyRule. C-SPAN is never a publisher here (isCspanSource).
import FILE from "../../db/video-publishers.json" with { type: "json" };
import { isCspanSource } from "./page-ownership.mjs";

const norm = (s) => String(s || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const handleOf = (url) => { const m = /youtube\.com\/(@[A-Za-z0-9._-]+)/i.exec(String(url || "")); return m ? m[1].toLowerCase() : ""; };
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The allowlisted publishers ([{ name, channel_id, handle, kind }]); C-SPAN rows are dropped. */
export const VIDEO_PUBLISHERS = Object.freeze((FILE?.publishers || [])
  .filter((p) => p && /^UC[A-Za-z0-9_-]{22}$/.test(String(p.channel_id || "")) && /^@/.test(String(p.handle || "")) && p.name)
  .filter((p) => !isCspanSource({ sourceType: p.name }))
  .map((p) => Object.freeze({ ...p })));

/** Publisher channels in the shape the channel discovery reads (kind "publisher"). */
export const PUBLISHER_CHANNELS = Object.freeze(VIDEO_PUBLISHERS.map((p) => Object.freeze({ channel_id: p.channel_id, label: p.name, handle: p.handle, chamber: null, committee: null, kind: "publisher", publisher_kind: p.kind })));

/** Newest matching videos per publisher per hourly check that may be queued (bounded discovery). */
export const PUBLISHER_MAX_PER_PASS = 2;

/** The allowlisted publisher that uploaded a video ({ channelUrl, channel } from oEmbed), else null. Both handle (or channel id) AND name must match. */
export function publisherForUploader(meta, list = VIDEO_PUBLISHERS) {
  const h = handleOf(meta?.channelUrl);
  const n = norm(meta?.channel);
  const idm = /youtube\.com\/channel\/(UC[A-Za-z0-9_-]{22})/.exec(String(meta?.channelUrl || ""));
  return list.find((p) => ((h && p.handle.toLowerCase() === h) || (idm && idm[1] === p.channel_id)) && norm(p.name) === n) || null;
}

/** Is the politician named in this title (first and last name, optional middle initials between)? */
export function namedInTitle(title, name) {
  const words = norm(name).replace(/[^a-z' -]/g, " ").split(" ").filter(Boolean).filter((w) => !/^(?:jr|sr|ii|iii|iv)$/.test(w));
  if (words.length < 2) return false;
  const first = words[0], last = words[words.length - 1];
  return new RegExp("\\b" + esc(first) + "\\s+(?:[a-z]\\.?\\s+)*" + esc(last) + "\\b").test(norm(title).replace(/[^a-z' .-]/g, " "));
}
