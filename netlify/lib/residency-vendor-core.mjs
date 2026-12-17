// ─────────────────────────────────────────────────────────────────────────────
// Residency vendor — Didit, on the composer seats (every board), FAIL CLOSED
// ─────────────────────────────────────────────────────────────────────────────
// The one writer of voice_residency.method = 'vendor'. Two handlers:
//
//   handleStart(req, deps)    POST /api/residency-verify { seat, seats? }
//     Any signed-in reader on a composer board (every board) asks to prove
//     they live in that seat AND in every other composer seat their saved
//     location resolves. WHO PAYS DIDIT: a member's start is free (PolitiDex
//     pays), up to MEMBER_VERIFY_STARTS (10) in all per account, counted in
//     voice_verify_member_starts with one atomic upsert once Didit hands back
//     a session URL; past that it is 403 verify_tries_used with a line to
//     contact PolitiDex — never a pay button, and a member's starts never
//     spend self-pay credit. An account that is not a member spends one of the starts it
//     bought once ($3 for 3, voice_verify_credit, membership-core.mjs THE
//     ONE-TIME CHECK) — with an atomic decrement, and only once Didit hands
//     back a session URL. No start left is 403 verify_payment_required; no
//     one-time price configured is 503 verify_checkout_unavailable. Either
//     way no session is created, so nobody gets a free start. Paying never
//     writes residency. ONE CHECK COVERS THEM ALL: an account that already
//     holds a verified vendor row on any composer seat is 403 already_checked,
//     read from voice_residency itself — there is no counter. The seat comes
//     from the board they pressed the button on (COMPOSER_SEATS, named rows, no
//     pattern) and the uid from the verified Firebase token. `seats` is what the
//     hallway's resolver (district-voice.js seatsForMe() over pdxRepsForMe())
//     named for the reader's saved location; it is filtered to the composer
//     canonical keys IN THE BOARD'S OWN STATE and the board's own seat is
//     always first, and the
//     governor and both U.S. Senate seats of the board's state are always
//     bound too (statewideSeatsFor()), so one check opens the statewide boards
//     beside the districts. A Didit session
//     is created on the configured workflow (ID document + proof of address)
//     with vendor_data = {"uid","seat","seats"} and its URL returned. Writes
//     NOTHING to Postgres: starting a check is not a claim.
//
//   handleWebhook(req, deps)  POST /api/residency-webhook   (Didit → us)
//     Writes (s, authorHash(uid, s), 'verified', 'vendor') for EVERY seat s in
//     the session's bound seat list — the board's own seat plus the other
//     composer seats the resolver named at start — only when ALL of these hold:
//       1. X-Timestamp is within five minutes of now, AND X-Signature-V2 is the
//          HMAC-SHA256 of the sorted, compact JSON of the body, or X-Signature
//          the HMAC-SHA256 of the raw body, under the webhook secret
//          (timing-safe). The envelope-only X-Signature-Simple is not enough.
//       2. The session status is 'Approved' (and the decision's own, if sent).
//       3. The decision carries at least one ID verification AND at least one
//          proof-of-address verification, and every one of them is 'Approved'
//          (the document check and the address check both ran and passed).
//       4. vendor_data parses to { uid, seat, seats? } and seat is EXACTLY one
//          of the composer seats (COMPOSER_SEATS). `seats` entries outside them,
//          or in another state than `seat`, are dropped, so a session can never
//          verify a seat without a composer or a seat in a second state.
//          vendor_data was written by handleStart and comes back inside the
//          signed payload, so nothing the browser sends after start reaches it.
//     Anything else — unsigned, stale, In Review, Declined, Expired, Abandoned,
//     Resubmitted, no address check, a seat with no composer, a malformed
//     vendor_data — writes nothing. A revoked row is never overturned.
//
// NOTHING FROM THE VENDOR IS KEPT. No name, document number, image, address,
// session id or raw payload is stored or logged. The only thing that survives a
// decision is the seat-scoped hashes the gates already look up.
//
// NO BACKDOOR. There is no env flag, query param or test hook that stamps
// verified: without the API key and the workflow id the start is 503, and
// without the webhook secret every webhook is 401. Tests verify by inserting a
// row into their own in-memory fake.
//
// Pure over injected deps, so scripts/test-residency-vendor.mjs drives the real
// handlers with no database and no network.

