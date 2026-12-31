// ─────────────────────────────────────────────────────────────────────────────
// Deep-Root Issue Tree & Two-Lens Rollup Core (pure JS, no DB import)
// ─────────────────────────────────────────────────────────────────────────────
// Supports:
//   • Unlimited-depth hierarchical issue trees rooted in CORE_NATIONAL_ISSUES
//   • Canonical branch/topic ordering (sort_order, never alphabetical)
//   • PDXIssueColors inheritance at every depth via branch_key
//   • Two-Lens Rollup Toggle:
//       - per_bill      (Dec 5 rule: 1 bill = 1 point per issue)
//       - per_provision (Dec 14 rule: 1 separate section/idea = 1 point)
//   • Dec 6 one-side-per-topic rule ('supports' | 'opposes' per section/issue),
//     with mixed bills split into narrower sub-issues in issue_nodes.
//   • ZERO bill weights: no weight, weightLevel, isPrimary, or primary fields.

export const ROLLUP_LENSES = Object.freeze({
  PER_BILL: "per_bill",
  PER_PROVISION: "per_provision",
});

export const VALID_DIRECTIONS = Object.freeze(["supports", "opposes"]);

const NEUTRAL_COLOR = Object.freeze({
  color: "#64748B",
  ink: "#64748B",
  label: "",
});

export function normalizeLens(lens) {
  const s = String(lens || "").trim().toLowerCase();
  if (s === ROLLUP_LENSES.PER_BILL || s === "bill" || s === "per-bill") {
    return ROLLUP_LENSES.PER_BILL;
  }
  return ROLLUP_LENSES.PER_PROVISION;
}

export function normalizeDirection(dir) {
  const s = String(dir || "").trim().toLowerCase();
  if (s === "supports" || s === "yea_supports") return "supports";
  if (s === "opposes" || s === "yea_opposes") return "opposes";
  return null;
}

function compareNodesCanonical(a, b) {
  const sa = Number.isFinite(a.sortOrder) ? a.sortOrder : Number(a.sort_order ?? 0);
  const sb = Number.isFinite(b.sortOrder) ? b.sortOrder : Number(b.sort_order ?? 0);
  if (sa !== sb) return sa - sb;
  return String(a.key || "").localeCompare(String(b.key || ""));
}

function normalizeNodeRow(row, palette) {
  const key = String(row.key || "").trim();
  const parentKey = row.parentKey ?? row.parent_key ?? null;
  const branchKey = String(row.branchKey ?? row.branch_key ?? "").trim();
  const depth = Number(row.depth ?? 0);
  const sortOrder = Number(row.sortOrder ?? row.sort_order ?? 0);
  const token = (palette && palette[branchKey]) || NEUTRAL_COLOR;
  return {
    key,
    parentKey: parentKey ? String(parentKey) : null,
    branchKey,
    depth,
    sortOrder,
    label: String(row.label || key),
    shortLabel: String(row.shortLabel ?? row.short_label ?? ""),
    description: String(row.description ?? ""),
    isBranch: Boolean(row.isBranch ?? row.is_branch ?? depth === 0),
    isScorable: Boolean(row.isScorable ?? row.is_scorable ?? true),
    isActive: row.isActive === undefined && row.is_active === undefined ? true : Boolean(row.isActive ?? row.is_active),
    color: token.color,
    ink: token.ink || token.color,
    branchLabel: token.label || "",
    children: [],
  };
}

/**
 * Build an unlimited-depth canonical issue tree from flat issue_nodes rows.
 * Preserves canonical branch order and topic sort_order at every depth, and
 * attaches PDXIssueColors (color, ink) via branch_key to every node.
 */
