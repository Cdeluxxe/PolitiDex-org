// ─────────────────────────────────────────────────────────────────────────────
// Raw ingest — scheduled cron · Phase 3 (raw store only)
// ─────────────────────────────────────────────────────────────────────────────
// Every 4 hours (6 runs/day) pulls the 8 configured pages — 5 politicians
// (Talarico, Hinojosa, Abbott, Paxton, Cornyn) across 2 topics (cost_living,
// healthcare_costs); see SOURCES in raw-ingest-core.mjs — and stores each one
// untouched (HTML, URL, timestamp, source type) as its own record in the
// "raw-ingest" Blobs store. ~48 records/day. A failed source writes nothing and
// does not stop the others.
//
// Phase 5: after each record is stored, the existing Phase 4 scorer runs on it
// and LOGS a candidate stance (position + confidence) and whether the rules
// found a clear position. (Phase 5 was log-only; since Phase 6 every candidate
// also goes to the Evidence Locker, and since the promoted-stances pass the
// Locker feeds pdx_stated_positions — see below. The ground-truth file is
// still never written.) Every run logs one
// "raw-ingest: OK …" / "raw-ingest: FAIL …" line per source plus a summary.
//
// Framing + re-score pass (scorer rules phase9-v1):
//   · The scorer reads what is actually said: only the politician's own voice
//     scores (reported speech, letters' "your policy", "the policy that bans …"
//     are someone else acting); opposing a cut is support for the program
//     (counter-frames flip the side); negations and reported figures are
//     mentions; "Roe v. Wade" is one sentence; a cross-topic read needs a page
//     that addresses the topic (stance-score-core.mjs R17).
//   · The Locker writer replaces an item written under OLDER rules with the
//     current read when the page is re-read (W4), and keeps a strong read on
//     the other side instead of holding it back (W6).
//   · Items the cron has not come back to are re-read by locker-rescore-cron.mts.
//   · Promotion carries a Steady / Mixed / Thin consistency signal, and solid
//     evidence on both sides promotes a Mixed stance (stated-positions-core.mjs).
//
// Phase 6:
//   · DISCOVERY — before pulling, each politician in SOURCES gets one extra
//     known URL checked (issues index / newsroom; DISCOVERY_PATTERNS). New
//     stable pages join this run's pull list, total capped at
//     MAX_SOURCES_PER_RUN (11, i.e. under 12). Every new URL is logged.
//   · EVIDENCE LOCKER — after a candidate is logged, it becomes an item in the
//     "evidence-locker" Blobs store at one of three strengths: strong (clear
//     position, confidence ≥ 0.8), weak (clear, 0.3–0.79, incl. implication-
//     driven reads) or mention (< 0.3 or no clear position, with topic mentions
//     and an excerpt). Ground-truth pair: a clear read must match the
//     ground-truth position; anything else: campaign/official page only. A
//     strong item is never overwritten; every write and skip is logged.
//     The ground-truth file is imported read-only and never written.
//
// Coverage pass:
//   · ROTATION — the scheduled run no longer pulls only the fixed five. It
//     plans each run from ROSTER (planRun): politicians with a district board
//     and stated positions first, then those with one of the two, taking whole
//     politicians from a persisted cursor until the run reaches
//     MAX_SOURCES_PER_RUN (11). The next run continues from where this one
//     stopped, so successive runs check different people.
//   · OFFICIAL SOURCES — each planned politician's official pattern (state
//     legislature page, House/Senate newsroom, governor/agency newsroom) is
//     checked with the existing stable-page test and joins the pull list when
//     it is stable and not already included. Its slot is reserved in the plan,
//     so the cap holds either way.
//   · REVIEW FLAGS — db/evidence-locker-review.json is passed to the Locker
//     writer; a flagged item (reviewed / needs_edit / hidden) is never written
//     over. Logged as "evidence-locker: FLAGGED …".
//   · RUN LOG — one "raw-ingest: run plan …" line (politicians, cursor) before
//     pulling and one "raw-ingest: run included …" line (politicians and source
//     types actually pulled) after discovery.
//
// All-topics pass:
//   · Every stored page is scored against EVERY issue key in the register
//     (SCORED_TOPICS — cost_living and healthcare_costs keep their calibrated
//     rules; the rest read stance-topic-vocab.mjs). The page's own topic is
//     handled exactly as before; another topic yields a candidate only when the
//     page carries directional language on it (explicit or implied). Each
//     candidate goes through the same Locker writer and thresholds, keyed by its
//     own issue key, so one page can write items on several issues.
//   · Sources, discovery, roster, official-source check, review flags and the
//     per-run cap are unchanged.
//   · TOPIC LOG — "stance-score: run topics …" (candidates per topic) and
//     "evidence-locker: topics with new items this run …" (items per topic, by
//     strength) close every run; the report carries the same under `topics`.

// Every-minute pass:
//   · SCHEDULE — every minute ("* * * * *") instead of every 4 hours.
//   · CAPS — up to MAX_POLITICIANS_PER_RUN (12 by default; set
//     PDX_RAW_INGEST_MAX_POLITICIANS=8 to revert) politicians, MAX_SOURCES_PER_
//     POLITICIAN (6) sources each and MAX_SOURCES_PER_RUN (36) sources in total
//     per run. Fetch ceilings keep a run inside RUN_BUDGET_MS (25 s); the hard
//     stop stays at 36 s. Each run logs "raw-ingest: run duration …" or
//     "raw-ingest: SLOW RUN …", and the run-plan line includes
//     "planner: N politician cap".
//   · Record shape, Locker writer, thresholds, review flags and rotation logic
//     are unchanged. (Notes below that mention the 4-hour schedule or a cap of
//     11 describe earlier passes.)

// Extra source types pass:
//   · Five more source classes join the rotation (raw-ingest-source-types.mjs):
//     a member's own house.gov / senate.gov press releases and issue sections,
//     Congress.gov member / lead-author pages, state legislature member pages,
//     governor / statewide releases, and more campaign Issues / Priorities
//     sub-pages. Every URL is one the site already cites for that politician.
//   · Same caps, schedule, record shape and Locker writer. A politician with
//     more pages than their per-run slots rotates through them by cycle.
//   · RUN LOG — "raw-ingest: run included …" adds "source classes" (pages per
//     class; "existing" = the pages configured before this pass).

// Official social pass (YouTube only for now):
//   · Official / campaign YouTube channels already cited on the site
//     (raw-ingest-social.mjs). One channel = one source slot; each new recent
//     video becomes its own raw item record — type "video", date, link,
//     excerpt, weight "mention" — with no scoring and no Locker write.
//   · Excerpt = transcript first; on failure/empty, the description, logged as
//     "raw-ingest: TRANSCRIPT FALLBACK …". "raw-ingest: youtube — …" closes the
//     run with the transcript vs. fallback tally (also report.youtube).
//   · Social slots are filled last (after every official / campaign page), so
//     the caps and the priority of official pages are unchanged.

// Video transcript pass:
//   · The watch-page caption scrape is gone (YouTube answers server fetches
//     with a bot check). Transcripts come from the background transcriber
//     (netlify/functions/video-transcribe.mts → video-transcripts.mjs: Gemini
//     via the Netlify AI Gateway, cached once per video id in the
//     "video-transcripts" store). This cron only reads that cache.
//   · A channel video or cited own-channel video WITH a cached transcript in
//     which the politician speaks is a page-shaped record and goes through
//     onRecord (scorer + Locker writer); its items link to watch?v=ID&t=NNs.
//     Without one, it stays a mention (channel) or is skipped (cited video)
//     and is queued; when this run queued any, the cron wakes the transcriber.
//   · RUN LOG — "raw-ingest: youtube — …" adds "queued for the background
//     transcriber"; report.youtube.queued.

// Tier-2 evidence pass (pool v2):
//   · The rotation pool (db/raw-ingest-pool-expansion-2026-11.json) opens to
//     official government sources — Congress.gov member / measure pages and
//     the politician's own office or committee pages on other government hosts
//     — and videos cited from the politician's OWN YouTube channel (pulled like
//     a page: transcript, else description, and scored). Every page is tagged
//     `source_tier` (1 = first-party campaign / official page, unchanged; 2 =
//     the new sources) and the tier rides onto the raw record and the Locker
//     item. Scoring, R8 / R15, Locker thresholds and cross-topic checks are the
//     same for both tiers. News, voter guides, general archives and retired
//     URLs stay out.
//   · A rotation state stored under an older pool version starts a fresh cycle
//     ("raw-ingest: pool version …") so the next runs reach the new sources.
//   · RUN LOG — "raw-ingest: run included …" adds "evidence tiers".

// Roster priority + baseline pass:
//   · ROSTER grows beyond the previous 13 to more sitting members with a
//     district board and/or stated positions. Tier 1 = board + several stated
//     positions; tier 2 = board or stated positions; tier 3 = the rest of the
//     previous 13.
//   · PER-ISSUE BASELINE — before each run the Locker is counted per
//     politician + issue; a pair with 1 strong or 3 weak items (any mix of the
//     same weight; mentions do not count) is filled. Pages on a filled issue are
//     not chased (left out of the pull list); a politician with every issue
//     filled is deprioritised — behind everyone else, and in only one rotation
//     cycle out of three. New finds on a filled issue are still stored.
//   · ROTATION — planRun works in cycles from a persisted state ({ cycle, done })
//     instead of a bare cursor; the per-run cap, the 4-hour schedule,
//     official-source checks, review flags, scoring and Locker thresholds are
//     unchanged.
//   · RUN LOG — "raw-ingest: roster …" (size, tiers), "raw-ingest: run plan …"
//     (who, tier, deprioritised, filled issues skipped) and "raw-ingest:
//     baseline progress …" (which politician + issue pairs are filled).

// Promoted stances pass:
//   · PROMOTION — after the Locker writes, every politician with a write this
//     run and every politician the run planned is recomputed from their Locker
//     items (stated-positions-core.mjs): at least one strong item, or three weak
//     items, on one side of an issue (no even split) promotes one stance record
//     per politician + issue into pdx_stated_positions; an issue that stops
//     qualifying is withdrawn. Served by GET /api/stated-positions as stance
//     cards that fill gaps the curated cards leave. Opt-in through
//     `statedDb`; the scheduled entry point turns it on. The Locker writer, its
//     thresholds and everything above are unchanged.
//   · RUN LOG — one "stated-positions:" line per politician whose records
//     moved, and "stated-positions: run complete …" closing the pass.

// Fresh evidence pass (raw-ingest-fresh.mjs; opt-in through `fresh`, which the
// scheduled entry point turns on):
//   · EXPANDED SOURCE TYPES — links on every index-like page the run fetches
//     (newsroom, issues index, homepage) to the politician's own press
//     releases, statements / remarks / op-eds and campaign or official issue /
//     priority pages are harvested into a persisted frontier.
//   · DISCOVERY ADDS URLs — up to FRESH_PER_POLITICIAN unfetched frontier pages
//     per planned politician join the pull list, inside the unchanged caps (a
//     page the seen ledger shows was already read gives up its slot when the
//     politician is at the cap). "discovery: fresh pages …" logs the tally.
//     Planned politicians often hold no frontier pages (their pages are single
//     releases, nothing to harvest), so free run slots under the source cap go
//     to the best frontier pages of other politicians (FRESH_SPARE_PER_RUN,
//     FRESH_PER_POLITICIAN each; the rotation itself is untouched).
//     "discovery: frontier — …" says how many candidates were considered and
//     why each one passed over was skipped; "discovery: fresh outcome …" says,
//     per fresh page, whether it was fetched and which Locker item(s) it wrote
//     or why none.
//   · HOST HEALTH (raw-ingest-hosts.mjs) — every failure is classified (dns,
//     timeout, reset, tls, 403, 429, 5xx, 404 …). A host failing at host level
//     HOST_SKIP_FAILS times in a cycle, with no success, is skipped for the rest
//     of the cycle; within a run pages on one host are pulled probe-first. A
//     run where every fetch fails at the network level across hosts is logged
//     as a RUN-SIDE OUTAGE and penalises no host.
//   · LOCKER READS are bounded (locker-read.mjs). The unbounded whole-Locker
//     read (one socket per item, 1,000+ items) used to exhaust the function's
//     file descriptors, after which every pull and every database query in the
//     run failed instantly with "fetch failed".
//   · TOPIC TARGETING — a page filed under a default topic is scored under the
//     topic the page signals, preferring topics the politician has thin or no
//     Locker coverage on ("stance-score: TARGET …"). Known issue keys only.
//   · PROMOTION — a new strong item (or weak at ≥ PROMOTE_THIN_WEAK_MIN) on a
//     thin or empty politician + issue puts that politician first in the
//     recompute, never deferred by the run budget. Curated rows and rows
//     resting on reviewed evidence are never written.
//   · HEADLINE PASS — before the full-page topic signal, the title, first h1
//     and URL slug are checked; when they clearly name one issue key it is
//     used ("stance-score: TARGET (headline override) …").
//   · FRONTIER FILTER — harvested links that are obviously low-signal
//     (congratulations, awards, "meets with", pure grant announcements,
//     ceremonial events) never enter the frontier ("discovery: FILTER …" per
//     page, "discovery: frontier filter — …" per run). Caps unchanged.
//   · COVERAGE GAPS — one read-only "raw-ingest: coverage gaps — …" line per
//     rotation run (raw-ingest-coverage.mjs); full lists at
//     GET /api/admin/raw-ingest-coverage.
//   · OPPOSING EVIDENCE — read-only (stance-check.mjs): a pair with a new strong
//     item whose strong, not-hidden items run predominantly against the curated
//     stance on file logs "stance-check: OPPOSING — …"; the run logs
//     "raw-ingest: opposing evidence — N cases". Nothing is written.
//   Locker thresholds, W1–W6 (never replacing a strong item, review flags,
//   cross-topic conflicts) and cross-topic scoring are unchanged.

