// ─────────────────────────────────────────────────────────────────────────────
// Write Your Rep — /api/district-letter (the ONE route this feature adds)
// ─────────────────────────────────────────────────────────────────────────────
// The wiring for netlify/lib/district-letter-core.mjs. Every decision — the
// gate, the caps, the facts packet, the fact checker, the tally's minimum —
// lives in that core; this file only resolves its inputs against Postgres and
// the Netlify AI Gateway and hands them over.
//
//   GET  /api/district-letter?pid=<pid>     AI-draft status for this caller
//   GET  /api/district-letter?seat=<seat>   "letters written" by issue (≥5 only)
//   POST { action: "draft", pid, issueKey, ask, story }
//   POST { action: "record", pid, issueKey }
//
// POLITIDEX SENDS NOTHING. There is no email, form or delivery code here.
//
// WHAT THIS FILE CAN REACH: voice_letter_budget (read + atomic upsert),
// voice_letters (insert-or-ignore + grouped count), voice_residency (read
// only — nothing here can verify anybody), voice_membership (read only),
// dd_issue_keys (read only), and the voting record (vr_measures,
// vr_measure_issues, vr_rollcalls, vr_member_votes, vr_positions — read only,
// verdict-bearing mappings only, the corrections overlay applied). No update or
// delete of any existing table. No letter text is stored.
//
// THE MODEL is Claude Haiku 5.5 unless DISTRICT_LETTER_MODEL names another
// (e.g. claude-haiku-4-5). The Anthropic SDK picks up the Netlify AI Gateway's
// key and base URL on its own, as threads.mts and claim-resolve.mts do; no new
// secret is needed.

