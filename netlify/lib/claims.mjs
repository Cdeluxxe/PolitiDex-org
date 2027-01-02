// Community claims ("Hot Topics"). Stored in the Firestore "claims" collection.
// The live browser rules deny reads and writes there, and the old browser flow
// also depended on /api/submit-claim, which was never deployed. Browsers now
// submit, list and vote through this endpoint; the server uses
// FIREBASE_SERVICE_ACCOUNT. Deploy previews lack that credential and keep
// claims in the Netlify Database table pdx_claims.
import { randomUUID } from "node:crypto";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pdxClaims } from "../../db/schema.js";
import { filterFields, REJECT_MESSAGE } from "./content-filter.mjs";
import { checkLimits, clientIp, tooManyRequests } from "./rate-limit.js";
import { verifyUser } from "../../db/firebase-auth.js";
import { DEFAULT_PROJECT_ID, getAccessToken, parseServiceAccount, restVal } from "./roster-snapshot-core.mjs";

const FIRESTORE_DOCS = "https://firestore.googleapis.com/v1/projects/" + DEFAULT_PROJECT_ID +
  "/databases/(default)/documents";
const ID_RE = /^[A-Za-z0-9_-]{1,120}$/;
const LIST_LIMIT = 30;

let cachedToken = null;
async function adminToken(sa) {
  if (cachedToken && cachedToken.email === sa.client_email && cachedToken.until > Date.now()) return cachedToken.token;
  const token = await getAccessToken(fetch, sa);
  cachedToken = { email: sa.client_email, token, until: Date.now() + 45 * 60 * 1000 };
  return token;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}
const bad = (error) => json({ error }, 400);

function isPreview(req) {
  const context = process.env.CONTEXT || "";
  if (context === "deploy-preview" || context === "branch-deploy" || context === "dev") return true;
  const host = new URL(req.url).hostname;
  return host === "localhost" || host === "127.0.0.1" || host.endsWith("--politidex-org.netlify.app");
}

function serviceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT || "";
  const sa = parseServiceAccount(raw);
  if (raw && !sa) throw new Error("Firebase service account is not readable.");
  return sa;
}

function toMillis(v) {
  if (v && typeof v === "object" && typeof v.seconds === "number") return v.seconds * 1000;
  if (v instanceof Date) return v.getTime();
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const t = Date.parse(v);
    if (Number.isFinite(t)) return t;
  }
  return 0;
}
const num = (v) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
};

// Public shape. The submitter's uid is never sent to browsers.
function fromFirestore(doc) {
  const f = doc.fields || {};
  const get = (k) => (k in f ? restVal(f[k]) : undefined);
  const created = "createdAt" in f && f.createdAt && f.createdAt.timestampValue
    ? Date.parse(f.createdAt.timestampValue)
    : toMillis(get("createdAt"));
  return {
    id: String(doc.name || "").split("/").pop(),
    politician: String(get("politician") ?? ""),
    verdict: String(get("verdict") ?? ""),
    claim: String(get("claim") ?? get("description") ?? get("text") ?? ""),
    evidenceUrl: String(get("evidenceUrl") ?? ""),
    displayName: String(get("displayName") ?? ""),
    likes: num(get("likes")),
    dislikes: num(get("dislikes")),
    status: String(get("status") ?? "pending"),
    createdAt: Number.isFinite(created) ? created : 0,
  };
}

function fromRow(r) {
  return {
    id: r.id,
    politician: r.politician,
    verdict: r.verdict,
    claim: r.claim,
    evidenceUrl: r.evidenceUrl,
    displayName: r.displayName,
    likes: num(r.likes),
    dislikes: num(r.dislikes),
    status: r.status,
    createdAt: toMillis(r.createdAt),
  };
}

async function listFirestore(sa) {
  const token = await adminToken(sa);
  const res = await fetch(FIRESTORE_DOCS + ":runQuery", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: "claims" }],
        orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
        limit: LIST_LIMIT,
      },
    }),
  });
  if (!res.ok) throw new Error("Firestore claims read failed: " + res.status);
  const rows = await res.json();
  return (Array.isArray(rows) ? rows : []).filter((r) => r && r.document).map((r) => fromFirestore(r.document));
}

async function createFirestore(sa, c) {
  const token = await adminToken(sa);
  const res = await fetch(FIRESTORE_DOCS + "/claims", {
    method: "POST",
    headers: { Authorization: "Bearer " + token, "content-type": "application/json" },
    body: JSON.stringify({
      fields: {
        uid: { stringValue: c.uid },
        politician: { stringValue: c.politician },
        verdict: { stringValue: c.verdict },
        claim: { stringValue: c.claim },
        evidenceUrl: { stringValue: c.evidenceUrl },
        displayName: { stringValue: c.displayName },
        likes: { integerValue: "0" },
        dislikes: { integerValue: "0" },
        status: { stringValue: "pending" },
        createdAt: { timestampValue: new Date(c.createdAt).toISOString() },
      },
    }),
  });
  if (!res.ok) throw new Error("Firestore claim write failed: " + res.status);
  return fromFirestore(await res.json());
}

async function voteFirestore(sa, id, field) {
  const token = await adminToken(sa);
  const url = FIRESTORE_DOCS + "/claims/" + encodeURIComponent(id);
  const headers = { Authorization: "Bearer " + token, "content-type": "application/json" };
  const got = await fetch(url, { headers });
  if (got.status === 404) return null;
  if (!got.ok) throw new Error("Firestore claim read failed: " + got.status);
  const current = fromFirestore(await got.json());
  const next = { likes: current.likes, dislikes: current.dislikes };
  next[field] += 1;
  const res = await fetch(url + "?updateMask.fieldPaths=" + field, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ fields: { [field]: { integerValue: String(next[field]) } } }),
  });
  if (!res.ok) throw new Error("Firestore claim vote failed: " + res.status);
  return next;
}