export function buildIssueTree(rows, palette = {}) {
  const byKey = new Map();
  for (const r of rows || []) {
    if (!r || !r.key) continue;
    const node = normalizeNodeRow(r, palette);
    if (!node.isActive) continue;
    byKey.set(node.key, node);
  }

  const roots = [];
  for (const node of byKey.values()) {
    if (node.parentKey && byKey.has(node.parentKey) && node.parentKey !== node.key) {
      byKey.get(node.parentKey).children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sortRec = (list) => {
    list.sort(compareNodesCanonical);
    for (const n of list) {
      if (n.children.length) sortRec(n.children);
    }
  };
  sortRec(roots);

  return { roots, byKey };
}

/**
 * Return [rootKey, ...all descendant keys] in canonical pre-order traversal.
 * Supports unlimited tree depth and guards against cycles.
 */
export function getDescendantKeys(byKey, rootKey) {
  const start = byKey.get(rootKey);
  if (!start) return [];
  const out = [];
  const seen = new Set();
  const walk = (node) => {
    if (!node || seen.has(node.key)) return;
    seen.add(node.key);
    out.push(node.key);
    for (const child of node.children || []) walk(child);
  };
  walk(start);
  return out;
}

/**
 * Return [key, parentKey, ..., branchKey] ancestor chain for any node.
 */
export function getAncestorKeys(byKey, key) {
  const out = [];
  const seen = new Set();
  let cur = byKey.get(key);
  while (cur && !seen.has(cur.key)) {
    seen.add(cur.key);
    out.push(cur.key);
    cur = cur.parentKey ? byKey.get(cur.parentKey) : null;
  }
  return out;
}

/**
 * Build hierarchical bill_sections tree for a single measure.
 */
export function buildBillSectionTree(sectionRows, issueRows = [], palette = {}, nodeByKey = null) {
  const issuesBySection = new Map();
  for (const r of issueRows || []) {
    const sid = r.billSectionId ?? r.bill_section_id;
    const issueKey = r.issueKey ?? r.issue_key;
    const direction = normalizeDirection(r.direction);
    if (!sid || !issueKey || !direction) continue;
    const node = nodeByKey ? nodeByKey.get(issueKey) : null;
    const branchKey = node ? node.branchKey : "";
    const token = (branchKey && palette[branchKey]) || NEUTRAL_COLOR;
    const list = issuesBySection.get(sid) || [];
    list.push({
      issueKey,
      direction,
      rationale: String(r.rationale || ""),
      sourceUrl: r.sourceUrl ?? r.source_url ?? null,
      branchKey,
      color: token.color,
      ink: token.ink || token.color,
      label: node ? node.label : issueKey,
    });
    issuesBySection.set(sid, list);
  }

  const byId = new Map();
  for (const s of sectionRows || []) {
    if (!s || s.removed) continue;
    byId.set(s.id, {
      id: s.id,
      measureId: s.measureId ?? s.measure_id,
      parentSectionId: s.parentSectionId ?? s.parent_section_id ?? null,
      sectionType: s.sectionType ?? s.section_type ?? "section",
      sectionRef: String(s.sectionRef ?? s.section_ref ?? ""),
      heading: String(s.heading || ""),
      summary: String(s.summary || ""),
      sourceUrl: s.sourceUrl ?? s.source_url ?? null,
      sortOrder: Number(s.sortOrder ?? s.sort_order ?? 0),
      issues: issuesBySection.get(s.id) || [],
      children: [],
    });
  }

  const roots = [];
  for (const sec of byId.values()) {
    if (sec.parentSectionId && byId.has(sec.parentSectionId) && sec.parentSectionId !== sec.id) {
      byId.get(sec.parentSectionId).children.push(sec);
    } else {
      roots.push(sec);
    }
  }

  const sortRec = (list) => {
    list.sort((a, b) => a.sortOrder - b.sortOrder || a.id - b.id);
    for (const s of list) if (s.children.length) sortRec(s.children);
  };
  sortRec(roots);

  return roots;
}

// iran_hostilities (end unauthorized hostilities) sits under iran_policy
// (pressure on Iran) for browsing only; their directions are opposite.
const OPPOSITE_PARENT = { iran_hostilities: "iran_policy" };

/**
 * Compute issue-tree rollup points under either lens (ZERO bill weights):
 *   - per_provision: every non-removed (billSectionId, issueKey, direction) counts 1
 *                    (when rolling up to ancestors, deduplicated by (billSectionId, direction)
 *                    per ancestor node so one section counts once at each ancestor).
 *   - per_bill:      every distinct measureId counts at most 1 per (issueKey, direction)
 *                    at each node (Dec 5 rule: 1 bill = 1 point per issue).
 *
 * Rows shape: { measureId, billSectionId, issueKey, direction, removed? }
 */
export function computeIssueRollup(rows, nodeRows, options = {}) {
  const lens = normalizeLens(options.lens);
  const includeDescendants = options.includeDescendants !== false;
  const palette = options.palette || {};
  const { roots, byKey } = buildIssueTree(nodeRows, palette);

  // Per-node accumulators
  const acc = new Map();
  const ensure = (key) => {
    let entry = acc.get(key);
    if (!entry) {
      entry = {
        supportsBills: new Set(),
        opposesBills: new Set(),
        supportsSections: new Set(),
        opposesSections: new Set(),
      };
      acc.set(key, entry);
    }
    return entry;
  };

  for (const r of rows || []) {
    if (!r || r.removed) continue;
    const measureId = r.measureId ?? r.measure_id;
    const billSectionId = r.billSectionId ?? r.bill_section_id;
    const issueKey = String(r.issueKey ?? r.issue_key ?? "").trim();
    const direction = normalizeDirection(r.direction);
    if (measureId == null || billSectionId == null || !issueKey || !direction) continue;
    if (!byKey.has(issueKey)) continue;

    let targets = includeDescendants ? getAncestorKeys(byKey, issueKey) : [issueKey];
    // A child whose direction runs opposite to its browse parent keeps its own
    // points and still counts on the core branch, but never on that parent.
    const skip = OPPOSITE_PARENT[issueKey];
    if (skip) targets = targets.filter((t) => t !== skip);
    for (const targetKey of targets) {
      const bucket = ensure(targetKey);
      if (direction === "supports") {
        bucket.supportsBills.add(measureId);
        bucket.supportsSections.add(billSectionId);
      } else {
        bucket.opposesBills.add(measureId);
        bucket.opposesSections.add(billSectionId);
      }
    }
  }

  const byIssue = {};
  for (const [key, node] of byKey.entries()) {
    const bucket = acc.get(key);
    const supportsBills = bucket ? bucket.supportsBills.size : 0;
    const opposesBills = bucket ? bucket.opposesBills.size : 0;
    const supportsProvisions = bucket ? bucket.supportsSections.size : 0;
    const opposesProvisions = bucket ? bucket.opposesSections.size : 0;
    const distinctBills = bucket
      ? new Set([...bucket.supportsBills, ...bucket.opposesBills]).size
      : 0;
    const distinctProvisions = bucket
      ? new Set([...bucket.supportsSections, ...bucket.opposesSections]).size
      : 0;

    const supportsPoints = lens === ROLLUP_LENSES.PER_BILL ? supportsBills : supportsProvisions;
    const opposesPoints = lens === ROLLUP_LENSES.PER_BILL ? opposesBills : opposesProvisions;

    byIssue[key] = {
      key,
      branchKey: node.branchKey,
      depth: node.depth,
      color: node.color,
      ink: node.ink,
      lens,
      supportsPoints,
      opposesPoints,
      totalPoints: supportsPoints + opposesPoints,
      distinctBills,
      distinctProvisions,
    };
  }

  return { lens, roots, byKey, byIssue };
}

/**
 * Compute both lenses side-by-side so the UI toggle can show Per-Bill vs
 * Per-Provision and the exact difference on every node.
 */
export function compareBothLenses(rows, nodeRows, options = {}) {
  const perBill = computeIssueRollup(rows, nodeRows, { ...options, lens: ROLLUP_LENSES.PER_BILL });
  const perProvision = computeIssueRollup(rows, nodeRows, { ...options, lens: ROLLUP_LENSES.PER_PROVISION });
  const comparison = {};
  for (const key of Object.keys(perProvision.byIssue)) {
    const b = perBill.byIssue[key];
    const p = perProvision.byIssue[key];
    comparison[key] = {
      key,
      branchKey: p.branchKey,
      depth: p.depth,
      color: p.color,
      ink: p.ink,
      perBill: {
        supportsPoints: b.supportsPoints,
        opposesPoints: b.opposesPoints,
        totalPoints: b.totalPoints,
      },
      perProvision: {
        supportsPoints: p.supportsPoints,
        opposesPoints: p.opposesPoints,
        totalPoints: p.totalPoints,
      },
      deltaTotalPoints: p.totalPoints - b.totalPoints,
      distinctBills: p.distinctBills,
      distinctProvisions: p.distinctProvisions,
    };
  }
  return {
    roots: perProvision.roots,
    byIssue: comparison,
  };
}
