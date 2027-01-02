#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
// Deep-Root Issue Tree & Bill-Section Mapping — Phase 1 verification
// ─────────────────────────────────────────────────────────────────────────────
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import {
  ROLLUP_LENSES,
  normalizeLens,
  normalizeDirection,
  buildIssueTree,
  buildBillSectionTree,
  getDescendantKeys,
  getAncestorKeys,
  computeIssueRollup,
  compareBothLenses,
} from "../netlify/lib/issue-tree-core.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

const MIG_PATH = "netlify/database/migrations/20270101001055_deep_root_issue_tree.sql";
const migSql = read(MIG_PATH);
const schemaTs = read("db/schema.ts");
const dbHelper = read("netlify/lib/issue-tree-db.mjs");
const fnEndpoint = read("netlify/functions/issue-tree.mts");
const issueKeysJson = JSON.parse(read("db/issue-keys.json"));
const coreOfJson = JSON.parse(read("netlify/lib/issue-core-of.json"));
const alignmentJs = read("alignment-tool.js");

// Extract canonical CORE_NATIONAL_ISSUES + ISSUE_MAP from alignment-tool.js
const coreMatch = alignmentJs.match(/var CORE_NATIONAL_ISSUES = (\[[\s\S]*?\n    \]);/);
assert.ok(coreMatch, "CORE_NATIONAL_ISSUES found in alignment-tool.js");
const mapStart = alignmentJs.indexOf("var ISSUE_MAP = {");
const mapEnd = alignmentJs.indexOf("\n    };", mapStart);
const ctx = {};
vm.runInNewContext("var CORE_NATIONAL_ISSUES = " + coreMatch[1] + ";\n" + alignmentJs.slice(mapStart, mapEnd + 7), ctx);
const CANONICAL_BRANCHES = Array.from(ctx.CORE_NATIONAL_ISSUES, (b) => ({ key: b.key, keys: Array.from(b.keys) }));
const CANONICAL_ISSUE_MAP = ctx.ISSUE_MAP;

// Parse seeded issue_nodes rows directly out of the SQL migration
function parseSeededNodes(sql) {
  const rows = [];
  const rowRe = /^  \('([^']+)', (NULL|'[^']+'), '([^']+)', (\d+), (\d+), '((?:[^']|'')*)', '((?:[^']|'')*)', '((?:[^']|'')*)', (true|false), (true|false)\)[,;]?$/gm;
  let m;
  while ((m = rowRe.exec(sql)) !== null) {
    const unesc = (s) => s.replace(/''/g, "'");
    rows.push({
      key: m[1],
      parent_key: m[2] === "NULL" ? null : m[2].slice(1, -1),
      branch_key: m[3],
      depth: Number(m[4]),
      sort_order: Number(m[5]),
      label: unesc(m[6]),
      short_label: unesc(m[7]),
      description: unesc(m[8]),
      is_branch: m[9] === "true",
      is_scorable: m[10] === "true",
    });
  }
  return rows;
}

// The applied deep-root seed is append-only, so keys added later arrive in later
// migrations (e.g. 20270101001065 federal_childcare_role). Read those inserts too.
const MIG_DIR = "netlify/database/migrations";
const laterSeededNodes = readdirSync(join(ROOT, MIG_DIR))
  .filter((f) => f.endsWith(".sql") && f > "20270101001055_deep_root_issue_tree.sql")
  .sort()
  .flatMap((f) => {
    const sql = read(join(MIG_DIR, f));
    return sql.includes('INSERT INTO "issue_nodes"') ? parseSeededNodes(sql) : [];
  });
const seededNodes = [...parseSeededNodes(migSql), ...laterSeededNodes];
// Apply the later move into Transparency & Ethics, as the database does.
{
  const movedSql = read(join(MIG_DIR, "20270101001107_transparency_ethics_core.sql"));
  const byKey = new Map(seededNodes.map((n) => [n.key, n]));
  for (const stmt of movedSql.split("--> statement-breakpoint")) {
    const m = stmt.match(/UPDATE "issue_nodes" SET ([\s\S]*?)\s+WHERE "key" = '([^']+)';/);
    if (!m) continue;
    const n = byKey.get(m[2]);
    assert.ok(n, "moved node exists: " + m[2]);
    for (const col of ["parent_key", "branch_key"]) {
      const v = m[1].match(new RegExp('"' + col + '" = \'([^\']+)\''));
      if (v) n[col] = v[1];
    }
    for (const col of ["depth", "sort_order"]) {
      const v = m[1].match(new RegExp('"' + col + '" = (\\d+)'));
      if (v) n[col] = Number(v[1]);
    }
  }
}


