// Drizzle-backed repository for the Federal Register pull (exec-fr-core.mjs) and
// its review endpoint (netlify/functions/exec-fr-review.mts).
//
// The pull WRITES only vr_exec_action_drafts and vr_exec_action_links. It READS
// vr_measures / vr_positions to recognise instruments already on file, so a
// hand-seeded order is filed as `on_file` and never re-drafted.
//
// Only the two review functions at the bottom (promoteDraft, applyLink) write the
// live vr_* tables, and only for a row a curator approved. Every write there is
// guarded the same way the seed waves are — find-or-insert on the measure number,
// ON CONFLICT DO NOTHING on the position, NOT EXISTS on the status — so an
// approval can be repeated without duplicating anything.
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import {
  vrExecActionDrafts,
  vrExecActionLinks,
  vrExecActionStatus,
  vrMeasures,
  vrPositions,
} from "../../db/schema.js";
import { resolveLink } from "./exec-fr-core.mjs";

const EXEC_TYPES = ["executive_order", "proclamation"];
const toDate = (s: any) => (s ? new Date(s) : null);

export const execFrRepo = {
  async findMeasure(measureType: string, number: string) {
    const m = await db
      .select({ id: vrMeasures.id })
      .from(vrMeasures)
      .where(and(eq(vrMeasures.measureType, measureType), eq(vrMeasures.chamber, "executive"), eq(vrMeasures.number, number)))
      .limit(1);
    if (!m.length) return null;
    const positions = await db
      .select({ id: vrPositions.id, politicianId: vrPositions.politicianId, actionType: vrPositions.actionType })
      .from(vrPositions)
      .where(eq(vrPositions.measureId, m[0].id));
    return { measureId: m[0].id, positions };
  },

  async getDraft(documentNumber: string) {
    const r = await db
      .select({ id: vrExecActionDrafts.id, reviewStatus: vrExecActionDrafts.reviewStatus, rawTextRef: vrExecActionDrafts.rawTextRef })
      .from(vrExecActionDrafts)
      .where(eq(vrExecActionDrafts.documentNumber, documentNumber))
      .limit(1);
    return r[0] || null;
  },

  async findDraftByNumber(measureType: string, number: string) {
    const r = await db
      .select({ id: vrExecActionDrafts.id, presidentId: vrExecActionDrafts.presidentId })
      .from(vrExecActionDrafts)
      .where(and(eq(vrExecActionDrafts.measureType, measureType), eq(vrExecActionDrafts.number, number)))
      .limit(1);
    return r[0] || null;
  },

  // Re-pulls refresh the raw record, notes and proposed rows (the register adds
  // disposition notes after publication). A draft a curator already approved or
  // rejected keeps its review state; an `on_file` draft stays `on_file`.
  async upsertDraft(d: any, { reviewStatus, existingMeasureId }: { reviewStatus: string; existingMeasureId: number | null }) {
    const values = {
      documentNumber: d.documentNumber,
      measureType: d.measureType,
      instrumentNumber: d.instrumentNumber,
      number: d.number,
      title: d.title,
      presidentId: d.presidentId,
      presidentName: d.presidentName,
      signingDate: toDate(d.signingDate),
      publicationDate: toDate(d.publicationDate),
      citation: d.citation,
      sourceUrl: d.sourceUrl,
      pdfUrl: d.pdfUrl,
      dispositionNotes: d.dispositionNotes || "",
      rawDocument: d.rawDocument,
      rawTextRef: d.rawTextRef ?? null,
      proposed: d.proposed,
      reviewStatus,
      existingMeasureId,
      draftVersion: d.draftVersion,
      fetchedAt: new Date(),
      updatedAt: new Date(),
    };
    const { documentNumber: _k, reviewStatus: _r, ...set } = values;
    const rows = await db
      .insert(vrExecActionDrafts)
      .values(values)
      .onConflictDoUpdate({
        target: vrExecActionDrafts.documentNumber,
        set: {
          ...set,
          // Keep the raw-text pointer from an earlier run if this one did not fetch it.
          rawTextRef: sql`coalesce(excluded.raw_text_ref, ${vrExecActionDrafts.rawTextRef})`,
          // Only an unreviewed draft can move between proposed and on_file.
          reviewStatus: sql`case when ${vrExecActionDrafts.reviewStatus} in ('approved', 'rejected')
                                 then ${vrExecActionDrafts.reviewStatus} else excluded.review_status end`,
        },
      })
      .returning({ id: vrExecActionDrafts.id });
    return rows[0].id;
  },

  async upsertLink(draftId: number, l: any) {
    const values = {
      draftId,
      relation: l.relation,
      targetType: l.targetType,
      targetNumber: l.targetNumber,
      targetDate: l.targetDate,
      partial: !!l.partial,
      detectedFrom: l.detectedFrom,
      evidence: l.evidence || "",
      targetMeasureId: l.targetMeasureId ?? null,
      targetPositionId: l.targetPositionId ?? null,
      targetDraftId: l.targetDraftId ?? null,
      proposedStatus: l.proposedStatus ?? null,
      reviewStatus: l.reviewStatus || "proposed",
      updatedAt: new Date(),
    };
    const { draftId: _d, relation: _r, targetType: _t, targetNumber: _n, reviewStatus: _s, ...set } = values;
    const rows = await db
      .insert(vrExecActionLinks)
      .values(values)
      .onConflictDoUpdate({
        target: [vrExecActionLinks.draftId, vrExecActionLinks.relation, vrExecActionLinks.targetType, vrExecActionLinks.targetNumber],
        // An applied or dismissed link is a curator decision and is not re-opened.
        set: {
          ...set,
          reviewStatus: sql`case when ${vrExecActionLinks.reviewStatus} in ('applied', 'dismissed')
                                 then ${vrExecActionLinks.reviewStatus} else excluded.review_status end`,
        },
        setWhere: sql`${vrExecActionLinks.reviewStatus} not in ('applied', 'dismissed')`,
      })
      .returning({ id: vrExecActionLinks.id });
    return rows[0]?.id ?? null;
  },
};

