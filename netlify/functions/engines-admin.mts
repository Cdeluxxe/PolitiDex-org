// GET / POST /api/admin/engines — the engines dashboard on /admin.
//   GET   every engine switch with its current effective value, where it comes
//         from (Netlify env var = locked, admin switch, or default), the allowed
//         values and a plain-English description; each engine's next scheduled
//         run and whether "Run now" is offered; 24-hour acknowledgements; and
//         the change log (newest first).
//   POST  { action: "set", name, value }   flip / set one switch
//         { action: "clear", name }        back to the default
//         { action: "ack", engine, hours? } hide an engine's warning (24 h)
//         { action: "unack", engine }
//         { action: "run", engine }        "Run now" (allow-listed engines only,
//                                          one start per engine per 5 minutes)
// Gated by the existing curator login (Firebase ID token, requireAdmin), the
// same check every other /api/admin route uses. Names, values and engines are
// validated against the allow-lists in runtime-switches.mjs; anything else is
// rejected. The only write is the admin-switches Blobs doc (switch values,
// acknowledgements, the change log, the Run-now rate limit); a Run now then
// starts engines-run-now-background, which runs the job's own scheduled code.
// A switch set by a Netlify env var is locked: it is shown, never changed.
import type { Config } from "@netlify/functions";
import { requireAdmin } from "../lib/admin-auth.mjs";
import {
  SWITCH_BY_NAME, ENGINES, RUN_NOW, allSwitchStates, loadSwitchDoc, openSwitchStore, updateSwitchDoc,
  applyChange, applyAck, runNowAllowed, recordRunNow, overlayEnv, nextCronRun, RUN_NOW_COOLDOWN_MS,
} from "../lib/runtime-switches.mjs";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export type Deps = {
  auth?: any; store?: any; env?: Record<string, string | undefined>; now?: () => Date; log?: (l: string) => void;
  startRun?: (engine: string, req: Request) => Promise<{ ok: boolean; status?: number; detail?: string }>;
};

export function dashboardBody(doc: any, env: any, now: Date, storeOk = true) {
  const nowMs = now.getTime();
  const states = allSwitchStates(doc, env);
  const eff = overlayEnv(doc, env);
  return {
    checked_at: now.toISOString(),
    store_ok: storeOk,
    switches: states,
    engines: ENGINES.map((e) => {
      const rn = (RUN_NOW as any)[e.key];
      const allowed = rn ? runNowAllowed(doc, e.key, nowMs) : null;
      return {
        key: e.key, label: e.label, what: e.what, schedule: e.schedule,
        next_run_at: nextCronRun(e.schedule, now),
        switches: states.filter((s: any) => s.engine === e.key).map((s: any) => s.name),
        run_now: rn ? {
          available: true,
          paused: rn.pause ? eff[rn.pause] === "1" : false,
          ready: !!allowed?.ok,
          wait_ms: allowed && !allowed.ok ? allowed.wait_ms ?? null : null,
          last: doc.runs?.[e.key] ?? null,
        } : { available: false },
        ack: doc.acks?.[e.key] && Date.parse(doc.acks[e.key].until) > nowMs ? doc.acks[e.key] : null,
      };
    }),
    log: [...(doc.log || [])].reverse(),
    run_now_cooldown_ms: RUN_NOW_COOLDOWN_MS,
  };
}

async function defaultStartRun(engine: string, req: Request) {
  const origin = process.env.URL || process.env.DEPLOY_PRIME_URL || new URL(req.url).origin;
  const r = await fetch(new URL("/.netlify/functions/engines-run-now-background", origin), {
    method: "POST",
    headers: { authorization: req.headers.get("authorization") || "", "content-type": "application/json" },
    body: JSON.stringify({ engine }),
    signal: AbortSignal.timeout(8_000),
  });
  return { ok: r.status === 202 || r.ok, status: r.status };
}

