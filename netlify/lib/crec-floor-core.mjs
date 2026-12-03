// crec-floor-core.mjs — Congressional Record floor-speech engine, v1.
//
// INGEST + STORAGE ONLY. Pulls the most recent daily Congressional Record issue
// from govinfo (collection CREC), splits each House / Senate floor granule into
// speaker turns, and hands each turn to the repo as one remark (speaker, date,
// chamber, raw text, source URL). No scoring, no stance generation, no
// contradiction flags, no Evidence Locker writes — nothing here reads a remark
// back out.
//
// Speaker attribution comes from GPO's own granule metadata (summary.members:
// bioguide ID + the name as printed, e.g. "Ms. DEAN of Pennsylvania"). A turn is
// linked to a roster politician only when its printed label resolves to exactly
// one member of that granule AND that member's bioguide ID is on the roster
// member map. Anything ambiguous or off-roster is stored unlinked.
//
// Pure apart from the injected fetch / repo / log, so scripts/test-crec-floor.mjs
// can run it with no network and no database.

const API = "https://api.govinfo.gov";
const PUBLIC = "https://www.govinfo.gov";
export const FLOOR_CLASSES = { HOUSE: "house", SENATE: "senate" };
export const STATE_STORE_NAME = "crec-floor-state";
export const STATE_KEY = "state-v1";
const LOOKBACK_DAYS = 14;

// ── Text ─────────────────────────────────────────────────────────────────────
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function decodeEntities(s) {
  return String(s).replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === "#") {
      const n = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** The granule's printed body: <pre> content, minus the GPO header, page markers and HTML. */
export function granuleBody(html) {
  const s = String(html || "");
  const m = s.match(/<pre[^>]*>([\s\S]*?)<\/pre>/i);
  let text = decodeEntities((m ? m[1] : s).replace(/<[^>]+>/g, ""));
  const lines = text.replace(/\r\n?/g, "\n").split("\n").map((l) => l.replace(/\s+$/, ""));
  // Header: "[Congressional Record Volume …]", "[Senate]", "[Page S5829]", "From the Congressional Record Online …"
  let i = 0;
  const fromIdx = lines.findIndex((l) => /^From the Congressional Record Online/i.test(l));
  if (fromIdx >= 0 && fromIdx < 12) i = fromIdx + 1;
  else while (i < lines.length && (/^\s*$/.test(lines[i]) || /^\[.*\]$/.test(lines[i].trim()))) i++;
  const body = lines.slice(i).filter((l) => !/^\s*\[\[Page [A-Z]?\d+\]\]\s*$/.test(l));
  return body.join("\n");
}

// "  Mr. SCHUMER." / "  Ms. DEAN of Pennsylvania." / "  Mr. McCONNELL." / "  Mr. VAN HOLLEN."
const SURNAME = "(?:Mc|Mac|La|Le|De|Di|Da|Du|O')?[A-ZÀ-Þ][A-ZÀ-Þ'\\-]+";
const MEMBER_LABEL = new RegExp(
  `^  ((?:Mr|Ms|Mrs|Miss|Dr)\\. ${SURNAME}(?: ${SURNAME})*(?: of [A-Z][a-z]+(?: [A-Z][a-z]+)*)?)\\.(?=\\s|$)`
);
// "  The PRESIDING OFFICER." / "  The SPEAKER pro tempore (Mr. Bost)." / "  The Acting CHAIR." / "  The CLERK."
const CHAIR_LABEL = /^  (The (?:Acting )?[A-Z]{2,}(?: [A-Z]{2,})*(?: pro tempore)?(?: \([^)]*\))?)\.(?=\s|$)/;

/**
 * Split a granule body into speaker turns. Chair / clerk turns are boundaries
 * only (not remarks). Text before the first member label (titles, "(Ms. X asked
 * and was given permission …)") is returned as `preamble`.
 */
export function splitTurns(body) {
  const lines = String(body || "").split("\n");
  const turns = [];
  const pre = [];
  let cur = null;
  const close = () => {
    if (cur && cur.kind === "member") {
      const text = cur.lines.join("\n").replace(/^\s+|\s+$/g, "");
      if (text) turns.push({ label: cur.label, text });
    }
  };
  for (const line of lines) {
    const mm = line.match(MEMBER_LABEL);
    const cm = mm ? null : line.match(CHAIR_LABEL);
    if (mm || cm) {
      close();
      const label = (mm || cm)[1];
      cur = { kind: mm ? "member" : "chair", label, lines: [line.slice((mm || cm)[0].length).replace(/^\s+/, "")] };
    } else if (cur) cur.lines.push(line);
    else pre.push(line);
  }
  close();
  return { turns, preamble: pre.join("\n"), sawLabel: !!cur };
}

