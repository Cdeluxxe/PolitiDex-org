// ─────────────────────────────────────────────────────────────────────────────
// Compass Usage Caps, Tiers & Credit Top-Off Packs
// ─────────────────────────────────────────────────────────────────────────────
// 4-tier Compass usage caps + non-expiring credit top-off packs (Colt, Jan 1 2027):
//   Tier 1  Guest (signed out)                 10 replies/day,   30 replies/month  -> Join the People
//   Tier 2  Join the People (free account)     20 replies/day,   60 replies/month  -> Membership or packs
//   Tier 3  Membership ($20/yr, base)          25 replies/day,  100 replies/month  -> Grand Jury · Ultra or packs
//   Tier 4  Grand Jury · Ultra ($50/yr, ultra) 100 credits/day, 700 credits/month  -> Credit top-off packs
//
// Credit weights (Ultra tier & all top-off packs):
//   Text reply  = 1 credit
//   Voice reply = 2 credits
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

export const GUEST_TASTE_DAILY_TURNS = 10;
export const GUEST_TASTE_MONTHLY_TURNS = 30;
export const GUEST_CAP_TZ = "America/Denver";
export const GUEST_CAP_CTA_URL = "/me.html#pdx-me-membership";
export const GUEST_CAP_CTA_LABEL = "Join the People";
export const GUEST_USAGE_STORE = "compass-guest-taste";

// Tier 2: free signed-in "Join the People" accounts.
export const FREE_ACCOUNT_DAILY_TURNS = 20;
export const FREE_ACCOUNT_MONTHLY_TURNS = 60;
export const ACCOUNT_CAP_CTA_URL = "/me.html#pdx-me-membership";
export const ACCOUNT_CAP_CTA_LABEL = "See " + BASE_MEMBERSHIP_LABEL + " & Credit Packs";