// Official URL resolution pass (raw-ingest-resolve.mjs, applied when the
// roster is built in raw-ingest-core.mjs):
//   · A tier-3 row with no pages (or only weak ones) gets official pages the
//     engine resolves itself: its Congress.gov member page on one clean name +
//     state + chamber match against the committed Congress member roster, else
//     pages already cited for it on the site that are clearly its own official
//     or campaign page. Nothing is fetched, searched for or guessed; no clean
//     match → no page, skipped as before. Rows with pages and every tier-1 /
//     tier-2 row are untouched.
//   · Resolved pages go through the unchanged planner, pull path, scorer and
//     Locker writer. Caps, tier order and thresholds are unchanged.
//   · STEP 3 — a row still page-less after both steps, held by a sitting state
//     legislator, is matched against the legislature's own member directory
//     (state + chamber + surname + compatible first name, one member only) and
//     gets that member's page on the legislature's site (Utah today).
//   · RUN LOG — "raw-ingest: url resolution — …" after the roster line; the
//     report carries the same under `url_resolution`.

// Five-minute schedule + priority newsrooms pass:
//   · SCHEDULE — every 5 minutes ("*/5 * * * *") instead of every minute, to
//     cut pure re-reads of already-seen pages. Caps, the seen ledger and the
//     already-read displacement rule are unchanged.
//   · OWN-SITE NEWSROOMS — 16 members' own senate.gov / house.gov press-release
//     indexes join the roster (OWN_SITE_NEWSROOMS, raw-ingest-source-types.mjs).
//   · PRIORITY LANE — while such a member has no Locker evidence, up to
//     PRIORITY_NEWSROOMS_PER_RUN of them are planned first each run, in their
//     own lap, and their harvested frontier pages win the spare run slots.
//     "raw-ingest: priority newsrooms — …" logs the lane each run.
//   · HARVEST — release links in dated paths (/2026/11/slug), press_release
//     sections, and (on these indexes) top-level multi-word slugs are now
//     recognised as press releases.

// Video priority lane (raw-ingest-video.mjs, planVideoLane): with the video /
// speech pass on, up to VIDEO_LANE_PER_RUN (2) slots of each run are reserved
// for video / speech frontier entries of tier-1, tier-2 and zero-evidence
// members — Word vs Action gap items first, then hearing / floor — and the
// rest of the run is planned under the cap minus those slots. Coverage
// targets: tier 1 stays in the lane until 5–8 video / official-speech Locker
// items, tier 2 until 3–5 (the high end only while gap items wait); the lane
// keeps serving one member until they reach it or run out of entries.
// Zero-evidence members of other tiers leave after VIDEO_LANE_COVERED lane
// slots (state: VIDEO_LANE_STATE_KEY in the rotation store); everyone else
// keeps the leftover-slot behaviour below. "raw-ingest: video lane — …" logs it.
// Video / speech pass (raw-ingest-video.mjs; opt-in through `videoSpeech`,
// which the scheduled entry point turns on):
//   · DISCOVERY — for every planned, in-scope politician (the whole roster
//     now that the allow-list is off), at most once an hour per politician:
//     member channel uploads (verified channel ids only), C-SPAN clips naming
//     the member (YouTube Data API), floor remarks (Congressional Record) and
//     hearing transcripts (GovInfo; sitting House / Senate members). Massie
//     keeps his hand-written configuration; everyone else's is derived from
//     the roster + member map (raw-ingest-video.mjs). New URLs are queued into the same frontier as fresh pages.
//     Facebook video posts are logged as unavailable (no access configured).
//   · PULL — up to VIDEO_SPEECH_PER_POLITICIAN of them per politician per run,
//     only in free slots under the unchanged caps. Videos go through the
//     existing transcript cache / background transcriber; floor speeches and
//     hearings are read for the member's own speaking turns. Both are scored
//     by the same scorer (own topic + cross-topic) and Locker writer.
//   · RUN LOG — one "raw-ingest: video/speech …" line per source (type and
//     outcome) and a summary; report.video_speech. A failed transcription or
//     fetch is logged and skipped and never blocks the rest of the run.

// High-profile sources pass (raw-ingest-high-profile.mjs; opt-in through
// `highProfile`, which the scheduled entry point turns on):
//   · db/high-profile-sources.json lists politician id → source URLs (official
//     issue / priority pages, press pages, campaign issue pages) for
//     high-profile members the crawler misses. Every run, AFTER the crawler's
//     own pull, every listed URL is pulled with the same pullOne — same
//     "raw-ingest" store, same record shape (source_id "hp-<slug>").
//   · Each stored page is scored with the existing scorer and the candidates
//     are LOGGED only: no Locker, stated-position or ground-truth writes.
//   · Not a discovery source: the crawler's planning, caps, frontier, seen
//     ledger and host health never see these URLs (kept out of report.results;
//     reported under report.high_profile). A URL the crawler already pulled
//     this run is not fetched twice. A failed URL never stops the run.
//   · RUN LOG — one "high-profile: OK / FAIL / SKIP …" line per URL and a
//     "high-profile: N source(s) …" summary.

// Discovered campaign pages lane (raw-ingest-campaign-pages.mjs; opt-in through
// `campaignPages`, which the scheduled entry point turns on):
//   · Reads its list of pages from the discovery Blobs (store
//     "discovery-results", key campaign-sites.json — what the discovery job
//     writes) at the start of every run, so a new page is eligible on the next
//     run with no deploy; a person in Blobs uses the Blobs entry, others keep
//     the deploy-time one. A missing / empty / unreadable list falls back to
//     the campaign-pages file this deploy serves (db/raw-ingest-discovered-
//     2026-11.json). "campaign-pages: list — …" says which was used. Picks politicians with a discovered campaign / personal
//     site page who have not yet been ingested for cost of living or
//     healthcare costs — people with no prior ingest record first.
//   · Those URLs join the run inside the unchanged MAX_SOURCES_PER_RUN: up to
//     CAMPAIGN_PAGES_PER_RUN slots are reserved (the crawler is planned under
//     the cap minus them, like the video lane) and any slot still free after
//     the crawler's list is built is theirs too. Every existing source —
//     SOURCES included — stays in the crawler's list.
//   · Pulled alongside the crawler with the same pullOne and the same hard
//     stop; stored as ordinary raw records (source_id "cp-<slug>"); scored.
//     Pairs already ingested (lane ledger in the rotation store, or a raw
//     record under <politician_id>/<topic>/) are skipped.
//   · LOCKER + PROMOTION (Dec 2026) — each candidate goes through the
//     crawler's own Locker writer (maybeWriteLockerItem: same excerpt, source
//     type, tier, citation, strength thresholds, review flags and ground-truth
//     check). Every write joins lockerWrites (lane "campaign_pages"), so the
//     politician is recomputed in this run's promotion step under the
//     unchanged gate. The ground-truth file is still never written; the
//     high-profile lane stays log-only.
//   · REPLAY (one time) — pairs the lane stored while it was log-only are read
//     back from the raw store (no fetch) and sent through the same writer, up
//     to CAMPAIGN_PAGES_REPLAY_PER_RUN per run, after the lane's pulls and
//     before promotion. When none are left the ledger's replay marker is set
//     and the pass is skipped ("campaign-pages: replay — …").
//   · RUN LOG — one "campaign-pages: OK / FAIL …" line per pair and one
//     "campaign-pages: N newly discovered URL(s) added … · M skipped — already
//     ingested …" summary.

import type { Config } from "@netlify/functions";
import { getStore } from "@netlify/blobs";
import {
  runRawIngest, discoverSources, planRun, runPlanLine, sourceKind, normaliseRotationState,
  rosterSummary, baselineLine, isFilled, ROSTER, BASELINE_STRONG, BASELINE_WEAK,
  RAW_STORE_NAME, SOURCES, ROTATION_STORE_NAME, ROTATION_KEY, MAX_SOURCES_PER_RUN,
  MAX_POLITICIANS_PER_RUN, MAX_SOURCES_PER_POLITICIAN, RUN_BUDGET_MS, POOL_VERSION, rotationStateForPool, sourceTierOf,
  RESOLUTION, hasAnyEvidence, politiciansPerRunFromEnv, zeroEvidencePerRunFor, zeroEvidenceFirstFromEnv,
} from "../lib/raw-ingest-core.mjs";
import { switchedEnv } from "../lib/runtime-switches.mjs";
import { resolutionLine } from "../lib/raw-ingest-resolve.mjs";
import { gateForScoring, gateLine, MAX_SCORE_BODY_CHARS } from "../lib/raw-ingest-score-gate.mjs";
import { runHighProfile, HIGH_PROFILE_TIMEOUT_MS, HIGH_PROFILE_MIN_TIMEOUT_MS } from "../lib/raw-ingest-high-profile.mjs";
import { selectCampaignPages, runCampaignPages, replayCampaignPages, campaignPagesReplayLine, readCampaignPagesLedger, saveCampaignPagesLedger, normaliseLedger, campaignPagesLine, useCampaignPagesDoc, DISCOVERY_RESULTS_STORE, CAMPAIGN_PAGES_PER_RUN } from "../lib/raw-ingest-campaign-pages.mjs";
import { SCORED_TOPICS } from "../lib/stance-score-core.mjs";
import { maybeWriteLockerItem, loadReviewFlags, lockerBaselineCounts, readBaselineCountsForRun, requestBaselineRefresh, bumpBaselineCounts, BASELINE_CACHE_READ_TIMEOUT_MS, LOCKER_STORE_NAME } from "../lib/evidence-locker-core.mjs";
import { appendRunSuggestions, SUGGESTIONS_STORE_NAME } from "../lib/raw-ingest-suggestions.mjs";
import { writeRawIngestHeartbeat, heartbeatOutcome } from "../lib/raw-ingest-heartbeat.mjs";
import { acquireRawIngestLease, releaseRawIngestLease, leaseSkipLine } from "../lib/raw-ingest-lease.mjs";
import { lockerEntriesFor, syncPolitician, promotableWrite, stancePromotionEnabled } from "../lib/stated-positions-core.mjs";
import {
  readFreshState, saveFreshState, saveSeenLedger, harvestLinks, mergeFrontier, markSeen, addFreshSources, targetTopic,
  loadDurableSeen, saveDurableSeen, backfillDurableFromRawStore, wasFetched,
  isHarvestable, sharedHosts, normUrl, normaliseFreshState, FRESH_PER_POLITICIAN,
  FRESH_SPARE_PER_RUN, noteFreshFailures, droppedSummary,
} from "../lib/raw-ingest-fresh.mjs";
import { coverageGaps, coverageGapLine } from "../lib/raw-ingest-coverage.mjs";
import { checkOpposingEvidence, opposingSummaryLine, loadCuratedStances } from "../lib/stance-check.mjs";
import {
  readHostHealth, saveHostHealth, normaliseHostHealth, skippedHosts, filterSkippedHosts, recordHostResults, HOST_LEVEL, healthKey, cooldownSummary,
} from "../lib/raw-ingest-hosts.mjs";
import { retiredSourcesLine, RETIRED_VERSION, RETIRED_LOG_KEY } from "../lib/raw-ingest-retired.mjs";
import { TRANSCRIPT_STORE_NAME, lockerRawFor, scoreRecordCandidates } from "../lib/video-transcripts.mjs";
import { PUBLISHER_CHANNELS } from "../lib/video-publishers.mjs";
import { discoverVideoSpeech, addVideoSpeechSources, isVideoSpeechEntry, buildVideoSpeechConfigs, institutionalMembers, INSTITUTIONAL_CHANNELS, VIDEO_SPEECH_PER_POLITICIAN, planVideoLane, normaliseVideoLaneState, VIDEO_LANE_STATE_KEY, VIDEO_LANE_PER_RUN, createYoutubeMeter, readYoutubeUnits, saveYoutubeUnits, youtubeUnitsLine, YOUTUBE_SEARCH_GUARD_UNITS } from "../lib/raw-ingest-video.mjs";
import VS_MEMBER_MAP from "../../db/vr-member-map.json" with { type: "json" };
import PERSON_COMMITTEES from "../../db/person-committees.json" with { type: "json" };
import { INGEST_ALLOW_LIST, scopeIds, inScope, filterToScope, scopedRotationKey, scopeLine } from "../lib/raw-ingest-scope.mjs";
import { buildWordGaps, orderPullListByWordGap, wordGapLine, wordGapRank, loadWordGapData, GAP_RANK, withTimeout, WORD_GAP_TIMEOUT_MS } from "../lib/raw-ingest-word-gap.mjs";
// Every locked ground-truth label (not only Talarico | cost of living): a clear
// read that contradicts one is never written to the Locker.
import { LOCKED_GROUND_TRUTH_INDEX as groundTruth } from "../lib/locked-ground-truth.mjs";
import reviewFile from "../../db/evidence-locker-review.json" with { type: "json" };

// HARD STOP. The scheduled function is killed at 60 s, and a run killed there
// never reaches its end steps (seen ledger + frontier save, stance recompute,
// host health, the transcriber wake-up). On 2026-11-28/29 every run died that
// way. At RUN_HARD_STOP_MS from the run's start, the run stops waiting for
// pulls still in flight, starts no new pull, and does not score a page that
// lands after it. Those pages stay out of the seen ledger, so a later run reads
// them again. At 42 s most runs still reached the stop with pages landing late
// (DEFERRED), so the stop sits at 36 s: the end steps (seen ledger, stance
// recompute, frontier save, transcriber wake-up) always get ~24 s.
// With it, a host that fails at host level on any page (govinfo.gov and
// clerk.house.gov timeouts, or any other host) is skipped for the rest of the
// run (raw-ingest-hosts.mjs pullProbeFirst), so its pages stop burning the
// budget; "raw-ingest: HOST-SKIP (this run) …" per host and one
// "raw-ingest: run host skips — …" summary line show them.
export const RUN_HARD_STOP_MS = 36_000;
// SEEN LEDGER CHECKPOINT. Each page is marked fetched as soon as it is
// processed, and the ledger is saved at most every SEEN_CHECKPOINT_MS during
// the pull. A run cut off anyway then still remembers what it already read.
export const SEEN_CHECKPOINT_MS = 8_000;

