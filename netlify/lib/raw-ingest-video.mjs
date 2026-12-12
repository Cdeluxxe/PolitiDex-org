// ─────────────────────────────────────────────────────────────────────────────
// raw-ingest-video.mjs — video + speech sources for the raw-ingest rotation
// ─────────────────────────────────────────────────────────────────────────────
// Until this pass the scheduled rotation read web pages only (homepages, press
// releases, issue pages). Hearings, floor speeches and a member's own video
// posts never reached the frontier, so they were never pulled or scored. This
// module adds that path. It runs for EVERY politician the normal raw-ingest
// run plans (the raw-ingest allow-list is off by default). Each politician's
// configuration is either hand-written in VIDEO_SPEECH_SOURCES (Thomas Massie,
// with verified channel ids — used exactly as before) or derived from the
// ingest roster by videoSpeechConfigFromRoster:
//   · member channel feed — only channel ids already verified on the roster
//     (a "youtube" source with a channel_id); none are guessed;
//   · (C-SPAN search was dropped: C-SPAN is not a source — see isCspanSource);
//   · GovInfo floor speeches / hearings — sitting House / Senate members only
//     (chamber from the member map, else the official .house.gov /
//     .senate.gov host); the speaking-turn match uses their surname;
//   · Facebook — never queued while no Facebook access is configured.
// VIDEO_SPEECH_ALLOW_LIST is a dormant switch: when it holds ids, only those
// politicians get this path. It defaults to [] (off → whole roster).
//
// DISCOVERY (discoverVideoSpeech) — at most once per VIDEO_DISCOVERY_INTERVAL_MS
// per politician (a small state doc in the rotation store remembers when), so
// the every-minute cron never hammers YouTube or GovInfo. New URLs are queued
// into the SAME per-politician frontier the web-page harvest fills, as
// frontier entries with a video / speech source class:
//   · youtube_video (member channel) — recent uploads from the member's own
//     YouTube channel, read from its public channel feed (no key needed). The
//     channel id is the one the channel's own feed reports for its handle.
//     When the feed fails and a YouTube Data API key is set, the channel's
//     uploads playlist is read through the API instead.
//   · (youtube_video from C-SPAN — no longer discovered, pulled or transcribed.)
//   · floor_speech — the member's own House floor remarks and extensions of
//     remarks in the Congressional Record (GovInfo search, CREC collection).
//   · hearing_transcript — published House hearing transcripts that list the
//     member (GovInfo search, CHRG collection).
//   GovInfo search uses the api.data.gov key the site already has
//   (GOVINFO_API_KEY, else CONGRESS_GOV_API_KEY). The stored URL is always the
//   public govinfo.gov page, never one carrying a key.
//   · youtube_video (committee / conference channel) — recent uploads of a
//     short, verified list of official committee channels and the two Senate
//     party conference channels (INSTITUTIONAL_CHANNELS), each queued for the
//     one roster member its title names (else, for a hearing, the committee
//     chair). Checked hourly per channel; same frontier, same transcript queue.
//   · Facebook video posts are an eligible class, but Facebook shows no posts
//     to an anonymous fetch and its videos cannot be handed to the transcriber
//     by URL, so with no Facebook access configured they are logged as
//     unavailable and nothing is queued.
//
// SELECTION (addVideoSpeechSources) — up to VIDEO_SPEECH_PER_POLITICIAN
// unfetched video / speech frontier entries per planned politician join the
// pull list, newest first, only in FREE slots under the unchanged per-run and
// per-politician caps (nothing already planned is displaced, so the official
// pages stay in the run). The web-page fresh selection skips these entries.
//
// PULL — youtube_video goes through the existing pullYouTubeVideo (transcript
// cache → page-shaped record → scorer + Locker; no transcript yet → queued for
// the background transcriber, which scores it the same way once transcribed;
// a failed transcription is logged and skipped). floor_speech /
// hearing_transcript are fetched here (pullSpeechTranscript): only the
// member's own speaking turns become the record body, then the same onRecord
// hook (scorer + Locker writer) every page goes through runs on it.

import { createHash } from "node:crypto";
import { parseYouTubeFeed, youtubeFeedUrl, youtubeWatchUrl } from "./raw-ingest-social.mjs";
import { topicHits, normUrl } from "./raw-ingest-fresh.mjs";
import { hasRulesFor } from "./stance-score-core.mjs";
import { describeFetchError } from "./raw-ingest-hosts.mjs";
import { isCspanSource } from "./page-ownership.mjs";
import { PUBLISHER_CHANNELS, PUBLISHER_MAX_PER_PASS } from "./video-publishers.mjs";
import { wordGapRank, GAP_RANK } from "./raw-ingest-word-gap.mjs";
import MEMBER_MAP from "../../db/vr-member-map.json" with { type: "json" };

export const VIDEO_SPEECH_STATE_KEY = "video-speech-discovery.json";
export const VIDEO_DISCOVERY_INTERVAL_MS = 60 * 60_000;   // one discovery pass per politician per hour
export const VIDEO_DISCOVERY_TIMEOUT_MS = 6_000;          // per discovery request
export const VIDEO_DISCOVERY_PER_SOURCE = 5;              // newest items read per channel / search
export const VIDEO_SPEECH_PER_POLITICIAN = 2;             // video / speech pulls per politician per run (inside the caps)
export const SPEECH_FETCH_TIMEOUT_MS = 12_000;
export const MAX_SPEECH_BODY_CHARS = 200_000;

export const VIDEO_SPEECH_CLASSES = {
  youtube_video: "YouTube video — member channel upload (transcribed, member's own words scored)",
  floor_speech: "House floor remarks / extension of remarks in the Congressional Record (member's own turns scored)",
  hearing_transcript: "published House hearing transcript (member's own turns scored)",
  facebook_video: "video post on the member's own Facebook page (not available: no Facebook access configured)",
};

const UA = "PolitiDex raw-ingest (+https://politidex.fyi/crawler)";
const VS_PREFIX = "fresh-vs-";

// Dormant allow-list for this path alone. [] (or null) → every planned
// politician with a usable configuration; ids here → only those.
export const VIDEO_SPEECH_ALLOW_LIST = [];

// Hand-written per-politician configuration (verified channel ids). These
// win over anything derived from the roster.
export const VIDEO_SPEECH_SOURCES = {
  massie: {
    name: "Thomas Massie",
    surname: "Massie",
    chamber: "house",
    default_topic: "cost_living",
    youtube_channels: [
      // Verified: https://www.youtube.com/feeds/videos.xml?user=RepThomasMassie
      // reports this channel id; oEmbed author of its uploads is @RepThomasMassie.
      { channel_id: "UCpmXOtvvXC3GE8o9VxYNK7g", handle: "@RepThomasMassie", label: "member channel" },
    ],
    search_channels: [], // C-SPAN is not a source (isCspanSource); no search channels
    govinfo: { collections: ["CREC", "CHRG"] },
    facebook_pages: [],
  },
};

// ── Committee and conference channels (institutional) ─────────────────────
// Hearings and floor remarks posted by the institutions themselves, not by a
// member. Each channel id below was read from the channel page the
// committee's own website links to (or, for the two Senate conference
// channels, the channel page itself), and its public feed was checked to
// carry hearings / markups / floor remarks (2026-11-27). Chosen for the
// committees tier-1 / tier-2 roster members sit on most (db/person-committees.json):
// the House committees with an official full-hearing channel, and Senate
// Commerce — the Senate committee with the most tier-1 / tier-2 members.
// Most other Senate committees stream on senate.gov, not YouTube. Neither
// chamber publishes an official floor-proceedings channel on YouTube (House
// floor video is on live.house.gov, Senate floor video on senate.gov; both
// reach the frontier through the C-SPAN search). For Senate floor remarks
// the two party conference channels are used as a balanced pair.
//
// A channel video joins the frontier of ONE roster politician — the cached
// transcript is per video id and marks one speaker's words — chosen as:
//   1. a member the title names (full name, or an office / committee title +
//      surname), restricted to the channel's chamber and, for a committee
//      channel, to that committee's members; lowest roster tier first;
//   2. otherwise, for a hearing / markup on a committee channel, the
//      committee's chair when they are on the roster (at most
//      INSTITUTIONAL_CHAIR_FALLBACK_PER_PASS per channel per pass);
//   3. otherwise nothing is queued (logged).
export const INSTITUTIONAL_CHANNELS = [
  // House committees (official site → channel)
  { channel_id: "UCdvbanLNRlC0Af1QWeJ9foA", label: "House Judiciary Committee", chamber: "house", committee: "JU00", kind: "committee", site: "judiciary.house.gov" },
  { channel_id: "UCn8TJ6Tyq2aGvhybME_itDQ", label: "House Oversight Committee", chamber: "house", committee: "GO00", kind: "committee", site: "oversight.house.gov" },
  { channel_id: "UC5s1kIfkfWbap31d5ef-VtQ", label: "House Energy and Commerce Committee", chamber: "house", committee: "IF00", kind: "committee", site: "energycommerce.house.gov" },
  { channel_id: "UCD506yORW2voSanqEgLOUIQ", label: "House Armed Services Committee", chamber: "house", committee: "AS00", kind: "committee", site: "armedservices.house.gov" },
  { channel_id: "UC8FSgDMEzdK7j3lsQ4G4L0A", label: "House Ways and Means Committee", chamber: "house", committee: "WM00", kind: "committee", site: "waysandmeans.house.gov" },
  { channel_id: "UCMaSlF09S0fpoRshS2t_7XA", label: "House Appropriations Committee", chamber: "house", committee: "AP00", kind: "committee", site: "appropriations.house.gov" },
  { channel_id: "UChdT2snPVxfp2m8n4VDdMag", label: "House Homeland Security Committee", chamber: "house", committee: "HM00", kind: "committee", site: "homeland.house.gov" },
  { channel_id: "UCtxAmeCl0xtSuo7tHZpgcQA", label: "House Foreign Affairs Committee", chamber: "house", committee: "FA00", kind: "committee", site: "foreignaffairs.house.gov" },
  // Senate committee (official site → channel)
  { channel_id: "UC0lKQz7pObyGEYLz-CIUvUw", label: "Senate Commerce Committee", chamber: "senate", committee: "SSCM00", kind: "committee", site: "commerce.senate.gov" },
  // Senate floor remarks — the two party conferences, as a pair
  { channel_id: "UCAdyfSY2oRwNIB4LddDYZJA", label: "Senate Republicans", chamber: "senate", committee: null, kind: "conference" },
  { channel_id: "UCpgILFSGxY-9mQR79fLSt2A", label: "Senate Democrats", chamber: "senate", committee: null, kind: "conference" },
];
export const INSTITUTIONAL_CHAIR_FALLBACK_PER_PASS = 2;
const CHANNEL_STATE_PREFIX = "channel:";
const CHAIR_TITLE = /^(?:chair|chairman|chairwoman)$/i;

/** Source type of an institutional channel video ("official House committee video (House Judiciary Committee) — hearing"). */
export function institutionalSourceType(ch, kind = "") {
  // An allowlisted publisher (db/video-publishers.json) is a third party, never "official".
  if (ch.kind === "publisher") return `third-party video (${ch.label}) — ${kind || ch.publisher_kind || "news"}`;
  const ch2 = ch.chamber === "senate" ? "Senate" : "House";
  const base = ch.kind === "conference" ? `official ${ch2} party conference video (${ch.label})` : `official ${ch2} committee video (${ch.label})`;
  return kind ? `${base} — ${kind}` : base;
}

/** Kind of a committee / conference video: a committee video that is neither floor speech nor hearing by title is still a hearing clip. */
export function institutionalKind(ch, title) {
  const k = speechKindOf(title);
  return ch.kind === "committee" && k === "video post" ? "hearing" : k;
}