async function member(req) {
  const viewer = await verifyUser(req);
  if (!viewer || viewer.isAnonymous) return null;
  return viewer;
}

async function submit(req, useFirestore, sa) {
  const viewer = await member(req);
  if (!viewer) return json({ error: "Sign in to submit a claim." }, 401);
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return bad("Invalid request.");
  const str = (v) => (typeof v === "string" ? v.trim() : "");
  const politician = str(body.politician);
  const verdict = str(body.verdict);
  const claim = str(body.claim);
  const evidenceUrl = str(body.evidenceUrl);
  const displayName = str(body.displayName);
  if (!politician || !verdict || !claim || !evidenceUrl) {
    return bad("Please fill in all required fields (Politician, Verdict, Claim, and Evidence URL).");
  }
  if (politician.length > 120 || verdict.length > 60 || displayName.length > 80) return bad("One of the fields is too long.");
  if (claim.length > 2000) return bad("Please keep the claim under 2,000 characters.");
  if (evidenceUrl.length > 2000 || !/^https?:\/\/[^\s]+$/i.test(evidenceUrl)) return bad("Evidence must be a link starting with http:// or https://.");

  const filtered = filterFields({ politician, verdict, claim, displayName });
  if (!filtered.ok) return json({ error: REJECT_MESSAGE, code: "content_filter" }, 400);

  const gate = await checkLimits("claims:create", [
    { cls: "user", id: viewer.uid, limit: { max: 10, windowSeconds: 600 } },
    { cls: "ip", id: clientIp(req), limit: { max: 30, windowSeconds: 600 } },
  ]);
  if (!gate.ok) return tooManyRequests(gate.retryAfter);

  const c = {
    uid: viewer.uid,
    politician: filtered.fields.politician,
    verdict: filtered.fields.verdict,
    claim: filtered.fields.claim,
    evidenceUrl,
    displayName: filtered.fields.displayName || viewer.name || "",
    createdAt: Date.now(),
  };
  let saved;
  if (useFirestore) {
    saved = await createFirestore(sa, c);
  } else {
    const id = "db_" + randomUUID();
    await db.insert(pdxClaims).values({
      id, uid: c.uid, politician: c.politician, verdict: c.verdict, claim: c.claim,
      evidenceUrl: c.evidenceUrl, displayName: c.displayName, likes: 0, dislikes: 0, status: "pending", createdAt: new Date(c.createdAt),
    });
    saved = { id, politician: c.politician, verdict: c.verdict, claim: c.claim, evidenceUrl: c.evidenceUrl,
      displayName: c.displayName, likes: 0, dislikes: 0, status: "pending", createdAt: c.createdAt };
  }
  return json({ ok: true, claim: saved }, 201);
}

export async function handleClaims(req) {
  try {
    const url = new URL(req.url);
    const path = url.pathname.replace(/\/+$/, "");
    const method = req.method.toUpperCase();
    const sa = serviceAccount();
    const useFirestore = !!sa && !isPreview(req);

    if (path === "/api/submit-claim") {
      if (method !== "POST") return json({ error: "Not found." }, 404);
      return await submit(req, useFirestore, sa);
    }

    if (path === "/api/claims" && method === "GET") {
      const claims = useFirestore
        ? await listFirestore(sa)
        : (await db.select().from(pdxClaims).orderBy(desc(pdxClaims.createdAt)).limit(LIST_LIMIT)).map(fromRow);
      return json({ claims, store: useFirestore ? "fs" : "db" });
    }

    if (path === "/api/claims" && method === "POST") return await submit(req, useFirestore, sa);

    if (path === "/api/claims/vote" && method === "POST") {
      const viewer = await member(req);
      if (!viewer) return json({ error: "Sign in to vote." }, 401);
      const body = await req.json().catch(() => null);
      if (!body || typeof body.id !== "string" || !ID_RE.test(body.id)) return bad("Which claim?");
      if (body.vote !== "like" && body.vote !== "dislike") return bad("Invalid vote.");
      const gate = await checkLimits("claims:vote", [
        { cls: "user", id: viewer.uid, limit: { max: 60, windowSeconds: 600 } },
        { cls: "ip", id: clientIp(req), limit: { max: 120, windowSeconds: 600 } },
      ]);
      if (!gate.ok) return tooManyRequests(gate.retryAfter);
      const field = body.vote === "like" ? "likes" : "dislikes";
      let next;
      if (useFirestore && !body.id.startsWith("db_")) {
        next = await voteFirestore(sa, body.id, field);
      } else if (!useFirestore && body.id.startsWith("db_")) {
        const rows = await db.update(pdxClaims).set(
          field === "likes"
            ? { likes: sql`${pdxClaims.likes} + 1` }
            : { dislikes: sql`${pdxClaims.dislikes} + 1` }
        ).where(eq(pdxClaims.id, body.id)).returning({ likes: pdxClaims.likes, dislikes: pdxClaims.dislikes });
        next = rows[0] || null;
      } else {
        next = null;
      }
      if (!next) return json({ error: "That claim is no longer available." }, 404);
      return json({ ok: true, id: body.id, likes: num(next.likes), dislikes: num(next.dislikes) });
    }

    return json({ error: "Not found." }, 404);
  } catch (e) {
    console.error("claims error:", e?.message || e);
    return json({ error: "Could not load or save claims. Please try again." }, 500);
  }
}
