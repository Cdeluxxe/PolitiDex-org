// ─────────────────────────────────────────────────────────────────────────────
// Compass Usage Caps, Tiers & Credit Top-Off Packs
// ─────────────────────────────────────────────────────────────────────────────
// 4-tier Compass usage caps + non-expiring credit top-off packs (Colt, Jan 1 2027):
//   Tier 1  Guest (signed out)                 20 answers/month, no daily cap       -> Join the People
//                                              (18 general + 2 reserved for signup / stance saving)
//   Tier 2  Join the People (free account)     14 credits/week (+rollover, bank max 28), 60 credits/month backstop
//   Tier 3  Membership ($20/yr, base)          35 credits/week (+rollover, bank max 70), 150 credits/month backstop
//   Tier 4  Grand Jury · Ultra ($50/yr, ultra) 100 credits/day, 700 credits/month  -> Credit top-off packs
//
// Credit weights (free accounts, Membership, Grand Jury · Ultra & all top-off packs):
//   Text reply  = 1 credit
//   Voice reply = 2 credits
//   Guests count replies (each real answer = 1), since they have no account to bank against.
//
// Weekly allowance (Colt, Jan 1 2027, 10:27 PM MT) for free accounts and Membership:
//   Weeks run Monday 00:00 MT to the next Monday 00:00 MT.
//   Unused credits from the previous week carry into the current week only;
//   anything older expires. balance = this week's allowance
//     + min(last week's unused, one week's allowance) - this week's spend.
//   Max bank = 2x the weekly amount (28 free, 70 Membership). No daily cap.
//   Computed from stored usage on each request; no cron needed.
//
// Credit top-off packs (never expire, account-tied, any signed-in tier):
//   250 credits ($3.30), 500 credits ($5.50), 1,200 credits ($11).
//   Spent ONLY after the tier's daily or monthly allowance runs out.
//   Packs can go past the tier's daily cap up to PACK_DAILY_ABUSE_CEILING (200
//   pack credits per Mountain-time day) so paying users aren't locked out by a
//   daily tier cap while still protecting against runaway loops or account abuse.
//
// Days and months roll over at midnight Mountain time (America/Denver), the same
// clock the District Voice daily caps use (netlify/lib/membership-core.mjs).
// Deterministic Compass turns (page navigation, entity jumps, Sunlight answers,
// how-to answers), scripted tour lines, and fillers never call the model and
// never spend a reply or credit.

import crypto from "node:crypto";

// Keep the $20 tier's display name in one constant so it can be renamed later
// (e.g. to "Constituent") without hunting across files.
export const BASE_MEMBERSHIP_LABEL = "Membership";
export const ULTRA_MEMBERSHIP_LABEL = "Grand Jury";
export const ULTRA_MEMBERSHIP_DESCRIPTOR = "Grand Jury · Ultra membership";

export const COMPASS_MEMBERSHIP_ANNUAL_USD = 20;
export const COMPASS_ULTRA_ANNUAL_USD = 50;

export const COMPASS_TEXT_CREDIT_COST = 1;
export const COMPASS_VOICE_CREDIT_COST = 2;
export const COMPASS_CREDIT_DISCLOSURE = "Voice replies use 2 credits, text replies use 1.";

// Guests (Colt, Jan 1 2027, 10:31 PM MT): a monthly pool of 20 AI answers per
// Mountain-time calendar month, with NO daily cap. Each answer counts as 1,
// text or voice. 18 are general answers; the last 2 are reserved for helping
// the guest sign up, finish their profile and save their stance.
// Worst case about $2.04/yr per guest, all voice at 0.85¢ per answer
//   (20 answers/month x 12 = 240 answers x $0.0085 ≈ $2.04).
export const GUEST_MONTHLY_ANSWERS = 20;
export const GUEST_GENERAL_ANSWERS = 18;
export const GUEST_RESERVED_JOIN_ANSWERS = GUEST_MONTHLY_ANSWERS - GUEST_GENERAL_ANSWERS; // 2
// Back-compat aliases.
export const GUEST_TASTE_DAILY_TURNS = GUEST_MONTHLY_ANSWERS;
export const GUEST_TASTE_MONTHLY_TURNS = GUEST_MONTHLY_ANSWERS;
export const GUEST_CAP_TZ = "America/Denver";
export const GUEST_CAP_CTA_URL = "/me.html#pdx-me-membership";
export const GUEST_CAP_CTA_LABEL = "Join the People";
export const GUEST_USAGE_STORE = "compass-guest-taste";