/**
 * Who can be matched in institutional channel titles: one row per roster
 * politician with a usable video configuration — { politician_id, cfg,
 * name_re, chamber, committees (top-level codes), chairs, tier }.
 * `committees` is db/person-committees.json; `members` the member map list.
 */
export function institutionalMembers(roster = [], { members = [], committees = null, configs = null } = {}) {
  const bySlug = new Map();
  for (const m of members || []) if (m?.slug && (m.serving119 !== false || !bySlug.has(m.slug))) bySlug.set(m.slug, m);
  const codes = committees?.committees || {};
  const out = [];
  const seen = new Set();
  for (const row of roster || []) {
    const pid = String(row?.politician_id || "");
    if (!pid || seen.has(pid)) continue;
    seen.add(pid);
    const member = bySlug.get(pid) || null;
    const cfg = (configs && configs[pid]) || VIDEO_SPEECH_SOURCES[pid] || videoSpeechConfigFromRoster(row, { member });
    if (!cfg?.surname) continue;
    const chamber = cfg.chamber || chamberForRow(row, member);
    if (!chamber) continue;
    const firsts = [...new Set([nameParts(row.name)?.first, nameParts(member?.name)?.first, nameParts(cfg.name)?.first].filter(Boolean))];
    const office = "(?:rep|sen|senator|representative|congressman|congresswoman|chair|chairman|chairwoman|ranking member|leader|whip|speaker)\\.?";
    const name_re = new RegExp(`\\b(?:(?:${firsts.map(reEsc).join("|")})\\s+(?:[A-Z]\\.\\s+)?${reEsc(cfg.surname)}|${office}\\s+${reEsc(cfg.surname)})\\b`, "i");
    const tops = new Set(), chairs = new Set();
    for (const [code, title] of committees?.people?.[pid] || []) {
      const top = codes[code]?.[2] || code;
      tops.add(top);
      if (!codes[code]?.[2] && CHAIR_TITLE.test(String(title || ""))) chairs.add(code);
    }
    const tier = Number(row.tier);
    // Full name only (first + optional initial + surname): what an allowlisted publisher's title must carry.
    const full_re = new RegExp(`\\b(?:${firsts.map(reEsc).join("|")})\\s+(?:[A-Z]\\.\\s+)?${reEsc(cfg.surname)}\\b`, "i");
    out.push({ politician_id: pid, cfg: { ...cfg, chamber }, name_re, full_re, chamber, committees: tops, chairs, tier: Number.isFinite(tier) && tier > 0 ? tier : 9 });
  }
  return out;
}

/**
 * The one roster politician an institutional channel video is queued for:
 * { member, via: "title" | "chair" } or null (see INSTITUTIONAL_CHANNELS).
 */
export function matchInstitutionalVideo(video, ch, members = [], { allowChair = true } = {}) {
  const title = String(video?.title || "");
  // A publisher channel: any roster member named in full in the title; no chair fallback.
  if (ch.kind === "publisher") {
    const hit = members.filter((m) => m.full_re).map((m) => ({ m, at: title.search(m.full_re) })).filter((x) => x.at >= 0)
      .sort((a, b) => (a.m.tier - b.m.tier) || (a.at - b.at) || a.m.politician_id.localeCompare(b.m.politician_id));
    return hit.length ? { member: hit[0].m, via: "title" } : null;
  }
  const pool = members.filter((m) => m.chamber === ch.chamber && (!ch.committee || m.committees.has(ch.committee)));
  const named = pool.map((m) => ({ m, at: title.search(m.name_re) })).filter((x) => x.at >= 0)
    .sort((a, b) => (a.m.tier - b.m.tier) || (a.at - b.at) || a.m.politician_id.localeCompare(b.m.politician_id));
  if (named.length) return { member: named[0].m, via: "title" };
  if (allowChair && ch.kind === "committee" && ch.committee && institutionalKind(ch, title) === "hearing") {
    const chair = pool.filter((m) => m.chairs.has(ch.committee)).sort((a, b) => a.tier - b.tier)[0];
    if (chair) return { member: chair, via: "chair" };
  }
  return null;
}

/**
 * Discover institutional channel videos (each channel at most once per
 * `interval`, remembered in the same state doc under "channel:<id>") and turn
 * them into frontier entries for the politician each is matched to.
 * Returns { checked, entries, sources }; never throws.
 */
async function discoverInstitutional({ channels, members, st, at, fresh, fetch, youtubeKey, force, interval, log, meter = null }) {
  const out = { checked: [], entries: [], sources: [] };
  if (!channels?.length || !members?.length) return out;
  const inFrontier = new Set(Object.values(fresh.frontier || {}).flat().map((e) => normUrl(e.url)));
  const due = channels.filter((ch) => {
    const last = Date.parse(st.last[CHANNEL_STATE_PREFIX + ch.channel_id] || "");
    if (!force && Number.isFinite(last) && at.getTime() - last < interval) return false;
    return true;
  });
  if (!due.length) { log(`video/speech discovery: committee / conference channels — none due this pass (${channels.length} channel(s), checked hourly)`); return out; }
  const results = await Promise.all(due.map((ch) => memberChannelVideos(ch, { fetch, youtubeKey, meter }).then((r) => ({ ch, r }))));
  const taken = new Set();
  for (const { ch, r } of results) {
    out.checked.push(ch.channel_id);
    let queued = 0, unmatched = 0, chairs = 0;
    const publisher = ch.kind === "publisher";
    for (const v of r.items) {
      // Bounded: at most PUBLISHER_MAX_PER_PASS videos per publisher per hourly check.
      if (publisher && queued >= PUBLISHER_MAX_PER_PASS) break;
      const url = youtubeWatchUrl(v.video_id);
      const n = normUrl(url);
      if (fresh.seen?.[n] || inFrontier.has(n) || taken.has(n)) continue;
      const match = matchInstitutionalVideo(v, ch, members, { allowChair: chairs < INSTITUTIONAL_CHAIR_FALLBACK_PER_PASS });
      if (!match && publisher) { unmatched++; continue; }
      if (!match) { unmatched++; log(`video/speech discovery: ${ch.label} ${url} "${oneLine(v.title).slice(0, 90)}" — names no roster member of this ${ch.kind}; not queued`); continue; }
      if (match.via === "chair") chairs++;
      const kind = institutionalKind(ch, v.title);
      const e = entry(match.member.politician_id, { ...match.member.cfg, derived: true }, {
        url, source_class: "youtube_video", source_type: institutionalSourceType(ch, kind),
        title: v.title, published: v.published, found_from: youtubeFeedUrl(ch.channel_id), kind, rank: 6, now: at,
      });
      if (publisher) {
        // Re-checked at pull time (uploader handle + name via oEmbed) and at scoring (thirdPartyRule).
        e.authenticity = { tier: "third_party", publisher: ch.label, channel_id: ch.channel_id, handle: ch.handle, publisher_kind: ch.publisher_kind || "", found_via: "publisher feed", named_in_title: true };
        e.speaker_name = match.member.cfg?.name || "";
      } else e.institutional = { channel: ch.label, matched_by: match.via };
      taken.add(n);
      out.entries.push(e);
      queued++;
    }
    const row = { politician_id: null, source: `YouTube ${ch.kind} channel ${ch.label}`, via: r.via || null, found: r.items.length, new: queued, ...(unmatched ? { unmatched } : {}), ...(r.error ? { error: r.error } : {}) };
    out.sources.push(row);
    if (r.error) log(`video/speech discovery: FAIL ${ch.kind} channel ${ch.label} — ${r.error}; skipped this pass, the rest of the run continues`);
    else log(`video/speech discovery: ${ch.kind} channel ${ch.label} via ${r.via} — ${r.items.length} item(s) found, ${queued} matched to a roster member${chairs ? ` (${chairs} via the chair)` : ""}, ${unmatched} unmatched`);
    if (!r.error) st.last[CHANNEL_STATE_PREFIX + ch.channel_id] = at.toISOString();
  }
  return out;
}

export const isVideoSpeechClass = (c) => Object.prototype.hasOwnProperty.call(VIDEO_SPEECH_CLASSES, c);
/** A frontier entry / pull-list source queued by this module. */
export const isVideoSpeechEntry = (s) => String(s?.source_id || "").startsWith(VS_PREFIX) && isVideoSpeechClass(s?.source_class);
const CSPAN_CHANNEL_ID = "UCb--64Gl51jIEVE-GLDAVTg";
/** A search channel that is C-SPAN's (never searched: C-SPAN is not a source). */
const isCspanChannel = (ch) => ch?.channel_id === CSPAN_CHANNEL_ID || /\bc-span\b/i.test(String(ch?.label || ""));
/** A frontier / source entry that is a C-SPAN clip. */
const isCspanEntry = (e) => isCspanSource({ sourceType: e?.source_type, link: e?.url });
const NAME_SUFFIX = /^(?:jr|sr|ii|iii|iv|v|md|phd|esq)\.?$/i;
const asciiName = (s) => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "");
const reEsc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Whether the dormant allow-list (if on) admits this politician. */
export function videoSpeechAllowed(pid, list = VIDEO_SPEECH_ALLOW_LIST) {
  if (!Array.isArray(list) || !list.length) return true;
  return list.map(String).includes(String(pid || ""));
}

/** First / last name parts of a display name ("Thomas Massie", "Robert F. Kennedy Jr."). */
export function nameParts(name) {
  const parts = asciiName(name).replace(/["“”(].*?["“”)]/g, " ").split(/[\s,]+/).filter(Boolean);
  while (parts.length > 1 && NAME_SUFFIX.test(parts[parts.length - 1])) parts.pop();
  if (parts.length < 2) return null;
  return { first: parts[0].replace(/\.$/, ""), last: parts[parts.length - 1] };
}

function chamberFromUrls(row) {
  const urls = [row?.official?.url, row?.page?.url, ...((row?.sources || []).map((s) => s?.url))].filter(Boolean).map(String);
  const host = (u) => { try { return new URL(u).hostname.toLowerCase(); } catch { return ""; } };
  if (urls.some((u) => /(^|\.)house\.gov$/.test(host(u)))) return "house";
  if (urls.some((u) => /(^|\.)senate\.gov$/.test(host(u)))) return "senate";
  return null;
}

/**
 * "house" | "senate" | null for one roster row: the member map's chamber for a
 * sitting member, else the official .house.gov / .senate.gov host on the row.
 */
export function chamberForRow(row, member = null) {
  return member && member.serving119 !== false && /^(house|senate)$/.test(String(member.chamber || "")) ? member.chamber : chamberFromUrls(row);
}

/**
 * Source type of a C-SPAN clip, named for the member's chamber (it was
 * hard-coded "House proceedings", also for senators and governors).
 */
export function cspanSourceType(chamber, kind = "") {
  const base = chamber === "senate" ? "official Senate proceedings video (C-SPAN)"
    : chamber === "house" ? "official House proceedings video (C-SPAN)"
    : "official C-SPAN video";
  return kind ? `${base} — ${kind}` : base;
}

/** A C-SPAN source type that still carries the old hard-coded chamber. */
export const LEGACY_CSPAN_TYPE = /^official House proceedings video \(C-SPAN\)/;

/** The C-SPAN source type for `chamber`, keeping the old label's "— kind" suffix; null when unchanged. */
export function relabelCspanSourceType(sourceType, chamber) {
  const st = String(sourceType || "");
  if (!LEGACY_CSPAN_TYPE.test(st) || chamber === "house") return null;
  const kind = (/ — (.+)$/.exec(st) || [])[1] || "";
  return cspanSourceType(chamber, kind);
}

/**
 * Video / speech configuration for one roster politician that has no
 * hand-written entry. `member` (optional) is their member-map row
 * ({ name, chamber, serving119 }). Null when nothing can be searched for.
 */
