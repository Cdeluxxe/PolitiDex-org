// ─────────────────────────────────────────────────────────────────────────────
// Provision weights — how much a bill counts on a topic
// ─────────────────────────────────────────────────────────────────────────────
// Approved by the owner Dec 9, 2026 (20270101001005_vr_provision_weights).
// Each vr_measure_provisions row carries a weight level: 0 neutral (tag-only),
// 1 minor, 2 standard, 4 major. A bill's weight on ONE topic in ONE direction is
// the SUM of its live provisions there, with no per-bill cap, so an omnibus vote
// is held to everything in it. A removed provision (struck before passage) and a
// level-0 provision add nothing.
//
// THE SCORED MAPPING STILL DECIDES MEMBERSHIP. A provision weight only says how
// much an existing verdict-bearing vr_measure_issues row counts. It never creates
// a mapping, never flips a direction, and never reaches a proposed or rejected
// row. A mapping with no leveled provision gets no `provisionPoints`, and the
// client counts it at the standard default (stance-helpers.js,
// _PROVISION_DEFAULT_POINTS = 2), so a bill nobody has dissected is unchanged.
//
// This is the only scoring reader of vr_measure_provisions. The live read
// (netlify/functions/voting-record.mts) and the member pack (vr-pack.ts) both
// call it, so the two can never disagree, and the pack's mapping version folds
// in every provision's level and removed flag, so a re-level reaches every cached pack.
import { and, eq, gt, inArray, isNotNull } from "drizzle-orm";
import { db } from "../../db/index.js";
import { vrMeasureProvisions } from "../../db/schema.js";

export { PROVISION_LEVELS, PROVISION_LEVEL_NAMES, pointsKey, sumProvisionPoints } from "./vr-provision-weights-core.mjs";
import { sumProvisionPoints } from "./vr-provision-weights-core.mjs";

export type ProvisionPoints = { points: number; provisions: number };

// Never throws: a failed read leaves every mapping at the default rather than
// failing the record (the same posture as the distributional-impact layer).
export async function loadProvisionPoints(measureIds: number[]): Promise<Map<string, ProvisionPoints>> {
  if (!measureIds.length) return new Map();
  try {
    const rows = await db
      .select({
        measureId: vrMeasureProvisions.measureId,
        issueKey: vrMeasureProvisions.issueKey,
        supportMeaning: vrMeasureProvisions.supportMeaning,
        weightLevel: vrMeasureProvisions.weightLevel,
        removed: vrMeasureProvisions.removed,
      })
      .from(vrMeasureProvisions)
      .where(and(
        inArray(vrMeasureProvisions.measureId, measureIds),
        eq(vrMeasureProvisions.removed, false),
        isNotNull(vrMeasureProvisions.issueKey),
        gt(vrMeasureProvisions.weightLevel, 0),
      ));
    return sumProvisionPoints(rows) as Map<string, ProvisionPoints>;
  } catch (e) {
    console.error("provision weights query failed (non-fatal):", e);
    return new Map();
  }
}
