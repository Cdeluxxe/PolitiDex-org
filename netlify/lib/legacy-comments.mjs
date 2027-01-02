// Older evidence-room chat and politician comments. Every new public write is
// filtered here before it is stored. Browsers read through this endpoint too:
// the live Firestore rules do not let browsers read comments_v2, so GET reads
// that collection with the service account and merges it with the database rows.
// Likes and dislikes on Firestore messages are applied here for the same reason.
import { randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pdxLegacyComments } from "../../db/schema.js";
import { filterFields, REJECT_MESSAGE } from "./content-filter.mjs";
import { checkLimits, clientIp, tooManyRequests } from "./rate-limit.js";
import { verifyUser } from "../../db/firebase-auth.js";
import { DEFAULT_PROJECT_ID, getAccessToken, parseServiceAccount, restVal } from "./roster-snapshot-core.mjs";
import { hiddenIds } from "./ugc-reports.mjs";

let cached = null;
async function adminToken(sa) {
  if (cached && cached.email === sa.client_email && cached.until > Date.now()) return cached.token;
  const token = await getAccessToken(fetch, sa);
  cached = { email: sa.client_email, token, until: Date.now() + 45 * 60 * 1000 };
  return token;
}

const FIRESTORE_DOCS = "https://firestore.googleapis.com/v1/projects/" + DEFAULT_PROJECT_ID +
  "/databases/(default)/documents";
const ID_RE = /^[A-Za-z0-9_-]{1,120}$/;

function toMillis(v) {
  if (typeof v === "number") return v;
  if (typeof v === "string") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
    const t = Date.parse(v);
    if (Number.isFinite(t)) return t;
  }
  return 0;
}

function fromFirestore(doc) {
  const f = doc.fields || {};
  const get = (k) => (k in f ? restVal(f[k]) : undefined);
  const parent = get("parent_id");
  const num = (v) => (typeof v === "number" ? v : Number(v) || 0);
  return {
    id: String(doc.name || "").split("/").pop(),
    pid: String(get("pid") ?? ""),
    name: String(get("name") ?? ""),
    text: String(get("text") ?? ""),
    parent_id: parent == null || parent === "" ? null : String(parent),
    created_at: toMillis(get("created_at")),
    likes: Math.max(0, num(get("likes"))),
    dislikes: Math.max(0, num(get("dislikes"))),
  };
}

// Reads every comments_v2 message for one discussion with admin credentials.
async function readFirestoreComments(sa, pid) {
  const token = await adminToken(sa);
  const out = [];
  let offset = 0;
  for (let page = 0; page < 10; page++) {
    const res = await fetch(FIRESTORE_DOCS + ":runQuery", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: "comments_v2" }],
          where: {
            fieldFilter: { field: { fieldPath: "pid" }, op: "EQUAL", value: { stringValue: pid } },
          },
          offset,
          limit: 500,
        },
      }),
    });
    if (!res.ok) throw new Error("Firestore read failed: " + res.status);
    const rows = await res.json();
    let n = 0;
    for (const row of Array.isArray(rows) ? rows : []) {
      if (row && row.document) { out.push(fromFirestore(row.document)); n++; }
    }
    if (n < 500) break;
    offset += 500;
  }
  return out;
}

async function voteFirestoreComment(sa, id, likes, dislikes) {
  const token = await adminToken(sa);
  const url = FIRESTORE_DOCS + "/comments_v2/" + encodeURIComponent(id);
  const headers = { Authorization: "Bearer " + token, "content-type": "application/json" };
  const got = await fetch(url, { headers });
  if (got.status === 404) return json({ error: "That comment is no longer available." }, 404);
  if (!got.ok) throw new Error("Firestore read failed: " + got.status);
  const current = fromFirestore(await got.json());
  const next = {
    likes: Math.max(0, current.likes + likes),
    dislikes: Math.max(0, current.dislikes + dislikes),
  };
  const res = await fetch(url + "?updateMask.fieldPaths=likes&updateMask.fieldPaths=dislikes", {
    method: "PATCH",
    headers,
    body: JSON.stringify({ fields: { likes: { integerValue: String(next.likes) }, dislikes: { integerValue: String(next.dislikes) } } }),
  });
  if (!res.ok) throw new Error("Firestore vote failed: " + res.status);
  return json({ ok: true, id, likes: next.likes, dislikes: next.dislikes });
}

