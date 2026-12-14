// ─────────────────────────────────────────────────────────────────────────────
// runtime-switches.mjs — engine on/off switches the curator can flip from /admin
// ─────────────────────────────────────────────────────────────────────────────
// The engines used to be turned off or tuned only with Netlify environment
// variables (EXEC_FR_DISABLED=1, STANCE_PROMOTION_ENABLED, …), which need a
// redeploy. The engines dashboard on /admin stores the same switches in one
// small Netlify Blobs doc (store SWITCH_STORE, key SWITCH_KEY, strong
// consistency), so a flip takes effect on the engine's next run.
//
// PRECEDENCE, per switch:  env var explicitly set  >  blob value  >  default.
//   · An env var that is set (not undefined) always wins; the dashboard shows
//     the switch as "locked by a Netlify setting" and refuses to change it.
//   · Otherwise the blob value is used, written in exactly the string form the
//     env var would hold ("1", "true", "8", "5000"), and handed to the SAME
//     parser the engine already used (stancePromotionEnabled, monthlyLimit,
//     politiciansPerRunFromEnv, `=== "1"` checks). So with nothing in the blob,
//     behaviour is byte-for-byte what it was.
//   · Otherwise the engine's own default.
// Reads never throw: an unreadable store falls back to env / defaults and
// logs one line. Each engine reads the doc once per invocation (no cache
// across invocations, so a flip is picked up on the next run).
//
// The same doc also keeps a short change log (who / when / old / new), 24-hour
// "acknowledged" marks for dashboard warnings, and the last "Run now" time per
// engine (rate limit). Only the admin endpoint writes it.

export const SWITCH_STORE = "admin-switches";
export const SWITCH_KEY = "switches.json";
export const LOG_MAX = 50;
export const ACK_HOURS = 24;
export const RUN_NOW_COOLDOWN_MS = 5 * 60_000;