console.log("Deep-Root Issue Tree & Bill-Section Mapping tests:");

test("migration SQL is idempotent and creates all 3 required tables + indexes", () => {
  assert.match(migSql, /CREATE TABLE IF NOT EXISTS "issue_nodes"/);
  assert.match(migSql, /CREATE TABLE IF NOT EXISTS "bill_sections"/);
  assert.match(migSql, /CREATE TABLE IF NOT EXISTS "bill_section_issues"/);
  assert.match(migSql, /CREATE UNIQUE INDEX IF NOT EXISTS "bill_section_issues_section_issue_unique"/);
  assert.ok(migSql.includes('ON CONFLICT ("key") DO UPDATE SET'));
  assert.ok(migSql.includes("to_regclass('public.vr_measure_provisions') IS NOT NULL"));
  assert.ok(migSql.includes('ON CONFLICT ("legacy_provision_id") DO NOTHING'));
  assert.ok(migSql.includes('ON CONFLICT ("bill_section_id", "issue_key") DO NOTHING'));
});

test("ZERO bill weights in migration SQL and new Drizzle schema tables", () => {
  // Check CREATE TABLE blocks in migration for forbidden weight columns
  const ddlBlocks = migSql.split("INSERT INTO")[0];
  for (const col of ['"weight"', '"weight_level"', '"weight_reason"', '"is_primary"', '"primary"']) {
    assert.ok(!ddlBlocks.includes(col), `Forbidden column ${col} found in migration DDL`);
  }
  const schemaSection = schemaTs.slice(schemaTs.indexOf("export const issueNodes"));
  assert.ok(schemaSection.includes("export const issueNodes"), "issueNodes in db/schema.ts");
  assert.ok(schemaSection.includes("export const billSections"), "billSections in db/schema.ts");
  assert.ok(schemaSection.includes("export const billSectionIssues"), "billSectionIssues in db/schema.ts");
  for (const field of ["weightLevel", "weightReason", "isPrimary", "weight:"]) {
    assert.ok(!schemaSection.includes(field), `Forbidden weight field ${field} in db/schema.ts`);
  }
});

test("Dec 6 one-side-per-topic constraint enforced in SQL & Drizzle schema", () => {
  assert.ok(migSql.includes("CHECK (\"direction\" IN ('supports', 'opposes'))"));
  assert.ok(migSql.includes('ON "bill_section_issues" ("bill_section_id", "issue_key")'));
  const schemaSection = schemaTs.slice(schemaTs.indexOf("export const billSectionIssues"));
  assert.ok(schemaSection.includes('uniqueIndex("bill_section_issues_section_issue_unique").on(t.billSectionId, t.issueKey)'));
});

test("all 14 canonical branches seeded in exact CORE_NATIONAL_ISSUES order", () => {
  const branches = seededNodes.filter((n) => n.is_branch).sort((a, b) => a.sort_order - b.sort_order);
  assert.equal(branches.length, 14);
  assert.deepEqual(
    branches.map((b) => b.key),
    CANONICAL_BRANCHES.map((b) => b.key),
    "Branch order must match CORE_NATIONAL_ISSUES exactly (never alphabetical)"
  );
  for (const b of branches) {
    assert.equal(b.depth, 0);
    assert.equal(b.parent_key, null);
    assert.equal(b.branch_key, b.key);
  }
});

