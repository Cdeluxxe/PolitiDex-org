// Shared report queue for user-generated content. See netlify/functions/reports.mts.
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import {
  pdxUgcReports, pdxUgcHidden, ceePosts, ceeComments, ceeItemComments,
  pdxForumThreads, pdxForumReplies, ddPosts, voiceTakes, pdxProposals, ceePromoted, pdxLegacyComments,
} from "../../db/schema.js";
import { parseTarget } from "./sunlight-voice-core.mjs";
import { getAccessToken, parseServiceAccount } from "./roster-snapshot-core.mjs";

let reportAdminToken = null;
async function firestoreReportToken(sa) {
  if (reportAdminToken && reportAdminToken.email === sa.client_email && reportAdminToken.until > Date.now()) return reportAdminToken.token;
  const token = await getAccessToken(fetch, sa);
  reportAdminToken = { email: sa.client_email, token, until: Date.now() + 45 * 60 * 1000 };
  return token;
}

export const REPORT_REASONS = new Set([
  "spam", "misinformation", "bad_faith", "off_topic",
  "harassment_or_threat", "hate_speech", "other",
]);

export const REPORT_KINDS = new Set([
  "community_post", "community_comment", "forum_thread", "forum_reply",
  "item_comment", "district_post", "voice_take", "sunlight_comment",
  "mandate_proposal", "chat_message", "community_promoted",
]);

const STATUS_TABLES = {
  community_post: ceePosts,
  community_comment: ceeComments,
  forum_thread: pdxForumThreads,
  forum_reply: pdxForumReplies,
  item_comment: ceeItemComments,
  sunlight_comment: ceeItemComments,
  mandate_proposal: pdxProposals,
};

export function normalizeId(kind, id) {
  const s = String(id ?? "").trim();
  if (kind === "chat_message") return /^[A-Za-z0-9_-]{1,120}$/.test(s) ? s : "";
  if (!/^[1-9][0-9]{0,9}$/.test(s)) return "";
  return Number(s) <= 2147483647 ? s : "";
}

export async function hiddenIds(kind) {
  const rows = await db
    .select({ id: pdxUgcHidden.contentId })
    .from(pdxUgcHidden)
    .where(eq(pdxUgcHidden.kind, kind));
  return new Set(rows.map((r) => r.id));
}

// Look up the content a report refers to. Anonymous district content stays anonymous.
export async function loadContent(kind, id, authorization) {
  const key = normalizeId(kind, id);
  if (!REPORT_KINDS.has(kind) || !key) return null;
  if (kind === "chat_message") {
    if (key.startsWith("db_")) {
      const [r] = await db.select().from(pdxLegacyComments).where(eq(pdxLegacyComments.id, key));
      return r ? { title: "Evidence room chat or politician comment", body: r.text, authorName: r.name, sourceUrl: null } : null;
    }
    // Members cannot read comments_v2 under the live rules, so the server reads
    // the reported message with its own credentials when they are configured.
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT || "";
    const sa = parseServiceAccount(raw);
    if (raw && !sa) throw new Error("Firebase service account is not readable.");
    const token = sa ? "Bearer " + await firestoreReportToken(sa) : authorization;
    const res = await fetch(
      "https://firestore.googleapis.com/v1/projects/politidex-979bd/databases/(default)/documents/comments_v2/" + encodeURIComponent(key),
      { headers: token ? { Authorization: token } : {} }
    );
    if (res.status === 404) return null;
    if (!res.ok) throw new Error("Chat message could not be read: " + res.status);
    const doc = await res.json();
    const f = doc.fields || {};
    return { title: "Evidence room chat", body: String(f.text?.stringValue || ""), authorName: String(f.name?.stringValue || "Anonymous"), sourceUrl: null };
  }
  const n = Number(key);
  if (kind === "community_post") {
    const [r] = await db.select().from(ceePosts).where(eq(ceePosts.id, n));
    return r && r.status !== "removed" ? { title: r.headline, body: r.summary, authorName: r.authorName, sourceUrl: r.sourceUrl } : null;
  }
  if (kind === "forum_thread") {
    const [r] = await db.select().from(pdxForumThreads).where(eq(pdxForumThreads.id, n));
    return r && r.status !== "removed" ? { title: r.title, body: r.body, authorName: r.authorName, sourceUrl: null } : null;
  }
  if (kind === "community_promoted") {
    const [r] = await db.select().from(ceePromoted).where(eq(ceePromoted.id, n));
    return r ? { title: "Graduated contribution: " + r.headline, body: r.summary, authorName: r.contributorName, sourceUrl: r.sourceUrl } : null;
  }
  if (kind === "mandate_proposal") {
    const [r] = await db.select().from(pdxProposals).where(eq(pdxProposals.id, n));
    return r ? { title: r.title, body: r.description, authorName: r.submitterName, sourceUrl: null } : null;
  }
  if (kind === "district_post") {
    const [r] = await db.select({ body: ddPosts.body, sourceUrl: ddPosts.sourceUrl }).from(ddPosts).where(eq(ddPosts.id, n));
    return r ? { title: "District room post", body: r.body, authorName: "District neighbor", sourceUrl: r.sourceUrl } : null;
  }
  if (kind === "voice_take") {
    const [r] = await db.select({ body: voiceTakes.body }).from(voiceTakes).where(eq(voiceTakes.id, n));
    return r ? { title: "District board post", body: r.body, authorName: "District board member", sourceUrl: null } : null;
  }
  if (kind === "community_comment") {
    const [r] = await db.select().from(ceeComments).where(eq(ceeComments.id, n));
    if (!r || r.status === "removed") return null;
    const [p] = await db.select({ headline: ceePosts.headline }).from(ceePosts).where(eq(ceePosts.id, r.postId));
    return { title: "Comment on: " + (p?.headline || "community post"), body: r.body, authorName: r.authorName, sourceUrl: null };
  }
  if (kind === "forum_reply") {
    const [r] = await db.select().from(pdxForumReplies).where(eq(pdxForumReplies.id, n));
    return r && r.status !== "removed" ? { title: "Forum reply", body: r.body, authorName: r.authorName, sourceUrl: null } : null;
  }
  if (kind === "item_comment" || kind === "sunlight_comment") {
    const [r] = await db.select().from(ceeItemComments).where(eq(ceeItemComments.id, n));
    if (!r || r.status === "removed") return null;
    const t = parseTarget(r.targetId);
    const sunlight = !!t && t.kind === "comment";
    if (sunlight !== (kind === "sunlight_comment")) return null;
    return {
      title: sunlight ? "Sunlight comment" : "Thread comment",
      body: r.body,
      authorName: sunlight ? "District board member" : r.authorName,
      sourceUrl: r.sourceUrl,
    };
  }
  return null;
}

