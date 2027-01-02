// Older evidence-room chat and politician comments. Every new public write is
// filtered here before it is stored. Browsers still read existing Firestore data.
import { randomUUID } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pdxLegacyComments } from "../../db/schema.js";
import { filterFields, REJECT_MESSAGE } from "./content-filter.mjs";
import { checkLimits, clientIp, tooManyRequests } from "./rate-limit.js";
import { verifyUser } from "../../db/firebase-auth.js";
import { DEFAULT_PROJECT_ID, getAccessToken, parseServiceAccount } from "./roster-snapshot-core.mjs";

let cached = null;
async function adminToken(sa) {
  if (cached && cached.email === sa.client_email && cached.until > Date.now()) return cached.token;
  const token = await getAccessToken(fetch, sa);
  cached = { email: sa.client_email, token, until: Date.now() + 45 * 60 * 1000 };
  return token;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}
const bad = (error) => json({ error }, 400);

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
      return json({ comments: rows.map(dto), poll: !raw || isPreview(req) });
    }

    if (method === "POST" && path === "/vote") {
      const body = await req.json().catch(() => null);
      if (!body || typeof body.id !== "string" || !body.id.startsWith("db_")) return bad("Which comment?");
      const likes = body.likes, dislikes = body.dislikes;
      if (![-1, 0, 1].includes(likes) || ![-1, 0, 1].includes(dislikes)) return bad("Invalid vote.");
      const gate = await checkLimits("legacy:vote", [
        { cls: "ip", id: clientIp(req), limit: { max: 120, windowSeconds: 600 } },
      ]);
      if (!gate.ok) return tooManyRequests(gate.retryAfter);
      const rows = await db.update(pdxLegacyComments).set({
        likes: sql`greatest(0, ${pdxLegacyComments.likes} + ${likes})`,
        dislikes: sql`greatest(0, ${pdxLegacyComments.dislikes} + ${dislikes})`,
      }).where(eq(pdxLegacyComments.id, body.id)).returning({ id: pdxLegacyComments.id });
      if (!rows.length) return json({ error: "That comment is no longer available." }, 404);
      return json({ ok: true });
    }

    if (method !== "POST" || path !== "") return json({ error: "Not found." }, 404);

    if (req.headers.has("authorization")) {
      const viewer = await verifyUser(req);
      if (!viewer) return json({ error: "Your sign-in expired. Reload the page and try again." }, 401);
    }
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
      const fields = Object.fromEntries(Object.entries(message).map(([k, v]) => [k, encode(v)]));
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
        pid: message.pid,
        name: message.name,
        text: message.text,
        parentId: message.parent_id,
        likes: 0,
        dislikes: 0,
        createdAt: new Date(now),
      });
    }
    return json({ comment: message }, 201);
  } catch (e) {
    console.error("legacy comments error:", e?.message || e);
    return json({ error: "Could not save or load this discussion. Please try again." }, 500);
  }
}
