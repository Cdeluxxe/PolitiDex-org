// ─────────────────────────────────────────────────────────────────────────────
// raw-ingest-corrections.mjs — known-bad source URLs and what replaces them
// ─────────────────────────────────────────────────────────────────────────────
// The generated source files (db/raw-ingest-*.json) are never edited by hand,
// so a URL that moved or died is fixed here instead: applyCorrections() runs
// once over the finished ROSTER (raw-ingest-core.mjs). Each entry names the
// politician and the bad URL; `to` is the replacement page (merged over the
// old page's fields, so its raw record key is unchanged), or null to drop it.
// A replacement already in the row is not added twice.
//
// Every replacement below answered HTTP 200 (HTML, no off-host redirect) when
// checked from a plain host on 2026-12-04, with the PolitiDex user-agent.
// A page that was dropped had no working replacement on its own site.

export const CORRECTIONS_ON = "2026-12-04";

export const URL_CORRECTIONS = [
  // /news now redirects to the newsletter sign-up; the press releases live under /media.
  { politician_id: "britt", from: "https://www.britt.senate.gov/news/", to: { url: "https://www.britt.senate.gov/media/press-releases/" }, why: "/news redirects to the newsletter page" },
  { politician_id: "britt", from: "https://www.britt.senate.gov/news", to: { url: "https://www.britt.senate.gov/media/press-releases/" }, why: "/news redirects to the newsletter page" },
  { politician_id: "brian_mast", from: "https://mast.house.gov/media/press-releases", to: { url: "https://mast.house.gov/category/press-releases/" }, why: "HTTP 404; the site moved to /category/press-releases/" },
  // Agriculture Committee Democrats: the host is now democrats-agriculture.house.gov (the old name no longer resolves).
  { politician_id: "angie_craig", from: "https://agriculture-democrats.house.gov/", to: { url: "https://democrats-agriculture.house.gov/" }, why: "DNS failure; the committee Democrats' site moved" },
  // Campaign sites that are gone: fall back to the state legislature's own member
  // page, tagged as an official Open States resolution (resolved_by: "openstates")
  // so a full-roster row still satisfies the "resolved official page" rule.
  // Object.assign would otherwise keep resolved_by: "discovered" from the dead site.
  { politician_id: "hemmer_tn", from: "https://calebhemmer.com/", to: {
    url: "https://wapp.capitol.tn.gov/apps/legislatorinfo/member.aspx?district=H59",
    source_type: "official state legislature member page (Open States)",
    source_class: "state_legislature", source_tier: 2, resolved_by: "openstates",
    source_id: "official-openstates-hemmer-tn",
    openstates_id: "ocd-person/625050ba-cb23-4c09-b62b-818e544d987d",
    accepted_because: [
      "exactly one current Open States TN house record named Caleb Hemmer (ocd-person/625050ba-cb23-4c09-b62b-818e544d987d)",
      "the record's only legislature / state government link that is their own page",
      "page-ownership.mjs reads it as their own page (legislature_member_page)",
    ],
  }, why: "DNS failure; the campaign domain is gone. Official page is the Open States TN house record already in db/raw-ingest-openstates-member-pages-2026-12.json (resolution skipped it because the dead campaign site was already attached)." },
  { politician_id: "hemmer_tn", from: "https://calebhemmer.com/issues/", to: null, why: "DNS failure; the campaign domain is gone" },
  { politician_id: "hemmer_tn", from: "https://calebhemmer.com/meet-caleb-hemmer-candidate-for-tennessee-house-district-59/", to: null, why: "DNS failure; the campaign domain is gone" },
  // Wiklund is not in the committed Open States member-pages file (MN senate kept
  // only one record), but the current Open States CSV lists this official page
  // (mem_id=1209) and it answered HTTP 200 on 2026-12-04.
  { politician_id: "wiklund_mn", from: "https://www.wiklundforsenate.com/", to: {
    url: "https://www.mnsenate.gov/members/member_bio.html?mem_id=1209",
    source_type: "official state legislature member page (Open States)",
    source_class: "state_legislature", source_tier: 2, resolved_by: "openstates",
    source_id: "official-openstates-wiklund-mn",
    openstates_id: "ocd-person/d2fb6801-379e-481c-9313-2ac099d3a775",
    accepted_because: [
      "exactly one current Open States MN senate record named Melissa Wiklund (ocd-person/d2fb6801-379e-481c-9313-2ac099d3a775)",
      "the record's legislature member page (mem_id=1209) answered HTTP 200 on 2026-12-04",
    ],
  }, why: "HTTP 404; the campaign site is gone. Official page is the Open States MN senate member page, mem_id 1209." },
];

/** Apply URL_CORRECTIONS to `roster` in place. Returns [{ politician_id, from, to, why }] for what changed. */
export function applyCorrections(roster, normUrl, corrections = URL_CORRECTIONS) {
  const applied = [];
  for (const c of corrections) {
    const row = roster.find((r) => r.politician_id === c.politician_id);
    if (!row) continue;
    const want = normUrl(c.from);
    const pages = [...(row.sources || []), ...(row.official ? [row.official] : [])];
    const hit = pages.find((s) => normUrl(s.url) === want);
    if (!hit) continue;
    const dup = c.to && pages.some((s) => s !== hit && normUrl(s.url) === normUrl(c.to.url));
    if (!c.to || dup) {
      if (hit === row.official) continue; // never drop the official pattern
      row.sources = row.sources.filter((s) => s !== hit);
    } else {
      // An official replacement must not keep the dead page's discovery tags
      // (resolved_by, source_class, accepted_because, source_id).
      if (c.to.resolved_by) {
        for (const k of ["discovered_kind", "found_by", "discovered_on", "accepted_because", "source_id", "source_class", "source_type", "source_tier", "resolved_by", "openstates_id"]) delete hit[k];
      }
      Object.assign(hit, c.to);
    }
    applied.push({ politician_id: c.politician_id, from: c.from, to: c.to?.url ?? null, why: c.why });
  }
  return applied;
}
