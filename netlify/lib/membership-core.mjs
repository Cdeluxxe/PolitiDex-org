// ─────────────────────────────────────────────────────────────────────────────
// Membership — a $20 yearly Stripe subscription that LIFTS THE DAILY CAP
// ─────────────────────────────────────────────────────────────────────────────
// THREE DOORS, AND THEY DO NOT COLLAPSE:
//
//   1. account     a verified, non-anonymous Firebase sign-in. Required to post
//                  or vote. Proof of nothing.
//   2. residency   a voice_residency row for THAT exact seat with status
//                  'verified' and method 'vendor'. No row, no post and no vote —
//                  paid or not. The board gates ask this FIRST, and nothing in
//                  this file can answer it.
//   3. membership  a voice_membership row for the ACCOUNT, active. It names no
//                  seat, writes no residency row and opens no seat. It does two
//                  things: it lifts the daily cap on seats door 2 already
//                  opened, and it makes the ID and address check free — PolitiDex
//                  pays Didit for a member's start, up to 10 in all
//                  (residency-vendor-core.mjs).
//                  An account that is not a member pays for its own check once
//                  ($3 for 3 starts, voice_verify_credit — see THE ONE-TIME
//                  CHECK below). Either way only the signed vendor decision
//                  writes door 2; paying never does.
//
// THE CAP. A verified non-member gets 3 comments and 5 poll votes a day on a
// seat — the day is Utah's calendar day (America/Denver, from midnight), on
// every seat that takes a voice, in Utah or out of it, so one clock answers
// for every board. A further comment or vote the same day is refused
// with CAP_COPY: a line that names the cap. It is not a paywall slogan and it
// does not mention money. Counts still publish; reading stays free.
//
// The cap reads the timestamps already stored — voice_takes.created_at and
// voice_poll_votes.updated_at — so it needs no ledger. A vote "used" today is a
// vote row on this seat cast or changed since the day began; re-sending the
// vote already on file writes nothing and uses nothing, and once today's
// votes are used any new or changed vote is refused.
//
// ONLY THE SIGNED WEBHOOK WRITES THE FLAG. handleWebhook checks the
// Stripe-Signature header (HMAC-SHA256 over "t.raw" under STRIPE_WEBHOOK_SECRET,
// timing-safe, five-minute tolerance) before it parses a byte. Then it moves the
// flag only on a customer.subscription.* event whose every item is
// STRIPE_PRICE_ID and whose metadata names an account hash this code minted.
// Unsigned, wrong price, pending (incomplete / past_due / trialing) and any
// other event type write nothing. Checkout starting writes nothing either.
//
// NOTHING PERSON-SHAPED IS KEPT. The account hash is sha256('member:' + uid),
// truncated: not the uid, and not the seat-scoped author hash, so a membership
// row cannot be joined to a post. Stripe's metadata carries the hash, never the
// uid. No email, customer id, card or amount is stored, and no board endpoint
// returns the flag or the hash.
//
// SECRETS LIVE IN NETLIFY ENV ONLY: STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET and
// STRIPE_PRICE_ID. Without them checkout is 503 and every webhook writes nothing.
//
// Pure over injected deps, so scripts/test-membership-cap.mjs drives the real
// handlers with no database and no network.

import crypto from "node:crypto";
import {
  BASE_MEMBERSHIP_LABEL,
  ULTRA_MEMBERSHIP_LABEL,
  ULTRA_MEMBERSHIP_DESCRIPTOR,
  COMPASS_CREDIT_PACKS,
  COMPASS_CREDIT_DISCLOSURE,
} from "./compass-guest-cap.mjs";

export {
  BASE_MEMBERSHIP_LABEL,
  ULTRA_MEMBERSHIP_LABEL,
  ULTRA_MEMBERSHIP_DESCRIPTOR,
  COMPASS_CREDIT_PACKS,
  COMPASS_CREDIT_DISCLOSURE,
};
export const ULTRA_PRICE_LABEL = "$50 a year";

export const PRICE_LABEL = "$20 a year";
export const DAILY_COMMENTS = 3;
export const DAILY_VOTES = 5;
export const CAP_TZ = "America/Denver";
export const SIGNATURE_TOLERANCE_SECONDS = 300;
// A missed cancel still lapses: the flag stops counting this long after the paid
// period Stripe last reported, whatever the row says.
export const PERIOD_GRACE_MS = 2 * 24 * 3600 * 1000;
export const STRIPE_API = "https://api.stripe.com/v1";

