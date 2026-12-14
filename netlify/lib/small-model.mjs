// ─────────────────────────────────────────────────────────────────────────────
// small-model.mjs — the small Claude model used on the live site
// ─────────────────────────────────────────────────────────────────────────────
// Three Netlify Functions call a small, cheap model for short JSON work:
//   · /api/claim-resolve     pick a politician and issue from a closed menu
//   · /api/community         non-binding triage of a community post
//   · /api/threads           non-binding triage of a comment
//
// The default is Claude Haiku 5.5 (claude-haiku-5-5), reached through the
// Netlify AI Gateway the same way Haiku 4.5 was. To flip back without a code
// change, set the Netlify env var PDX_SMALL_MODEL to claude-haiku-4-5 and
// redeploy so Functions pick up the new value.
//
// Haiku 5.5 notes, kept here so the three call sites stay in lockstep:
//   · It returns 400 for temperature, top_p, top_k, a manual thinking
//     budget_tokens, and an assistant prefill. Do not send those.
//   · Adaptive thinking is on by default, and thinking tokens count against
//     max_tokens. We steer that with output_config.effort = "low" (the
//     installed SDK types this on the beta API only, but the stable Messages
//     API and the Netlify AI Gateway accept it). Haiku 4.5 does not, so the
//     extra is omitted when PDX_SMALL_MODEL is a 4.5 id.
//   · The same text uses about 30% more tokens than on Haiku 4.5.

export const SMALL_MODEL_ENV = "PDX_SMALL_MODEL";
export const SMALL_MODEL_DEFAULT = "claude-haiku-5-5";

/** Request keys Haiku 5.5 rejects with HTTP 400. Call sites must not send these. */
export const SMALL_MODEL_BANNED_PARAMS = [
  "temperature",
  "top_p",
  "top_k",
  "budget_tokens",
];

export function smallModel() {
  const raw = String(process.env[SMALL_MODEL_ENV] || "").trim();
  return raw || SMALL_MODEL_DEFAULT;
}

function isHaiku45(model) {
  return /haiku-4-5/.test(String(model || ""));
}

/** Extra Messages API fields that are safe for the selected small model. */
export function smallModelExtras() {
  if (isHaiku45(smallModel())) return {};
  return { output_config: { effort: "low" } };
}
