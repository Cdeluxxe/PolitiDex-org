// /api/shared-history — the signed-in copy of the shared Compass + Eye history.
// The caller is identified only by a verified Firebase ID token (db/firebase-auth.js).
//   GET    → { entries, clearedAt }
//   POST   → merge { entries, clearedAt } from this browser, returns the merged { entries, clearedAt }
//   DELETE → clear the account's history
import type { Config } from "@netlify/functions";
import { sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { verifyUser } from "../../db/firebase-auth.js";

type Entry = { kind: "page" | "search" | "compass"; label: string; href: string; topic: string; at: number };
const MAX = 40;
const KINDS = new Set(["page", "search", "compass"]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const clean = (s: unknown, n: number) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, n);
function safeHref(h: unknown) {
  const s = String(h ?? "");
  return /^\/[a-z0-9\/_.%?=&:#-]*$/i.test(s) && !s.startsWith("//") ? s.slice(0, 300) : "";
}
export function sanitizeEntries(input: unknown): Entry[] {
  if (!Array.isArray(input)) return [];
  const out: Entry[] = [];
  for (const raw of input.slice(0, 200)) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const kind = String(r.kind ?? "");
    const label = clean(r.label, 140);
    const at = Number(r.at);
    if (!KINDS.has(kind) || !label || !Number.isFinite(at) || at <= 0) continue;
    out.push({ kind: kind as Entry["kind"], label, href: safeHref(r.href), topic: clean(r.topic, 80), at: Math.round(at) });
  }
  return out;
}
const idFor = (e: Entry) => e.kind + "|" + (e.href || "") + "|" + e.label.toLowerCase();
export function mergeEntries(a: Entry[], b: Entry[], clearedAt: number): Entry[] {
  const by = new Map<string, Entry>();
  for (const e of [...a, ...b]) {
    if (e.at <= clearedAt) continue;
    const id = idFor(e);
    const had = by.get(id);
    if (!had || e.at > had.at) by.set(id, e);
  }
  return [...by.values()].sort((x, y) => y.at - x.at).slice(0, MAX);
}

function rowsOf(res: any): any[] {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.rows)) return res.rows;
  return [];
}
async function load(uid: string) {
  const rows = rowsOf(await db.execute(sql`SELECT entries, cleared_at FROM pdx_shared_history WHERE uid = ${uid}`));
  const row = rows[0];
  if (!row) return { entries: [] as Entry[], clearedAt: 0 };
  let entries = row.entries;
  if (typeof entries === "string") { try { entries = JSON.parse(entries); } catch { entries = []; } }
  return { entries: sanitizeEntries(entries), clearedAt: row.cleared_at ? new Date(row.cleared_at).getTime() : 0 };
}
async function save(uid: string, entries: Entry[], clearedAt: number) {
  const cleared = clearedAt > 0 ? new Date(clearedAt).toISOString() : null;
  await db.execute(sql`INSERT INTO pdx_shared_history (uid, entries, cleared_at, updated_at) VALUES (${uid}, ${JSON.stringify(entries)}::jsonb, ${cleared}, now()) ON CONFLICT (uid) DO UPDATE SET entries = EXCLUDED.entries, cleared_at = EXCLUDED.cleared_at, updated_at = now()`);
}

export default async (req: Request): Promise<Response> => {
  const user = await verifyUser(req).catch(() => null);
  if (!user || user.isAnonymous) return json({ error: "sign_in_required" }, 401);
  const uid = user.uid;
  try {
    if (req.method === "GET") {
      const cur = await load(uid);
      return json(cur);
    }
    if (req.method === "DELETE") {
      const now = Date.now();
      await save(uid, [], now);
      return json({ entries: [], clearedAt: now });
    }
    if (req.method === "POST") {
      let body: any = {};
      try { body = await req.json(); } catch { body = {}; }
      const cur = await load(uid);
      const incomingClear = Number(body?.clearedAt) || 0;
      const clearedAt = Math.max(cur.clearedAt, incomingClear);
      const entries = mergeEntries(cur.entries, sanitizeEntries(body?.entries), clearedAt);
      await save(uid, entries, clearedAt);
      return json({ entries, clearedAt });
    }
    return json({ error: "method_not_allowed" }, 405);
  } catch (e) {
    return json({ error: "history_unavailable" }, 503);
  }
};

export const config: Config = { path: "/api/shared-history" };