// THE LINES THAT NAME THE CAP. Shown verbatim by the composer and the poll when
// the server refuses; neither mentions money.
export const CAP_COPY = {
  comment: "Verified residents get 3 comments a day on this seat, and today's are used. " +
    "The next ones open at midnight, Mountain time.",
  vote: "Verified residents get 5 poll votes a day on this seat, and today's are used — " +
    "changing a vote counts as a vote. The next ones open at midnight, Mountain time.",
};

// The server's own lines for /api/membership. /me's fixed copy (reading is free,
// 3 comments and 5 poll votes a day per verified seat, $20 a year removes
// the cap) lives in me.html; these are only what the endpoint answers with.
export const ME_COPY = {
  signedOut: "Sign in to become a member.",
  active: "You are a member. The daily cap is off on every seat you are verified for.",
  unavailable: "Membership checkout is not available right now.",
};

// ── IDENTITY ────────────────────────────────────────────────────────────────
export function accountHash(uid) {
  const u = String(uid == null ? "" : uid).trim();
  if (!u) return "";
  return crypto.createHash("sha256").update(`member:${u}`).digest("hex").slice(0, 32);
}

function isAccountHash(v) {
  return typeof v === "string" && /^[0-9a-f]{32}$/.test(v);
}

// The flag, over a resolved row. Active AND inside its paid period (plus grace).
export function isMember(row, now = new Date()) {
  if (!row || typeof row !== "object" || row.status !== "active") return false;
  if (row.currentPeriodEnd == null) return true;
  const end = new Date(row.currentPeriodEnd).getTime();
  if (!Number.isFinite(end)) return false;
  return end + PERIOD_GRACE_MS > now.getTime();
}

// For a gate: the caller's flag, failing CLOSED (capped) on any missing dep,
// signed-out caller or lookup error.
export async function memberFor(deps, user) {
  if (!deps || typeof deps.findMembership !== "function") return false;
  if (!user || user.isAnonymous || !user.uid) return false;
  try {
    const row = await deps.findMembership(accountHash(user.uid));
    return isMember(row, deps.now ? deps.now() : new Date());
  } catch {
    return false;
  }
}

// Which Compass/Membership tier an active row grants: 'ultra' ($50/yr Grand Jury),
// 'member' ($20/yr Base Membership), or 'account' (free signed-in account).
export function membershipTier(row, now = new Date()) {
  if (!isMember(row, now)) return "account";
  return row && row.tier === "ultra" ? "ultra" : "member";
}

export async function tierFor(deps, user) {
  if (!deps || typeof deps.findMembership !== "function") return "account";
  if (!user || user.isAnonymous || !user.uid) return "account";
  try {
    const row = await deps.findMembership(accountHash(user.uid));
    return membershipTier(row, deps.now ? deps.now() : new Date());
  } catch {
    return "account";
  }
}

export async function compassCreditsFor(deps, user) {
  if (!deps || typeof deps.findCompassCredits !== "function") return 0;
  if (!user || user.isAnonymous || !user.uid) return 0;
  try {
    const n = Number(await deps.findCompassCredits(accountHash(user.uid)));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

// ── THE DAY AND THE MONTH ───────────────────────────────────────────────────
// How far the zone's wall clock is ahead of UTC at one instant, in ms.
function offsetAt(instant, tz) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const g = (t) => Number(parts.find((p) => p.type === t).value);
  const wallAsUtc = Date.UTC(g("year"), g("month") - 1, g("day"), g("hour"), g("minute"), g("second"));
  return wallAsUtc - Math.floor(instant / 1000) * 1000;
}

function wallDate(now, tz) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const g = (t) => Number(parts.find((p) => p.type === t).value);
  return { y: g("year"), m: g("month"), d: g("day") };
}

// The instant a wall-clock midnight happened, using the offset in force AT that
// midnight — not the offset now, which differs on a DST-switch day (Utah's
// switch is 2 a.m., so midnight is always on the old side of it).
function midnight(y, m, d, tz) {
  const wall = Date.UTC(y, m - 1, d);
  const guess = wall - offsetAt(wall, tz);
  return new Date(wall - offsetAt(guess, tz));
}

// The instant the current Mountain-time day began.
export function dayStart(now = new Date(), tz = CAP_TZ) {
  const { y, m, d } = wallDate(now, tz);
  return midnight(y, m, d, tz);
}

// The instant the current Mountain-time calendar month began: midnight on the
// 1st. No cap reads it now (the cap is daily); kept for the date suite.
export function monthStart(now = new Date(), tz = CAP_TZ) {
  const { y, m } = wallDate(now, tz);
  return midnight(y, m, 1, tz);
}

