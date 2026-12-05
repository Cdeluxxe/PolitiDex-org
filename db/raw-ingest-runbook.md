# Raw ingest + stance scoring — runbook

The scheduled raw-ingest cron runs every minute. Each run plans up to 8 politicians
from the rotation roster, pulls their pages into the `raw-ingest` Blobs store and
scores every page against every issue key. Clear reads go to the Evidence Locker
(`evidence-locker` store), and qualifying Locker items are promoted into
`pdx_stated_positions`. The code lives in `netlify/functions/raw-ingest-cron.mts` and
`netlify/lib/raw-ingest-*.mjs`, `stance-score-core.mjs`, `evidence-locker-core.mjs`
and `stated-positions-core.mjs`.

## Roster and tiers

Every politician on the PolitiDex roster (`db/share-index.json` people) is in the
rotation roster. Configured rows and the pool expansion keep their tiers (tier 1 first,
then tier 2). Everyone else joins as **tier 3** from
`db/raw-ingest-full-roster-2026-11.json`. These rows start with no pages, and the planner
skips a row with nothing to pull until a page for that politician is configured.
After the site roster changes, regenerate the file with
`node scripts/build-raw-ingest-full-roster-2026-11.mjs`. Run it with `--check` to
verify the file is current.

The same file adds the **sitting holder of every legislative seat with a district
board** who was not rotating yet. These rows are tier 3, have no pages, and carry
`board_seat`. Each also carries `state`, `chamber`, `district` and the `office` and
`state_listed` text of the member's site record in `cmp-data.js`. That identity lets
the URL resolvers below match them. Only the seat's sitting holder is added: no board
is opened and no candidate is added. Regenerate the file after the seat holders
change, or after `node scripts/gen-seat-holders.mjs` runs.

### Official URL resolution (tier 3)

When the roster is built, the engine resolves official pages for any **tier-3** row
that has no pages, or only weak ones (`netlify/lib/raw-ingest-resolve.mjs`). It tries
three steps in order:

1. **Congress.gov member page.** The politician's sitting federal office and state
   from the site roster are matched against the committed Congress member roster
   (`db/vr-member-map.json`). The engine stores the page only on one clean match:
   same chamber, state and surname, a compatible first name, and no other roster row
   claiming that bioguide ID. It skips retired Congress.gov pages.
2. **Other official sources.** These are pages already cited for the politician on the
   site, kept only when they are clearly the politician's own. That means their
   House or Senate office site, a legislature member page that names them, the
   statewide office host for the office they hold, or a campaign host carrying their
   surname. Shared hosts, news sites and retired URLs are dropped. The inputs come
   from `db/raw-ingest-official-cited-2026-11.json`. After the stance or spotlight
   data changes, regenerate it with
   `node scripts/build-raw-ingest-official-cited-2026-11.mjs`. Use `--check` to
   verify the file is current.

3. **State legislature member page.** This step runs only for rows still without pages
   after steps 1 and 2. A sitting state legislator is matched against the legislature's
   own member directory (`db/raw-ingest-legislature-directory-2026-11.json`). The match
   needs the same state, chamber and surname, a compatible first name, and exactly one
   member. The member's page must not already be on another row or matched by one, and
   must not be retired. Where the site shows the politician's official legislature
   portrait, its member ID must agree with the match. Today the directory covers
   **Utah** only, from the sponsor IDs le.utah.gov prints on its bill pages (in
   `db/bill-record.json`). A chamber's member-page pattern is accepted only when member
   pages on it are already cited on the site and agree with the directory. The other
   board states are listed under `skipped` with the reason. Utah's members come from
   its bill records. The other covered states come from each legislature's own member
   listing, saved in `db/legislature-listings-2026-11.json` by
   `node scripts/fetch-legislature-listings-2026-11.mjs`. That script is the only step
   that touches the network, and it never runs in the cron. Coverage today: the
   Vermont Senate, the New York Assembly, the Pennsylvania Senate and the California
   Senate. California senators each have their own Senate host (`sd<NN>` or
   `sr<NN>.senate.ca.gov`); the host label is the member ID, and the built address
   must equal the listing's own link. To add a chamber without refreshing the others,
   run the fetch with `--only XX`; that listing records its own `fetched_on`. Board
   chambers still not covered, such as the Florida House, the Texas House, the New
   York Senate and the Rhode Island Senate, are listed under `skipped` with the reason. A cited page
   confirms a pattern only when the listed member at its ID is the person the site
   cites it for. That is why the Florida Senate is refused: its seat-numbered IDs moved
   with the new term. A Pennsylvania address is the listing's own link, never built.
   Refresh the listings and rebuild after an election or a session change. After the bill record or the
   roster changes, regenerate the file with
   `node scripts/build-raw-ingest-legislature-directory-2026-11.mjs`. Use `--check` to
   verify the file is current. Set `PDX_RAW_INGEST_NO_LEGISLATURE_DIRECTORY=1` to build
   the roster without this step.

