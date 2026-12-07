// ─────────────────────────────────────────────────────────────────────────────
// congress-sync-core.mjs — the three scheduled pulls (Phase 7)
// ─────────────────────────────────────────────────────────────────────────────
// Three jobs, each run by its own scheduled function:
//
//   bill-record      netlify/functions/congress-sync-bill-record.mts
//                    Congress.gov → db/bill-record.json (federal entries; the
//                    Utah entries are carried over from the committed file)
//   cosponsorships   netlify/functions/congress-sync-cosponsorships.mts
//                    Congress.gov → db/cosponsorship-source.json, and its
//                    derived db/cosponsorships.json
//   committees       netlify/functions/congress-sync-committees.mts
//                    the House Clerk's MemberData.xml + the Senate LIS
//                    cvc_member_data.xml (the files gen-committees.mjs reads;
//                    Congress.gov publishes no member→committee list) →
//                    db/committee-source.json and db/person-committees.json
//
// WHY BLOBS AND NOT db/. A deployed function has no checkout of the repo and
// cannot commit, so a job cannot rewrite a committed file. Each job writes the
// file it would have written, byte for byte as the generator writes it, to the
// "congress-sync" Netlify Blobs store under files/<repo path>. Then:
//   · /api/person-coverage, /api/bill-cosponsors and /committee/<code> read the
//     live derived files (congress-sync-live.mjs) and fall back to the
//     committed ones;
//   · scripts/sync-congress-snapshots.mjs copies the source files into db/ and
//     reruns the generators, so a commit brings the bill pages and the sitemap
//     up to date.
//
// A PASS, IN SLICES. A scheduled function gets 30 seconds; the co-sponsor pull
// is ~550 members and the bill record ~200 measures, several reads each. So a
// job runs as a daily PASS worked off over several invocations inside its
// window: each invocation reads as many units as fit in its budget, saves what
// it read as one staged part (stage/<job>/…) named by a small checkpoint
// manifest at state/<job> (staging only — nothing a reader sees), and the
// invocation that reads the last unit builds the files, checks them and
// publishes them (or, when it is already late in its budget, leaves that to
// the next invocation). Then the pass is done for the UTC day, and later invocations
// that day only log that it is current.
//
// WRITE NOTHING ON FAILURE. Any API error, a non-JSON answer, an answer
// missing the list it should carry, a record that disappeared, or a short read
// fails the PASS: the staged reads are dropped, nothing under files/ changes,
// the invocation logs FAIL and returns 502. The next invocation starts a fresh
// pass. A unit cut off by the time budget is not a failure — it is read again
// by the next slice.
//
// ONE SLOW MEMBER IS NOT A FAILED PASS (cosponsorships). A request that times
// out after its retries does not drop the pass: the member is skipped, logged
// (SKIP) and left unread, the slice carries on with the next member, and a
// later slice reads it again. After `timeoutAttempts` timeouts in one pass the
// member's rows are carried over from the committed db/cosponsorship-source.json
// so the pass can still finish; the published summary names how many were.
// Every other error (HTTP 4xx/5xx, a bad answer) still fails the pass.
//
// THE LAST FINISHED PASS. state/<job> is the pass in progress; last/<job> is
// the record of the most recent pass that published, written alongside the
// files. scripts/sync-congress-snapshots.mjs reads last/<job>, so a finished
// file can be copied even after the next pass has started (or failed).
//
// IDEMPOTENT. A pass reads everything again from the source; its files are
// rendered deterministically (sorted keys, the generators' own renderers), so
// two passes over unchanged data publish identical bytes. Re-running a done
// pass is a no-op.
// ─────────────────────────────────────────────────────────────────────────────
import { parseHouse, parseSenate, sourceFrom, derive as deriveCommittees, render as renderCommittees, HOUSE_URL, SENATE_URL } from "../../scripts/gen-committees.mjs";
import { rowOf, derive as deriveCosponsorships } from "../../scripts/gen-cosponsorships.mjs";
import { federalReader, isFederalTarget, isUtahKey, renderBillRecord } from "./bill-record-federal.mjs";

