// ─────────────────────────────────────────────────────────────────────────────
// Provisions generator — one run over the generated bill pages
// ─────────────────────────────────────────────────────────────────────────────
// Lists every generated bill page (Blobs "bill-pages", keys "us/<c>/<number>"),
// skips any address the hand-built snapshot (db/bill-docs.json) holds, picks
// each page's source (bill-provisions-core.ts pickSource), and — for a page with
// no current section — asks the model for plain-language points, checks them,
// and stores the record in Blobs "bill-provisions" under the page's own key.
// A page with no usable source gets an "unavailable" record with its reason, so
// the run report can say which bills still have no section and why.
//
// Progress lives in one state doc ("state/v1": key → sig / status / attempts),
// so a run reads one blob, not one per page. A page is redone only when its
// source changes (a late CRS summary) or the prompt version moves.
//
// Injected deps only (stores, bill lookup, model call, clock) so
// scripts/test-bill-provisions.mjs runs it with no network and no database.

import {
  PROVISIONS_VERSION, PROVISIONS_BACKFILL, MAX_ATTEMPTS, PROVISIONS_MODEL, type ProvisionInput, type ProvisionsRecord, type ProvisionSource, type SourceKind,
  pickSource, fallbackSource, provisionsSignature, provisionsKey, buildUserPrompt, SYSTEM_PROMPT, parseModelJson, checkPoints,
  okRecord, unavailableRecord, priorityOf,
} from "./bill-provisions-core.ts";
import { progressClass, congressRank, type ProgressClass } from "./bill-provisions-priority.ts";
import { buildSectionMap, SECTION_MAP_VERSION, type SectionMap } from "./bill-provisions-sections.ts";

export type ProvisionsStore = {
  get(key: string, opts: { type: "json" }): Promise<any>;
  setJSON(key: string, value: unknown): Promise<unknown>;
  list(opts: { prefix: string }): Promise<{ blobs: Array<{ key: string }> }>;
};
export type PageProgress = { st?: string | null; sl?: string | null; history?: Array<{ a?: string | null; x?: string | null }> | null };
export type BillTextSource = { text: string | null; textVersion?: string | null; officialTitle?: string | null };
export type PageState = { sig: string; status: string; at: string; attempts?: number; reason?: string; points?: number; kind?: string; mapSig?: string; mapBasis?: string; progress?: ProgressClass; backfill?: string };
export type ProvisionsState = { v: string; pages: Record<string, PageState>; lastRun?: any };
export type ProvisionsDeps = {
  pageKeys: string[];                                  // "us/<c>/<encoded number>"
  handBuilt: Set<string>;                              // "<sitting>|<number>"
  inputs: (wanted: Array<{ congress: number; number: string }>) => Promise<Map<string, ProvisionInput & { billKey?: string; hasMeasureRecord?: boolean }>>;
  summaryVersion?: (inp: ProvisionInput & { billKey?: string; rawRef?: string | null }) => Promise<string | null>;
  // Each generated page's stored status and history (bill-pages doc.st / doc.sl /
  // doc.h), keyed "<congress>|<number>". Drives the Congress / moved priority
  // order and the dead-in-committee skip. A page with no status is treated as
  // not moved (never skipped).
  progress?: (wanted: Array<{ congress: number; number: string; key: string }>) => Promise<Map<string, PageProgress>>;
  // The bill's own stored text (GovInfo XML read by vote-actions), for the
  // section-by-section map. Null / absent: the map falls back to the summary.
  billText?: (inp: ProvisionInput & { billKey?: string; rawRef?: string | null }) => Promise<BillTextSource | null>;
  maxMapsPerRun?: number;
  generate: (system: string, user: string) => Promise<string>;
  store: ProvisionsStore;
  state: ProvisionsState | null;
  now?: () => Date;
  clock?: () => number;
  budgetMs?: number;
  maxPerRun?: number;
  log?: (l: string) => void;
};
export type ProvisionsReport = {
  pages: number; handBuilt: number; current: number; generated: number; unavailable: number; failed: number;
  pending: number; budgetHit: boolean; withSection: number; reasons: Record<string, number>;
  // Priority order: pages skipped because the bill died in committee without
  // passing a chamber, and how many jobs of each class this run generated.
  skippedDeadCommittee: number; generatedByClass: Record<string, number>;
  // Section maps written this run (on new records or added to current ones), and
  // current records still waiting for a map from their bill text.
  mapped: number; mappedFromText: number; mapPending: number;
  // Pages that gave up (failed MAX_ATTEMPTS times on an unchanged source) and are
  // not waiting for another try, and pages the one-time backfill put back in line.
  gaveUp: number; backfilled: number;
  // Section-map step: pages whose map could not be built this run (logged as MAP SKIPPED).
  mapSkipped: number;
};

