// ─────────────────────────────────────────────────────────────────────────────
// Voting Record — drizzle-backed repository for automatic mapping proposals
// ─────────────────────────────────────────────────────────────────────────────
// The database half of netlify/lib/vr-issue-proposals.ts. Kept separate so the
// proposal/review logic can be executed in tests against an in-memory repo.

import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "../../db/index.js";
import { getStore } from "@netlify/blobs";
import { pdxActionBills, vrMeasureIssues, vrMeasures, vrMemberVotes, vrRollcalls } from "../../db/schema.js";
import { BILL_TEXT_STORE_NAME, textFromResponses } from "./bill-text.js";
import { resetMappingVersionMemo, writeMemberPack } from "./vr-pack.js";
import {
  proposeForMeasures,
  rejectProposal,
  reviewProposal,
  type MappingRow,
  type ProposalRepo,
} from "./vr-issue-proposals.js";

export const dbProposalRepo: ProposalRepo = {
  async loadMeasures(ids) {
    if (!ids.length) return [];
    const rows = await db
      .select({
        id: vrMeasures.id,
        measureType: vrMeasures.measureType,
        title: vrMeasures.title,
        shortTitle: vrMeasures.shortTitle,
        summary: vrMeasures.summary,
        sourceUrl: vrMeasures.sourceUrl,
        congress: vrMeasures.congress,
        number: vrMeasures.number,
      })
      .from(vrMeasures)
      .where(inArray(vrMeasures.id, ids));
    const texts = await billTextsFor(rows);
    return rows.map(({ congress, number, ...m }) => ({ ...m, ...(texts.get(numKey(congress, number)) || {}) }));
  },

  async mappedMeasureIds(ids) {
    if (!ids.length) return new Set();
    const rows = await db
      .selectDistinct({ id: vrMeasureIssues.measureId })
      .from(vrMeasureIssues)
      .where(inArray(vrMeasureIssues.measureId, ids));
    return new Set(rows.map((r) => r.id));
  },

  async insertProposal(row) {
    const res = await db
      .insert(vrMeasureIssues)
      .values(row)
      .onConflictDoNothing({ target: [vrMeasureIssues.measureId, vrMeasureIssues.issueKey, vrMeasureIssues.supportMeaning] })
      .returning({ id: vrMeasureIssues.id });
    return res.length ? res[0].id : null;
  },

  async getMapping(id) {
    const [r] = await db.select().from(vrMeasureIssues).where(eq(vrMeasureIssues.id, id));
    return (r as MappingRow) ?? null;
  },

  async findMapping(measureId, issueKey) {
    const [r] = await db
      .select()
      .from(vrMeasureIssues)
      .where(and(eq(vrMeasureIssues.measureId, measureId), eq(vrMeasureIssues.issueKey, issueKey)));
    return (r as MappingRow) ?? null;
  },

  async updateMapping(id, expectStatus, set) {
    const [r] = await db
      .update(vrMeasureIssues)
      .set(set as any)
      .where(and(eq(vrMeasureIssues.id, id), eq(vrMeasureIssues.reviewStatus, expectStatus)))
      .returning();
    return (r as MappingRow) ?? null;
  },

  async listMappings({ status, limit }) {
    const q = db.select().from(vrMeasureIssues);
    const rows = status
      ? await q.where(eq(vrMeasureIssues.reviewStatus, status)).orderBy(desc(vrMeasureIssues.id)).limit(limit)
      : await q.orderBy(desc(vrMeasureIssues.id)).limit(limit);
    return rows as MappingRow[];
  },

  async votersForMeasures(ids) {
    if (!ids.length) return [];
    const rows = await db
      .selectDistinct({ pid: vrMemberVotes.politicianId })
      .from(vrMemberVotes)
      .innerJoin(vrRollcalls, eq(vrMemberVotes.rollcallId, vrRollcalls.id))
      .where(inArray(vrRollcalls.measureId, ids));
    return rows.map((r) => r.pid);
  },

  async refreshPacks(pids) {
    // Same discipline as the ingest's pack loop: drop the memoised mapping version
    // first so packs are written under the key the next read will ask for.
    resetMappingVersionMemo();
    let written = 0;
    const errors: string[] = [];
    for (const pid of pids) {
      try { await writeMemberPack(pid); written++; }
      catch (e: any) { errors.push(`pack ${pid}: ${e?.message || String(e)}`); }
    }
    return { written, errors };
  },
};

