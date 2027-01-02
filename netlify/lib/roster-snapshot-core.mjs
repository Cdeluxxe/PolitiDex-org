// ─────────────────────────────────────────────────────────────────────────────
// roster-snapshot-core.mjs — one daily copy of the lightweight roster index
// ─────────────────────────────────────────────────────────────────────────────
// WHY. Every first page view used to read the whole Firestore `politicians`
// collection from the visitor's browser (firebase-boot.js _pdxLoadDirectoryIndex),
// and Firestore bills one read per document. Now this job reads it ONCE a day on
// the server and keeps the same lightweight records as one Netlify Blobs file:
//
//   store `roster`, key `politicians-index.json`
//   { v: 1, asOf: <ISO>, count: <n>, docs: { <id>: { <light fields> } } }
//
// /api/roster-index (netlify/functions/roster-index.mts) serves that file with
// CDN caching, and firebase-boot.js loads it before it ever asks Firestore.
//
// WHAT IS IN IT. Exactly the fields the browser's own index asked for
// (LIGHT_FIELDS below — scripts/test-roster-snapshot.mjs holds this list equal to
// _PDX_LIGHT_FIELDS in firebase-boot.js), converted from Firestore's typed REST
// values to plain values by the same rules as the browser's _pdxRestVal. Nothing
// is added, merged, scored or edited. Full documents are still read one by one,
// on demand, by the browser.
//
// CREDENTIALS. A Google service account key in the Netlify env var
// FIREBASE_SERVICE_ACCOUNT (the key file's JSON, or that JSON base64-encoded).
// The job signs a short-lived token with it (Node crypto, no extra package) and
// calls the Firestore REST API with that token. With the variable missing or
// unreadable the job logs one line and does nothing: the site keeps working
// through the browser's own read, exactly as before.
//
// FAILURE NEVER WIPES. The blob is written only after every page was read; an
// error, a missing variable, an empty answer, or a roster that shrank to under
// half of the last snapshot leaves the previous snapshot as it was.
//   ROSTER_SNAPSHOT_DISABLED=1 — turn the job off without a deploy.
//
// Pure apart from the injected `fetchFn`, `store` and `env`, so
// scripts/test-roster-snapshot.mjs runs it with canned answers.
// ─────────────────────────────────────────────────────────────────────────────
import { createSign } from "node:crypto";
import { splitLiveRoster, isLegacyUtahMiller, LEGACY_UTAH_ID } from "./roster-identity-split.mjs";
import { migrateFirestoreStephenMiller } from "./migrate-firestore-stephen-miller.mjs";

export const ROSTER_STORE = "roster";
export const ROSTER_KEY = "politicians-index.json";
export const SNAPSHOT_VERSION = 1;
export const DEFAULT_PROJECT_ID = "politidex-979bd";
export const SCOPE = "https://www.googleapis.com/auth/datastore";
export const TOKEN_URL = "https://oauth2.googleapis.com/token";
export const PAGE_SIZE = 300;
export const MAX_PAGES = 100;
// A snapshot that lists fewer than this share of the last snapshot's people is
// treated as a bad read and not written.
export const MIN_KEEP_RATIO = 0.5;

// Same list, same order, as _PDX_LIGHT_FIELDS in firebase-boot.js.
export const LIGHT_FIELDS = [
  "name", "office", "district", "state", "party", "score", "kept", "broken", "pending",
  "tier", "rank", "icon", "iconBg", "iconBorder", "photo", "bio", "issues", "keyIssues",
  "stances", "quote", "tagline", "summary", "termStart", "termEnd", "accountability",
  "status", "profileStatus", "depth", "color", "candidate", "incumbent", "updatedAt",
];

