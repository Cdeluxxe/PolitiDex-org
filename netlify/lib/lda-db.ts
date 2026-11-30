// The LDA lobbying job's database side. WRITES only pdx_lda_lobbying.
// saveScan() and saveAttempt() never touch `record` or `filings`, so a crawl
// in progress or a failed read never blanks a person's lobbying line.
import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pdxLdaLobbying } from "../../db/schema.js";
import { servedLobbying } from "./lda-core.mjs";

export const ldaRepo = {
  async listState(): Promise<any[]> {
    const rows = await db
      .select({ pid: pdxLdaLobbying.pid, asOf: pdxLdaLobbying.asOf, scan: pdxLdaLobbying.scan, lastStatus: pdxLdaLobbying.lastStatus, lastAttemptAt: pdxLdaLobbying.lastAttemptAt })
      .from(pdxLdaLobbying);
    return rows.map((r) => ({ pid: r.pid, asOf: r.asOf, scanning: !!r.scan, lastStatus: r.lastStatus, lastAttemptAt: r.lastAttemptAt }));
  },

  async getRow(pid: string): Promise<any> {
    const [row] = await db
      .select({ record: pdxLdaLobbying.record, filings: pdxLdaLobbying.filings, scan: pdxLdaLobbying.scan })
      .from(pdxLdaLobbying)
      .where(eq(pdxLdaLobbying.pid, pid))
      .limit(1);
    return row || null;
  },

  // The crawl in progress only. `record`, `filings` and `as_of` keep what they had.
  async saveScan(pid: string, scan: any): Promise<void> {
    const now = new Date();
    const set = { scan, lastAttemptAt: now, lastStatus: "pending", lastError: null, updatedAt: now };
    await db.insert(pdxLdaLobbying).values({ pid, ...set }).onConflictDoUpdate({ target: pdxLdaLobbying.pid, set });
  },

  async saveRecord(pid: string, record: any, filings: any[]): Promise<void> {
    const now = new Date();
    const set = { record, filings, scan: null, asOf: new Date(record.asOf), lastAttemptAt: now, lastStatus: "ok", lastError: null, updatedAt: now };
    await db.insert(pdxLdaLobbying).values({ pid, ...set }).onConflictDoUpdate({ target: pdxLdaLobbying.pid, set });
  },

  // The attempt only. `record`, `filings`, `scan` and `as_of` keep what they had.
  async saveAttempt(pid: string, status: string, error: string): Promise<void> {
    const now = new Date();
    const set = { lastAttemptAt: now, lastStatus: status, lastError: error || null, updatedAt: now };
    await db.insert(pdxLdaLobbying).values({ pid, ...set }).onConflictDoUpdate({ target: pdxLdaLobbying.pid, set });
  },
};

/** The job's lobbying record for one person, as /api/person-coverage serves it, or null. */
export async function ldaRecordFor(pid: string): Promise<any> {
  const [row] = await db.select({ record: pdxLdaLobbying.record }).from(pdxLdaLobbying).where(eq(pdxLdaLobbying.pid, pid)).limit(1);
  return row ? servedLobbying(row.record) : null;
}
