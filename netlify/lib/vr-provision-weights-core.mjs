// Pure half of netlify/lib/vr-provision-weights.ts (no database), so the tests can
// run it directly. See that file for the rule.
export const PROVISION_LEVELS = [0, 1, 2, 4];
export const PROVISION_LEVEL_NAMES = { 0: "neutral", 1: "minor", 2: "standard", 4: "major" };

export const pointsKey = (measureId, issueKey, supportMeaning) => `${measureId}|${issueKey}|${supportMeaning}`;

// ONE PER IDEA (owner decisions, Dec 13 and Dec 14, 2026). No weights. Every
// provision row is one separate idea in the bill, and every row with a topic key
// and a side (yea_supports or yea_opposes) that is not removed counts exactly 1
// on its topic. Rows from one bill that land on the same topic and side add up:
// a bill with 6 separate ideas on a topic counts 6 there, one with 1 counts 1. A
// vote on a bill is a vote on everything in it. weight_level, weight_reason,
// weight and is_primary are never read here: a row with no level counts the same
// as any other. A bill/topic side with no provision rows counts 1 (the client
// default).
//
// rows -> Map("measure|key|direction" -> { points, provisions }), points ===
// provisions. Removed rows and rows with no key or no direction add nothing. No
// per-bill cap.
export const POINTS_PER_PROVISION = 1;
export function sumProvisionPoints(rows) {
  const out = new Map();
  for (const r of rows || []) {
    if (!r || r.removed) continue;
    if (!r.issueKey || !r.supportMeaning) continue;
    const k = pointsKey(r.measureId, r.issueKey, r.supportMeaning);
    const cur = out.get(k) || { points: 0, provisions: 0 };
    cur.points += POINTS_PER_PROVISION;
    cur.provisions += 1;
    out.set(k, cur);
  }
  return out;
}
