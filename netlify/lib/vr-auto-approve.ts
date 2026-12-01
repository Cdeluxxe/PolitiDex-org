// ─────────────────────────────────────────────────────────────────────────────
// vr-auto-approve — the ONE confidence threshold for machine-approved mappings
// ─────────────────────────────────────────────────────────────────────────────
// Two places must agree on it, so it lives here and nowhere else:
//   • vr-issue-proposals.ts — a proposal at or above it is promoted to
//     'reviewed' with reviewed_by 'auto'; below it, it stays 'proposed' in the
//     human review queue.
//   • vr-derive.ts — a 'reviewed' row by 'auto' counts as a mapping the deriver
//     acts on only when its stored confidence is at or above it. An older
//     machine approval made under a lower cutoff is therefore not derived.
//
// TUNING (no deploy of code needed, just an env var + redeploy):
//   VR_AUTO_APPROVE_MIN_CONFIDENCE   default 70. Accepted range 50..100; anything
//                                    else (unset, not a number, out of range)
//                                    falls back to 70. The floor of 50 keeps
//                                    keyword-only (35) and title+summary-combined
//                                    (45) readings permanently in human review;
//                                    weak summary readings are capped at 65, so
//                                    they stay queued at the default.
//   VR_AUTO_APPROVE=0                turn automatic approval off entirely (every
//                                    proposal waits for a person). On by default.
//
// Tiny and dependency-free on purpose: vr-derive.ts imports it and keeps its
// bundle small.

export const AUTO_REVIEWER = "auto";
export const DEFAULT_AUTO_APPROVE_MIN_CONFIDENCE = 70;
export const AUTO_APPROVE_MIN_FLOOR = 50;

type Env = Record<string, string | undefined>;
const envOf = (): Env => (typeof process !== "undefined" && process.env ? (process.env as Env) : {});

export function autoApproveMinConfidence(env: Env = envOf()): number {
  const raw = env.VR_AUTO_APPROVE_MIN_CONFIDENCE;
  if (raw == null || String(raw).trim() === "") return DEFAULT_AUTO_APPROVE_MIN_CONFIDENCE;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < AUTO_APPROVE_MIN_FLOOR || n > 100) return DEFAULT_AUTO_APPROVE_MIN_CONFIDENCE;
  return Math.round(n);
}

export function autoApproveEnabled(env: Env = envOf()): boolean {
  return String(env.VR_AUTO_APPROVE ?? "").trim() !== "0";
}

export function isAutoReviewer(reviewedBy: string | null | undefined): boolean {
  return String(reviewedBy ?? "").trim().toLowerCase() === AUTO_REVIEWER;
}

// The same cutoff under the name the deriver uses: the deriver only READS a
// machine mapping's stored confidence — it never approves anything — and its
// tests pin that no deriver source mentions an approval path.
export const machineMappingMinConfidence = autoApproveMinConfidence;