// Tier 3: Base Membership ($20/yr) — replaces the old $4/yr dollar budget.
export const BASE_MEMBER_DAILY_TURNS = 25;
export const BASE_MEMBER_MONTHLY_TURNS = 100;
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
    unit: "replies",
    daily: GUEST_TASTE_DAILY_TURNS,
    monthly: GUEST_TASTE_MONTHLY_TURNS,
    ctaUrl: GUEST_CAP_CTA_URL,
    ctaLabel: GUEST_CAP_CTA_LABEL,
  }),
  account: Object.freeze({
    scope: "account",
    label: "Free account",
    unit: "replies",
    daily: FREE_ACCOUNT_DAILY_TURNS,
    monthly: FREE_ACCOUNT_MONTHLY_TURNS,
    ctaUrl: ACCOUNT_CAP_CTA_URL,
    ctaLabel: ACCOUNT_CAP_CTA_LABEL,
  }),
  member: Object.freeze({
    scope: "member",
    label: BASE_MEMBERSHIP_LABEL,
    unit: "replies",
    daily: BASE_MEMBER_DAILY_TURNS,
    monthly: BASE_MEMBER_MONTHLY_TURNS,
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

export function turnTierCost(scope, mode) {
  return normalizeTierScope(scope) === "ultra" ? turnCreditCost(mode) : 1;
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
  return { dayKey, dayUsed, monthKey, monthUsed, packDayUsed };
}

/**
 * Evaluate a tier's daily/monthly allowance and optional top-off pack balance.
 * Spending order:
 *   1. Tier daily & monthly allowance (if room for this turn's cost).
 *   2. Non-expiring top-off pack credits (signed-in tiers only, after tier
 *      daily OR monthly allowance runs out), up to PACK_DAILY_ABUSE_CEILING/day.
 *   3. Otherwise capped, with the tier's next-step CTA.
 */
export function evaluateGuestTaste(raw, now = new Date(), caps = {}) {
  const scope = normalizeTierScope(caps.scope);
  const tier = COMPASS_USAGE_TIERS[scope];
  const dailyLimit = Number.isFinite(caps.daily) ? caps.daily : tier.daily;
  const monthlyLimit = Number.isFinite(caps.monthly) ? caps.monthly : tier.monthly;
  const mode = String(caps.mode || "turn").toLowerCase();
  const creditCost = turnCreditCost(mode);
  const tierCost = turnTierCost(scope, mode);
  const packCredits = scope === "guest" ? 0 : Math.max(0, Math.floor(Number(caps.packCredits) || 0));
  const packDailyCeiling = Number.isFinite(caps.packDailyCeiling) ? caps.packDailyCeiling : PACK_DAILY_ABUSE_CEILING;

  const u = normalizeGuestUsage(raw, now);
  const monthlyHit = u.monthUsed + tierCost > monthlyLimit;
  const dailyHit = u.dayUsed + tierCost > dailyLimit;
  const tierExhausted = monthlyHit || dailyHit;

  const dayResetIso = nextDayReset(now).toISOString();
  const monthResetIso = nextMonthReset(now).toISOString();

  let allowed = !tierExhausted;
  let source = !tierExhausted ? "tier" : null;
  let period = monthlyHit ? "monthly" : dailyHit ? "daily" : null;
  let resetAt = monthlyHit ? monthResetIso : dayResetIso;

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
    limit: period === "pack_daily_ceiling" ? packDailyCeiling : (monthlyHit ? monthlyLimit : dailyLimit),
    used: period === "pack_daily_ceiling" ? u.packDayUsed : (monthlyHit ? u.monthUsed : u.dayUsed),
    daily: { limit: dailyLimit, used: u.dayUsed, resetAt: dayResetIso },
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
  const when = ev.period === "monthly" ? "this month's" : "today's";
  return "You've used " + when + " free Join the People account allowance (" + ev.limit + " AI replies). " +
    "Everything on PolitiDex stays free to browse, and Compass can still take you to pages, bills, and profiles. " +
    BASE_MEMBERSHIP_LABEL + " ($" + COMPASS_MEMBERSHIP_ANNUAL_USD + "/yr) gives you " + BASE_MEMBER_DAILY_TURNS + " replies a day and " + BASE_MEMBER_MONTHLY_TURNS + " a month, " +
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
  const when = ev.period === "monthly" ? "this month's" : "today's";
  return "You've used " + when + " " + BASE_MEMBERSHIP_LABEL + " Compass allowance (" + ev.limit + " AI replies). " +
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
  const when = ev.period === "monthly" ? "this month's" : "today's";
  return "That's " + when + " guest taste of Compass AI used up. Thanks for trying it out! " +
    "Everything on PolitiDex stays free to browse, and Compass can still take you to pages, bills, and profiles. " +
    "Join the People (free) to unlock a bigger Compass allowance: " + COMPASS_USAGE_TIERS.account.daily + " AI replies a day and " + COMPASS_USAGE_TIERS.account.monthly + " a month. Your guest taste opens up again " +
    resetWords(ev.resetAt) + ".";
}

/** Remaining-allowance metadata attached to normal and capped replies. */
export function guestTasteMeta(ev, opts = {}) {
  const scope = normalizeTierScope(ev && ev.scope);
  const tier = COMPASS_USAGE_TIERS[scope];
  const needsDisclosure = scope === "ultra" || (ev && ev.packCredits > 0);
  return {
    capped: Boolean(ev && ev.capped),
    scope,
    tierLabel: tier.label,
    unit: tier.unit,
    period: (ev && ev.period) || null,
    daily: ev.daily,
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
    monthly: ev.monthly,
    packCredits: Math.max(0, Math.floor(Number(ev.packCredits) || 0)),
    packDailyUsed: Math.max(0, Math.floor(Number(ev.packDailyUsed) || 0)),
    packDailyCeiling: Number.isFinite(ev.packDailyCeiling) ? ev.packDailyCeiling : PACK_DAILY_ABUSE_CEILING,
    resetAt: ev.resetAt,
    ctaUrl: tier.ctaUrl,
    ctaLabel: tier.ctaLabel,
    nextStep,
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