// Tier 2: free signed-in "Join the People" accounts — weekly credits with rollover.
// Worst-case cost per free account per year, all voice at about 0.425¢ per credit:
//   14 credits/week x 52 weeks = 728 credits ≈ $3.09 (monthly backstop 60 x 12 = 720 ≈ $3.06),
//   under Colt's $10/account/year ceiling.
export const FREE_ACCOUNT_WEEKLY_CREDITS = 14;
export const FREE_ACCOUNT_BANK_MAX_CREDITS = FREE_ACCOUNT_WEEKLY_CREDITS * 2; // 28
export const FREE_ACCOUNT_MONTHLY_CREDITS = 60;
// Back-compat aliases (the daily cap was replaced by the weekly bank).
export const FREE_ACCOUNT_MONTHLY_TURNS = FREE_ACCOUNT_MONTHLY_CREDITS;
export const ACCOUNT_CAP_CTA_URL = "/me.html#pdx-me-membership";
export const ACCOUNT_CAP_CTA_LABEL = "See " + BASE_MEMBERSHIP_LABEL + " & Credit Packs";

// Tier 3: Base Membership ($20/yr) — weekly credits with rollover.
// Worst-case cost per member per year, all voice at about 0.425¢ per credit:
//   35 credits/week x 52 weeks = 1,820 credits ≈ $7.74 (monthly backstop 150 x 12 = 1,800 ≈ $7.65),
//   under Colt's $10/account/year ceiling.
export const BASE_MEMBER_WEEKLY_CREDITS = 35;
export const BASE_MEMBER_BANK_MAX_CREDITS = BASE_MEMBER_WEEKLY_CREDITS * 2; // 70
export const BASE_MEMBER_MONTHLY_CREDITS = 150;
export const BASE_MEMBER_MONTHLY_TURNS = BASE_MEMBER_MONTHLY_CREDITS;
export const MEMBER_CAP_CTA_URL = "/me.html#pdx-me-membership";
export const MEMBER_CAP_CTA_LABEL = "Upgrade to " + ULTRA_MEMBERSHIP_LABEL + " or Buy Credits";

// Tier 4: Grand Jury · Ultra membership ($50/yr) — credit-based.
export const ULTRA_MEMBER_DAILY_CREDITS = 100;
export const ULTRA_MEMBER_MONTHLY_CREDITS = 700;
export const ULTRA_CAP_CTA_URL = "/me.html#pdx-me-compass-packs";
export const ULTRA_CAP_CTA_LABEL = "Buy Credit Packs";

// Abuse ceiling on top-off pack spending in a single Mountain-time day.
// Packs may bypass the tier's daily cap up to this ceiling.
export const PACK_DAILY_ABUSE_CEILING = 200;

export const COMPASS_CREDIT_PACKS = Object.freeze({
  pack_250: Object.freeze({
    id: "pack_250",
    credits: 250,
    priceUsd: 3.3,
    priceLabel: "$3.30",
    label: "250 credits — $3.30",
    envVar: "STRIPE_PRICE_CREDITS_250",
  }),
  pack_500: Object.freeze({
    id: "pack_500",
    credits: 500,
    priceUsd: 5.5,
    priceLabel: "$5.50",
    label: "500 credits — $5.50",
    envVar: "STRIPE_PRICE_CREDITS_500",
  }),
  pack_1200: Object.freeze({
    id: "pack_1200",
    credits: 1200,
    priceUsd: 11,
    priceLabel: "$11",
    label: "1,200 credits — $11",
    envVar: "STRIPE_PRICE_CREDITS_1200",
  }),
});

export const COMPASS_CREDIT_PACK_LIST = Object.freeze([
  COMPASS_CREDIT_PACKS.pack_250,
  COMPASS_CREDIT_PACKS.pack_500,
  COMPASS_CREDIT_PACKS.pack_1200,
]);

export const COMPASS_USAGE_TIERS = Object.freeze({
  guest: Object.freeze({
    scope: "guest",
    label: "Guest",
    unit: "answers",
    period: "monthly",
    general: GUEST_GENERAL_ANSWERS,
    reserved: GUEST_RESERVED_JOIN_ANSWERS,
    daily: GUEST_MONTHLY_ANSWERS,
    monthly: GUEST_MONTHLY_ANSWERS,
    ctaUrl: GUEST_CAP_CTA_URL,
    ctaLabel: GUEST_CAP_CTA_LABEL,
  }),
  account: Object.freeze({
    scope: "account",
    label: "Free account",
    unit: "credits",
    period: "weekly",
    weekly: FREE_ACCOUNT_WEEKLY_CREDITS,
    daily: FREE_ACCOUNT_WEEKLY_CREDITS,
    monthly: FREE_ACCOUNT_MONTHLY_CREDITS,
    ctaUrl: ACCOUNT_CAP_CTA_URL,
    ctaLabel: ACCOUNT_CAP_CTA_LABEL,
  }),
  member: Object.freeze({
    scope: "member",
    label: BASE_MEMBERSHIP_LABEL,
    unit: "credits",
    period: "weekly",
    weekly: BASE_MEMBER_WEEKLY_CREDITS,
    daily: BASE_MEMBER_WEEKLY_CREDITS,
    monthly: BASE_MEMBER_MONTHLY_CREDITS,
    ctaUrl: MEMBER_CAP_CTA_URL,
    ctaLabel: MEMBER_CAP_CTA_LABEL,
  }),
  ultra: Object.freeze({
    scope: "ultra",
    label: ULTRA_MEMBERSHIP_DESCRIPTOR,
    shortLabel: ULTRA_MEMBERSHIP_LABEL,
    unit: "credits",
    daily: ULTRA_MEMBER_DAILY_CREDITS,
    monthly: ULTRA_MEMBER_MONTHLY_CREDITS,
    ctaUrl: ULTRA_CAP_CTA_URL,
    ctaLabel: ULTRA_CAP_CTA_LABEL,
  }),
});

