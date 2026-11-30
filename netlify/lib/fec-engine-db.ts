// The OpenFEC engine's database side. WRITES only pdx_fec_money and
// pdx_fec_runs. A failed pull goes through saveAttempt(), which never touches
// the `record` column — so a bad run can never wipe a good record.
import { desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pdxFecMoney, pdxFecRuns } from "../../db/schema.js";
import { isRecord, servedFec } from "./fec-engine-core.mjs";

export const fecEngineRepo = {
  async listState(): Promise<{ pid: string; lastAttemptAt: Date | null }[]> {
    return db.select({ pid: pdxFecMoney.pid, lastAttemptAt: pdxFecMoney.lastAttemptAt }).from(pdxFecMoney);
  },

  async getRecords(pids: string[]): Promise<Map<string, any>> {
    const out = new Map<string, any>();
    if (!pids.length) return out;
    const rows = await db.select({ pid: pdxFecMoney.pid, record: pdxFecMoney.record }).from(pdxFecMoney).where(inArray(pdxFecMoney.pid, pids));
    for (const r of rows) if (isRecord(r.record)) out.set(r.pid, r.record);
    return out;
  },

  async saveRecord(pid: string, record: any): Promise<void> {
    const now = new Date();
    const values = {
      pid,
      candidateId: record.candidateId || null,
      cycle: record.cycle || null,
      record,
      asOf: new Date(record.asOf),
      lastAttemptAt: now,
      lastStatus: "ok",
      lastError: null,
      updatedAt: now,
    };
    await db
      .insert(pdxFecMoney)
      .values(values)
      .onConflictDoUpdate({
        target: pdxFecMoney.pid,
        set: { candidateId: values.candidateId, cycle: values.cycle, record, asOf: values.asOf, lastAttemptAt: now, lastStatus: "ok", lastError: null, updatedAt: now },
      });
  },

  // The attempt only. `record`, `as_of`, `candidate_id` and `cycle` keep what they had.
  async saveAttempt(pid: string, status: string, error: string): Promise<void> {
    const now = new Date();
    await db
      .insert(pdxFecMoney)
      .values({ pid, lastAttemptAt: now, lastStatus: status, lastError: error || null, updatedAt: now })
      .onConflictDoUpdate({
        target: pdxFecMoney.pid,
        set: { lastAttemptAt: now, lastStatus: status, lastError: error || null, updatedAt: now },
      });
  },

  async logRun(report: any, summary: string): Promise<void> {
    await db.insert(pdxFecRuns).values({
      cycle: report.cycle || null,
      attempted: report.attempted || 0,
      ok: report.ok || 0,
      noData: report.noData || 0,
      failed: report.failed || 0,
      calls: report.calls || 0,
      stoppedBy: report.stoppedBy || null,
      errors: (report.errors || []).slice(0, 20),
      summary,
    });
    // Keep the run log to its last 2,000 rows.
    await db.execute(sql`DELETE FROM pdx_fec_runs WHERE id < (SELECT COALESCE(MIN(id), 0) FROM (SELECT id FROM pdx_fec_runs ORDER BY id DESC LIMIT 2000) keep)`);
  },
};

/** The engine's record for one person, as /api/person-coverage serves it, or null. */
export async function fecRecordFor(pid: string): Promise<any> {
  const [row] = await db.select({ record: pdxFecMoney.record }).from(pdxFecMoney).where(eq(pdxFecMoney.pid, pid)).limit(1);
  return row ? servedFec(row.record) : null;
}

export async function recentFecRuns(limit = 20) {
  return db.select().from(pdxFecRuns).orderBy(desc(pdxFecRuns.ranAt)).limit(limit);
}
