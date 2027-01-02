// ─────────────────────────────────────────────────────────────────────────────
// Member blocking — shared reads/writes for pdx_user_blocks
// ─────────────────────────────────────────────────────────────────────────────
// A signed-in member can block the author of any post, reply or comment. The
// blocked author's content is then hidden from the blocker on every surface,
// and the blocked author cannot reply to the blocker where replies exist.
//
// Two kinds of block:
//   • by uid — made from a surface that stores author uids (community posts and
//     comments, forum threads and replies, item-thread comments, district rooms).
//     Hides that member everywhere, including anonymous district boards, where
//     the member's seat-scoped author hash is recomputed from their uid.
//   • by seat hash — made from an anonymous district board or Sunlight comment,
//     which store only sha256(uid + ':' + seat). Hides that author on that seat.
//
// Blocking never fails a read: if the table cannot be read, nothing is hidden.

import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import {
  pdxUserBlocks,
  ceePosts,
  ceeComments,
  ceeItemComments,
  pdxForumThreads,
  pdxForumReplies,
  ddPosts,
  voiceTakes,
} from "../../db/schema.js";
import { COMPOSER_SEATS, seatHash } from "./district-board-voice-core.mjs";
import { parseTarget } from "./sunlight-voice-core.mjs";

const SEAT_KEYS = Object.keys(COMPOSER_SEATS);

function isSignedIn(viewer) {
  return !!viewer && !viewer.isAnonymous && !!viewer.uid;
}

// Everything the viewer has blocked, plus everyone who has blocked the viewer.
export async function loadBlocks(viewer) {
  const empty = { uids: new Set(), seatHashes: new Set(), blockedByUids: new Set(), any: false };
  if (!isSignedIn(viewer)) return empty;
  try {
    const [mine, theirs] = await Promise.all([
      db
        .select({
          blockedUid: pdxUserBlocks.blockedUid,
          seat: pdxUserBlocks.blockedSeatKey,
          hash: pdxUserBlocks.blockedAuthorHash,
        })
        .from(pdxUserBlocks)
        .where(eq(pdxUserBlocks.blockerUid, viewer.uid)),
      db
        .select({ blockerUid: pdxUserBlocks.blockerUid })
        .from(pdxUserBlocks)
        .where(eq(pdxUserBlocks.blockedUid, viewer.uid)),
    ]);
    const uids = new Set();
    const seatHashes = new Set();
    for (const r of mine) {
      if (r.blockedUid) uids.add(r.blockedUid);
      else if (r.seat && r.hash) seatHashes.add(r.seat + "|" + r.hash);
    }
    // A uid block also hides that member on every anonymous district board.
    for (const uid of uids) {
      for (const seat of SEAT_KEYS) {
        const h = seatHash(uid, seat);
        if (h) seatHashes.add(seat + "|" + h);
      }
    }
    const blockedByUids = new Set(theirs.map((r) => r.blockerUid));
    return { uids, seatHashes, blockedByUids, any: uids.size > 0 || seatHashes.size > 0 };
  } catch (e) {
    console.error("user blocks unavailable:", e?.message || e);
    return empty;
  }
}

export { hidesUid, hidesSeatHash, dropBlockedTree, authorBlocksViewer } from "./user-blocks-core.mjs";

export const BLOCK_KINDS = new Set([
  "community_post",
  "community_comment",
  "forum_thread",
  "forum_reply",
  "item_comment",
  "district_post",
  "voice_take",
  "sunlight_comment",
]);