import type { Config } from "@netlify/functions";
import Anthropic from "@anthropic-ai/sdk";
import { and, count, desc, eq, inArray, notInArray, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import {
  ddIssueKeys,
  voiceLetterBudget,
  voiceLetters,
  voiceMembership,
  voiceResidency,
  vrMeasureIssues,
  vrMeasures,
  vrMemberVotes,
  vrPositions,
  vrRollcalls,
} from "../../db/schema.js";
import { verifyUser } from "../../db/firebase-auth.js";
import { checkLimits, clientIp, tooManyRequests } from "../lib/rate-limit.js";
import { NON_VERDICT_STATUSES } from "../lib/vr-review-status.js";
import { applyCorrections, loadCorrections } from "../lib/vr-corrections.js";
import { canonicalPid } from "../lib/vr-normalize.js";
import { handle, textOf, PER_MINUTE_DRAFTS, MEMBER_DAILY_DRAFTS, TALLY_MIN } from "../lib/district-letter-core.mjs";

function rowsOf(res: any): any[] {
  return Array.isArray(res) ? res : res?.rows || [];
}

const deps = {
  verifyUser,
  env: { DISTRICT_LETTER_MODEL: process.env.DISTRICT_LETTER_MODEL || "" },

  async findResidency(seatKey: string, hash: string) {
    const [row] = await db
      .select({ seatKey: voiceResidency.seatKey, status: voiceResidency.status, method: voiceResidency.method })
      .from(voiceResidency)
      .where(and(eq(voiceResidency.seatKey, seatKey), eq(voiceResidency.authorHash, hash)));
    return row || null;
  },

  async findVendorVerified(pairs: { seatKey: string; authorHash: string }[]) {
    const hashes = pairs.map((p) => p.authorHash).filter(Boolean);
    if (!hashes.length) return [];
    return db
      .select({
        seatKey: voiceResidency.seatKey,
        authorHash: voiceResidency.authorHash,
        status: voiceResidency.status,
        method: voiceResidency.method,
      })
      .from(voiceResidency)
      .where(and(
        inArray(voiceResidency.authorHash, hashes),
        eq(voiceResidency.status, "verified"),
        eq(voiceResidency.method, "vendor"),
      ));
  },

  async findMembership(accountHash: string) {
    const [row] = await db
      .select({ status: voiceMembership.status, currentPeriodEnd: voiceMembership.currentPeriodEnd })
      .from(voiceMembership)
      .where(eq(voiceMembership.accountHash, accountHash));
    return row || null;
  },

  async issueExists(issueKey: string) {
    const [row] = await db.select({ issueKey: ddIssueKeys.issueKey }).from(ddIssueKeys).where(eq(ddIssueKeys.issueKey, issueKey));
    return !!row;
  },

  async budgetUsed(accountHash: string, day: string) {
    const [row] = await db
      .select({ drafts: voiceLetterBudget.drafts })
      .from(voiceLetterBudget)
      .where(and(eq(voiceLetterBudget.accountHash, accountHash), eq(voiceLetterBudget.day, day)));
    return Number(row?.drafts) || 0;
  },

  // THE CAPPED SPEND IS ONE STATEMENT: the first draft of the day inserts 1;
  // every later one adds 1 only while under the cap, so two racing requests
  // cannot both land past it. No row back means the cap refused it.
  // Drafts this account used on fromDay..toDay (Mountain-time days), read
  // from the same daily rows the daily cap uses. No new table.
  async budgetWindowUsed(accountHash: string, fromDay: string, toDay: string) {
    const res = await db.execute(sql`
      select coalesce(sum(drafts), 0)::int as n from voice_letter_budget
      where account_hash = ${accountHash} and day >= ${fromDay} and day <= ${toDay}
    `);
    return Number(rowsOf(res)[0]?.n) || 0;
  },

  async spendDraft(accountHash: string, day: string, cap: number, monthly: { fromDay: string; cap: number } | null = null) {
    const limit = Math.max(1, Math.min(MEMBER_DAILY_DRAFTS, Math.floor(Number(cap) || 1)));
    // ROLLING CAP (members): the row is written only while the account's
    // drafts over the window are under it, and the account's budget rows are
    // locked first so two racing requests are counted one after the other.
    const monthCap = monthly ? Math.max(1, Math.floor(Number(monthly.cap) || 1)) : null;
    const fromDay = monthly ? String(monthly.fromDay) : day;
    const underMonth = monthCap == null ? sql`true` : sql`(
          select coalesce(sum(drafts), 0) from voice_letter_budget
          where account_hash = ${accountHash} and day >= ${fromDay} and day <= ${day}
        ) < ${monthCap}::int`;
    const upsert = sql`
      insert into voice_letter_budget (account_hash, day, drafts)
      select ${accountHash}, ${day}, 1
      where ${underMonth}
      on conflict (account_hash, day) do update
        set drafts = voice_letter_budget.drafts + 1, updated_at = now()
        where voice_letter_budget.drafts < ${limit}::int and ${underMonth}
      returning drafts
    `;
    const res = monthCap == null
      ? await db.execute(upsert)
      : await db.transaction(async (tx: any) => {
          await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${"voice_letter_budget:" + accountHash}))`);
          return tx.execute(upsert);
        });
    return rowsOf(res).length > 0;
  },

  async refundDraft(accountHash: string, day: string) {
    await db.execute(sql`
      update voice_letter_budget set drafts = greatest(drafts - 1, 0), updated_at = now()
       where account_hash = ${accountHash} and day = ${day}
    `);
  },

  // The rep's own record on this issue: recorded votes (corrections overlay
  // applied, as /api/voting-record does) and sponsorships, on curated or
  // reviewed mappings only. The core keeps at most 3, each with its source.
  async factsFor(pid: string, issueKey: string) {
    const cpid = canonicalPid(pid);
    const mapped = db
      .select({ id: vrMeasureIssues.measureId })
      .from(vrMeasureIssues)
      .where(and(eq(vrMeasureIssues.issueKey, issueKey), notInArray(vrMeasureIssues.reviewStatus, NON_VERDICT_STATUSES)));
    const overlay = await loadCorrections([cpid]);
    const votes = await db
      .select({
        measureId: vrMeasures.id,
        number: vrMeasures.number,
        title: vrMeasures.title,
        shortTitle: vrMeasures.shortTitle,
        rollcallId: vrRollcalls.id,
        question: vrRollcalls.question,
        actionType: vrRollcalls.actionType,
        result: vrRollcalls.result,
        date: vrRollcalls.voteDate,
        sourceUrl: vrRollcalls.sourceUrl,
        sourceLabel: vrRollcalls.sourceLabel,
        position: vrMemberVotes.position,
        isParty: vrMemberVotes.isParty,
      })
      .from(vrMemberVotes)
      .innerJoin(vrRollcalls, eq(vrMemberVotes.rollcallId, vrRollcalls.id))
      .innerJoin(vrMeasures, eq(vrRollcalls.measureId, vrMeasures.id))
      .where(and(eq(vrMemberVotes.politicianId, cpid), inArray(vrRollcalls.measureId, mapped)))
      .orderBy(desc(vrRollcalls.voteDate))
      .limit(12);
    const corrected = applyCorrections(votes as any[], overlay, cpid);
    const spons = await db
      .select({
        measureId: vrMeasures.id,
        number: vrMeasures.number,
        title: vrMeasures.title,
        shortTitle: vrMeasures.shortTitle,
        actionType: vrPositions.actionType,
        date: vrPositions.actedAt,
        sourceUrl: vrPositions.sourceUrl,
      })
      .from(vrPositions)
      .innerJoin(vrMeasures, eq(vrPositions.measureId, vrMeasures.id))
      .where(and(
        eq(vrPositions.politicianId, cpid),
        inArray(vrPositions.measureId, mapped),
        inArray(vrPositions.actionType, ["sponsor", "cosponsor"]),
      ))
      .orderBy(desc(vrPositions.actedAt))
      .limit(6);
    return [
      ...corrected.map((r: any) => ({ ...r, kind: "vote" })),
      ...spons.map((r: any) => ({ ...r, kind: r.actionType, sourceLabel: "Official record" })),
    ];
  },

  // One model call. Haiku 5.5 rejects temperature, top_p, top_k, a manual
  // thinking budget and an assistant prefill, and the core sends none of them.
  // If the gateway refuses the effort setting itself, the call is retried once
  // without it rather than failing every draft.
  async askModel(params: any) {
    const anthropic = new Anthropic();
    try {
      return textOf(await anthropic.messages.create(params));
    } catch (e: any) {
      if (params.output_config && Number(e?.status) === 400) {
        const { output_config: _drop, ...rest } = params;
        return textOf(await anthropic.messages.create(rest));
      }
      throw e;
    }
  },

  // ON CONFLICT DO NOTHING against the (seat, issue, month, author) unique
  // index: a second tap the same month writes nothing and answers false.
  async recordLetter(v: { seatKey: string; issueKey: string; month: string; officeLevel: string; authorHash: string }) {
    const rows = await db
      .insert(voiceLetters)
      .values(v)
      .onConflictDoNothing({ target: [voiceLetters.seatKey, voiceLetters.issueKey, voiceLetters.month, voiceLetters.officeLevel, voiceLetters.authorHash] })
      .returning({ id: voiceLetters.id });
    return rows.length > 0;
  },

  // Counts only, grouped by issue and office level, with the minimum applied
  // in SQL as well as in the core.
  async tallyFor(seatKey: string, month: string) {
    const rows = await db
      .select({ issueKey: voiceLetters.issueKey, officeLevel: voiceLetters.officeLevel, n: count() })
      .from(voiceLetters)
      .where(and(eq(voiceLetters.seatKey, seatKey), eq(voiceLetters.month, month)))
      .groupBy(voiceLetters.issueKey, voiceLetters.officeLevel)
      .having(sql`count(*) >= ${TALLY_MIN}`);
    return rows.map((r) => ({ issueKey: r.issueKey, officeLevel: r.officeLevel, n: Number(r.n) || 0 }));
  },

  // Drafts: 3 a minute per person (the hidden per-minute limit), plus an
  // address ceiling. Records and status reads are looser; the tally is public.
  async limit(req: Request, user: { uid?: string } | null, kind: string) {
    const per = kind === "draft"
      ? [
          { cls: "user", id: user?.uid || "", limit: { max: PER_MINUTE_DRAFTS, windowSeconds: 60 } },
          { cls: "ip", id: clientIp(req), limit: { max: 20, windowSeconds: 3600 } },
        ]
      : kind === "record"
        ? [
            { cls: "user", id: user?.uid || "", limit: { max: 30, windowSeconds: 3600 } },
            { cls: "ip", id: clientIp(req), limit: { max: 60, windowSeconds: 3600 } },
          ]
        : [{ cls: "ip", id: clientIp(req), limit: { max: 120, windowSeconds: 3600 } }];
    const decision = await checkLimits(`district-letter-${kind}`, per);
    return decision.ok ? null : tooManyRequests(decision.retryAfter);
  },
};

export default async (req: Request): Promise<Response> => {
  try {
    return await handle(req, deps);
  } catch (err) {
    console.error("district-letter error", err);
    return new Response(JSON.stringify({ error: "Something went wrong.", fallback: true }), {
      status: 500,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }
};

export const config: Config = {
  path: "/api/district-letter",
};