// One Firestore REST typed value → a plain value (the browser's _pdxRestVal).
export function restVal(v) {
  if (v == null) return null;
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) { const n = parseInt(v.integerValue, 10); return Number.isNaN(n) ? v.integerValue : n; }
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("mapValue" in v) {
    const o = {}, f = (v.mapValue && v.mapValue.fields) || {};
    for (const k in f) o[k] = restVal(f[k]);
    return o;
  }
  if ("arrayValue" in v) return ((v.arrayValue && v.arrayValue.values) || []).map(restVal);
  if ("geoPointValue" in v) return v.geoPointValue;
  if ("referenceValue" in v) return v.referenceValue;
  return null;
}

/** The service account from the env value: JSON, or base64 of JSON. Null when unusable. */
export function parseServiceAccount(raw) {
  let s = String(raw == null ? "" : raw).trim();
  if (!s) return null;
  if (s[0] !== "{") { try { s = Buffer.from(s, "base64").toString("utf8").trim(); } catch { return null; } }
  let o;
  try { o = JSON.parse(s); } catch { return null; }
  if (!o || typeof o !== "object") return null;
  const email = String(o.client_email || ""), key = String(o.private_key || "");
  if (!email || !/BEGIN [A-Z ]*PRIVATE KEY/.test(key)) return null;
  return { client_email: email, private_key: key.replace(/\\n/g, "\n"), project_id: String(o.project_id || DEFAULT_PROJECT_ID) };
}

const b64u = (b) => Buffer.from(b).toString("base64").replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");

/** A signed JWT assertion for Google's OAuth token endpoint. */
export function makeAssertion(sa, nowSec) {
  const head = b64u(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64u(JSON.stringify({ iss: sa.client_email, scope: SCOPE, aud: TOKEN_URL, iat: nowSec, exp: nowSec + 3000 }));
  const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(sa.private_key);
  return `${head}.${body}.${b64u(sig)}`;
}

/** Pull only Google's `error` / `error_description` from a token-endpoint body.
 *  Never returns the raw body: Google could echo the assertion, and the
 *  assertion is signed key material that must not appear in logs. */
export async function oauthErrorDetail(res) {
  let text = "";
  try { if (res && typeof res.text === "function") text = String(await res.text() || ""); } catch { text = ""; }
  if (!text) return "";
  try {
    const j = JSON.parse(text);
    if (!j || typeof j !== "object") return "";
    const clean = (v, n) => String(v || "").replace(/\s+/g, " ").trim().slice(0, n);
    const err = clean(j.error, 80), desc = clean(j.error_description, 200);
    return [err, desc].filter(Boolean).join(": ");
  } catch {
    return "";
  }
}

export async function getAccessToken(fetchFn, sa, nowSec = Math.floor(Date.now() / 1000)) {
  const res = await fetchFn(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: `grant_type=${encodeURIComponent("urn:ietf:params:oauth:grant-type:jwt-bearer")}&assertion=${encodeURIComponent(makeAssertion(sa, nowSec))}`,
  });
  if (!res.ok) {
    const detail = await oauthErrorDetail(res);
    throw new Error(detail ? `token request failed: HTTP ${res.status} (${detail})` : `token request failed: HTTP ${res.status}`);
  }
  const j = await res.json();
  if (!j || !j.access_token) throw new Error("token answer had no access_token");
  return String(j.access_token);
}