// Retired sources (raw-ingest-retired.mjs): logged ONCE per RETIRED_VERSION —
// a tiny marker doc in the rotation store remembers that the line was written.
export async function logRetiredOnce(store: any, log: (l: string) => void, now: () => Date = () => new Date()): Promise<boolean> {
  if (!store) return false;
  try {
    let seen = await store.get(RETIRED_LOG_KEY, { type: "json" });
    if (typeof seen === "string") seen = JSON.parse(seen);
    if (seen && Number(seen.version) >= RETIRED_VERSION) return false;
    log(retiredSourcesLine());
    await store.setJSON(RETIRED_LOG_KEY, { version: RETIRED_VERSION, logged_at: now().toISOString() });
    return true;
  } catch (e: any) {
    log(`raw-ingest: retired-sources marker unavailable — ${e?.message || e}`);
    return false;
  }
}

const hostOfUrl = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, "").toLowerCase(); } catch { return ""; } };

async function readRotationState(store: any, log: (l: string) => void, key: string = ROTATION_KEY): Promise<any> {
  if (!store) return normaliseRotationState(null);
  try {
    let doc = await store.get(key, { type: "json" });
    if (typeof doc === "string") { try { doc = JSON.parse(doc); } catch { doc = null; } }
    // Pool version changed (e.g. v2 opened tier-2 sources): start a fresh cycle
    // so the next runs reach the new sources straight away.
    const { state, reset, from } = rotationStateForPool(doc, POOL_VERSION);
    if (reset) log(`raw-ingest: pool version ${from} → ${POOL_VERSION} — starting fresh cycle ${state.cycle} so the expanded pool is reached`);
    return state;
  } catch (e: any) {
    log(`raw-ingest: rotation state unreadable — starting a fresh cycle (${e?.message || e})`);
    return normaliseRotationState(null);
  }
}