export async function handle(req: Request, deps: Deps = {}): Promise<Response> {
  const who = await requireAdmin(req, deps.auth);
  if (!who.ok) return json(who.status, { error: who.status === 401 ? "sign in required" : "not the curator account" });
  const env = deps.env ?? process.env;
  const now = (deps.now ?? (() => new Date()))();
  const log = deps.log ?? ((l: string) => console.log(l));
  const store = deps.store !== undefined ? deps.store : await openSwitchStore();
  if (req.method === "GET") {
    const cur = await loadSwitchDoc(store, { log });
    return json(200, dashboardBody(cur.doc, env, now, cur.ok));
  }
  if (req.method !== "POST") return json(405, { error: "GET or POST only" });
  let body: any = null;
  try { body = await req.json(); } catch { return json(400, { error: "JSON body required" }); }
  const action = String(body?.action || "");
  if (!store) return json(503, { error: "switch store unavailable" });
  const at = now.toISOString();
  const by = who.email;

  if (action === "set" || action === "clear") {
    const name = String(body?.name || "");
    if (!SWITCH_BY_NAME[name]) return json(400, { error: "unknown switch" });
    const value = action === "clear" ? null : body?.value;
    const r: any = await updateSwitchDoc(store, (doc: any) => applyChange(doc, { name, value, by, at, env }));
    if (r.error) return json(r.status || 400, { error: r.error });
    log(`engines-admin: switch ${name} ${r.entry.old_effective} → ${r.entry.new_effective} (stored ${JSON.stringify(r.entry.old)} → ${JSON.stringify(r.entry.new)}) by ${by} at ${at}`);
    return json(200, { ok: true, entry: r.entry, ...dashboardBody(r.doc, env, now) });
  }
  if (action === "ack" || action === "unack") {
    const engine = String(body?.engine || "");
    const r: any = await updateSwitchDoc(store, (doc: any) => applyAck(doc, { engine, by, at, hours: body?.hours, clear: action === "unack", note: body?.note }));
    if (r.error) return json(r.status || 400, { error: r.error });
    log(`engines-admin: ${action} ${engine} by ${by} at ${at}`);
    return json(200, { ok: true, ...dashboardBody(r.doc, env, now) });
  }
  if (action === "run") {
    const engine = String(body?.engine || "");
    const rn = (RUN_NOW as any)[engine];
    if (!rn) return json(400, { error: "Run now is not available for this engine" });
    let refused: any = null;
    const r: any = await updateSwitchDoc(store, (doc: any) => {
      if (rn.pause && overlayEnv(doc, env)[rn.pause] === "1") { refused = { error: "this engine is switched off — turn it on first", status: 409 }; return refused; }
      const ok = runNowAllowed(doc, engine, now.getTime());
      if (!ok.ok) { refused = { error: `already started in the last 5 minutes — try again in ${Math.ceil((ok.wait_ms || 0) / 60000)} min`, status: 429, wait_ms: ok.wait_ms }; return refused; }
      return { doc: recordRunNow(doc, { engine, by, at }) };
    });
    if (r.error) return json(r.status || 400, { error: r.error, ...(r.wait_ms ? { wait_ms: r.wait_ms } : {}) });
    let started: any;
    try { started = await (deps.startRun ?? defaultStartRun)(engine, req); }
    catch (e: any) { started = { ok: false, detail: e?.message || String(e) }; }
    log(`engines-admin: run now ${engine} by ${by} at ${at} — ${started.ok ? "started" : `did not start (${started.status ?? ""} ${started.detail ?? ""})`}`);
    return json(started.ok ? 202 : 502, { ok: !!started.ok, engine, ...(started.ok ? {} : { error: "the run did not start" }), ...dashboardBody(r.doc, env, now) });
  }
  return json(400, { error: "unknown action" });
}

export default (req: Request) => handle(req);

export const config: Config = {
  path: "/api/admin/engines",
  method: ["GET", "POST"],
};
