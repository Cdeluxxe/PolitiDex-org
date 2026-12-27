// GET /exec/<slug> — PUBLIC. One executive action's page: an executive order,
// memorandum, proclamation, directive, signed law or veto.
//
// netlify.toml rewrites /exec/* here. Server-rendered into exec.html (the bill
// file's own shell and styles) from db/exec-action-seed.json, the curated
// Executive Enactment Record, bundled with the function. Live database rows for
// executive-chamber measures are merged in when the database answers, and the
// Federal Register full text is added section by section when the document has a
// Federal Register number and the API answers in time. Any failure of either
// falls back to the seeded record. An unknown slug gets the honest empty with 404.
import type { Config } from "@netlify/functions";
import fs from "node:fs";
import path from "node:path";
import seed from "../../db/exec-action-seed.json" with { type: "json" };
import shareIndex from "../../db/share-index.json" with { type: "json" };
import shareStances from "../../db/share-stances.json" with { type: "json" };
import { buildExecIndex, resolveExecAction, renderExecPage, execSlugFromPath } from "../lib/exec-action-page.mjs";
import { normalizeExecSlug } from "../lib/exec-action-slug.mjs";
import { fetchExecActionText } from "../lib/exec-action-text.mjs";
import { publicCdnHeaders, CDN_COMMITTEE } from "../lib/public-cdn-cache.mjs";

let shellCache: string | null = null;
function readShell(): string | null {
  if (shellCache) return shellCache;
  const starts = [process.env.LAMBDA_TASK_ROOT, process.cwd()].filter(Boolean) as string[];
  for (const s of starts) {
    let d = s;
    for (let i = 0; i < 7; i++) {
      const f = path.join(d, "exec.html");
      if (fs.existsSync(f)) { shellCache = fs.readFileSync(f, "utf8"); return shellCache; }
      const up = path.dirname(d);
      if (up === d) break;
      d = up;
    }
  }
  return null;
}