4. **Own sites and directly tied sources.** This step runs only for rows still without
   pages after steps 1 to 3. Its inputs are pages the site already cites for that one
   politician (stance sources, spotlight items and accountability items), saved in
   `db/raw-ingest-direct-cited-2026-11.json` by
   `node scripts/build-raw-ingest-direct-cited-2026-11.mjs` (use `--check` to verify it is
   current). A cited page is attached when it is one of these:
   - their own campaign or personal site, whose host carries their surname, full name,
     or the nickname the roster prints in quotes (class `own_site`, tier 1);
   - a caucus page naming a sitting state legislator in its path (`caucus_member`, tier 1);
   - a video from their own YouTube channel, or a `/channel/UC…` address cited as their
     own channel (`youtube_video` / `youtube`, tier 2). An interview on someone else's
     channel is refused, because the Locker credits YouTube items to the politician's own
     channel;
   - an interview, Q&A, candidate questionnaire, candidate statement, op-ed or podcast whose
     address names them (`direct_statement`, tier 2).

   Each one must also be a clean match. Nobody else on the site may share their name. The
   URL may not be cited for another politician or sit on another row; for an own site,
   neither may the host. No office word in the address or label may contradict their
   office, and the URL may not be retired. Hosts that serve many candidates (goodparty.org,
   ActBlue …), reference and social hosts, YouTube `@handles`, debates, forums, town halls
   and pieces that name another politician are refused. Government and legislature hosts
   are left to steps 1 and 2. The repo holds no uncited site or channel for anyone, so a
   politician with nothing cited gets nothing here: no domain is guessed and no channel is
   looked up. Pages carry `resolved_by: "direct_source"` and `direct_kind`. Set
   `PDX_RAW_INGEST_NO_DIRECT_SOURCES=1` to build the roster without this step. Source types
   say what each page is (campaign site, personal site, caucus page, interview), so the
   Locker's unchanged campaign/official rule decides what reaches it. After the
   stance, spotlight or roster data changes, rebuild the file.

