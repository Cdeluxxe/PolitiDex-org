// Shared popularity tallies: politician likes/dislikes and mandate agenda votes.
// Both live in the Firestore "votes" collection, one document per id. The live
// browser rules deny reads and writes there, so browsers go through this
// endpoint and the server uses FIREBASE_SERVICE_ACCOUNT (admin access bypasses
// rules). Deploy previews, which lack that credential, keep tallies in the
// Netlify Database table pdx_shared_votes instead of touching live Firestore.
import { sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pdxSharedVotes } from "../../db/schema.js";
import { checkLimits, clientIp, tooManyRequests } from "./rate-limit.js";
import { verifyUser } from "../../db/firebase-auth.js";
import { DEFAULT_PROJECT_ID, getAccessToken, parseServiceAccount, restVal } from "./roster-snapshot-core.mjs";

const FIRESTORE_DOCS = "https://firestore.googleapis.com/v1/projects/" + DEFAULT_PROJECT_ID +
  "/databases/(default)/documents";
const PID_RE = /^[A-Za-z0-9_.:-]{1,160}$/;
const CACHE_TTL_MS = 15000;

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

const num = (v) => {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
};

let cache = null;
let generation = 0;
function invalidate() { generation++; cache = null; }

async function listFirestoreVotes(sa) {
  const token = await adminToken(sa);
  const votes = {};
  let pageToken = "";
  do {
    const params = new URLSearchParams({ pageSize: "300" });
    params.append("mask.fieldPaths", "likes");
    params.append("mask.fieldPaths", "dislikes");
    if (pageToken) params.set("pageToken", pageToken);
    const res = await fetch(FIRESTORE_DOCS + "/votes?" + params.toString(), {
      headers: { Authorization: "Bearer " + token },
    });
    if (!res.ok) throw new Error("Firestore votes read failed: " + res.status);
    const data = await res.json();
    for (const doc of data.documents || []) {
      const id = String(doc.name || "").split("/").pop();
      if (!id) continue;
      const f = doc.fields || {};
      votes[id] = {
        likes: "likes" in f ? num(restVal(f.likes)) : 0,
        dislikes: "dislikes" in f ? num(restVal(f.dislikes)) : 0,
      };
    }
    pageToken = data.nextPageToken || "";
  } while (pageToken);
  return votes;
}

async function listDbVotes() {
  const rows = await db.select().from(pdxSharedVotes);
  const votes = {};
  for (const r of rows) votes[r.pid] = { likes: num(r.likes), dislikes: num(r.dislikes) };
  return votes;
}

async function readFirestoreVote(sa, pid) {
  const token = await adminToken(sa);
  const res = await fetch(FIRESTORE_DOCS + "/votes/" + encodeURIComponent(pid), {
    headers: { Authorization: "Bearer " + token },
  });
  if (res.status === 404) return { likes: 0, dislikes: 0 };
  if (!res.ok) throw new Error("Firestore vote read failed: " + res.status);
  const doc = await res.json();
  const f = doc.fields || {};
  return { likes: "likes" in f ? num(restVal(f.likes)) : 0, dislikes: "dislikes" in f ? num(restVal(f.dislikes)) : 0 };
}

async function writeFirestoreVote(sa, pid, next) {
  const token = await adminToken(sa);
  const res = await fetch(
    FIRESTORE_DOCS + "/votes/" + encodeURIComponent(pid) + "?updateMask.fieldPaths=likes&updateMask.fieldPaths=dislikes",
    {
      method: "PATCH",
      headers: { Authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({ fields: {
        likes: { integerValue: String(next.likes) },
        dislikes: { integerValue: String(next.dislikes) },
      } }),
    }
  );
  if (!res.ok) throw new Error("Firestore vote write failed: " + res.status);
}

async function applyDbVote(pid, likes, dislikes) {
  const rows = await db.insert(pdxSharedVotes)
    .values({ pid, likes: Math.max(0, likes), dislikes: Math.max(0, dislikes), updatedAt: new Date() })
    .onConflictDoUpdate({
      target: pdxSharedVotes.pid,
      set: {
        likes: sql`greatest(0, ${pdxSharedVotes.likes} + ${likes})`,
        dislikes: sql`greatest(0, ${pdxSharedVotes.dislikes} + ${dislikes})`,
        updatedAt: new Date(),
      },
    })
    .returning({ likes: pdxSharedVotes.likes, dislikes: pdxSharedVotes.dislikes });
  const r = rows[0] || { likes: 0, dislikes: 0 };
  return { likes: num(r.likes), dislikes: num(r.dislikes) };
}

export async function handleSharedVotes(req) {
  try {
    const url = new URL(req.url);
    const method = req.method.toUpperCase();
    const sa = serviceAccount();
    const useFirestore = !!sa && !isPreview(req);

    if (method === "GET") {
      const wanted = [...new Set(url.searchParams.getAll("pid"))];
      if (wanted.length > 200 || wanted.some((p) => !PID_RE.test(p))) return bad("Which votes?");
      let votes;
      const key = useFirestore ? "fs" : "db";
      if (cache && cache.key === key && cache.until > Date.now()) {
        votes = cache.votes;
      } else {
        const gen = generation;
        votes = useFirestore ? await listFirestoreVotes(sa) : await listDbVotes();
        if (gen === generation) cache = { key, votes, until: Date.now() + CACHE_TTL_MS };
      }
      if (!wanted.length) return json({ votes, store: key });
      const out = {};
      for (const p of wanted) out[p] = votes[p] || { likes: 0, dislikes: 0 };
      return json({ votes: out, store: key });
    }

    if (method !== "POST") return json({ error: "Not found." }, 404);
    const viewer = await verifyUser(req);
    if (!viewer || viewer.isAnonymous) return json({ error: "Sign in to do that." }, 401);
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return bad("Invalid request.");
    const pid = typeof body.pid === "string" ? body.pid : "";
    if (!PID_RE.test(pid)) return bad("Which vote?");
    const likes = body.likes == null ? 0 : body.likes;
    const dislikes = body.dislikes == null ? 0 : body.dislikes;
    if (!Number.isInteger(likes) || !Number.isInteger(dislikes)) return bad("Invalid vote.");
    if (![-1, 0, 1].includes(likes) || ![-1, 0, 1].includes(dislikes)) return bad("Invalid vote.");
    if (likes === 0 && dislikes === 0) return bad("Invalid vote.");

    const gate = await checkLimits("shared-votes:write", [
      { cls: "ip", id: clientIp(req), limit: { max: 120, windowSeconds: 600 } },
    ]);
    if (!gate.ok) return tooManyRequests(gate.retryAfter);

    let next;
    if (useFirestore) {
      const current = await readFirestoreVote(sa, pid);
      next = { likes: Math.max(0, current.likes + likes), dislikes: Math.max(0, current.dislikes + dislikes) };
      await writeFirestoreVote(sa, pid, next);
    } else {
      next = await applyDbVote(pid, likes, dislikes);
    }
    invalidate();
    return json({ ok: true, pid, likes: next.likes, dislikes: next.dislikes });
  } catch (e) {
    console.error("shared votes error:", e?.message || e, e?.cause ? { code: e.cause.code, message: e.cause.message } : "");
    return json({ error: "Could not load or save votes. Please try again." }, 500);
  }
}