import crypto from "node:crypto";
import { COMPOSER_SEATS, NATIONAL_SEAT, STATEWIDE_KEY_RE, anyVerifiedSeat, composerSeat, seatAlias, seatHash } from "./district-board-voice-core.mjs";
import { MEMBER_VERIFY_STARTS, VERIFY_PRICE_LABEL, VERIFY_STARTS, accountHash, memberFor, verifyTriesFor } from "./membership-core.mjs";

export const VENDOR = "didit";
export const SESSION_URL = "https://verification.didit.me/v3/session/";
export const TIMESTAMP_TOLERANCE_S = 300;
// The session events a decision rides on. Transaction, business and test
// events are never a residency decision.
const SESSION_EVENTS = new Set(["status.updated", "data.updated"]);

export const COPY = {
  noSeat: "This board does not take a residency check.",
  signedOut: "Sign in to start. Reading stays open to everyone.",
  unavailable: "The ID check is not available right now. Posting stays closed on this board.",
  revoked: "Residency for this seat was revoked by a reviewer.",
  already: "You are already verified for this seat.",
  alreadyChecked: "Your ID and address check is already done. It covered the seats your saved location named when you ran it, and this seat was not one of them.",
  // The one-time check. Neither line says "member": the composer drops any
  // refusal that does.
  payRequired: `The ID and address check costs ${VERIFY_PRICE_LABEL}, paid once, and that includes ${VERIFY_STARTS} tries. ` +
    "The $20 yearly plan includes the check at no extra cost.",
  payUnavailable: "Verification checkout isn't available right now. Please try again later.",
  triesUsed: "You've used all your ID and address check tries. Please contact PolitiDex for help.",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "private, no-store" },
  });
}

// ── SIGNATURES ──────────────────────────────────────────────────────────────
export function sign(secret, raw) {
  return crypto.createHmac("sha256", String(secret)).update(raw, "utf8").digest("hex");
}

// Didit's V2 form: keys sorted at every depth, compact separators, Unicode
// left as is. JSON.stringify already writes whole floats as ints and leaves
// non-ASCII unescaped, which is what the vendor signs.
export function canonicalJson(v) {
  const sort = (x) => {
    if (Array.isArray(x)) return x.map(sort);
    if (x && typeof x === "object") {
      const o = {};
      for (const k of Object.keys(x).sort()) o[k] = sort(x[k]);
      return o;
    }
    return x;
  };
  return JSON.stringify(sort(v));
}

function hexEqual(header, want) {
  if (typeof header !== "string") return false;
  const got = header.trim().toLowerCase().replace(/^sha256=/, "");
  if (!/^[0-9a-f]{64}$/.test(got)) return false;
  return crypto.timingSafeEqual(Buffer.from(got, "hex"), Buffer.from(want, "hex"));
}

// headers: { timestamp, v2, raw } as sent (X-Timestamp, X-Signature-V2,
// X-Signature). nowS is the current Unix time in seconds.
export function signatureOk(secret, raw, headers, nowS) {
  if (!secret || !headers) return false;
  const ts = Number(String(headers.timestamp == null ? "" : headers.timestamp).trim());
  if (!headers.timestamp || !Number.isFinite(ts)) return false;
  if (Math.abs(nowS - ts) > TIMESTAMP_TOLERANCE_S) return false;
  if (headers.v2) {
    let parsed;
    try { parsed = JSON.parse(raw); } catch { parsed = undefined; }
    if (parsed !== undefined && hexEqual(headers.v2, sign(secret, canonicalJson(parsed)))) return true;
  }
  if (headers.raw && hexEqual(headers.raw, sign(secret, raw))) return true;
  return false;
}