/** Preamble text minus centered titles and chair narration ("The majority leader is recognized."). */
function preambleSpeech(preamble) {
  return String(preamble || "")
    .split("\n")
    .filter((l) => !/^\s{6,}\S/.test(l))
    .filter((l) => !/^\s*The [a-z][^.]* (?:is|are) recognized\.\s*$/.test(l))
    .join("\n")
    .replace(/^\s+|\s+$/g, "");
}

// ── Speaker resolution ───────────────────────────────────────────────────────
const norm = (s) => String(s || "").replace(/\s+/g, " ").trim().toUpperCase();
const surnameOfLabel = (label) => norm(label).replace(/^(MR|MS|MRS|MISS|DR)\.\s+/, "").replace(/\s+OF\s+.*$/, "");
const surnameOfMember = (m) => norm(String(nameOf(m, "authority-lnf") || m.memberName || "").split(",")[0]);
function nameOf(m, key) {
  const n = Array.isArray(m?.name) ? m.name : m?.name ? [m.name] : [];
  for (const x of n) if (x && x[key]) return x[key];
  return null;
}

/**
 * Resolve a printed label against the granule's members.
 * → { speakerName, bioguideId, politicianId, matchMethod }  (all null when unclear)
 */
export function resolveSpeaker(label, members, memberMap, { soleSpeaker = false } = {}) {
  const list = Array.isArray(members) ? members.filter((m) => m && m.bioGuideId) : [];
  let hit = null, method = null;
  if (soleSpeaker) {
    if (list.length === 1) { hit = list[0]; method = "sole_speaker"; }
  } else {
    const exact = list.filter((m) => norm(nameOf(m, "parsed")) === norm(label));
    if (exact.length === 1) { hit = exact[0]; method = "parsed_name"; }
    else if (!exact.length) {
      const sn = surnameOfLabel(label);
      const bySurname = list.filter((m) => surnameOfMember(m) === sn);
      if (bySurname.length === 1) { hit = bySurname[0]; method = "surname"; }
    }
  }
  if (!hit) return { speakerName: null, bioguideId: null, politicianId: null, matchMethod: null };
  const pid = (memberMap && memberMap[hit.bioGuideId]) || null;
  return {
    speakerName: nameOf(hit, "authority-fnf") || hit.memberName || null,
    bioguideId: hit.bioGuideId,
    politicianId: pid,
    matchMethod: pid ? method : null,
  };
}

/** Every remark in one floor granule. */
export function remarksFromGranule({ packageId, granuleId, recordDate, chamber, title, members, html, memberMap = {} }) {
  const body = granuleBody(html);
  const { turns, preamble, sawLabel } = splitTurns(body);
  const sourceUrl = `${PUBLIC}/content/pkg/${packageId}/html/${granuleId}.htm`;
  const out = [];
  const mk = (label, text, r) => ({
    packageId, granuleId, turnIndex: out.length, recordDate, chamber,
    speakerLabel: label, speakerName: r.speakerName, bioguideId: r.bioguideId,
    politicianId: r.politicianId, matchMethod: r.matchMethod,
    granuleTitle: String(title || "").slice(0, 500), rawText: text, sourceUrl,
  });
  if (!sawLabel) {
    // A continuation granule (no printed label): attributable only when GPO lists exactly one speaker.
    const speakers = (members || []).filter((m) => m && m.bioGuideId);
    const text = preambleSpeech(preamble);
    if (speakers.length === 1 && text) {
      const r = resolveSpeaker(null, speakers, memberMap, { soleSpeaker: true });
      out.push(mk(nameOf(speakers[0], "parsed") || speakers[0].memberName || "Unknown", text, r));
    }
    return out;
  }
  for (const t of turns) out.push(mk(t.label, t.text, resolveSpeaker(t.label, members, memberMap)));
  return out;
}