export const STORE_NAME = "congress-sync";
export const API = "https://api.congress.gov/v3";
export const JOBS = ["bill-record", "cosponsorships", "committees"];

// Schedules, UTC. Each job has its own hour so the two Congress.gov pulls never
// share the key's hourly allowance, and all three finish before the 07:00
// voting-record ingest and the 09:17 generator-freshness run. The bill
// record's every-5-minutes window gives a pass 12 invocations (it was 6 when
// the pass was ~200 measures; at ~465 a pass no longer fit in 6); the co-sponsor
// pull (~540 members, plus a slice to build and publish when the last read
// lands late) gets every 8 minutes, 06:00–06:56, so 8. A done pass makes the
// rest a few-millisecond no-op. 21 invocations a day for the three.
export const SCHEDULES = {
  committees: "40 4 * * *",
  "bill-record": "*/5 5 * * *",
  cosponsorships: "*/8 6 * * *",
};

// The key the Congress.gov jobs read. Netlify carries it as
// CONGRESS_GOV_API_KEY (the name the CLI generators and the voting-record
// ingest already use); CONGRESS_API_KEY is accepted as an alias.
export const apiKey = (env = process.env) => String(env.CONGRESS_GOV_API_KEY || env.CONGRESS_API_KEY || "").trim();

export const fileKey = (repoPath) => `files/${repoPath}`;
export const stateKey = (job) => `state/${job}`;
export const lastKey = (job) => `last/${job}`;
// One slice's staged reads (see runSlice: THE CHECKPOINT).
export const partKey = (job, passId, slice) => `stage/${job}/${passId}/${slice}`;

// A unit cut off by the slice budget: read again next slice, not a failure.
export class Deferred extends Error { constructor(m) { super(m); this.name = "Deferred"; } }
// A request that timed out after its retries (as opposed to an HTTP or answer error).
export class TimedOut extends Error { constructor(m) { super(m); this.name = "TimedOut"; } }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const redact = (s) => String(s).replace(/api_key=[^&\s]+/g, "api_key=…");

// ── HTTP, deadline-aware ────────────────────────────────────────────────────
// get(url) → parsed JSON | null (404). Throws on any other non-2xx after
// retrying 429/5xx, on a non-JSON body, and on a timeout. Throws Deferred when
// the slice's hard deadline would be passed.
export function httpClient({ fetch: f = globalThis.fetch, now = Date.now, deadline, perRequestMs = 8000, retries = 2, text = false, headers = {} }) {
  return async function get(url) {
    for (let attempt = 0; ; attempt++) {
      const left = deadline - now();
      if (left < 1500) throw new Deferred("slice budget spent");
      let res;
      try {
        res = await f(url, { headers: { accept: text ? "application/xml,text/xml,*/*" : "application/json", ...headers }, signal: AbortSignal.timeout(Math.min(perRequestMs, left - 500)) });
      } catch (e) {
        if (deadline - now() < 1500) throw new Deferred("slice budget spent");
        if (attempt < retries) { await sleep(800 * (attempt + 1)); continue; }
        if (e?.name === "TimeoutError") throw new TimedOut(`${redact(url)}: timed out`);
        throw new Error(`${redact(url)}: network error`);
      }
      if (res.status === 404) return null;
      if ((res.status === 429 || res.status >= 500) && attempt < retries) { await sleep(1000 * (attempt + 1)); continue; }
      if (!res.ok) throw new Error(`${redact(url)}: HTTP ${res.status}`);
      // The request's timeout signal also covers reading the body. A body cut
      // off by it is the same slow read as a request that timed out: retry,
      // then TimedOut (so a cosponsorship pass skips the member instead of
      // failing outright, which the raw TimeoutError used to do).
      let body;
      try { body = await res.text(); }
      catch (e) {
        if (deadline - now() < 1500) throw new Deferred("slice budget spent");
        if (attempt < retries) { await sleep(800 * (attempt + 1)); continue; }
        if (e?.name === "TimeoutError" || e?.name === "AbortError") throw new TimedOut(`${redact(url)}: timed out`);
        throw new Error(`${redact(url)}: network error`);
      }
      if (text) return body;
      try { return JSON.parse(body); } catch { throw new Error(`${redact(url)}: answer is not JSON`); }
    }
  };
}

