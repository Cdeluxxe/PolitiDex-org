// Background runner for the engines dashboard's "Run now" button (15-minute
// limit, so a job's own time budget always fits). Started only by
// /api/admin/engines, which forwards the curator's Firebase ID token after it
// has validated the engine and recorded the start (one per engine per 5 min).
// Here the token is checked again (requireAdmin), the engine must be on the
// RUN_NOW allow-list, and the start the endpoint recorded is claimed once
// (claimRunNow): a direct call without a fresh recorded start does nothing.
// It then runs the job's own scheduled entry point, unchanged, so the job's
// switches, budgets, cursors and time limits all apply exactly as on a
// scheduled run. Allow-listed jobs (see RUN_NOW in runtime-switches.mjs):
//   exec-fr     drafts to the review queue only
//   floor       Congressional Record pull only (no scoring, no Locker)
//   discovery   the budget-checked, ticketed start of campaign-site discovery
//   health      the voting-record / executive-order health check
import type { Config } from "@netlify/functions";
import { requireAdmin } from "../lib/admin-auth.mjs";
import { RUN_NOW, openSwitchStore, updateSwitchDoc, claimRunNow, finishRunNow } from "../lib/runtime-switches.mjs";

export const RUNNERS: Record<string, () => Promise<any>> = {
  "exec-fr": async () => (await import("./exec-fr-cron.mts")).default(),
  floor: async () => (await import("./crec-floor-cron.mts")).default(),
  discovery: async () => (await import("./discover-campaign-sites-cron.mts")).default(),
  health: async () => (await import("./vr-health-cron.mts")).runHealth(true),
};

export async function handle(req: Request, deps: { auth?: any; store?: any; runners?: Record<string, () => Promise<any>>; now?: () => Date; log?: (l: string) => void } = {}): Promise<{ ok: boolean; reason?: string }> {
  const log = deps.log ?? ((l: string) => console.log(l));
  const who = await requireAdmin(req, deps.auth);
  if (!who.ok) { log("engines-run-now: not the curator — ignored"); return { ok: false, reason: "auth" }; }
  let engine = "";
  try { engine = String((await req.json())?.engine || ""); } catch { /* empty */ }
  const runner = (deps.runners ?? RUNNERS)[engine];
  if (!(RUN_NOW as any)[engine] || !runner) { log(`engines-run-now: ${JSON.stringify(engine)} is not on the Run now list — ignored`); return { ok: false, reason: "engine" }; }
  const store = deps.store !== undefined ? deps.store : await openSwitchStore();
  if (!store) { log("engines-run-now: switch store unavailable — not started"); return { ok: false, reason: "store" }; }
  const now = deps.now ?? (() => new Date());
  const claim: any = await updateSwitchDoc(store, (doc: any) => claimRunNow(doc, engine, now().getTime()));
  if (claim.error) { log(`engines-run-now: ${engine} — ${claim.error}; not started`); return { ok: false, reason: "claim" }; }
  log(`engines-run-now: ${engine} started by ${who.email}`);
  let result = "finished";
  try { await runner(); }
  catch (e: any) { result = `failed: ${String(e?.message || e).slice(0, 160)}`; }
  log(`engines-run-now: ${engine} ${result}`);
  await updateSwitchDoc(store, (doc: any) => finishRunNow(doc, engine, { at: now().toISOString(), result })).catch(() => null);
  return { ok: result === "finished" };
}

export default async (req: Request): Promise<void> => { await handle(req); };

export const config: Config = {
  background: true,
};
