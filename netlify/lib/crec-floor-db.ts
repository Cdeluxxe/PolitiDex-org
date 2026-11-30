// Drizzle repository for the Congressional Record floor-speech engine.
// WRITES only crec_floor_remarks and crec_pull_runs (both created for this
// engine). Reads nothing from, and writes nothing to, any other table.
import { desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { crecFloorRemarks, crecPullRuns } from "../../db/schema.js";

export const crecFloorRepo = {
  /** Insert remarks; returns how many were new (existing granule+turn rows are left as they are). */
  async insertRemarks(rows: Array<typeof crecFloorRemarks.$inferInsert>): Promise<number> {
    if (!rows.length) return 0;
    const inserted = await db
      .insert(crecFloorRemarks)
      .values(rows)
      .onConflictDoNothing({ target: [crecFloorRemarks.granuleId, crecFloorRemarks.turnIndex] })
      .returning({ id: crecFloorRemarks.id });
    return inserted.length;
  },

  async logRun(r: any, summary: string): Promise<void> {
    await db.insert(crecPullRuns).values({
      packageId: r.packageId,
      recordDate: r.recordDate,
      granulesFloor: r.granulesFloor,
      granulesDone: r.granulesDone,
      granulesThisRun: r.granulesThisRun,
      remarksPulled: r.remarksPulled,
      remarksStored: r.remarksStored,
      matched: r.matched,
      unlinked: r.unlinked,
      complete: !!r.complete,
      errors: (r.errors || []).slice(0, 20),
      summary,
    });
  },
};

/** What the curator's admin view shows: recent runs + totals for the newest stored day. */
export async function crecLatestPull() {
  const runs = await db.select().from(crecPullRuns).orderBy(desc(crecPullRuns.ranAt)).limit(10);
  const [latest] = await db
    .select({ recordDate: crecFloorRemarks.recordDate })
    .from(crecFloorRemarks)
    .orderBy(desc(crecFloorRemarks.recordDate))
    .limit(1);
  if (!latest) return { runs, latestDay: null };
  const day = latest.recordDate;
  const byChamber = await db
    .select({
      chamber: crecFloorRemarks.chamber,
      remarks: sql<number>`count(*)::int`,
      matched: sql<number>`count(${crecFloorRemarks.politicianId})::int`,
      speakers: sql<number>`count(distinct ${crecFloorRemarks.speakerLabel})::int`,
    })
    .from(crecFloorRemarks)
    .where(eq(crecFloorRemarks.recordDate, day))
    .groupBy(crecFloorRemarks.chamber);
  const unlinked = await db
    .select({ speakerLabel: crecFloorRemarks.speakerLabel, chamber: crecFloorRemarks.chamber, remarks: sql<number>`count(*)::int` })
    .from(crecFloorRemarks)
    .where(sql`${crecFloorRemarks.recordDate} = ${day} and ${crecFloorRemarks.politicianId} is null`)
    .groupBy(crecFloorRemarks.speakerLabel, crecFloorRemarks.chamber)
    .orderBy(desc(sql`count(*)`))
    .limit(25);
  return { runs, latestDay: { recordDate: day, byChamber, unlinked } };
}