// ── RESPONSES ───────────────────────────────────────────────────────────────
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "private, no-store" },
  });
}

// ── STRIPE SIGNATURE ────────────────────────────────────────────────────────
export function stripeSign(secret, timestamp, raw) {
  return crypto.createHmac("sha256", String(secret)).update(`${timestamp}.${raw}`, "utf8").digest("hex");
}

export function stripeSignatureOk(secret, raw, header, nowSeconds, tolerance = SIGNATURE_TOLERANCE_SECONDS) {
  if (!secret || typeof header !== "string" || !header) return false;
  let t = "";
  const sigs = [];
  for (const part of header.split(",")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const k = part.slice(0, i).trim();
    const v = part.slice(i + 1).trim();
    if (k === "t") t = v;
    else if (k === "v1" && /^[0-9a-f]{64}$/.test(v)) sigs.push(v);
  }
  if (!/^\d{1,12}$/.test(t) || !sigs.length) return false;
  if (Math.abs(Number(nowSeconds) - Number(t)) > tolerance) return false;
  const want = Buffer.from(stripeSign(secret, t, raw), "hex");
  return sigs.some((s) => crypto.timingSafeEqual(Buffer.from(s, "hex"), want));
}

// ── STATUS + CHECKOUT ───────────────────────────────────────────────────────
// deps:
//   verifyUser(req)              → { uid, isAnonymous } | null
//   config()                     → { secretKey, webhookSecret, priceId }   ('' when unset)
//   findMembership(accountHash)  → row | null
//   createCheckout(params)       → { ok, data }   (POST /v1/checkout/sessions, injected)
//   origin(req)                  → 'https://…'
//   limit(req, user)             → Response | null   (optional)
//   now()                        → Date              (optional)
//
//   GET  → the CALLER'S OWN flag, for /me only: { signedIn, member }.
//   POST → { url } to a Stripe Checkout session that returns to /me.
export async function handleMembership(req, deps) {
  const method = String(req.method || "GET").toUpperCase();
  const user = await deps.verifyUser(req);
  const signedIn = !!(user && !user.isAnonymous && user.uid);

  if (method === "GET") {
    const tier = signedIn ? await tierFor(deps, user) : "guest";
    const member = tier === "member" || tier === "ultra";
    if (!signedIn) {
      // Signed-out readers still learn whether Grand Jury checkout is live, so
      // Compass cap cards can show "Coming soon" instead of a dead upgrade.
      const pub = (await deps.config()) || {};
      return json({ signedIn, member, ultraCheckout: ultraConfigured(pub) });
    }
    // Caller's own membership tier, Compass credit pack balance, checkout availability,
    // and one-time verification check state for /me.
    const cfg = (await deps.config()) || {};
    return json({
      signedIn,
      member,
      tier,
      compassCredits: await compassCreditsFor(deps, user),
      ultraCheckout: ultraConfigured(cfg),
      packCheckout: packCheckoutStatus(cfg),
      verified: await verifiedFor(deps, user),
      verifyTries: await verifyTriesFor(deps, user),
      verifyCheckout: verifyConfigured(cfg),
    });
  }
  if (method !== "POST") return json({ error: "Method not allowed" }, 405);

  // { kind: "verify" } -> $3 one-time ID check; { kind: "ultra" } -> $50/yr Grand Jury · Ultra;
  // { kind: "credit_pack", pack } -> one-time Compass credit pack; default -> $20/yr Base Membership.
  let body = {};
  try { body = (await req.json()) || {}; } catch { body = {}; }
  if (body && body.kind === "verify") return verifyCheckout(req, deps, user, signedIn, body);
  if (body && body.kind === "ultra") return ultraSubscriptionCheckout(req, deps, user, signedIn);
  if (body && body.kind === "credit_pack") return creditPackCheckout(req, deps, user, signedIn, body);

  if (!signedIn) return json({ error: ME_COPY.signedOut, code: "signed_out" }, 403);
  if (deps.limit) {
    const limited = await deps.limit(req, user);
    if (limited) return limited;
  }
  if (await memberFor(deps, user)) return json({ member: true, message: ME_COPY.active }, 200);

  const cfg = (await deps.config()) || {};
  if (!cfg.secretKey || !cfg.priceId) {
    return json({ error: ME_COPY.unavailable, code: "checkout_unavailable" }, 503);
  }
  const hash = accountHash(user.uid);
  const origin = String(deps.origin(req) || "").replace(/\/+$/, "");
  const params = {
    mode: "subscription",
    // A promotion code box at checkout, and no card asked when the total is $0
    // (a 100%-off code), so complimentary Membership needs no payment method.
    allow_promotion_codes: "true",
    payment_method_collection: "if_required",
    "line_items[0][price]": cfg.priceId,
    "line_items[0][quantity]": "1",
    success_url: `${origin}/me?membership=returned`,
    cancel_url: `${origin}/me?membership=cancelled`,
    client_reference_id: hash,
    "metadata[account]": hash,
    "subscription_data[metadata][account]": hash,
  };
  let res;
  try { res = await deps.createCheckout(params, cfg.secretKey); } catch { res = null; }
  const url = res && res.ok && res.data && res.data.url;
  if (typeof url !== "string" || !/^https:\/\//.test(url)) {
    return json({ error: ME_COPY.unavailable, code: "checkout_unavailable" }, 502);
  }
  return json({ url }, 200);
}