// kind:
//   pause   value "1" = engine (or step) off; cleared = on (the default)
//   promo   STANCE_PROMOTION_ENABLED: unset or "true" = on; "false" = off
//   number  whole number in [min, max]; `choices` are the quick picks
//   enable  value "1" = on; cleared = OFF (the default) — for a lane that must
//           be switched on on purpose (PDX_STATE_VOTES_ENABLED)
// `added: true` marks a pause switch this dashboard added (no env var existed).
export const SWITCHES = [
  { name: "PDX_RAW_INGEST_MAX_POLITICIANS", engine: "raw-ingest", kind: "number", min: 1, max: 12, default: 12, choices: [8, 12],
    label: "Politicians per run", help: "How many politicians each 5-minute run checks. 12 covers everyone in about 45 hours; 8 takes about 68 hours but gives each run more breathing room. Drop to 8 if runs start timing out." },
  { name: "PDX_RAW_INGEST_NO_ZERO_EVIDENCE_FIRST", engine: "raw-ingest", kind: "pause", default: "on",
    label: "No-evidence-first lane", help: "Saves a few slots in every run for politicians who have no evidence yet, so empty profiles fill sooner. Turning it off goes back to plain rotation order." },
  { name: "STANCE_PROMOTION_ENABLED", engine: "stances", kind: "promo", default: "on", danger: true,
    label: "Publish new stances to the live site", help: "When off, new and changed stances are still worked out and logged, but nothing new goes live. Use it if wrong stances start showing up on profiles." },
  { name: "PDX_VIDEO_DISCOVERY_DISABLED", engine: "video", kind: "pause", default: "on", added: true,
    label: "Video discovery (YouTube / C-SPAN)", help: "Lets raw-ingest look for new floor-speech and channel videos. Turn off to stop spending YouTube quota; videos already queued still get transcribed." },
  { name: "TAVILY_MONTHLY_BUDGET", engine: "discovery", kind: "number", min: 1, max: 10000, default: 3000, choices: [3000, 5000],
    label: "Monthly search budget", help: "The most Tavily searches campaign-site discovery may use in a month. Keep it at or under the cap on your Tavily account." },
  { name: "PDX_DISCOVERY_CRON_DISABLED", engine: "discovery", kind: "pause", default: "on", added: true,
    label: "Scheduled discovery runs", help: "The every-6-hours search for campaign websites. Turn off to stop spending searches; nothing already found is lost." },
  { name: "EXEC_FR_DISABLED", engine: "exec-fr", kind: "pause", default: "on",
    label: "Executive orders pull", help: "The daily Federal Register pull. New orders land as drafts in the review queue." },
  { name: "VOTE_ACTIONS_DISABLED", engine: "vote-actions", kind: "pause", default: "on",
    label: "Bill and vote actions pull", help: "The hourly Congress.gov bill-action pull." },
  { name: "CREC_FLOOR_DISABLED", engine: "floor", kind: "pause", default: "on",
    label: "Floor remarks pull", help: "Reads the Congressional Record every 20 minutes and stores each speech turn." },
  { name: "CREC_SCORE_DISABLED", engine: "floor", kind: "pause", default: "on",
    label: "Floor remarks scoring", help: "Reads stored floor remarks for clear stances." },
  { name: "CREC_PROMOTE_DISABLED", engine: "floor", kind: "pause", default: "on",
    label: "Floor remarks to the Locker", help: "When off, scoring still runs but only logs; nothing is added to the Evidence Locker from floor remarks." },
  { name: "VR_DERIVE_DISABLED", engine: "voting-record", kind: "pause", default: "on",
    label: "Vote-to-issue mapping", help: "Turns new roll-call votes into issue positions for the Words vs Actions view." },
  { name: "VR_CATCHUP_DISABLED", engine: "voting-record", kind: "pause", default: "on",
    label: "Mapping catch-up", help: "Works through older votes that were never mapped to issues." },
  { name: "VR_RECONCILE_DISABLED", engine: "voting-record", kind: "pause", default: "on",
    label: "Daily reconcile step", help: "The daily roll-call ingest's double-check against the official tallies." },
  { name: "FEC_ENGINE_DISABLED", engine: "money", kind: "pause", default: "on",
    label: "Campaign finance (FEC)", help: "Pulls FEC fundraising summaries." },
  { name: "PTR_TRADES_DISABLED", engine: "money", kind: "pause", default: "on",
    label: "Stock trade disclosures", help: "Pulls congressional periodic transaction reports." },
  { name: "LDA_LOBBYING_DISABLED", engine: "money", kind: "pause", default: "on",
    label: "Lobbying disclosures", help: "Pulls Senate LDA lobbying filings." },
  { name: "LDA_BILL_LOBBYING_DISABLED", engine: "money", kind: "pause", default: "on",
    label: "Lobbying on bill pages", help: "Reads the lobbying filings that name each federal bill, for the bill pages." },
  { name: "AIPAC_FEC_DISABLED", engine: "money", kind: "pause", default: "on",
    label: "AIPAC PAC and UDP filings", help: "Pulls AIPAC PAC and United Democracy Project filings from the FEC once a day." },
  { name: "BILL_PROVISIONS_DISABLED", engine: "bills", kind: "pause", default: "on",
    label: "Bill provisions", help: "Breaks bill text into plain-language provisions." },
  { name: "PDX_STATE_VOTES_ENABLED", engine: "state-votes", kind: "enable", default: "off",
    label: "State legislature votes pull", help: "Pulls state floor roll calls from Open States every 10 minutes. Off until you turn it on. Needs OPENSTATES_API_KEY set in Netlify first. Nothing shows on public pages yet; it fills the vote coverage numbers." },
  { name: "PDX_STATE_VOTES_DAILY_REQUESTS", engine: "state-votes", kind: "number", min: 1, max: 5000, default: 200, choices: [100, 200],
    label: "Open States requests per day", help: "Most requests the state votes pull may send in a day (resets 5 PM MT). Free Open States keys allow 250 a day, so keep it at 200 or under unless your key allows more." },
];
export const SWITCH_BY_NAME = Object.fromEntries(SWITCHES.map((s) => [s.name, s]));
export const SWITCH_NAMES = SWITCHES.map((s) => s.name);

