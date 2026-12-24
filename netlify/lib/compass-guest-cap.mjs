// ─────────────────────────────────────────────────────────────────────────────
// Compass Phase 4 — Guest-taste → Join the People daily/monthly cap
// ─────────────────────────────────────────────────────────────────────────────
// Visitors who are not signed in ("cookie guests") get a real taste of Compass:
// a small daily and monthly allowance of AI replies. When that taste is used up,
// the server answers with a structured, warm cap payload that points to
// Join the People. Signed-in accounts are never subject to the guest cap; they
// keep the existing monthly refill flow untouched.
//
// Days and months roll over at midnight Mountain time (America/Denver), the same
// clock the District Voice daily caps use (netlify/lib/membership-core.mjs).
//
// Guest taste numbers are a starting point for Colt to tune (the Dec 20 parked
// note left the exact guest turn count open). Deterministic Compass turns
// (page navigation, entity jumps, Sunlight answers, how-to answers) never call
// the model and never spend a guest turn.

import crypto from "node:crypto";

export const GUEST_TASTE_DAILY_TURNS = 5;
export const GUEST_TASTE_MONTHLY_TURNS = 15;
export const GUEST_CAP_TZ = "America/Denver";
export const GUEST_CAP_CTA_URL = "/me.html#pdx-me-membership";
export const GUEST_CAP_CTA_LABEL = "Join the People";
export const GUEST_USAGE_STORE = "compass-guest-taste";

function partsIn(now, tz) {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  const out = {};
  for (const p of fmt.formatToParts(now)) if (p.type !== "literal") out[p.type] = Number(p.value);
  return out;
}

function offsetMs(instant, tz) {
  const p = partsIn(instant, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

// UTC instant of local midnight in tz for the given local calendar date.
function zonedMidnight(y, m, d, tz) {
  const guess = Date.UTC(y, m - 1, d, 0, 0, 0);
  let t = guess - offsetMs(new Date(guess), tz);
  t = guess - offsetMs(new Date(t), tz);
  return new Date(t);
}

export function guestDayKey(now = new Date(), tz = GUEST_CAP_TZ) {
  const p = partsIn(now, tz);
  return p.year + "-" + String(p.month).padStart(2, "0") + "-" + String(p.day).padStart(2, "0");
}

export function guestMonthKey(now = new Date(), tz = GUEST_CAP_TZ) {
  const p = partsIn(now, tz);
  return p.year + "-" + String(p.month).padStart(2, "0");
}

export function nextDayReset(now = new Date(), tz = GUEST_CAP_TZ) {
  const p = partsIn(now, tz);
  const next = new Date(Date.UTC(p.year, p.month - 1, p.day + 1));
  return zonedMidnight(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate(), tz);
}

export function nextMonthReset(now = new Date(), tz = GUEST_CAP_TZ) {
  const p = partsIn(now, tz);
  const y = p.month === 12 ? p.year + 1 : p.year;
  const m = p.month === 12 ? 1 : p.month + 1;
  return zonedMidnight(y, m, 1, tz);
}

/** Storage key for a guest: hashed IP, never the raw address. */
export function guestUsageKey(ip) {
  return "ip-" + crypto.createHash("sha256").update("compass-guest:" + String(ip || "unknown")).digest("hex").slice(0, 40);
}

/** Normalize a stored record to the current day/month (stale windows reset to 0). */
export function normalizeGuestUsage(raw, now = new Date()) {
  const dayKey = guestDayKey(now);
  const monthKey = guestMonthKey(now);
  const r = raw && typeof raw === "object" ? raw : {};
  const dayUsed = r.dayKey === dayKey && Number.isFinite(Number(r.dayUsed)) ? Math.max(0, Math.floor(Number(r.dayUsed))) : 0;
  const monthUsed = r.monthKey === monthKey && Number.isFinite(Number(r.monthUsed)) ? Math.max(0, Math.floor(Number(r.monthUsed))) : 0;
  return { dayKey, dayUsed, monthKey, monthUsed };
}

/**
 * Evaluate the guest taste. Monthly is checked first (a monthly cap outlasts the
 * daily reset, so its reset time is the honest one to show).
 */
export function evaluateGuestTaste(raw, now = new Date(), caps = {}) {
  const dailyLimit = Number.isFinite(caps.daily) ? caps.daily : GUEST_TASTE_DAILY_TURNS;
  const monthlyLimit = Number.isFinite(caps.monthly) ? caps.monthly : GUEST_TASTE_MONTHLY_TURNS;
  const u = normalizeGuestUsage(raw, now);
  const monthlyHit = u.monthUsed >= monthlyLimit;
  const dailyHit = u.dayUsed >= dailyLimit;
  const period = monthlyHit ? "monthly" : dailyHit ? "daily" : null;
  return {
    allowed: !period,
    capped: Boolean(period),
    scope: "guest",
    period,
    limit: monthlyHit ? monthlyLimit : dailyLimit,
    used: monthlyHit ? u.monthUsed : u.dayUsed,
    daily: { limit: dailyLimit, used: u.dayUsed, resetAt: nextDayReset(now).toISOString() },
    monthly: { limit: monthlyLimit, used: u.monthUsed, resetAt: nextMonthReset(now).toISOString() },
    resetAt: (monthlyHit ? nextMonthReset(now) : nextDayReset(now)).toISOString(),
    usage: u,
  };
}

/** Count one AI reply against the guest taste. */
export function recordGuestTasteTurn(raw, now = new Date()) {
  const u = normalizeGuestUsage(raw, now);
  return { ...u, dayUsed: u.dayUsed + 1, monthUsed: u.monthUsed + 1 };
}

function resetWords(iso) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: GUEST_CAP_TZ, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
    }).format(new Date(iso)) + " MT";
  } catch {
    return "the next reset";
  }
}