// Exported so the test suite can invoke this exact entry point with fakes.
// `lockerStore` and `discover` are opt-in so each phase can be exercised on its
// own; the scheduled entry point below turns both on.
export async function run(deps: {
  fetch: typeof fetch; store: any; now?: () => Date; log?: (l: string) => void;
  lockerStore?: any; groundTruth?: any; discover?: boolean | { patterns?: any[]; max?: number };
  sources?: any[];
  // Coverage pass: plan the run from the roster (see header). `rotationStore`
  // persists the rotation state between runs.
  // `state` overrides the stored rotation state and `counts` the Locker
  // per-issue baseline counts ("pid|topic" → { strong, weak }) (tests).
  // `videoItems` (tests): pid → video / official-speech Locker items, else
  // tallied with the baseline counts (the video lane's coverage targets).
  rotate?: boolean | { roster?: any[]; max?: number; state?: any; counts?: Record<string, { strong?: number; weak?: number }>; priorityPerRun?: number; zeroEvidencePerRun?: number; videoItems?: Record<string, any> };
  rotationStore?: any;
  reviewFlags?: any;
  // Promoted stances: the pdx_stated_positions adapter (stated-positions-core
  // dbAdapter). Omitted → no promotion step (the earlier behaviour).
  statedDb?: any;
  // Fresh evidence pass (see header). `store` holds the frontier + seen ledger
  // (defaults to rotationStore); `state` = { frontier, seen } overrides it and
  // `counts` the Locker baseline counts used for topic targeting (tests).
  fresh?: boolean | { store?: any; state?: any; counts?: Record<string, { strong?: number; weak?: number }>; per?: number; spare?: number };
  // Host health (raw-ingest-hosts.mjs): hosts failing at host level this cycle
  // are skipped for the rest of it. `hostHealth` = { hosts } overrides the
  // stored doc (tests); otherwise it lives in rotationStore. Rotation runs only.
  hostHealth?: any;
  // Opposing-evidence check (stance-check.mjs): the curated cards
  // ({ pid: [card…] }). Omitted on a rotation run → read from the committed
  // stance data files. Read-only; only logs.
  curatedStances?: Record<string, any[]>;
  // Politician allow-list (raw-ingest-scope.mjs). Omitted → whole roster (the
  // earlier behaviour); the scheduled entry point passes INGEST_ALLOW_LIST.
  // Politicians outside it are never planned, fetched, harvested or scored.
  scope?: string[] | null;
  // Word vs Action gaps (raw-ingest-word-gap.mjs): per politician, the issues
  // with a formal record and the issues with a stated position. Either the data
  // ({ formal: { pid: [key…] }, stated: { pid: [key…] } }) or a loader called
  // with the planned (in-scope) politician ids. Omitted → pull order unchanged.
  // Only the ORDER of each politician's pull list changes.
  wordGaps?: { formal?: Record<string, string[]>; stated?: Record<string, string[]> } | ((pids: string[]) => Promise<{ formal?: Record<string, string[]>; stated?: Record<string, string[]> }>) | null;
  // Video / speech path (raw-ingest-video.mjs). Rotation + fresh runs only.
  // Planned, in-scope politicians configured there get video / speech URLs
  // discovered into the frontier (throttled) and up to `per` of them pulled
  // in free slots under the unchanged caps. `state` overrides the stored
  // discovery-timing doc, `force` ignores the interval, and `youtubeKey` /
  // `govinfoKey` override the environment (tests). Omitted → off.
  videoSpeech?: boolean | { state?: any; force?: boolean; youtubeKey?: string; govinfoKey?: string; per?: number; channels?: any[] | false; lane?: false | { perRun?: number; state?: any }; youtubeUnits?: { day?: string; units?: number }; youtubeGuard?: number };
  // Baseline counts cache (cachedBaselineCounts), kept in rotationStore. Omitted
  // → the whole-Locker read every run (the earlier behaviour; tests).
  baselineCache?: boolean;
  // High-profile sources (raw-ingest-high-profile.mjs): after the crawler's
  // pull, every URL in db/high-profile-sources.json is pulled and stored as a
  // raw record, scored log-only. `sources` / `timeoutMs` override the config
  // and the fetch ceiling (tests). Omitted → off; the scheduled entry point
  // turns it on, so every scheduled run pulls the list.
  highProfile?: boolean | { sources?: any[]; config?: any; timeoutMs?: number };
  // Discovered campaign pages lane (raw-ingest-campaign-pages.mjs, see header).
  // `doc` overrides the campaign-pages list (else it is read from
  // `discoveryStore`, falling back to the deploy-time file), `ledger` the stored lane ledger
  // (not saved when given), `perRun` the reserved slots (tests). Omitted → off.
  // With `lockerStore` set, the lane's candidates go through the Locker writer
  // and its politicians are promoted this run; `replayPerRun` overrides how
  // many log-only-period pages the one-time replay reads back per run.
  campaignPages?: boolean | { doc?: any; ledger?: any; perRun?: number; timeoutMs?: number; replayPerRun?: number };
  // Hard stop and seen-ledger checkpoint interval (ms); defaults above (tests override).
  hardStopMs?: number;
  seenCheckpointMs?: number;
  // The discovery job's results store (campaign-pages list, read each run).
  discoveryStore?: any;
  // Engines dashboard switches for this run (runtime-switches.mjs), resolved
  // by the scheduled entry point. Omitted → the load-time constants (the
  // earlier behaviour). `promotionEnabled` undefined → syncPolitician's default.
  switches?: { maxPoliticians?: number; zeroEvidenceFirst?: boolean; promotionEnabled?: boolean };
}) {
  const log = deps.log ?? ((l: string) => console.log(l));
  const startedAt = Date.now();
  const sw = deps.switches ?? {};
  const maxPoliticians: number = sw.maxPoliticians ?? MAX_POLITICIANS_PER_RUN;
  const scope = deps.scope === undefined ? null : scopeIds(deps.scope);
  const rotationKey = scopedRotationKey(ROTATION_KEY, scope);
  let sources = filterToScope(scope, deps.sources ?? SOURCES);
  let discovered: any[] = [];
  let plan: any = null;
  let roster: any[] = ROSTER;
  let counts: Record<string, any> = {};
  let videoItems: Record<string, any> = {};
  let youtubeMeter: any = null;
  let wordGaps: Record<string, { gap: Set<string>; stated: Set<string> }> | null = null;
  let hostHealth: any = null;
  let skipHosts: Map<string, any> = new Map();
  let videoSpeech: any = null;
  let videoLane: any = null;
  const freshOutcome = new Map<string, { written: string[]; reasons: string[] }>();
  // Discovered campaign pages lane: options, ledger, slots reserved in the plan.
  const cpo: any = deps.campaignPages ? (typeof deps.campaignPages === "object" ? deps.campaignPages : {}) : null;
  const cpLedger: any = cpo ? (cpo.ledger ? normaliseLedger(cpo.ledger) : await readCampaignPagesLedger(deps.rotationStore, log)) : null;
  // This run's campaign-pages list: the discovery Blobs, else the deploy-time file.
  const cpDoc: any = cpo ? (cpo.doc ?? (await useCampaignPagesDoc(deps.discoveryStore, { log })).doc) : null;
  let cpReserved = 0;
  let cpSelection: any = null;
  const flags = loadReviewFlags(deps.reviewFlags ?? reviewFile);
  const nowFn = deps.now ?? (() => new Date());
  // ── Fresh evidence pass: state + the discovery-body harvest ──
  const fo: any = deps.fresh ? (typeof deps.fresh === "object" ? deps.fresh : {}) : null;
  const freshStore = fo ? (fo.store ?? deps.rotationStore) : null;
  const fresh: any = fo ? (fo.state ? normaliseFreshState({ items: fo.state.frontier || {} }, { urls: fo.state.seen || {} }) : await readFreshState(freshStore, log)) : null;
  // Durable fetched-URL memory (never trimmed) + raw-store backfill for URLs
  // that aged out of the 6,000-entry seen ledger before it existed.
  const SEEN_CURSOR_KEY = "seen-durable-cursor.json";
  if (fresh) {
    // Load every shard: links harvested later in the run can hash to a shard
    // that no current frontier URL uses, and an aged-out URL must still be recognised.
    await loadDurableSeen(fo.state ? null : freshStore, fresh, { all: true, log });
    if (!fo.state && deps.store && freshStore) {
      let cursor = "";
      try { cursor = String((await freshStore.get(SEEN_CURSOR_KEY, { type: "json" }))?.cursor || ""); } catch { cursor = ""; }
      const bf = await backfillDurableFromRawStore(deps.store, fresh, { cursor, log });
      if (bf.checked) { try { await freshStore.setJSON(SEEN_CURSOR_KEY, { cursor: bf.cursor, updated_at: nowFn().toISOString() }); } catch { /* next run restarts the scan */ } }
      (fresh as any).raw_backfill = bf;
    }
  }
  const freshTally = { harvested: 0, from_pages: 0 };
  // Frontier quality filter: low-signal links dropped this run ({ url, reason }).
  const lowSignal: any[] = [];
  const shared = sharedHosts(deps.rotate && typeof deps.rotate === "object" && deps.rotate.roster ? deps.rotate.roster : ROSTER);
  const allRosterUrls = (r: any[]) => new Set<string>(r.flatMap((x: any) => [...(x.sources || []), ...(x.official ? [x.official] : [])]).map((x: any) => normUrl(x.url)));
  // URLs already configured anywhere (never re-offered as "fresh").
  let knownUrls = new Set<string>([...allRosterUrls(ROSTER), ...sources.map((x: any) => normUrl(x.url))]);
  const harvestFrom = (src: any, body: string, finalUrl?: string) => {
    if (!fresh) return;
    if (!inScope(scope, src?.politician_id)) return;
    const page = { ...src, ...(finalUrl ? { final_url: finalUrl } : {}) };
    if (!isHarvestable(page, shared)) return;
    const seen = { has: (n: string) => Boolean(fresh.seen[n]) || wasFetched(fresh, n) };
    const dropped: any[] = [];
    const found = harvestLinks(page, body, { known: knownUrls, seen, counts, now: nowFn(), dropped });
    const fresher = dropped.filter((d: any) => !lowSignal.some((x: any) => normUrl(x.url) === normUrl(d.url)));
    lowSignal.push(...fresher);
    if (fresher.length) log(`discovery: FILTER ${src.politician_id} ${src.url} — ${fresher.length} low-signal link(s) kept out of the frontier (${droppedSummary(fresher)})`);
    const n = mergeFrontier(fresh, found);
    freshTally.harvested += n;
    if (found.length) freshTally.from_pages += 1;
    if (n) log(`discovery: HARVEST ${src.politician_id} ${src.url} — ${n} new candidate page(s) for the frontier (${[...new Set(found.map((f: any) => f.source_type))].join(", ")})`);
  };
  const onBody = fo ? (p: any, res: any, body: string) => harvestFrom(p, body, res?.url) : null;
  let baselineRefreshNeeded: string | null = null;
  if (deps.rotate && !deps.sources) {
    const ro = typeof deps.rotate === "object" ? deps.rotate : {};
    const fullRoster = ro.roster ?? ROSTER;
    roster = filterToScope(scope, fullRoster);
    if (scope) log(`raw-ingest: scope — planning ${roster.length} of ${fullRoster.length} roster politician(s) (allow-list: ${[...scope].sort().join(", ")}); the rest are skipped this run`);
    const pids = roster.map((r: any) => r.politician_id);
    // Pre-planning progress: one line before each await between here and the
    // "raw-ingest: roster —" line, so a run killed at the function limit shows
    // the exact step it was stuck on (the last "step —" line it printed).
    const step = (s: string) => log(`raw-ingest: step — ${s} (+${Date.now() - startedAt}ms)`);
    if (ro.state === undefined) step("reading rotation state");
    const state = ro.state !== undefined ? normaliseRotationState(ro.state) : await readRotationState(deps.rotationStore, log, rotationKey);
    if (!ro.counts) step(`reading baseline counts (${deps.baselineCache ? "cache" : "Locker"})`);
    if (ro.counts) { counts = ro.counts; videoItems = ro.videoItems || {}; }
    else if (deps.baselineCache) {
      // Cache-only, bounded read (readBaselineCountsForRun): never the
      // whole-Locker scan, never a write. A stale doc is used as is; a missing
      // or slow cache degrades to empty counts and the run keeps planning.
      const b: any = await readBaselineCountsForRun(deps.rotationStore, { pids, now: nowFn, timeoutMs: deps.baselineReadTimeoutMs ?? BASELINE_CACHE_READ_TIMEOUT_MS });
      counts = b.counts;
      videoItems = b.video || {};
      const ageTxt = b.age_ms != null ? `, ${Math.round(b.age_ms / 60_000)} min old` : "";
      log(`evidence-locker: baseline counts — ${b.source} (${Object.keys(counts).length} pair(s), ${b.ms}ms${ageTxt})`);
      if (b.needs_refresh) {
        baselineRefreshNeeded = b.source;
        log(`raw-ingest: baseline counts ${b.source} — using ${b.source === "stale" ? "the stale cached counts" : "empty counts"} and continuing; the background refresher rescans the Locker out of band`);
      }
    } else counts = await lockerBaselineCounts(deps.lockerStore, { flags, pids, log, video: videoItems });
    knownUrls = new Set([...knownUrls, ...allRosterUrls(roster)]);
    const max = ro.max ?? MAX_SOURCES_PER_RUN;
    // Word vs Action gaps, loaded only for the politicians this run may plan
    // (the allow-list already applied to `roster`).
    if (deps.wordGaps) {
      try {
        if (typeof deps.wordGaps === "function") step(`loading word gaps for ${pids.length} politician(s) (limit ${WORD_GAP_TIMEOUT_MS}ms)`);
        // Hard ceiling at the call site too: it also covers the database module
        // import, which happens before loadWordGapData's own timer starts.
        const wgStarted = Date.now();
        const data = typeof deps.wordGaps === "function" ? await withTimeout(deps.wordGaps(pids), WORD_GAP_TIMEOUT_MS, "word gap load") : deps.wordGaps;
        const allowed = new Set(pids);
        const only = (m: any) => Object.fromEntries(Object.entries(m || {}).filter(([pid]) => allowed.has(pid) && inScope(scope, pid)));
        wordGaps = buildWordGaps({ formal: only(data?.formal), stated: only(data?.stated) });
        const wg = Object.values(wordGaps);
        log(`raw-ingest: word gap — loaded in ${Date.now() - wgStarted}ms · ${wg.length} politician(s) with record / stated data · ${wg.filter((g) => g.gap.size).length} with at least one gap issue · ${wg.reduce((n, g) => n + g.gap.size, 0)} gap issue(s) in all`);
      } catch (e: any) {
        wordGaps = null;
        log(`raw-ingest: word gap — unavailable, pull order unchanged (${e?.message || e})`);
      }
    }
    // Video priority lane (raw-ingest-video.mjs, planVideoLane): up to
    // VIDEO_LANE_PER_RUN slots are reserved for video / speech frontier entries
    // of tier-1 and zero-evidence members; the rest of the run is planned
    // under the cap minus those slots, so leftover-slot behaviour is unchanged.
    const lo: any = fresh && deps.videoSpeech && !(typeof deps.videoSpeech === "object" && (deps.videoSpeech as any).lane === false)
      ? ((typeof deps.videoSpeech === "object" && typeof (deps.videoSpeech as any).lane === "object") ? (deps.videoSpeech as any).lane : {}) : null;
    if (lo) {
      let laneState: any = lo.state;
      if (laneState === undefined && deps.rotationStore) step("reading video-lane state");
      if (laneState === undefined) { try { laneState = deps.rotationStore ? await deps.rotationStore.get(VIDEO_LANE_STATE_KEY, { type: "json" }) : null; } catch { laneState = null; } }
      const pendingVideoIds = new Set<string>();
      if (deps.transcriptStore) {
        step("listing the transcript queue");
        try { for (const b of ((await deps.transcriptStore.list({ prefix: "queue/" }))?.blobs || [])) pendingVideoIds.add(String(b.key).replace(/^queue\//, "").replace(/\.json$/, "")); }
        catch (e: any) { log(`video-lane: transcript queue unreadable — ${e?.message || e} (queued videos may take a lane slot)`); }
      }
      videoLane = planVideoLane(fresh, {
        roster: roster.filter((r: any) => inScope(scope, r.politician_id)), counts, state: normaliseVideoLaneState(laneState),
        perRun: Math.min(lo.perRun ?? VIDEO_LANE_PER_RUN, max), known: new Set(sources.map((x: any) => normUrl(x.url))), pendingVideoIds, log,
        // Coverage targets (tier 1: 5–8, tier 2: 3–5 video / speech items) and
        // the Word vs Action gaps the lane prefers.
        videoItems, wordGaps,
      });
    }
    // Campaign pages lane: reserve its slots (only as many as it can fill) so
    // the crawler plus the lane stay inside the cap.
    if (cpo) {
      const perRun = Math.max(0, Math.min(cpo.perRun ?? CAMPAIGN_PAGES_PER_RUN, max - (videoLane?.reserved || 0) - 1));
      step("checking discovered campaign pages");
      try {
        const pre = await selectCampaignPages({ doc: cpDoc, ledger: cpLedger, rawStore: deps.store, counts, slots: perRun, scope, now: nowFn, log });
        cpReserved = pre.urls;
      } catch (e: any) { log(`campaign-pages: selection failed — ${e?.message || e}; no slots reserved this run`); }
    }
    const planMax = Math.max(1, max - (videoLane?.reserved || 0) - cpReserved);
    plan = planRun(state, { roster, max: planMax, counts, maxPoliticians, perPolitician: MAX_SOURCES_PER_POLITICIAN, wordGaps, ...(ro.priorityPerRun !== undefined ? { priorityPerRun: ro.priorityPerRun } : {}), ...(ro.zeroEvidencePerRun !== undefined ? { zeroEvidencePerRun: ro.zeroEvidencePerRun } : (sw.maxPoliticians !== undefined || sw.zeroEvidenceFirst !== undefined) ? { zeroEvidencePerRun: (sw.zeroEvidenceFirst ?? true) ? zeroEvidencePerRunFor(maxPoliticians) : 0 } : {}) });
    const rs = rosterSummary(roster, counts);
    const tierOf = new Map(roster.map((r: any) => [r.politician_id, r.tier]));
    log(`raw-ingest: roster — ${rs.size} politician(s) (${Object.entries(rs.tiers).map(([t, n]) => `tier ${t}: ${n}`).join(", ")}) · ${rs.reached.length} politician + issue pair(s) filled`);
    // Official URL resolution happened when the roster was built (see header).
    if (RESOLUTION && !ro.roster) log(resolutionLine(RESOLUTION));
    const dep = new Set(plan.deprioritised);
    const who = plan.politicians.map((p: string) => `${p} (t${tierOf.get(p)}${dep.has(p) ? ", deprioritised: every issue filled" : ""})`);
    const skip = plan.skipped.length ? ` · not chased (filled): ${plan.skipped.map((x: any) => `${x.politician_id}|${x.topic}`).join(", ")}` : "";
    const t0 = plan.tier0?.planned?.length ? ` · tier 0: ${plan.tier0.planned.length} (${plan.tier0.remaining_in_cycle} left)` : "";
    console.log(`raw-ingest: run plan — cycle ${plan.cycle} · planner: ${maxPoliticians} politician cap · ${plan.politicians.length} politician(s): ${who.join(", ")}${t0} · ${plan.sources.length} page(s) + ${plan.patterns.length} official pattern(s) (source cap ${max}) · ${plan.remaining_in_cycle.length} left this cycle${skip}`);
    if (plan.zero_evidence?.picked?.length) log(`raw-ingest: zero-evidence lane — ${plan.zero_evidence.planned.length} of ${plan.politicians.length} politician(s) this run had a source but no Locker evidence: ${plan.zero_evidence.planned.join(", ")}`);
    if (plan.focus?.plannable) log(`raw-ingest: focus lane — ${plan.focus.planned.length} of ${plan.politicians.length} politician(s) this run are on the fixed focus list (${plan.focus.plannable} of ${plan.focus.list} plannable, ${plan.focus.remaining_in_lap} left this lap): ${plan.focus.planned.join(", ") || "none"}`);
    if (plan.priority?.pids?.length) log(`raw-ingest: priority newsrooms — ${plan.priority.pids.length} member(s) with no evidence yet · this run: ${plan.priority.planned.length ? plan.priority.planned.join(", ") : "none"} · ${plan.priority.remaining_in_lap.length} left this lap`);
    // Hosts that failed at host level earlier this cycle: their pages, patterns
    // and frontier pages are left out before any slot is spent on them.
    hostHealth = deps.hostHealth ? normaliseHostHealth({ ...deps.hostHealth, cycle: plan.cycle }, plan.cycle) : await readHostHealth(deps.rotationStore, plan.cycle, log);
    skipHosts = skippedHosts(hostHealth, nowFn());
    const protect = new Set([normUrl(SOURCES[0].url)]);
    const ps = filterSkippedHosts(plan.sources, skipHosts, { protect, norm: normUrl });
    const pp = filterSkippedHosts(plan.patterns, skipHosts, { protect, norm: normUrl });
    for (const [h, x] of skipHosts) {
      const n = [...ps.dropped, ...pp.dropped].filter((s: any) => healthKey(s.url) === h).length;
      if (x.cooling) log(`raw-ingest: HOST-COOLDOWN ${h} — cooling down until ${x.until} (strike ${x.strikes}, last: ${x.last_error || x.cls}); ${n} planned page(s) left out`);
      else log(`raw-ingest: HOST-SKIP ${h} — ${x.fails} host-level failure(s) this cycle, none OK (last: ${x.last_error || x.cls}); ${n} planned page(s) left out for the rest of cycle ${plan.cycle}`);
    }
    const d = await discoverSources(ps.kept, { fetch: deps.fetch, log, patterns: pp.kept, max: planMax, restrict: false, onBody });
    sources = d.sources;
    discovered = d.added;
    // The reserved video slots, filled before any leftover slot is handed out.
    if (videoLane?.picks?.length) {
      const have = new Set(sources.map((x: any) => normUrl(x.url)));
      const skipNow = new Set(skipHosts.keys());
      const lanePicks = videoLane.picks.filter((p: any) => !have.has(normUrl(p.url)) && !skipNow.has(healthKey(p.url)));
      sources = [...sources, ...lanePicks];
      discovered = [...discovered, ...lanePicks];
      videoLane.pulled = lanePicks.map((p: any) => ({ politician_id: p.politician_id, url: p.url, speech_kind: p.speech_kind || null, source_class: p.source_class, ...(p.wva_gap ? { wva_gap: true } : {}) }));
      if (deps.rotationStore && !(lo && lo.state !== undefined)) {
        try { await deps.rotationStore.setJSON(VIDEO_LANE_STATE_KEY, { ...videoLane.state, updated_at: nowFn().toISOString() }); }
        catch (e: any) { log(`video-lane: state not saved — ${e?.message || e}`); }
      }
    }
    // Video / speech: discover into the frontier, then take free slots (before
    // the web-page fresh pages, after every planned / official page).
    if (fresh && deps.videoSpeech) {
      const vo: any = typeof deps.videoSpeech === "object" ? deps.videoSpeech : {};
      const vsPids = plan.politicians.filter((p: string) => inScope(scope, p));
      // One configuration per planned politician (hand-written entries win).
      const vsSet = new Set(vsPids);
      const vsConfigs = buildVideoSpeechConfigs(roster.filter((r: any) => vsSet.has(r.politician_id)), { members: (VS_MEMBER_MAP as any).members || [] });
      // YouTube Data API units: today's total so far (the soft search guard), then this run's.
      const day = vo.youtubeUnits ?? await readYoutubeUnits(deps.rotationStore, nowFn());
      youtubeMeter = createYoutubeMeter({ dayUnits: day?.units || 0, day: day?.day || null, guard: vo.youtubeGuard ?? YOUTUBE_SEARCH_GUARD_UNITS, now: nowFn,
        // The one ledger: every request reserves its units before it is sent (see raw-ingest-video.mjs).
        ledger: vo.youtubeUnits ? null : deps.rotationStore });
      const searchPriority = vo.searchPriority ?? new Set(roster.filter((r: any) => inScope(scope, r.politician_id) && (Number(r.tier) === 1 || Number(r.tier) === 2)).map((r: any) => r.politician_id));
      const vd = await discoverVideoSpeech({
        configs: vsConfigs, youtubeMeter, searchPriority,
        politicians: vsPids, fresh, fetch: deps.fetch, store: deps.rotationStore, state: vo.state ?? null, now: nowFn, log,
        force: !!vo.force, mergeFrontier,
        // Committee / conference channels: matched against the whole in-scope
        // roster (a video waits in its member's frontier until they are planned).
        ...(vo.channels === false ? {} : { institutional: {
          channels: Array.isArray(vo.channels) ? vo.channels : INSTITUTIONAL_CHANNELS,
          // Allowlisted publisher channels (db/video-publishers.json); a test that names its own channels gets none unless it asks.
          publishers: vo.publishers !== undefined ? vo.publishers : Array.isArray(vo.channels) ? [] : PUBLISHER_CHANNELS,
          members: institutionalMembers(roster.filter((r: any) => inScope(scope, r.politician_id)), { members: (VS_MEMBER_MAP as any).members || [], committees: PERSON_COMMITTEES, configs: vsConfigs }),
        } }),
        ...(vo.youtubeKey !== undefined ? { youtubeKey: vo.youtubeKey } : {}),
        ...(vo.govinfoKey !== undefined ? { govinfoKey: vo.govinfoKey } : {}),
      });
      const va = addVideoSpeechSources(sources, fresh, { configs: vsConfigs, politicians: vsPids, max: max - cpReserved, perPolitician: MAX_SOURCES_PER_POLITICIAN, per: vo.per ?? VIDEO_SPEECH_PER_POLITICIAN, skipHosts: new Set(skipHosts.keys()), log });
      sources = va.sources;
      discovered = [...discovered, ...va.added];
      if (!vo.youtubeUnits) await saveYoutubeUnits(deps.rotationStore, youtubeMeter, { now: nowFn(), log });
      videoSpeech = { checked: vd.checked, channels_checked: vd.channels_checked || [], queued: vd.added, discovery: vd.sources, added: va.added.length };
    }
    if (fresh) {
      const f = addFreshSources(sources, fresh, { politicians: plan.politicians, max: max - cpReserved, perPolitician: MAX_SOURCES_PER_POLITICIAN, per: fo.per ?? FRESH_PER_POLITICIAN, protect, skipHosts: new Set(skipHosts.keys()), spare: fo.spare ?? FRESH_SPARE_PER_RUN, log, wordGaps, priority: plan.priority?.pids || [], counts });
      sources = f.sources;
      discovered = [...discovered, ...f.added];
      (freshTally as any).added = f.added.length;
      (freshTally as any).displaced = f.displaced.length;
    }
    // Final pull order: each politician's pages (planned, discovered, fresh) in
    // word-gap order, inside the slots that politician already holds.
    if (wordGaps) {
      sources = orderPullListByWordGap(sources, wordGaps);
      // Detail only for the politicians this run pulls: the gap data covers the
      // whole roster (8,000+ members), and naming every one of them made a
      // ~1 MB log line on each run. The summary line above has the totals.
      log(wordGapLine(wordGapsPulled(wordGaps, sources, plan?.politicians), sources));
    }
    if (deps.rotationStore) {
      try { await deps.rotationStore.setJSON(rotationKey, { ...plan.state, pool_version: POOL_VERSION, updated_at: (deps.now ?? (() => new Date()))().toISOString(), last_politicians: plan.politicians }); }
      catch (e: any) { log(`raw-ingest: rotation state not saved — ${e?.message || e}`); }
    }
  } else if (deps.discover) {
    const opts = typeof deps.discover === "object" ? deps.discover : {};
    const d = await discoverSources(sources, { fetch: deps.fetch, log, ...opts, onBody });
    sources = d.sources;
    discovered = d.added;
  }
  // Fresh pages for a run without the rotation planner (fixed / injected sources).
  if (fresh && !plan) {
    if (fo.counts) counts = fo.counts;
    else if (deps.lockerStore) counts = await lockerBaselineCounts(deps.lockerStore, { flags, pids: [...new Set(sources.map((x: any) => x.politician_id))], log });
    knownUrls = new Set([...knownUrls, ...sources.map((x: any) => normUrl(x.url))]);
    const max = (typeof deps.discover === "object" && deps.discover.max) || MAX_SOURCES_PER_RUN;
    const f = addFreshSources(sources, fresh, { max, perPolitician: MAX_SOURCES_PER_POLITICIAN, per: fo.per ?? FRESH_PER_POLITICIAN, protect: new Set([normUrl(SOURCES[0].url)]), log });
    sources = f.sources;
    discovered = [...discovered, ...f.added];
    (freshTally as any).added = f.added.length;
    (freshTally as any).displaced = f.displaced.length;
  } else if (fresh && fo.counts) counts = fo.counts;
  if (fresh) {
    const frontierSize = Object.values(fresh.frontier).reduce((n: number, l: any) => n + l.length, 0);
    log(`discovery: fresh pages — ${(freshTally as any).added || 0} unfetched page(s) added to this run (≤ ${fo.per ?? FRESH_PER_POLITICIAN} per politician, caps unchanged)${(freshTally as any).displaced ? `, ${(freshTally as any).displaced} already-read page(s) displaced` : ""} · ${freshTally.harvested} candidate(s) harvested from discovery pages · frontier holds ${frontierSize}`);
    log(`discovery: ${discovered.length} new URL(s) this run in total`);
  }
  // Final fence: nothing outside the allow-list reaches the fetcher, however it
  // got into the list (fixed sources, discovery, the fresh frontier).
  if (scope) { sources = filterToScope(scope, sources); discovered = filterToScope(scope, discovered); }
  // Campaign pages lane: the final pick — the reserved slots plus any slot the
  // crawler's list left free under the cap; never a URL the crawler pulls.
  if (cpo) {
    const capMax = (deps.rotate && typeof deps.rotate === "object" && deps.rotate.max) || (typeof deps.discover === "object" && deps.discover.max) || MAX_SOURCES_PER_RUN;
    const slots = Math.max(0, capMax - sources.length);
    try {
      cpSelection = await selectCampaignPages({ doc: cpDoc, ledger: cpLedger, rawStore: deps.store, counts, slots, scope, now: nowFn, log, exclude: sources.map((x: any) => x.url), skipHosts: [...skipHosts.keys()] });
    } catch (e: any) { log(`campaign-pages: selection failed — ${e?.message || e}; the lane is skipped this run`); }
  }
  // Transcript queue order hints: a video queued for the background
  // transcriber carries its politician's roster tier, band and whether they
  // have any Locker evidence yet (video-transcripts.mjs, orderQueue).
  {
    const tierOfPid = new Map<string, number>();
    for (const r of [...(roster || []), ...(ROSTER as any[])]) if (r?.politician_id && !tierOfPid.has(r.politician_id)) tierOfPid.set(r.politician_id, Number(r.tier));
    const dep = new Set<string>(plan?.deprioritised || []);
    sources = sources.map((x: any) => (x?.source_class === "youtube" || x?.source_class === "youtube_video") ? {
      ...x,
      queue_priority: {
        ...(Number.isFinite(tierOfPid.get(x.politician_id)) ? { tier: tierOfPid.get(x.politician_id) } : {}),
        band: dep.has(x.politician_id) ? 1 : 0,
        no_evidence: !hasAnyEvidence(counts, x.politician_id),
        // Works on a Word vs Action gap issue: the transcriber takes it first among equals.
        ...(x.wva_gap || (wordGaps && wordGapRank(x, wordGaps) === GAP_RANK) ? { gap: true } : {}),
      },
    } : x);
  }
  await logRetiredOnce(deps.rotationStore, log, deps.now);
  const included = runPlanLine(sources);
  console.log(`raw-ingest: run included ${included.count} source(s) · politicians: ${included.politicians.join(", ")} · source kinds: ${JSON.stringify(included.kinds)} · source types: ${JSON.stringify(included.source_types)} · source classes: ${JSON.stringify(included.source_classes)} · evidence tiers: ${JSON.stringify(included.source_tiers)}`);
  const lockerWrites: any[] = [];
  const gt = deps.groundTruth ?? groundTruth;
  // Every page is scored against every topic (SCORED_TOPICS): its own topic as
  // before, plus each other issue key it carries directional language on. Each
  // candidate goes through the same Locker writer, so one page can land items
  // on several issues — each under its own issue key.
  const topicsScored: Record<string, number> = {};
  const targeted: any[] = [];
  const srcByUrl = new Map(sources.map((x: any) => [x.url, x]));
  // Hard stop, score gate and seen-ledger checkpoint (see RUN_HARD_STOP_MS).
  const hardStopMs = deps.hardStopMs ?? RUN_HARD_STOP_MS;
  const hardStopAt = startedAt + hardStopMs;
  const pastHardStop = () => Date.now() >= hardStopAt;
  const unscored = new Set<string>(); // stored after the hard stop, not scored: not marked fetched
  const gateTally = { unreadable: 0, trimmed: 0, truncated: 0 };
  const seenCheckpointMs = deps.seenCheckpointMs ?? SEEN_CHECKPOINT_MS;
  let lastCheckpoint = 0;
  let checkpoints = 0;
  let checkpointing: Promise<void> | null = null;
  const noteFetched = (url: string) => {
    // The same rule as the end of the run: a YouTube pull counts as fetched
    // only when it is a video / speech entry read to the end (a queued video
    // never reaches onRecord). A channel pull is never marked.
    const src: any = srcByUrl.get(url);
    if (!fresh || !src) return;
    if (String(src.source_class || "").startsWith("youtube") && !isVideoSpeechEntry(src)) return;
    markSeen(fresh, [url], nowFn().toISOString());
    if (fo.state || !freshStore || checkpointing || Date.now() - lastCheckpoint < seenCheckpointMs) return;
    lastCheckpoint = Date.now();
    checkpointing = saveSeenLedger(freshStore, fresh, { now: nowFn(), log })
      .then(async (ok: boolean) => { if (ok) checkpoints++; await saveDurableSeen(freshStore, fresh, { now: nowFn(), log }); })
      .finally(() => { checkpointing = null; });
  };
  const scorePage = async (incoming: any): Promise<"held" | void> => {
    if (!inScope(scope, incoming?.politician_id)) return "held";
    const pageId = `${incoming?.politician_id}|${incoming?.topic}${incoming?.source_id ? "|" + incoming.source_id : ""}`;
    if (pastHardStop()) {
      unscored.add(incoming.url);
      log(`stance-score: DEFERRED ${pageId} ${incoming.url} — landed after the run's ${Math.round(hardStopMs / 1000)} s hard stop; stored, not scored, not marked fetched (a later run reads it again)`);
      return "held";
    }
    // Score gate (raw-ingest-score-gate.mjs): binary / PDF content is not
    // scored; an oversized page is scored on a bounded copy. The stored raw
    // record is untouched.
    const g = gateForScoring(incoming);
    const gl = gateLine("stance-score", incoming, g);
    if (gl) log(gl);
    if (g.skip) {
      gateTally.unreadable++;
      if (String(incoming?.source_id || "").startsWith("fresh-")) {
        const o = freshOutcome.get(incoming.url) || freshOutcome.set(incoming.url, { written: [], reasons: [] }).get(incoming.url)!;
        o.reasons.push(`not scored — ${g.skip}`);
      }
      return;
    }
    if (g.note) { if (g.rec.scored_body?.truncated) gateTally.truncated++; else gateTally.trimmed++; }
    const page = g.rec;
    let rec = page;
    if (fresh) {
      const src = srcByUrl.get(incoming.url) || {};
      // Harvest this page's links for later runs (the frontier).
      try { harvestFrom({ ...src, ...incoming }, page.body, incoming.final_url); }
      catch (e: any) { log(`discovery: harvest error for ${incoming.url} — ${e?.message || e}`); }
      // Score a default-topic page under the topic it signals.
      const tg = targetTopic(page, { counts });
      if (tg.moved) {
        rec = Object.freeze({ ...page, topic: tg.topic });
        targeted.push({ politician_id: incoming.politician_id, url: incoming.url, from: tg.from, topic: tg.topic, ...(tg.via ? { via: tg.via } : {}) });
        log(`stance-score: TARGET${tg.via === "headline" ? " (headline override)" : ""} ${incoming.politician_id}|${tg.from}${incoming.source_id ? "|" + incoming.source_id : ""} → ${tg.topic} — ${tg.reason}`);
      }
    }
    // A long video transcript is scored per time window (scoreRecordCandidates);
    // every other record exactly as logCandidateStances reads it.
    const scored = scoreRecordCandidates(rec, { log });
    const candidates = scored.map((x: any) => x.candidate);
    for (const c of candidates) topicsScored[c.topic] = (topicsScored[c.topic] || 0) + 1;
    if (!deps.lockerStore) return;
    const oc = String(rec?.source_id || "").startsWith("fresh-") ? (freshOutcome.get(incoming.url) || freshOutcome.set(incoming.url, { written: [], reasons: [] }).get(incoming.url)!) : null;
    if (!candidates.length) {
      if (oc) oc.reasons.push("no scored candidate (no topic language the scorer could read)");
      log(`evidence-locker: SKIP ${rec?.politician_id}|${rec?.topic}${rec?.source_id ? "|" + rec.source_id : ""} — no scored candidate`);
      return;
    }
    for (const { candidate, raw: forLocker } of scored) {
      // A transcribed video links to the second the cited words are spoken.
      const w = await maybeWriteLockerItem(candidate, lockerRawFor(candidate, forLocker), { store: deps.lockerStore, gt, log, flags });
      if (oc) { if (w.written) oc.written.push(`${candidate.topic} ${w.item?.strength}`); else oc.reasons.push(`${candidate.topic}: ${w.reason || "not written"}`); }
      if (w.written) lockerWrites.push({ key: w.key, politician_id: candidate.politician_id, topic: candidate.topic, strength: w.item?.strength, source_tier: sourceTierOf(w.item), confidence: w.item?.confidence, ...(candidate.topic !== rec.topic ? { page_topic: rec.topic } : {}) });
    }
  };
  // A page is marked fetched (and the ledger checkpointed) once it has been
  // read to the end here: scored, gated out as unreadable, or nothing to write.
  const onRecord = async (incoming: any) => {
    if ((await scorePage(incoming)) !== "held") noteFetched(incoming?.url);
  };
  // The pull, bounded by the hard stop: pulls still in flight at hardStopAt are
  // left for a later run, and the finished ones are kept (onResult).
  const landed = new Map<string, any>();
  const failedHosts = new Map<string, { cls: string; error: string; url: string; skipped: number }>();
  log(`raw-ingest: hard stop set at ${Math.round(hardStopMs / 1000)} s into the run (function limit 60 s) — no pull starts and no page is scored after it; hosts failing at host level are skipped for the rest of the run`);
  const pulling = runRawIngest({
    ...deps, onRecord, log, probeHosts: plan ? true : (deps as any).probeHosts,
    shouldStart: () => !pastHardStop(), failedHosts,
    onResult: (r: any, s: any) => { landed.set(s?.url ?? r?.url, r); },
  }, sources);
  pulling.catch(() => {});
  // Campaign pages lane: pulled alongside the crawler, bounded by the same hard
  // stop. Its candidates go through the crawler's own Locker writer (same
  // review flags, ground truth, thresholds) and every write joins lockerWrites,
  // so the politician is in this run's promotion step below.
  const cpWriteLocker = cpo && deps.lockerStore ? (lane: string) => async (candidate: any, raw: any) => {
    const w = await maybeWriteLockerItem(candidate, lockerRawFor(candidate, raw), { store: deps.lockerStore, gt, log: (l: string) => log(`campaign-pages: ${l}`), flags });
    if (w.written) lockerWrites.push({ key: w.key, politician_id: candidate.politician_id, topic: candidate.topic, strength: w.item?.strength, source_tier: sourceTierOf(w.item), confidence: w.item?.confidence, lane, ...(candidate.topic !== raw?.topic ? { page_topic: raw?.topic } : {}) });
    return w;
  } : null;
  const cpPulling: Promise<any> | null = cpSelection?.picks?.length
    ? runCampaignPages({ picks: cpSelection.picks, ledger: cpLedger, fetch: deps.fetch, store: deps.store, now: deps.now, log, deadline: hardStopAt, ...(cpWriteLocker ? { writeLocker: cpWriteLocker("campaign_pages") } : {}), ...(cpo.timeoutMs ? { timeoutMs: cpo.timeoutMs } : {}) }).catch((e: any) => { log(`campaign-pages: pass failed — ${e?.message || e}; the rest of the run continues`); return null; })
    : null;
  let stopTimer: any;
  const stopped = new Promise<null>((res) => { stopTimer = setTimeout(() => res(null), Math.max(0, hardStopAt - Date.now())); });
  let report: any = await Promise.race([pulling, stopped]);
  clearTimeout(stopTimer);
  if (!report) {
    const results = sources.map((s: any) => landed.get(s.url)).filter(Boolean);
    const pending = sources.length - results.length;
    report = { ok: false, results, hard_stop: { at_ms: Date.now() - startedAt, limit_ms: hardStopMs, pending } };
    log(`raw-ingest: HARD STOP — ${Math.round((Date.now() - startedAt) / 1000)} s into the run (limit ${Math.round(hardStopMs / 1000)} s): ${pending} page(s) still in flight are left for a later run (not marked fetched); ${results.length} finished page(s) kept; running the end steps now with ~${Math.max(0, Math.round((60_000 - (Date.now() - startedAt)) / 1000))} s left before the function limit`);
  }
  // Hosts skipped for the rest of this run (any page failed at host level).
  {
    const hs = [...failedHosts.entries()].map(([host, f]) => ({ host, error_class: f.cls, failed_url: f.url, pages_skipped: f.skipped }));
    report.run_host_skips = hs;
    log(hs.length
      ? `raw-ingest: run host skips — ${hs.length} host(s) failed and were skipped for the rest of this run, ${hs.reduce((n, h) => n + h.pages_skipped, 0)} page(s) not fetched: ${hs.map((h) => `${h.host} (${h.error_class}, ${h.pages_skipped} skipped)`).join(", ")}`
      : "raw-ingest: run host skips — none (no host failed at host level this run)");
  }
  report.score_gate = { ...gateTally, deferred: unscored.size, seen_checkpoints: checkpoints, max_body_chars: MAX_SCORE_BODY_CHARS };
  log(`raw-ingest: score gate — ${gateTally.unreadable} unreadable (binary / PDF) page(s) not scored · ${gateTally.trimmed + gateTally.truncated} oversized page(s) bounded (${gateTally.truncated} cut at ${MAX_SCORE_BODY_CHARS} chars, ${gateTally.trimmed} only stripped of scripts / styles) · ${unscored.size} deferred by the hard stop · seen ledger checkpointed ${checkpoints} time(s) during the pull`);
  if (cpSelection) {
    const cpRun = cpPulling ? await cpPulling : { results: [], pending_at_stop: 0 };
    log(campaignPagesLine(cpSelection, cpRun));
    // One-time replay: pairs stored while the lane was log-only are read back
    // from the raw store and sent through the same writer (no fetch), a few
    // per run, until the ledger's replay marker is set.
    let cpReplay: any = null;
    if (cpWriteLocker && !cpLedger.replay?.done_at) {
      if (pastHardStop()) log(`campaign-pages: replay — not started (past the run's ${Math.round(hardStopMs / 1000)} s hard stop); next run`);
      else {
        cpReplay = await replayCampaignPages({ ledger: cpLedger, store: deps.store, writeLocker: cpWriteLocker("campaign_pages_replay"), log, now: nowFn, deadline: hardStopAt, ...(cpo.replayPerRun !== undefined ? { max: cpo.replayPerRun } : {}) })
          .catch((e: any) => { log(`campaign-pages: replay failed — ${e?.message || e}; tried again next run`); return null; });
        if (cpReplay) log(campaignPagesReplayLine(cpReplay));
      }
    }
    if (!cpo.ledger) await saveCampaignPagesLedger(deps.rotationStore, cpLedger, { now: nowFn, log });
    report.campaign_pages = {
      added_urls: cpSelection.urls, pairs: cpSelection.picks.length, reserved_slots: cpReserved,
      skipped_already_ingested: cpSelection.tally.skipped_ingested, skipped: cpSelection.tally, pending: cpSelection.pending,
      pending_at_stop: cpRun?.pending_at_stop || 0, results: cpRun?.results || [],
      locker_writes: lockerWrites.filter((w: any) => w.lane === "campaign_pages").length,
      ...(cpReplay ? { replay: { replayed: cpReplay.replayed, locker_writes: cpReplay.writes.length, missing: cpReplay.missing, pending: cpReplay.pending, done: cpReplay.done } } : {}),
      ...(cpLedger.replay?.done_at ? { replay_done_at: cpLedger.replay.done_at } : {}),
    };
  }
  // High-profile sources: after the crawler's own sources, every URL in the
  // explicit list (db/high-profile-sources.json) — stored like any raw record,
  // scored log-only, kept out of report.results so the crawler's host health,
  // frontier and seen ledger are untouched. Never stops the run.
  if (deps.highProfile && pastHardStop()) {
    log(`high-profile: SKIP pass — the run is past its ${Math.round(hardStopMs / 1000)} s hard stop; the list is pulled again next run`);
  } else if (deps.highProfile) {
    const ho: any = typeof deps.highProfile === "object" ? deps.highProfile : {};
    try {
      const left = RUN_BUDGET_MS - (Date.now() - startedAt);
      const timeoutMs = ho.timeoutMs ?? Math.max(HIGH_PROFILE_MIN_TIMEOUT_MS, Math.min(HIGH_PROFILE_TIMEOUT_MS, left - 3_000));
      const hp = await runHighProfile({
        fetch: deps.fetch, store: deps.store, now: deps.now, log, timeoutMs, scope,
        ...(ho.sources ? { sources: ho.sources } : {}), ...(ho.config ? { config: ho.config } : {}),
        alreadyPulled: report.results.filter((r: any) => r.ok).map((r: any) => r.url),
      });
      report.high_profile = hp;
    } catch (e: any) {
      log(`high-profile: pass failed — ${e?.message || e}; the rest of the run continues`);
    }
  }
  if (scope) {
    const pulledOutside = report.results.filter((r: any) => !inScope(scope, r?.politician_id ?? (srcByUrl.get(r?.url) as any)?.politician_id)).length;
    report.scope = { allow_list: [...scope].sort(), pulled_outside: pulledOutside };
    log(scopeLine(scope, { rosterSize: (deps.rotate && typeof deps.rotate === "object" && deps.rotate.roster ? deps.rotate.roster : ROSTER).length, kept: roster.length, pulledOutside }));
  }
  // Host health: fold this run in (a run-side outage penalises no host).
  let outage = false;
  if (hostHealth) {
    const hr = recordHostResults(hostHealth, report.results, { at: nowFn().toISOString() });
    outage = hr.outage;
    if (hr.outage) log(`raw-ingest: RUN-SIDE OUTAGE — every fetch failed at the network level across several hosts (${[...new Set(report.results.map((r: any) => r.error_class))].join(", ")}); no host penalised, the function's own network is the likely cause`);
    for (const h of hr.newlyCooled) log(`raw-ingest: HOST-COOLDOWN ${h} — cooling down until ${hostHealth.cooldowns[h].until} (strike ${hostHealth.cooldowns[h].strikes}, ${hostHealth.cooldowns[h].days} day(s); last: ${hostHealth.cooldowns[h].last_error})`);
    for (const h of hr.newlySkipped.filter((k: string) => !hr.newlyCooled.includes(k))) log(`raw-ingest: HOST-SKIP ${h} — now skipped for the rest of cycle ${plan.cycle} (${hostHealth.hosts[h].fails} host-level failure(s): ${hostHealth.hosts[h].last_error})`);
    if (!deps.hostHealth) await saveHostHealth(deps.rotationStore, hostHealth, { now: nowFn(), log });
    report.host_health = { cycle: hostHealth.cycle, skipped: [...skippedHosts(hostHealth, nowFn()).keys()], cooling: cooldownSummary(hostHealth, nowFn()).filter((c: any) => c.active).map((c: any) => c.host), outage };
  }
  if (fresh) {
    // Each fresh page this run: fetched? a new Locker item, or why not.
    const resByUrl = new Map(report.results.map((r: any) => [r.url, r]));
    const outcomes: any[] = [];
    for (const a of discovered.filter((x: any) => String(x.source_id || "").startsWith("fresh-"))) {
      const r: any = resByUrl.get(a.url);
      const oc = freshOutcome.get(a.url);
      const what = !r ? "not pulled"
        : r.host_skipped ? `not fetched — ${r.error}`
        : !r.ok ? `fetch failed — ${r.error}`
        : oc?.written.length ? `fetched OK · ${oc.written.length} new Locker item(s): ${oc.written.join(", ")}`
        : `fetched OK · no new item — ${oc?.reasons.length ? [...new Set(oc.reasons)].join("; ") : "no candidate reached the Locker writer"}`;
      outcomes.push({ politician_id: a.politician_id, url: a.url, ok: !!r?.ok, items: oc?.written.length || 0, outcome: what });
      log(`discovery: fresh outcome ${a.politician_id} ${a.url} — ${what}`);
    }
    // Everything fetched this run is now "seen"; the frontier forgets it.
    // A video / speech source counts as fetched once it was read to the end
    // (scored, no words by the politician, or its transcription failed); one
    // still waiting on the background transcriber stays in the frontier.
    markSeen(fresh, report.results.filter((r: any) => r.ok && !unscored.has(r.url) && (!r.youtube || (isVideoSpeechEntry(srcByUrl.get(r.url)) && !r.queued))).map((r: any) => r.url), nowFn().toISOString());
    const retired = noteFreshFailures(fresh, report.results, { at: nowFn().toISOString(), outage, hostLevel: HOST_LEVEL });
    if (retired.length) log(`discovery: ${retired.length} failing fresh page(s) retired from the frontier: ${retired.join(", ")}`);
    // A checkpoint still in flight must land before the final save, never after it.
    if (checkpointing) await checkpointing;
    if (!fo.state) await saveFreshState(freshStore, fresh, { now: nowFn(), log });
    if (!fo.state) await saveDurableSeen(freshStore, fresh, { now: nowFn(), log });
    const frontierSize = Object.values(fresh.frontier).reduce((n: number, l: any) => n + l.length, 0);
    const headlineOverrides = targeted.filter((x) => x.via === "headline").length;
    report.fresh = { added: (freshTally as any).added || 0, outcomes, displaced: (freshTally as any).displaced || 0, harvested: freshTally.harvested, frontier: frontierSize, seen: Object.keys(fresh.seen).length, targeted, headline_overrides: headlineOverrides, low_signal_dropped: lowSignal.length, low_signal_reasons: droppedSummary(lowSignal) || null };
    log(`discovery: frontier filter — ${lowSignal.length} low-signal link(s) dropped before the frontier this run${lowSignal.length ? ` (${droppedSummary(lowSignal)})` : ""} · caps unchanged`);
    log(`raw-ingest: fresh evidence — ${report.fresh.added} unfetched page(s) pulled, ${freshTally.harvested} candidate page(s) harvested from ${freshTally.from_pages} page(s), ${targeted.length} page(s) retargeted (${headlineOverrides} by the headline pass)${targeted.length ? ` (${targeted.map((x) => `${x.politician_id} ${x.from}→${x.topic}`).join(", ")})` : ""} · frontier ${frontierSize}`);
  }
  // Video / speech: one line per source pulled this run, with its type.
  if (videoSpeech) {
    const pulled: any[] = [];
    for (const r of report.results as any[]) {
      const s: any = srcByUrl.get(r.url);
      if (!isVideoSpeechEntry(s)) continue;
      const media = s.source_class === "youtube_video" ? "video" : "speech";
      const oc = freshOutcome.get(r.url);
      const outcome = !r.ok ? `failed — ${r.error}; skipped, the rest of the run continues`
        : r.queued ? "transcript pending — queued for the background transcriber, which scores it with the same rules when ready"
        : r.speech && !r.key ? "no speaking turn by the politician — skipped"
        : r.youtube && !r.youtube.transcript ? "no transcript with the politician's words (transcription failed, no speech, or not the politician speaking) — skipped, title kept as an unscored mention"
        : oc?.written.length ? `scored · ${oc.written.length} new Locker item(s): ${oc.written.join(", ")}`
        : `scored · no new item — ${oc?.reasons.length ? [...new Set(oc.reasons)].join("; ") : "no candidate reached the Locker writer"}`;
      pulled.push({ politician_id: s.politician_id, url: r.url, media, source_class: s.source_class, speech_kind: s.speech_kind || null, source_type: s.source_type, ok: !!r.ok, queued: !!r.queued, items: oc?.written.length || 0, outcome });
      log(`raw-ingest: video/speech ${s.politician_id} [${media} · ${s.source_class} · ${s.speech_kind || "-"}] ${r.url} — ${outcome}`);
    }
    const by = (m: string) => pulled.filter((x) => x.media === m).length;
    videoSpeech.pulled = pulled;
    videoSpeech.by_type = { video: by("video"), speech: by("speech") };
    report.video_speech = videoSpeech;
    if (videoLane) {
      report.video_lane = { reserved: videoLane.reserved, pulled: videoLane.pulled || [], eligible: videoLane.eligible, covered: videoLane.covered, targets: videoLane.targets };
      const tg = videoLane.targets || {};
      log(`raw-ingest: video lane — ${(videoLane.pulled || []).length} reserved video slot(s) filled (${(videoLane.pulled || []).map((x: any) => `${x.politician_id} ${x.speech_kind || x.source_class}${x.wva_gap ? " (gap)" : ""}`).join(", ") || "none"}) · ${videoLane.eligible.length} high-value member(s) under target with video waiting · ${videoLane.covered.length} at target / covered · under target: tier 1 ${tg.tier1?.under ?? 0}/${tg.tier1?.members ?? 0}, tier 2 ${tg.tier2?.under ?? 0}/${tg.tier2?.members ?? 0}`);
    }
    log(`raw-ingest: video/speech — ${pulled.length} source(s) pulled this run (video ${by("video")}, speech ${by("speech")}) · ${pulled.reduce((n, x) => n + x.items, 0)} Locker item(s) · ${pulled.filter((x) => x.queued).length} awaiting transcription · ${pulled.filter((x) => !x.ok).length} failed · ${videoSpeech.queued} new URL(s) queued into the frontier${videoSpeech.checked.length ? "" : " (discovery not due this run)"}`);
  }
  // YouTube: how often the transcript worked vs. the description fallback.
  const yt = report.results.filter((r: any) => r.youtube);
  if (yt.length) {
    const sum = (k: string) => yt.reduce((n: number, r: any) => n + (r.youtube[k] || 0), 0);
    report.youtube = { channels: yt.length, videos: sum("videos"), stored: sum("stored"), already_stored: sum("seen"), transcript: sum("transcript"), description_fallback: sum("fallback"), queued: sum("queued") };
    const tried = report.youtube.transcript + report.youtube.description_fallback;
    log(`raw-ingest: youtube — ${yt.length} channel(s), ${report.youtube.stored} new video record(s) · transcript ${report.youtube.transcript}/${tried}, description fallback ${report.youtube.description_fallback}/${tried} · ${report.youtube.queued} queued for the background transcriber · ${report.youtube.already_stored} already stored`);
  }
  // YouTube Data API units this run: one summary line (function logs only).
  if (deps.videoSpeech) {
    const m = youtubeMeter ?? createYoutubeMeter({});
    report.youtube_api = m.summary();
    log(youtubeUnitsLine(m));
  }
  if (wordGaps) {
    report.word_gap = Object.fromEntries(Object.entries(wordGapsPulled(wordGaps, sources, plan?.politicians)).map(([pid, g]) => [pid, {
      gap: [...g.gap].sort(), stated: [...g.stated].sort(),
      pull_order: sources.filter((s: any) => s.politician_id === pid).map((s: any) => ({ url: s.url, topic: s.topic, rank: wordGapRank(s, wordGaps) })),
    }]));
  }
  report.discovered = discovered.map((s: any) => ({ politician_id: s.politician_id, topic: s.topic, url: s.url, kind: sourceKind(s), ...(s.official_kind ? { official_kind: s.official_kind } : {}) }));
  report.included = {
    ...included,
    sources: sources.map((s: any) => ({ politician_id: s.politician_id, topic: s.topic, url: s.url, source_type: s.source_type, kind: sourceKind(s), ...(s.source_class ? { source_class: s.source_class } : {}), ...(isVideoSpeechEntry(s) ? { media: s.source_class === "youtube_video" ? "video" : "speech" } : {}) })),
  };
  if (plan && RESOLUTION && !(typeof deps.rotate === "object" && deps.rotate.roster)) {
    const by = (v: string) => RESOLUTION.resolved.filter((x: any) => x.via === v).length;
    report.url_resolution = { eligible: RESOLUTION.eligible, resolved: RESOLUTION.resolved.length, congress_gov: by("congress_gov"), cited_official: by("cited_official"), legislature_directory: by("legislature_directory"), unresolved: RESOLUTION.unresolved.length };
  }
  if (plan) report.plan = { cycle: plan.cycle, classes: plan.classes, politicians: plan.politicians, deprioritised: plan.deprioritised, skipped: plan.skipped, remaining_in_cycle: plan.remaining_in_cycle, planned_size: plan.size, roster_size: roster.length, state: plan.state };
  report.locker_writes = lockerWrites;
  // Which topics produced candidates / items this run.
  const itemsByTopic: Record<string, { strong: number; weak: number; mention: number }> = {};
  for (const w of lockerWrites) {
    const t = (itemsByTopic[w.topic] ||= { strong: 0, weak: 0, mention: 0 });
    if (w.strength in t) (t as any)[w.strength] += 1;
  }
  report.topics = { scored_against: SCORED_TOPICS.length, candidates: topicsScored, items: itemsByTopic };
  log(`stance-score: run topics — ${Object.keys(topicsScored).length ? Object.entries(topicsScored).map(([t, n]) => `${t} ×${n}`).join(", ") : "none"} (each page scored against ${SCORED_TOPICS.length} topics)`);
  if (deps.lockerStore) {
    const by = (s: string) => lockerWrites.filter((w) => w.strength === s).length;
    log(`evidence-locker: run complete — ${lockerWrites.length} new item(s) written (${by("strong")} strong, ${by("weak")} weak, ${by("mention")} mention)`);
    const tl = Object.entries(itemsByTopic).map(([t, c]) => `${t} ${c.strong + c.weak + c.mention} (${c.strong} strong, ${c.weak} weak, ${c.mention} mention)`);
    log(`evidence-locker: topics with new items this run — ${tl.length ? tl.join("; ") : "none"}`);
  }
  // Opposing evidence (read-only, logs only): a pair that got a new strong item
  // this run, whose strong items now run predominantly against the curated
  // stance on file. Nothing is written and no rule changes.
  let opposing: number | null = null;
  let opposingNote = "";
  if (deps.lockerStore && (plan || deps.curatedStances)) {
    try {
      const curated = deps.curatedStances ?? loadCuratedStances();
      opposing = (await checkOpposingEvidence({ writes: lockerWrites, curated, lockerStore: deps.lockerStore, flags, log })).length;
    } catch (e: any) { opposingNote = e?.message || String(e); }
  }
  // Promotion: recompute the stance records of everyone this run touched.
  if (deps.lockerStore && deps.statedDb) {
    // New strong (or strong-enough weak) evidence on a thin / empty pair goes
    // first and is never deferred by the run budget, so it can surface now.
    const thin = lockerWrites.filter((w) => promotableWrite(w) && !isFilled(counts, w.politician_id, w.topic));
    const priority = new Set(thin.map((w) => w.politician_id));
    const thinPairs = [...new Map(thin.map((w) => [`${w.politician_id}|${w.topic}`, w])).values()];
    if (thin.length) log(`stated-positions: new evidence on thin topic(s) — ${thinPairs.map((w) => `${w.politician_id}|${w.topic} (${w.strength} ${w.confidence})`).join(", ")}; recomputing first`);
    // Deferred promotions are persisted (rotation store, PROMOTION_DEFERRED_KEY)
    // and drained first on later runs. Runs regularly reach the promotion step
    // after the 25 s budget, so a deferred politician used to be recomputed only
    // if a later run happened to touch them again before its own budget ran
    // out. Queued politicians now go right after this run's priority ones and
    // are not deferred by the run budget; they stop only at the hard stop, and
    // at most PROMOTION_DRAIN_PER_RUN of them per run, so the drain stays bounded.
    const queued = deps.rotationStore ? await readPromotionDeferred(deps.rotationStore, log) : [];
    const queuedSet = new Set(queued);
    const current = [...new Set([...priority, ...lockerWrites.map((w) => w.politician_id), ...(plan ? plan.politicians : [])])].filter((p) => p && inScope(scope, p));
    const pids = [...new Set([...priority, ...queued.filter((p) => inScope(scope, p)), ...current])];
    const moved: any[] = [];
    const done = new Set<string>();
    const deferredNow: string[] = [];
    let checked = 0, deferred = 0, drained = 0;
    for (const pid of pids) {
      const fromQueue = queuedSet.has(pid) && !priority.has(pid);
      const overBudget = Date.now() - startedAt > RUN_BUDGET_MS;
      const drainable = fromQueue && drained < PROMOTION_DRAIN_PER_RUN && Date.now() - startedAt < PROMOTION_DRAIN_DEADLINE_MS;
      if (!priority.has(pid) && overBudget && !drainable) {
        // Everything left is deferred: count it and remember it for later runs.
        for (const rest of pids.slice(pids.indexOf(pid))) if (!done.has(rest)) deferredNow.push(rest);
        deferred = deferredNow.length;
        break;
      }
      if (fromQueue) drained++;
      checked++;
      done.add(pid);
      let entries: any[] = [];
      try { entries = await lockerEntriesFor(deps.lockerStore, pid, flags); }
      catch (e: any) { log(`stated-positions: ERROR ${pid} — Locker unreadable (${e?.message || e})`); continue; }
      const r = await syncPolitician(pid, entries, { db: deps.statedDb, log, now: deps.now, ...(sw.promotionEnabled !== undefined ? { promotionEnabled: sw.promotionEnabled } : {}) });
      if (r.upserts.length || r.withdraw.length) moved.push({ politician_id: pid, promoted: r.upserts.map((u: any) => ({ issue_key: u.issueKey, stance: u.stance, strength: u.strength })), withdrawn: r.withdraw, ...(r.held?.length ? { held: r.held } : {}) });
    }
    // Keep queued politicians that were not reached, plus the ones deferred now.
    const stillQueued = [...new Set([...queued.filter((p) => !done.has(p)), ...deferredNow])].slice(0, PROMOTION_DEFERRED_MAX);
    if (deps.rotationStore && (queued.length || stillQueued.length)) await savePromotionDeferred(deps.rotationStore, stillQueued, { now: nowFn(), log });
    report.stated_positions = { checked, deferred, moved, priority: [...priority], drained_from_queue: drained, queued_before: queued.length, queued_after: stillQueued.length };
    log(`stated-positions: run complete — ${checked} politician(s) recomputed, ${moved.length} with changes${deferred ? `, ${deferred} deferred (run budget)` : ""}${queued.length || stillQueued.length ? ` · deferred queue ${queued.length} → ${stillQueued.length} (${drained} drained)` : ""}`);
  }
  if (plan) {
    // Baseline progress after this run's writes (recounted from the Locker when
    // anything new landed; the injected/pre-run counts otherwise).
    const ro = typeof deps.rotate === "object" ? deps.rotate : {};
    // With the baseline cache on, this run's writes are added to the counts it
    // started from instead of re-reading the whole Locker a second time.
    const after = lockerWrites.length && deps.lockerStore && !ro.counts
      ? (deps.baselineCache ? bumpBaselineCounts(counts, lockerWrites) : await lockerBaselineCounts(deps.lockerStore, { flags, pids: roster.map((r: any) => r.politician_id), log }))
      : counts;
    const rs = rosterSummary(roster, after);
    report.baseline = { strong: BASELINE_STRONG, weak: BASELINE_WEAK, reached: rs.reached, counts: after };
    log(baselineLine(roster, after));
    // Coverage gap report: read-only summary of the counts above + the frontier.
    try {
      const gaps = coverageGaps({ roster, counts: after, frontier: fresh?.frontier || {}, now: nowFn() });
      report.coverage_gaps = gaps.totals;
      log(coverageGapLine(gaps));
    } catch (e: any) { log(`raw-ingest: coverage gaps unavailable — ${e?.message || e}`); }
  }
  if (opposing !== null) log(opposingSummaryLine(opposing));
  else if (opposingNote) log(`raw-ingest: opposing evidence — not checked (${opposingNote})`);
  // Time guardrail: every run logs its duration against the budget; a run over
  // it logs SLOW RUN (if that is regular, set PDX_RAW_INGEST_MAX_POLITICIANS=8, or 5–6).
  const durationMs = Date.now() - startedAt;
  report.duration_ms = durationMs;
  report.budget_ms = RUN_BUDGET_MS;
  if (baselineRefreshNeeded) report.baseline_refresh_needed = baselineRefreshNeeded;
  log(durationMs > RUN_BUDGET_MS
    ? `raw-ingest: SLOW RUN — ${durationMs}ms (budget ${RUN_BUDGET_MS}ms, ${report.results.length} source(s), planner: ${maxPoliticians} politician cap) · consider PDX_RAW_INGEST_MAX_POLITICIANS=8 (or 5–6)`
    : `raw-ingest: run duration — ${durationMs}ms (budget ${RUN_BUDGET_MS}ms, ${report.results.length} source(s), planner: ${maxPoliticians} politician cap)`);
  const okCount = report.results.filter((r: any) => r.ok).length;
  // 200 all sources stored · 207 some failed (the rest still stored) · 502 none stored
  const status = report.ok ? 200 : okCount > 0 ? 207 : 502;
  return new Response(JSON.stringify(report), {
    status,
    headers: { "content-type": "application/json" },
  });
}

// The scheduled entry point. `run` is unchanged; this wrapper only tees the
// lines it already logs (still printed to the function log as before) and,
// after the run, hands them and the report to the suggestions log
// (raw-ingest-suggestions.mjs). It also writes a tiny start / finish
// heartbeat in the rotation store so /admin can tell when runs stop
// completing. A suggestions or heartbeat failure never touches the run.
export async function scheduled(deps: { run?: typeof run; suggestionsStore?: any; now?: () => Date; triggerTranscriber?: () => Promise<void>; [k: string]: any } = {}): Promise<Response> {
  const lines: string[] = [];
  const log = (l: string) => { lines.push(l); console.log(l); };
  const { run: runFn = run, suggestionsStore, now, triggerTranscriber, ...rest } = deps;
  const jobStarted = Date.now();
  // OVERLAP LEASE (raw-ingest-lease.mjs). Netlify's scheduler sometimes starts
  // this cron two or three times ~15 s apart in one 5-minute slot. The first
  // invocation takes a 90 s lease in the rotation store; a copy that finds it
  // held logs one line and returns HTTP 200 straight away, before the
  // heartbeat, planning or any fetch. The lease is released in `finally`, and
  // a killed run's lease expires on its own after 90 s. If the store is
  // unavailable the run goes ahead without a lease.
  let leaseStore: any = rest.rotationStore ?? null;
  const leaseInjected = !!(rest.store && rest.lockerStore && rest.rotationStore);
  if (!leaseStore && !leaseInjected && rest.lease !== false) {
    try { leaseStore = getStore({ name: ROTATION_STORE_NAME, consistency: "strong" }); } catch { leaseStore = null; }
  }
  if (rest.lease === false) leaseStore = null;
  const leaseClock = typeof now === "function" ? () => now().getTime() : () => Date.now();
  let leaseHolder: string | null = null;
  if (leaseStore) {
    const lease = await acquireRawIngestLease(leaseStore, { now: leaseClock });
    if (lease.status === "held") {
      console.log(leaseSkipLine(lease));
      return new Response(JSON.stringify({ skipped: true, reason: "lease held", lease_holder: lease.holder ?? null, lease_expires_at: lease.expires_at ?? null }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (lease.status === "acquired") {
      leaseHolder = lease.holder ?? null;
      if (lease.took_over) log(`raw-ingest: lease — took over an expired lease from ${lease.previous_holder}`);
    } else {
      log(`raw-ingest: lease — not used this run (${lease.reason || "unavailable"}); running without the overlap guard`);
    }
  }
  try {
  return await scheduledLeased();
  } finally {
    if (leaseHolder) {
      const released = await releaseRawIngestLease(leaseStore, leaseHolder, { now: leaseClock });
      if (!released) console.log(`raw-ingest: lease — not released by ${leaseHolder} (no longer held by this run, or store unavailable); it expires on its own`);
    }
  }

  async function scheduledLeased(): Promise<Response> {
  log(`raw-ingest: job start — ${new Date(jobStarted).toISOString()}`);
  // The production stores, built only when a caller (a test) has not injected all three.
  const productionStores = () => ({
    store: getStore(RAW_STORE_NAME),
    lockerStore: getStore(LOCKER_STORE_NAME),
    rotationStore: getStore(ROTATION_STORE_NAME),
    transcriptStore: getStore(TRANSCRIPT_STORE_NAME),
    discoveryStore: getStore({ name: DISCOVERY_RESULTS_STORE, consistency: "strong" }),
  });
  const injected = !!(rest.store && rest.lockerStore && rest.rotationStore);
  // Best-effort stall signal for /admin. Only uses an injected rotation store
  // or the production one; a missing or failing store never stops the run.
  let heartbeatStore: any = rest.rotationStore;
  if (!heartbeatStore && !injected) {
    try { heartbeatStore = getStore(ROTATION_STORE_NAME); } catch { heartbeatStore = null; }
  }
  await writeRawIngestHeartbeat(heartbeatStore, "start", { at: new Date(jobStarted).toISOString() });
  // The promotion step's database adapter, built only in production (loaded
  // lazily so a test that injects its stores never touches the database).
  const statedDb = rest.statedDb !== undefined || injected ? rest.statedDb : await productionStatedDb(log);
  // Word vs Action gap loader (pull-order preference), production only.
  const wordGaps = rest.wordGaps !== undefined || injected ? rest.wordGaps : productionWordGaps(log);
  // Engines dashboard switches (/admin): env var > admin blob > default, read
  // once for this run. Production, or a test that injects `switchStore`.
  let switchOpts: any = {};
  let videoPaused = false;
  if (rest.switchStore !== undefined || !injected) {
    const env = await switchedEnv({ env: rest.switchEnv ?? process.env, ...(rest.switchStore !== undefined ? { store: rest.switchStore } : {}), log });
    switchOpts = { switches: { maxPoliticians: politiciansPerRunFromEnv(env), zeroEvidenceFirst: zeroEvidenceFirstFromEnv(env), promotionEnabled: stancePromotionEnabled(env) } };
    videoPaused = env.PDX_VIDEO_DISCOVERY_DISABLED === "1";
    if (videoPaused) log("raw-ingest: video discovery is paused from /admin (PDX_VIDEO_DISCOVERY_DISABLED) — no video / YouTube search this run");
  }
  delete (rest as any).switchStore; delete (rest as any).switchEnv;
  const res = await runFn({
    fetch: globalThis.fetch,
    discover: true,
    rotate: true,
    fresh: true,
    // Video / speech discovery + transcription (raw-ingest-video.mjs) for every
    // planned politician (inside the allow-list, which is off by default).
    videoSpeech: true,
    // Explicit high-profile source list (db/high-profile-sources.json), pulled
    // on every run after the crawler's own sources.
    highProfile: true,
    // Discovered campaign pages (the discovery Blobs list, read each run; the
    // deploy-time file only as a fallback): not-yet-ingested people pulled inside the cap, written
    // to the Locker and promoted like the crawler's own pages.
    campaignPages: true,
    // Baseline counts from the cached doc in the rotation store, refreshed from
    // the Locker at most every 30 minutes (evidence-locker-core.mjs).
    baselineCache: true,
    // The allow-list (raw-ingest-scope.mjs). Defaults to [] (whole roster);
    // ids there narrow the run again.
    scope: INGEST_ALLOW_LIST,
    ...switchOpts,
    ...(videoPaused ? { videoSpeech: false } : {}),
    ...(injected ? {} : productionStores()),
    ...(statedDb ? { statedDb } : {}),
    ...(wordGaps ? { wordGaps } : {}),
    ...rest,
    log,
  } as any);
  // One closing line: how much this run produced for the Locker and the gap lane.
  let finishReport: any = null;
  try {
    const r = await res.clone().json();
    finishReport = r;
    const results = Array.isArray(r?.results) ? r.results : [];
    const wg = r?.word_gap ? Object.keys(r.word_gap).length : null;
    log(`raw-ingest: job finish — HTTP ${res.status} in ${Date.now() - jobStarted}ms · ${results.filter((x: any) => x?.ok).length} of ${results.length} source(s) stored as raw records · ${(r?.locker_writes || []).length} Locker item(s) written · ${r?.stated_positions ? `${r.stated_positions.checked} politician(s) recomputed` : "no stance recompute"} · word gap ${wg == null ? "not used" : `applied to ${wg} pulled politician(s)`}${r?.baseline_refreshed ? " · baseline refresh run (no pulls)" : ""}`);
  } catch (e: any) {
    log(`raw-ingest: job finish — HTTP ${res.status} in ${Date.now() - jobStarted}ms (report unreadable: ${e?.message || e})`);
  }
  const finishedAt = Date.now();
  await writeRawIngestHeartbeat(heartbeatStore, "finish", {
    at: new Date(finishedAt).toISOString(),
    started_at: new Date(jobStarted).toISOString(),
    duration_ms: finishedAt - jobStarted,
    outcome: heartbeatOutcome(finishReport, finishedAt - jobStarted),
  });
  // Baseline counts cache stale / missing / slow: ask the background refresher
  // (baseline-counts-refresh-background, 15-minute limit) to rescan the Locker.
  // Production only, unless a test injects `triggerBaselineRefresh`. Bounded
  // and best-effort: a failure here never changes this run's result.
  try {
    const report = await res.clone().json();
    const trigger = rest.triggerBaselineRefresh ?? (!injected ? requestBaselineRefreshOutOfBand : null);
    if (report?.baseline_refresh_needed && trigger) {
      await withDeadline(Promise.resolve().then(() => trigger(report.baseline_refresh_needed, heartbeatStore)), 4_000);
    }
  } catch (e: any) {
    log(`baseline-refresh: not requested — ${e?.message || e}`);
  }
  // Videos queued this run: wake the background transcriber (video-transcribe.mts).
  // It answers 202 at once and holds a worker lock, so an extra wake is harmless.
  try {
    const report = await res.clone().json();
    if (report?.youtube?.queued > 0) await (triggerTranscriber ?? wakeTranscriber)();
  } catch (e: any) {
    log(`video-transcribe: not woken — ${e?.message || e}`);
  }
  try {
    const report = await res.clone().json();
    await appendRunSuggestions(suggestionsStore ?? getStore(SUGGESTIONS_STORE_NAME), { lines, report, now: (now ?? (() => new Date()))() });
  } catch (e: any) {
    console.log(`raw-ingest-suggestions: not written — ${e?.message || e}`);
  }
  return res;
  }
}

// The word-gap entries of the politicians this run plans or pulls (the report
// and the detail log line), so neither grows with the whole roster.
function wordGapsPulled(wordGaps: Record<string, any>, sources: any[], planned: string[] = []): Record<string, any> {
  const ids = new Set<string>([...(planned || []), ...(sources || []).map((s: any) => s?.politician_id)].filter(Boolean).map(String));
  return Object.fromEntries(Object.entries(wordGaps || {}).filter(([pid]) => ids.has(pid)));
}

// Ask the out-of-band baseline refresher to run. Writes one small request doc
// in the rotation store (the background function claims it), then POSTs the
// background function, which answers 202 at once. Both steps are bounded by
// the caller's deadline.
export async function requestBaselineRefreshOutOfBand(reason: string, rotationStore?: any): Promise<void> {
  try { if (rotationStore) await requestBaselineRefresh(rotationStore, { reason }); }
  catch (e: any) { console.log(`baseline-refresh: request doc not written — ${e?.message || e}`); }
  const origin = process.env.URL || process.env.DEPLOY_PRIME_URL || "https://politidex.fyi";
  const r = await fetch(`${origin}/.netlify/functions/baseline-counts-refresh-background`, { method: "POST", signal: AbortSignal.timeout(3_000) });
  console.log(`baseline-refresh: background refresher asked (HTTP ${r.status}, cache ${reason})`);
}

async function withDeadline<T>(p: Promise<T>, ms: number): Promise<T | undefined> {
  let timer: any;
  try {
    return await Promise.race([p, new Promise<undefined>((resolve) => { timer = setTimeout(() => resolve(undefined), ms); })]);
  } finally { clearTimeout(timer); }
}

export async function wakeTranscriber(): Promise<void> {
  const origin = process.env.URL || "https://politidex.fyi";
  const r = await fetch(`${origin}/.netlify/functions/video-transcribe`, { method: "POST", signal: AbortSignal.timeout(4_000) });
  console.log(`video-transcribe: woken (HTTP ${r.status})`);
}

function productionWordGaps(log: (l: string) => void): (pids: string[]) => Promise<any> {
  return async (pids: string[]) => {
    const [{ db }, { sql }] = await Promise.all([import("../../db/index.js"), import("drizzle-orm")]);
    let curated: any = null;
    try { curated = loadCuratedStances(); }
    catch (e: any) { log(`raw-ingest: word gap — curated stances unreadable, promoted positions only (${e?.message || e})`); }
    return loadWordGapData(pids, { db, sql, curated, log, timeoutMs: WORD_GAP_TIMEOUT_MS });
  };
}

async function productionStatedDb(log: (l: string) => void): Promise<any> {
  try {
    const [{ db }, { pdxStatedPositions }, orm, { dbAdapter }] = await Promise.all([
      import("../../db/index.js"), import("../../db/schema.js"), import("drizzle-orm"), import("../lib/stated-positions-core.mjs"),
    ]);
    return dbAdapter(db, pdxStatedPositions, orm);
  } catch (e: any) {
    log(`stated-positions: database unavailable — promotion skipped this run (${e?.message || e})`);
    return null;
  }
}

export default async (): Promise<Response> => scheduled();

// Every 5 minutes (was every minute): most every-minute runs only re-read
// pages already in the seen ledger. Each run is still sized (caps + fetch
// ceilings in raw-ingest-core) to finish inside RUN_BUDGET_MS (~25 s), under
// the 30 s function limit; the priority newsroom lane (planRun) keeps
// discovery pointed at members with no evidence yet.
export const config: Config = {
  schedule: "*/5 * * * *",
};

// ── Deferred promotions queue ───────────────────────────────────────────────
// Politicians whose stated-position recompute was deferred by the run budget.
export const PROMOTION_DEFERRED_KEY = "promotion-deferred.json";
export const PROMOTION_DRAIN_PER_RUN = 10;
// The drain may run past the 36 s pull hard stop (promotion is an end step),
// but never past this point, leaving room before the 60 s function limit.
export const PROMOTION_DRAIN_DEADLINE_MS = 50_000;
export const PROMOTION_DEFERRED_MAX = 5000;
export async function readPromotionDeferred(store: any, log: (l: string) => void = console.log): Promise<string[]> {
  if (!store) return [];
  try {
    const doc: any = await store.get(PROMOTION_DEFERRED_KEY, { type: "json" });
    return Array.isArray(doc?.pids) ? [...new Set<string>(doc.pids.filter((p: any) => typeof p === "string" && p))] : [];
  } catch (e: any) {
    log(`stated-positions: deferred queue unreadable — ${e?.message || e}`);
    return [];
  }
}
export async function savePromotionDeferred(store: any, pids: string[], { now = new Date(), log = console.log }: { now?: Date; log?: (l: string) => void } = {}): Promise<boolean> {
  if (!store) return false;
  try {
    await store.setJSON(PROMOTION_DEFERRED_KEY, { version: "promotion-deferred-v1", updated_at: now.toISOString(), pids });
    return true;
  } catch (e: any) {
    log(`stated-positions: deferred queue not saved — ${e?.message || e}`);
    return false;
  }
}