// ── vendorData ──────────────────────────────────────────────────────────────
// The seats one check covers: the board's own seat first, then every other
// composer seat in `resolved` (canonical or alias spellings), then the
// statewide composer seats of the same state, deduplicated. Anything that is
// not a composer seat is dropped, never widened.
//
// THE STATEWIDE SEATS RIDE EVERY CHECK IN THEIR STATE. A reader who proves an
// address in a Utah district lives in Utah, so the governor and both U.S.
// Senate seats are bound into the session too — the same three the hallway's
// resolver names for a Utah reader. They are bound HERE, at start, into the
// signed vendor_data, so the webhook still writes only seats the session
// names. The list is the named statewide rows of COMPOSER_SEATS, never a
// pattern that could invent a seat.
export function statewideSeatsFor(seatKey) {
  const own = composerSeat(seatKey);
  const st = own ? own.slice(0, 3) : "";
  return st ? Object.keys(COMPOSER_SEATS).filter((k) => k.slice(0, 3) === st && STATEWIDE_KEY_RE.test(k)) : [];
}
//
// AND ONLY SEATS IN THE BOARD'S OWN STATE. One proof of address is one
// address, and an address is in one state, so a resolved seat from any other
// state is dropped rather than bound: a Missouri check can never verify a Texas
// seat, whatever the browser sends. Every seat key opens with its state's
// postal code, so this is a prefix comparison and not a second map.
export function coveredSeats(seatKey, resolved) {
  const own = composerSeat(seatKey);
  if (!own) return [];
  // The national board's session covers the national board and nothing else.
  if (own === NATIONAL_SEAT) return [NATIONAL_SEAT];
  const st = own.slice(0, 3);
  const out = [own];
  for (const raw of Array.isArray(resolved) ? resolved.slice(0, 32) : []) {
    const k = typeof raw === "string" ? composerSeat(raw) : "";
    if (k && k.slice(0, 3) === st && out.indexOf(k) < 0) out.push(k);
  }
  for (const k of statewideSeatsFor(own)) if (out.indexOf(k) < 0) out.push(k);
  return out;
}

export function vendorData(uid, seatKey, resolved) {
  return JSON.stringify({ uid: String(uid), seat: String(seatKey), seats: coveredSeats(seatKey, resolved) });
}

// { uid, seat, seats } only when seat is EXACTLY a canonical composer seat. An
// alias, a neighbour district or a padded key is not "the seat they started
// from". `seats` keeps only exact canonical composer keys and always starts
// with `seat`; a session from before the list existed covers its seat alone.
// ── NO STABLE USER ID GOES TO THE VENDOR (approved Dec 15, 2026) ─────────────
// vendor_data used to carry the account's Firebase uid, which is the same on
// every check, so the vendor could link a person's checks to each other and to
// that account. It now carries a sealed copy instead: AES-256-GCM under a key
// derived from the webhook secret, with a fresh random IV each start, so the
// same person gets a different value every time. Only our webhook can open it.
// The webhook still reads the old plain {"uid","seat"} form, so a check started
// before this change and finished after it still completes.
const VD_PREFIX = "pdx1.";
function vdKey(secret) {
  return crypto.createHash("sha256").update("politidex-vendor-data:" + String(secret), "utf8").digest();
}
export function sealVendorData(plain, secret) {
  if (!secret) return null;
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv("aes-256-gcm", vdKey(secret), iv);
  const ct = Buffer.concat([c.update(String(plain), "utf8"), c.final()]);
  return VD_PREFIX + Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64url");
}
export function openVendorData(sealed, secret) {
  if (!secret || typeof sealed !== "string" || !sealed.startsWith(VD_PREFIX)) return null;
  try {
    const buf = Buffer.from(sealed.slice(VD_PREFIX.length), "base64url");
    if (buf.length < 12 + 16 + 1) return null;
    const d = crypto.createDecipheriv("aes-256-gcm", vdKey(secret), buf.subarray(0, 12));
    d.setAuthTag(buf.subarray(12, 28));
    return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
  } catch { return null; }
}

export function parseVendorData(raw) {
  if (typeof raw !== "string" || raw.length > 2000) return null;
  let v;
  try { v = JSON.parse(raw); } catch { return null; }
  if (!v || typeof v !== "object") return null;
  const uid = typeof v.uid === "string" ? v.uid : "";
  const seat = typeof v.seat === "string" ? v.seat : "";
  if (!uid || uid.length > 128 || /\s/.test(uid)) return null;
  if (seat === NATIONAL_SEAT) return { uid, seat, seats: [NATIONAL_SEAT] };
  if (!seat || !Object.prototype.hasOwnProperty.call(COMPOSER_SEATS, seat)) return null;
  const seats = [seat];
  for (const k of Array.isArray(v.seats) ? v.seats : []) {
    if (typeof k !== "string" || !Object.prototype.hasOwnProperty.call(COMPOSER_SEATS, k)) continue;
    if (k.slice(0, 3) !== seat.slice(0, 3)) continue;
    if (seats.indexOf(k) < 0) seats.push(k);
  }
  return { uid, seat, seats };
}

