// Live Word vs Action for Compass, computed at request time with the same
// engine files and the same two public inputs that a politician's profile loads.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { makeSandbox, officialDatesFrom } from "./pdx-engine-sandbox.mjs";
import { defaultCompassEntityIndex, normalizeEntityText, PERSON_NICKNAMES } from "./compass-entity-resolver.mjs";
import { detectSiteKnowledgeQuery, canonicalPid } from "./compass-site-knowledge.mjs";
import { ensureLiveCompassWva } from "./compass-wva-store.mjs";

export const LIVE_WVA_TTL_MS = 5 * 60 * 1000;
const FAILURE_TTL_MS = 15 * 1000;

export const LIVE_WVA_ENGINE_FILES = [
  "cmp-data.js", "issue-map.js", "formal-index.js", "politician-stances-core.js", "politician-stances-ext.js",
  "state-senate-stances.js", ...Array.from({ length: 15 }, (_, i) => "state-senate-stances-w" + (i + 2) + ".js"),
  "stance-helpers.js", "alignment-tool.js",
  "acct-spotlight-data.js", "say-vs-do.js", "exec-action-data.js", "exec-record.js",
  "exec-record-ui.js", "stance-timeline.js", "consistency.js", "voting-record.js", "word-action.js", "wva-branch-fair.js",
  "publication-floor.js",
];

const PID = /^[a-z0-9_]{1,80}$/;

function findRoot() {
  const starts = [];
  try { starts.push(dirname(fileURLToPath(import.meta.url))); } catch {}
  starts.push(process.cwd(), process.env.LAMBDA_TASK_ROOT);
  for (const s of starts.filter(Boolean)) {
    let d = s;
    for (let i = 0; i < 7; i++) {
      if (LIVE_WVA_ENGINE_FILES.every((f) => fs.existsSync(path.join(d, f))) && fs.existsSync(path.join(d, "official-date.js"))) return d;
      const up = dirname(d);
      if (up === d) break;
      d = up;
    }
  }
  return null;
}

/** Use the same deployment the visitor's profile came from, never an arbitrary host. */
export function compassWvaOrigin(req, env = process.env) {
  const trusted = (value) => {
    try {
      const u = new URL(value);
      const h = u.hostname.toLowerCase();
      if (u.protocol === "https:" && (
        h === "politidex.fyi" ||
        h === "politidex-org.netlify.app" ||
        /^[a-z0-9-]+--politidex-org\.netlify\.app$/.test(h)
      )) return u.origin;
      if ((u.protocol === "http:" || u.protocol === "https:") && (h === "localhost" || h === "127.0.0.1")) return u.origin;
    } catch {}
    return null;
  };
  for (const v of [req && req.url, env.DEPLOY_PRIME_URL, env.DEPLOY_URL]) {
    const t = v && trusted(v);
    if (t) return t;
  }
  return "https://politidex.fyi";
}