export function guestCapReply(ev) {
  const when = ev.period === "monthly" ? "this month's" : "today's";
  return "That's " + when + " guest taste of Compass AI used up. Thanks for trying it out! " +
    "Everything on PolitiDex stays free to browse, and Compass can still take you to pages, bills, and profiles. " +
    "Join the People (free) to unlock a bigger daily and monthly Compass allowance. Your guest taste opens up again " +
    resetWords(ev.resetAt) + ".";
}

/** Structured cap payload the overlay turns into the Join the People card. */
export function buildGuestCapResponse(ev, transcript = null, budget = null) {
  const meta = {
    capped: true,
    scope: "guest",
    period: ev.period,
    limit: ev.limit,
    used: ev.used,
    daily: ev.daily,
    monthly: ev.monthly,
    resetAt: ev.resetAt,
    ctaUrl: GUEST_CAP_CTA_URL,
    ctaLabel: GUEST_CAP_CTA_LABEL,
  };
  return {
    mode: "frontier",
    interrupted: false,
    fallback_to_manual: false,
    guest_capped: true,
    capped: true,
    scope: "guest",
    period: ev.period,
    limit: ev.limit,
    used: ev.used,
    resetAt: ev.resetAt,
    ctaUrl: GUEST_CAP_CTA_URL,
    ctaLabel: GUEST_CAP_CTA_LABEL,
    guest_cap: meta,
    transcript: transcript ? String(transcript) : null,
    reply: guestCapReply(ev),
    active_topic_key: null,
    proposed_stance: null,
    suggested_topics: [],
    actions: [],
    budget: budget || null,
    saved: false,
  };
}

/** Remaining-taste metadata attached to normal guest replies. */
export function guestTasteMeta(ev) {
  return {
    capped: false,
    scope: "guest",
    daily: ev.daily,
    monthly: ev.monthly,
    ctaUrl: GUEST_CAP_CTA_URL,
    ctaLabel: GUEST_CAP_CTA_LABEL,
  };
}