// The engines on the dashboard. `schedule` is the cron expression from the
// function's config (UTC); `runNow` marks the ones safe to start by hand (see
// RUN_NOW below).
export const ENGINES = [
  { key: "raw-ingest", label: "Raw ingest (evidence crawler)", schedule: "*/5 * * * *", what: "Pulls politicians' pages every 5 minutes, scores them and writes evidence to the Locker." },
  { key: "stances", label: "Stance scoring & publishing", schedule: null, what: "Turns Locker evidence into the stances shown on profiles." },
  { key: "locker", label: "Evidence Locker", schedule: "2-59/5 * * * *", what: "Holds every piece of evidence; re-checked every 5 minutes after a scoring-rules update." },
  { key: "campaign", label: "Official & campaign pages lane", schedule: "*/5 * * * *", what: "Reads official government pages and campaign sites already found in Discovery Blobs, inside each raw-ingest run." },
  { key: "discovery", label: "Campaign-site discovery", schedule: "0 */6 * * *", what: "Searches the web for politicians' campaign websites every 6 hours." },
  { key: "video", label: "Video & YouTube", schedule: "*/5 * * * *", what: "Finds floor-speech and channel videos and queues them for transcripts." },
  { key: "exec-fr", label: "Executive orders", schedule: "41 14 * * *", what: "Pulls new executive orders from the Federal Register once a day." },
  { key: "voting-record", label: "Roll-call voting record", schedule: "39 7 * * *", what: "Pulls House and Senate roll-call votes daily and maps them to issues." },
  { key: "vote-actions", label: "Bill & vote actions", schedule: "23 0-4,7-23 * * *", what: "Pulls bill actions from Congress.gov every hour, except during the nightly bill-record pull." },
  { key: "floor", label: "Floor remarks", schedule: "6,36 * * * *", what: "Reads the Congressional Record and scores floor speeches." },
  { key: "money", label: "Money (FEC, trades, lobbying)", schedule: null, what: "Campaign finance, stock trades and lobbying filings." },
  { key: "bills", label: "Bill provisions", schedule: "48 * * * *", what: "Plain-language breakdowns of bill text." },
  { key: "health", label: "Engine health check", schedule: "23 8 * * *", what: "Daily check that the voting-record and executive-order jobs are running." },
  { key: "state-votes", label: "State legislature votes", schedule: "13,33,53 * * * *", what: "Pulls state floor roll calls from Open States every 20 minutes and stores each legislator's vote (not shown on public pages yet)." },
];
export const ENGINE_KEYS = ENGINES.map((e) => e.key);

// "Run now": only jobs that are idempotent, guard themselves, and never
// publish to the live site. Each maps to the switch that must be on.
//   exec-fr      drafts go to the review queue only; cursor based; 20 s cap
//   floor        pull only (no scoring, no Locker); cursor based; time budget
//   discovery    the same budget-checked, ticketed start as the 6-hour cron
//   health       read-only checks plus the health status doc
// Not offered: raw-ingest, video transcripts, floor scoring, locker rescore
// (they promote stances or write the Locker), the backfills, and the
// roll-call / bill pulls (large writes to live tables).
export const RUN_NOW = {
  "exec-fr": { fn: "exec-fr-cron", pause: "EXEC_FR_DISABLED" },
  floor: { fn: "crec-floor-cron", pause: "CREC_FLOOR_DISABLED" },
  discovery: { fn: "discover-campaign-sites-cron", pause: "PDX_DISCOVERY_CRON_DISABLED" },
  health: { fn: "vr-health-cron", pause: null },
};

// ── the doc ──────────────────────────────────────────────────────────────────
const obj = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : {});
export function normaliseDoc(doc) {
  if (typeof doc === "string") { try { doc = JSON.parse(doc); } catch { doc = null; } }
  const d = obj(doc);
  const switches = {};
  for (const [k, v] of Object.entries(obj(d.switches))) {
    if (SWITCH_BY_NAME[k] && v && typeof v.value === "string") switches[k] = { value: v.value, updated_at: v.updated_at || null, ...(v.updated_by ? { updated_by: v.updated_by } : {}) };
  }
  const acks = {};
  for (const [k, v] of Object.entries(obj(d.acks))) if (ENGINE_KEYS.includes(k) && v && v.until) acks[k] = { until: v.until, by: v.by || null, ...(v.note ? { note: String(v.note).slice(0, 200) } : {}) };
  const runs = {};
  for (const [k, v] of Object.entries(obj(d.runs))) if (RUN_NOW[k] && v && v.at) runs[k] = { at: v.at, by: v.by || null, ...(v.started_at ? { started_at: v.started_at } : {}), ...(v.finished_at ? { finished_at: v.finished_at } : {}), ...(v.result ? { result: String(v.result).slice(0, 200) } : {}) };
  const log = (Array.isArray(d.log) ? d.log : []).filter((e) => e && e.at).slice(-LOG_MAX);
  return { switches, acks, runs, log };
}