export function listUrl(projectId, pageToken) {
  const params = [`pageSize=${PAGE_SIZE}`];
  LIGHT_FIELDS.forEach((f) => params.push(`mask.fieldPaths=${encodeURIComponent(f)}`));
  if (pageToken) params.push(`pageToken=${encodeURIComponent(pageToken)}`);
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/politicians?${params.join("&")}`;
}

/** Read every page of the collection. Throws on any failure (nothing partial is returned). */
export async function pullRoster({ fetchFn, token, projectId }) {
  const docs = {};
  let count = 0, pages = 0, pageToken = null;
  do {
    const res = await fetchFn(listUrl(projectId, pageToken), { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`Firestore list failed: HTTP ${res.status} (after ${pages} page${pages === 1 ? "" : "s"})`);
    const data = await res.json();
    pages++;
    for (const doc of (data && data.documents) || []) {
      const id = String(doc.name || "").split("/").pop();
      if (!id) continue;
      const obj = {};
      const fields = doc.fields || {};
      for (const k in fields) obj[k] = restVal(fields[k]);
      docs[id] = obj;
      count++;
    }
    pageToken = (data && data.nextPageToken) || null;
    if (pageToken && pages >= MAX_PAGES) throw new Error(`roster needs more than ${MAX_PAGES} pages; not written`);
  } while (pageToken);
  return { docs, count, pages };
}

export function buildSnapshot(docs, count, now = new Date()) {
  const split = splitLiveRoster(docs);
  return { v: SNAPSHOT_VERSION, asOf: now.toISOString(), count: split === docs ? count : Object.keys(split).length, docs: split };
}

/** Is `next` a believable replacement for a snapshot that held `prevCount`? */
export function believable(next, prevCount) {
  if (!(next > 0)) return false;
  if (prevCount > 0 && next < prevCount * MIN_KEEP_RATIO) return false;
  return true;
}

/**
 * One scheduled run. `store` needs set(key, string, {metadata}) and
 * getMetadata(key). Returns { ok, wrote, reason?, count? }; never throws.
 */
export async function runSnapshot({ env = {}, fetchFn, store, now = () => new Date(), log = () => {} }) {
  try {
    if (env.ROSTER_SNAPSHOT_DISABLED === "1") { log("roster-snapshot: disabled (ROSTER_SNAPSHOT_DISABLED=1) — no-op."); return { ok: true, wrote: false, reason: "disabled" }; }
    const raw = env.FIREBASE_SERVICE_ACCOUNT;
    if (!raw || !String(raw).trim()) { log("roster-snapshot: FIREBASE_SERVICE_ACCOUNT is not set in Netlify — nothing written; the site keeps reading the roster in the browser."); return { ok: false, wrote: false, reason: "no-env" }; }
    const sa = parseServiceAccount(raw);
    if (!sa) { log("roster-snapshot: FIREBASE_SERVICE_ACCOUNT is not a readable service account key (expected the key file's JSON, or that JSON base64-encoded) — nothing written."); return { ok: false, wrote: false, reason: "bad-env" }; }
    // client_email and project_id are identifiers, not the private key. Logging
    // them tells us which account signed in when Google refuses the token.
    log(`roster-snapshot: signing in as ${sa.client_email} (project ${sa.project_id}).`);
    const token = await getAccessToken(fetchFn, sa);
    const { docs, count, pages } = await pullRoster({ fetchFn, token, projectId: sa.project_id });
    let prevCount = 0;
    try { const m = await store.getMetadata(ROSTER_KEY); prevCount = Number(m && m.metadata && m.metadata.count) || 0; } catch { prevCount = 0; }
    if (!believable(count, prevCount)) {
      log(`roster-snapshot: read ${count} people but the last snapshot held ${prevCount} — not written, previous snapshot kept.`);
      return { ok: false, wrote: false, reason: "not-believable", count };
    }
    if (env.CONTEXT === "production" && isLegacyUtahMiller(LEGACY_UTAH_ID, docs[LEGACY_UTAH_ID])) {
      try {
        const moved = await migrateFirestoreStephenMiller({ fetchFn, token, projectId: sa.project_id });
        log("roster-snapshot: Stephen Miller Firestore move: " + moved);
      } catch (e) {
        log("roster-snapshot: Stephen Miller Firestore move failed: " + (e && e.message || e));
      }
    }
    const snap = buildSnapshot(docs, count, now());
    const body = JSON.stringify(snap);
    await store.set(ROSTER_KEY, body, { metadata: { count, asOf: snap.asOf } });
    log(`roster-snapshot: wrote ${count} people (${pages} page${pages === 1 ? "" : "s"}, ${Math.round(body.length / 1024)} KB) as of ${snap.asOf}.`);
    return { ok: true, wrote: true, count };
  } catch (e) {
    log(`roster-snapshot: FAILED — ${String((e && e.message) || e).slice(0, 300)} (previous snapshot kept)`);
    return { ok: false, wrote: false, reason: "error" };
  }
}
