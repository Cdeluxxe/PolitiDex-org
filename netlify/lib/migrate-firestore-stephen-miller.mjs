// Move the Utah candidate's Firestore document to stephen_miller_ut atomically.
// The original fields are preserved. If both documents exist, neither is
// overwritten or deleted: reads already prefer stephen_miller_ut.
import { LEGACY_UTAH_ID, UTAH_ID, isLegacyUtahMiller } from "./roster-identity-split.mjs";

export async function migrateFirestoreStephenMiller({ fetchFn, token, projectId }) {
  const root = "projects/" + projectId + "/databases/(default)/documents";
  const base = "https://firestore.googleapis.com/v1/";
  const headers = { Authorization: "Bearer " + token };
  async function get(id) {
    const res = await fetchFn(base + root + "/politicians/" + id, { headers });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error("Firestore read of " + id + " failed: " + res.status);
    return res.json();
  }
  const old = await get(LEGACY_UTAH_ID);
  const state = old && old.fields && old.fields.state && old.fields.state.stringValue;
  if (!old || !isLegacyUtahMiller(LEGACY_UTAH_ID, { state })) return "unchanged";
  const current = await get(UTAH_ID);
  if (current) return "both-exist";
  if (!old.updateTime) throw new Error("Firestore document has no updateTime; nothing moved");
  const res = await fetchFn(base + root + ":commit", {
    method: "POST",
    headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({
      writes: [
        {
          update: { name: root + "/politicians/" + UTAH_ID, fields: old.fields || {} },
          currentDocument: { exists: false },
        },
        {
          delete: root + "/politicians/" + LEGACY_UTAH_ID,
          currentDocument: { updateTime: old.updateTime },
        },
      ],
    }),
  });
  if (!res.ok) throw new Error("Firestore move failed: " + res.status);
  return "moved";
}