// api.congress.gov/v3 `path` (+ `&offset=…`) → JSON | null.
export function congressGet(get, key) {
  return (p, _cacheName, extra = "") => get(`${API}/${p}?format=json&limit=250${extra || ""}&api_key=${encodeURIComponent(key)}`);
}

// ── The bridge every coverage table uses ────────────────────────────────────
// bioguide → roster id, from db/vr-member-map.json, kept only where the roster
// id is a roster record. The roster here is db/share-index.json's people
// (gen-share-index.mjs writes one entry per cmp-data.js record), so the
// deployed function need not evaluate cmp-data.js; test-congress-sync.mjs
// checks that this equals coverage-core.mjs's bioguideMap.
export function bioguideMapFrom(memberMap, shareIndex) {
  const roster = shareIndex?.people || {};
  const out = new Map();
  for (const [bg, pid] of Object.entries(memberMap?.map || {})) {
    if (/^[A-Z]\d{6}$/.test(bg) && Object.prototype.hasOwnProperty.call(roster, pid)) out.set(bg, pid);
  }
  return out;
}

// ── Job definitions ─────────────────────────────────────────────────────────
// Each job: needsKey; units(inputs) → string[]; read(unit, ctx) → JSON-able;
// build(results, inputs, today) → { files: { repoPath: text }, summary }.
// build throws when the result is not something the generators can read.

// One member's co-sponsored measures in `congress`, as gen-cosponsorships.mjs
// --fetch reads them, but strict: an answer without the list is an error.
export async function memberCosponsored(cg, bg, congress) {
  const out = [];
  for (let offset = 0; offset < 20000; offset += 250) {
    const j = await cg(`member/${bg}/cosponsored-legislation`, "", `&offset=${offset}`);
    if (j === null) return out; // the member has no list
    if (!j || !Array.isArray(j.cosponsoredLegislation)) throw new Error(`member ${bg}: answer has no cosponsoredLegislation list`);
    const list = j.cosponsoredLegislation;
    let here = 0;
    for (const x of list) { const r = rowOf(x, congress); if (r) { out.push(r); here++; } }
    const newer = list.some((x) => Number(x.congress) > congress);
    if (list.length < 250 || (!here && !newer)) break;
  }
  return out;
}

const pretty = (o) => JSON.stringify(o, null, 1) + "\n";
const line = (o) => JSON.stringify(o) + "\n";
const ord = (n) => { const s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };

export const JOB_DEFS = {
  // Inputs: { billDocs, billRecord }  (db/bill-docs.json, db/bill-record.json)
  "bill-record": {
    needsKey: true,
    // ~465 measures × 3 reads (the bill, its co-sponsors, its actions). Eight
    // readers over twelve 5-minute slices (05:00–05:55 UTC) is ~1,400 requests
    // in the hour, well inside Congress.gov's 5,000 an hour per key.
    concurrency: 8,
    // One measure that errors (an HTTP error or a bad answer) no longer drops
    // the whole pass: it is read again by the next slices, and after this many
    // failed reads the committed record is kept (build keeps every committed
    // record anyway). More than maxCarried of them still fails the pass, so a
    // key or API outage is a FAIL, not a quiet copy of the committed file.
    errorAttempts: 3,
    timeoutAttempts: 3,
    maxCarried: (units) => Math.max(10, Math.ceil(units * 0.05)),
    carryOver(unit, inputs) {
      return inputs?.billRecord?.records?.[unit] || null;
    },
    // A bill file published from its ground-truth ledger (`ld`, db/bill-standard/) is not an official-record pull target:
    // the ledger is its record, so the pass does not fetch it.
    units: ({ billDocs }) => Object.entries(billDocs?.docs || {}).filter(([, d]) => !(d && d.ld)).map(([k]) => k)
      .filter((k) => { const [s, ...n] = k.split("|"); return isFederalTarget(s, n.join("|")); })
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
    async read(unit, { cg }) {
      const [sitting, ...rest] = unit.split("|");
      return federalReader(cg, { strict: true })({ sitting, number: rest.join("|") });
    },
    build(results, { billRecord }, today) {
      const prior = billRecord?.records || {};
      if (!Object.keys(prior).length) throw new Error("the committed db/bill-record.json has no records to build on");
      // NEVER FEWER RECORDS. The published file starts from every committed
      // record (Utah entries, which come from le.utah.gov and this job does not
      // read, and any federal measure this pass did not read) and lays the
      // fresh reads over it, keyed by measure. A measure the committed file has
      // a record for keeps it when Congress.gov returns none.
      const records = { ...prior };
      let kept = 0;
      for (const [k, r] of Object.entries(results)) {
        if (r) records[k] = r;
        else if (prior[k]) kept++;
      }
      for (const [k, r] of Object.entries(records)) {
        if (!r || typeof r.src !== "string" || !Array.isArray(r.sp) || !Array.isArray(r.a)) throw new Error(`record ${k} is not in the bill-record shape`);
      }
      const fresh = Object.keys(results).filter((k) => results[k]).length;
      const added = Object.keys(records).length - Object.keys(prior).length;
      return { files: { "db/bill-record.json": renderBillRecord(records, today) }, summary: `${fresh} federal records (+${added} new), ${Object.keys(records).length - fresh} more kept from the committed file${kept ? ` (${kept} Congress.gov returned no record for)` : ""}` };
    },
  },

  // Inputs: { memberMap, shareIndex, billDocs, cosponsorshipSource }
  cosponsorships: {
    needsKey: true,
    concurrency: 8,
    // A member whose read times out is skipped and retried by a later slice;
    // after this many timeouts in one pass, its committed rows are carried over.
    timeoutAttempts: 3,
    carryOver(unit, inputs) {
      const src = inputs?.cosponsorshipSource || {};
      return (src.members?.[unit] || []).filter((k) => src.bills?.[k]).map((k) => [k, src.bills[k]]);
    },
    units: ({ memberMap, shareIndex }) => [...bioguideMapFrom(memberMap, shareIndex).keys()].sort(),
    // A staged part stores each bill's record once, not once per co-sponsor;
    // a row whose record differs from the stored one is kept whole. unpack
    // returns exactly the rows read, so build sees what it always saw.
    pack(results) {
      const b = {};
      const m = {};
      for (const [bg, rows] of Object.entries(results)) {
        m[bg] = (rows || []).map(([k, rec]) => {
          const j = JSON.stringify(rec);
          if (!Object.prototype.hasOwnProperty.call(b, k)) { b[k] = rec; return k; }
          return JSON.stringify(b[k]) === j ? k : [k, rec];
        });
      }
      return { b, m };
    },
    unpack({ b = {}, m = {} } = {}) {
      return Object.fromEntries(Object.entries(m).map(([bg, rows]) => [bg, rows.map((x) => (Array.isArray(x) ? x : [x, b[x]]))]));
    },
    async read(unit, { cg, inputs }) {
      return memberCosponsored(cg, unit, congressOf(inputs));
    },
    build(results, inputs, today) {
      const congress = congressOf(inputs);
      const bgs = Object.keys(results);
      const bills = {};
      const members = {};
      for (const bg of bgs.sort()) {
        const rows = results[bg] || [];
        if (!rows.length) continue;
        members[bg] = [...new Set(rows.map((r) => r[0]))].sort();
        for (const [k, rec] of rows) if (!bills[k]) bills[k] = rec;
      }
      // The committed file has rows for ~535 members; a pass that finds a
      // fraction of that is a broken read, not a quiet Congress.
      const before = Object.keys(inputs.cosponsorshipSource?.members || {}).length;
      if (Object.keys(members).length < Math.max(1, Math.floor(before * 0.8))) throw new Error(`short read: ${Object.keys(members).length} members with co-sponsorships (committed file has ${before})`);
      const source = sortKeys({
        _comment: `WRITTEN by scripts/gen-cosponsorships.mjs --fetch from Congress.gov (GET /v3/member/<bioguide>/cosponsored-legislation) — do not edit by hand. The ${ord(congress)} Congress only. bills: "<congress>|<citation>" → [title, date introduced, policy area, Congress.gov page], all as Congress.gov lists them; members: bioguide id → the bills that member co-sponsored.`,
        congress, fetchedOn: today, source: "https://api.congress.gov/v3/member/{bioguideId}/cosponsored-legislation",
        bills, members,
      });
      const bgMap = bioguideMapFrom(inputs.memberMap, inputs.shareIndex);
      // A ledger-published bill file (`ld`) is not linked from person files' lists.
      const pages = new Set(Object.entries(inputs.billDocs?.docs || {}).filter(([, d]) => !(d && d.ld)).map(([k]) => k));
      const names = {};
      for (const [pid, v] of Object.entries(inputs.shareIndex?.people || {})) if (v && v.n) names[pid] = v.n;
      const out = deriveCosponsorships(source, bgMap, { pages, names });
      return {
        files: { "db/cosponsorship-source.json": line(source), "db/cosponsorships.json": line(out) },
        summary: `${Object.keys(out.people).length} roster members, ${out.bills.length} co-sponsored measures`,
      };
    },
  },

  // Inputs: { memberMap, shareIndex }
  committees: {
    needsKey: false,
    concurrency: 2,
    units: () => ["house", "senate"],
    async read(unit, { getText }) {
      const xml = await getText(unit === "house" ? HOUSE_URL : SENATE_URL);
      if (xml === null) throw new Error(`${unit === "house" ? HOUSE_URL : SENATE_URL}: HTTP 404`);
      const parsed = unit === "house" ? parseHouse(xml) : parseSenate(xml);
      const n = Object.keys(parsed.members).length;
      // The same guard gen-committees.mjs --fetch applies.
      if (n < (unit === "house" ? 400 : 90)) throw new Error(`refusing a short read: ${n} ${unit === "house" ? "House" : "Senate"} members`);
      return parsed;
    },
    build(results, inputs, today) {
      if (!results.house || !results.senate) throw new Error("both chamber files are required");
      const source = sourceFrom(results.house, results.senate, today);
      const out = deriveCommittees(source, bioguideMapFrom(inputs.memberMap, inputs.shareIndex));
      if (!Object.keys(out.people).length) throw new Error("no roster member matched a committee assignment");
      return {
        files: { "db/committee-source.json": pretty(source), "db/person-committees.json": renderCommittees(out) },
        summary: `${Object.keys(out.people).length} roster people, ${Object.keys(out.committees).length} committees`,
      };
    },
  },
};