export function videoSpeechConfigFromRoster(row, { member = null } = {}) {
  if (!row || !row.politician_id) return null;
  // Display name (roster, e.g. "Chuck Schumer") for the search; the member-map
  // name ("Charles E. Schumer") as a fallback. Either first name matches a title.
  const display = oneLine(row.name || member?.name || "");
  const name = oneLine(member?.name || row.name || "");
  const np = nameParts(display) || nameParts(name);
  const chamber = chamberForRow(row, member);
  const channels = [];
  for (const s of [row.official, ...(row.sources || [])]) {
    const id = String(s?.channel_id || "");
    if (s?.source_class === "youtube" && /^UC[A-Za-z0-9_-]{22}$/.test(id) && !channels.some((c) => c.channel_id === id)) {
      channels.push({ channel_id: id, label: "member channel" });
    }
  }
  if (!np && !channels.length) return null;
  const topics = [row.official?.topic, ...(row.sources || []).map((s) => s?.topic)].filter((t) => t && hasRulesFor(t));
  return {
    name: display || name || row.politician_id,
    ...(np ? { surname: np.last } : {}),
    chamber,
    default_topic: topics[0] || "cost_living",
    youtube_channels: channels,
    search_channels: [], // C-SPAN is not a source (isCspanSource)
    govinfo: { collections: np && chamber ? ["CREC", "CHRG"] : [] },
    facebook_pages: [],
    derived: true,
  };
}

/**
 * Configurations for a set of roster rows (hand-written entries win).
 * `members` is the member map's `members` list (slug → name / chamber).
 */
export function buildVideoSpeechConfigs(roster = [], { members = [], allow = VIDEO_SPEECH_ALLOW_LIST } = {}) {
  const bySlug = new Map();
  for (const m of members || []) if (m?.slug && (m.serving119 !== false || !bySlug.has(m.slug))) bySlug.set(m.slug, m);
  const out = {};
  for (const row of roster || []) {
    const pid = String(row?.politician_id || "");
    if (!pid || out[pid] || !videoSpeechAllowed(pid, allow)) continue;
    const cfg = VIDEO_SPEECH_SOURCES[pid] || videoSpeechConfigFromRoster(row, { member: bySlug.get(pid) || null });
    if (cfg) out[pid] = cfg;
  }
  return out;
}

/** The configuration for one politician: `configs` first, then the hand-written set. */
export const videoSpeechConfigFor = (pid, configs = null) => {
  const id = String(pid || "");
  return (configs && configs[id]) || VIDEO_SPEECH_SOURCES[id] || null;
};

const oneLine = (s) => String(s || "").replace(/\s+/g, " ").trim();
const sourceIdFor = (url) => VS_PREFIX + createHash("sha1").update(normUrl(url)).digest("hex").slice(0, 12);

/** What a video or transcript is, from its title: "floor speech" | "hearing" | "video post". */
export function speechKindOf(title, { collection = "" } = {}) {
  if (collection === "CREC") return "floor speech";
  if (collection === "CHRG") return "hearing";
  const t = String(title || "");
  if (/\b(?:on (?:the )?(?:house )?floor|floor (?:speech|remarks|debate)|house floor|speaks on floor)\b/i.test(t)) return "floor speech";
  if (/\b(?:hearings?|committee|subcommittee|markup|testif\w*|questions?|grills?|cross-exam\w*)\b/i.test(t)) return "hearing";
  return "video post";
}

/** Issue key a title names (rules-backed keys only), else the fallback. */
export function topicForTitle(title, fallback) {
  const hits = Object.entries(topicHits(title)).filter(([t]) => hasRulesFor(t)).sort((a, b) => b[1] - a[1]);
  return hits.length ? hits[0][0] : fallback;
}

function entry(pid, cfg, { url, source_class, source_type, title, published, found_from, kind, rank, now }) {
  const topic = topicForTitle(title, cfg.default_topic);
  return {
    politician_id: pid,
    topic: hasRulesFor(topic) ? topic : cfg.default_topic,
    source_type,
    source_class,
    source_id: sourceIdFor(url),
    source_tier: 2,
    url,
    title: oneLine(title).slice(0, 300),
    ...(published ? { published: String(published).slice(0, 10) } : {}),
    speech_kind: kind,
    // Derived configurations only: who to match in the speaking turns at pull
    // time (hand-written ones are looked up by id, so their entries are unchanged).
    ...(cfg.derived && cfg.surname ? { speaker_name: cfg.name, speaker_surname: cfg.surname } : {}),
    found_from,
    found_at: now.toISOString(),
    rank,
  };
}

// ── Discovery fetchers (each never throws; returns { items, error? }) ─────

async function fetchWithTimeout(fetch, url, init = {}) {
  return fetch(url, { redirect: "follow", ...init, headers: { "user-agent": UA, ...(init.headers || {}) }, signal: AbortSignal.timeout(VIDEO_DISCOVERY_TIMEOUT_MS) });
}
// Error text with any key in a URL removed, so a key never reaches a log line.
const safeErr = (e) => oneLine(e?.name === "TimeoutError" ? "timeout" : e?.message || e).replace(/([?&](?:key|api_key)=)[^&\s]+/gi, "$1…").slice(0, 200);

// ── YouTube Data API units ─────────────────────────────────────────────────
// Quota cost per request (YouTube Data API v3): search.list 100 units, any
// *.list read (playlistItems.list here) 1 unit. A run counts what it sent
// (a request is charged whether or not it succeeds) and logs one line,
// "youtube-api: N units (search X, list Y)". The day's running total sits in
// YOUTUBE_UNITS_STATE_KEY (rotation store), on the API's own day (midnight
// Pacific, when the quota resets). Soft guard: once the day passes
// YOUTUBE_SEARCH_GUARD_UNITS, new C-SPAN searches are skipped until the next
// day; the 1-unit uploads fallback (and committee / conference channel reads)
// keeps running. Searches are also paced across the quota day: cumulative
// usage may reach roughly guard × (elapsed fraction of the day) plus a small
// burst, with a per-run search cap so overlapping cron retries cannot burn
// the rest of the day's budget at once. The last YOUTUBE_SEARCH_RESERVE_UNITS
// of the daily guard are held for high-value (tier 1 / tier 2) C-SPAN
// searches. A skip log names pacing, the reserve, or the daily cap.
//
// ONE LEDGER, RESERVE-THEN-CALL. When the meter is given the rotation store
// (`ledger`), every YouTube Data API request (search.list 100, playlistItems
// 1) first RESERVES its units in YOUTUBE_UNITS_STATE_KEY with a conditional
// write (etag / onlyIfMatch, the same pattern as the Tavily budget). Two
// overlapping runs cannot both pass the guard: the second one re-reads the
// first one's total and is refused when the call would cross the guard (or the
// pace / reserve line for searches). Units are counted before the request, so
// a run killed at the hard stop still counted what it sent. An unreadable or
// unwritable ledger refuses the call (fail closed). Without a store (tests,
// dry runs) the meter falls back to its in-memory snapshot.
export const YOUTUBE_UNIT_COST = { search: 100, list: 1 };
export const YOUTUBE_SEARCH_GUARD_UNITS = 6_000;
export const YOUTUBE_SEARCH_BURST_UNITS = 300;
export const YOUTUBE_SEARCH_RESERVE_UNITS = 400;
export const YOUTUBE_SEARCH_MAX_PER_RUN = YOUTUBE_SEARCH_BURST_UNITS / YOUTUBE_UNIT_COST.search;
export const YOUTUBE_UNITS_STATE_KEY = "youtube-api-units.json";
const YOUTUBE_LEDGER_CAS_TRIES = 8;
export const YOUTUBE_QUOTA_TZ = "America/Los_Angeles";