export function normalizeTierScope(scope) {
  const s = String(scope || "").toLowerCase();
  if (s === "ultra" || s === "member" || s === "account") return s;
  return "guest";
}

export function turnCreditCost(mode) {
  return String(mode || "").toLowerCase() === "voice" ? COMPASS_VOICE_CREDIT_COST : COMPASS_TEXT_CREDIT_COST;
}

export function isWeeklyTier(scope) {
  const s = normalizeTierScope(scope);
  return s === "account" || s === "member";
}

// Guests count replies (1 each). Every signed-in tier counts credits:
// text = 1, voice = 2.
export function turnTierCost(scope, mode) {
  return normalizeTierScope(scope) === "guest" ? 1 : turnCreditCost(mode);
}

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

function localDateParts(now, tz) {
  const p = partsIn(now, tz);
  return { y: p.year, m: p.month, d: p.day };
}

function ymd(dt) {
  return dt.getUTCFullYear() + "-" + String(dt.getUTCMonth() + 1).padStart(2, "0") + "-" + String(dt.getUTCDate()).padStart(2, "0");
}

/** Monday (Mountain-time calendar date, YYYY-MM-DD) of the week containing now. */
export function guestWeekKey(now = new Date(), tz = GUEST_CAP_TZ) {
  const { y, m, d } = localDateParts(now, tz);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 Sun .. 6 Sat
  const sinceMonday = (dow + 6) % 7;
  return ymd(new Date(Date.UTC(y, m - 1, d - sinceMonday)));
}

/** Monday key of the week before the given Monday key. */
export function previousWeekKey(weekKey) {
  const [y, m, d] = String(weekKey).split("-").map(Number);
  return ymd(new Date(Date.UTC(y, m - 1, d - 7)));
}

/** Next Monday 00:00 Mountain time after now (the weekly reset). */
export function nextWeekReset(now = new Date(), tz = GUEST_CAP_TZ) {
  const [y, m, d] = guestWeekKey(now, tz).split("-").map(Number);
  return zonedMidnight(y, m, d + 7, tz);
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

/** Storage key for a signed-in account: hashed uid, never the raw uid. */
export function accountUsageKey(uid) {
  return "acct-" + crypto.createHash("sha256").update("compass-account:" + String(uid || "unknown")).digest("hex").slice(0, 40);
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
  const sameDay = r.dayKey === dayKey;
  const dayUsed = sameDay && Number.isFinite(Number(r.dayUsed)) ? Math.max(0, Math.floor(Number(r.dayUsed))) : 0;
  const packDayUsed = sameDay && Number.isFinite(Number(r.packDayUsed)) ? Math.max(0, Math.floor(Number(r.packDayUsed))) : 0;
  const monthUsed = r.monthKey === monthKey && Number.isFinite(Number(r.monthUsed)) ? Math.max(0, Math.floor(Number(r.monthUsed))) : 0;
  // Weekly bank (free accounts + Membership). Kept raw here; rollWeeklyUsage()
  // moves it onto the current Monday-based week with the tier's allowance.
  const weekKey = typeof r.weekKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.weekKey) ? r.weekKey : null;
  const num = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.floor(Number(v))) : 0);
  return {
    dayKey, dayUsed, monthKey, monthUsed, packDayUsed,
    weekKey,
    weekUsed: weekKey ? num(r.weekUsed) : 0,
    weekCarry: weekKey ? num(r.weekCarry) : 0,
    prevWeekKey: weekKey && typeof r.prevWeekKey === "string" ? r.prevWeekKey : null,
    prevWeekLeft: weekKey ? num(r.prevWeekLeft) : 0,
    // Guest monthly pool split: general answers vs reserved signup/stance answers.
    guestGeneralUsed: r.monthKey === monthKey ? num(r.guestGeneralUsed) : 0,
    guestReservedUsed: r.monthKey === monthKey ? num(r.guestReservedUsed) : 0,
  };
}

