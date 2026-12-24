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

## Compass Freemium Tier Breakdown
**Core principle — express lane, never a lockout:** Every PolitiDex stance card, issue page, Word vs Action record, and manual stance-recording tool stays 100% open to every visitor on every tier. **Compass** is the conversational express lane—never a paywall on civic data or participation.

| Tier | What's Included | Role in Unit Economics | Cap & Refill Behavior |
|---|---|---|---|
| **Free** | Generous starter allowance of Compass prompts (conversational Q&A + stance drafting) plus full manual stance access | Zero-barrier onboarding and habit formation | Monthly refill cap (same pattern as PolitiDex's existing monthly caps); gracefully switches to default-to-manual mode when reached |
| **Basic Membership** | Expanded monthly Compass prompt allowance across all 252 canonical topics | Covers AI serving cost cleanly with predictable unit economics | Higher monthly refill cap; automatic default-to-manual fallback if exhausted |
| **Premium** | Full **frontier voice listening + frontier thinking + live screen-control actions** (`open_topic`, `highlight_card`, `show_evidence`, `open_confirm_card`, instant stop-and-revert) | High-value margin tier that funds free civic access | Generous monthly refill cap with optional top-up/refill; never locks out manual stance editing |

### Key Guardrails
- **Monthly refill cap:** Mirrors PolitiDex's existing monthly refill model so serving costs stay bounded without punitive hard lockouts.
- **Graceful downgrade:** Hitting a monthly Compass cap never traps a user—Compass hands off smoothly into manual mode with all confirmed stances and Transparency Ledger entries intact.
- **Hard Sunlight Rule across all tiers:** Free, Basic, and Premium all share the exact same explicit-confirmation gate; no tier ever auto-saves a stance without the user's click.

### Locked Baseline Pricing Decision — 25% AI Budget Slice (Dec 19, 2026)
- **Status:** **LOCKED BASELINE** — Colt's decided Compass freemium pricing on Dec 19, 2026 (superseding the earlier 40% draft).
- **Annual AI budget per member:** `$4.00/yr` (400 cents; Colt, Dec 24 2026 — previously `25% × $20/yr = $5.00/yr`) (keeping `$15.00/yr` / 75% for platform ops and subsidizing Free tier access).
- **Monthly AI budget per member:** `$4.00 ÷ 12 = ~$0.33/month` (`$0.3333`).
- **Funded-tier frontier chat (`$0.02–$0.05` per 10-turn conversation, text-only):** **~8 to 21 full conversations/month** (~80–210 frontier stance turns/month; voice audio adds its own per-minute cost).
- **Hybrid-tier stances (`0.005¢–0.02¢` = `$0.00005–$0.0002` per stance):** **~2,080 to 8,330 stances/month** (more than 8× the entire 252-topic PolitiDex catalog every month).

## Live Preview Surface (`/compass.html`)
- **Unlinked & `noindex` preview:** `/compass.html` (`compass.css`, `compass-app.js`) wired to `stance-guide-funded.js` → `POST /api/stance-guide-agent`.
- **Reusable Arrival Pop-Up:** `compass-popup.js` (`window.PDXCompassPopup`) renders the friendly person-silhouette avatar and warm chat bubble on arrival, dismissible per session, ready for site-wide enablement once approved.
- **Debate / Q&A Multi-Topic Weaving:** `park_topic` action + `suggested_topics` array surface adjacent canonical topics mentioned in conversation as one-click follow-up cards.
- **25% Monthly AI Refill Guardrail:** Enforced in `netlify/lib/stance-guide-agent-core.mjs` and `netlify/functions/stance-guide-agent.mts` (`$4.00/yr` / `~$0.33/month` per member), downgrading smoothly to Manual Mode when hit with zero lockout of stance data.
