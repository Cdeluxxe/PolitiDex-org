// Read-only data and rendering for GET /api/admin/attention-report.
import fs from "node:fs";
import vm from "node:vm";
import path, { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export type Page = { limit: number; offset: number };
const rowsOf = (res: any): any[] => Array.isArray(res) ? res : res?.rows ?? [];

function parsed(v: any, fallback: any = null) {
  if (typeof v === "string") { try { return JSON.parse(v); } catch { return fallback; } }
  return v ?? fallback;
}

export async function withTimeout<T>(label: string, fn: () => Promise<T> | T, ms: number): Promise<T> {
  let timer: any;
  try {
    return await Promise.race([
      Promise.resolve().then(fn),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms} ms`)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function errorText(e: any): string {
  let s = String(e?.cause?.message || e?.message || e || "unknown error").replace(/\s+/g, " ").slice(0, 500);
  for (const [k, v] of Object.entries(process.env)) {
    if (v && v.length >= 8 && /TOKEN|SECRET|PASSWORD|PRIVATE|API_KEY|_KEY$|DATABASE_URL/i.test(k)) s = s.split(v).join("[redacted]");
  }
  return s;
}

let dashboardCache: any = null;
export function loadDashboard(): any {
  if (dashboardCache) return dashboardCache;
  const bases: string[] = [];
  try { bases.push(fileURLToPath(new URL("../../", import.meta.url)), fileURLToPath(new URL("../", import.meta.url))); } catch {}
  for (const start of [process.env.LAMBDA_TASK_ROOT, process.cwd()]) {
    if (!start) continue;
    let d = path.resolve(start);
    for (let i = 0; i < 7; i++) { bases.push(d); const up = dirname(d); if (up === d) break; d = up; }
  }
  const files = ["admin-engines.js", "admin-alerts.js"];
  const base = bases.find((b) => files.every((f) => fs.existsSync(join(b, f))));
  if (!base) throw new Error("dashboard alert files not found");
  const win: any = { console };
  win.window = win;
  const ctx = vm.createContext(win);
  for (const f of files) vm.runInContext(fs.readFileSync(join(base, f), "utf8"), ctx, { filename: f, timeout: 1000 });
  dashboardCache = win;
  return win;
}

const card = (x: any) => ({
  kind: x?.kind ?? null,
  quote: x?.quote || null,
  direction: x?.stance ?? x?.direction ?? null,
  source_title: x?.sourceLabel || null,
  source_url: x?.sourceUrl || null,
  source_date: x?.date || null,
});

export async function readPipelineQueue(db: any, page: Page): Promise<any> {
  const { sql } = await import("drizzle-orm");
  const { intakeCounts } = await import("./pipeline-two-db.mjs");
  const { loadSupportingCandidates, selectSupporting, effectiveAdminRows } = await import("./pipeline-two-supporting.mjs");
  const { legacyCuratedConflicts } = await import("./pipeline-two-conflicts.mjs");

  const [rawCounts, candidates, queue] = await Promise.all([
    intakeCounts(db),
    loadSupportingCandidates(db),
    db.execute(sql`
      SELECT id, decision, review_status
      FROM pdx_pipeline_two_intake
      WHERE pipeline_label = 'pipeline_two'
        AND ((decision = 'review' AND review_status = 'pending')
          OR (decision = 'attached' AND review_status <> 'rejected'))
      ORDER BY id DESC`),
  ]);
  const selected = selectSupporting(candidates);
  const pending = effectiveAdminRows(rowsOf(queue), selected)
    .filter((r: any) => r.decision === "review" && r.review_status === "pending");

  const counts: any[] = rawCounts.map((c: any) => ({ ...c, n: Number(c.n) }));
  const effective = effectiveAdminRows(candidates, selected);
  candidates.forEach((c: any, i: number) => {
    const e: any = effective[i];
    if (e.decision === c.decision) return;
    for (const [from, delta] of [[c, -1], [e, 1]] as const) {
      let found = counts.find((x) => x.decision === from.decision && x.review_status === from.review_status && x.source_lane === from.source_lane);
      if (!found) {
        found = { decision: from.decision, review_status: from.review_status, source_lane: from.source_lane, n: 0 };
        counts.push(found);
      }
      found.n += delta;
    }
  });
  const kept = counts.filter((c) => c.n > 0);
  const byStatus: Record<string, number> = {};
  const byReviewStatus: Record<string, number> = {};
  const byLane: Record<string, number> = {};
  for (const c of kept) {
    byStatus[c.decision] = (byStatus[c.decision] || 0) + c.n;
    byReviewStatus[c.review_status] = (byReviewStatus[c.review_status] || 0) + c.n;
    byLane[c.source_lane] = (byLane[c.source_lane] || 0) + c.n;
  }

  const ids = pending.slice(page.offset, page.offset + page.limit).map((r: any) => Number(r.id));
  let rows: any[] = [];
  if (ids.length) {
    rows = rowsOf(await db.execute(sql`
      SELECT i.id, i.politician_id, i.issue_key, i.stance, i.source_lane, i.title, i.source_label,
             i.source_url, i.source_date, i.quote, i.reasons, i.decision, i.review_status, i.conflict,
             s.stance AS existing_stance, s.quote AS existing_quote, s.status AS existing_status,
             s.source_url AS existing_url, s.source_label AS existing_label
      FROM pdx_pipeline_two_intake i
      LEFT JOIN pdx_stated_positions s ON s.politician_id = i.politician_id AND s.issue_key = i.issue_key
      WHERE i.pipeline_label = 'pipeline_two'
        AND i.id IN (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})
      ORDER BY i.id DESC`));
  }
  const reasonsById = new Map(pending.map((r: any) => [Number(r.id), r]));
  const items = rows.map((original: any) => {
    // Preserve the dashboard's read-time classification.
    const stored = { ...original, reasons: parsed(original.reasons, []) };
    const r: any = reasonsById.has(Number(original.id)) ? effectiveAdminRows([stored], selected)[0] : stored;
    const conflict = parsed(r.conflict) || legacyCuratedConflicts(r);
    const conflicting: any[] = Array.isArray(conflict?.existing) ? conflict.existing.map(card) : [];
    const live = r.existing_status === "active" ? card({
      kind: "pipeline", quote: r.existing_quote, stance: r.existing_stance,
      sourceUrl: r.existing_url, sourceLabel: r.existing_label,
    }) : null;
    if (live && live.direction && r.stance && live.direction !== r.stance &&
        !conflicting.some((x) => x.direction === live.direction && x.quote === live.quote)) conflicting.push(live);
    const reasons = Array.isArray(r.reasons) ? r.reasons : [];
    return {
      id: Number(r.id),
      politician_id: r.politician_id,
      issue_key: r.issue_key,
      direction: r.stance ?? null,
      lane: r.source_lane,
      source_title: r.title || r.source_label || null,
      source_url: r.source_url || null,
      source_date: r.source_date || null,
      quote: r.quote ?? "",
      reasons,
      conflicting_cards: conflicting,
      existing_card: live && !conflicting.some((x) => x.direction === live.direction && x.quote === live.quote) ? live : null,
    };
  });
  const next = page.offset + ids.length;
  return {
    counts: kept,
    by_status: byStatus,
    by_review_status: byReviewStatus,
    by_lane: byLane,
    pending_total: pending.length,
    limit: page.limit,
    offset: page.offset,
    returned: items.length,
    next_offset: next < pending.length ? next : null,
    items,
  };
}

export function defaultSources(summaryCache?: () => any) {
  let suggestionDoc: Promise<any> | null = null;
  const suggestionsDoc = () => {
    if (!suggestionDoc) suggestionDoc = (async () => {
      const { getStore } = await import("@netlify/blobs");
      const { SUGGESTIONS_KEY, SUGGESTIONS_STORE_NAME } = await import("./raw-ingest-suggestions.mjs");
      return parsed(await getStore(SUGGESTIONS_STORE_NAME).get(SUGGESTIONS_KEY, { type: "json" }));
    })();
    return suggestionDoc;
  };
  return {
    summary: async (timeoutMs: number) => {
      const { readOnlySystemSummary } = await import("../functions/system-summary-admin.mts");
      return readOnlySystemSummary(Math.max(1, timeoutMs - Math.min(500, Math.floor(timeoutMs / 10))), summaryCache ? { cache: summaryCache() } : {});
    },
    health: async () => {
      const { healthSection } = await import("./vr-health-run.js");
      const health = await healthSection({ write: false });
      if ((health as any)?.error) throw new Error((health as any).error);
      return health;
    },
    engines: async () => {
      const { loadSwitchDoc, openSwitchStore } = await import("./runtime-switches.mjs");
      const { dashboardBody } = await import("../functions/engines-admin.mts");
      const cur = await loadSwitchDoc(await openSwitchStore());
      if (!cur.ok) throw new Error(cur.error || "engine switches unavailable");
      const body = dashboardBody(cur.doc, process.env, new Date());
      return { checked_at: body.checked_at, switches: body.switches, engines: body.engines };
    },
    votes: async () => {
      const { getStore } = await import("@netlify/blobs");
      const { STATE_STORE_NAME, STATE_KEY, normaliseState } = await import("./vote-actions-core.js");
      const state = normaliseState(await getStore(STATE_STORE_NAME).get(STATE_KEY, { type: "json" }) as any);
      return { lastRun: state.lastRun };
    },
    floor: async () => {
      const { crecLatestPull } = await import("./crec-floor-db.js");
      const { pullCheck, scoringState } = await import("../functions/crec-floor-admin.mts");
      const [pull, sc, check] = await Promise.all([crecLatestPull(), scoringState(), pullCheck()]);
      return { ...pull, scoring: sc.scoring, check };
    },
    suggestions: async () => {
      const { visibleEntries, MAX_ENTRIES } = await import("./raw-ingest-suggestions.mjs");
      const { PERSON_SURNAMES } = await import("./stance-person-names.mjs");
      const doc: any = await suggestionsDoc();
      const entries: any[] = visibleEntries(doc, { limit: MAX_ENTRIES, surnames: PERSON_SURNAMES } as any);
      const byType: Record<string, number> = { url: 0, score: 0, key: 0, fail: 0 };
      for (const e of entries) byType[e.type] = (byType[e.type] || 0) + 1;
      const { createHash } = await import("node:crypto");
      const failing = entries.filter((e) => e.type === "fail").map((e) => {
        const d = e.details || {};
        return {
          id: e.id || d.id || d.url || "fail-" + createHash("sha256").update(JSON.stringify(e)).digest("hex").slice(0, 12),
          reason: d.last_error || d.reason || d.error || "unknown error",
          url: d.url || null,
          consecutive_failures: d.consecutive_failures ?? null,
          at: e.ts,
        };
      });
      return { total: entries.length, updated_at: doc?.updated_at ?? null, by_type: byType, failing_count: failing.length, failing };
    },
    campaign: async () => {
      const { normaliseDoc } = await import("./raw-ingest-suggestions.mjs");
      const { campaignPagesHealth } = await import("./campaign-pages-health.mjs");
      const runs = normaliseDoc(await suggestionsDoc()).campaign_pages_runs;
      return { health: campaignPagesHealth(runs, { now: new Date() }) };
    },
    compass: async () => {
      const { listDemandGaps } = await import("./compass-demand-gaps.mjs");
      const d: any = await listDemandGaps({ limit: 1 });
      if (!d.available) throw new Error(d.error || "Compass demand gaps unavailable");
      return {
        total_gaps: d.totalGaps,
        total_demand: d.totalDemand,
        by_kind: d.byKind,
        by_branch: (d.byBranch || []).map((b: any) => ({ branch: b.branch_id, label: b.label, gaps: b.gaps, demand: b.demand })),
      };
    },
    pipeline: async (_timeoutMs: number, page: Page) => {
      const { db } = await import("../../db/index.js");
      return readPipelineQueue(db, page);
    },
  };
}

function pick(obj: any, keys: string[]) {
  if (!obj || typeof obj !== "object") return obj ?? null;
  const out: Record<string, any> = {};
  for (const k of keys) if (obj[k] !== undefined) out[k] = obj[k];
  return out;
}

export async function buildAttentionReport(page: Page, deps: { sources?: Record<string, any>; timeoutMs?: number; now?: () => Date; summaryCache?: () => any } = {}) {
  const timeoutMs = deps.timeoutMs ?? 7000;
  const sources: Record<string, any> = { ...defaultSources(deps.summaryCache), ...(deps.sources || {}) };
  const names = Object.keys(sources);
  const data: Record<string, any> = {};
  const errors: { source: string; error: string }[] = [];
  const status: Record<string, any> = {};

  await Promise.all(names.map(async (name) => {
    const started = Date.now();
    try {
      data[name] = await withTimeout(name, () => sources[name](timeoutMs, page), timeoutMs);
      status[name] = { ok: true, ms: Date.now() - started };
    } catch (e) {
      data[name] = null;
      const error = errorText(e);
      errors.push({ source: name, error });
      status[name] = { ok: false, error, ms: Date.now() - started };
    }
  }));
  for (const note of data.summary?.notes || []) errors.push({ source: "summary", error: errorText(note) });
  errors.sort((a, b) => names.indexOf(a.source) - names.indexOf(b.source));

  const err = (name: string) => status[name] && !status[name].ok ? status[name].error : null;
  const engineData = {
    summary: data.summary,
    voteActions: data.votes,
    voteActionsError: err("votes"),
    vrHealth: data.health ? { health: data.health } : null,
    vrHealthError: err("health"),
    crec: data.floor,
    crecError: err("floor"),
    engines: data.engines,
    enginesError: err("engines"),
  };
  let cards: any[] = [];
  let alerts: any[] = [];
  try {
    const dash = loadDashboard();
    cards = dash.pdxEngines.cards(engineData, (deps.now ? deps.now() : new Date()).getTime());
    alerts = dash.pdxAdminAlerts.collect({
      engines: engineData,
      health: data.health,
      summaryError: err("summary"),
      healthError: err("health"),
      campaign: data.campaign,
      campaignError: !!err("campaign"),
      floorError: !!err("floor"),
    });
  } catch (e) {
    errors.push({ source: "alerts", error: errorText(e) });
  }

  const s = data.summary;
  const h = data.health;
  const parity = h?.parity ?? null;
  const report = {
    ok: true,
    read_only: true,
    partial: errors.length > 0,
    generated_at: (deps.now ? deps.now() : new Date()).toISOString(),
    alerts: alerts.map((a) => pick(a, ["tone", "title", "why", "target", "key"])),
    engines: cards.map((c) => pick(c, ["key", "label", "tone", "status", "last_run_at", "next_run_at", "acked", "notes", "moneyProblems"])),
    health: h ? pick(h, ["checkedAt", "ok", "errorCount", "warningCount", "failures", "lastSuccessfulRuns", "recentFailures"]) : null,
    system_summary: s ? {
      roster: s.roster,
      locker: s.locker,
      stances: s.stances,
      quality: pick(s.quality, ["pct_with_stance", "pct_with_formal_record", "pct_with_locker", "stale"]),
      campaign_pages: pick(s.campaign_pages, ["pages_pulled_24h", "locker_written_24h", "last_run_at", "last_run_result"]),
      floor_remarks: s.floor_remarks,
      floor_remarks_totals: s.floor_remarks_totals,
      promotion_enabled: s.promotion_enabled,
    } : null,
    campaign_pages: data.campaign?.health ?? null,
    official_records: parity ? {
      ...pick(parity, ["kind", "runId", "ranAt", "finishedAt", "checked", "matched", "mismatched", "missing", "failed", "stoppedEarly", "errors"]),
      problems: (Array.isArray(parity.results) ? parity.results : []).filter((r: any) => r && r.status !== "match")
        .map((r: any) => pick(r, ["kind", "item", "status", "mismatches", "note"])),
    } : null,
    generator_suggestions: data.suggestions,
    compass_demand_gaps: data.compass,
    pipeline_two: data.pipeline,
    sources: status,
    errors,
  };
  return JSON.parse(JSON.stringify(report));
}

const line = (v: any): string => {
  if (v == null || v === "") return "—";
  return (typeof v === "object" ? JSON.stringify(v) : String(v)).replace(/\r?\n/g, " ");
};
const countsText = (o: any) => o && Object.keys(o).length
  ? Object.entries(o).map(([k, v]) => `${line(k)}: ${line(v)}`).join(", ")
  : "none";
const quote = (v: any) => String(v ?? "").split(/\r?\n/).map((l) => "> " + l).join("\n");

export function renderMarkdown(r: any): string {
  const out: string[] = [];
  const add = (...ls: string[]) => out.push(...ls);
  const failed = (name: string) => r.sources?.[name] && !r.sources[name].ok;
  const unavailable = (name: string) => add(`Error: ${line(r.sources[name].error)}`);

  add("# PolitiDex admin attention report", "", `Generated: ${r.generated_at} (read-only)`, "");
  if (r.errors.length) {
    add("## Source errors", "");
    for (const e of r.errors) add(`- Error — ${line(e.source)}: ${line(e.error)}`);
    add("");
  }

  add(`## Needs attention (${r.alerts.length})`, "");
  if (!r.alerts.length) add("No dashboard alerts.", "");
  else {
    for (const a of r.alerts) add(`- **[${a.tone}] ${line(a.title)}** — ${line(a.why)}`);
    add("");
  }

  add("## Engine status and health", "");
  for (const c of r.engines) {
    add(`- ${line(c.label)} (${line(c.key)}): **${line(c.tone)}**${c.acked ? " (acknowledged)" : ""} — ${line(c.status)} Last run: ${line(c.last_run_at)}.`);
  }
  if (!r.engines.length) add("Engine status unavailable.");
  if (failed("health")) unavailable("health");
  else if (r.health) {
    const failures = (r.health.failures || []).filter((f: any) => f && !f.resolved);
    add("", `Health checked: ${line(r.health.checkedAt)}. Current failures: ${failures.length}.`);
    for (const f of failures) add(`- ${line(f.id || f.job)} [${line(f.severity)}]: ${line(f.message)}`);
  }
  if (r.campaign_pages) {
    add("", `Official and campaign pages: ${line(r.campaign_pages.tone)} — ${line(r.campaign_pages.label)}${r.campaign_pages.reasons?.length ? " (" + line(r.campaign_pages.reasons.join("; ")) + ")" : ""}.`);
  } else if (failed("campaign")) unavailable("campaign");
  add("");

  add("## System summary", "");
  if (failed("summary")) unavailable("summary");
  else if (r.system_summary) {
    const s = r.system_summary;
    add(`- Politicians: ${line(s.roster?.total)}; with a stance: ${line(s.roster?.with_stance)} (${line(s.quality?.pct_with_stance)}%); with a formal record: ${line(s.roster?.with_formal_record)}; with Evidence Locker evidence: ${line(s.roster?.with_locker)}.`);
    add(`- Stances: ${line(s.stances?.pairs)}; promoted in the last 24 hours: ${line(s.stances?.promoted_24h)}.`);
    add(`- Evidence Locker items: ${line(s.locker?.total)}; counted: ${line(s.locker?.counted_at)}.`);
    add(`- Floor remarks: ${line(s.floor_remarks_totals?.remarks)}; latest scoring pass: ${line(s.floor_remarks?.last_pass_at)}.`);
    add(`- Stance publishing enabled: ${s.promotion_enabled == null ? "—" : s.promotion_enabled ? "yes" : "no"}.`);
    for (const x of s.quality?.stale || []) add(`- Stale: ${line(x)}`);
  }
  add("");

  add("## Official-records verification", "");
  if (failed("health")) unavailable("health");
  else if (!r.official_records) add("No official-records comparison recorded.");
  else {
    const p = r.official_records;
    add(`- Last check: ${line(p.finishedAt || p.ranAt)}.`);
    add(`- Checked: ${line(p.checked)}; matched: ${line(p.matched)}; mismatched: ${line(p.mismatched)}; missing: ${line(p.missing)}; failed: ${line(p.failed)}; stopped early: ${p.stoppedEarly ? "yes" : "no"}.`);
    for (const e of p.errors || []) add(`- Error: ${line(e)}`);
    for (const x of p.problems || []) add(`- ${line(x.item)}: ${line(x.status)}${x.note ? " — " + line(x.note) : ""}${x.mismatches?.length ? " — " + line(x.mismatches) : ""}`);
  }
  add("");

  add("## Generator Suggestions", "");
  if (failed("suggestions")) unavailable("suggestions");
  else if (r.generator_suggestions) {
    const g = r.generator_suggestions;
    add(`Total: ${g.total}. Failing: ${g.failing_count}. By type: ${countsText(g.by_type)}. Updated: ${line(g.updated_at)}.`);
    if (g.failing.length) add("");
    for (const f of g.failing) add(`- ${line(f.id)} — ${line(f.reason)}`);
  }
  add("");

  add("## Compass demand gaps", "");
  if (failed("compass")) unavailable("compass");
  else if (r.compass_demand_gaps) {
    const c = r.compass_demand_gaps;
    add(`- Gaps: ${line(c.total_gaps)}; visitor asks: ${line(c.total_demand)}.`);
    add(`- Asks by kind: ${countsText(c.by_kind)}.`);
    add(`- By branch: ${c.by_branch?.length ? c.by_branch.map((b: any) => `${line(b.label || b.branch)}: ${line(b.gaps)} gaps, ${line(b.demand)} asks`).join("; ") : "none"}.`);
  }
  add("");

  add("## Pipeline Two review queue", "");
  if (failed("pipeline")) unavailable("pipeline");
  else if (r.pipeline_two) {
    const q = r.pipeline_two;
    add(`Pending: ${q.pending_total}. Showing ${q.returned} items from offset ${q.offset} (limit ${q.limit}).`);
    if (q.next_offset != null) add(`More items: request the report with ` + `\`offset=${q.next_offset}&limit=${q.limit}\`` + `.`);
    add("", `- By status: ${countsText(q.by_status)}`, `- By review status: ${countsText(q.by_review_status)}`, `- By lane: ${countsText(q.by_lane)}`);
    for (const c of q.counts) add(`- ${line(c.decision)} / ${line(c.review_status)} / ${line(c.source_lane)}: ${line(c.n)}`);
    add("");
    for (const it of q.items) {
      add(`### Item ${line(it.id)} — ${line(it.politician_id)} · ${line(it.issue_key)} · ${line(it.direction)}`, "");
      add(`- Lane: ${line(it.lane)}`);
      add(`- Source: ${line(it.source_title)} — ${line(it.source_url)} — ${line(it.source_date)}`);
      add(`- Reason held: ${it.reasons.length ? line(it.reasons.join("; ")) : "—"}`, "");
      add(quote(it.quote), "");
      for (const c of it.conflicting_cards) {
        add(`Existing conflicting card (${line(c.direction)}):`, "", quote(c.quote || "(no verbatim quote recorded)"), "");
      }
      if (it.existing_card) add(`Existing card (${line(it.existing_card.direction)}):`, "", quote(it.existing_card.quote || "(no verbatim quote recorded)"), "");
    }
  }
  return out.join("\n").trimEnd() + "\n";
}