// Comment-count chips: one cached snapshot serves every visitor.
const COUNTS_TTL_MS = 30000;
let countsCache = null;
let countsInFlight = null;
let countsGeneration = 0;

function invalidateCounts() {
  countsGeneration++;
  countsCache = null;
  countsInFlight = null;
}

async function loadCountEntries(sa) {
  const entries = new Map();
  const rows = await db.select({ id: pdxLegacyComments.id, pid: pdxLegacyComments.pid }).from(pdxLegacyComments);
  for (const r of rows) if (r.pid) entries.set(r.id, r.pid);
  if (sa) {
    const token = await adminToken(sa);
    let pageToken = "";
    do {
      const params = new URLSearchParams({ pageSize: "300", "mask.fieldPaths": "pid" });
      if (pageToken) params.set("pageToken", pageToken);
      const res = await fetch(FIRESTORE_DOCS + "/comments_v2?" + params.toString(), {
        headers: { Authorization: "Bearer " + token },
      });
      if (!res.ok) throw new Error("Firestore count read failed: " + res.status);
      const data = await res.json();
      for (const doc of data.documents || []) {
        const id = String(doc.name || "").split("/").pop();
        const pid = doc.fields && doc.fields.pid ? restVal(doc.fields.pid) : null;
        if (id && typeof pid === "string" && pid && !entries.has(id)) entries.set(id, pid);
      }
      pageToken = data.nextPageToken || "";
    } while (pageToken);
  }
  return entries;
}

async function commentCounts(url) {
  const wanted = [...new Set(url.searchParams.getAll("pid"))];
  if (wanted.length > 100 || wanted.some((p) => !p || p.length > 200)) return bad("Which discussions?");
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT || "";
  const sa = parseServiceAccount(raw);
  if (raw && !sa) throw new Error("Firebase service account is not readable.");
  const key = sa ? sa.client_email : "";
  let entries;
  if (countsCache && countsCache.key === key && countsCache.until > Date.now()) {
    entries = countsCache.entries;
  } else {
    if (!countsInFlight || countsInFlight.key !== key) {
      const generation = countsGeneration;
      const flight = { key };
      flight.promise = loadCountEntries(sa).then((loaded) => {
        if (generation === countsGeneration) countsCache = { key, entries: loaded, until: Date.now() + COUNTS_TTL_MS };
        return loaded;
      }).finally(() => {
        if (countsInFlight === flight) countsInFlight = null;
      });
      countsInFlight = flight;
    }
    entries = await countsInFlight.promise;
  }
  // Apply moderation on every request so a removed comment drops out immediately.
  const hidden = await hiddenIds("chat_message");
  const totals = new Map(wanted.map((p) => [p, 0]));
  for (const [id, pid] of entries) {
    if (hidden.has(id)) continue;
    if (wanted.length && !totals.has(pid)) continue;
    totals.set(pid, (totals.get(pid) || 0) + 1);
  }
  return json({ counts: Object.fromEntries(totals) });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}
const bad = (error) => json({ error }, 400);
const unauth = () => json({ error: "Sign in to do that." }, 401);

function dto(r) {
  return {
    id: r.id,
    pid: r.pid,
    name: r.name,
    text: r.text,
    parent_id: r.parentId || null,
    created_at: new Date(r.createdAt).getTime(),
    likes: r.likes,
    dislikes: r.dislikes,
  };
}

function encode(v) {
  if (v === null) return { nullValue: null };
  if (typeof v === "number") return { integerValue: String(v) };
  return { stringValue: String(v) };
}

const KINDS = {
  chat: { prefix: "chat", min: 2 },
  comment: { prefix: "lc", min: 3 },
  evidence: { prefix: "ev", min: 10 },
};
const EVIDENCE_TYPES = new Set(["correction", "new-promise", "score-dispute", "source"]);