export function readProfileScore(win, pid) {
  const BF = win.PDXBranchFair;
  const VR = win.PDXVotingRecord;
  const TL = win.PDXStanceTimeline;
  const ls = BF.lensScores(pid);
  let counts = null;
  try { counts = VR.billFocusCounts(pid); } catch { counts = null; }
  const row = {};
  const exec = !!(ls && ls.executive);
  const gov = !!(VR.usesGovernorLenses && VR.usesGovernorLenses(pid));
  if (ls) {
    const lenses = {};
    const keys = gov
      ? ["bundled", "all", "gov_ordered", "gov_board", "gov_signed_ordered", "gov_signed_board", "gov_ordered_board"]
      : exec ? ["bundled", "all"] : ["focused", "all", "bundled"];
    for (const l of keys) {
      const e = ls[l];
      if (e && typeof e.pct === "number" && Number.isFinite(e.pct)) lenses[l] = [Math.round(e.pct), e.slotCount || 0];
    }
    if (Object.keys(lenses).length) {
      let def;
      if (exec) def = lenses.bundled && (!counts || counts.bundled > 0) ? "bundled" : "all";
      else def = lenses.focused && (!counts || counts.focused > 0) ? "focused" : "all";
      if (!lenses[def]) def = lenses.all ? "all" : Object.keys(lenses)[0];
      row.lenses = lenses;
      row.def = def;
      if (exec) row.exec = 1;
      if (gov) row.gov = 1;
      let r = null;
      try { r = VR.withBillFocusLens(def, () => win.PDXWordAction.read(pid)); } catch { r = null; }
      const topics = {};
      for (const t of (r && Array.isArray(r.tested) ? r.tested : [])) {
        const k = String(t?.issueKey || "").trim().toLowerCase();
        if (!k || topics[k]) continue;
        const score = t?.test && typeof t.test.score === "number" ? t.test.score : (typeof t?.score === "number" ? t.score : null);
        if (score == null) continue;
        const judged = t?.test && typeof t.test.judged === "number" ? t.test.judged : null;
        topics[k] = judged == null ? [Math.round(score)] : [Math.round(score), judged];
      }
      if (Object.keys(topics).length) row.topics = topics;
    }
  }
  const flips = [];
  try {
    for (const f of TL && typeof TL.flipsFor === "function" ? TL.flipsFor(pid) || [] : []) {
      const k = String(f?.issueKey || "").trim().toLowerCase();
      if (!k) continue;
      let label = "", basis = "";
      try { label = TL.flipStanceLabel(pid, k) || ""; } catch { label = ""; }
      try { basis = TL.flipBasisText(pid, k) || ""; } catch { basis = ""; }
      flips.push(basis ? [k, label, basis] : [k, label]);
    }
  } catch { /* no timeline for this person */ }
  if (flips.length) row.flips = flips;
  return JSON.parse(JSON.stringify(row));
}

let enginePromise = null;
const cache = new Map();
const inflight = new Map();

async function withTimeout(promise, ms, label) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(label + " timed out")), ms); }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function loadEngineScripts(fetchImpl, origin) {
  const build = async () => {
    const root = findRoot();
    const read = async (f) => {
      if (root) return fs.readFileSync(path.join(root, f), "utf8");
      // Same deployment's published engine, if the function bundle omitted it.
      const res = await fetchImpl(origin + "/" + f, { signal: AbortSignal.timeout(8000) });
      if (!res.ok) throw new Error("engine " + f + " " + res.status);
      return res.text();
    };
    const official = officialDatesFrom(await read("official-date.js"));
    const scripts = [];
    // Preserve engine order.
    const sources = root
      ? LIVE_WVA_ENGINE_FILES.map((f) => fs.readFileSync(path.join(root, f), "utf8"))
      : await Promise.all(LIVE_WVA_ENGINE_FILES.map(read));
    LIVE_WVA_ENGINE_FILES.forEach((f, i) => scripts.push(new vm.Script(sources[i], { filename: f })));
    return { official, scripts };
  };
  if (!enginePromise) {
    enginePromise = build().catch((err) => { enginePromise = null; throw err; });
  }
  return enginePromise;
}

function remember(map, key, value) {
  map.delete(key);
  map.set(key, value);
  while (map.size > 200) map.delete(map.keys().next().value);
}

/**
 * Returns a loader bound to one deployment.
 * sharedCache (optional): { get(key), set(key, value) }, e.g. Netlify Blobs.
 */