// ── THE WEBHOOK'S DECISION ──────────────────────────────────────────────────
export const SUBSCRIPTION_EVENTS = [
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
];
const ACTIVE = ["active"];
const ENDED = ["canceled", "unpaid", "incomplete_expired", "paused"];

// Every item on the subscription is OUR price, and there is at least one.
export function priceMatches(sub, priceId) {
  const items = sub && sub.items && Array.isArray(sub.items.data) ? sub.items.data : [];
  if (!priceId || !items.length) return false;
  return items.every((i) => i && i.price && i.price.id === priceId);
}

function periodEnd(sub) {
  const ends = [];
  if (Number.isFinite(Number(sub.current_period_end)) && sub.current_period_end) ends.push(Number(sub.current_period_end));
  for (const i of (sub.items && sub.items.data) || []) {
    if (i && Number.isFinite(Number(i.current_period_end)) && i.current_period_end) ends.push(Number(i.current_period_end));
  }
  return ends.length ? new Date(Math.max(...ends) * 1000) : null;
}

// What an event would write, or { write: false, reason }. Pure.
export function decide(event, priceId, ultraPriceId = "") {
  if (!event || typeof event !== "object" || !SUBSCRIPTION_EVENTS.includes(event.type)) {
    return { write: false, reason: "ignored_event" };
  }
  const sub = event.data && event.data.object;
  if (!sub || typeof sub !== "object" || typeof sub.id !== "string" || !sub.id) {
    return { write: false, reason: "malformed" };
  }
  let tier = "";
  if (ultraPriceId && ultraPriceId !== priceId && priceMatches(sub, ultraPriceId)) tier = "ultra";
  else if (priceId && priceMatches(sub, priceId)) tier = "member";
  else return { write: false, reason: "wrong_price" };
  const hash = sub.metadata && sub.metadata.account;
  if (!isAccountHash(hash)) return { write: false, reason: "no_account" };
  let status = "";
  if (event.type === "customer.subscription.deleted" || ENDED.includes(sub.status)) status = "inactive";
  else if (ACTIVE.includes(sub.status)) status = "active";
  else return { write: false, reason: "pending" };
  const at = Number(event.created);
  return {
    write: true,
    row: {
      accountHash: hash,
      status,
      tier,
      subscriptionId: sub.id,
      currentPeriodEnd: periodEnd(sub),
      lastEventAt: new Date((Number.isFinite(at) && at > 0 ? at : 0) * 1000),
    },
  };
}

// deps:
//   config()                     → { webhookSecret, priceId }
//   findMembership(accountHash)  → { status, subscriptionId, lastEventAt } | null
//   writeMembership(row)         → void   (upsert on account_hash — the ONE write)
//   now()                        → Date   (optional)
export async function handleWebhook(req, deps) {
  if (String(req.method || "").toUpperCase() !== "POST") return json({ error: "Method not allowed" }, 405);
  const raw = await req.text();
  const cfg = (await deps.config()) || {};
  const now = deps.now ? deps.now() : new Date();

  // Unsigned, badly signed, stale, or no secret configured: refuse before parsing.
  const anyPackPrice = !!(cfg.creditPriceIds && Object.values(cfg.creditPriceIds).some(Boolean));
  if (!cfg.webhookSecret || (!cfg.priceId && !cfg.ultraPriceId && !cfg.verifyPriceId && !anyPackPrice)) {
    return json({ error: "unauthorized" }, 401);
  }
  if (!stripeSignatureOk(cfg.webhookSecret, raw, req.headers.get("stripe-signature"), Math.floor(now.getTime() / 1000))) {
    return json({ error: "unauthorized" }, 400);
  }

  let event;
  try { event = JSON.parse(raw); } catch { return json({ received: true, written: false, reason: "malformed" }); }

  // One-time Checkout completions: either a Compass credit top-off pack OR the
  // $3 ID-and-address check. Neither ever moves the membership flag or residency.
  if (event && typeof event === "object" && VERIFY_EVENTS.includes(event.type)) {
    const purpose = event.data && event.data.object && event.data.object.metadata && event.data.object.metadata.purpose;
    if (purpose === "compass_credits") return creditPackWebhook(event, cfg, deps);
    return verifyWebhook(event, cfg, deps);
  }

  const d = decide(event, cfg.priceId, cfg.ultraPriceId || "");
  if (!d.write) return json({ received: true, written: false, reason: d.reason });

  const existing = await deps.findMembership(d.row.accountHash);
  if (existing && existing.lastEventAt && new Date(existing.lastEventAt).getTime() > d.row.lastEventAt.getTime()) {
    return json({ received: true, written: false, reason: "stale" });
  }
  // A clear only ever clears the subscription that set the flag. Ending an old
  // subscription cannot switch off a newer one, and clearing an account that was
  // never a member writes nothing.
  if (d.row.status === "inactive" && (!existing || existing.subscriptionId !== d.row.subscriptionId)) {
    return json({ received: true, written: false, reason: "not_current" });
  }
  await deps.writeMembership(d.row);
  return json({ received: true, written: true });
}