/** The YouTube quota day ("YYYY-MM-DD", America/Los_Angeles) of a Date. */
export function youtubeQuotaDay(d = new Date()) {
  try { return new Intl.DateTimeFormat("en-CA", { timeZone: YOUTUBE_QUOTA_TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d); }
  catch { return new Date(d.getTime() - 8 * 3_600_000).toISOString().slice(0, 10); }
}

function youtubeTzParts(d, timeZone = YOUTUBE_QUOTA_TZ) {
  const obj = {};
  for (const p of new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(d)) if (p.type !== "literal") obj[p.type] = p.value;
  return obj;
}

function youtubeZonedMidnightUtc(ymd, timeZone = YOUTUBE_QUOTA_TZ) {
  let utc = Date.parse(`${ymd}T00:00:00Z`);
  for (let i = 0; i < 4; i++) {
    const p = youtubeTzParts(new Date(utc), timeZone);
    const localAsUtc = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
    utc += Date.parse(`${ymd}T00:00:00Z`) - localAsUtc;
  }
  return utc;
}

/** UTC start/end of the Pacific quota day containing `d`, and that day's id. */
export function youtubeQuotaDayBounds(d = new Date()) {
  const day = youtubeQuotaDay(d);
  const start = youtubeZonedMidnightUtc(day);
  let probe = start + 20 * 3_600_000;
  let nextDay = youtubeQuotaDay(new Date(probe));
  while (nextDay === day) {
    probe += 2 * 3_600_000;
    nextDay = youtubeQuotaDay(new Date(probe));
  }
  return { day, start, end: youtubeZonedMidnightUtc(nextDay) };
}

/**
 * Units allowed by this time of the quota day: guard × elapsed fraction,
 * plus a small burst, never past the daily guard. DST days use their real
 * length (23 or 25 hours).
 */
export function youtubePaceAllowance({ now = new Date(), guard = YOUTUBE_SEARCH_GUARD_UNITS, burst = YOUTUBE_SEARCH_BURST_UNITS } = {}) {
  if (!(guard > 0 && Number.isFinite(guard))) return Infinity;
  const at = now instanceof Date ? now : new Date(now);
  const { start, end } = youtubeQuotaDayBounds(at);
  const span = Math.max(1, end - start);
  const elapsed = Math.min(span, Math.max(0, at.getTime() - start));
  return Math.min(guard, Math.floor(guard * (elapsed / span)) + Math.max(0, Number(burst) || 0));
}

function isSearchPriority(searchPriority, pid) {
  if (typeof searchPriority === "function") return !!searchPriority(pid);
  if (searchPriority && typeof searchPriority.has === "function") return searchPriority.has(pid);
  return false;
}

/**
 * A per-run unit meter. `dayUnits` = units already used today before this run.
 * `guard` = daily total past which new searches are skipped (0 / Infinity = off).
 * `now` (Date or fn) is the clock used for pacing.
 */
export function createYoutubeMeter({
  dayUnits = 0, day = null, guard = YOUTUBE_SEARCH_GUARD_UNITS,
  now = null, burst = YOUTUBE_SEARCH_BURST_UNITS, reserve = YOUTUBE_SEARCH_RESERVE_UNITS,
  maxPerRun = YOUTUBE_SEARCH_MAX_PER_RUN, ledger = null, run = "",
} = {}) {
  const useLedger = !!(ledger && typeof ledger.getWithMetadata === "function" && typeof ledger.setJSON === "function");
  const clock = typeof now === "function" ? now : () => (now ? new Date(now) : new Date());
  const m = {
    day, day_before: Math.max(0, Number(dayUnits) || 0), guard,
    burst: Math.max(0, Number(burst) || 0),
    reserve: Math.max(0, Number(reserve) || 0),
    max_per_run: Math.max(0, Number(maxPerRun) || 0),
    search_calls: 0, list_calls: 0, search_skipped: 0, list_skipped: 0,
    search_skipped_pace: 0, search_skipped_guard: 0, search_skipped_reserve: 0, search_skipped_ledger: 0,
    ledgered: useLedger, ledger_units: null, ledger_pre: 0,
    get search() { return m.search_calls * YOUTUBE_UNIT_COST.search; },
    get list() { return m.list_calls * YOUTUBE_UNIT_COST.list; },
    get units() { return m.search + m.list; },
    get day_units() { return m.ledger_units != null ? m.ledger_units : m.day_before + m.units; },
    charge(kind) { if (kind === "search") m.search_calls++; else m.list_calls++; },
    paceAllowance(at = clock()) { return youtubePaceAllowance({ now: at, guard: m.guard, burst: m.burst }); },
    searchBlock({ priority = false, now: at, used: usedNow } = {}) {
      if (!(m.guard > 0 && Number.isFinite(m.guard))) return null;
      const cost = YOUTUBE_UNIT_COST.search;
      const used = usedNow ?? m.day_units;
      if (m.max_per_run > 0 && m.search_calls >= m.max_per_run) {
        return { kind: "pace", message: `YouTube API pacing — this run already sent ${m.search_calls} search(es) (cap ${m.max_per_run} per run); further searches wait for a later run` };
      }
      const pace = m.paceAllowance(at ?? clock());
      const reserved = priority ? m.guard : Math.max(0, m.guard - m.reserve);
      const cap = Math.min(m.guard, pace, reserved);
      if (used + cost <= cap) return null;
      if (used + cost > m.guard) {
        return { kind: "guard", message: `daily YouTube API guard — ${used} units used today (guard ${m.guard}); new searches wait for the next quota day` };
      }
      if (used + cost > pace) {
        return { kind: "pace", message: `YouTube API pacing — ${used} units used today, ${pace} allowed by this time of the quota day (guard ${m.guard}, spread over 24 h); new searches wait` };
      }
      return { kind: "reserve", message: `YouTube API reserve — ${used} units used today; the last ${m.reserve} units of the daily guard (${m.guard}) are held for high-value member searches` };
    },
    canSearch(opts) { return !m.searchBlock(opts); },
    /**
     * Reserve one request's units BEFORE it is sent. Resolves { ok: true } (the
     * units are counted; send the request) or { ok: false, block } (do not send).
     * Calls inside a run are serialised; across runs the ledger's conditional
     * write decides. Never throws.
     */
    reserveUnits(kind, opts = {}) {
      const p = chain.then(() => doReserve(kind, opts));
      chain = p.catch(() => null);
      return p;
    },
    noteSkipped(kind) {
      m.search_skipped++;
      if (kind === "guard") m.search_skipped_guard++;
      else if (kind === "ledger") m.search_skipped_ledger++;
      else if (kind === "reserve") m.search_skipped_reserve++;
      else m.search_skipped_pace++;
    },
    summary() {
      return {
        units: m.units, search: m.search, list: m.list, search_calls: m.search_calls, list_calls: m.list_calls,
        search_skipped: m.search_skipped, search_skipped_pace: m.search_skipped_pace,
        search_skipped_guard: m.search_skipped_guard, search_skipped_reserve: m.search_skipped_reserve,
        search_skipped_ledger: m.search_skipped_ledger, list_skipped: m.list_skipped,
        day: m.day, day_units: m.day_units, guard: m.guard,
      };
    },
  };
  let chain = Promise.resolve();
  const guarded = m.guard > 0 && Number.isFinite(m.guard);
  const ledgerBlock = (why) => ({ kind: "ledger", message: `YouTube unit ledger ${why} — spending nothing until it can be counted` });
  async function doReserve(kind, opts = {}) {
    const k = kind === "search" ? "search" : "list";
    const cost = YOUTUBE_UNIT_COST[k];
    const at = opts.now ?? clock();
    if (k === "search" && m.max_per_run > 0 && m.search_calls >= m.max_per_run) {
      return { ok: false, block: m.searchBlock({ priority: opts.priority, now: at }) };
    }
    if (!useLedger) {
      if (k === "search") { const block = m.searchBlock({ priority: opts.priority, now: at }); if (block) return { ok: false, block }; }
      else if (guarded && m.day_units + cost > m.guard) return { ok: false, block: { kind: "guard", message: `daily YouTube API guard — ${m.day_units} units used today (guard ${m.guard})` } };
      m.charge(k);
      return { ok: true };
    }
    for (let i = 0; i < YOUTUBE_LEDGER_CAS_TRIES; i++) {
      let cur;
      try { cur = await readYoutubeLedger(ledger, at); } catch (e) { return { ok: false, block: ledgerBlock(`unreadable (${safeErr(e)})`) }; }
      m.ledger_units = cur.units; m.ledger_pre = cur.pre_ledger;
      let block = null;
      if (k === "search") block = m.searchBlock({ priority: opts.priority, now: at, used: cur.units });
      else if (guarded && cur.units + cost > m.guard) block = { kind: "guard", message: `daily YouTube API guard — ${cur.units} units used today (guard ${m.guard})` };
      if (block) return { ok: false, block };
      const next = {
        day: cur.day, units: cur.units + cost, search: cur.search + (k === "search" ? cost : 0), list: cur.list + (k === "list" ? cost : 0),
        ledger: true, ...(cur.pre_ledger ? { pre_ledger: cur.pre_ledger } : {}),
        updated_at: new Date(at).toISOString(), ...(run ? { last_run: run } : {}),
      };
      let res;
      try { res = await ledger.setJSON(YOUTUBE_UNITS_STATE_KEY, next, cur.etag ? { onlyIfMatch: cur.etag } : { onlyIfNew: true }); }
      catch (e) { return { ok: false, block: ledgerBlock(`unwritable (${safeErr(e)})`) }; }
      if (res && res.modified === false) continue; // another run wrote first: read its total and decide again
      m.charge(k); m.ledger_units = next.units;
      return { ok: true };
    }
    return { ok: false, block: ledgerBlock("kept changing under this run") };
  }
  return m;
}

/** The run's one summary line. */
export function youtubeUnitsLine(meter) {
  const s = meter?.summary ? meter.summary() : { units: 0, search: 0, list: 0, search_calls: 0, list_calls: 0, search_skipped: 0, search_skipped_pace: 0, search_skipped_guard: 0, search_skipped_reserve: 0, day_units: 0 };
  const pace = s.search_skipped_pace || 0;
  const guard = s.search_skipped_guard || 0;
  const reserve = s.search_skipped_reserve || 0;
  const ledgerSkips = s.search_skipped_ledger || 0;
  const bits = [`youtube-api: ${s.units} units (search ${s.search}, list ${s.list}) · ${s.search_calls} search call(s), ${s.list_calls} list call(s)`];
  if (s.day) bits[0] += ` · ${s.day_units} units today (${s.day} Pacific)`;
  if (pace) bits.push(`${pace} search(es) skipped by pacing (spread over the quota day)`);
  if (reserve) bits.push(`${reserve} search(es) held for high-value members (daily reserve)`);
  if (ledgerSkips) bits.push(`${ledgerSkips} search(es) skipped — the unit ledger could not be read or written`);
  if (s.list_skipped) bits.push(`${s.list_skipped} 1-unit list read(s) skipped by the daily guard / ledger`);
  if (guard) bits.push(`${guard} search(es) skipped by the daily guard (≥ ${s.guard} units)`);
  else if (s.search_skipped && !pace && !reserve && !ledgerSkips) bits.push(`${s.search_skipped} search(es) skipped by the daily guard (≥ ${s.guard} units)`);
  return bits.join(" · ");
}

/** The day's ledger document with its etag, for conditional writes. Throws if the store cannot be read. */
async function readYoutubeLedger(store, now = new Date()) {
  const day = youtubeQuotaDay(now);
  const empty = { day, units: 0, search: 0, list: 0, pre_ledger: 0, etag: null };
  const r = await store.getWithMetadata(YOUTUBE_UNITS_STATE_KEY, { type: "json" });
  let d = r?.data;
  if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
  if (!d || typeof d !== "object") return { ...empty, etag: r?.etag || null };
  if (d.day !== day) return { ...empty, etag: r?.etag || null };
  const units = Number(d.units) || 0;
  // A total written before the ledger existed (no `ledger` flag) was counted from a stale snapshot.
  const pre_ledger = d.ledger === true ? (Number(d.pre_ledger) || 0) : units;
  return { day, units, search: Number(d.search) || 0, list: Number(d.list) || 0, pre_ledger, etag: r?.etag || null };
}

/**
 * Today's stored total ({ day, units, search, list }); a new day starts at 0.
 * `pre_ledger` (only when > 0) is how many of those units were counted before
 * the reserve-then-call ledger existed.
 */
export async function readYoutubeUnits(store, now = new Date()) {
  const day = youtubeQuotaDay(now);
  const empty = { day, units: 0, search: 0, list: 0 };
  if (!store) return empty;
  try {
    let d = await store.get(YOUTUBE_UNITS_STATE_KEY, { type: "json" });
    if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
    if (!d || d.day !== day) return empty;
    const units = Number(d.units) || 0;
    const pre = d.ledger === true ? (Number(d.pre_ledger) || 0) : units;
    return { day, units, search: Number(d.search) || 0, list: Number(d.list) || 0, ...(pre > 0 ? { pre_ledger: pre } : {}) };
  } catch { return empty; }
}

/**
 * Add this run's units to today's total AFTER the fact. Only for a meter with
 * no ledger (tests, dry runs): a ledgered meter already counted every request
 * before sending it. Never throws.
 */
export async function saveYoutubeUnits(store, meter, { now = new Date(), log = console.log } = {}) {
  if (!store || !meter || !meter.units || meter.ledgered) return;
  try {
    const cur = await readYoutubeUnits(store, now);
    await store.setJSON(YOUTUBE_UNITS_STATE_KEY, { day: cur.day, units: cur.units + meter.units, search: cur.search + meter.search, list: cur.list + meter.list, updated_at: now.toISOString() });
  } catch (e) { log(`youtube-api: daily total not saved — ${safeErr(e)}`); }
}

async function memberChannelVideos(ch, { fetch, youtubeKey, meter = null }) {
  try {
    const res = await fetchWithTimeout(fetch, youtubeFeedUrl(ch.channel_id), { headers: { accept: "application/atom+xml,application/xml,*/*" } });
    const body = await res.text();
    if (!res.ok) throw new Error(`channel feed HTTP ${res.status}`);
    const videos = parseYouTubeFeed(body).slice(0, VIDEO_DISCOVERY_PER_SOURCE);
    if (!videos.length) throw new Error("no videos in the channel feed");
    return { items: videos.map((v) => ({ video_id: v.video_id, title: v.title, published: v.published })), via: "channel feed" };
  } catch (feedErr) {
    if (!youtubeKey) return { items: [], error: safeErr(feedErr) };
    // Uploads playlist of a channel is its id with the "UC" prefix swapped for "UU".
    try {
      const pl = "UU" + ch.channel_id.slice(2);
      if (meter) {
        const r = await meter.reserveUnits("list");
        if (!r.ok) { meter.list_skipped++; return { items: [], error: `${safeErr(feedErr)}; API fallback skipped: ${r.block.message}` }; }
      }
      const res = await fetchWithTimeout(fetch, `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=${VIDEO_DISCOVERY_PER_SOURCE}&playlistId=${encodeURIComponent(pl)}&key=${encodeURIComponent(youtubeKey)}`);
      if (!res.ok) throw new Error(`YouTube Data API HTTP ${res.status}`);
      const json = await res.json();
      const items = (json?.items || []).map((it) => ({ video_id: it?.snippet?.resourceId?.videoId, title: it?.snippet?.title, published: it?.snippet?.publishedAt }))
        .filter((v) => /^[A-Za-z0-9_-]{11}$/.test(String(v.video_id || "")));
      return { items, via: "YouTube Data API (uploads)" };
    } catch (apiErr) {
      return { items: [], error: `${safeErr(feedErr)}; API fallback: ${safeErr(apiErr)}` };
    }
  }
}

async function searchChannelVideos(ch, { fetch, youtubeKey, meter = null, priority = false }) {
  if (!youtubeKey) return { items: [], skipped: "YouTube Data API key (YOUTUBE_API_KEY) not set" };
  if (meter) {
    const r = await meter.reserveUnits("search", { priority });
    if (!r.ok) {
      meter.noteSkipped(r.block.kind);
      return { items: [], skipped: r.block.message };
    }
  }
  try {
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&order=date&maxResults=${VIDEO_DISCOVERY_PER_SOURCE}&channelId=${encodeURIComponent(ch.channel_id)}&q=${encodeURIComponent(ch.query)}&key=${encodeURIComponent(youtubeKey)}`;
    const res = await fetchWithTimeout(fetch, url);
    if (!res.ok) throw new Error(`YouTube Data API HTTP ${res.status}`);
    const json = await res.json();
    const items = (json?.items || []).map((it) => ({ video_id: it?.id?.videoId, title: decodeEntities(it?.snippet?.title), published: it?.snippet?.publishedAt }))
      .filter((v) => /^[A-Za-z0-9_-]{11}$/.test(String(v.video_id || "")) && (!ch.title_must || ch.title_must.test(v.title)));
    return { items, via: "YouTube Data API (search)" };
  } catch (e) {
    return { items: [], error: safeErr(e) };
  }
}

async function govinfoSearch(collection, cfg, { fetch, govinfoKey }) {
  if (!govinfoKey) return { items: [], skipped: "no api.data.gov key (GOVINFO_API_KEY / CONGRESS_GOV_API_KEY) set" };
  try {
    const res = await fetchWithTimeout(fetch, `https://api.govinfo.gov/search?api_key=${encodeURIComponent(govinfoKey)}`, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ query: `collection:${collection} AND member:(${cfg.surname})`, pageSize: VIDEO_DISCOVERY_PER_SOURCE * 2, offsetMark: "*", sorts: [{ field: "publishdate", sortOrder: "DESC" }] }),
    });
    if (!res.ok) throw new Error(`GovInfo search HTTP ${res.status}`);
    const json = await res.json();
    const house = cfg.chamber === "house";
    const items = (json?.results || []).filter((r) => {
      const g = String(r?.granuleId || "");
      if (!r?.packageId || !g) return false;
      // Floor: House pages (PgH) and Extensions of Remarks (PgE); hearings: House / joint.
      if (collection === "CREC") return house ? /-Pg[HE]\d/.test(g) : /-PgS\d/.test(g);
      return house ? /hhrg|jhrg/.test(g) : /shrg|jhrg/.test(g);
    }).slice(0, VIDEO_DISCOVERY_PER_SOURCE).map((r) => ({
      url: `https://www.govinfo.gov/content/pkg/${r.packageId}/html/${r.granuleId}.htm`,
      title: oneLine(r.title), published: r.dateIssued,
    }));
    return { items, via: "GovInfo search" };
  } catch (e) {
    return { items: [], error: safeErr(e) };
  }
}