export function createCompassWvaLoader(opts = {}) {
  const origin = opts.origin || "https://politidex.fyi";
  const fetchImpl = opts.fetch || fetch;
  const now = opts.now || Date.now;
  const ttl = opts.ttlMs ?? LIVE_WVA_TTL_MS;
  const localCache = opts.isolated ? new Map() : cache;
  const pending = opts.isolated ? new Map() : inflight;
  const namespace = opts.namespace || origin;
  const shared = opts.sharedCache || null;

  async function load(rawPid) {
    const pid = String(rawPid || "").toLowerCase();
    if (!PID.test(pid)) return undefined;
    const key = namespace + "/" + pid;
    const hit = localCache.get(key);
    if (hit && now() - hit.at < (hit.failed ? FAILURE_TTL_MS : ttl)) return hit.row;
    if (pending.has(key)) return pending.get(key);

    const work = (async () => {
      try {
        if (shared) {
          try {
            const saved = await withTimeout(Promise.resolve(shared.get(key)), 800, "shared score cache");
            if (saved && saved.row && typeof saved.at === "number" && now() >= saved.at && now() - saved.at < ttl) {
              remember(localCache, key, { at: saved.at, row: saved.row });
              return saved.row;
            }
          } catch { /* shared cache is optional */ }
        }

        const controller = new AbortController();
        const computation = (async () => {
          const engine = await loadEngineScripts(fetchImpl, origin);
          // A fresh window per computation drops withdrawn or changed stance cards.
          const win = makeSandbox(engine.official);
          win.location = { ...win.location, href: origin + "/p/" + pid, pathname: "/p/" + pid, search: "", hash: "", origin };
          win.URL = URL;
          win.URLSearchParams = URLSearchParams;
          const ctx = vm.createContext(win);
          for (const s of engine.scripts) s.runInContext(ctx, { timeout: 10000 });
          win.PROFILES = win.CMP_DATA;

          const getJson = async (u) => {
            const res = await fetchImpl(u, { headers: { accept: "application/json" }, signal: controller.signal });
            if (!res.ok) throw new Error(new URL(u).pathname + " " + res.status);
            return res.json();
          };

          let positionError = null;
          let loadedPositions = false;
          // The profile's own loader chooses the person and all of their aliases.
          win.fetch = async (u) => {
            try {
              const full = new URL(String(u), origin);
              if (full.origin !== new URL(origin).origin || full.pathname !== "/api/stated-positions") throw new Error("unexpected profile request");
              const body = await getJson(full.href);
              if (!body || !body.cards || typeof body.cards !== "object" || body.error) throw new Error("stated positions unavailable");
              loadedPositions = true;
              return { ok: true, json: async () => body };
            } catch (err) {
              positionError = err;
              throw err;
            }
          };
          // The profile scores the baseline page it loads: pageSize=1000.
          // Later pages are a display "load more", not part of the headline.
          const member = (async () => {
            const u = origin + "/api/voting-record/member/" + encodeURIComponent(pid) + "?pageSize=1000";
            const data = await getJson(u);
            if (!data || !Array.isArray(data.items)) throw new Error("voting record unavailable");
            return data.items;
          })();

          const [, items] = await Promise.all([win.PDXPipelineStances.load(), member]);
          if (positionError || !loadedPositions) throw positionError || new Error("stated positions unavailable");
          if (controller.signal.aborted) throw new Error("live score timed out");
          win.PDXVotingRecord.noteMember(pid, items);
          return readProfileScore(win, pid);
        })();

        let row;
        try {
          row = await withTimeout(computation, opts.timeoutMs || 8000, "live Word vs Action");
        } catch (err) {
          controller.abort();
          throw err;
        }
        const at = now();
        remember(localCache, key, { at, row });
        if (shared) {
          const write = withTimeout(Promise.resolve().then(() => shared.set(key, { at, row })), 1500, "shared score cache").catch(() => {});
          if (typeof opts.waitUntil === "function") opts.waitUntil(write);
          else await write;
        }
        return row;
      } catch (err) {
        console.warn("compass live Word vs Action:", pid, String(err?.message || err));
        // Prefer the last successful live value over an older committed fallback.
        const previous = localCache.get(key)?.row;
        remember(localCache, key, { at: now(), row: previous, failed: true });
        return previous;
      }
    })();
    pending.set(key, work);
    try {
      return await work;
    } finally {
      pending.delete(key);
    }
  }
  return load;
}

function knownPerson(pid, index) {
  if (!pid) return "";
  const id = String(pid).toLowerCase();
  if (index.bySlug.has(id)) return id;
  if (index.aliases && index.aliases.has(id)) return index.aliases.get(id);
  const c = canonicalPid(id);
  return c && c !== id && index.bySlug.has(c) ? c : "";
}