/** Guest bucket counts for the current month, tolerant of older records. */
export function guestBuckets(u) {
  const r = u && typeof u === "object" ? u : {};
  const total = Math.max(0, Math.floor(Number(r.monthUsed) || 0));
  let general = Math.max(0, Math.floor(Number(r.guestGeneralUsed) || 0));
  let reserved = Math.max(0, Math.floor(Number(r.guestReservedUsed) || 0));
  // Older records only stored monthUsed: treat those as general answers.
  if (general + reserved < total) general = total - reserved;
  return { general, reserved, total: general + reserved };
}

const GUEST_FLOW_RE = /\b(sign ?up|sign me up|join the people|create (a |my |an )?(free )?account|make an account|finish (my )?profile|save (my |this |that )?stance|draft (a |my )?stance|confirm (my |this )?stance)\b/i;

/**
 * True when a guest turn belongs to the signup / stance-saving flow, the only
 * place the 2 reserved guest answers may be spent. The client sends
 * guestFlow: "signup" | "stance" (after tapping the join offer, while a Compass
 * stance draft is waiting, or on the Your Stances draft page).
 */
export function isGuestSignupFlow(body) {
  const b = body && typeof body === "object" ? body : {};
  const f = String(b.guestFlow || "").toLowerCase();
  if (f === "signup" || f === "stance" || b.joinFlow === true) return true;
  const text = String(b.message || "");
  return GUEST_FLOW_RE.test(text);
}

/**
 * Weekly bank for free accounts and Membership, rolled onto the current
 * Monday 00:00 MT week from stored usage (no cron):
 *   carry   = min(last week's unused, one week's allowance)   [0 if last week had no record]
 *   balance = weekly allowance + carry - this week's spend
 * Unused credits older than the previous week expire.
 */
export function rollWeeklyUsage(u, now = new Date(), weeklyAllowance = 0) {
  const wk = guestWeekKey(now);
  const prev = previousWeekKey(wk);
  const allow = Math.max(0, Math.floor(Number(weeklyAllowance) || 0));
  const r = u && typeof u === "object" ? u : {};
  if (r.weekKey === wk) {
    return {
      weekKey: wk,
      weekUsed: Math.max(0, Math.floor(Number(r.weekUsed) || 0)),
      weekCarry: Math.min(allow, Math.max(0, Math.floor(Number(r.weekCarry) || 0))),
      prevWeekKey: r.prevWeekKey || null,
      prevWeekLeft: Math.max(0, Math.floor(Number(r.prevWeekLeft) || 0)),
    };
  }
  let carry = 0;
  let prevLeft = 0;
  if (r.weekKey === prev) {
    // Last week's bank was last week's allowance + what it carried in.
    const lastCarry = Math.min(allow, Math.max(0, Math.floor(Number(r.weekCarry) || 0)));
    prevLeft = Math.max(0, allow + lastCarry - Math.max(0, Math.floor(Number(r.weekUsed) || 0)));
    carry = Math.min(prevLeft, allow);
  }
  // Stored week older than last week (or none): last week was unused only if it
  // was never recorded, which means no spend, but there is also no record of a
  // carry into it from the week before that we can trust beyond one allowance.
  // A gap of a full unused week leaves last week with allowance + carry(<=allow),
  // so its unused >= allowance and the carry into this week is one allowance.
  else if (r.weekKey && r.weekKey < prev) {
    prevLeft = allow * 2;
    carry = allow;
  }
  return { weekKey: wk, weekUsed: 0, weekCarry: carry, prevWeekKey: r.weekKey ? prev : null, prevWeekLeft: prevLeft };
}

/**
 * Evaluate a tier's allowance and optional top-off pack balance.
 *   Guest / Grand Jury · Ultra: daily & monthly caps.
 *   Free account / Membership: weekly bank with one-week rollover (Monday
 *   00:00 MT weeks) plus a monthly backstop. No daily cap.
 * Spending order:
 *   1. Tier allowance (if room for this turn's cost).
 *   2. Non-expiring top-off pack credits (signed-in tiers only, after the tier
 *      allowance runs out), up to PACK_DAILY_ABUSE_CEILING/day.
 *   3. Otherwise capped, with the tier's next-step CTA.
 */
