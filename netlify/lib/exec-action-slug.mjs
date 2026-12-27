// exec-action-slug.mjs — the ONE deterministic address for an executive action page.
//
// /exec/<slug>. Derived only from the curated seed row (db/exec-action-seed.json),
// so the server page, the profile links and the tests all compute the same slug
// without a lookup table that could drift:
//   Executive Order 14418                  -> eo-14418
//   Proclamation 10886                     -> proc-10886
//   Presidential Memorandum, 90 FR 8471    -> memo-90-fr-8471
//   NSPM-2                                 -> nspm-2
//   Presidential Letter, DCPD-202500715    -> letter-dcpd-202500715
//   Public Law 119-21 (signed)             -> law-119-21
//   H.R. 185 (119th Congress) (vetoed)     -> veto-119-hr-185
// Anything else falls back to a slug of its documentId.

export function slugifyText(s) {
  return String(s == null ? "" : s)
    .toLowerCase()
    .replace(/[.'’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function execActionSlug(a) {
  if (!a) return "";
  const id = String(a.documentId || "").trim();
  const cls = String(a.actionClass || "");
  let m;
  if ((m = /^Executive Order\s+(\d+)/i.exec(id)) || a.executiveOrderNumber) {
    const n = m ? m[1] : String(a.executiveOrderNumber);
    if (cls === "executive_order" || m) return "eo-" + n;
  }
  if ((m = /^Proclamation\s+(\d+)/i.exec(id))) return "proc-" + m[1];
  if ((m = /^Presidential Memorandum,?\s*(.+)$/i.exec(id))) return "memo-" + slugifyText(m[1]);
  if ((m = /^NSPM[-\s]*(\d+)/i.exec(id))) return "nspm-" + m[1];
  if ((m = /^Presidential Letter,?\s*(.+)$/i.exec(id))) return "letter-" + slugifyText(m[1]);
  if (cls === "signed_law" && (m = /^Public Law\s+(\d+)-(\d+)/i.exec(id))) return "law-" + m[1] + "-" + m[2];
  if (cls === "vetoed_law") {
    const cong = String(a.congress || ((/\((\d+)(?:th|st|nd|rd) Congress\)/i.exec(id) || [])[1] || ""));
    const num = String(a.measureNumber || id.replace(/\s*\(.*$/, ""));
    return "veto-" + (cong ? cong + "-" : "") + slugifyText(num);
  }
  if (cls === "directive") return "dir-" + slugifyText(id);
  return slugifyText(id);
}

// Other spellings an address may arrive in, all resolving to the same page.
export function execActionAliases(a) {
  const out = new Set();
  const slug = execActionSlug(a);
  if (slug) out.add(slug);
  if (a && a.documentId) out.add(slugifyText(a.documentId));
  if (a && a.frDocumentNumber) out.add(String(a.frDocumentNumber).toLowerCase());
  if (a && a.dcpdNumber) out.add(slugifyText(a.dcpdNumber));
  if (a && a.actionClass === "signed_law" && a.measureNumber && a.congress) {
    out.add("law-" + a.congress + "-" + slugifyText(a.measureNumber));
  }
  out.delete("");
  return [...out];
}

// Normalise a requested slug: decode, lowercase, trim slashes.
export function normalizeExecSlug(raw) {
  let s = String(raw == null ? "" : raw).trim();
  try { s = decodeURIComponent(s); } catch (e) { /* keep raw */ }
  return s.replace(/^\/+|\/+$/g, "").toLowerCase();
}