const isSet = (env, name) => !!env && env[name] !== undefined && env[name] !== null;

/** True when the blob value is a valid stored form for the switch. */
export function validStored(def, raw) {
  if (typeof raw !== "string") return false;
  if (def.kind === "pause") return raw === "1";
  if (def.kind === "promo") return raw === "true" || raw === "false";
  if (def.kind === "enable") return raw === "1";
  if (def.kind === "number") { const n = Number(raw); return Number.isInteger(n) && n >= def.min && n <= def.max && String(n) === raw; }
  return false;
}

/**
 * env with each unset switch filled from the doc. Pass the result to the
 * engine's existing parser. Never mutates `env`.
 */
export function overlayEnv(doc, env = (typeof process !== "undefined" ? process.env : {})) {
  const d = normaliseDoc(doc);
  const out = Object.assign({}, env || {});
  for (const def of SWITCHES) {
    if (isSet(env, def.name)) continue;
    const v = d.switches[def.name];
    if (v && validStored(def, v.value)) out[def.name] = v.value;
  }
  return out;
}

/** One switch: { value (raw string or null), source: env|blob|default, on?, number? }. */
export function switchState(def, doc, env = (typeof process !== "undefined" ? process.env : {})) {
  const d = normaliseDoc(doc);
  let value = null, source = "default", meta = null;
  if (isSet(env, def.name)) { value = String(env[def.name]); source = "env"; }
  else if (d.switches[def.name] && validStored(def, d.switches[def.name].value)) { value = d.switches[def.name].value; source = "blob"; meta = d.switches[def.name]; }
  const st = { name: def.name, engine: def.engine, kind: def.kind, label: def.label, help: def.help, source, locked: source === "env", ...(def.added ? { added: true } : {}), ...(def.danger ? { danger: true } : {}) };
  if (def.kind === "pause") {
    // Same tests the engines use: "=== '1'" for *_DISABLED, any non-empty value for NO_ZERO_EVIDENCE_FIRST.
    st.on = def.name === "PDX_RAW_INGEST_NO_ZERO_EVIDENCE_FIRST" ? !value : value !== "1";
    st.default_on = true;
  } else if (def.kind === "promo") {
    st.on = value === null || value === "true";
    st.default_on = true;
  } else if (def.kind === "enable") {
    st.on = value === "1";
    st.default_on = false;
  } else {
    const n = value === null ? NaN : Number(String(value).trim());
    st.number = def.name === "PDX_RAW_INGEST_MAX_POLITICIANS"
      ? (Number.isFinite(Number.parseInt(String(value ?? ""), 10)) && Number.parseInt(String(value), 10) >= 1 ? Math.min(def.max, Math.trunc(Number.parseInt(String(value), 10))) : def.default)
      : (Number.isInteger(n) && n >= def.min && n <= def.max ? n : def.default);
    st.default = def.default; st.min = def.min; st.max = def.max; st.choices = def.choices;
  }
  if (meta) { st.updated_at = meta.updated_at || null; if (meta.updated_by) st.updated_by = meta.updated_by; }
  return st;
}

export function allSwitchStates(doc, env) { return SWITCHES.map((def) => switchState(def, doc, env)); }

/** Read the doc from a store. Never throws: { doc, etag, ok, error? }. */
export async function loadSwitchDoc(store, { log = () => {} } = {}) {
  if (!store) return { doc: normaliseDoc(null), etag: null, ok: false, error: "no store" };
  try {
    if (typeof store.getWithMetadata === "function") {
      const r = await store.getWithMetadata(SWITCH_KEY, { type: "json" });
      return { doc: normaliseDoc(r ? r.data : null), etag: r ? r.etag || null : null, ok: true };
    }
    return { doc: normaliseDoc(await store.get(SWITCH_KEY, { type: "json" })), etag: null, ok: true };
  } catch (e) {
    log(`runtime-switches: switches unreadable — using Netlify settings / defaults (${String(e?.message || e).slice(0, 160)})`);
    return { doc: normaliseDoc(null), etag: null, ok: false, error: String(e?.message || e) };
  }
}

/** The production store (strong consistency), or null. Never throws. */
export async function openSwitchStore() {
  try {
    const { getStore } = await import("@netlify/blobs");
    return getStore({ name: SWITCH_STORE, consistency: "strong" });
  } catch { return null; }
}

/**
 * The env an engine should use this invocation: process env + the blob.
 * `store` may be injected (tests); null → env only. Never throws.
 */