export function parsePageKey(key: string): { congress: number; number: string } | null {
  const m = /^us\/(\d{1,3})\/(.+)$/.exec(key);
  if (!m) return null;
  try { return { congress: Number(m[1]), number: decodeURIComponent(m[2]) }; } catch { return null; }
}

export async function runProvisions(deps: ProvisionsDeps): Promise<{ report: ProvisionsReport; state: ProvisionsState }> {
  const log = deps.log || ((l: string) => console.log(l));
  const now = deps.now || (() => new Date());
  const clock = deps.clock || (() => Date.now());
  const started = clock();
  const budget = deps.budgetMs ?? 11 * 60_000;
  const maxPerRun = deps.maxPerRun ?? 60;
  const state: ProvisionsState = deps.state && deps.state.v === PROVISIONS_VERSION && deps.state.pages ? deps.state : { v: PROVISIONS_VERSION, pages: {} };
  const report: ProvisionsReport = { pages: 0, handBuilt: 0, current: 0, generated: 0, unavailable: 0, failed: 0, pending: 0, budgetHit: false, withSection: 0, reasons: {}, skippedDeadCommittee: 0, generatedByClass: {}, mapped: 0, mappedFromText: 0, mapPending: 0, gaveUp: 0, backfilled: 0, mapSkipped: 0 };
  const maxMaps = deps.maxMapsPerRun ?? 400;

  const wanted: Array<{ congress: number; number: string; key: string }> = [];
  for (const key of deps.pageKeys) {
    const p = parsePageKey(key);
    if (!p) continue;
    report.pages++;
    // HAND-BUILT PAGES ARE NEVER TOUCHED: the snapshot serves those addresses.
    if (deps.handBuilt.has(`${p.congress}|${p.number}`)) { report.handBuilt++; continue; }
    wanted.push({ ...p, key: provisionsKey(p.congress, p.number) });
  }
  const inputs = await deps.inputs(wanted);
  let progress = new Map<string, PageProgress>();
  if (deps.progress) { try { progress = await deps.progress(wanted); } catch { progress = new Map(); } }
  const classOf = (w: { congress: number; number: string }) => {
    const p = progress.get(`${w.congress}|${w.number}`) || {};
    return progressClass({ congress: w.congress, st: p.st, sl: p.sl, history: p.history });
  };
  const newest = Math.max(119, ...wanted.map((w) => w.congress));
  const rankOf = (w: { congress: number; number: string }) => {
    const p = progress.get(`${w.congress}|${w.number}`) || {};
    return congressRank({ congress: w.congress, st: p.st, sl: p.sl, history: p.history }, newest);
  };

  // Section map for one bill: its own text when stored, else its summary.
  const mapFor = async (inp: ProvisionInput & { billKey?: string; rawRef?: string | null }, srcText: string | null): Promise<SectionMap | null> => {
    let bt: BillTextSource | null = null;
    if (deps.billText && inp.measureType !== "amendment") { try { bt = await deps.billText(inp); } catch { bt = null; } }
    try { return buildSectionMap({ text: bt?.text || null, textVersion: bt?.textVersion || null, summary: srcText || inp.summary || inp.measureSummary || null }); } catch (e: any) {
      log(`bill-provisions: section map failed for ${inp.congress} ${inp.number} — ${e?.message || e}`);
      return null;
    }
  };

  type Job = { key: string; inp: ProvisionInput & { billKey?: string; hasMeasureRecord?: boolean; rawRef?: string | null }; prio: number; rank: number; cls: ProgressClass; src?: ProvisionSource; backfill?: boolean };
  const jobs: Job[] = [];
  // The stored official title / bill text, read only when the usual sources give nothing.
  const extraFor = async (inp: ProvisionInput & { rawRef?: string | null }): Promise<BillTextSource | null> => {
    if (!deps.billText) return null;
    try { return await deps.billText(inp); } catch { return null; }
  };
  // A page that gave up gets one more set of attempts per backfill pass.
  const gaveUpBefore = (prev: PageState | undefined, sig: string) =>
    !!prev && prev.sig === sig && prev.status === "failed" && (prev.attempts || 0) >= MAX_ATTEMPTS && prev.backfill !== PROVISIONS_BACKFILL;
  const mapQueue: Array<{ key: string; w: { congress: number; number: string; key: string }; inp: ProvisionInput & { billKey?: string; rawRef?: string | null }; rank: number }> = [];
  for (const w of wanted) {
    const inp = inputs.get(`${w.congress}|${w.number}`);
    const prev = state.pages[w.key];
    // DIED IN COMMITTEE WITHOUT PASSING A CHAMBER: not generated, not mapped.
    if (classOf(w) === "dead_committee") { report.skippedDeadCommittee++; continue; }
    if (!inp) {
      // A page whose bill row is gone: nothing to read it from.
      const reason = "no stored bill record to read the text from";
      const sig = provisionsSignature(null, reason);
      if (prev?.sig !== sig) {
        await deps.store.setJSON(w.key, unavailableRecord({ congress: w.congress, number: w.number, measureType: "", title: "" }, reason, now()));
        state.pages[w.key] = { sig, status: "unavailable", at: now().toISOString(), reason };
      }
      continue;
    }
    // The summary version label is part of the source label, not its text, so
    // the signature is computed from the text alone.
    const picked = pickSource(inp);
    let fallback: ProvisionSource | null = null;
    if (!("source" in picked)) fallback = fallbackSource(inp, await extraFor(inp));
    const chosen: ProvisionSource | null = "source" in picked ? picked.source : fallback;
    const sig = chosen ? provisionsSignature(chosen) : provisionsSignature(null, (picked as { reason: string }).reason);
    const retryGaveUp = gaveUpBefore(prev, sig);
    if (prev && prev.sig === sig && !retryGaveUp && (prev.status !== "failed" || (prev.attempts || 0) >= MAX_ATTEMPTS)) {
      // A current section: still give it a section map if it has none, or if its
      // map was read from the summary and the bill text may now be on file.
      if (prev.status === "ok" && (!prev.mapSig || prev.mapBasis === "summary")) mapQueue.push({ key: w.key, w, inp, rank: rankOf(w) });
      continue;
    }
    if (!chosen) {
      await deps.store.setJSON(w.key, unavailableRecord({ ...inp }, (picked as { reason: string }).reason, now()));
      state.pages[w.key] = { sig, status: "unavailable", at: now().toISOString(), reason: (picked as { reason: string }).reason };
      continue;
    }
    if (retryGaveUp) report.backfilled++;
    jobs.push({ key: w.key, inp, prio: priorityOf(chosen.kind, !!inp.hasMeasureRecord), rank: rankOf(w), cls: classOf(w), src: chosen, backfill: retryGaveUp || prev?.backfill === PROVISIONS_BACKFILL });
  }
  // PRIORITY: 119th enacted / chamber-passed first, then 118th, 117th and earlier
  // moved bills; bills that never passed a chamber come after all of those.
  jobs.sort((a, b) => a.rank - b.rank || a.prio - b.prio || b.inp.congress - a.inp.congress || a.key.localeCompare(b.key));
  mapQueue.sort((a, b) => a.rank - b.rank || a.key.localeCompare(b.key));

  let done = 0;
  let mapSkippedLogged = 0;
  for (const job of jobs) {
    if (done >= maxPerRun) { report.pending++; continue; }
    if (clock() - started > budget) { report.budgetHit = true; report.pending++; continue; }
    done++;
    const inp = { ...job.inp };
    if (deps.summaryVersion && inp.measureType !== "amendment") {
      try { inp.summaryVersion = (await deps.summaryVersion(inp)) || null; } catch { inp.summaryVersion = null; }
    }
    const picked = pickSource(inp);
    const src = job.src || ("source" in picked ? picked.source : null);
    if (!src) continue;
    const sig = provisionsSignature(src);
    const prev = state.pages[job.key];
    // A backfill retry starts its attempts over; the page keeps the backfill mark
    // so it is not put back in line again by the same pass.
    const restart = gaveUpBefore(prev, sig);
    const attempts = (!restart && prev?.sig === sig && prev.status === "failed" ? prev.attempts || 0 : 0) + 1;
    const mark = restart || prev?.backfill === PROVISIONS_BACKFILL ? { backfill: PROVISIONS_BACKFILL } : {};
    try {
      const user = buildUserPrompt(inp, src);
      let raw = await deps.generate(SYSTEM_PROMPT, user);
      let checked = checkPoints(parseModelJson(raw) || [], src);
      // One second try when the check dropped any point (a duplicate aside),
      // with the reasons; the answer with more surviving points is used.
      if (!checked.items.length || checked.dropped.some((d) => d.why !== "duplicate")) {
        const why = checked.dropped.map((d) => `- "${d.text}" was rejected: ${d.why}`).join("\n") || "- the reply was not valid JSON";
        raw = await deps.generate(SYSTEM_PROMPT, `${user}\n\nSome points in your previous answer could not be used:\n${why}\nTry again with every point. Use shorter, simpler sentences (split a long point into two short sentences), and copy \`from\` exactly from the source.`);
        const second = checkPoints(parseModelJson(raw) || [], src);
        if (second.items.length > checked.items.length) checked = second;
      }
      if (!checked.items.length) throw new Error(`no point passed the check (${checked.dropped.map((d) => d.why).join("; ") || "unparseable reply"})`);
      const rec: ProvisionsRecord & { sections?: SectionMap } = okRecord(inp, src, checked.items, now(), PROVISIONS_MODEL);
      const map = await mapFor(inp, src.text);
      if (map) { rec.sections = map; report.mapped++; if (map.basis === "bill_text") report.mappedFromText++; }
      else { report.mapSkipped++; if (mapSkippedLogged < 20) { mapSkippedLogged++; log("bill-provisions: MAP SKIPPED " + job.key + " — no section map could be built for the new page"); } }
      await deps.store.setJSON(job.key, rec);
      state.pages[job.key] = { sig, status: "ok", at: rec.generatedAt, points: checked.items.length, kind: src.kind, progress: job.cls, ...(map ? { mapSig: map.sig, mapBasis: map.basis } : {}) };
      report.generated++;
      report.generatedByClass[job.cls] = (report.generatedByClass[job.cls] || 0) + 1;
      log(`bill-provisions: OK ${job.key} — ${checked.items.length} point(s) from ${src.kind}${checked.dropped.length ? ` · dropped ${checked.dropped.length} (${checked.dropped.map((d) => d.why).join(", ")})` : ""}`);
    } catch (e: any) {
      const msg = String(e?.message || e).slice(0, 200);
      state.pages[job.key] = { sig, status: "failed", at: now().toISOString(), attempts, reason: msg, ...mark };
      report.failed++;
      log(`bill-provisions: ${attempts >= MAX_ATTEMPTS ? "GAVE UP" : "RETRY LATER"} ${job.key} — ${msg} (attempt ${attempts})`);
    }
  }

  // Section maps for pages whose plain-language section is already current.
  // No model call: the map is read from the stored bill text (or the summary).
  let mapsDone = 0;
  for (const m of mapQueue) {
    if (mapsDone >= maxMaps || clock() - started > budget) { report.mapPending++; continue; }
    const prev = state.pages[m.key];
    const rec: any = await deps.store.get(m.key, { type: "json" });
    if (!rec || rec.status !== "ok" || rec.v !== PROVISIONS_VERSION) { if (prev) { prev.mapSig = prev.mapSig || "none"; } continue; }
    mapsDone++;
    const map = await mapFor(m.inp, null);
    if (!map) {
      prev.mapSig = "none";
      report.mapSkipped++;
      if (mapSkippedLogged < 20) { mapSkippedLogged++; log("bill-provisions: MAP SKIPPED " + m.key + " — no section map could be built (no stored bill text or summary to map)"); }
      continue;
    }
    const had: any = rec.sections;
    if (!had || had.sig !== map.sig) {
      rec.sections = map;
      await deps.store.setJSON(m.key, rec);
      report.mapped++;
      if (map.basis === "bill_text") report.mappedFromText++;
    }
    prev.mapSig = map.sig;
    prev.mapBasis = map.basis;
  }

  for (const w of wanted) {
    const e = state.pages[w.key];
    if (!e) continue;
    if (e.status === "ok") report.withSection++;
    else if (e.status === "unavailable") { report.unavailable++; report.reasons[e.reason || "?"] = (report.reasons[e.reason || "?"] || 0) + 1; }
    else if (e.status === "failed" && (e.attempts || 0) >= MAX_ATTEMPTS && classOf(w) !== "dead_committee") report.gaveUp++;
  }
  report.current = report.withSection;
  state.lastRun = { at: now().toISOString(), ms: clock() - started, ...report };
  return { report, state };
}

export function provisionsSummaryLine(r: ProvisionsReport): string {
  const reasons = Object.entries(r.reasons).map(([k, n]) => `${n}× ${k}`).join("; ");
  return `bill-provisions: run — pages ${r.pages} (hand-built skipped ${r.handBuilt}, died in committee skipped ${r.skippedDeadCommittee ?? 0}) · with a section ${r.withSection} · new ${r.generated} · failed ${r.failed} · still queued ${r.pending}${r.budgetHit ? " (budget reached)" : ""} · section maps ${r.mapped ?? 0} (${r.mappedFromText ?? 0} from bill text) · gave up ${r.gaveUp ?? 0} · maps skipped ${r.mapSkipped ?? 0}${r.mapPending ? " · maps pending " + r.mapPending : ""} · no source ${r.unavailable}${reasons ? ` [${reasons}]` : ""}`;
}

export type { ProvisionsRecord, SourceKind };