// ─────────────────────────────────────────────────────────────────────────────
// THE ONE-TIME CHECK — a non-member pays once for its own ID and address check
// ─────────────────────────────────────────────────────────────────────────────
// A member's check is free (PolitiDex pays Didit). An account that is not a
// member pays VERIFY_PRICE_LABEL once, through a Stripe Checkout in payment
// mode for STRIPE_VERIFY_PRICE_ID, and the signed webhook grants VERIFY_STARTS
// Didit starts in voice_verify_credit. POST /api/residency-verify spends one
// start, with an atomic decrement, only when Didit hands back a session URL —
// a closed tab or a declined photo can be tried again until the starts run out.
//
// THE DOORS STAY APART. Paying writes voice_verify_credit and nothing else: no
// residency row, no membership flag. The year's price (STRIPE_PRICE_ID) never
// grants starts, and the one-time price never turns membership on — each event
// is matched to ITS price, and a price set to both is refused for the check.
// No automatic refunds; a refund or chargeback in Stripe clears nothing here.
//
// NO PRICE, NO FREE START. Without STRIPE_SECRET_KEY and STRIPE_VERIFY_PRICE_ID
// a non-member with no starts left is told checkout is not available and no
// Didit session is created.
//
// The webhook confirms the price from Stripe's own line items for the session
// (GET /v1/checkout/sessions/:id/line_items, injected), not from anything the
// browser sent. One row per checkout session id, so a repeat delivery grants once.
export const VERIFY_PRICE_LABEL = "$3";
export const VERIFY_STARTS = 3;
// A member's Didit starts are paid by PolitiDex, up to this many in all per
// account (voice_verify_member_starts). After that: contact PolitiDex.
export const MEMBER_VERIFY_STARTS = 10;
export const VERIFY_EVENTS = ["checkout.session.completed", "checkout.session.async_payment_succeeded"];

// The server's lines for the one-time check. None says "member": the board's
// composer drops any refusal that does.
export const VERIFY_COPY = {
  signedOut: "Sign in to pay for the ID and address check.",
  unavailable: "Verification checkout isn't available right now. Please try again later.",
  included: "Your $20 yearly plan already includes the ID and address check. Press Prove you live here on your district board.",
  verified: "Your ID and address check is already done.",
  hasTries: (n) => `You have ${n} ${n === 1 ? "try" : "tries"} left for the ID and address check. ` +
    "Press Prove you live here on your district board.",
};

// Checkout is on only with the secret key AND a one-time price that is not
// the year's price.
export function verifyConfigured(cfg) {
  return !!(cfg && cfg.secretKey && cfg.verifyPriceId && cfg.verifyPriceId !== cfg.priceId);
}

// Where Stripe sends the reader back: a district board, /usa, or /me. Nothing
// else, so the return address is never an open redirect.
export function verifyReturnPath(p) {
  const s = String(p == null ? "" : p);
  return /^\/(?:district\/[a-z0-9][a-z0-9-]{0,80}|usa|me)$/.test(s) ? s : "/me";
}