// ── THE DECISION ────────────────────────────────────────────────────────────
// True only for a final, positive decision where BOTH the document and the
// address checks ran and passed. Absence of either is a no: a workflow that is
// not configured for proof of address can never verify anybody.
// Didit sends per-feature results as arrays (id_verifications[],
// poa_verifications[]); a destination pinned to webhook v2 sends the singular
// id_verification / poa instead. Both are read; every item must be Approved.
function features(d, plural, singular) {
  const many = d[plural];
  if (Array.isArray(many)) return many;
  const one = d[singular];
  return one && typeof one === "object" ? [one] : [];
}
function allApproved(list) {
  return list.length > 0 && list.every((f) => f && typeof f === "object" && f.status === "Approved");
}
export function decisionPassed(payload) {
  if (!payload || typeof payload !== "object") return false;
  if (payload.webhook_type != null && !SESSION_EVENTS.has(payload.webhook_type)) return false;
  if (payload.status !== "Approved") return false;
  const d = payload.decision;
  if (!d || typeof d !== "object") return false;
  if (d.status != null && d.status !== "Approved") return false;
  if (!allApproved(features(d, "id_verifications", "id_verification"))) return false;
  if (!allApproved(features(d, "poa_verifications", "poa"))) return false;
  return true;
}

// THE NATIONAL DECISION (/usa). The same final, positive session decision, with
// at least one ID verification and every one of them Approved AND issued by the
// United States — a driver's license, state ID, passport, naturalization
// certificate or any other U.S.-issued document Didit accepts. No proof-of-
// address check is required: the ID is the proof. A non-U.S. document, a
// document with no issuing country, or any declined / in-review session is a no.
const US_ISSUERS = new Set(["USA", "US", "UNITED STATES", "UNITED STATES OF AMERICA"]);
export function usIssued(f) {
  if (!f || typeof f !== "object") return false;
  const codes = [f.issuing_state, f.issuing_country, f.issuing_state_name, f.issuing_country_name]
    .filter((v) => typeof v === "string" && v.trim())
    .map((v) => v.trim().toUpperCase());
  return codes.length > 0 && codes.every((c) => US_ISSUERS.has(c));
}
export function nationalDecisionPassed(payload) {
  if (!payload || typeof payload !== "object") return false;
  if (payload.webhook_type != null && !SESSION_EVENTS.has(payload.webhook_type)) return false;
  if (payload.status !== "Approved") return false;
  const d = payload.decision;
  if (!d || typeof d !== "object") return false;
  if (d.status != null && d.status !== "Approved") return false;
  const ids = features(d, "id_verifications", "id_verification");
  if (!allApproved(ids)) return false;
  return ids.every(usIssued);
}

// The vendor_data the session was created with: the envelope's, else the
// decision's copy.
function vendorDataOf(payload) {
  if (typeof payload.vendor_data === "string") return payload.vendor_data;
  const d = payload.decision;
  return d && typeof d.vendor_data === "string" ? d.vendor_data : null;
}