5. **Discovered sources.** This step runs only for tier-3 rows still without pages after
   steps 1 to 4. Its inputs come from an **offline job**,
   `node scripts/discover-raw-ingest-sources-2026-11.mjs`, which needs `FEC_API_KEY` and
   `TAVILY_API_KEY`. The job is never imported by the cron, the planner or the pull path.
   It writes `db/raw-ingest-discovered-2026-11.json`, and the roster build only reads that
   file. The job looks, in this order, at:
   - **FEC filings:** the website field of a federal candidate's principal campaign
     committee;
   - **Open States:** a state legislator's or statewide official's current record,
     covering its non-government links and its YouTube account;
   - **their verified own site:** its issues or priorities page and the YouTube channel it
     links;
   - **Tavily search:** one query per person, only when no own site has been found yet.

   **Who it considers.** By default the job looks only at people with no page in the
   rotation. Anyone the committed discovered-sources file already gives a page is
   skipped. Pass `--include-with-pages` to re-check them too. Every write is merged into
   the committed file in a single write, through a temp file and a rename. Only the rows the run considered are replaced.
   A row that needed a search it didn't get keeps its earlier entry.

   **Search budget** (`netlify/lib/discovery-search-budget.mjs`):
   - **Monthly limit:** 3,000 Tavily searches per calendar month (UTC), the account's
     allowance. `TAVILY_MONTHLY_BUDGET` (a whole number from 1 to 10,000) overrides it;
     any other value falls back to 3,000. The count is
     kept in Netlify Blobs, in store `discovery-search-budget` under key
     `searches/<YYYY-MM>.json`. A new month uses a new key, so it starts at 0.
   - **Before every call:** each search reserves a slot first, with a conditional
     write, so two runs at once can't overspend. A cached search costs nothing. A
     search request is sent once and never retried.
   - **Per-run cap:** `--max-searches N` defaults to 100, and a run never goes past
     what is left of the month. `--no-search` or `--max-searches 0` turns searching off.
   - **When the budget runs out:** once the budget or cap is hit, or Tavily refuses
     (401, 403, 429, 432 or 433), no further request is sent. The run finishes
     normally.
   - **If the counter can't be reached:** without `NETLIFY_SITE_ID` and
     `NETLIFY_AUTH_TOKEN`, or if Blobs can't be read or written, searching is off.
   - **Raising or resetting it:**
     - Set `TAVILY_MONTHLY_BUDGET` to raise or lower the limit (offline runs and the
       site's functions each read it from their own environment).
     - `node scripts/discovery-search-budget.mjs` shows this month's count.
     - `--reset --month YYYY-MM --yes` clears a month's count.
     - `--set-used N --month YYYY-MM --yes` sets the count, for example to match
       Tavily's own figure.
   - **Opening line:** every run logs, first, how many searches are left this month,
     whether `TAVILY_API_KEY` is present, and whether the run goes ahead.

   **Scheduled run** (`netlify/functions/discover-campaign-sites-cron.mts`, every 6 hours
   at 00:00, 06:00, 12:00 and 18:00 UTC): keeps the job going until the month's budget is
   used, then picks up again on the 1st, when the month's counter starts at 0.
   - When nothing is left this month it logs `budget exhausted, skipping` and stops
     without calling Tavily. Otherwise it starts the background function
     `discover-campaign-sites-run`, which runs this same job logic
     (`netlify/lib/campaign-site-discovery-run.mjs`) on the next 150 people with no
     page. It may send up to 100 searches, or what is left of the month if that is less.
   - People a scheduled run has finished checking are recorded and skipped next time.
     Anyone deferred by the cap, the budget, a Tavily refusal or the 12-minute time
     limit is not recorded, so a later run picks them up.
     `DISCOVERY_CRON_INCLUDE_WITH_PAGES=1` brings people who already have a page back in.
   - Results go to Netlify Blobs (store `discovery-results`, key `campaign-sites.json`),
     merged the same way and replaced in one conditional write. The build step
     `scripts/fold-campaign-site-discovery.mjs` folds them into
     `db/raw-ingest-discovered-2026-11.json` and the `ftm-data.js` FEC money block before
     the site is bundled, so new pages reach the rotation on the next deploy. The fold
     only adds or refreshes entries and never removes one. If Blobs can't be read, the
     committed files are used unchanged.
   - Successful searches are kept in the Blobs store `discovery-search-cache`, shared with
     offline runs, so a search is never paid for twice.

   Every candidate page is fetched and checked against `netlify/lib/raw-ingest-discovery.mjs`.
   It must name the politician in full and mention their office and state. It must not be
   parked or a housekeeping page. It must not be a social, reference, government or
   legislature host, a shared platform (party sites, ActBlue, goodparty, podcast hosts),
   a news outlet (by host or by its own NewsArticle markup), an election guide or
   endorsement list, or a debate or forum. Its title must not name another politician. A
   site that only search found must also present itself as a campaign or name their
   office, so a business or namesake's page is refused.

   YouTube counts only as the politician's own channel: its ID is read from the channel
   page and the channel must be named for them. Interviews on other channels are refused.
   A person whose name another politician shares is skipped. A URL or own-site host found
   for two people is dropped. Two different "own" sites for one person are refused unless
   their FEC filing or Open States record settles which is theirs.

   Each person gets at most two own-site pages (home page, then issues page) and at most
   three URLs, in this order: own site, channel, interview. Each URL is recorded with its
   source type, `found_by` and `accepted_because`; counts and a sample of refusals are
   kept for review. On roster build the engine re-checks name conflicts, rows and hosts
   already taken, retired URLs and uniqueness. Pages carry `resolved_by: "discovered"`.
   Set `PDX_RAW_INGEST_NO_DISCOVERED=1` to build without this step. Re-run the job to
   refresh: fetches and searches are cached in the OS temp directory, and `--fresh`
   clears the cache.

Nothing is fetched or guessed. A row with no clean match keeps no pages and is still
skipped. Tier-1 and tier-2 rows, and rows that already have pages, are never touched.
Resolved pages carry `resolved_by`. Each rotation run logs
`raw-ingest: url resolution — …`. Set `PDX_RAW_INGEST_NO_RESOLVE=1` to build the
roster without this step.

This page covers the **fresh evidence pass** (`netlify/lib/raw-ingest-fresh.mjs`).
That pass stopped the cycle from re-reading the same homepages and press indexes and
logging "0 new items" on every run.

## Source types pulled

| Class | What it is | Where the URL comes from |
| --- | --- | --- |
| *(existing)* | Configured topic pages, official patterns, discovery patterns, known homepages | `raw-ingest-core.mjs`, `raw-ingest-expansion.mjs` |
| `congress_member`, `statewide_official`, `campaign_issues`, `state_legislature` | Cited press releases, issue sections and member pages | `raw-ingest-source-types.mjs` (each URL is cited on the site) |
| `youtube` | Official / campaign channels (mention items only) | `raw-ingest-social.mjs` |
| **`fresh_statement`** | Statement, remarks, speech, op-ed or testimony | Linked from the politician's own newsroom, issues index or homepage |
| **`fresh_press_release`** | Press release (`…/press-releases/<slug>`, `…/news/<slug>`, `DocumentID=`) | Same |
| **`fresh_issue_page`** | Campaign or official issue / priority page (`…/issues/<slug>`, `…/priorities/<slug>`, `…/platform/…`) | Same |

The three fresh classes follow these rules:

- **Only links found on the politician's own pages.** No URL is guessed or built from
  a pattern. Links must be on the same host as the page they were found on.
- **Pages that are not harvested:**
  - hosts shared by two roster politicians (for example `whitehouse.gov`, used by
    both Trump and Vance), because the links cannot be told apart;
  - state legislature and Congress.gov pages, which link to other members;
  - YouTube.
- **Links that are skipped:** navigation, pagination, tag and category pages,
  contact and donate pages, assets (PDF, images), off-host links, and index pages
  without a slug.
- **Ranking**, from likeliest to carry clear position language to least:
  1. statements;
  2. issue pages;
  3. press releases.

  Policy words in the link (introduces, bill, act, opposes, calls for …) raise the
  rank. Ceremonial items (congratulates, honors, grants, tours …) are pushed below
  zero and dropped. A link that names a topic the politician has thin or no Locker
  coverage on gets a bonus. Ties keep page order, which is newest first on a
  newsroom.
- Source types read `official …` (on `.gov` or official pages) or `campaign …`, so
  the Locker's campaign/official provenance rule (W3) applies unchanged.

## Discovery: frontier and seen ledger

Two small documents in the `raw-ingest-rotation` store hold the state:

- `frontier.json` holds harvested candidate pages per politician, best first, up to
  30 per politician. A candidate with an issue key the scorer has no rules for is
  dropped when the document is read.
- `seen.json` records every URL fetched successfully and when, keeping the 6,000
  most recent. A seen URL is never offered as fresh again.

Each run works like this:

1. **Harvest.** Discovery reads the links on every stable official-pattern page it
   checks, and the pull reads the links on every page it fetches. New candidates go
   into the frontier.
2. **Add.** For each planned politician, up to `FRESH_PER_POLITICIAN` (2)
   unfetched frontier pages join the pull list. If a harvest in step 1 found pages,
   they can join the same run.
3. **Caps stay the same:** 8 politicians, 6 sources each, 36 per run.
   - A fresh page takes a free slot.
   - If the politician is at the cap, the fresh page takes the slot of a page the
     seen ledger shows was already read. Index-like pages, official patterns and
     the ground-truth page are never displaced, because they feed the harvest.
4. **Mark seen.** After the pull, every fetched URL is marked seen and removed from
   the frontier.

Log lines:

- `discovery: HARVEST …`
- `discovery: NEW … (… · fresh, linked from …)`
- `discovery: DISPLACED …`
- `discovery: fresh pages — …`
- `discovery: N new URL(s) this run in total`
- `raw-ingest: fresh evidence — …`

The report carries `fresh: { added, displaced, harvested, frontier, seen, targeted }`.

To reset the pass, delete `frontier.json` and `seen.json` from the rotation store.
The next run starts from an empty frontier and re-harvests.

## Topic selection rule

A page's raw record is still filed under its configured topic, which is its key in
the raw store. What changes is the topic it is **scored** under:

1. **Pages cited for a topic keep it.** This covers issue pages, the
   `raw-ingest-source-types.mjs` entries and the ground-truth page.
2. **Default-topic pages are retargeted.** These are homepages, indexes, newsrooms,
   `official-*` / `discovered-*` / `known-homepage` / `fresh-*` sources: anything
   that was filed under a topic, mostly `cost_living`, only because it needed one.
   For these pages, each topic the scorer has rules for gets a signal score:
   - title / h1 mentions ×4 (capped at 2);
   - a URL-slug mention ×3;
   - body sentences mentioning the topic ×1 (capped at 10, from the first 600
     sentences);
   - `cost_living` counts at half weight, because its vocabulary ("pay", "tax",
     "prices") appears on almost any page.
3. **Coverage bonus.** +1.5 when the politician has no strong or weak Locker items
   on the topic, and +0.75 when coverage is thin (below the baseline of 1 strong or
   3 weak).
4. **When a page moves.** It moves only when the best topic has a signal of at
   least 3 *and* leads the filed topic by at least 3 after the bonus. Otherwise it
   keeps its filed topic. A page with no signal at all is never moved onto a thin
   topic.
5. **Harvested links** are filed, before they are fetched, under the topic their
   link text and slug signal, using the same bonus. With no signal they keep the
   topic of the page they were found on.

Only issue keys present in `TOPIC_RULES` (and never no-pole keys) can be chosen, so
the pass can never put an unknown key into the Locker. Cross-topic scoring is
unchanged: every page is still scored against every key after targeting. A move is
logged as `stance-score: TARGET pid|from → topic — reason`.

## Promotion of new evidence

The run already recomputes stated positions for every politician it wrote for or
planned. In addition:

- **Thin-topic writes go first.** A Locker write that is **strong**, or **weak at
  confidence ≥ 0.5** (`PROMOTE_THIN_WEAK_MIN`), on a politician + issue that was
  thin or empty before the run puts that politician at the front of the recompute.
  That politician is never deferred by the run budget. The run logs
  `stated-positions: new evidence on thin topic(s) — …` and sets
  `report.stated_positions.priority`.
- **Rows that are never written** (neither upserted nor withdrawn):
  - curated rows (any `provenance` other than `pipeline`). The production adapter
    also guards its upsert (`setWhere provenance = 'pipeline'`) and its withdraw by
    provenance;
  - active pipeline rows whose evidence includes a Locker item an editor marked
    `reviewed` in `db/evidence-locker-review.json`.

  Held rows are logged as `stated-positions: pid — N row(s) left as they are: …`.
  The one-time backfill follows the same rule.

## Topics no key covers (the "no good key" signal)

The scorer can only read a topic that already has a key and a word list, so a page
about a topic with no key used to be invisible. While it scores a page, the crawler
now also looks for sentences where the politician takes a position in their own voice
("I support / oppose / fight to end …") on something no key's words touch, and logs
one line per suggestion:

    stance-score: unplaced {"politician_id": …, "url": …, "suggested_key": …, "family": …, "parent": …, …}

It is **log-only**: it never feeds the scorer, a candidate, the Evidence Locker, a stance
store or promotion, and it cannot change a score (`scripts/test-unplaced-topic.mjs`
proves the scorer's output is identical with it on). The suggestions blob folds the
lines into one entry per suggested key (pages, people, 3 example URLs) and
`/admin` → Generator suggestions → **New keys** ranks them. When a key is justified,
and how to add one, is in [`ISSUE_KEYS.md`](../ISSUE_KEYS.md).

## Safety rules (unchanged)

- Unknown issue keys are refused. Targeting and the frontier only carry scored keys.
- Proposed and rejected measure-issue mappings are never public. This pass does not
  touch them.
- An existing strong Locker item is never replaced. A weak or mention item is
  replaced only by a stronger read of the same page. Identical or weaker reads log
  `EXISTS … left unchanged`.
- Review flags (W5) and cross-topic conflicts (W6) are honoured as before.

## Tests and migrations

- `node scripts/test-raw-ingest-fresh.mjs` covers the pass: thin coverage leads to a
  new item and a stated-position change, discovery adds at least 1 URL, strong items
  are left unchanged, curated and reviewed rows are held, and targeting, source
  types, caps, shared hosts and unknown keys are handled.
- `node scripts/test-raw-ingest-resolve.mjs` covers official URL resolution, and
  `node scripts/test-raw-ingest-legislature.mjs` covers the state legislature directory step.
- `node scripts/test-raw-ingest-legislature-states.mjs` covers the directories beyond Utah.
- `node scripts/test-raw-ingest-legislature-states-ca.mjs` covers the California Senate directory.
- `node scripts/test-raw-ingest-direct-sources.mjs` covers own sites and directly tied sources (step 4).
- `node scripts/test-raw-ingest-discovery.mjs` covers discovered sources (step 5) and checks the cron never runs discovery.
- `node scripts/test-raw-ingest-board-holders.mjs` covers the board-seat holders on the
  rotation roster.
- `scripts/test-raw-ingest.mjs`, `test-stated-positions.mjs` and
  `test-stated-positions-backfill.mjs` cover the earlier behaviour.
- **No migration.** The frontier and seen ledger are Blobs documents, and
  `pdx_stated_positions` already has the `provenance` column.