// ── Review queue ────────────────────────────────────────────────────────────

export async function listDrafts(status = "proposed", limit = 100) {
  const drafts = await db
    .select()
    .from(vrExecActionDrafts)
    .where(eq(vrExecActionDrafts.reviewStatus, status))
    .orderBy(sql`${vrExecActionDrafts.signingDate} desc nulls last`)
    .limit(limit);
  const ids = drafts.map((d) => d.id);
  const links = ids.length
    ? await db.select().from(vrExecActionLinks).where(inArray(vrExecActionLinks.draftId, ids))
    : [];
  // The raw API record is large and already linked by sourceUrl; omit it from the list.
  return drafts.map(({ rawDocument: _raw, ...d }) => ({ ...d, links: links.filter((l) => l.draftId === d.id) }));
}

export async function listPendingLinks(limit = 200) {
  return db
    .select()
    .from(vrExecActionLinks)
    .where(eq(vrExecActionLinks.reviewStatus, "proposed"))
    .orderBy(sql`${vrExecActionLinks.createdAt} desc`)
    .limit(limit);
}

async function insertStatusIfAbsent(positionId: number, s: any) {
  const effectiveAt = toDate(s.effectiveAt);
  const existing = await db
    .select({ id: vrExecActionStatus.id })
    .from(vrExecActionStatus)
    .where(and(
      eq(vrExecActionStatus.positionId, positionId),
      eq(vrExecActionStatus.status, s.status),
      effectiveAt ? eq(vrExecActionStatus.effectiveAt, effectiveAt) : sql`${vrExecActionStatus.effectiveAt} is null`,
    ))
    .limit(1);
  if (existing.length) return existing[0].id;
  const rows = await db
    .insert(vrExecActionStatus)
    .values({
      positionId,
      status: s.status,
      effectiveAt,
      authority: s.authority || "",
      sourceLabel: s.sourceLabel,
      sourceUrl: s.sourceUrl,
      note: s.note || "",
    })
    .returning({ id: vrExecActionStatus.id });
  return rows[0].id;
}

