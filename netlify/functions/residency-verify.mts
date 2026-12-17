// ─────────────────────────────────────────────────────────────────────────────
// Residency vendor — START (SD-3, HD-16, SD-7, HD-15 and UT-2 only)
// ─────────────────────────────────────────────────────────────────────────────
//   POST /api/residency-verify { seat, seats? }
//                                         → { url } to the Didit session, or
//                                           404 no_seat / 403 signed_out /
//                                           403 already_checked / 403 revoked /
//                                           403 verify_payment_required /
//                                           403 verify_tries_used /
//                                           503 verify_checkout_unavailable /
//                                           503 vendor_unavailable.
//
// The wiring for handleStart() in netlify/lib/residency-vendor-core.mjs. The
// session's vendorData is { uid, seat, seats }: the uid from the verified
// Firebase token, the seat from the board, and `seats` the composer seats the
// hallway's resolver named for the reader's saved location (filtered to the
// composer seats in the core, the board's seat always first).
//
// SECRETS LIVE IN NETLIFY ENV ONLY: DIDIT_API_KEY, and DIDIT_WORKFLOW_ID for
// the workflow that runs BOTH the ID document check and Proof of Address.
// Optional DIDIT_WORKFLOW_ID_USA is an ID-only workflow used only for the
// all-America board (/usa); without it /usa falls back to DIDIT_WORKFLOW_ID.
// Neither is sent to the browser; the browser only ever receives the session
// URL. Without both, every start is 503 and nothing is created.
//
// WHO PAYS DIDIT: a member starts free, up to 10 starts in all
// (voice_verify_member_starts); anybody else spends one start bought
// once through /api/membership { kind: "verify" } ($3 for 3). Without
// STRIPE_SECRET_KEY and STRIPE_VERIFY_PRICE_ID a non-member with no starts is
// 503 verify_checkout_unavailable and no session is created. Only whether the
// one-time checkout is configured reaches this file — never a Stripe secret.
//
// WHAT THIS FILE CAN REACH: voice_residency and voice_membership (read only),
// voice_verify_credit (read, and the one atomic decrement that spends a
// start), and voice_verify_member_starts (read, and the one atomic upsert that
// counts a member start). It never writes a residency row — only the signed webhook does.

import type { Config } from "@netlify/functions";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { voiceMembership, voiceResidency, voiceVerifyCredit, voiceVerifyMemberStarts } from "../../db/schema.js";
import { verifyUser } from "../../db/firebase-auth.js";
import { checkLimits, clientIp, tooManyRequests } from "../lib/rate-limit.js";
import { handleStart } from "../lib/residency-vendor-core.mjs";