function decodeEntities(s) {
  return String(s || "").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

// ── Discovery state ─────────────────────────────────────────────────────────

export async function readVideoSpeechState(store) {
  if (!store) return { last: {} };
  try {
    let d = await store.get(VIDEO_SPEECH_STATE_KEY, { type: "json" });
    if (typeof d === "string") { try { d = JSON.parse(d); } catch { d = null; } }
    return { last: (d && typeof d.last === "object" && d.last) || {} };
  } catch { return { last: {} }; }
}

/**
 * Discover fresh video / speech URLs for the planned politicians that have a
 * configuration (`configs`, else VIDEO_SPEECH_SOURCES) and queue them into the frontier
 * (`fresh.frontier`, the same one the web-page harvest fills). Never throws.
 * Returns { checked, added, entries, sources: [{ politician_id, source, via, found, added, error?, skipped? }] }.
 */
export async function discoverVideoSpeech({
  politicians = [], fresh, fetch, store = null, state = null, now = () => new Date(), log = console.log,
  youtubeKey = process.env.YOUTUBE_API_KEY || "", govinfoKey = process.env.GOVINFO_API_KEY || process.env.CONGRESS_GOV_API_KEY || "",
  force = false, interval = VIDEO_DISCOVERY_INTERVAL_MS, mergeFrontier, configs = null,
  institutional = null, youtubeMeter = null, searchPriority = null,
} = {}) {
  const out = { checked: [], added: 0, entries: [], sources: [], channels_checked: [] };
  const meter = youtubeMeter;
  if (!fresh || typeof fetch !== "function") return out;
  const st = state ? { last: { ...(state.last || {}) } } : await readVideoSpeechState(store);
  const at = now();
  const pids = [...new Set(politicians)].filter((p) => videoSpeechConfigFor(p, configs));
  pids.sort((a, b) => Number(isSearchPriority(searchPriority, b)) - Number(isSearchPriority(searchPriority, a)));
  const seen = (u) => !!fresh.seen?.[normUrl(u)];
  for (const pid of pids) {
    const last = Date.parse(st.last[pid] || "");
    if (!force && Number.isFinite(last) && at.getTime() - last < interval) {
      log(`video/speech discovery: ${pid} — checked ${Math.round((at.getTime() - last) / 60_000)} min ago; next check in ${Math.max(1, Math.ceil((interval - (at.getTime() - last)) / 60_000))} min (frontier entries already queued are still pulled)`);
      continue;
    }
    const cfg = videoSpeechConfigFor(pid, configs);
    out.checked.push(pid);
    const jobs = [
      ...cfg.youtube_channels.map((ch) => memberChannelVideos(ch, { fetch, youtubeKey, meter }).then((r) => ({ r, source: `YouTube ${ch.label} ${ch.handle || ch.channel_id}`, make: (v) => entry(pid, cfg, {
        url: youtubeWatchUrl(v.video_id), source_class: "youtube_video",
        source_type: `official YouTube video (own channel) — ${speechKindOf(v.title)}`,
        title: v.title, published: v.published, found_from: youtubeFeedUrl(ch.channel_id), kind: speechKindOf(v.title), rank: 6, now: at,
      }) }))),
      ...(cfg.search_channels || []).filter((ch) => !isCspanChannel(ch)).map((ch) => searchChannelVideos(ch, { fetch, youtubeKey, meter, priority: isSearchPriority(searchPriority, pid) }).then((r) => ({ r, source: `YouTube ${ch.label} search "${ch.query}"`, make: (v) => entry(pid, cfg, {
        url: youtubeWatchUrl(v.video_id), source_class: "youtube_video",
        source_type: cspanSourceType(cfg.chamber, speechKindOf(v.title)),
        title: v.title, published: v.published, found_from: `youtube:${ch.channel_id}?q=${ch.query}`, kind: speechKindOf(v.title), rank: 6, now: at,
      }) }))),
      ...(cfg.govinfo?.collections || []).map((c) => govinfoSearch(c, cfg, { fetch, govinfoKey }).then((r) => ({ r, source: `GovInfo ${c === "CREC" ? "Congressional Record" : "hearing transcripts"}`, make: (v) => entry(pid, cfg, {
        url: v.url, source_class: c === "CREC" ? "floor_speech" : "hearing_transcript",
        source_type: c === "CREC"
          ? (/-PgE\d/.test(v.url) ? "official extension of remarks (Congressional Record)" : "official floor speech (Congressional Record)")
          : "official hearing transcript (GPO)",
        title: v.title, published: v.published, found_from: `govinfo:${c}`, kind: speechKindOf(v.title, { collection: c }), rank: c === "CREC" ? 7 : 6, now: at,
      }) }))),
    ];
    const done = await Promise.all(jobs);
    const found = [];
    for (const { r, source, make } of done) {
      const items = r.items.map(make).filter((e) => !seen(e.url));
      found.push(...items);
      const row = { politician_id: pid, source, via: r.via || null, found: r.items.length, new: items.length, ...(r.error ? { error: r.error } : {}), ...(r.skipped ? { skipped: r.skipped } : {}) };
      out.sources.push(row);
      if (r.error) log(`video/speech discovery: FAIL ${pid} ${source} — ${r.error}; skipped this pass, the rest of the run continues`);
      else if (r.skipped) log(`video/speech discovery: SKIP ${pid} ${source} — ${r.skipped}`);
      else log(`video/speech discovery: ${pid} ${source} via ${r.via} — ${r.items.length} item(s) found, ${items.length} not yet fetched`);
    }
    if (!cfg.facebook_pages?.length) log(`video/speech discovery: SKIP ${pid} Facebook video posts — not available (Facebook shows no posts to an anonymous fetch and no Facebook access is configured); nothing queued`);
    const before = (fresh.frontier[pid] || []).length;
    const n = typeof mergeFrontier === "function" ? mergeFrontier(fresh, found) : 0;
    out.added += n;
    out.entries.push(...found.filter((e) => (fresh.frontier[pid] || []).some((x) => x.url === e.url)));
    for (const e of found) log(`discovery: QUEUE ${pid}|${e.topic} ${e.url} (${e.source_class} · ${e.speech_kind} · ${e.source_type}) — video/speech frontier entry`);
    log(`video/speech discovery: ${pid} — ${n} new video/speech URL(s) queued into the frontier (frontier ${before} → ${(fresh.frontier[pid] || []).length})`);
    st.last[pid] = at.toISOString();
  }
  // Committee / conference channels (INSTITUTIONAL_CHANNELS): each video goes
  // to the one roster politician it is matched to, into the same frontier.
  if (institutional) {
    const inst = await discoverInstitutional({
      channels: [...(institutional.channels || INSTITUTIONAL_CHANNELS), ...(Array.isArray(institutional.publishers) ? institutional.publishers : [])], members: institutional.members || [],
      st, at, fresh, fetch, youtubeKey, force, interval, log, meter,
    });
    out.channels_checked = inst.checked;
    out.sources.push(...inst.sources);
    if (inst.entries.length) {
      const n = typeof mergeFrontier === "function" ? mergeFrontier(fresh, inst.entries) : 0;
      out.added += n;
      out.entries.push(...inst.entries.filter((e) => (fresh.frontier[e.politician_id] || []).some((x) => x.url === e.url)));
      for (const e of inst.entries) log(`discovery: QUEUE ${e.politician_id}|${e.topic} ${e.url} (${e.source_class} · ${e.speech_kind} · ${e.source_type}, ${e.institutional ? `, matched by ${e.institutional.matched_by}` : `, third-party publisher ${e.authenticity?.publisher}`}) — ${e.institutional ? "committee/conference" : "publisher"} video frontier entry`);
      log(`video/speech discovery: committee / conference channels — ${n} new video URL(s) queued into the frontier`);
    }
  }
  if ((out.checked.length || out.channels_checked.length) && store && !state) {
    try { await store.setJSON(VIDEO_SPEECH_STATE_KEY, { updated_at: at.toISOString(), last: st.last }); }
    catch (e) { log(`video/speech discovery: state not saved — ${safeErr(e)}`); }
  }
  out.state = st;
  if (meter) out.youtube_api = meter.summary();
  return out;
}

/**
 * Put up to `per` unfetched video / speech frontier entries per planned
 * politician into the pull list (newest first), only in free slots under
 * `max` and `perPolitician`; nothing already in the list is displaced.
 */
export function addVideoSpeechSources(sources, fresh, { politicians = [], max, perPolitician, per = VIDEO_SPEECH_PER_POLITICIAN, skipHosts = new Set(), log = console.log, configs = null } = {}) {
  const out = [...sources];
  const added = [];
  const known = new Set(out.map((s) => normUrl(s.url)));
  const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };
  for (const pid of politicians) {
    if (!videoSpeechConfigFor(pid, configs)) continue;
    const list = (fresh?.frontier?.[pid] || []).filter((e) => isVideoSpeechEntry(e) && !isCspanEntry(e))
      .sort((a, b) => String(b.published || b.found_at || "").localeCompare(String(a.published || a.found_at || "")) || (Number(b.rank) || 0) - (Number(a.rank) || 0));
    let n = 0, waiting = 0;
    for (const cand of list) {
      const u = normUrl(cand.url);
      if (known.has(u) || fresh.seen?.[u]) continue;
      if (skipHosts.has(hostOf(cand.url))) { log(`discovery: frontier SKIP ${pid} ${cand.url} — host failing this cycle (skipped)`); continue; }
      const mine = out.filter((s) => s.politician_id === pid).length;
      if (n >= per || mine >= perPolitician || out.length >= max) { waiting++; continue; }
      const { rank, found_from, found_at, attempts, ...src } = cand;
      // Queued before the chamber fix: name the C-SPAN clip for this member's chamber.
      const relabel = relabelCspanSourceType(src.source_type, videoSpeechConfigFor(pid, configs)?.chamber ?? null);
      if (relabel) src.source_type = relabel;
      out.push(src);
      known.add(u);
      added.push({ ...src, found_from });
      n++;
      log(`discovery: NEW ${pid}|${src.topic} ${src.url} (${src.source_class} · ${src.speech_kind || "video/speech"} · fresh video/speech, from ${found_from}) — added to this run's pull list`);
    }
    log(`video/speech: ${pid} — ${n} video/speech source(s) added to this run (≤ ${per} per politician, caps unchanged)${waiting ? ` · ${waiting} more waiting in the frontier` : ""}`);
  }
  return { sources: out, added };
}

