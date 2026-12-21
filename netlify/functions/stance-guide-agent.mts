// ─────────────────────────────────────────────────────────────────────────────
// Compass — Funded-Scale Conversational Stance Guide (/api/stance-guide-agent)
// ─────────────────────────────────────────────────────────────────────────────
// Frontier thinking model (@anthropic-ai/sdk) + frontier voice-listening model
// (@google/genai) routed through Netlify AI Gateway injected credentials.
//
// HARD SUNLIGHT RULE: this endpoint NEVER writes user stances to any database.
// Every response returns validated screen-control actions, parked adjacent
// topics, and a draft stance proposal that requires an explicit client-side
// "Confirm & Save" click. Enforces Colt's locked 25% monthly AI budget
// baseline ($5/yr = ~$0.42/mo) with graceful downgrade to manual mode.

import type { Config } from "@netlify/functions";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import issueKeysData from "../../db/issue-keys.json" with { type: "json" };
import { checkLimits, clientIp, tooManyRequests } from "../lib/rate-limit.js";
import {
  DEFAULT_THINK_MODEL,
  DEFAULT_VOICE_MODEL,
  buildManualFallback,
  currentMonthKey,
  detectZipCode,
  handleAgentRequest,
} from "../lib/stance-guide-agent-core.mjs";
import { lookupZipReps } from "../lib/compass-zip-lookup.mjs";
import { getStore } from "@netlify/blobs";
import { and, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pdxStatedPositions } from "../../db/schema.js";
// Politician / bill jumps: explicit "take me to <politician>" / "go to <bill>"
// requests are resolved in stance-guide-agent-core.mjs against db/share-index.json
// and the committed bill pages (netlify/lib/compass-entity-bills.mjs). Bill pages
// the scheduled bill job generated later live in Blobs "bill-pages" index
// "index/pages-v1"; they are read here at runtime (never bundled) and merged in.
// Full-site navigation: the system prompt built in stance-guide-agent-core.mjs
// carries the verified POLITIDEX SITE MAP (netlify/lib/compass-site-map.mjs), and
// stage_directions.navigate is validated there so Compass only ever returns a
// real same-origin PolitiDex route. Still never writes user stances to any DB.

const ISSUE_KEYS: string[] = Array.isArray((issueKeysData as any)?.keys)
  ? (issueKeysData as any).keys.filter((k: any) => typeof k === "string")
  : Array.isArray(issueKeysData)
    ? issueKeysData.map((item: any) => (typeof item === "string" ? item : item?.key)).filter(Boolean)
    : [];

// Soft per-IP monthly usage accumulator (in-memory per warm lambda instance;
// paired with client session budget state so zero SQL migrations are needed).
const ipMonthlyUsage = new Map<string, { monthKey: string; spentUsd: number; turnsUsed: number }>();

function mergeIpBudget(ip: string, clientBudget: any) {
  const monthKey = currentMonthKey();
  const key = `${ip}:${monthKey}`;
  const rec = ipMonthlyUsage.get(key) || { monthKey, spentUsd: 0, turnsUsed: 0 };
  const clientSameMonth = clientBudget?.monthKey === monthKey;
  const clientSpent = clientSameMonth && Number.isFinite(Number(clientBudget?.spentUsd))
    ? Math.max(0, Number(clientBudget.spentUsd))
    : 0;
  const clientTurns = clientSameMonth && Number.isFinite(Number(clientBudget?.turnsUsed))
    ? Math.max(0, Math.floor(Number(clientBudget.turnsUsed)))
    : 0;

  return {
    monthKey,
    tier: clientBudget?.tier || "premium",
    spentUsd: Math.max(rec.spentUsd, clientSpent),
    turnsUsed: Math.max(rec.turnsUsed, clientTurns),
  };
}

function recordIpBudget(ip: string, updatedBudget: any) {
  if (!updatedBudget || !updatedBudget.monthKey) return;
  const key = `${ip}:${updatedBudget.monthKey}`;
  ipMonthlyUsage.set(key, {
    monthKey: updatedBudget.monthKey,
    spentUsd: Number(updatedBudget.spentUsd || 0),
    turnsUsed: Number(updatedBudget.turnsUsed || 0),
  });
  // Bound memory if lambda stays warm across many visitors
  if (ipMonthlyUsage.size > 4000) {
    const firstKey = ipMonthlyUsage.keys().next().value;
    if (firstKey) ipMonthlyUsage.delete(firstKey);
  }
}

