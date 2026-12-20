// ─────────────────────────────────────────────────────────────────────────────
// Deep-Root Issue Tree & Bill-Section Read-Only DB Helper
// ─────────────────────────────────────────────────────────────────────────────
// Strictly read-only. Never writes to Postgres and never alters existing live
// voting-record or Word vs Action endpoints. Supports both rollup lenses
// ('per_bill' and 'per_provision') with zero bill weights.
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "../../db/index.js";
import { issueNodes, billSections, billSectionIssues } from "../../db/schema.js";
import coreTable from "./issue-core-of.json" with { type: "json" };
import {
  ROLLUP_LENSES,
  normalizeLens,
  buildIssueTree,
  buildBillSectionTree,
  getDescendantKeys,
  computeIssueRollup,
  compareBothLenses,
} from "./issue-tree-core.mjs";

const PALETTE = (coreTable && coreTable.palette) || {};

export { ROLLUP_LENSES, normalizeLens };

export async function loadIssueNodes() {
  return db
    .select({
      key: issueNodes.key,
      parentKey: issueNodes.parentKey,
      branchKey: issueNodes.branchKey,
      depth: issueNodes.depth,
      sortOrder: issueNodes.sortOrder,
      label: issueNodes.label,
      shortLabel: issueNodes.shortLabel,
      description: issueNodes.description,
      isBranch: issueNodes.isBranch,
      isScorable: issueNodes.isScorable,
      isActive: issueNodes.isActive,
    })
    .from(issueNodes)
    .where(eq(issueNodes.isActive, true))
    .orderBy(asc(issueNodes.depth), asc(issueNodes.sortOrder), asc(issueNodes.key));
}

export async function loadIssueTree() {
  const rows = await loadIssueNodes();
  const { roots, byKey } = buildIssueTree(rows, PALETTE);
  return {
    branches: roots,
    totalNodes: byKey.size,
    palette: PALETTE,
  };
}

export async function loadBillSections(measureId) {
  const mid = Number(measureId);
  if (!Number.isInteger(mid) || mid <= 0) return [];
  const [nodeRows, secRows] = await Promise.all([
    loadIssueNodes(),
    db
      .select({
        id: billSections.id,
        measureId: billSections.measureId,
        parentSectionId: billSections.parentSectionId,
        sectionType: billSections.sectionType,
        sectionRef: billSections.sectionRef,
        heading: billSections.heading,
        summary: billSections.summary,
        sourceUrl: billSections.sourceUrl,
        sortOrder: billSections.sortOrder,
        removed: billSections.removed,
      })
      .from(billSections)
      .where(and(eq(billSections.measureId, mid), eq(billSections.removed, false)))
      .orderBy(asc(billSections.sortOrder), asc(billSections.id)),
  ]);
  if (!secRows.length) return [];
  const secIds = secRows.map((s) => s.id);
  const issueRows = await db
    .select({
      billSectionId: billSectionIssues.billSectionId,
      issueKey: billSectionIssues.issueKey,
      direction: billSectionIssues.direction,
      rationale: billSectionIssues.rationale,
      sourceUrl: billSectionIssues.sourceUrl,
    })
    .from(billSectionIssues)
    .where(inArray(billSectionIssues.billSectionId, secIds));

  const { byKey } = buildIssueTree(nodeRows, PALETTE);
  return buildBillSectionTree(secRows, issueRows, PALETTE, byKey);
}

/**
 * Load section-to-issue rollup under 'per_bill', 'per_provision', or 'both'.
 * Optional filters: issueKey (includes all descendants), measureIds.
 */
export async function loadIssueRollup(options = {}) {
  const mode = String(options.lens || "per_provision").trim().toLowerCase();
  const nodeRows = await loadIssueNodes();
  const { byKey } = buildIssueTree(nodeRows, PALETTE);

  const conditions = [eq(billSections.removed, false)];
  if (Array.isArray(options.measureIds) && options.measureIds.length > 0) {
    const cleanIds = options.measureIds.map(Number).filter((n) => Number.isInteger(n) && n > 0);
    if (cleanIds.length) conditions.push(inArray(billSections.measureId, cleanIds));
  }
  if (options.issueKey) {
    const key = String(options.issueKey).trim();
    const keys = getDescendantKeys(byKey, key);
    if (!keys.length) {
      return { lens: mode === "both" ? "both" : normalizeLens(mode), byIssue: {}, matchedKeys: [] };
    }
    conditions.push(inArray(billSectionIssues.issueKey, keys));
  }

  const mappedRows = await db
    .select({
      measureId: billSections.measureId,
      billSectionId: billSectionIssues.billSectionId,
      issueKey: billSectionIssues.issueKey,
      direction: billSectionIssues.direction,
      removed: billSections.removed,
    })
    .from(billSectionIssues)
    .innerJoin(billSections, eq(billSections.id, billSectionIssues.billSectionId))
    .where(and(...conditions));

  if (mode === "both") {
    const cmp = compareBothLenses(mappedRows, nodeRows, { palette: PALETTE });
    const filtered = options.issueKey
      ? { [options.issueKey]: cmp.byIssue[options.issueKey] }
      : cmp.byIssue;
    return { lens: "both", byIssue: filtered };
  }

  const lens = normalizeLens(mode);
  const rollup = computeIssueRollup(mappedRows, nodeRows, { lens, palette: PALETTE });
  const filtered = options.issueKey
    ? { [options.issueKey]: rollup.byIssue[options.issueKey] }
    : rollup.byIssue;
  return { lens, byIssue: filtered };
}
