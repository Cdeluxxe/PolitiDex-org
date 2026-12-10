// Pure half of netlify/lib/vr-provision-weights.ts (no database), so the tests can
// run it directly. See that file for the rule.
export const PROVISION_LEVELS = [0, 1, 2, 4];
export const PROVISION_LEVEL_NAMES = { 0: "neutral", 1: "minor", 2: "standard", 4: "major" };

export const pointsKey = (measureId, issueKey, supportMeaning) => `${measureId}|${issueKey}|${supportMeaning}`;

// rows → Map("measure|key|direction" → { points, provisions }). Removed rows,
// rows with no key or direction, level-0 rows and unknown levels add nothing.
// No per-bill cap.
export function sumProvisionPoints(rows) {
  const out = new Map();
  for (const r of rows || []) {
    if (!r || r.removed) continue;
    if (!r.issueKey || !r.supportMeaning) continue;
    const lv = Number(r.weightLevel);
    if (!PROVISION_LEVELS.includes(lv) || lv <= 0) continue;
    const k = pointsKey(r.measureId, r.issueKey, r.supportMeaning);
    const cur = out.get(k) || { points: 0, provisions: 0 };
    cur.points += lv;
    cur.provisions += 1;
    out.set(k, cur);
  }
  return out;
}
