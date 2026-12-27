import type { Config } from "@netlify/functions";

// ──────────────────────────────────────────────────────────────────────────
// Provisions generator — scheduled wake (hourly at :48)
// ──────────────────────────────────────────────────────────────────────────
// bill-provisions.mts is a BACKGROUND function (one model call per bill, ~60
// bills a run), and Netlify does not allow `schedule` on a background function.
// This sends the POST that wakes it. The worker keeps its own lock, queue and
// checks; a wake while a run is going is a no-op. Hourly (was every 30 min),
// 25 minutes after vote-actions (:23) writes new bill pages. The worker orders
// its queue by Colt's priority (Dec 26, 2026): 119th Congress bills that were
// enacted or passed at least one chamber first, then the 118th, 117th and
// earlier; bills that died in committee without passing a chamber are skipped.
// Each generated record also carries a section-by-section map of every
// canonical issue key each section touches, with multi-touch counts. Once every generated page has
// a current section (or a recorded reason it cannot have one), a run reads one
// state blob, finds nothing to do and ends — no model call is made.

export default async (): Promise<void> => {
  const origin = process.env.URL || "https://politidex.fyi";
  try {
    const r = await fetch(`${origin}/.netlify/functions/bill-provisions`, { method: "POST", signal: AbortSignal.timeout(10_000) });
    console.log(`bill-provisions-cron: worker woken (HTTP ${r.status})`);
  } catch (e: any) {
    console.log(`bill-provisions-cron: worker not woken — ${e?.message || e}`);
  }
};

export const config: Config = {
  schedule: "48 * * * *",
};