/**
 * Approve a draft: write its measure, issued position and standing rows into the
 * live tables. `overrides` lets the curator fix the president slug, short title or
 * summary at approval time. Refuses an `on_file` draft (the hand-seeded row wins).
 */
export async function promoteDraft(id: number, reviewer: string, overrides: any = {}) {
  const rows = await db.select().from(vrExecActionDrafts).where(eq(vrExecActionDrafts.id, id)).limit(1);
  const d: any = rows[0];
  if (!d) return { ok: false, status: 404, error: "No such draft" };
  if (d.reviewStatus === "on_file") return { ok: false, status: 409, error: "Already on file — the existing row is kept" };
  if (d.reviewStatus === "rejected") return { ok: false, status: 409, error: "Draft was rejected" };
  if (!d.number) return { ok: false, status: 422, error: "Draft has no instrument number yet" };
  const proposed = d.proposed || {};
  // Only editorial fields can be overridden; the instrument's identity, dates and
  // citation come from the register record.
  const edits: any = {};
  for (const k of ["title", "shortTitle", "summary"]) {
    if (typeof overrides.measure?.[k] === "string") edits[k] = overrides.measure[k];
  }
  const m = { ...proposed.measure, ...edits };
  const p = { ...proposed.position };
  if (typeof overrides.presidentId === "string" && /^[a-z0-9_-]{2,60}$/.test(overrides.presidentId)) {
    p.politicianId = overrides.presidentId;
  }
  if (!p.politicianId) return { ok: false, status: 422, error: "No roster slug for the signer — pass presidentId" };

  let measureId: number;
  const found = await execFrRepo.findMeasure(m.measureType, m.number);
  if (found) {
    measureId = found.measureId;
  } else {
    const ins = await db
      .insert(vrMeasures)
      .values({
        measureType: m.measureType,
        congress: null,
        chamber: "executive",
        number: m.number,
        title: m.title,
        shortTitle: m.shortTitle ?? null,
        summary: m.summary || "",
        introducedAt: toDate(m.introducedAt),
        sponsorId: null,
        status: m.status || "enacted",
        sourceUrl: m.sourceUrl,
        sourceLabel: m.sourceLabel || "Federal Register",
        externalIds: m.externalIds || {},
      })
      .returning({ id: vrMeasures.id });
    measureId = ins[0].id;
  }

  await db
    .insert(vrPositions)
    .values({
      measureId,
      politicianId: p.politicianId,
      actionType: p.actionType || "issued",
      supports: p.supports ?? true,
      actedAt: toDate(p.actedAt),
      sourceUrl: p.sourceUrl,
      note: p.note || "",
    })
    .onConflictDoNothing();
  const pos = await db
    .select({ id: vrPositions.id })
    .from(vrPositions)
    .where(and(eq(vrPositions.measureId, measureId), eq(vrPositions.politicianId, p.politicianId), eq(vrPositions.actionType, p.actionType || "issued")))
    .limit(1);
  const positionId = pos[0].id;
  for (const s of proposed.statuses || []) await insertStatusIfAbsent(positionId, s);

  await db
    .update(vrExecActionDrafts)
    .set({
      reviewStatus: "approved",
      promotedMeasureId: measureId,
      promotedPositionId: positionId,
      presidentId: p.politicianId,
      reviewedAt: new Date(),
      reviewedBy: reviewer,
      reviewNote: overrides.note ?? null,
      updatedAt: new Date(),
    })
    .where(eq(vrExecActionDrafts.id, id));

  // Links on OTHER drafts that were waiting for this instrument can now resolve.
  await reresolveLinksTo(m.measureType, d.instrumentNumber);
  return { ok: true, measureId, positionId };
}

