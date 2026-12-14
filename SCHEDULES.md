# Schedules

Every scheduled job, when it runs and why. Netlify and GitHub cron is in **UTC**;
the MT times below are winter (MST, UTC−7). In summer (MDT) every MT time is one
hour later. Minutes inside the hour are the same all year.

## How the hour fits together

Raw ingest owns the 5-minute marks (:00, :05, …) and Locker re-score runs 2
minutes after each (:02, :07, …). Both write the Evidence Locker, so every other
Locker writer (floor scoring, :16/:46) sits off those minutes. The vote chain runs
in order every hour:

    :23 vote-actions (new roll calls, bill pages)
    :28 mapping catch-up  → :31 derive member votes
    :48 bill provisions (new bill pages from :23)
    :58 mapping catch-up  → :01 derive member votes

The nightly Congress.gov window is **9:40 PM – midnight MT** (04:40–06:59 UTC):
committees, then the bill-record pull, then co-sponsors. Vote-actions and the
roll-call backfill skip those hours so they do not share the API key with it.
After the window: the daily roll-call ingest, the health check, then generator
freshness (which copies the window's snapshots into the repo).

## Netlify scheduled functions

| Job | Cadence (MT) | Runs/day | Why | Depends on |
|---|---|---|---|---|
| raw-ingest-cron (evidence crawler) | every 5 min (:00, :05, …) | 288 | Main page crawler; each run ~25 s over 11 pages, rotating through the roster | — |
| locker-rescore-cron | every 5 min (:02, :07, …) | 288 | Only works after a scoring-rules version bump; otherwise a no-op. Was every minute | raw-ingest (pages it re-reads) |
| video-transcribe-cron (wake) | every 10 min (:09, :19, …) | 144 | Restarts the transcriber's self-wake chain; the chain itself does ~3 videos per 3–4 min. Was every 3 min | raw-ingest (queues videos and wakes the worker itself) |
| stated-positions-backfill | hourly at :41 | 24 | One-time pass, gated on its completion marker; once complete each run is one Blobs read. Was every 10 min | — |
| fec-engine-cron (OpenFEC money) | every 10 min (:04, :14, …) | 144 | 8 people a run, ~530 people → each record refreshed about twice a day; FEC posts new filings about daily. ≤ 340 calls/hour of the 1,000 limit. Was every 6 min | money-refresh (people list) |
| aipac-fec-cron | daily 4:37 AM | 1 | AIPAC PAC / UDP filings; ~30 calls, same FEC key | — |
| ptr-trades-cron (STOCK Act trades) | every 2 hours at :18 | 12 | House Clerk + Senate eFD filings; a new filing shows within ~2 h. Was hourly | money-refresh (roster) |
| lda-lobbying-cron | :08 and :38 | 48 | LD-2 reports are quarterly; records refresh ~daily with a key, every ~2 days without. Idle runs skip before opening the DB. Was every 15 min | money-refresh (names) |
| lda-bill-lobbying-cron | :26 and :56 | 48 | Lobbying filings that name each federal bill, for the bill pages. 5 calls a run without a key (25 with LDA_API_KEY); first pass takes a few days, then each bill refreshes every 2 days for ~7 weeks after a quarter ends, weekly otherwise, monthly once its Congress is done. Writes only Blobs bill-lobbying | vote-actions (bill pages) |
| vote-actions-cron (bill & vote actions) | hourly at :23, except 10 PM and 11 PM | 22 | New roll calls and bill pages, 12 roll calls a run; Congress votes in the daytime | — |
| vr-mapping-catchup-cron | :28 and :58 | 48 | Maps newly stored bills; runs 3 min before each derive. Was every 15 min | vote-actions (:23) |
| vr-derive-cron | :01 and :31 | 48 | Writes member votes for mapped bills; a new roll call is on the record ~8 min after vote-actions stores it. Was every 15 min | vote-actions, mapping catch-up |
| bill-provisions-cron (wake) | hourly at :48 | 24 | Plain-language bill sections; idle runs make no model call. Was every 30 min | vote-actions (bill pages) |
| crec-floor-cron (Congressional Record) | :06 and :36 | 48 | The Record posts once a day after a session day; later runs are one "anything newer?" check. Was every 20 min | — |
| crec-floor-score-cron | :16 and :46 | 48 | Scores new floor remarks into the Locker, 10 min after the pull. Was every 20 min | crec-floor |
| vote-actions-states-cron (Open States) | :13, :33, :53 | 72 | Off by default. 3 requests a run → 216/day covers the 200/day budget. Was every 10 min | — |
| vr-ingest-backfill-cron | hourly at :43, except 10 PM and 11 PM | 22 | Off unless VR_BACKFILL_ENABLED=1. Was every 15 min | — |
| discover-campaign-sites-cron | 5 AM, 11 AM, 5 PM, 11 PM | 4 | Tavily budget is paced per scheduled run; unchanged | — |
| congress-sync-committees | daily 9:40 PM | 1 | Chamber membership files; unchanged | — |
| congress-sync-bill-record | 10:00–10:59 PM in slices | 6 (12 after its own fix) | Not changed here; its own PR fixes it | committees window ends |
| congress-sync-cosponsorships | 11:00–11:56 PM, every 8 min | 8 | Unchanged | bill-record window ends |
| vr-ingest-cron (roll-call record) | daily 12:39 AM | 1 | After the nightly Congress.gov window and after the 12:23 AM vote-actions run, so its reconcile sees the newest vote rows. Was 12:00 AM | vote-actions, congress-sync window |
| vr-health-cron | daily 1:23 AM | 1 | Checks the night's ingest; unchanged | vr-ingest |
| roster-snapshot-cron | daily 3:17 AM | 1 | Unchanged | — |
| pdx-digest-cron (email digest) | daily 6:00 AM | 1 | Morning email; unchanged | — |
| exec-fr-cron (executive orders) | daily 7:41 AM | 1 | Federal Register publishes weekday mornings ET; unchanged | — |

## GitHub workflows (open PRs; never merge)

GitHub often starts scheduled workflows late (generator freshness has been
starting ~8½ hours late, around 10:45 AM MT). Every one of them runs after its
inputs either way, so the order still holds.

| Job | Cadence (MT) | Why | Depends on |
|---|---|---|---|
| generator-freshness | daily 2:17 AM | Copies the nightly Congress.gov snapshots into db/ and regenerates stale files | congress-sync window (ends ~midnight) |
| money-refresh | Mondays 3:23 AM | FEC bulk files rebuild about weekly | FEC weekend rebuild |
| most-talked-about | Mondays 3:23 AM | Weekly Wikimedia pageviews | — |
| trending-coverage | Mondays and Thursdays 3:41 AM | 18 min after most-talked-about so both don't hit Wikimedia together | — |
| mandate-bill-suggestions | Mondays 4:23 AM | Weekly GovInfo bill status read | — |

## Totals

Netlify scheduled runs: **3,385 a day** before this change, **1,305** after (1,311
once the bill-record fix doubles its slots). GitHub adds about 2 a day.
