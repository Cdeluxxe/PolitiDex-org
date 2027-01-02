// ─────────────────────────────────────────────────────────────────────────────
// Membership — STATUS + CHECKOUT (/me only)
// ─────────────────────────────────────────────────────────────────────────────
//   GET  /api/membership   the CALLER'S OWN flag: { signedIn, member }. Read by
//                          /me and nothing else; no board endpoint carries it.
//   POST /api/membership   { url } to a Stripe Checkout session for the $20
//                          yearly price, returning to /me. 403 signed out,
//                          503 when Stripe is not configured.
//   POST { kind: "verify", return? }
//                          { url } to a ONE-TIME Stripe Checkout ($3 for 3 ID
//                          and address check starts) for an account that is not
//                          a member, returning to the board or /me. 503
//                          verify_checkout_unavailable when STRIPE_VERIFY_PRICE_ID
//                          is not set. GET also answers the caller's own
//                          { verified, verifyTries, verifyCheckout } for /me.
//
// The wiring for handleMembership() in netlify/lib/membership-core.mjs. Starting
// checkout WRITES NOTHING: only the signed webhook moves the flag.
//
// SECRETS LIVE IN NETLIFY ENV ONLY: STRIPE_SECRET_KEY, STRIPE_PRICE_ID and
// STRIPE_VERIFY_PRICE_ID. The browser only ever receives the Checkout URL.
//
// WHAT THIS FILE CAN REACH: voice_membership, voice_verify_credit and
// voice_residency, all read only.

import type { Config } from "@netlify/functions";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { compassCreditPack, voiceMembership, voiceResidency, voiceVerifyCredit } from "../../db/schema.js";
import { verifyUser } from "../../db/firebase-auth.js";
import { checkLimits, clientIp, tooManyRequests } from "../lib/rate-limit.js";
import { STRIPE_API, handleMembership } from "../lib/membership-core.mjs";
import { anyVerifiedSeat } from "../lib/district-board-voice-core.mjs";

const deps = {
  verifyUser,

  config() {
    return {
      secretKey: process.env.STRIPE_SECRET_KEY || "",
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
      priceId: process.env.STRIPE_PRICE_ID || "",
      ultraPriceId: process.env.STRIPE_PRICE_ULTRA_ANNUAL || "",
      verifyPriceId: process.env.STRIPE_VERIFY_PRICE_ID || "",
      creditPriceIds: {
        pack_250: process.env.STRIPE_PRICE_CREDITS_250 || "",
        pack_500: process.env.STRIPE_PRICE_CREDITS_500 || "",
        pack_1200: process.env.STRIPE_PRICE_CREDITS_1200 || "",
      },
    };
  },

  // The caller's one-time check starts left, summed over its paid sessions.
  async findVerifyCredit(accountHash: string) {
    const [row] = await db
      .select({ n: sql<number>`coalesce(sum(${voiceVerifyCredit.startsRemaining}), 0)` })
      .from(voiceVerifyCredit)
      .where(eq(voiceVerifyCredit.accountHash, accountHash));
    return Number(row?.n) || 0;
  },

  // Whether the caller already holds a verified vendor row on any composer
  // seat — the same read POST /api/residency-verify answers already_checked on.
  async alreadyVerified(uid: string) {
    return !!(await anyVerifiedSeat({
      async findVendorVerified(pairs: { seatKey: string; authorHash: string }[]) {
        const hashes = pairs.map((p) => p.authorHash).filter(Boolean);
        if (!hashes.length) return [];
        return db
          .select({
            seatKey: voiceResidency.seatKey,
            authorHash: voiceResidency.authorHash,
            status: voiceResidency.status,
            method: voiceResidency.method,
          })
          .from(voiceResidency)
          .where(and(
            inArray(voiceResidency.authorHash, hashes),
            eq(voiceResidency.status, "verified"),
            eq(voiceResidency.method, "vendor"),
          ));
      },
    }, uid));
  },

  async findCompassCredits(accountHash: string) {
    const [row] = await db
      .select({ n: sql<number>`coalesce(sum(${compassCreditPack.creditsRemaining}), 0)` })
      .from(compassCreditPack)
      .where(eq(compassCreditPack.accountHash, accountHash));
    return Number(row?.n) || 0;
  },

  async findMembership(accountHash: string) {
    const [row] = await db
      .select({
        status: voiceMembership.status,
        tier: voiceMembership.tier,
        currentPeriodEnd: voiceMembership.currentPeriodEnd,
      })
      .from(voiceMembership)
      .where(eq(voiceMembership.accountHash, accountHash));
    return row || null;
  },

  async createCheckout(params: Record<string, string>, secretKey: string) {
    const res = await fetch(`${STRIPE_API}/checkout/sessions`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${secretKey}`,
        "content-type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams(params).toString(),
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  },

  origin(req: Request) {
    return process.env.URL || new URL(req.url).origin;
  },

  async limit(req: Request, user: { uid?: string } | null) {
    const decision = await checkLimits("membership-checkout", [
      { cls: "user", id: user?.uid || "", limit: { max: 10, windowSeconds: 3600 } },
      { cls: "ip", id: clientIp(req), limit: { max: 30, windowSeconds: 3600 } },
    ]);
    return decision.ok ? null : tooManyRequests(decision.retryAfter);
  },
};

export default async (req: Request): Promise<Response> => {
  try {
    return await handleMembership(req, deps);
  } catch (err) {
    console.error("membership error", err instanceof Error ? err.message : "unknown");
    return new Response(JSON.stringify({ error: "Something went wrong." }), {
      status: 500,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }
};

export const config: Config = {
  path: "/api/membership",
};
