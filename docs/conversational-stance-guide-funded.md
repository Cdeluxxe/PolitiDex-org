# Funded-Scale Conversational Stance Guide — Architecture Scaffold

**Date:** Dec 19, 2026  
**Branch:** `feat/conversational-stance-guide-funded`  
**Decision:** After reviewing PR #1789's $0 deterministic prototype and cost brief, Colt decided to build the full funded-scale experience first—using frontier models for both thinking and voice listening—so real testers can try the flagship flow and judge whether the experience is worth the cost before deciding whether to optimize down to the hybrid tier.

## Components Scaffolded
1. **Pure Agent Core (`netlify/lib/stance-guide-agent-core.mjs`)**
   - Routes open-ended conversation across all 252 canonical PolitiDex issue keys (`db/issue-keys.json`).
   - Enforces the **Hard Sunlight Transparency Rule**: the model never saves or auto-confirms a stance; every proposal carries `saved: false` and the user's exact words verbatim.
   - Deterministic **Stop-and-Revert Interrupt** pre-check (`detectInterruptCommand`) runs before any LLM call (`stop`, `hold on`, `undo`, `revert`, `cancel`, `go back`, `manual mode`, etc.).
   - Strict screen-control action allowlist (`validateScreenActions`): `open_topic`, `highlight_card`, `show_evidence`, `open_confirm_card`, `clear_highlight`, `revert_screen`.
   - Automatic **Default-to-Manual Fallback** (`buildManualFallback`) on missing gateway creds, API error, timeout, or invalid model JSON.

2. **Netlify AI Gateway Endpoint (`netlify/functions/stance-guide-agent.mts` → `POST /api/stance-guide-agent`)**
   - **Frontier thinking:** `@anthropic-ai/sdk` (`new Anthropic()`, Netlify AI Gateway injected credentials, ephemeral prompt caching on the static system prompt + 252-key catalog; configurable via `STANCE_GUIDE_THINK_MODEL`, default `claude-sonnet-4-5`).
   - **Frontier voice listening:** `@google/genai` (`new GoogleGenAI({})`, Netlify AI Gateway injected credentials; native audio transcription via `inlineData`; configurable via `STANCE_GUIDE_VOICE_MODEL`, default `gemini-2.5-pro`).
   - IP rate-limited via `netlify/lib/rate-limit.js`. Zero DB writes, zero SQL migrations.

3. **Client Runtime (`stance-guide-funded.js`)**
   - Checkpoint/undo stack snapshotted before every turn.
   - Instant `stopAndRevert()` aborts in-flight fetch (`AbortController`), stops active mic/TTS, and restores the exact pre-turn UI state.
   - Structured screen-control action executor (`executeActions`).
   - Clean `switchToManual()` fallback on any error, mic denial, or user toggle.

4. **Test Suite (`scripts/test-stance-guide-funded.mjs`)**
   - Offline Node tests covering interrupt detection, action allowlisting, Hard Sunlight invariants, voice + thinking routing, and client checkpoint/revert + manual fallback.