export async function switchedEnv({ env = (typeof process !== "undefined" ? process.env : {}), store, log = (l) => console.log(l) } = {}) {
  const s = store === undefined ? await openSwitchStore() : store;
  if (!s) return Object.assign({}, env);
  const { doc } = await loadSwitchDoc(s, { log });
  return overlayEnv(doc, env);
}

/** One switch's effective raw value and source. Never throws. */
export async function readSwitch(name, { env = (typeof process !== "undefined" ? process.env : {}), store, log = (l) => console.log(l), doc } = {}) {
  const def = SWITCH_BY_NAME[name];
  if (!def) return { value: env?.[name] ?? null, source: isSet(env, name) ? "env" : "default" };
  let d = doc;
  if (d === undefined) {
    const s = store === undefined ? await openSwitchStore() : store;
    d = s ? (await loadSwitchDoc(s, { log })).doc : null;
  }
  const st = switchState(def, d, env);
  return { value: st.source === "default" ? null : (st.source === "env" ? String(env[name]) : normaliseDoc(d).switches[name].value), source: st.source };
}

// ── changes (admin endpoint only) ────────────────────────────────────────────
/** Validate a requested value. `value` null / "" / undefined = clear (back to default). */
export function validateChange(name, value) {
  const def = SWITCH_BY_NAME[name];
  if (!def) return { ok: false, error: "unknown switch" };
  if (value === null || value === undefined || value === "") return { ok: true, value: null };
  const raw = typeof value === "number" ? String(value) : typeof value === "boolean" ? null : value;
  if (typeof raw !== "string") return { ok: false, error: "value must be a string or number" };
  const v = raw.trim();
  if (def.kind === "pause") return v === "1" ? { ok: true, value: "1" } : { ok: false, error: 'only "1" (off) or clear (on) is allowed' };
  if (def.kind === "enable") return v === "1" ? { ok: true, value: "1" } : { ok: false, error: 'only "1" (on) or clear (off) is allowed' };
  if (def.kind === "promo") return v === "true" || v === "false" ? { ok: true, value: v } : { ok: false, error: 'only "true" or "false" is allowed' };
  if (!/^\d+$/.test(v)) return { ok: false, error: `a whole number from ${def.min} to ${def.max}` };
  const n = Number(v);
  if (n < def.min || n > def.max) return { ok: false, error: `a whole number from ${def.min} to ${def.max}` };
  return { ok: true, value: String(n) };
}

const entryVal = (st) => (st.kind === "number" ? String(st.number) : st.on ? "on" : "off");

/** Apply a validated change. Pure. Returns { doc, entry } or { error, status }. */
export function applyChange(doc, { name, value, by = null, at = new Date().toISOString(), env = {} }) {
  const def = SWITCH_BY_NAME[name];
  const v = validateChange(name, value);
  if (!v.ok) return { error: v.error, status: 400 };
  if (isSet(env, name)) return { error: "locked by a Netlify environment variable — remove it in Netlify to use this switch", status: 409 };
  const d = normaliseDoc(doc);
  const before = switchState(def, d, env);
  const oldRaw = d.switches[name] ? d.switches[name].value : null;
  if (v.value === null) delete d.switches[name];
  else d.switches[name] = { value: v.value, updated_at: at, ...(by ? { updated_by: by } : {}) };
  const after = switchState(def, d, env);
  const entry = { at, by, type: "switch", name, label: def.label, engine: def.engine, old: oldRaw, new: v.value, old_effective: entryVal(before), new_effective: entryVal(after) };
  d.log = [...d.log, entry].slice(-LOG_MAX);
  return { doc: d, entry };
}

/** Acknowledge (hide) an engine's warning for `hours`, or clear it. Pure. */
export function applyAck(doc, { engine, by = null, at = new Date().toISOString(), hours = ACK_HOURS, clear = false, note = "" }) {
  if (!ENGINE_KEYS.includes(engine)) return { error: "unknown engine", status: 400 };
  const d = normaliseDoc(doc);
  if (clear) delete d.acks[engine];
  else d.acks[engine] = { until: new Date(Date.parse(at) + Math.max(1, Math.min(72, Number(hours) || ACK_HOURS)) * 3600_000).toISOString(), by, ...(note ? { note: String(note).slice(0, 200) } : {}) };
  d.log = [...d.log, { at, by, type: clear ? "unack" : "ack", engine }].slice(-LOG_MAX);
  return { doc: d };
}

