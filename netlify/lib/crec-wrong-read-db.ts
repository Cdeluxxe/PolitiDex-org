// Curator "wrong read" flags on promoted floor-speech evidence. WRITES only
// crec_wrong_read_flags; reads crec_floor_remarks to confirm the remark and
// fill in its politician + Record date. Never edits a remark, a Locker item or
// any ground-truth file.
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { crecFloorRemarks, crecWrongReadFlags } from "../../db/schema.js";

export const WRONG_READ_NOTE_MAX = 280;
export const WRONG_READ_WINDOW_DAYS = 7;

export type WrongReadInput = { remarkId: number; topic: string; note?: string; lockerKey?: string | null; position?: string | null; flaggedBy?: string | null };

/** Set (or refresh) the flag for remark + topic. Returns null when the remark does not exist. */
export async function setWrongRead(f: WrongReadInput) {
  const [remark] = await db
    .select({ id: crecFloorRemarks.id, politicianId: crecFloorRemarks.politicianId, recordDate: crecFloorRemarks.recordDate })
    .from(crecFloorRemarks)
    .where(eq(crecFloorRemarks.id, f.remarkId))
    .limit(1);
  if (!remark) return null;
  const values = {
    remarkId: remark.id,
    topic: f.topic,
    politicianId: remark.politicianId,
    recordDate: remark.recordDate,
    lockerKey: f.lockerKey || null,
    position: f.position === "support" || f.position === "oppose" ? f.position : null,
    note: String(f.note || "").trim().slice(0, WRONG_READ_NOTE_MAX),
    flaggedBy: f.flaggedBy || null,
  };
  const [row] = await db
    .insert(crecWrongReadFlags)
    .values(values)
    .onConflictDoUpdate({
      target: [crecWrongReadFlags.remarkId, crecWrongReadFlags.topic],
      set: { note: values.note, lockerKey: values.lockerKey, position: values.position, flaggedBy: values.flaggedBy, flaggedAt: sql`now()` },
    })
    .returning();
  return row;
}

/** Remove the flag for remark + topic (a curator's own mistake). */
export async function clearWrongRead(remarkId: number, topic: string) {
  const rows = await db
    .delete(crecWrongReadFlags)
    .where(and(eq(crecWrongReadFlags.remarkId, remarkId), eq(crecWrongReadFlags.topic, topic)))
    .returning({ id: crecWrongReadFlags.id });
  return rows.length;
}

/** For the admin card: count in the last 7 days + the most recent flags. */
export async function wrongReadSummary(limit = 10) {
  const since = new Date(Date.now() - WRONG_READ_WINDOW_DAYS * 86_400_000);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(crecWrongReadFlags)
    .where(gte(crecWrongReadFlags.flaggedAt, since));
  const recent = await db
    .select({
      remarkId: crecWrongReadFlags.remarkId,
      topic: crecWrongReadFlags.topic,
      politicianId: crecWrongReadFlags.politicianId,
      recordDate: crecWrongReadFlags.recordDate,
      position: crecWrongReadFlags.position,
      note: crecWrongReadFlags.note,
      flaggedAt: crecWrongReadFlags.flaggedAt,
    })
    .from(crecWrongReadFlags)
    .orderBy(desc(crecWrongReadFlags.flaggedAt))
    .limit(limit);
  return { windowDays: WRONG_READ_WINDOW_DAYS, last7Days: n, recent };
}

/** "remarkId|topic" for every flagged pair among the given remark ids. */
export async function flaggedPairs(remarkIds: number[]) {
  const ids = [...new Set(remarkIds.filter((x) => Number.isInteger(x)))];
  if (!ids.length) return new Set<string>();
  const rows = await db
    .select({ remarkId: crecWrongReadFlags.remarkId, topic: crecWrongReadFlags.topic })
    .from(crecWrongReadFlags)
    .where(inArray(crecWrongReadFlags.remarkId, ids));
  return new Set(rows.map((r) => `${r.remarkId}|${r.topic}`));
}
