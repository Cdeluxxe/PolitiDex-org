// The Firestore document politicians/stephen_miller was the Utah House District 41
// candidate. The public id stephen_miller belongs to the White House official.
// Only the Utah record moves; a document curated for the White House official
// under the same id stays where it is.
export const LEGACY_UTAH_ID = "stephen_miller";
export const UTAH_ID = "stephen_miller_ut";

export function isLegacyUtahMiller(id, doc) {
  return id === LEGACY_UTAH_ID && !!doc && typeof doc === "object" &&
    /^(utah|ut)$/i.test(String(doc.state || "").trim());
}

/** Returns the same object when nothing moves. An explicit new-id document wins. */
export function splitLiveRoster(docs) {
  if (!docs || typeof docs !== "object" || Array.isArray(docs)) return docs;
  if (!Object.prototype.hasOwnProperty.call(docs, LEGACY_UTAH_ID) ||
      !isLegacyUtahMiller(LEGACY_UTAH_ID, docs[LEGACY_UTAH_ID])) return docs;
  const out = {};
  const hasNew = Object.prototype.hasOwnProperty.call(docs, UTAH_ID);
  for (const [id, doc] of Object.entries(docs)) {
    if (id === LEGACY_UTAH_ID) {
      if (!hasNew) out[UTAH_ID] = doc;
    } else {
      Object.defineProperty(out, id, { value: doc, enumerable: true, writable: true, configurable: true });
    }
  }
  return out;
}
