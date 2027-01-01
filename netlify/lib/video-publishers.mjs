// video-publishers.mjs — publisher channels (db/video-publishers.json) that
// the ingestion cron reads to discover videos. Discovery only: a video found
// here goes through the same identity checks as a video from any other
// channel (video-identity.mjs). C-SPAN is never a publisher here (isCspanSource).
import FILE from "../../db/video-publishers.json" with { type: "json" };
import { isCspanSource } from "./page-ownership.mjs";


/** The discovered publisher channels ([{ name, channel_id, handle, kind }]); C-SPAN rows are dropped. */
export const VIDEO_PUBLISHERS = Object.freeze((FILE?.publishers || [])
  .filter((p) => p && /^UC[A-Za-z0-9_-]{22}$/.test(String(p.channel_id || "")) && /^@/.test(String(p.handle || "")) && p.name)
  .filter((p) => !isCspanSource({ sourceType: p.name }))
  .map((p) => Object.freeze({ ...p })));

/** Publisher channels in the shape the channel discovery reads (kind "publisher"). */
export const PUBLISHER_CHANNELS = Object.freeze(VIDEO_PUBLISHERS.map((p) => Object.freeze({ channel_id: p.channel_id, label: p.name, handle: p.handle, chamber: null, committee: null, kind: "publisher", publisher_kind: p.kind })));

/** Newest matching videos per publisher per hourly check that may be queued (bounded discovery). */
export const PUBLISHER_MAX_PER_PASS = 2;
