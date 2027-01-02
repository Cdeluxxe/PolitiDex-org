// /api/compass-history — Compass chat history tied to the signed-in account.
// See netlify/lib/compass-history.mjs for the rules.
import type { Config } from "@netlify/functions";
import { sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { verifyUser } from "../../db/firebase-auth.js";
import { createCompassHistoryHandler, sanitizeMessages } from "../lib/compass-history.mjs";

function rowsOf(res: any): any[] {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.rows)) return res.rows;
  return [];
}
const ms = (v: unknown) => (v ? new Date(v as string).getTime() || 0 : 0);

const store = {
  async load(uid: string) {
    const rows = rowsOf(await db.execute(sql`SELECT messages, cleared_at, write_window_start, write_count FROM pdx_compass_chat_history WHERE uid = ${uid}`));
    const row = rows[0];
    if (!row) return { messages: [], clearedAt: 0, windowStart: 0, writeCount: 0 };
    let messages = row.messages;
    if (typeof messages === "string") { try { messages = JSON.parse(messages); } catch { messages = []; } }
    return {
      messages: sanitizeMessages(messages),
      clearedAt: ms(row.cleared_at),
      windowStart: ms(row.write_window_start),
      writeCount: Number(row.write_count) || 0,
    };
  },
  async save(uid: string, row: { messages: unknown[]; clearedAt: number; windowStart: number; writeCount: number }) {
    const cleared = row.clearedAt > 0 ? new Date(row.clearedAt).toISOString() : null;
    const win = row.windowStart > 0 ? new Date(row.windowStart).toISOString() : null;
    await db.execute(sql`INSERT INTO pdx_compass_chat_history (uid, messages, cleared_at, write_window_start, write_count, updated_at)
      VALUES (${uid}, ${JSON.stringify(row.messages)}::jsonb, ${cleared}, ${win}, ${row.writeCount}, now())
      ON CONFLICT (uid) DO UPDATE SET messages = EXCLUDED.messages, cleared_at = EXCLUDED.cleared_at,
        write_window_start = EXCLUDED.write_window_start, write_count = EXCLUDED.write_count, updated_at = now()`);
  },
};

const handle = createCompassHistoryHandler({ verifyUser, store });

export default async (req: Request): Promise<Response> => handle(req);

export const config: Config = { path: "/api/compass-history" };
