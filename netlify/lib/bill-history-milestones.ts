// ─────────────────────────────────────────────────────────────────────────────
// bill-history-milestones.ts — which rows of a bill's official history are the
// MAIN milestones, and which are the in-between actions folded under them.
//
// DISPLAY ONLY. This reads the stage label and action text the official record
// already carries and decides what is shown up front; it never adds, drops,
// re-words or re-orders a row (every action still prints, in the record's
// order, in the page, and the full timeline is one tap away). The compact
// default shows the three most recent milestones; earlier milestones and the
// in-between actions sit behind "Show full timeline".
//
// A MILESTONE is a step a reader would put in a one-line summary of the bill's
// life: introduced, referred to / reported from / stopped in committee, passed a
// chamber (or failed on a floor), both chambers agreeing to one text, an
// amendment adopted, sent to the executive, signed / vetoed / became law,
// confirmed, and the ways a measure ends without passing (filed without passage,
// enacting clause struck, died with the sitting).
//
// EVERYTHING ELSE is in-between: "Received in the Senate", "Offered on the floor",
// cloture and motions, procedural votes, "Floor action". Each in-between row
// rides under the milestone that came before it. The first row is always a
// milestone, so nothing is ever orphaned ahead of the first one.
// ─────────────────────────────────────────────────────────────────────────────

export type HistoryRow = { date: string; stage: string; text: string };
export type MilestoneGroup = { head: HistoryRow; rest: HistoryRow[] };

// Stage labels (the record's own "action" labels) that are milestones.
const MILESTONE_STAGE: RegExp[] = [
  /\bintroduced\b/i,                         // Introduced / Introduced in the House / "H.R. 2347 — Introduced"
  /\breferred to\b/i,                        // Referred to committee
  /\b(reported|recommended)\b/i,             // Reported from / Recommended by … committee
  /\bnot passed out of\b/i,                  // stopped in committee
  /\breturned by .*committee\b/i,            // returned without a recommendation
  /\bdischarged from\b/i,
  /\bpassed\b/i,                             // Passed the House / Senate
  /\bfailed on the\b/i,                      // Failed on the House / Senate floor
  /\bboth chambers agreed\b/i,
  /\b(?:house|senate) agreed with changes\b/i,   // ping-pong: agreed to the other chamber's amendment with an amendment of its own
  /\b(sent to the governor|presented to the president)\b/i,
  /\b(signed|vetoed|became law|veto overridden)\b/i,
  /\bconfirmed\b/i,
  /\b(filed without passage|died when the sitting ended|enacting clause struck)\b/i,
  /\bamendment agreed to\b/i,
];
// A floor-action row is in-between unless its own text says an amendment was
// adopted (the record files "Amendment SA 6883 agreed to, 69-27" under a
// "S.Amdt. 6883 — Floor action" label).
const AMENDMENT_ADOPTED = /^\s*amendment\b[^.]*\bagreed to\b/i;

export function isMilestone(row: HistoryRow): boolean {
  const stage = String(row.stage || "");
  if (MILESTONE_STAGE.some((re) => re.test(stage))) return true;
  return AMENDMENT_ADOPTED.test(String(row.text || ""));
}

export function groupHistory(rows: HistoryRow[]): MilestoneGroup[] {
  const groups: MilestoneGroup[] = [];
  rows.forEach((row, i) => {
    if (i === 0 || isMilestone(row) || !groups.length) groups.push({ head: row, rest: [] });
    else groups[groups.length - 1].rest.push(row);
  });
  return groups;
}

// How many milestone heads the bill file shows before "Show full timeline".
// A bill with this many or fewer shows all of them.
export const DEFAULT_VISIBLE_MILESTONES = 3;

// Index of the first group whose head stays visible in the compact default
// (the last `keep` groups, in record order). Earlier groups go behind the
// full-timeline control, along with every in-between fold.
export function compactVisibleFrom(groupCount: number, keep = DEFAULT_VISIBLE_MILESTONES): number {
  return Math.max(0, groupCount - keep);
}