// ── Video priority lane ────────────────────────────────────────────────────
// Parallel to the priority-newsroom lane (raw-ingest-core.mjs, planRun): up to
// VIDEO_LANE_PER_RUN slots of every run are RESERVED for video / speech
// frontier entries of high-value members — tier 1, tier 2, or no Locker
// evidence at all — whether or not the rotation planned them this run. The
// cron plans the rest of the run under the cap minus the reserved slots, so
// leftover-slot behaviour (addVideoSpeechSources, then fresh pages) is
// unchanged for everyone else.
//   · COVERAGE TARGETS (VIDEO_LANE_TARGETS). Tier-1 members stay in the lane
//     until they hold 5–8 video / official-speech Locker items, tier-2
//     members 3–5. Below the low end a member is always under target; between
//     the ends they stay only while a Word vs Action GAP entry is waiting (an
//     issue with a formal record — votes, sponsorships — but no stated
//     position yet, raw-ingest-word-gap.mjs): the video can supply the missing
//     word. At the high end, or after VIDEO_LANE_SLOT_FACTOR × the high end
//     lane slots (videos that keep yielding nothing), they leave the lane.
//     Zero-evidence members of other tiers keep the earlier rule: they leave
//     after VIDEO_LANE_COVERED lane slots (or once they have any evidence).
//   · Candidates: lane members with an unfetched video / speech entry in their
//     frontier (committee, C-SPAN, official or campaign video, floor speech,
//     hearing transcript), not already in the pull list, not waiting in the
//     transcript queue (a queued video would only re-occupy the slot).
//   · Member order: the member the lane is working on (`focus`) keeps every
//     slot it can fill until they reach their target or their frontier is
//     empty; then no evidence first, then members with a gap entry waiting,
//     then tier, then members holding a hearing / floor item, then roster
//     order. Spare slots go to the next member in that order.
//   · Entry order inside a member: gap entries first, then hearing / floor,
//     C-SPAN / committee, official, campaign; newest first.
// State: VIDEO_LANE_STATE_KEY in the rotation store ({ focus, given }).
export const VIDEO_LANE_PER_RUN = 2;
export const VIDEO_LANE_COVERED = 3;
export const VIDEO_LANE_STATE_KEY = "video-lane.json";
export const VIDEO_LANE_TARGETS = Object.freeze({ 1: Object.freeze({ min: 5, max: 8 }), 2: Object.freeze({ min: 3, max: 5 }) });
export const VIDEO_LANE_SLOT_FACTOR = 3;

/** The coverage target of a roster tier, or null (no item target for that tier). */
export function videoLaneTarget(tier, targets = VIDEO_LANE_TARGETS) {
  return targets?.[Number(tier)] || null;
}

/** 0 hearing / floor · 1 C-SPAN or committee / conference · 2 official · 3 campaign. */
export function videoEntryRank(e) {
  const kind = String(e?.speech_kind || "");
  if (e?.source_class === "floor_speech" || e?.source_class === "hearing_transcript" || kind === "hearing" || kind === "floor speech") return 0;
  const st = String(e?.source_type || "");
  if (/\bc-span\b/i.test(st) || /\b(?:committee|party conference) video\b/i.test(st)) return 1;
  if (/\bcampaign\b/i.test(st)) return 3;
  return 2;
}

/** True when a frontier entry works on one of the member's Word vs Action gap issues. */
export function isWvaGapEntry(e, wordGaps) {
  return !!wordGaps && !!e && wordGapRank(e, wordGaps) === GAP_RANK;
}

/** A stored lane state, normalised. */
export function normaliseVideoLaneState(doc) {
  const given = {};
  for (const [k, v] of Object.entries(doc?.given || {})) if (Number(v) > 0) given[k] = Math.trunc(Number(v));
  return { focus: doc?.focus ? String(doc.focus) : null, given };
}

// The politicians with at least one strong / weak Locker item, built once per
// counts object. Scanning every "pid|issue" pair once per roster member was
// O(roster × pairs) — 8,000+ members × ~10,000 pairs — and kept the planner
// busy past the function's time limit. Same answer, one pass.
const evidencePidsCache = new WeakMap();
const evidenceIn = (counts, pid) => {
  if (!counts || typeof counts !== "object") return false;
  let pids = evidencePidsCache.get(counts);
  if (!pids) {
    pids = new Set();
    for (const [k, c] of Object.entries(counts)) {
      if (((Number(c?.strong) || 0) + (Number(c?.weak) || 0)) <= 0) continue;
      // A key is "pid|issue"; every prefix ending at a "|" is a candidate pid
      // (matches the old `k.startsWith(pid + "|")` test even if a pid held a "|").
      for (let i = k.indexOf("|"); i !== -1; i = k.indexOf("|", i + 1)) pids.add(k.slice(0, i));
    }
    evidencePidsCache.set(counts, pids);
  }
  return pids.has(String(pid));
};
const videoItemsOf = (videoItems, pid) => {
  const v = videoItems?.[pid];
  return Math.max(0, Number(typeof v === "object" && v ? v.items : v) || 0);
};

/**
 * One member's standing against their coverage target →
 * { target, items, given, under, reason }. `gapWaiting` says whether a gap
 * entry is waiting in their frontier. Members without an item target (tier 3+)
 * use the slot rule (VIDEO_LANE_COVERED).
 */
export function videoLaneStatus({ tier, items = 0, given = 0, gapWaiting = false, targets = VIDEO_LANE_TARGETS, covered = VIDEO_LANE_COVERED, slotFactor = VIDEO_LANE_SLOT_FACTOR } = {}) {
  const target = videoLaneTarget(tier, targets);
  if (!target) {
    const under = given < covered;
    return { target: null, items, given, under, reason: under ? "below the slot rule" : `covered (${covered} lane slots)` };
  }
  if (items >= target.max) return { target, items, given, under: false, reason: `target reached (${items} ≥ ${target.max} items)` };
  if (given >= target.max * slotFactor) return { target, items, given, under: false, reason: `slot budget spent (${given} lane slots, ${items} item(s))` };
  if (items < target.min) return { target, items, given, under: true, reason: `below target (${items} of ${target.min}–${target.max} items)` };
  if (gapWaiting) return { target, items, given, under: true, reason: `gap item waiting (${items} of ${target.min}–${target.max} items)` };
  return { target, items, given, under: false, reason: `target reached (${items} ≥ ${target.min} items, no gap item waiting)` };
}

/**
 * Lane members: tier-1 / tier-2 members under their coverage target, and
 * zero-evidence members of other tiers not yet covered →
 * [{ politician_id, tier, no_evidence, i, status }].
 * `videoItems` maps pid → video / official-speech Locker items (strong / weak).
 */
export function videoLaneMembers(roster = [], { counts = {}, state = null, covered = VIDEO_LANE_COVERED, videoItems = {}, gapWaiting = null, targets = VIDEO_LANE_TARGETS } = {}) {
  const st = normaliseVideoLaneState(state);
  const out = [], seen = new Set();
  (roster || []).forEach((r, i) => {
    const pid = String(r?.politician_id || "");
    if (!pid || seen.has(pid)) return;
    seen.add(pid);
    const tier = Number(r.tier);
    const no_evidence = !evidenceIn(counts, pid);
    const target = videoLaneTarget(tier, targets);
    if (!(target || no_evidence)) return;
    const status = videoLaneStatus({ tier, items: videoItemsOf(videoItems, pid), given: st.given[pid] || 0, gapWaiting: typeof gapWaiting === "function" ? !!gapWaiting(pid) : false, targets, covered });
    if (!status.under) return;
    out.push({ politician_id: pid, tier: Number.isFinite(tier) && tier > 0 ? tier : 9, no_evidence, i, status });
  });
  return out;
}

/**
 * Plan this run's video lane. Never throws. Returns { picks, reserved,
 * members, eligible, covered, targets, state } — `picks` are pull-list
 * sources (each marked video_lane: true, and wva_gap: true when they work on a
 * gap issue), `targets` the tier-1 / tier-2 tally, `state` the lane state to
 * persist. `known` (normalised URLs already in the pull list) and
 * `pendingVideoIds` (ids waiting in the transcript queue) are skipped.
 */
