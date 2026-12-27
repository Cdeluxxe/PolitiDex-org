// ─────────────────────────────────────────────────────────────────────────────
// Provisions generator — which bills a run works on first
// ─────────────────────────────────────────────────────────────────────────────
// Colt's priority order (Dec 26, 2026): skip bills that died in committee
// without ever passing a chamber; finish the 119th Congress bills that were
// enacted or passed at least one chamber first; then walk backward through the
// 118th, 117th and earlier Congresses so active politicians' voting records are
// covered. Bills that are still pending without a chamber passage, or that
// failed on the floor without ever passing a chamber, are not skipped, but they
// wait until every enacted / chamber-passed bill of every Congress is done.
//
// Pure: the worker hands over each page's stored status (the generated bill
// page's doc.st / doc.sl, derived by scripts/bill-record-core.mjs deriveStatus)
// and its history rows (doc.h), and gets back a class and a sort rank.

export type ProgressInput = {
  congress: number;
  st?: string | null;                                   // enacted | passed_house | passed_senate | passed_both | adopted | failed | vetoed | pending | …
  sl?: string | null;                                   // the printed status label, which carries the "why" of a failure
  history?: Array<{ a?: string | null; x?: string | null }> | null;
};

// moved        enacted, adopted, vetoed, passed both / one chamber, or failed
//              later but only AFTER passing at least one chamber
// not_moved    pending, or failed on the floor / stopped on the floor, with no
//              chamber passage on record
// dead_committee  died in committee (or was never taken up) and never passed a chamber
export type ProgressClass = "moved" | "not_moved" | "dead_committee";

const MOVED_STATUS = new Set(["enacted", "passed_house", "passed_senate", "passed_both", "adopted", "vetoed"]);
// A history row that shows a chamber passed (or agreed to) the measure.
const PASSED_ROW = /^(?:.* — )?(?:Passed the (?:House|Senate)|Both chambers agreed to one text|Became law|Signed by the President|Presented to the President|Amendment agreed to|Agreed to in the (?:House|Senate)|(?:House|Senate) agreed with changes)/i;
const PASSED_TEXT = /\b(?:passed(?:\/agreed to)? in (?:House|Senate)|Passed\/agreed to in (?:House|Senate)|On passage Passed|Became Public Law|Signed by President)\b/i;
const DIED_IN_COMMITTEE = /died in committee|filed without (?:a floor vote|passage)/i;

export function passedAChamber(p: ProgressInput): boolean {
  const st = String(p.st || "");
  if (MOVED_STATUS.has(st)) return true;
  const sl = String(p.sl || "");
  // "Failed — passed the House, never passed the Senate" / "… failed in the Senate"
  // / "Failed — the House and Senate never agreed on one text": it cleared a chamber.
  if (/passed the (?:house|senate)|never agreed on one text|passed both/i.test(sl)) return true;
  for (const h of p.history || []) {
    if (PASSED_ROW.test(String(h?.a || "").trim())) return true;
    if (PASSED_TEXT.test(String(h?.x || ""))) return true;
  }
  return false;
}

export function progressClass(p: ProgressInput): ProgressClass {
  if (passedAChamber(p)) return "moved";
  const st = String(p.st || "");
  const sl = String(p.sl || "");
  if (DIED_IN_COMMITTEE.test(sl)) return "dead_committee";
  // A finished Congress's bill that never moved and is marked failed, with no
  // floor failure recorded, ended in committee.
  if (st === "failed" && !/floor/i.test(sl) && (p.history || []).some((h) => /Died when the sitting ended/i.test(String(h?.a || "")))) return "dead_committee";
  return "not_moved";
}

export const isSkipped = (p: ProgressInput): boolean => progressClass(p) === "dead_committee";

// Sort rank: lower runs first.
//   moved bills:      0 for the newest Congress, +1 for each Congress back
//   not-moved bills:  after every moved bill (offset), newest Congress first
// A Congress newer than 119 (a future Congress) sorts ahead of 119 within its class.
export const NOT_MOVED_OFFSET = 10_000;
export function congressRank(p: ProgressInput, newest = 119): number {
  const c = Number(p.congress) || 0;
  const back = Math.max(0, newest - c) + (c > newest ? -1 : 0);
  const cls = progressClass(p);
  return (cls === "moved" ? 0 : NOT_MOVED_OFFSET) + back;
}

// Order a queue: priority class + Congress first, then the caller's tiebreakers.
export function compareQueue<T extends ProgressInput>(a: T, b: T, tie: (x: T, y: T) => number = () => 0, newest = 119): number {
  return congressRank(a, newest) - congressRank(b, newest) || tie(a, b);
}
