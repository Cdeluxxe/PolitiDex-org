// ─────────────────────────────────────────────────────────────────────────────
// bill-timeline-stance.mjs — motion & topic-context colours for bill timelines
// ─────────────────────────────────────────────────────────────────────────────
// Display only. Nothing here scores, weights or ranks anything.
//
// A history step either PUSHES THE MEASURE FORWARD (passed a chamber, override
// passed, signed, became law), BLOCKS IT (failed, vetoed, died), or does neither
// (introduced, referred, reported, presented, received…).
//
// Whole-bill view (no #pdx-topic-<key> context, dir === "bill" or omitted):
//   · Colours signal the bill's own progress as a whole, even on mixed-direction
//     bills like H.R. 11270:
//       motion > 0  → "support" (green: bill moved forward)
//       motion < 0  → "oppose"  (red: bill blocked or failed)
//       motion === 0 → "neutral" (blue/gray: introduced, referred, procedural)
//
// Topic-context view (#pdx-topic-<key>, dir === "s" | "o" | ""):
//   · Colours read the step through that single topic's curated direction:
//       d "s" (yea_supports): advancing supports (green), blocking opposes (red);
//       d "o" (yea_opposes):  advancing opposes (red), blocking supports (green);
//       ""  (both-sides or no-pole topic): neutral.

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
  /^(?:house|senate) agreed with changes\b/i,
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

// Whole-bill motion colour: green when the bill moved forward, red when blocked.
export function billMotionStance(motion) {
  if (!motion) return "neutral";
  return motion > 0 ? "support" : "oppose";
}

// "support" | "oppose" | "neutral"
// When dir is omitted or "bill", colours by the bill's own motion.
// When dir is "s" or "o" (topic context), applies that topic's direction.
// When dir is "" (explicit neutral in topic context), returns "neutral".
export function stanceOf(motion, dir) {
  if (!motion) return "neutral";
  if (dir === undefined || dir === "bill") return motion > 0 ? "support" : "oppose";
  if (dir !== "s" && dir !== "o") return "neutral";
  const supports = dir === "s" ? motion > 0 : motion < 0;
  return supports ? "support" : "oppose";
}

export const MOTION_WORD = {
  support: "Bill moved forward",
  oppose: "Bill blocked or failed",
  neutral: "",
};

export const STANCE_WORD = {
  support: "In line with the mapped topic",
  oppose: "Runs against the mapped topic",
  neutral: "",
};

// Extract a recorded floor vote tally (e.g. "415 - 5", "98 - 1", "217 - 209")
// from an official action line. Display only: pulls the numbers Congress.gov
// already prints into a crisp pill badge.
export function extractVoteTally(text) {
  const t = txt(text);
  if (!t) return null;
  if (!/\b(?:yeas? and nays?|yea-nay|recorded vote|roll no\.|record vote|passed|failed|agreed to|rejected)\b/i.test(t)) return null;
  const m = /(?:[:.]\s*|\b)(\d{1,3})\s*[-\u2013]\s*(\d{1,3})(?=\s*(?:[.,;()]|\(|$))/i.exec(t);
  if (!m) return null;
  const yea = parseInt(m[1], 10), nay = parseInt(m[2], 10);
  if (!(yea + nay > 0) || yea > 540 || nay > 540) return null;
  return { yea, nay, label: yea + "\u2013" + nay };
}

// Latest recorded House and Senate floor vote tallies from a bill's history,
// for the masthead's At-a-Glance strip. Returns [{ chamber, label, yea, nay }].
export function headlineTallies(history) {
  const list = Array.isArray(history) ? history : [];
  let house = null, senate = null;
  for (const row of list) {
    if (!row) continue;
    const st = txt(row.stage);
    if (!/\b(?:passed|failed|veto override|confirmed)\b/i.test(st)) continue;
    const tally = extractVoteTally(row.text);
    if (!tally) continue;
    if (/\bhouse\b/i.test(st)) house = { chamber: "House", ...tally };
    else if (/\bsenate\b/i.test(st) || /^confirmed\b/i.test(st)) senate = { chamber: "Senate", ...tally };
  }
  const out = [];
  if (house) out.push(house);
  if (senate) out.push(senate);
  return out;
}