// Proposal rows joined with their measure, for the review queue.
export async function listProposalQueue(status: string | null, limit: number) {
  const rows = await dbProposalRepo.listMappings({ status, limit });
  const ids = [...new Set(rows.map((r) => r.measureId))];
  const measures = ids.length
    ? await db
        .select({
          id: vrMeasures.id, number: vrMeasures.number, congress: vrMeasures.congress,
          chamber: vrMeasures.chamber, title: vrMeasures.title, sourceUrl: vrMeasures.sourceUrl,
        })
        .from(vrMeasures)
        .where(inArray(vrMeasures.id, ids))
    : [];
  const byId = new Map(measures.map((m) => [m.id, m]));
  return rows.map((r) => ({ ...r, measure: byId.get(r.measureId) ?? null }));
}

export const proposeIssuesForMeasures = (ids: number[], opts?: { refreshPacks?: boolean; autoApprove?: boolean }) =>
  proposeForMeasures(dbProposalRepo, ids, opts);
export const reviewIssueProposal = (id: number, body: any) => reviewProposal(dbProposalRepo, id, body);
export const rejectIssueProposal = (id: number, body: any) => rejectProposal(dbProposalRepo, id, body);

// ── Bill text for the proposer (read-only) ──────────────────────────────────
// The vote-actions job stores each bill's text (GovInfo XML) in its raw payload
// (Blobs "raw-ingest-votes", pdx_action_bills.raw_ref). The proposer reads that
// payload when it is there; it never fetches or writes. A bill without stored
// text is matched on its summary, then its title (which never auto-approves).
export const PROPOSER_TEXT_READS_MAX = 40;
const numKey = (congress: number | null, number: string | null) =>
  `${congress ?? ""}|${String(number || "").toLowerCase().replace(/[^a-z0-9]/g, "")}`;
async function billTextsFor(rows: Array<{ measureType: string | null; congress: number | null; number: string | null }>) {
  const out = new Map<string, { text?: string; officialTitle?: string; textShortTitle?: string }>();
  try {
    const want = rows.filter((r) => r.congress && r.number && r.measureType !== "amendment" && r.measureType !== "nomination");
    if (!want.length) return out;
    const bills = await db
      .select({ congress: pdxActionBills.congress, number: pdxActionBills.number, rawRef: pdxActionBills.rawRef })
      .from(pdxActionBills)
      .where(inArray(pdxActionBills.number, [...new Set(want.map((r) => r.number!))]));
    const refs = new Map(bills.filter((b) => b.rawRef).map((b) => [numKey(b.congress, b.number), b.rawRef!]));
    const store = getStore(BILL_TEXT_STORE_NAME);
    let reads = 0;
    for (const r of want) {
      const k = numKey(r.congress, r.number);
      const ref = refs.get(k);
      if (!ref || out.has(k) || reads >= PROPOSER_TEXT_READS_MAX) continue;
      reads++;
      try {
        const env = (await store.get(ref, { type: "json" })) as { responses?: any[] } | null;
        const t = textFromResponses(env?.responses || null);
        if (t.text || t.officialTitle) out.set(k, { text: t.text || undefined, officialTitle: t.officialTitle || undefined, textShortTitle: t.textShortTitle || undefined });
      } catch { /* no stored text: summary / title path */ }
    }
  } catch { /* text is optional input; never block proposals on it */ }
  return out;
}
