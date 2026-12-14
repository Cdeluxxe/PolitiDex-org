// ─────────────────────────────────────────────────────────────────────────────
// Provision counts — how much a bill counts on a topic
// ─────────────────────────────────────────────────────────────────────────────
// Owner decisions, Dec 13 and Dec 14, 2026 (replace the Dec 9 level sum). No
// weights. Each vr_measure_provisions row is one separate idea, and each row with
// an issue key and a side, not removed, counts exactly 1 on its topic. Rows from
// one bill on the same topic and direction add up: a bill with 6 separate ideas on
// a topic counts 6 there; a bill with 1 counts 1; a bill/topic side with no
// provision rows counts 1, one full vote. weight_level and weight_reason are not
// read for counting: a row with no level counts like any other.
//
// THE SCORED MAPPING STILL DECIDES MEMBERSHIP. A provision count only says how
// much an existing verdict-bearing vr_measure_issues row counts. It never creates
// a mapping, never flips a direction, and never reaches a proposed or rejected
// row (one side per topic per bill is unchanged).
//
// This is the only scoring reader of vr_measure_provisions. The live read
// (netlify/functions/voting-record.mts) and the member pack (vr-pack.ts) both
// call it, so the two can never disagree, and the pack's mapping version folds
// in every provision, so a change reaches every cached pack.
import { and, eq, inArray, isNotNull } from "drizzle-orm";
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
        removed: vrMeasureProvisions.removed,
      })
      .from(vrMeasureProvisions)
      .where(and(
        inArray(vrMeasureProvisions.measureId, measureIds),
        eq(vrMeasureProvisions.removed, false),
        isNotNull(vrMeasureProvisions.issueKey),
      ));
    return sumProvisionPoints(rows) as Map<string, ProvisionPoints>;
  } catch (e) {
    console.error("provision weights query failed (non-fatal):", e);
    return new Map();
  }
}
