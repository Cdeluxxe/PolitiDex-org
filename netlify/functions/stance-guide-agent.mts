// ─────────────────────────────────────────────────────────────────────────────
// Compass — Funded-Scale Conversational Stance Guide (/api/stance-guide-agent)
// ─────────────────────────────────────────────────────────────────────────────
// Frontier thinking model (@anthropic-ai/sdk) + frontier voice-listening model
// (@google/genai) routed through Netlify AI Gateway injected credentials.
//
// HARD SUNLIGHT RULE: this endpoint NEVER writes user stances to any database.
// Every response returns validated screen-control actions, parked adjacent
// topics, and a draft stance proposal that requires an explicit client-side
// "Confirm & Save" click. Enforces 4-tier reply/credit caps, non-expiring
// credit top-off packs, and a site-wide daily spend ceiling with graceful
// downgrade to manual mode.

import type { Config } from "@netlify/functions";
import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import issueKeysData from "../../db/issue-keys.json" with { type: "json" };
import { checkLimits, clientIp, tooManyRequests } from "../lib/rate-limit.js";
import {
  DEFAULT_THINK_MODEL,
  DEFAULT_VOICE_MODEL,
  buildManualFallback,
  normalizeSiteDailySpend,
  parseSiteDailySpendCapUsd,
  recordSiteDailySpend,
  handleAgentRequest,
} from "../lib/stance-guide-agent-core.mjs";
import { getStore } from "@netlify/blobs";
import { compassWvaOrigin, createCompassWvaLoader } from "../lib/compass-wva-live.mjs";
import { verifyUser } from "../../db/firebase-auth.js";
import {
  GUEST_USAGE_STORE,
  guestUsageKey,
  normalizeGuestUsage,
  recordGuestTasteTurn,
  accountUsageKey,
} from "../lib/compass-guest-cap.mjs";
import { accountHash, membershipTier } from "../lib/membership-core.mjs";
import { compassCreditPack, voiceMembership } from "../../db/schema.js";
import { and, asc, desc, eq, gt, inArray, ne, notInArray, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import {
  pdxStatedPositions,
  pdxVoteActions,
  vrMeasureIssues,
  vrMeasures,
  vrMemberVotes,
  vrRollcalls,
} from "../../db/schema.js";
import { NON_VERDICT_STATUSES } from "../lib/vr-review-status.js";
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
  const mimeType = String(opts.mimeType || "audio/webm").split(";")[0].trim().toLowerCase() || "audio/webm";
  const models = Array.from(new Set([opts.model || DEFAULT_VOICE_MODEL, DEFAULT_VOICE_MODEL, "gemini-3.8-flash"]));
  let lastError: unknown = null;
  for (const model of models) {
    try {
      const res = await genAI.models.generateContent({
        model,
        contents: [
          {
            role: "user",
            parts: [
              {
                text: "Transcribe the user's spoken words verbatim. Do not paraphrase, summarize, or add punctuation that changes meaning. Return only the exact transcript text.",
              },
              {
                inlineData: {
                  mimeType,
                  data: opts.audioBase64,
                },
              },
            ],
          },
        ],
      });
      return { transcript: (res.text || "").trim() };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("voice_transcription_failed");
}


// ── 4-tier Compass usage caps, credit packs & site-wide daily spend ceiling ──
// Tier 1  Guest (signed out):                  10 replies/day,   30/month → Join the People
// Tier 2  Join the People (free account):      14 credits/week (+1-week rollover, bank max 28), 60/month backstop → Membership or packs
// Tier 3  Membership ($20/yr, base):           35 credits/week (+1-week rollover, bank max 70), 150/month backstop → Grand Jury · Ultra or packs
// Tier 4  Grand Jury · Ultra ($50/yr, ultra): 100 credits/day,  700/month → Credit top-off packs
// Credit top-off packs (250/$3.30, 500/$5.50, 1,200/$11) never expire and are
// spent only after the tier's daily or monthly allowance runs out (1 credit
// text, 2 credits voice), up to 200 pack credits/day.
// Site-wide daily spend ceiling (COMPASS_SITE_DAILY_SPEND_CAP_USD, default $25)
// switches Compass gracefully to manual mode if a traffic spike hits it.
const guestUsageMemory = new Map<string, any>();
const SITE_SPEND_STORE = "compass-site-spend";
const SITE_SPEND_KEY = "daily-v1";
let siteSpendMemory: { dayKey: string; spentUsd: number } | null = null;

async function callerAccount(req: Request): Promise<{ uid: string } | null> {
  const header = req.headers.get("authorization") || "";
  if (!header.startsWith("Bearer ")) return null;
  try {
    const user = await verifyUser(req);
    return user && user.uid && !user.isAnonymous ? { uid: String(user.uid) } : null;
  } catch {
    return null;
  }
}

async function callerMembershipTier(uid: string): Promise<"account" | "member" | "ultra"> {
  try {
    const [row] = await db
      .select({
        status: voiceMembership.status,
        tier: voiceMembership.tier,
        currentPeriodEnd: voiceMembership.currentPeriodEnd,
      })
      .from(voiceMembership)
      .where(eq(voiceMembership.accountHash, accountHash(uid)));
    return membershipTier(row || null) as "account" | "member" | "ultra";
  } catch {
    return "account";
  }
}

async function loadPackCredits(uid: string): Promise<number> {
  try {
    const [row] = await db
      .select({ n: sql<number>`coalesce(sum(${compassCreditPack.creditsRemaining}), 0)` })
      .from(compassCreditPack)
      .where(eq(compassCreditPack.accountHash, accountHash(uid)));
    return Math.max(0, Math.floor(Number(row?.n) || 0));
  } catch {
    return 0;
  }
}

async function spendPackCredits(uid: string, cost: number): Promise<number> {
  const hash = accountHash(uid);
  const need = Math.max(1, Math.floor(cost));
  return db.transaction(async (tx) => {
    const rows = await tx
      .select({ id: compassCreditPack.id, rem: compassCreditPack.creditsRemaining })
      .from(compassCreditPack)
      .where(and(eq(compassCreditPack.accountHash, hash), gt(compassCreditPack.creditsRemaining, 0)))
      .orderBy(asc(compassCreditPack.id))
      .for("update");
    const total = rows.reduce((sum, r) => sum + Number(r.rem || 0), 0);
    if (total < need) return total;
    let left = need;
    for (const r of rows) {
      if (left <= 0) break;
      const take = Math.min(left, Number(r.rem || 0));
      if (take > 0) {
        await tx
          .update(compassCreditPack)
          .set({
            creditsRemaining: sql`${compassCreditPack.creditsRemaining} - ${take}`,
            updatedAt: sql`now()`,
          })
          .where(eq(compassCreditPack.id, r.id));
        left -= take;
      }
    }
    return total - need;
  });
}

function guestStore(): any {
  try {
    return getStore({ name: GUEST_USAGE_STORE, consistency: "strong" });
  } catch {
    return null;
  }
}

async function loadGuestUsage(key: string) {
  const store = guestStore();
  if (store) {
    try {
      const v = await store.get(key, { type: "json" });
      if (v) return v;
    } catch {
      /* fall through to memory */
    }
  }
  return guestUsageMemory.get(key) || null;
}

async function saveGuestUsage(key: string, value: any) {
  guestUsageMemory.set(key, value);
  if (guestUsageMemory.size > 5000) {
    const first = guestUsageMemory.keys().next().value;
    if (first) guestUsageMemory.delete(first);
  }
  const store = guestStore();
  if (store) {
    try { await store.setJSON(key, value); } catch { /* memory copy still counts on this instance */ }
  }
}

function siteSpendStore(): any {
  try {
    return getStore({ name: SITE_SPEND_STORE, consistency: "strong" });
  } catch {
    return null;
  }
}

async function loadSiteSpend() {
  const store = siteSpendStore();
  if (store) {
    try {
      const v = await store.get(SITE_SPEND_KEY, { type: "json" });
      if (v) return v;
    } catch {
      /* fall through to memory */
    }
  }
  return siteSpendMemory;
}

async function saveSiteSpend(value: { dayKey: string; spentUsd: number }) {
  siteSpendMemory = value;
  const store = siteSpendStore();
  if (store) {
    try { await store.setJSON(SITE_SPEND_KEY, value); } catch { /* memory copy still counts */ }
  }
}

async function buildSiteSpendGate() {
  const capUsd = parseSiteDailySpendCapUsd(process.env.COMPASS_SITE_DAILY_SPEND_CAP_USD);
  let current = normalizeSiteDailySpend(await loadSiteSpend(), new Date());
  return {
    capUsd,
    get spend() { return current; },
    async recordSpend(costUsd: number) {
      const latest = normalizeSiteDailySpend(await loadSiteSpend(), new Date());
      const base = {
        dayKey: current.dayKey,
        spentUsd: Math.max(latest.spentUsd, current.spentUsd),
      };
      current = recordSiteDailySpend(base, costUsd, new Date());
      await saveSiteSpend(current);
    },
  };
}

async function buildUsageGate(ip: string, accountUid: string | null, scope: "guest" | "account" | "member" | "ultra") {
  const key = accountUid ? accountUsageKey(accountUid) : guestUsageKey(ip);
  const now = new Date();
  let current = normalizeGuestUsage(await loadGuestUsage(key), now);
  let packBal = accountUid ? await loadPackCredits(accountUid) : 0;
  return {
    scope,
    get usage() { return current; },
    usageAfter() { return current; },
    packCredits() { return packBal; },
    async recordTurn(opts: { source?: string; cost?: number } = {}) {
      const source = opts && opts.source === "pack" ? "pack" : "tier";
      const cost = Number.isFinite(Number(opts?.cost)) && Number(opts.cost) > 0 ? Math.floor(Number(opts.cost)) : 1;
      if (source === "pack" && accountUid) {
        packBal = await spendPackCredits(accountUid, cost);
      }
      const latest = normalizeGuestUsage(await loadGuestUsage(key), new Date());
      // Weekly bank: take whichever copy is on the later Monday week; if both
      // are on the same week, keep the higher spend and that week's carry.
      const lw = latest.weekKey || "";
      const cw = current.weekKey || "";
      const weekSrc = lw > cw ? latest : cw > lw ? current : null;
      const base = {
        dayKey: current.dayKey,
        monthKey: current.monthKey,
        dayUsed: Math.max(latest.dayUsed, current.dayUsed),
        monthUsed: Math.max(latest.monthUsed, current.monthUsed),
        packDayUsed: Math.max(latest.packDayUsed || 0, current.packDayUsed || 0),
        weekKey: weekSrc ? weekSrc.weekKey : (current.weekKey || latest.weekKey || null),
        weekUsed: weekSrc ? weekSrc.weekUsed : Math.max(latest.weekUsed || 0, current.weekUsed || 0),
        weekCarry: weekSrc ? weekSrc.weekCarry : Math.max(latest.weekCarry || 0, current.weekCarry || 0),
        prevWeekKey: weekSrc ? weekSrc.prevWeekKey : (current.prevWeekKey || latest.prevWeekKey || null),
        prevWeekLeft: weekSrc ? weekSrc.prevWeekLeft : Math.max(latest.prevWeekLeft || 0, current.prevWeekLeft || 0),
        guestGeneralUsed: Math.max(latest.guestGeneralUsed || 0, current.guestGeneralUsed || 0),
        guestReservedUsed: Math.max(latest.guestReservedUsed || 0, current.guestReservedUsed || 0),
      };
      current = recordGuestTasteTurn(base, new Date(), { source, cost, scope });
      await saveGuestUsage(key, current);
    },
  };
}

export default async (req: Request, context?: { waitUntil?: (p: Promise<unknown>) => void }) => {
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

  // 4-tier caps + non-expiring credit top-off packs + site-wide daily spend ceiling.
  const account = await callerAccount(req);
  const signedIn = !!account;
  const viewerTier: "guest" | "account" | "member" | "ultra" = account
    ? await callerMembershipTier(account.uid)
    : "guest";
  const paidMember = viewerTier === "member" || viewerTier === "ultra";
  const [guestGate, siteSpendGate] = await Promise.all([
    buildUsageGate(ip, account ? account.uid : null, viewerTier),
    buildSiteSpendGate(),
  ]);

  // Who Reps Me handoff (Colt, Dec 23 2026): Compass never runs its own ZIP-only
  // rep lookup and never asks for a ZIP in chat. "My reps" questions, a ZIP, or a
  // street address are handed to Who Reps Me (/find, #pdx-map-search-input) by the
  // deterministic resolvers in stance-guide-agent-core.mjs, and the visitor's exact
  // federal + state reps come from that page's own address lookup.

  // Same live profile inputs as the visitor's page. Five-minute memory cache,
  // plus a deploy-specific shared cache so cold instances do not recompute.
  // A failed live read returns undefined, and Compass keeps the committed snapshot.
  const wvaOrigin = compassWvaOrigin(req);
  const waitUntil = context && typeof context.waitUntil === "function" ? (p: Promise<unknown>) => context!.waitUntil!(p) : undefined;
  const loadLiveWva = createCompassWvaLoader({
    origin: wvaOrigin,
    namespace: (process.env.DEPLOY_ID || "current") + "/" + wvaOrigin,
    waitUntil,
    sharedCache: {
      get: (key: string) => getStore("compass-live-wva").get(key, { type: "json" }),
      set: (key: string, value: unknown) => getStore("compass-live-wva").setJSON(key, value as any),
    },
  });

  const result = await handleAgentRequest(
    body,
    {
      issueKeys: ISSUE_KEYS,
      callThinkingModel,
      callVoiceModel,
      loadExtraBillRows,
      loadLiveStances,
      loadLiveVotingRecord,
      loadLiveWva,
      waitUntil,
      guestGate,
      siteSpendGate,
      viewerTier,
      env: {
        STANCE_GUIDE_THINK_MODEL: process.env.STANCE_GUIDE_THINK_MODEL || DEFAULT_THINK_MODEL,
        STANCE_GUIDE_VOICE_MODEL: process.env.STANCE_GUIDE_VOICE_MODEL || DEFAULT_VOICE_MODEL,
        COMPASS_SITE_DAILY_SPEND_CAP_USD: process.env.COMPASS_SITE_DAILY_SPEND_CAP_USD || "",
      },
    }
  );

  if (result && typeof result === "object") {
    (result as any).viewer = {
      signedIn,
      scope: viewerTier,
      tier: viewerTier,
      member: paidMember,
      ultra: viewerTier === "ultra",
    };
  }

  return Response.json(result, {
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

// Live voting record for Compass (vr_member_votes → vr_rollcalls → vr_measures +
// verdict-bearing vr_measure_issues, plus state rows in pdx_vote_actions), cached
// 5 min per politician per warm instance. Returns PER-VOTE rows:
//   { billNumber, title, chamber, congress, session, rollNumber, voteDate, question,
//     actionType, position, result, totals, issueKeys, issueEffects: [{ issueKey,
//     supportMeaning }], jurisdiction: "federal" | "state", state, route, sourceUrl }
// compass-site-knowledge-p2.mjs lists them; compass-site-knowledge.mjs aggregates
// them per issue (advanced / against) for Word vs Action.
// Gracefully returns [] when no DB URL is configured or the DB is unreachable.
const liveVotingRecordCache = new Map<string, { at: number; rows: any[] }>();
const LIVE_VOTING_RECORD_CAP = 2000;

function isoDay(v: unknown): string {
  if (!v) return "";
  const d = v instanceof Date ? v : new Date(String(v));
  return Number.isNaN(d.getTime()) ? String(v).slice(0, 10) : d.toISOString().slice(0, 10);
}

function isFederalChamber(chamber: unknown): boolean {
  const c = String(chamber || "").toLowerCase();
  return c === "house" || c === "senate";
}

async function loadLiveVotingRecord(pid: string): Promise<any[]> {
  if (!pid || (!process.env.NETLIFY_DATABASE_URL && !process.env.DATABASE_URL)) return [];
  const cached = liveVotingRecordCache.get(pid);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.rows;
  let rows: any[] = [];
  let ok = true;
  try {
    const votes = await db
      .select({
        measureId: vrMeasures.id,
        number: vrMeasures.number,
        title: vrMeasures.title,
        externalIds: vrMeasures.externalIds,
        chamber: vrRollcalls.chamber,
        congress: vrRollcalls.congress,
        session: vrRollcalls.session,
        rollNumber: vrRollcalls.rollNumber,
        voteDate: vrRollcalls.voteDate,
        question: vrRollcalls.question,
        actionType: vrRollcalls.actionType,
        result: vrRollcalls.result,
        totals: vrRollcalls.totals,
        sourceUrl: vrRollcalls.sourceUrl,
        position: vrMemberVotes.position,
      })
      .from(vrMemberVotes)
      .innerJoin(vrRollcalls, eq(vrMemberVotes.rollcallId, vrRollcalls.id))
      .innerJoin(vrMeasures, eq(vrRollcalls.measureId, vrMeasures.id))
      .where(eq(vrMemberVotes.politicianId, pid))
      .orderBy(desc(vrRollcalls.voteDate))
      .limit(LIVE_VOTING_RECORD_CAP);

    const measureIds = [...new Set(votes.map((v: any) => Number(v.measureId)).filter((n) => Number.isFinite(n)))];
    const issuesByMeasure = new Map<number, { issueKey: string; supportMeaning: string }[]>();
    for (let i = 0; i < measureIds.length; i += 500) {
      const chunk = measureIds.slice(i, i + 500);
      const maps = await db
        .select({
          measureId: vrMeasureIssues.measureId,
          issueKey: vrMeasureIssues.issueKey,
          supportMeaning: vrMeasureIssues.supportMeaning,
        })
        .from(vrMeasureIssues)
        .where(and(inArray(vrMeasureIssues.measureId, chunk), notInArray(vrMeasureIssues.reviewStatus, NON_VERDICT_STATUSES)));
      for (const m of maps) {
        const key = String(m.issueKey || "").trim().toLowerCase();
        if (!key) continue;
        const meaning = String(m.supportMeaning || "yea_supports");
        const list = issuesByMeasure.get(Number(m.measureId)) || [];
        if (!list.some((e) => e.issueKey === key && e.supportMeaning === meaning)) {
          list.push({ issueKey: key, supportMeaning: meaning });
        }
        issuesByMeasure.set(Number(m.measureId), list);
      }
    }

    const seen = new Set<string>();
    for (const v of votes as any[]) {
      const federal = v.congress != null && isFederalChamber(v.chamber);
      const ext = v.externalIds && typeof v.externalIds === "object" ? v.externalIds : {};
      const effects = issuesByMeasure.get(Number(v.measureId)) || [];
      const ch = String(v.chamber || "").toLowerCase();
      const route =
        federal && v.session != null && v.rollNumber != null
          ? "/vote/" + v.congress + "/" + ch + "/" + v.session + "/" + v.rollNumber
          : null;
      rows.push({
        billNumber: v.number ? String(v.number) : "",
        title: String(v.title || ""),
        chamber: String(v.chamber || ""),
        congress: v.congress ?? null,
        session: v.session != null ? String(v.session) : String(ext.utahSession || ""),
        rollNumber: v.rollNumber ?? null,
        voteDate: isoDay(v.voteDate),
        question: String(v.question || ""),
        actionType: String(v.actionType || ""),
        position: String(v.position || ""),
        result: String(v.result || ""),
        totals: v.totals && typeof v.totals === "object" ? v.totals : null,
        issueKeys: [...new Set(effects.map((e) => e.issueKey))],
        issueEffects: effects,
        jurisdiction: federal ? "federal" : "state",
        state: null,
        route,
        sourceUrl: v.sourceUrl ? String(v.sourceUrl) : null,
      });
      seen.add(String(v.number || "").replace(/\s+/g, "").toUpperCase() + "|" + isoDay(v.voteDate));
    }

    // State legislature rows mirrored in pdx_vote_actions (jurisdiction <> 'us').
    try {
      const stateRows = await db
        .select({
          jurisdiction: pdxVoteActions.jurisdiction,
          chamber: pdxVoteActions.chamber,
          session: pdxVoteActions.session,
          rollNumber: pdxVoteActions.rollNumber,
          voteDate: pdxVoteActions.voteDate,
          billKey: pdxVoteActions.billKey,
          measureNumber: pdxVoteActions.measureNumber,
          state: pdxVoteActions.state,
          vote: pdxVoteActions.vote,
          question: pdxVoteActions.question,
          voteKind: pdxVoteActions.voteKind,
          result: pdxVoteActions.result,
          topicTags: pdxVoteActions.topicTags,
          sourceUrl: pdxVoteActions.sourceUrl,
        })
        .from(pdxVoteActions)
        .where(and(eq(pdxVoteActions.politicianId, pid), ne(pdxVoteActions.jurisdiction, "us")))
        .orderBy(desc(pdxVoteActions.voteDate))
        .limit(LIVE_VOTING_RECORD_CAP);
      for (const r of stateRows as any[]) {
        const num = String(r.measureNumber || r.billKey || "");
        const day = isoDay(r.voteDate);
        if (seen.has(num.replace(/\s+/g, "").toUpperCase() + "|" + day)) continue;
        const keys = [
          ...new Set<string>(
            Array.isArray(r.topicTags) ? r.topicTags.map((k: any) => String(k).trim().toLowerCase()).filter(Boolean) : []
          ),
        ];
        rows.push({
          billNumber: num,
          title: "",
          chamber: String(r.chamber || ""),
          congress: null,
          session: r.session != null ? String(r.session) : "",
          rollNumber: r.rollNumber ?? null,
          voteDate: day,
          question: String(r.question || ""),
          actionType: String(r.voteKind || ""),
          position: String(r.vote || ""),
          result: String(r.result || ""),
          totals: null,
          issueKeys: keys,
          issueEffects: keys.map((k) => ({ issueKey: k, supportMeaning: "yea_supports" })),
          jurisdiction: "state",
          state: r.state ? String(r.state) : String(r.jurisdiction || "").toUpperCase() || null,
          route: null,
          sourceUrl: r.sourceUrl ? String(r.sourceUrl) : null,
        });
      }
    } catch {
      // State mirror unavailable: keep the vr_* rows.
    }
  } catch {
    rows = [];
    ok = false;
  }
  // Cache successes (including a genuine empty record); never cache a DB failure.
  if (ok) {
    liveVotingRecordCache.set(pid, { at: Date.now(), rows });
    if (liveVotingRecordCache.size > 500) {
      const first = liveVotingRecordCache.keys().next().value;
      if (first) liveVotingRecordCache.delete(first);
    }
  }
  return rows;
}

export const config: Config = {
  path: "/api/stance-guide-agent",
  method: "POST",
};
