// GET /api/person-coverage?pid=<roster id> — PUBLIC. The Phase 5 sections of a
// person file, in one read:
//   committees      db/person-committees.json (scripts/gen-committees.mjs, from
//                   the House Clerk and Senate membership files)
//   cosponsorships  db/cosponsorships.json (scripts/gen-cosponsorships.mjs, from
//                   Congress.gov) — separate from "Bills sponsored"
//   funding         db/person-funding.json (scripts/gen-funding.mjs, FEC bulk
//                   files) — separate from the AIPAC chip, which is unchanged
//   fec             the scheduled OpenFEC engine's one record for this person
//                   (pdx_fec_money, netlify/functions/fec-engine-cron.mts):
//                   totals, topCommittees, outside, proIsrael, spending,
//                   coverageEnd, asOf. Null when the engine holds none, or when
//                   the database cannot be read.
//   aipacFec        AIPAC PAC (C00797670) and United Democracy Project
//                   (C00799031), straight from their FEC filings, matched to this
//                   person by FEC candidate id only: gifts and support / oppose
//                   spending as filed, per cycle, with FEC links and an as-of
//                   time (netlify/functions/aipac-fec-cron.mts, Blobs store
//                   aipac-fec). Null when the job holds nothing for this person.
//   trades          the scheduled STOCK Act job's one record for this person
//                   (pdx_ptr_trades, netlify/functions/ptr-trades-cron.mts):
//                   PTR trades since Jan 1, 2025, newest first, ranges as
//                   printed. Null until the job has checked the person, or
//                   when the database cannot be read.
//   lobbying        the scheduled LDA job's one record for this person
//                   (pdx_lda_lobbying, netlify/functions/lda-lobbying-cron.mts):
//                   current-cycle LD-2 reports whose lobbyists list a covered
//                   position naming this office, top clients and issues. Null
//                   until the job has read the person, or when the database
//                   cannot be read.
//   attendance      counted from this person's PUBLISHED roll calls only
//                   (publishedForPolitician → attendanceFrom), not an official score
// Committees and co-sponsorships come from the copy the Phase 7 scheduled
// pulls published (congress-sync-live.mjs) when it is at least as new as the
// committed file, else from the committed file.
// A section the data does not cover is null, and the person file draws nothing
// for it.
//
// GET /api/person-coverage?pid=<roster id>&fields=money — the MONEY SLICE only:
// { pid, fields: "money", funding, fec, aipacFec, trades, lobbying }, each with its own
// asOf, exactly as the full read serves them. It skips the committees,
// co-sponsorship and attendance reads (the published-roll-call query is the
// slow part, and co-sponsorships are 20–140 KB per member), so the money chips
// and the /money grid pay ~2–6 KB instead of 50–160 KB. Same cache headers.
// Any other `fields` value is ignored and the full read is served. A database failure leaves attendance null and serves the rest.
//
// GET /api/bill-cosponsors?bill=<sitting>|<number> — PUBLIC. The roster members
// Congress.gov lists as co-sponsors of one bill, for the bill page.
import type { Config } from "@netlify/functions";
import committeesFile from "../../db/person-committees.json" with { type: "json" };
import cosponsorFile from "../../db/cosponsorships.json" with { type: "json" };
import fundingFile from "../../db/person-funding.json" with { type: "json" };
import { publishDeps } from "../lib/vote-actions-db.js";
import { publishedForPolitician, attendanceFrom } from "../lib/vote-actions-publish.js";
import { committeesFor, cosponsorshipsFor, fundingFor, billCosponsorsFor } from "../lib/coverage-pages.js";
import { getStore } from "@netlify/blobs";
import { liveFile } from "../lib/congress-sync-live.mjs";
import { fecRecordFor } from "../lib/fec-engine-db.js";
import { ptrRecordFor } from "../lib/ptr-db.js";
import { ldaRecordFor } from "../lib/lda-db.js";
import { AIPAC_FEC_STORE, readRecord, servedFor } from "../lib/aipac-fec-core.mjs";
import { limitPublicRead } from "../lib/rate-limit.js";
import { publicCdnHeaders } from "../lib/public-cdn-cache.mjs";

