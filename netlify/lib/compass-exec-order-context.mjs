// ─────────────────────────────────────────────────────────────────────────────
// Compass — Executive Order context (Colt, Dec 27 2026)
// ─────────────────────────────────────────────────────────────────────────────
// When a visitor is on an /exec/<slug> page (for example /exec/eo-13813) or asks
// directly about a specific executive order ("I am on executive order 13813 and
// I want to know how exactly did this help lower medical costs for Americans"),
// Compass must answer THAT question from the order itself. Before this module
// the canned Sunlight Governance solution turn matched "how … medical costs"
// and answered with a generic Sunlight pitch instead.
//
// Source of the record: db/exec-action-seed.json (the same curated record the
// /exec pages render), plus the order's Federal Register full text sections
// when they can be fetched quickly. Nothing here is invented: if an order is
// not on file, the prompt says so and tells Compass to say so.

import { execActionSlug } from "./exec-action-slug.mjs";

let seedCache = null;

export async function loadExecSeedActions(deps = {}) {
  if (deps && typeof deps.loadExecActions === "function") {
    try {
      const v = await deps.loadExecActions();
      if (v) return flattenActions(v);
    } catch {}
  }
  if (seedCache) return seedCache;
  try {
    const mod = await import("../../db/exec-action-seed.json", { with: { type: "json" } });
    seedCache = flattenActions(mod.default || mod);
  } catch {
    seedCache = [];
  }
  return seedCache;
}

function flattenActions(seed) {
  if (!seed) return [];
  if (Array.isArray(seed)) return seed;
  const a = seed.actions;
  if (Array.isArray(a)) return a;
  if (a && typeof a === "object") {
    const out = [];
    for (const k of Object.keys(a)) if (Array.isArray(a[k])) for (const r of a[k]) out.push({ pid: k, ...r });
    return out;
  }
  return [];
}