// ── START ───────────────────────────────────────────────────────────────────
// deps:
//   verifyUser(req)                → { uid, isAnonymous } | null
//   config()                       → { apiKey, workflowId, workflowIdUsa?, verifyCheckout } ('' / false when unset)
//   findResidency(seatKey, hash)   → { status, method } | null
//   findMembership(accountHash)    → voice_membership row | null  (a member starts free)
//   findVerifyCredit(accountHash)  → starts left on paid one-time checks (number)
//   spendVerifyCredit(accountHash) → boolean  (one atomic decrement; false = none left)
//   findMemberStarts(accountHash)  → member starts used so far (number)
//   spendMemberStart(accountHash, max) → boolean (one atomic upsert; false = at max)
//   createSession(url, headers, body) → { ok, data }    (fetch, injected)
//   callbackUrl(req, alias)        → string
//   limit(req, user)               → Response | null    (optional)
export async function handleStart(req, deps) {
  if (String(req.method || "").toUpperCase() !== "POST") return json({ error: "Method not allowed" }, 405);
  let payload = {};
  try { payload = (await req.json()) || {}; } catch { payload = {}; }

  // Only composer seats accept a start. Alias or canonical, resolved to rows.
  const seatKey = composerSeat(payload.seat);
  if (!seatKey) return json({ error: COPY.noSeat, code: "no_seat" }, 404);

  const user = await deps.verifyUser(req);
  if (!user || user.isAnonymous || !user.uid) {
    return json({ error: COPY.signedOut, code: "signed_out" }, 403);
  }
  if (deps.limit) {
    const limited = await deps.limit(req, user);
    if (limited) return limited;
  }

  const hash = seatHash(user.uid, seatKey);
  const row = await deps.findResidency(seatKey, hash);
  if (row && row.status === "revoked") return json({ error: COPY.revoked, code: "revoked" }, 403);
  if (row && row.status === "verified" && row.method === "vendor") {
    return json({ verified: true, message: COPY.already }, 200);
  }

  // USA Voice: an approved Didit check already on file for any district board
  // opens the national board, so there is nothing to start.
  if (seatKey === NATIONAL_SEAT && await anyVerifiedSeat(deps, user.uid)) {
    return json({ verified: true, message: COPY.already }, 200);
  }

  if (await anyVerifiedSeat(deps, user.uid)) {
    return json({ error: COPY.alreadyChecked, code: "already_checked" }, 403);
  }

  const cfg = (await deps.config()) || {};
  if (!cfg.apiKey || !cfg.workflowId || !cfg.vendorSecret) {
    return json({ error: COPY.unavailable, code: "vendor_unavailable" }, 503);
  }

  // WHO PAYS. A member's start is free. Anybody else needs a start they paid
  // for; both lookups fail closed (no flag, no starts).
  const member = await memberFor(deps, user);
  if (member && (await memberStartsUsed(deps, user)) >= MEMBER_VERIFY_STARTS) return triesUsedRefusal();
  if (!member && (await verifyTriesFor(deps, user)) < 1) return payRefusal(cfg);

  const body = JSON.stringify({
    workflow_id: String(workflowFor(seatKey, cfg)),
    vendor_data: sealVendorData(vendorData(user.uid, seatKey, payload.seats), cfg.vendorSecret),
    callback: deps.callbackUrl(req, seatAlias(seatKey)),
  });
  let res;
  try {
    res = await deps.createSession(
      SESSION_URL,
      { "content-type": "application/json", "accept": "application/json", "x-api-key": cfg.apiKey },
      body
    );
  } catch {
    res = null;
  }
  const url = res && res.ok && res.data && res.data.url;
  if (typeof url !== "string" || !/^https:\/\//.test(url)) {
    return json({ error: COPY.unavailable, code: "vendor_unavailable" }, 502);
  }
  // SPENT ONLY NOW, AND ATOMICALLY. A failed session above spent nothing. If
  // the decrement finds no start left (two taps raced for the last one), the
  // URL is not handed over: an unopened Didit session is never billed.
  if (member) {
    // One atomic upsert that refuses at the limit, so racing taps cannot pass it.
    let counted = false;
    try {
      counted = typeof deps.spendMemberStart === "function" &&
        !!(await deps.spendMemberStart(accountHash(user.uid), MEMBER_VERIFY_STARTS));
    } catch { counted = false; }
    if (!counted) return triesUsedRefusal();
  } else {
    let spent = false;
    try { spent = typeof deps.spendVerifyCredit === "function" && !!(await deps.spendVerifyCredit(accountHash(user.uid))); } catch { spent = false; }
    if (!spent) return payRefusal(cfg);
  }
  return json({ url, seat: seatAlias(seatKey) }, 200);
}

// WHICH DIDIT WORKFLOW. The all-America board (/usa) only needs a U.S. ID, so
// it runs DIDIT_WORKFLOW_ID_USA (ID only) when that is set, and the main
// workflow otherwise. Every district and statewide board always runs
// DIDIT_WORKFLOW_ID (ID + proof of address). The workflow only changes what
// Didit asks for: the webhook still judges each session by the seat bound at
// start — a /usa session is bound to "usa" alone and can never open a district
// seat, and a district session still needs an approved proof-of-address result.
export function workflowFor(seatKey, cfg) {
  if (seatKey === NATIONAL_SEAT && cfg && typeof cfg.workflowIdUsa === "string" && cfg.workflowIdUsa.trim()) {
    return cfg.workflowIdUsa.trim();
  }
  return cfg.workflowId;
}