// Detect preview sites by hostname because build-time deploy context may not
// be available to the deployed function.
function isPreview(req) {
  const context = process.env.CONTEXT || "";
  if (context === "deploy-preview" || context === "branch-deploy" || context === "dev") return true;
  const host = new URL(req.url).hostname;
  return host === "localhost" || host === "127.0.0.1" || host.endsWith("--politidex-org.netlify.app");
}

export async function handleLegacyComments(req) {
  try {
    const url = new URL(req.url);
    const path = url.pathname.replace(/^\/api\/legacy-comments/, "").replace(/\/+$/, "");
    const method = req.method.toUpperCase();

    // Reading is public. Every write needs a real, verified account.
    let viewer = null;
    if (method !== "GET") {
      viewer = await verifyUser(req);
      if (!viewer || viewer.isAnonymous) return unauth();
    }

    if (method === "GET" && path === "/counts") return await commentCounts(url);

    if (method === "GET" && path === "") {
      const pid = url.searchParams.get("pid") || "";
      if (!pid || pid.length > 200) return bad("Which discussion?");
      const rows = await db.select().from(pdxLegacyComments)
        .where(and(
          eq(pdxLegacyComments.pid, pid),
          sql`not exists (select 1 from pdx_ugc_hidden h where h.kind = 'chat_message' and h.content_id = ${pdxLegacyComments.id})`
        ))
        .orderBy(desc(pdxLegacyComments.createdAt))
        .limit(500);
      const raw = process.env.FIREBASE_SERVICE_ACCOUNT || "";
      const sa = parseServiceAccount(raw);
      if (raw && !sa) throw new Error("Firebase service account is not readable.");
      const merged = rows.map(dto);
      let firestore = "skipped";
      if (sa) {
        // Production messages live in Firestore. Read them here, because the
        // browser is not allowed to. A failed read still returns database rows.
        try {
          const hidden = await hiddenIds("chat_message");
          const seen = new Set(merged.map((c) => c.id));
          for (const c of await readFirestoreComments(sa, pid)) {
            if (!c.id || seen.has(c.id) || hidden.has(c.id)) continue;
            seen.add(c.id);
            merged.push(c);
          }
          firestore = "ok";
        } catch (e) {
          console.error("legacy comments Firestore read error:", e?.message || e);
          firestore = "error";
        }
      }
      merged.sort((a, b) => b.created_at - a.created_at);
      // Browsers refresh from this endpoint on a timer.
      return json({ comments: merged.slice(0, 500), poll: true, firestore });
    }

    if (method === "POST" && path === "/vote") {
      const body = await req.json().catch(() => null);
      if (!body || typeof body.id !== "string" || !ID_RE.test(body.id)) return bad("Which comment?");
      const likes = body.likes, dislikes = body.dislikes;
      if (![-1, 0, 1].includes(likes) || ![-1, 0, 1].includes(dislikes)) return bad("Invalid vote.");
      const gate = await checkLimits("legacy:vote", [
        { cls: "ip", id: clientIp(req), limit: { max: 120, windowSeconds: 600 } },
      ]);
      if (!gate.ok) return tooManyRequests(gate.retryAfter);
      if (!body.id.startsWith("db_")) {
        const raw = process.env.FIREBASE_SERVICE_ACCOUNT || "";
        const sa = parseServiceAccount(raw);
        if (raw && !sa) throw new Error("Firebase service account is not readable.");
        if (!sa) return json({ error: "That comment is no longer available." }, 404);
        return await voteFirestoreComment(sa, body.id, likes, dislikes);
      }
      const rows = await db.update(pdxLegacyComments).set({
        likes: sql`greatest(0, ${pdxLegacyComments.likes} + ${likes})`,
        dislikes: sql`greatest(0, ${pdxLegacyComments.dislikes} + ${dislikes})`,
      }).where(eq(pdxLegacyComments.id, body.id)).returning({
        id: pdxLegacyComments.id, likes: pdxLegacyComments.likes, dislikes: pdxLegacyComments.dislikes,
      });
      if (!rows.length) return json({ error: "That comment is no longer available." }, 404);
      return json({ ok: true, id: rows[0].id, likes: rows[0].likes, dislikes: rows[0].dislikes });
    }

    if (method !== "POST" || path !== "") return json({ error: "Not found." }, 404);

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") return bad("Invalid request.");
    const kind = typeof body.kind === "string" && Object.hasOwn(KINDS, body.kind) ? KINDS[body.kind] : null;
    if (!kind) return bad("Unknown comment type.");

    const str = (v) => typeof v === "string" ? v.trim() : "";
    const pid = str(body.pid), name = str(body.name), text = str(body.text);
    const source = str(body.source), evidenceType = str(body.evidenceType);
    const parentId = body.parent_id == null || body.parent_id === "" ? null : body.parent_id;
    if (!pid || pid.length > 200) return bad("Which discussion?");
    if (!name || name.length > 100) return bad("Please enter a name (up to 100 characters).");
    if (text.length < kind.min) return bad("Please write a little more before posting.");
    if (text.length > 5000) return bad("Please keep this under 5,000 characters.");
    if (parentId !== null && (typeof parentId !== "string" || !/^[A-Za-z0-9_-]{1,120}$/.test(parentId))) return bad("Invalid reply.");
    if (body.kind === "evidence") {
      if (!source || source.length > 2000) return bad("Source URL is required for evidence submissions.");
      if (!EVIDENCE_TYPES.has(evidenceType)) return bad("Unknown evidence type.");
    }

    const filtered = filterFields({ name, text, source });
    if (!filtered.ok) return json({ error: REJECT_MESSAGE, code: "content_filter" }, 400);

    const finalText = body.kind === "evidence"
      ? "[EVIDENCE: " + evidenceType.toUpperCase() + "] " + filtered.fields.text + '\n' + "Source: " + filtered.fields.source
      : filtered.fields.text;

    const gate = await checkLimits("legacy:create", [
      { cls: "ip", id: clientIp(req), limit: { max: 60, windowSeconds: 600 } },
    ]);
    if (!gate.ok) return tooManyRequests(gate.retryAfter);

    const raw = process.env.FIREBASE_SERVICE_ACCOUNT || "";
    const sa = parseServiceAccount(raw);
    // Deploy previews share the live Firebase project. Keep their test posts in
    // the preview database instead of publishing them to the live site.
    const preview = isPreview(req);
    if (raw && !sa) throw new Error("Firebase service account is not readable.");
    const useFirestore = !!sa && !preview;

    const now = Date.now();
    const message = {
      id: (useFirestore ? "" : "db_") + kind.prefix + "_" + randomUUID(),
      pid,
      name: filtered.fields.name,
      text: finalText,
      parent_id: parentId,
      created_at: now,
      likes: 0,
      dislikes: 0,
    };

    if (useFirestore) {
      const token = await adminToken(sa);
      // Store the verified author without exposing account ids in public reads.
      const fields = Object.fromEntries(Object.entries({ ...message, author_uid: viewer.uid }).map(([k, v]) => [k, encode(v)]));
      const res = await fetch(
        "https://firestore.googleapis.com/v1/projects/" + DEFAULT_PROJECT_ID +
        "/databases/(default)/documents/comments_v2?documentId=" + encodeURIComponent(message.id),
        {
          method: "POST",
          headers: { Authorization: "Bearer " + token, "content-type": "application/json" },
          body: JSON.stringify({ fields }),
        }
      );
      if (!res.ok) throw new Error("Firestore write failed: " + res.status);
    } else {
      await db.insert(pdxLegacyComments).values({
        id: message.id,
        authorUid: viewer.uid,
        pid: message.pid,
        name: message.name,
        text: message.text,
        parentId: message.parent_id,
        likes: 0,
        dislikes: 0,
        createdAt: new Date(now),
      });
    }
    invalidateCounts();
    return json({ comment: message }, 201);
  } catch (e) {
    console.error("legacy comments error:", e?.message || e);
    return json({ error: "Could not save or load this discussion. Please try again." }, 500);
  }
}