const EO_TEXT_RE = /\b(?:executive\s+orders?|exec\.?\s+orders?|e\.?\s?o\.?)\s*(?:no\.?\s*|number\s*|#\s*)?(\d{4,5})\b/i;
const EO_PATH_RE = /\/exec\/(eo-\d{4,5})(?:[\/?#]|$)/i;
const EXEC_PATH_RE = /\/exec\/([a-z0-9][a-z0-9._-]{1,120})(?:[\/?#]|$)/i;

/** Executive order number named in the visitor's message, or null. */
export function execOrderNumberInText(text) {
  const m = EO_TEXT_RE.exec(String(text || ""));
  return m ? Number(m[1]) : null;
}

/** Slug of the executive action page in a path ("/exec/eo-13813" -> "eo-13813"), or null. */
export function execSlugInPath(path) {
  const m = EXEC_PATH_RE.exec(String(path || ""));
  if (!m) return null;
  const slug = m[1].toLowerCase();
  return slug === "index" ? null : slug;
}

function findByEoNumber(actions, n) {
  return actions.find((a) => Number(a.executiveOrderNumber) === Number(n) ||
    new RegExp("^Executive Order\\s+" + n + "\\b", "i").test(String(a.documentId || ""))) || null;
}

function findBySlug(actions, slug) {
  const s = String(slug || "").toLowerCase();
  if (!s) return null;
  const eo = /^eo-(\d+)$/.exec(s);
  if (eo) return findByEoNumber(actions, Number(eo[1]));
  return actions.find((a) => {
    try { return execActionSlug(a) === s; } catch { return false; }
  }) || null;
}

/**
 * Decide which executive action (if any) the turn is about.
 * Returns { action|null, slug, eoNumber, source: "message"|"page", onExecPage } or null.
 */
export function resolveExecOrderForTurn(text, path, actions) {
  const list = Array.isArray(actions) ? actions : [];
  const n = execOrderNumberInText(text);
  const pageSlug = execSlugInPath(path);
  if (n) {
    return { action: findByEoNumber(list, n), slug: "eo-" + n, eoNumber: n, source: "message", onExecPage: Boolean(pageSlug) };
  }
  if (pageSlug) {
    const eo = EO_PATH_RE.exec(String(path || ""));
    return { action: findBySlug(list, pageSlug), slug: pageSlug, eoNumber: eo ? Number(eo[1]) : null, source: "page", onExecPage: true };
  }
  return null;
}

/**
 * True when the canned Sunlight Governance solution answer must step aside so
 * the visitor's executive-order question reaches the grounded Compass brain.
 * A visitor who names Sunlight Governance still gets the Sunlight answer.
 */
export function shouldSkipSunlightForExecOrder(text, path) {
  if (/\bsunlight\b/i.test(String(text || ""))) return false;
  return Boolean(execOrderNumberInText(text) || execSlugInPath(path));
}

function latestStatus(a) {
  const st = Array.isArray(a && a.status) ? a.status.filter(Boolean) : [];
  if (!st.length) return null;
  return st.slice().sort((x, y) => String(x.effectiveAt || "").localeCompare(String(y.effectiveAt || "")))[st.length - 1];
}

const STATUS_WORDS = {
  in_force: "in force",
  rescinded: "rescinded (revoked)",
  revoked: "revoked",
  superseded: "superseded",
  superseded_in_part: "superseded in part",
  amended: "amended",
  expired: "expired",
  enjoined: "blocked by a court",
};

function clip(s, n) {
  const t = String(s || "").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t;
}

/** Plain-text standing line from the record's status history. */
export function execStandingLine(a) {
  const last = latestStatus(a);
  if (!last) return "Standing not recorded.";
  const word = STATUS_WORDS[last.status] || String(last.status || "").replace(/_/g, " ");
  const parts = [word];
  if (last.effectiveAt) parts.push("as of " + last.effectiveAt);
  if (last.authority) parts.push("by " + clip(last.authority, 160));
  return parts.join(", ") + ".";
}

/** System-prompt lines grounding Compass in one executive action. */
export function execOrderPromptLines(resolved, frText = null) {
  if (!resolved) return [];
  const a = resolved.action;
  const label = resolved.eoNumber ? "Executive Order " + resolved.eoNumber : (a && a.documentId) || resolved.slug;
  const lines = [
    "",
    "EXECUTIVE ORDER CONTEXT — ANSWER THE VISITOR'S QUESTION ABOUT THIS ORDER FIRST:",
  ];
  if (resolved.onExecPage) lines.push("- The visitor is on the PolitiDex executive action page /exec/" + resolved.slug + ".");
  if (!a) {
    lines.push("- " + label + " is not in the PolitiDex executive action record. Say plainly that PolitiDex does not have this order on file yet, and answer what you safely can without inventing provisions.");
  } else {
    lines.push("- Document: " + (a.documentId || label) + (a.title ? ' — "' + clip(a.title, 220) + '"' : ""));
    if (a.actedAt) lines.push("- Signed: " + a.actedAt + (a.frCitation ? " (" + a.frCitation + ")" : ""));
    lines.push("- Standing: " + execStandingLine(a));
    const issues = Array.isArray(a.issues) ? a.issues : [];
    const summary = issues.map((m) => m && m.plain).filter(Boolean);
    if (summary.length) {
      lines.push("- Plain-language summary (what the order did):");
      for (const s of summary) lines.push("  * " + clip(s, 500));
    }
    if (issues.length) {
      lines.push("- Provisions and issue mappings on file:");
      for (const m of issues) {
        if (!m) continue;
        lines.push("  * [" + m.issueKey + (m.direction ? ", " + m.direction : "") + "] " + clip(m.rationale || m.plain || "", 700));
      }
    }
    if (a.sourceLabel) lines.push("- Source: " + clip(a.sourceLabel, 200));
  }
  const sections = frText && Array.isArray(frText.sections) ? frText.sections : [];
  if (sections.length) {
    lines.push("- Full text sections from the Federal Register:");
    let used = 0;
    for (const s of sections) {
      const body = clip(typeof s === "string" ? s : [(s.heading || (s.number ? "Section " + s.number + "." : "")), s.text || s.body || ""].filter(Boolean).join(" "), 900);
      if (!body) continue;
      if (used + body.length > 6000) break;
      used += body.length;
      lines.push("  * " + body);
    }
  }
  lines.push(
    "- Answer the visitor's specific question about this order directly, in plain English, using the summary, provisions and standing above. For example, if they ask how the order helped lower medical costs, explain exactly what the order directed and how that was meant to affect costs.",
    "- Be honest about limits: say what the order directed, and do not claim measured results the record does not show. Mention if the order was later rescinded or superseded.",
    "- Do NOT pivot to Sunlight Governance, a site tour, or any other topic instead of answering. Only mention Sunlight Governance if the visitor asks about it.",
    "- Link the order's PolitiDex page as [the order's page](/exec/" + resolved.slug + ") when useful."
  );
  return lines;
}

/**
 * Build the executive-order prompt lines for a turn, or [] when the turn is
 * not about an executive action.
 */
export async function buildExecOrderContextLines(text, path, deps = {}) {
  const actions = await loadExecSeedActions(deps);
  const resolved = resolveExecOrderForTurn(text, path, actions);
  if (!resolved) return { lines: [], resolved: null };
  let frText = null;
  const docNo = resolved.action && resolved.action.frDocumentNumber;
  if (docNo && deps && deps.loadExecText !== false) {
    try {
      if (typeof deps.loadExecText === "function") frText = await deps.loadExecText(docNo);
      else {
        const mod = await import("./exec-action-text.mjs");
        frText = await mod.fetchExecActionText(docNo, { timeoutMs: 2500 });
      }
    } catch { frText = null; }
  }
  return { lines: execOrderPromptLines(resolved, frText), resolved };
}
