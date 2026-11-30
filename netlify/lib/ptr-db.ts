// The STOCK Act trades job's database side. WRITES only pdx_ptr_trades and
// pdx_ptr_filings. A failed read goes through saveAttempt(), which never
// touches the `record` column — so a partial outage never blanks a person's
// trades.
import { eq, inArray } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pdxPtrFilings, pdxPtrTrades } from "../../db/schema.js";
import { servedTrades } from "./ptr-core.mjs";

export const ptrRepo = {
  async getFilings(keys: string[]): Promise<Map<string, any>> {
    const out = new Map<string, any>();
    for (let i = 0; i < keys.length; i += 500) {
      const rows = await db.select().from(pdxPtrFilings).where(inArray(pdxPtrFilings.key, keys.slice(i, i + 500)));
      for (const r of rows) out.set(r.key, r);
    }
    return out;
  },

  async saveFiling(f: any): Promise<void> {
    const values = { key: f.key, pid: f.pid, chamber: f.chamber, url: f.url, filed: f.filed || null, kind: f.kind, trades: f.trades ?? null };
    await db.insert(pdxPtrFilings).values(values).onConflictDoUpdate({ target: pdxPtrFilings.key, set: { ...values, parsedAt: new Date() } });
  },

  async saveRecord(pid: string, record: any): Promise<void> {
    const now = new Date();
    const set = { chamber: record.chamber, record, asOf: new Date(record.asOf), lastAttemptAt: now, lastStatus: "ok", lastError: null, updatedAt: now };
    await db.insert(pdxPtrTrades).values({ pid, ...set }).onConflictDoUpdate({ target: pdxPtrTrades.pid, set });
  },

  // The attempt only. `record` and `as_of` keep what they had.
  async saveAttempt(pid: string, status: string, error: string): Promise<void> {
    const now = new Date();
    const set = { lastAttemptAt: now, lastStatus: status, lastError: error || null, updatedAt: now };
    await db.insert(pdxPtrTrades).values({ pid, ...set }).onConflictDoUpdate({ target: pdxPtrTrades.pid, set });
  },
};

/** The job's trades record for one person, as /api/person-coverage serves it, or null. */
export async function ptrRecordFor(pid: string): Promise<any> {
  const [row] = await db.select({ record: pdxPtrTrades.record }).from(pdxPtrTrades).where(eq(pdxPtrTrades.pid, pid)).limit(1);
  return row ? servedTrades(row.record) : null;
}