export function evaluateGuestTaste(raw, now = new Date(), caps = {}) {
  const scope = normalizeTierScope(caps.scope);
  const tier = COMPASS_USAGE_TIERS[scope];
  const weekly = isWeeklyTier(scope);
  const dailyLimit = Number.isFinite(caps.daily) ? caps.daily : tier.daily;
  const monthlyLimit = Number.isFinite(caps.monthly) ? caps.monthly : tier.monthly;
  const weeklyAllowance = weekly ? (Number.isFinite(caps.weekly) ? caps.weekly : tier.weekly) : 0;
  const mode = String(caps.mode || "turn").toLowerCase();
  const creditCost = turnCreditCost(mode);
  const tierCost = turnTierCost(scope, mode);
  const packCredits = scope === "guest" ? 0 : Math.max(0, Math.floor(Number(caps.packCredits) || 0));
  const packDailyCeiling = Number.isFinite(caps.packDailyCeiling) ? caps.packDailyCeiling : PACK_DAILY_ABUSE_CEILING;

  const base = normalizeGuestUsage(raw, now);
  const w = weekly ? rollWeeklyUsage(base, now, weeklyAllowance) : null;
  const u = w ? { ...base, ...w } : base;
  const weekBank = weekly ? weeklyAllowance + w.weekCarry : 0;
  const weekLeft = weekly ? Math.max(0, weekBank - w.weekUsed) : 0;

  const guest = scope === "guest";
  const gb = guest ? guestBuckets(u) : null;
  const guestFlow = guest && caps.guestFlow === true;
  // Guests: no daily cap. 18 general answers; the 2 reserved answers only in
  // the signup / stance-saving flow.
  const guestGeneralOpen = guest && gb.general < GUEST_GENERAL_ANSWERS;
  const guestReservedOpen = guest && gb.reserved < GUEST_RESERVED_JOIN_ANSWERS && gb.total < GUEST_MONTHLY_ANSWERS;
  const guestBucket = !guest ? null : guestGeneralOpen ? "general" : (guestFlow && guestReservedOpen) ? "reserved" : null;

  const monthlyHit = guest ? false : u.monthUsed + tierCost > monthlyLimit;
  const dailyHit = weekly || guest ? false : u.dayUsed + tierCost > dailyLimit;
  const weeklyHit = weekly ? w.weekUsed + tierCost > weekBank : false;
  const guestHit = guest && !guestBucket;
  const tierExhausted = monthlyHit || dailyHit || weeklyHit || guestHit;

  const dayResetIso = nextDayReset(now).toISOString();
  const weekResetIso = nextWeekReset(now).toISOString();
  const monthResetIso = nextMonthReset(now).toISOString();

  let allowed = !tierExhausted;
  let source = !tierExhausted ? "tier" : null;
  let period = monthlyHit ? "monthly" : weeklyHit ? "weekly" : dailyHit ? "daily" : guestHit ? (gb.total >= GUEST_MONTHLY_ANSWERS ? "monthly" : "guest_join") : null;
  let resetAt = monthlyHit || guestHit ? monthResetIso : weeklyHit ? weekResetIso : dayResetIso;

  if (tierExhausted && scope !== "guest" && packCredits >= creditCost) {
    if (u.packDayUsed + creditCost <= packDailyCeiling) {
      allowed = true;
      source = "pack";
      period = null;
    } else {
      allowed = false;
      source = null;
      period = "pack_daily_ceiling";
      resetAt = dayResetIso;
    }
  }

  const windowLimit = weekly ? weekBank : guest ? GUEST_MONTHLY_ANSWERS : dailyLimit;
  const windowUsed = weekly ? w.weekUsed : guest ? gb.total : u.dayUsed;
  return {
    allowed,
    capped: !allowed,
    source,
    tierExhausted,
    scope,
    tierLabel: tier.label,
    unit: tier.unit,
    mode,
    tierCost,
    creditCost,
    period,
    limit: period === "pack_daily_ceiling" ? packDailyCeiling : (monthlyHit ? monthlyLimit : windowLimit),
    used: period === "pack_daily_ceiling" ? u.packDayUsed : (monthlyHit ? u.monthUsed : windowUsed),
    // For weekly tiers `daily` mirrors the weekly bank so older clients still
    // show a sensible "left" figure; `weekly` carries the full breakdown.
    daily: weekly
      ? { limit: weekBank, used: w.weekUsed, resetAt: weekResetIso }
      : guest
        ? { limit: GUEST_MONTHLY_ANSWERS, used: gb.total, resetAt: monthResetIso }
        : { limit: dailyLimit, used: u.dayUsed, resetAt: dayResetIso },
    guest: guest
      ? {
          monthly: GUEST_MONTHLY_ANSWERS,
          general: GUEST_GENERAL_ANSWERS,
          reserved: GUEST_RESERVED_JOIN_ANSWERS,
          generalUsed: gb.general,
          reservedUsed: gb.reserved,
          used: gb.total,
          left: Math.max(0, GUEST_MONTHLY_ANSWERS - gb.total),
          bucket: guestBucket,
          reservedAvailable: !guestGeneralOpen && guestReservedOpen,
        }
      : null,
    guestBucket,
    weekly: weekly
      ? {
          allowance: weeklyAllowance,
          carriedOver: w.weekCarry,
          bank: weekBank,
          bankMax: weeklyAllowance * 2,
          used: w.weekUsed,
          left: weekLeft,
          weekKey: w.weekKey,
          resetAt: weekResetIso,
        }
      : null,
    monthly: { limit: monthlyLimit, used: u.monthUsed, resetAt: monthResetIso },
    packCredits,
    packDailyUsed: u.packDayUsed,
    packDailyCeiling,
    resetAt,
    usage: u,
  };
}

