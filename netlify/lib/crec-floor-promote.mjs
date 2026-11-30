// crec-floor-promote.mjs — promotes clear Congressional Record floor-speech
// candidates (crec-floor-score.mjs) into the live Evidence Locker.
//
// Same path and rules as campaign-page candidates in raw-ingest-cron:
//   · only clear reads (support / oppose) at the Locker's own thresholds —
//     strong at confidence ≥ LOCKER_MIN_CONFIDENCE, weak at
//     LOCKER_WEAK_MIN_CONFIDENCE and up; anything lower is not promoted;
//   · written by the unchanged maybeWriteLockerItem: own-record check (W7),
//     own-words filter, locked ground-truth agreement (read-only), manual review
//     flags, write-once / upgrade / re-score rules, cross-topic hold.
// The item is first-party floor-speech evidence: the scorer's R8 floor-speech
// read, dated by the remark's Record date (statement date from source
// metadata), and it carries a `floor_remark` block (remark id, date, chamber,
// speaker, source URL, scorer position / confidence / reason).
//
// Never writes a ground-truth file and never touches the stored remark. Every
// failure is caught, logged and counted; nothing here throws.

import { maybeWriteLockerItem, lockerStrength } from "./evidence-locker-core.mjs";

const PROMOTABLE = new Set(["strong", "weak"]);

/** Does this candidate clear the same clarity + confidence bar as a campaign-page candidate? */
export function isPromotable(c) {
  if (!c || (c.position !== "support" && c.position !== "oppose")) return false;
  return PROMOTABLE.has(lockerStrength(c).strength);
}

/** The raw record handed to the Locker writer for one remark. */
export function lockerRawForRemark(r, rec) {
  return Object.freeze({
    ...rec,
    // Source metadata: the remark's own Record date is the statement date.
    type: "speech",
    speech_kind: "floor speech",
    date: r.recordDate,
    floor_remark: {
      remark_id: r.id,
      record_date: r.recordDate,
      chamber: r.chamber,
      speaker: r.speakerName || r.speakerLabel || null,
      speaker_label: r.speakerLabel || null,
      source_url: r.sourceUrl,
    },
  });
}

/**
 * Build the promote step for runCrecScore.
 * deps: { store (evidence-locker Blobs store), gt (locked ground-truth index,
 * read-only), flags (review flags), log }.
 * Returns async (remark, rec, clearCandidates) → { promoted: [...], skipped, errors }.
 */
export function makePromoter({ store, gt = null, flags = null, log = console.log }) {
  return async function promote(r, rec, clear) {
    const out = { promoted: [], skipped: 0, errors: 0 };
    if (!store || !rec || !Array.isArray(clear)) return out;
    const raw = lockerRawForRemark(r, rec);
    for (const c of clear) {
      const id = `remark ${r.id} ${c?.politician_id}|${c?.topic}`;
      if (!isPromotable(c)) {
        out.skipped++;
        log(`crec-promote: SKIP ${id} — ${c?.position} at confidence ${c?.confidence} is below the Locker's clear-position bar`);
        continue;
      }
      try {
        const forLocker = { ...raw, floor_remark: { ...raw.floor_remark, position: c.position, confidence: c.confidence, reason: c.confidence_reason || null } };
        const w = await maybeWriteLockerItem(c, forLocker, { store, gt, log, flags });
        if (w.written) {
          out.promoted.push({
            remark_id: r.id, politician_id: c.politician_id, topic: c.topic, position: c.position,
            confidence: c.confidence, strength: w.item?.strength || null, record_date: r.recordDate,
            chamber: r.chamber, speaker: r.speakerName || r.speakerLabel || null, url: r.sourceUrl, key: w.key,
          });
          log(`crec-promote: PROMOTED ${id} → ${w.key} (${w.item?.strength} ${c.position} at ${c.confidence})`);
        } else if (/^error:/.test(String(w.reason || ""))) {
          out.errors++;
          log(`crec-promote: ERROR ${id} — ${w.reason}`);
        } else {
          out.skipped++;
          log(`crec-promote: NOT PROMOTED ${id} — ${w.reason}`);
        }
      } catch (e) {
        out.errors++;
        log(`crec-promote: ERROR ${id} — ${e?.message || e}`);
      }
    }
    return out;
  };
}