// ── govinfo ──────────────────────────────────────────────────────────────────
// govinfo answers a share of requests with a temporary 5xx (502 in particular)
// and sometimes hangs. A read is tried up to ATTEMPTS times with a short backoff
// on a 5xx, a timeout or a dropped connection. A 429 (rate limit) and any other
// 4xx are NOT retried: asking again only makes a rate limit worse. Retries only
// run while the run still has time: no retry starts once the budget is spent,
// and a request never runs past the hard stop (budget + HARD_STOP_EXTRA_MS), so
// the scheduled function still ends inside its 30 s.
export const ATTEMPTS = 3;
export const BACKOFF_MS = [400, 1200];
export const HARD_STOP_EXTRA_MS = 5_000;
const defaultSleep = (ms) => new Promise((r) => setTimeout(r, ms));
const withKey = (url, key) => url + (url.includes("?") ? "&" : "?") + "api_key=" + encodeURIComponent(key);
const isRetryable = (e) => (e && e.status != null ? e.status >= 500 : true); // no status = timeout / network error
async function withRetry(label, attemptFn, ctx, timeoutMs) {
  let lastErr;
  for (let i = 0; i < ATTEMPTS; i++) {
    const now = Date.now();
    const hardLeft = ctx ? ctx.started + ctx.budgetMs + HARD_STOP_EXTRA_MS - now : Infinity;
    if (i > 0 && hardLeft < 1500) break; // no time for another try
    try {
      return await attemptFn(Math.max(1000, Math.min(timeoutMs, hardLeft)));
    } catch (e) {
      lastErr = e;
      if (!isRetryable(e) || i === ATTEMPTS - 1) break;
      const wait = BACKOFF_MS[i] ?? 1200;
      if (ctx && Date.now() + wait - ctx.started >= ctx.budgetMs) break; // budget spent: leave it for the next run
      await (ctx?.sleep ?? defaultSleep)(wait);
    }
  }
  if (lastErr && !lastErr.message.includes(label)) lastErr.message = `${lastErr.message} ${label}`;
  throw lastErr;
}
async function getJson(fetch, url, key, timeoutMs = 10_000, ctx = null) {
  return withRetry(url.replace(API, ""), async (t) => {
    const res = await fetch(withKey(url, key), { signal: AbortSignal.timeout(t), headers: { accept: "application/json" } });
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    return res.json();
  }, ctx, timeoutMs);
}
async function getText(fetch, url, timeoutMs = 10_000, ctx = null) {
  return withRetry(url.replace(PUBLIC, ""), async (t) => {
    const res = await fetch(url, { signal: AbortSignal.timeout(t) });
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    return res.text();
  }, ctx, timeoutMs);
}

/** The newest CREC issue in the look-back window: { packageId, dateIssued, lastModified } | null. */
export async function latestPackage({ fetch, apiKey, now = new Date(), ctx = null }) {
  const end = now.toISOString().slice(0, 10);
  const start = new Date(now.getTime() - LOOKBACK_DAYS * 86_400_000).toISOString().slice(0, 10);
  const d = await getJson(fetch, `${API}/published/${start}/${end}?collection=CREC&pageSize=100&offsetMark=*`, apiKey, 10_000, ctx);
  const pk = (d.packages || []).filter((p) => p && p.packageId && p.dateIssued);
  pk.sort((a, b) => (a.dateIssued < b.dateIssued ? 1 : a.dateIssued > b.dateIssued ? -1 : 0));
  return pk[0] ? { packageId: pk[0].packageId, dateIssued: pk[0].dateIssued, lastModified: pk[0].lastModified || null } : null;
}

/** House + Senate granules of one issue: [{ granuleId, chamber, title }]. */
export async function floorGranules({ fetch, apiKey, packageId, ctx = null }) {
  const out = [];
  let url = `${API}/packages/${packageId}/granules?pageSize=1000&offsetMark=*`;
  for (let guard = 0; url && guard < 10; guard++) {
    const d = await getJson(fetch, url, apiKey, 10_000, ctx);
    for (const g of d.granules || []) {
      const chamber = FLOOR_CLASSES[g.granuleClass];
      if (chamber && g.granuleId && !/FrontMatter/i.test(g.granuleId)) out.push({ granuleId: g.granuleId, chamber, title: g.title || "" });
    }
    url = d.nextPage || null;
  }
  return out;
}

// ── Run ──────────────────────────────────────────────────────────────────────
export function emptyReport() {
  return {
    configured: true, packageId: null, recordDate: null, upToDate: false, granulesFloor: 0, granulesDone: 0,
    granulesThisRun: 0, remarksPulled: 0, remarksStored: 0, matched: 0, unlinked: 0, complete: false, errors: [], notes: [],
  };
}

