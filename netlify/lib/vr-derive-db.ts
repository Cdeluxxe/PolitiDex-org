// ─────────────────────────────────────────────────────────────────────────────
// vr-derive-db — the database half of vr-derive.ts
// ─────────────────────────────────────────────────────────────────────────────
// Reads vr_measures + vr_measure_issues (the mapping) and pdx_vote_actions (the
// positions); writes ONLY vr_rollcalls and vr_member_votes, insert-only
// (ON CONFLICT DO NOTHING). vr_measure_issues is never written here.
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pdxVoteActions, vrMeasureIssues, vrMeasures, vrMemberVotes, vrRollcalls } from "../../db/schema.js";
import type { ActionRow, DeriveCursor, DeriveRepo, MappingRow, MemberVoteInsert, RollRef, RollcallInsert } from "./vr-derive.js";

const rowsOf = (res: any): any[] => (Array.isArray(res) ? res : res?.rows ?? []);
const BATCH = 500;

// One bound parameter carrying the whole key list, unpacked in SQL.
const keySet = (keys: string[]) => sql`(SELECT jsonb_array_elements_text(${JSON.stringify(keys)}::jsonb))`;

const toRoll = (r: any): RollRef => ({
  chamber: String(r.chamber), congress: Number(r.congress), session: Number(r.session), rollNumber: Number(r.roll_number),
  billKey: String(r.bill_key), maxUpdated: String(r.max_updated),
});

export const deriveRepo: DeriveRepo = {
  async mappingRows(): Promise<MappingRow[]> {
    const rows = await db
      .select({
        measureId: vrMeasures.id, congress: vrMeasures.congress, number: vrMeasures.number,
        reviewStatus: vrMeasureIssues.reviewStatus, reviewedBy: vrMeasureIssues.reviewedBy,
        confidence: vrMeasureIssues.confidence,
      })
      .from(vrMeasureIssues)
      .innerJoin(vrMeasures, eq(vrMeasureIssues.measureId, vrMeasures.id))
      .where(and(isNotNull(vrMeasures.congress), isNotNull(vrMeasures.number)));
    return rows as MappingRow[];
  },

  async newRolls(billKeys, limit) {
    if (!billKeys.length) return [];
    // min(bill_key): every row of a roll call carries the same bill key.
    return rowsOf(await db.execute(sql`
      SELECT a.chamber, a.congress, a.session, a.roll_number, min(a.bill_key) AS bill_key,
             max(a.updated_at)::text AS max_updated
        FROM pdx_vote_actions a
       WHERE a.jurisdiction = 'us'
         AND a.bill_key IN ${keySet(billKeys)}
         AND NOT EXISTS (
               SELECT 1 FROM vr_rollcalls r
                WHERE r.chamber = a.chamber AND r.congress = a.congress
                  AND r.session = a.session AND r.roll_number = a.roll_number)
       GROUP BY a.chamber, a.congress, a.session, a.roll_number
       ORDER BY max(a.vote_date) DESC, a.chamber, a.roll_number DESC
       LIMIT ${limit}
    `)).map(toRoll);
  },

  async changedRolls(billKeys, cursor: DeriveCursor | null, limit) {
    if (!billKeys.length) return [];
    const after = cursor
      ? sql`HAVING (max(a.updated_at), a.chamber, a.congress, a.session, a.roll_number)
                 > (${cursor.updatedAt}::timestamptz, ${cursor.chamber}::text, ${cursor.congress}::int, ${cursor.session}::int, ${cursor.rollNumber}::int)`
      : sql.raw("");
    return rowsOf(await db.execute(sql`
      SELECT a.chamber, a.congress, a.session, a.roll_number, min(a.bill_key) AS bill_key,
             max(a.updated_at)::text AS max_updated
        FROM pdx_vote_actions a
       WHERE a.jurisdiction = 'us'
         AND a.bill_key IN ${keySet(billKeys)}
         AND EXISTS (
               SELECT 1 FROM vr_rollcalls r
                WHERE r.chamber = a.chamber AND r.congress = a.congress
                  AND r.session = a.session AND r.roll_number = a.roll_number)
       GROUP BY a.chamber, a.congress, a.session, a.roll_number
       ${after}
       ORDER BY max(a.updated_at), a.chamber, a.congress, a.session, a.roll_number
       LIMIT ${limit}
    `)).map(toRoll);
  },

  async rollRows(r) {
    const rows = await db
      .select({
        chamber: pdxVoteActions.chamber, congress: pdxVoteActions.congress, session: pdxVoteActions.session,
        rollNumber: pdxVoteActions.rollNumber, politicianId: pdxVoteActions.politicianId,
        bioguideId: pdxVoteActions.bioguideId, memberId: pdxVoteActions.memberId, memberName: pdxVoteActions.memberName,
        party: pdxVoteActions.party, state: pdxVoteActions.state, vote: pdxVoteActions.vote,
        billKey: pdxVoteActions.billKey, voteDate: pdxVoteActions.voteDate, question: pdxVoteActions.question,
        result: pdxVoteActions.result, sourceUrl: pdxVoteActions.sourceUrl, sourceLabel: pdxVoteActions.sourceLabel,
        voteKind: pdxVoteActions.voteKind,
      })
      .from(pdxVoteActions)
      .where(and(
        eq(pdxVoteActions.jurisdiction, "us"), eq(pdxVoteActions.chamber, r.chamber),
        eq(pdxVoteActions.congress, r.congress), eq(pdxVoteActions.session, r.session),
        eq(pdxVoteActions.rollNumber, r.rollNumber),
      ))
      .orderBy(pdxVoteActions.memberIdScheme, pdxVoteActions.memberId);
    return rows as ActionRow[];
  },

  async ensureRollcall(rc: RollcallInsert) {
    const ins = await db.insert(vrRollcalls).values(rc)
      .onConflictDoNothing({ target: [vrRollcalls.chamber, vrRollcalls.congress, vrRollcalls.session, vrRollcalls.rollNumber] })
      .returning({ id: vrRollcalls.id });
    if (ins.length) return { id: ins[0].id, created: true };
    const id = await deriveRepo.rollcallId({ ...rc, billKey: "", maxUpdated: "" });
    if (id == null) throw new Error("roll call neither inserted nor found");
    return { id, created: false };
  },

  async rollcallId(r) {
    const rows = await db.select({ id: vrRollcalls.id }).from(vrRollcalls).where(and(
      eq(vrRollcalls.chamber, r.chamber), eq(vrRollcalls.congress, r.congress),
      eq(vrRollcalls.session, r.session), eq(vrRollcalls.rollNumber, r.rollNumber),
    )).limit(1);
    return rows.length ? rows[0].id : null;
  },

  async insertMemberVotes(rows: MemberVoteInsert[]) {
    const out: string[] = [];
    for (let i = 0; i < rows.length; i += BATCH) {
      const wrote = await db.insert(vrMemberVotes).values(rows.slice(i, i + BATCH))
        .onConflictDoNothing({ target: [vrMemberVotes.rollcallId, vrMemberVotes.politicianId] })
        .returning({ pid: vrMemberVotes.politicianId });
      for (const w of wrote) out.push(w.pid);
    }
    return out;
  },
};