/** Rate limit for "Run now": { ok } or { ok: false, wait_ms }. Pure. */
export function runNowAllowed(doc, engine, nowMs = Date.now(), cooldownMs = RUN_NOW_COOLDOWN_MS) {
  if (!RUN_NOW[engine]) return { ok: false, error: "not available for this engine" };
  const last = Date.parse(normaliseDoc(doc).runs[engine]?.at || "");
  if (Number.isFinite(last) && nowMs - last < cooldownMs) return { ok: false, wait_ms: cooldownMs - (nowMs - last), error: "started less than 5 minutes ago" };
  return { ok: true };
}

export function recordRunNow(doc, { engine, by = null, at = new Date().toISOString() }) {
  const d = normaliseDoc(doc);
  d.runs[engine] = { at, by };
  d.log = [...d.log, { at, by, type: "run", engine }].slice(-LOG_MAX);
  return d;
}

/** The background runner claims the start the endpoint just recorded (single use, within 2 min). Pure. */
export const RUN_CLAIM_WINDOW_MS = 2 * 60_000;
export function claimRunNow(doc, engine, nowMs = Date.now()) {
  const d = normaliseDoc(doc);
  const r = d.runs[engine];
  const t = Date.parse(r?.at || "");
  if (!RUN_NOW[engine] || !r || r.started_at || !Number.isFinite(t) || nowMs - t > RUN_CLAIM_WINDOW_MS || nowMs - t < -60_000) return { error: "no fresh Run now request for this engine", status: 409 };
  d.runs[engine] = { ...r, started_at: new Date(nowMs).toISOString() };
  return { doc: d };
}
export function finishRunNow(doc, engine, { at = new Date().toISOString(), result = "finished" } = {}) {
  const d = normaliseDoc(doc);
  if (!d.runs[engine]) return { error: "no run", status: 409 };
  d.runs[engine] = { ...d.runs[engine], finished_at: at, result: String(result).slice(0, 200) };
  return { doc: d };
}

/**
 * Read-modify-write with the blob's etag so two flips cannot overwrite each
 * other. `fn(doc)` returns { doc } (write) or { error } (no write).
 */
export async function updateSwitchDoc(store, fn, { tries = 6 } = {}) {
  for (let i = 0; i < tries; i++) {
    const cur = await loadSwitchDoc(store);
    if (!cur.ok) return { error: `switch store unreadable (${cur.error})`, status: 503 };
    const r = await fn(cur.doc);
    if (!r || r.error) return r || { error: "no change", status: 400 };
    const opts = cur.etag ? { onlyIfMatch: cur.etag } : (typeof store.getWithMetadata === "function" ? { onlyIfNew: true } : undefined);
    const w = await store.setJSON(SWITCH_KEY, r.doc, opts);
    if (!w || w.modified !== false) return r;
  }
  return { error: "the switches changed at the same moment — try again", status: 409 };
}

// ── schedules ────────────────────────────────────────────────────────────────
function cronField(f, lo, hi) {
  const out = new Set();
  for (const part of String(f).split(",")) {
    const m = /^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/.exec(part.trim());
    if (!m) return null;
    let a = m[1] === "*" ? lo : Number(m[1]), b = m[2] != null ? Number(m[2]) : (m[1] === "*" || m[3] ? hi : a);
    const step = m[3] ? Number(m[3]) : 1;
    for (let x = a; x <= b; x += step) out.add(x);
  }
  return out;
}

/** Next run time (ISO, UTC) of a 5-field cron expression after `now`, or null. Minute + hour fields only; the rest must be "*". */
export function nextCronRun(expr, now = new Date()) {
  if (!expr) return null;
  const p = String(expr).trim().split(/\s+/);
  if (p.length !== 5 || p.slice(2).some((x) => x !== "*")) return null;
  const mins = cronField(p[0], 0, 59), hours = cronField(p[1], 0, 23);
  if (!mins || !hours) return null;
  const t = new Date(now.getTime());
  t.setUTCSeconds(0, 0);
  for (let i = 0; i < 2 * 1440; i++) {
    t.setUTCMinutes(t.getUTCMinutes() + 1);
    if (mins.has(t.getUTCMinutes()) && hours.has(t.getUTCHours())) return t.toISOString();
  }
  return null;
}