export function planVideoLane(fresh, {
  roster = [], counts = {}, state = null, perRun = VIDEO_LANE_PER_RUN, covered = VIDEO_LANE_COVERED,
  known = new Set(), pendingVideoIds = new Set(), configs = null, log = console.log,
  videoItems = {}, wordGaps = null, targets = VIDEO_LANE_TARGETS,
} = {}) {
  const st = normaliseVideoLaneState(state);
  const out = { picks: [], reserved: 0, members: [], eligible: [], covered: [], targets: null, state: st };
  const vid = (u) => (/[?&]v=([A-Za-z0-9_-]{11})/.exec(String(u || "")) || [])[1] || null;
  const open = (pid) => (fresh?.frontier?.[pid] || []).filter((e) => isVideoSpeechEntry(e) && !isCspanEntry(e))
    .filter((e) => { const u = normUrl(e.url); const id = vid(e.url); return !known.has(u) && !fresh.seen?.[u] && !(id && pendingVideoIds.has(id)); });
  const gapWaiting = (pid) => !!wordGaps?.[pid] && open(pid).some((e) => isWvaGapEntry(e, wordGaps));
  // Tier-1 / tier-2 standing (logged every run) and who has left the lane.
  const tally = { 1: { members: 0, under: 0, reached: 0 }, 2: { members: 0, under: 0, reached: 0 } };
  const seen = new Set();
  for (const r of roster || []) {
    const pid = String(r?.politician_id || "");
    if (!pid || seen.has(pid)) continue;
    seen.add(pid);
    const tier = Number(r.tier);
    const target = videoLaneTarget(tier, targets);
    if (target) {
      const s = videoLaneStatus({ tier, items: videoItemsOf(videoItems, pid), given: st.given[pid] || 0, gapWaiting: gapWaiting(pid), targets, covered });
      const t = tally[tier] || (tally[tier] = { members: 0, under: 0, reached: 0 });
      t.members++;
      if (s.under) t.under++; else { t.reached++; out.covered.push(pid); }
    } else if ((st.given[pid] || 0) >= covered) out.covered.push(pid);
  }
  out.covered.sort();
  out.targets = { tier1: { ...tally[1], ...(targets?.[1] || {}) }, tier2: { ...tally[2], ...(targets?.[2] || {}) } };
  const targetLine = () => log(`video-lane: targets — tier 1: ${tally[1].under} of ${tally[1].members} member(s) under target (${targets?.[1]?.min}–${targets?.[1]?.max} video/speech items) · tier 2: ${tally[2].under} of ${tally[2].members} under target (${targets?.[2]?.min}–${targets?.[2]?.max})`);
  if (!fresh?.frontier || !(perRun > 0)) { targetLine(); return out; }
  const candidates = [];
  for (const m of videoLaneMembers(roster, { counts, state: st, covered, videoItems, gapWaiting, targets })) {
    const entries = open(m.politician_id)
      .map((e) => ({ e, gap: isWvaGapEntry(e, wordGaps) }))
      .sort((a, b) => (Number(b.gap) - Number(a.gap)) || (videoEntryRank(a.e) - videoEntryRank(b.e)) || String(b.e.published || b.e.found_at || "").localeCompare(String(a.e.published || a.e.found_at || "")));
    if (entries.length) candidates.push({ ...m, entries, gap: entries[0].gap, hearing: entries.some((x) => videoEntryRank(x.e) === 0) });
  }
  out.eligible = candidates.map((c) => c.politician_id);
  if (!candidates.length) {
    out.state = { focus: null, given: st.given };
    targetLine();
    log(`video-lane: 0 of ${perRun} reserved slot(s) used · no high-value member under target with video waiting · ${out.covered.length} at target / covered`);
    return out;
  }
  candidates.sort((a, b) => (Number(b.politician_id === st.focus) - Number(a.politician_id === st.focus))
    || (Number(b.no_evidence) - Number(a.no_evidence)) || (Number(b.gap) - Number(a.gap)) || (a.tier - b.tier) || (Number(b.hearing) - Number(a.hearing)) || (a.i - b.i));
  const take = (c, x) => {
    const { rank, found_from, found_at, attempts, ...src } = x.e;
    const relabel = relabelCspanSourceType(src.source_type, videoSpeechConfigFor(c.politician_id, configs)?.chamber ?? null);
    if (relabel) src.source_type = relabel;
    out.picks.push({ ...src, video_lane: true, ...(x.gap ? { wva_gap: true } : {}) });
  };
  // The focus member (else the first in order) fills every slot it can, then the next member.
  for (const c of candidates) {
    while (out.picks.length < perRun && c.entries.length) take(c, c.entries.shift());
    if (out.picks.length >= perRun) break;
  }
  out.reserved = out.picks.length;
  out.members = [...new Set(out.picks.map((p) => p.politician_id))];
  const given = { ...st.given };
  for (const p of out.picks) given[p.politician_id] = (given[p.politician_id] || 0) + 1;
  // The member served first stays the focus while they are under target with
  // entries left; the next run otherwise moves on (re-checked against targets).
  out.state = { focus: out.members[0] || null, given };
  for (const p of out.picks) log(`video-lane: SLOT ${p.politician_id}|${p.topic} ${p.url} (${p.source_class} · ${p.speech_kind || "video/speech"} · ${p.source_type}${p.wva_gap ? " · Word vs Action gap issue" : ""}) — reserved video slot (${candidates.find((c) => c.politician_id === p.politician_id)?.status?.reason || "in the lane"})`);
  targetLine();
  log(`video-lane: ${out.reserved} of ${perRun} reserved slot(s) used · ${out.picks.filter((p) => p.wva_gap).length} on a gap issue · ${out.eligible.length} high-value member(s) under target with video waiting · ${out.covered.length} at target / covered`);
  return out;
}

// ── Speech transcript pull (floor_speech / hearing_transcript) ─────────────

// A speaker label opens a turn: "Mr. THOMPSON of Pennsylvania.", "Ms. DEAN of
// Pennsylvania.", "Mr. MASSIE.", "Chairman ELLZEY.", "Senator Fischer.", "The
// SPEAKER pro tempore (Mr. Bost).". A name may be up to three words ("Blunt
// Rochester", "McClain Delaney"); a label that cannot be read still ENDS the
// turn before it, so its words are never added to the previous speaker's.
const NAME_TOKEN = "[A-Z][A-Za-z'’-]+";
const SPEAKER_LINE = new RegExp(`^\\s{2,}((?:(?:Mr|Ms|Mrs|Miss|Dr)\\.\\s+${NAME_TOKEN}(?:\\s+${NAME_TOKEN}){0,2}(?:\\s+of\\s+[A-Z][a-z]+(?:\\s+[A-Z][a-z]+)*)?)|(?:The\\s+(?:SPEAKER|CHAIR|CHAIRMAN|CHAIRWOMAN|PRESIDING OFFICER|ACTING PRESIDENT|CLERK|VICE PRESIDENT|PRESIDENT)(?:\\s+pro\\s+tempore)?(?:\\s+\\([^)]*\\))?)|(?:(?:Chairman|Chairwoman|Chair|Vice Chair|Vice Chairman|Ranking Member|Senator|Representative|Delegate|Secretary|Under Secretary|Assistant Secretary|Deputy Secretary|Director|Deputy Director|Inspector General|Attorney General|General|Judge|Justice|Admiral|Vice Admiral|Rear Admiral|Governor|Lieutenant Governor|Mayor|Commissioner|Ambassador|Administrator|Chief|Professor|Sheriff|Colonel|Lieutenant Colonel|Captain|Major|Lieutenant|Commander|Sergeant|Superintendent|Dean|Chancellor|President|Officer|Agent)\\s+${NAME_TOKEN}(?:\\s+${NAME_TOKEN}){0,2}))\\.\\s+`);
const NOISE_LINE = /^\s*(?:\{time\}\s*\d+|\[\[Page [^\]]+\]\]|_{5,}|-{5,}|\[.*Congressional Record.*\]|\[(?:House|Senate)\]|\[Pages? [^\]]+\]|From the Congressional Record Online.*)\s*$/i;

export const STATE_NAMES = {
  AL: "Alabama", AK: "Alaska", AZ: "Arizona", AR: "Arkansas", CA: "California", CO: "Colorado", CT: "Connecticut", DE: "Delaware", FL: "Florida", GA: "Georgia",
  HI: "Hawaii", ID: "Idaho", IL: "Illinois", IN: "Indiana", IA: "Iowa", KS: "Kansas", KY: "Kentucky", LA: "Louisiana", ME: "Maine", MD: "Maryland",
  MA: "Massachusetts", MI: "Michigan", MN: "Minnesota", MS: "Mississippi", MO: "Missouri", MT: "Montana", NE: "Nebraska", NV: "Nevada", NH: "New Hampshire", NJ: "New Jersey",
  NM: "New Mexico", NY: "New York", NC: "North Carolina", ND: "North Dakota", OH: "Ohio", OK: "Oklahoma", OR: "Oregon", PA: "Pennsylvania", RI: "Rhode Island", SC: "South Carolina",
  SD: "South Dakota", TN: "Tennessee", TX: "Texas", UT: "Utah", VT: "Vermont", VA: "Virginia", WA: "Washington", WV: "West Virginia", WI: "Wisconsin", WY: "Wyoming",
  DC: "District of Columbia", PR: "Puerto Rico", GU: "Guam", VI: "Virgin Islands", AS: "American Samoa", MP: "Northern Mariana Islands",
};
// GPO prints the territory both ways ("Northern Mariana Islands", "Northern Marina Islands" in one hearing).
const STATE_ALIASES = { "northern marina islands": "northern mariana islands", "u.s. virgin islands": "virgin islands" };
const foldName = (s) => asciiName(s).toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
const stateKey = (s) => { const k = foldName(s); return STATE_ALIASES[k] || k; };
const STATE_RE_SRC = [...Object.values(STATE_NAMES), ...Object.keys(STATE_ALIASES).map((k) => k.replace(/\b\w/g, (c) => c.toUpperCase()))].sort((a, b) => b.length - a.length).map(reEsc).join("|");

/** Last word of a name ("Frederica S. Wilson" → "wilson", "Lisa Blunt Rochester" → "rochester"), folded for comparing. */
export function surnameKey(name) {
  const parts = asciiName(name).replace(/["“”(].*?["“”)]/g, " ").split(/[\s,]+/).filter(Boolean);
  while (parts.length > 1 && NAME_SUFFIX.test(parts[parts.length - 1])) parts.pop();
  return foldName(parts[parts.length - 1] || "").replace(/\.$/, "");
}

/** { title, surname, state } of one speaker label as printed, or null (the Chair, the Clerk …). */
export function parseSpeakerLabel(label) {
  const m = /^(Mr|Ms|Mrs|Miss|Dr|Chairman|Chairwoman|Chair|Ranking Member|Senator|Representative)\.?\s+(.+?)(?:\s+of\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*))?$/.exec(oneLine(label));
  if (!m) return null;
  return { title: m[1], surname: surnameKey(m[2]), state: m[3] ? stateKey(m[3]) : "" };
}

// Member roster for "is this surname shared?": current members of one chamber.
const MEMBERS = (MEMBER_MAP?.members || []).filter((m) => m && m.slug && m.serving119 !== false);
const MEMBER_BY_SLUG = new Map(MEMBERS.map((m) => [m.slug, m]));

/**
 * Who a politician is, for matching speaker labels: { name, surname, state (full
 * name, folded), chamber, shared, sameState }. State and chamber come from the
 * member map (by politician id), else the configuration, else the page address.
 * `shared` is true when another current member of that chamber has the same
 * surname; `sameState` when one of them is from the same state too.
 */
export function speakerIdentity({ pid = "", name = "", surname = "", state = "", chamber = "", url = "" } = {}, { members = MEMBERS, bySlug = MEMBER_BY_SLUG } = {}) {
  const m = bySlug.get(String(pid)) || null;
  const sk = surnameKey(surname || m?.name || name);
  let ch = chamber || m?.chamber || "";
  if (!ch) { const g = /-Pg([HSE])\d/.exec(String(url)) || /(hhrg|jhrg|shrg)/.exec(String(url)); ch = g ? (/^[HE]$|^[hj]hrg$/.test(g[1]) ? "house" : "senate") : ""; }
  const abbr = String(state || m?.state || "").toUpperCase();
  const st = stateKey(STATE_NAMES[abbr] || state || "");
  const same = members.filter((x) => (!ch || x.chamber === ch) && surnameKey(x.name) === sk && x.slug !== String(pid));
  return {
    name: oneLine(name || m?.name || pid), surname: sk, state: st, chamber: ch,
    shared: same.length > 0,
    sameState: !!st && same.some((x) => stateKey(STATE_NAMES[String(x.state).toUpperCase()] || "") === st),
  };
}

const HEARING_END = /^\s*(?:APPENDIX|Appendix|PREPARED STATEMENTS?|Prepared Statements?:?|Questions and Answers|QUESTIONS AND ANSWERS|Response to written|Submitted Material|Material Submitted|Additional Material)/;
const ROSTER_NAME = "[A-Z][A-Za-z'’.-]*(?:\\s+[A-Z][A-Za-z'’.-]*){1,3}";

/**
 * Who a hearing transcript says was there: the committee roster ("ROGER WILLIAMS,
 * Texas, Chairman", also two-column Senate rosters), the "Members present:" /
 * "Present:" / "Also present:" lists, and the witnesses named in the contents.
 * Returns { members: [{ surname, state }], witnesses: Set of surnames }. Pure
 * text; the lists are empty when the transcript carries none (the caller then
 * drops every label it cannot confirm).
 */