test("all 274 canonical keys from db/issue-keys.json seeded with healthcare & election_integrity collisions handled", () => {
  assert.equal(seededNodes.length, 286, "14 branches + 274 topics - 2 colliding keys = 286 rows");
  const scorable = seededNodes.filter((n) => n.is_scorable);
  assert.equal(scorable.length, 274);
  const scorableSet = new Set(scorable.map((n) => n.key));
  for (const k of issueKeysJson.keys) {
    assert.ok(scorableSet.has(k), `Canonical key ${k} missing from issue_nodes seed`);
  }
  const byKey = new Map(seededNodes.map((n) => [n.key, n]));
  for (const dual of ["healthcare", "election_integrity"]) {
    assert.equal(byKey.get(dual).is_branch, true, `${dual} must be a branch root`);
    assert.equal(byKey.get(dual).is_scorable, true, `${dual} must also be scorable`);
    assert.equal(byKey.get(dual).parent_key, null, `${dual} must not self-parent`);
  }
});

test("every seeded node maps to its canonical PDXIssueColors branch and valid same-branch parent", () => {
  const byKey = new Map(seededNodes.map((n) => [n.key, n]));
  for (const n of seededNodes) {
    assert.ok(coreOfJson.palette[n.branch_key], `Missing PDXIssueColors palette for branch ${n.branch_key}`);
    assert.equal(
      coreOfJson.coreOf[n.key],
      n.branch_key,
      `Node ${n.key} branch_key (${n.branch_key}) must match issue-core-of.json (${coreOfJson.coreOf[n.key]})`
    );
    if (n.parent_key !== null) {
      const parent = byKey.get(n.parent_key);
      assert.ok(parent, `Parent ${n.parent_key} for ${n.key} must exist`);
      assert.equal(parent.branch_key, n.branch_key, `Parent ${n.parent_key} must share branch_key with ${n.key}`);
      assert.equal(n.depth, parent.depth + 1, `Depth of ${n.key} must be parent.depth + 1`);
    }
  }
});

test("buildIssueTree preserves canonical order, unlimited depth (0->4), and PDXIssueColors inheritance", () => {
  // Extend seeded nodes with depth-3 and depth-4 sub-issues (simulating mixed-topic split)
  const extended = [
    ...seededNodes,
    {
      key: "border_wall_physical_barrier",
      parent_key: "border_wall",
      branch_key: "immigration_border",
      depth: 3,
      sort_order: 10,
      label: "Physical Border Wall Construction",
      short_label: "Physical barrier funding",
      description: "",
      is_branch: false,
      is_scorable: true,
    },
    {
      key: "border_wall_environmental_waiver",
      parent_key: "border_wall_physical_barrier",
      branch_key: "immigration_border",
      depth: 4,
      sort_order: 10,
      label: "Border Barrier Environmental Waivers",
      short_label: "Environmental waiver authority",
      description: "",
      is_branch: false,
      is_scorable: true,
    },
  ];

  const { roots, byKey } = buildIssueTree(extended, coreOfJson.palette);
  assert.equal(roots.length, 14);
  assert.deepEqual(
    roots.map((r) => r.key),
    CANONICAL_BRANCHES.map((b) => b.key)
  );

  const immColor = coreOfJson.palette.immigration_border.color;
  assert.equal(byKey.get("immigration_border").color, immColor);
  assert.equal(byKey.get("border_security").color, immColor);
  assert.equal(byKey.get("border_wall").color, immColor);
  assert.equal(byKey.get("border_wall_physical_barrier").color, immColor);
  assert.equal(byKey.get("border_wall_environmental_waiver").color, immColor);

  const descendants = getDescendantKeys(byKey, "border_wall");
  assert.deepEqual(descendants, [
    "border_wall",
    "border_wall_physical_barrier",
    "border_wall_environmental_waiver",
  ]);
  const ancestors = getAncestorKeys(byKey, "border_wall_environmental_waiver");
  assert.deepEqual(ancestors, [
    "border_wall_environmental_waiver",
    "border_wall_physical_barrier",
    "border_wall",
    "border_security",
    "immigration_border",
  ]);
});