const FALLBACK_SHELL = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>Executive action · PolitiDex</title><link rel="canonical" href="https://politidex.fyi/" /><meta name="description" content="An executive action on PolitiDex." /><meta property="og:title" content="Executive action · PolitiDex" /><meta property="og:description" content="An executive action on PolitiDex." /><meta property="og:url" content="https://politidex.fyi/" /><meta name="twitter:title" content="Executive action · PolitiDex" /><meta name="twitter:description" content="An executive action on PolitiDex." /><style>body{margin:0;background:#070b16;color:#e7eefb;font-family:system-ui,sans-serif}main{max-width:860px;margin:0 auto;padding:28px 20px}a{color:#9fdbff}</style></head><body><!--pdx:exec-doc--><!--/pdx:exec-doc--></body></html>`;

const seedIndex = buildExecIndex(seed as any);

// Live database rows, merged only for documents the seed does not already hold.
// Fail-open: any error returns [] and the page is built from the seed alone.
let dbCache: { at: number; rows: any[] } | null = null;
async function loadDbActions(): Promise<any[]> {
  if (dbCache && Date.now() - dbCache.at < 10 * 60 * 1000) return dbCache.rows;
  let rows: any[] = [];
  try {
    const { db } = await import("../../db/index.js");
    const { sql } = await import("drizzle-orm");
    const q: any = await Promise.race([
      (db as any).execute(sql`
        SELECT m.id, m.measure_type, m.congress, m.number, m.title, m.summary, m.source_url, m.source_label,
               m.external_ids, p.politician_id, p.action_type, p.acted_at
        FROM vr_measures m
        JOIN vr_positions p ON p.measure_id = m.id
        WHERE (m.chamber = 'executive' OR p.action_type IN ('signed', 'vetoed', 'issued'))
          AND p.action_type IN ('signed', 'vetoed', 'issued')
        LIMIT 2000`),
      new Promise((_, rej) => setTimeout(() => rej(new Error("db timeout")), 2500)),
    ]);
    const list: any[] = Array.isArray(q) ? q : (q && q.rows) || [];
    const ids = list.map((r) => Number(r.id)).filter((n) => Number.isFinite(n));
    let issuesBy: Record<string, any[]> = {};
    if (ids.length) {
      const qi: any = await (db as any).execute(sql`SELECT measure_id, issue_key, is_primary, weight, support_meaning, rationale FROM vr_measure_issues WHERE measure_id IN (${sql.join(ids.map((n) => sql`${n}`), sql`, `)})`);
      for (const r of (Array.isArray(qi) ? qi : (qi && qi.rows) || [])) {
        (issuesBy[String(r.measure_id)] ||= []).push(r);
      }
    }
    rows = list.map((r) => {
      const ext = r.external_ids && typeof r.external_ids === "object" ? r.external_ids : {};
      const at = String(r.action_type || "");
      const cls = at === "vetoed" ? "vetoed_law" : at === "signed" ? "signed_law" : (r.measure_type === "executive_order" ? "executive_order" : "directive");
      const acted = r.acted_at ? new Date(r.acted_at).toISOString().slice(0, 10) : "";
      return {
        pid: String(r.politician_id || ""),
        action: {
          actionClass: cls,
          documentId: String(r.number || ""),
          title: String(r.title || ""),
          actedAt: acted,
          term: ext.term || "",
          congress: r.congress || undefined,
          frDocumentNumber: ext.frDocumentNumber || ext.fr_document_number || undefined,
          sourceUrl: r.source_url || "",
          sourceLabel: r.source_label || "Official source",
          issues: (issuesBy[String(r.id)] || []).map((m) => ({
            issueKey: m.issue_key,
            direction: m.support_meaning === "yea_opposes" ? "opposes" : "advances",
            isPrimary: !!m.is_primary,
            weight: m.weight,
            plain: "",
            rationale: m.rationale || "",
          })),
          status: [],
          _dbSummary: r.summary || "",
        },
      };
    }).filter((e) => e.pid && e.action.documentId);
  } catch (e: any) {
    console.log(`exec-action-page: database not read — ${e?.message || e}`);
    rows = [];
  }
  dbCache = { at: Date.now(), rows };
  return rows;
}

const html = (status: number, body: string, cache: string) =>
  new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8", ...publicCdnHeaders({ status, body, cacheControl: cache, cdn: CDN_COMMITTEE }) } });

export default async (req: Request): Promise<Response> => {
  try {
    const { limitPublicRead } = await import("../lib/rate-limit.js");
    const limited = await limitPublicRead(req);
    if (limited) return limited;
  } catch (e: any) {
    console.log(`exec-action-page: rate limit unavailable — ${e?.message || e}`);
  }
  const url = new URL(req.url);
  const raw = execSlugFromPath(url.pathname);
  const slug = normalizeExecSlug(raw == null ? url.searchParams.get("slug") || "" : raw);
  const shell = readShell() || FALLBACK_SHELL;
  let action = resolveExecAction(seedIndex, slug);
  if (!action && slug) {
    const extra = await loadDbActions();
    if (extra.length) action = resolveExecAction(buildExecIndex(seed as any, extra), slug);
  }
  if (!action) return html(404, renderExecPage(shell, null, { slug }), "public, max-age=300");
  let fr: any = null;
  if (action.frDocumentNumber && url.searchParams.get("text") !== "0") {
    fr = await fetchExecActionText(action.frDocumentNumber, { timeoutMs: 3000 });
  }
  const people = (shareIndex as any).people || {};
  const person = people[action.pid] || {};
  const body = renderExecPage(shell, action, {
    fr,
    issues: (shareIndex as any).issues || {},
    stances: (shareStances as any).stances || {},
    personName: person.n || action.pid,
  });
  return html(200, body, "public, max-age=600");
};

export const config: Config = {
  path: ["/api/exec-action-page", "/api/exec-action-page/*"],
  method: ["GET"],
};
