// Read-only access to stored floor remarks for the scoring + promotion pass
// (crec-floor-score.mjs). Never writes to any table.
import { asc, gt } from "drizzle-orm";
import { db } from "../../db/index.js";
import { crecFloorRemarks } from "../../db/schema.js";

export const crecScoreRepo = {
  async remarksAfter(lastId: number, limit: number) {
    return db
      .select({
        id: crecFloorRemarks.id,
        recordDate: crecFloorRemarks.recordDate,
        chamber: crecFloorRemarks.chamber,
        speakerLabel: crecFloorRemarks.speakerLabel,
        speakerName: crecFloorRemarks.speakerName,
        politicianId: crecFloorRemarks.politicianId,
        granuleTitle: crecFloorRemarks.granuleTitle,
        rawText: crecFloorRemarks.rawText,
        sourceUrl: crecFloorRemarks.sourceUrl,
        fetchedAt: crecFloorRemarks.fetchedAt,
      })
      .from(crecFloorRemarks)
      .where(gt(crecFloorRemarks.id, lastId))
      .orderBy(asc(crecFloorRemarks.id))
      .limit(limit);
  },
};