test("Two-Lens Rollup Toggle: per_bill (1 bill = 1 pt) vs per_provision (1 idea = 1 pt), zero weights", () => {
  assert.equal(normalizeLens("per_bill"), ROLLUP_LENSES.PER_BILL);
  assert.equal(normalizeLens("per_provision"), ROLLUP_LENSES.PER_PROVISION);
  assert.equal(normalizeLens(undefined), ROLLUP_LENSES.PER_PROVISION);
  assert.equal(normalizeDirection("yea_supports"), "supports");
  assert.equal(normalizeDirection("yea_opposes"), "opposes");

  // Omnibus bill 100 has 6 separate sections supporting border_wall + 1 removed section.
  // Standalone bill 101 has 1 section supporting border_wall.
  const rows = [
    { measureId: 100, billSectionId: 1, issueKey: "border_wall", direction: "supports", removed: false },
    { measureId: 100, billSectionId: 2, issueKey: "border_wall", direction: "supports", removed: false },
    { measureId: 100, billSectionId: 3, issueKey: "border_wall", direction: "supports", removed: false },
    { measureId: 100, billSectionId: 4, issueKey: "border_wall", direction: "supports", removed: false },
    { measureId: 100, billSectionId: 5, issueKey: "border_wall", direction: "supports", removed: false },
    { measureId: 100, billSectionId: 6, issueKey: "border_wall", direction: "supports", removed: false },
    { measureId: 100, billSectionId: 7, issueKey: "border_wall", direction: "supports", removed: true }, // struck!
    { measureId: 101, billSectionId: 8, issueKey: "border_wall", direction: "supports", removed: false },
  ];

  const perBill = computeIssueRollup(rows, seededNodes, {
    lens: ROLLUP_LENSES.PER_BILL,
    palette: coreOfJson.palette,
  });
  const perProv = computeIssueRollup(rows, seededNodes, {
    lens: ROLLUP_LENSES.PER_PROVISION,
    palette: coreOfJson.palette,
  });

  // Leaf level (border_wall)
  assert.equal(perBill.byIssue.border_wall.supportsPoints, 2, "per_bill: 2 distinct bills = 2 points");
  assert.equal(perBill.byIssue.border_wall.totalPoints, 2);
  assert.equal(perProv.byIssue.border_wall.supportsPoints, 7, "per_provision: 6 + 1 non-removed sections = 7 points");
  assert.equal(perProv.byIssue.border_wall.totalPoints, 7);

  // Ancestor rollup (border_security -> immigration_border)
  assert.equal(perBill.byIssue.border_security.supportsPoints, 2);
  assert.equal(perProv.byIssue.border_security.supportsPoints, 7);
  assert.equal(perBill.byIssue.immigration_border.supportsPoints, 2);
  assert.equal(perProv.byIssue.immigration_border.supportsPoints, 7);

  // Side-by-side comparison for UI toggle
  const cmp = compareBothLenses(rows, seededNodes, { palette: coreOfJson.palette });
  assert.equal(cmp.byIssue.border_wall.perBill.totalPoints, 2);
  assert.equal(cmp.byIssue.border_wall.perProvision.totalPoints, 7);
  assert.equal(cmp.byIssue.border_wall.deltaTotalPoints, 5);

  // Ensure ZERO weight fields anywhere in output
  for (const forbidden of ["weight", "weightLevel", "isPrimary", "primary"]) {
    assert.equal(perBill.byIssue.border_wall[forbidden], undefined);
    assert.equal(perProv.byIssue.border_wall[forbidden], undefined);
    assert.equal(cmp.byIssue.border_wall[forbidden], undefined);
  }
});

