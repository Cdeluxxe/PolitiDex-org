// Pure half of netlify/lib/vr-provision-weights.ts (no database), so the tests can
// run it directly. See that file for the rule.
export const PROVISION_LEVELS = [0, 1, 2, 4];
export const PROVISION_LEVEL_NAMES = { 0: "neutral", 1: "minor", 2: "standard", 4: "major" };

export const pointsKey = (measureId, issueKey, supportMeaning) => `${measureId}|${issueKey}|${supportMeaning}`;

// ONE PER SCORED PROVISION (owner decision, Dec 13, 2026). Levels are no longer
// weights: a scored provision counts exactly 1 on its topic, whatever its old
// level (1, 2 or 4). So a bill whose 3 sections hit a topic counts 3 there, and a
// bill that touches it with 1 section counts 1. A bill/topic side with no scored
// provision counts 1 (the client default).
//
// rows → Map("measure|key|direction" → { points, provisions }), points ===
// provisions. Removed rows, rows with no key or direction, and old level-0
// (tag-only, no side) rows add nothing. No per-bill cap.
export const POINTS_PER_PROVISION = 1;
export function sumProvisionPoints(rows) {
  const out = new Map();
  for (const r of rows || []) {
    if (!r || r.removed) continue;
    if (!r.issueKey || !r.supportMeaning) continue;
    const lv = Number(r.weightLevel);
    if (!Number.isFinite(lv) || lv <= 0) continue; // level 0 = tag only, unscored
    const k = pointsKey(r.measureId, r.issueKey, r.supportMeaning);
    const cur = out.get(k) || { points: 0, provisions: 0 };
    cur.points += POINTS_PER_PROVISION;
    cur.provisions += 1;
    out.set(k, cur);
  }
  return out;
}