// The caller's starts left, failing to 0 on a missing dep or a lookup error.
export async function verifyTriesFor(deps, user) {
  if (!deps || typeof deps.findVerifyCredit !== "function") return 0;
  if (!user || user.isAnonymous || !user.uid) return 0;
  try {
    const n = Math.floor(Number(await deps.findVerifyCredit(accountHash(user.uid))));
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

// Whether the caller's check is already done (optional dep), failing to false.
async function verifiedFor(deps, user) {
  if (!deps || typeof deps.alreadyVerified !== "function") return false;
  try { return !!(await deps.alreadyVerified(user.uid)); } catch { return false; }
}

// POST /api/membership { kind: "verify", return? } → { url } to Stripe Checkout.
// Starting checkout writes nothing.
async function verifyCheckout(req, deps, user, signedIn, body) {
  if (!signedIn) return json({ error: VERIFY_COPY.signedOut, code: "signed_out" }, 403);
  if (deps.limit) {
    const limited = await deps.limit(req, user);
    if (limited) return limited;
  }
  // Nobody pays for what they already have.
  if (await memberFor(deps, user)) return json({ included: true, message: VERIFY_COPY.included }, 200);
  if (await verifiedFor(deps, user)) return json({ verified: true, message: VERIFY_COPY.verified }, 200);
  const tries = await verifyTriesFor(deps, user);
  if (tries > 0) return json({ tries, message: VERIFY_COPY.hasTries(tries) }, 200);

  const cfg = (await deps.config()) || {};
  if (!verifyConfigured(cfg)) {
    return json({ error: VERIFY_COPY.unavailable, code: "verify_checkout_unavailable" }, 503);
  }
  const hash = accountHash(user.uid);
  const origin = String(deps.origin(req) || "").replace(/\/+$/, "");
  const back = verifyReturnPath(body && body.return);
  const params = {
    mode: "payment",
    "line_items[0][price]": cfg.verifyPriceId,
    "line_items[0][quantity]": "1",
    success_url: `${origin}${back}?verify=paid`,
    cancel_url: `${origin}${back}?verify=cancelled`,
    client_reference_id: hash,
    "metadata[account]": hash,
    "metadata[kind]": "verify",
  };
  let res;
  try { res = await deps.createCheckout(params, cfg.secretKey); } catch { res = null; }
  const url = res && res.ok && res.data && res.data.url;
  if (typeof url !== "string" || !/^https:\/\//.test(url)) {
    return json({ error: VERIFY_COPY.unavailable, code: "verify_checkout_unavailable" }, 502);
  }
  return json({ url }, 200);
}

// What a signed checkout event would grant, or { write: false, reason }. Pure
// over the event and the line items Stripe reports for the session.
export function decideVerify(event, items, cfg) {
  if (!cfg || !cfg.verifyPriceId || cfg.verifyPriceId === cfg.priceId) return { write: false, reason: "verify_off" };
  if (!event || !VERIFY_EVENTS.includes(event.type)) return { write: false, reason: "ignored_event" };
  const s = event.data && event.data.object;
  if (!s || typeof s !== "object" || typeof s.id !== "string" || !s.id) return { write: false, reason: "malformed" };
  if (s.mode !== "payment") return { write: false, reason: "wrong_mode" };
  if (s.payment_status !== "paid") return { write: false, reason: "pending" };
  const hash = s.metadata && s.metadata.account;
  if (!s.metadata || s.metadata.kind !== "verify" || !isAccountHash(hash) || s.client_reference_id !== hash) {
    return { write: false, reason: "no_account" };
  }
  const list = Array.isArray(items) ? items : [];
  const one = list.length === 1 && list[0] && list[0].price && list[0].price.id === cfg.verifyPriceId &&
    Number(list[0].quantity) === 1;
  if (!one) return { write: false, reason: "wrong_price" };
  return { write: true, row: { accountHash: hash, checkoutId: s.id, starts: VERIFY_STARTS } };
}

// deps (beside handleWebhook's):
//   config()                         → { …, secretKey, verifyPriceId }
//   listLineItems(sessionId, secretKey) → { ok, data: { data: [ { price: { id }, quantity } ] } }
//   grantVerifyCredit(row)           → boolean   (insert on checkout_id; false = already granted)
async function verifyWebhook(event, cfg, deps) {
  const pre = decideVerify(event, [{ price: { id: cfg.verifyPriceId }, quantity: 1 }], cfg);
  if (!pre.write) return json({ received: true, written: false, reason: pre.reason });
  // The price comes from Stripe, never from the event's metadata. A lookup that
  // cannot run is a 500, so Stripe delivers the event again later.
  if (!cfg.secretKey || typeof deps.listLineItems !== "function" || typeof deps.grantVerifyCredit !== "function") {
    return json({ received: false, error: "line items unavailable" }, 500);
  }
  let res;
  try { res = await deps.listLineItems(event.data.object.id, cfg.secretKey); } catch { res = null; }
  if (!res || !res.ok || !res.data || !Array.isArray(res.data.data)) {
    return json({ received: false, error: "line items unavailable" }, 500);
  }
  const d = decideVerify(event, res.data.data, cfg);
  if (!d.write) return json({ received: true, written: false, reason: d.reason });
  const fresh = await deps.grantVerifyCredit(d.row);
  if (!fresh) return json({ received: true, written: false, reason: "duplicate" });
  return json({ received: true, written: true, starts: d.row.starts });
}


// ─────────────────────────────────────────────────────────────────────────────
// GRAND JURY · ULTRA MEMBERSHIP ($50/yr) & COMPASS CREDIT TOP-OFF PACKS
// ─────────────────────────────────────────────────────────────────────────────
export const ULTRA_COPY = {
  signedOut: "Sign in to join " + ULTRA_MEMBERSHIP_DESCRIPTOR + ".",
  active: "You are already on " + ULTRA_MEMBERSHIP_DESCRIPTOR + ".",
  unavailable: ULTRA_MEMBERSHIP_DESCRIPTOR + " checkout is coming soon.",
};

export const PACK_COPY = {
  signedOut: "Sign in to buy Compass credit packs.",
  invalidPack: "Please choose a valid Compass credit pack (250, 500, or 1,200 credits).",
  unavailable: "Compass credit pack checkout is coming soon.",
};

export function ultraConfigured(cfg) {
  return !!(
    cfg &&
    cfg.secretKey &&
    cfg.ultraPriceId &&
    cfg.ultraPriceId !== cfg.priceId &&
    cfg.ultraPriceId !== cfg.verifyPriceId
  );
}

export function packPriceIdFor(cfg, packId) {
  if (!cfg || !cfg.secretKey || !cfg.creditPriceIds || !COMPASS_CREDIT_PACKS[packId]) return "";
  const pid = String(cfg.creditPriceIds[packId] || "").trim();
  if (!pid) return "";
  if (pid === cfg.priceId || pid === cfg.ultraPriceId || pid === cfg.verifyPriceId) return "";
  // Ensure distinct Stripe price IDs across packs so a webhook always maps unambiguously.
  for (const [k, v] of Object.entries(cfg.creditPriceIds)) {
    if (k !== packId && String(v || "").trim() === pid) return "";
  }
  return pid;
}

export function packCheckoutStatus(cfg) {
  return {
    pack_250: Boolean(packPriceIdFor(cfg, "pack_250")),
    pack_500: Boolean(packPriceIdFor(cfg, "pack_500")),
    pack_1200: Boolean(packPriceIdFor(cfg, "pack_1200")),
  };
}

async function ultraSubscriptionCheckout(req, deps, user, signedIn) {
  if (!signedIn) return json({ error: ULTRA_COPY.signedOut, code: "signed_out" }, 403);
  if (deps.limit) {
    const limited = await deps.limit(req, user);
    if (limited) return limited;
  }
  const currentTier = await tierFor(deps, user);
  if (currentTier === "ultra") {
    return json({ member: true, tier: "ultra", message: ULTRA_COPY.active }, 200);
  }
  const cfg = (await deps.config()) || {};
  if (!ultraConfigured(cfg)) {
    return json({ error: ULTRA_COPY.unavailable, code: "ultra_checkout_unavailable" }, 503);
  }
  const hash = accountHash(user.uid);
  const origin = String(deps.origin(req) || "").replace(/\/+$/, "");
  const params = {
    mode: "subscription",
    allow_promotion_codes: "true",
    payment_method_collection: "if_required",
    "line_items[0][price]": cfg.ultraPriceId,
    "line_items[0][quantity]": "1",
    success_url: `${origin}/me?membership=returned&plan=ultra`,
    cancel_url: `${origin}/me?membership=cancelled`,
    client_reference_id: hash,
    "metadata[account]": hash,
    "metadata[tier]": "ultra",
    "subscription_data[metadata][account]": hash,
    "subscription_data[metadata][tier]": "ultra",
  };
  let res;
  try { res = await deps.createCheckout(params, cfg.secretKey); } catch { res = null; }
  const url = res && res.ok && res.data && res.data.url;
  if (typeof url !== "string" || !/^https:\/\//.test(url)) {
    return json({ error: ULTRA_COPY.unavailable, code: "ultra_checkout_unavailable" }, 502);
  }
  return json({ url }, 200);
}

async function creditPackCheckout(req, deps, user, signedIn, body) {
  if (!signedIn) return json({ error: PACK_COPY.signedOut, code: "signed_out" }, 403);
  if (deps.limit) {
    const limited = await deps.limit(req, user);
    if (limited) return limited;
  }
  const packId = String((body && body.pack) || "").trim();
  const pack = COMPASS_CREDIT_PACKS[packId];
  if (!pack) {
    return json({ error: PACK_COPY.invalidPack, code: "invalid_pack" }, 400);
  }
  const cfg = (await deps.config()) || {};
  const priceId = packPriceIdFor(cfg, packId);
  if (!priceId) {
    return json({ error: PACK_COPY.unavailable, code: "pack_checkout_unavailable" }, 503);
  }
  const hash = accountHash(user.uid);
  const origin = String(deps.origin(req) || "").replace(/\/+$/, "");
  const params = {
    mode: "payment",
    "line_items[0][price]": priceId,
    "line_items[0][quantity]": "1",
    success_url: `${origin}/me?credits=paid`,
    cancel_url: `${origin}/me?credits=cancelled`,
    client_reference_id: hash,
    "metadata[account]": hash,
    "metadata[purpose]": "compass_credits",
    "metadata[pack]": packId,
  };
  let res;
  try { res = await deps.createCheckout(params, cfg.secretKey); } catch { res = null; }
  const url = res && res.ok && res.data && res.data.url;
  if (typeof url !== "string" || !/^https:\/\//.test(url)) {
    return json({ error: PACK_COPY.unavailable, code: "pack_checkout_unavailable" }, 502);
  }
  return json({ url }, 200);
}

// Pure decision for a Compass credit pack webhook event. The credit count is
// ALWAYS derived from Stripe's own line-item price ID, never from metadata.
export function decideCreditPack(event, items, cfg) {
  if (!event || typeof event !== "object" || !VERIFY_EVENTS.includes(event.type)) {
    return { write: false, reason: "ignored_event" };
  }
  const s = event.data && event.data.object;
  if (!s || typeof s !== "object" || typeof s.id !== "string" || !s.id) {
    return { write: false, reason: "malformed" };
  }
  if (s.mode !== "payment" || s.payment_status !== "paid") {
    return { write: false, reason: "unpaid" };
  }
  const meta = s.metadata || {};
  if (meta.purpose !== "compass_credits") return { write: false, reason: "wrong_purpose" };
  const hash = meta.account;
  if (!isAccountHash(hash)) return { write: false, reason: "no_account" };

  const list = Array.isArray(items) ? items : [];
  if (list.length !== 1 || !list[0] || !list[0].price || !list[0].price.id || Number(list[0].quantity) !== 1) {
    return { write: false, reason: "wrong_price" };
  }
  const linePriceId = String(list[0].price.id);
  let matchedPack = null;
  for (const pack of Object.values(COMPASS_CREDIT_PACKS)) {
    if (packPriceIdFor(cfg, pack.id) === linePriceId) {
      matchedPack = pack;
      break;
    }
  }
  if (!matchedPack) return { write: false, reason: "wrong_price" };
  return {
    write: true,
    row: {
      accountHash: hash,
      checkoutId: s.id,
      eventId: typeof event.id === "string" && event.id ? event.id : null,
      packId: matchedPack.id,
      credits: matchedPack.credits,
    },
  };
}

async function creditPackWebhook(event, cfg, deps) {
  const s = event && event.data && event.data.object;
  if (!s || typeof s.id !== "string" || !s.id) {
    return json({ received: true, written: false, reason: "malformed" });
  }
  if (s.mode !== "payment" || s.payment_status !== "paid") {
    return json({ received: true, written: false, reason: "unpaid" });
  }
  if (!isAccountHash(s.metadata && s.metadata.account)) {
    return json({ received: true, written: false, reason: "no_account" });
  }
  if (!cfg.secretKey || typeof deps.listLineItems !== "function" || typeof deps.grantCompassCredits !== "function") {
    return json({ received: false, error: "line items unavailable" }, 500);
  }
  let res;
  try { res = await deps.listLineItems(s.id, cfg.secretKey); } catch { res = null; }
  if (!res || !res.ok || !res.data || !Array.isArray(res.data.data)) {
    return json({ received: false, error: "line items unavailable" }, 500);
  }
  const d = decideCreditPack(event, res.data.data, cfg);
  if (!d.write) return json({ received: true, written: false, reason: d.reason });
  const fresh = await deps.grantCompassCredits(d.row);
  if (!fresh) return json({ received: true, written: false, reason: "duplicate" });
  return json({ received: true, written: true, pack: d.row.packId, credits: d.row.credits });
}
