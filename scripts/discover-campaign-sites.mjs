#!/usr/bin/env node
// discover-campaign-sites.mjs — the campaign-site discovery job under its
// plain name. Same flags, same behaviour: it runs
// scripts/discover-raw-ingest-sources-2026-11.mjs (see that file's header).
// The scheduled version is netlify/functions/discover-campaign-sites-cron.mts.
//
//   node scripts/discover-campaign-sites.mjs [--max-searches N] [--only pid,…] …
import "./discover-raw-ingest-sources-2026-11.mjs";
