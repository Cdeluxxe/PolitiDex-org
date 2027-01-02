// ─────────────────────────────────────────────────────────────────────────────
// Membership — STRIPE WEBHOOK (Stripe → PolitiDex)
// ─────────────────────────────────────────────────────────────────────────────
//   POST /api/membership-webhook   configured in Stripe for
//                                  customer.subscription.created / .updated /
//                                  .deleted, and checkout.session.completed /
//                                  .async_payment_succeeded for the one-time
//                                  check, signed with STRIPE_WEBHOOK_SECRET.
//
// The wiring for handleWebhook() in netlify/lib/membership-core.mjs, which
// decides everything: the Stripe-Signature check, the price (STRIPE_PRICE_ID and
// nothing else), active vs ended vs pending, and stale or foreign events. This
// file supplies the secrets and the ONE write.
//
// THE WRITES: voice_membership, upserted on account_hash — the only writer of
// the membership flag anywhere in the repo — and, for a paid one-time check
// (STRIPE_VERIFY_PRICE_ID only), one voice_verify_credit row per checkout
// session, inserted once. Neither ever touches voice_residency, so paying can
// never verify anybody or open a seat. The payload is never logged.

import type { Config } from "@netlify/functions";
import { eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { compassCreditPack, voiceMembership, voiceVerifyCredit } from "../../db/schema.js";
import { STRIPE_API, handleWebhook } from "../lib/membership-core.mjs";

const deps = {
  config() {
    return {
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || "",
      priceId: process.env.STRIPE_PRICE_ID || "",
      ultraPriceId: process.env.STRIPE_PRICE_ULTRA_ANNUAL || "",
      verifyPriceId: process.env.STRIPE_VERIFY_PRICE_ID || "",
      creditPriceIds: {
        pack_250: process.env.STRIPE_PRICE_CREDITS_250 || "",
        pack_500: process.env.STRIPE_PRICE_CREDITS_500 || "",
        pack_1200: process.env.STRIPE_PRICE_CREDITS_1200 || "",
      },
      secretKey: process.env.STRIPE_SECRET_KEY || "",
    };
  },

  // Stripe's own line items for a checkout session: the price is read here,
  // never from the event's metadata.
  async listLineItems(sessionId: string, secretKey: string) {
    const res = await fetch(`${STRIPE_API}/checkout/sessions/${encodeURIComponent(sessionId)}/line_items?limit=10`, {
      headers: { authorization: `Bearer ${secretKey}` },
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  },

  // One row per paid checkout session; a repeat delivery inserts nothing.
  async grantCompassCredits(row: { accountHash: string; checkoutId: string; eventId: string | null; packId: string; credits: number }) {
    const out = await db
      .insert(compassCreditPack)
      .values({
        accountHash: row.accountHash,
        checkoutId: row.checkoutId,
        eventId: row.eventId,
        packId: row.packId,
        creditsGranted: row.credits,
        creditsRemaining: row.credits,
      })
      .onConflictDoNothing({ target: compassCreditPack.checkoutId })
      .returning({ id: compassCreditPack.id });
    return out.length > 0;
  },

  // One row per paid checkout session; a repeat delivery inserts nothing.
  async grantVerifyCredit(row: { accountHash: string; checkoutId: string; starts: number }) {
    const out = await db
      .insert(voiceVerifyCredit)
      .values({ accountHash: row.accountHash, checkoutId: row.checkoutId, startsRemaining: row.starts })
      .onConflictDoNothing({ target: voiceVerifyCredit.checkoutId })
      .returning({ id: voiceVerifyCredit.id });
    return out.length > 0;
  },

  async findMembership(accountHash: string) {
    const [row] = await db
      .select({
        status: voiceMembership.status,
        subscriptionId: voiceMembership.subscriptionId,
        lastEventAt: voiceMembership.lastEventAt,
      })
      .from(voiceMembership)
      .where(eq(voiceMembership.accountHash, accountHash));
    return row || null;
  },

  async writeMembership(row: {
    accountHash: string;
    status: string;
    tier?: string;
    subscriptionId: string;
    currentPeriodEnd: Date | null;
    lastEventAt: Date;
  }) {
    const tier = row.tier === "ultra" ? "ultra" : "member";
    await db
      .insert(voiceMembership)
      .values({ ...row, tier })
      .onConflictDoUpdate({
        target: voiceMembership.accountHash,
        set: {
          status: row.status,
          tier,
          subscriptionId: row.subscriptionId,
          currentPeriodEnd: row.currentPeriodEnd,
          lastEventAt: row.lastEventAt,
          updatedAt: sql`now()`,
        },
      });
  },
};

export default async (req: Request): Promise<Response> => {
  try {
    return await handleWebhook(req, deps);
  } catch (err) {
    console.error("membership-webhook error", err instanceof Error ? err.message : "unknown");
    return new Response(JSON.stringify({ error: "Something went wrong." }), {
      status: 500,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }
};

export const config: Config = {
  path: "/api/membership-webhook",
};