const storeFor = (name: string) => getStore(name);
const committeesNow = liveFile("db/person-committees.json", committeesFile, { storeFor });
const cosponsorsNow = liveFile("db/cosponsorships.json", cosponsorFile, { storeFor });

// The AIPAC / UDP record is one small blob, read at most every 5 minutes.
let aipacFecCache: { at: number; record: any } | null = null;
async function aipacFecRecord() {
  if (aipacFecCache && Date.now() - aipacFecCache.at < 300_000) return aipacFecCache.record;
  const record = await readRecord(getStore(AIPAC_FEC_STORE));
  aipacFecCache = { at: Date.now(), record };
  return record;
}
async function aipacFecFor(pid: string) {
  try { return servedFor(await aipacFecRecord(), pid); }
  catch (e: any) { console.log(`person-coverage: aipac-fec record unavailable (${e?.message || e})`); return null; }
}

const json = (status: number, body: unknown, cache = "public, max-age=300") =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...publicCdnHeaders({ status, body, cacheControl: cache, varyQuery: true }) } });

export default async (req: Request): Promise<Response> => {
  const limited = await limitPublicRead(req);
  if (limited) return limited;
  const url = new URL(req.url);
  if (url.pathname === "/api/bill-cosponsors") {
    const key = String(url.searchParams.get("bill") || "").trim();
    if (!/^\d{1,3}\|[A-Za-z.]{1,12} \d{1,6}$/.test(key)) return json(400, { error: "bill required (<congress>|<citation>)" }, "no-store");
    return json(200, billCosponsorsFor(key, await cosponsorsNow()) || { key, cosponsors: null });
  }
  const pid = String(url.searchParams.get("pid") || "").trim();
  if (!/^[a-z0-9_]{1,80}$/.test(pid)) return json(400, { error: "pid required" }, "no-store");
  if (url.searchParams.get("fields") === "money") return json(200, await moneyFor(pid));
  let attendance: any = null;
  try {
    const a = attendanceFrom(await publishedForPolitician(pid, publishDeps));
    attendance = a.rolls ? a : null;
  } catch (e: any) {
    console.log(`person-coverage: attendance unavailable (${e?.message || e})`);
  }
  let fec: any = null;
  try {
    fec = await fecRecordFor(pid);
  } catch (e: any) {
    console.log(`person-coverage: fec record unavailable (${e?.message || e})`);
  }
  let trades: any = null;
  try {
    trades = await ptrRecordFor(pid);
  } catch (e: any) {
    console.log(`person-coverage: trades record unavailable (${e?.message || e})`);
  }
  let lobbying: any = null;
  try {
    lobbying = await ldaRecordFor(pid);
  } catch (e: any) {
    console.log(`person-coverage: lobbying record unavailable (${e?.message || e})`);
  }
  const aipacFec = await aipacFecFor(pid);
  return json(200, {
    pid,
    committees: committeesFor(pid, await committeesNow()),
    cosponsorships: cosponsorshipsFor(pid, await cosponsorsNow()),
    funding: fundingFor(pid, fundingFile),
    fec,
    aipacFec,
    trades,
    lobbying,
    attendance,
  });
};

// The four money sections, read in parallel. Each failure is logged and leaves
// that section null, the same rule the full read applies.
async function moneyFor(pid: string) {
  const safe = async (label: string, f: () => Promise<any>) => {
    try { return await f(); } catch (e: any) { console.log(`person-coverage: ${label} record unavailable (${e?.message || e})`); return null; }
  };
  const [fec, aipacFec, trades, lobbying] = await Promise.all([
    safe("fec", () => fecRecordFor(pid)),
    aipacFecFor(pid),
    safe("trades", () => ptrRecordFor(pid)),
    safe("lobbying", () => ldaRecordFor(pid)),
  ]);
  return { pid, fields: "money", funding: fundingFor(pid, fundingFile), fec, aipacFec, trades, lobbying };
}

export const config: Config = {
  path: ["/api/person-coverage", "/api/bill-cosponsors"],
  method: ["GET"],
};
