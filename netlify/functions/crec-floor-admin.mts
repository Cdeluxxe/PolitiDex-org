// GET  /api/admin/crec-floor — the latest Congressional Record floor-remarks
//      pull, the latest scoring + promotion summary, recently promoted
//      floor-speech items and curator "wrong read" flags, for /admin.
// POST /api/admin/crec-floor — set or clear a "wrong read" flag:
//      { remarkId, topic, note?, lockerKey?, position?, clear? }
// Gated by the existing curator login (Firebase ID token, verified server-side
// by requireAdmin). Nothing public links to it. A flag is tracking only: it
// never edits a stored remark, a Locker item or any ground-truth file.
import type { Config } from "@netlify/functions";
import { requireAdmin } from "../lib/admin-auth.mjs";
import { getStore } from "@netlify/blobs";
import { crecLatestPull } from "../lib/crec-floor-db.js";
import { setWrongRead, clearWrongRead, wrongReadSummary, flaggedPairs, WRONG_READ_NOTE_MAX } from "../lib/crec-wrong-read-db.js";
import { SCORE_STATE_STORE, SCORE_STATE_KEY } from "../lib/crec-floor-score.mjs";
import { STATE_STORE_NAME, STATE_KEY } from "../lib/crec-floor-core.mjs";

// When the pull last checked govinfo (every run saves it, even when nothing was new).
export async function pullCheck(store?: any) {
  try {
    const st: any = await (store ?? getStore(STATE_STORE_NAME)).get(STATE_KEY, { type: "json" });
    if (!st?.checkedAt) return null;
    return { at: st.checkedAt, ok: st.lastCheck ? !!st.lastCheck.ok : null, upToDate: !!st.lastCheck?.upToDate, errors: st.lastCheck?.errors ?? null, packageId: st.packageId || null, complete: !!st.complete };
  } catch { return null; }
}

// The latest scoring pass (crec-floor-score-cron): counts + recent promotions.
export async function scoringState() {
  try {
    const st: any = await getStore(SCORE_STATE_STORE).get(SCORE_STATE_KEY, { type: "json" });
    const l = st?.latest;
    const scoring = l
      ? { ranAt: l.ranAt, scored: l.scored, clear: l.clear, candidates: l.candidates, skippedUnlinked: l.skippedUnlinked, errors: l.errors, more: !!l.more, rulesVersion: l.rulesVersion,
          promote: !!l.promote, promoted: l.promoted || 0, promoteSkipped: l.promoteSkipped || 0, promoteErrors: l.promoteErrors || 0 }
      : null;
    return { scoring, recentPromoted: Array.isArray(st?.recentPromoted) ? st.recentPromoted.slice(0, 15) : [] };
  } catch {
    return { scoring: null, recentPromoted: [] };
  }
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

const TOPIC = /^[a-z0-9_]{2,64}$/;

export default async (req: Request): Promise<Response> => {
  const who = await requireAdmin(req);
  if (!who.ok) return json(who.status, { error: who.status === 401 ? "sign in required" : "not the curator account" });

  if (req.method === "POST") {
    let b: any;
    try { b = await req.json(); } catch { return json(400, { error: "invalid JSON" }); }
    const remarkId = Number(b?.remarkId);
    const topic = String(b?.topic || "");
    if (!Number.isInteger(remarkId) || remarkId <= 0 || !TOPIC.test(topic)) return json(400, { error: "remarkId and topic are required" });
    try {
      if (b?.clear === true) return json(200, { ok: true, cleared: await clearWrongRead(remarkId, topic) });
      const row = await setWrongRead({
        remarkId, topic,
        note: String(b?.note || "").slice(0, WRONG_READ_NOTE_MAX),
        lockerKey: typeof b?.lockerKey === "string" ? b.lockerKey.slice(0, 200) : null,
        position: typeof b?.position === "string" ? b.position : null,
        flaggedBy: (who as any).email || null,
      });
      if (!row) return json(404, { error: "remark not found" });
      return json(200, { ok: true, flag: row });
    } catch (e: any) {
      return json(500, { error: "flag not saved", detail: e?.message || String(e) });
    }
  }

  try {
    const [pull, sc, check] = await Promise.all([crecLatestPull(), scoringState(), pullCheck()]);
    // Flag data is optional on the card: if it cannot be read, the rest still loads.
    let wrongReads: any = null;
    let flagged = new Set<string>();
    try {
      wrongReads = await wrongReadSummary(10);
      flagged = await flaggedPairs(sc.recentPromoted.map((p: any) => Number(p.remark_id)));
    } catch (e: any) { wrongReads = { error: e?.message || String(e) }; }
    const recentPromoted = sc.recentPromoted.map((p: any) => ({ ...p, flagged: flagged.has(`${p.remark_id}|${p.topic}`) }));
    return json(200, { ...pull, scoring: sc.scoring, recentPromoted, wrongReads, check });
  } catch (e: any) {
    return json(500, { error: "floor remarks unavailable", detail: e?.message || String(e) });
  }
};

export const config: Config = {
  path: "/api/admin/crec-floor",
  method: ["GET", "POST"],
};