test("Mixed bill split into narrower sub-issues captures both sides cleanly under one-side-per-topic", () => {
  const extended = [
    ...seededNodes,
    {
      key: "healthcare_rural_grants",
      parent_key: "health_rural",
      branch_key: "healthcare",
      depth: 2,
      sort_order: 10,
      label: "Rural Hospital Grants",
      short_label: "Fund rural hospital grants",
      description: "",
      is_branch: false,
      is_scorable: true,
    },
    {
      key: "healthcare_rural_medicaid_cuts",
      parent_key: "health_rural",
      branch_key: "healthcare",
      depth: 2,
      sort_order: 20,
      label: "Rural Medicaid Provider Cuts",
      short_label: "Reduce rural Medicaid reimbursement",
      description: "",
      is_branch: false,
      is_scorable: true,
    },
  ];

  // Single bill (measureId 200) funds rural hospital grants (supports) while cutting rural Medicaid (opposes)
  const rows = [
    { measureId: 200, billSectionId: 21, issueKey: "healthcare_rural_grants", direction: "supports" },
    { measureId: 200, billSectionId: 22, issueKey: "healthcare_rural_medicaid_cuts", direction: "opposes" },
  ];

  const cmp = compareBothLenses(rows, extended, { palette: coreOfJson.palette });
  assert.equal(cmp.byIssue.healthcare_rural_grants.perBill.supportsPoints, 1);
  assert.equal(cmp.byIssue.healthcare_rural_grants.perBill.opposesPoints, 0);
  assert.equal(cmp.byIssue.healthcare_rural_medicaid_cuts.perBill.supportsPoints, 0);
  assert.equal(cmp.byIssue.healthcare_rural_medicaid_cuts.perBill.opposesPoints, 1);
  // Parent topic health_rural rolls up both sides transparently
  assert.equal(cmp.byIssue.health_rural.perBill.supportsPoints, 1);
  assert.equal(cmp.byIssue.health_rural.perBill.opposesPoints, 1);
  assert.equal(cmp.byIssue.health_rural.distinctBills, 1);
});

test("buildBillSectionTree constructs nested Division -> Title -> Section hierarchy and omits removed sections", () => {
  const { byKey } = buildIssueTree(seededNodes, coreOfJson.palette);
  const sections = [
    { id: 1, measureId: 50, parentSectionId: null, sectionType: "division", sectionRef: "Div. A", heading: "Border & Security", sortOrder: 10, removed: false },
    { id: 2, measureId: 50, parentSectionId: 1, sectionType: "title", sectionRef: "Title I", heading: "Physical Infrastructure", sortOrder: 10, removed: false },
    { id: 3, measureId: 50, parentSectionId: 2, sectionType: "section", sectionRef: "Sec. 101", heading: "Wall Construction", sortOrder: 10, removed: false },
    { id: 4, measureId: 50, parentSectionId: 2, sectionType: "section", sectionRef: "Sec. 102", heading: "Struck Provision", sortOrder: 20, removed: true },
  ];
  const issues = [
    { billSectionId: 3, issueKey: "border_wall", direction: "supports", rationale: "Funds barrier construction" },
    { billSectionId: 4, issueKey: "border_wall", direction: "opposes", rationale: "Removed before passage" },
  ];

  const tree = buildBillSectionTree(sections, issues, coreOfJson.palette, byKey);
  assert.equal(tree.length, 1);
  assert.equal(tree[0].sectionRef, "Div. A");
  assert.equal(tree[0].children.length, 1);
  assert.equal(tree[0].children[0].children.length, 1, "removed Sec. 102 must be omitted");
  assert.equal(tree[0].children[0].children[0].issues[0].issueKey, "border_wall");
  assert.equal(tree[0].children[0].children[0].issues[0].color, coreOfJson.palette.immigration_border.color);
});

test("issue-tree-db.mjs and issue-tree.mts are strictly read-only", () => {
  for (const [label, src] of [["issue-tree-db.mjs", dbHelper], ["issue-tree.mts", fnEndpoint]]) {
    assert.ok(!/\.insert\(|\.update\(|\.delete\(/.test(src), `${label} must be read-only`);
  }
  assert.ok(fnEndpoint.includes('method: ["GET"]'));
  assert.ok(fnEndpoint.includes('path: "/api/issue-tree"'));
});

console.log(`\nAll ${passed} deep-root issue tree tests passed.\n`);
