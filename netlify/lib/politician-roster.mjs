// politician-roster.mjs — the roster the admin Politician Manager works on.
//
// The same full roster the System Summary counts (raw-ingest-core ROSTER,
// ~8,000 politicians), with each row's display identity (name, office, state,
// party) filled from the site roster index (db/share-index.json `people`).
// Pure: the route passes both in, tests pass fixtures.
//
// `total` is the number of distinct politician ids, computed exactly the way
// buildSystemSummary computes `roster.total`, so the two cards always agree.

const PARTY_NAMES = { D: "Democrat", R: "Republican", I: "Independent", L: "Libertarian" };

/** Expand the one-letter party codes the index uses; keep anything else as written. */
export function partyName(p) {
  const v = p == null ? "" : String(p).trim();
  return PARTY_NAMES[v.toUpperCase()] && v.length === 1 ? PARTY_NAMES[v.toUpperCase()] : v;
}

/**
 * Build the manager's roster.
 * @param {Array<object>} roster  ROSTER rows ({ politician_id, name?, tier, has_board, has_stances, office?, state_listed? })
 * @param {Record<string, {n?:string,o?:string,s?:string,p?:string}>} people  share-index people, keyed by id
 */
export function buildPoliticianRoster(roster = [], people = {}) {
  const seen = new Set();
  const politicians = [];
  for (const r of roster || []) {
    const id = r?.politician_id;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const ix = (people && people[id]) || {};
    const row = { id, name: ix.n || r.name || id };
    const office = ix.o || r.office || "";
    const state = ix.s || r.state_listed || r.state || "";
    const party = partyName(ix.p || r.party || "");
    if (office) row.office = office;
    if (state) row.state = state;
    if (party) row.party = party;
    if (r.tier != null) row.tier_rank = r.tier;
    if (r.has_board) row.has_board = true;
    if (r.has_stances) row.has_stances = true;
    politicians.push(row);
  }
  politicians.sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : a.name.toLowerCase() > b.name.toLowerCase() ? 1 : 0));
  return { total: seen.size, source: "raw-ingest full roster", politicians };
}
