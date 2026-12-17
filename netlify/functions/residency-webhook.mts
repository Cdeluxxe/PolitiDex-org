// ─────────────────────────────────────────────────────────────────────────────
// Residency vendor — DECISION WEBHOOK (Didit → PolitiDex)
// ─────────────────────────────────────────────────────────────────────────────
//   POST /api/residency-webhook   configured in Didit as the webhook destination
//                                 for the workflow that runs BOTH the ID
//                                 document check and Proof of Address. Its
//                                 shared secret is DIDIT_WEBHOOK_SECRET.
//
// The wiring for handleWebhook() in netlify/lib/residency-vendor-core.mjs,
// which decides everything: signature, final approved decision, document AND
// address checks present, vendorData seat a composer seat, and the seats the
// check covers. This file only supplies the secrets and the write.
//
// THE WRITE, ONCE PER COVERED SEAT: voice_residency (seat_key, author_hash,
// 'verified', 'vendor', reviewed_at = now()) for every composer seat the
// verified proof-of-address sits in, found with one Census Geocoder lookup
// (lookupDistricts below — the same public service the hallway's resolver
// uses). The point or address goes only to that lookup; it is not stored or
// logged. author_hash is authorHash(uid, seat), the value every
// gate already looks the row up by; no uid, name, address, document or session
// id is stored, and the payload is never logged. A 'revoked' row is never
// touched, and a 'location_match' row for the same seat is upgraded in place
// (the unique index is one row per person per seat).

import type { Config } from "@netlify/functions";
import { and, eq, ne, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { voiceResidency } from "../../db/schema.js";
import { handleWebhook } from "../lib/residency-vendor-core.mjs";

// The public Census Geocoder, current boundaries (the same benchmark and
// vintage voter-hub-location.js asks for). Six seconds, then the webhook
// answers 503 and Didit retries.
const CENSUS = "https://geocoding.geo.census.gov/geocoder/geographies/";
async function lookupDistricts(addr: { lat?: number; lon?: number; address?: string }) {
  const q = new URLSearchParams({ benchmark: "Public_AR_Current", vintage: "Current_Current", format: "json", layers: "all" });
  let url: string;
  if (typeof addr.lat === "number" && typeof addr.lon === "number") {
    q.set("x", String(addr.lon));
    q.set("y", String(addr.lat));
    url = CENSUS + "coordinates?" + q.toString();
  } else if (addr.address) {
    q.set("address", addr.address);
    url = CENSUS + "onelineaddress?" + q.toString();
  } else {
    return null;
  }
  const res = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { accept: "application/json" } });
  if (!res.ok) throw new Error("census " + res.status);
  const data: any = await res.json();
  const r = data && data.result;
  if (!r) return null;
  if (r.geographies) return r.geographies;
  const m = Array.isArray(r.addressMatches) ? r.addressMatches[0] : null;
  return m && m.geographies ? m.geographies : null;
}

const deps = {
  lookupDistricts,

  config() {
    return {
      webhookSecret: process.env.DIDIT_WEBHOOK_SECRET || "",
    };
  },

  async findResidency(seatKey: string, hash: string) {
    const [row] = await db
      .select({ status: voiceResidency.status, method: voiceResidency.method })
      .from(voiceResidency)
      .where(and(eq(voiceResidency.seatKey, seatKey), eq(voiceResidency.authorHash, hash)));
    return row || null;
  },

  async writeVerified(seatKey: string, hash: string) {
    await db
      .insert(voiceResidency)
      .values({ seatKey, authorHash: hash, status: "verified", method: "vendor", reviewedAt: sql`now()` })
      .onConflictDoNothing({ target: [voiceResidency.seatKey, voiceResidency.authorHash] });
    await db
      .update(voiceResidency)
      .set({ status: "verified", method: "vendor", reviewedAt: sql`now()` })
      .where(
        and(
          eq(voiceResidency.seatKey, seatKey),
          eq(voiceResidency.authorHash, hash),
          ne(voiceResidency.status, "revoked")
        )
      );
  },
};

export default async (req: Request): Promise<Response> => {
  try {
    return await handleWebhook(req, deps);
  } catch (err) {
    console.error("residency-webhook error", err instanceof Error ? err.message : "unknown");
    return new Response(JSON.stringify({ error: "Something went wrong." }), {
      status: 500,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }
};

export const config: Config = {
  path: "/api/residency-webhook",
};
