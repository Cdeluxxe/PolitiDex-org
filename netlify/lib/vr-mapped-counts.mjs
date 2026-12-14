// ─────────────────────────────────────────────────────────────────────────────
// vr-mapped-counts.mjs — the FULL-RECORD twin of the browser's mapped count.
//
// WHY THIS EXISTS. The profile loads a member's record one page at a time
// (?pageSize=100, the API's maximum), and voting-record.js counts what it holds in
// _pdxRecordMappedCounts. For a member with more than 100 records that is the
// newest page only, so the lines that print "N mapped votes across M issues" read
// low. The API assembles the whole record before it cuts a page, so it can say the
// true figures once, in summary, with no extra request.
//
// DISPLAY ONLY. These numbers are printed, never scored. voting-record.js keeps
// _pdxRecordMappedCounts exactly as it was for the coverage floor
// (memberRecordCount) and every verdict.
//
// SAME RULES AS THE BROWSER, SAME SOURCE DATA. This mirrors, step for step:
//   · _holdRepeats / _sameTextMember (voting-record.js): a vote on a repeat of a
//     same-text family is held out unless it is the member's only record of that
//     position (yea or nay) on the text. The families come from
//     db/vr-text-families.json, the file the SAME_TEXT block in voting-record.js is
//     generated from (scripts/gen-same-text.mjs).
//   · _pdxRecordMappedCounts / _pdxCountMeasureKey (voting-record.js): a record
//     counts when it carries at least one issue mapping; a non-vote act on an
//     instrument the member also has a floor vote on is not counted.
// scripts/test-vr-mapped-totals.mjs pins this file to the browser's own count.
// ─────────────────────────────────────────────────────────────────────────────
import textFamilies from "../../db/vr-text-families.json" with { type: "json" };

// "congress|number" → { fid, counted }, built once.
const BY_MEASURE = new Map();
for (const f of textFamilies.families || []) {
  for (const m of f.members || []) {
    BY_MEASURE.set(`${m.congress}|${String(m.number).trim()}`, { fid: f.id, counted: !!m.counted });
  }
}

function sameTextMember(it) {
  if (!it || it.kind !== "vote" || !it.number || it.congress == null) return null;
  return BY_MEASURE.get(`${it.congress}|${String(it.number).trim()}`) || null;
}

// Returns the records the browser keeps (everything but held repeats).
export function keepRecords(items) {
  const seen = {};
  const kept = [];
  for (const it of items) {
    const s = sameTextMember(it);
    const p = it && it.position;
    if (s && s.counted && (p === "yea" || p === "nay")) (seen[s.fid] = seen[s.fid] || {})[p] = true;
  }
  for (const it of items) {
    const s = sameTextMember(it);
    if (!s || s.counted) { kept.push(it); continue; }
    const p = it.position;
    const had = (seen[s.fid] = seen[s.fid] || {});
    if ((p === "yea" || p === "nay") && !had[p]) { had[p] = true; kept.push(it); }
  }
  return kept;
}

function measureKey(it) {
  if (!it) return "";
  if (it.measureId != null && it.measureId !== "") return "m:" + it.measureId;
  const n = String(it.number || it.title || "").trim().toLowerCase();
  return n ? "n:" + n : "";
}

// { mappedVotes, mappedIssues, keptRecords } over a member's whole record.
export function fullRecordCounts(items) {
  const recs = keepRecords(Array.isArray(items) ? items : []);
  const floorOn = {};
  for (const it of recs) {
    if (!it || it.kind === "position") continue;
    const k = measureKey(it);
    if (k) floorOn[k] = 1;
  }
  const keys = new Set();
  let votes = 0;
  for (const it of recs) {
    if (!it) continue;
    let mapped = false;
    for (const m of it.issues || []) {
      if (!m || !m.issueKey) continue;
      mapped = true;
      keys.add(m.issueKey);
    }
    if (!mapped) continue;
    if (it.kind === "position") {
      const k = measureKey(it);
      if (k && floorOn[k]) continue;
    }
    votes++;
  }
  return { mappedVotes: votes, mappedIssues: keys.size, keptRecords: recs.length };
}