// The Congress the co-sponsor pull reads: the one the committed source is for
// (the Congress the bill pages and gen-cosponsorships.mjs are on). Moving to a
// new Congress is a deliberate CLI run (--fetch --congress N), not a cron tick.
export function congressOf(inputs) {
  const c = Number(inputs?.cosponsorshipSource?.congress);
  if (!Number.isInteger(c) || c < 100) throw new Error("the committed db/cosponsorship-source.json names no Congress");
  return c;
}

function sortKeys(o) {
  if (Array.isArray(o)) return o.map(sortKeys);
  if (!o || typeof o !== "object") return o;
  const out = {};
  for (const k of Object.keys(o).sort()) out[k] = sortKeys(o[k]);
  return out;
}

// ── One invocation ──────────────────────────────────────────────────────────
// deps: { store, inputs, env, fetch, now(): number, budgetMs, hardMs,
//         publishAfterMs, retries, log, trace }
// Returns { status, line, state, outcome, stoppedEarly, progress, elapsedMs }.
// `store` is a Netlify Blobs store (or any object with get(key, {type:"json"}),
// setJSON, set(key, text, {metadata}); list/delete are used when present).
//
// THE CHECKPOINT. state/<job> is a small manifest: the pass's units, which of
// them are read, the staged-part keys, timeouts and carry-overs. The reads
// themselves go to one part blob per slice (partKey), holding only what that
// slice read. So a slice's checkpoint I/O is proportional to its own work, not
// to the whole pass. (A single state blob holding every result grew to ~34 MB
// for the co-sponsor pull; late slices spent their budget reading and
// rewriting it, were killed, and never advanced the pass.)
//
// THE END STEPS. Every slice that does not fail saves its checkpoint before it
// returns, including one cut short by the time budget, so the next slice picks
// up from it. The slice that reads the last unit builds and publishes only if
// it is still inside publishAfterMs. Otherwise it saves the checkpoint and
// leaves the build for the next slice, which starts it with the full budget.
const noop = () => {};
export async function runSlice(job, deps) {
  const def = JOB_DEFS[job];
  if (!def) throw new Error(`unknown job ${job}`);
  const now = deps.now || Date.now;
  const started = now();
  const today = new Date(started).toISOString().slice(0, 10);
  const log = deps.log || console.log;
  const trace = deps.trace || noop;
  const budgetMs = deps.budgetMs ?? 18_000; // stop starting units after this
  const hardMs = deps.hardMs ?? 25_000; // no request may run past this
  const publishAfterMs = deps.publishAfterMs ?? 12_000; // past this, the build waits for the next slice
  const tag = `congress-sync ${job}`;
  const pack = def.pack || ((r) => r);
  const unpack = def.unpack || ((r) => r);
  const progressOf = (st, read = 0) => ({ done: (st?.read || []).length, total: (st?.units || []).length, read });
  const out = (o) => ({ elapsedMs: now() - started, stoppedEarly: false, ...o });
  const fail = async (state, msg, read = 0) => {
    // Drop the staged reads; nothing under files/ was touched.
    const failed = { day: state?.day || today, status: "failed", error: redact(msg), failedAt: new Date(now()).toISOString(), passId: state?.passId || "" };
    try { await deps.store.setJSON(stateKey(job), failed); } catch { /* the pass restarts either way */ }
    const l = `${tag} FAIL — ${redact(msg)} (nothing written)`;
    log(l);
    return out({ status: 502, line: l, state: failed, outcome: "failed", progress: progressOf(state, read) });
  };

  const key = apiKey(deps.env);
  if (def.needsKey && !key) return fail(null, "CONGRESS_GOV_API_KEY is not set");

  let state = null;
  try { state = await deps.store.get(stateKey(job), { type: "json" }); }
  catch (e) { const l = `${tag} FAIL — state unreadable (${e?.message || e}) (nothing written)`; log(l); return out({ status: 502, line: l, state: null, outcome: "failed", progress: progressOf(null) }); }

  if (state?.status === "done" && state.day === today) {
    const l = `${tag} OK — already current for ${today} (${state.summary || "published"})`;
    log(l);
    return out({ status: 200, line: l, state, outcome: "current", progress: { done: 0, total: 0, read: 0 } });
  }
  // A running pass continues (even past midnight) unless it is stale; a failed
  // or finished-yesterday pass is replaced by a fresh one. So is a running pass
  // checkpointed in the old single-blob format (`results` inline).
  const stale = state?.status === "running" && started - Date.parse(state.startedAt || 0) > 36 * 3600_000;
  const legacy = state?.status === "running" && (state.results || !Array.isArray(state.read) || !Array.isArray(state.parts));
  if (!state || state.status !== "running" || stale || legacy) {
    let units;
    try { units = def.units(deps.inputs); }
    catch (e) { return fail(null, e?.message || String(e)); }
    if (!units.length) return fail(null, "no units to read");
    if (legacy) trace(`${tag} checkpoint — replacing a pass checkpointed in the old single-blob format with a fresh pass`);
    await dropStaged(deps.store, job, trace, tag);
    state = { day: today, status: "running", passId: `${today}-${started}`, startedAt: new Date(started).toISOString(), units, read: [], parts: [], slices: 0 };
  }
  state.slices = (state.slices || 0) + 1;
  const readSet = new Set(state.read);
  const pending = state.units.filter((u) => !readSet.has(u));
  trace(`${tag} checkpoint — pass ${state.passId}, slice ${state.slices}: ${state.read.length}/${state.units.length} read, ${pending.length} to go`);

  const deadline = started + hardMs;
  const retries = deps.retries ?? 2;
  const get = httpClient({ fetch: deps.fetch, now, deadline, retries });
  const ctx = {
    cg: congressGet(get, key),
    getText: httpClient({ fetch: deps.fetch, now, deadline, retries, text: true, perRequestMs: 15000, headers: { "user-agent": "PolitiDex committee sync (public records reader)" } }),
    inputs: deps.inputs,
  };
  const fresh = {};
  let error = null;
  let read = 0;
  let next = 0;
  let deferred = 0;
  const worker = async () => {
    while (!error && next < pending.length && now() - started < budgetMs) {
      const u = pending[next++];
      try { fresh[u] = await def.read(u, ctx); read++; }
      catch (e) {
        if (e instanceof Deferred) { deferred++; continue; }
        const timedOut = e instanceof TimedOut;
        const limit = timedOut ? def.timeoutAttempts : def.errorAttempts;
        if (limit) {
          // Skip this unit, keep the pass: a later slice reads it again.
          const what = timedOut ? "timeout" : "error";
          const tries = timedOut ? (state.timeouts ||= {}) : (state.errors ||= {});
          const n = (tries[u] = (tries[u] || 0) + 1);
          if (n >= limit && def.carryOver) {
            try { fresh[u] = def.carryOver(u, deps.inputs); (state.carried ||= []).push(u); }
            catch (c) { error = error || `${u}: ${c?.message || c}`; continue; }
            log(`${tag} SKIP — ${u}: ${redact(e.message)} (${what} ${n}/${limit}); carried over the committed rows`);
          } else {
            log(`${tag} SKIP — ${u}: ${redact(e.message)} (${what} ${n}/${limit}); read again next slice`);
          }
          continue;
        }
        error = error || `${u}: ${e?.message || e}`;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, def.concurrency || 1) }, worker));
  if (error) return fail(state, error, read);
  // Too many carried-over units means the source is down, not one bad record.
  if (def.maxCarried && (state.carried || []).length > def.maxCarried(state.units.length)) {
    return fail(state, `${state.carried.length} of ${state.units.length} units failed every read (more than ${def.maxCarried(state.units.length)}); first: ${state.carried.slice(0, 5).join(", ")}`, read);
  }

  // Save the checkpoint: this slice's reads as their own part, then the
  // manifest that names it. A kill between the two leaves an unnamed part
  // (ignored, dropped by the next fresh pass) and those units are read again.
  const got = Object.keys(fresh);
  if (got.length) {
    const pk = partKey(job, state.passId, state.slices);
    try { await deps.store.setJSON(pk, pack(fresh)); }
    catch (e) { return fail(state, `could not save progress (${e?.message || e})`, read); }
    state.parts.push(pk);
    state.read.push(...got);
  }
  const done = state.read.length;
  const remaining = state.units.length - done;
  const stoppedEarly = remaining > 0 && (deferred > 0 || next < pending.length);
  try { await deps.store.setJSON(stateKey(job), state); }
  catch (e) { return fail(state, `could not save progress (${e?.message || e})`, read); }

  if (remaining > 0) {
    const l = `${tag} OK — in progress: ${done}/${state.units.length} read (slice ${state.slices}, +${read}); nothing published yet`;
    log(l);
    return out({ status: 202, line: l, state, outcome: "in-progress", stoppedEarly, progress: progressOf(state, read) });
  }
  if (got.length && now() - started > publishAfterMs) {
    const l = `${tag} OK — in progress: ${done}/${state.units.length} read (slice ${state.slices}, +${read}); all read, publishing next slice`;
    log(l);
    return out({ status: 202, line: l, state, outcome: "in-progress", stoppedEarly: true, progress: progressOf(state, read) });
  }

  let results = {};
  try {
    for (const pk of state.parts) {
      const part = await deps.store.get(pk, { type: "json" });
      if (!part) throw new Error(`staged part ${pk} is missing`);
      Object.assign(results, unpack(part));
    }
  } catch (e) { return fail(state, `could not load staged reads (${e?.message || e})`, read); }
  // Build from the units in the pass's own order, as the single-blob state did.
  results = Object.fromEntries(state.units.filter((u) => Object.prototype.hasOwnProperty.call(results, u)).map((u) => [u, results[u]]));

  let built;
  try { built = def.build(results, deps.inputs, today); }
  catch (e) { return fail(state, e?.message || String(e), read); }
  if (state.carried?.length) built.summary += `; ${state.carried.length} ${job === "cosponsorships" ? "member" : "measure"}${state.carried.length === 1 ? "" : "s"} carried over after ${job === "cosponsorships" ? "timeouts" : "failed reads"} (${state.carried.slice(0, 5).join(", ")}${state.carried.length > 5 ? ", …" : ""})`;

  // Publish: every file of the pass, tagged with the pass id, then the state.
  try {
    for (const [p, text] of Object.entries(built.files)) {
      await deps.store.set(fileKey(p), text, { metadata: { passId: state.passId, fetchedOn: today, job } });
    }
  } catch (e) { return fail(state, `could not publish (${e?.message || e})`, read); }
  const fin = { day: today, status: "done", passId: state.passId, startedAt: state.startedAt, finishedAt: new Date(now()).toISOString(), slices: state.slices, summary: built.summary, files: Object.keys(built.files) };
  // The last-finished-pass record first: the snapshot copy reads it, and it
  // survives the next pass starting (or failing) in state/<job>.
  try { await deps.store.setJSON(lastKey(job), fin); } catch { /* the snapshot copy falls back to state/<job> */ }
  try { await deps.store.setJSON(stateKey(job), fin); } catch { /* files are published; the next tick re-runs a pass */ }
  const l = `${tag} OK — published ${Object.keys(built.files).join(", ")}: ${built.summary} (${state.slices} slice${state.slices === 1 ? "" : "s"})`;
  log(l);
  return out({ status: 200, line: l, state: fin, outcome: "published", progress: { done, total: state.units.length, read } });
}