export async function saveReport(viewer, payload, authorization) {
  const kind = typeof payload?.kind === "string" ? payload.kind : "";
  const id = normalizeId(kind, payload?.id);
  if (!REPORT_KINDS.has(kind) || !id) return { status: 400, body: { error: "Unknown content." } };
  const reason = typeof payload?.reason === "string" ? payload.reason : "";
  if (!REPORT_REASONS.has(reason)) return { status: 400, body: { error: "Pick a valid reason." } };
  const note = typeof payload?.note === "string" ? payload.note.trim().slice(0, 1000) : "";
  const content = await loadContent(kind, id, authorization);
  if (!content) return { status: 404, body: { error: "That content is no longer available." } };
  if (!STATUS_TABLES[kind]) {
    const [hidden] = await db.select().from(pdxUgcHidden)
      .where(and(eq(pdxUgcHidden.kind, kind), eq(pdxUgcHidden.contentId, id)));
    if (hidden) return { status: 404, body: { error: "That content is no longer available." } };
  }
  await db.insert(pdxUgcReports)
    .values({ kind, contentId: id, reporterUid: viewer.uid, reason, note, status: "open" })
    .onConflictDoUpdate({
      target: [pdxUgcReports.kind, pdxUgcReports.contentId, pdxUgcReports.reporterUid],
      set: { reason, note, status: "open", createdAt: new Date() },
    });
  return { status: 200, body: { reported: true } };
}

export async function reportQueue(authorization) {
  const rows = await db.select().from(pdxUgcReports)
    .where(eq(pdxUgcReports.status, "open"))
    .orderBy(desc(pdxUgcReports.createdAt));
  const groups = new Map();
  for (const r of rows) {
    const key = r.kind + ":" + r.contentId;
    if (!groups.has(key)) groups.set(key, { kind: r.kind, id: r.contentId, reports: [] });
    groups.get(key).reports.push({ reason: r.reason, note: r.note, createdAt: r.createdAt });
  }
  const out = [];
  for (const g of groups.values()) {
    let content = null;
    try {
      content = await loadContent(g.kind, g.id, authorization);
    } catch (e) {
      console.error("report content lookup failed:", e?.message || e);
      content = { title: "Content could not be loaded", body: "", authorName: "", sourceUrl: null };
    }
    out.push({ ...g, content });
  }
  return out;
}

export async function moderateReport(payload) {
  const kind = typeof payload?.kind === "string" ? payload.kind : "";
  const id = normalizeId(kind, payload?.id);
  const action = payload?.action;
  if (!REPORT_KINDS.has(kind) || !id) return { status: 400, body: { error: "Unknown content." } };
  if (action === "remove") {
    const table = STATUS_TABLES[kind];
    if (table) {
      await db.update(table).set({ status: "removed" }).where(eq(table.id, Number(id)));
      if (kind === "forum_reply") {
        const [reply] = await db.select({ threadId: pdxForumReplies.threadId }).from(pdxForumReplies).where(eq(pdxForumReplies.id, Number(id)));
        if (reply) {
          await db.update(pdxForumThreads).set({
            replyCount: sql`(select count(*)::int from pdx_forum_replies where thread_id = ${reply.threadId} and status = 'active')`,
          }).where(eq(pdxForumThreads.id, reply.threadId));
        }
      }
    } else {
      await db.insert(pdxUgcHidden).values({ kind, contentId: id }).onConflictDoNothing();
    }
  } else if (action !== "resolve") {
    return { status: 400, body: { error: "Unknown moderation action." } };
  }
  await db.update(pdxUgcReports).set({ status: "resolved" })
    .where(and(eq(pdxUgcReports.kind, kind), eq(pdxUgcReports.contentId, id)));
  return { status: 200, body: { done: true, action } };
}