const deps = {
  verifyUser,

  config() {
    return {
      apiKey: process.env.DIDIT_API_KEY || "",
      // Seals vendor_data so the vendor never sees the account id. Same secret the webhook opens it with.
      vendorSecret: process.env.DIDIT_WEBHOOK_SECRET || "",
      workflowId: process.env.DIDIT_WORKFLOW_ID || "",
      // Optional: the ID-only workflow for the all-America board (/usa). Unset
      // means /usa uses DIDIT_WORKFLOW_ID too. District boards never use it.
      workflowIdUsa: process.env.DIDIT_WORKFLOW_ID_USA || "",
      // Whether a non-member can buy the one-time check. The same rule as
      // membership-core.mjs verifyConfigured(); the values stay here.
      verifyCheckout: !!(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_VERIFY_PRICE_ID &&
        process.env.STRIPE_VERIFY_PRICE_ID !== (process.env.STRIPE_PRICE_ID || "")),
    };
  },

  async findMembership(accountHash: string) {
    const [row] = await db
      .select({ status: voiceMembership.status, currentPeriodEnd: voiceMembership.currentPeriodEnd })
      .from(voiceMembership)
      .where(eq(voiceMembership.accountHash, accountHash));
    return row || null;
  },

  async findVerifyCredit(accountHash: string) {
    const [row] = await db
      .select({ n: sql<number>`coalesce(sum(${voiceVerifyCredit.startsRemaining}), 0)` })
      .from(voiceVerifyCredit)
      .where(eq(voiceVerifyCredit.accountHash, accountHash));
    return Number(row?.n) || 0;
  },

  async findMemberStarts(accountHash: string) {
    const [row] = await db
      .select({ n: voiceVerifyMemberStarts.startsUsed })
      .from(voiceVerifyMemberStarts)
      .where(eq(voiceVerifyMemberStarts.accountHash, accountHash));
    return Number(row?.n) || 0;
  },

  // ONE STATEMENT: counts a member start unless the account is already at max.
  // The upsert's WHERE refuses at the limit, so racing taps cannot pass it.
  async spendMemberStart(accountHash: string, max: number) {
    const res = (await db.execute(sql`
      insert into voice_verify_member_starts (account_hash, starts_used)
      select ${accountHash}, 1 where 1 <= ${max}::int
      on conflict (account_hash) do update
         set starts_used = voice_verify_member_starts.starts_used + 1, updated_at = now()
       where voice_verify_member_starts.starts_used < ${max}::int
      returning starts_used
    `)) as any;
    const rows = Array.isArray(res) ? res : res?.rows || [];
    return rows.length > 0;
  },

  // ONE STATEMENT: takes one start from this account's oldest paid row that
  // still has one. The row lock and the starts_remaining > 0 guard mean two
  // racing taps cannot both spend the last start. False when none was left.
  async spendVerifyCredit(accountHash: string) {
    const res = (await db.execute(sql`
      update voice_verify_credit
         set starts_remaining = starts_remaining - 1, updated_at = now()
       where id = (
         select id from voice_verify_credit
          where account_hash = ${accountHash} and starts_remaining > 0
          order by id
          limit 1
          for update skip locked)
         and starts_remaining > 0
      returning id
    `)) as any;
    const rows = Array.isArray(res) ? res : res?.rows || [];
    return rows.length > 0;
  },

  async findResidency(seatKey: string, hash: string) {
    const [row] = await db
      .select({ status: voiceResidency.status, method: voiceResidency.method })
      .from(voiceResidency)
      .where(and(eq(voiceResidency.seatKey, seatKey), eq(voiceResidency.authorHash, hash)));
    return row || null;
  },

  // Every composer seat's (seat, hash) pair in ONE query, for anyVerifiedSeat().
  // Filtered by hash here and matched pair-for-pair in the core.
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

  async createSession(url: string, headers: Record<string, string>, body: string) {
    const res = await fetch(url, { method: "POST", headers, body });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  },

  // Back to the board the reader started from, so they land where they pressed.
  callbackUrl(req: Request, alias: string) {
    const origin = process.env.URL || new URL(req.url).origin;
    const base = origin.replace(/\/+$/, "");
    // The national board lives at /usa, not under /district/.
    if (alias === "usa") return `${base}/usa?residency=returned`;
    return `${base}/district/${alias}?residency=returned`;
  },

  async limit(req: Request, user: { uid?: string } | null) {
    const decision = await checkLimits("residency-verify", [
      { cls: "user", id: user?.uid || "", limit: { max: 6, windowSeconds: 3600 } },
      { cls: "ip", id: clientIp(req), limit: { max: 20, windowSeconds: 3600 } },
    ]);
    return decision.ok ? null : tooManyRequests(decision.retryAfter);
  },
};

export default async (req: Request): Promise<Response> => {
  try {
    return await handleStart(req, deps);
  } catch (err) {
    console.error("residency-verify error", err instanceof Error ? err.message : "unknown");
    return new Response(JSON.stringify({ error: "Something went wrong." }), {
      status: 500,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }
};

export const config: Config = {
  path: "/api/residency-verify",
};