// The staged parts of earlier passes, dropped when a fresh pass starts. Best
// effort: a store without list/delete (or a failing call) leaves them, and
// nothing reads a part that the current manifest does not name.
async function dropStaged(store, job, trace, tag) {
  if (typeof store?.list !== "function" || typeof store?.delete !== "function") return;
  try {
    const { blobs = [] } = (await store.list({ prefix: `stage/${job}/` })) || {};
    for (const b of blobs) await store.delete(b.key);
    if (blobs.length) trace(`${tag} checkpoint — dropped ${blobs.length} staged part(s) of earlier passes`);
  } catch (e) { trace(`${tag} checkpoint — could not drop old staged parts (${e?.message || e}); continuing`); }
}

// The START / END lines a scheduled handler logs around runSlice, so the
// function log shows whether a run finished cleanly, stopped at its time
// budget with the checkpoint saved, or failed.
export function startLine(job, at = Date.now()) {
  return `congress-sync ${job} START — ${new Date(at).toISOString()}`;
}
export function endLine(job, r, elapsedMs) {
  const secs = `${(elapsedMs / 1000).toFixed(1)} s`;
  const p = r?.progress;
  const where = p && p.total ? `; ${p.done}/${p.total} read, +${p.read} this run` : "";
  const how = !r ? "ended without a result"
    : r.outcome === "failed" ? "failed (staged reads dropped; the next run starts a fresh pass)"
    : r.outcome === "published" ? "finished cleanly: pass published"
    : r.outcome === "current" ? "finished cleanly: already current"
    : r.stoppedEarly ? "stopped at its time budget; checkpoint saved, the next run continues"
    : "finished cleanly: checkpoint saved, the next run continues";
  return `congress-sync ${job} END — ${how} (status ${r?.status ?? "?"}, ${secs}${where})`;
}