// Resolve the author of a piece of content. Returns
//   { uid, name } | { seat, hash, name } | null
export async function resolveAuthor(kind, id) {
  const n = Number.parseInt(String(id), 10);
  if (!Number.isInteger(n) || n <= 0) return null;
  switch (kind) {
    case "community_post": {
      const [r] = await db.select({ uid: ceePosts.authorUid, name: ceePosts.authorName }).from(ceePosts).where(eq(ceePosts.id, n));
      return r ? { uid: r.uid, name: r.name } : null;
    }
    case "community_comment": {
      const [r] = await db.select({ uid: ceeComments.authorUid, name: ceeComments.authorName }).from(ceeComments).where(eq(ceeComments.id, n));
      return r ? { uid: r.uid, name: r.name } : null;
    }
    case "forum_thread": {
      const [r] = await db.select({ uid: pdxForumThreads.authorUid, name: pdxForumThreads.authorName }).from(pdxForumThreads).where(eq(pdxForumThreads.id, n));
      return r ? { uid: r.uid, name: r.name } : null;
    }
    case "forum_reply": {
      const [r] = await db.select({ uid: pdxForumReplies.authorUid, name: pdxForumReplies.authorName }).from(pdxForumReplies).where(eq(pdxForumReplies.id, n));
      return r ? { uid: r.uid, name: r.name } : null;
    }
    case "item_comment": {
      const [r] = await db
        .select({ uid: ceeItemComments.authorUid, name: ceeItemComments.authorName, target: ceeItemComments.targetId })
        .from(ceeItemComments)
        .where(eq(ceeItemComments.id, n));
      if (!r) return null;
      // Sunlight comments live in the same table but store a seat hash as author.
      const t = parseTarget(r.target);
      if (t && t.kind === "comment") return { seat: t.seatKey, hash: r.uid, name: "District board member" };
      return { uid: r.uid, name: r.name };
    }
    case "district_post": {
      const [r] = await db.select({ uid: ddPosts.userId }).from(ddPosts).where(eq(ddPosts.id, n));
      return r && r.uid ? { uid: r.uid, name: "District neighbor" } : null;
    }
    case "voice_take": {
      const [r] = await db.select({ seat: voiceTakes.seatKey, hash: voiceTakes.authorHash }).from(voiceTakes).where(eq(voiceTakes.id, n));
      return r ? { seat: r.seat, hash: r.hash, name: "District board member" } : null;
    }
    case "sunlight_comment": {
      const [r] = await db
        .select({ uid: ceeItemComments.authorUid, target: ceeItemComments.targetId })
        .from(ceeItemComments)
        .where(eq(ceeItemComments.id, n));
      if (!r) return null;
      const t = parseTarget(r.target);
      return t && t.kind === "comment" ? { seat: t.seatKey, hash: r.uid, name: "District board member" } : null;
    }
    default:
      return null;
  }
}

export async function addBlock(viewer, kind, id) {
  const author = await resolveAuthor(kind, id);
  if (!author) return { status: 404, body: { error: "That post is no longer available." } };
  if (author.uid) {
    if (author.uid === viewer.uid) return { status: 400, body: { error: "You can't block yourself." } };
    await db
      .insert(pdxUserBlocks)
      .values({ blockerUid: viewer.uid, blockedUid: author.uid, blockedName: author.name || "Community member", sourceKind: kind })
      .onConflictDoNothing();
  } else {
    const own = seatHash(viewer.uid, author.seat);
    if (own && own === author.hash) return { status: 400, body: { error: "You can't block yourself." } };
    await db
      .insert(pdxUserBlocks)
      .values({
        blockerUid: viewer.uid,
        blockedSeatKey: author.seat,
        blockedAuthorHash: author.hash,
        blockedName: author.name,
        sourceKind: kind,
      })
      .onConflictDoNothing();
  }
  return { status: 200, body: { blocked: true, name: author.name || "Community member" } };
}

export async function listBlocks(viewer) {
  const rows = await db
    .select({
      id: pdxUserBlocks.id,
      name: pdxUserBlocks.blockedName,
      seat: pdxUserBlocks.blockedSeatKey,
      byUid: sql`${pdxUserBlocks.blockedUid} IS NOT NULL`,
      createdAt: pdxUserBlocks.createdAt,
    })
    .from(pdxUserBlocks)
    .where(eq(pdxUserBlocks.blockerUid, viewer.uid))
    .orderBy(desc(pdxUserBlocks.createdAt));
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    scope: r.byUid ? "everywhere" : "district board",
    seat: r.seat || null,
    createdAt: r.createdAt,
  }));
}

export async function removeBlock(viewer, id) {
  const n = Number.parseInt(String(id), 10);
  if (!Number.isInteger(n) || n <= 0) return false;
  const gone = await db
    .delete(pdxUserBlocks)
    .where(and(eq(pdxUserBlocks.id, n), eq(pdxUserBlocks.blockerUid, viewer.uid)))
    .returning({ id: pdxUserBlocks.id });
  return gone.length > 0;
}