/** Politicians a turn may quote: explicit names first, then page and chat context. */
export function compassWvaPeopleForTurn(text, body = {}, index = defaultCompassEntityIndex()) {
  const out = [];
  const add = (pid) => {
    const id = knownPerson(pid, index);
    if (id && !out.includes(id)) out.push(id);
  };
  const scan = (raw) => {
    const t = String(raw || "").slice(0, 1200);
    if (!t.trim()) return;
    try {
      const q = detectSiteKnowledgeQuery(t, index);
      if (q && q.person) add(q.person.pid || q.person.id);
    } catch {}
    const norm = " " + normalizeEntityText(t) + " ";
    for (const m of t.matchAll(/\/p\/([a-z0-9_]+)/gi)) add(m[1]);

    const full = [];
    for (const p of index.people) {
      if (p.branch === "judicial") continue;
      if ((p.tokens.length >= 2 && norm.includes(" " + p.full + " ")) ||
          (p.tokens.length >= 2 && norm.includes(" " + p.first + " " + p.last + " ")) ||
          (p.initials && norm.includes(" " + p.initials + " "))) full.push(p);
    }
    full.forEach((p) => add(p.pid));

    for (const [nick, pid] of Object.entries(PERSON_NICKNAMES)) {
      if (nick === "joe" || nick === "pete" || nick === "donald" || nick === "gavin") continue;
      if (norm.includes(" " + nick + " ")) add(pid);
    }
    const words = new Set(norm.split(" "));
    const surnames = new Map();
    for (const p of index.people) {
      if (p.branch === "judicial" || !p.last || p.last.length < 3 || !words.has(p.last)) continue;
      if (COMMON.has(p.last)) continue;
      if (full.some((f) => f.last === p.last)) continue;
      if (!surnames.has(p.last)) surnames.set(p.last, []);
      surnames.get(p.last).push(p);
    }
    for (const [last, list] of surnames) {
      const prominent = list.filter((p) => /president|senator|u\.?s\.?\s+rep|governor/i.test(p.office) && !/state\s+(sen|rep)/i.test(p.office));
      if (list.length === 1) add(list[0].pid);
      else if (prominent.length === 1) add(prominent[0].pid);
      else if (index.bySlug.has(last)) add(last);
      else {
        const sitting = prominent.filter((p) => p.flags && p.flags.sitting && !p.flags.former);
        if (sitting.length === 1) add(sitting[0].pid);
      }
    }
  };

  scan(text);
  const manifest = body?.page_manifest || body?.pageManifest || null;
  const m = manifest && typeof manifest.path === "string" ? /^\/p\/([a-z0-9_]+)/i.exec(manifest.path) : null;
  if (m) add(m[1]);
  if (out.length === 0 && Array.isArray(body?.history)) {
    const recent = body.history.slice(-2).reverse();
    for (const h of recent) {
      scan(h && (h.content || h.text));
      if (out.length) break;
    }
  }
  return out.slice(0, 4);
}

const COMMON = new Set([
  "all", "are", "and", "the", "you", "for", "how", "what", "did", "does", "his", "her", "him", "she",
  "who", "why", "show", "tell", "help", "more", "most", "best", "good", "bad", "law", "laws", "bill", "bills",
  "vote", "votes", "state", "states", "new", "one", "two", "can", "may", "will", "has", "had", "have",
  "was", "were", "not", "yes", "this", "that", "with", "from", "about", "money", "health", "school",
  "schools", "house", "senate", "tax", "taxes", "price", "prices", "long", "white", "black", "green",
  "brown", "young", "rich", "king", "hall", "hill", "wood", "woods", "little", "big", "day", "free",
  "read", "open", "page", "score", "work", "works", "right", "rights", "left", "true", "mark", "grant",
  "justice", "judge", "court", "action", "word", "words", "record", "records", "same", "man", "men",
  "sun", "ray", "rose", "love", "hope", "peace", "war", "public", "general", "major", "minor", "main",
  "see", "say", "says", "said", "keep", "kept", "back", "backs", "under", "over", "between", "other",
]);

export async function prefetchCompassWva(text, body, deps) {
  if (!deps || typeof deps.loadLiveWva !== "function") return;
  try {
    const people = compassWvaPeopleForTurn(text, body);
    await Promise.all(people.map((pid) => ensureLiveCompassWva(pid)));
  } catch (err) {
    console.warn("compass live Word vs Action prefetch:", String(err?.message || err));
  }
}