export function summaryLine(r) {
  if (!r.configured) return "crec-floor: skipped — no api.data.gov key (GOVINFO_API_KEY / CONGRESS_GOV_API_KEY) set.";
  if (!r.packageId) return `crec-floor: no Congressional Record issue found in the last ${LOOKBACK_DAYS} days.` + (r.errors.length ? ` errors ${r.errors.length}` : "");
  if (r.upToDate) return `crec-floor: ${r.packageId} (${r.recordDate}) already complete — ${r.granulesFloor} floor granules, nothing new to pull.`;
  return `crec-floor: ${r.packageId} (${r.recordDate}) — remarks pulled ${r.remarksPulled}, stored ${r.remarksStored} new ` +
    `(matched to roster ${r.matched}, unlinked ${r.unlinked}); granules ${r.granulesThisRun} this run, ` +
    `${r.granulesDone}/${r.granulesFloor} done${r.complete ? " — issue complete" : ""}; errors ${r.errors.length}.`;
}

/**
 * One scheduled pass. `state` is the Blobs cursor ({ packageId, lastModified, done[] , complete }).
 * repo.insertRemarks(rows) → number of newly inserted rows (idempotent on granule + turn).
 */
export async function runCrecFloor({ fetch, apiKey, repo, state, memberMap = {}, now = new Date(), budgetMs = 22_000, concurrency = 4, log = () => {}, sleep }) {
  const started = Date.now();
  const ctx = { started, budgetMs, sleep };
  const report = emptyReport();
  report.checkedAt = new Date().toISOString(); // every run, even when nothing is new
  if (!apiKey) { report.configured = false; return { report, state }; }
  let st = state && typeof state === "object" ? { ...state, done: Array.isArray(state.done) ? state.done : [] } : null;

  let latest;
  try { latest = await latestPackage({ fetch, apiKey, now, ctx }); }
  catch (e) { report.errors.push(`latest issue: ${e?.message || e}`); return { report, state }; }

  // Finish an issue already in progress before moving to a newer one.
  let target = latest;
  if (st && st.packageId && !st.complete && latest && st.packageId !== latest.packageId) {
    target = { packageId: st.packageId, dateIssued: st.dateIssued, lastModified: st.lastModified };
    report.notes.push(`finishing ${st.packageId} before ${latest.packageId}`);
  }
  if (!target) return { report, state };
  report.packageId = target.packageId;
  report.recordDate = target.dateIssued;

  const fresh = !st || st.packageId !== target.packageId || (target === latest && st.lastModified !== target.lastModified);
  if (fresh) {
    if (st && st.packageId === target.packageId) report.notes.push(`issue revised (lastModified ${st.lastModified} → ${target.lastModified}); re-reading`);
    st = { packageId: target.packageId, dateIssued: target.dateIssued, lastModified: target.lastModified, granules: null, done: [], complete: false };
  }
  if (st.complete) {
    report.upToDate = true; report.complete = true;
    report.granulesFloor = report.granulesDone = (st.granules || []).length;
    return { report, state: st };
  }

  if (!Array.isArray(st.granules)) {
    try { st.granules = await floorGranules({ fetch, apiKey, packageId: st.packageId, ctx }); }
    catch (e) { report.errors.push(`granule list: ${e?.message || e}`); return { report, state: st }; }
  }
  const doneSet = new Set(st.done);
  const queue = st.granules.filter((g) => !doneSet.has(g.granuleId));
  report.granulesFloor = st.granules.length;

  let next = 0;
  const worker = async () => {
    while (next < queue.length && Date.now() - started < budgetMs) {
      const g = queue[next++];
      try {
        const summary = await getJson(fetch, `${API}/packages/${st.packageId}/granules/${g.granuleId}/summary`, apiKey, 10_000, ctx);
        const members = Array.isArray(summary.members) ? summary.members : [];
        const html = await getText(fetch, `${PUBLIC}/content/pkg/${st.packageId}/html/${g.granuleId}.htm`, 10_000, ctx);
        const rows = remarksFromGranule({
          packageId: st.packageId, granuleId: g.granuleId, recordDate: st.dateIssued, chamber: g.chamber,
          title: summary.title || g.title, members, html, memberMap,
        });
        const stored = rows.length ? await repo.insertRemarks(rows) : 0;
        report.remarksPulled += rows.length;
        report.remarksStored += stored;
        for (const r of rows) r.politicianId ? report.matched++ : report.unlinked++;
        doneSet.add(g.granuleId);
        report.granulesThisRun++;
      } catch (e) {
        report.errors.push(`${g.granuleId}: ${e?.message || e}`);
        // Leave it un-done; the next run retries it. A granule that keeps failing
        // blocks completion but never the rest of the issue.
      }
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));

  st.done = st.granules.map((g) => g.granuleId).filter((id) => doneSet.has(id));
  st.complete = st.done.length === st.granules.length;
  report.granulesDone = st.done.length;
  report.complete = st.complete;
  for (const n of report.notes) log(`crec-floor: ${n}`);
  return { report, state: st };
}