export function hearingParticipants(text) {
  const lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
  const members = [];
  const add = (surname, state) => { if (surname && !members.some((x) => x.surname === surname && x.state === (state || ""))) members.push({ surname, state: state || "" }); };
  let head = lines.findIndex((l) => /^\s*C\s?O\s?N\s?T\s?E\s?N\s?T\s?S\s*$/.test(l));
  if (head < 0) head = Math.min(lines.length, 400);
  // Committee roster, before the contents: "FIRST LAST, State[, Chairman]" (capitals or mixed case).
  const rosterRe = new RegExp(`(${ROSTER_NAME})(?:,\\s+(?:Jr|Sr|II|III)\\.?)?,\\s+(${STATE_RE_SRC})\\b`, "g");
  for (const line of lines.slice(0, head)) for (const m of line.matchAll(rosterRe)) add(surnameKey(m[1]), stateKey(m[2]));
  // "Members present: Hudson, Allen, Carter of Georgia, … and Pallone (ex officio)." / "Present: Senators Fischer [presiding], …" / "Also present: Representative Joyce."
  const body = lines.join(" ").replace(/\s+/g, " ");
  for (const m of body.matchAll(/(?:Members\s+present|Also\s+present|Present)\s*:\s*(?:(?:Representatives?|Senators?|Members?)\s+)?([^.]*?)\.(?=\s|$)/gi)) {
    for (const nm of m[1].replace(/\([^)]*\)|\[[^\]]*\]/g, " ").split(/,|\band\b/)) {
      const t = /^\s*(?:Hon\.|Dr\.|Mr\.|Ms\.|Mrs\.)?\s*(.+?)(?:\s+of\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*))?\s*$/.exec(nm);
      const k = t ? surnameKey(t[1]) : "";
      if (!k) continue;
      const st = t[2] ? stateKey(t[2]) : "";
      if (st || !members.some((x) => x.surname === k)) add(k, st);
    }
  }
  // Witnesses: the column-0 entries of the WITNESSES block, "Mr. Ted Ellis, Deputy Policy Director, …".
  const witnesses = new Set();
  const w = lines.findIndex((l, i) => i >= head && i < head + 120 && /^\s*WITNESSES\s*$/i.test(l));
  if (w >= 0) {
    for (let i = w + 1; i < lines.length; i++) {
      const l = lines[i];
      if (HEARING_END.test(l) || /^\s{12,}\S/.test(l)) break; // a centred heading ends the block
      const e = /^(?=\S)([^,\n]+?),\s+\S/.exec(l);
      if (e) { const k = surnameKey(e[1].replace(/^(?:Mr|Ms|Mrs|Miss|Dr|Prof|Hon)\.\s+/, "").replace(/\b(?:Representative|Senator|The Honorable|Honorable)\s+/g, "")); if (k && /^[a-z'-]+$/.test(k)) witnesses.add(k); }
    }
  }
  return { members, witnesses };
}

/**
 * The member's own speaking turns in a Congressional Record / hearing text.
 * `who` is a speakerIdentity (a bare surname string is read as { surname } with no
 * state — nothing then tells two members of the same name apart). `kind`:
 *   "floor"   — Congressional Record. A label with a state ("Mr. THOMPSON of
 *               Pennsylvania") counts only when the state is theirs. A label
 *               without one counts only when no other member of the chamber
 *               shares the surname.
 *   "hearing" — a hearing transcript. "Mr./Ms./Chairman SURNAME." counts only
 *               when that member is on the hearing's member list (committee
 *               roster or Present lists). A speaker who is not is a witness
 *               and is dropped; so is a surname the witness list shares.
 * Returns { turns, dropped: { ambiguous, other_state, witness } }.
 */
export function ownSpeakingTurnsDetailed(html, who, { kind = "floor" } = {}) {
  const id = typeof who === "string" ? { surname: surnameKey(who), state: "", chamber: "", shared: false, sameState: false } : { ...who, surname: surnameKey(who?.surname || who?.name || "") };
  const text = decodeEntities(String(html || "").replace(/<[^>]+>/g, ""));
  const dropped = { ambiguous: 0, other_state: 0, witness: 0 };
  const hearing = kind === "hearing" ? hearingParticipants(text) : null;
  const sameName = hearing ? hearing.members.filter((x) => x.surname === id.surname) : [];
  const verdict = (label) => {
    const p = parseSpeakerLabel(label);
    if (!p || p.surname !== id.surname) return "other";
    // A committee chair / ranking member is a hearing title; the Record's labels are Mr. / Ms. / Dr.
    if (!hearing && /^(?:Chair|Ranking)/.test(p.title)) return "other";
    if (p.state) {
      if (id.state && p.state !== id.state) return "other_state";
      if (!id.state && id.shared) return "ambiguous";
      if (id.sameState) return "ambiguous";
    } else if (!hearing && (id.shared || id.sameState)) return "ambiguous";
    if (!hearing) return "own";
    // Hearing: they must be on the member list.
    const onList = sameName.some((x) => !x.state || !id.state || x.state === id.state);
    if (!onList) return "witness";
    if (!p.state) {
      // Two people of this surname on the list, or a witness who shares it: an unstated label cannot say which.
      const states = new Set(sameName.map((x) => x.state || "?"));
      if (states.size > 1 || hearing.witnesses.has(id.surname) || id.sameState) return "ambiguous";
    }
    return "own";
  };
  const turns = [];
  let cur = null;
  // Inline speaker changes (video-quality-v1): a label run into the line after a
  // sentence end or an interruption "----" ("…the bill.  Mr. MASSIE. I yield…")
  // starts its own line, so the next speaker's words never join this turn.
  const split = text.replace(MIDLINE_LABEL, (all, pre, label) => pre + "\n  " + label);
  for (const line of split.split(/\r?\n/)) {
    if (NOISE_LINE.test(line)) continue;
    const m = SPEAKER_LINE.exec(line);
    if (m) {
      if (cur) turns.push(cur);
      const v = verdict(m[1].trim());
      if (v in dropped) dropped[v]++;
      cur = v === "own" ? [line.slice(m[0].length)] : null;
      continue;
    }
    if (cur) cur.push(line);
  }
  if (cur) turns.push(cur);
  return { turns: turns.map((t) => closeTurn(oneLine(t.join(" ")))).filter(Boolean), dropped };
}

// A mid-line CREC / hearing label: an ALL-CAPS surname after a title, following a
// sentence end or an interruption "----" (a prose "Mr. Smith." is not split).
const CAPS_NAME = "[A-Z][A-Z'’-]+(?:\\s+[A-Z][A-Z'’-]+){0,2}(?:\\s+of\\s+[A-Z][a-z]+(?:\\s+[A-Z][a-z]+)*)?";
const MIDLINE_LABEL = new RegExp("([.?!”\"]|-{2,}|—)[ \\t]+((?:(?:Mr|Ms|Mrs|Miss|Dr)\\.\\s+" + CAPS_NAME + "|The\\s+(?:SPEAKER|CHAIR|CHAIRMAN|CHAIRWOMAN|PRESIDING OFFICER|ACTING PRESIDENT|CLERK|VICE PRESIDENT|PRESIDENT)(?:\\s+pro\\s+tempore)?(?:\\s+\\([^)]*\\))?|(?:Chairman|Chairwoman|Senator|Admiral|General|Secretary|Governor)\\s+" + CAPS_NAME + ")\\.[ \\t]+)", "g");
/** A turn ends a sentence: an interrupted "as----" closes, so it never runs into the next turn's words. */
function closeTurn(t) {
  const s = String(t || "").replace(/\s*(?:-{2,}|—)\s*$/, "—").trim();
  if (!s) return "";
  return /[.?!…”"'’)\]]$/.test(s) ? s : s + ".";
}

/** The member's own speaking turns, joined (see ownSpeakingTurnsDetailed). */
export const ownSpeakingTurns = (html, who, opts) => ownSpeakingTurnsDetailed(html, who, opts).turns;

const speechKey = (src, fetchedAt) => `${[src.politician_id, src.topic, src.source_id].filter(Boolean).join("/")}/${fetchedAt.replace(/[:.]/g, "-")}.json`;

/**
 * Pull one floor speech / hearing transcript page. Never throws. The record
 * body is the member's own turns only; with none, nothing is stored and the
 * source is skipped (ok, logged). Result carries `speech` for the run log.
 */
export async function pullSpeechTranscript(src, { fetch, store, now = () => new Date(), onRecord, log = console.log, storeName = "raw-ingest" }) {
  const fetchedAt = now().toISOString();
  const cfg = videoSpeechConfigFor(src.politician_id)
    || (src.speaker_surname ? { name: oneLine(src.speaker_name) || src.politician_id, surname: src.speaker_surname } : null);
  const speech = { kind: src.source_class, own_turns: 0 };
  try {
    if (!cfg) throw new Error("no video/speech configuration for this politician");
    const res = await fetch(src.url, { headers: { "user-agent": UA, accept: "text/html,*/*" }, redirect: "follow", signal: AbortSignal.timeout(SPEECH_FETCH_TIMEOUT_MS) });
    const html = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // Who they are, for matching the printed labels (state, chamber, whether the
    // surname is shared): a "Mr. THOMPSON of Pennsylvania" is not the other Thompson,
    // and a witness called Harris is not the member called Harris.
    const who = speakerIdentity({ pid: src.politician_id, name: cfg.name, surname: cfg.surname, state: src.speaker_state || cfg.state || "", chamber: cfg.chamber || "", url: src.url });
    const { turns, dropped } = ownSpeakingTurnsDetailed(html, who, { kind: src.source_class === "hearing_transcript" ? "hearing" : "floor" });
    speech.own_turns = turns.length;
    const dropNote = Object.entries(dropped).filter(([, n]) => n).map(([k, n]) => `${n} ${k.replace("_", " ")}`).join(", ");
    if (dropNote) log(`raw-ingest: SPEECH MATCH ${src.politician_id} ${src.url} — not counted as ${cfg.name}'s: ${dropNote} turn(s)`);
    if (!turns.length) {
      log(`raw-ingest: SPEECH SKIP ${src.politician_id} ${src.url} (${src.source_class}) — no speaking turn by ${cfg.name} in the text; nothing scored`);
      return { ok: true, key: null, url: src.url, fetched_at: fetchedAt, speech };
    }
    const body = turns.join("\n\n").slice(0, MAX_SPEECH_BODY_CHARS);
    const record = {
      url: src.url,
      final_url: res.url || src.url,
      fetched_at: fetchedAt,
      source_type: src.source_type,
      politician_id: src.politician_id,
      topic: src.topic,
      ...(src.source_id ? { source_id: src.source_id } : {}),
      source_tier: 2,
      http_status: res.status,
      content_type: `text/plain; source=${src.source_class} (member's own turns)`,
      body_chars: body.length,
      body,
      type: "speech",
      speech_kind: src.speech_kind || speechKindOf(src.title, { collection: src.source_class === "floor_speech" ? "CREC" : "CHRG" }),
      ...(src.title ? { title: src.title } : {}),
      ...(src.published ? { date: String(src.published).slice(0, 10) } : {}),
      own_turns: turns.length,
    };
    const key = speechKey(src, fetchedAt);
    await store.setJSON(key, record);
    console.log(`raw-ingest: OK ${src.url} → ${storeName}/${key} (${body.length} chars, ${turns.length} own speaking turn(s) by ${cfg.name}, ${src.source_class}, tier 2)`);
    if (onRecord) {
      try { await onRecord(Object.freeze({ ...record, key })); }
      catch (e) { console.log(`raw-ingest: hook error for ${key} — ${e?.message || e}`); }
    }
    return { ok: true, key, url: src.url, fetched_at: fetchedAt, body_chars: body.length, speech };
  } catch (e) {
    const { cls, error } = describeFetchError(e);
    console.log(`raw-ingest: FAIL ${src.url} at ${fetchedAt} — ${error}`);
    return { ok: false, url: src.url, fetched_at: fetchedAt, error, error_class: cls, speech };
  }
}