export async function rejectDraft(id: number, reviewer: string, note?: string) {
  const r = await db
    .update(vrExecActionDrafts)
    .set({ reviewStatus: "rejected", reviewedAt: new Date(), reviewedBy: reviewer, reviewNote: note ?? null, updatedAt: new Date() })
    .where(and(eq(vrExecActionDrafts.id, id), inArray(vrExecActionDrafts.reviewStatus, ["proposed"])))
    .returning({ id: vrExecActionDrafts.id });
  return r.length ? { ok: true } : { ok: false, status: 409, error: "Only a proposed draft can be rejected" };
}

/** Re-point every open link at a target that has just come on file. */
export async function reresolveLinksTo(targetType: string, targetNumber: string | null) {
  if (!targetNumber || !EXEC_TYPES.includes(targetType)) return 0;
  const links = await db
    .select({ link: vrExecActionLinks, draft: vrExecActionDrafts })
    .from(vrExecActionLinks)
    .innerJoin(vrExecActionDrafts, eq(vrExecActionLinks.draftId, vrExecActionDrafts.id))
    .where(and(
      eq(vrExecActionLinks.targetType, targetType),
      eq(vrExecActionLinks.targetNumber, targetNumber),
      inArray(vrExecActionLinks.reviewStatus, ["proposed", "record_only"]),
    ));
  for (const { link, draft } of links) {
    const resolved = await resolveLink(execFrRepo, link, {
      ...draft,
      signingDate: draft.signingDate ? draft.signingDate.toISOString() : null,
    });
    await execFrRepo.upsertLink(draft.id, { ...link, ...resolved });
  }
  return links.length;
}

/**
 * Apply a revocation link: append its proposed rescinded / superseded row to the
 * target's issued position. The target must be on file (hand-seeded or promoted).
 */
export async function applyLink(id: number, reviewer: string) {
  const rows = await db.select().from(vrExecActionLinks).where(eq(vrExecActionLinks.id, id)).limit(1);
  const l: any = rows[0];
  if (!l) return { ok: false, status: 404, error: "No such link" };
  if (l.reviewStatus === "applied") return { ok: true, statusId: l.appliedStatusId };
  if (!l.proposedStatus) return { ok: false, status: 422, error: "This link records an amendment or partial revocation — no standing row to apply" };
  // Resolve again: the target may have come on file since the last run.
  let positionId = l.targetPositionId;
  if (!positionId) {
    const label = l.targetType === "proclamation" ? "Proclamation" : "Executive Order";
    const found = await execFrRepo.findMeasure(l.targetType, `${label} ${l.targetNumber}`);
    positionId = found?.positions?.find((p: any) => p.actionType === "issued")?.id ?? found?.positions?.[0]?.id ?? null;
  }
  if (!positionId) return { ok: false, status: 409, error: "Target instrument is not on file yet — approve its draft first" };
  const statusId = await insertStatusIfAbsent(positionId, l.proposedStatus);
  await db
    .update(vrExecActionLinks)
    .set({ reviewStatus: "applied", appliedStatusId: statusId, targetPositionId: positionId, reviewedAt: new Date(), reviewedBy: reviewer, updatedAt: new Date() })
    .where(eq(vrExecActionLinks.id, id));
  return { ok: true, statusId };
}

export async function dismissLink(id: number, reviewer: string) {
  const r = await db
    .update(vrExecActionLinks)
    .set({ reviewStatus: "dismissed", reviewedAt: new Date(), reviewedBy: reviewer, updatedAt: new Date() })
    .where(and(eq(vrExecActionLinks.id, id), inArray(vrExecActionLinks.reviewStatus, ["proposed", "record_only"])))
    .returning({ id: vrExecActionLinks.id });
  return r.length ? { ok: true } : { ok: false, status: 409, error: "Link already reviewed" };
}