async function callThinkingModel(opts: {
  model: string;
  systemPrompt: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  userText: string;
  activeTopicKey?: string | null;
}) {
  if (!process.env.ANTHROPIC_API_KEY && !process.env.ANTHROPIC_BASE_URL) {
    throw new Error("anthropic_gateway_not_configured");
  }
  const anthropic = new Anthropic(); // Netlify AI Gateway injects ANTHROPIC_API_KEY & ANTHROPIC_BASE_URL
  const userMessage = opts.activeTopicKey
    ? `[Current screen topic: ${opts.activeTopicKey}]\n${opts.userText}`
    : opts.userText;

  const res = await anthropic.messages.create({
    model: opts.model || DEFAULT_THINK_MODEL,
    // Claude 5.x thinks adaptively by default and thinking counts against
    // max_tokens, so give the JSON reply room and keep effort low (same
    // approach as district-letter-core modelParams).
    max_tokens: 4000,
    ...(/^claude-[a-z]+-[5-9](?:-|$)/.test(opts.model || DEFAULT_THINK_MODEL)
      ? { output_config: { effort: "low" } }
      : {}),
    system: [
      {
        type: "text",
        text: opts.systemPrompt,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [
      ...opts.history.map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content: userMessage },
    ],
  });

  return (res.content as any[])
    .filter((b) => b && b.type === "text" && typeof b.text === "string")
    .map((b) => b.text)
    .join("")
    .trim();
}

async function callVoiceModel(opts: { audioBase64: string; mimeType: string; model: string }) {
  if (!process.env.GEMINI_API_KEY && !process.env.GOOGLE_GEMINI_BASE_URL) {
    throw new Error("gemini_gateway_not_configured");
  }
  const genAI = new GoogleGenAI({}); // Netlify AI Gateway injects GEMINI_API_KEY & GOOGLE_GEMINI_BASE_URL
  const res = await genAI.models.generateContent({
    model: opts.model || DEFAULT_VOICE_MODEL,
    contents: [
      {
        role: "user",
        parts: [
          {
            text: "Transcribe the user's spoken words verbatim. Do not paraphrase, summarize, or add punctuation that changes meaning. Return only the exact transcript text.",
          },
          {
            inlineData: {
              mimeType: opts.mimeType || "audio/webm",
              data: opts.audioBase64,
            },
          },
        ],
      },
    ],
  });

  return { transcript: (res.text || "").trim() };
}

export default async (req: Request) => {
  if (req.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  const ip = clientIp(req);
  // checkLimits(endpoint, actors) is async and resolves { ok }. Calling it with a
  // single array returned a Promise, whose .ok is undefined, so every Compass
  // request was refused with 429 and the client fell back to
  // "I can't reach my AI side right now".
  const limit = await checkLimits("stance-guide-agent", [
    { cls: "ip-min", id: ip, limit: { max: 20, windowSeconds: 60 } },
    { cls: "ip-hr", id: ip, limit: { max: 180, windowSeconds: 3_600 } },
  ]);
  if (!limit.ok) {
    return tooManyRequests(limit.retryAfterSec);
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return Response.json(buildManualFallback("invalid_request_json"), { status: 400 });
  }

  const mergedBudget = mergeIpBudget(ip, body?.budget);

  // ZIP → reps: if this message (or an earlier visitor turn) names a 5-digit
  // ZIP, resolve city/state, congressional district, and the sitting senators
  // + House member, and hand that to Compass as VISITOR LOCATION context.
  let visitorLocation: any = null;
  try {
    let zip = detectZipCode(body?.message);
    if (!zip && Array.isArray(body?.history)) {
      for (let i = body.history.length - 1; i >= 0 && !zip; i--) {
        const h = body.history[i];
        if (h && h.role === "user") zip = detectZipCode(h.content);
      }
    }
    if (zip) visitorLocation = await lookupZipReps(zip);
  } catch {
    visitorLocation = null;
  }

  const result = await handleAgentRequest(
    { ...body, budget: mergedBudget, ...(visitorLocation ? { visitorLocation } : {}) },
    {
      issueKeys: ISSUE_KEYS,
      callThinkingModel,
      callVoiceModel,
      loadExtraBillRows,
      loadLiveStances,
      env: {
        STANCE_GUIDE_THINK_MODEL: process.env.STANCE_GUIDE_THINK_MODEL || DEFAULT_THINK_MODEL,
        STANCE_GUIDE_VOICE_MODEL: process.env.STANCE_GUIDE_VOICE_MODEL || DEFAULT_VOICE_MODEL,
      },
    }
  );

  if (result?.mode === "frontier" && result?.budget) {
    recordIpBudget(ip, result.budget);
  }

  const payload = visitorLocation && result && typeof result === "object" ? { ...result, visitor_location: visitorLocation } : result;

  return Response.json(payload, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
};

// Generated bill pages: one small index blob, cached per warm instance for 10 min.
let generatedBillRowsCache: { at: number; rows: string[][] } | null = null;
async function loadExtraBillRows(): Promise<string[][]> {
  if (generatedBillRowsCache && Date.now() - generatedBillRowsCache.at < 10 * 60 * 1000) {
    return generatedBillRowsCache.rows;
  }
  let rows: string[][] = [];
  try {
    const idx: any = await getStore("bill-pages").get("index/pages-v1", { type: "json" });
    const pages = idx && typeof idx === "object" && idx.pages && typeof idx.pages === "object" ? idx.pages : {};
    for (const e of Object.values<any>(pages)) {
      if (e && e.s && e.n) rows.push([String(e.s), String(e.n), String(e.t || "")]);
    }
  } catch {
    rows = [];
  }
  generatedBillRowsCache = { at: Date.now(), rows };
  return rows;
}

// Live promoted Evidence Locker stances (pdx_stated_positions), cached 5 min per warm instance.
// Gracefully returns [] when no DB URL is configured or DB is unreachable (local/offline tests).
const liveStancesCache = new Map<string, { at: number; rows: any[] }>();
async function loadLiveStances(pid: string): Promise<any[]> {
  if (!pid || (!process.env.NETLIFY_DATABASE_URL && !process.env.DATABASE_URL)) return [];
  const cached = liveStancesCache.get(pid);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.rows;
  let rows: any[] = [];
  try {
    const dbRows = await db
      .select()
      .from(pdxStatedPositions)
      .where(and(eq(pdxStatedPositions.politicianId, pid), eq(pdxStatedPositions.status, "active")));
    rows = Array.isArray(dbRows) ? dbRows : [];
  } catch {
    rows = [];
  }
  liveStancesCache.set(pid, { at: Date.now(), rows });
  if (liveStancesCache.size > 500) {
    const first = liveStancesCache.keys().next().value;
    if (first) liveStancesCache.delete(first);
  }
  return rows;
}

export const config: Config = {
  path: "/api/stance-guide-agent",
  method: "POST",
};
