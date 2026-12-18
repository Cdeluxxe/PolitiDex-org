// ─────────────────────────────────────────────────────────────────────────────
// bill-timeline-stance.mjs — stance-direction colours for a bill's timeline
// ─────────────────────────────────────────────────────────────────────────────
// Display only. Nothing here scores, weights or ranks anything.
//
// A history step either PUSHES THE MEASURE FORWARD (passed a chamber, override
// passed, signed, became law), BLOCKS IT (failed, vetoed, died), or does neither
// (introduced, referred, reported, presented, received…).
//
// The bill's mapped topics say which way "forward" reads on an issue, the same
// curated reading stance-helpers.js applies (_voteEffectiveSupport):
//   · d "s" (yea_supports): advancing the bill supports the topic;
//   · d "o" (yea_opposes):  advancing the bill opposes the topic, so blocking it
//                            supports the topic;
//   · b 1 (both sides of one topic on one bill): no direction on that topic.
//
// Which topics count:
//   · a topic context (the #pdx-topic-<key> a bill page was opened on) → that
//     topic only;
//   · otherwise every mapped topic that has a side: all "s" → s, all "o" → o,
//     any mix, or any both-sides topic → neutral; no sided topic → neutral.
//
// Colour = forward × consensus:  +1 × s → support (green), −1 × s → oppose (red),
// +1 × o → oppose (red), −1 × o → support (green); neutral otherwise.

const txt = (v) => String(v == null ? "" : v);

// Steps that block the measure.
const BLOCKS = [
  /^vetoed\b/i,
  /\bfailed\b/i,
  /\bdied\b/i,
  /^not passed out of\b/i,
  /^enacting clause struck\b/i,
  /\breturned by (?:house|senate) committee without\b/i,
  /^filed without passage\b/i,
  /\bprocedural vote against\b/i,
  /^veto sustained\b/i,
  /^pocket veto/i,
];
// Steps that move the measure forward.
const ADVANCES = [
  /^veto override passed\b/i,
  /^veto overridden\b/i,
  /^passed\b/i,
  /^both chambers agreed\b/i,
  /^signed by\b/i,
  /^became law\b/i,
  /^became public law\b/i,
  /^confirmed\b/i,
  /^adopted\b/i,
  /^agreed to\b/i,
  /^amendment agreed to\b/i,
];

// +1 advances the measure, -1 blocks it, 0 neither.
export function stepMotion(stage, text) {
  // "H.R. 2347 — Passed the House": a same-text row names its measure first.
  const s = txt(stage).replace(/^.+? — (?=[A-Z])/, "").trim();
  if (!s) return 0;
  // "Veto override failed" blocks; checked before the override advance rule.
  if (/^veto override\b/i.test(s) && /\bfailed\b/i.test(s)) return -1;
  for (const re of BLOCKS) if (re.test(s)) return -1;
  for (const re of ADVANCES) if (re.test(s)) return 1;
  return 0;
}

// The bill's final status as a motion: enacted/confirmed/adopted advanced,
// failed/vetoed blocked, anything still pending neither.
export function statusMotion(key, label) {
  const k = txt(key);
  if (/became law/i.test(txt(label)) && k === "pending") return 1; // text enacted through its floor vehicle
  if (/^(enacted|confirmed|adopted|passed_house|passed_senate|passed_both)$/.test(k)) return 1;
  if (/^(failed|vetoed)$/.test(k)) return -1;
  return 0;
}

// A roll call's motion, from its question and result. Procedural votes and
// anything that is not a passage, override or amendment vote are neither.
export function rollMotion(r) {
  if (!r || r.procedural === true) return 0;
  const q = txt(r.question), res = txt(r.result);
  const passed = /\b(?:agreed to|passed|adopted|confirmed|overrid\w*|sustained)\b/i.test(res) && !/\bnot\b/i.test(res);
  const failed = /\b(?:failed|rejected|not agreed to|not passed)\b/i.test(res);
  if (!passed && !failed) return 0;
  const overriding = /\bveto\b/i.test(q) || /\boverrid/i.test(q);
  const passage = /\b(?:on passage|pass(?:age)?\b|suspend the rules and pass|agreeing to the (?:resolution|conference report)|concurr?\w* in the (?:senate|house) amendment)\b/i.test(q);
  const blocks = /\b(?:recommit|table|postpone indefinitely)\b/i.test(q);
  if (blocks) return passed ? -1 : 1;
  if (!(overriding || passage)) return 0;
  return passed ? 1 : -1;
}

// issues: [{ key, d?: "s"|"o", b?: 1 }]. topicKey: active topic context or "".
// Returns "s", "o" or "" (neutral).
export function consensusDirection(issues, topicKey) {
  const list = Array.isArray(issues) ? issues.filter(Boolean) : [];
  const tk = txt(topicKey);
  if (tk) {
    const mine = list.filter((x) => x.key === tk);
    if (!mine.length) return "";
    if (mine.some((x) => x.b)) return "";
    const ds = new Set(mine.map((x) => x.d).filter((d) => d === "s" || d === "o"));
    return ds.size === 1 ? [...ds][0] : "";
  }
  let s = false, o = false;
  for (const x of list) {
    if (x.b) return "";
    if (x.d === "s") s = true;
    else if (x.d === "o") o = true;
  }
  if (s && o) return "";
  return s ? "s" : o ? "o" : "";
}

// "support" | "oppose" | "neutral"
export function stanceOf(motion, dir) {
  if (!motion || (dir !== "s" && dir !== "o")) return "neutral";
  const supports = dir === "s" ? motion > 0 : motion < 0;
  return supports ? "support" : "oppose";
}

export const STANCE_WORD = {
  support: "In line with the mapped topic",
  oppose: "Runs against the mapped topic",
  neutral: "",
};