/** Count one real AI reply against the tier allowance or daily pack counter. */
export function recordGuestTasteTurn(raw, now = new Date(), opts = {}) {
  const u = normalizeGuestUsage(raw, now);
  const cost = Number.isFinite(Number(opts.cost)) && Number(opts.cost) > 0 ? Math.floor(Number(opts.cost)) : 1;
  if (opts && opts.source === "pack") {
    return { ...u, packDayUsed: u.packDayUsed + cost };
  }
  const scope = opts && opts.scope ? normalizeTierScope(opts.scope) : null;
  if (scope && isWeeklyTier(scope)) {
    const w = rollWeeklyUsage(u, now, COMPASS_USAGE_TIERS[scope].weekly);
    return { ...u, ...w, weekUsed: w.weekUsed + cost, monthUsed: u.monthUsed + cost };
  }
  if (scope === "guest") {
    const b = guestBuckets(u);
    if (b.general < GUEST_GENERAL_ANSWERS) {
      return { ...u, guestGeneralUsed: b.general + 1, guestReservedUsed: b.reserved, monthUsed: b.total + 1 };
    }
    return { ...u, guestGeneralUsed: b.general, guestReservedUsed: b.reserved + 1, monthUsed: b.total + 1 };
  }
  return { ...u, dayUsed: u.dayUsed + cost, monthUsed: u.monthUsed + cost };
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

/**
 * Options shown on the cap / join-offer card.
 * Guests see all three tiers; paid picks need an account, so their links carry
 * the chosen tier as ?intent= through sign-up, and /me auto-starts checkout.
 * Grand Jury is marked comingSoon unless its Stripe price is configured.
 */
export function capOptionsForScope(scope, opts = {}) {
  const s = normalizeTierScope(scope);
  const ultraSoon = opts.ultraCheckout === false;
  const join = {
    id: "free_account",
    label: "Join the People — free (" + FREE_ACCOUNT_WEEKLY_CREDITS + " a week)",
    url: "/?comment_signin=1&intent=join",
    requiresSignup: true,
  };
  const member = {
    id: "member",
    label: BASE_MEMBERSHIP_LABEL + " — $" + COMPASS_MEMBERSHIP_ANNUAL_USD + "/yr (" + BASE_MEMBER_WEEKLY_CREDITS + " a week)",
    url: s === "guest" ? "/me?intent=member" : "/me?intent=member",
    checkout: { kind: "member" },
    requiresSignup: s === "guest",
  };
  const ultra = {
    id: "ultra",
    label: ULTRA_MEMBERSHIP_LABEL + " · Ultra — $" + COMPASS_ULTRA_ANNUAL_USD + "/yr (" + ULTRA_MEMBER_MONTHLY_CREDITS + " credits a month)",
    url: "/me?intent=ultra",
    checkout: { kind: "ultra" },
    requiresSignup: s === "guest",
    comingSoon: ultraSoon,
  };
  const packs = {
    id: "packs",
    label: "Credit packs",
    url: s === "guest" ? "/me?intent=packs#pdx-me-compass-packs" : "/me.html#pdx-me-compass-packs",
    secondary: true,
    requiresSignup: s === "guest",
  };
  if (s === "guest") return { primary: [join, member, ultra], secondary: packs };
  if (s === "account") return { primary: [member, ultra], secondary: packs };
  if (s === "member") return { primary: [ultra], secondary: packs };
  return { primary: [], secondary: packs };
}

export function capNextStepForScope(scope) {
  const s = normalizeTierScope(scope);
  if (s === "guest") {
    return {
      kind: "join",
      headline: "Enjoying Compass? Join the People",
      ctaUrl: GUEST_CAP_CTA_URL,
      ctaLabel: GUEST_CAP_CTA_LABEL,
      options: ["free_account"],
    };
  }
  if (s === "account") {
    return {
      kind: "membership_or_packs",
      headline: "Want more Compass? See " + BASE_MEMBERSHIP_LABEL + " or Credit Packs",
      ctaUrl: ACCOUNT_CAP_CTA_URL,
      ctaLabel: ACCOUNT_CAP_CTA_LABEL,
      options: ["member", "ultra", "packs"],
    };
  }
  if (s === "member") {
    return {
      kind: "ultra_or_packs",
      headline: "Need more Compass? Upgrade to " + ULTRA_MEMBERSHIP_LABEL + " or add Credit Packs",
      ctaUrl: MEMBER_CAP_CTA_URL,
      ctaLabel: MEMBER_CAP_CTA_LABEL,
      options: ["ultra", "packs"],
    };
  }
  return {
    kind: "packs",
    headline: "Need more credits? Add a Compass Credit Pack",
    ctaUrl: ULTRA_CAP_CTA_URL,
    ctaLabel: ULTRA_CAP_CTA_LABEL,
    options: ["packs"],
  };
}

export function accountCapReply(ev) {
  if (ev.period === "pack_daily_ceiling") {
    return "You've reached today's safety ceiling for top-off pack credits (" + ev.packDailyCeiling + " credits/day). " +
      "Your remaining pack credits never expire and open up again " + resetWords(ev.resetAt) + ". " +
      "Everything on PolitiDex stays free to browse.";
  }
  const when = ev.period === "monthly" ? "this month's" : "this week's";
  return "You've used " + when + " free Join the People account allowance (" + ev.limit + " credits" +
    (ev.period === "monthly" ? "" : ", including any carried over from last week") + "). " +
    "Everything on PolitiDex stays free to browse, and Compass can still take you to pages, bills, and profiles. " +
    BASE_MEMBERSHIP_LABEL + " ($" + COMPASS_MEMBERSHIP_ANNUAL_USD + "/yr) gives you " + BASE_MEMBER_WEEKLY_CREDITS + " credits a week (unused credits carry over one week, up to " + BASE_MEMBER_BANK_MAX_CREDITS + "), " +
    ULTRA_MEMBERSHIP_DESCRIPTOR + " ($" + COMPASS_ULTRA_ANNUAL_USD + "/yr) gives you " + ULTRA_MEMBER_MONTHLY_CREDITS + " credits a month, or you can add non-expiring credit top-off packs. " +
    COMPASS_CREDIT_DISCLOSURE + " Your free allowance opens up again " +
    resetWords(ev.resetAt) + ".";
}

export function memberCapReply(ev) {
  if (ev.period === "pack_daily_ceiling") {
    return "You've reached today's safety ceiling for top-off pack credits (" + ev.packDailyCeiling + " credits/day). " +
      "Your remaining pack credits never expire and open up again " + resetWords(ev.resetAt) + ". " +
      "Everything on PolitiDex stays free to browse.";
  }
  const when = ev.period === "monthly" ? "this month's" : "this week's";
  return "You've used " + when + " " + BASE_MEMBERSHIP_LABEL + " Compass allowance (" + ev.limit + " credits" +
    (ev.period === "monthly" ? "" : ", including any carried over from last week") + "). " +
    "Everything on PolitiDex stays free to browse, and Compass can still take you to pages, bills, and profiles. " +
    "Upgrade to " + ULTRA_MEMBERSHIP_DESCRIPTOR + " ($" + COMPASS_ULTRA_ANNUAL_USD + "/yr: " + ULTRA_MEMBER_MONTHLY_CREDITS + " credits a month, " + ULTRA_MEMBER_DAILY_CREDITS + " a day) or add non-expiring credit top-off packs to keep going. " +
    COMPASS_CREDIT_DISCLOSURE + " Your " + BASE_MEMBERSHIP_LABEL + " allowance opens up again " +
    resetWords(ev.resetAt) + ".";
}

export function ultraCapReply(ev) {
  if (ev.period === "pack_daily_ceiling") {
    return "You've reached today's safety ceiling for top-off pack credits (" + ev.packDailyCeiling + " credits/day). " +
      "Your remaining pack credits never expire and open up again " + resetWords(ev.resetAt) + ". " +
      "Everything on PolitiDex stays free to browse.";
  }
  const when = ev.period === "monthly" ? "this month's" : "today's";
  return "You've used " + when + " " + ULTRA_MEMBERSHIP_DESCRIPTOR + " allowance (" + ev.limit + " credits). " +
    "Everything on PolitiDex stays free to browse, and Compass can still take you to pages, bills, and profiles. " +
    "Add a non-expiring credit top-off pack (250 credits for $3.30, 500 for $5.50, or 1,200 for $11) to keep talking right away. " +
    COMPASS_CREDIT_DISCLOSURE + " Your " + ULTRA_MEMBERSHIP_LABEL + " allowance opens up again " +
    resetWords(ev.resetAt) + ".";
}

export function guestCapReply(ev) {
  const scope = normalizeTierScope(ev && ev.scope);
  if (scope === "account") return accountCapReply(ev);
  if (scope === "member") return memberCapReply(ev);
  if (scope === "ultra") return ultraCapReply(ev);
  if (ev.period === "guest_join") {
    return "You've used your " + GUEST_GENERAL_ANSWERS + " guest answers. Join the People, it's free, to get " +
      FREE_ACCOUNT_WEEKLY_CREDITS + " a week, and unused credits carry over one week. Two guest answers are saved for signing up and saving your stance.";
  }
  return "You've used all " + GUEST_MONTHLY_ANSWERS + " guest answers this month. Join the People, it's free, to get " +
    FREE_ACCOUNT_WEEKLY_CREDITS + " a week. Your guest answers open up again " + resetWords(ev.resetAt) + ".";
}

export function guestJoinOfferText() {
  return "You've used your guest answers. If you want more, Join the People is the way: it's free and gives you " +
    FREE_ACCOUNT_WEEKLY_CREDITS + " credits a week, and unused credits carry over one week. Want me to take you to sign up?";
}

/** Remaining-allowance metadata attached to normal and capped replies. */
export function guestTasteMeta(ev, opts = {}) {
  const scope = normalizeTierScope(ev && ev.scope);
  const tier = COMPASS_USAGE_TIERS[scope];
  const needsDisclosure = scope !== "guest";
  return {
    capped: Boolean(ev && ev.capped),
    scope,
    tierLabel: tier.label,
    unit: tier.unit,
    period: (ev && ev.period) || null,
    daily: ev.daily,
    weekly: (ev && ev.weekly) || null,
    guest: (ev && ev.guest) || null,
    monthly: ev.monthly,
    packCredits: Math.max(0, Math.floor(Number(ev && ev.packCredits) || 0)),
    packDailyUsed: Math.max(0, Math.floor(Number(ev && ev.packDailyUsed) || 0)),
    packDailyCeiling: Number.isFinite(ev && ev.packDailyCeiling) ? ev.packDailyCeiling : PACK_DAILY_ABUSE_CEILING,
    spentFrom: opts.spentFrom || (ev && ev.source) || null,
    ctaUrl: tier.ctaUrl,
    ctaLabel: tier.ctaLabel,
    ...(needsDisclosure ? { disclosure: COMPASS_CREDIT_DISCLOSURE } : {}),
  };
}

/** Structured cap payload the overlay turns into the tier-appropriate next-step card. */
export function buildGuestCapResponse(ev, transcript = null) {
  const scope = normalizeTierScope(ev && ev.scope);
  const tier = COMPASS_USAGE_TIERS[scope];
  const nextStep = capNextStepForScope(scope);
  const meta = {
    capped: true,
    scope,
    tierLabel: tier.label,
    unit: tier.unit,
    period: ev.period,
    limit: ev.limit,
    used: ev.used,
    daily: ev.daily,
    weekly: ev.weekly || null,
    monthly: ev.monthly,
    packCredits: Math.max(0, Math.floor(Number(ev.packCredits) || 0)),
    packDailyUsed: Math.max(0, Math.floor(Number(ev.packDailyUsed) || 0)),
    packDailyCeiling: Number.isFinite(ev.packDailyCeiling) ? ev.packDailyCeiling : PACK_DAILY_ABUSE_CEILING,
    resetAt: ev.resetAt,
    ctaUrl: tier.ctaUrl,
    ctaLabel: tier.ctaLabel,
    nextStep,
    options: capOptionsForScope(scope, { ultraCheckout: ev.ultraCheckout }),
    guestJoinOffer: scope === "guest" && ev.period === "guest_join",
    ...(scope !== "guest" ? { disclosure: COMPASS_CREDIT_DISCLOSURE } : {}),
  };
  return {
    mode: "frontier",
    interrupted: false,
    fallback_to_manual: false,
    guest_capped: scope === "guest",
    ...(scope === "account" ? { account_capped: true } : {}),
    ...(scope === "member" ? { member_capped: true } : {}),
    ...(scope === "ultra" ? { ultra_capped: true } : {}),
    capped: true,
    scope,
    tierLabel: tier.label,
    unit: tier.unit,
    period: ev.period,
    limit: ev.limit,
    used: ev.used,
    resetAt: ev.resetAt,
    ctaUrl: tier.ctaUrl,
    ctaLabel: tier.ctaLabel,
    nextStep,
    ...(scope !== "guest" ? { disclosure: COMPASS_CREDIT_DISCLOSURE } : {}),
    ...(scope === "guest" ? { guest_cap: meta } : { account_cap: meta }),
    allowance: guestTasteMeta({ ...ev, capped: true }),
    transcript: transcript ? String(transcript) : null,
    reply: guestCapReply(ev),
    active_topic_key: null,
    proposed_stance: null,
    suggested_topics: [],
    actions: [],
    saved: false,
  };
}

// Colt, Jan 1 2027 (item 16): only a real model answer to the visitor's own
// question spends a reply or credit. Scripted tour narration, filler
// acknowledgments ("Sure, one moment.") and system lines never count, even if
// the microphone picked them up and sent them as if the visitor said them.
const NON_QUESTION_LINES = [
  /^explore the record\b/,
  /^ballot and location\b/,
  /^sure,? one moment\b/,
  /^okay,? let me check on that\b/,
  /^got it,? give me a second\b/,
  /^alright,? looking into that\b/,
  /^listening\b/,
  /^compass\b.*\b(tour|tutorial)\b/,
];
export function isCountableGuestQuestion(text) {
  const t = String(text || "").toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
  if (!t) return false;
  return !NON_QUESTION_LINES.some((re) => re.test(t));
}