// A member's starts so far, failing CLOSED: a missing dep or an error counts
// as the limit reached, so PolitiDex never pays for a start it cannot count.
async function memberStartsUsed(deps, user) {
  if (!deps || typeof deps.findMemberStarts !== "function") return MEMBER_VERIFY_STARTS;
  try {
    const n = Math.floor(Number(await deps.findMemberStarts(accountHash(user.uid))));
    return Number.isFinite(n) && n >= 0 ? n : MEMBER_VERIFY_STARTS;
  } catch {
    return MEMBER_VERIFY_STARTS;
  }
}

function triesUsedRefusal() {
  return json({ error: COPY.triesUsed, code: "verify_tries_used" }, 403);
}

// No start to spend: pay once, or — with no one-time price configured — a
// plain "not available", never a free session.
function payRefusal(cfg) {
  if (!cfg.verifyCheckout) return json({ error: COPY.payUnavailable, code: "verify_checkout_unavailable" }, 503);
  return json({ error: COPY.payRequired, code: "verify_payment_required", price: VERIFY_PRICE_LABEL, tries: VERIFY_STARTS }, 403);
}

// ── WEBHOOK ─────────────────────────────────────────────────────────────────
// deps:
//   config()                        → { webhookSecret }
//   findResidency(seatKey, hash)    → { status, method } | null
//   writeVerified(seatKey, hash)    → void   (the only write, once per covered
//                                             seat; never over 'revoked')
//   now()                           → Date   (optional)
export async function handleWebhook(req, deps) {
  if (String(req.method || "").toUpperCase() !== "POST") return json({ error: "Method not allowed" }, 405);
  const raw = await req.text();
  const cfg = (await deps.config()) || {};

  // Unsigned, badly signed, stale, or no secret configured: refuse before
  // trusting anything in the body.
  if (!cfg.webhookSecret) return json({ error: "unauthorized" }, 401);
  const nowS = Math.floor((deps.now ? deps.now() : new Date()).getTime() / 1000);
  const sig = {
    timestamp: req.headers.get("x-timestamp"),
    v2: req.headers.get("x-signature-v2"),
    raw: req.headers.get("x-signature"),
  };
  if (!signatureOk(cfg.webhookSecret, raw, sig, nowS)) return json({ error: "unauthorized" }, 401);

  let payload;
  try { payload = JSON.parse(raw); } catch { return json({ ok: true, written: false, reason: "malformed" }); }

  // Signed but not a pass: acknowledged (so the vendor does not retry) and
  // nothing is written. In-progress and other session events land here too.
  // A national session (/usa) is judged on a U.S.-issued ID alone; every other
  // session on the district rule, unchanged.
  const rawVendorData = vendorDataOf(payload);
  const who = parseVendorData(
    typeof rawVendorData === "string" && rawVendorData.startsWith(VD_PREFIX)
      ? openVendorData(rawVendorData, cfg.webhookSecret)
      : rawVendorData
  );
  const passed = who && who.seat === NATIONAL_SEAT ? nationalDecisionPassed(payload) : decisionPassed(payload);
  if (!passed) return json({ ok: true, written: false, reason: "not_passed" });

  if (!who) return json({ ok: true, written: false, reason: "bad_seat" });

  // The session's own seat is validated first and a revoked row there stops
  // the whole decision. Every other covered seat is written unless it, too, is
  // revoked — a revoked row is never overturned.
  const hash = seatHash(who.uid, who.seat);
  if (!hash) return json({ ok: true, written: false, reason: "bad_seat" });
  const row = await deps.findResidency(who.seat, hash);
  if (row && row.status === "revoked") return json({ ok: true, written: false, reason: "revoked" });

  let written = 0;
  for (const k of who.seats) {
    const h = seatHash(who.uid, k);
    if (!h) continue;
    if (k !== who.seat) {
      const r = await deps.findResidency(k, h);
      if (r && r.status === "revoked") continue;
    }
    await deps.writeVerified(k, h);
    written++;
  }
  return json({ ok: true, written: true, seats: written });
}
