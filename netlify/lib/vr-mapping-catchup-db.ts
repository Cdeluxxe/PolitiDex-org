// ─────────────────────────────────────────────────────────────────────────────
// vr-mapping-catchup-db — the database half of vr-mapping-catchup.ts
// ─────────────────────────────────────────────────────────────────────────────
// Reads vr_measures, vr_measure_issues, vr_rollcalls and pdx_action_bills.
// Writes ONLY:
//   • vr_measures.title / short_title / summary / external_ids / updated_at on a
//     measure whose title is still a placeholder, guarded on that exact title
//   • vr_measure_issues, through the existing proposer (proposeIssuesForMeasures),
//     which never overwrites an existing mapping row
import { and, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { vrMeasures } from "../../db/schema.js";
import { proposeIssuesForMeasures } from "./vr-issue-proposals-db.js";
import {
  CATCHUP_CHAMBERS,
  CATCHUP_MEASURE_TYPES,
  type CatchupRepo,
  type CatchupRow,
} from "./vr-mapping-catchup.js";

const rowsOf = (res: any): any[] => (Array.isArray(res) ? res : res?.rows ?? []);

// The SQL twin of isPlaceholderTitle(). `col` is a trusted column expression.
const placeholder = (col: string) => sql.raw(`(
  btrim(coalesce(${col}, '')) = ''
  OR btrim(${col}) ~* '^roll call [0-9]+$'
  OR (btrim(coalesce(m.number, '')) <> ''
      AND regexp_replace(lower(coalesce(${col}, '')), '[^a-z0-9]', '', 'g')
        = regexp_replace(lower(m.number), '[^a-z0-9]', '', 'g'))
  OR btrim(${col}) ~* '^on\\s+(the\\s+)?(passage|motion|agreeing|concurring|cloture|ordering|suspending|joint resolution|resolution|bill|amendment|conference report|veto override)\\M'
)`);

const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x.replace(/'/g, "''")}'`).join(", "));

const base = (congress: number) => sql`
      m.congress = ${congress}
  AND m.chamber IN (${list(CATCHUP_CHAMBERS)})
  AND m.measure_type IN (${list(CATCHUP_MEASURE_TYPES)})
  AND m.number IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM vr_measure_issues i WHERE i.measure_id = m.id)`;

// The bill's vote-actions row: same Congress + canonical citation; a Congress.gov
// read preferred over a vote-document title, then the freshest.
const sourceJoin = sql`
  LEFT JOIN LATERAL (
    SELECT b.bill_key, b.title, b.short_title, b.summary, b.meta_source
      FROM pdx_action_bills b
     WHERE b.congress = m.congress AND b.number = m.number
     ORDER BY (b.meta_source = 'congress_gov') DESC, b.updated_at DESC
     LIMIT 1
  ) b ON true`;

const newestFirst = sql`
  ORDER BY (SELECT max(r.vote_date) FROM vr_rollcalls r WHERE r.measure_id = m.id) DESC NULLS LAST,
           m.introduced_at DESC NULLS LAST, m.id DESC`;

const cols = sql`m.id, m.congress, m.chamber, m.number, m.measure_type, m.title, m.short_title, m.summary, m.external_ids,
                 b.bill_key AS src_bill_key, b.title AS src_title, b.short_title AS src_short_title,
                 b.summary AS src_summary, b.meta_source AS src_meta_source`;

const toRow = (r: any): CatchupRow => ({
  id: Number(r.id), congress: Number(r.congress), chamber: String(r.chamber), number: r.number ?? null,
  measureType: String(r.measure_type), title: r.title ?? null, shortTitle: r.short_title ?? null,
  summary: r.summary ?? null, externalIds: (r.external_ids as Record<string, unknown>) || {},
  source: r.src_bill_key
    ? { billKey: String(r.src_bill_key), title: r.src_title ?? null, shortTitle: r.src_short_title ?? null, summary: r.src_summary ?? null, metaSource: r.src_meta_source ?? null }
    : null,
});

export const catchupRepo: CatchupRepo = {
  async candidates({ congress, limit, ledger }) {
    return rowsOf(await db.execute(sql`
      SELECT ${cols}
        FROM vr_measures m
        ${sourceJoin}
       WHERE ${base(congress)}
         AND NOT (${placeholder("m.title")} AND ${placeholder("b.title")})
         AND NOT EXISTS (
               SELECT 1 FROM jsonb_each_text(${JSON.stringify(ledger || {})}::jsonb) l
                WHERE l.key = m.id::text
                  AND l.value = md5(coalesce(m.title, '') || chr(1) || coalesce(m.short_title, '') || chr(1)
                                    || coalesce(m.summary, '') || chr(1) || coalesce(b.title, '')))
       ${newestFirst}
       LIMIT ${limit}
    `)).map(toRow);
  },

  async pendingPlaceholders({ congress, limit }) {
    const rows = rowsOf(await db.execute(sql`
      SELECT ${cols}, count(*) OVER () AS total
        FROM vr_measures m
        ${sourceJoin}
       WHERE ${base(congress)}
         AND ${placeholder("m.title")} AND ${placeholder("b.title")}
       ${newestFirst}
       LIMIT ${limit}
    `));
    return { total: rows.length ? Number(rows[0].total) : 0, rows: rows.map(toRow) };
  },

  async fillTitle(id, expectTitle, patch) {
    const wrote = await db.update(vrMeasures)
      .set(patch as any)
      .where(and(eq(vrMeasures.id, id), eq(vrMeasures.title, String(expectTitle ?? ""))))
      .returning({ id: vrMeasures.id });
    return wrote.length > 0;
  },

  async propose(ids, { autoApprove }) {
    const p = await proposeIssuesForMeasures(ids, { refreshPacks: false, autoApprove });
    return {
      proposalsWritten: p.proposalsWritten, autoApproved: p.autoApproved, queuedForReview: p.queuedForReview,
      measuresProposed: p.measuresProposed, rejectedKeys: p.rejectedKeys, affectedMembers: p.affectedMembers, errors: p.errors,
    };
  },
};
